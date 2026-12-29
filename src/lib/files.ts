export const DOCX_TYPE = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

/** Saves bytes as a file on the device. Nothing is sent: the link points to memory. */
export function download(bytes: Uint8Array, name: string, type: string): void {
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

/** `contrat.pdf` and `signe` give `contrat-signe.pdf`. */
export function outputName(input: string, suffix: string, extension = 'pdf'): string {
  const base = input.replace(/\.pdf$/i, '') || 'document';
  return `${base}${suffix && `-${suffix}`}.${extension}`;
}
