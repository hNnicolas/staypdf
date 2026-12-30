export type PictureFormat = 'jpg' | 'png' | 'webp';

export const PICTURE_TYPES: Record<PictureFormat, string> = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};
/** Visually lossless. Ignored by PNG, which loses nothing. */
export const PICTURE_QUALITY = 0.92;

export interface OutputFile {
  name: string;
  bytes: Uint8Array;
}

export function withExtension(name: string, extension: string): string {
  return `${name.replace(/\.[^.]*$/, '') || 'image'}.${extension}`;
}

/** Two photos called `photo.jpg` and `photo.png` must not replace each other in the archive. */
export function uniqueNames(names: string[]): string[] {
  const used = new Set<string>();
  return names.map((name) => {
    const dot = name.lastIndexOf('.');
    let free = name;
    for (let n = 2; used.has(free.toLowerCase()); n++) free = `${name.slice(0, dot)}-${n}${name.slice(dot)}`;
    used.add(free.toLowerCase());
    return free;
  });
}
