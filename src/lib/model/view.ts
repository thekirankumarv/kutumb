import { year } from "./dates";
import { PALETTE } from "./mutations";
import type { Branch, BranchColor, BranchLink, Person, Role, Union } from "./types";

export type Access = "full" | "limited";

export interface ViewPerson extends Person {
  branchId: string;
  branchName: string;
  access: Access;
  role: Role | null;
}

export interface ViewUnion extends Union {
  branchId: string;
}

export interface Stub {
  personId: string;
  link: BranchLink;
}

export interface TreeView {
  people: Map<string, ViewPerson>;
  unions: ViewUnion[];
  stubs: Stub[];
  branches: Map<string, Branch>;
  colors: Map<string, BranchColor>;
  duplicates: Map<string, string[]>;
}

const EMPTY_FIELDS = {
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

export function buildView(branches: Branch[]): TreeView {
  const byId = new Map(branches.map((b) => [b.doc.id, b]));
  const people = new Map<string, ViewPerson>();
  const trashed = new Set<string>();

  for (const b of branches) {
    for (const p of b.doc.people) {
      if (p.trashed) {
        trashed.add(p.id);
        continue;
      }
      people.set(p.id, { ...p, branchId: b.doc.id, branchName: b.doc.name, access: "full", role: b.role });
    }
  }

  for (const b of branches) {
    for (const u of b.doc.unions) {
      for (const id of [...u.partners, ...u.children]) {
        if (people.has(id) || trashed.has(id)) continue;
        const ref = b.doc.refs.find((r) => r.id === id);
        if (!ref) continue;
        people.set(id, {
          ...EMPTY_FIELDS,
          id,
          name: ref.name,
          gender: ref.gender,
          kind: ref.kind,
          branchId: ref.branchId,
          branchName: ref.branchName,
          access: "limited",
          role: null,
        });
      }
    }
  }

  const seen = new Set<string>();
  const unions: ViewUnion[] = [];
  for (const b of branches) {
    for (const u of b.doc.unions) {
      if (seen.has(u.id)) continue;
      seen.add(u.id);
      const partners = u.partners.filter((id) => people.has(id));
      const children = u.children.filter((id) => people.has(id));
      // siblings added before their parents share a union with no partners; keep it so they stay linked
      if (!partners.length && children.length < 2) continue;
      // the same couple can appear in two files (a private branch keeps its own copy); show them as one family
      const key = partners.length ? [...partners].sort().join("+") : "";
      const twin = key ? unions.find((x) => x.partners.length === partners.length && [...x.partners].sort().join("+") === key) : undefined;
      if (twin) {
        twin.children = [...new Set([...twin.children, ...children])];
        continue;
      }
      unions.push({ ...u, partners, children, branchId: b.doc.id });
    }
  }

  const stubs: Stub[] = [];
  const stubKeys = new Set<string>();
  for (const b of branches) {
    for (const link of b.doc.links) {
      const key = `${link.personId}:${link.branchId}`;
      if (byId.has(link.branchId) || !people.has(link.personId) || stubKeys.has(key)) continue;
      stubKeys.add(key);
      stubs.push({ personId: link.personId, link });
    }
  }

  const colors = new Map<string, BranchColor>();
  for (const b of [...branches].sort((x, y) => x.doc.id.localeCompare(y.doc.id))) {
    const taken = new Set(colors.values());
    colors.set(b.doc.id, taken.has(b.doc.color) ? (PALETTE.find((c) => !taken.has(c)) ?? b.doc.color) : b.doc.color);
  }

  const homes = new Map<string, string[]>();
  for (const b of branches) for (const p of b.doc.people) if (!p.trashed) homes.set(p.id, [...(homes.get(p.id) ?? []), b.doc.id]);
  const duplicates = new Map([...homes].filter(([, ids]) => ids.length > 1));

  return { people, unions, stubs, branches: byId, colors, duplicates };
}

export function familyOf(view: TreeView, id: string) {
  const parents: string[] = [];
  const partners: string[] = [];
  const children: string[] = [];
  const siblings: string[] = [];
  for (const u of view.unions) {
    if (u.children.includes(id)) {
      parents.push(...u.partners);
      siblings.push(...u.children.filter((c) => c !== id));
    }
    if (u.partners.includes(id)) {
      partners.push(...u.partners.filter((p) => p !== id));
      children.push(...u.children);
    }
  }
  const pets = [...view.people.values()].filter((p) => p.ownerId === id).map((p) => p.id);
  const ownerId = view.people.get(id)?.ownerId;
  const owner = ownerId && view.people.has(ownerId) ? [ownerId] : [];
  const unique = (ids: string[]) => [...new Set(ids)];
  return {
    parents: unique(parents),
    partners: unique(partners),
    children: unique(children),
    siblings: unique(siblings),
    pets,
    owner,
  };
}

export function lineage(view: TreeView, id: string) {
  const nodes = new Set([id]);
  const links = new Set<string>();
  const up = (x: string) => {
    for (const u of view.unions) {
      if (!u.children.includes(x)) continue;
      links.add(childLinkId(u.id, x));
      for (const p of u.partners) {
        if (nodes.has(p)) continue;
        nodes.add(p);
        links.add(partnerLinkId(p, u.id));
        up(p);
      }
    }
  };
  const down = (x: string) => {
    for (const u of view.unions) {
      if (!u.partners.includes(x)) continue;
      for (const p of u.partners) {
        nodes.add(p);
        links.add(partnerLinkId(p, u.id));
      }
      for (const c of u.children) {
        links.add(childLinkId(u.id, c));
        if (nodes.has(c)) continue;
        nodes.add(c);
        down(c);
      }
    }
    for (const p of view.people.values()) {
      if (p.ownerId !== x) continue;
      nodes.add(p.id);
      links.add(petLinkId(p.id));
    }
  };
  up(id);
  down(id);
  return { nodes, links };
}

export function branchHighlight(view: TreeView, branchId: string) {
  const nodes = new Set([...view.people.values()].filter((p) => p.branchId === branchId).map((p) => p.id));
  const links = new Set<string>();
  for (const u of view.unions) {
    for (const p of u.partners) if (nodes.has(p)) links.add(partnerLinkId(p, u.id));
    for (const c of u.children) if (nodes.has(c) && u.partners.some((p) => nodes.has(p))) links.add(childLinkId(u.id, c));
  }
  for (const id of nodes) if (view.people.get(id)?.ownerId) links.add(petLinkId(id));
  return { nodes, links };
}

export const partnerLinkId = (personId: string, unionId: string) => `p:${personId}:${unionId}`;
export const childLinkId = (unionId: string, childId: string) => `c:${unionId}:${childId}`;
export const petLinkId = (petId: string) => `pet:${petId}`;

/** Birth order of a family's children: hand-picked if someone set it, otherwise by birth date (unknown dates last, in the order added). */
export function childOrder(view: Pick<TreeView, "people">, union: Pick<Union, "children" | "ordered">): string[] {
  if (union.ordered) return [...union.children];
  const dob = (id: string) => {
    const d = view.people.get(id)?.dob ?? "";
    return year(d) ? d : "9999";
  };
  return [...union.children].sort((a, b) => dob(a).localeCompare(dob(b)));
}

export function nearView(view: TreeView, keep: Set<string>): TreeView {
  const people = new Map([...view.people].filter(([id, p]) => keep.has(id) || (p.ownerId !== undefined && keep.has(p.ownerId))));
  const unions = view.unions
    .map((u) => ({ ...u, partners: u.partners.filter((id) => people.has(id)), children: u.children.filter((id) => people.has(id)) }))
    .filter((u) => u.partners.length > 0 && u.partners.length + u.children.length > 1);
  return { ...view, people, unions, stubs: view.stubs.filter((s) => people.has(s.personId)) };
}
