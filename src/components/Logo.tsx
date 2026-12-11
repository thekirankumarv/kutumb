import styles from "./Logo.module.css";

export function Logo({ label = true }: { label?: boolean }) {
  return (
    <span className={styles.logo}>
      <svg viewBox="0 0 32 32" aria-hidden="true">
        <path d="M16 9v7M16 16 7 23M16 16l9 7" stroke="currentColor" strokeWidth="2.4" fill="none" strokeLinecap="round" />
        <circle cx="16" cy="7" r="4.5" fill="var(--core)" />
        <circle cx="7" cy="24" r="4.5" fill="var(--pat)" />
        <circle cx="25" cy="24" r="4.5" fill="var(--mat)" />
      </svg>
      {label && <span className={styles.word}>Kutumb</span>}
    </span>
  );
}
