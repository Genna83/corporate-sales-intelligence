import React, { useState, useRef, useEffect } from "react";
import { Account } from "../types/domain";
import { processSalesiaMessage } from "../engine/salesia";
import { BATTLECARDS } from "../data/battlecards";
import { Send, Sparkles, Bot } from "lucide-react";

interface SalesiaCopilotProps {
  accounts: Account[];
  selectedAccountId: string;
}

interface VerbatimExtraction {
  account_name?: string | null;
  proposedAccountName?: string | null;
  need_center_name?: string | null;
  ancoraggio?: string | null;
  qualitaPivot?: string | null;
  presidioAttuale?: string | null;
  prossimaAzione?: string | null;
  dataScadenzaAzione?: string | null;
}

interface ChatMsg {
  id: string;
  role: "user" | "assistant";
  text: string;
  extraction?: VerbatimExtraction | null;
}

const SUGGESTED_PROMPTS = [
  "Top 3 priorità portafoglio",
  "Brief account selezionato",
  "Quali account sono a rischio churn?",
  "Azioni scadute o urgenti",
  "Opportunità warm cross-sell"
];

export const SalesiaCopilot: React.FC<SalesiaCopilotProps> = ({
  accounts,
  selectedAccountId
}) => {
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      id: "welcome",
      role: "assistant",
      text: "Ciao! Sono Salesia AI. Chiedimi un brief su un account, le priorità di rinnovo o incolla un verbatim di call commerciale."
    }
  ]);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const sendMessage = async (textToSend: string) => {
    const q = textToSend.trim();
    if (!q || loading) return;

    const userMsg: ChatMsg = { id: String(Date.now()), role: "user", text: q };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    try {
      const chatHistory = messages.slice(-10).map((m) => ({ role: m.role, text: m.text }));
      const res: any = await processSalesiaMessage(
        q,
        accounts,
        selectedAccountId,
        BATTLECARDS,
        chatHistory
      );
      const replyText =
        typeof res === "string"
          ? res
          : res?.reply || res?.answer || res?.text || JSON.stringify(res);
      const extraction: VerbatimExtraction | null =
        res?.intent === "verbatim" && res?.extraction ? res.extraction : null;

      setMessages((prev) => [
        ...prev,
        { id: String(Date.now() + 1), role: "assistant", text: replyText, extraction }
      ]);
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

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  return (
    <div className="flex flex-col h-[calc(100dvh-10.25rem)] lg:h-[calc(100vh-8.5rem)] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm overflow-hidden">
      {/* Header */}
      <div className="px-4 sm:px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2.5 shrink-0">
        <div className="w-8 h-8 rounded-lg bg-sky-100 dark:bg-sky-950/70 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
          <Bot className="w-4 h-4" />
        </div>
        <div className="min-w-0">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
            Salesia AI Copilot
          </h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
            Senior Sales Coach &amp; Account Strategist
          </p>
        </div>
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto p-3.5 sm:p-5 space-y-3.5">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex flex-col ${m.role === "user" ? "items-end" : "items-start"}`}
          >
            <div
              className={`max-w-[88%] sm:max-w-2xl rounded-2xl px-3.5 sm:px-4 py-2.5 sm:py-3 text-xs sm:text-[13px] whitespace-pre-wrap leading-relaxed ${
                m.role === "user"
                  ? "bg-sky-600 text-white rounded-br-sm"
                  : "bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 rounded-bl-sm"
              }`}
            >
              {m.text}
            </div>

            {m.extraction && (
              <div className="mt-2 w-full max-w-[92%] sm:max-w-xl bg-slate-50 dark:bg-slate-950/70 border border-sky-200 dark:border-sky-900/60 rounded-xl p-3.5 text-xs space-y-2">
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                  <Sparkles className="w-3.5 h-3.5" />
                  Estrazione Verbatim
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {(m.extraction.account_name || m.extraction.proposedAccountName) && (
                    <div>
                      <span className="text-[10px] uppercase text-slate-400 block">Account</span>
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {m.extraction.account_name || m.extraction.proposedAccountName}
                      </span>
                    </div>
                  )}
                  {m.extraction.need_center_name && (
                    <div>
                      <span className="text-[10px] uppercase text-slate-400 block">
                        Centro di Bisogno
                      </span>
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {m.extraction.need_center_name}
                      </span>
                    </div>
                  )}
                  {m.extraction.ancoraggio && (
                    <div>
                      <span className="text-[10px] uppercase text-slate-400 block">Ancoraggio</span>
                      <span className="text-slate-700 dark:text-slate-200">
                        {m.extraction.ancoraggio}
                      </span>
                    </div>
                  )}
                  {m.extraction.qualitaPivot && (
                    <div>
                      <span className="text-[10px] uppercase text-slate-400 block">Pivot</span>
                      <span className="text-slate-700 dark:text-slate-200">
                        {m.extraction.qualitaPivot}
                      </span>
                    </div>
                  )}
                  {m.extraction.presidioAttuale && (
                    <div>
                      <span className="text-[10px] uppercase text-slate-400 block">Presidio</span>
                      <span className="text-slate-700 dark:text-slate-200">
                        {m.extraction.presidioAttuale}
                      </span>
                    </div>
                  )}
                  {m.extraction.prossimaAzione && (
                    <div className="sm:col-span-2">
                      <span className="text-[10px] uppercase text-slate-400 block">
                        Prossima Azione
                      </span>
                      <span className="text-slate-700 dark:text-slate-200">
                        {m.extraction.prossimaAzione}
                        {m.extraction.dataScadenzaAzione
                          ? ` (${m.extraction.dataScadenzaAzione})`
                          : ""}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        ))}
        {loading && (
          <div className="text-xs text-slate-400 italic px-1">Salesia sta elaborando...</div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Suggested Prompts Horizontal Strip + Input Bar */}
      <div className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shrink-0">
        <div className="px-3 sm:px-4 pt-2.5 pb-1 flex gap-2 overflow-x-auto no-scrollbar">
          {SUGGESTED_PROMPTS.map((prompt) => (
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
    </div>
  );
};
