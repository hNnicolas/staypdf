export interface Ink {
  png: Uint8Array;
  /** Width over height. */
  ratio: number;
  url: string;
}

export const INK = '#1f2a7a';
const TEXT = '#1c1e2b';

function newCanvas(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('no_canvas');
  return { canvas, context };
}

async function toInk(canvas: HTMLCanvasElement): Promise<Ink> {
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('no_png');
  return {
    png: new Uint8Array(await blob.arrayBuffer()),
    ratio: canvas.width / canvas.height,
    url: URL.createObjectURL(blob),
  };
}

/** Cuts the empty margins. Null when nothing is drawn. */
export async function trimInk(canvas: HTMLCanvasElement): Promise<Ink | null> {
  const { width, height } = canvas;
  const pixels = canvas.getContext('2d')?.getImageData(0, 0, width, height).data;
  if (!pixels) return null;
  let [left, top, right, bottom] = [width, height, -1, -1];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if ((pixels[(y * width + x) * 4 + 3] ?? 0) <= 8) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  if (right < 0) return null;
  const pad = 6;
  left = Math.max(0, left - pad);
  top = Math.max(0, top - pad);
  const w = Math.min(width, right + pad + 1) - left;
  const h = Math.min(height, bottom + pad + 1) - top;
  const out = newCanvas(w, h);
  out.context.drawImage(canvas, left, top, w, h, 0, 0, w, h);
  return toInk(out.canvas);
}

/** The name in handwriting, as large as the area allows. */
export async function drawName(canvas: HTMLCanvasElement, name: string): Promise<Ink | null> {
  await document.fonts.load('96px Caveat', name);
  const context = canvas.getContext('2d');
  if (!context) return null;
  context.clearRect(0, 0, canvas.width, canvas.height);
  let size = 130;
  do {
    context.font = `${size}px Caveat, cursive`;
    size -= 6;
  } while (size > 30 && context.measureText(name).width > canvas.width - 40);
  context.fillStyle = INK;
  context.textBaseline = 'middle';
  context.fillText(name, 20, canvas.height / 2);
  return trimInk(canvas);
}

/** A date or a short text. Drawn at 4 times its size so it prints sharp. */
export async function drawText(text: string): Promise<Ink> {
  const font = "56px 'Schibsted Grotesk', system-ui, sans-serif";
  await document.fonts.load(font, text);
  const probe = newCanvas(1, 1).context;
  probe.font = font;
  const { canvas, context } = newCanvas(probe.measureText(text).width + 8, 76);
  context.font = font;
  context.fillStyle = TEXT;
  context.textBaseline = 'middle';
  context.fillText(text, 4, canvas.height / 2);
  return toInk(canvas);
}

/** Turns light paper transparent: the darker a pixel, the more opaque. */
function removePaper(context: CanvasRenderingContext2D, width: number, height: number) {
  const image = context.getImageData(0, 0, width, height);
  const { data } = image;
  for (let i = 0; i < data.length; i += 4) {
    const light = 0.299 * (data[i] ?? 0) + 0.587 * (data[i + 1] ?? 0) + 0.114 * (data[i + 2] ?? 0);
    const keep = Math.min(1, Math.max(0, (205 - light) / 70));
    data[i + 3] = (data[i + 3] ?? 255) * keep;
  }
  context.putImageData(image, 0, 0);
}

export async function readPicture(file: Blob, transparent: boolean): Promise<Ink | null> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height));
  const { canvas, context } = newCanvas(bitmap.width * scale, bitmap.height * scale);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  if (transparent) removePaper(context, canvas.width, canvas.height);
  return trimInk(canvas);
}

/* Remembering a signature is a choice made on this device; it is never on by default. */
const STORAGE_KEY = 'staypdf-signature';

export function rememberInk(ink: Ink | null): boolean {
  try {
    if (!ink) localStorage.removeItem(STORAGE_KEY);
    else
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ ratio: ink.ratio, png: btoa(String.fromCodePoint(...ink.png)) }),
      );
    return true;
  } catch {
    // Storage is full or blocked: the signature still works for this document.
    return false;
  }
}

export function rememberedInk(): Ink | null {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as { ratio: number; png: string } | null;
    if (!saved) return null;
    const png = Uint8Array.from(atob(saved.png), (c) => c.charCodeAt(0));
    return { png, ratio: saved.ratio, url: URL.createObjectURL(new Blob([png], { type: 'image/png' })) };
  } catch {
    // Blocked or damaged storage is the same as no signature.
    return null;
  }
}
