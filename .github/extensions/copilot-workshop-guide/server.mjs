import { createServer } from "node:http";
import { readFile, realpath, stat } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { randomBytes } from "node:crypto";
import { docsRoot } from "./curriculum.mjs";

const assets = fileURLToPath(new URL(".", import.meta.url));
const docs = fileURLToPath(docsRoot);
const types = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8", ".json": "application/json; charset=utf-8",
  ".png": "image/png", ".webp": "image/webp", ".svg": "image/svg+xml", ".jpg": "image/jpeg",
  ".pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
};

async function serveFile(res, root, path) {
  const file = await realpath(resolve(root, path));
  const base = await realpath(root);
  if (!file.startsWith(`${base}${sep}`) || !(await stat(file)).isFile()) throw new Error("File not available.");
  res.setHeader("Content-Type", types[extname(file)] ?? "application/octet-stream");
  res.end(await readFile(file));
}

async function body(req) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 32768) throw new Error("Request is too large.");
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

export async function startServer(workshop) {
  const token = randomBytes(24).toString("hex");
  const prefix = `/${token}/`;
  const streams = new Set();
  let origin;
  const server = createServer(async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("Content-Security-Policy", "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; frame-src 'self'; object-src 'none'; base-uri 'self'");
    try {
      if (req.headers.host !== new URL(origin).host) {
        res.writeHead(403).end("Host not allowed.");
        return;
      }
      const url = new URL(req.url, origin);
      if (!url.pathname.startsWith(prefix)) {
        res.writeHead(404).end("Not found.");
        return;
      }
      const path = decodeURIComponent(url.pathname.slice(prefix.length));
      if (path.includes("..") || path.includes("\\") || path.startsWith("/")) {
        res.writeHead(404).end("Not found.");
        return;
      }
      if (req.method === "GET" && path === "bootstrap") {
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ state: workshop.snapshot(), catalog: workshop.catalog }));
      } else if (req.method === "GET" && path === "state") {
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify(workshop.snapshot()));
      } else if (req.method === "GET" && path === "events") {
        res.writeHead(200, { "Content-Type": "text/event-stream", "Connection": "keep-alive" });
        const send = (state) => res.write(`data: ${JSON.stringify(state)}\n\n`);
        const unsubscribe = workshop.subscribe(send);
        streams.add(res);
        send(workshop.snapshot());
        req.on("close", () => { unsubscribe(); streams.delete(res); });
      } else if (req.method === "POST" && path === "action") {
        if (req.headers.origin !== origin || req.headers["x-workshop-token"] !== token ||
            !req.headers["content-type"]?.startsWith("application/json")) {
          res.writeHead(403).end("Same-origin workshop action required.");
          return;
        }
        const input = await body(req);
        if (!Number.isInteger(input.revision) || typeof input.name !== "string" ||
            !input.input || typeof input.input !== "object" || Array.isArray(input.input)) {
          throw new Error("An action, object input, and current revision are required.");
        }
        await workshop.action(input.name, input.input, "user", input.revision);
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify(workshop.snapshot()));
      } else if (req.method === "GET" && path === "export") {
        res.setHeader("Content-Type", "application/json");
        res.setHeader("Content-Disposition", `attachment; filename="workshop-${workshop.snapshot().runId}.json"`);
        res.end(JSON.stringify(workshop.snapshot(), null, 2));
      } else if (req.method === "GET" && ["", "index.html", "canvas.css", "canvas.js"].includes(path)) {
        await serveFile(res, assets, path || "index.html");
      } else if (req.method === "GET" && path.startsWith("media/")) {
        await serveFile(res, resolve(docs, "media"), path.slice(6));
      } else if (req.method === "GET" && path.startsWith("guide/")) {
        const relative = path.slice(6);
        if (!relative.endsWith(".html") && !relative.startsWith("assets/") && !relative.startsWith("media/")) {
          throw new Error("Reader resource not available.");
        }
        await serveFile(res, docs, relative);
      } else {
        res.writeHead(404).end("Not found.");
      }
    } catch (error) {
      if (res.headersSent) { res.end(); return; }
      res.writeHead(error.code === "ENOENT" ? 404 : 400, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: error.message }));
    }
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  origin = `http://127.0.0.1:${server.address().port}`;
  return {
    server, url: `${origin}${prefix}`, token,
    async close() {
      for (const stream of streams) stream.end();
      await new Promise((resolve) => server.close(resolve));
      server.closeIdleConnections();
    },
  };
}
