import { COFFEE } from "@/lib/site";
import styles from "./Support.module.css";

export function Support() {
  return (
    <a className={`${styles.coffee} comic`} href={COFFEE} target="_blank" rel="noopener noreferrer">
      <span className={styles.cup} aria-hidden="true">
        <svg viewBox="0 0 24 24">
          <path d="M17 8h1a4 4 0 0 1 0 8h-1" />
          <path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z" />
          <path d="M6 2v2M10 2v2M14 2v2" />
        </svg>
        <i className={styles.steam} />
      </span>
      <span className={styles.text}>
        <b>Buy me a coffee</b>
        <small>Kutumb is free. If it helps your family remember, a coffee keeps me building.</small>
      </span>
      <span className={styles.go}>Support</span>
    </a>
  );
}
