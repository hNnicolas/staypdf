<div align="center">

<img src="desktop/icons/128x128@2x.png" width="112" height="112" alt="" />

# StayPDF

**Your PDFs stay with you.**

A free, open source PDF editor that runs entirely on your device.<br />
Fix a word in its original font, sign, compress, merge, and more. Nothing is ever uploaded.

[**Open StayPDF**](https://staypdf.vercel.app) · [**Download for Mac**](https://github.com/hNnicolas/staypdf/releases/latest/download/StayPDF.dmg) · [Report a problem](https://github.com/hNnicolas/staypdf/issues)

[![CI](https://github.com/hNnicolas/staypdf/actions/workflows/ci.yml/badge.svg)](https://github.com/hNnicolas/staypdf/actions/workflows/ci.yml)
[![Latest release](https://img.shields.io/github/v/release/hNnicolas/staypdf?label=release)](https://github.com/hNnicolas/staypdf/releases/latest)
[![License: MIT](https://img.shields.io/badge/license-MIT-26307f)](LICENSE)

</div>

![The StayPDF home page: the list of tools on squared paper](docs/home.jpg)

## Why StayPDF

Most online PDF tools upload your file to a server. Invoices, contracts and IDs end up on someone
else's computer. StayPDF has no server to send them to: every tool runs in your browser, or in the
Mac app with no network at all.

|                    |                                                                                                                       |
| ------------------ | --------------------------------------------------------------------------------------------------------------------- |
| **Private**        | No upload, no account, no tracking, no cookies. A strict Content Security Policy and tests block any outside request. |
| **Free, no catch** | No watermark, no page limit, no ads, no premium plan.                                                                 |
| **Honest**         | If something cannot be done cleanly, StayPDF says so before you save.                                                 |
| **Accessible**     | Every tool works with the keyboard and a screen reader, and follows WCAG 2.2 AA.                                      |
| **Works offline**  | In the browser after a one-time download (about 11 MB), or in the Mac app.                                            |
| **8 languages**    | English, Français, Español, Deutsch, Português (Brasil), 日本語, 简体中文, 한국어.                                    |

## Tools

| Tool               | What it does                                                                                                                                                   |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Fix text**       | Click a line, type, and the new text uses the PDF's own embedded font, in the same place. The old text is removed from the file, not hidden under a white box. |
| **Sign**           | Draw or type your signature, then place it with the mouse, a finger or the keyboard.                                                                           |
| **Compress**       | Re-encodes the photos and keeps the text sharp.                                                                                                                |
| **Merge**          | Joins several PDFs in the order you choose.                                                                                                                    |
| **Organize pages** | Moves, rotates and removes pages. Removed pages are really gone.                                                                                               |
| **Black out**      | Pages with a box become images, so the hidden text cannot be copied back.                                                                                      |
| **Password**       | Adds AES-256 protection, or removes a password you know. StayPDF never tries to bypass an unknown password.                                                    |

![Fixing an amount on an invoice: the corrected line is highlighted in the text list beside the page](docs/edit.jpg)

### Limits we tell you about

- A placed signature is a picture, not a certified electronic signature.
- If the original font lacks a character you type, StayPDF names the character and uses a close
  match.
- If an operation drops bookmarks, form fields or a certified signature, the interface warns you
  first.

## Use it without internet

<img src="docs/mobile-ja.jpg" width="260" align="right" alt="StayPDF in Japanese on a phone" />

**In the browser:** on the home page, choose "Make every tool work offline". The service worker
caches only StayPDF's own files; your documents never go through it. You can also install StayPDF
from the address bar (Chrome, Edge) or with File, then Add to Dock (Safari).

**On a Mac:** download [`StayPDF.dmg`](https://github.com/hNnicolas/staypdf/releases/latest/download/StayPDF.dmg).
It works on Apple silicon and Intel Macs with macOS 11 or later. It is the same app, packaged with
[Tauri](https://tauri.app):

- the window can only show the app itself;
- it opens just two kinds of links, in your browser: this repository and the website.

> [!NOTE]
> The Mac app is not signed by Apple yet. The first time you open it, macOS blocks it: open
> **System Settings → Privacy & Security** and click **Open Anyway**.

<br clear="right" />

## Development

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # unit tests, including the WebAssembly engine
npm run test:e2e   # Playwright: Chromium, Firefox, WebKit and mobile, with axe accessibility checks
npm run build      # static site in dist/
npm run desktop -- --target universal-apple-darwin   # Mac app (needs Rust)
```

The compiled engine is committed in `src/engine/pkg`. Rebuilding it needs Rust with the
`wasm32-unknown-unknown` target and `wasm-bindgen-cli` 0.2.129: `npm run engine`.

**Stack:**

- React 19, TypeScript and Vite.
- `@cantoo/pdf-lib` writes PDFs and pdf.js displays them.
- A Rust engine compiled to WebAssembly corrects text. It runs in a Web Worker and loads only when
  you open that tool.

**Contributing:** read [CONTRIBUTING.md](CONTRIBUTING.md) for the rules,
[TRANSLATING.md](TRANSLATING.md) to help with a language, [ROADMAP.md](ROADMAP.md) for what comes
next, and [SECURITY.md](SECURITY.md) to report a vulnerability.

## Author

Made by **Nicolas Huang** ([@hNnicolas](https://github.com/hNnicolas)).

## Credits and license

[MIT](LICENSE). The text correction engine is based on
[PDF Edit](https://github.com/Makio64/pdf-edit) by Makio (MIT or Apache-2.0). Our changes are listed
in [`engine/MODIFICATIONS.md`](engine/MODIFICATIONS.md), and every dependency is credited in
[`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).
