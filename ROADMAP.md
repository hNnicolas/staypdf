# Roadmap to 1.0

## 0.1 — first public version

- [x] Fix text in the original font (Rust engine in WebAssembly, in a worker, loaded on demand)
- [x] Old text really removed (displacement instead of invisible text, file rewritten without orphans)
- [x] Warn before saving when a character is missing from the font or a line could only be covered
- [x] Sign (draw or type), compress photos, merge, organize, black out, add or remove a password
- [x] English and French, one indexable page per tool and language, sitemap, hreflang
- [x] Strict CSP, security headers on Vercel, offline shell
- [x] Lint, types, unit tests, end-to-end tests with axe on Chromium, Firefox, WebKit and mobile

## Next

- [ ] Engine: widths for more standard fonts (Times, Helvetica Bold…) so fewer lines fall back to covering
- [ ] Engine: trim unused code (Word/Pages writers, OCR) to shrink the WebAssembly file
- [ ] Engine: a longer line pushes the rest of the paragraph
- [ ] A font supplied by the person when the original lacks a letter
- [ ] Move compress and black out to a worker with cancel everywhere
- [ ] Fill existing form fields; multiple signatures and initials kept on the device on request
- [ ] Keep bookmarks when merging
- [ ] Spanish, German, Brazilian Portuguese, Japanese; right-to-left ready
- [ ] Text recognition for scans, languages downloaded on demand from our own domain
- [ ] Page numbers, watermark, crop, metadata removal
- [ ] Update prompt when a new version is ready; Lighthouse ≥ 95 on mobile
