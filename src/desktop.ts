import { invoke } from '@tauri-apps/api/core';

export type SaveResult = 'saved' | 'cancelled';

/** Asks the native app where to write the file; the bytes go over IPC as a raw body. */
export async function saveWithDialog(bytes: Uint8Array, name: string): Promise<SaveResult> {
  const saved = await invoke<boolean>('save_file', bytes, { headers: { 'x-file-name': encodeURIComponent(name) } });
  return saved ? 'saved' : 'cancelled';
}

/** External links open in the default browser instead of replacing the app. */
export function routeExternalLinks(): void {
  document.addEventListener('click', (event) => {
    const link = (event.target as Element | null)?.closest?.('a[href]');
    if (!(link instanceof HTMLAnchorElement) || link.origin === location.origin) return;
    event.preventDefault();
    invoke('open_link', { url: link.href }).catch(() => {
      // The native side refuses links outside its allowlist; nothing else to do.
    });
  });
}
