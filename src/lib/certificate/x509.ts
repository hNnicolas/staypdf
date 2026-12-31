import {
  bits,
  children,
  context,
  integer,
  nothing,
  octets,
  oid,
  read,
  readOid,
  readText,
  readTime,
  sequence,
  set,
  time,
  tlv,
  utf8,
  type Bytes,
  type Node,
} from './der';

const RSA = '1.2.840.113549.1.1.1';
const RSA_SHA256 = '1.2.840.113549.1.1.11';
const EC = '1.2.840.10045.2.1';
const COMMON_NAME = '2.5.4.3';
const ORGANIZATION = '2.5.4.10';
const UNIT = '2.5.4.11';

type Hash = 'SHA-256' | 'SHA-384' | 'SHA-512';

const DIGESTS: Record<Hash, string> = {
  'SHA-256': '2.16.840.1.101.3.4.2.1',
  'SHA-384': '2.16.840.1.101.3.4.2.2',
  'SHA-512': '2.16.840.1.101.3.4.2.3',
};

const CURVES: Record<string, { namedCurve: string; hash: Hash; signature: string }> = {
  '1.2.840.10045.3.1.7': { namedCurve: 'P-256', hash: 'SHA-256', signature: '1.2.840.10045.4.3.2' },
  '1.3.132.0.34': { namedCurve: 'P-384', hash: 'SHA-384', signature: '1.2.840.10045.4.3.3' },
  '1.3.132.0.35': { namedCurve: 'P-521', hash: 'SHA-512', signature: '1.2.840.10045.4.3.4' },
};

export interface Certificate {
  der: Bytes;
  issuer: Bytes;
  serial: Bytes;
  publicKey: Bytes;
  holderName: string;
  issuerName: string;
  from: Date;
  until: Date;
  selfSigned: boolean;
}

/** How a key signs, from the algorithm written next to it. */
export interface Method {
  import: RsaHashedImportParams | EcKeyImportParams;
  sign: Algorithm | EcdsaParams;
  hash: Hash;
  digestOid: string;
  /** AlgorithmIdentifier of the signature. */
  signature: Bytes;
}

export function methodOf(algorithm: Node): Method {
  const [name, parameters] = children(algorithm);
  if (name && readOid(name) === RSA) {
    return {
      import: { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      sign: { name: 'RSASSA-PKCS1-v1_5' },
      hash: 'SHA-256',
      digestOid: DIGESTS['SHA-256'],
      signature: sequence(oid(RSA_SHA256), nothing()),
    };
  }
  const curve = name && parameters && readOid(name) === EC ? CURVES[readOid(parameters)] : undefined;
  if (!curve) throw new Error('Unsupported key');
  return {
    import: { name: 'ECDSA', namedCurve: curve.namedCurve },
    sign: { name: 'ECDSA', hash: curve.hash },
    hash: curve.hash,
    digestOid: DIGESTS[curve.hash],
    signature: sequence(oid(curve.signature)),
  };
}

function nameIn(name: Node): string {
  const found = new Map<string, string>();
  for (const group of children(name)) {
    for (const attribute of children(group)) {
      const [type, value] = children(attribute);
      if (type && value) found.set(readOid(type), readText(value));
    }
  }
  return found.get(COMMON_NAME) ?? found.get(ORGANIZATION) ?? found.get(UNIT) ?? '';
}

export function parseCertificate(der: Uint8Array): Certificate {
  const root = read(der);
  const fields = children(children(root)[0]!);
  // The version is optional.
  if (fields[0]?.tag === 0xa0) fields.shift();
  const [serial, , issuer, validity, subject, publicKey] = fields;
  if (!serial || !issuer || !validity || !subject || !publicKey) throw new Error('Not a certificate');
  const [from, until] = children(validity);
  return {
    der: root.raw,
    issuer: issuer.raw,
    serial: serial.raw,
    publicKey: publicKey.raw,
    holderName: nameIn(subject),
    issuerName: nameIn(issuer),
    from: readTime(from!),
    until: readTime(until!),
    selfSigned: String(issuer.raw) === String(subject.raw),
  };
}

const publicMethod = (certificate: Certificate) => methodOf(children(read(certificate.publicKey))[0]!);

/** The certificate that goes with the key: a file often holds those of the issuers too. */
export async function matching(key: CryptoKey, method: Method, all: Certificate[]): Promise<Certificate | undefined> {
  const sample = crypto.getRandomValues(new Uint8Array(32));
  const signature = await crypto.subtle.sign(method.sign, key, sample);
  for (const certificate of all) {
    try {
      const other = publicMethod(certificate);
      if (String(other.signature) !== String(method.signature)) continue;
      const opened = await crypto.subtle.importKey('spki', certificate.publicKey, other.import, false, ['verify']);
      if (await crypto.subtle.verify(method.sign, opened, signature, sample)) return certificate;
    } catch {
      // A key of another kind.
    }
  }
  return undefined;
}

const DAY = 86_400_000;

/** A certificate anyone can make: it shows later changes, not who the person is, and says so. */
export async function createCertificate(name: string, unit: string, now = new Date()) {
  const algorithm = {
    name: 'RSASSA-PKCS1-v1_5',
    modulusLength: 2048,
    publicExponent: Uint8Array.of(1, 0, 1),
    hash: 'SHA-256',
  };
  const { privateKey, publicKey } = await crypto.subtle.generateKey(algorithm, false, ['sign', 'verify']);
  const spki = new Uint8Array(await crypto.subtle.exportKey('spki', publicKey));
  const method = methodOf(children(read(spki))[0]!);
  const serial = crypto.getRandomValues(new Uint8Array(16));
  serial[0] = (serial[0]! & 0x7f) | 0x40;
  const holder = sequence(set(sequence(oid(UNIT), utf8(unit))), set(sequence(oid(COMMON_NAME), utf8(name))));
  const extension = (id: string, critical: boolean, value: Uint8Array) =>
    sequence(oid(id), ...(critical ? [tlv(0x01, Uint8Array.of(0xff))] : []), octets(value));
  const body = sequence(
    context(0, integer(2)),
    integer(serial),
    method.signature,
    holder,
    sequence(time(new Date(now.getTime() - DAY)), time(new Date(now.getTime() + 365 * DAY))),
    holder,
    spki,
    context(
      3,
      sequence(
        extension('2.5.29.19', true, sequence()),
        // digitalSignature and nonRepudiation.
        extension('2.5.29.15', true, tlv(0x03, Uint8Array.of(6, 0xc0))),
      ),
    ),
  );
  const signature = new Uint8Array(await crypto.subtle.sign(method.sign, privateKey, body));
  const certificate = parseCertificate(sequence(body, method.signature, bits(signature)));
  return { key: privateKey, method, certificate, chain: [certificate] };
}
