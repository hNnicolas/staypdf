# Decisions

**Vite, not a server framework.** The site has no server code. Pages are rendered once during the
build, and any static host can serve them.

**Several PDF libraries.** Each does one thing well: pdf.js displays, pdf-lib writes, qpdf decrypts and
compresses without loss, the Rust engine corrects text and writes Word files. A single library doing
all of it, such as MuPDF, is under the AGPL, which this project does not accept.

**One worker per job.** It costs a few milliseconds to start, and in exchange memory is always freed
and "Cancel" always works.

**Photos become JPEG, drawings do not.** Compression re-encodes pictures that look like photos.
Screenshots and drawings with few colours stay lossless. Formats that browsers cannot decode, such as
CMYK, are left alone and reported.

**Word with the same look by default.** Text boxes keep the page as it was, and the number of pages.
Plain paragraphs are easier to rewrite but can double the number of pages, so they are a choice.

**No font download.** The engine could fetch a missing font from a font service. That would tell a
third party which font a document uses, so StayPDF uses a similar font and says so.

**The scan has no character recognition.** Good recognition needs large files per language. Rather than
a poor result, the interface says that the text cannot be selected.

**A removed page leaves the file.** Links, bookmarks, form fields and the reading structure can all keep a
page alive inside a PDF after it is taken out of the list. They are cut first, then everything that nothing
leads to is dropped. The tests look for the removed words in the raw file.

**Saving every tool is a choice.** Together they take about 74 MB on the device, much less over the network:
too much to impose on a visitor who came to sign one page. So each tool is stored when it is used, and a button
on the home page stores the rest. After an update, people who used it get the new files by themselves.

**The signature is never called official.** It is a picture, without proof of identity. The Sign tool says when that
is not enough and links to a service for the language of the page. Nothing is sent to it from here.

**A filled form stays a form.** The answers can be changed later, so nothing is flattened. The usual PDF fonts
only know Western letters: for the others, a font that has them is added to the file. Scripts found in a form
are never run, so totals are not calculated.

**Cropping sets the visible area.** It is reversible and never damages a page. As the hidden part stays
in the file, the interface says not to use it for private information.

**Phones use their own camera app.** It focuses better and gives sharper pictures than a video image
in a page.

**Pictures are converted by the browser.** It already reads and writes JPG, PNG and WebP. Only
HEIC needs a decoder outside Safari: heifer, in Rust, under MIT or Apache-2.0 (the usual ones are under
the LGPL). It weighs 314 kB and is downloaded with the first HEIC photo. HEVC, the format inside HEIC, is
covered by patents in some countries, whatever the licence of the decoder. Pictures are drawn again from their pixels, which also leaves out the place and the date.

**Documents become PDF in the browser too.** The usual converters run LibreOffice on a server, or as a
download of more than 100 MB. office2pdf, in Rust, reads Word, Excel and PowerPoint and lays the pages
out with Typst, all under permissive licences. It is large, so it is downloaded with the first document
only, then kept. The result is faithful for letters, tables and slides, less so for charts and heavy
layouts, and the interface asks to look through it. Text and CSV files are turned into a small Word or
Excel file first, so there is a single path to test.

**Web pages keep their text, not their design.** Drawing a page as a browser does would need its styles,
its scripts and everything it links to. The file is read without running or fetching anything, and its
headings, lists, tables and embedded pictures become a simple document. Markdown takes the same path.

**Fonts of the same width.** Carlito, Arimo, Tinos, Cousine and Caladea stand in for Calibri, Arial,
Times New Roman, Courier New and Cambria. Only the families a document names are downloaded, and the
Chinese, Japanese and Korean ones only when it contains such letters.

**One archive for several files.** Browsers block or repeat questions about multiple downloads.
