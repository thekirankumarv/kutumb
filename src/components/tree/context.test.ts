import { describe, expect, it } from "vitest";
import { firstNameOf, nameWords } from "./context";

describe("firstNameOf", () => {
  it("skips titles and initials", () => {
    expect(firstNameOf("Kavya Sharma")).toBe("Kavya");
    expect(firstNameOf("Dr. Anita Rao")).toBe("Anita");
    expect(firstNameOf("K. Ramesh Kumar")).toBe("Ramesh");
    expect(firstNameOf("K R Ramesh")).toBe("Ramesh");
    expect(firstNameOf("Smt Lakshmi")).toBe("Lakshmi");
    expect(firstNameOf("K.")).toBe("K.");
    expect(nameWords("Dr. K. Ramesh Kumar")).toEqual(["Ramesh", "Kumar"]);
  });
});
