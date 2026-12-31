import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const KEYS = {
  rsa: ['-newkey', 'rsa:2048'],
  p256: ['-newkey', 'ec', '-pkeyopt', 'ec_paramgen_curve:P-256'],
  p384: ['-newkey', 'ec', '-pkeyopt', 'ec_paramgen_curve:P-384'],
};
const OLD = ['-keypbe', 'PBE-SHA1-3DES', '-certpbe', 'PBE-SHA1-3DES', '-macalg', 'sha1'];

interface Options {
  key?: keyof typeof KEYS;
  password?: string;
  /** The ciphers of older systems. */
  old?: boolean;
}

/** A .p12 file made for the test by OpenSSL, with a small authority that vouches for Zoé. */
export function certificateFile({ key = 'rsa', password = 'secret', old = false }: Options = {}): Uint8Array {
  const dir = mkdtempSync(join(tmpdir(), 'staypdf-certificate-'));
  const at = (name: string) => join(dir, name);
  const openssl = (...args: string[]) => execFileSync('openssl', args, { stdio: 'pipe' });
  const ca = ['-keyout', at('ca.key'), '-out', at('ca.pem'), '-subj', '/O=Test Authority/CN=Test CA'];
  openssl('req', '-x509', '-nodes', '-days', '30', ...KEYS.rsa, ...ca);
  const subject = ['-utf8', '-subj', '/C=FR/O=Atelier/CN=Zoé Lefèvre'];
  openssl('req', '-new', '-nodes', ...KEYS[key], ...subject, '-keyout', at('own.key'), '-out', at('own.csr'));
  const issuer = ['-CA', at('ca.pem'), '-CAkey', at('ca.key'), '-CAcreateserial'];
  openssl('x509', '-req', '-in', at('own.csr'), ...issuer, '-days', '20', '-out', at('own.pem'));
  const content = ['-inkey', at('own.key'), '-in', at('own.pem'), '-certfile', at('ca.pem')];
  writeFileSync(at('password'), `${password}\n`);
  const output = ['-passout', `file:${at('password')}`, '-out', at('own.p12')];
  openssl('pkcs12', '-export', ...content, ...(old ? OLD : []), ...output);
  return new Uint8Array(readFileSync(at('own.p12')));
}

/** What Poppler says of the signatures of a file: a second opinion, independent from our code. */
export function pdfsig(bytes: Uint8Array): string {
  const dir = mkdtempSync(join(tmpdir(), 'staypdf-signed-'));
  writeFileSync(join(dir, 'signed.pdf'), bytes);
  try {
    return execFileSync('pdfsig', ['-nocert', join(dir, 'signed.pdf')], { encoding: 'utf8', stdio: 'pipe' });
  } catch (error) {
    return String((error as { stdout?: string }).stdout);
  }
}
