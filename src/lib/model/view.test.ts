import { expect, it } from "vitest";
import { sampleDocs } from "./sample";
import type { Branch } from "./types";
import { buildView } from "./view";

const branches = (): Branch[] => sampleDocs().map((doc) => ({ doc: { ...doc, color: "b1" }, role: "owner", ownerName: "" }));

it("gives every branch its own colour even when saved colours clash", () => {
  const view = buildView(branches());
  expect(new Set(view.colors.values()).size).toBe(view.branches.size);
});

it("spots a person saved in two branches", () => {
  const list = branches();
  expect(buildView(list).duplicates.size).toBe(0);
  const copy = list[0].doc.people[0];
  list[1].doc.people.push({ ...copy });
  expect(buildView(list).duplicates.get(copy.id)).toEqual([list[0].doc.id, list[1].doc.id]);
});
