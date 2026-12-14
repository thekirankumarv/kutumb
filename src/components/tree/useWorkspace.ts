"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  addLink,
  addRelative,
  carveBranch,
  editPerson,
  familyName,
  logged,
  newId,
  nextColor,
  noted,
  parentBranch,
  MutationError,
  restorePerson,
  setChildOrder,
  splitBranch,
  trashPerson,
  undo,
} from "@/lib/model/mutations";
import { FIELD_LABELS, type BranchDoc, type Invite, type PersonFields, type Relation, type Suggestion, type WorkspaceData } from "@/lib/model/types";
import { buildView, type ViewPerson, type ViewUnion } from "@/lib/model/view";
import type { Repository } from "@/lib/repo/types";

const firstName = (name: string) => name.trim().split(/\s+/)[0];

export const errorMessage = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong. Try again.");

export function useWorkspace(repo: Repository) {
  const [data, setData] = useState<WorkspaceData | null>(null);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const refreshSuggestions = useCallback(async () => setSuggestions(await repo.suggestions()), [repo]);

  const reload = useCallback(async () => {
    try {
      setError(null);
      const next = await repo.load();
      setData(next);
      repo.suggestions().then(setSuggestions, () => {});
    } catch (e) {
      setError(errorMessage(e));
    }
  }, [repo]);

  useEffect(() => {
    let active = true;
    repo
      .load()
      .then((next) => {
        if (!active) return;
        setData(next);
        return repo.suggestions().then((pending) => active && setSuggestions(pending));
      })
      .catch((e) => active && setError(errorMessage(e)));
    return () => {
      active = false;
    };
  }, [repo]);

  const view = useMemo(() => (data ? buildView(data.branches) : null), [data]);
  const by = data?.account.name ?? "";

  const track = useCallback(async <T>(work: () => Promise<T>) => {
    setSaving(true);
    try {
      return await work();
    } finally {
      setSaving(false);
    }
  }, []);

  const putDoc = useCallback((doc: BranchDoc) => {
    setData((d) => d && { ...d, branches: d.branches.map((b) => (b.doc.id === doc.id ? { ...b, doc } : b)) });
  }, []);

  const change = useCallback(
    (branchId: string, apply: (doc: BranchDoc) => BranchDoc, text: string) =>
      track(async () => putDoc(await repo.update(branchId, (doc) => logged(doc, apply(doc), by, text)))),
    [repo, by, putDoc, track],
  );

  const add = useCallback(
    async (anchor: ViewPerson, relation: Relation, fields: PersonFields, asNewBranch: boolean, targetBranchId = anchor.branchId) => {
      if (relation !== "parent" || !asNewBranch) {
        const id = newId();
        await change(
          targetBranchId,
          (doc) => addRelative(doc, { anchorId: anchor.id, relation, fields, id }),
          `added ${fields.name} as ${anchor.name}’s ${relation}`,
        );
        return { id, branchName: data!.branches.find((b) => b.doc.id === targetBranchId)?.doc.name ?? anchor.branchName };
      }
      return track(async () => {
        const name = familyName(fields.name);
        const color = nextColor(data!.branches.map((b) => b.doc.color));
        const created = await repo.createBranch((id) =>
          noted(
            parentBranch(anchor, { id: anchor.branchId, name: anchor.branchName }, fields, { id, name, color }),
            by,
            `started the ${name} branch above ${anchor.name}`,
          ),
        );
        const anchorBranch = data!.branches.find((b) => b.doc.id === anchor.branchId);
        let linked: BranchDoc | null = null;
        if (anchorBranch && anchorBranch.role !== "viewer") {
          linked = await repo.update(anchor.branchId, (doc) =>
            noted(
              addLink(doc, { personId: anchor.id, branchId: created.doc.id, branchName: name, direction: "up" }),
              by,
              `linked the ${name} branch to ${anchor.name}`,
            ),
          );
        }
        setData(
          (d) =>
            d && {
              ...d,
              branches: [...d.branches.map((b) => (linked && b.doc.id === linked.id ? { ...b, doc: linked } : b)), created],
            },
        );
        return { id: created.doc.people[0].id, branchName: name };
      });
    },
    [change, track, repo, data, by],
  );

  const edit = useCallback(
    (person: ViewPerson, changes: Partial<PersonFields>) =>
      change(
        person.branchId,
        (doc) => editPerson(doc, person.id, changes),
        `updated ${person.name}’s ${Object.keys(changes)
          .map((k) => FIELD_LABELS[k as keyof PersonFields].toLowerCase())
          .join(", ")}`,
      ),
    [change],
  );

  const trash = useCallback((person: ViewPerson) => change(person.branchId, (doc) => trashPerson(doc, person.id), `moved ${person.name} to trash`), [change]);

  const restore = useCallback(
    (branchId: string, personId: string, name: string) => change(branchId, (doc) => restorePerson(doc, personId), `restored ${name} from trash`),
    [change],
  );

  const undoEntry = useCallback(
    (branchId: string, entryId: string) => track(async () => putDoc(await repo.update(branchId, (doc) => undo(doc, entryId)))),
    [repo, putDoc, track],
  );

  const splitting = useRef(false);
  const split = useCallback(
    async (person: ViewPerson) => {
      if (splitting.current) throw new MutationError("Still making that branch. Give it a moment.");
      splitting.current = true;
      try {
        return await track(async () => {
          const source = data!.branches.find((b) => b.doc.id === person.branchId)!;
          if (!source.doc.people.some((p) => p.id === person.id && !p.trashed))
            throw new MutationError(`${person.name} is already in another branch. Reload to see the latest tree.`);
          const name = `${firstName(person.name)}’s family`;
          const color = nextColor(data!.branches.map((b) => b.doc.color));
          const created = await repo.createBranch(
            (id) => noted(splitBranch(source.doc, person.id, { id, name, color }).created, by, `made ${name} its own branch`),
            source.doc.id,
          );
          let updated: BranchDoc;
          try {
            updated = await repo.update(source.doc.id, (doc) => {
              if (!doc.people.some((p) => p.id === person.id && !p.trashed)) throw new MutationError(`${person.name} was already moved to another branch.`);
              return noted(splitBranch(doc, person.id, { id: created.doc.id, name, color }).source, by, `moved ${name} into its own branch`);
            });
          } catch (e) {
            await repo.discard(created.doc.id).catch(() => {});
            throw e;
          }
          setData((d) => d && { ...d, branches: [...d.branches.map((b) => (b.doc.id === updated.id ? { ...b, doc: updated } : b)), created] });
          return created.doc.id;
        });
      } finally {
        splitting.current = false;
      }
    },
    [data, repo, by, track],
  );

  const renameBranch = useCallback(
    async (branchId: string, name: string) =>
      track(async () => {
        const clean = name.trim().replace(/\s+/g, " ");
        if (!clean) throw new MutationError("Give the branch a name.");
        const old = data!.branches.find((b) => b.doc.id === branchId)!;
        if (old.role !== "owner") throw new MutationError("Only the owner can rename this branch.");
        const others = data!.branches.filter(
          (b) =>
            b.doc.id !== branchId &&
            b.role !== "viewer" &&
            (b.doc.refs.some((r) => r.branchId === branchId) || b.doc.links.some((l) => l.branchId === branchId)),
        );
        const [own, , ...rest] = await Promise.all([
          repo.update(branchId, (doc) => noted({ ...doc, name: clean }, by, `renamed the ${doc.name} branch to ${clean}`)),
          repo.rename?.(branchId, clean),
          ...others.map((b) =>
            repo.update(b.doc.id, (doc) => ({
              ...doc,
              refs: doc.refs.map((r) => (r.branchId === branchId ? { ...r, branchName: clean } : r)),
              links: doc.links.map((l) => (l.branchId === branchId ? { ...l, branchName: clean } : l)),
            })),
          ),
        ]);
        const docs = [own, ...rest] as BranchDoc[];
        const byId = new Map(docs.map((d) => [d.id, d]));
        setData((d) => d && { ...d, branches: d.branches.map((b) => (byId.has(b.doc.id) ? { ...b, doc: byId.get(b.doc.id)! } : b)) });
      }),
    [data, repo, by, track],
  );

  const reorderChildren = useCallback(
    (union: ViewUnion, order: string[], text: string) => change(union.branchId, (doc) => setChildOrder(doc, union.id, order), text),
    [change],
  );

  const makePrivate = useCallback(
    async (person: ViewPerson, ids: Set<string>) =>
      track(async () => {
        const source = data!.branches.find((b) => b.doc.id === person.branchId);
        if (!source || source.role !== "owner") throw new MutationError(`Only the owner of the ${person.branchName} branch can hide people in it.`);
        const name = `Private · ${firstName(person.name)}`;
        const color = nextColor(data!.branches.map((b) => b.doc.color));
        const count = `${ids.size} ${ids.size === 1 ? "person" : "people"}`;
        const created = await repo.createBranch((id) => noted(carveBranch(source.doc, ids, { id, name, color }, true).created, by, `kept ${count} private`));
        const updated = await repo.update(source.doc.id, (doc) =>
          noted(carveBranch(doc, ids, { id: created.doc.id, name, color }, true).source, by, `made ${count} private`),
        );
        setData((d) => d && { ...d, branches: [...d.branches.map((b) => (b.doc.id === updated.id ? { ...b, doc: updated } : b)), created] });
      }),
    [data, repo, by, track],
  );

  const recordInvite = useCallback(
    async (branchId: string, invite: Omit<Invite, "id" | "at" | "by">) => {
      const entry: Invite = { ...invite, id: newId(), at: Date.now(), by };
      putDoc(await repo.update(branchId, (doc) => ({ ...doc, invites: [entry, ...(doc.invites ?? [])].slice(0, 100) })));
    },
    [repo, by, putDoc],
  );

  const forgetInvite = useCallback(
    async (branchId: string, email: string) => {
      putDoc(await repo.update(branchId, (doc) => ({ ...doc, invites: (doc.invites ?? []).filter((i) => i.email !== email) })));
    },
    [repo, putDoc],
  );

  const approve = useCallback(
    async (s: Suggestion, accept: boolean) => {
      if (accept && s.type === "edit") {
        const person = view?.people.get(s.personId);
        if (person) await change(s.branchId, (doc) => editPerson(doc, s.personId, s.changes), `approved ${s.byName.split(" ")[0]}’s edit to ${person.name}`);
      }
      await track(() => repo.resolve(s, accept));
      await refreshSuggestions();
    },
    [change, repo, view, refreshSuggestions, track],
  );

  return {
    data,
    view,
    suggestions,
    error,
    saving,
    reload,
    refreshSuggestions,
    add,
    edit,
    trash,
    restore,
    undoEntry,
    split,
    renameBranch,
    approve,
    reorderChildren,
    makePrivate,
    recordInvite,
    forgetInvite,
  };
}

export type WorkspaceApi = ReturnType<typeof useWorkspace>;
