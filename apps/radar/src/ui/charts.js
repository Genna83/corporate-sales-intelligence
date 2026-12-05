/**
 * Chart.js 4.4.1 Interactive Charts for Tab 1 (Executive Radar & BI)
 * Adapts dynamically to Dark / Light mode.
 */

import { computeChartData } from "../engine/kpi.js";
import { formatCurrency } from "../engine/constants.js";

const chartInstances = {};

function destroyChart(key) {
  if (chartInstances[key]) {
    chartInstances[key].destroy();
    chartInstances[key] = null;
  }
}

export function renderAllCharts(filteredAccounts, isDark) {
  if (typeof window === "undefined" || typeof window.Chart === "undefined") {
    return;
  }

  const Chart = window.Chart;
  const data = computeChartData(filteredAccounts);

  const textColor = isDark ? "#cbd5e1" : "#334155";
  const gridColor = isDark ? "rgba(148, 163, 184, 0.14)" : "rgba(100, 116, 139, 0.16)";
  const tooltipBg = isDark ? "#0f172a" : "#ffffff";
  const tooltipBorder = isDark ? "#334155" : "#cbd5e1";
  const tooltipText = isDark ? "#f8fafc" : "#0f172a";

  const commonTooltip = {
    backgroundColor: tooltipBg,
    titleColor: tooltipText,
    bodyColor: tooltipText,
    borderColor: tooltipBorder,
    borderWidth: 1,
    padding: 10
  };

  // 1. Stacked Bar Chart: Presidio dei 6 Centri di Bisogno
  const ctx1 = document.getElementById("chart-presidio-nc");
  if (ctx1) {
    destroyChart("presidio");
    chartInstances.presidio = new Chart(ctx1, {
      type: "bar",
      data: {
        labels: data.presidio.labels,
        datasets: [
          {
            label: "Proprietario Avanzato",
            data: data.presidio.series.proprietarioAvanzato,
            backgroundColor: "#0284c7"
          },
          {
            label: "Proprietario Base",
            data: data.presidio.series.proprietarioBase,
            backgroundColor: "#38bdf8"
          },
          {
            label: "Competitor",
            data: data.presidio.series.competitor,
            backgroundColor: "#9333ea"
          },
          {
            label: "In-House / Excel",
            data: data.presidio.series.inHouse,
            backgroundColor: "#f59e0b"
          },
          {
            label: "Scoperto / Ignoto",
            data: data.presidio.series.scoperto,
            backgroundColor: isDark ? "#475569" : "#94a3b8"
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: "bottom",
            labels: { color: textColor, boxWidth: 12, font: { size: 11 } }
          },
          tooltip: commonTooltip
        },
        scales: {
          x: {
            stacked: true,
            ticks: { color: textColor, font: { size: 11 } },
            grid: { display: false }
          },
          y: {
            stacked: true,
            beginAtZero: true,
            ticks: { color: textColor, stepSize: 1 },
            grid: { color: gridColor }
          }
        }
      }
    });
  }

  // 2. Bubble Chart: Matrice Share of Wallet vs Solidita Relazionale
  const ctx2 = document.getElementById("chart-sow-matrix");
  if (ctx2) {
    destroyChart("sowMatrix");
    const colorMap = {
      emerald: { bg: "rgba(16, 185, 129, 0.72)", border: "#10b981" },
      danger: { bg: "rgba(244, 63, 94, 0.72)", border: "#f43f5e" },
      amber: { bg: "rgba(245, 158, 11, 0.72)", border: "#f59e0b" },
      blue: { bg: "rgba(56, 189, 248, 0.72)", border: "#38bdf8" }
    };

    chartInstances.sowMatrix = new Chart(ctx2, {
      type: "bubble",
      data: {
        datasets: [
          {
            label: "Account Portafoglio",
            data: data.bubbles,
            backgroundColor: data.bubbles.map((b) => colorMap[b.colorKey].bg),
            borderColor: data.bubbles.map((b) => colorMap[b.colorKey].border),
            borderWidth: 1.5
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            ...commonTooltip,
            callbacks: {
              label(ctx) {
                const raw = ctx.raw;
                return [
                  `${raw.accountName} (${raw.panierType})`,
                  `SoW: ${raw.x}% | RelScore: ${raw.y}/10`,
                  `ACV: ${formatCurrency(raw.acv)}`
                ];
              }
            }
          }
        },
        scales: {
          x: {
            min: 0,
            max: 100,
            title: {
              display: true,
              text: "Share of Wallet (%)",
              color: textColor,
              font: { size: 11 }
            },
            ticks: { color: textColor, callback: (v) => `${v}%` },
            grid: { color: gridColor }
          },
          y: {
            min: 0,
            max: 11,
            title: {
              display: true,
              text: "Solidità Relazionale (1–10)",
              color: textColor,
              font: { size: 11 }
            },
            ticks: { color: textColor, stepSize: 2 },
            grid: { color: gridColor }
          }
        }
      }
    });
  }

  // 3. Grouped Bar Chart: Analisi "Spazi Vuoti" per KAM
  const ctx3 = document.getElementById("chart-kam-gaps");
  if (ctx3) {
    destroyChart("kamGaps");
    chartInstances.kamGaps = new Chart(ctx3, {
      type: "bar",
      data: {
        labels: data.kamGaps.labels,
        datasets: [
          {
            label: "Spazi Inesplorati",
            data: data.kamGaps.inesplorati,
            backgroundColor: "#f59e0b"
          },
          {
            label: "Bloccati da L3",
            data: data.kamGaps.bloccatiL3,
            backgroundColor: "#f43f5e"
          },
          {
            label: "Coperti L1/L2 Attivi",
            data: data.kamGaps.copertiL1L2,
            backgroundColor: "#10b981"
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: "bottom",
            labels: { color: textColor, boxWidth: 12, font: { size: 11 } }
          },
          tooltip: commonTooltip
        },
        scales: {
          x: {
            ticks: { color: textColor, font: { size: 11 } },
            grid: { display: false }
          },
          y: {
            beginAtZero: true,
            ticks: { color: textColor, stepSize: 2 },
            grid: { color: gridColor }
          }
        }
      }
    });
  }

  // 4. Doughnut Chart: Shadow Market Share
  const ctx4 = document.getElementById("chart-shadow-share");
  if (ctx4) {
    destroyChart("shadowShare");
    chartInstances.shadowShare = new Chart(ctx4, {
      type: "doughnut",
      data: {
        labels: [
          "In-House / Excel (Fai da Te)",
          "Competitor (Cribis/D&B)",
          "Completamente Scoperto",
          "Presidio Attivo"
        ],
        datasets: [
          {
            data: data.shadowShare,
            backgroundColor: ["#f59e0b", "#9333ea", "#64748b", "#0ea5e9"],
            borderColor: isDark ? "#0f172a" : "#ffffff",
            borderWidth: 2
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: "62%",
        plugins: {
          legend: {
            position: "bottom",
            labels: { color: textColor, boxWidth: 12, font: { size: 11 } }
          },
          tooltip: commonTooltip
        }
      }
    });
  }
}

if (typeof window !== "undefined") {
  window.renderAllCharts = renderAllCharts;
}
