import type { asn1 as Asn1, pkcs12 as Pkcs12 } from 'node-forge';
import { JobError } from '../pdf/jobs';
import { children, read } from './der';
import { matching, methodOf, parseCertificate, type Certificate, type Method } from './x509';

/** A key that can sign, with its certificate first in the chain. */
export interface Identity {
  key: CryptoKey;
  method: Method;
  certificate: Certificate;
  chain: Certificate[];
}

const toBinary = (bytes: Uint8Array) => {
  let text = '';
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return text;
};
const fromBinary = (text: string) => Uint8Array.from(text, (char) => char.charCodeAt(0));

let library: ReturnType<typeof loadLibrary> | undefined;

async function loadLibrary() {
  // Adds what it needs to the object of the second one.
  await import('node-forge/lib/pkcs12');
  const { default: forge } = await import('node-forge/lib/forge');
  // Newer files take the password in UTF-8, which the library leaves to its caller.
  const derive = forge.pkcs5.pbkdf2 as (password: string, ...rest: unknown[]) => string;
  Object.assign(forge.pkcs5, {
    pbkdf2: (password: string, ...rest: unknown[]) => derive(forge.util.encodeUtf8(password), ...rest),
  });
  return forge;
}

/** Opens a .p12 or .pfx file. WebCrypto cannot: many of them use ciphers it has never had. */
export async function openIdentity(bytes: Uint8Array, password: string): Promise<Identity> {
  const { asn1, pki, pkcs12 } = await (library ??= loadLibrary());
  let container: Asn1.Asn1;
  try {
    container = asn1.fromDer(toBinary(bytes));
  } catch {
    throw new JobError('not_certificate');
  }
  let safe: Pkcs12.Pkcs12Pfx;
  try {
    safe = pkcs12.pkcs12FromAsn1(container, password);
  } catch (error) {
    const wrong = error instanceof Error && /password|decrypt/i.test(error.message);
    throw new JobError(wrong ? 'wrong_password' : 'not_certificate');
  }
  const der = (value: Asn1.Asn1) => fromBinary(asn1.toDer(value).getBytes());
  const bags = safe.safeContents.flatMap((content) => content.safeBags);
  const keys = bags
    .filter((bag) => bag.type === pki.oids.keyBag || bag.type === pki.oids.pkcs8ShroudedKeyBag)
    .map((bag) => der(bag.key ? pki.wrapRsaPrivateKey(pki.privateKeyToAsn1(bag.key)) : bag.asn1));
  const chain = bags
    .filter((bag) => bag.type === pki.oids.certBag)
    .map((bag) => parseCertificate(der(bag.cert ? pki.certificateToAsn1(bag.cert) : bag.asn1)));
  if (keys.length === 0 || chain.length === 0) throw new JobError('no_key');

  for (const pkcs8 of keys) {
    try {
      const method = methodOf(children(read(pkcs8))[1]!);
      const key = await crypto.subtle.importKey('pkcs8', pkcs8, method.import, false, ['sign']);
      const certificate = await matching(key, method, chain);
      if (certificate) {
        return { key, method, certificate, chain: [certificate, ...chain.filter((other) => other !== certificate)] };
      }
    } catch {
      // Another key of the file may do.
    }
  }
  throw new JobError('no_key');
}
