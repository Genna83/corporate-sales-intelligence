import React from "react";
import { LayoutDashboard, Building2, Bot, Swords, Plus } from "lucide-react";

export type TabId = "executive" | "account" | "salesia" | "battlecards";

interface SidebarProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  onOpenNewAccount: () => void;
  accountCount: number;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  onOpenNewAccount,
  accountCount
}) => {
  const navItems: { id: TabId; label: string; icon: React.ReactNode }[] = [
    { id: "executive", label: "Executive Radar", icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: "account", label: "Account & Matrice", icon: <Building2 className="w-4 h-4" /> },
    { id: "salesia", label: "Salesia Copilot", icon: <Bot className="w-4 h-4" /> },
    { id: "battlecards", label: "Battlecards", icon: <Swords className="w-4 h-4" /> }
  ];

  return (
    <aside className="w-64 shrink-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col justify-between p-4 no-print">
      <div>
        <div className="flex items-center gap-2.5 px-2 py-2 mb-6">
          <div className="w-8 h-8 rounded-lg bg-sky-600 text-white flex items-center justify-center font-bold text-sm shadow-sm">
            CR
          </div>
          <div>
            <div className="text-sm font-bold text-slate-900 dark:text-white leading-tight">
              Corporate Radar
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Account Intelligence v3.0
            </div>
          </div>
        </div>

        <nav className="space-y-1">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  active
                    ? "bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-400"
                    : "text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800/70"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  {item.icon}
                  {item.label}
                </span>
                {item.id === "account" && (
                  <span className="text-xs font-mono-num px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                    {accountCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={onOpenNewAccount}
          className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold shadow-sm transition-colors"
        >
          <Plus className="w-4 h-4" />
          Nuovo Account
        </button>
      </div>
    </aside>
  );
};
