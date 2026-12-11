"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";
import styles from "./Dialog.module.css";

interface Props {
  label: string;
  onClose(): void;
  children: React.ReactNode;
  width?: number;
  flush?: boolean;
}

export function Dialog({ label, onClose, children, width = 540, flush = false }: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return createPortal(
    <div className={styles.overlay} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`${styles.dialog} comic ${flush ? styles.flush : ""}`} role="dialog" aria-modal="true" aria-label={label} style={{ maxWidth: width }}>
        {children}
      </div>
    </div>,
    document.body,
  );
}
