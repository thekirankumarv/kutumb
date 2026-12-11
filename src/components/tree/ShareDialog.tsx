"use client";

import { useCallback, useEffect, useState } from "react";
import { rootsOf } from "@/lib/model/mutations";
import type { Member, Role } from "@/lib/model/types";
import type { Repository } from "@/lib/repo/types";
import { Avatar } from "./Avatar";
import { firstNameOf, useTree } from "./context";
import { Dialog } from "./Dialog";
import styles from "./ShareDialog.module.css";
import { useToast } from "./Toasts";
import { errorMessage } from "./useWorkspace";

interface Props {
  repo: Repository;
  branchId: string;
  onBranch(id: string): void;
  onChanged(): void;
  onClose(): void;
}

export function ShareDialog({ repo, branchId, onBranch, onChanged, onClose }: Props) {
  const { view } = useTree();
  const notify = useToast();
  const [members, setMembers] = useState<Member[] | null>(null);
  const [others, setOthers] = useState<Member[]>([]);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("viewer");
  const [busy, setBusy] = useState(false);

  const branch = view.branches.get(branchId)!;
  const owned = [...view.branches.values()].filter((b) => b.role === "owner");
  const people = branch.doc.people.filter((p) => !p.trashed);
  const roots = rootsOf(branch.doc).map((id) => firstNameOf(people.find((p) => p.id === id)!.name));

  const refresh = useCallback(async () => {
    const [list, rest] = await Promise.all([repo.members(branchId), repo.nonMembers ? repo.nonMembers(branchId) : Promise.resolve([])]);
    setMembers(list);
    setOthers(rest);
  }, [repo, branchId]);

  useEffect(() => {
    let active = true;
    Promise.all([repo.members(branchId), repo.nonMembers ? repo.nonMembers(branchId) : Promise.resolve([])])
      .then(([list, rest]) => {
        if (!active) return;
        setMembers(list);
        setOthers(rest);
      })
      .catch((e) => notify(errorMessage(e)));
    return () => {
      active = false;
    };
  }, [repo, branchId, notify]);

  const apply = async (target: string, next: Role | null, done: string) => {
    setBusy(true);
    try {
      await repo.setMember(branchId, target, next);
      await refresh();
      onChanged();
      notify(done);
      return true;
    } catch (e) {
      notify(errorMessage(e));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const invite = async (e: React.FormEvent) => {
    e.preventDefault();
    const value = email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(value)) {
      notify("Enter a valid email address.");
      return;
    }
    if (await apply(value, role, `Invited ${value} as ${role === "editor" ? "an editor" : "a viewer"}`)) setEmail("");
  };

  return (
    <Dialog label={`Share ${branch.doc.name}`} onClose={onClose}>
      <h3>Share the {branch.doc.name} branch</h3>
      {owned.length > 1 && (
        <label className={styles.pick}>
          <span className="label">Branch</span>
          <select className="input" value={branchId} onChange={(e) => onBranch(e.target.value)}>
            {owned.map((b) => (
              <option key={b.doc.id} value={b.doc.id}>
                {b.doc.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className={styles.scope}>
        <span className={styles.strip}>
          {people.slice(0, 7).map((p) => {
            const vp = view.people.get(p.id);
            return vp ? <Avatar key={p.id} person={vp} size="md" /> : null;
          })}
        </span>
        <span>
          <b>{roots.join(" & ") || "Everyone"}</b> and everyone below · {people.length} {people.length === 1 ? "person" : "people"}
        </span>
      </div>

      <p className={`label ${styles.heading}`}>Who has access</p>
      {!members && <p className="muted">Loading…</p>}
      {members?.map((m) => (
        <div key={m.email} className={styles.member}>
          <span className={styles.initial}>
            {firstNameOf(m.name || m.email)
              .charAt(0)
              .toUpperCase()}
          </span>
          <div>
            <b>{m.name || m.email}</b>
            <small>{m.email}</small>
          </div>
          {m.role === "owner" ? (
            <span className="status owner">Owner</span>
          ) : (
            <select
              className={styles.role}
              value={m.role}
              disabled={busy}
              aria-label={`Access for ${m.name || m.email}`}
              onChange={(e) => {
                const value = e.target.value;
                if (value === "remove") apply(m.email, null, `${firstNameOf(m.name || m.email)} now sees a locked card for this branch`);
                else apply(m.email, value as Role, `${firstNameOf(m.name || m.email)} is now ${value === "editor" ? "an editor" : "a viewer"}`);
              }}
            >
              <option value="viewer">Viewer</option>
              <option value="editor">Editor</option>
              <option value="remove">Remove access</option>
            </select>
          )}
        </div>
      ))}

      {others.length > 0 && (
        <>
          <p className={`label ${styles.heading}`}>Can’t see this branch</p>
          {others.map((m) => (
            <div key={m.email} className={styles.member}>
              <span className={styles.initial}>{firstNameOf(m.name).charAt(0)}</span>
              <div>
                <b>{m.name}</b>
                <small>Sees a locked “{branch.doc.name}” card</small>
              </div>
              <button className="btn sm" disabled={busy} onClick={() => apply(m.email, "viewer", `${firstNameOf(m.name)} can now see ${branch.doc.name}`)}>
                Give view access
              </button>
            </div>
          ))}
        </>
      )}

      <p className={`label ${styles.heading}`}>Invite someone</p>
      <form className={styles.invite} onSubmit={invite}>
        <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email address" aria-label="Email address" />
        <select className={styles.role} value={role} onChange={(e) => setRole(e.target.value as Role)} aria-label="Role">
          <option value="viewer">Viewer</option>
          <option value="editor">Editor</option>
        </select>
        <button className="btn primary" disabled={busy}>
          Invite
        </button>
      </form>
      <p className={styles.fine}>
        <b>Viewers</b> see this branch and can suggest edits. <b>Editors</b> can add and change people; removed people go to trash and every change can be
        undone. Only you can share this branch. {repo.mode === "drive" ? "It’s a file in your Google Drive, so Google enforces these roles." : ""} Everyone else
        sees a locked card with just the branch name.
      </p>
      <div className={styles.footer}>
        <button className="btn" onClick={onClose}>
          Done
        </button>
      </div>
    </Dialog>
  );
}
