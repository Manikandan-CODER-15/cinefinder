import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import ToastViewport from "../components/ToastViewport.jsx";

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [announcement, setAnnouncement] = useState("");
  const lastAnnouncementRef = useRef("");
  const nextIdRef = useRef(1);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const announce = useCallback((message) => {
    if (typeof document !== "undefined" && typeof document.ariaNotify === "function") {
      document.ariaNotify(message);
      return;
    }
    const nextMessage = message === lastAnnouncementRef.current ? `${message}\u00A0` : message;
    lastAnnouncementRef.current = nextMessage;
    setAnnouncement(nextMessage);
  }, []);

  const showToast = useCallback(
    (message, { type = "info", title = "", durationMs = 5000 } = {}) => {
      const id = nextIdRef.current++;
      const toast = { id, message, type, title, durationMs };
      setToasts((prev) => [...prev.slice(-3), toast]);
      announce(title ? `${title}: ${message}` : message);
      return id;
    },
    [announce]
  );

  const value = useMemo(
    () => ({ showToast, dismissToast }),
    [showToast, dismissToast]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <p className="sr-only">Screen reader announcements</p>
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>
      <ToastViewport toasts={toasts} onDismiss={dismissToast} />
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast must be used within ToastProvider");
  }
  return ctx;
}
