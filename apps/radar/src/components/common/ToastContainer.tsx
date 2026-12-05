import React from "react";

export interface ToastItem {
  id: string;
  message: string;
  type: "success" | "error" | "info" | "warning";
}

interface ToastContainerProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export const ToastContainer: React.FC<ToastContainerProps> = ({ toasts, onDismiss }) => {
  const colorMap: Record<ToastItem["type"], string> = {
    success: "bg-emerald-600 text-white border-emerald-500",
    error: "bg-rose-600 text-white border-rose-500",
    warning: "bg-amber-500 text-slate-950 border-amber-400",
    info: "bg-sky-600 text-white border-sky-500"
  };

  return (
    <div
      id="toast-container"
      className="fixed bottom-20 lg:bottom-4 right-3 left-3 sm:left-auto sm:right-4 z-50 flex flex-col gap-2 sm:max-w-sm no-print"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          onClick={() => onDismiss(t.id)}
          className={`toast-enter cursor-pointer px-4 py-3 rounded-xl border shadow-lg text-sm font-medium flex items-center justify-between gap-3 ${colorMap[t.type]}`}
        >
          <span>{t.message}</span>
          <span className="text-xs opacity-75">✕</span>
        </div>
      ))}
    </div>
  );
};
