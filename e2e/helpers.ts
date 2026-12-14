import { expect, type Page } from "@playwright/test";

export async function openDemo(page: Page) {
  await page.goto("/demo");
  await expect(page.getByRole("application", { name: "Family tree canvas" })).toBeVisible();
  await settle(page);
}

export async function settle(page: Page) {
  await expect.poll(async () => (await page.locator("[data-id] circle").last().boundingBox())?.height ?? 0).toBeGreaterThan(30);
  await page.waitForTimeout(400);
}

export async function openPerson(page: Page, name: string) {
  await page.getByRole("button", { name: "Search people and places" }).click();
  await page.getByRole("combobox", { name: "Search" }).fill(name);
  await page.getByRole("option").filter({ hasText: name }).first().click();
  const card = page.getByRole("complementary", { name: `${name} details` });
  await expect(card).toBeVisible();
  return card;
}

export async function signInAs(page: Page, label: string) {
  const select = page.getByLabel("Signed in as");
  for (let i = 0; i < 3 && !(await select.isVisible()); i++) await page.keyboard.press("Escape");
  await viewOptions(page);
  await select.selectOption({ label });
  await settle(page);
}

export async function openActivity(page: Page, tab: "Changes" | "Approvals" | "Trash") {
  const panel = page.getByRole("complementary", { name: "Activity" });
  if (!(await panel.isVisible())) await page.getByRole("button", { name: /^Activity/ }).click();
  await panel.getByRole("button", { name: new RegExp(`^${tab}`) }).click();
  return panel;
}

export async function viewOptions(page: Page) {
  const toggle = page.getByRole("button", { name: "View options" });
  if (await toggle.isVisible()) await toggle.click();
}
