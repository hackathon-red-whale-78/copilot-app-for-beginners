/* The iframe talks only to its token-scoped loopback server, never a privileged host bridge. */
const $ = (selector) => document.querySelector(selector);
const escape = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
const labels = {
  requested: "Queued in chat", running: "Awaiting evidence", "needs-review": "Ready for learner review",
  completed: "Reviewed", blocked: "Blocked", idle: "Not launched",
};
let state, catalog;
let tab = "instructor";
let renderedSection = -1;
let notesChapter = null;
let notesRevision = null;
let notesBaseline = "";
let notesDirty = false;
let busy = false;
let search = "";

function announce(message) { $("#announce").textContent = message; }
function error(message) { $("#error").textContent = message; $("#error").hidden = !message; }
function chapter() { return catalog.chapters.find((c) => c.id === catalog.sections[state.section].chapter); }
function labRequest(id) { return state.requests.find((r) => r.labId === id); }

async function action(name, input = {}, revision = state.revision) {
  if (busy) return;
  busy = true;
  error("");
  try {
    const response = await fetch("action", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Workshop-Token": location.pathname.split("/")[1],
      },
      body: JSON.stringify({ name, input, revision }),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error ?? "Workshop action failed.");
    update(result);
    return true;
  } catch (failure) {
    error(failure.message);
    announce(failure.message);
    return false;
  } finally {
    busy = false;
  }
}

function agenda() {
  const text = search.toLowerCase().trim();
  const matched = catalog.sections.map((s, index) => ({ ...s, index })).filter((s) =>
    !text || `${s.chapterTitle} ${s.title} ${s.html.replace(/<[^>]*>/g, " ")} ${catalog.labs.filter((l) => l.chapter === s.chapter).map((l) => l.title).join(" ")}`.toLowerCase().includes(text));
  $("#chapters").innerHTML = catalog.chapters.map((c) => {
    const list = matched.filter((s) => s.chapter === c.id);
    if (!list.length) return "";
    return `<details class="chapter"${c.id === chapter().id || text ? " open" : ""}>
      <summary><span class="chapter-number">${c.id}</span><span>${escape(c.title)}</span></summary>
      <div class="chapter-steps">${list.map((s) => `<button type="button" data-section="${s.index}"${s.index === state.section ? ' aria-current="step"' : ""}>${state.read.includes(s.index) ? '<span class="read-marker" aria-label="Read">✓</span>' : ""}${escape(s.title)}</button>`).join("")}</div>
    </details>`;
  }).join("") || '<p class="muted small">No matching steps. Change your search.</p>';
}

function safeContent(html) {
  const fragment = document.createElement("template");
  fragment.innerHTML = html;
  fragment.content.querySelectorAll("script,iframe,object,embed,style,link,meta,form").forEach((node) => node.remove());
  for (const node of fragment.content.querySelectorAll("*")) {
    for (const attr of [...node.attributes]) {
      if (attr.name.startsWith("on") || ["srcdoc", "srcset"].includes(attr.name)) node.removeAttribute(attr.name);
    }
    if (node.hasAttribute("href")) {
      const href = node.getAttribute("href");
      if (/^(javascript|data|vbscript):/i.test(href.trim())) node.removeAttribute("href");
      else if (!/^(https?:|mailto:|#)/i.test(href)) node.setAttribute("href", `guide/${href}`);
      if (node.tagName === "A") { node.target = "_blank"; node.rel = "noreferrer"; }
    }
    if (node.tagName === "IMG") {
      const src = node.getAttribute("src") ?? "";
      if (!src.startsWith("media/")) node.removeAttribute("src");
      node.loading = "lazy";
      node.tabIndex = 0;
      node.setAttribute("role", "button");
      node.setAttribute("aria-label", `Enlarge screenshot: ${node.alt || "course screenshot"}`);
    }
  }
  return fragment.content;
}

function instructor() {
  const c = chapter();
  const step = catalog.sections[state.section];
  $("#content").innerHTML = `<div class="teach-grid">
    <section class="callout"><h2>Teach this</h2><p>${escape(step.teach || c.teach)}</p></section>
    <section class="callout"><h2>Evidence checkpoint</h2><p>${escape(step.checkpoint || c.checkpoint)}</p></section>
  </div><article class="reader" aria-label="Canonical chapter instructions"></article>
  <section class="callout warning"><h2>Safety / handoff</h2><p>${escape(c.caution)}</p><p>${escape(c.handoff)}</p></section>
  <div class="reader-footer"><label><input type="checkbox" id="read-step"${state.read.includes(state.section) ? " checked" : ""}>Read / discussed this step. This is a learning marker, not proof of validation.</label><a href="guide/chapter-${c.id}.html#${escape(step.anchor)}" target="_blank" rel="noreferrer">Full chapter reader ↗</a></div>`;
  $(".reader").append(safeContent(step.html));
}

function labCards() {
  const list = catalog.labs.filter((l) => l.chapter === chapter().id);
  $("#content").innerHTML = `<section class="callout"><h2>One bounded launch, normal app approvals</h2><p>Launch queues a request to this conversation. The agent creates a local worktree or continues the named session. Plans wait for learner decisions. These briefs complement the full chapter; installation, GitHub writes and schedules are not silently approved.</p></section>
    <p class="launch-note">Setup remains a learner-run Current checkout exercise; launched code labs use isolated worktrees. Worktrees do not isolate ports or installed integrations.</p>
    <div class="lab-grid">${list.map((l) => {
      const r = labRequest(l.id);
      const previous = l.reuse ? labRequest(l.reuse) : null;
      const disabled = Boolean(r) || (l.reuse && previous?.status !== "completed") || state.requests.some((r) => r.status === "requested");
      return `<article class="lab-card"><div class="card-head"><h2>${escape(l.title)}</h2><span class="badge status ${r?.status ?? "idle"}">${labels[r?.status ?? "idle"]}</span></div>
      <div class="card-body"><p>${escape(l.task)}</p><div class="gate-list">${l.required.map((c) => `<span class="gate ${r?.checks.find((e) => e.id === c.id)?.status ?? ""}">${escape(c.title)}</span>`).join("")}</div>
      <p class="small muted">${l.optional ? "Optional extension · " : ""}${l.reuse ? `Continues: ${escape(catalog.labs.find((a) => a.id === l.reuse).title)}` : `New local worktree · ${l.baseBranch ? escape(l.baseBranch) : "project default branch"}`} · ${escape(l.mode)} mode</p>
      ${r?.blocker ? `<p class="blocker">${escape(r.blocker)}</p>` : ""}
      <div class="card-actions"><button type="button" class="primary" data-launch="${l.id}"${disabled ? " disabled" : ""}>${l.reuse ? "Continue linked session" : "Launch local lab"}</button>
      <button type="button" data-source="${l.anchor}">Read exact exercise</button>${r?.status === "needs-review" ? `<button type="button" data-review="${r.id}">Sign off observed evidence</button>` : ""}</div>
      ${l.reuse && previous?.status !== "completed" ? '<p class="muted small">Complete and review the earlier lab before continuing its worktree.</p>' : ""}
      </div></article>`;
    }).join("")}</div>`;
}

function evidence() {
  $("#content").innerHTML = `<section class="callout"><h2>Evidence is not a completion checkbox</h2><p>App confirmation, observed checks, and learner review are separate. Every required gate needs a passing result and a source. Missing or blocked work stays visible; optional schedules do not count toward core completion.</p></section><br>
  <div class="lab-grid">${state.requests.map((r) => {
    const l = catalog.labs.find((l) => l.id === r.labId);
    return `<article class="evidence-card"><div class="card-head"><h2>${escape(l.title)}</h2><span class="badge status ${r.status}">${labels[r.status]}</span></div><div class="card-body">
      ${r.blocker ? `<p>${escape(r.blocker)}</p>` : ""}
      ${l.required.map((gate) => {
        const e = r.checks.find((e) => e.id === gate.id);
        return `<section class="evidence-check"><h3><span class="gate ${e?.status ?? ""}">${escape(e?.status ?? "not-run")}</span> ${escape(gate.title)}</h3><p>${escape(e?.detail ?? "No observed evidence recorded.")}</p>${e ? `<p class="source">Source: ${escape(e.source)}</p><p class="source">Recorded: ${escape(new Date(e.at).toLocaleString())}</p>` : ""}</section>`;
      }).join("")}
      ${r.status === "needs-review" ? `<div class="card-actions"><button type="button" class="primary" data-review="${r.id}">Sign off observed evidence</button></div>` : ""}
      ${r.reviewedAt ? `<p class="small muted">Learner sign-off: ${escape(new Date(r.reviewedAt).toLocaleString())}</p>` : ""}
    </div></article>`;
  }).join("") || '<p class="empty">No lab evidence yet. Launch a local lab, inspect its result, then record the actual checks.</p>'}</div>`;
}

function renderContent() {
  $("#content").setAttribute("aria-labelledby", `tab-${tab}`);
  $$(".tabs [role=tab]").forEach((button) => {
    const selected = button.dataset.tab === tab;
    button.setAttribute("aria-selected", String(selected));
    button.tabIndex = selected ? 0 : -1;
  });
  if (tab === "instructor") instructor();
  if (tab === "labs") labCards();
  if (tab === "evidence") evidence();
}

function $$(selector) { return [...document.querySelectorAll(selector)]; }

function update(next) {
  if (state && next.revision < state.revision) return;
  const sectionChanged = next.section !== renderedSection;
  const priorRead = state?.read.join(",") ?? "";
  state = next;
  const c = chapter();
  const step = catalog.sections[state.section];
  $("#run-name").textContent = state.runId;
  $("#section-count").textContent = `${catalog.sections.length} steps`;
  const required = catalog.labs.filter((l) => !l.optional).length;
  const reviewed = state.requests.filter((r) => r.status === "completed" && !catalog.labs.find((l) => l.id === r.labId).optional).length;
  const passes = state.requests.flatMap((r) => r.checks).filter((c) => c.status === "passed").length;
  $("#metrics").innerHTML = `<div class="metric"><strong>${reviewed}<span> / ${required}</span></strong><span>Core labs reviewed</span></div><div class="metric"><strong>${state.read.length}<span> / ${catalog.sections.length}</span></strong><span>Steps read / discussed</span></div><div class="metric"><strong>${passes}</strong><span>Recorded passing evidence gates</span></div>`;
  $("#phase-map").innerHTML = catalog.chapters.map((a) => {
    const work = catalog.labs.filter((l) => l.chapter === a.id && !l.optional);
    const done = work.length > 0 && work.every((l) => labRequest(l.id)?.status === "completed");
    return `<button type="button" class="${done ? "done" : ""}" data-section="${catalog.sections.findIndex((s) => s.chapter === a.id)}"${a.id === c.id ? ' aria-current="step"' : ""}><span class="phase-dot">${a.id}</span> <span class="phase-label">${escape(a.phase)}</span><span class="sr-only"> — ${escape(a.title)}${done ? ", core labs reviewed" : ""}</span></button>`;
  }).join("");
  $("#chapter-label").textContent = `CHAPTER ${c.id} / ${c.title} · ${c.minutes[0] === c.minutes[1] ? c.minutes[0] : c.minutes.join("–")} MIN`;
  $("#step-title").textContent = step.title;
  $("#step-position").textContent = `Instructor step ${state.section + 1} of ${catalog.sections.length} · ${c.outcome}`;
  $("#previous").disabled = state.section === 0;
  $("#next").disabled = state.section === catalog.sections.length - 1;
  if (sectionChanged || priorRead !== state.read.join(",")) agenda();
  if (sectionChanged || tab !== "instructor") renderContent();
  if (tab === "instructor" && $("#read-step")) $("#read-step").checked = state.read.includes(state.section);
  renderedSection = state.section;
  $("#inspect").disabled = !state.requests.some((r) => r.sessionId);
  $("#sessions").innerHTML = state.requests.slice().reverse().map((r) => `<article class="session"><h3>${escape(catalog.labs.find((l) => l.id === r.labId).title)}</h3><span class="badge status ${r.status}">${labels[r.status]}</span>
    ${r.appUrl ? `<p><a href="${escape(r.appUrl)}" target="_blank" rel="noreferrer">${escape(r.name)} ↗</a></p>` : r.name ? `<p>${escape(r.name)}</p>` : '<p>Waiting for the coordinating agent to confirm creation.</p>'}
    ${r.sessionId ? `<p><code>${escape(r.sessionId)}</code></p>` : ""}
    ${r.blocker ? `<p>${escape(r.blocker)}</p>` : ""}
    <button type="button" data-evidence="${r.labId}" class="copy-button">View evidence</button></article>`).join("") || '<p class="muted small">No sessions yet. Select Local labs to launch one bounded exercise.</p>';
  if (notesChapter !== c.id && !notesDirty) {
    notesChapter = c.id;
    $("#notes").value = state.notes[c.id] ?? "";
    notesBaseline = state.notes[c.id] ?? "";
    $("#notes-chapter").textContent = c.title;
    $("#notes-status").textContent = "";
    notesRevision = state.revision;
  } else if (!notesDirty) {
    $("#notes").value = state.notes[notesChapter] ?? "";
    notesBaseline = state.notes[notesChapter] ?? "";
    notesRevision = state.revision;
  }
  $("#activity").innerHTML = state.activity.slice(-8).reverse().map((a) => `<li><time datetime="${escape(a.at)}">${escape(new Date(a.at).toLocaleTimeString())}</time>${escape(a.message)}</li>`).join("") || "<li>No execution activity yet.</li>";
  clock();
}

function clock() {
  if (!state) return;
  const seconds = Math.floor((state.timer.elapsed + (state.timer.startedAt ? Date.now() - state.timer.startedAt : 0)) / 1000);
  $("#clock").textContent = `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
  $("#clock-toggle").textContent = state.timer.startedAt ? "Pause" : "Start";
}

async function navigate(index) {
  if (index < 0 || index >= catalog.sections.length) return;
  if (await action("navigate", { section: index })) {
    $("#stage").focus({ preventScroll: true });
    $("#stage").scrollIntoView({ block: "start", behavior: "instant" });
    announce(`Step ${state.section + 1}: ${catalog.sections[state.section].title}`);
  }
}

function enlarge(img) {
  const dialog = $("#image-dialog");
  const enlarged = document.createElement("img");
  enlarged.src = img.src;
  enlarged.alt = img.alt;
  $("#image-content").replaceChildren(enlarged);
  $("#image-title").textContent = img.alt || "Course screenshot";
  dialog.showModal();
}

document.addEventListener("click", async (event) => {
  const button = event.target.closest("button");
  if (button?.dataset.section !== undefined) await navigate(Number(button.dataset.section));
  if (button?.dataset.tab) { tab = button.dataset.tab; renderContent(); }
  if (button?.dataset.launch) {
    if (await action("request_session", { labId: button.dataset.launch })) {
      announce("Lab request queued. Creation will be confirmed in the session handoff.");
    }
  }
  if (button?.dataset.source) {
    const index = catalog.sections.findIndex((s) => s.chapter === chapter().id && s.anchor === button.dataset.source);
    tab = "instructor";
    await navigate(index);
    renderContent();
  }
  if (button?.dataset.review) {
    if (await action("review_lab", { requestId: button.dataset.review })) announce("Observed evidence signed off.");
  }
  if (button?.dataset.evidence) { tab = "evidence"; renderContent(); $("#content").scrollIntoView({ block: "start" }); }
  if (button?.classList.contains("copy-button") && button.closest("pre")) {
    try {
      await navigator.clipboard.writeText(button.closest("pre").querySelector("code").textContent);
      announce("Snippet copied.");
    } catch { error("Clipboard access was blocked. Select and copy the visible snippet."); }
  }
  const image = event.target.closest(".reader img[src]");
  if (image) enlarge(image);
});
document.addEventListener("change", async (event) => {
  if (event.target.id === "read-step") {
    const succeeded = await action("mark_read", { section: state.section, read: event.target.checked });
    if (!succeeded) event.target.checked = state.read.includes(state.section);
  }
});
document.addEventListener("keydown", async (event) => {
  if (event.target.matches(".reader img") && ["Enter", " "].includes(event.key)) {
    event.preventDefault(); enlarge(event.target); return;
  }
  if (event.target.getAttribute("role") === "tab" && ["ArrowLeft", "ArrowRight"].includes(event.key)) {
    event.preventDefault();
    const tabs = $$(".tabs [role=tab]");
    const index = tabs.indexOf(event.target);
    const next = tabs[(index + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length];
    tab = next.dataset.tab; renderContent(); next.focus(); return;
  }
  if (event.target.closest("input,textarea,select,[contenteditable],button,a,summary") || event.ctrlKey || event.metaKey || event.altKey || !state || $("#image-dialog").open) return;
  if (["ArrowRight", "ArrowLeft"].includes(event.key)) {
    event.preventDefault();
    await navigate(state.section + (event.key === "ArrowRight" ? 1 : -1));
  }
});
$("#search").addEventListener("input", () => { search = $("#search").value; agenda(); });
$("#notes").addEventListener("input", () => { notesDirty = true; $("#notes-status").textContent = "Unsaved draft"; });
$("#save-notes").addEventListener("click", async () => {
  if (await action("save_notes", { chapter: notesChapter, note: $("#notes").value, baseNote: notesBaseline }, notesRevision)) {
    notesDirty = false; notesRevision = state.revision; $("#notes-status").textContent = "Saved";
    notesBaseline = state.notes[notesChapter] ?? "";
    $("#note-conflict").hidden = true;
    $("#save-notes").textContent = "Save notes";
    if (notesChapter !== chapter().id) { notesChapter = null; update(state); }
  } else {
    try {
      const response = await fetch("state");
      if (!response.ok) throw new Error("Current saved notes could not be read.");
      update(await response.json());
      notesRevision = state.revision;
      notesBaseline = state.notes[notesChapter] ?? "";
      $("#saved-note").textContent = state.notes[notesChapter] || "(No saved note)";
      $("#note-conflict").hidden = false;
      $("#note-conflict").open = true;
      $("#save-notes").textContent = "Save reconciled notes";
      $("#notes-status").textContent = "Draft kept. Compare with the saved note before saving again.";
    } catch (failure) { error(failure.message); }
  }
});
$("#previous").addEventListener("click", () => navigate(state.section - 1));
$("#next").addEventListener("click", () => navigate(state.section + 1));
$("#inspect").addEventListener("click", () => action("inspect_sessions"));
$("#clock-toggle").addEventListener("click", () => action("timer", { operation: state.timer.startedAt ? "pause" : "start" }));
$("#clock-reset").addEventListener("click", () => action("timer", { operation: "reset" }));
$("#presenter").addEventListener("click", () => {
  const active = document.body.classList.toggle("presenting");
  $("#presenter").setAttribute("aria-pressed", String(active));
  $("#presenter").textContent = active ? "Exit presenter view" : "Presenter view";
});
$("#close-image").addEventListener("click", () => $("#image-dialog").close());
$("#image-dialog").addEventListener("close", () => { $("#image-content").replaceChildren(); });

async function initialize() {
  try {
    const response = await fetch("bootstrap");
    if (!response.ok) throw new Error("The workshop could not load.");
    const data = await response.json();
    catalog = data.catalog;
    update(data.state);
    $("#loading").hidden = true;
    $("#workspace").hidden = false;
    const events = new EventSource("events");
    events.onopen = () => { $("#connection").textContent = "Live local sync"; $("#connection").classList.add("ready"); };
    events.onmessage = (event) => update(JSON.parse(event.data));
    events.onerror = () => { $("#connection").textContent = "Reconnecting · state preserved"; $("#connection").classList.remove("ready"); };
    window.addEventListener("pagehide", () => events.close(), { once: true });
    setInterval(clock, 1000);
  } catch (failure) {
    $("#loading").hidden = true;
    error(`${failure.message} Reopen the canvas to reconnect; saved run state is retained.`);
  }
}
initialize();
