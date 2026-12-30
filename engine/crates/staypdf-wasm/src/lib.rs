//! Narrow browser API of the PDF engine: open, view, preview and save corrections, convert to Word.
//! Errors are stable codes; the interface translates them.

use std::sync::{Arc, Mutex};

use p2d_engine::{EditablePdf, LineEdit, convert_pdf_never_fail, inspect_pdf_bytes, open_for_editing, save_line_edits};
use p2d_ir::{OutputFormat, Params, Preset, Profile, RgbaColor};
use p2d_layout::exact::EditableLine;
use p2d_pdf::edit::EditError;
use p2d_pdf::{HayroBackend, OpenError, PdfBackend};
use serde::Serialize;
use serde_json::json;
use wasm_bindgen::prelude::*;

static SESSION: Mutex<Option<EditablePdf>> = Mutex::new(None);

#[derive(Serialize)]
struct PageView<'a> {
    width_pt: f32,
    height_pt: f32,
    lines: Vec<LineView<'a>>,
}

#[derive(Serialize)]
struct LineView<'a> {
    #[serde(flatten)]
    line: &'a EditableLine,
    background: RgbaColor,
    run_fonts: Vec<Option<usize>>,
}

#[derive(Serialize)]
struct FontView<'a> {
    family: &'a str,
    bold: bool,
    italic: bool,
    size_adjust_pct: f32,
}

fn code(e: &EditError) -> &'static str {
    match e {
        EditError::Corrupt(_) => "corrupt",
        EditError::Encrypted => "encrypted",
        EditError::PageOutOfRange(_) => "page_out_of_range",
    }
}

fn err(code: &str) -> JsValue {
    JsValue::from_str(code)
}

fn view(pdf: &EditablePdf) -> serde_json::Value {
    let pages: Vec<PageView<'_>> = pdf
        .doc
        .pages
        .iter()
        .zip(&pdf.pages)
        .enumerate()
        .map(|(i, (page, lines))| PageView {
            width_pt: page.width_pt,
            height_pt: page.height_pt,
            lines: lines
                .iter()
                .enumerate()
                .map(|(k, line)| LineView {
                    line,
                    background: pdf.backgrounds.get(i).and_then(|b| b.get(k)).copied().unwrap_or(RgbaColor::WHITE),
                    run_fonts: line.runs.iter().map(|r| pdf.run_font(i, r)).collect(),
                })
                .collect(),
        })
        .collect();
    let fonts: Vec<FontView<'_>> = pdf
        .fonts
        .iter()
        .map(|f| FontView {
            family: &f.family,
            bold: f.bold,
            italic: f.italic,
            size_adjust_pct: 100.0 / f.size_scale.max(0.05),
        })
        .collect();
    json!({ "ok": true, "pages": pages, "fonts": fonts })
}

fn with_session<T>(f: impl FnOnce(&EditablePdf) -> Result<T, JsValue>) -> Result<T, JsValue> {
    let guard = SESSION.lock().map_err(|_| err("busy"))?;
    f(guard.as_ref().ok_or_else(|| err("no_document"))?)
}

fn parse_edits(edits_json: &str) -> Result<Vec<LineEdit>, JsValue> {
    serde_json::from_str(edits_json).map_err(|_| err("bad_request"))
}

/// Opens a PDF (already decrypted by the caller) and returns its editable lines as JSON.
#[wasm_bindgen]
pub fn open(pdf_bytes: &[u8]) -> String {
    let pdf = match open_for_editing(pdf_bytes, None) {
        Ok(pdf) => pdf,
        Err(OpenError::NeedsPassword | OpenError::BadPassword) => return json!({ "ok": false, "code": "encrypted" }).to_string(),
        Err(OpenError::Corrupt(_)) => return json!({ "ok": false, "code": "corrupt" }).to_string(),
        Err(OpenError::Unsupported(_)) => return json!({ "ok": false, "code": "unsupported" }).to_string(),
    };
    if let Err(e) = save_line_edits(&pdf, &[]) {
        return json!({ "ok": false, "code": code(&e) }).to_string();
    }
    let out = view(&pdf).to_string();
    if let Ok(mut guard) = SESSION.lock() {
        *guard = Some(pdf);
    }
    out
}

/// The embedded font `index` as an OpenType file the browser can load, if it can be rebuilt.
#[wasm_bindgen]
pub fn font_bytes(index: usize) -> Option<Vec<u8>> {
    with_session(|pdf| Ok(pdf.fonts.get(index).and_then(|f| f.web_font()))).ok().flatten()
}

/// Renders a page with `edits_json` applied, to PNG, exactly as it will be saved.
#[wasm_bindgen]
pub fn preview(page_index: usize, edits_json: &str, dpi: f32) -> Result<Vec<u8>, JsValue> {
    let edits = parse_edits(edits_json)?;
    let bytes: Arc<[u8]> = with_session(|pdf| {
        if edits.is_empty() {
            Ok(pdf.pdf_bytes.clone())
        } else {
            save_line_edits(pdf, &edits).map(|s| Arc::from(s.pdf)).map_err(|e| err(code(&e)))
        }
    })?;
    HayroBackend::new()
        .render_page_png(bytes, None, page_index, dpi.clamp(36.0, 220.0))
        .map_err(|_| err("render_failed"))
}

/// Writes `edits_json` and returns `{ lines, reach }` as JSON followed by the PDF: the first four
/// bytes give the length of the JSON (little endian).
#[wasm_bindgen]
pub fn save(edits_json: &str) -> Result<Vec<u8>, JsValue> {
    let edits = parse_edits(edits_json)?;
    let saved = with_session(|pdf| save_line_edits(pdf, &edits).map_err(|e| err(code(&e))))?;
    Ok(framed(&json!({ "lines": saved.lines, "reach": saved.reach }), &saved.pdf))
}

/// Converts a PDF (already decrypted by the caller) to `.docx`. `layout` is `"exact"` (text boxes at
/// their place) or `"flow"` (plain paragraphs). Same framing as `save`: length, `{ words, pages }`, file.
#[wasm_bindgen]
pub fn convert(pdf_bytes: &[u8], layout: &str) -> Result<Vec<u8>, JsValue> {
    let info = inspect_pdf_bytes(pdf_bytes, None);
    if info.needs_password {
        return Err(err("encrypted"));
    }
    // The converter always returns a file, even for unreadable input: refuse that case here.
    if info.is_corrupt || info.page_count == 0 {
        return Err(err("corrupt"));
    }
    let params = Params {
        profile: Profile::Word,
        preset: if layout == "exact" { Preset::Exact } else { Preset::Editable },
        format: OutputFormat::Docx,
        ..Default::default()
    };
    let (docx, _, report) = convert_pdf_never_fail(pdf_bytes, None, &params).map_err(|_| err("corrupt"))?;
    Ok(framed(&json!({ "words": report.total_words, "pages": report.page_count }), &docx))
}

fn framed(header: &serde_json::Value, body: &[u8]) -> Vec<u8> {
    let header = header.to_string().into_bytes();
    let mut out = Vec::with_capacity(4 + header.len() + body.len());
    out.extend_from_slice(&(header.len() as u32).to_le_bytes());
    out.extend_from_slice(&header);
    out.extend_from_slice(body);
    out
}

/// Forgets the open document.
#[wasm_bindgen]
pub fn close() {
    if let Ok(mut guard) = SESSION.lock() {
        *guard = None;
    }
}
