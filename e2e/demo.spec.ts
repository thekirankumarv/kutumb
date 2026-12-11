import { expect, test } from "@playwright/test";
import { openActivity, openDemo, openPerson, signInAs } from "./helpers";

test.describe("landing", () => {
  test("introduces the product and opens the demo", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("One family tree");
    await page.getByRole("link", { name: "Explore the demo family" }).click();
    await expect(page).toHaveURL(/\/demo$/);
    await expect(page.getByRole("application", { name: "Family tree canvas" })).toBeVisible();
  });

  test("sign-in page explains what happens without Google set up", async ({ page }) => {
    await page.goto("/tree");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("link", { name: /demo/i }).first()).toBeVisible();
  });
});

test.describe("demo tree", () => {
  test.beforeEach(async ({ page }) => openDemo(page));

  test("names relatives from the signed-in person's side", async ({ page }) => {
    const card = await openPerson(page, "Riya Verma");
    await expect(card.getByTestId("relation")).toContainText("Mameri behen");
    await expect(card.getByTestId("relation")).toContainText("Your mother’s brother’s daughter");
  });

  test("switching relatives changes labels and what is private", async ({ page }) => {
    await signInAs(page, "Kabir, your brother");
    const card = await openPerson(page, "Arjun Sharma");
    await expect(card.getByTestId("relation")).toContainText("Bhai");
    await card.getByRole("button", { name: "Close" }).click();
    await expect(page.getByRole("button", { name: /Iyer family is private/ })).toBeAttached();
    await expect(page.locator("[data-id=venkat]")).toHaveCount(0);
  });

  test("an access request reaches the branch owner and unlocks the branch", async ({ page }) => {
    await signInAs(page, "Kabir, your brother");
    await page.getByRole("button", { name: /Iyer family is private/ }).focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("status")).toContainText("Asked for access");

    await signInAs(page, "Priya, your wife");
    const panel = await openActivity(page, "Approvals");
    await panel.getByRole("button", { name: "Give view access" }).click();
    await expect(page.getByRole("status")).toContainText("Approved");

    await signInAs(page, "Kabir, your brother");
    await expect(page.locator("[data-id=venkat]")).toHaveCount(1);
  });

  test("viewers suggest edits and the owner approves them", async ({ page }) => {
    await signInAs(page, "Vikas, your Mama");
    const card = await openPerson(page, "Meena Sharma");
    await expect(card.getByRole("button", { name: "Edit details" })).toHaveCount(0);
    await card.getByRole("button", { name: "Suggest an edit" }).click();
    const form = page.getByRole("dialog", { name: /Suggest an edit/ });
    await form.getByLabel("Lives in").fill("Gurugram");
    await form.getByRole("button", { name: "Send suggestion" }).click();
    await expect(page.getByRole("status")).toContainText("for approval");

    await signInAs(page, "Arjun (you)");
    const panel = await openActivity(page, "Approvals");
    await expect(panel).toContainText("Gurugram");
    await panel.getByRole("button", { name: "Approve" }).last().click();
    await expect(page.getByRole("status")).toContainText("Approved");
    const meena = await openPerson(page, "Meena Sharma");
    await expect(meena).toContainText("Gurugram");
  });

  test("adds a relative, then undoes it from the activity log", async ({ page }) => {
    const card = await openPerson(page, "Meena Sharma");
    await card.getByRole("button", { name: /Child$/ }).click();
    const form = page.getByRole("dialog", { name: /Add Meena’s child/ });
    await form.getByLabel("Full name").fill("Tara Sharma");
    await form.getByLabel("Female").check();
    await form.getByRole("button", { name: "Add to tree" }).click();
    await expect(page.getByRole("complementary", { name: "Tara Sharma details" })).toBeVisible();
    await expect(page.locator("[data-id]").filter({ hasText: "Tara" })).toHaveCount(1);

    const panel = await openActivity(page, "Changes");
    await panel.getByRole("button", { name: "Undo" }).first().click();
    const confirm = page.getByRole("dialog", { name: "Undo this change?" });
    await confirm.getByRole("button", { name: "Keep it" }).click();
    await expect(page.locator("[data-id]").filter({ hasText: "Tara" })).toHaveCount(1);
    await panel.getByRole("button", { name: "Undo" }).first().click();
    await confirm.getByRole("button", { name: "Yes, undo" }).click();
    await expect(page.locator("[data-id]").filter({ hasText: "Tara" })).toHaveCount(0);
  });

  test("moves someone to trash and restores them", async ({ page }) => {
    const card = await openPerson(page, "Rohan Sharma");
    await card.getByRole("button", { name: "Move to trash" }).click();
    await expect(page.getByRole("status")).toContainText("moved to trash");
    await expect(page.locator("[data-id]").filter({ hasText: "Rohan" })).toHaveCount(0);
    const panel = await openActivity(page, "Trash");
    await panel.getByRole("button", { name: "Restore" }).click();
    await expect(page.locator("[data-id]").filter({ hasText: "Rohan" })).toHaveCount(1);
  });

  test("marks someone as passed away with the date unknown", async ({ page }) => {
    const card = await openPerson(page, "Kamla Sharma");
    await card.getByRole("button", { name: "Edit details" }).click();
    const form = page.getByRole("dialog", { name: /Edit Kamla/ });
    await form.getByLabel(/Passed away/).check();
    await form.getByRole("button", { name: "Save changes" }).click();
    await expect(card.getByText("In loving memory").first()).toBeVisible();
    await expect(card).toContainText("Date not known");
    await expect(page.locator("[data-id=kamla]")).toContainText("In memory");
  });

  test("blocks removing someone who still has children", async ({ page }) => {
    const card = await openPerson(page, "Rajesh Sharma");
    await card.getByRole("button", { name: "Move to trash" }).click();
    await expect(page.getByRole("status")).toContainText("children and pets first");
  });

  test("finds how two people are related", async ({ page }) => {
    const card = await openPerson(page, "Lakshmi Iyer");
    await card.getByRole("button", { name: "How are we related?" }).click();
    const finder = page.getByRole("complementary", { name: "Relation finder" });
    await expect(finder.getByTestId("finder-result")).toContainText("Saas");
    await finder.getByLabel("To").selectOption({ label: "Riya Verma" });
    await expect(finder.getByTestId("finder-result")).toContainText("Mameri behen");
  });

  test("search finds people by city", async ({ page }) => {
    await page.getByRole("button", { name: "Search people and places" }).click();
    await page.getByRole("combobox", { name: "Search" }).fill("toronto");
    await expect(page.getByRole("listbox").getByRole("option")).toHaveCount(3);
    await page.keyboard.press("Enter");
    await expect(page.getByRole("complementary", { name: /details$/ })).toBeVisible();
  });

  test("places and timeline views list the family", async ({ page }) => {
    await page.getByRole("tab", { name: "Places" }).click();
    await expect(page.getByRole("heading", { name: "Where everyone lives" })).toBeVisible();
    await expect(page.getByRole("heading", { name: /Canada/ })).toBeVisible();
    await page.getByRole("tab", { name: "Timeline" }).click();
    await expect(page.getByText("Arjun and Priya married")).toBeVisible();
    await page.getByRole("button", { name: /Aanya Sharma was born/ }).click();
    await expect(page.getByRole("complementary", { name: "Aanya Sharma details" })).toBeVisible();
  });

  test("owners change who can see a branch", async ({ page }) => {
    await page.getByRole("button", { name: "Share", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: /Share/ });
    await dialog.getByLabel("Access for Vikas Verma").selectOption("editor");
    await expect(page.getByRole("status")).toContainText("now an editor");
    await dialog.getByRole("button", { name: "Done" }).click();
    await signInAs(page, "Vikas, your Mama");
    const card = await openPerson(page, "Meena Sharma");
    await expect(card.getByRole("button", { name: "Edit details" })).toBeVisible();
  });

  test("auto-arrange puts a dragged person back in place", async ({ page }) => {
    const node = page.locator("[data-id=isha]");
    const before = await node.getAttribute("transform");
    const box = (await node.boundingBox())!;
    const x = box.x + box.width / 2;
    const y = box.y + 24;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 60, y + 40, { steps: 6 });
    await page.mouse.move(x + 120, y + 90, { steps: 6 });
    await page.mouse.up();
    await expect(node).not.toHaveAttribute("transform", before!);
    await page.getByRole("button", { name: "Auto-arrange the tree" }).click();
    await expect(node).toHaveAttribute("transform", before!);
  });
});
