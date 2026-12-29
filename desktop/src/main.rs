#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::fs;
use tauri::ipc::{InvokeBody, Request};
use tauri::{AppHandle, Url, WebviewUrl, WebviewWindowBuilder};
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_opener::OpenerExt;

/// The only pages the app may hand to the default browser.
const EXTERNAL: &[&str] = &["https://github.com/hNnicolas/staypdf", "https://staypdf.vercel.app"];

fn percent_decode(input: &str) -> String {
    let bytes = input.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'%' && i + 2 < bytes.len() {
            let hex = std::str::from_utf8(&bytes[i + 1..i + 3]).unwrap_or("");
            if let Ok(byte) = u8::from_str_radix(hex, 16) {
                out.push(byte);
                i += 3;
                continue;
            }
        }
        out.push(bytes[i]);
        i += 1;
    }
    String::from_utf8_lossy(&out).into_owned()
}

fn file_name(request: &Request<'_>) -> String {
    let raw = request
        .headers()
        .get("x-file-name")
        .and_then(|value| value.to_str().ok())
        .map(percent_decode)
        .unwrap_or_default();
    let name = raw.rsplit(['/', '\\']).next().unwrap_or("").trim();
    if name.is_empty() { "document.pdf".into() } else { name.into() }
}

/// Asks where to save, then writes the bytes the page sent as a raw IPC body.
#[tauri::command]
async fn save_file(app: AppHandle, request: Request<'_>) -> Result<bool, String> {
    let InvokeBody::Raw(bytes) = request.body() else {
        return Err("expected raw bytes".into());
    };
    let Some(path) = app
        .dialog()
        .file()
        .set_file_name(file_name(&request))
        .add_filter("PDF", &["pdf"])
        .blocking_save_file()
    else {
        return Ok(false);
    };
    let path = path.into_path().map_err(|e| e.to_string())?;
    fs::write(path, bytes).map_err(|e| e.to_string())?;
    Ok(true)
}

fn allowed_external(url: &str) -> bool {
    EXTERNAL
        .iter()
        .any(|prefix| url == *prefix || url.starts_with(&format!("{prefix}/")))
}

#[tauri::command]
fn open_link(app: AppHandle, url: String) -> Result<(), String> {
    if !allowed_external(&url) {
        return Err("link not allowed".into());
    }
    app.opener().open_url(url, None::<&str>).map_err(|e| e.to_string())
}

fn is_local(url: &Url) -> bool {
    matches!(url.scheme(), "tauri" | "asset")
        || (url.scheme() == "http" && url.host_str() == Some("tauri.localhost"))
        || (cfg!(debug_assertions) && url.host_str() == Some("localhost"))
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![save_file, open_link])
        .setup(|app| {
            WebviewWindowBuilder::new(app, "main", WebviewUrl::App("index.html".into()))
                .title("StayPDF")
                .inner_size(1200.0, 820.0)
                .min_inner_size(380.0, 560.0)
                .disable_drag_drop_handler()
                // Nothing loads in the window but the app itself.
                .on_navigation(|url| is_local(url))
                .build()?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("StayPDF failed to start");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn decodes_file_names() {
        assert_eq!(percent_decode("facture%20%C3%A9t%C3%A9.pdf"), "facture été.pdf");
        assert_eq!(percent_decode("100%"), "100%");
    }

    #[test]
    fn only_allowlisted_links_open() {
        assert!(allowed_external("https://github.com/hNnicolas/staypdf/blob/main/LICENSE"));
        assert!(!allowed_external("https://github.com/hNnicolas/staypdf.evil.com"));
        assert!(!allowed_external("https://example.com"));
    }
}
