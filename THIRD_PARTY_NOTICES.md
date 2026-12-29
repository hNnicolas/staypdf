# Third-party notices

StayPDF is MIT licensed (see `LICENSE`). It includes or depends on:

| Component                                                        | License           | Use                                                                                                                                 |
| ---------------------------------------------------------------- | ----------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| PDF Edit engine by Makio (`engine/`)                             | MIT OR Apache-2.0 | Text correction in the original font. Changes listed in `engine/MODIFICATIONS.md`; its own notices in `engine/THIRD_PARTY_NOTICES`. |
| hayro (vendored in `engine/vendor/hayro`)                        | MIT OR Apache-2.0 | PDF rendering inside the engine                                                                                                     |
| @cantoo/pdf-lib                                                  | MIT               | Writing PDFs, encryption                                                                                                            |
| pdf.js (pdfjs-dist)                                              | Apache-2.0        | Displaying PDFs; its CMaps and standard fonts are served from this site                                                             |
| React, React DOM                                                 | MIT               | Interface                                                                                                                           |
| Schibsted Grotesk, Caveat (Fontsource)                           | SIL OFL 1.1       | Interface and typed signature fonts, served from this site                                                                          |
| Tauri, @tauri-apps/api, tauri-plugin-dialog, tauri-plugin-opener | MIT OR Apache-2.0 | Mac app only (`desktop/`): window, save dialog, opening allowlisted links. Their Rust dependencies are checked by `cargo deny`.     |

Development tools (Vite, TypeScript, ESLint, Prettier, Vitest, Playwright, axe-core under MPL-2.0,
binaryen) are not shipped to users.

The PDF Edit name, icon, texts and images belong to Makio and are not used by StayPDF.
