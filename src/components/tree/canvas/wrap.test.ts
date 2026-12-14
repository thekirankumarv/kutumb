import { expect, it } from "vitest";
import { wrap } from "./PersonNode";

it("wraps long relation labels to two short lines", () => {
  expect(wrap("Brother-in-law’s father")).toEqual(["Brother-in-law’s", "father"]);
  expect(wrap("Mother")).toEqual(["Mother"]);
  expect(wrap("")).toEqual([]);
  const long = wrap("Mother’s mother’s brother’s daughter’s husband");
  expect(long).toHaveLength(2);
  for (const line of long) expect(line.length).toBeLessThanOrEqual(19);
  expect(long[1].endsWith("…")).toBe(true);
});
