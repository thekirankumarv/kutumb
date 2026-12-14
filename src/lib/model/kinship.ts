import { childLinkId, partnerLinkId, petLinkId, type TreeView } from "./view";

export type Step = "F" | "M" | "A" | "S" | "D" | "C" | "B" | "Z" | "G" | "H" | "W" | "E" | "T" | "O";
export type Terms = "desi" | "kn" | "en";
export type Side = "pat" | "mat" | "inl" | "core" | "none";

export interface PathResult {
  codes: string;
  path: string[];
}

const KIN: Record<string, [string, string, string]> = {
  F: ["Father", "Papa", "Appa"],
  M: ["Mother", "Maa", "Amma"],
  B: ["Brother", "Bhai", "Anna / Tamma"],
  Z: ["Sister", "Behen", "Akka / Tangi"],
  S: ["Son", "Beta", "Maga"],
  D: ["Daughter", "Beti", "Magalu"],
  H: ["Husband", "Pati", "Ganda"],
  W: ["Wife", "Patni", "Hendati"],
  T: ["Pet", "Paltu", "Saaku prani"],
  FF: ["Grandfather", "Dada", "Ajja"],
  FM: ["Grandmother", "Dadi", "Ajji"],
  MF: ["Grandfather", "Nana", "Ajja"],
  MM: ["Grandmother", "Nani", "Ajji"],
  FFF: ["Great-grandfather", "Pardada", "Muttajja"],
  FFM: ["Great-grandmother", "Pardadi", "Muttajji"],
  FMF: ["Great-grandfather", "Pardada", "Muttajja"],
  FMM: ["Great-grandmother", "Pardadi", "Muttajji"],
  MFF: ["Great-grandfather", "Parnana", "Muttajja"],
  MFM: ["Great-grandmother", "Parnani", "Muttajji"],
  MMF: ["Great-grandfather", "Parnana", "Muttajja"],
  MMM: ["Great-grandmother", "Parnani", "Muttajji"],
  FB: ["Uncle", "Chacha", "Doddappa / Chikkappa"],
  FZ: ["Aunt", "Bua", "Atte"],
  MB: ["Uncle", "Mama", "Maava"],
  MZ: ["Aunt", "Mausi", "Doddamma / Chikkamma"],
  FBW: ["Aunt", "Chachi", "Doddamma / Chikkamma"],
  FZH: ["Uncle", "Fufa", "Maava"],
  MBW: ["Aunt", "Mami", "Atte"],
  MZH: ["Uncle", "Mausa", "Doddappa / Chikkappa"],
  FBS: ["Cousin", "Chachera bhai", "Anna / Tamma"],
  FBD: ["Cousin", "Chacheri behen", "Akka / Tangi"],
  FZS: ["Cousin", "Phuphera bhai", "Bhava / Maiduna"],
  FZD: ["Cousin", "Phupheri behen", "Atte magalu"],
  MBS: ["Cousin", "Mamera bhai", "Bhava / Maiduna"],
  MBD: ["Cousin", "Mameri behen", "Maavana magalu"],
  MZS: ["Cousin", "Mausera bhai", "Anna / Tamma"],
  MZD: ["Cousin", "Mauseri behen", "Akka / Tangi"],
  BW: ["Sister-in-law", "Bhabhi", "Attige / Naadini"],
  ZH: ["Brother-in-law", "Jija", "Bhava / Maiduna"],
  WF: ["Father-in-law", "Sasur", "Maava"],
  WM: ["Mother-in-law", "Saas", "Atte"],
  HF: ["Father-in-law", "Sasur", "Maava"],
  HM: ["Mother-in-law", "Saas", "Atte"],
  WB: ["Brother-in-law", "Saala", "Bhava / Maiduna"],
  WZ: ["Sister-in-law", "Saali", "Attige / Naadini"],
  HB: ["Brother-in-law", "Devar", "Bhava / Maiduna"],
  HZ: ["Sister-in-law", "Nanad", "Attige / Naadini"],
  SW: ["Daughter-in-law", "Bahu", "Sose"],
  DH: ["Son-in-law", "Damad", "Aliya"],
  SS: ["Grandson", "Pota", "Mommaga"],
  SD: ["Granddaughter", "Poti", "Mommagalu"],
  DS: ["Grandson", "Nati", "Mommaga"],
  DD: ["Granddaughter", "Natin", "Mommagalu"],
  BS: ["Nephew", "Bhatija", "Sodarana maga"],
  BD: ["Niece", "Bhatiji", "Sodarana magalu"],
  ZS: ["Nephew", "Bhanja", "Aliya"],
  ZD: ["Niece", "Bhanji", "Sodariya magalu"],
  SSS: ["Great-grandson", "Parpota", "Marimommaga"],
  SSD: ["Great-granddaughter", "Parpoti", "Marimommagalu"],
  SWF: ["Co-father-in-law", "Samdhi", "Beegaru"],
  SWM: ["Co-mother-in-law", "Samdhan", "Beegati"],
  DHF: ["Co-father-in-law", "Samdhi", "Beegaru"],
  DHM: ["Co-mother-in-law", "Samdhan", "Beegati"],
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

export const isNear = (codes: string) => codes.length <= 3 || (codes.length === 4 && "HWE".includes(codes[3]));

export const findPath = (view: TreeView, from: string, to: string) => relationsFrom(view, from).get(to) ?? null;

export interface Description {
  label: string;
  term: string;
  desi: string;
  chain: string;
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const ORD = ["", "", "Second", "Third", "Fourth", "Fifth"];
const gendered = (step: string, m: string, f: string) => ("FBS".includes(step) ? m : "MZD".includes(step) ? f : `${m}/${f.toLowerCase()}`);

function generic(codes: string): string | null {
  const spouse = "HWE".includes(codes[codes.length - 1]) ? codes[codes.length - 1] : "";
  const core = spouse ? codes.slice(0, -1) : codes;
  const m = /^([FMA]*)([BZG]?)([SDC]*)$/.exec(core);
  if (!m || !m[2]) return null;
  const up = m[1].length;
  const down = m[3].length;
  const last = core[core.length - 1];
  const greats = (n: number) => "Great-".repeat(Math.max(0, n));
  let word: string;
  if (up === 0) word = down === 1 ? gendered(last, "Nephew", "Niece") : `${greats(down - 2)}Grand-${gendered(last, "nephew", "niece")}`;
  else if (down === 0) word = up === 1 ? gendered(last, "Uncle", "Aunt") : `${greats(up - 2)}Grand-${gendered(last, "uncle", "aunt")}`;
  else {
    const degree = Math.min(up, down);
    if (degree >= ORD.length) return null;
    const cousin = degree === 1 ? "Cousin" : `${ORD[degree]} cousin`;
    if (up === down) word = cousin;
    else if (up > down) word = `${KIN[core.slice(0, up - down)]?.[0] ?? "Relative"}’s ${cousin.toLowerCase()}`;
    else word = `${cousin}’s ${down - up === 1 ? "child" : `${greats(down - up - 2)}grandchild`}`;
  }
  return spouse ? `${word}’s ${STEP_WORD[spouse as Step]}` : word;
}

export function describe(codes: string | undefined, terms: Terms): Description {
  if (codes === undefined) return { label: "Not linked", term: "Not linked yet", desi: "", chain: "" };
  if (codes === "") return { label: "You", term: "You", desi: "", chain: "" };
  const lang = terms === "kn" ? 2 : 1;
  const known = KIN[codes];
  const chain = [...codes].map((c) => STEP_WORD[c as Step]).join("’s ");
  const term = known ? known[0] : (generic(codes) ?? capitalize(chain));
  const desi = known ? known[lang] : "";
  if (known) return { label: terms === "en" ? term : desi, term, desi, chain };
  const prefix = KIN[codes.slice(0, -1)];
  const last = STEP_WORD[codes[codes.length - 1] as Step];
  const label = prefix ? `${terms === "en" ? prefix[0] : prefix[lang]}’s ${last}` : term !== capitalize(chain) || codes.length <= 2 ? term : "Relative";
  return { label, term, desi, chain };
}

export function sideOf(codes: string | undefined): Side {
  if (codes === undefined) return "none";
  const first = codes[0];
  if (first === "F") return "pat";
  if (first === "M") return "mat";
  if (/[HWE]/.test(codes)) return "inl";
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
