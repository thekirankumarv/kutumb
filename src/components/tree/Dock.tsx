"use client";

import { useMemo } from "react";
import { hasBirthday, isDeceased, nextBirthday } from "@/lib/model/dates";
import { branchHighlight } from "@/lib/model/view";
import { Avatar } from "./Avatar";
import type { Highlight } from "./canvas/Canvas";
import { firstNameOf, useTree } from "./context";
import styles from "./Floating.module.css";

interface Props {
  today: Date;
  open: boolean;
  onGo(id: string): void;
  onHighlight(h: Highlight | null): void;
}

export function Dock({ today, open, onGo, onHighlight }: Props) {
  const { view, colorBy, persp, me, firstName } = useTree();

  const upcoming = useMemo(
    () =>
      [...view.people.values()]
        .filter((p) => p.access === "full" && hasBirthday(p.dob) && !isDeceased(p))
        .map((p) => ({ p, ...nextBirthday(p.dob, today) }))
        .sort((a, b) => a.days - b.days)
        .slice(0, 4),
    [view, today],
  );

  const side = persp === me ? "Your" : `${firstName(persp ?? "")}’s`;

  return (
    <div className={`${styles.dock} ${open ? styles.open : ""}`}>
      {upcoming.length > 0 && (
        <div className={`${styles.birthdays} comic`}>
          <h4 className="label">Coming up</h4>
          {upcoming.map(({ p, days, turns }) => (
            <button key={p.id} className={styles.birthday} onClick={() => onGo(p.id)}>
              <Avatar person={p} size="md" />
              <span>
                <b>{p.shortName || firstNameOf(p.name)}</b>
                <small>{turns === null ? "birthday" : `turns ${turns}`}</small>
              </span>
              <em>{days === 0 ? "today 🎂" : days === 1 ? "tomorrow" : `in ${days} days`}</em>
            </button>
          ))}
        </div>
      )}
      {colorBy === "side" ? (
        <div className={`${styles.legend} comic`}>
          <h4 className="label">{side} side</h4>
          <span className="s-pat">
            <i className={styles.swatch} />
            Father’s side
          </span>
          <span className="s-mat">
            <i className={styles.swatch} />
            Mother’s side
          </span>
          <span className="s-inl">
            <i className={styles.swatch} />
            In-laws
          </span>
          <span className="s-core">
            <i className={styles.swatch} />
            Own family
          </span>
          <span>
            <i className={styles.line} />
            Parent → child
          </span>
          <span>
            <i className={`${styles.line} ${styles.dashed}`} />
            Married
          </span>
          <span>
            <i className={`${styles.line} ${styles.dotted}`} />
            Pet
          </span>
          <span className="s-none">
            <i className={styles.swatch} />
            Private
          </span>
        </div>
      ) : (
        <div className={`${styles.legend} ${styles.branches} comic`}>
          <h4 className="label">Branches · hover to highlight</h4>
          {[...view.branches.values()].map((b) => (
            <button
              key={b.doc.id}
              className={`${styles.branch} c-${view.colors.get(b.doc.id)}`}
              onPointerEnter={() => onHighlight(branchHighlight(view, b.doc.id))}
              onPointerLeave={() => onHighlight(null)}
              onFocus={() => onHighlight(branchHighlight(view, b.doc.id))}
              onBlur={() => onHighlight(null)}
            >
              <i className={styles.swatch} />
              <span>
                {b.doc.name}
                <small>
                  {firstNameOf(b.ownerName)} manages · {b.doc.people.filter((p) => !p.trashed).length} people
                </small>
              </span>
              <em className={`status ${b.role}`}>{b.role}</em>
            </button>
          ))}
          {view.stubs
            .filter((s, i, all) => all.findIndex((x) => x.link.branchId === s.link.branchId) === i)
            .map((s) => (
              <div key={s.link.branchId} className={`${styles.branch} ${styles.locked} s-none`}>
                <i className={styles.swatch} />
                <span>
                  {s.link.branchName}
                  <small>Not shared with you</small>
                </span>
                <em className="status">locked</em>
              </div>
            ))}
        </div>
      )}
    </div>
  );
}
