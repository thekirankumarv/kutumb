"use client";

import { createContext, useCallback, useContext, useRef, useState } from "react";
import styles from "./Toasts.module.css";

type Notify = (message: string) => void;

const ToastContext = createContext<Notify>(() => {});

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [message, setMessage] = useState("");
  const [visible, setVisible] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const notify = useCallback<Notify>((text) => {
    setMessage(text);
    setVisible(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setVisible(false), 3800);
  }, []);

  return (
    <ToastContext.Provider value={notify}>
      {children}
      <div className={`${styles.toast} ${visible ? styles.on : ""}`} role="status" aria-live="polite">
        {message}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
