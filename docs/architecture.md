# Architecture

StayPDF is a static site. There is no backend: everything below runs in the browser.

```
src/
  entry-client.tsx     starts the page and the service worker
  entry-server.tsx     renders each page to HTML during the build
  App.tsx              current page, current file, warning before losing work
  config/site.ts       address, publisher, host: everything that identifies this site
  i18n/                one JSON file per language
  pages/               home, choice of a tool, start of a tool, information pages
  features/<tool>/     one screen per tool, downloaded when it is opened
  features/flow/       what tools share: opening a file, the result, errors
  components/          interface pieces without knowledge of a tool
  lib/pdf/, lib/scan/  the work on files; never imports React
  workers/             where that work runs
  engine/pkg/          the compiled Rust engine (generated)
engine/                its Rust sources
scripts/               build steps, checks, fixtures and images
```

## The path of a file

1. `FileDrop` reads the file and starts an `open` job. The job checks that it is a PDF, removes a
   known password, rebuilds a damaged index and counts the pages.
2. `App` keeps the result as a `PdfFile`, in memory only.
3. The tool shows the pages with pdf.js and collects what to do.
4. A job writes a new file. The original bytes are never changed.
5. `Result` offers the download. The new file can go through another tool.

## Workers

`runJob` in `lib/pdf/jobs.ts` starts one worker per job and ends it afterwards. Its memory is freed,
and cancelling or reaching the time limit really stops the work.

The Rust engine keeps a document open between two requests, so it has its own class (`Engine`) and
one worker per open document, ended when the screen closes. It is 6 MB (2.3 MB compressed) and only
downloaded by the two tools that need it: corrections and Word.

## Coordinates

On screen, positions are in points from the top left of the page as it is displayed. They become PDF
coordinates only through `viewport.convertToPdfPoint` of pdf.js, which handles rotation, crop boxes
and page units. `lib/pdf/geometry.ts` holds these conversions, and tests check them on rotated and
cropped pages.

The engine only reads upright text. `findSidewaysPages` turns the pages whose text is sideways before
opening them, and the saved file gets its rotations back.

## Removing text for good

The engine takes the old characters out of the page, then saves by adding to the file, which keeps the
previous version. The `rotate` job rewrites the whole file with only the objects still in use. Tests
search the produced file for the old text, compressed streams included.

## Signing with a certificate

`lib/certificate` opens a `.p12` file or makes a certificate, and builds the CMS signature from a small DER writer.
`lib/pdf/seal.ts` adds the signature field at the end of the file with room for the signature, then signs every byte
around that room. The key exists only in the worker of the job. Tests ask OpenSSL for certificates and Poppler
(`pdfsig`) whether the result is valid.

## Scanning

`lib/scan` finds a light sheet on a darker background, straightens it from its four corners and
whitens the paper by comparing each pixel with the paper around it. When no paper is recognised, the
whole picture is kept as a photo: same colours, up to 4096 pixels. Both are proposals that the person
adjusts. Phones and tablets use their own camera through a file field; computers use
a live view.

## Build

`pnpm build` checks the configuration, copies the data files of pdf.js, builds the site, renders every
page to HTML and writes the sitemap and the service worker (`scripts/prerender.ts`). The service
worker stores pages and shared files at the first visit, and each tool the first time it is used.

## Security

- A PDF is untrusted: its scripts are never run, and its text is only shown as text.
- The Content Security Policy is in every page, so it also protects copies on other hosts.
  `vercel.json` sends it as a header too, with those that a page cannot set itself.
- Pages contain no inline script or style, so the policy allows none.
