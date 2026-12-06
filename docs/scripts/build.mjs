import { readFile, writeFile, mkdir, cp, readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import MarkdownIt from "markdown-it";
import { parseHTML } from "linkedom";
import { chapters, repo, resourceGroups, sourceDescriptions } from "../src/workshop.mjs";

const docs = fileURLToPath(new URL("../", import.meta.url));
const root = path.dirname(docs.slice(0, -1));
const md = new MarkdownIt({ html: true, linkify: true, typographer: false });
const escape = (value) => String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
const slug = (value) => value.toLowerCase().replace(/<[^>]*>/g, "").replace(/[^\p{L}\p{N}\s-]/gu, "").trim().replace(/\s+/g, "-");
const sourceUrl = (source) => `${repo}/blob/main/${source}`;
const route = (source) => source === "README.md" ? "course.html" : chapters.find((chapter) => source === `${chapter.folder}/README.md`) ? `chapter-${chapters.find((chapter) => source === `${chapter.folder}/README.md`).id}.html` : `reference-${slug(source.replace(/\.md$/i, "").replaceAll("/", "-"))}.html`;
const sourceFiles = [];
async function walk(dir) {
  for (const entry of (await readdir(path.join(root, dir), { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name))) {
    const relative = path.posix.join(dir, entry.name);
    if (entry.isDirectory() && !["docs", ".git", "node_modules", "dist"].includes(entry.name)) await walk(relative);
    else if (entry.isFile()) sourceFiles.push(relative);
  }
}
await walk("");
const markdownFiles = sourceFiles.filter((file) => file.endsWith(".md"));
const routes = new Map(markdownFiles.map((file) => [file, route(file)]));
const search = [];
const slides = [];
const pages = [];
const iconPaths = {
  book: '<path d="M0 1.75A.75.75 0 0 1 .75 1H6.5c.97 0 1.87.46 2.5 1.1C9.63 1.46 10.53 1 11.5 1h3.75a.75.75 0 0 1 .75.75v12.5a.75.75 0 0 1-.75.75H11.5a2.5 2.5 0 0 0-2.5 0 2.5 2.5 0 0 0-2.5 0H.75a.75.75 0 0 1-.75-.75Zm1.5.75v11h5c.62 0 1.21.14 1.75.4V4A1.75 1.75 0 0 0 6.5 2.5Zm9.99 0A1.75 1.75 0 0 0 9.75 4v9.9a4 4 0 0 1 1.75-.4h3v-11Z"/>',
  code: '<path d="m5.28 3.22-4.5 4.5a.75.75 0 0 0 0 1.06l4.5 4.5 1.06-1.06L2.37 8.25l3.97-3.97Zm5.44 0-1.06 1.06 3.97 3.97-3.97 3.97 1.06 1.06 4.5-4.5a.75.75 0 0 0 0-1.06Z"/>',
  play: '<path d="M3 2.75a.75.75 0 0 1 1.14-.64l9 5.25a.75.75 0 0 1 0 1.28l-9 5.25A.75.75 0 0 1 3 13.25Z"/>',
  search: '<path d="M6.5 1a5.5 5.5 0 1 0 3.36 9.86l3.61 3.61 1.06-1.06-3.61-3.61A5.5 5.5 0 0 0 6.5 1Zm0 1.5a4 4 0 1 1 0 8 4 4 0 0 1 0-8Z"/>',
  check: '<path d="m13.28 3.22-7.53 7.53-3.03-3.03-1.06 1.06 3.56 3.56a.75.75 0 0 0 1.06 0l8.06-8.06Z"/>',
  arrow: '<path d="m8.78 2.22-1.06 1.06 3.97 3.97H1v1.5h10.69l-3.97 3.97 1.06 1.06 5.25-5.25a.75.75 0 0 0 0-1.06Z"/>',
};
const icon = (name) => `<svg class="octicon" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">${iconPaths[name] || iconPaths.book}</svg>`;
function rewrite(url, source) {
  if (!url || /^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(url)) return url;
  const [raw, hash = ""] = url.split("#");
  const resolved = path.posix.normalize(path.posix.join(path.posix.dirname(source), decodeURI(raw)));
  const normalized = resolved.endsWith("/") ? `${resolved}README.md` : resolved;
  const target = routes.get(normalized) || routes.get(`${resolved}/README.md`);
  if (target) return `${target}${hash ? `#${hash}` : ""}`;
  if (/\.(webp|svg|png|jpe?g|gif)$/i.test(resolved)) return `media/${resolved}${hash ? `#${hash}` : ""}`;
  return `${sourceUrl(resolved)}${hash ? `#${hash}` : ""}`;
}
function render(source, raw) {
  // Frontmatter is authoring metadata, not a lesson. Keep the rest of each source intact.
  const text = raw.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, "");
  const { document } = parseHTML(`<html><body><article>${md.render(text)}</article></body></html>`);
  const article = document.querySelector("article");
  const used = new Set([...article.querySelectorAll("[id]")].map((node) => node.id));
  for (const heading of article.querySelectorAll("h1,h2,h3,h4,h5,h6")) {
    const base = slug(heading.textContent);
    let id = base;
    let count = 1;
    while (used.has(id)) id = `${base}-${count++}`;
    heading.id = id;
    used.add(id);
    heading.insertAdjacentHTML("beforeend", `<a class="heading-link" href="#${id}" aria-label="Link to ${escape(heading.textContent)}">#</a>`);
  }
  for (const node of article.querySelectorAll("[href],[src]")) {
    for (const attribute of ["href", "src"]) if (node.hasAttribute(attribute)) node.setAttribute(attribute, rewrite(node.getAttribute(attribute), source));
  }
  for (const image of article.querySelectorAll("img")) {
    image.setAttribute("loading", "lazy");
    image.setAttribute("decoding", "async");
    image.removeAttribute("width");
  }
  for (const quote of article.querySelectorAll("blockquote")) {
    const first = quote.querySelector("p");
    const match = first?.textContent.match(/^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]/);
    if (match) {
      quote.classList.add("admonition", match[1].toLowerCase());
      first.innerHTML = first.innerHTML.replace(`[!${match[1]}]`, `<strong class="admonition-title">${match[1][0] + match[1].slice(1).toLowerCase()}</strong>`);
    }
  }
  for (const table of article.querySelectorAll("table")) {
    const wrapper = document.createElement("div");
    wrapper.className = "table-scroll";
    wrapper.tabIndex = 0;
    wrapper.setAttribute("role", "region");
    wrapper.setAttribute("aria-label", "Scrollable table");
    table.replaceWith(wrapper);
    wrapper.append(table);
  }
  for (const pre of article.querySelectorAll("pre")) {
    const language = pre.querySelector("code")?.className.replace("language-", "") || "text";
    pre.insertAdjacentHTML("afterbegin", `<div class="code-toolbar"><span>${escape(language)}</span><button class="copy-button" type="button" aria-label="Copy ${escape(language)} snippet">Copy</button></div>`);
  }
  const headings = [...article.querySelectorAll("h2,h3")].map((node) => ({ id: node.id, title: node.textContent.replace(/#$/, ""), level: Number(node.tagName.slice(1)) }));
  const title = article.querySelector("h1")?.textContent.replace(/#$/, "") || chapters.find((chapter) => source.startsWith(chapter.folder))?.title || path.basename(source, ".md");
  search.push({ title, url: route(source), source, text: article.textContent.replace(/\s+/g, " ").trim(), headings });
  return { article, title, headings };
}
function chapterNav(active) {
  return chapters.map((chapter) => `<a class="chapter-nav${active === chapter.id ? " active" : ""}" href="chapter-${chapter.id}.html" ${active === chapter.id ? 'aria-current="page"' : ""}><span class="chapter-number" data-progress-icon="${chapter.id}">${chapter.id}</span><span>${escape(chapter.title)}</span></a>`).join("");
}
function shell({ title, active = "overview", chapter, body, toc = "", wide = false }) {
  return `<!doctype html>
<html lang="en" data-color-mode="dark" data-dark-theme="dark">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="dark"><meta name="description" content="An interactive, evidence-first workshop guide to the GitHub Copilot app."><title>${escape(title)} · Copilot app workshop</title><link rel="icon" href="assets/favicon.svg" type="image/svg+xml"><link rel="stylesheet" href="assets/site.css"><script src="assets/site.js" defer></script></head>
<body data-page="${active}"${chapter ? ` data-chapter="${chapter.id}"` : ""}>
<!-- THESIS: An evidence-first workshop inside familiar repository chrome, not a marketing landing page.
OWN-WORLD: GitHub Primer dark neutrals, blue links, green actions, system type, bordered rows and UnderlineNav.
STORY: Find the next lesson, practice on a fork, inspect evidence, then repeat safely.
FIRST VIEWPORT: Repository header, workshop tabs, chapter tree, readable lesson or learning-path table, progress rail.
FORM: User-pinned github.com repository/documentation composition; full reader and instructor stepper. -->
<a href="#main" class="skip-link">Skip to content</a>
<header class="global-header"><a href="index.html" class="brand">${icon("book")}<strong>Copilot app</strong><span class="header-separator">/</span><span>Workshop</span></a><div class="header-actions"><button class="search-trigger" data-open-search type="button" aria-label="Search this guide">${icon("search")}<span>Search this guide</span><kbd>/</kbd></button><a class="repo-link" href="${repo}">${icon("code")}<span>View repository</span></a></div></header>
<div class="repo-header"><a href="${repo}">copilot-app-for-beginners</a><span class="label">Learning guide</span><span class="repo-caption">Human judgment stays in the loop.</span></div>
<nav class="tabs" aria-label="Guide views"><a href="index.html"${active === "overview" ? ' aria-current="page"' : ""}>${icon("book")}Overview</a><a href="chapter-00.html"${active === "chapter" ? ' aria-current="page"' : ""}>${icon("code")}Chapters <span class="counter">8</span></a><a href="resources.html"${["resources", "reference", "analysis"].includes(active) ? ' aria-current="page"' : ""}>${icon("book")}Resources</a><a href="instructor.html"${active === "instructor" ? ' aria-current="page"' : ""}>${icon("play")}Instructor</a></nav>
<div class="layout${wide ? " layout-wide" : ""}"><aside class="sidebar"><details class="mobile-nav" open><summary>Workshop navigation</summary><div class="sidebar-inner"><a class="sidebar-overview" href="index.html">${icon("book")}Workshop overview</a><h2 class="sidebar-heading">Learning path</h2><nav aria-label="Chapters">${chapterNav(chapter?.id)}</nav><div class="sidebar-progress"><div><strong>Your progress</strong><span data-progress-label>0 / 8</span></div><progress data-course-progress max="8" value="0" aria-label="Completed chapters"></progress><p>Saved only in this browser.</p></div><a class="sidebar-link" href="analysis.html">Workshop flow &amp; facilitation</a><a class="sidebar-link" href="${route("GLOSSARY.md")}">Glossary</a><a class="sidebar-link" href="${route("appendices/troubleshooting-reference.md")}">Troubleshooting</a><a class="sidebar-link" href="resources.html">All repository resources</a><button class="text-button" data-reset-progress type="button">Reset learning progress</button></div></details></aside>
<main id="main" tabindex="-1">${body}</main>${toc ? `<aside class="toc"><nav aria-label="On this page"><h2>On this page</h2>${toc}</nav></aside>` : ""}</div>
<footer class="site-footer"><span>${icon("book")}GitHub Copilot app for Beginners</span><a href="${route("SUPPORT.md")}">Support</a><a href="${route("SECURITY.md")}">Security</a><a href="${repo}/blob/main/LICENSE">MIT license</a><a href="${repo}">Source repository</a><span class="footer-note">A course guide, not the GitHub product.</span></footer>
<dialog class="search-dialog" aria-labelledby="search-title"><div class="dialog-header"><h2 id="search-title">Search the workshop</h2><button type="button" data-close-dialog aria-label="Close search">Close <kbd>Esc</kbd></button></div><label class="sr-only" for="guide-search">Search chapters and references</label><input id="guide-search" type="search" placeholder="Try worktrees, Clear filters, or failing checks" autocomplete="off"><p id="search-status" role="status">Search all chapters and repository references.</p><div id="search-results"></div></dialog>
<dialog class="image-dialog" aria-labelledby="image-caption"><button data-close-dialog type="button">Close <kbd>Esc</kbd></button><img alt=""><p id="image-caption"></p></dialog>
<dialog class="reset-dialog" aria-labelledby="reset-title"><h2 id="reset-title">Reset learning progress?</h2><p>This clears completed chapters and exercise checkboxes in this browser. It does not change repository files or GitHub items.</p><div class="actions"><button data-confirm-reset class="button danger" type="button">Reset progress</button><button data-close-dialog class="button" type="button">Cancel</button></div></dialog>
<div class="toast" role="status" aria-live="polite"></div>
</body></html>`;
}
function tocLinks(headings) {
  return headings.filter((heading) => heading.level === 2).map((heading) => `<a href="#${heading.id}">${escape(heading.title)}</a>`).join("");
}
await mkdir(path.join(docs, "assets"), { recursive: true });
await cp(path.join(docs, "src/site.css"), path.join(docs, "assets/site.css"));
await cp(path.join(docs, "src/site.js"), path.join(docs, "assets/site.js"));
await writeFile(path.join(docs, "assets/favicon.svg"), '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="6" fill="#0d1117"/><path d="M7 8h8l2 2 2-2h6v17h-6l-2 1-2-1H7Z" fill="none" stroke="#f0f6fc" stroke-width="2"/><path d="M17 10v16" stroke="#f0f6fc" stroke-width="2"/></svg>');
for (const file of sourceFiles.filter((file) => /\.(webp|svg|png|jpe?g|gif)$/i.test(file))) {
  const destination = path.join(docs, "media", file);
  await mkdir(path.dirname(destination), { recursive: true });
  await cp(path.join(root, file), destination);
}
for (const source of markdownFiles) {
  const chapter = chapters.find((item) => source === `${item.folder}/README.md`);
  const raw = await readFile(path.join(root, source), "utf8");
  const { article, title, headings } = render(source, raw);
  if (chapter) {
    const banner = article.firstElementChild;
    if (banner?.querySelector('img[src$="chapter-header.svg"]')) banner.remove();
    let section;
    for (const child of [...article.children]) {
      if (["H2", "H3"].includes(child.tagName)) {
        section = { chapter: chapter.id, chapterTitle: chapter.title, title: child.textContent.replace(/#$/, ""), anchor: child.id, html: "", teach: chapter.teach, checkpoint: chapter.checkpoint, caution: chapter.caution };
        slides.push(section);
      } else if (section) section.html += child.outerHTML;
    }
    article.setAttribute("class", "markdown-body");
    const previous = chapters[Number(chapter.id) - 1];
    const next = chapters[Number(chapter.id) + 1];
    const body = `<div class="page-heading"><div class="breadcrumb"><a href="index.html">Workshop</a><span>/</span><span>Chapter ${chapter.id}</span></div><h1>${escape(chapter.title)}</h1><p>${escape(chapter.summary)}</p><div class="lesson-meta"><span>${chapter.minutes[0] === chapter.minutes[1] ? chapter.minutes[0] : chapter.minutes.join("–")} min estimate</span><span>${escape(chapter.phase)}</span><a href="${sourceUrl(source)}">View source</a><a href="instructor.html#${chapter.id}">Teach this chapter ${icon("arrow")}</a></div></div><div class="lesson-outcome">${icon("check")}<div><strong>What you’ll be able to do</strong><p>${escape(chapter.outcome)}</p></div></div>${article.outerHTML}<section class="completion-panel"><h2>Ready for the next chapter?</h2><p>${escape(chapter.handoff)}</p><button type="button" class="button primary" data-complete-chapter="${chapter.id}" aria-pressed="false">Mark chapter complete</button><p class="muted">A personal learning marker, not proof that tests or checks passed.</p></section><nav class="chapter-pagination" aria-label="Previous and next chapter">${previous ? `<a href="chapter-${previous.id}.html"><small>Previous · ${previous.id}</small>${escape(previous.title)}</a>` : '<a href="index.html"><small>Previous</small>Workshop overview</a>'}${next ? `<a href="chapter-${next.id}.html"><small>Next · ${next.id}</small>${escape(next.title)} ${icon("arrow")}</a>` : '<a href="index.html"><small>Course complete</small>Return to overview</a>'}</nav>`;
    pages.push({ path: route(source), title: chapter.title, source });
    await writeFile(path.join(docs, route(source)), shell({ title: chapter.title, active: "chapter", chapter, body, toc: tocLinks(headings) }));
  } else {
    article.setAttribute("class", "markdown-body");
    const body = `<div class="breadcrumb"><a href="resources.html">Resources</a><span>/</span><span>${escape(source)}</span></div><div class="reference-source"><a href="${sourceUrl(source)}">View original on GitHub ${icon("arrow")}</a>${source.startsWith(".github/") ? '<span class="label">Course authoring · not a required learner exercise</span>' : ""}</div>${article.outerHTML}`;
    pages.push({ path: route(source), title, source });
    await writeFile(path.join(docs, route(source)), shell({ title, active: "reference", body, toc: tocLinks(headings) }));
  }
}
const rows = chapters.map((chapter) => `<a class="path-row" href="chapter-${chapter.id}.html"><span class="path-number" data-progress-icon="${chapter.id}">${chapter.id}</span><div><h3>${escape(chapter.title)}</h3><p>${escape(chapter.summary)}</p></div><span class="path-time">${chapter.minutes[0] === chapter.minutes[1] ? chapter.minutes[0] : chapter.minutes.join("–")} min</span>${icon("arrow")}</a>`).join("");
const kickoffLink = '<a class="button" href="assets/Copilot-App-Workshop-Kickoff.pptx" download>Download kickoff PowerPoint</a>';
const overview = `<section class="overview-intro"><div class="intro-copy"><h1>Direct the work.<br>Review the evidence.</h1><p class="lead">A hands-on guide to the GitHub Copilot app. Move from your first session to validated changes, shared canvases, and safe automation.</p><div class="actions"><a class="button primary" data-resume href="chapter-00.html">Start the workshop ${icon("arrow")}</a><a class="button" href="instructor.html">${icon("play")}Instructor view</a>${kickoffLink}</div><p class="intro-detail">8 chapters · 6h 20m–6h 40m in chapter estimates · beginner-friendly</p></div><figure class="intro-image"><img src="media/assets/app-github-copilot-app.webp" alt="The GitHub Copilot app with a conversation and review panel" width="1000" height="650"><figcaption>Your control center for agent-driven work.</figcaption></figure></section>
<div class="overview-columns"><section><div class="section-heading"><h2>The learning path</h2><a href="analysis.html">See the workshop flow ${icon("arrow")}</a></div><p class="muted">Prepare → understand → practice → inspect → repeat. Each chapter builds on the last.</p><div class="path-list">${rows}</div></section><aside class="overview-aside"><section class="repo-box"><h2>Before you begin</h2><p>Use your own fork or a disposable training repository.</p><ul><li>GitHub account and app access</li><li>Git, Node.js LTS, and GitHub CLI</li><li>Copilot app installed and signed in</li><li>Practice issues, branches, and PRs seeded</li></ul><a href="chapter-00.html#prerequisites">Open setup checklist ${icon("arrow")}</a></section><section class="repo-box"><h2>One small sample</h2><p><code>samples/book-app-web</code></p><p>A frontend-only React, Vite, TypeScript, and Vitest book collection. Search, filters, and reading stats make every change easy to inspect.</p><a href="${route("samples/book-app-web/README.md")}">Explore the sample ${icon("arrow")}</a></section><section class="repo-box"><h2>The evidence loop</h2><ol class="evidence-list"><li>Understand the task</li><li>Approve a focused plan</li><li>Inspect the diff</li><li>Run tests and build</li><li>Check the browser</li><li>Review PR feedback and CI</li></ol><p class="muted">A confident answer is not a passing check.</p></section></aside></div>
<section class="finish-note"><h2>Learn together. Stay in control.</h2><p>Use the complete chapter reader at your own pace, or open the instructor view to teach each section with prompts, screenshots, and checkpoints.</p><div class="actions"><a class="button" href="resources.html">Browse references</a><a class="button" href="analysis.html">Facilitation notes</a></div></section>`;
await writeFile(path.join(docs, "index.html"), shell({ title: "Workshop overview", body: overview, wide: true }));
const resources = `<div class="page-heading"><h1>Repository resources</h1><p>The complete course, practical fallbacks, sample scenarios, and maintainer material. Authoring tools are references, not extra workshop prerequisites.</p></div><div class="resource-filter"><label for="resource-filter">Filter resources</label><input id="resource-filter" type="search" placeholder="Find a glossary, scenario, skill, or reference"><p data-resource-count role="status"></p></div>${resourceGroups.map((group) => `<section class="resource-group"><h2>${group.title}</h2><div class="resource-list">${pages.filter((page) => !chapters.some((chapter) => page.source.startsWith(chapter.folder)) && group.paths.some((prefix) => page.source === prefix || page.source.startsWith(prefix))).map((page) => `<a class="resource-row" href="${page.path}"><span>${icon("book")}</span><div><strong>${escape(page.title)}</strong><small>${escape(page.source)}</small></div>${icon("arrow")}</a>`).join("")}</div></section>`).join("")}<section class="resource-group"><h2>Sample code and repository tooling</h2><div class="resource-list">${sourceDescriptions.map(([file, description]) => `<a class="resource-row" href="${sourceUrl(file)}">${icon("code")}<div><strong>${escape(file)}</strong><small>${escape(description)}</small></div>${icon("arrow")}</a>`).join("")}</div></section><p data-no-resources hidden>No resources match. Try a shorter term or clear the filter.</p>`;
await writeFile(path.join(docs, "resources.html"), shell({ title: "Repository resources", active: "resources", body: resources, wide: true }));
const analysis = await readFile(path.join(docs, "src/workshop-flow.md"), "utf8");
await writeFile(path.join(docs, "analysis.html"), shell({ title: "Workshop flow and facilitation", active: "analysis", body: `<article class="markdown-body">${md.render(analysis)}</article>` }));
const usableSlides = slides.filter((slide) => !["Learning Objectives", "Prerequisites", "What's Next", "Source References"].includes(slide.title) && parseHTML(`<div>${slide.html}</div>`).document.querySelector("div").textContent.trim() !== "");
for (const slide of usableSlides) {
  const { document } = parseHTML(`<div>${slide.html}</div>`);
  for (const link of document.querySelectorAll('a[href^="#"]')) link.setAttribute("href", `chapter-${slide.chapter}.html${link.getAttribute("href")}`);
  slide.html = document.querySelector("div").innerHTML;
}
const instructor = `<div class="page-heading instructor-heading"><div><h1>Instructor view</h1><p>Teach one section at a time. Use ← / → to move, N for notes, and F for fullscreen.</p></div><a class="button" data-reader-link href="chapter-00.html">Open chapter reader ${icon("arrow")}</a></div><noscript><p class="lesson-outcome">The click-through needs JavaScript. All chapters are available in the <a href="chapter-00.html">complete reader</a>.</p></noscript><div class="instructor-toolbar"><label for="chapter-select">Chapter</label><select id="chapter-select">${chapters.map((chapter) => `<option value="${chapter.id}">${chapter.id} · ${escape(chapter.title)}</option>`).join("")}</select><label class="sr-only" for="step-select">Section</label><select id="step-select" aria-label="Section"></select><button class="button" data-toggle-notes aria-pressed="true" type="button">Teaching notes</button><button class="button" data-fullscreen type="button">Fullscreen</button></div><div class="presentation" aria-busy="true"><section class="slide-panel"><div class="slide-label"><span data-slide-chapter></span><span class="label" data-slide-kind>Workshop section</span></div><h2 id="slide-title" tabindex="-1">Loading workshop sections…</h2><div id="slide-content" class="markdown-body"></div></section><aside class="teaching-notes"><h2>Teaching notes</h2><p class="muted">Facilitation suggestions, not additional course requirements.</p><h3>Explain</h3><p data-teach></p><h3>Check understanding</h3><p data-checkpoint></p><h3>Watch for</h3><p data-caution></p><div class="timer"><h3>Session timer</h3><output data-timer aria-label="Elapsed time">00:00</output><div class="actions"><button class="button" data-timer-toggle type="button">Start timer</button><button class="button" data-timer-reset type="button">Reset</button></div></div></aside></div><div class="presentation-controls"><button type="button" class="button" data-prev-step>← Previous</button><div><span data-step-count role="status"></span><progress data-step-progress max="1" value="0" aria-label="Instructor section progress"></progress></div><button type="button" class="button primary" data-next-step>Next ${icon("arrow")}</button></div><p class="muted instructor-note">Presentation position is saved separately from learner progress. Reading a slide never marks an exercise complete.</p>`;
await writeFile(path.join(docs, "instructor.html"), shell({ title: "Instructor view", active: "instructor", body: `<section class="finish-note" aria-label="Workshop kickoff"><p>Download the kickoff deck and open it in PowerPoint to present.</p>${kickoffLink}</section>${instructor}`, wide: true }));
await writeFile(path.join(docs, "assets/search-index.json"), JSON.stringify(search));
await writeFile(path.join(docs, "assets/instructor.json"), JSON.stringify(usableSlides));
await writeFile(path.join(docs, "assets/manifest.json"), JSON.stringify({ chapters, pages, slides: usableSlides.length, sources: sourceFiles }, null, 2));
console.log(`Built ${chapters.length} chapters, ${pages.length - chapters.length} reference pages, and ${usableSlides.length} instructor sections. All content and images are local.`);
