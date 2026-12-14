"use client";

import Link from "next/link";
import { Logo } from "../Logo";
import styles from "./Toolbar.module.css";

export type ViewTab = "tree" | "places" | "timeline";

interface Props {
  tab: ViewTab;
  demo: boolean;
  saving: boolean;
  approvals: number;
  canShare: boolean;
  audience?: number | null;
  onTab(tab: ViewTab): void;
  onSearch(): void;
  onActivity(): void;
  onFinder(): void;
  onShare(): void;
  account?: React.ReactNode;
}

const TABS: [ViewTab, string][] = [
  ["tree", "Tree"],
  ["places", "Places"],
  ["timeline", "Timeline"],
];

export function Toolbar({ tab, demo, saving, approvals, canShare, audience, onTab, onSearch, onActivity, onFinder, onShare, account }: Props) {
  return (
    <header className={styles.bar}>
      <Link href="/" className={styles.brand} aria-label="Kutumb home">
        <Logo />
      </Link>
      {demo && <span className="tag">Demo</span>}
      <nav className={styles.tabs} role="tablist" aria-label="Views">
        {TABS.map(([value, text]) => (
          <button key={value} role="tab" aria-selected={tab === value} onClick={() => onTab(value)}>
            {text}
          </button>
        ))}
      </nav>
      <button className={styles.search} onClick={onSearch} aria-label="Search people and places">
        <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="2.4" />
          <path d="m20 20-4-4" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
        <span>Search people, cities, relations</span>
        <kbd>⌘K</kbd>
      </button>
      <div
        className={`${styles.sync} ${saving ? styles.saving : ""}`}
        title={demo ? "Demo data stays in this tab" : "Each branch is a file in its owner’s Google Drive"}
      >
        <span className={styles.dot} />
        <span>{saving ? "Saving…" : demo ? "Demo · not saved" : "Saved to Drive"}</span>
      </div>
      <button className="btn" onClick={onActivity}>
        Activity {approvals > 0 && <span className="badge">{approvals}</span>}
      </button>
      <button className={`btn ${styles.finder}`} onClick={onFinder}>
        Relation finder
      </button>
      {canShare && (
        <button
          className="btn primary"
          onClick={onShare}
          title={audience != null ? `${audience} ${audience === 1 ? "relative" : "relatives"} can open the branches you own` : undefined}
        >
          Share
          {audience != null && (
            <span className={styles.audience} aria-hidden="true">
              {audience} {audience === 1 ? "has" : "have"} access
            </span>
          )}
        </button>
      )}
      {account}
    </header>
  );
}
