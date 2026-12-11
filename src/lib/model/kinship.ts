import { childLinkId, partnerLinkId, petLinkId, type TreeView } from "./view";

export type Step = "F" | "M" | "A" | "S" | "D" | "C" | "B" | "Z" | "G" | "H" | "W" | "E" | "T" | "O";
export type Terms = "desi" | "en";
export type Side = "pat" | "mat" | "inl" | "core" | "none";

export interface PathResult {
  codes: string;
  path: string[];
}

const KIN: Record<string, [string, string]> = {
  F: ["Father", "Papa"],
  M: ["Mother", "Maa"],
  B: ["Brother", "Bhai"],
  Z: ["Sister", "Behen"],
  S: ["Son", "Beta"],
  D: ["Daughter", "Beti"],
  H: ["Husband", "Pati"],
  W: ["Wife", "Patni"],
  T: ["Pet", "Paltu"],
  FF: ["Grandfather", "Dada"],
  FM: ["Grandmother", "Dadi"],
  MF: ["Grandfather", "Nana"],
  MM: ["Grandmother", "Nani"],
  FFF: ["Great-grandfather", "Pardada"],
  FFM: ["Great-grandmother", "Pardadi"],
  FMF: ["Great-grandfather", "Pardada"],
  FMM: ["Great-grandmother", "Pardadi"],
  MFF: ["Great-grandfather", "Parnana"],
  MFM: ["Great-grandmother", "Parnani"],
  MMF: ["Great-grandfather", "Parnana"],
  MMM: ["Great-grandmother", "Parnani"],
  FB: ["Uncle", "Chacha"],
  FZ: ["Aunt", "Bua"],
  MB: ["Uncle", "Mama"],
  MZ: ["Aunt", "Mausi"],
  FBW: ["Aunt", "Chachi"],
  FZH: ["Uncle", "Fufa"],
  MBW: ["Aunt", "Mami"],
  MZH: ["Uncle", "Mausa"],
  FBS: ["Cousin", "Chachera bhai"],
  FBD: ["Cousin", "Chacheri behen"],
  FZS: ["Cousin", "Phuphera bhai"],
  FZD: ["Cousin", "Phupheri behen"],
  MBS: ["Cousin", "Mamera bhai"],
  MBD: ["Cousin", "Mameri behen"],
  MZS: ["Cousin", "Mausera bhai"],
  MZD: ["Cousin", "Mauseri behen"],
  BW: ["Sister-in-law", "Bhabhi"],
  ZH: ["Brother-in-law", "Jija"],
  WF: ["Father-in-law", "Sasur"],
  WM: ["Mother-in-law", "Saas"],
  HF: ["Father-in-law", "Sasur"],
  HM: ["Mother-in-law", "Saas"],
  WB: ["Brother-in-law", "Saala"],
  WZ: ["Sister-in-law", "Saali"],
  HB: ["Brother-in-law", "Devar"],
  HZ: ["Sister-in-law", "Nanad"],
  SW: ["Daughter-in-law", "Bahu"],
  DH: ["Son-in-law", "Damad"],
  SS: ["Grandson", "Pota"],
  SD: ["Granddaughter", "Poti"],
  DS: ["Grandson", "Nati"],
  DD: ["Granddaughter", "Natin"],
  BS: ["Nephew", "Bhatija"],
  BD: ["Niece", "Bhatiji"],
  ZS: ["Nephew", "Bhanja"],
  ZD: ["Niece", "Bhanji"],
  SSS: ["Great-grandson", "Parpota"],
  SSD: ["Great-granddaughter", "Parpoti"],
  SWF: ["Co-father-in-law", "Samdhi"],
  SWM: ["Co-mother-in-law", "Samdhan"],
  DHF: ["Co-father-in-law", "Samdhi"],
  DHM: ["Co-mother-in-law", "Samdhan"],
};

export const STEP_WORD: Record<Step, string> = {
  F: "father",
  M: "mother",
  A: "parent",
  S: "son",
  D: "daughter",
  C: "child",
  B: "brother",
  Z: "sister",
  G: "sibling",
  H: "husband",
  W: "wife",
  E: "partner",
  T: "pet",
  O: "owner",
};

const byGender = (gender: string, m: Step, f: Step, o: Step): Step => (gender === "m" ? m : gender === "f" ? f : o);

export function neighbors(view: TreeView, id: string): [string, Step][] {
  const out: [string, Step][] = [];
  const g = (pid: string) => view.people.get(pid)?.gender ?? "o";
  for (const u of view.unions) {
    if (u.partners.includes(id)) {
      for (const o of u.partners) if (o !== id) out.push([o, byGender(g(o), "H", "W", "E")]);
      for (const c of u.children) out.push([c, byGender(g(c), "S", "D", "C")]);
    }
    if (u.children.includes(id)) {
      for (const o of u.partners) out.push([o, byGender(g(o), "F", "M", "A")]);
      for (const c of u.children) if (c !== id) out.push([c, byGender(g(c), "B", "Z", "G")]);
    }
  }
  for (const p of view.people.values()) if (p.ownerId === id) out.push([p.id, "T"]);
  const owner = view.people.get(id)?.ownerId;
  if (owner && view.people.has(owner)) out.push([owner, "O"]);
  return out;
}

export function relationsFrom(view: TreeView, from: string): Map<string, PathResult> {
  const seen = new Map<string, PathResult>([[from, { codes: "", path: [from] }]]);
  const queue = [from];
  while (queue.length) {
    const a = queue.shift()!;
    const base = seen.get(a)!;
    for (const [b, step] of neighbors(view, a)) {
      if (seen.has(b)) continue;
      seen.set(b, { codes: base.codes + step, path: [...base.path, b] });
      queue.push(b);
    }
  }
  return seen;
}

export const findPath = (view: TreeView, from: string, to: string) => relationsFrom(view, from).get(to) ?? null;

export interface Description {
  label: string;
  term: string;
  desi: string;
  chain: string;
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function describe(codes: string | undefined, terms: Terms): Description {
  if (codes === undefined) return { label: "Not linked", term: "Not linked yet", desi: "", chain: "" };
  if (codes === "") return { label: "You", term: "You", desi: "", chain: "" };
  const known = KIN[codes];
  const chain = [...codes].map((c) => STEP_WORD[c as Step]).join("’s ");
  const term = known ? known[0] : capitalize(chain);
  const desi = known ? known[1] : "";
  if (known) return { label: terms === "desi" ? desi : term, term, desi, chain };
  const prefix = KIN[codes.slice(0, -1)];
  const last = STEP_WORD[codes[codes.length - 1] as Step];
  const label = prefix ? `${terms === "desi" ? prefix[1] : prefix[0]}’s ${last}` : codes.length <= 2 ? capitalize(chain) : "Relative";
  return { label, term, desi, chain };
}

export function sideOf(codes: string | undefined): Side {
  if (codes === undefined) return "none";
  const first = codes[0];
  if (first === "F") return "pat";
  if (first === "M") return "mat";
  if (first === "H" || first === "W" || first === "E") return "inl";
  return "core";
}

export function pathLinks(view: TreeView, result: PathResult): Set<string> {
  const links = new Set<string>();
  const find = (pred: (u: (typeof view.unions)[number]) => boolean) => view.unions.find(pred);
  for (let i = 1; i < result.path.length; i++) {
    const a = result.path[i - 1];
    const b = result.path[i];
    const step = result.codes[i - 1];
    if ("FMA".includes(step)) {
      const u = find((u) => u.children.includes(a) && u.partners.includes(b));
      if (u) links.add(childLinkId(u.id, a)).add(partnerLinkId(b, u.id));
    } else if ("SDC".includes(step)) {
      const u = find((u) => u.partners.includes(a) && u.children.includes(b));
      if (u) links.add(partnerLinkId(a, u.id)).add(childLinkId(u.id, b));
    } else if ("BZG".includes(step)) {
      const u = find((u) => u.children.includes(a) && u.children.includes(b));
      if (u) links.add(childLinkId(u.id, a)).add(childLinkId(u.id, b));
    } else if ("HWE".includes(step)) {
      const u = find((u) => u.partners.includes(a) && u.partners.includes(b));
      if (u) links.add(partnerLinkId(a, u.id)).add(partnerLinkId(b, u.id));
    } else if (step === "T") links.add(petLinkId(b));
    else if (step === "O") links.add(petLinkId(a));
  }
  return links;
}
