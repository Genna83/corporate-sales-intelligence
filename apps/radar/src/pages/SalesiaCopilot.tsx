import React, { useState, useRef, useEffect } from "react";
import { Account, SupportTicket, TicketEvent, TicketStatus } from "../types/domain";
import {
  processSalesiaMessage,
  TICKET_AREA_LABELS,
  TICKET_SEVERITY_LABELS
} from "../engine/salesia";
import {
  insertSalesiaInteractionToSupabase,
  fetchSupportTickets,
  upsertSupportTicket,
  insertTicketEvent,
  updateSalesiaInteractionFeedback
} from "../engine/supabaseClient";
import {
  NEED_CENTER_NAMES,
  ANCORAGGI,
  STATO_NEED,
  PRESIDIO_ATTUALE
} from "../engine/constants";
import { BATTLECARDS } from "../data/battlecards";
import {
  Send,
  Sparkles,
  Bot,
  CheckCircle2,
  ArrowRight,
  PlusCircle,
  Mic,
  MicOff,
  ThumbsUp,
  ThumbsDown,
  Ticket,
  Bug,
  Lightbulb,
  Clock,
  ShieldCheck,
  MessageSquare,
  X
} from "lucide-react";

interface SalesiaCopilotProps {
  accounts: Account[];
  selectedAccountId: string;
  initialAccountContextId?: string | null;
  onClearAccountContext?: () => void;
  interactions?: any[];
  initialPrompt?: string | null;
  onConsumeInitialPrompt?: () => void;
  onLogInteraction?: (item: any) => void;
  onApplyExtraction?: (
    extraction: any
  ) => Promise<{ ok: boolean; accountId: string; needCenterId: string }>;
  onCreateAndApplyExtraction?: (
    extraction: any
  ) => Promise<{ ok: boolean; account: any }>;
  onOpenAccount?: (accountId: string) => void;
  onNotify?: (message: string, type?: "success" | "error" | "info") => void;
}

interface VerbatimExtraction {
  isNewAccountCandidate?: boolean;
  account_id?: string | null;
  account_name?: string | null;
  proposedAccountName?: string | null;
  need_center_id?: string | null;
  need_center_name?: string | null;
  ancoraggio?: string | null;
  qualitaPivot?: string | null;
  statoNeed?: string | null;
  painSpecifico?: string | null;
  presidioAttuale?: string | null;
  barrieraLeva?: string | null;
  tipoMossa?: string | null;
  prossimaAzione?: string | null;
  dataScadenzaAzione?: string | null;
  confidence?: number;
  rawText?: string;
  replyText?: string;
}

interface ChatMsg {
  id: string;
  role: "user" | "assistant";
  text: string;
  extraction?: VerbatimExtraction | null;
  applied?: boolean;
  appliedAccountId?: string | null;
  ticket?: SupportTicket | null;
  interactionId?: string | number | null;
  feedback?: 1 | -1 | null;
}

type CopilotTab = "chat" | "tickets";
type TicketFilter = "all" | "open" | "in_progress" | "closed";

const TICKET_STATUS_META: Record<
  TicketStatus,
  { label: string; badgeClass: string }
> = {
  open: {
    label: "Aperto",
    badgeClass:
      "bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border-amber-200 dark:border-amber-800"
  },
  triaged: {
    label: "In Valutazione",
    badgeClass:
      "bg-sky-100 text-sky-800 dark:bg-sky-950/70 dark:text-sky-300 border-sky-200 dark:border-sky-800"
  },
  in_progress: {
    label: "In Lavorazione",
    badgeClass:
      "bg-indigo-100 text-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800"
  },
  resolved: {
    label: "Risolto",
    badgeClass:
      "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800"
  },
  wont_fix: {
    label: "Valutato / Non Implementato",
    badgeClass:
      "bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-300 dark:border-slate-700"
  }
};

const SUGGESTED_PROMPTS = [
  "Top 3 priorità portafoglio",
  "Brief account selezionato",
  "Quali account sono a rischio churn?",
  "Azioni scadute o urgenti",
  "Opportunità warm cross-sell"
];

function renderInlineMarkdown(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-slate-900 dark:text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

const FormattedMessage: React.FC<{ text: string }> = ({ text }) => {
  const lines = text.split("\n");
  return (
    <div className="space-y-1">
      {lines.map((rawLine, idx) => {
        const line = rawLine.trimEnd();
        if (!line.trim()) {
          return <div key={idx} className="h-1" />;
        }
        const headingMatch = line.match(/^#{2,3}\s+(.*)$/);
        if (headingMatch) {
          return (
            <h4
              key={idx}
              className="font-bold text-slate-900 dark:text-white pt-1.5 first:pt-0 text-xs sm:text-[13px]"
            >
              {renderInlineMarkdown(headingMatch[1])}
            </h4>
          );
        }
        const bulletMatch = line.match(/^\s*[-*]\s+(.*)$/);
        if (bulletMatch) {
          return (
            <div key={idx} className="flex items-start gap-1.5 pl-1 leading-relaxed">
              <span className="text-sky-600 dark:text-sky-400 font-bold shrink-0">•</span>
              <span>{renderInlineMarkdown(bulletMatch[1])}</span>
            </div>
          );
        }
        return (
          <p key={idx} className="leading-relaxed">
            {renderInlineMarkdown(line)}
          </p>
        );
      })}
    </div>
  );
};

export const SalesiaCopilot: React.FC<SalesiaCopilotProps> = ({
  accounts,
  selectedAccountId: _selectedAccountId,
  initialAccountContextId = null,
  onClearAccountContext,
  interactions = [],
  initialPrompt,
  onConsumeInitialPrompt,
  onLogInteraction,
  onApplyExtraction,
  onCreateAndApplyExtraction,
  onOpenAccount,
  onNotify
}) => {
  const [salesiaAccountContextId, setSalesiaAccountContextId] = useState<string | null>(
    initialAccountContextId ?? null
  );
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [applyingId, setApplyingId] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [activeTab, setActiveTab] = useState<CopilotTab>("chat");
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [ticketFilter, setTicketFilter] = useState<TicketFilter>("all");
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      id: "welcome",
      role: "assistant",
      text: "Ciao! Sono Salesia AI. Chiedimi un brief su un account, le priorità di rinnovo o incolla un verbatim di call commerciale."
    }
  ]);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);
  const baseInputRef = useRef<string>("");
  const consumedPromptRef = useRef<string | null>(null);

  useEffect(() => {
    setSalesiaAccountContextId(initialAccountContextId ?? null);
  }, [initialAccountContextId]);

  const contextAccount = salesiaAccountContextId
    ? accounts.find((a) => a.id === salesiaAccountContextId) || null
    : null;

  const handleClearContext = () => {
    setSalesiaAccountContextId(null);
    onClearAccountContext?.();
  };

  const SpeechRecognitionAPI =
    typeof window !== "undefined"
      ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
      : null;
  const speechSupported = Boolean(SpeechRecognitionAPI);

  useEffect(() => {
    fetchSupportTickets()
      .then((res) => {
        if (res?.ok && Array.isArray(res.data)) {
          setTickets(res.data);
        }
      })
      .catch(() => {
        // ignore initial fetch error
      });
  }, []);

  useEffect(() => {
    if (activeTab === "chat") {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, loading, activeTab]);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop?.();
      } catch (_err) {
        // ignore cleanup errors
      }
    };
  }, []);

  const updateMessageExtraction = (
    msgId: string,
    patch: Partial<VerbatimExtraction>
  ) => {
    setMessages((prev) =>
      prev.map((m) => {
        if (m.id !== msgId || !m.extraction) return m;
        return {
          ...m,
          extraction: {
            ...m.extraction,
            ...patch
          }
        };
      })
    );
  };

  const handleAccountSelectChange = (msgId: string, ext: VerbatimExtraction, val: string) => {
    if (val === "__NEW__") {
      updateMessageExtraction(msgId, {
        account_id: null,
        account_name: null,
        need_center_id: null,
        isNewAccountCandidate: true
      });
      return;
    }
    const acc = accounts.find((a) => a.id === val);
    if (!acc) return;
    const nc =
      (acc.needCenters || []).find((n) => n.name === ext.need_center_name) ||
      (acc.needCenters || [])[0];
    updateMessageExtraction(msgId, {
      account_id: acc.id,
      account_name: acc.accountName,
      need_center_id: nc ? nc.id : null,
      need_center_name: nc ? nc.name : ext.need_center_name || NEED_CENTER_NAMES[0],
      isNewAccountCandidate: false
    });
  };

  const handleNeedCenterSelectChange = (
    msgId: string,
    ext: VerbatimExtraction,
    ncName: string
  ) => {
    const acc = ext.account_id ? accounts.find((a) => a.id === ext.account_id) : null;
    const nc = acc ? (acc.needCenters || []).find((n) => n.name === ncName) : null;
    updateMessageExtraction(msgId, {
      need_center_name: ncName,
      need_center_id: nc ? nc.id : ext.need_center_id || null
    });
  };

  const handleApply = async (msg: ChatMsg) => {
    if (!msg.extraction || !onApplyExtraction || applyingId) return;
    setApplyingId(msg.id);
    try {
      const res = await onApplyExtraction(msg.extraction);
      if (res?.ok) {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === msg.id
              ? { ...m, applied: true, appliedAccountId: res.accountId }
              : m
          )
        );
        onNotify?.("Estrazione applicata su Matrice", "success");
      } else {
        onNotify?.("Impossibile applicare l'estrazione: verifica Account e Centro di Bisogno", "error");
      }
    } catch (err: any) {
      onNotify?.(`Errore salvataggio: ${err?.message || "sconosciuto"}`, "error");
    } finally {
      setApplyingId(null);
    }
  };

  const handleCreateAndApply = async (msg: ChatMsg) => {
    if (!msg.extraction || !onCreateAndApplyExtraction || applyingId) return;
    setApplyingId(msg.id);
    try {
      const res = await onCreateAndApplyExtraction(msg.extraction);
      if (res?.ok && res.account) {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === msg.id
              ? {
                  ...m,
                  applied: true,
                  appliedAccountId: res.account.id,
                  extraction: m.extraction
                    ? {
                        ...m.extraction,
                        account_id: res.account.id,
                        account_name: res.account.accountName
                      }
                    : m.extraction
                }
              : m
          )
        );
        onNotify?.(`Account "${res.account.accountName}" creato e salvato in Portafoglio`, "success");
      } else {
        onNotify?.("Errore durante la creazione dell'account", "error");
      }
    } catch (err: any) {
      onNotify?.(`Errore creazione account: ${err?.message || "sconosciuto"}`, "error");
    } finally {
      setApplyingId(null);
    }
  };

  const handleMessageFeedback = async (msg: ChatMsg, rating: 1 | -1) => {
    setMessages((prev) =>
      prev.map((m) => (m.id === msg.id ? { ...m, feedback: rating } : m))
    );
    const targetId = msg.interactionId ?? msg.id;
    try {
      await updateSalesiaInteractionFeedback(targetId, rating);
      onNotify?.(
        rating === 1 ? "Feedback positivo registrato" : "Feedback negativo registrato",
        "info"
      );
    } catch {
      // non-blocking
    }
  };

  const sendMessage = async (textToSend: string) => {
    const q = textToSend.trim();
    if (!q || loading) return;

    if (isListening) {
      try {
        recognitionRef.current?.stop?.();
      } catch (_err) {
        // ignore stop error
      }
      setIsListening(false);
    }

    const userMsg: ChatMsg = { id: String(Date.now()), role: "user", text: q };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    try {
      const chatHistory = messages.slice(-10).map((m) => ({ role: m.role, text: m.text }));
      const res: any = await processSalesiaMessage(
        q,
        accounts,
        salesiaAccountContextId,
        BATTLECARDS,
        chatHistory,
        interactions
      );
      const replyText =
        typeof res === "string"
          ? res
          : res?.reply || res?.answer || res?.text || JSON.stringify(res);
      const extraction: VerbatimExtraction | null =
        res?.intent === "verbatim" && res?.extraction
          ? { ...res.extraction, rawText: q, replyText }
          : null;

      let createdTicket: SupportTicket | null = null;
      if (res?.intent === "support" && res?.ticketDraft) {
        const now = new Date().toISOString();
        const ticketId = `tkt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        const ticketCode = `TKT-${String(Date.now()).slice(-6)}`;
        const firstEvent: TicketEvent = {
          id: `evt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          ticketId,
          fromStatus: null,
          toStatus: "open",
          actor: "salesia_ai",
          note: `Ticket aperto automaticamente da Salesia AI (${res.ticketDraft.type === "bug" ? "Bug" : "Evolutiva"})`,
          createdAt: now
        };
        createdTicket = {
          id: ticketId,
          ticketCode,
          type: res.ticketDraft.type,
          severity: res.ticketDraft.severity,
          area: res.ticketDraft.area,
          title: res.ticketDraft.title,
          description: res.ticketDraft.description,
          sourceMessage: q,
          status: "open",
          l2Feedback: null,
          resolutionAction: null,
          createdBy: "KAM",
          createdAt: now,
          updatedAt: now,
          events: [firstEvent]
        };

        setTickets((prev) => [createdTicket!, ...prev]);
        upsertSupportTicket(createdTicket).catch(() => {});
        insertTicketEvent(firstEvent).catch(() => {});
        onNotify?.(`Segnalazione ${ticketCode} registrata`, "success");
      }

      const assistantMsgId = String(Date.now() + 1);
      setMessages((prev) => [
        ...prev,
        {
          id: assistantMsgId,
          role: "assistant",
          text: replyText,
          extraction,
          ticket: createdTicket
        }
      ]);

      const telemetry = res?.telemetry || {};
      const resolvedAccountId =
        res?.intent === "support"
          ? null
          : res?.intent === "verbatim"
            ? extraction?.account_id || null
            : res?.effectiveAccountId ?? null;
      const interactionPayload = {
        verbatim_text: q,
        detected_is_verbatim: Boolean(extraction),
        encoded_patch: extraction || (createdTicket ? { ticket_code: createdTicket.ticketCode } : {}),
        assistant_reply: replyText,
        account_id: resolvedAccountId,
        need_center_id: extraction?.need_center_id || null,
        confidence: extraction?.confidence ?? 1,
        applied: false,
        intent_type: telemetry.intent_type || res?.intent || "chat",
        topic_tags: telemetry.topic_tags || [],
        response_time_ms: telemetry.response_time_ms,
        model_used: telemetry.model_used || res?.engineUsed || "local"
      };

      onLogInteraction?.(interactionPayload);

      insertSalesiaInteractionToSupabase(interactionPayload)
        .then((dbRes: any) => {
          const dbId =
            dbRes?.ok && Array.isArray(dbRes.data) && dbRes.data[0]?.id
              ? dbRes.data[0].id
              : null;
          if (dbId !== null) {
            setMessages((prev) =>
              prev.map((m) => (m.id === assistantMsgId ? { ...m, interactionId: dbId } : m))
            );
          }
        })
        .catch(() => {
          // non-blocking background log
        });
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          id: String(Date.now() + 1),
          role: "assistant",
          text: `Errore durante l'elaborazione: ${err?.message || "sconosciuto"}`
        }
      ]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!initialPrompt) {
      consumedPromptRef.current = null;
      return;
    }
    if (consumedPromptRef.current === initialPrompt) return;
    consumedPromptRef.current = initialPrompt;
    onConsumeInitialPrompt?.();
    sendMessage(initialPrompt);
  }, [initialPrompt]);

  const toggleVoiceInput = () => {
    if (!SpeechRecognitionAPI) return;

    if (isListening) {
      try {
        recognitionRef.current?.stop?.();
      } catch (_err) {
        // ignore stop error
      }
      setIsListening(false);
      return;
    }

    try {
      const recognition = new SpeechRecognitionAPI();
      recognition.lang = "it-IT";
      recognition.interimResults = true;
      recognition.continuous = false;
      baseInputRef.current = input;

      recognition.onresult = (event: any) => {
        let transcript = "";
        for (let i = 0; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript;
        }
        const prefix = baseInputRef.current.trim();
        const combined = prefix ? `${prefix} ${transcript.trim()}` : transcript.trim();
        setInput(combined);
      };

      recognition.onerror = () => {
        setIsListening(false);
        recognitionRef.current = null;
        onNotify?.("Dettatura vocale non disponibile o permessi negati", "error");
      };

      recognition.onend = () => {
        setIsListening(false);
        recognitionRef.current = null;
      };

      recognitionRef.current = recognition;
      recognition.start();
      setIsListening(true);
    } catch (_err) {
      setIsListening(false);
      onNotify?.("Impossibile avviare il microfono", "error");
    }
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  const openStageCount = tickets.filter((t) => t.status === "open" || t.status === "triaged").length;
  const inProgressStageCount = tickets.filter((t) => t.status === "in_progress").length;
  const activeTicketsCount = openStageCount + inProgressStageCount;

  const filteredTickets = tickets.filter((t) => {
    if (ticketFilter === "open") return t.status === "open" || t.status === "triaged";
    if (ticketFilter === "in_progress") return t.status === "in_progress";
    if (ticketFilter === "closed") return t.status === "resolved" || t.status === "wont_fix";
    return true;
  });

  return (
    <div className="flex flex-col h-[calc(100dvh-12rem)] max-h-[calc(100dvh-12rem)] lg:h-[calc(100vh-8.5rem)] lg:max-h-none bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm overflow-hidden">
      {/* Header with Compact Tab Switcher */}
      <div className="px-3.5 sm:px-5 py-2.5 sm:py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-sky-100 dark:bg-sky-950/70 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
            <Bot className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
              Salesia AI Copilot
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate hidden sm:block">
              Senior Sales Coach &amp; Account Strategist
            </p>
          </div>
        </div>

        <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab("chat")}
            className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
              activeTab === "chat"
                ? "bg-white dark:bg-slate-900 text-sky-600 dark:text-sky-400 shadow-sm"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Chat</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("tickets")}
            className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
              activeTab === "tickets"
                ? "bg-white dark:bg-slate-900 text-sky-600 dark:text-sky-400 shadow-sm"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <Ticket className="w-3.5 h-3.5" />
            <span>Segnalazioni</span>
            {activeTicketsCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
                {activeTicketsCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {activeTab === "chat" && contextAccount && (
        <div className="px-3.5 sm:px-5 py-1.5 border-b border-slate-200 dark:border-slate-800 bg-sky-50/70 dark:bg-sky-950/30 flex items-center justify-between gap-2 shrink-0 min-w-0">
          <div className="inline-flex items-center gap-1.5 min-w-0 max-w-full rounded-full bg-white dark:bg-slate-900 border border-sky-200 dark:border-sky-800/70 px-2.5 py-0.5 text-[11px] font-semibold text-sky-800 dark:text-sky-300 shadow-sm">
            <span className="truncate">Contesto: {contextAccount.accountName}</span>
            <button
              type="button"
              onClick={handleClearContext}
              aria-label="Disattiva contesto account e torna a Tutto il Portafoglio"
              title="Torna a Tutto il Portafoglio"
              className="p-0.5 -mr-1 rounded-full text-sky-600 hover:text-sky-900 dark:text-sky-400 dark:hover:text-white hover:bg-sky-100 dark:hover:bg-sky-900/60 transition-colors shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <span className="text-[10px] text-slate-500 dark:text-slate-400 hidden sm:inline shrink-0">
            1 click per tornare a Tutto il Portafoglio
          </span>
        </div>
      )}

      {activeTab === "chat" ? (
        <>
      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto p-3.5 sm:p-5 space-y-3.5">
        {messages.map((m) => {
          const ext = m.extraction;
          const targetAccountId = m.appliedAccountId || ext?.account_id || "";
          const isApplying = applyingId === m.id;

          return (
            <div
              key={m.id}
              className={`flex flex-col ${m.role === "user" ? "items-end" : "items-start"}`}
            >
              <div
                className={`max-w-[88%] sm:max-w-2xl rounded-2xl px-3.5 sm:px-4 py-2.5 sm:py-3 text-xs sm:text-[13px] leading-relaxed ${
                  m.role === "user"
                    ? "bg-sky-600 text-white rounded-br-sm whitespace-pre-wrap"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 rounded-bl-sm"
                }`}
              >
                {m.role === "assistant" ? <FormattedMessage text={m.text} /> : m.text}
              </div>

              {m.role === "assistant" && m.id !== "welcome" && (
                <div className="mt-1 flex items-center gap-1 px-1">
                  <button
                    type="button"
                    aria-label="Risposta utile"
                    title="Risposta utile"
                    onClick={() => handleMessageFeedback(m, 1)}
                    className={`p-1 rounded-md transition-colors ${
                      m.feedback === 1
                        ? "text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60"
                        : "text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                    }`}
                  >
                    <ThumbsUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Risposta non utile"
                    title="Risposta non utile"
                    onClick={() => handleMessageFeedback(m, -1)}
                    className={`p-1 rounded-md transition-colors ${
                      m.feedback === -1
                        ? "text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/60"
                        : "text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                    }`}
                  >
                    <ThumbsDown className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {m.ticket && (
                <div className="mt-2 w-full max-w-[95%] sm:max-w-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 rounded-xl p-3.5 text-xs space-y-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5 font-bold text-amber-800 dark:text-amber-300">
                      <Ticket className="w-4 h-4 shrink-0" />
                      <span>Ticket Registrato ({m.ticket.ticketCode})</span>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                        m.ticket.type === "bug"
                          ? "bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300 border-rose-200 dark:border-rose-800"
                          : "bg-sky-100 text-sky-800 dark:bg-sky-950/70 dark:text-sky-300 border-sky-200 dark:border-sky-800"
                      }`}
                    >
                      {m.ticket.type === "bug" ? (
                        <Bug className="w-3 h-3" />
                      ) : (
                        <Lightbulb className="w-3 h-3" />
                      )}
                      {m.ticket.type === "bug" ? "Bug" : "Evolutiva"}
                    </span>
                  </div>
                  <p className="text-slate-700 dark:text-slate-300 font-medium">
                    {m.ticket.title}
                  </p>
                  <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      Ambito: {TICKET_AREA_LABELS[m.ticket.area] || m.ticket.area} · Priorità:{" "}
                      {TICKET_SEVERITY_LABELS[m.ticket.severity] || m.ticket.severity}
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveTab("tickets")}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-semibold transition-colors"
                    >
                      Vai a Segnalazioni
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              )}

              {ext && (
                <div className="mt-2 w-full max-w-[95%] sm:max-w-xl bg-slate-50 dark:bg-slate-950/70 border border-sky-200 dark:border-sky-900/60 rounded-xl p-3.5 text-xs space-y-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                      <Sparkles className="w-3.5 h-3.5" />
                      Estrazione Verbatim
                    </div>
                    {m.applied && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Applicato su Matrice
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="text-[10px] uppercase text-slate-400 block mb-1">
                        Account
                      </label>
                      <select
                        disabled={m.applied || isApplying}
                        value={ext.account_id || (ext.proposedAccountName ? "__NEW__" : "")}
                        onChange={(e) => handleAccountSelectChange(m.id, ext, e.target.value)}
                        className="w-full min-h-[36px] px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs disabled:opacity-60"
                      >
                        {!ext.account_id && !ext.proposedAccountName && (
                          <option value="">— Seleziona Account —</option>
                        )}
                        {(ext.isNewAccountCandidate || ext.proposedAccountName) && (
                          <option value="__NEW__">
                            + Nuovo: {ext.proposedAccountName || "Nuovo Account"}
                          </option>
                        )}
                        {accounts.map((acc) => (
                          <option key={acc.id} value={acc.id}>
                            {acc.accountName}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="text-[10px] uppercase text-slate-400 block mb-1">
                        Centro di Bisogno
                      </label>
                      <select
                        disabled={m.applied || isApplying}
                        value={ext.need_center_name || NEED_CENTER_NAMES[0]}
                        onChange={(e) => handleNeedCenterSelectChange(m.id, ext, e.target.value)}
                        className="w-full min-h-[36px] px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs disabled:opacity-60"
                      >
                        {NEED_CENTER_NAMES.map((nc) => (
                          <option key={nc} value={nc}>
                            {nc}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="text-[10px] uppercase text-slate-400 block mb-1">
                        Ancoraggio
                      </label>
                      <select
                        disabled={m.applied || isApplying}
                        value={ext.ancoraggio || ""}
                        onChange={(e) =>
                          updateMessageExtraction(m.id, {
                            ancoraggio: e.target.value || null
                          })
                        }
                        className="w-full min-h-[36px] px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs disabled:opacity-60"
                      >
                        <option value="">— Invariato —</option>
                        {ANCORAGGI.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="text-[10px] uppercase text-slate-400 block mb-1">
                        Stato Need
                      </label>
                      <select
                        disabled={m.applied || isApplying}
                        value={ext.statoNeed || ""}
                        onChange={(e) =>
                          updateMessageExtraction(m.id, {
                            statoNeed: e.target.value || null
                          })
                        }
                        className="w-full min-h-[36px] px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs disabled:opacity-60"
                      >
                        <option value="">— Invariato —</option>
                        {STATO_NEED.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="text-[10px] uppercase text-slate-400 block mb-1">
                        Presidio
                      </label>
                      <select
                        disabled={m.applied || isApplying}
                        value={ext.presidioAttuale || ""}
                        onChange={(e) =>
                          updateMessageExtraction(m.id, {
                            presidioAttuale: e.target.value || null
                          })
                        }
                        className="w-full min-h-[36px] px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs disabled:opacity-60"
                      >
                        <option value="">— Invariato —</option>
                        {PRESIDIO_ATTUALE.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="text-[10px] uppercase text-slate-400 block mb-1">
                        Prossima Azione
                      </label>
                      <input
                        type="text"
                        disabled={m.applied || isApplying}
                        value={ext.prossimaAzione || ""}
                        onChange={(e) =>
                          updateMessageExtraction(m.id, {
                            prossimaAzione: e.target.value
                          })
                        }
                        placeholder="Descrivi prossima azione..."
                        className="w-full min-h-[36px] px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs disabled:opacity-60"
                      />
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="pt-1 flex flex-wrap items-center gap-2">
                    {!m.applied && ext.account_id && onApplyExtraction && (
                      <button
                        type="button"
                        disabled={isApplying}
                        onClick={() => handleApply(m)}
                        className="min-h-[40px] px-3.5 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        {isApplying ? "Salvataggio..." : "Applica su Matrice"}
                      </button>
                    )}

                    {!m.applied &&
                      !ext.account_id &&
                      ext.proposedAccountName &&
                      onCreateAndApplyExtraction && (
                        <button
                          type="button"
                          disabled={isApplying}
                          onClick={() => handleCreateAndApply(m)}
                          className="min-h-[40px] px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                        >
                          <PlusCircle className="w-4 h-4" />
                          {isApplying
                            ? "Creazione..."
                            : `+ Crea "${ext.proposedAccountName}" e Applica`}
                        </button>
                      )}

                    {targetAccountId && onOpenAccount && (
                      <button
                        type="button"
                        onClick={() => onOpenAccount(targetAccountId)}
                        className="min-h-[40px] px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                      >
                        Apri Scheda
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
        {loading && (
          <div className="text-xs text-slate-400 italic px-1">Salesia sta elaborando...</div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Suggested Prompts Horizontal Strip + Input Bar */}
      <div className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shrink-0">
        <div className="px-3 sm:px-4 pt-2.5 pb-1 flex gap-2 overflow-x-auto no-scrollbar">
          {SUGGESTED_PROMPTS.filter(
            (prompt) => prompt !== "Brief account selezionato" || Boolean(contextAccount)
          ).map((prompt) => (
            <button
              key={prompt}
              type="button"
              disabled={loading}
              onClick={() => sendMessage(prompt)}
              className="shrink-0 px-3 py-1.5 rounded-full text-[11px] font-medium bg-slate-100 hover:bg-sky-50 hover:text-sky-700 dark:bg-slate-800 dark:hover:bg-sky-950/60 dark:text-slate-300 dark:hover:text-sky-400 border border-slate-200 dark:border-slate-700 transition-colors disabled:opacity-50"
            >
              {prompt}
            </button>
          ))}
        </div>

        <form onSubmit={handleSend} className="p-3 sm:p-4 pt-2 flex gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Chiedi a Salesia o incolla un verbatim..."
            className="flex-1 min-w-0 min-h-[44px] px-3.5 sm:px-4 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs sm:text-sm text-slate-900 dark:text-white"
          />
          {speechSupported && (
            <button
              type="button"
              disabled={loading}
              onClick={toggleVoiceInput}
              aria-label={isListening ? "Ferma dettatura vocale" : "Detta verbatim vocale"}
              title={isListening ? "Ferma dettatura vocale" : "Detta verbatim vocale (it-IT)"}
              className={`min-h-[44px] px-3.5 inline-flex items-center justify-center rounded-xl border text-xs sm:text-sm font-semibold shrink-0 transition-colors disabled:opacity-50 ${
                isListening
                  ? "bg-rose-600 hover:bg-rose-700 border-rose-600 text-white animate-pulse"
                  : "bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200"
              }`}
            >
              {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
          )}
          <button
            type="submit"
            disabled={loading}
            className="min-h-[44px] px-4 inline-flex items-center justify-center gap-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white text-xs sm:text-sm font-semibold shrink-0 transition-colors"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">Invia</span>
          </button>
        </form>
      </div>
        </>
      ) : (
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-5 space-y-4">
          {/* Status Filter Pills */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {(
                [
                  { id: "all", label: "Tutti", count: null },
                  { id: "open", label: "Aperti", count: openStageCount },
                  { id: "in_progress", label: "In Lavorazione", count: inProgressStageCount },
                  { id: "closed", label: "Chiusi", count: null }
                ] as { id: TicketFilter; label: string; count: number | null }[]
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setTicketFilter(f.id)}
                  className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                    ticketFilter === f.id
                      ? "bg-sky-600 text-white border-sky-600"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700"
                  }`}
                >
                  <span>{f.label}</span>
                  {f.count !== null && (
                    <span
                      className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                        ticketFilter === f.id
                          ? "bg-white/20 text-white"
                          : "bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200"
                      }`}
                    >
                      {f.count}
                    </span>
                  )}
                </button>
              ))}
            </div>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              {filteredTickets.length} segnalazion{filteredTickets.length === 1 ? "e" : "i"}
            </span>
          </div>

          {filteredTickets.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center space-y-2">
              <Ticket className="w-7 h-7 mx-auto text-slate-400" />
              <p className="text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300">
                Nessuna segnalazione in questa vista
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                Scrivi in chat un problema (es. &ldquo;non riesco a cercare per partita iva&rdquo;) o una richiesta evolutiva (es. &ldquo;vorrei esportare...&rdquo;) per aprire automaticamente un ticket.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredTickets.map((t) => {
                const statusMeta = TICKET_STATUS_META[t.status] || TICKET_STATUS_META.open;
                return (
                  <div
                    key={t.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-3.5 sm:p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-xs font-bold text-slate-800 dark:text-slate-100">
                          {t.ticketCode}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                            t.type === "bug"
                              ? "bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300 border-rose-200 dark:border-rose-800"
                              : "bg-sky-100 text-sky-800 dark:bg-sky-950/70 dark:text-sky-300 border-sky-200 dark:border-sky-800"
                          }`}
                        >
                          {t.type === "bug" ? (
                            <Bug className="w-3 h-3" />
                          ) : (
                            <Lightbulb className="w-3 h-3" />
                          )}
                          {t.type === "bug" ? "Bug" : "Evolutiva"}
                        </span>
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${statusMeta.badgeClass}`}
                        >
                          {statusMeta.label}
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        {TICKET_AREA_LABELS[t.area] || t.area} ·{" "}
                        {TICKET_SEVERITY_LABELS[t.severity] || t.severity}
                      </span>
                    </div>

                    <div className="space-y-1">
                      <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                        {t.title}
                      </h4>
                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                        {t.description}
                      </p>
                    </div>

                    {/* Feedback Team 2° Livello & Azione Eseguita */}
                    <div className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3 space-y-1.5">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                        <ShieldCheck className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                        <span>Feedback Team 2° Livello &amp; Azione Eseguita</span>
                      </div>
                      {t.l2Feedback || t.resolutionAction ? (
                        <div className="space-y-1 text-xs text-slate-700 dark:text-slate-300">
                          {t.l2Feedback && (
                            <p>
                              <strong className="font-semibold">Feedback L2:</strong>{" "}
                              {t.l2Feedback}
                            </p>
                          )}
                          {t.resolutionAction && (
                            <p>
                              <strong className="font-semibold">Azione eseguita:</strong>{" "}
                              {t.resolutionAction}
                            </p>
                          )}
                        </div>
                      ) : (
                        <p className="text-[11px] text-slate-400 italic">
                          In attesa di analisi e riscontro da parte del Team 2° Livello.
                        </p>
                      )}
                    </div>

                    {/* Timeline Transizioni */}
                    {Array.isArray(t.events) && t.events.length > 0 && (
                      <div className="space-y-1.5 pt-1">
                        <div className="flex items-center gap-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          <Clock className="w-3 h-3" />
                          <span>Timeline transizioni</span>
                        </div>
                        <div className="space-y-1 pl-2 border-l-2 border-slate-200 dark:border-slate-700">
                          {t.events.map((ev) => (
                            <div
                              key={ev.id}
                              className="text-[11px] text-slate-600 dark:text-slate-300 flex flex-wrap items-baseline gap-x-1.5"
                            >
                              <span className="font-semibold text-slate-800 dark:text-slate-100">
                                {ev.fromStatus ? `${ev.fromStatus} → ${ev.toStatus}` : ev.toStatus}
                              </span>
                              <span className="text-slate-400">({ev.actor})</span>
                              {ev.note && <span>— {ev.note}</span>}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
