<div align="center">

<img src="public/favicon.svg" width="96" height="96" alt="" />

# StayPDF

**Simple PDF tools that keep your files on your device.**

Correct a few words, sign, compress, crop, scan a paper with your camera, and convert PDF, Word, Excel, PowerPoint and pictures.<br />
Free, open source, in your browser. Nothing is uploaded.

[**Open StayPDF**](https://staypdf.vercel.app) · [**Download the project**](https://github.com/hNnicolas/staypdf/archive/refs/heads/main.zip) · [Report a problem](https://github.com/hNnicolas/staypdf/issues)

[![CI](https://github.com/hNnicolas/staypdf/actions/workflows/ci.yml/badge.svg)](https://github.com/hNnicolas/staypdf/actions/workflows/ci.yml)

</div>

![The StayPDF home page, with a button to choose a PDF and the tools](docs/home.jpg)

## What it does

| Tool                    | What you get                                                                                                                               |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| **Correct a few words** | Click a line and type it again, in the font of the document. The old text is removed from the file.                                        |
| **Sign**                | Draw, type or import your signature, add a date or a short text. Seal the file with your own certificate (`.p12`, `.pfx`) if you have one. |
| **Fill in a form**      | Type the answers, tick the boxes and see them on the page. The form can still be changed afterwards.                                       |
| **Merge and organize**  | Join PDFs, then move, turn, remove or keep pages. A removed page really leaves the file.                                                   |
| **Make lighter**        | Three levels. Photos and scans shrink, the text stays selectable, and you see the real sizes.                                              |
| **Convert to Word**     | A `.docx` file, either with the same look or with text that is easier to rewrite.                                                          |
| **Convert to pictures** | Each page as a JPG, PNG or WebP, for a screen or for printing.                                                                             |
| **Get the text**        | The words of a PDF, to copy or to save as `.txt`.                                                                                          |
| **Crop the pages**      | Drag the frame or type margins in millimetres.                                                                                             |
| **Convert to PDF**      | Word, Excel, PowerPoint, text, Markdown, HTML or CSV files to PDF.                                                                         |
| **Scan a paper**        | Take a photo with a phone, a tablet or a webcam. The paper is found, straightened and whitened. Several pages make one PDF.                |
| **Convert pictures**    | JPG, PNG, WebP or GIF to one PDF, or to JPG, PNG or WebP. The place and date stored in a photo are not copied.                             |

<img src="docs/scan.jpg" width="260" align="right" alt="Placing the four corners on a photographed paper, on a phone" />

It works on phones, tablets and computers, with a keyboard or a screen reader, in nine languages
(English, French, Spanish, Portuguese, German, Russian, Chinese, Japanese and Korean), and offline once a
tool has been used. One button saves every tool on the device.

### Limits

- Corrections are made line by line. A longer line does not push the rest of the page.
- A font embedded in a PDF often has only the characters it uses. Missing ones are written in a
  similar font, and you are told first.
- Scans have no text to correct: there is no character recognition.
- A drawn signature is a picture. With a certificate, the file also gets a digital signature (PAdES), without a
  trusted timestamp, and the recipient decides whether the certificate is recognised. It is never a qualified signature.
- Removing pages also removes the bookmarks, and the forms of added PDFs can no longer be filled in.
- Forms do not calculate totals by themselves, and the older XFA forms made only for Adobe Reader do not open.
- Cropping hides what is cut off, it does not erase it.
- WebP pictures can be written by most browsers, but not by all versions of Safari.
- Word documents need a second look: a PDF does not say what is a paragraph or a table.
- Documents converted to PDF use free fonts of the same width as those of Microsoft, so line and page
  breaks can move. Files older than Office 2007 (`.doc`, `.xls`, `.ppt`) and files with a password
  are refused, with an explanation. Thai, Arabic and other scripts without a font here are reported.
- From a web page or Markdown, the text, headings, lists, tables and pictures stored in the file are kept.
  The design is not, and pictures on the internet are not fetched.
- The text of a PDF comes line by line: columns and tables may need to be put back in order.
- Very large files are limited by the memory of the device.

<br clear="right" />

## How files stay private

There is no server. The browser opens the file, works on it in memory and saves the result. A
Content Security Policy only allows connections to the site itself, and every end-to-end test fails
if a request goes elsewhere, sends data or contains the name of a document.

## Run it

You need Node 22.18 or later and [pnpm](https://pnpm.io).

```bash
pnpm install
pnpm dev        # http://localhost:5173
pnpm build      # static site in dist/, for any web host
pnpm preview    # serves dist/ on http://localhost:4173
```

```bash
pnpm test       # unit tests (needs poppler, openssl and unzip)
pnpm test:e2e   # Chromium, Firefox, WebKit and a phone, on the built site
```

The text engine, the HEIC reader and the document converter are already compiled in `src/engine`. Rebuilding them with
`pnpm engine`, `pnpm heic` and `pnpm office` needs Rust, its `wasm32-unknown-unknown` target and `wasm-bindgen-cli`
0.2.129.

### Publish your own copy

Fill in [`src/config/site.ts`](src/config/site.ts) with your own address, name, contact and host.
Unknown values are written `[LIKE_THIS]`: they are visible on the pages, and `pnpm build:release`, or
a production build on Vercel, stops while one remains.

## How it is made

React, TypeScript and Vite produce one complete HTML page per address. PDFs are read and written in
Web Workers by [pdf.js](https://mozilla.github.io/pdf.js/),
[pdf-lib](https://github.com/cantoo-scribe/pdf-lib), [qpdf](https://qpdf.org) and a Rust engine.
See [the architecture](docs/architecture.md) and [the decisions behind it](docs/decisions.md).

## Help

Read [CONTRIBUTING.md](CONTRIBUTING.md) to change the code, [docs/translating.md](docs/translating.md)
to add a language, and [SECURITY.md](SECURITY.md) to report a vulnerability. Never attach a private
document to an issue.

Made by **Nicolas Huang** ([@hNnicolas](https://github.com/hNnicolas)).

## License

[MIT](LICENSE-MIT) or [Apache-2.0](LICENSE-APACHE), as you prefer.

Third-party components and their licences are listed in
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
