/** Saves bytes as a file on the device. Nothing is uploaded: the link points to memory. */
export type DownloadResult = 'saved' | 'cancelled' | 'started';

export async function download(bytes: Uint8Array, name: string, type = 'application/pdf'): Promise<DownloadResult> {
  if (__DESKTOP__) {
    const { saveWithDialog } = await import('../desktop');
    return saveWithDialog(bytes, name);
  }
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.rel = 'noopener';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return 'started';
}

export function outputName(input: string, suffix: string): string {
  const base = input.replace(/\.pdf$/i, '') || 'document';
  return `${base}-${suffix}.pdf`;
}

export async function readFile(file: File): Promise<Uint8Array> {
  return new Uint8Array(await file.arrayBuffer());
}
