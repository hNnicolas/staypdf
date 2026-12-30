# Third-party notices

StayPDF is under MIT or Apache-2.0 (`LICENSE-MIT`, `LICENSE-APACHE`). It includes the following
components. Their own licences apply to them.

## Shipped to users

| Component                                                                       | Licence           | Use                                                                                                                                                                                                                   |
| ------------------------------------------------------------------------------- | ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Text engine (`engine/`)                                                         | MIT OR Apache-2.0 | Text corrections and Word documents. Our changes: `engine/MODIFICATIONS.md`. Its licences are next to it, and its notices, which cover pdf2docx, the Independent JPEG Group and others: `engine/THIRD_PARTY_NOTICES`. |
| hayro (`engine/vendor/hayro`)                                                   | MIT OR Apache-2.0 | Page images inside the engine. Includes CMap resources by Adobe and substitute fonts by Foxit (BSD-3-Clause).                                                                                                         |
| [heifer](https://github.com/HarpeLm/Heifer), copyright 2026 heifer contributors | MIT OR Apache-2.0 | HEIC photos, in browsers that cannot read them.                                                                                                                                                                       |
| [pdf.js](https://github.com/mozilla/pdf.js) (pdfjs-dist)                        | Apache-2.0        | Page display. Its character maps (Adobe, BSD-3-Clause), Foxit fonts (BSD-3-Clause), Liberation fonts (OFL-1.1) and decoders are served with their licence files.                                                      |
| [@cantoo/pdf-lib](https://github.com/cantoo-scribe/pdf-lib)                     | MIT               | Writing PDFs. Uses culori, html-entities, node-html-better-parser (MIT) and tslib (0BSD).                                                                                                                             |
| [fflate](https://github.com/101arrowz/fflate)                                   | MIT               | Archives of several pictures, and compression inside pdf-lib.                                                                                                                                                         |
| [@neslinesli93/qpdf-wasm](https://github.com/neslinesli93/qpdf-wasm)            | ISC               | WebAssembly build of qpdf.                                                                                                                                                                                            |
| [qpdf](https://github.com/qpdf/qpdf), by Jay Berkenbilt                         | Apache-2.0        | Decryption and lossless compression.                                                                                                                                                                                  |
| zlib, by Jean-loup Gailly and Mark Adler, inside qpdf                           | Zlib              | Compression.                                                                                                                                                                                                          |
| libjpeg-turbo, inside qpdf                                                      | IJG, BSD-3-Clause | JPEG support. This software is based in part on the work of the Independent JPEG Group.                                                                                                                               |
| [React](https://react.dev), React DOM, scheduler                                | MIT               | Interface.                                                                                                                                                                                                            |
| [Phosphor Icons](https://phosphoricons.com), copyright 2023 Phosphor Icons      | MIT               | Icons: only the outlines in use are copied.                                                                                                                                                                           |
| [Octicons](https://github.com/primer/octicons), copyright GitHub Inc.           | MIT               | The GitHub mark, a trademark of GitHub, used only to link to the source code.                                                                                                                                         |
| Schibsted Grotesk, Caveat (Fontsource)                                          | OFL-1.1           | Interface font, and handwriting font of typed signatures.                                                                                                                                                             |

## Development only

Vite, TypeScript, ESLint, Prettier, Vitest, Playwright, axe-core (MPL-2.0) and binaryen are not shipped
to users. `pnpm check:licenses` checks the licence of every package.
