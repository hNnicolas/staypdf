# Changelog

This file follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org).

## [1.2.0] - 2026-12-31

### Added

- In Sign, a digital signature with your own certificate (`.p12` or `.pfx`), or with one made on the spot. Signatures already in the file stay valid if nothing is drawn on it.
- In Sign, help to know when a drawn signature is enough, and where to get a certified one.

## [1.1.1] - 2026-12-31

### Fixed

- Saving every tool ended with an error message for people who already knew the site, and always in Firefox.

## [1.1.0] - 2026-12-30

### Added

- Join several PDFs, then move, turn, remove or keep pages.
- Fill in the forms of a PDF, in any of the languages of the site.
- Save every tool on the device with one button, to use them all without internet.

## [1.0.0] - 2026-12-30

### Added

- Convert Word, Excel, PowerPoint, text, Markdown, HTML and CSV files to PDF.
- Get the text of a PDF, to copy it or save it as a `.txt` file.
- Convert pictures, HEIC photos included, to PDF, JPG, PNG or WebP, and the pages of a PDF to pictures.
- Spanish, Portuguese (Brazil), German, Russian, Chinese (simplified), Japanese and Korean.
- Convert to Word, with the same look or with text that is easier to rewrite.
- Crop the pages, with the mouse, a finger, the keyboard or margins in millimetres.
- Scan a paper with the camera of a phone, a tablet or a computer: the paper is found, straightened
  and whitened, and several pages make one PDF. An ordinary photo keeps its colours and its details.
- Sign with an imported picture, a date or a short text, on every page, and remember the signature on
  the device if asked.
- A guided path: choose the file, choose what to do, do it, download.
- Compare a corrected page with the original, and zoom.
- Dark colours, chosen by the system or by hand.
- Questions, privacy, legal notice and "page not found" pages.
- A button to download the whole project from GitHub.

### Changed

- New design and new icon.
- Compression now also handles scans stored without loss, and tells when keeping the original is best.
- Pages with sideways text can be corrected.
- Damaged files are repaired when possible.
- Addresses start with the language: `/en/sign/`, `/fr/sign/`. The old ones redirect.
- The licence is now MIT or Apache-2.0, as you prefer.

### Removed

- Merge, organize, black out and password tools, and the Mac app. Their code remains in
  the history of the repository.
