import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { request as httpRequest } from "node:http";
import { createWorkshop, launchBrief } from "./workshop.mjs";
import { startServer } from "./server.mjs";
import { chapters, sections, labs } from "./curriculum.mjs";

async function fixture(t, send = async () => "accepted") {
  const directory = await mkdtemp(join(tmpdir(), "copilot-workshop-test-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const options = { workspacePath: directory, sessionId: "test-coordinator", send };
  const workshop = await createWorkshop(options);
  return { workshop, options };
}

async function link(workshop, labId) {
  const result = await workshop.action("request_session", { labId });
  const requestId = result.request.id;
  await workshop.action("record_session", {
    requestId, sessionId: "test-child", name: "Test child", workspace: "/test/worktree",
    appUrl: "ghapp://sessions/test-child",
  });
  return requestId;
}

function passing(labId) {
  return labs.find((l) => l.id === labId).required.map((c) => ({
    id: c.id, status: "passed", detail: "Observed result in test fixture.",
    source: "Test fixture report, not a real learner check.",
  }));
}

test("all chapters and lab anchors map to canonical content; skill description stays below 900", async () => {
  assert.equal(chapters.length, 8);
  assert.equal(sections.length, 103);
  assert.equal(labs.length, 22);
  assert.equal(new Set(labs.map((l) => l.id)).size, labs.length);
  for (const lab of labs) {
    assert(sections.some((s) => s.chapter === lab.chapter && s.anchor === lab.anchor), lab.id);
    if (lab.reuse) assert(labs.some((l) => l.id === lab.reuse));
    assert(launchBrief(lab, { id: "test-request" }, null, "test-coordinator").options.name.length <= 40);
  }
  const skill = await readFile(new URL("../../skills/copilot-workshop-guide/SKILL.md", import.meta.url), "utf8");
  const description = skill.match(/^description: (.+)$/m)[1];
  assert(description.length < 900);
  assert(skill.includes("name: copilot-workshop-guide"));
});

test("run data survives reopen and is owned by run ID, not panel ID", async (t) => {
  const { workshop, options } = await fixture(t);
  await workshop.action("navigate", { section: 12 });
  await workshop.action("mark_read", { section: 12, read: true }, "user");
  await workshop.action("save_notes", { chapter: "01", note: "Keep this handoff." }, "user");
  await workshop.action("timer", { operation: "start" }, "user");
  const reopened = await createWorkshop(options);
  assert.equal(reopened.snapshot().section, 12);
  assert.deepEqual(reopened.snapshot().read, [12]);
  assert.equal(reopened.snapshot().notes["01"], "Keep this handoff.");
  assert.equal(reopened.snapshot().timer.startedAt, workshop.snapshot().timer.startedAt);
  const other = await createWorkshop({ ...options, runId: "other-cohort" });
  assert.equal(other.snapshot().section, 0);
  assert.deepEqual(other.snapshot().notes, {});
});

test("launch queues once, preserves branch/mode boundaries, and never marks creation or completion", async (t) => {
  const messages = [];
  const { workshop } = await fixture(t, async (prompt) => messages.push(prompt));
  const launched = await workshop.action("request_session", { labId: "empty-state" }, "user", 0);
  assert.equal(messages.length, 1);
  assert.equal(launched.options.base_branch, "practice-empty-state-copy");
  assert.equal(launched.options.workspace_type, "worktree");
  assert.equal(launched.options.kickoff.mode, "plan");
  assert.equal(launched.options.model, undefined);
  assert(messages[0].includes("Do not substitute SDK sessions"));
  assert.equal(workshop.snapshot().requests[0].status, "requested");
  assert.equal(workshop.snapshot().requests[0].sessionId, null);
  await assert.rejects(workshop.action("request_session", { labId: "empty-state" }, "user"), /already has a request/);
  assert.equal(messages.length, 1);
  await assert.rejects(workshop.action("request_session", { labId: "tour" }), /awaiting app confirmation/);
});

test("agent launch brief does not send a duplicate coordinator message", async (t) => {
  const messages = [];
  const { workshop } = await fixture(t, async (prompt) => messages.push(prompt));
  const result = await workshop.action("request_session", { labId: "readiness" });
  assert(result.instruction.includes("create_session"));
  assert.equal(messages.length, 0);
  assert.equal(result.options.kickoff.mode, "interactive");
  assert.equal(result.options.base_branch, undefined);
});

test("only observed app-linked checks can reach review; learner sign-off is separate", async (t) => {
  const { workshop } = await fixture(t);
  const id = await link(workshop, "readiness");
  await assert.rejects(workshop.action("record_evidence", { requestId: id, sessionId: "wrong-child", checks: passing("readiness") }), /must belong/);
  await assert.rejects(workshop.action("review_lab", { requestId: id }, "user"), /All required/);
  await assert.rejects(workshop.action("record_evidence", {
    requestId: id, sessionId: "test-child", checks: [{ ...passing("readiness")[0], source: "" }],
  }), /source must be nonempty/i);
  await workshop.action("record_evidence", { requestId: id, sessionId: "test-child", checks: passing("readiness").slice(0, 1) });
  assert.equal(workshop.snapshot().requests[0].status, "running");
  await workshop.action("record_evidence", { requestId: id, sessionId: "test-child", checks: passing("readiness") });
  assert.equal(workshop.snapshot().requests[0].status, "needs-review");
  await assert.rejects(workshop.action("review_lab", { requestId: id }, "agent"), /learner-only/);
  await workshop.action("review_lab", { requestId: id }, "user");
  assert.equal(workshop.summary().completed, 1);
  await workshop.action("record_evidence", { requestId: id, sessionId: "test-child", checks: [{ ...passing("readiness")[0], status: "failed" }] });
  assert.equal(workshop.snapshot().requests[0].status, "blocked");
  assert.equal(workshop.snapshot().requests[0].reviewedAt, undefined);
  assert.equal(workshop.summary().completed, 0);
});

test("sequential labs require reviewed prerequisite evidence and reuse its exact app session", async (t) => {
  const { workshop } = await fixture(t);
  await assert.rejects(workshop.action("request_session", { labId: "explainer" }), /Review and complete/);
  const id = await link(workshop, "skill");
  await workshop.action("record_evidence", { requestId: id, sessionId: "test-child", checks: passing("skill") });
  await assert.rejects(workshop.action("request_session", { labId: "explainer" }), /Review and complete/);
  await workshop.action("review_lab", { requestId: id }, "user");
  const continuation = await workshop.action("request_session", { labId: "explainer" });
  assert.equal(continuation.options.session_id, "test-child");
  assert.equal(continuation.options.workspace_type, undefined);
  await assert.rejects(workshop.action("record_session", {
    requestId: continuation.request.id, sessionId: "another-child", name: "Wrong worktree",
  }), /does not match/);
});

test("delivery failure persists an explicit uncertain blocker and is never silently retried", async (t) => {
  let calls = 0;
  const { workshop, options } = await fixture(t, async () => { calls += 1; throw new Error("Transport interrupted"); });
  await assert.rejects(workshop.action("request_session", { labId: "readiness" }, "user"), /Coordinator delivery failed/);
  assert.equal(calls, 1);
  const reopened = await createWorkshop(options);
  assert.equal(reopened.snapshot().requests[0].status, "blocked");
  assert(reopened.snapshot().requests[0].blocker.includes("not confirmed"));
  await assert.rejects(reopened.action("request_session", { labId: "readiness" }, "user"), /already has a request/);
  assert.equal(calls, 1);
});

test("revision guards preserve another panel's notes; invalid updates roll back", async (t) => {
  const { workshop, options } = await fixture(t);
  const results = await Promise.allSettled([
    workshop.action("save_notes", { chapter: "00", note: "First panel" }, "user", 0),
    workshop.action("save_notes", { chapter: "00", note: "Second panel" }, "user", 0),
  ]);
  assert.equal(results[0].status, "fulfilled");
  assert.equal(results[1].status, "rejected");
  assert.equal(workshop.snapshot().notes["00"], "First panel");
  await workshop.action("navigate", { section: 2 });
  await workshop.action("save_notes", { chapter: "01", note: "Unchanged chapter note can merge.", baseNote: "" }, "user", 0);
  assert.equal(workshop.snapshot().notes["01"], "Unchanged chapter note can merge.");
  const before = workshop.snapshot();
  await assert.rejects(workshop.action("navigate", { section: 9999 }), /out of range/);
  assert.deepEqual(workshop.snapshot(), before);
  await writeFile(workshop.file, "{ malformed", "utf8");
  await assert.rejects(createWorkshop(options), SyntaxError);
});

test("loopback server rejects forged actions and paths; two panels share SSE state", async (t) => {
  const { workshop } = await fixture(t);
  const server = await startServer(workshop);
  t.after(() => server.close());
  const origin = new URL(server.url).origin;
  const bootstrap = await (await fetch(`${server.url}bootstrap`)).json();
  assert.equal(bootstrap.catalog.sections.length, 103);
  assert.equal(bootstrap.state.revision, 0);
  const bad = await fetch(`${server.url}action`, { method: "POST", body: "{}" });
  assert.equal(bad.status, 403);
  const headers = { "Origin": origin, "Content-Type": "application/json", "X-Workshop-Token": server.token };
  const forged = await fetch(`${server.url}action`, {
    method: "POST", headers,
    body: JSON.stringify({ revision: 0, name: "record_evidence", input: {} }),
  });
  assert.equal(forged.status, 400);
  assert.equal((await forged.json()).error, "This action requires observed agent evidence.");
  const hostAttack = await new Promise((resolve, reject) => {
    const req = httpRequest(server.url, { headers: { Host: "outside.example" } }, (res) => {
      res.resume();
      resolve(res.statusCode);
    });
    req.on("error", reject);
    req.end();
  });
  assert.equal(hostAttack, 403);
  const traversal = await fetch(`${server.url}guide/%2e%2e%2fextension.mjs`);
  assert.equal(traversal.status, 404);
  const code = await fetch(`${server.url}guide/src/workshop.mjs`);
  assert.equal(code.status, 400);
  const events = await fetch(`${server.url}events`);
  const reader = events.body.getReader();
  await reader.read();
  await workshop.action("navigate", { section: 5 });
  const update = await reader.read();
  assert(new TextDecoder().decode(update.value).includes('"section":5'));
  await reader.cancel();
  const sameRun = await startServer(workshop);
  t.after(() => sameRun.close());
  const second = await (await fetch(`${sameRun.url}state`)).json();
  assert.equal(second.section, 5);
  const valid = await fetch(`${server.url}action`, {
    method: "POST", headers,
    body: JSON.stringify({ revision: 1, name: "navigate", input: { section: 6 } }),
  });
  assert.equal(valid.status, 200);
  assert.equal((await valid.json()).section, 6);
});
