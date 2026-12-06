import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const ALLOWED_ORIGINS = new Set([
  "https://genna83.github.io",
  "http://localhost:5173",
  "http://localhost:4173",
  "http://127.0.0.1:5173",
]);

const ALLOWED_STATUSES = new Set([
  "open",
  "triaged",
  "in_progress",
  "resolved",
  "wont_fix",
]);

const TICKET_COLUMNS = [
  "id",
  "ticket_code",
  "type",
  "severity",
  "area",
  "title",
  "description",
  "source_message",
  "status",
  "l2_feedback",
  "resolution_action",
  "created_by",
  "created_at",
  "updated_at",
].join(",");

const EVENT_COLUMNS = [
  "id",
  "ticket_id",
  "from_status",
  "to_status",
  "actor",
  "note",
  "created_at",
].join(",");

function getSecurityHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get("origin") || "";
  const allowOrigin = ALLOWED_ORIGINS.has(origin) ? origin : "https://genna83.github.io";
  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-gate-token",
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Vary": "Origin",
    "Cache-Control": "no-store",
    "Content-Type": "application/json",
  };
}

async function constantTimeEqualSha256(a: string, b: string): Promise<boolean> {
  const enc = new TextEncoder();
  const [hashA, hashB] = await Promise.all([
    crypto.subtle.digest("SHA-256", enc.encode(a)),
    crypto.subtle.digest("SHA-256", enc.encode(b)),
  ]);
  const bytesA = new Uint8Array(hashA);
  const bytesB = new Uint8Array(hashB);
  let diff = 0;
  for (let i = 0; i < bytesA.length; i++) {
    diff |= bytesA[i] ^ bytesB[i];
  }
  return diff === 0;
}

Deno.serve(async (req: Request) => {
  const headers = getSecurityHeaders(req);

  if (req.method === "OPTIONS") {
    return new Response("ok", { headers });
  }

  if (req.method !== "GET") {
    return new Response(
      JSON.stringify({ error: "method_not_allowed" }),
      { status: 405, headers }
    );
  }

  try {
    const url = new URL(req.url);

    // Reject tokens passed via query string
    if (url.searchParams.has("token") || url.searchParams.has("gate_token") || url.searchParams.has("x-gate-token")) {
      return new Response(
        JSON.stringify({ error: "token_in_query_forbidden" }),
        { status: 400, headers }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    if (!supabaseUrl) {
      console.error("gate-tickets-read: missing SUPABASE_URL");
      return new Response(
        JSON.stringify({ error: "service_misconfigured" }),
        { status: 500, headers }
      );
    }

    // 1. Fail-closed Authentication: x-gate-token (header) OR admin JWT
    const gateTokenHeader = req.headers.get("x-gate-token")?.trim();
    const authHeader = req.headers.get("authorization") || "";
    const jwtMatch = authHeader.match(/^Bearer\s+(.+)$/i);
    const jwt = jwtMatch?.[1]?.trim();

    if (gateTokenHeader) {
      const expectedToken = Deno.env.get("GATE_TICKETS_TOKEN") || "";
      if (expectedToken.length < 32) {
        console.error("gate-tickets-read: GATE_TICKETS_TOKEN missing or < 32 chars");
        return new Response(
          JSON.stringify({ error: "gate_token_not_configured" }),
          { status: 503, headers }
        );
      }
      const isValidToken = await constantTimeEqualSha256(gateTokenHeader, expectedToken);
      if (!isValidToken) {
        return new Response(
          JSON.stringify({ error: "unauthorized" }),
          { status: 401, headers }
        );
      }
    } else if (jwt) {
      const authRes = await fetch(`${supabaseUrl}/auth/v1/user`, {
        headers: {
          Authorization: `Bearer ${jwt}`,
          apikey: Deno.env.get("SUPABASE_ANON_KEY") || req.headers.get("apikey") || "",
        },
      });
      if (!authRes.ok) {
        return new Response(
          JSON.stringify({ error: "unauthorized" }),
          { status: 401, headers }
        );
      }
      const user = await authRes.json();
      if (user?.app_metadata?.role !== "admin") {
        return new Response(
          JSON.stringify({ error: "forbidden" }),
          { status: 403, headers }
        );
      }
    } else {
      return new Response(
        JSON.stringify({ error: "unauthorized" }),
        { status: 401, headers }
      );
    }

    // 2. Validate query parameters (status allowlist + limit bounds)
    const rawStatus = url.searchParams.get("status") ?? "open,triaged";
    const statuses = rawStatus
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    if (statuses.length === 0 || statuses.some((s) => !ALLOWED_STATUSES.has(s))) {
      return new Response(
        JSON.stringify({ error: "invalid_status" }),
        { status: 400, headers }
      );
    }

    const rawLimit = url.searchParams.get("limit") ?? "50";
    if (!/^\d+$/.test(rawLimit)) {
      return new Response(
        JSON.stringify({ error: "invalid_limit" }),
        { status: 400, headers }
      );
    }
    const limit = Number.parseInt(rawLimit, 10);
    if (limit < 1 || limit > 100) {
      return new Response(
        JSON.stringify({ error: "invalid_limit" }),
        { status: 400, headers }
      );
    }

    // 3. Server-side read-only SELECT via SUPABASE_SERVICE_ROLE_KEY
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!serviceRoleKey) {
      console.error("gate-tickets-read: missing SUPABASE_SERVICE_ROLE_KEY");
      return new Response(
        JSON.stringify({ error: "service_misconfigured" }),
        { status: 503, headers }
      );
    }

    const restHeaders = {
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`,
      Accept: "application/json",
    };

    const statusFilter = encodeURIComponent(`(${statuses.join(",")})`);
    const ticketsUrl = `${supabaseUrl}/rest/v1/support_tickets?select=${TICKET_COLUMNS}&status=in.${statusFilter}&order=created_at.desc&limit=${limit}`;
    const ticketsRes = await fetch(ticketsUrl, { method: "GET", headers: restHeaders });

    if (!ticketsRes.ok) {
      console.error("gate-tickets-read: tickets query failed", ticketsRes.status);
      return new Response(
        JSON.stringify({ error: "upstream_query_error" }),
        { status: 502, headers }
      );
    }

    const tickets = (await ticketsRes.json()) as Array<{ id: string }>;
    let events: unknown[] = [];

    if (tickets.length > 0) {
      const quotedIds = tickets
        .map((t) => `"${String(t.id).replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`)
        .join(",");
      const eventsUrl = `${supabaseUrl}/rest/v1/support_ticket_events?select=${EVENT_COLUMNS}&ticket_id=in.${encodeURIComponent(`(${quotedIds})`)}&order=created_at.asc`;
      const eventsRes = await fetch(eventsUrl, { method: "GET", headers: restHeaders });

      if (!eventsRes.ok) {
        console.error("gate-tickets-read: events query failed", eventsRes.status);
        return new Response(
          JSON.stringify({ error: "upstream_query_error" }),
          { status: 502, headers }
        );
      }
      events = await eventsRes.json();
    }

    return new Response(
      JSON.stringify({
        tickets,
        events,
        meta: {
          count: tickets.length,
          statuses,
          limit,
          read_only: true,
        },
      }),
      { status: 200, headers }
    );
  } catch (err) {
    console.error("gate-tickets-read: unexpected error", err instanceof Error ? err.message : "unknown");
    return new Response(
      JSON.stringify({ error: "internal_error" }),
      { status: 500, headers }
    );
  }
});
