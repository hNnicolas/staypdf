# Third-party notices

StayPDF is under MIT or Apache-2.0 (`LICENSE-MIT`, `LICENSE-APACHE`). It includes the following
components. Their own licences apply to them.

## Shipped to users

| Component                                                                                 | Licence           | Use                                                                                                                                                                                                                                                                                               |
| ----------------------------------------------------------------------------------------- | ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Text engine (`engine/`)                                                                   | MIT OR Apache-2.0 | Text corrections and Word documents. Our changes: `engine/MODIFICATIONS.md`. Its licences are next to it, and its notices, which cover pdf2docx, the Independent JPEG Group and others: `engine/THIRD_PARTY_NOTICES`.                                                                             |
| hayro (`engine/vendor/hayro`)                                                             | MIT OR Apache-2.0 | Page images inside the engine. Includes CMap resources by Adobe and substitute fonts by Foxit (BSD-3-Clause).                                                                                                                                                                                     |
| [heifer](https://github.com/HarpeLm/Heifer), copyright 2026 heifer contributors           | MIT OR Apache-2.0 | HEIC photos, in browsers that cannot read them.                                                                                                                                                                                                                                                   |
| [office2pdf](https://github.com/developer0hye/office2pdf)                                 | Apache-2.0        | Word, Excel and PowerPoint to PDF (`engine/office`).                                                                                                                                                                                                                                              |
| [Typst](https://github.com/typst/typst)                                                   | Apache-2.0        | Page layout inside office2pdf. Its assets (`engine/vendor/typst-assets`) are used without their text fonts and HTML descriptions. Its `NOTICE` has the licences of the rest: Foxit fonts (BSD-3-Clause), ICC profiles (CC0-1.0), and names and spacing tables from W3C and WHATWG specifications. |
| Carlito, Arimo, Tinos, Cousine, Caladea, Noto Sans JP, KR and SC (Expo Google Fonts)      | OFL-1.1           | Fonts of the converted documents. The packages are MIT.                                                                                                                                                                                                                                           |
| [marked](https://github.com/markedjs/marked)                                              | MIT               | Reading Markdown files.                                                                                                                                                                                                                                                                           |
| [node-forge](https://github.com/digitalbazaar/forge), copyright 2010 Digital Bazaar, Inc. | BSD-3-Clause      | Opening certificate files. Also offered under the GPL-2.0, which is not the choice made here.                                                                                                                                                                                                     |
| [pdf.js](https://github.com/mozilla/pdf.js) (pdfjs-dist)                                  | Apache-2.0        | Page display. Its character maps (Adobe, BSD-3-Clause), Foxit fonts (BSD-3-Clause), Liberation fonts (OFL-1.1) and decoders are served with their licence files.                                                                                                                                  |
| [@cantoo/pdf-lib](https://github.com/cantoo-scribe/pdf-lib)                               | MIT               | Writing PDFs. Uses culori, html-entities, node-html-better-parser (MIT) and tslib (0BSD).                                                                                                                                                                                                         |
| [@cantoo/fontkit](https://github.com/cantoo-scribe/fontkit)                               | MIT               | Adding fonts to filled forms. Uses brotli, base64-js, dfa, restructure and fflate (MIT).                                                                                                                                                                                                          |
| [fflate](https://github.com/101arrowz/fflate)                                             | MIT               | Archives of several pictures, and compression inside pdf-lib.                                                                                                                                                                                                                                     |
| [@neslinesli93/qpdf-wasm](https://github.com/neslinesli93/qpdf-wasm)                      | ISC               | WebAssembly build of qpdf.                                                                                                                                                                                                                                                                        |
| [qpdf](https://github.com/qpdf/qpdf), by Jay Berkenbilt                                   | Apache-2.0        | Decryption and lossless compression.                                                                                                                                                                                                                                                              |
| zlib, by Jean-loup Gailly and Mark Adler, inside qpdf                                     | Zlib              | Compression.                                                                                                                                                                                                                                                                                      |
| libjpeg-turbo, inside qpdf                                                                | IJG, BSD-3-Clause | JPEG support. This software is based in part on the work of the Independent JPEG Group.                                                                                                                                                                                                           |
| [React](https://react.dev), React DOM, scheduler                                          | MIT               | Interface.                                                                                                                                                                                                                                                                                        |
| [Phosphor Icons](https://phosphoricons.com), copyright 2023 Phosphor Icons                | MIT               | Icons: only the outlines in use are copied.                                                                                                                                                                                                                                                       |
| [Octicons](https://github.com/primer/octicons), copyright GitHub Inc.                     | MIT               | The GitHub mark, a trademark of GitHub, used only to link to the source code.                                                                                                                                                                                                                     |
| Schibsted Grotesk, Caveat (Fontsource)                                                    | OFL-1.1           | Interface font, and handwriting font of typed signatures.                                                                                                                                                                                                                                         |

## Development only

Vite, TypeScript, ESLint, Prettier, Vitest, Playwright, axe-core (MPL-2.0) and binaryen are not shipped
to users. `pnpm check:licenses` checks the licence of every package.

## Licence text of node-forge

```text
New BSD License (3-clause)
Copyright (c) 2010, Digital Bazaar, Inc.
All rights reserved.

Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions are met:
    * Redistributions of source code must retain the above copyright
      notice, this list of conditions and the following disclaimer.
    * Redistributions in binary form must reproduce the above copyright
      notice, this list of conditions and the following disclaimer in the
      documentation and/or other materials provided with the distribution.
    * Neither the name of Digital Bazaar, Inc. nor the
      names of its contributors may be used to endorse or promote products
      derived from this software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND
ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED
WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
DISCLAIMED. IN NO EVENT SHALL DIGITAL BAZAAR BE LIABLE FOR ANY
DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES
(INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES;
LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND
ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
(INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS
SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.

Copyright (c) 2003-2005  Tom Wu
All Rights Reserved.

Permission is hereby granted, free of charge, to any person obtaining
a copy of this software and associated documentation files (the
"Software"), to deal in the Software without restriction, including
without limitation the rights to use, copy, modify, merge, publish,
distribute, sublicense, and/or sell copies of the Software, and to
permit persons to whom the Software is furnished to do so, subject to
the following conditions:

The above copyright notice and this permission notice shall be
included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS-IS" AND WITHOUT WARRANTY OF ANY KIND,
EXPRESS, IMPLIED OR OTHERWISE, INCLUDING WITHOUT LIMITATION, ANY
WARRANTY OF MERCHANTABILITY OR FITNESS FOR A PARTICULAR PURPOSE.

IN NO EVENT SHALL TOM WU BE LIABLE FOR ANY SPECIAL, INCIDENTAL,
INDIRECT OR CONSEQUENTIAL DAMAGES OF ANY KIND, OR ANY DAMAGES WHATSOEVER
RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER OR NOT ADVISED OF
THE POSSIBILITY OF DAMAGE, AND ON ANY THEORY OF LIABILITY, ARISING OUT
OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.

In addition, the following condition applies:

All redistributions must retain an intact copy of this copyright notice
and disclaimer.

```
