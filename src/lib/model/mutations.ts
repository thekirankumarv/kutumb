import { DOB_PATTERN } from "./dates";
import type { BranchColor, BranchDoc, BranchLink, LogEntry, Person, PersonFields, PersonRef, Relation, Snapshot, Union } from "./types";

export const newId = () => crypto.randomUUID().replace(/-/g, "").slice(0, 16);

const LOG_LIMIT = 300;
const COLLECTIONS = ["people", "unions", "refs", "links"] as const;
type Collection = (typeof COLLECTIONS)[number];
type Entity = Person | Union | PersonRef | BranchLink;

export const BLANK_FIELDS: PersonFields = {
  name: "",
  shortName: "",
  gender: "o",
  dob: "",
  dod: "",
  deceased: false,
  birthPlace: "",
  city: "",
  country: "",
  work: "",
  notes: "",
  photo: "",
};

export class MutationError extends Error {}

const GENDERS = new Set(["m", "f", "o"]);
const MAX_PHOTO = 600_000;

export function cleanChanges(input: unknown): Partial<PersonFields> {
  if (!input || typeof input !== "object") return {};
  const out: Partial<PersonFields> = {};
  for (const [key, value] of Object.entries(input)) {
    if (!(key in BLANK_FIELDS)) continue;
    const k = key as keyof PersonFields;
    if (k === "deceased") {
      if (typeof value === "boolean") out.deceased = value;
    } else if (typeof value !== "string") {
      continue;
    } else if (k === "gender") {
      if (GENDERS.has(value)) out.gender = value as PersonFields["gender"];
    } else if (k === "photo") {
      if (value === "" || (value.startsWith("data:image/") && value.length <= MAX_PHOTO)) out.photo = value;
    } else if (k === "dob") {
      if (value === "" || DOB_PATTERN.test(value)) out.dob = value;
    } else if (k === "dod") {
      if (value === "" || /^\d{4}-\d{2}-\d{2}$/.test(value)) out.dod = value;
    } else {
      out[k] = value.slice(0, 4000);
    }
  }
  return out;
}

export function emptyDoc(id: string, name: string, color: BranchColor): BranchDoc {
  return { version: 1, id, name, color, people: [], unions: [], refs: [], links: [], log: [] };
}

function diff(before: BranchDoc, after: BranchDoc): Snapshot {
  const snap: Snapshot = { people: {}, unions: {}, refs: {}, links: {} };
  for (const key of COLLECTIONS) {
    const prev = new Map<string, Entity>(before[key].map((e) => [e.id, e]));
    const next = new Map<string, Entity>(after[key].map((e) => [e.id, e]));
    const target = snap[key] as Record<string, Entity | null>;
    for (const [id, e] of next) if (prev.get(id) !== e) target[id] = prev.get(id) ?? null;
    for (const [id, e] of prev) if (!next.has(id)) target[id] = e;
  }
  return snap;
}

export function logged(before: BranchDoc, after: BranchDoc, by: string, text: string, at = Date.now()): BranchDoc {
  const entry = { id: newId(), at, by, text, before: diff(before, after) };
  return { ...after, log: [entry, ...after.log].slice(0, LOG_LIMIT) };
}

export function noted(doc: BranchDoc, by: string, text: string, at = Date.now()): BranchDoc {
  const entry = { id: newId(), at, by, text, before: { people: {}, unions: {}, refs: {}, links: {} } };
  return { ...doc, log: [entry, ...doc.log].slice(0, LOG_LIMIT) };
}

export const canUndo = (entry: BranchDoc["log"][number]) => !entry.undone && COLLECTIONS.some((key) => Object.keys(entry.before[key]).length > 0);

export function applySnapshot(doc: BranchDoc, snap: Snapshot): BranchDoc {
  const next = { ...doc };
  for (const key of COLLECTIONS) {
    const changes = snap[key] as Record<string, Entity | null>;
    const list = (doc[key] as Entity[]).filter((e) => !(e.id in changes) || changes[e.id] !== null);
    const restored = list.map((e) => (e.id in changes ? changes[e.id]! : e));
    for (const [id, e] of Object.entries(changes)) if (e && !list.some((x) => x.id === id)) restored.push(e);
    (next as Record<Collection, Entity[]>)[key] = restored;
  }
  return next;
}

export function undo(doc: BranchDoc, entryId: string): BranchDoc {
  const entry = doc.log.find((e) => e.id === entryId);
  if (!entry || !canUndo(entry)) throw new MutationError("This change can’t be undone.");
  const restored = applySnapshot(doc, entry.before);
  return { ...restored, log: doc.log.map((e) => (e.id === entryId ? { ...e, undone: true } : e)) };
}

const replacePerson = (doc: BranchDoc, person: Person): BranchDoc => ({
  ...doc,
  people: doc.people.map((p) => (p.id === person.id ? person : p)),
});

const replaceUnion = (doc: BranchDoc, union: Union): BranchDoc => ({
  ...doc,
  unions: doc.unions.map((u) => (u.id === union.id ? union : u)),
});

function getPerson(doc: BranchDoc, id: string) {
  const p = doc.people.find((x) => x.id === id);
  if (!p) throw new MutationError("That person isn’t part of this branch.");
  return p;
}

export interface AddInput {
  anchorId: string;
  relation: Relation;
  fields: PersonFields;
  id?: string;
  unionId?: string;
}

export function addRelative(doc: BranchDoc, input: AddInput): BranchDoc {
  const { anchorId, relation, fields } = input;
  const id = input.id ?? newId();
  const unionId = input.unionId ?? newId();
  const known = doc.people.some((p) => p.id === anchorId) || doc.refs.some((r) => r.id === anchorId);
  if (!known) throw new MutationError("That person isn’t part of this branch.");
  const person: Person = { ...fields, id, kind: relation === "pet" ? "pet" : "human", ...(relation === "pet" ? { ownerId: anchorId } : {}) };
  const withPerson: BranchDoc = { ...doc, people: [...doc.people, person] };

  if (relation === "pet") return withPerson;

  if (relation === "sibling") {
    const parents = doc.unions.find((u) => u.children.includes(anchorId));
    if (parents) return replaceUnion(withPerson, { ...parents, children: [...parents.children, id] });
    return { ...withPerson, unions: [...doc.unions, { id: unionId, partners: [], children: [anchorId, id] }] };
  }

  if (relation === "child") {
    const asPartner = doc.unions.filter((u) => u.partners.includes(anchorId));
    const union = asPartner.find((u) => u.partners.length === 2) ?? asPartner[0];
    if (union) return replaceUnion(withPerson, { ...union, children: [...union.children, id] });
    return { ...withPerson, unions: [...doc.unions, { id: unionId, partners: [anchorId], children: [id] }] };
  }

  if (relation === "partner") {
    const single = doc.unions.find((u) => u.partners.length === 1 && u.partners[0] === anchorId);
    if (single) return replaceUnion(withPerson, { ...single, partners: [anchorId, id] });
    return { ...withPerson, unions: [...doc.unions, { id: unionId, partners: [anchorId, id], children: [] }] };
  }

  const parents = doc.unions.find((u) => u.children.includes(anchorId));
  if (parents) {
    if (parents.partners.length >= 2) throw new MutationError("Two parents are already in the tree.");
    return replaceUnion(withPerson, { ...parents, partners: [...parents.partners, id] });
  }
  return { ...withPerson, unions: [...doc.unions, { id: unionId, partners: [id], children: [anchorId] }] };
}

export function editPerson(doc: BranchDoc, id: string, changes: Partial<PersonFields>): BranchDoc {
  return replacePerson(doc, { ...getPerson(doc, id), ...cleanChanges(changes) });
}

export function dependentsOf(doc: BranchDoc, id: string): string[] {
  const alive = (pid: string) => !doc.people.find((p) => p.id === pid)?.trashed;
  const children = doc.unions.filter((u) => u.partners.includes(id)).flatMap((u) => u.children);
  const pets = doc.people.filter((p) => p.ownerId === id).map((p) => p.id);
  return [...children, ...pets].filter(alive);
}

const firstWord = (name: string) => name.trim().split(/\s+/)[0] || name;
const listNames = (names: string[]) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);

/** Reasons removing this person would leave someone else unlinked. Empty means it's safe. */
export function trashBlockers(doc: BranchDoc, id: string): string[] {
  const person = doc.people.find((p) => p.id === id);
  if (!person) return [];
  const live = (pid: string) => doc.people.some((p) => p.id === pid && !p.trashed);
  const nameOf = (pid: string) => firstWord(doc.people.find((p) => p.id === pid)?.name ?? doc.refs.find((r) => r.id === pid)?.name ?? "someone");
  const first = firstWord(person.name);
  const out: string[] = [];

  const children = [...new Set(doc.unions.filter((u) => u.partners.includes(id)).flatMap((u) => u.children))].filter(live);
  if (children.length)
    out.push(`${listNames(children.map(nameOf))} ${children.length === 1 ? "is" : "are"} ${first}’s ${children.length === 1 ? "child" : "children"}.`);
  const pets = doc.people.filter((p) => p.ownerId === id && !p.trashed);
  if (pets.length)
    out.push(`${listNames(pets.map((p) => firstWord(p.name)))} ${pets.length === 1 ? "is" : "are"} ${first}’s ${pets.length === 1 ? "pet" : "pets"}.`);

  const connectedElsewhere = (pid: string, except: string) =>
    doc.unions.some(
      (u) =>
        u.id !== except &&
        (u.partners.includes(pid) || u.children.includes(pid)) &&
        [...u.partners, ...u.children].some((o) => o !== pid && o !== id && live(o)),
    ) ||
    doc.people.some((p) => p.ownerId === pid && !p.trashed) ||
    doc.links.some((l) => l.personId === pid);
  for (const u of doc.unions) {
    if (u.partners.includes(id)) {
      for (const p of u.partners)
        if (p !== id && live(p) && !connectedElsewhere(p, u.id))
          out.push(`${nameOf(p)} married into the family through ${first} and would be left on their own.`);
    }
    if (u.children.includes(id) && !u.partners.some(live)) {
      const sibs = u.children.filter((c) => c !== id && live(c) && !connectedElsewhere(c, u.id));
      if (sibs.length && u.children.filter((c) => c !== id && live(c)).length === 1)
        out.push(`${nameOf(sibs[0])} is linked only as ${first}’s sibling. Add their parent first.`);
    }
  }
  for (const l of doc.links.filter((l) => l.personId === id)) out.push(`${first} is where the ${l.branchName} branch joins this tree.`);
  return out;
}

export function trashPerson(doc: BranchDoc, id: string): BranchDoc {
  const person = getPerson(doc, id);
  const blockers = trashBlockers(doc, id);
  if (blockers.length)
    throw new MutationError(`${firstWord(person.name)} can’t go to trash yet. ${blockers.join(" ")} Move or remove them first, so no one is left unlinked.`);
  return replacePerson(doc, { ...person, trashed: true });
}

/** Saves a hand-picked birth order for one family's children. Children not in `order` keep their place at the end. */
export function setChildOrder(doc: BranchDoc, unionId: string, order: string[]): BranchDoc {
  const union = doc.unions.find((u) => u.id === unionId);
  if (!union) throw new MutationError("That family isn’t part of this branch.");
  const kept = order.filter((id) => union.children.includes(id));
  return replaceUnion(doc, { ...union, children: [...kept, ...union.children.filter((id) => !kept.includes(id))], ordered: true });
}

export function restorePerson(doc: BranchDoc, id: string): BranchDoc {
  const person = { ...getPerson(doc, id) };
  delete person.trashed;
  return replacePerson(doc, person);
}

export const toRef = (p: Pick<Person, "id" | "name" | "gender" | "kind">, branchId: string, branchName: string): PersonRef => ({
  id: p.id,
  name: p.name,
  gender: p.gender,
  kind: p.kind,
  branchId,
  branchName,
});

export function addLink(doc: BranchDoc, link: Omit<BranchLink, "id">): BranchDoc {
  if (doc.links.some((l) => l.personId === link.personId && l.branchId === link.branchId)) return doc;
  return { ...doc, links: [...doc.links, { ...link, id: newId() }] };
}

export function parentBranch(
  anchor: Pick<Person, "id" | "name" | "gender" | "kind">,
  anchorBranch: { id: string; name: string },
  fields: PersonFields,
  branch: { id: string; name: string; color: BranchColor },
): BranchDoc {
  const parentId = newId();
  return {
    ...emptyDoc(branch.id, branch.name, branch.color),
    people: [{ ...fields, id: parentId, kind: "human" }],
    unions: [{ id: newId(), partners: [parentId], children: [anchor.id] }],
    refs: [toRef(anchor, anchorBranch.id, anchorBranch.name)],
  };
}

export function subtreeOf(doc: BranchDoc, rootId: string): Set<string> {
  const inDoc = new Set(doc.people.map((p) => p.id));
  const hasParentsHere = (id: string) => doc.unions.some((u) => u.children.includes(id) && u.partners.some((p) => inDoc.has(p)));
  const out = new Set<string>();
  const walk = (id: string) => {
    if (out.has(id) || !inDoc.has(id)) return;
    out.add(id);
    for (const u of doc.unions) {
      if (!u.partners.includes(id)) continue;
      for (const p of u.partners) if (p !== id && inDoc.has(p) && !hasParentsHere(p)) out.add(p);
      u.children.forEach(walk);
    }
    for (const p of doc.people) if (p.ownerId === id) out.add(p.id);
  };
  walk(rootId);
  return out;
}

export function rootsOf(doc: BranchDoc): string[] {
  const live = doc.people.filter((p) => !p.trashed && p.kind === "human");
  const ids = new Set(live.map((p) => p.id));
  const hasParents = (id: string) => doc.unions.some((u) => u.children.includes(id) && u.partners.some((p) => ids.has(p)));
  return live
    .filter((p) => !hasParents(p.id))
    .filter((p) => !doc.unions.some((u) => u.partners.includes(p.id) && u.partners.some((o) => o !== p.id && ids.has(o) && hasParents(o))))
    .map((p) => p.id);
}

/** Moves `moved` people (and families made only of them) out of `source` into a new branch doc. */
export function carveBranch(
  source: BranchDoc,
  moved: Set<string>,
  branch: { id: string; name: string; color: BranchColor },
  redact = false,
): { source: BranchDoc; created: BranchDoc } {
  if (!moved.size) throw new MutationError("That person isn’t part of this branch.");
  const inSource = (id: string) => source.people.some((x) => x.id === id);
  // a family moves only when all its parents and children here move too; otherwise it stays, so nobody left behind loses their parents
  const movedUnions = source.unions.filter(
    (u) =>
      u.partners.some((p) => moved.has(p)) && u.partners.every((p) => moved.has(p) || !inSource(p)) && u.children.every((c) => moved.has(c) || !inSource(c)),
  );
  let keptUnions = source.unions.filter((u) => !movedUnions.includes(u));
  // when hiding, a hidden child of a family that stays leaves no trace there: the private file gets its own copy of that family instead
  const copiedUnions: Union[] = [];
  if (redact) {
    const needed = (id: string) => keptUnions.some((u) => u.partners.includes(id));
    keptUnions = keptUnions.map((u) => {
      const gone = u.children.filter((c) => moved.has(c) && !needed(c));
      if (!gone.length) return u;
      copiedUnions.push({ id: `${u.id}-${branch.id}`.slice(0, 40), partners: u.partners, children: gone });
      return { ...u, children: u.children.filter((c) => !gone.includes(c)) };
    });
  }
  const byId = new Map<string, Person | PersonRef>([...source.refs, ...source.people].map((e) => [e.id, e]));
  const refFor = (id: string, home: { id: string; name: string }) => {
    const e = byId.get(id)!;
    return "branchId" in e ? e : toRef(e, home.id, home.name);
  };

  const createdUnions = [...movedUnions, ...copiedUnions];
  const createdMembers = new Set(createdUnions.flatMap((u) => [...u.partners, ...u.children]));
  const created: BranchDoc = {
    ...emptyDoc(branch.id, branch.name, branch.color),
    people: source.people.filter((p) => moved.has(p.id)),
    unions: createdUnions,
    refs: [...createdMembers].filter((id) => !moved.has(id) && byId.has(id)).map((id) => refFor(id, source)),
    links: source.links.filter((l) => moved.has(l.personId)),
  };

  const keptMembers = new Set(keptUnions.flatMap((u) => [...u.partners, ...u.children]));
  const leftRefs = [...moved]
    .filter((id) => keptMembers.has(id))
    .map((id) => ({ ...refFor(id, branch), ...(redact ? { name: "Private", branchName: "Private" } : {}) }));
  const movedNames = source.people.filter((p) => moved.has(p.id)).flatMap((p) => [p.name, p.shortName ?? ""].filter((n) => n.trim().length > 1));
  const remaining: BranchDoc = {
    ...source,
    people: source.people.filter((p) => !moved.has(p.id)),
    unions: keptUnions,
    refs: [...source.refs.filter((r) => keptMembers.has(r.id)), ...leftRefs],
    links: source.links.filter((l) => !moved.has(l.personId)),
    // old undo snapshots still hold the moved people's details, so drop them from the shared file
    log: redact ? source.log.map((e) => scrubEntry(e, moved, new Set(movedUnions.map((u) => u.id)), movedNames)) : source.log,
  };
  return { source: remaining, created };
}

function scrubEntry(entry: LogEntry, people: Set<string>, unions: Set<string>, names: string[]): LogEntry {
  const snap = entry.before;
  const touched =
    Object.keys(snap.people).some((id) => people.has(id)) || Object.keys(snap.unions).some((id) => unions.has(id)) || names.some((n) => entry.text.includes(n));
  if (!touched) return entry;
  // emptied snapshot also means this entry can no longer be undone, which would half-restore private people
  return { ...entry, text: "made a change that is now private", before: { people: {}, unions: {}, refs: {}, links: {} } };
}

export function splitBranch(
  source: BranchDoc,
  rootId: string,
  branch: { id: string; name: string; color: BranchColor },
): { source: BranchDoc; created: BranchDoc } {
  const carved = carveBranch(source, subtreeOf(source, rootId), branch);
  return {
    source: addLink(carved.source, { personId: rootId, branchId: branch.id, branchName: branch.name, direction: "down" }),
    created: carved.created,
  };
}

/** Who "hide X (and everyone below)" would take: X, then partners who married in, children, pets and so on down, never entering `keep`. */
export function hideSet(doc: BranchDoc, rootId: string, below: boolean, keep: Set<string>): Set<string> {
  const inDoc = new Set(doc.people.filter((p) => !p.trashed).map((p) => p.id));
  const out = new Set<string>();
  const pets = (id: string) => doc.people.filter((p) => p.ownerId === id && inDoc.has(p.id)).forEach((p) => out.add(p.id));
  if (!inDoc.has(rootId)) return out;
  out.add(rootId);
  pets(rootId);
  if (!below) return out;
  const hasParentsHere = (id: string) => doc.unions.some((u) => u.children.includes(id) && u.partners.some((p) => inDoc.has(p)));
  const take = (id: string) => {
    out.add(id);
    pets(id);
  };
  const walk = (id: string) => {
    for (const u of doc.unions) {
      if (!u.partners.includes(id)) continue;
      for (const p of u.partners) if (p !== id && inDoc.has(p) && !keep.has(p) && !hasParentsHere(p) && !out.has(p)) take(p);
      for (const c of u.children) {
        if (!inDoc.has(c) || keep.has(c) || out.has(c)) continue;
        take(c);
        walk(c);
      }
    }
  };
  walk(rootId);
  return out;
}

export const PALETTE: BranchColor[] = ["b1", "b2", "b3", "b4", "b5", "b6", "b7", "b8", "b9", "b10", "b11", "b12"];
export function nextColor(used: BranchColor[]): BranchColor {
  return PALETTE.find((c) => !used.includes(c)) ?? PALETTE[used.length % PALETTE.length];
}

export const familyName = (fullName: string) => {
  const parts = fullName.trim().split(/\s+/);
  const last = parts[parts.length - 1].replace(/\.$/, "");
  if (parts.length === 1) return `${parts[0]} family`;
  return last.length > 2 ? `${last} family` : `${parts[0]}’s family`;
};
