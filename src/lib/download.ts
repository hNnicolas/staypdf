/** Saves bytes as a file on the device. Nothing is uploaded: the link points to memory. */
export function download(bytes: Uint8Array, name: string, type = 'application/pdf'): void {
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.rel = 'noopener';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function outputName(input: string, suffix: string): string {
  const base = input.replace(/\.pdf$/i, '') || 'document';
  return `${base}-${suffix}.pdf`;
}

export async function readFile(file: File): Promise<Uint8Array> {
  return new Uint8Array(await file.arrayBuffer());
}
