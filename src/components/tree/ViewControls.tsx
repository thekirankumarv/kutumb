"use client";

import { useState } from "react";
import type { Terms } from "@/lib/model/kinship";
import { useTree, type ColorBy, type Scope } from "./context";
import styles from "./Floating.module.css";

export interface AccountOption {
  id: string;
  label: string;
}

interface Props {
  compact: boolean;
  accounts?: AccountOption[];
  accountId: string;
  onAccount?(id: string): void;
  onTerms(terms: Terms): void;
  scope: Scope;
  onScope(scope: Scope): void;
  onColorBy(colorBy: ColorBy): void;
  onBackToMe(): void;
  keyOpen: boolean;
  onKey(): void;
}

export function ViewControls({ compact, scope, onScope, accounts, accountId, onAccount, onTerms, onColorBy, onBackToMe, keyOpen, onKey }: Props) {
  const { terms, colorBy, persp, me, firstName } = useTree();
  const [open, setOpen] = useState(false);
  return (
    <div className={`${styles.controls} ${compact ? styles.compact : ""} ${open ? styles.optionsOpen : ""} comic`}>
      <button className={`${styles.optionsButton} btn sm ghost`} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {open ? "Hide view options" : "View options"}
      </button>
      {accounts && onAccount && (
        <div className={styles.row}>
          <label htmlFor="account">Signed in as</label>
          <select id="account" value={accountId} onChange={(e) => onAccount(e.target.value)}>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.label}
              </option>
            ))}
          </select>
          <span className="tag" title="Switch to see exactly what each relative sees">
            Preview
          </span>
        </div>
      )}
      <div className={styles.row}>
        <span className="label">Names</span>
        <div className="seg" role="group" aria-label="Relation names">
          <button aria-pressed={terms === "desi"} onClick={() => onTerms("desi")}>
            Hindi
          </button>
          <button aria-pressed={terms === "kn"} onClick={() => onTerms("kn")}>
            Kannada
          </button>
          <button aria-pressed={terms === "en"} onClick={() => onTerms("en")}>
            English
          </button>
        </div>
        <span className="label">Show</span>
        <div className="seg" role="group" aria-label="Who to show">
          <button aria-pressed={scope === "close"} onClick={() => onScope("close")}>
            Close family
          </button>
          <button aria-pressed={scope === "all"} onClick={() => onScope("all")}>
            Everyone
          </button>
        </div>
        <span className="label">Colour</span>
        <div className="seg" role="group" aria-label="Colour people by">
          <button aria-pressed={colorBy === "side"} onClick={() => onColorBy("side")}>
            Side
          </button>
          <button aria-pressed={colorBy === "branch"} onClick={() => onColorBy("branch")}>
            Branch
          </button>
        </div>
        <button className={`${styles.keyButton} btn sm`} aria-expanded={keyOpen} onClick={onKey}>
          {keyOpen ? "Hide key" : colorBy === "side" ? "What colours mean" : "Show branches"}
        </button>
      </div>
      {persp && me && persp !== me && (
        <div className={`${styles.row} ${styles.persp}`}>
          <span>Labels from {firstName(persp)}’s side</span>
          <button onClick={onBackToMe}>Back to you</button>
        </div>
      )}
    </div>
  );
}
