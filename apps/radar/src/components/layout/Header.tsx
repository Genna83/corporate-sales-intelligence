import React, { useRef } from "react";
import { Download, Upload, Camera, Sun, Moon, Printer } from "lucide-react";

interface HeaderProps {
  theme: "dark" | "light";
  onToggleTheme: () => void;
  onSaveSnapshot: () => void;
  onExportJson: () => void;
  onImportJson: (file: File) => void;
  kamFilter: string;
  onKamFilterChange: (kam: string) => void;
  kamOptions: string[];
}

export const Header: React.FC<HeaderProps> = ({
  theme,
  onToggleTheme,
  onSaveSnapshot,
  onExportJson,
  onImportJson,
  kamFilter,
  onKamFilterChange,
  kamOptions
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  return (
    <header
      id="global-filter-bar"
      className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-6 py-3 flex flex-wrap items-center justify-between gap-3 no-print"
    >
      <div className="flex items-center gap-3">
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

      <div className="flex items-center gap-2">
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
            }
          }}
        />

        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          title="Stampa / PDF"
        >
          <Printer className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          className="inline-flex items-center justify-center p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          title="Cambia Tema"
        >
          {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </div>
    </header>
  );
};
