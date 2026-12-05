# Similarity & Archetype Engine — SSOT (`v1.0.0`)

**App Target:** Corporate Account Intelligence & Whitespace Radar (`v2.10+`)  
**Fonti & Allineamento:** `shared_state/00_MASTER_SPEC.md`, `shared_state/schemas/account_schema.json`, `shared_state/rules/kpi_formulas.md`, `shared_state/rules/diagnosis_rules.md`, `supabase/migrations/002_similarity_archetypes.sql`, `apps/radar/src/types/domain.ts`

---

## 1. Obiettivo del Motore

Il **Similarity & Archetype Engine** abilita la *Crescita Orizzontale* (Pilastro 3) trasformando i dati oggettivi di sistema, gli indicatori economico-finanziari (`businessInfo`) e la conoscenza qualitativa sul campo (`needCenters`, `noteStrategiche`) in:
1. **Classificazione deterministica in 6 Archetipi Strategici** per orientare immediatamente la postura del KAM.
2. **Matching di Account Gemelli (`similarityPct` 0..100)** con **Explainability obbligatoria** e **Winning Playbook** replicabile da account di successo (`L1/L2` o `⭐ Sponsor / Pivot`).
3. **Esecuzione Ibrida a 2 Livelli** (Batch 24h su Postgres + Delta Live `1 x N` `< 2ms` lato client / Salesia).

---

## 2. Le 4 Dimensioni Pesate

Il punteggio di similarità base $S_{\text{base}}(i, j) \in [0, 1]$ tra l'account sorgente $i$ e l'account candidato $j$ ($j \neq i$) è la somma pesata di 4 assi ortogonali ($\sum w = 1.00$):

| # | Dimensione (Asse) | Peso | Chiave `axis` | Feature Estratte (da `Account`, `NeedCenterRow`, `BusinessInfo`) |
| :--- | :--- | :---: | :--- | :--- |
| **1** | **Postura Relazionale & Commerciale** | **35%** (`0.35`) | `relazionale` | `relScore` (1..10, da `kpi_formulas.md` §1.2), `sowPct` (`acvAttuale / potenzialeStimato * 100`), `log1p(acvAttuale)`, `log1p(potenzialeStimato)`, `giorniAllaScadenza` (`dataScadenzaContratto`), `panierType`, `hasSponsor` (`⭐ Sponsor / Pivot`), conteggi `ancoraggio` (`L1`, `L2`, `L3`, `Vuoto`), distribuzione `presidioAttuale` (`Proprietario`, `Competitor`, `In-House`, `Scoperto`) |
| **2** | **Salute Finanziaria & Rischio** | **25%** (`0.25`) | `finanziario` | `businessInfo.cgsScore` (0..100), `businessInfo.cgsLabel`, `businessInfo.trendFatturato`, `businessInfo.ebitda`, `businessInfo.pfnEbitda`, `businessInfo.dscr`, `businessInfo.ebitOneri`, flag binario `eventiNegativi` (`1` se valorizzato, `0` se null/vuoto) |
| **3** | **Profilo Strutturale & Settore** | **20%** (`0.20`) | `strutturale` | `clusterAteco`, `businessInfo.atecoCode` (match gerarchico 2-digit vs cluster), `log1p(fatturatoNum)`, `log1p(dipendenti)`, `businessInfo.mercatiEsteri`, `businessInfo.innovationScore`, `businessInfo.esgpScore`, `businessInfo.numCertificazioni`, `provincia` / `citta` |
| **4** | **Segnali Qualitativi dal Campo** | **20%** (`0.20`) | `qualitativo` | Testo combinato (`noteStrategiche` + `painSpecifico` + `barrieraLeva` + `systemTriggerReason` + `competitorNome`) vettorizzato con **TF-IDF di dominio B2B**, più vettore overlap dei 6 `NeedCenter` con `systemTrigger` `🔥 ALTO POTENZIALE` o `statoNeed` urgente/latente |

### Gestione Missing Values
- Se un campo numerico in `businessInfo` è `null`, `undefined` o `NaN`, viene imputato alla **mediana di portafoglio** (valore standardizzato `0` nel Robust Scaling) e marcato con maschera $\delta_k = 0$ nella componente Gower, così da non penalizzare account con anagrafica parziale.

---

## 3. I 6 Archetipi Strategici Canonici

La classificazione `classifyAccountArchetype(account)` valuta le regole **strictly in ordine di priorità (1 → 6)** con *early return*. Ogni account riceve **esattamente un archetipo** e la relativa strategia consigliata.

### Tabella Canonica degli Archetipi

| Priorità | `archetype_id` | `archetype_label` | Badge UI & Colore | Criteri Deterministici Esatti | Strategia Consigliata (`strategy_summary`) |
| :---: | :--- | :--- | :--- | :--- | :--- |
| **1** | `GIANT_UNDER_SIEGE` | `Gigante Sotto Assedio` | `🛡️ Gigante Sotto Assedio` (`danger` / Rosso) | (`acvAttuale >= 50000` **OR** `fatturatoNum >= 100000000` **OR** `panierType === "Top 10 Revenue"`) **AND** (`hasChurnRiskRow` **OR** `relScore <= 4` **OR** (`giorniAllaScadenza <= 180` **AND** `!hasL1`)) | `"Difesa immediata del rinnovo: attivare manovra Top-Down verso L1/L2 entro 15 giorni con supporto Management per neutralizzare i gatekeeper L3 e blindare l'ACV."` |
| **2** | `DISTRESSED_CREDIT_TARGET` | `Target Rischio & Ristrutturazione` | `⚠️ Rischio Credito & NPL` (`warning` / Ambra) | (`cgsScore != null && cgsScore < 45`) **OR** (`dscr != null && dscr < 1.1`) **OR** (`pfnEbitda != null && pfnEbitda > 4.5`) **OR** (`Boolean(eventiNegativi && eventiNegativi.trim() !== "")`) | `"Approccio consulenziale su Credit & Risk, Compliance/AML e Debt Collection/NPL: proporre monitoraggio continuo controparti, early warning e recupero crediti assistito."` |
| **3** | `COMPETITOR_ENTRENCHED` | `Fortezza Competitor` | `⚔️ Fortezza Competitor` (`purple` / Viola) | `competitorRowsCount >= 2` **OR** (`competitorRowsCount >= 1` **AND** `sowPct < 30`) **OR** `needCenters.some(nc => nc.qualitaPivot === "Ostile / Sponsor Competitor")` | `"Displacement mirato: mappare le scadenze contrattuali dei competitor, usare eventuali Sponsor in altri Need Center come cuneo laterale e applicare la Battlecard di Settore."` |
| **4** | `SLEEPING_GIANT_EXPORT` | `Sleeping Giant Export` | `🌍 Sleeping Giant Export` (`emerald` / Verde) | (`panierType === "Sleeping Giant"` **OR** (`fatturatoNum >= 80000000` **AND** `sowPct < 20`)) **AND** (`(mercatiEsteri ?? 0) >= 3` **OR** `clusterAteco.includes("Export")` **OR** `clusterAteco.includes("Manifattur")`) | `"Espansione orizzontale su filiera internazionale: proporre Credit & Risk estero, ESG Supply Chain e Sales Intelligence per mercati target tramite Sponsor L1/L2."` |
| **5** | `HIGH_GROWTH_INNOVATOR` | `Innovatore Ad Alta Crescita` | `🚀 Innovatore High-Growth` (`info` / Azzurro) | (`(trendFatturato ?? 0) >= 8`) **OR** (`(innovationScore ?? 0) >= 65`) **OR** (`(esgpScore ?? 0) >= 65` **AND** `(numCertificazioni ?? 0) >= 2`) | `"Upselling tecnologico ad alto valore: proporre integrazioni API, Analytics avanzati, ESG & Filiera e Finanza Agevolata per scalare insieme alla crescita."` |
| **6** | `GREENFIELD_COMFORT_ZONE` | `Greenfield / Comfort Zone` | `🧭 Greenfield / Comfort Zone` (`slate` / Slate) | (`unexploredRowsCount >= 3` **OR** `inHouseRowsCount >= 2` **OR** `sowPct < 25`) **OR Fallback** (nessuna regola 1–5 soddisfatta) | `"Rompere la comfort zone operativa: pianificare discovery strutturata sui Centri di Bisogno inesplorati o gestiti in-house/Excel, partendo dai trigger 🔥 ALTO POTENZIALE."` |

### Calcolo `confidence` e Fallback
- **Regole 1–5:** `confidence` base `0.80`, incrementata di `+0.05` per ogni sotto-condizione aggiuntiva soddisfatta oltre la prima (clamp max `0.98`).
- **Regola 6 esplicita** (`unexploredRowsCount >= 3 || inHouseRowsCount >= 2 || sowPct < 25`): `confidence = 0.78`.
- **Fallback puro** (nessuna condizione 1–6 soddisfatta, o `businessInfo` completamente assente con profilo bilanciato): assegna `GREENFIELD_COMFORT_ZONE` con `confidence = 0.65`.

---

## 4. Formula Matematica Ibrida

### 4.1 Robust Scaling (Mediana & IQR)
Per ogni feature numerica continua $f$ sul portafoglio di $N$ account, si calcolano mediana $\tilde{x}_f$ e scarto interquartile $\text{IQR}_f = Q_{3,f} - Q_{1,f}$:

$$x'_{i,f} = \text{clip}\left(\frac{x_{i,f} - \tilde{x}_f}{\max(\text{IQR}_f,\; \epsilon)},\; -3,\; +3\right), \quad \epsilon = 10^{-6}$$

Per grandezze monetarie e dimensionali con coda lunga (`fatturatoNum`, `acvAttuale`, `potenzialeStimato`, `dipendenti`), si applica preventivamente $x \leftarrow \ln(1 + \max(0, x))$.

### 4.2 Similarità Ibrida per Asse (Cosine + Gower + TF-IDF Dominio)
1. **Cosine Similarity normalizzata** sui sottovettori numerici standardizzati $\mathbf{u}, \mathbf{v}$:
   $$\text{sim}_{\text{cos}}(\mathbf{u}, \mathbf{v}) = \begin{cases} 0.5 & \text{se } \|\mathbf{u}\|_2 = 0 \lor \|\mathbf{v}\|_2 = 0 \\ \dfrac{1 + \frac{\mathbf{u} \cdot \mathbf{v}}{\|\mathbf{u}\|_2 \|\mathbf{v}\|_2}}{2} & \text{altrimenti} \end{cases} \in [0, 1]$$

2. **Gower Similarity** per variabili miste (categoriche `clusterAteco`, `atecoCode`, `panierType`, `cgsLabel`, `provincia`, booleane `hasSponsor`, `eventiNegativi`, e numeriche scalate in $[0,1]$):
   $$\text{sim}_{\text{gower}}(i, j) = \frac{\sum_k w_k \cdot \delta_k(i, j) \cdot s_k(i, j)}{\max\left(\sum_k w_k \cdot \delta_k(i, j),\; \epsilon\right)} \in [0, 1]$$
   dove $\delta_k(i, j) = 1$ se entrambi i valori sono presenti ($0$ altrimenti). Per `atecoCode`: match 2-digit = `1.0`, stesso `clusterAteco` = `0.6`, diverso = `0.0`.

3. **TF-IDF di Dominio + Overlap Trigger (Dimensione D — 20%):**
   - Tokenizzazione di `noteStrategiche`, `painSpecifico`, `barrieraLeva`, `systemTriggerReason`, `competitorNome` (lowercase, rimozione stopwords italiane, bigrams chiave B2B es. `credit risk`, `esg`, `api`, `erp`, `export`, `rinnovo`, `gatekeeper`, `competitor`).
   - Cosine similarity tra vettori TF-IDF sparsi $\text{sim}_{\text{tfidf}}(i, j) \in [0, 1]$ combinata con Jaccard sui `NeedCenter` con `systemTrigger` `🔥 ALTO POTENZIALE`:
   $$S_{\text{qual}}(i, j) = 0.60 \cdot \text{sim}_{\text{tfidf}}(i, j) + 0.40 \cdot \text{sim}_{\text{jaccard\_trigger}}(i, j)$$

4. **Combinazione sui 4 Assi:**
   - $S_{\text{rel}}(i, j) = 0.55 \cdot \text{sim}_{\text{cos,rel}}(i, j) + 0.45 \cdot \text{sim}_{\text{gower,rel}}(i, j)$
   - $S_{\text{fin}}(i, j) = 0.70 \cdot \text{sim}_{\text{cos,fin}}(i, j) + 0.30 \cdot \text{sim}_{\text{gower,fin}}(i, j)$
   - $S_{\text{str}}(i, j) = 0.45 \cdot \text{sim}_{\text{cos,str}}(i, j) + 0.55 \cdot \text{sim}_{\text{gower,str}}(i, j)$
   - $S_{\text{qual}}(i, j)$ come sopra.

   $$S_{\text{base}}(i, j) = 0.35 \cdot S_{\text{rel}} + 0.25 \cdot S_{\text{fin}} + 0.20 \cdot S_{\text{str}} + 0.20 \cdot S_{\text{qual}} \in [0, 1]$$

### 4.3 Bonus Success Story (`+10%`)
Un account candidato $j$ è qualificato come **Success Model** (`is_success_model = true`) se soddisfa almeno una delle due condizioni:
1. Ha almeno un `NeedCenter` con `ancoraggio` in `["L1 Attivo (C-Level)", "L2 Attivo (Decision Maker)"]` **AND** `presidioAttuale.startsWith("Proprietario")`; **OPPURE**
2. Ha almeno un `NeedCenter` con `qualitaPivot === "⭐ Sponsor / Pivot"`.

Se `is_success_model === true`:
$$S_{\text{final}}(i, j) = \min\left(1.0,\; S_{\text{base}}(i, j) + 0.10\right)$$
altrimenti $S_{\text{final}}(i, j) = S_{\text{base}}(i, j)$.

Il valore esposto è:
$$\text{similarityPct} = \text{Math.round}(S_{\text{final}}(i, j) \times 100) \in [0, 100]$$

---

## 5. Contratto di Explainability Obbligatoria

Ogni match restituito dal motore (sia da DB che dal calcolo live) **deve** rispettare la seguente struttura:

```ts
export type SimilarityAxis = "relazionale" | "finanziario" | "strutturale" | "qualitativo";

export interface SimilarityDriver {
  axis: SimilarityAxis;
  scorePct: number;       // 0..100 contributo dell'asse
  label: string;          // Etichetta breve (es. "SoW & Relazione L1/L2")
  explanation: string;    // Spiegazione testuale umana in italiano
}

export interface SimilarityMatch {
  sourceAccountId: string;
  targetAccountId: string;
  targetAccountName: string;
  rank: number;                     // 1..K
  similarityPct: number;            // 0..100
  archetype: {
    id: ArchetypeId;
    label: string;
    badge: string;
    confidence: number;             // 0..1
    strategySummary: string;
  };
  isSuccessModel: boolean;          // true se L1/L2 Proprietario o ⭐ Sponsor / Pivot
  topDrivers: SimilarityDriver[];   // max 3 spiegazioni testuali umane per asse
  winningPlaybook: string | null;   // obbligatorio se isSuccessModel === true, null altrimenti
}
```

### Vincoli Obbligatori su `topDrivers` e `winningPlaybook`
1. **`topDrivers`:** massimo **3 spiegazioni testuali umane per asse** (`relazionale`, `finanziario`, `strutturale`, `qualitativo`), ordinate per `scorePct` decrescente. Ogni spiegazione deve citare dati concreti (es. `"Cluster condiviso: Manifatturiero & Meccanica"`, `"Solidità relazionale allineata (relScore 8 vs 7)"`, `"Trigger comune su 4. ESG & Filiera"`).
2. **`winningPlaybook`:** se `isSuccessModel === true`, deve essere sempre una stringa non vuota generata dai `NeedCenter` L1/L2/Sponsor dell'account gemello (indicando Need Center presidiato, leva/barriera superata e prossima azione vincente o nota strategica). Se `isSuccessModel === false`, vale `null`.

---

## 6. Architettura Ibrida a 2 Livelli (Batch 24h + Delta Live `< 2ms`)

| Livello | Scope | Frequenza / Trigger | Persistenza | Latenza Target |
| :--- | :--- | :--- | :--- | :--- |
| **Livello 1 — Batch** | Matrice completa $N \times N$ + statistica di portafoglio (mediane, IQR, vocabolario IDF) | Giornaliero (ogni **24h**) via job/Edge Function o ricalcolo manuale | Tabelle Postgres `public.account_archetypes` e `public.account_similarity_matches` (`supabase/migrations/002_similarity_archetypes.sql`) | Asincrono (background) |
| **Livello 2 — Delta Live `1 x N`** | Singolo account sorgente $i$ contro i $N-1$ account in memoria | Istantaneo ad ogni modifica di `NeedCenter`, `noteStrategiche` o interazione **Salesia** | In-memory client (`store`) + upsert asincrono non bloccante verso Supabase | **`< 2ms`** sul main thread JS ($O(N \cdot d)$ con mediane/IQR/IDF pre-cachati) |

### Schema Postgres Canonico (`002_similarity_archetypes.sql`)
- `public.account_archetypes`: `account_id` (PK FK → `accounts.id`), `archetype_id`, `archetype_label`, `confidence` (`numeric(4,2)`), `strategy_summary`, `feature_vector` (`jsonb`), `computed_at` (`timestamptz`).
- `public.account_similarity_matches`: `id` (PK), `source_account_id` (FK → `accounts.id`), `target_account_id` (FK → `accounts.id`), `rank` (`int`), `similarity_pct` (`int`), `is_success_model` (`boolean`), `drivers` (`jsonb`), `winning_playbook` (`text`), `computed_at` (`timestamptz`). Indice `idx_sim_matches_source (source_account_id, rank)`.
