import wasmUrl from '../../engine/heic/staypdf_heic_bg.wasm?url';

const BRANDS = ['heic', 'heix', 'heim', 'heis', 'hevc', 'hevx', 'mif1', 'msf1'];

/** Read from the content: many systems give HEIC files no type. */
export function isHeic(start: Uint8Array): boolean {
  const text = String.fromCharCode(...start.subarray(4, 12));
  return text.startsWith('ftyp') && BRANDS.includes(text.slice(4));
}

async function decodeHeic(picture: Blob): Promise<ImageBitmap> {
  const { default: init, decode } = await import('../../engine/heic/staypdf_heic.js');
  await init({ module_or_path: wasmUrl });
  const photo = decode(new Uint8Array(await picture.arrayBuffer()));
  const pixels = new Uint8ClampedArray(photo.take().buffer as ArrayBuffer);
  return createImageBitmap(new ImageData(pixels, photo.width, photo.height));
}

/** Opens a picture with the browser, or with our own reader for the HEIC photos it does not know. */
export async function openPicture(picture: Blob): Promise<{ bitmap: ImageBitmap; decoded: boolean }> {
  try {
    return { bitmap: await createImageBitmap(picture), decoded: false };
  } catch (problem) {
    if (!isHeic(new Uint8Array(await picture.slice(0, 12).arrayBuffer()))) throw problem;
    return { bitmap: await decodeHeic(picture), decoded: true };
  }
}
