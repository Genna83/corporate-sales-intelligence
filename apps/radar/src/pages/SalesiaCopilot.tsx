import React, { useState } from "react";
import { Account } from "../types/domain";
import { processSalesiaMessage } from "../engine/salesia";
import { BATTLECARDS } from "../data/battlecards";
import { Settings, Send } from "lucide-react";

interface SalesiaCopilotProps {
  accounts: Account[];
  selectedAccountId: string;
  onOpenSettings: () => void;
}

interface ChatMsg {
  id: string;
  role: "user" | "assistant";
  text: string;
}

export const SalesiaCopilot: React.FC<SalesiaCopilotProps> = ({
  accounts,
  selectedAccountId,
  onOpenSettings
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

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = input.trim();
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
      setMessages((prev) => [
        ...prev,
        { id: String(Date.now() + 1), role: "assistant", text: replyText }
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

  return (
    <div className="flex flex-col h-[calc(100vh-11rem)] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm overflow-hidden">
      <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Salesia AI Copilot
          </h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Edge Function salesia-llm + fallback deterministico locale
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenSettings}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <Settings className="w-3.5 h-3.5" />
          Configura LLM
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-5 space-y-4">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`max-w-2xl rounded-2xl px-4 py-3 text-xs whitespace-pre-wrap leading-relaxed ${
                m.role === "user"
                  ? "bg-sky-600 text-white"
                  : "bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200"
              }`}
            >
              {m.text}
            </div>
          </div>
        ))}
        {loading && (
          <div className="text-xs text-slate-400 italic">Salesia sta elaborando...</div>
        )}
      </div>

      <form
        onSubmit={handleSend}
        className="p-4 border-t border-slate-200 dark:border-slate-800 flex gap-2"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Chiedi a Salesia (es. 'Brief su Rossi Meccanica' o 'Top 3 priorità')..."
          className="flex-1 px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
        />
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white text-xs font-semibold"
        >
          <Send className="w-3.5 h-3.5" />
          Invia
        </button>
      </form>
    </div>
  );
};
