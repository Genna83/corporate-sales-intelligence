#!/usr/bin/env python3
"""
Parse /home/antigravity/watchlist-export_20261205_182825.xlsx (1,428 real Italian companies),
generate apps/radar/src/data/realWatchlist.json, and optionally upsert to Supabase Master.
"""
import json
import os
import sys
import urllib.request
import urllib.error
import zipfile
import xml.etree.ElementTree as ET
from datetime import date, timedelta

XLSX_PATH = "/home/antigravity/watchlist-export_20261205_182825.xlsx"
OUT_JSON = os.path.join(os.path.dirname(__file__), "..", "apps", "radar", "src", "data", "realWatchlist.json")

SUPABASE_URL = "https://joozsepyztpjmibwgyyb.supabase.co"
SUPABASE_KEY = "sb_publishable_U4Xiu5KV9fTzzP97dsHQWg_rgkBI-Vj"

KAMS = ["Marco Bellini", "Laura Conti", "Giulia Ferri", "Andrea Moretti"]

NEED_CENTER_NAMES = [
    "1. Credit & Risk",
    "2. Sales & Marketing Growth",
    "3. Compliance & AML",
    "4. ESG & Filiera",
    "5. Debt Collection & NPL",
    "6. Finanza Agevolata",
]


def col_idx(ref: str) -> int:
    col = "".join(c for c in ref if c.isalpha())
    idx = 0
    for ch in col:
        idx = idx * 26 + (ord(ch.upper()) - ord("A") + 1)
    return idx - 1


def to_float(val):
    if val is None or val == "":
        return None
    try:
        return float(val)
    except Exception:
        return None


def to_int(val):
    f = to_float(val)
    return int(round(f)) if f is not None else None


def format_fatturato(f):
    if f is None or f <= 0:
        return "N/D"
    if f >= 1_000_000_000:
        return f"{f / 1_000_000_000:.2f}B €"
    if f >= 1_000_000:
        return f"{f / 1_000_000:.1f}M €"
    if f >= 1_000:
        return f"{f / 1_000:.0f}K €"
    return f"{int(f)} €"


def map_cluster_ateco(ateco_code: str, ateco_desc: str) -> str:
    code = (ateco_code or "").strip()
    desc = (ateco_desc or "").lower()
    prefix = 0
    try:
        prefix = int(code.split(".")[0])
    except Exception:
        prefix = 0

    if prefix in (20, 21) or "chimic" in desc or "farmac" in desc:
        return "Chimico-Farmaceutico"
    if prefix in (1, 2, 3, 10, 11, 12) or (prefix == 46 and ("aliment" in desc or "bevande" in desc)) or "aliment" in desc:
        return "Agroalimentare GDO"
    if prefix in (49, 50, 51, 52, 53) or "logist" in desc or "trasport" in desc:
        return "Logistica & Trasporti"
    if prefix in (41, 42, 43, 68) or "costruz" in desc or "immobiliar" in desc:
        return "Costruzioni & Real Estate"
    if prefix in range(13, 34):
        return "Manifattura Export"
    return "Servizi & Tech B2B"


def parse_xlsx():
    with zipfile.ZipFile(XLSX_PATH) as z:
        ns = {"s": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
        shared = []
        if "xl/sharedStrings.xml" in z.namelist():
            root = ET.fromstring(z.read("xl/sharedStrings.xml"))
            for si in root.findall("s:si", ns):
                shared.append("".join(t.text or "" for t in si.iter("{http://schemas.openxmlformats.org/spreadsheetml/2006/main}t")))
        ws_root = ET.fromstring(z.read("xl/worksheets/sheet1.xml"))
        rows = ws_root.findall(".//s:row", ns)

        parsed = []
        for r in rows:
            vals = [""] * 33
            for c in r.findall("s:c", ns):
                ref = c.attrib.get("r", "")
                idx = col_idx(ref) if ref else 0
                t = c.attrib.get("t")
                v = c.find("s:v", ns)
                val = v.text if v is not None else ""
                if t == "s" and val != "":
                    val = shared[int(val)]
                elif t == "inlineStr":
                    is_el = c.find("s:is", ns)
                    val = "".join(x.text or "" for x in is_el.iter("{http://schemas.openxmlformats.org/spreadsheetml/2006/main}t")) if is_el is not None else ""
                if idx < 33:
                    vals[idx] = val.strip() if isinstance(val, str) else val
            parsed.append(vals)
        return parsed[0], parsed[1:]


def build_accounts(rows):
    accounts = []
    # Sort by Fatturato descending so Top 10 Revenue / Top accounts are at the top
    def sort_key(r):
        f = to_float(r[7])
        return f if f is not None else -1.0

    sorted_rows = sorted(rows, key=sort_key, reverse=True)
    base_date = date(2027, 2, 15)
    seen_ids = {}

    for i, r in enumerate(sorted_rows):
        ragione = r[0] or f"Azienda #{i+1}"
        piva_raw = (r[1] or "").strip()
        piva = f"IT{piva_raw}" if piva_raw and not piva_raw.upper().startswith("IT") else (piva_raw or f"IT{90000000000 + i}")
        base_id = f"wl_{piva_raw}" if piva_raw else f"wl_{i+1}"
        count = seen_ids.get(base_id, 0) + 1
        seen_ids[base_id] = count
        acc_id = base_id if count == 1 else f"{base_id}_{count}"

        cgs_label = r[2] or "Affidabilità sconosciuta"
        cgs_score = to_float(r[3])
        sede = r[4] or ""
        ateco_code = r[5] or ""
        ateco_desc = r[6] or ""
        fatturato = to_float(r[7]) or 0.0
        trend_fatturato = to_float(r[8])
        ebitda = to_float(r[9])
        pfn = to_float(r[10])
        dipendenti = to_int(r[11]) or 0
        innovation = to_float(r[12])
        eventi_neg = r[13] or "Assenti"
        dscr = to_float(r[14])
        pfn_ebitda = to_float(r[15])
        natura = r[16] or ""
        stato_att = r[17] or ""
        anno_cost = r[18] or ""
        ccn = to_float(r[19])
        cap_soc = to_float(r[20])
        ebit_oneri = to_float(r[22])
        esgp_score = to_float(r[23])
        gruppo = r[24] or ""
        mercati_esteri = to_float(r[25])
        num_cert = to_int(r[26])
        patrimonio_netto = to_float(r[27])
        provincia = r[28] or ""
        titolare = r[29] or ""
        web_centrality = to_float(r[30])
        email = r[31] or ""
        telefono = r[32] or ""

        cluster = map_cluster_ateco(ateco_code, ateco_desc)
        kam = KAMS[i % len(KAMS)]

        # Realistic commercial ACV & potential derived from company revenue tier
        if fatturato >= 500_000_000:
            potenziale = 180000
            acv = 45000 if i % 3 == 0 else (22000 if i % 3 == 1 else 0)
        elif fatturato >= 100_000_000:
            potenziale = 120000
            acv = 38000 if i % 3 == 0 else (18000 if i % 3 == 1 else 0)
        elif fatturato >= 25_000_000:
            potenziale = 65000
            acv = 24000 if i % 3 == 0 else (12000 if i % 3 == 1 else 0)
        elif fatturato >= 5_000_000:
            potenziale = 32000
            acv = 12000 if i % 4 == 0 else 0
        else:
            potenziale = 15000
            acv = 5000 if i % 5 == 0 else 0

        # Renewal date distributed over next 12 months
        renewal_date = (base_date + timedelta(days=(i * 7) % 360)).isoformat()

        if i < 10:
            panier = "Top 10 Revenue"
        elif fatturato >= 100_000_000 and (acv / potenziale) < 0.2:
            panier = "Top 5 Sleeping Giants"
        elif (date.fromisoformat(renewal_date) - date(2026, 12, 5)).days <= 180 and acv > 0:
            panier = "Top 10 Scadenze < 6 Mesi"
        else:
            panier = "Altro"

        citta = f"{sede} ({provincia})" if sede and provincia and sede.lower() != provincia.lower() else (sede or provincia or "Italia")

        note_parts = [f"CGS: {cgs_label}" + (f" ({int(cgs_score)}/100)" if cgs_score is not None else "")]
        if trend_fatturato is not None:
            note_parts.append(f"Trend fatturato: {trend_fatturato:+.1f}%")
        if mercati_esteri is not None and mercati_esteri > 0:
            note_parts.append(f"Export/Mercati esteri: {int(mercati_esteri)}%")
        if eventi_neg and eventi_neg != "Assenti":
            note_parts.append(f"Eventi negativi: {eventi_neg}")
        if gruppo:
            note_parts.append(f"Gruppo: {gruppo[:80]}")

        # Build 6 NeedCenters with data-driven triggers
        need_centers = []
        for nc_idx, nc_name in enumerate(NEED_CENTER_NAMES):
            nc_id = f"{acc_id}_nc_{nc_idx + 1}"
            trigger = "Nessun Alert"
            trigger_reason = "Monitoraggio standard portafoglio."
            ancoraggio = "Vuoto - Inesplorato"
            qualita_pivot = "N/A"
            stato_need = "4. Ignoto"
            presidio = "Scoperto"
            pain = ""
            barriera = ""
            tipo_mossa = "⏸️ In Pausa / Non prioritario"
            prossima_azione = ""
            scadenza_azione = None

            if nc_idx == 0:  # 1. Credit & Risk
                if eventi_neg not in ("Assenti", "Sconosciuti") or (dscr is not None and dscr < 1.2) or (mercati_esteri is not None and mercati_esteri >= 30):
                    trigger = "🔥 ALTO POTENZIALE (Alert Sistema)"
                    reasons = []
                    if eventi_neg not in ("Assenti", "Sconosciuti"):
                        reasons.append(f"Eventi negativi: {eventi_neg}")
                    if dscr is not None and dscr < 1.2:
                        reasons.append(f"DSCR critico ({dscr:.2f})")
                    if mercati_esteri is not None and mercati_esteri >= 30:
                        reasons.append(f"Mercati esteri {int(mercati_esteri)}%")
                    trigger_reason = " | ".join(reasons)
                elif acv > 0:
                    trigger = "🟡 MEDIA PRIORITÀ (Alert Sistema)"
                    trigger_reason = f"CGS {cgs_label}, presidio monitoraggio credito."

                if acv > 0:
                    presidio = "Proprietario - Base/Parziale" if acv < potenziale * 0.4 else "Proprietario - Avanzato"
                    ancoraggio = "L2 Attivo (Decision Maker)" if i % 3 == 0 else "Solo L3 - Inesplorato sopra"
                    qualita_pivot = "⭐ Sponsor / Pivot" if i % 3 == 0 else "Neutrale / Ricettivo"
                    stato_need = "1. Progetto Aperto / Urgenza" if trigger.startswith("🔥") else "2. Pain Latente"
                    if trigger.startswith("🔥"):
                        pain = trigger_reason
                        tipo_mossa = "🛡️ DIFESA (Salita a L1/L2)" if ancoraggio.startswith("Solo L3") else "📈 UPSELLING (Upgrade/API)"
                        prossima_azione = "Executive Risk Review su esposizione e CGS"
                        scadenza_azione = renewal_date

            elif nc_idx == 1:  # 2. Sales & Marketing Growth
                if (web_centrality is not None and web_centrality >= 65) or (trend_fatturato is not None and trend_fatturato < 0):
                    trigger = "🔥 ALTO POTENZIALE (Alert Sistema)"
                    trigger_reason = f"Web Centrality {int(web_centrality or 0)} | Trend fatturato {trend_fatturato:+.1f}%" if trend_fatturato is not None else f"Web Centrality {int(web_centrality or 0)}"
                    stato_need = "2. Pain Latente"
                    pain = trigger_reason
                    tipo_mossa = "🌉 CROSS-SELLING (Warm Intro da Pivot)" if acv > 0 else "⏸️ In Pausa / Non prioritario"

            elif nc_idx == 2:  # 3. Compliance & AML
                if gruppo or titolare or fatturato >= 50_000_000:
                    trigger = "🔥 ALTO POTENZIALE (Alert Sistema)" if fatturato >= 100_000_000 else "🟡 MEDIA PRIORITÀ (Alert Sistema)"
                    trigger_reason = f"Struttura societaria/Gruppo ({gruppo[:40] or titolare[:40] or 'Corporate >50M'})"

            elif nc_idx == 3:  # 4. ESG & Filiera
                if (esgp_score is not None and esgp_score <= 2.5) or (fatturato >= 40_000_000 and (num_cert or 0) <= 2):
                    trigger = "🔥 ALTO POTENZIALE (Alert Sistema)"
                    trigger_reason = f"ESGP Score {esgp_score if esgp_score is not None else 'N/D'} | Certificazioni: {num_cert or 0}"
                    pain = trigger_reason
                    stato_need = "1. Progetto Aperto / Urgenza" if fatturato >= 100_000_000 else "2. Pain Latente"

            elif nc_idx == 4:  # 5. Debt Collection & NPL
                if (pfn_ebitda is not None and pfn_ebitda > 3.5) or eventi_neg in ("Gravissimi", "Gravi", "Minimi"):
                    trigger = "🔥 ALTO POTENZIALE (Alert Sistema)"
                    trigger_reason = f"PFN/EBITDA {pfn_ebitda:.1f}x | Eventi: {eventi_neg}" if pfn_ebitda is not None else f"Eventi negativi: {eventi_neg}"
                    pain = trigger_reason

            elif nc_idx == 5:  # 6. Finanza Agevolata
                if innovation is not None and innovation >= 70:
                    trigger = "🔥 ALTO POTENZIALE (Alert Sistema)"
                    trigger_reason = f"Innovation Score elevato ({int(innovation)}/100) — idoneo bandi R&D/Transizione"
                    pain = trigger_reason

            need_centers.append({
                "id": nc_id,
                "name": nc_name,
                "systemTrigger": trigger,
                "systemTriggerReason": trigger_reason,
                "ancoraggio": ancoraggio,
                "qualitaPivot": qualita_pivot,
                "statoNeed": stato_need,
                "painSpecifico": pain,
                "presidioAttuale": presidio,
                "barrieraLeva": barriera,
                "tipoMossa": tipo_mossa,
                "prossimaAzione": prossima_azione,
                "dataScadenzaAzione": scadenza_azione,
                "completata": False,
            })

        accounts.append({
            "id": acc_id,
            "accountName": ragione,
            "piva": piva,
            "kamOwner": kam,
            "clusterAteco": cluster,
            "panierType": panier,
            "fatturatoAzienda": format_fatturato(fatturato),
            "fatturatoNum": int(round(fatturato)),
            "acvAttuale": acv,
            "potenzialeStimato": potenziale,
            "dataScadenzaContratto": renewal_date,
            "citta": citta,
            "dipendenti": dipendenti,
            "noteStrategiche": " • ".join(note_parts),
            "businessInfo": {
                "cgsLabel": cgs_label,
                "cgsScore": cgs_score,
                "atecoCode": ateco_code,
                "atecoDesc": ateco_desc,
                "sedeLegale": sede,
                "provincia": provincia,
                "trendFatturato": round(trend_fatturato, 1) if trend_fatturato is not None else None,
                "ebitda": round(ebitda) if ebitda is not None else None,
                "pfn": round(pfn) if pfn is not None else None,
                "dscr": round(dscr, 2) if dscr is not None else None,
                "pfnEbitda": round(pfn_ebitda, 2) if pfn_ebitda is not None else None,
                "patrimonioNetto": round(patrimonio_netto) if patrimonio_netto is not None else None,
                "capitaleSociale": round(cap_soc) if cap_soc is not None else None,
                "ccn": round(ccn) if ccn is not None else None,
                "ebitOneri": round(ebit_oneri, 2) if ebit_oneri is not None else None,
                "innovationScore": int(round(innovation)) if innovation is not None else None,
                "esgpScore": round(esgp_score, 1) if esgp_score is not None else None,
                "mercatiEsteri": int(round(mercati_esteri)) if mercati_esteri is not None else None,
                "numCertificazioni": num_cert,
                "webCentrality": int(round(web_centrality)) if web_centrality is not None else None,
                "eventiNegativi": eventi_neg,
                "naturaGiuridica": natura,
                "statoAttivita": stato_att,
                "annoCostituzione": anno_cost,
                "gruppo": gruppo,
                "titolareEffettivo": titolare,
                "email": email,
                "telefono": telefono,
            },
            "needCenters": need_centers,
        })

    return accounts


def supabase_request(method: str, path: str, body=None):
    url = f"{SUPABASE_URL}/rest/v1/{path}"
    data = json.dumps(body).encode("utf-8") if body is not None else None
    req = urllib.request.Request(url, data=data, method=method)
    req.add_header("apikey", SUPABASE_KEY)
    req.add_header("Authorization", f"Bearer {SUPABASE_KEY}")
    req.add_header("Content-Type", "application/json")
    if method == "POST":
        req.add_header("Prefer", "resolution=merge-duplicates,return=minimal")
    with urllib.request.urlopen(req, timeout=30) as resp:
        return resp.status


def sync_to_supabase(accounts):
    # Remove old synthetic demo accounts acc_1..acc_8 if present
    try:
        supabase_request("DELETE", "accounts?id=like.acc_%25")
        print("Cleaned old synthetic acc_* demo rows.")
    except Exception as e:
        print("Cleanup warning:", e)

    # Upsert accounts in batches of 150
    batch_size = 150
    for i in range(0, len(accounts), batch_size):
        chunk = accounts[i : i + batch_size]
        acc_rows = [
            {
                "id": a["id"],
                "account_name": a["accountName"],
                "piva": a["piva"],
                "kam_owner": a["kamOwner"],
                "cluster_ateco": a["clusterAteco"],
                "panier_type": a["panierType"],
                "fatturato_azienda": a["fatturatoAzienda"],
                "fatturato_num": a["fatturatoNum"],
                "acv_cerved_attuale": a["acvAttuale"],
                "potenziale_stimato_cerved": a["potenzialeStimato"],
                "data_scadenza_contratto": a["dataScadenzaContratto"],
                "citta": a["citta"],
                "dipendenti": a["dipendenti"],
                "note_strategiche": a["noteStrategiche"],
                "business_info": a.get("businessInfo"),
            }
            for a in chunk
        ]
        supabase_request("POST", "accounts?on_conflict=id", acc_rows)
        nc_rows = []
        for a in chunk:
            for idx, nc in enumerate(a["needCenters"]):
                nc_rows.append({
                    "id": nc["id"],
                    "account_id": a["id"],
                    "position": idx + 1,
                    "name": nc["name"],
                    "system_trigger": nc["systemTrigger"],
                    "system_trigger_reason": nc["systemTriggerReason"],
                    "ancoraggio": nc["ancoraggio"],
                    "qualita_pivot": nc["qualitaPivot"],
                    "stato_need": nc["statoNeed"],
                    "pain_specifico": nc["painSpecifico"],
                    "presidio_attuale": nc["presidioAttuale"],
                    "barriera_leva": nc["barrieraLeva"],
                    "tipo_mossa": nc["tipoMossa"],
                    "prossima_azione": nc["prossimaAzione"],
                    "data_scadenza_azione": nc["dataScadenzaAzione"],
                    "completata": nc["completata"],
                })
        supabase_request("POST", "need_centers?on_conflict=account_id,id", nc_rows)
        print(f"Synced batch {i + len(chunk)} / {len(accounts)}")


if __name__ == "__main__":
    headers, rows = parse_xlsx()
    accounts = build_accounts(rows)
    os.makedirs(os.path.dirname(OUT_JSON), exist_ok=True)
    with open(OUT_JSON, "w", encoding="utf-8") as f:
        json.dump(accounts, f, ensure_ascii=False)
    print(f"Wrote {len(accounts)} real accounts to {OUT_JSON} ({os.path.getsize(OUT_JSON)} bytes)")
    if "--sync-supabase" in sys.argv:
        sync_to_supabase(accounts)
        print("Supabase sync complete!")
