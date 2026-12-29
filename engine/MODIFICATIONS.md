# Changes made to the PDF Edit engine

The crates in `engine/crates/p2d-*` and `engine/vendor/hayro` come from
[PDF Edit](https://github.com/Makio64/pdf-edit) by Makio, at commit
`0dffe66521947f4585941bc75ca28fed42281383`, under `MIT OR Apache-2.0`
(`engine/LICENSE-MIT`, `engine/LICENSE-APACHE`, `engine/THIRD_PARTY_NOTICES`).
Only the engine is reused: no name, icon, text or image of PDF Edit.

StayPDF changes, under the same licenses:

1. **Old text is removed, not hidden** (`crates/p2d-pdf/src/edit/content.rs`). The original
   engine drew the replaced glyphs in the invisible text mode (`3 Tr`), so the old words could
   still be copied or extracted. Their character codes are now taken out of the content stream and
   replaced by a `TJ` displacement computed from the font's own widths (`/Widths`, `/W` + `/DW` for
   `Identity-H` CID fonts, Type 3 `/FontMatrix`, built-in Helvetica and Courier metrics), so every
   other glyph stays in place. When a width cannot be known exactly, the operator is left alone and
   the line is reported as covered instead of silently kept.
2. **Operators glued together** (`/F1 12 Tf[<..>]TJ`, written by LibreOffice): a rewritten
   operator is now always preceded by a space so it never merges with the previous token.
3. **Per-line outcome** (`crates/p2d-pdf/src/edit/mod.rs`, `crates/p2d-engine/src/lib.rs`):
   saving reports, for each edited line, whether its old text was covered and which characters
   were missing from the PDF's own fonts, so the interface can warn before saving.
4. **New tests**: neighbours do not move after a removal, glued operators, unknown widths reported.
5. **`crates/staypdf-wasm`** replaces `p2d-wasm`: a narrow API (`open`, `font_bytes`, `preview`,
   `save`, `convert`, `close`) with error codes instead of French messages. `convert` returns the
   Word document with its number of words and pages, so the interface can tell when a PDF is a scan. The `p2d-cli` and `p2d-wasm`
   crates, the Mac app, the browser extension and the website are not included.

The incremental update the engine writes still keeps the previous version of changed objects;
StayPDF rewrites the whole file without unreachable objects afterwards (`rotateAndClean` in `src/lib/pdf/document.ts`).
