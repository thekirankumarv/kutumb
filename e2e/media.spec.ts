import { test, type Page } from "@playwright/test";
import { openActivity, openDemo, openPerson, signInAs } from "./helpers";

const dir = "docs/screenshots";
const shot = (page: Page, name: string) => page.screenshot({ path: `${dir}/${name}.png` });

test.skip(!process.env.MEDIA, "Set MEDIA=1 to refresh README screenshots and video");
test.describe.configure({ mode: "serial" });

test("desktop screenshots", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop");
  await page.goto("/");
  await page.waitForTimeout(1500);
  await shot(page, "landing");
  await page.getByRole("heading", { name: /stays free/ }).scrollIntoViewIfNeeded();
  await page.waitForTimeout(600);
  await shot(page, "support");

  await openDemo(page);
  await page.waitForTimeout(1600);
  await shot(page, "tree");

  await openPerson(page, "Riya Verma");
  await page.waitForTimeout(900);
  await shot(page, "profile");

  await openPerson(page, "Sushila Verma");
  await page.waitForTimeout(900);
  await shot(page, "memorial");

  const card = await openPerson(page, "Riya Verma");
  await card.getByRole("button", { name: "How are we related?" }).click();
  await page.waitForTimeout(1300);
  await shot(page, "relation-finder");
  await page.keyboard.press("Escape");

  await openActivity(page, "Approvals");
  await page.waitForTimeout(600);
  await shot(page, "approvals");
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "Share", exact: true }).click();
  await page.waitForTimeout(700);
  await shot(page, "share");
  await page.keyboard.press("Escape");

  await signInAs(page, "Kabir, your brother");
  await page.getByRole("button", { name: "Branch" }).click();
  await page.waitForTimeout(1600);
  await shot(page, "branches");
  await page.getByRole("button", { name: "Side" }).click();

  await page.getByRole("tab", { name: "Places" }).click();
  await page.waitForTimeout(900);
  await shot(page, "places");
  await page.getByRole("tab", { name: "Timeline" }).click();
  await page.waitForTimeout(1200);
  await shot(page, "timeline");
});

test("dark mode", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop");
  await page.emulateMedia({ colorScheme: "dark" });
  await openDemo(page);
  await page.waitForTimeout(1500);
  await openPerson(page, "Prakash Verma");
  await page.waitForTimeout(900);
  await shot(page, "dark");
});

test("mobile screenshots", async ({ page }, info) => {
  test.skip(info.project.name !== "mobile");
  await page.goto("/");
  await page.waitForTimeout(1200);
  await shot(page, "mobile-landing");
  await openDemo(page);
  await page.waitForTimeout(1500);
  await shot(page, "mobile-tree");
  await openPerson(page, "Vikas Verma");
  await page.waitForTimeout(900);
  await shot(page, "mobile-profile");
  const card = await openPerson(page, "Riya Verma");
  await card.getByRole("button", { name: "How are we related?" }).click();
  await page.waitForTimeout(1300);
  await shot(page, "mobile-finder");
});
