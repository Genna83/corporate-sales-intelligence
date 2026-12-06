import React, { useState, useMemo, useCallback, useEffect } from "react";
import { useRadarStore } from "./hooks/useRadarStore";
import { useTheme } from "./hooks/useTheme";
import { NeedCenterRow } from "./types/domain";
import { Sidebar, TabId } from "./components/layout/Sidebar";
import { BottomNav } from "./components/layout/BottomNav";
import { Header } from "./components/layout/Header";
import { ExecutiveDashboard } from "./pages/ExecutiveDashboard";
import { AccountDetail } from "./pages/AccountDetail";
import { OpportunityRadar } from "./pages/OpportunityRadar";
import { SalesiaCopilot } from "./pages/SalesiaCopilot";
import { BattlecardsView } from "./pages/BattlecardsView";
import { computeTodoList } from "./engine/kpi";
import { matchesAccountSearch } from "./engine/constants";
import { AccountModal } from "./components/modals/AccountModal";
import { ToastContainer, ToastItem } from "./components/common/ToastContainer";
import { LoginScreen } from "./components/auth/LoginScreen";
import {
  AuthSession,
  getStoredAuthSession,
  getValidAccessToken,
  signOut
} from "./engine/supabaseClient";

export const App: React.FC = () => {
  const [authSession, setAuthSession] = useState<AuthSession | null>(() =>
    getStoredAuthSession()
  );
  const isAuthenticated = Boolean(
    authSession && authSession.user?.app_metadata?.role === "admin"
  );

  const {
    accounts,
    snapshots,
    interactions,
    addLocalInteraction,
    updateNeedCenterField,
    applySalesiaExtraction,
    createAccountFromSalesiaAndApply,
    createAccount,
    saveSnapshot,
    exportPortfolioJson,
    importPortfolioJson
  } = useRadarStore(isAuthenticated);
  const { theme, toggleTheme } = useTheme();
  const [activeTab, setActiveTab] = useState<TabId>("executive");
  const [kamFilter, setKamFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedAccountId, setSelectedAccountId] = useState<string>(
    accounts[0]?.id || "acc_1"
  );
  const [salesiaAccountContextId, setSalesiaAccountContextId] = useState<string | null>(null);
  const [salesiaInitialPrompt, setSalesiaInitialPrompt] = useState<string | null>(null);
  const [isNewAccountOpen, setIsNewAccountOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const handleLogout = useCallback(async () => {
    await signOut();
    setAuthSession(null);
    setActiveTab("executive");
    setKamFilter("ALL");
    setSearchQuery("");
    setSelectedAccountId("acc_1");
    setSalesiaAccountContextId(null);
    setIsMobileMenuOpen(false);
  }, []);

  useEffect(() => {
    if (!isAuthenticated) return;
    getValidAccessToken().catch(() => {
      handleLogout();
    });
  }, [isAuthenticated, handleLogout]);

  useEffect(() => {
    if (accounts.length > 0 && !accounts.some((a) => a.id === selectedAccountId)) {
      setSelectedAccountId(accounts[0].id);
    }
  }, [accounts, selectedAccountId]);

  const addToast = useCallback((message: string, type: ToastItem["type"] = "info") => {
    const id = String(Date.now() + Math.random());
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3500);
  }, []);

  const kamOptions = useMemo(() => {
    const set = new Set<string>(accounts.map((a) => a.kamOwner).filter(Boolean));
    return Array.from(set).sort();
  }, [accounts]);

  const filteredAccounts = useMemo(() => {
    return accounts.filter((a) => {
      if (kamFilter !== "ALL" && a.kamOwner !== kamFilter) return false;
      return matchesAccountSearch(a, searchQuery);
    });
  }, [accounts, kamFilter, searchQuery]);

  const radarOpenCount = useMemo(
    () =>
      computeTodoList(filteredAccounts).filter(
        (t: any) => !t.completata && Boolean(t.prossimaAzione && t.prossimaAzione.trim())
      ).length,
    [filteredAccounts]
  );

  const handleSelectTab = (tab: TabId) => {
    if (tab === "salesia") {
      setSalesiaAccountContextId(null);
    }
    setActiveTab(tab);
  };

  const handleSelectAccount = (id: string) => {
    setSelectedAccountId(id);
    setActiveTab("account");
  };

  const handleSelectAccountFromSearch = (id: string) => {
    setSelectedAccountId(id);
    setSearchQuery("");
    setActiveTab("account");
  };

  const handleQuickSalesiaPrompt = (accountId: string, prompt: string) => {
    setSelectedAccountId(accountId);
    setSalesiaAccountContextId(accountId);
    setSalesiaInitialPrompt(prompt);
    setActiveTab("salesia");
  };

  const handleUpdateNeedCenter = (
    accountId: string,
    ncId: string,
    field: keyof NeedCenterRow,
    value: string | boolean
  ) => {
    updateNeedCenterField(accountId, ncId, field, value);
    if (field === "completata") {
      addToast(value ? "Azione completata" : "Azione riaperta", "success");
    } else {
      addToast("Matrice aggiornata", "success");
    }
  };

  const handleSaveSnapshot = () => {
    saveSnapshot();
    addToast("Snapshot portafoglio salvato", "success");
  };

  const handleExportJson = () => {
    const { filename, data } = exportPortfolioJson();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    addToast(`Esportato ${filename}`, "success");
  };

  const handleImportJson = async (file: File) => {
    try {
      const text = await file.text();
      importPortfolioJson(text);
      addToast("Portafoglio importato con successo", "success");
    } catch (err: any) {
      addToast(`Errore import: ${err?.message || "file non valido"}`, "error");
    }
  };

  const handleCreateAccount = (data: any) => {
    const acc = createAccount(data);
    if (acc?.id) {
      setSelectedAccountId(acc.id);
      setActiveTab("account");
    }
    addToast(`Account "${data.accountName}" creato`, "success");
  };

  if (!isAuthenticated) {
    return (
      <LoginScreen
        theme={theme}
        onToggleTheme={toggleTheme}
        onLoginSuccess={(session) => {
          setAuthSession(session);
          addToast("Accesso eseguito", "success");
        }}
      />
    );
  }

  return (
    <div
      id="main-shell"
      className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 overflow-x-hidden"
    >
      <Sidebar
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        onOpenNewAccount={() => setIsNewAccountOpen(true)}
        accountCount={filteredAccounts.length}
        accounts={filteredAccounts}
        allAccounts={accounts}
        isMobileOpen={isMobileMenuOpen}
        onCloseMobile={() => setIsMobileMenuOpen(false)}
        onLogout={handleLogout}
        userEmail={authSession?.user?.email}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <Header
          activeTab={activeTab}
          theme={theme}
          onToggleTheme={toggleTheme}
          onSaveSnapshot={handleSaveSnapshot}
          onExportJson={handleExportJson}
          onImportJson={handleImportJson}
          kamFilter={kamFilter}
          onKamFilterChange={setKamFilter}
          kamOptions={kamOptions}
          searchQuery={searchQuery}
          onSearchQueryChange={setSearchQuery}
          accounts={accounts}
          onSelectAccountFromSearch={handleSelectAccountFromSearch}
          onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
          onLogout={handleLogout}
        />

        <main id="main-content" className="flex-1 p-3.5 sm:p-5 lg:p-6 pb-24 lg:pb-6 overflow-y-auto min-w-0">
          {activeTab === "executive" && (
            <ExecutiveDashboard
              accounts={filteredAccounts}
              snapshots={snapshots}
              onSelectAccount={handleSelectAccount}
            />
          )}
          {activeTab === "account" && (
            <AccountDetail
              accounts={filteredAccounts}
              selectedAccountId={selectedAccountId}
              onSelectAccount={setSelectedAccountId}
              onUpdateNeedCenter={handleUpdateNeedCenter}
              interactions={interactions}
              onQuickSalesiaPrompt={handleQuickSalesiaPrompt}
            />
          )}
          {activeTab === "radar" && (
            <OpportunityRadar
              accounts={filteredAccounts}
              onSelectAccount={handleSelectAccount}
              onUpdateNeedCenter={handleUpdateNeedCenter}
            />
          )}
          {activeTab === "salesia" && (
            <SalesiaCopilot
              accounts={accounts}
              selectedAccountId={selectedAccountId}
              initialAccountContextId={salesiaAccountContextId}
              onClearAccountContext={() => setSalesiaAccountContextId(null)}
              interactions={interactions}
              initialPrompt={salesiaInitialPrompt}
              onConsumeInitialPrompt={() => setSalesiaInitialPrompt(null)}
              onLogInteraction={addLocalInteraction}
              onApplyExtraction={applySalesiaExtraction}
              onCreateAndApplyExtraction={createAccountFromSalesiaAndApply}
              onOpenAccount={handleSelectAccount}
              onNotify={addToast}
            />
          )}
          {activeTab === "battlecards" && <BattlecardsView />}
        </main>
      </div>

      <BottomNav
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        accountCount={filteredAccounts.length}
        radarCount={radarOpenCount}
      />

      <AccountModal
        isOpen={isNewAccountOpen}
        onClose={() => setIsNewAccountOpen(false)}
        onCreate={handleCreateAccount}
      />

      <ToastContainer
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
};

export default App;
