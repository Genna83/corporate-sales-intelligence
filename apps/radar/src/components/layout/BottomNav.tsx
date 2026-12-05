import React from "react";
import { LayoutDashboard, Building2, Crosshair, Bot, Swords } from "lucide-react";
import { TabId } from "./Sidebar";

interface BottomNavProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  accountCount: number;
  radarCount?: number;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  onSelectTab,
  accountCount,
  radarCount
}) => {
  const items: { id: TabId; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: "executive", label: "Dashboard", icon: <LayoutDashboard className="w-5 h-5" /> },
    {
      id: "account",
      label: "Account",
      icon: <Building2 className="w-5 h-5" />,
      badge: accountCount
    },
    {
      id: "radar",
      label: "Radar",
      icon: <Crosshair className="w-5 h-5" />,
      badge: radarCount
    },
    { id: "salesia", label: "Salesia AI", icon: <Bot className="w-5 h-5" /> },
    { id: "battlecards", label: "Battlecard", icon: <Swords className="w-5 h-5" /> }
  ];

  return (
    <nav
      aria-label="Navigazione principale mobile"
      className="bottom-nav lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 pb-[env(safe-area-inset-bottom)] no-print"
    >
      <div className="grid grid-cols-5 h-16">
        {items.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[44px] px-1 transition-colors ${
                active
                  ? "text-sky-600 dark:text-sky-400"
                  : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              {active && (
                <span className="absolute top-0 inset-x-4 h-0.5 rounded-full bg-sky-600 dark:bg-sky-400" />
              )}
              <span className="relative inline-flex items-center justify-center">
                {item.icon}
                {item.badge !== undefined && (
                  <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-sky-600 text-white text-[9px] font-mono-num font-bold flex items-center justify-center leading-none pointer-events-none">
                    {item.badge > 99 ? "99+" : item.badge}
                  </span>
                )}
              </span>
              <span className="text-[10px] font-semibold tracking-tight leading-none mt-0.5">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
