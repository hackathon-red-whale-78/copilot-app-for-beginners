import { test, expect } from "../../../docs/node_modules/@playwright/test/index.mjs";
import { readFile, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createWorkshop } from "./workshop.mjs";
import { startServer } from "./server.mjs";

let directory, workshop, server, messages;
const axe = await readFile(new URL("../../../docs/node_modules/axe-core/axe.min.js", import.meta.url), "utf8");

test.beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), "copilot-workshop-browser-"));
  messages = [];
  workshop = await createWorkshop({
    workspacePath: directory, sessionId: "browser-test-coordinator",
    send: async (prompt) => messages.push(prompt),
  });
  server = await startServer(workshop);
});

test.afterEach(async () => {
  await server.close();
  await rm(directory, { recursive: true, force: true });
});

async function open(page) {
  await page.addInitScript({ content: axe });
  await page.goto(server.url);
  await expect(page.getByText("Live local sync", { exact: true })).toBeVisible();
}

async function accessibility(page) {
  const issues = await page.evaluate(async () => {
    const results = await window.axe.run();
    return results.violations.filter((v) => ["critical", "serious"].includes(v.impact)).map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) }));
  });
  expect(issues).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
}

test("the kickoff control downloads the published deck from the local canvas", async ({ page }) => {
  await open(page);
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("link", { name: "Download kickoff PowerPoint" }).click(),
  ]);
  expect(download.suggestedFilename()).toBe("Copilot-App-Workshop-Kickoff.pptx");
  const deck = await readFile(new URL("../../../docs/assets/Copilot-App-Workshop-Kickoff.pptx", import.meta.url));
  expect((await readFile(await download.path())).equals(deck)).toBe(true);
});

test("full instructor flow is accessible on desktop, intermediate and narrow panels", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await open(page);
  await accessibility(page);
  await page.getByRole("button", { name: "Next step →" }).click();
  await expect(page.locator("#step-title")).toHaveText("Installation");
  await page.locator("#stage").focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#step-title")).toHaveText("Connect to Your Repository");
  await page.getByLabel("Find course content").fill("Fantasy");
  await expect(page.locator("#chapters").getByRole("button")).not.toHaveCount(0);
  await page.getByLabel("Find course content").press("ArrowLeft");
  await expect(page.locator("#step-title")).toHaveText("Connect to Your Repository");
  await page.getByLabel("Find course content").fill("");
  for (const width of [800, 390]) {
    await page.setViewportSize({ width, height: 1000 });
    await accessibility(page);
  }
  await page.getByRole("button", { name: "Presenter view", exact: true }).click();
  await expect(page.locator(".agenda")).toBeHidden();
  await expect(page.getByRole("button", { name: "Exit presenter view" })).toBeVisible();
});

test("learning markers, notes, timer and instructor selection survive reload without creating evidence", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Next step →" }).click();
  await page.locator("#read-step").check();
  await page.locator("#notes").fill("Pause here for questions.");
  await page.getByRole("button", { name: "Save notes", exact: true }).click();
  await expect(page.locator("#notes-status")).toHaveText("Saved");
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await expect(page.getByRole("button", { name: "Pause", exact: true })).toBeVisible();
  await page.reload();
  await expect(page.locator("#step-title")).toHaveText("Installation");
  await expect(page.locator("#read-step")).toBeChecked();
  await expect(page.locator("#notes")).toHaveValue("Pause here for questions.");
  await expect(page.getByRole("button", { name: "Pause", exact: true })).toBeVisible();
  expect(workshop.summary().completed).toBe(0);
  expect(workshop.snapshot().requests).toEqual([]);
});

test("launch confirmation, sourced evidence and learner review are separate UI stages", async ({ page }) => {
  await open(page);
  await page.getByRole("tab", { name: "Local labs" }).click();
  await page.getByRole("button", { name: "Launch local lab", exact: true }).click();
  await expect(page.getByText("Queued in chat").first()).toBeVisible();
  expect(messages).toHaveLength(1);
  const requestId = workshop.snapshot().requests[0].id;
  await workshop.action("record_session", { requestId, sessionId: "test-child", name: "Mock child", appUrl: "ghapp://sessions/test-child" });
  await expect(page.locator("#sessions").getByText("Awaiting evidence")).toBeVisible();
  await workshop.action("record_evidence", {
    requestId, sessionId: "test-child",
    checks: workshop.catalog.labs.find((l) => l.id === "readiness").required.map((c) => ({
      id: c.id, status: "passed", detail: "Mock observed result.", source: "Mock session report, not real evidence.",
    })),
  });
  await expect(page.locator("#sessions").getByText("Ready for learner review")).toBeVisible();
  expect(workshop.summary().completed).toBe(0);
  await page.getByRole("tab", { name: "Evidence ledger" }).click();
  await expect(page.getByText("Source: Mock session report, not real evidence.").first()).toBeVisible();
  await accessibility(page);
  await page.getByRole("button", { name: "Sign off observed evidence", exact: true }).click();
  await expect(page.locator("#sessions").getByText("Reviewed", { exact: true })).toBeVisible();
  expect(workshop.summary().completed).toBe(1);
});

test("two panels synchronize and reconcile note conflicts without losing the draft", async ({ page, context }) => {
  await open(page);
  const second = await context.newPage();
  await open(second);
  await page.locator("#notes").fill("First instructor draft.");
  await second.locator("#notes").fill("Other instructor saved note.");
  await second.getByRole("button", { name: "Save notes", exact: true }).click();
  await expect(second.locator("#notes-status")).toHaveText("Saved");
  await expect(page.locator("#notes")).toHaveValue("First instructor draft.");
  await page.getByRole("button", { name: "Save notes", exact: true }).click();
  await expect(page.locator("#note-conflict")).toBeVisible();
  await expect(page.locator("#saved-note")).toHaveText("Other instructor saved note.");
  await expect(page.locator("#notes")).toHaveValue("First instructor draft.");
  await page.locator("#notes").fill("Other instructor saved note.\nFirst instructor draft.");
  await page.getByRole("button", { name: "Save reconciled notes", exact: true }).click();
  await expect(page.locator("#notes-status")).toHaveText("Saved");
  await expect(second.locator("#notes")).toHaveValue("Other instructor saved note.\nFirst instructor draft.");
  await second.close();
});

test("canonical prompts copy exactly and screenshots open accessibly without blank images", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await open(page);
  const index = workshop.catalog.sections.findIndex((s) => s.anchor === "check-your-tools-in-terminal");
  await workshop.action("navigate", { section: index });
  const code = page.locator(".reader pre").first();
  const expected = await code.locator("code").textContent();
  await code.getByRole("button", { name: /Copy/ }).click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(expected);
  const image = page.locator(".reader img[src]").first();
  await image.scrollIntoViewIfNeeded();
  await image.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#image-dialog")).toBeVisible();
  await expect(page.locator("#image-content img")).toHaveAttribute("src", /media/);
  await page.keyboard.press("Escape");
  await expect(page.locator("#image-dialog")).not.toBeVisible();
  await expect(page.locator("#image-content img")).toHaveCount(0);
});
