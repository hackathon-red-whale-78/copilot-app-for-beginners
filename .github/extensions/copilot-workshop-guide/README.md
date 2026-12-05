# Copilot Workshop Guide

A shared GitHub Primer-dark canvas for facilitating the full beginner workshop.
Open it with **`/copilot-workshop-guide`** in a repository session.

The control room includes all eight chapters and 103 instructor sections, source
prompts and screenshot enlargement, searchable navigation, a learning-flow map,
presenter mode, keyboard stepping, a session clock, per-chapter notes, and 22
bounded local lab briefs. It uses the same canonical generated content as the
[`/docs` website](../../../docs/readme.md); chapter READMEs remain authoritative.

## Facilitate a workshop

1. Open the command and resume the default `workshop` run, or ask for a new run ID.
2. Step through **Instructor** with Previous/Next or arrow keys outside interactive
   controls. Use **Presenter view** for a focused click-through. Copy the original
   prompts rather than replacing them with the launch summaries.
3. Select **Local labs** and launch one bounded exercise. New labs use local
   worktrees; sequential exercises explicitly continue the reviewed earlier
   session. Setup's manual Current checkout instructions are not overridden.
4. The canvas queues the request in the coordinating conversation. The agent uses
   the app's normal session tools, then links the app-confirmed session.
   **Queued** is not **created**, and a linked session is not completed work.
5. Inspect the child and record actual checks in **Evidence ledger**. Every
   required passing gate needs a source; then the learner signs off.
   Read/discussed markers and elapsed time do not count as validation.

Launches, inspection, and child results may need a subsequent conversation turn.
Native questions, plan approval, and permissions remain in the app/chat. The
canvas does not answer them, invoke GitHub mutations, install integrations, or
silently schedule work. Complete read-only investigation first when a required
training branch or integration is absent. There is no automatic launch retry.

## Sharing and state

Commit this folder together with
[`../../skills/copilot-workshop-guide/SKILL.md`](../../skills/copilot-workshop-guide/SKILL.md)
and the generated `/docs` content. In another checkout, enable/trust repository
extensions through the app and reload customizations if needed. The extension
uses the bundled SDK; no SDK dependency or runtime npm install is needed.

`extension.json` advertises a lazy canvas. The skill supplies the slash command.
The entry point imports the manifest unchanged, adds handlers, and refreshes the
session's skill inventory on activation without changing enablement or trust. The iframe
talks to a random-port **127.0.0.1-only** server, protected by an unguessable route
token, same-origin action checks, bounded JSON requests, path containment and
Content Security Policy. User HTTP controls cannot forge agent evidence.

State is attached to the **owning session + run ID**, not a panel ID:
`<session.workspacePath>/files/copilot-workshop-guide/<runId>/state.json`.
Two panels for the same run share live SSE updates. Atomic writes, revision
guards, and visible note reconciliation preserve drafts across conflicting edits.
Closing or reloading a panel preserves the run. Invalid persisted state is surfaced
instead of replaced. **Export run** downloads private notes and evidence locally;
review it before sharing.

## Maintenance and checks

After chapter changes, regenerate the shared content from `docs` with
`npm run build`. Do not independently edit `docs/assets/instructor.json`.

From the repository root:

```bash
node --test .github/extensions/copilot-workshop-guide/workshop.test.mjs
node docs/node_modules/@playwright/test/cli.js test \
  --config .github/extensions/copilot-workshop-guide/browser.config.mjs
```

Browser checks reuse the website's existing development dependencies. If they are
unavailable, install them in `docs` using its lockfile before running the command.
The tests use temporary artifact directories and a fake coordinator; they never
create app sessions, change GitHub items, or approve anything.

After extension edits, reload, inspect `project:copilot-workshop-guide` (expected
**dormant** before first open), discover its actions, and open it. Test navigation,
input-schema rejection and reserved-action rejection. A real app-session launch
must be checked separately; fake test results are not learner evidence.
