# Workshop guide design

## Scope and visual authority

This describes the built `/docs` website, not the Book App sample. The explicit
visual authority is GitHub Primer dark and github.com repository/documentation UI.
The guide is a reading surface with an operational instructor view.

## Visual system

`src/site.css` contains the source tokens:

| Role | Token | Value |
|---|---|---|
| Default canvas | `--bgColor-default` | `#0d1117` |
| Muted surface | `--bgColor-muted` | `#151b23` |
| Inset header | `--bgColor-inset` | `#010409` |
| Default foreground | `--fgColor-default` | `#f0f6fc` |
| Muted foreground | `--fgColor-muted` | `#9198a1` |
| Accent links and focus | `--fgColor-accent` | `#4493f8` |
| Success | `--fgColor-success` | `#3fb950` |
| Primary action | `--button-primary-bgColor-rest` | `#238636` |
| Default border | `--borderColor-default` | `#3d444d` |

Use system sans-serif text and monospace only for code, chapter identifiers, and
time. Bordered repository rows, six-pixel control corners, small status labels,
an UnderlineNav-style tab bar, and blue links establish the interface grammar.
Inline reading links remain underlined; focus outlines remain visible.

## Composition

The desktop header identifies the course repository and gives search and source
access. View tabs sit above a chapter sidebar, the main content, and a chapter
table of contents when space permits.

The overview pairs the course purpose with a real app screenshot, followed by
the ordered learning-path table and prerequisite/sample/evidence references.
Reader pages present an outcome, complete Markdown, completion control, and
previous/next navigation.

Instructor mode presents chapter and section selectors, the current content,
optional teaching notes, an elapsed timer, and previous/next controls. Its notes
are suggestions, never fabricated evidence.

## Responsive and interaction rules

Below 760px, the chapter tree becomes a collapsible navigation block, page columns
stack, and controls wrap. The chapter reader remains normal document scrolling.
Instructor navigation scrolls the new section title into view on mobile.

Search uses a native dialog with focus protection and Escape dismissal. Images
open in a separate labeled enlargement dialog. Snippet copy does not run commands.
Progress reset requires confirmation and changes only local learning state.

Respect reduced-motion preferences. Print styling removes navigation chrome and
uses a light paper background. Core content remains readable without JavaScript.
