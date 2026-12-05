/**
 * Non-blocking Toast Notification System
 * Position: bottom-4 right-4 z-50, auto-dismiss 3500ms
 */

import { escapeHtml } from "../engine/constants.js";

export function showToast(message, type = "info") {
  if (typeof document === "undefined") return;
  let container = document.getElementById("toast-container");
  if (!container) {
    container = document.createElement("div");
    container.id = "toast-container";
    container.className = "fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm no-print";
    document.body.appendChild(container);
  }

  const palette = {
    success: "bg-emerald-600 text-white border-emerald-400/50",
    error: "bg-rose-600 text-white border-rose-400/50",
    info: "bg-sky-600 text-white border-sky-400/50"
  };

  const icons = {
    success: "✓",
    error: "!",
    info: "i"
  };

  const toast = document.createElement("div");
  toast.className = `toast-enter flex items-center gap-2.5 px-4 py-3 rounded-lg border shadow-xl text-sm font-medium ${palette[type] || palette.info}`;
  toast.innerHTML = `
    <span class="inline-flex items-center justify-center w-5 h-5 rounded-full bg-white/20 text-xs font-bold shrink-0">${icons[type] || icons.info}</span>
    <span class="flex-1">${escapeHtml(message)}</span>
  `;

  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transform = "translateY(8px)";
    toast.style.transition = "all 0.2s ease";
    setTimeout(() => toast.remove(), 220);
  }, 3500);
}

if (typeof window !== "undefined") {
  window.showToast = showToast;
}
