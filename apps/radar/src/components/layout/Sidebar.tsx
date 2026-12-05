import React from "react";
import { LayoutDashboard, Building2, Bot, Swords, Plus, X } from "lucide-react";

export type TabId = "executive" | "account" | "salesia" | "battlecards";

interface SidebarProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  onOpenNewAccount: () => void;
  accountCount: number;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  onOpenNewAccount,
  accountCount,
  isMobileOpen,
  onCloseMobile
}) => {
  const navItems: { id: TabId; label: string; icon: React.ReactNode }[] = [
    { id: "executive", label: "Executive Radar", icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: "account", label: "Account & Matrice", icon: <Building2 className="w-4 h-4" /> },
    { id: "salesia", label: "Salesia Copilot", icon: <Bot className="w-4 h-4" /> },
    { id: "battlecards", label: "Battlecards", icon: <Swords className="w-4 h-4" /> }
  ];

  const handleSelect = (tab: TabId) => {
    onSelectTab(tab);
    onCloseMobile();
  };

  const handleNewAccount = () => {
    onCloseMobile();
    onOpenNewAccount();
  };

  const renderContent = (isDrawer: boolean) => (
    <div className="flex flex-col justify-between h-full">
      <div>
        <div className="flex items-center justify-between gap-2 px-2 py-2 mb-6">
          <div className="flex items-center gap-2.5">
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
          {isDrawer && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Chiudi menu"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        <nav className="space-y-1">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`w-full min-h-[44px] flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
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
          onClick={handleNewAccount}
          className="w-full min-h-[44px] flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold shadow-sm transition-colors"
        >
          <Plus className="w-4 h-4" />
          Nuovo Account
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex-col p-4 no-print">
        {renderContent(false)}
      </aside>

      {/* Mobile/Tablet Slide-Over Drawer */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex no-print"
          role="dialog"
          aria-modal="true"
          aria-label="Menu di navigazione"
        >
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm transition-opacity"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 w-72 max-w-[82vw] h-full bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 p-4 shadow-2xl flex flex-col">
            {renderContent(true)}
          </aside>
        </div>
      )}
    </>
  );
};
