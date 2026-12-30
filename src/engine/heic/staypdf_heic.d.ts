/* tslint:disable */
/* eslint-disable */

export class Photo {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    /**
     * Hands the pixels over: a second call gives nothing.
     */
    take(): Uint8Array;
    readonly height: number;
    readonly width: number;
}

/**
 * The main picture, upright and in sRGB.
 */
export function decode(bytes: Uint8Array): Photo;

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
    readonly memory: WebAssembly.Memory;
    readonly __wbg_get_photo_height: (a: number) => number;
    readonly __wbg_get_photo_width: (a: number) => number;
    readonly __wbg_photo_free: (a: number, b: number) => void;
    readonly decode: (a: number, b: number, c: number) => void;
    readonly photo_take: (a: number, b: number) => void;
    readonly __wbindgen_add_to_stack_pointer: (a: number) => number;
    readonly __wbindgen_export: (a: number, b: number) => number;
    readonly __wbindgen_export2: (a: number, b: number, c: number) => void;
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
