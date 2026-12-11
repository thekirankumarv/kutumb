import { DOB_PATTERN } from "./dates";
import type { BranchColor, BranchDoc, BranchLink, Person, PersonFields, PersonRef, Relation, Snapshot, Union } from "./types";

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

export function trashPerson(doc: BranchDoc, id: string): BranchDoc {
  const person = getPerson(doc, id);
  if (dependentsOf(doc, id).length) throw new MutationError(`Move ${person.name.split(" ")[0]}’s children and pets first, so no one is left unlinked.`);
  return replacePerson(doc, { ...person, trashed: true });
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

export function splitBranch(
  source: BranchDoc,
  rootId: string,
  branch: { id: string; name: string; color: BranchColor },
): { source: BranchDoc; created: BranchDoc } {
  const moved = subtreeOf(source, rootId);
  if (!moved.size) throw new MutationError("That person isn’t part of this branch.");
  const movedUnions = source.unions.filter(
    (u) => u.partners.every((p) => moved.has(p) || !source.people.some((x) => x.id === p)) && u.partners.some((p) => moved.has(p)),
  );
  const keptUnions = source.unions.filter((u) => !movedUnions.includes(u));
  const byId = new Map<string, Person | PersonRef>([...source.refs, ...source.people].map((e) => [e.id, e]));
  const refFor = (id: string, home: { id: string; name: string }) => {
    const e = byId.get(id)!;
    return "branchId" in e ? e : toRef(e, home.id, home.name);
  };

  const createdMembers = new Set(movedUnions.flatMap((u) => [...u.partners, ...u.children]));
  const created: BranchDoc = {
    ...emptyDoc(branch.id, branch.name, branch.color),
    people: source.people.filter((p) => moved.has(p.id)),
    unions: movedUnions,
    refs: [...createdMembers].filter((id) => !moved.has(id) && byId.has(id)).map((id) => refFor(id, source)),
    links: source.links.filter((l) => moved.has(l.personId)),
  };

  const keptMembers = new Set(keptUnions.flatMap((u) => [...u.partners, ...u.children]));
  const remaining: BranchDoc = {
    ...source,
    people: source.people.filter((p) => !moved.has(p.id)),
    unions: keptUnions,
    refs: [...source.refs.filter((r) => keptMembers.has(r.id)), ...[...moved].filter((id) => keptMembers.has(id)).map((id) => refFor(id, branch))],
    links: source.links.filter((l) => !moved.has(l.personId)),
  };

  return {
    source: addLink(remaining, { personId: rootId, branchId: branch.id, branchName: branch.name, direction: "down" }),
    created,
  };
}

const PALETTE: BranchColor[] = ["b1", "b2", "b3", "b4", "b5", "b6"];
export function nextColor(used: BranchColor[]): BranchColor {
  return PALETTE.find((c) => !used.includes(c)) ?? PALETTE[used.length % PALETTE.length];
}

export const familyName = (fullName: string) => {
  const parts = fullName.trim().split(/\s+/);
  return `${parts.length > 1 ? parts[parts.length - 1] : parts[0]} family`;
};
