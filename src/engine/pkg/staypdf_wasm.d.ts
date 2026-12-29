/* tslint:disable */
/* eslint-disable */

/**
 * Forgets the open document.
 */
export function close(): void;

/**
 * Converts a PDF (already decrypted by the caller) to `.docx`. `layout` is `"exact"` (text boxes at
 * their place) or `"flow"` (plain paragraphs). Same framing as `save`: length, `{ words, pages }`, file.
 */
export function convert(pdf_bytes: Uint8Array, layout: string): Uint8Array;

/**
 * The embedded font `index` as an OpenType file the browser can load, if it can be rebuilt.
 */
export function font_bytes(index: number): Uint8Array | undefined;

/**
 * Opens a PDF (already decrypted by the caller) and returns its editable lines as JSON.
 */
export function open(pdf_bytes: Uint8Array): string;

/**
 * Renders a page with `edits_json` applied, to PNG, exactly as it will be saved.
 */
export function preview(page_index: number, edits_json: string, dpi: number): Uint8Array;

/**
 * Writes `edits_json` and returns `{ lines, reach }` as JSON followed by the PDF: the first four
 * bytes give the length of the JSON (little endian).
 */
export function save(edits_json: string): Uint8Array;

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
    readonly memory: WebAssembly.Memory;
    readonly close: () => void;
    readonly convert: (a: number, b: number, c: number, d: number, e: number) => void;
    readonly font_bytes: (a: number, b: number) => void;
    readonly open: (a: number, b: number, c: number) => void;
    readonly preview: (a: number, b: number, c: number, d: number, e: number) => void;
    readonly save: (a: number, b: number, c: number) => void;
    readonly __wbindgen_add_to_stack_pointer: (a: number) => number;
    readonly __wbindgen_export: (a: number, b: number) => number;
    readonly __wbindgen_export2: (a: number, b: number, c: number, d: number) => number;
    readonly __wbindgen_export3: (a: number, b: number, c: number) => void;
}

export type SyncInitInput = BufferSource | WebAssembly.Module;

/**
 * Instantiates the given `module`, which can either be bytes or
 * a precompiled `WebAssembly.Module`.
 *
 * @param {{ module: SyncInitInput }} module - Passing `SyncInitInput` directly is deprecated.
 *
 * @returns {InitOutput}
 */
export function initSync(module: { module: SyncInitInput } | SyncInitInput): InitOutput;

/**
 * If `module_or_path` is {RequestInfo} or {URL}, makes a request and
 * for everything else, calls `WebAssembly.instantiate` directly.
 *
 * @param {{ module_or_path: InitInput | Promise<InitInput> }} module_or_path - Passing `InitInput` directly is deprecated.
 *
 * @returns {Promise<InitOutput>}
 */
export default function __wbg_init (module_or_path?: { module_or_path: InitInput | Promise<InitInput> } | InitInput | Promise<InitInput>): Promise<InitOutput>;
