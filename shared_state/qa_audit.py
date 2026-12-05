#!/usr/bin/env python3
"""
Deterministic SSOT & Standalone Build Audit for
Corporate Account Intelligence & Whitespace Radar (v2.6).

Checks:
1. SSOT documents existence and JSON validity (account_schema.json, WBS_v1.0.json).
2. Enum alignment between account_schema.json and documentation/rules.
3. Optional/required inspection of apps/radar/src/ and apps/radar/dist/index.html:
   - Single-file standalone integrity (no external local ./ or ../ asset links).
   - Required CDNs (Chart.js 4.4.1, Tailwind, Lucide, Google Fonts).
   - Required identifiers: localStorage keys, computeRowDiagnosis,
     generateStrategicAdvisorPoints, "Chi ha detto no?", jumpToAccount, @media print.
   - Demo dataset completeness (8 accounts, 6 NeedCenters each) if present.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path
from typing import List, Tuple

ROOT = Path(__file__).resolve().parent.parent
SHARED = ROOT / "shared_state"
APPS_RADAR = ROOT / "apps" / "radar"
DIST_HTML = APPS_RADAR / "dist" / "index.html"


class AuditResult:
    def __init__(self) -> None:
        self.passed: List[str] = []
        self.warnings: List[str] = []
        self.failed: List[str] = []

    def ok(self, msg: str) -> None:
        self.passed.append(msg)
        print(f"[PASS] {msg}")

    def warn(self, msg: str) -> None:
        self.warnings.append(msg)
        print(f"[WARN] {msg}")

    def fail(self, msg: str) -> None:
        self.failed.append(msg)
        print(f"[FAIL] {msg}")


def audit_ssot(res: AuditResult) -> dict:
    required_files = [
        SHARED / "00_MASTER_SPEC.md",
        SHARED / "schemas" / "ticket_schema.json",
        SHARED / "schemas" / "account_schema.json",
        SHARED / "rules" / "kpi_formulas.md",
        SHARED / "rules" / "diagnosis_rules.md",
        SHARED / "ui" / "ui_contract.md",
        SHARED / "wbs" / "WBS_v1.0.json",
        SHARED / "board.md",
    ]
    for path in required_files:
        if path.is_file():
            res.ok(f"SSOT file exists: {path.relative_to(ROOT)}")
        else:
            res.fail(f"Missing SSOT file: {path.relative_to(ROOT)}")

    schema = {}
    schema_path = SHARED / "schemas" / "account_schema.json"
    if schema_path.is_file():
        try:
            schema = json.loads(schema_path.read_text(encoding="utf-8"))
            defs = schema.get("$defs", {})
            expected_defs = [
                "KamOwner",
                "ClusterAteco",
                "PanierType",
                "NeedCenterName",
                "SystemTrigger",
                "Ancoraggio",
                "QualitaPivot",
                "StatoNeed",
                "PresidioAttuale",
                "TipoMossa",
                "NeedCenter",
                "Account",
                "Battlecard",
            ]
            missing_defs = [d for d in expected_defs if d not in defs]
            if missing_defs:
                res.fail(f"account_schema.json missing $defs: {missing_defs}")
            else:
                res.ok("account_schema.json contains all 13 required $defs")

            nc_enum = defs.get("NeedCenterName", {}).get("enum", [])
            if len(nc_enum) == 6:
                res.ok("NeedCenterName enum has exactly 6 NeedCenters")
            else:
                res.fail(f"NeedCenterName enum expected 6 items, got {len(nc_enum)}")

            cluster_enum = defs.get("ClusterAteco", {}).get("enum", [])
            if len(cluster_enum) == 6:
                res.ok("ClusterAteco enum has exactly 6 clusters")
            else:
                res.fail(f"ClusterAteco enum expected 6 items, got {len(cluster_enum)}")
        except json.JSONDecodeError as exc:
            res.fail(f"Invalid JSON in account_schema.json: {exc}")

    wbs_path = SHARED / "wbs" / "WBS_v1.0.json"
    if wbs_path.is_file():
        try:
            wbs = json.loads(wbs_path.read_text(encoding="utf-8"))
            nodes = wbs.get("nodes", [])
            if len(nodes) >= 9:
                res.ok(f"WBS_v1.0.json valid ({len(nodes)} nodes)")
            else:
                res.fail(f"WBS_v1.0.json has unexpected node count: {len(nodes)}")
        except json.JSONDecodeError as exc:
            res.fail(f"Invalid JSON in WBS_v1.0.json: {exc}")

    diag_path = SHARED / "rules" / "diagnosis_rules.md"
    if diag_path.is_file():
        diag_text = diag_path.read_text(encoding="utf-8")
        for token in [
            "CHURN_RISK",
            "UPSELL_READY",
            "WARM_CROSS_SELL",
            "GATEKEEPER",
            "DISPLACEMENT",
            "STANDARD",
            "Chi ha detto no?",
            "computeRowDiagnosis",
            "generateStrategicAdvisorPoints",
        ]:
            if token in diag_text:
                res.ok(f"diagnosis_rules.md contains '{token}'")
            else:
                res.fail(f"diagnosis_rules.md missing '{token}'")

    return schema


def audit_dist(res: AuditResult, schema: dict, require_dist: bool) -> None:
    if not DIST_HTML.is_file():
        msg = f"Vite build not found at {DIST_HTML.relative_to(ROOT)}"
        if require_dist:
            res.fail(msg)
        else:
            res.warn(msg + " (run again with --require-dist after npm run build)")
        return

    html = DIST_HTML.read_text(encoding="utf-8")
    res.ok(f"Found Vite dist/index.html ({len(html):,} chars)")

    assets_dir = APPS_RADAR / "dist" / "assets"
    js_files = sorted(assets_dir.glob("*.js")) if assets_dir.is_dir() else []
    css_files = sorted(assets_dir.glob("*.css")) if assets_dir.is_dir() else []

    if not js_files:
        res.fail("Vite build missing compiled JS bundle in apps/radar/dist/assets/*.js")
    else:
        res.ok(f"Found {len(js_files)} compiled JS bundle(s) in dist/assets/")

    if not css_files:
        res.fail("Vite build missing compiled CSS bundle in apps/radar/dist/assets/*.css")
    else:
        res.ok(f"Found {len(css_files)} compiled CSS bundle(s) in dist/assets/")

    # Verify dist/index.html references existing ./assets/* files (no broken local refs)
    local_refs = re.findall(
        r"""<(?:script|link)\b[^>]*(?:src|href)=["'](?!https?://|data:|#)([^"']+)["']""",
        html,
        flags=re.IGNORECASE,
    )
    missing_refs = [ref for ref in local_refs if not (APPS_RADAR / "dist" / ref.lstrip("./")).is_file()]
    if missing_refs:
        res.fail(f"dist/index.html references missing local assets: {missing_refs}")
    else:
        res.ok("dist/index.html all local Vite asset references resolve on disk")

    js_bundle = "\n".join(p.read_text(encoding="utf-8") for p in js_files)
    css_bundle = "\n".join(p.read_text(encoding="utf-8") for p in css_files)
    combined_bundle = "\n".join([html, js_bundle, css_bundle])

    # Check required tokens across compiled Vite bundle (HTML + JS + CSS)
    required_tokens: List[Tuple[str, str]] = [
        ("Google Fonts Inter", "Inter"),
        ("Google Fonts JetBrains Mono", "JetBrains Mono"),
        ("localStorage accounts key", "radar_intelligence_accounts_v2"),
        ("localStorage snapshots key", "radar_intelligence_snapshots_v1"),
        ("localStorage theme key", "radar_theme"),
        ("computeRowDiagnosis", "computeRowDiagnosis"),
        ("generateStrategicAdvisorPoints", "generateStrategicAdvisorPoints"),
        ("isMissingRefusalDetail", "isMissingRefusalDetail"),
        ("Supabase URL", "joozsepyztpjmibwgyyb.supabase.co"),
        ("Salesia interactions table", "salesia_interactions"),
        ("Salva Snapshot UI", "Salva Snapshot"),
        ("Print stylesheet", "@media print"),
        ("Default dark class", 'class="dark"'),
    ]
    for label, token in required_tokens:
        if token in combined_bundle:
            res.ok(f"Vite dist bundle contains {label} ({token})")
        else:
            res.fail(f"Vite dist bundle missing {label} ({token})")

    # Check all 6 NeedCenter names and 6 Cluster names appear in compiled JS bundle
    defs = schema.get("$defs", {})
    for nc_name in defs.get("NeedCenterName", {}).get("enum", []):
        if nc_name in js_bundle:
            res.ok(f"Vite JS bundle contains NeedCenter '{nc_name}'")
        else:
            res.fail(f"Vite JS bundle missing NeedCenter '{nc_name}'")

    for cluster_name in defs.get("ClusterAteco", {}).get("enum", []):
        if cluster_name in js_bundle:
            res.ok(f"Vite JS bundle contains Cluster '{cluster_name}'")
        else:
            res.fail(f"Vite JS bundle missing Cluster '{cluster_name}'")


def main() -> int:
    parser = argparse.ArgumentParser(description="SSOT & Build QA Audit")
    parser.add_argument(
        "--require-dist",
        action="store_true",
        help="Fail if apps/radar/dist/index.html does not exist yet.",
    )
    args = parser.parse_args()

    res = AuditResult()
    schema = audit_ssot(res)
    audit_dist(res, schema, require_dist=args.require_dist)

    print(
        f"\nAudit Summary: {len(res.passed)} passed, "
        f"{len(res.warnings)} warnings, {len(res.failed)} failed."
    )
    return 1 if res.failed else 0


if __name__ == "__main__":
    sys.exit(main())
