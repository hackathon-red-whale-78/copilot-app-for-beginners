import { chapters } from "../../../docs/src/workshop.mjs";
import { readFile } from "node:fs/promises";

export { chapters };
export const docsRoot = new URL("../../../docs/", import.meta.url);
export const sections = JSON.parse(await readFile(new URL("assets/instructor.json", docsRoot), "utf8"));

const checks = {
  readiness: "Supported tools and safe personal practice fork",
  source: "Source-backed explanation",
  workspace: "Branch and isolated worktree identified",
  baseline: "Baseline test count and build result",
  diff: "Focused diff inspected",
  test: "Relevant tests: command and actual result",
  build: "Typecheck and build: actual result",
  browser: "Browser behavior checked",
  github: "Actual GitHub item and check evidence",
  skill: "Skill rules and activity inspected",
  agent: "Agent profile and read/search-only limits",
  integration: "Tool activity and real source evidence",
  canvas: "Canvas actions and evidence gates inspected",
  automation: "Read-only prompt and actual run history",
};

function lab(id, chapter, title, anchor, task, required, options = {}) {
  return {
    id, chapter, title, anchor, task,
    required: required.map((id) => ({ id, title: checks[id] })),
    mode: "plan", baseBranch: null, reuse: null, optional: false,
    ...options,
  };
}

// These are bounded launch briefs, not replacements for the canonical chapter instructions.
export const labs = [
  lab("readiness", "00", "Soundcheck the local tools", "check-your-tools-in-terminal",
    "Read chapter 00 and inspect the local tool and fork readiness. Identify Node/npm/git/gh availability and the remote repository. Read the training setup script and explain its dry-run and target protection. Do not run its mutating setup, change GitHub items, install the app, or alter settings. Report missing requirements without exposing credentials.",
    ["workspace", "source", "readiness"], { mode: "interactive" }),
  lab("tour", "01", "Read-only app and Book App tour", "try-the-controls",
    "Read chapter 01 and inspect the Book App source without edits. Explain chats versus project sessions, Plan versus Interactive versus Autopilot, and why Fusion is not Autopilot. Trace filtering and stats from the source. Describe app-only controls for the learner to try; do not claim to have clicked them.",
    ["source"], { mode: "interactive" }),
  lab("empty-state", "02", "Fix the empty-state training scenario", "exercise-start-a-session-from-a-branch-and-attach-an-issue",
    "Follow the chapter 02 empty-state exercise. Attach the seeded issue by its title, not a guessed number. Record the worktree and baseline. Plan only a focused copy repair so the empty state mentions changing search term, genre, or reading status. After the learner approves and requests implementation, inspect the diff, test/build, preview hobbit and zzzz-no-match, and stop this session's server. Do not merge.",
    ["workspace", "baseline", "diff", "test", "build", "browser"], { baseBranch: "practice-empty-state-copy" }),
  lab("theme", "02", "Assignment: a local theme toggle", "assignment",
    "Follow chapter 02's assignment, attaching samples/book-app-web/src as context. First inspect and record the baseline. Plan a small accessible light/dark theme toggle; preserve search, filters, and filtered statistics. Do not implement until the learner exits Plan and requests it. Then check both themes with hobbit and zzzz-no-match, test/build, inspect the recap against evidence, and stop the server. No issue, PR, commit, or push.",
    ["workspace", "baseline", "diff", "test", "build", "browser"]),
  lab("stats", "03", "Repair filtered stats with a regression test", "1-review-and-fix-a-bug",
    "Follow chapter 03's inner loop on the stats training branch. Reproduce with empty search, Fantasy + Unread: only The Night Circus should appear and unread must be 1. A status-only filter is not sufficient. Record baseline, identify the cause, and plan a focused regression test before the repair. Await learner approval. Then validate tests, build, browser, and focused diff; stop the server. Do not weaken tests or merge the regression branch.",
    ["baseline", "diff", "test", "build", "browser"], { baseBranch: "practice-unread-count-bug" }),
  lab("search", "03", "Plan the case-insensitive search repair", "5-start-from-an-issue-and-open-a-pull-request",
    "Follow chapter 03's search exercise starting on practice-search-case-bug, never main. Read the seeded issue by title. Reproduce uppercase/lowercase title and author search. Plan a focused regression test and repair, await approval, then test/build and check browser behavior. The outer loop requires a separate explicit learner request to commit, push, and create a PR; do not invent passing CI or merge the practice PR.",
    ["baseline", "diff", "test", "build", "browser"], { baseBranch: "practice-search-case-bug" }),
  lab("feedback", "03", "Inspect the seeded review-feedback PR", "6-address-review-comments-and-failing-checks",
    "Read the chapter 03 review-feedback exercise and inspect the corresponding seeded PR by title. Identify actual review comments and propose only the relevant repair. Report the PR URL and affected diff lines. Do not post, resolve threads, commit, push, or implement until the learner explicitly requests those operations.",
    ["source", "github"], { mode: "interactive", baseBranch: "practice-card-polish" }),
  lab("failing-ci", "03", "Diagnose the seeded failing stats check", "6-address-review-comments-and-failing-checks",
    "Read the chapter 03 failing-check exercise. Find the seeded failing-stats PR by title, inspect the real check logs, reproduce with the smallest relevant test command, and plan the root-cause repair without weakening the test. Wait for learner approval before edits. Any push or PR reply needs a separate explicit request. Report only checks actually observed.",
    ["source", "github", "test"], { baseBranch: "practice-failing-stats-check" }),
  lab("ui-loop", "03", "Assignment: one focused UI improvement", "assignment",
    "Follow chapter 03's assignment. Plan one small filter-label/helper-text improvement, or the card-polish scenario if the learner selects it. Record baseline, then wait for approval before edits. Validate focused diff, tests/build, wide/narrow browser, and stop the server. A PR and its live checks are the outer-loop gate: ask for explicit commit/push/PR intent and record actual checks rather than assume they pass.",
    ["baseline", "diff", "test", "build", "browser", "github"]),
  lab("skill", "04", "Update and use the reviewer skill", "exercise-update-and-use-the-course-skill",
    "Follow chapter 04's reviewer-skill exercise exactly. Plan the two specified additions to .github/skills/book-app-reviewer/SKILL.md, then await approval. Reload and invoke it in this worktree. Record the actual skill activity and source-backed recommendations; account for heading CSS selectors. Do not implement an app recommendation yet.",
    ["diff", "skill"]),
  lab("explainer", "04", "Create the read-only Book App explainer", "exercise-create-a-read-only-book-app-explainer",
    "Continue in the reviewer-skill worktree. Follow chapter 04's custom-agent exercise, with exactly read and search tools. Await approval before writing its profile. Any app restart is a learner action after active work finishes. Inspect the required four-part explanation against the code. This agent must not run tests; return to the default agent instead of expanding its tools.",
    ["diff", "agent", "source"], { reuse: "skill" }),
  lab("skill-loop", "04", "Assignment: validate one reviewed recommendation", "assignment",
    "Continue the same chapter 04 worktree using the default agent. Follow its assignment: select one reviewed heading recommendation, or add a focused heading-structure test if no change is needed. Baseline first; plan then wait for learner approval. Preserve source/CSS consistency, tests, filtering, stats, and design. Validate wide/narrow rendered headings, hobbit and zzzz-no-match; stop server. Save the required chapter-04-review.md, preserving prior notes. No commit or push.",
    ["baseline", "diff", "test", "build", "browser", "skill", "agent"], { reuse: "explainer" }),
  lab("mcp", "05", "Compare labels with Context7 guidance", "exercise-check-the-book-apps-input-labels-with-context7",
    "Follow chapter 05's Context7 exercise. First check existing connections. Any installation or sign-in is a learner-approved app operation. Use only general documentation queries, never upload repository code. Compare returned guidance locally to BookFilters, including nested-label semantics. Record actual tool activity and sources, or report a blocked integration. Do not edit Book App files.",
    ["integration", "source"], { mode: "interactive" }),
  lab("plugin", "05", "Plan CSS with Modern Web Guidance", "exercise-plan-a-css-improvement-with-modern-web-guidance",
    "Continue chapter 05 in the same worktree. Follow its Modern Web Guidance plugin exercise. Respect native installation and policy decisions, preserve pre-existing integrations, and use general external queries only. Compare guidance locally and propose—not implement—a CSS improvement. Record actual skill/tool evidence and returned source link or guide name/ID. Do not invent sources or browser checks.",
    ["integration", "source"], { mode: "interactive", reuse: "mcp" }),
  lab("integration-summary", "05", "Assignment: audit the existing integration evidence", "assignment",
    "Use only this chapter 05 session's existing evidence to write the assignment's short table: capability, proof it ran, real source, and what was learned locally. Separate proposed browser checks from completed work. No new commands, external requests, or file edits. Confirm Book App stayed unchanged; say why any integration was blocked. Leave pre-existing connections unchanged.",
    ["integration", "source", "diff"], { mode: "interactive", reuse: "plugin" }),
  lab("first-canvas", "06", "Try the community Kanban canvas", "exercise-1-try-your-first-canvas",
    "Follow chapter 06 exercise 1. Check existing canvas capabilities first. If installation is needed, ask through the native flow. Move only one Kanban card to Plan, discuss its scope, and record actual canvas activity. This does not authorize code changes or GitHub writes. Keep other cards unchanged.",
    ["canvas"], { mode: "interactive" }),
  lab("session-board", "06", "Create a shared Session Board", "exercise-2-create-a-session-board",
    "Follow chapter 06 exercise 2, in an isolated worktree. Use /create-canvas to make the shared checklist Session Board requested by the canonical exercise, not a feature action workbench yet. Wait for learner approval before writing extension files. Verify a real user/agent round trip and persistence. Treat checklist progress as learner markers, not validation evidence. Limit repair attempts to two, then use the Markdown fallback.",
    ["diff", "canvas"]),
  lab("workbench", "06", "Run a Feature Workbench: Clear filters", "exercise-3-create-a-feature-workbench",
    "Continue in the Session Board worktree and follow chapter 06 exercise 3. Use /create-canvas for the five-stage Feature Workbench. Plan approval stays in chat. Record baseline before app edits, then implement Clear filters only after approval. Validate visibility/reset behavior, tests/build, wide/narrow browser, and focused diff. Limit repairs to two before Markdown fallback; optional screenshots must not block checks. Stop the preview. No GitHub mutations.",
    ["baseline", "diff", "test", "build", "browser", "canvas"], { reuse: "session-board" }),
  lab("assess", "06", "Assignment: add evidence-backed Assess", "core-assignment",
    "Continue the Feature Workbench without redesigning working parts. Follow the core assignment: add Assess between Propose and Plan. Compare one unshipped beginner-safe proposal with current behavior, then plan, baseline, implement after approval, and validate. Record real evidence for every stage and the next decision. Optional GitHub challenges are not authorized by this launch.",
    ["source", "baseline", "diff", "test", "build", "browser", "canvas"], { reuse: "workbench" }),
  lab("manual-report", "07", "Run a manual review-readiness report", "exercise-create-a-manual-review-readiness-report",
    "Follow chapter 07's manual local review-readiness automation exercise. Inspect current practice PRs first. Preview the bounded read-only prompt and ask for native approval to save/run exactly one manual automation. It must not edit, post comments, or change GitHub items. Inspect the real recent run and compare the report to actual PR state, naming blockers and the next human action. Do not schedule yet.",
    ["automation", "github"], { mode: "interactive" }),
  lab("schedule", "07", "Optional: review one daily local schedule", "exercise-schedule-the-review-readiness-report",
    "Continue with the verified manual report. Follow chapter 07's local scheduling exercise only after the learner chooses one daily hour. Native schedule approval stays with the learner. Inspect Schedule, Next run, and Recent runs. Explain the awake-computer/running-app requirement, and pause only the unwanted schedule added for this exercise if requested. Cloud automation on this public fork stays read-only.",
    ["automation"], { mode: "interactive", reuse: "manual-report", optional: true }),
  lab("own-automation", "07", "Assignment: one bounded manual automation", "assignment",
    "Follow chapter 07's assignment: choose one clearly named, manual, bounded read-only automation with the learner. Preview prompt and preserve native save/run approvals. Explicitly prohibit file edits, comments, and GitHub mutations. Run once, inspect real run history, and revise prompt if needed. Explain why safe to repeat. No schedule, cloud setup, or extra automation is authorized.",
    ["automation"], { mode: "interactive" }),
];

export function getLab(id) {
  const item = labs.find((lab) => lab.id === id);
  if (!item) throw new Error(`Unknown workshop lab: ${id}`);
  return item;
}
