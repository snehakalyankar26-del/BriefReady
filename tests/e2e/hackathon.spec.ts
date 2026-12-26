import { expect, test, type Page } from "@playwright/test";

const step = (page: Page, name: RegExp) =>
  page.locator("header").getByRole("button", { name }).click();

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => window.localStorage.clear());
  await page.reload();
});

async function fullFlow(page: Page) {
  await page.getByRole("button", { name: /Judge demo/ }).click();
  await expect(page.getByRole("heading", { name: /2\. Review/ })).toBeVisible();
  await page.getByRole("button", { name: /Confirm item: Optional/ }).click();

  await step(page, /Compare/);
  await page.getByRole("button", { name: "Use sample change" }).click();
  await page.getByRole("button", { name: "Show differences" }).click();
  await expect(page.getByTestId("diff-edited").first()).toBeVisible();
  const budget = page.locator('[data-testid^="diff-"]', { hasText: "$3,200" });
  await expect(budget).toContainText("$2,800");
  await budget.getByRole("checkbox", { name: /Approve/ }).check();
  await page.getByRole("button", { name: "Apply approved (1)" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Applied 1" })).toBeVisible();

  await step(page, /Plan/);
  await page.getByRole("button", { name: /Generate plan/ }).click();
  await expect(page.getByTestId("plan-total")).toContainText("incomplete");
  await page.getByRole("spinbutton", { name: /^Cost/ }).first().fill("500");
  await expect(page.getByTestId("plan-total")).toContainText("500");
  await page.getByLabel(/Client's full name/).fill("Priya Sharma");
  await page.getByLabel(/I have read this plan/).check();
  await page.getByRole("button", { name: /Record acknowledgement/ }).click();
  await expect(page.getByTestId("signoff-v1")).toContainText("acknowledged by Priya Sharma");

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PDF" }).click();
  expect((await download).suggestedFilename()).toBe("briefready-signed-plan-v1.pdf");
}

test("judge demo: review, confirm, compare, approve, plan, sign off, export", async ({ page }) => {
  await fullFlow(page);

  // A later scope change marks both the plan and the locked version outdated.
  await step(page, /Compare/);
  await page.locator("#change-request-text").fill("We want a booking system too.");
  await page.getByRole("button", { name: "Show differences" }).click();
  await page.getByRole("checkbox", { name: /Approve/ }).check();
  await page.getByRole("button", { name: "Apply approved (1)" }).click();
  await step(page, /Plan/);
  await expect(page.getByText("Plan outdated.")).toBeVisible();
  await expect(page.getByTestId("signoff-v1")).toContainText("Outdated");
});

test("circular dependencies are reported and block sign-off", async ({ page }) => {
  await page.getByRole("button", { name: /Judge demo/ }).click();
  await step(page, /Plan/);
  await page.getByRole("button", { name: /Generate plan/ }).click();
  const first = page.getByTestId("milestone").first();
  await first.getByText(/Depends on:/).click();
  await first.getByRole("checkbox", { name: /Revision round 2/ }).check();
  await expect(page.getByTestId("plan-errors")).toContainText("Circular dependency");
  await expect(page.getByRole("button", { name: /Record acknowledgement/ })).toBeDisabled();
});

test("works offline after the first load, including reload and Hindi", async ({ page, context }) => {
  const external: string[] = [];
  page.on("request", (r) => {
    if (!r.url().startsWith("http://localhost:3000")) external.push(r.url());
  });
  await expect(page.getByText("Ready to work offline")).toBeVisible();
  await context.setOffline(true);
  await page.reload();
  await page.getByRole("button", { name: /Hindi request/ }).click();
  await page.locator("main").getByRole("button", { name: /Review requirements/ }).click();
  await expect(page.getByText(/Excluded: ब्लॉग नहीं चाहिए/).first()).toBeVisible();
  await expect(page.getByText(/You are offline|Rules-only review/).first()).toBeVisible();
  await step(page, /Plan/);
  await page.getByRole("button", { name: /Generate plan/ }).click();
  await page.getByLabel(/Client's full name/).fill("Asha");
  await page.getByLabel(/I have read this plan/).check();
  await page.getByRole("button", { name: /Record acknowledgement/ }).click();
  // Hindi Devanagari plans also download directly as a real PDF while offline.
  const hindiPdf = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PDF" }).click();
  expect((await hindiPdf).suggestedFilename()).toBe("briefready-signed-plan-v1.pdf");
  expect(external).toEqual([]);
});

test("rules-only review sends no pasted text to the server", async ({ page }) => {
  const posts: string[] = [];
  page.on("request", (r) => {
    if (r.method() === "POST") posts.push(r.url());
  });
  await page.getByRole("button", { name: /Judge demo/ }).click();
  await step(page, /Compare/);
  await page.getByRole("button", { name: "Use sample change" }).click();
  await page.getByRole("button", { name: "Show differences" }).click();
  await expect(page.getByTestId("diff-summary")).toBeVisible();
  expect(posts).toEqual([]);
});

test("every new screen fits a 360px phone", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.getByRole("button", { name: /Judge demo/ }).click();
  const fits = () =>
    page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
  await step(page, /4\. Compare/);
  await page.getByRole("button", { name: "Use sample change" }).click();
  await page.getByRole("button", { name: "Show differences" }).click();
  expect(await fits()).toBe(true);
  await step(page, /5\. Plan/);
  await page.getByRole("button", { name: /Generate plan/ }).click();
  expect(await fits()).toBe(true);
});

test("a missed point is added only when the quote is real, and bad input is refused", async ({ page }) => {
  await page.getByRole("button", { name: /Judge demo/ }).click();
  await page.getByText("Add a point the review missed").click();
  await page.getByLabel(/exact words/).fill("free hosting forever");
  await page.getByRole("button", { name: "Add point" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "not in that message" })).toBeVisible();
  await page.getByLabel(/exact words/).fill("our bakery");
  await page.getByRole("button", { name: "Add point" }).click();
  await expect(page.getByText("Added with its quote.")).toBeVisible();

  await step(page, /Compare/);
  await page.getByRole("button", { name: "Show differences" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "change request first" })).toBeVisible();
  await page.locator("#change-request-text").fill("x".repeat(5001));
  await page.getByRole("button", { name: "Show differences" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "character limit" })).toBeVisible();

  await page.evaluate(() => window.localStorage.setItem("briefready.draft.v2", "{not json"));
  await page.reload();
  await expect(page.getByRole("heading", { name: /1\. Paste/ })).toBeVisible();
});

test("version-to-version comparison shows line-by-line brief text diff in the browser", async ({ page }) => {
  await page.getByRole("button", { name: /Judge demo/ }).click();
  await step(page, /Compare/);
  await page.getByRole("button", { name: "Save version" }).click();
  await expect(page.getByText("Version saved.")).toBeVisible();

  await page.getByRole("button", { name: "Use sample change" }).click();
  await page.getByRole("button", { name: "Show differences" }).click();
  const revRow = page.locator('[data-testid^="diff-"]', { hasText: "3 rounds" });
  await revRow.getByRole("checkbox", { name: /Approve/ }).check();
  await page.getByRole("button", { name: "Apply approved (1)" }).click();

  await page.getByRole("button", { name: "Two versions" }).click();
  await page.getByText("Brief text, line by line").click();
  await expect(page.locator("details", { hasText: "Brief text, line by line" })).toContainText("3 rounds of revisions");
  await page.getByRole("button", { name: /Next: Plan & sign-off/i }).click();
  await expect(page.getByRole("heading", { name: /5\. Milestone plan/i })).toBeVisible();
});

test("workspace JSON backup exports and restores cleanly while rejecting invalid JSON", async ({ page }) => {
  await page.getByRole("button", { name: /Judge demo/ }).click();
  await step(page, /Paste/);
  const backupDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: /Export backup/i }).click();
  const dl = await backupDownload;
  expect(dl.suggestedFilename()).toMatch(/^briefready-backup-.*\.json$/);
  const path = await dl.path();
  expect(path).toBeTruthy();

  await page.getByRole("button", { name: /Clear text/i }).click();
  await page.getByLabel(/Restore BriefReady backup JSON file/i).setInputFiles(path!);
  await expect(page.getByRole("status").filter({ hasText: "Workspace backup restored." })).toBeVisible();
  await expect(page.locator("#client-request-input")).toHaveValue(/bakery/);

  await page.getByLabel(/Restore BriefReady backup JSON file/i).setInputFiles({
    name: "bad.json",
    mimeType: "application/json",
    buffer: Buffer.from("{bad"),
  });
  await expect(page.getByRole("alert").filter({ hasText: "invalid JSON" })).toBeVisible();
});
