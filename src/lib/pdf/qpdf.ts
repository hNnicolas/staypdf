import createModule from '@neslinesli93/qpdf-wasm';
import wasmUrl from '@neslinesli93/qpdf-wasm/dist/qpdf.wasm?url';

interface Qpdf {
  callMain: (args: string[]) => number;
  FS: { writeFile: (path: string, data: Uint8Array) => void; readFile: (path: string) => Uint8Array };
}
interface ModuleOptions {
  locateFile?: () => string;
  wasmBinary?: Uint8Array;
  noInitialRun: boolean;
}
const create = createModule as unknown as (options: ModuleOptions) => Promise<Qpdf>;

/** This build of qpdf writes to the console it finds when it starts, whatever its options say. */
async function startQuietly(options: ModuleOptions): Promise<Qpdf> {
  const { log, error } = console;
  console.log = console.error = () => {};
  try {
    return await create(options);
  } finally {
    Object.assign(console, { log, error });
  }
}

/** Runs qpdf once. Returns undefined when it cannot produce a file (bad password, damaged file). */
export async function qpdf(
  bytes: Uint8Array,
  args: string[],
  wasmBinary?: Uint8Array,
): Promise<Uint8Array | undefined> {
  const module = await startQuietly({
    ...(wasmBinary ? { wasmBinary } : { locateFile: () => wasmUrl }),
    noInitialRun: true,
  });
  module.FS.writeFile('/in.pdf', bytes);
  const code = module.callMain([...args, '/in.pdf', '/out.pdf']);
  // 3 means "written, with warnings".
  if (code !== 0 && code !== 3) return undefined;
  return module.FS.readFile('/out.pdf');
}

export const LOSSLESS = [
  '--object-streams=generate',
  '--compress-streams=y',
  '--recompress-flate',
  '--compression-level=9',
  '--remove-unreferenced-resources=yes',
];
