# Interactive workshop guide

This folder is a self-contained GitHub Pages website for learners and instructors.
The generated HTML includes the complete workshop and repository Markdown references;
the chapter READMEs remain the source of truth.

## Publish on GitHub Pages

Commit the contents of this folder. In the repository's **Settings → Pages**, choose
**Deploy from a branch**, select the branch containing the website (normally `main`),
and select **/docs**. Save the setting. No Jekyll theme, backend, or CDN is required.
`.nojekyll` tells Pages to serve the generated files directly.

This change prepares the website; it does not enable Pages or change repository settings.
The deployed URL is shown by GitHub after publishing. All site links are relative, so
the guide works under a repository project path or a custom domain.

## Build and preview

Use Node.js 24.15.0 or later. From the repository root:

```bash
cd docs
npm ci
npm run build
npm test
npm run serve
```

Open `http://127.0.0.1:4173`. Open the site through HTTP, not `file://`, because search
and instructor sections load local JSON files.

After changing any course Markdown or screenshots, rebuild and commit the updated
HTML, JSON, and `media/` files with the source changes. The build also updates the
source inventory in `assets/manifest.json`.

For browser checks:

```bash
npx playwright install chromium
npm run test:browser
```

## What is included

- Full chapter reader, original prompts, diagrams, screenshots, assignments, and fallbacks.
- GitHub Primer dark tokens, repository-style navigation, responsive layout, and print styling.
- Full-text search, resource filtering, snippet copying, and screenshot enlargement.
- Local chapter progress and task checkboxes; reset requires confirmation.
- Instructor sections with chapter/section selectors, keyboard navigation, notes, and an elapsed timer.
- A kickoff PowerPoint on the Overview and Instructor pages and in the Workshop Guide canvas. Download it, then open it in PowerPoint to present.
- An analysis of the workshop flow, dependencies, training scenarios, optional paths, and evidence gates.

Progress stays in the current browser. It does not synchronize, report grades, run
commands, connect to GitHub, or prove validation passed. Instructor position is stored
separately. If storage is blocked, the guide reports it and still works for the visit.

## Maintenance

`src/workshop.mjs` defines chapter summaries and grounded facilitation notes.
`src/workshop-flow.md` explains the workshop analysis. `scripts/build.mjs` converts
canonical Markdown to local HTML and rewrites chapter links and image paths.
`src/site.css` and `src/site.js` are copied into `assets/` when building.

Generated pages need no JavaScript for reading. Search, progress, image dialogs, and
instructor controls are progressive enhancements. There are no analytics, account
connections, external fonts, or runtime CDN requests.
