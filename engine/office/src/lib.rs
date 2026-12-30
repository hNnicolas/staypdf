use js_sys::{Array, Uint8Array};
use office2pdf::config::{ConvertOptions, Format, XlsxUiScript};
use wasm_bindgen::prelude::*;

/// `format` is `docx`, `xlsx` or `pptx`. `fonts` are the bytes of TrueType files.
#[wasm_bindgen]
pub fn to_pdf(bytes: &[u8], format: &str, fonts: Array) -> Result<Vec<u8>, JsError> {
    let format = Format::from_extension(format).ok_or_else(|| JsError::new("unknown format"))?;
    let options = ConvertOptions {
        font_bytes: fonts.iter().map(|font| Uint8Array::new(&font).to_vec()).collect(),
        // Its default is a Korean Excel.
        xlsx_ui_script: XlsxUiScript::Latin,
        ..Default::default()
    };
    Ok(office2pdf::convert_bytes(bytes, format, &options)?.pdf)
}
