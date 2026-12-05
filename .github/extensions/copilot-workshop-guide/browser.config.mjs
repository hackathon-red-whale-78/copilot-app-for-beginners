import { fileURLToPath } from "node:url";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export default {
  testDir: fileURLToPath(new URL(".", import.meta.url)),
  testMatch: "browser.spec.mjs",
  workers: 1,
  use: { headless: true },
  reporter: "list",
  outputDir: process.env.COPILOT_WORKSHOP_TEST_OUTPUT || mkdtempSync(join(tmpdir(), "copilot-workshop-results-")),
};
