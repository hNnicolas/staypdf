use heifer::{Options, decode_srgb_rgba8};
use wasm_bindgen::prelude::*;

/// 8192 x 16384: above, the memory of a browser tab runs out.
const MAX_PIXELS: u64 = 1 << 27;

#[wasm_bindgen]
pub struct Photo {
    #[wasm_bindgen(readonly)]
    pub width: u32,
    #[wasm_bindgen(readonly)]
    pub height: u32,
    rgba: Vec<u8>,
}

#[wasm_bindgen]
impl Photo {
    /// Hands the pixels over: a second call gives nothing.
    pub fn take(&mut self) -> Vec<u8> {
        std::mem::take(&mut self.rgba)
    }
}

/// The main picture, upright and in sRGB.
#[wasm_bindgen]
pub fn decode(bytes: &[u8]) -> Result<Photo, JsError> {
    let options = Options::new()
        .with_max_threads(1)
        .with_max_pixels(MAX_PIXELS)
        .with_fallback_to_coded_color(true);
    let image = decode_srgb_rgba8(bytes, &options)?;
    Ok(Photo { width: image.width, height: image.height, rgba: image.data })
}
