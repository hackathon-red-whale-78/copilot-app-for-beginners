(() => {
  "use strict";
  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];
  const storageKey = "copilot-workshop-progress-v1";
  const positionKey = "copilot-workshop-instructor-v1";
  const state = { chapters: [], tasks: {} };
  let storageAvailable = true;
  let toastTimer;
  function notify(message) {
    const toast = $(".toast");
    toast.textContent = message;
    toast.classList.add("visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("visible"), 5000);
  }
  function readStorage(key) {
    try { return localStorage.getItem(key); }
    catch (error) {
      storageAvailable = false;
      notify("Browser storage is unavailable. Progress works for this visit but cannot be saved.");
      return null;
    }
  }
  function writeStorage(key, value) {
    try { localStorage.setItem(key, value); }
    catch (error) {
      storageAvailable = false;
      notify("Progress could not be saved. Check browser storage settings; this visit still works.");
    }
  }
  function restore() {
    const saved = readStorage(storageKey);
    if (!saved) return;
    try {
      const parsed = JSON.parse(saved);
      if (!Array.isArray(parsed.chapters) || !parsed.tasks || typeof parsed.tasks !== "object" || Array.isArray(parsed.tasks)) throw new Error("Invalid progress");
      state.chapters = [...new Set(parsed.chapters.filter((id) => typeof id === "string" && /^0[0-7]$/.test(id)))];
      state.tasks = Object.fromEntries(Object.entries(parsed.tasks).filter(([key, value]) => typeof key === "string" && typeof value === "boolean"));
    } catch (error) {
      notify("Saved progress could not be read. Use Reset learning progress to clear it.");
    }
  }
  function paintProgress() {
    $$("[data-progress-label]").forEach((node) => { node.textContent = `${state.chapters.length} / 8`; });
    $$("[data-course-progress]").forEach((node) => { node.value = state.chapters.length; });
    $$("[data-progress-icon]").forEach((node) => {
      const done = state.chapters.includes(node.dataset.progressIcon);
      node.textContent = done ? "✓" : node.dataset.progressIcon;
      node.classList.toggle("done", done);
      node.setAttribute("aria-label", `${done ? "Completed" : "Chapter"} ${node.dataset.progressIcon}`);
    });
    $$("[data-complete-chapter]").forEach((button) => {
      const done = state.chapters.includes(button.dataset.completeChapter);
      button.textContent = done ? "Chapter complete · undo" : "Mark chapter complete";
      button.setAttribute("aria-pressed", String(done));
    });
    const resume = $("[data-resume]");
    if (resume) {
      const next = Array.from({ length: 8 }, (_, index) => `0${index}`).find((id) => !state.chapters.includes(id));
      resume.href = next ? `chapter-${next}.html` : "chapter-07.html#course-complete";
      resume.firstChild.textContent = !state.chapters.length ? "Start the workshop " : next ? `Continue · Chapter ${next} ` : "Revisit the completed workshop ";
    }
    if (!storageAvailable) $$(".sidebar-progress p").forEach((node) => { node.textContent = "Not saved: browser storage unavailable."; });
  }
  restore();
  paintProgress();
  $$("[data-complete-chapter]").forEach((button) => button.addEventListener("click", () => {
    const id = button.dataset.completeChapter;
    state.chapters = state.chapters.includes(id) ? state.chapters.filter((item) => item !== id) : [...state.chapters, id];
    writeStorage(storageKey, JSON.stringify(state));
    paintProgress();
  }));
  $$("[data-close-dialog]").forEach((button) => button.addEventListener("click", () => button.closest("dialog").close()));
  $$("dialog").forEach((dialog) => dialog.addEventListener("click", (event) => {
    if (event.target === dialog) {
      const rect = dialog.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
    }
  }));
  $("[data-reset-progress]").addEventListener("click", () => $(".reset-dialog").showModal());
  $("[data-confirm-reset]").addEventListener("click", () => {
    state.chapters = [];
    state.tasks = {};
    writeStorage(storageKey, JSON.stringify(state));
    paintProgress();
    $$(".task-label input").forEach((input) => { input.checked = false; });
    $(".reset-dialog").close();
    notify("Learning progress reset. Repository files and instructor position are unchanged.");
  });
  const mobileNav = $(".mobile-nav");
  const media = matchMedia("(max-width: 760px)");
  const adaptNav = () => { mobileNav.open = !media.matches; };
  adaptNav();
  media.addEventListener("change", adaptNav);

  function enhanceContent(scope, namespace) {
    $$(".copy-button", scope).forEach((button) => button.addEventListener("click", async () => {
      const text = button.closest("pre").querySelector("code").textContent;
      try {
        if (!navigator.clipboard) throw new Error("Clipboard unavailable");
        await navigator.clipboard.writeText(text);
        button.textContent = "Copied";
        notify("Snippet copied. Review it before running it in the app or Terminal.");
        setTimeout(() => { button.textContent = "Copy"; }, 2000);
      } catch (error) {
        notify("Copy is unavailable in this browser. Select the snippet and copy it manually.");
      }
    }));
    $$("img", scope).forEach((image) => {
      if (image.closest("a,button")) return;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "image-button";
      button.setAttribute("aria-label", `Enlarge image: ${image.alt || "course screenshot"}`);
      image.replaceWith(button);
      button.append(image);
      button.addEventListener("click", () => {
        const dialog = $(".image-dialog");
        $("img", dialog).src = image.src;
        $("img", dialog).alt = image.alt;
        $("#image-caption").textContent = image.alt;
        dialog.showModal();
      });
    });
    // Markdown task lists remain normal lists without JavaScript.
    $$("li", scope).forEach((item, index) => {
      const first = item.firstChild;
      if (!first || first.nodeType !== Node.TEXT_NODE) return;
      const match = first.textContent.match(/^\[([ xX])\]\s*/);
      if (!match) return;
      first.textContent = first.textContent.slice(match[0].length);
      const label = document.createElement("label");
      label.className = "task-label";
      const input = document.createElement("input");
      input.type = "checkbox";
      const key = `${namespace}:${index}`;
      input.checked = state.tasks[key] ?? match[1].toLowerCase() === "x";
      label.append(input);
      while (item.firstChild) label.append(item.firstChild);
      item.append(label);
      input.addEventListener("change", () => {
        state.tasks[key] = input.checked;
        writeStorage(storageKey, JSON.stringify(state));
      });
    });
  }
  const mainArticle = $("main > .markdown-body");
  if (mainArticle) enhanceContent(mainArticle, location.pathname);
  const tocLinks = $$(".toc a");
  if (tocLinks.length && "IntersectionObserver" in window) {
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) if (entry.isIntersecting) {
        tocLinks.forEach((link) => {
          if (link.hash === `#${entry.target.id}`) link.setAttribute("aria-current", "location");
          else link.removeAttribute("aria-current");
        });
      }
    }, { rootMargin: "0px 0px -65% 0px" });
    $$("main h2[id]").forEach((heading) => observer.observe(heading));
  }
  const safeText = (value) => String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
  async function loadJSON(file) {
    const response = await fetch(`assets/${file}`);
    if (!response.ok) throw new Error(`Unable to load ${file} (${response.status})`);
    return response.json();
  }
  let searchIndex;
  let searchLoading;
  const searchInput = $("#guide-search");
  const searchStatus = $("#search-status");
  function showResults() {
    const query = searchInput.value.trim().toLowerCase();
    const results = $("#search-results");
    results.replaceChildren();
    if (!searchIndex) return;
    if (!query) {
      searchStatus.textContent = "Search all chapters and repository references.";
      return;
    }
    const terms = query.split(/\s+/);
    const matched = searchIndex.filter((entry) => terms.every((term) => `${entry.title} ${entry.text}`.toLowerCase().includes(term)))
      .sort((a, b) => Number(b.title.toLowerCase().includes(query)) - Number(a.title.toLowerCase().includes(query)));
    searchStatus.textContent = matched.length ? `${matched.length} matching pages. Showing up to 20.` : "No matches. Try fewer words, a chapter title, or a command name.";
    for (const entry of matched.slice(0, 20)) {
      const index = entry.text.toLowerCase().indexOf(terms[0]);
      const snippet = entry.text.slice(Math.max(0, index - 70), Math.max(0, index - 70) + 230);
      const heading = entry.headings.find((item) => terms.some((term) => item.title.toLowerCase().includes(term)));
      const anchor = heading ? `#${heading.id}` : "";
      const a = document.createElement("a");
      a.className = "search-result";
      a.href = `${entry.url}${anchor}`;
      a.innerHTML = `<strong>${safeText(entry.title)}</strong><p>${safeText(snippet)}…</p>`;
      results.append(a);
    }
  }
  async function openSearch() {
    const dialog = $(".search-dialog");
    if (!dialog.open) dialog.showModal();
    searchInput.focus();
    if (searchIndex) return showResults();
    searchStatus.textContent = "Loading the search index…";
    try {
      searchLoading ||= loadJSON("search-index.json");
      searchIndex = await searchLoading;
      showResults();
    } catch (error) {
      searchLoading = undefined;
      searchStatus.textContent = "Search could not load. Check your connection and reopen search to retry. The chapter links still work.";
    }
  }
  $("[data-open-search]").addEventListener("click", openSearch);
  searchInput.addEventListener("input", showResults);
  const filter = $("#resource-filter");
  if (filter) {
    const update = () => {
      const query = filter.value.trim().toLowerCase();
      let count = 0;
      $$(".resource-group").forEach((group) => {
        let groupCount = 0;
        $$(".resource-row", group).forEach((row) => {
          row.hidden = !row.textContent.toLowerCase().includes(query);
          if (!row.hidden) { count++; groupCount++; }
        });
        group.hidden = groupCount === 0;
      });
      $("[data-resource-count]").textContent = `${count} resources`;
      $("[data-no-resources]").hidden = count !== 0;
    };
    filter.addEventListener("input", update);
    update();
  }
  let instructorMove;
  let instructorNotes;
  let instructorFullscreen;
  if (document.body.dataset.page === "instructor") {
    const presentation = $(".presentation");
    const chapterSelect = $("#chapter-select");
    const sectionSelect = $("#step-select");
    const prev = $("[data-prev-step]");
    const next = $("[data-next-step]");
    prev.disabled = next.disabled = true;
    let slides;
    let position = 0;
    const show = (focus = false) => {
      const slide = slides[position];
      chapterSelect.value = slide.chapter;
      sectionSelect.replaceChildren();
      slides.forEach((item, index) => {
        if (item.chapter !== slide.chapter) return;
        const option = document.createElement("option");
        option.value = index;
        option.textContent = item.title;
        option.selected = index === position;
        sectionSelect.append(option);
      });
      $("#slide-title").textContent = slide.title;
      $("#slide-content").innerHTML = slide.html;
      $("#slide-content").scrollTop = 0;
      enhanceContent($("#slide-content"), `instructor:${slide.chapter}:${slide.anchor}`);
      $("[data-slide-chapter]").textContent = `Chapter ${slide.chapter} · ${slide.chapterTitle}`;
      $("[data-slide-kind]").textContent = /exercise|assignment/i.test(slide.title) ? "Hands-on" : /troubleshoot/i.test(slide.title) ? "Recovery" : "Workshop section";
      $("[data-teach]").textContent = slide.teach;
      $("[data-checkpoint]").textContent = slide.checkpoint;
      $("[data-caution]").textContent = slide.caution;
      $("[data-reader-link]").href = `chapter-${slide.chapter}.html#${slide.anchor}`;
      $("[data-step-count]").textContent = `Section ${position + 1} of ${slides.length}`;
      const progress = $("[data-step-progress]");
      progress.max = slides.length;
      progress.value = position + 1;
      prev.disabled = position === 0;
      next.disabled = position === slides.length - 1;
      history.replaceState(null, "", `#${slide.chapter}/${slide.anchor}`);
      writeStorage(positionKey, String(position));
      if (focus) {
        $("#slide-title").focus({ preventScroll: true });
        if (media.matches) $("#slide-title").scrollIntoView({ block: "start" });
      }
    };
    instructorMove = (direction) => {
      if (!slides) return;
      position = Math.max(0, Math.min(slides.length - 1, position + direction));
      show(true);
    };
    instructorNotes = () => {
      const hidden = presentation.classList.toggle("notes-hidden");
      $("[data-toggle-notes]").setAttribute("aria-pressed", String(!hidden));
    };
    instructorFullscreen = async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else if ($(".layout").requestFullscreen) await $(".layout").requestFullscreen();
        else throw new Error("Fullscreen unavailable");
      } catch (error) { notify("Fullscreen is unavailable. Hide teaching notes or use your browser's fullscreen command."); }
    };
    prev.addEventListener("click", () => instructorMove(-1));
    next.addEventListener("click", () => instructorMove(1));
    $("[data-toggle-notes]").addEventListener("click", instructorNotes);
    $("[data-fullscreen]").addEventListener("click", instructorFullscreen);
    chapterSelect.addEventListener("change", () => {
      if (!slides) return;
      position = slides.findIndex((slide) => slide.chapter === chapterSelect.value);
      show(true);
    });
    sectionSelect.addEventListener("change", () => { position = Number(sectionSelect.value); show(true); });
    loadJSON("instructor.json").then((data) => {
      if (!Array.isArray(data) || !data.length) throw new Error("No instructor sections");
      slides = data;
      const [chapter, anchor] = location.hash.slice(1).split("/");
      const linked = slides.findIndex((slide) => slide.chapter === chapter && (!anchor || slide.anchor === anchor));
      const saved = Number(readStorage(positionKey));
      position = linked >= 0 ? linked : Number.isInteger(saved) && saved >= 0 && saved < slides.length ? saved : 0;
      presentation.setAttribute("aria-busy", "false");
      show();
    }).catch((error) => {
      presentation.setAttribute("aria-busy", "false");
      $("#slide-title").textContent = "Instructor sections could not load";
      $("#slide-content").textContent = "Check your connection and reload this page, or use Open chapter reader. The complete chapter content remains available.";
    });
    let running = false;
    let elapsed = 0;
    let started;
    function paintTime() {
      const seconds = Math.floor((elapsed + (running ? Date.now() - started : 0)) / 1000);
      $("[data-timer]").textContent = `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
    }
    $("[data-timer-toggle]").addEventListener("click", (event) => {
      if (running) elapsed += Date.now() - started;
      else started = Date.now();
      running = !running;
      event.target.textContent = running ? "Pause timer" : "Start timer";
      paintTime();
    });
    $("[data-timer-reset]").addEventListener("click", () => { elapsed = 0; started = Date.now(); paintTime(); });
    setInterval(paintTime, 1000);
  }
  document.addEventListener("keydown", (event) => {
    if (event.target.closest("input,textarea,select,[contenteditable]") || event.ctrlKey || event.metaKey || $("dialog[open]")) return;
    if (event.key === "/") { event.preventDefault(); openSearch(); }
    if (instructorMove) {
      if (event.key === "ArrowRight") { event.preventDefault(); instructorMove(1); }
      if (event.key === "ArrowLeft") { event.preventDefault(); instructorMove(-1); }
      if (event.key.toLowerCase() === "n") instructorNotes();
      if (event.key.toLowerCase() === "f") instructorFullscreen();
    }
  });
  window.addEventListener("storage", (event) => {
    if (event.key !== storageKey) return;
    state.chapters = [];
    state.tasks = {};
    restore();
    paintProgress();
    $$(".task-label input").forEach((input) => {
      const label = input.closest("li");
      const all = $$("li", label.closest(".markdown-body"));
      const namespace = location.pathname;
      if (document.body.dataset.page !== "instructor") input.checked = state.tasks[`${namespace}:${all.indexOf(label)}`] ?? false;
    });
  });
})();
