import { describe, expect, it } from "vitest";
import { ageOn, formatDate, hasBirthday, isDeceased, nextBirthday, precisionOf, year } from "./dates";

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
    expect(year("1951")).toBe("1951");
    expect(year("--01-15")).toBe("");
  });

  it("handles a hidden year or a year-only birth date", () => {
    expect(precisionOf("1951-01-15")).toBe("full");
    expect(precisionOf("--01-15")).toBe("day");
    expect(precisionOf("1951")).toBe("year");
    expect(precisionOf("--01-")).toBeNull();
    expect(ageOn("--08-15", "2026-08-15")).toBeNull();
    expect(ageOn("1998", "2026-08-15")).toBe(28);
    expect(hasBirthday("1998")).toBe(false);
    expect(nextBirthday("--12-18", new Date(2026, 11, 11))).toEqual({ days: 7, turns: null });
    expect(formatDate("1998")).toBe("1998");
    expect(formatDate("--08-15")).toBe("15 Aug");
  });
});

describe("isDeceased", () => {
  it("treats a passing date or the flag as passed away", () => {
    expect(isDeceased({ dod: "2019-06-30" })).toBe(true);
    expect(isDeceased({ dod: "", deceased: true })).toBe(true);
    expect(isDeceased({ dod: "", deceased: false })).toBe(false);
    expect(isDeceased({ dod: "" })).toBe(false);
  });
});
