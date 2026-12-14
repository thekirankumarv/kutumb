import { describe, expect, it } from "vitest";
import {
  addRelative,
  BLANK_FIELDS,
  carveBranch,
  hideSet,
  canUndo,
  cleanChanges,
  editPerson,
  familyName,
  logged,
  MutationError,
  parentBranch,
  restorePerson,
  rootsOf,
  setChildOrder,
  splitBranch,
  trashBlockers,
  trashPerson,
  undo,
} from "./mutations";
import { sampleDocs } from "./sample";
import type { BranchDoc } from "./types";
import { buildView, childOrder } from "./view";
import { relationsFrom } from "./kinship";

const sharma = () => sampleDocs().find((d) => d.id === "sharma")!;
const fields = (name: string, gender: "m" | "f" = "f") => ({ ...BLANK_FIELDS, name, gender });
const person = (doc: BranchDoc, id: string) => doc.people.find((p) => p.id === id);

describe("addRelative", () => {
  it("adds a child to the couple's existing family", () => {
    const doc = addRelative(sharma(), { anchorId: "arjun", relation: "child", fields: fields("Kavya Sharma"), id: "kavya" });
    expect(doc.unions.find((u) => u.id === "u7")!.children).toEqual(["aanya", "kavya"]);
  });

  it("starts a new family for a first partner and reuses a single-parent family", () => {
    let doc = addRelative(sharma(), { anchorId: "meena", relation: "child", fields: fields("Tara Sharma"), id: "tara", unionId: "um" });
    expect(doc.unions.find((u) => u.id === "um")).toEqual({ id: "um", partners: ["meena"], children: ["tara"] });
    doc = addRelative(doc, { anchorId: "meena", relation: "partner", fields: fields("Dev Mehta", "m"), id: "dev" });
    expect(doc.unions.find((u) => u.id === "um")!.partners).toEqual(["meena", "dev"]);
  });

  it("adds a second parent but refuses a third", () => {
    const doc = addRelative(sharma(), { anchorId: "ramesh", relation: "parent", fields: fields("Gopal Sharma", "m"), id: "gopal", unionId: "up" });
    const withTwo = addRelative(doc, { anchorId: "ramesh", relation: "parent", fields: fields("Savitri Sharma"), id: "savitri" });
    expect(withTwo.unions.find((u) => u.id === "up")!.partners).toEqual(["gopal", "savitri"]);
    expect(() => addRelative(withTwo, { anchorId: "ramesh", relation: "parent", fields: fields("Extra") })).toThrow(MutationError);
  });

  it("attaches pets to their owner", () => {
    const doc = addRelative(sharma(), { anchorId: "isha", relation: "pet", fields: fields("Mishti"), id: "mishti" });
    expect(person(doc, "mishti")).toMatchObject({ kind: "pet", ownerId: "isha" });
  });

  it("adds a sibling to the shared parents, or starts a parentless family", () => {
    const withParents = addRelative(sharma(), { anchorId: "aanya", relation: "sibling", fields: fields("Kavya Sharma"), id: "kavya" });
    expect(withParents.unions.find((u) => u.id === "u7")!.children).toEqual(["aanya", "kavya"]);

    const base = sharma();
    const orphan = base.people.find((p) => p.kind === "human" && !base.unions.some((u) => u.children.includes(p.id)))!;
    const doc = addRelative(base, { anchorId: orphan.id, relation: "sibling", fields: fields("Sis"), id: "sis", unionId: "us" });
    expect(doc.unions.find((u) => u.id === "us")).toEqual({ id: "us", partners: [], children: [orphan.id, "sis"] });
    const withParent = addRelative(doc, { anchorId: "sis", relation: "parent", fields: fields("Mum"), id: "mum" });
    expect(withParent.unions.find((u) => u.id === "us")!.partners).toEqual(["mum"]);
  });

  it("rejects anchors from other branches", () => {
    expect(() => addRelative(sharma(), { anchorId: "venkat", relation: "child", fields: fields("X") })).toThrow(MutationError);
  });
});

describe("trash and undo", () => {
  it("blocks removing someone with children", () => {
    expect(() => trashPerson(sharma(), "rajesh")).toThrow(/children/);
    expect(() => trashPerson(sharma(), "arjun")).toThrow(MutationError);
  });

  it("trashes, restores and undoes through the log", () => {
    const before = sharma();
    const trashed = logged(before, trashPerson(before, "isha"), "Arjun", "moved Isha to trash");
    expect(person(trashed, "isha")!.trashed).toBe(true);
    expect(canUndo(trashed.log[0])).toBe(true);

    const undone = undo(trashed, trashed.log[0].id);
    expect(person(undone, "isha")!.trashed).toBeUndefined();
    expect(undone.log[0].undone).toBe(true);
    expect(() => undo(undone, undone.log[0].id)).toThrow(MutationError);
    expect(person(restorePerson(trashed, "isha"), "isha")!.trashed).toBeUndefined();
  });

  it("undoes an addition by removing the new person and union entry", () => {
    const before = sharma();
    const added = logged(
      before,
      addRelative(before, { anchorId: "meena", relation: "child", fields: fields("Tara"), id: "tara", unionId: "um" }),
      "A",
      "added",
    );
    const undone = undo(added, added.log[0].id);
    expect(person(undone, "tara")).toBeUndefined();
    expect(undone.unions.some((u) => u.id === "um")).toBe(false);
  });

  it("undoes an edit", () => {
    const before = sharma();
    const edited = logged(before, editPerson(before, "meena", { city: "Mumbai" }), "A", "edited");
    expect(person(undo(edited, edited.log[0].id), "meena")!.city).toBe("New Delhi");
  });

  it("does not offer undo for entries without a snapshot", () => {
    expect(canUndo(sharma().log[0])).toBe(false);
  });
});

describe("branches", () => {
  it("finds the couple at the top of a branch", () => {
    expect(rootsOf(sharma())).toEqual(["ramesh", "kamla"]);
  });

  it("splits a family into its own branch without losing anyone", () => {
    const { source, created } = splitBranch(sharma(), "suresh", { id: "suresh-b", name: "Suresh’s family", color: "b5" });
    expect(created.people.map((p) => p.id).sort()).toEqual(["anita", "rohan", "suresh"]);
    expect(created.unions.map((u) => u.id)).toEqual(["u3"]);
    expect(source.people.some((p) => p.id === "suresh")).toBe(false);
    expect(source.refs).toContainEqual(expect.objectContaining({ id: "suresh", branchId: "suresh-b" }));
    expect(source.links).toContainEqual(expect.objectContaining({ personId: "suresh", branchId: "suresh-b", direction: "down" }));

    const docs = [source, created];
    const view = buildView(docs.map((doc) => ({ doc, role: "owner" as const, ownerName: "" })));
    expect(view.people.get("rohan")?.access).toBe("full");
    expect(view.unions.find((u) => u.id === "u1")!.children).toContain("suresh");

    const withoutNew = buildView([{ doc: source, role: "viewer", ownerName: "" }]);
    expect(withoutNew.people.get("suresh")?.access).toBe("limited");
    expect(withoutNew.people.has("rohan")).toBe(false);
    expect(withoutNew.stubs).toContainEqual(expect.objectContaining({ personId: "suresh" }));
  });

  it("starts a parent branch above someone who married in", () => {
    const priya = person(sharma(), "priya")!;
    const doc = parentBranch(priya, { id: "sharma", name: "Sharma family" }, fields("Venkat Iyer", "m"), {
      id: "iyer2",
      name: familyName("Venkat Iyer"),
      color: "b3",
    });
    expect(doc.name).toBe("Iyer family");
    expect(familyName("Ravi Kumar S")).toBe("Ravi’s family");
    expect(familyName("Ravi Kumar. S.")).toBe("Ravi’s family");
    expect(doc.unions[0].children).toEqual(["priya"]);
    expect(doc.refs[0]).toMatchObject({ id: "priya", branchId: "sharma" });
  });
});

describe("cleanChanges", () => {
  it("keeps only real profile fields with valid values", () => {
    const cleaned = cleanChanges({
      city: "Pune",
      deceased: true,
      gender: "x",
      dob: "yesterday",
      dod: "2020-01-02",
      photo: "https://evil.example/x.png",
      id: "hijack",
      trashed: true,
      ownerId: "someone",
    });
    expect(cleaned).toEqual({ city: "Pune", deceased: true, dod: "2020-01-02" });
    expect(cleanChanges({ photo: "data:image/jpeg;base64,AAAA", gender: "f" })).toEqual({ photo: "data:image/jpeg;base64,AAAA", gender: "f" });
    expect(cleanChanges(null)).toEqual({});
    expect(cleanChanges({ dob: "--03-14" })).toEqual({ dob: "--03-14" });
    expect(cleanChanges({ dob: "1958" })).toEqual({ dob: "1958" });
    expect(cleanChanges({ dob: "--03-" })).toEqual({});
    expect(cleanChanges({ dod: "1958" })).toEqual({});
  });

  it("is applied when editing", () => {
    const doc = editPerson(sharma(), "meena", { city: "Pune", ...({ trashed: true } as object) });
    expect(person(doc, "meena")).toMatchObject({ city: "Pune" });
    expect(person(doc, "meena")!.trashed).toBeUndefined();
  });
});

describe("siblings added before parents", () => {
  it("stay linked to each other in the view", () => {
    const base = sharma();
    const doc = addRelative(base, { anchorId: "priya", relation: "sibling", fields: fields("Divya Iyer"), id: "divya" });
    const view = buildView([{ doc, role: "owner", ownerName: "Arjun" }]);
    expect(relationsFrom(view, "arjun").get("divya")?.codes).toBe("WZ");
  });
});

describe("trashBlockers", () => {
  it("names the children, the partner left alone and the branch that joins here", () => {
    expect(trashBlockers(sharma(), "rajesh")[0]).toMatch(/Kabir, Isha and Arjun are Rajesh’s children/);
    expect(trashBlockers(sharma(), "suresh").join(" ")).toMatch(/Rohan is Suresh’s child/);
    expect(trashBlockers(sharma(), "kabir")).toEqual([]);
    const lone = addRelative(sharma(), { anchorId: "kabir", relation: "partner", fields: fields("Nisha"), id: "nisha" });
    expect(trashBlockers(lone, "kabir").join(" ")).toMatch(/Nisha married into the family through Kabir/);
    expect(() => trashPerson(lone, "kabir")).toThrow(/Nisha/);
  });
});

describe("birth order", () => {
  it("sorts by birth date until someone sets the order by hand", () => {
    const doc = sharma();
    const view = buildView([{ doc, role: "owner", ownerName: "Arjun" }]);
    const u4 = doc.unions.find((u) => u.id === "u4")!;
    const byAge = childOrder(view, u4);
    const swapped = [byAge[1], byAge[0], ...byAge.slice(2)];
    const next = setChildOrder(doc, "u4", swapped);
    const union = next.unions.find((u) => u.id === "u4")!;
    expect(union.ordered).toBe(true);
    expect(childOrder(view, union)).toEqual(swapped);
  });
});

describe("hiding people from others", () => {
  it("moves a whole side out of the shared file and scrubs old details", () => {
    const doc = addRelative(sharma(), { anchorId: "meena", relation: "child", fields: fields("Tara"), id: "tara" });
    const logged_ = logged(sharma(), doc, "Arjun", "added Tara as Meena’s child");
    const ids = hideSet(logged_, "meena", true, new Set(["arjun", "rajesh", "sunita"]));
    expect([...ids].sort()).toEqual(["meena", "tara"]);
    const { source, created } = carveBranch(logged_, ids, { id: "private", name: "Private · Meena", color: "b5" }, true);
    expect(source.people.map((p) => p.id)).not.toContain("meena");
    expect(created.people.map((p) => p.id).sort()).toEqual(["meena", "tara"]);
    expect(source.refs.some((r) => r.id === "meena")).toBe(false);
    expect(JSON.stringify(source)).not.toContain("Tara");
    expect(JSON.stringify(source)).not.toContain("Meena");
    const mine = buildView([
      { doc: source, role: "owner", ownerName: "Arjun" },
      { doc: created, role: "owner", ownerName: "Arjun" },
    ]);
    expect(mine.people.get("meena")?.access).toBe("full");
    expect(relationsFrom(mine, "arjun").get("meena")?.codes).toBe("FZ");
    expect(relationsFrom(mine, "arjun").has("tara")).toBe(true);
  });

  it("hiding only a lone parent keeps the children linked for everyone else", () => {
    const doc = addRelative(sharma(), { anchorId: "meena", relation: "child", fields: fields("Tara"), id: "tara" });
    const { source } = carveBranch(doc, hideSet(doc, "meena", false, new Set()), { id: "private", name: "Private · Meena", color: "b5" }, true);
    const others = buildView([{ doc: source, role: "viewer", ownerName: "Arjun" }]);
    expect(others.people.get("meena")).toMatchObject({ name: "Private", access: "limited" });
    expect(relationsFrom(others, "arjun").get("tara")?.codes).toBe("FZD");
  });

  it("never walks through the people you keep", () => {
    expect(hideSet(sharma(), "ramesh", true, new Set(["arjun", "rajesh", "sunita"])).has("arjun")).toBe(false);
  });
});
