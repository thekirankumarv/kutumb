import { describe as suite, expect, it } from "vitest";
import { describe, findPath, isNear, pathLinks, relationsFrom, sideOf } from "./kinship";
import { DEMO_ACCOUNTS, sampleDocs } from "./sample";
import type { Branch } from "./types";
import { buildView, nearView } from "./view";

function viewFor(accountId: string) {
  const account = DEMO_ACCOUNTS.find((a) => a.id === accountId)!;
  const branches: Branch[] = sampleDocs()
    .filter((d) => account.access[d.id])
    .map((doc) => ({ doc, role: account.access[doc.id], ownerName: "" }));
  return buildView(branches);
}

const label = (view: ReturnType<typeof viewFor>, from: string, to: string, terms: "desi" | "en" = "desi") =>
  describe(findPath(view, from, to)?.codes, terms).label;

suite("kinship", () => {
  const view = viewFor("arjun");

  it("names close relatives in Hindi and English", () => {
    expect(label(view, "arjun", "ramesh")).toBe("Dada");
    expect(label(view, "arjun", "prakash")).toBe("Nana");
    expect(label(view, "arjun", "vikas")).toBe("Mama");
    expect(label(view, "arjun", "meena")).toBe("Bua");
    expect(label(view, "arjun", "anita")).toBe("Chachi");
    expect(label(view, "arjun", "vikas", "en")).toBe("Uncle");
  });

  it("finds cousins through the mother's side", () => {
    const result = findPath(view, "arjun", "riya")!;
    expect(result.codes).toBe("MBD");
    expect(result.path).toEqual(["arjun", "sunita", "vikas", "riya"]);
    expect(describe(result.codes, "desi").label).toBe("Mameri behen");
    expect(describe(result.codes, "en").chain).toBe("mother’s brother’s daughter");
  });

  it("resolves in-laws and pets", () => {
    expect(label(view, "arjun", "venkat")).toBe("Sasur");
    expect(label(view, "arjun", "bruno")).toBe("Paltu");
    expect(label(view, "aanya", "ramesh")).toBe("Pardada");
  });

  it("reads relations from the signed-in person's side", () => {
    const kabir = viewFor("kabir");
    expect(label(kabir, "kabir", "arjun")).toBe("Bhai");
    expect(label(kabir, "kabir", "priya")).toBe("Bhabhi");
    expect(label(kabir, "kabir", "anil")).toBe("Sasur");
  });

  it("falls back to a readable chain for long paths", () => {
    const d = describe("MBWF", "desi");
    expect(d.label).toBe("Mami’s father");
    expect(describe("MBWF", "en").label).toBe("Aunt’s father");
    expect(d.term).toBe("Mother’s brother’s wife’s father");
    expect(describe("FBWZH", "desi").label).toBe("Relative");
    expect(describe(undefined, "desi").label).toBe("Not linked");
    expect(describe("", "en").label).toBe("You");
  });

  it("names distant relatives and speaks Kannada", () => {
    expect(describe("MMB", "en").label).toBe("Grandmother’s brother");
    expect(describe("MMB", "en").term).toBe("Grand-uncle");
    expect(describe("MMBD", "en").label).toBe("Mother’s cousin");
    expect(describe("MMBDD", "en").label).toBe("Second cousin");
    expect(describe("MMBDH", "en").label).toBe("Mother’s cousin’s husband");
    expect(describe("FBSS", "en").label).toBe("Cousin’s son");
    expect(describe("BSS", "en").term).toBe("Grand-nephew");
    expect(describe("FF", "kn").label).toBe("Ajja");
    expect(describe("MB", "kn").label).toBe("Maava");
    expect(describe("MB", "kn").term).toBe("Uncle");
    expect(describe("MBWF", "kn").label).toBe("Atte’s father");
  });

  it("classifies sides from the first step", () => {
    expect(sideOf("BWF")).toBe("inl");
    expect(sideOf("MZH")).toBe("mat");
    expect(sideOf("FF")).toBe("pat");
    expect(sideOf("MB")).toBe("mat");
    expect(sideOf("WF")).toBe("inl");
    expect(sideOf("S")).toBe("core");
    expect(sideOf(undefined)).toBe("none");
  });

  it("returns the drawn links along a path", () => {
    const links = pathLinks(view, findPath(view, "arjun", "riya")!);
    expect([...links]).toEqual(["c:u4:arjun", "p:sunita:u4", "c:u2:sunita", "c:u2:vikas", "p:vikas:u5", "c:u5:riya"]);
  });

  it("close family keeps near relatives and drops distant ones", () => {
    const rel = relationsFrom(view, "arjun");
    const near = nearView(view, new Set([...rel].filter(([, r]) => isNear(r.codes)).map(([id]) => id)));
    const far = [...rel].filter(([, r]) => !isNear(r.codes)).map(([id]) => id);
    for (const id of far) expect(near.people.has(id)).toBe(false);
    expect(near.people.has("riya")).toBe(true);
    for (const u of near.unions) for (const id of [...u.partners, ...u.children]) expect(near.people.has(id)).toBe(true);
    expect(isNear("MMBD")).toBe(false);
    expect(isNear("FBSW")).toBe(true);
  });

  it("reaches everyone connected in the visible tree", () => {
    expect(relationsFrom(view, "arjun").size).toBe(view.people.size);
  });
});
