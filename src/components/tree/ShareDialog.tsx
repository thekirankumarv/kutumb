"use client";

import { useCallback, useEffect, useState } from "react";
import { rootsOf } from "@/lib/model/mutations";
import type { Invite, Member, Role } from "@/lib/model/types";
import type { Repository } from "@/lib/repo/types";
import { Avatar } from "./Avatar";
import { firstNameOf, useTree } from "./context";
import { Dialog } from "./Dialog";
import styles from "./ShareDialog.module.css";
import { useToast } from "./Toasts";
import { errorMessage, type WorkspaceApi } from "./useWorkspace";

interface Props {
  repo: Repository;
  api: WorkspaceApi;
  branchId: string;
  onBranch(id: string): void;
  onClose(): void;
}

const ROLE_NAME = { owner: "Owner", editor: "Editor", viewer: "Viewer" } as const;
const when = (at: number) => new Date(at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

export function ShareDialog({ repo, api, branchId, onBranch, onClose }: Props) {
  const { view } = useTree();
  const notify = useToast();
  const [members, setMembers] = useState<Member[] | null>(null);
  const [others, setOthers] = useState<Member[]>([]);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("viewer");
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [naming, setNaming] = useState<string | null>(null);

  const branch = view.branches.get(branchId)!;
  const owned = [...view.branches.values()].filter((b) => b.role === "owner");
  const people = branch.doc.people.filter((p) => !p.trashed);
  const roots = rootsOf(branch.doc).map((id) => firstNameOf(people.find((p) => p.id === id)!.name));

  const refresh = useCallback(async () => {
    try {
      const [list, rest] = await Promise.all([repo.members(branchId), repo.nonMembers ? repo.nonMembers(branchId) : Promise.resolve([])]);
      setMembers(list);
      setOthers(rest);
      setLoadError("");
    } catch (e) {
      setLoadError(errorMessage(e));
    }
  }, [repo, branchId]);

  useEffect(() => {
    let active = true;
    Promise.all([repo.members(branchId), repo.nonMembers ? repo.nonMembers(branchId) : Promise.resolve([])])
      .then(([list, rest]) => {
        if (!active) return;
        setMembers(list);
        setOthers(rest);
        setLoadError("");
      })
      .catch((e) => active && setLoadError(errorMessage(e)));
    return () => {
      active = false;
    };
  }, [repo, branchId]);

  const apply = async (target: string, next: Role | null, done: string) => {
    setBusy(true);
    let error: string | undefined;
    try {
      await repo.setMember(branchId, target, next);
    } catch (e) {
      error = errorMessage(e);
    }
    // the history is a nice-to-have; a failure to save it must not hide whether sharing itself worked
    await api.recordInvite(branchId, { email: target, role: next, ...(error ? { error } : {}) }).catch(() => {});
    await refresh();
    setBusy(false);
    notify(error ? `Couldn’t change access for ${target}. ${error}` : done);
    return !error;
  };

  const forget = async (email: string) => {
    setBusy(true);
    try {
      await api.forgetInvite(branchId, email);
    } catch (e) {
      notify(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const rename = async (e: React.FormEvent) => {
    e.preventDefault();
    if (naming === null) return;
    setBusy(true);
    try {
      await api.renameBranch(branchId, naming);
      setNaming(null);
      notify(`Renamed to ${naming.trim()}`);
    } catch (err) {
      notify(errorMessage(err));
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
    if (members?.some((m) => m.email.toLowerCase() === value)) {
      notify(`${value} already has access. Change their role in the list above.`);
      return;
    }
    if (
      await apply(
        value,
        role,
        repo.mode === "drive"
          ? `${value} can now open this branch as ${role === "editor" ? "an editor" : "a viewer"}. Google emailed them a link.`
          : `Invited ${value} as ${role === "editor" ? "an editor" : "a viewer"}`,
      )
    )
      setEmail("");
  };

  return (
    <Dialog label={`Share ${branch.doc.name}`} onClose={onClose}>
      <h3>Share the {branch.doc.name} branch</h3>
      {branch.role === "owner" &&
        (naming === null ? (
          <button className="btn sm ghost" onClick={() => setNaming(branch.doc.name)}>
            Rename branch
          </button>
        ) : (
          <form className={styles.invite} onSubmit={rename}>
            <input className="input" value={naming} onChange={(e) => setNaming(e.target.value)} aria-label="Branch name" autoFocus />
            <button className="btn primary" disabled={busy || !naming.trim()}>
              Save
            </button>
            <button type="button" className="btn ghost" onClick={() => setNaming(null)}>
              Cancel
            </button>
          </form>
        ))}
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
      {loadError && (
        <p className="muted" role="alert">
          Couldn’t load who has access. {loadError}{" "}
          <button className="btn sm" onClick={refresh}>
            Try again
          </button>
        </p>
      )}
      {!members && !loadError && <p className="muted">Loading who has access…</p>}
      {members?.map((m) => (
        <div key={m.email || m.name} className={styles.member}>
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
          ) : !m.email ? (
            <span className="status">{m.role === "editor" ? "Editor" : "Viewer"}</span>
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
      <History
        invites={branch.doc.invites ?? []}
        members={members}
        busy={busy}
        onRemove={(m) => apply(m, null, `${m} can no longer open this branch`)}
        onForget={forget}
        onRetry={(i) => i.role && apply(i.email, i.role, `${i.email} can now open this branch`)}
      />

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

interface HistoryProps {
  invites: Invite[];
  members: Member[] | null;
  busy: boolean;
  onRemove(email: string): void;
  onForget(email: string): void;
  onRetry(invite: Invite): void;
}

function History({ invites, members, busy, onRemove, onForget, onRetry }: HistoryProps) {
  if (!invites.length) return null;
  // newest entry per email decides the current status; older ones are listed under it as history
  const latest = new Map<string, Invite>();
  for (const i of invites) if (!latest.has(i.email)) latest.set(i.email, i);
  return (
    <>
      <p className={`label ${styles.heading}`}>Sharing history</p>
      {[...latest.values()].map((i) => {
        const member = members?.find((m) => m.email.toLowerCase() === i.email.toLowerCase());
        const past = invites.filter((x) => x.email === i.email && x !== i);
        let status: React.ReactNode;
        let action: React.ReactNode = null;
        if (i.error) {
          status = <span className={styles.bad}>✗ Didn’t work: {i.error}</span>;
          action = (
            <>
              {i.role && (
                <button className="btn sm" disabled={busy} onClick={() => onRetry(i)}>
                  Try again
                </button>
              )}
              <button className="btn sm ghost" disabled={busy} onClick={() => onForget(i.email)}>
                Remove
              </button>
            </>
          );
        } else if (!i.role) {
          status = "Access removed";
          action = (
            <button className="btn sm ghost" disabled={busy} onClick={() => onForget(i.email)}>
              Clear
            </button>
          );
        } else if (!members) {
          status = "Checking…";
        } else if (member) {
          status = <span className={styles.good}>✓ Has access as {ROLE_NAME[member.role].toLowerCase()}</span>;
          action = (
            <button className="btn sm ghost danger" disabled={busy} onClick={() => onRemove(i.email)}>
              Remove access
            </button>
          );
        } else {
          status = <span className={styles.bad}>Not in Google Drive’s access list anymore</span>;
          action = (
            <button className="btn sm ghost" disabled={busy} onClick={() => onForget(i.email)}>
              Remove
            </button>
          );
        }
        return (
          <div key={i.email} className={styles.member}>
            <div>
              <b>{i.email}</b>
              <small>
                {i.role ? `Invited as ${ROLE_NAME[i.role].toLowerCase()}` : "Removed"} · {when(i.at)} · by {firstNameOf(i.by || "you")}
                {past.length > 0 && ` · ${past.length} earlier ${past.length === 1 ? "change" : "changes"}`}
              </small>
              <small>{status}</small>
            </div>
            <span className={styles.historyActions}>{action}</span>
          </div>
        );
      })}
    </>
  );
}
