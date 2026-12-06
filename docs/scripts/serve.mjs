import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const port = Number(process.env.PORT || 4173);
const types = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation" };
createServer(async (req, res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
    const file = path.resolve(root, `.${pathname.endsWith("/") ? `${pathname}index.html` : pathname}`);
    if (!file.startsWith(root)) {
      res.writeHead(403).end("Forbidden");
      return;
    }
    const content = await readFile(file);
    res.writeHead(200, { "Content-Type": types[path.extname(file)] || "text/plain; charset=utf-8" });
    res.end(content);
  } catch (error) {
    if (error.code === "ENOENT" || error.code === "EISDIR" || error instanceof URIError) {
      res.writeHead(404).end("Not found");
    } else {
      console.error(error);
      res.writeHead(500).end("Unable to read the requested file");
    }
  }
}).listen(port, "127.0.0.1", () => console.log(`Workshop guide: http://127.0.0.1:${port}`));
