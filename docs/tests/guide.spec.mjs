import { test, expect } from "@playwright/test";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const axePath = require.resolve("axe-core/axe.min.js");

test("search, copy, progress, and reset are real interactions", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");
  await page.keyboard.press("/");
  await expect(page.getByRole("dialog", { name: "Search the workshop" })).toBeVisible();
  await page.getByRole("searchbox", { name: "Search chapters and references" }).fill("The Night Circus");
  await expect(page.locator(".search-result").first()).toBeVisible();
  await expect(page.locator(".search-result").filter({ hasText: "Development and GitHub Workflows" })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.goto("/chapter-00.html");
  await page.getByRole("button", { name: "Copy text snippet" }).first().click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toContain("Do not change any files.");
  const checkbox = page.locator(".task-label input").first();
  await checkbox.check();
  await page.getByRole("button", { name: "Mark chapter complete" }).click();
  await page.reload();
  await expect(page.locator(".task-label input").first()).toBeChecked();
  await expect(page.locator("[data-progress-label]")).toHaveText("1 / 8");
  await page.goto("/");
  await expect(page.locator("[data-resume]")).toHaveAttribute("href", "chapter-01.html");
  await page.getByRole("button", { name: "Reset learning progress", exact: true }).click();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page.locator("[data-progress-label]")).toHaveText("1 / 8");
  await page.getByRole("button", { name: "Reset learning progress", exact: true }).click();
  await page.getByRole("button", { name: "Reset progress", exact: true }).click();
  await expect(page.locator("[data-progress-label]")).toHaveText("0 / 8");
  await expect(page.locator("[data-resume]")).toHaveAttribute("href", "chapter-00.html");
  await expect(page.locator("[data-resume]")).toContainText("Start the workshop");
});

test("instructors can step, jump chapters, hide notes, and preserve position", async ({ page }) => {
  await page.goto("/instructor.html#03");
  await expect(page.locator("[data-slide-chapter]")).toContainText("Chapter 03");
  const first = await page.locator("#slide-title").textContent();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#slide-title")).not.toHaveText(first);
  const current = await page.locator("#slide-title").textContent();
  await page.reload();
  await expect(page.locator("#slide-title")).toHaveText(current);
  await page.keyboard.press("n");
  await expect(page.locator(".teaching-notes")).toBeHidden();
  await page.locator("#chapter-select").selectOption("06");
  await expect(page.locator("[data-slide-chapter]")).toContainText("Chapter 06");
  await expect(page.locator("[data-reader-link]")).toHaveAttribute("href", /^chapter-06\.html#/);
  await page.getByRole("button", { name: "Teaching notes", exact: true }).click();
  await page.getByRole("button", { name: "Start timer" }).click();
  await expect(page.locator("[data-timer]")).not.toHaveText("00:00", { timeout: 4000 });
  await page.getByRole("button", { name: "Pause timer" }).click();
  await expect(page.locator("[data-progress-label]")).toHaveText("0 / 8");
});

test("resources and failure states remain actionable", async ({ page }) => {
  await page.goto("/resources.html");
  await page.getByRole("searchbox", { name: "Filter resources" }).fill("zzzz-no-match");
  await expect(page.locator("[data-no-resources]")).toBeVisible();
  await page.getByRole("searchbox", { name: "Filter resources" }).fill("glossary");
  await expect(page.locator(".resource-row:visible")).toHaveCount(1);
  await page.route("**/search-index.json", (route) => route.fulfill({ status: 503, body: "" }));
  await page.getByRole("button", { name: "Search this guide" }).click();
  await expect(page.locator("#search-status")).toContainText("Search could not load");
});

test("screenshots enlarge without losing keyboard focus", async ({ page }) => {
  await page.goto("/chapter-00.html");
  const button = page.getByRole("button", { name: /Enlarge image: Sign in/ });
  await button.click();
  await expect(page.getByRole("dialog", { name: "Sign in to the Copilot app" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(button).toBeFocused();
});

test("reader works without JavaScript", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("http://127.0.0.1:4173/chapter-03.html");
  await expect(page.getByRole("heading", { name: "Development and GitHub Workflows", exact: true })).toBeVisible();
  await expect(page.locator("article")).toContainText("The Night Circus");
  await page.getByText("Optional: Use Pick & Polish for a UI Change", { exact: true }).click();
  await expect(page.locator("article details[open]")).toContainText("article.book-card");
  await context.close();
});

for (const viewport of [{ width: 1440, height: 1000 }, { width: 390, height: 844 }]) {
  test(`responsive layouts and accessibility at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    for (const url of ["/", "/chapter-03.html", "/resources.html", "/instructor.html#06"]) {
      await page.goto(url);
      if (url.includes("instructor")) await expect(page.locator(".presentation")).toHaveAttribute("aria-busy", "false");
      await page.addScriptTag({ path: axePath });
      const violations = await page.evaluate(async () => (await window.axe.run(document, {
        runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa"] },
      })).violations.map((violation) => ({ id: violation.id, nodes: violation.nodes.map((node) => node.target) })));
      expect(violations, url).toEqual([]);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
      expect(overflow, `${url} must not overflow horizontally`).toBe(false);
    }
    await page.goto("/");
    await page.evaluate(async () => {
      await Promise.all([...document.images].filter((image) => image.getAttribute("src")).map((image) => {
        image.loading = "eager";
        return image.decode();
      }));
    });
    await page.screenshot({ path: `test-results/overview-${viewport.width}.png`, fullPage: true });
    await page.goto("/instructor.html#06");
    await expect(page.locator(".presentation")).toHaveAttribute("aria-busy", "false");
    await page.evaluate(async () => {
      await Promise.all([...document.images].filter((image) => image.getAttribute("src")).map((image) => {
        image.loading = "eager";
        return image.decode();
      }));
    });
    await page.screenshot({ path: `test-results/instructor-${viewport.width}.png`, fullPage: true });
    if (viewport.width < 760) {
      await page.getByRole("button", { name: /^Next/ }).click();
      await expect(page.locator("#slide-title")).toBeInViewport();
    }
  });
}
