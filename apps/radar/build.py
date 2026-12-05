#!/usr/bin/env python3
"""
Standalone Single-File Bundler for
Corporate Account Intelligence & Whitespace Radar (v2.6).

Reads modular ES6+ sources from apps/radar/src/ and bundles them into
a single zero-dependency standalone HTML file at apps/radar/dist/index.html.
"""

from __future__ import annotations

import re
from pathlib import Path

RADAR_DIR = Path(__file__).resolve().parent
SRC_DIR = RADAR_DIR / "src"
DIST_DIR = RADAR_DIR / "dist"
DIST_HTML = DIST_DIR / "index.html"

JS_FILES_ORDER = [
    SRC_DIR / "data" / "demo_accounts.js",
    SRC_DIR / "data" / "battlecards.js",
    SRC_DIR / "engine" / "constants.js",
    SRC_DIR / "engine" / "diagnosis.js",
    SRC_DIR / "engine" / "kpi.js",
    SRC_DIR / "engine" / "supabaseClient.js",
    SRC_DIR / "engine" / "salesia.js",
    SRC_DIR / "engine" / "store.js",
    SRC_DIR / "ui" / "toast.js",
    SRC_DIR / "ui" / "charts.js",
    SRC_DIR / "ui" / "views.js",
    SRC_DIR / "ui" / "app.js",
]

CSS_FILE = SRC_DIR / "styles" / "app.css"


def strip_es_module_syntax(js_source: str) -> str:
    """Remove ES module import/export statements for classic <script> bundling."""
    # Remove multi-line and single-line `import ... from "...";`
    cleaned = re.sub(
        r"^\s*import\s+[\s\S]*?\s+from\s+['\"][^'\"]+['\"]\s*;?\s*$",
        "",
        js_source,
        flags=re.MULTILINE,
    )
    # Remove side-effect imports `import "...";`
    cleaned = re.sub(
        r"^\s*import\s+['\"][^'\"]+['\"]\s*;?\s*$",
        "",
        cleaned,
        flags=re.MULTILINE,
    )
    # Remove `export default ...;`
    cleaned = re.sub(
        r"^\s*export\s+default\s+[^;]+;\s*$",
        "",
        cleaned,
        flags=re.MULTILINE,
    )
    # Strip `export ` prefix on declarations
    cleaned = re.sub(
        r"^\s*export\s+(?=(?:const|let|var|function|async\s+function|class)\b)",
        "",
        cleaned,
        flags=re.MULTILINE,
    )
    return cleaned.strip()


def build_standalone() -> Path:
    css_content = CSS_FILE.read_text(encoding="utf-8")

    js_chunks = []
    for js_path in JS_FILES_ORDER:
        raw = js_path.read_text(encoding="utf-8")
        stripped = strip_es_module_syntax(raw)
        rel = js_path.relative_to(RADAR_DIR).as_posix()
        js_chunks.append(f"// === {rel} ===\n{stripped}")

    bundled_js = "\n\n".join(js_chunks)

    html = f"""<!DOCTYPE html>
<html lang="it" class="dark">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Corporate Account Intelligence &amp; Whitespace Radar — v2.9</title>

  <!-- Google Fonts: Inter & JetBrains Mono -->
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600;700&display=swap" rel="stylesheet" />

  <!-- Tailwind CSS CDN -->
  <script src="https://cdn.tailwindcss.com"></script>
  <script>
    tailwind.config = {{
      darkMode: 'class',
      theme: {{
        extend: {{
          fontFamily: {{
            sans: ['Inter', 'sans-serif'],
            mono: ['JetBrains Mono', 'monospace']
          }},
          colors: {{
            radar: {{
              50: '#f0f9ff',
              500: '#0ea5e9',
              600: '#0284c7',
              700: '#0369a1',
              900: '#0c4a6e'
            }}
          }}
        }}
      }}
    }};
  </script>

  <!-- Chart.js 4.4.1 CDN -->
  <script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js"></script>

  <!-- Lucide Icons CDN -->
  <script src="https://unpkg.com/lucide@latest"></script>

  <style>
{css_content}
  </style>
</head>
<body class="bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100 antialiased">
  <div id="app-root"></div>

  <script>
(function () {{
  "use strict";
  try {{
    if (localStorage.getItem("radar_theme") === "light") {{
      document.documentElement.classList.remove("dark");
    }}
  }} catch (_e) {{}}

{bundled_js}
}})();
  </script>
</body>
</html>
"""

    DIST_DIR.mkdir(parents=True, exist_ok=True)
    DIST_HTML.write_text(html, encoding="utf-8")
    return DIST_HTML


if __name__ == "__main__":
    out_path = build_standalone()
    print(f"Built standalone bundle: {out_path} ({out_path.stat().st_size:,} bytes)")
