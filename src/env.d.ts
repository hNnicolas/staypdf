/// <reference types="vite/client" />
declare const __VERSION__: string;

/** Only this part of the library is loaded. */
declare module 'node-forge/lib/pkcs12';
declare module 'node-forge/lib/forge' {
  const forge: Pick<typeof import('node-forge'), 'asn1' | 'pki' | 'pkcs12' | 'pkcs5' | 'util'>;
  export default forge;
}
