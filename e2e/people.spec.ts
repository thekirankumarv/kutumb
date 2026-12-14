import { expect, test } from "@playwright/test";
import { openDemo, openPerson, viewOptions } from "./helpers";

test.describe("adding and editing people", () => {
  test.beforeEach(async ({ page }) => openDemo(page));

  test("keeps the save button reachable in a long edit form", async ({ page }) => {
    const card = await openPerson(page, "Meena Sharma");
    await card.getByRole("button", { name: "Edit details" }).click();
    const form = page.getByRole("dialog", { name: /Edit Meena/ });
    await form.getByLabel("Notes and stories").fill("A long story.\n".repeat(20));
    await expect(form.getByRole("button", { name: "Save changes" })).toBeInViewport();
  });

  test("adds a sibling with a short name and a year-only birth date", async ({ page }) => {
    const card = await openPerson(page, "Meena Sharma");
    await card.getByRole("button", { name: "Sibling" }).click();
    const form = page.getByRole("dialog", { name: /Add Meena’s sibling/ });
    await form.getByLabel("Full name").fill("Dr. K. Ravi Sharma");
    await form.getByLabel("Name on tree").fill("Ravi Mama");
    await form.getByLabel("How much of the birth date to save").selectOption("year");
    await form.getByLabel("Birth year").fill("1980");
    await form.getByRole("button", { name: "Add to tree" }).click();
    const added = page.getByRole("complementary", { name: "Dr. K. Ravi Sharma details" });
    await expect(added).toContainText("b. 1980 · about");
    await expect(page.locator("[data-id]").filter({ hasText: "Ravi Mama" })).toHaveCount(1);
  });

  test("saves a birthday without the year", async ({ page }) => {
    const card = await openPerson(page, "Meena Sharma");
    await card.getByRole("button", { name: "Edit details" }).click();
    const form = page.getByRole("dialog", { name: /Edit Meena/ });
    await form.getByLabel("How much of the birth date to save").selectOption("day");
    await form.getByLabel("Birth month").selectOption({ label: "February" });
    await form.getByLabel("Birth day").selectOption("30");
    await form.getByRole("button", { name: "Save changes" }).click();
    await expect(form.getByRole("alert")).toContainText("February doesn’t have 30 days");
    await form.getByLabel("Birth day").selectOption("14");
    await form.getByRole("button", { name: "Save changes" }).click();
    await expect(card).toContainText("Birthday 14 Feb");
  });

  test("shows relation names in English by default", async ({ page }) => {
    await viewOptions(page);
    await expect(page.getByRole("button", { name: "English" })).toHaveAttribute("aria-pressed", "true");
  });
});
