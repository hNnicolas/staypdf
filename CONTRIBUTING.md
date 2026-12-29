# Contributing to StayPDF

Thank you for helping. StayPDF is for people who know nothing about PDFs, on any phone or computer,
anywhere. A student in Lagos with an old Android phone matters as much as an office worker in Paris.

## Rules that do not bend

- **No file leaves the device.** No backend, no API, no analytics, no CDN, no remote font. The CSP
  keeps `connect-src 'self'`, and the end-to-end tests fail if a request goes anywhere else.
- **Free without tricks.** No account, no watermark, no artificial limit, no ads.
- **Never lie to the user.** A placed signature is an image, not a qualified electronic signature.
  Covered text can still be recovered. If an operation loses something (bookmarks, form fields,
  certified signature), the interface says so before doing it.
- **"Black out" and "Fix text" really remove the old content.** Any change to that code needs a
  test that searches the produced file for the removed text, decompressed streams included.
- **Never bypass an unknown password.** We only remove a protection whose password is given.
- **Licenses.** The project is MIT. Dependencies must be MIT, BSD, ISC, Apache-2.0 or MPL-2.0
  (OFL for fonts). No GPL or AGPL (this rules out MuPDF.js and Ghostscript). Check before adding.
- **Third-party engine.** `engine/` is third-party code (MIT or Apache-2.0): keep its license
  files, copyright and notices, and list changes in `engine/MODIFICATIONS.md`. Its original name,
  icon, texts and images are reserved.
- **Accessible.** WCAG 2.2 AA: keyboard, screen readers, contrast, 44 px targets,
  `prefers-reduced-motion`. axe runs in the end-to-end tests.

## Architecture

```
src/
  App.tsx            home, routing by path (/edit/, /fr/edit/…), file hand-over between tools
  i18n.ts            typed catalogs in src/locales/*.json (English is the source)
  components/        shared interface pieces
  lib/               PDF work: never imports React; takes Uint8Array, returns new ones
  engine/            Web Worker and typed client for the Rust engine (pkg/ is generated)
  tools/             one screen per tool, loaded on demand
engine/              Rust text correction engine (from PDF Edit) and its tests
tests/unit           Vitest (Node), tests/e2e Playwright, tests/fixtures synthetic PDFs
```

- Screen positions are in points, origin at the top left of the page as displayed. Conversion to
  PDF space always goes through pdf.js `viewport.convertToPdfPoint`, which handles rotation and
  cropping.
- Removing a page or content builds a new document: an in-place deletion leaves the old content in
  the file.
- The result of a tool can always be reopened in another tool.

## Conventions

- Everything in the repository is in English. Interface text: short sentences, simple verbs, no
  jargon. An error message says what to do.
- Conventional Commits, small and focused.
- No `any`, no swallowed error without a comment explaining why.
- Keep the look: squared paper, blue-violet ink, red margin, yellow highlighter. No purple
  gradients, no emoji as icons.
- Never use a real personal document in tests. `npm run fixtures` rebuilds the synthetic ones.

## Before opening a pull request

```bash
npm run lint && npm run typecheck && npm test && npm run build && npm run test:e2e
cd engine && cargo test --workspace && cargo clippy --workspace
```
