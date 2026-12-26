import { useEffect, useRef } from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";

const ICONS = {
  success: CheckCircle2,
  error: AlertCircle,
  info: Info,
};

function ToastItem({ toast, onDismiss }) {
  const timerRef = useRef(null);
  const pausedRef = useRef(false);
  const toastRef = useRef(null);

  useEffect(() => {
    const startTimer = () => {
      if (!toast.durationMs || toast.durationMs <= 0) return;
      window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => {
        if (!pausedRef.current) onDismiss(toast.id);
      }, toast.durationMs);
    };

    startTimer();
    return () => window.clearTimeout(timerRef.current);
  }, [toast.id, toast.durationMs, onDismiss]);

  const Icon = ICONS[toast.type] || Info;

  return (
    <div
      ref={toastRef}
      className={`toast toast-${toast.type}`}
      role={toast.type === "error" ? "alert" : "status"}
      onMouseEnter={() => {
        pausedRef.current = true;
        window.clearTimeout(timerRef.current);
      }}
      onMouseLeave={() => {
        pausedRef.current = false;
        if (toast.durationMs > 0) {
          timerRef.current = window.setTimeout(() => onDismiss(toast.id), 2500);
        }
      }}
      onFocus={() => {
        pausedRef.current = true;
        window.clearTimeout(timerRef.current);
      }}
      onBlur={(e) => {
        if (!toastRef.current?.contains(e.relatedTarget)) {
          pausedRef.current = false;
          if (toast.durationMs > 0) {
            timerRef.current = window.setTimeout(() => onDismiss(toast.id), 2500);
          }
        }
      }}
    >
      <Icon size={18} className="toast-icon" aria-hidden="true" />
      <div className="toast-body">
        {toast.title && <strong className="toast-title">{toast.title}</strong>}
        <p className="toast-message">{toast.message}</p>
      </div>
      <button
        type="button"
        className="toast-close"
        aria-label="Close notification"
        onClick={() => onDismiss(toast.id)}
      >
        <X size={16} aria-hidden="true" />
      </button>
    </div>
  );
}

export default function ToastViewport({ toasts, onDismiss }) {
  if (!toasts.length) return null;

  return (
    <div
      className="toast-region"
      role="region"
      aria-label="Notifications"
    >
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} onDismiss={onDismiss} />
      ))}
    </div>
  );
}
