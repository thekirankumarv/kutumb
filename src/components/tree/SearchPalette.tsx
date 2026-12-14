"use client";

import { useMemo, useState } from "react";
import { Avatar } from "./Avatar";
import { useTree } from "./context";
import { Dialog } from "./Dialog";
import styles from "./SearchPalette.module.css";

interface Props {
  onPick(id: string): void;
  onClose(): void;
}

export function SearchPalette({ onPick, onClose }: Props) {
  const { view, persp, describeId, colorOf } = useTree();
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);

  const results = useMemo(() => {
    const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return [...view.people.values()]
      .map((p) => {
        const d = describeId(p.id);
        const open = p.access === "full";
        const hay = [p.name, open ? p.city : "", open ? (p.state ?? "") : "", open ? p.country : "", open ? p.work : "", d.term, d.desi, d.chain, p.branchName]
          .join(" ")
          .toLowerCase();
        return { p, d, hay };
      })
      .filter((r) => terms.every((t) => r.hay.includes(t)))
      .slice(0, 9);
  }, [query, view, describeId]);

  const active = Math.min(cursor, Math.max(0, results.length - 1));

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setCursor(Math.min(results.length - 1, active + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setCursor(Math.max(0, active - 1));
    } else if (e.key === "Enter" && results[active]) {
      e.preventDefault();
      onPick(results[active].p.id);
    }
  };

  return (
    <Dialog label="Search" onClose={onClose} width={560} flush>
      <input
        className={styles.input}
        autoFocus
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setCursor(0);
        }}
        onKeyDown={onKeyDown}
        placeholder="Search a name, city, country or relation like “Mama”"
        aria-label="Search"
        role="combobox"
        aria-expanded="true"
        aria-controls="search-results"
      />
      <ul id="search-results" className={styles.list} role="listbox">
        {results.length === 0 && <li className={styles.empty}>No one matches. Try a city, a country or a relation like “Bua”.</li>}
        {results.map(({ p, d }, i) => (
          <li
            key={p.id}
            role="option"
            aria-selected={i === active}
            className={`${styles.item} ${colorOf(p.id)}`}
            onMouseEnter={() => setCursor(i)}
            onClick={() => onPick(p.id)}
          >
            <Avatar person={p} size="md" />
            <div>
              <b>{p.name}</b>
              <small>
                {p.access === "limited"
                  ? `🔒 ${p.branchName} · private`
                  : [p.city, p.state, p.country].filter(Boolean).join(", ") + (p.work ? ` · ${p.work}` : "")}
              </small>
            </div>
            <span className={styles.relation}>{p.id === persp ? "You" : d.label}</span>
          </li>
        ))}
      </ul>
      <div className={styles.foot}>↑ ↓ move · Enter open · Esc close</div>
    </Dialog>
  );
}
