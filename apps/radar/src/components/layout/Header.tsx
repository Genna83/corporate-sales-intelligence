import React, { useRef, useState } from "react";
import {
  Download,
  Upload,
  Camera,
  Sun,
  Moon,
  Printer,
  Menu,
  SlidersHorizontal,
  ChevronUp,
  Search,
  X,
  LogOut
} from "lucide-react";
import { TabId } from "./Sidebar";
import { Account } from "../../types/domain";
import { formatCurrency } from "../../engine/constants";

interface HeaderProps {
  activeTab: TabId;
  theme: "dark" | "light";
  onToggleTheme: () => void;
  onSaveSnapshot: () => void;
  onExportJson: () => void;
  onImportJson: (file: File) => void;
  kamFilter: string;
  onKamFilterChange: (kam: string) => void;
  kamOptions: string[];
  searchQuery: string;
  onSearchQueryChange: (query: string) => void;
  accounts: Account[];
  onSelectAccountFromSearch: (accountId: string) => void;
  onOpenMobileMenu: () => void;
  onLogout?: () => void;
}

const TAB_TITLES: Record<TabId, string> = {
  executive: "Executive Radar",
  account: "Account & Matrice",
  radar: "Radar & To-Do",
  salesia: "Salesia AI",
  battlecards: "Battlecards"
};

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  theme,
  onToggleTheme,
  onSaveSnapshot,
  onExportJson,
  onImportJson,
  kamFilter,
  onKamFilterChange,
  kamOptions,
  searchQuery,
  onSearchQueryChange,
  accounts,
  onSelectAccountFromSearch,
  onOpenMobileMenu,
  onLogout
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [mobileToolsOpen, setMobileToolsOpen] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);

  const trimmedQuery = searchQuery.trim().toLowerCase();
  const autocompleteMatches =
    searchFocused && trimmedQuery.length >= 2
      ? accounts
          .filter(
            (a) =>
              a.accountName.toLowerCase().includes(trimmedQuery) ||
              (a.piva || "").toLowerCase().includes(trimmedQuery) ||
              (a.citta || "").toLowerCase().includes(trimmedQuery) ||
              (a.businessInfo?.gruppo || "").toLowerCase().includes(trimmedQuery)
          )
          .slice(0, 8)
      : [];

  return (
    <header
      id="global-filter-bar"
      className="sticky top-0 z-20 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-3 sm:px-6 py-2.5 lg:py-3 no-print"
    >
      {/* Top Bar */}
      <div className="flex flex-wrap lg:flex-nowrap items-center justify-between gap-2 lg:gap-3">
        {/* Mobile: Hamburger + Compact Title */}
        <div className="flex items-center gap-2 min-w-0 lg:hidden">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Apri menu"
            className="min-h-[44px] min-w-[44px] -ml-1.5 flex items-center justify-center rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
              {TAB_TITLES[activeTab]}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {kamFilter === "ALL" ? "Tutti i KAM" : `KAM: ${kamFilter}`}
            </div>
          </div>
        </div>

        {/* Desktop: KAM Filter */}
        <div className="hidden lg:flex items-center gap-2.5 shrink-0">
          <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Filtro KAM:
          </label>
          <select
            value={kamFilter}
            onChange={(e) => onKamFilterChange(e.target.value)}
            className="text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 px-2.5 py-1.5"
          >
            <option value="ALL">Tutti i KAM</option>
            {kamOptions.map((kam) => (
              <option key={kam} value={kam}>
                {kam}
              </option>
            ))}
          </select>
        </div>

        {/* Global Search Bar with Dynamic Autocomplete Dropdown */}
        <div className="order-3 w-full lg:order-none lg:flex-1 lg:max-w-md relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
            onKeyDown={(e) => {
              if (e.key === "Escape") setSearchFocused(false);
            }}
            onChange={(e) => {
              onSearchQueryChange(e.target.value);
              setSearchFocused(true);
            }}
            placeholder="Cerca azienda, P.IVA, città, ATECO, gruppo..."
            aria-label="Ricerca globale account"
            className="w-full min-h-[38px] lg:min-h-[34px] pl-8 pr-8 py-1.5 text-xs rounded-xl lg:rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500/40 focus:border-sky-500 transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchQueryChange("")}
              aria-label="Cancella ricerca"
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-700/60 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}

          {autocompleteMatches.length > 0 && (
            <div className="absolute left-0 right-0 top-full mt-1.5 z-40 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {autocompleteMatches.map((acc) => (
                <button
                  key={acc.id}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    onSelectAccountFromSearch(acc.id);
                    setSearchFocused(false);
                  }}
                  className="w-full text-left px-3 py-2.5 hover:bg-sky-50 dark:hover:bg-sky-950/50 transition-colors flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {acc.accountName}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {acc.piva} · {acc.citta}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-[11px] font-mono-num font-bold text-sky-600 dark:text-sky-400">
                      {formatCurrency(acc.acvAttuale)}
                    </div>
                    <div className="text-[10px] text-slate-400 truncate max-w-[110px]">
                      {acc.clusterAteco}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Desktop full action buttons */}
          <div className="hidden lg:flex items-center gap-2">
            <button
              type="button"
              onClick={onSaveSnapshot}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white transition-colors"
            >
              <Camera className="w-3.5 h-3.5" />
              Salva Snapshot
            </button>

            <button
              type="button"
              onClick={onExportJson}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              Export JSON
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <Upload className="w-3.5 h-3.5" />
              Import JSON
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              title="Stampa / PDF"
            >
              <Printer className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Mobile: Expandable Filter & Tools Toggle */}
          <button
            type="button"
            onClick={() => setMobileToolsOpen((prev) => !prev)}
            aria-expanded={mobileToolsOpen}
            aria-label="Filtri e azioni"
            className={`lg:hidden min-h-[44px] px-3 inline-flex items-center gap-1.5 rounded-xl border text-xs font-semibold transition-colors ${
              mobileToolsOpen || kamFilter !== "ALL"
                ? "border-sky-500/50 bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-400"
                : "border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            }`}
          >
            {mobileToolsOpen ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <SlidersHorizontal className="w-4 h-4" />
            )}
            <span>Filtri</span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            className="min-h-[44px] min-w-[44px] lg:min-h-0 lg:min-w-0 lg:p-1.5 inline-flex items-center justify-center rounded-xl lg:rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title="Cambia Tema"
            aria-label="Cambia Tema"
          >
            {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 dark:hover:bg-rose-950/40 dark:hover:text-rose-300 dark:hover:border-rose-900 transition-colors"
              title="Esci"
              aria-label="Esci"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Esci</span>
            </button>
          )}
        </div>
      </div>

      {/* Mobile Expandable Filter & Actions Drawer */}
      {mobileToolsOpen && (
        <div className="lg:hidden mt-3 pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3">
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
              Filtro KAM
            </label>
            <select
              value={kamFilter}
              onChange={(e) => onKamFilterChange(e.target.value)}
              className="w-full min-h-[44px] text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 px-3"
            >
              <option value="ALL">Tutti i KAM</option>
              {kamOptions.map((kam) => (
                <option key={kam} value={kam}>
                  {kam}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                onSaveSnapshot();
                setMobileToolsOpen(false);
              }}
              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white transition-colors"
            >
              <Camera className="w-4 h-4" />
              Snapshot
            </button>

            <button
              type="button"
              onClick={() => {
                onExportJson();
                setMobileToolsOpen(false);
              }}
              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 rounded-xl text-xs font-medium border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <Download className="w-4 h-4" />
              Export JSON
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 rounded-xl text-xs font-medium border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <Upload className="w-4 h-4" />
              Import JSON
            </button>

            <button
              type="button"
              onClick={() => {
                setMobileToolsOpen(false);
                window.print();
              }}
              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 rounded-xl text-xs font-medium border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <Printer className="w-4 h-4" />
              Stampa / PDF
            </button>
          </div>
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            onImportJson(file);
            e.target.value = "";
            setMobileToolsOpen(false);
          }
        }}
      />
    </header>
  );
};
