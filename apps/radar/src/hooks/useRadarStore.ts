import { useState, useEffect, useCallback } from "react";
import {
  KAM_OWNERS,
  CLUSTER_ATECO,
  PANIER_TYPES,
  NEED_CENTER_NAMES
} from "../engine/constants";
import {
  cloneData,
  enrichAccountsWithBusinessInfo,
  loadAccounts,
  saveAccounts,
  loadSnapshots,
  appendSnapshot,
  createNewAccountObject,
  buildExportPayload,
  validateImportedAccounts,
  syncWithSupabaseMaster
} from "../engine/store";
import { applySalesiaPatch } from "../engine/salesia";
import {
  patchNeedCenterInSupabase,
  insertSalesiaInteractionToSupabase,
  upsertAccountsToSupabase,
  insertSnapshotToSupabase
} from "../engine/supabaseClient";
import { computeDashboardKPIs } from "../engine/kpi";
import { NeedCenterRow } from "../types/domain";

export function useRadarStore(isAuthenticated = false) {
  const [accounts, setAccounts] = useState<any[]>(() =>
    isAuthenticated ? loadAccounts([]) : []
  );
  const [snapshots, setSnapshots] = useState<any[]>(() =>
    isAuthenticated ? loadSnapshots() : []
  );
  const [interactions, setInteractions] = useState<any[]>([]);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);

  useEffect(() => {
    if (!isAuthenticated) {
      setAccounts([]);
      setSnapshots([]);
      setInteractions([]);
      setIsSyncing(false);
      return;
    }

    let mounted = true;
    setIsSyncing(true);
    const cachedAccounts = loadAccounts([]);
    if (cachedAccounts.length > 0) {
      setAccounts(cachedAccounts);
    }
    const cachedSnapshots = loadSnapshots();
    if (cachedSnapshots.length > 0) {
      setSnapshots(cachedSnapshots);
    }

    syncWithSupabaseMaster([])
      .then((res: any) => {
        if (!mounted) return;
        if (res?.status === "synced") {
          setAccounts(enrichAccountsWithBusinessInfo(res.accounts || []));
          if (Array.isArray(res?.snapshots)) {
            setSnapshots(res.snapshots);
          }
          if (Array.isArray(res?.interactions)) {
            setInteractions(res.interactions);
          }
        }
      })
      .catch(() => {
        // fallback to localStorage if already loaded
      })
      .finally(() => {
        if (mounted) setIsSyncing(false);
      });

    return () => {
      mounted = false;
    };
  }, [isAuthenticated]);

  const addLocalInteraction = useCallback((item: any) => {
    if (!item) return;
    const normalized = {
      id: item.id || `local_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      created_at: item.created_at || new Date().toISOString(),
      ...item
    };
    setInteractions((prev) => [normalized, ...prev]);
  }, []);

  const updateNeedCenterField = useCallback(
    (accountId: string, ncId: string, field: keyof NeedCenterRow, value: string | boolean) => {
      setAccounts((prev) => {
        let patchedRow: any = null;
        let patchedIdx = 0;
        const next = prev.map((acc) => {
          if (acc.id !== accountId) return acc;
          return {
            ...acc,
            needCenters: acc.needCenters.map((nc: any, idx: number) => {
              if (nc.id !== ncId) return nc;
              patchedRow = { ...nc, [field]: value };
              patchedIdx = idx;
              return patchedRow;
            })
          };
        });
        saveAccounts(next);
        if (patchedRow) {
          patchNeedCenterInSupabase(
            ncId,
            { [field]: value },
            accountId,
            patchedRow,
            patchedIdx
          ).catch(() => {
            // silent background sync
          });
        }
        return next;
      });
    },
    []
  );

  const applySalesiaExtraction = useCallback(
    async (
      extraction: any
    ): Promise<{ ok: boolean; accountId: string; needCenterId: string }> => {
      const next = cloneData(accounts);
      const targetAcc = next.find((a: any) => a.id === extraction?.account_id);
      if (!targetAcc) {
        return {
          ok: false,
          accountId: extraction?.account_id || "",
          needCenterId: extraction?.need_center_id || ""
        };
      }

      const ncList = targetAcc.needCenters || [];
      let targetNcIdx = ncList.findIndex(
        (n: any) => n.id === extraction?.need_center_id
      );
      if (targetNcIdx < 0 && extraction?.need_center_name) {
        targetNcIdx = ncList.findIndex(
          (n: any) => n.name === extraction.need_center_name
        );
      }
      if (targetNcIdx < 0) {
        targetNcIdx = 0;
      }
      const targetNc = ncList[targetNcIdx];
      if (!targetNc) {
        return {
          ok: false,
          accountId: targetAcc.id,
          needCenterId: ""
        };
      }

      const resolvedExtraction = {
        ...extraction,
        account_id: targetAcc.id,
        need_center_id: targetNc.id,
        need_center_name: targetNc.name
      };

      const patchRes: any = applySalesiaPatch(next, resolvedExtraction);
      saveAccounts(next);
      setAccounts(next);

      const updatedRow = patchRes?.needCenter || targetNc;
      await patchNeedCenterInSupabase(
        targetNc.id,
        patchRes?.changedFields && Object.keys(patchRes.changedFields).length > 0
          ? patchRes.changedFields
          : updatedRow,
        targetAcc.id,
        updatedRow,
        targetNcIdx
      );

      const interactionPayload = {
        verbatim_text: extraction?.rawText || "",
        detected_is_verbatim: true,
        encoded_patch: resolvedExtraction,
        assistant_reply: extraction?.replyText || "",
        account_id: targetAcc.id,
        need_center_id: targetNc.id,
        confidence: extraction?.confidence ?? 1,
        applied: true
      };
      addLocalInteraction(interactionPayload);

      try {
        await insertSalesiaInteractionToSupabase(interactionPayload);
      } catch (_err) {
        // silent interaction log failure
      }

      return {
        ok: true,
        accountId: targetAcc.id,
        needCenterId: targetNc.id
      };
    },
    [accounts, addLocalInteraction]
  );

  const createAccountFromSalesiaAndApply = useCallback(
    async (extraction: any): Promise<{ ok: boolean; account: any }> => {
      const newAcc = createNewAccountObject({
        accountName: extraction?.proposedAccountName || "Nuovo Account",
        piva: extraction?.piva || "IT00000000000",
        kamOwner: KAM_OWNERS[0] || "Marco Rossi",
        clusterAteco: CLUSTER_ATECO[0] || "Manifattura Export",
        panierType: PANIER_TYPES[2] || "Sleeping Giant",
        fatturatoAzienda: "50M €",
        acvAttuale: 0,
        potenzialeStimato: 80000,
        dataScadenzaContratto: "2027-01-31"
      });

      const desiredNcName = extraction?.need_center_name || NEED_CENTER_NAMES[0];
      const targetNc =
        newAcc.needCenters.find((n: any) => n.name === desiredNcName) ||
        newAcc.needCenters[0];

      const resolvedExtraction = {
        ...extraction,
        account_id: newAcc.id,
        account_name: newAcc.accountName,
        need_center_id: targetNc.id,
        need_center_name: targetNc.name
      };

      const next = [newAcc, ...cloneData(accounts)];
      applySalesiaPatch(next, resolvedExtraction);
      const createdWithPatch = next[0];

      saveAccounts(next);
      setAccounts(next);

      await upsertAccountsToSupabase([createdWithPatch]);

      const interactionPayload = {
        verbatim_text: extraction?.rawText || "",
        detected_is_verbatim: true,
        encoded_patch: resolvedExtraction,
        assistant_reply: extraction?.replyText || "",
        account_id: createdWithPatch.id,
        need_center_id: targetNc.id,
        confidence: extraction?.confidence ?? 1,
        applied: true
      };
      addLocalInteraction(interactionPayload);

      try {
        await insertSalesiaInteractionToSupabase(interactionPayload);
      } catch (_err) {
        // silent interaction log failure
      }

      return { ok: true, account: createdWithPatch };
    },
    [accounts, addLocalInteraction]
  );

  const createAccount = useCallback((formData: any) => {
    const newAcc = createNewAccountObject(formData);
    setAccounts((prev) => {
      const next = [newAcc, ...prev];
      saveAccounts(next);
      return next;
    });
    upsertAccountsToSupabase([newAcc]).catch(() => {});
    return newAcc;
  }, []);

  const saveSnapshot = useCallback(() => {
    const kpis = computeDashboardKPIs(accounts);
    const res = appendSnapshot(accounts, kpis);
    setSnapshots(res.snapshots);
    const latestSnap = res.latest || res.snapshots[res.snapshots.length - 1];
    if (latestSnap) {
      insertSnapshotToSupabase(latestSnap).catch(() => {});
    }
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
    upsertAccountsToSupabase(res.accounts).catch(() => {});
    return res.accounts;
  }, []);

  return {
    accounts,
    snapshots,
    interactions,
    isSyncing,
    addLocalInteraction,
    updateNeedCenterField,
    applySalesiaExtraction,
    createAccountFromSalesiaAndApply,
    createAccount,
    saveSnapshot,
    exportPortfolioJson,
    importPortfolioJson
  };
}
