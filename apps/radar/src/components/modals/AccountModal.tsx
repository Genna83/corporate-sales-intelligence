import React, { useState } from "react";
import { KAM_OWNERS, CLUSTER_ATECO } from "../../engine/constants";

interface AccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (data: {
    accountName: string;
    kamOwner: string;
    clusterAteco: string;
    fatturatoAzienda: string;
    acvAttuale: number;
    potenzialeStimato: number;
    dataScadenzaContratto: string;
  }) => void;
}

export const AccountModal: React.FC<AccountModalProps> = ({ isOpen, onClose, onCreate }) => {
  const [accountName, setAccountName] = useState("");
  const [kamOwner, setKamOwner] = useState(KAM_OWNERS[0] || "Marco Rossi");
  const [clusterAteco, setClusterAteco] = useState(CLUSTER_ATECO[0] || "Manifattura Export");
  const [fatturatoAzienda, setFatturatoAzienda] = useState("50M €");
  const [acvAttuale, setAcvAttuale] = useState(25000);
  const [potenzialeStimato, setPotenzialeStimato] = useState(90000);
  const [dataScadenzaContratto, setDataScadenzaContratto] = useState("2026-12-31");

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!accountName.trim()) return;
    onCreate({
      accountName: accountName.trim(),
      kamOwner,
      clusterAteco,
      fatturatoAzienda,
      acvAttuale: Number(acvAttuale) || 0,
      potenzialeStimato: Number(potenzialeStimato) || 0,
      dataScadenzaContratto
    });
    setAccountName("");
    onClose();
  };

  return (
    <div
      id="new-account-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-3 sm:p-4 no-print"
    >
      <div className="w-full max-w-lg max-h-[90dvh] overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl">
        <div className="sticky top-0 z-10 bg-white dark:bg-slate-900 px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            Nuovo Account Corporate
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi modale"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Ragione Sociale *
            </label>
            <input
              type="text"
              required
              value={accountName}
              onChange={(e) => setAccountName(e.target.value)}
              placeholder="Es. Gruppo Industriale Alfa SpA"
              className="w-full min-h-[44px] px-3 py-2 rounded-xl sm:rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                KAM Owner *
              </label>
              <select
                value={kamOwner}
                onChange={(e) => setKamOwner(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl sm:rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white"
              >
                {KAM_OWNERS.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Cluster ATECO *
              </label>
              <select
                value={clusterAteco}
                onChange={(e) => setClusterAteco(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl sm:rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white"
              >
                {CLUSTER_ATECO.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                ACV Attuale (€) *
              </label>
              <input
                type="number"
                min={0}
                required
                value={acvAttuale}
                onChange={(e) => setAcvAttuale(Number(e.target.value))}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl sm:rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-mono-num text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Potenziale Stimato (€) *
              </label>
              <input
                type="number"
                min={1}
                required
                value={potenzialeStimato}
                onChange={(e) => setPotenzialeStimato(Number(e.target.value))}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl sm:rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-mono-num text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Fatturato Azienda
              </label>
              <input
                type="text"
                value={fatturatoAzienda}
                onChange={(e) => setFatturatoAzienda(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl sm:rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Scadenza Contratto
              </label>
              <input
                type="date"
                value={dataScadenzaContratto}
                onChange={(e) => setDataScadenzaContratto(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl sm:rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-mono-num text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div className="pt-3 flex flex-col-reverse sm:flex-row justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 rounded-xl sm:rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-medium"
            >
              Annulla
            </button>
            <button
              type="submit"
              className="min-h-[44px] px-4 py-2 rounded-xl sm:rounded-lg bg-sky-600 hover:bg-sky-700 text-white font-semibold"
            >
              Crea Account
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
