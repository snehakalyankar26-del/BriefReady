import { expect, test, type Page } from "@playwright/test";

test.use({ viewport: { width: 360, height: 780 } });

/** Text contrast (WCAG AA), unnamed controls and duplicate ids on the current screen. */
async function problems(page: Page) {
  await page.waitForTimeout(250);
  return page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1;
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    const rgba = (colour: string) => {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = colour;
      ctx.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
      return [r, g, b, a / 255];
    };
    const over = (top: number[], under: number[]) =>
      [0, 1, 2].map((i) => top[i] * top[3] + under[i] * (1 - top[3])).concat(1);
    const background = (el: Element) => {
      const layers: number[][] = [];
      for (let e: Element | null = el; e; e = e.parentElement) {
        const colour = rgba(getComputedStyle(e).backgroundColor);
        if (colour[3] > 0) layers.push(colour);
        if (colour[3] === 1) break;
      }
      return layers.reverse().reduce((under, top) => over(top, under), [255, 255, 255, 1]);
    };
    const luminance = (c: number[]) => {
      const [r, g, b] = c.slice(0, 3).map((v) => {
        const x = v / 255;
        return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const visible = (e: Element) =>
      e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) &&
      e.getClientRects().length > 0;

    const found: string[] = [];
    for (const el of document.querySelectorAll("body *")) {
      if (!visible(el) || el.closest(":disabled,[aria-disabled=true],.sr-only")) continue;
      const text = [...el.childNodes]
        .filter((n) => n.nodeType === Node.TEXT_NODE)
        .map((n) => n.textContent!.trim())
        .join(" ")
        .trim();
      if (!/[\p{L}\p{N}]/u.test(text)) continue;
      const style = getComputedStyle(el);
      const under = background(el);
      const [light, dark] = [luminance(over(rgba(style.color), under)), luminance(under)].sort(
        (a, b) => b - a
      );
      const ratio = (light + 0.05) / (dark + 0.05);
      const size = parseFloat(style.fontSize);
      const large = size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700);
      if (ratio < (large ? 3 : 4.5)) found.push(`contrast ${ratio.toFixed(2)}: ${text.slice(0, 40)}`);
    }
    for (const el of document.querySelectorAll<HTMLInputElement>(
      "button,a[href],input:not([type=hidden]),select,textarea,summary"
    )) {
      const named =
        el.getAttribute("aria-label") ||
        el.getAttribute("aria-labelledby") ||
        el.labels?.length ||
        el.textContent?.trim() ||
        el.title;
      if (visible(el) && !named) found.push(`no name: ${el.outerHTML.slice(0, 80)}`);
    }
    const ids = [...document.querySelectorAll("[id]")].map((e) => e.id);
    ids.filter((id, i) => ids.indexOf(id) !== i).forEach((id) => found.push(`duplicate id: ${id}`));
    return found;
  });
}

test("every screen passes contrast, control-name and unique-id checks on a phone", async ({ page }) => {
  const step = (name: RegExp) => page.locator("header").getByRole("button", { name }).click();
  await page.goto("/");
  expect(await problems(page), "paste").toEqual([]);
  await page.getByRole("button", { name: /Judge demo/ }).click();
  expect(await problems(page), "review").toEqual([]);
  await step(/Budget/);
  expect(await problems(page), "budget").toEqual([]);
  await step(/Compare/);
  await page.getByRole("button", { name: "Use sample change" }).click();
  await page.getByRole("button", { name: "Show differences" }).click();
  expect(await problems(page), "compare").toEqual([]);
  await step(/Plan/);
  await page.getByRole("button", { name: /Generate plan/ }).click();
  expect(await problems(page), "plan").toEqual([]);
  await step(/Approval/);
  expect(await problems(page), "approval").toEqual([]);
});
