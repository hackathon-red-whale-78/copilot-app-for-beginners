import { joinSession, createCanvas, CanvasError } from "@microsoft/copilot-sdk/extension";
import manifest from "./extension.json" with { type: "json" };
import { createWorkshop } from "./workshop.mjs";
import { startServer } from "./server.mjs";

const panels = new Map();
const runs = new Map();
let session;

async function workshop(runId) {
  if (!session.workspacePath) {
    throw new CanvasError("workshop_storage_unavailable", "Session artifact storage is required.");
  }
  if (!runs.has(runId)) {
    const pending = createWorkshop({
      workspacePath: session.workspacePath,
      sessionId: session.sessionId,
      runId,
      send: (prompt) => session.send({ prompt }),
    });
    runs.set(runId, pending);
    pending.catch(() => runs.delete(runId));
  }
  return runs.get(runId);
}

const [declaration] = manifest.canvases;
session = await joinSession({
  canvases: { definitions: [createCanvas({
    ...declaration,
    actions: declaration.actions.map((action) => ({
      ...action,
      handler: async (ctx) => {
        const panel = panels.get(ctx.instanceId);
        if (!panel) throw new CanvasError("workshop_panel_missing", "Open the workshop canvas first.");
        try {
          return await panel.workshop.action(action.name, ctx.input ?? {}, "agent");
        } catch (error) {
          throw new CanvasError("workshop_action_failed", error.message);
        }
      },
    })),
    open: async (ctx) => {
      const runId = ctx.input?.runId ?? "workshop";
      const existing = panels.get(ctx.instanceId);
      if (existing && existing.runId !== runId) {
        throw new CanvasError("workshop_run_mismatch", "Use a new panel ID for a different workshop run.");
      }
      if (!existing) {
        const run = await workshop(runId);
        const server = await startServer(run);
        panels.set(ctx.instanceId, { ...server, workshop: run, runId });
      }
      return {
        title: "Copilot Workshop Guide",
        url: panels.get(ctx.instanceId).url,
        status: "Local workshop · evidence before completion",
      };
    },
    onClose: async (ctx) => {
      const panel = panels.get(ctx.instanceId);
      if (panel) {
        panels.delete(ctx.instanceId);
        await panel.close();
      }
    },
  })] },
});

const skillDiagnostics = await session.rpc.skills.reload();
if (skillDiagnostics.errors.length) {
  await session.log("Workshop skill reload reported errors. Inspect the skill loader diagnostics before using the command.", { level: "warning" });
}
