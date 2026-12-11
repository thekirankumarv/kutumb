"use client";

import { describe, STEP_WORD, type PathResult, type Step } from "@/lib/model/kinship";
import { Avatar } from "./Avatar";
import { firstNameOf, useTree } from "./context";
import styles from "./Panel.module.css";

interface Props {
  from: string;
  to: string;
  result: PathResult | null;
  onChange(from: string, to: string): void;
  onGo(id: string): void;
  onClose(): void;
}

export function RelationFinder({ from, to, result, onChange, onGo, onClose }: Props) {
  const { view, terms, colorOf } = useTree();
  const options = [...view.people.values()].sort((a, b) => a.name.localeCompare(b.name));
  const a = view.people.get(from);
  const b = view.people.get(to);
  const d = result ? describe(result.codes, terms) : null;

  return (
    <aside className={`${styles.panel} comic`} aria-label="Relation finder">
      <button className={styles.close} onClick={onClose} aria-label="Close">
        ×
      </button>
      <h3>How are we related?</h3>
      <div className={styles.row}>
        <label className="label" htmlFor="finder-from">
          From
        </label>
        <select id="finder-from" value={from} onChange={(e) => onChange(e.target.value, to)}>
          {options.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>
      <button className={styles.swap} onClick={() => onChange(to, from)}>
        ⇅ Swap
      </button>
      <div className={styles.row}>
        <label className="label" htmlFor="finder-to">
          To
        </label>
        <select id="finder-to" value={to} onChange={(e) => onChange(from, e.target.value)}>
          {options.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>
      {a && b && from === to && <p className={styles.note}>Pick two different people.</p>}
      {a && b && from !== to && !result && (
        <p className={styles.note}>
          {firstNameOf(a.name)} and {firstNameOf(b.name)} aren’t linked in the branches you can see.
        </p>
      )}
      {a && b && result && d && (
        <>
          <div className={`bubble ${colorOf(to)}`} data-testid="finder-result">
            <span>
              {b.name} is {firstNameOf(a.name)}’s
            </span>
            <strong>{terms === "desi" && d.desi ? d.desi : d.term}</strong>
            <span>
              {d.chain.charAt(0).toUpperCase() + d.chain.slice(1)}
              {d.desi ? ` · ${terms === "desi" ? d.term : d.desi}` : ""}
            </span>
          </div>
          <div className={styles.steps}>
            {result.path.map((id, i) => {
              const p = view.people.get(id)!;
              return (
                <span key={id} style={{ display: "contents" }}>
                  {i > 0 && <i>{STEP_WORD[result.codes[i - 1] as Step]} →</i>}
                  <button className={`chip ${colorOf(id)}`} onClick={() => onGo(id)}>
                    <Avatar person={p} size="sm" />
                    {firstNameOf(p.name)}
                  </button>
                </span>
              );
            })}
          </div>
        </>
      )}
    </aside>
  );
}
