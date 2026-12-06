import test from "node:test";
import assert from "node:assert/strict";
import { readFile, access } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseHTML } from "linkedom";

const docs = fileURLToPath(new URL("../", import.meta.url));
const manifest = JSON.parse(await readFile(path.join(docs, "assets/manifest.json"), "utf8"));
const search = JSON.parse(await readFile(path.join(docs, "assets/search-index.json"), "utf8"));
const slides = JSON.parse(await readFile(path.join(docs, "assets/instructor.json"), "utf8"));
const cache = new Map();
async function documentFor(file) {
  if (!cache.has(file)) {
    const html = await readFile(path.join(docs, file), "utf8");
    cache.set(file, parseHTML(html).document);
  }
  return cache.get(file);
}

test("all source Markdown is preserved in the reader and search", () => {
  const sources = manifest.sources.filter((source) => source.endsWith(".md"));
  assert.equal(manifest.chapters.length, 8);
  assert.deepEqual(manifest.pages.map((page) => page.source).sort(), sources.sort());
  assert.deepEqual(search.map((entry) => entry.source).sort(), sources.sort());
  for (const chapter of manifest.chapters) {
    const sections = slides.filter((slide) => slide.chapter === chapter.id);
    assert.ok(sections.length >= 3, `${chapter.id} needs instructor sections`);
    assert.ok(sections.some((slide) => slide.html.includes("<pre")), `${chapter.id} needs its original practical prompts`);
  }
});

test("local page links, fragments, and images resolve at a project-site base path", async () => {
  const files = [...manifest.pages.map((page) => page.path), "index.html", "resources.html", "analysis.html", "instructor.html"];
  const failures = [];
  for (const file of files) {
    const document = await documentFor(file);
    for (const node of document.querySelectorAll("[href],[src]")) {
      const value = node.getAttribute("href") || node.getAttribute("src");
      if (!value || /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(value)) continue;
      const url = new URL(value, `https://example.github.io/course/${file}`);
      assert.ok(url.pathname.startsWith("/course/"), `${file}: ${value} escapes the project base`);
      const target = decodeURI(url.pathname.slice("/course/".length));
      try {
        await access(path.join(docs, target));
        if (url.hash && target.endsWith(".html")) {
          const targetDocument = await documentFor(target);
          const id = decodeURIComponent(url.hash.slice(1));
          const instructorRoute = target === "instructor.html" && manifest.chapters.some((chapter) => chapter.id === id.split("/")[0]);
          if (!targetDocument.getElementById(id) && !instructorRoute) failures.push(`${file}: missing ${target}#${id}`);
        }
      } catch (error) { failures.push(`${file}: missing ${target}`); }
    }
    assert.equal(document.querySelectorAll("main h1").length, 1, `${file} should have one page-level heading`);
    assert.ok(document.querySelector("html[lang='en']"));
    assert.ok(document.querySelector("main"));
  }
  assert.deepEqual(failures, []);
});

test("overview and instructor pages offer the same kickoff deck for download", async () => {
  for (const file of ["index.html", "instructor.html"]) {
    const document = await documentFor(file);
    const deck = document.querySelector('a[download][href="assets/Copilot-App-Workshop-Kickoff.pptx"]');
    assert.equal(deck?.textContent, "Download kickoff PowerPoint", file);
  }
});

test("instructor sections retain prompts, images, and evidence boundaries", () => {
  assert.ok(slides.some((slide) => slide.html.includes("Generate plan") && slide.chapter === "06"));
  assert.ok(slides.some((slide) => slide.html.includes("npm test -- --run")));
  assert.ok(slides.some((slide) => slide.html.includes("<img")));
  for (const slide of slides) {
    assert.ok(slide.teach && slide.checkpoint && slide.caution);
    assert.ok(manifest.chapters.some((chapter) => chapter.id === slide.chapter));
  }
});
