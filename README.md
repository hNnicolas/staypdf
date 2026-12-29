# StayPDF

**Your PDFs stay with you.** A free, open source PDF editor that runs entirely in your browser.

Fix a word in its original font, sign, compress, merge, reorder pages, black out private details
and add or remove a password. Nothing is uploaded: there is no server, no account, no tracking.

## What makes it different

- **Fix text, keep the font.** Click a line, type, and the new text is set in the PDF's own
  embedded font, at the same place. The old text is removed from the file, not hidden under it.
  If the font lacks a letter you typed, StayPDF tells you before saving.
- **Black out for real.** Pages with a box become images: the hidden text cannot be copied back.
- **Honest limits.** A placed signature is a picture, not a certified electronic signature.
  If an operation drops bookmarks or form fields, the interface says so first.
- **Private by construction.** A strict Content Security Policy (`connect-src 'self'`) and tests
  that fail if any request leaves the site.

## Languages

English, French, Spanish, German, Brazilian Portuguese, Japanese, Simplified Chinese and Korean.
Each language has its own indexed pages (`/fr/`, `/ja/edit/`…). Some translations still await a
native speaker's review: see `TRANSLATING.md`.

## Without internet

- **In the browser:** the home page offers to prepare every tool for offline use (about 11 MB,
  once). Only StayPDF's own files are cached by the service worker; documents never are.
- **On a Mac:** `StayPDF.dmg` from the [latest release](https://github.com/hNnicolas/staypdf/releases/latest)
  is the same app packaged with [Tauri](https://tauri.app). It makes no network request: the window
  can only show the app itself, and the only links it opens (in your browser) are this repository
  and the website. It is not signed by Apple yet, so macOS asks for confirmation the first time.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # static site in dist/
npm test           # unit tests (Vitest), includes the WebAssembly engine
npm run test:e2e   # end-to-end tests (Playwright, Chromium, Firefox, WebKit, mobile)
npm run desktop -- --target universal-apple-darwin   # Mac app in desktop/target (needs Rust)
```

The compiled engine is committed in `src/engine/pkg`. To rebuild it you need Rust with the
`wasm32-unknown-unknown` target and `wasm-bindgen-cli` 0.2.129:

```bash
npm run engine
cd engine && cargo test --workspace
```

## How it is built

React 19 + TypeScript, Vite, `@cantoo/pdf-lib` for writing, pdf.js for display, and a Rust
engine compiled to WebAssembly for text correction, loaded only when you open that tool and run
in a Web Worker. See `CONTRIBUTING.md` for the rules and `ROADMAP.md` for what comes next.

## Credits and license

MIT. The text correction engine is based on [PDF Edit](https://github.com/Makio64/pdf-edit) by
Makio (MIT or Apache-2.0); see `engine/MODIFICATIONS.md` and `THIRD_PARTY_NOTICES.md`.
