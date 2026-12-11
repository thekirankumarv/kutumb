"use client";

import { useState } from "react";
import type { ViewPerson } from "@/lib/model/view";
import { Avatar } from "./Avatar";
import { Dialog } from "./Dialog";
import styles from "./ClaimMe.module.css";

interface Props {
  people: ViewPerson[];
  onPick(id: string): void;
  onSkip(): void;
}

export function ClaimMe({ people, onPick, onSkip }: Props) {
  const [query, setQuery] = useState("");
  const shown = people.filter((p) => p.name.toLowerCase().includes(query.trim().toLowerCase())).sort((a, b) => a.name.localeCompare(b.name));
  return (
    <Dialog label="Which one is you?" onClose={onSkip} width={460}>
      <h3>Which one is you?</h3>
      <p className={styles.lead}>Kutumb names everyone from your side: Dada, Mama, Bhabhi. This is saved to your own Google account.</p>
      <input className="input" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find your name" aria-label="Find your name" autoFocus />
      <ul className={styles.list}>
        {shown.map((p) => (
          <li key={p.id}>
            <button onClick={() => onPick(p.id)}>
              <Avatar person={p} size="md" />
              <span>
                <b>{p.name}</b>
                <small>{p.branchName}</small>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <button className="btn ghost" onClick={onSkip}>
        I’m not in this tree yet
      </button>
    </Dialog>
  );
}
