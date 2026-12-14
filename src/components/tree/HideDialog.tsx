"use client";

import { useMemo, useState } from "react";
import { hideSet } from "@/lib/model/mutations";
import type { ViewPerson } from "@/lib/model/view";
import { Avatar } from "./Avatar";
import { firstNameOf, useTree } from "./context";
import { Dialog } from "./Dialog";
import styles from "./ShareDialog.module.css";

interface Props {
  person: ViewPerson;
  busy: boolean;
  onHide(ids: Set<string>): void;
  onClose(): void;
}

export function HideDialog({ person, busy, onHide, onClose }: Props) {
  const { view, me } = useTree();
  const [below, setBelow] = useState(false);
  const first = firstNameOf(person.name);
  const doc = view.branches.get(person.branchId)!.doc;

  // you and your parents always stay; hiding stops at them, so hiding Nana's side never takes your own family
  const keep = useMemo(() => {
    const out = new Set<string>(me ? [me] : []);
    for (const u of view.unions) if (me && u.children.includes(me)) u.partners.forEach((p) => out.add(p));
    return out;
  }, [view, me]);

  const ids = useMemo(() => (keep.has(person.id) ? new Set<string>() : hideSet(doc, person.id, below, keep)), [doc, person.id, below, keep]);
  const people = [...ids].map((id) => view.people.get(id)).filter((p): p is ViewPerson => !!p);

  return (
    <Dialog label={`Hide ${first} from others`} onClose={onClose}>
      <h3>Hide from others</h3>
      <p className="muted">
        Hidden people move into a private branch that only you can see. You still see them on your tree as usual. Relatives who can see the {person.branchName}{" "}
        branch see a locked “Private” circle where a hidden person links to people they can see, and nothing at all for anyone further out.
      </p>
      <div role="radiogroup" aria-label="What to hide" style={{ display: "grid", gap: 8, margin: "14px 0" }}>
        <label>
          <input type="radio" name="hide" checked={!below} onChange={() => setBelow(false)} /> Only {first}
          {view.people.get(person.id)?.kind === "human" ? " (and their pets)" : ""}
        </label>
        <label>
          <input type="radio" name="hide" checked={below} onChange={() => setBelow(true)} /> {first} and everyone below: partners who married in, children,
          grandchildren
        </label>
      </div>

      <p className={`label ${styles.heading}`}>
        Will be hidden · {people.length} {people.length === 1 ? "person" : "people"}
      </p>
      {people.length === 0 && <p className="muted">Nobody to hide. You can’t hide yourself or your parents.</p>}
      {people.map((p) => (
        <div key={p.id} className={styles.member}>
          <Avatar person={p} size="sm" />
          <div>
            <b>{p.name}</b>
          </div>
        </div>
      ))}
      {below && <p className={styles.fine}>You, your parents and your brothers and sisters always stay visible.</p>}

      <p className={styles.fine}>
        To show them again, open Share and share the “Private · {first}” branch. Google Drive’s version history still holds earlier copies of the{" "}
        {person.branchName} file, which editors of that branch can open.
      </p>
      <div className={styles.footer}>
        <button className="btn" onClick={onClose}>
          Cancel
        </button>
        <button className="btn primary" disabled={busy || !people.length} onClick={() => onHide(ids)}>
          {busy ? "Hiding…" : `Hide ${people.length} ${people.length === 1 ? "person" : "people"}`}
        </button>
      </div>
    </Dialog>
  );
}
