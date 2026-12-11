import { describe, expect, it } from "vitest";
import { ageOn, nextBirthday, year } from "./dates";

describe("dates", () => {
  it("counts age only after the birthday has passed", () => {
    expect(ageOn("1998-08-15", "2026-08-14")).toBe(27);
    expect(ageOn("1998-08-15", "2026-08-15")).toBe(28);
    expect(ageOn("", "2026-01-01")).toBeNull();
  });

  it("finds the next birthday, rolling into next year", () => {
    expect(nextBirthday("2024-12-18", new Date(2026, 11, 11))).toEqual({ days: 7, turns: 2 });
    expect(nextBirthday("1998-08-15", new Date(2026, 11, 11))).toEqual({ days: 247, turns: 29 });
    expect(nextBirthday("2000-12-11", new Date(2026, 11, 11))).toEqual({ days: 0, turns: 26 });
  });

  it("extracts the year", () => {
    expect(year("1951-01-15")).toBe("1951");
  });
});
