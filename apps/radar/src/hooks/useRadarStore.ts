import { useState, useEffect, useCallback } from "react";
import { DEMO_ACCOUNTS } from "../data/demoAccounts";
import {
  loadAccounts,
  saveAccounts,
  loadSnapshots,
  appendSnapshot,
  createNewAccountObject,
  buildExportPayload,
  validateImportedAccounts,
  syncWithSupabaseMaster
} from "../engine/store";
import { computeDashboardKPIs } from "../engine/kpi";
import { Account, Snapshot, NeedCenterRow } from "../types/domain";

export function useRadarStore() {
  const [accounts, setAccounts] = useState<any[]>(() => loadAccounts(DEMO_ACCOUNTS));
  const [snapshots, setSnapshots] = useState<any[]>(() => loadSnapshots());

  useEffect(() => {
    let mounted = true;
    syncWithSupabaseMaster(DEMO_ACCOUNTS)
      .then((res: any) => {
        if (mounted && res?.accounts?.length) {
          setAccounts(res.accounts);
        }
        if (mounted && res?.snapshots?.length) {
          setSnapshots(res.snapshots);
        }
      })
      .catch(() => {
        // fallback to localStorage
      });
    return () => {
      mounted = false;
    };
  }, []);

  const updateNeedCenterField = useCallback(
    (accountId: string, ncId: string, field: keyof NeedCenterRow, value: string) => {
      setAccounts((prev) => {
        const next = prev.map((acc) => {
          if (acc.id !== accountId) return acc;
          return {
            ...acc,
            needCenters: acc.needCenters.map((nc: any) =>
              nc.id === ncId ? { ...nc, [field]: value } : nc
            )
          };
        });
        saveAccounts(next);
        return next;
      });
    },
    []
  );

  const createAccount = useCallback((formData: any) => {
    const newAcc = createNewAccountObject(formData);
    setAccounts((prev) => {
      const next = [newAcc, ...prev];
      saveAccounts(next);
      return next;
    });
    return newAcc;
  }, []);

  const saveSnapshot = useCallback(() => {
    const kpis = computeDashboardKPIs(accounts);
    const res = appendSnapshot(accounts, kpis);
    setSnapshots(res.snapshots);
    return res.snapshots;
  }, [accounts]);

  const exportPortfolioJson = useCallback(() => {
    return buildExportPayload(accounts);
  }, [accounts]);

  const importPortfolioJson = useCallback((rawText: string) => {
    const parsed = JSON.parse(rawText);
    const res = validateImportedAccounts(parsed);
    if (!res.valid) {
      throw new Error(res.error || "File non valido");
    }
    saveAccounts(res.accounts);
    setAccounts(res.accounts);
    return res.accounts;
  }, []);

  return {
    accounts,
    snapshots,
    updateNeedCenterField,
    createAccount,
    saveSnapshot,
    exportPortfolioJson,
    importPortfolioJson
  };
}
