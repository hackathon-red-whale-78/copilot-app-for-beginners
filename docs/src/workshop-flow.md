# Workshop flow & facilitation

This guide preserves the complete course rather than replacing it with a summary. The eight chapter READMEs are the canonical learner material. Instructor notes are facilitation suggestions derived from those chapters, not new requirements or claims about what an agent will produce.

## The learning journey

The course uses a recording-studio analogy: prepare the studio, choose how to direct the performance, isolate each take, review the mix, bring in specialist guidance, connect equipment, share the arrangement board, and program repeatable patterns.

| Chapter | Learning move | Evidence before moving on | Next dependency |
|---|---|---|---|
| 00 · Setup | Prepare a safe training fork | Tools work; setup targets the learner's fork; practice items exist | Later branch, issue, and PR exercises depend on seeded scenarios |
| 01 · Tour | Choose the right work surface | Learner distinguishes chat, project session, optional Project, modes, and model effort | Chapter 02 uses project sessions and Plan/Interactive |
| 02 · Sessions | Isolate work and attach focused context | Visible branch and worktree; baseline and improved empty state | Chapter 03 builds on this supervised local loop |
| 03 · Development | Connect local validation with GitHub review | Focused diff, regression tests, build, browser behavior, PR feedback, CI | Later improvements reuse this evidence discipline |
| 04 · Skills & agents | Make guidance reusable and roles smaller | Updated reviewer rules; read/search-only explainer; validated improvement | Chapter 05 distinguishes instructions from capabilities |
| 05 · MCP & plugins | Retrieve guidance without exporting local code | Actual tool activity and source evidence; local comparison; blocked work identified | Chapter 06 reuses reviewed plugin installation |
| 06 · Canvases | Make state and evidence inspectable | Plan approval in chat; baseline before edits; behavior and final checks recorded | Chapter 07 turns repeatable tasks into saved runs |
| 07 · Automations | Repeat a trustworthy bounded task | Manual report matches PR state; schedule and run history inspected | Apply the same human review habit outside the workshop |

The chapter estimates total **380–400 minutes (6 hours 20 minutes–6 hours 40 minutes)**. These are the course's estimates, not a promised delivery schedule. Allow additional time for assignments, installation delays, discussion, and breaks. Canvases alone are estimated at 70–90 minutes, and the initial Feature Workbench generation can take about ten minutes.

## How to teach with this website

1. Use **Overview** to orient learners and identify the next chapter.
2. Open **Instructor** for a section-by-section click-through. Choose any chapter or section from the selectors. Arrow keys move between sections; **N** toggles notes and **F** requests fullscreen.
3. Explain the concept, demonstrate the original prompt, then pause for learner practice. Copy buttons copy text only; this website never runs commands or sends prompts to Copilot.
4. Use **Open chapter reader** to jump to the exact source section when a longer exercise, optional detail, or recovery step is needed.
5. Use the teaching notes to ask for visible evidence, not a learner's impression that the agent succeeded.
6. Mark a chapter complete only as a personal learning marker. Checkboxes and progress are local browser state, not test results or GitHub status.

The instructor timer is an elapsed session timer, not a prescribed duration. Presentation position is separate from learner completion. Reloading the reader does not create worktrees, modify files, install plugins, or write to GitHub.

## The sample's mental model

`samples/book-app-web` is a deliberately small frontend-only sample. It uses Vite, React, TypeScript, and Vitest; no backend, database, or external API is required.

`src/data/books.ts` supplies typed seed books. `App.tsx` owns search, genre, and reading-status state. `filterBooks` produces `filteredBooks`, which is used both by the result cards and by `ReadingStats`. `BookFilters` sends updated filter state back to the app.

Preserve these invariants during every exercise:

- Search matches title and author without depending on letter case.
- Stats describe the books currently shown after all filters, not the entire collection.
- Favorites include unread favorites.
- Empty-state copy suggests changing the search term, genre, or reading status.
- Visual improvements keep existing behavior, accessible labels, and a readable narrow layout.

The sample CI is `.github/workflows/book-app-web.yml` (**Book app web**): Node 24, `npm ci`, `npm test -- --run`, and `npm run build`. Install dependencies in each new sample worktree. The build typechecks before Vite builds.

## Keep training branches distinct

The default app is stable. Intentional regressions belong to practice branches, not `main`.

| Branch | Purpose | Important distinction |
|---|---|---|
| `practice-empty-state-copy` | Chapter 02 baseline and local fix | No PR or merge needed; main already has the correct copy |
| `practice-unread-count-bug` | Chapter 03 filtered-stat regression | Fantasy + Unread is a discriminating reproduction; Unread alone is not |
| `practice-search-case-bug` | Chapter 03 case-insensitive search fix | Start from this branch, not the issue's default-main session |
| `practice-card-polish` | Optional visual exercise and UI assignment | Stable app baseline with a harmless README note |
| `fix-empty-state-copy` | Seeded PR conversation-feedback exercise | Separate from the Chapter 02 empty-state branch |
| `practice-failing-stats-check` | Seeded failing CI exercise | Restore unread favorites; do not weaken the test |
| `feature-reading-dashboard` | Seeded merge-readiness discussion | A training README note, not an implemented dashboard feature |

The script creates nine labels, five issues, seven branches, and three PRs on a fresh fork. Issue and PR numbers can vary: select by title. Re-running setup reuses items but does not undo completed fixes, reopen closed items, or reset practice branches.

## Boundaries and optional paths

**Core learning is supervised and evidence-first.** Plan approval, diff review, browser behavior, tests, and CI are distinct control points. A critic or a canvas cannot replace them.

**Optional integrations can be blocked.** Chapter 05's Context7 and Modern Web Guidance exercises are independent. If policy blocks one, read its example, record the limitation, and continue. Do not modify managed settings to finish a workshop.

**Installed tools are not worktree-local.** Plugin, MCP, and user-scoped canvas changes can affect other sessions. Check for existing installations and disable only what you added.

**Generated canvases need bounded repair.** Preserve working parts, try at most two focused repairs, then use the Markdown fallback. Screenshot capture and unsupported browser checks must not block final tests.

**Cloud is an advanced reading path for this public fork.** The course says cloud automations require a private or internal repository, enabled policy, and understood billing. The learner's public fork does not meet that requirement.

**Scheduling is not guaranteed execution.** A local scheduled automation requires the computer to be awake and the app to be running. Confirm actual run history rather than relying on a saved schedule screenshot.

**Practice is not permission to merge.** Keep the practice search PR and optional canvas challenge unmerged. Agent Merge is optional advanced discussion, not a required course action.

## Repository coverage

The reader includes all eight chapters, the root course overview, glossary, all three appendices, issue and PR scenario drafts, sample README, contributor/support/security/conduct guidance, and the repository's Markdown authoring references.

The **Resources** page separates learner references from course-authoring material. The authoring skills cover sample review, screenshot consistency, numbered SVG callouts, and app automation. Their reference documents describe UI maps, screenshot capture, session orchestration, and canvas/automation workflows; they are not extra prerequisites for workshop participants.

The source index also links the sample implementation and tests, setup script, and workflow. Images and diagrams are copied into the site at build time, preserving their chapter context. Repository traffic CSVs, dependency lockfiles, generated workflow YAML, and capture utilities remain repository tooling, not lessons; the build manifest records the source inventory without presenting them as workshop tasks.

## Recovery and wrap-up

Use the searchable [troubleshooting reference](reference-appendices-troubleshooting-reference.html) when a learner is stuck. Worktree and port confusion, missing skills after reload, unavailable integrations, and noisy automations have explicit recovery paths.

Before moving on, stop unused development servers. At the end, review saved changes before archiving sessions, pause unwanted schedules, and remove only integrations installed for practice. Keep secrets and private data out of prompts, screenshots, logs, and shared canvases.

The workshop succeeds when learners can explain **what changed, why it changed, what evidence exists, and what still needs human judgment**.
