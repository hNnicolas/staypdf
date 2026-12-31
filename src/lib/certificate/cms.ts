import { context, integer, join, nothing, octets, oid, sequence, set, type Bytes } from './der';
import type { Identity } from './identity';

const DATA = '1.2.840.113549.1.7.1';
const SIGNED_DATA = '1.2.840.113549.1.7.2';
const CONTENT_TYPE = '1.2.840.113549.1.9.3';
const MESSAGE_DIGEST = '1.2.840.113549.1.9.4';
const SIGNING_CERTIFICATE = '1.2.840.113549.1.9.16.2.47';

const digest = async (hash: string, bytes: Bytes) => new Uint8Array(await crypto.subtle.digest(hash, bytes));

/** WebCrypto gives both halves of an ECDSA signature side by side, CMS wants a sequence. */
function ecdsa(raw: Uint8Array): Bytes {
  const half = raw.length / 2;
  return sequence(integer(raw.subarray(0, half)), integer(raw.subarray(half)));
}

/** Detached CMS signature with the attributes PAdES asks for (ETSI EN 319 142-1, level B-B). */
export async function signDetached(content: Bytes, { key, method, certificate, chain }: Identity): Promise<Bytes> {
  const attribute = (id: string, value: Uint8Array) => sequence(oid(id), set(value));
  const attributes = set(
    attribute(CONTENT_TYPE, oid(DATA)),
    attribute(MESSAGE_DIGEST, octets(await digest(method.hash, content))),
    // SHA-256 is the default there, so it is not named.
    attribute(SIGNING_CERTIFICATE, sequence(sequence(sequence(octets(await digest('SHA-256', certificate.der)))))),
  );
  const raw = new Uint8Array(await crypto.subtle.sign(method.sign, key, attributes));
  const digestAlgorithm = sequence(oid(method.digestOid), nothing());
  const signer = sequence(
    integer(1),
    sequence(certificate.issuer, certificate.serial),
    digestAlgorithm,
    // Signed as a set, stored under a context tag.
    join(Uint8Array.of(0xa0), attributes.subarray(1)),
    method.signature,
    octets(method.sign.name === 'ECDSA' ? ecdsa(raw) : raw),
  );
  return sequence(
    oid(SIGNED_DATA),
    context(
      0,
      sequence(
        integer(1),
        set(digestAlgorithm),
        sequence(oid(DATA)),
        context(0, ...chain.map(({ der }) => der)),
        set(signer),
      ),
    ),
  );
}
