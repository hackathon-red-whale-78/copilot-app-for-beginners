---
name: copilot-workshop-guide
description: Open and facilitate the shared Copilot Workshop Guide canvas. Use for /copilot-workshop-guide, running this repository's beginner workshop, instructor click-through, or launching a local workshop lab. The Primer-dark control room includes all eight chapters, canonical prompts and screenshots, instructor notes, a timer, isolated app-session requests, and an evidence ledger. Keep learner progress separate from observed checks; preserve native plan, permission, integration, GitHub-write, and scheduling decisions.
---

# Copilot Workshop Guide

## Open the shared control room

1. Use `extensions_manage` to inspect `project:copilot-workshop-guide`. If files
   were just added or modified, use `extensions_reload`. Do not install another
   copy or create a replacement canvas.
2. Discover `copilot-workshop-guide` with `list_canvas_capabilities`, then use
   `open_canvas` with a stable panel handle, for example `workshop-control-room`.
   Open input is `{ "runId": "workshop" }`. Reuse that run ID to resume; use a new
   short alphanumeric/hyphen/underscore run ID for a fresh cohort or attempt.
3. Read `snapshot`. Offer the current step and its next decision through the
   canvas, not a second copy of the whole chapter in chat.

The repository extension lives in
`.github/extensions/copilot-workshop-guide/`. See its `README.md` for architecture,
sharing, storage, and validation. The skill itself supplies the
`/copilot-workshop-guide` slash command; do not register a competing command.

## Facilitate and launch

- Instructor shows the canonical generated chapter section, original prompts,
  screenshots, teaching note, checkpoint, and safety handoff. Local labs contains
  bounded launch briefs for the exercises and assignments. Evidence ledger
  separates app confirmation, checks, and learner sign-off.
- Only launch a lab when the learner asks or selects its launch control. Do not
  interpret opening the guide as permission to run all labs or fan out agents.
  `request_session` returns exact scoped options and a kickoff brief. User clicks
  queue that brief into the coordinating conversation with the SDK; agent calls
  return it for immediate execution instead of queueing a duplicate.
- Use the app's `create_session` for a **local worktree**, inheriting the repository
  project. Omit the base branch unless the returned brief identifies a training
  branch. Use `send_session_message` for a linked continuation in the same
  worktree. Do not use raw CLI/SDK sessions, a shared checkout, model overrides,
  or automatic plan/permission approval as shortcuts.
- After the app confirms creation, inspect its metadata and call `record_session`
  with the request ID and returned session ID/name/workspace. When linking, use
  the exact `app_url` from `list_sessions_and_chats`; do not construct a URL.
- When the child reports, inspect `get_session` and its actual reported evidence.
  Use `record_evidence` with this request/session ID and known gate IDs:
  `{ "checks": [{ "id": "test", "status": "passed", "detail": "Actual command and result", "source": "Actual child report/tool output or path:line" }] }`.
  Report missing checks as `not-run`, failures as `failed`, and unavailable work
  as `blocked`. Every record needs a source; never invent counts, outputs or links.
- Use `record_blocker` if creation fails, a branch is absent, or a required
  capability is unavailable. Do not retry an uncertain launch blindly. Inspect
  first, and preserve native pending question/plan request IDs. The learner signs
  off only after all required gates pass; the agent cannot mark a lab reviewed.

## Workshop boundaries

Follow the chapter README linked by the current section before acting. Do not
rewrite it. Setup mutation, integration installation/sign-in, commit/push/PR,
schedule creation, and optional challenges require their own explicit decisions.
Never merge a practice regression into `main`. Worktrees share ports and installed
integrations. Record baseline before code edits, and stop the owned preview when
done. Chapter 04's explainer stays read/search-only; use the default agent for
tests. Keep MCP queries general and compare repository code locally. Chapter 06
allows two focused repairs before the Markdown fallback. Chapter 07 starts
manual/local/read-only; cloud automation is not available for this public fork.

Read/discussed markers and the clock are facilitation aids, not proof of completed
work. Core completion requires observed gates plus learner review; optional daily
scheduling is excluded. Instructor notes and run state stay in session artifacts,
not the repository. Do not put credentials in notes or exported run files.
