"use client";

import { useState } from "react";
import { canUndo } from "@/lib/model/mutations";
import { FIELD_LABELS, type PersonFields, type Suggestion } from "@/lib/model/types";
import { firstNameOf, useTree } from "./context";
import { Dialog } from "./Dialog";
import styles from "./Panel.module.css";

export type ActivityTab = "changes" | "approvals" | "trash";

interface Props {
  tab: ActivityTab;
  suggestions: Suggestion[];
  busy: boolean;
  onTab(tab: ActivityTab): void;
  onUndo(branchId: string, entryId: string): void;
  onRestore(branchId: string, personId: string, name: string): void;
  onResolve(s: Suggestion, accept: boolean): void;
  onClose(): void;
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

function ago(at: number) {
  const s = (Date.now() - at) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  const days = Math.floor(s / 86400);
  return days === 1 ? "yesterday" : `${days} days ago`;
}

export function pendingForOwner(suggestions: Suggestion[], ownedBranches: Set<string>) {
  return suggestions.filter((s) => s.status === "pending" && ownedBranches.has(s.branchId));
}

export function ActivityPanel({ tab, suggestions, busy, onTab, onUndo, onRestore, onResolve, onClose }: Props) {
  const { view, account } = useTree();
  const [pendingUndo, setPendingUndo] = useState<{ branchId: string; entryId: string; text: string } | null>(null);
  const branches = [...view.branches.values()];
  const owned = new Set(branches.filter((b) => b.role === "owner").map((b) => b.doc.id));
  const editable = new Set(branches.filter((b) => b.role !== "viewer").map((b) => b.doc.id));
  const toReview = pendingForOwner(suggestions, owned);
  const sent = suggestions.filter((s) => s.by === account.id);
  const entries = branches
    .flatMap((b) => b.doc.log.map((entry) => ({ entry, branchId: b.doc.id, branchName: b.doc.name })))
    .sort((a, b) => b.entry.at - a.entry.at)
    .slice(0, 80);
  const trashed = branches.filter((b) => editable.has(b.doc.id)).flatMap((b) => b.doc.people.filter((p) => p.trashed).map((p) => ({ p, branch: b })));
  const branchName = (id: string) => view.branches.get(id)?.doc.name ?? "a branch";
  const personName = (s: Suggestion) => (s.type === "edit" ? (view.people.get(s.personId)?.name ?? "someone") : "");

  return (
    <aside className={`${styles.panel} comic`} aria-label="Activity">
      {pendingUndo && (
        <Dialog label="Undo this change?" width={420} onClose={() => setPendingUndo(null)}>
          <h3>Undo this change?</h3>
          <p className={styles.confirmText}>
            “{pendingUndo.text}” will be reversed and everything it touched goes back to how it was before. Undo can’t be undone.
          </p>
          <div className={styles.confirmActions}>
            <button className="btn" autoFocus onClick={() => setPendingUndo(null)}>
              Keep it
            </button>
            <button
              className="btn primary"
              disabled={busy}
              onClick={() => {
                onUndo(pendingUndo.branchId, pendingUndo.entryId);
                setPendingUndo(null);
              }}
            >
              Yes, undo
            </button>
          </div>
        </Dialog>
      )}
      <button className={styles.close} onClick={onClose} aria-label="Close">
        ×
      </button>
      <h3>Activity</h3>
      <div className={`seg ${styles.tabs}`} role="group" aria-label="Activity sections">
        <button aria-pressed={tab === "changes"} onClick={() => onTab("changes")}>
          Changes
        </button>
        <button aria-pressed={tab === "approvals"} onClick={() => onTab("approvals")}>
          Approvals {toReview.length > 0 && <span className="badge">{toReview.length}</span>}
        </button>
        <button aria-pressed={tab === "trash"} onClick={() => onTab("trash")}>
          Trash
        </button>
      </div>

      {tab === "changes" &&
        (entries.length ? (
          entries.map(({ entry, branchId, branchName: name }) => (
            <div key={entry.id} className={`${styles.item} ${entry.undone ? styles.undone : ""}`}>
              <span className={styles.who} aria-hidden="true">
                {initials(entry.by)}
              </span>
              <div>
                <b>{firstNameOf(entry.by)}</b> {entry.text}
                <small>
                  {name} · {ago(entry.at)}
                </small>
                {canUndo(entry) && editable.has(branchId) && (
                  <div className={styles.buttons}>
                    <button
                      className="btn sm ghost"
                      disabled={busy}
                      onClick={() => setPendingUndo({ branchId, entryId: entry.id, text: `${firstNameOf(entry.by)} ${entry.text}` })}
                    >
                      Undo
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))
        ) : (
          <p className={styles.empty}>No changes yet.</p>
        ))}

      {tab === "approvals" && (
        <>
          {toReview.length ? (
            toReview.map((s) => (
              <div key={s.id} className={styles.item}>
                <span className={styles.who} aria-hidden="true">
                  {initials(s.byName)}
                </span>
                <div>
                  {s.type === "access" ? (
                    <>
                      <b>{firstNameOf(s.byName)}</b> asks to see the <b>{branchName(s.branchId)}</b> branch
                    </>
                  ) : (
                    <>
                      <b>{firstNameOf(s.byName)}</b> suggests a change to <b>{personName(s)}</b>
                      <Diff s={s} />
                    </>
                  )}
                  <div className={styles.buttons}>
                    <button className="btn sm primary" disabled={busy} onClick={() => onResolve(s, true)}>
                      {s.type === "access" ? "Give view access" : "Approve"}
                    </button>
                    <button className="btn sm ghost" disabled={busy} onClick={() => onResolve(s, false)}>
                      Decline
                    </button>
                  </div>
                </div>
              </div>
            ))
          ) : (
            <p className={styles.empty}>
              Nothing waiting for you.
              <br />
              Suggestions from viewers and access requests for branches you own show up here.
            </p>
          )}
          {sent.length > 0 && (
            <>
              <p className="label">Sent by you</p>
              {sent.map((s) => (
                <div key={s.id} className={styles.item}>
                  <div>
                    {s.type === "access" ? `Access to ${branchName(s.branchId)}` : `Edit to ${personName(s)}`}
                    <small>{branchName(s.branchId)}</small>
                  </div>
                  <span className="status">{s.status}</span>
                </div>
              ))}
            </>
          )}
        </>
      )}

      {tab === "trash" &&
        (trashed.length ? (
          <>
            {trashed.map(({ p, branch }) => (
              <div key={p.id} className={styles.item}>
                <div>
                  <b>{p.name}</b>
                  <small>{branch.doc.name}</small>
                </div>
                <button className="btn sm" disabled={busy} onClick={() => onRestore(branch.doc.id, p.id, p.name)}>
                  Restore
                </button>
              </div>
            ))}
            <p className={styles.fine}>People stay in trash so nothing is lost by accident. Google Drive also keeps earlier versions of every branch file.</p>
          </>
        ) : (
          <p className={styles.empty}>
            Trash is empty.
            <br />
            People you remove stay here until you restore them.
          </p>
        ))}
    </aside>
  );
}

function Diff({ s }: { s: Extract<Suggestion, { type: "edit" }> }) {
  const { view } = useTree();
  const person = view.people.get(s.personId);
  return (
    <div className={styles.diff}>
      {(Object.entries(s.changes) as [keyof PersonFields, string | boolean][]).map(([key, value]) => (
        <span key={key}>
          <b>{FIELD_LABELS[key]}:</b>{" "}
          {key === "photo" ? (
            <ins>new photo</ins>
          ) : (
            <>
              {person?.[key] && typeof person[key] === "string" ? (
                <>
                  <s>{person[key]}</s> →{" "}
                </>
              ) : null}
              <ins>{typeof value === "boolean" ? (value ? "Yes" : "No") : value || "(removed)"}</ins>
            </>
          )}
        </span>
      ))}
    </div>
  );
}
