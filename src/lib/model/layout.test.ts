import { describe, expect, it } from "vitest";
import { autoLayout, LAYOUT, resolveOverlaps } from "./layout";
import { DEMO_ACCOUNTS, sampleDocs } from "./sample";
import { buildView } from "./view";

function viewFor(accountId: string) {
  const account = DEMO_ACCOUNTS.find((a) => a.id === accountId)!;
  return buildView(
    sampleDocs()
      .filter((d) => account.access[d.id])
      .map((doc) => ({ doc, role: account.access[doc.id], ownerName: "" })),
  );
}

function expectNoOverlaps(positions: Map<string, { x: number; y: number }>) {
  const rows = new Map<number, number[]>();
  for (const p of positions.values()) rows.set(p.y, [...(rows.get(p.y) ?? []), p.x]);
  for (const xs of rows.values()) {
    xs.sort((a, b) => a - b);
    for (let i = 1; i < xs.length; i++) expect(xs[i] - xs[i - 1]).toBeGreaterThanOrEqual(LAYOUT.partnerGap - 0.01);
  }
}

describe("autoLayout", () => {
  const view = viewFor("arjun");
  const pos = autoLayout(view);
  const x = (id: string) => pos.get(id)!.x;
  const y = (id: string) => pos.get(id)!.y;

  it("places every visible person", () => {
    expect(pos.size).toBe(view.people.size);
  });

  it("puts each generation on its own row", () => {
    expect(y("ramesh")).toBe(0);
    expect(y("prakash")).toBe(0);
    expect(y("rajesh")).toBe(LAYOUT.row);
    expect(y("venkat")).toBe(LAYOUT.row);
    expect(y("arjun")).toBe(LAYOUT.row * 2);
    expect(y("aanya")).toBe(LAYOUT.row * 3);
    expect(y("bruno")).toBe(LAYOUT.row * 3);
  });

  it("keeps partners side by side", () => {
    for (const [a, b] of [
      ["ramesh", "kamla"],
      ["rajesh", "sunita"],
      ["arjun", "priya"],
      ["kabir", "sneha"],
      ["venkat", "lakshmi"],
    ]) {
      expect(Math.abs(x(a) - x(b))).toBeCloseTo(LAYOUT.partnerGap);
    }
  });

  it("never overlaps people on the same row", () => {
    expectNoOverlaps(pos);
    expectNoOverlaps(autoLayout(viewFor("kabir")));
    expectNoOverlaps(autoLayout(viewFor("vikas")));
  });

  it("centres parents over their children", () => {
    for (const u of view.unions) {
      if (!u.children.length) continue;
      const parents = u.partners.map(x).reduce((a, b) => a + b) / u.partners.length;
      const kids = u.children.map(x);
      expect(parents).toBeGreaterThanOrEqual(Math.min(...kids) - LAYOUT.partnerGap * 1.5);
      expect(parents).toBeLessThanOrEqual(Math.max(...kids) + LAYOUT.partnerGap * 1.5);
    }
  });

  it("orders siblings by age and moves those who married into another family toward their in-laws", () => {
    expect(x("suresh")).toBeLessThan(x("meena"));
    expect(x("meena")).toBeLessThan(x("rajesh"));
    expect(x("isha")).toBeLessThan(x("arjun"));
    expect(x("arjun")).toBeLessThan(x("kabir"));
  });

  it("keeps an in-law family close to the person who married in", () => {
    const iyer = (x("venkat") + x("lakshmi")) / 2;
    const kulkarni = (x("anil") + x("vandana")) / 2;
    expect(Math.abs(iyer - x("priya"))).toBeLessThan(LAYOUT.partnerGap * 1.5);
    expect(Math.abs(kulkarni - x("sneha"))).toBeLessThan(LAYOUT.partnerGap * 1.5);
  });

  it("keeps each family's children together", () => {
    const row = [...pos]
      .filter(([, p]) => p.y === LAYOUT.row * 2)
      .sort((a, b) => a[1].x - b[1].x)
      .map(([id]) => id);
    const kids = ["isha", "arjun", "kabir"].map((id) => row.indexOf(id)).sort((a, b) => a - b);
    const between = row.slice(kids[0], kids[2] + 1).filter((id) => !["isha", "arjun", "kabir", "priya", "sneha"].includes(id));
    expect(between).toEqual([]);
  });

  it("is deterministic", () => {
    expect([...autoLayout(view)]).toEqual([...pos]);
  });
});

describe("resolveOverlaps", () => {
  it("keeps order and minimum spacing while staying close to targets", () => {
    expect(resolveOverlaps([0, 10, 400], [0, 0, 0], 100)).toEqual([-45, 55, 400]);
  });
});

describe("autoLayout with siblings but no parents", () => {
  it("keeps parentless siblings on one row", () => {
    const docs = sampleDocs();
    const sharma = docs.find((d) => d.id === "sharma")!;
    const orphan = sharma.people.find((p) => p.kind === "human" && !sharma.unions.some((u) => u.children.includes(p.id)))!;
    sharma.people.push({ ...orphan, id: "sib", name: "Sib" });
    sharma.unions.push({ id: "us", partners: [], children: [orphan.id, "sib"] });
    const pos = autoLayout(buildView([{ doc: sharma, role: "owner", ownerName: "" }]));
    expect(pos.get("sib")!.y).toBe(pos.get(orphan.id)!.y);
    for (const p of pos.values()) expect(Number.isFinite(p.x)).toBe(true);
    expectNoOverlaps(pos);
  });
});
