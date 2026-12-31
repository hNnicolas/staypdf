/** The small part of DER (ITU-T X.690) that certificates and signatures need. */

export type Bytes = Uint8Array<ArrayBuffer>;

export function join(...parts: Uint8Array[]): Bytes {
  const out = new Uint8Array(parts.reduce((total, part) => total + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

export function tlv(tag: number, ...content: Uint8Array[]): Bytes {
  const body = join(...content);
  const length: number[] = [];
  if (body.length < 0x80) length.push(body.length);
  else {
    for (let rest = body.length; rest > 0; rest = Math.floor(rest / 256)) length.unshift(rest % 256);
    length.unshift(0x80 | length.length);
  }
  return join(Uint8Array.of(tag, ...length), body);
}

export const sequence = (...items: Uint8Array[]) => tlv(0x30, ...items);
export const octets = (bytes: Uint8Array) => tlv(0x04, bytes);
export const bits = (bytes: Uint8Array) => tlv(0x03, Uint8Array.of(0), bytes);
export const utf8 = (text: string) => tlv(0x0c, new TextEncoder().encode(text));
export const nothing = () => tlv(0x05);
/** Context tag, around a whole value or in place of its own tag. */
export const context = (number: number, ...content: Uint8Array[]) => tlv(0xa0 | number, ...content);

/** DER wants the items of a set in the order of their bytes. */
export function set(...items: Uint8Array[]): Bytes {
  return tlv(0x31, ...items.sort(compare));
}

function compare(a: Uint8Array, b: Uint8Array): number {
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    if (a[i] !== b[i]) return a[i]! - b[i]!;
  }
  return a.length - b.length;
}

/** Positive integer from its big-endian bytes. */
export function integer(value: Uint8Array | number): Bytes {
  const bytes = typeof value === 'number' ? Uint8Array.of(value) : value;
  let start = 0;
  while (start < bytes.length - 1 && bytes[start] === 0) start++;
  const short = bytes.subarray(start);
  return tlv(0x02, short[0]! & 0x80 ? join(Uint8Array.of(0), short) : short);
}

export function oid(dotted: string): Bytes {
  const [first = 0, second = 0, ...rest] = dotted.split('.').map(Number);
  const bytes: number[] = [];
  for (const arc of [first * 40 + second, ...rest]) {
    const group = [arc % 128];
    for (let left = Math.floor(arc / 128); left > 0; left = Math.floor(left / 128)) group.unshift(0x80 | (left % 128));
    bytes.push(...group);
  }
  return tlv(0x06, Uint8Array.from(bytes));
}

export function time(date: Date): Bytes {
  const digits = date.toISOString().replace(/\.\d+Z$|[-:T]/g, '') + 'Z';
  const ascii = (text: string) => new TextEncoder().encode(text);
  // X.509 asks for the short form up to 2049.
  return date.getUTCFullYear() < 2050 ? tlv(0x17, ascii(digits.slice(2))) : tlv(0x18, ascii(digits));
}

export interface Node {
  tag: number;
  /** Tag, length and content. */
  raw: Bytes;
  content: Bytes;
}

export function read(bytes: Uint8Array): Node {
  let offset = 1;
  let length = bytes[offset++] ?? 0;
  if (length === 0x80 || length > 0x84) throw new Error('Unsupported DER length');
  if (length > 0x80) {
    const count = length & 0x7f;
    length = 0;
    for (let i = 0; i < count; i++) length = length * 256 + (bytes[offset++] ?? 0);
  }
  if (offset + length > bytes.length) throw new Error('Truncated DER');
  return { tag: bytes[0]!, raw: bytes.slice(0, offset + length), content: bytes.slice(offset, offset + length) };
}

export function children(node: Node): Node[] {
  const items: Node[] = [];
  for (let offset = 0; offset < node.content.length;) {
    const item = read(node.content.subarray(offset));
    items.push(item);
    offset += item.raw.length;
  }
  return items;
}

export function readOid(node: Node): string {
  const arcs: number[] = [];
  let value = 0;
  for (const byte of node.content) {
    value = value * 128 + (byte & 0x7f);
    if (byte & 0x80) continue;
    if (arcs.length === 0) {
      const first = Math.min(Math.floor(value / 40), 2);
      arcs.push(first, value - first * 40);
    } else arcs.push(value);
    value = 0;
  }
  return arcs.join('.');
}

export function readText(node: Node): string {
  // BMPString, then UTF8String, then the older one-byte strings.
  const encoding = node.tag === 0x1e ? 'utf-16be' : node.tag === 0x0c ? 'utf-8' : 'latin1';
  return new TextDecoder(encoding).decode(node.content);
}

export function readTime(node: Node): Date {
  const text = readText(node);
  const digits = node.tag === 0x17 ? (Number(text.slice(0, 2)) < 50 ? '20' : '19') + text : text;
  const [, y, m, d, h, min, s = '00'] = /^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)?/.exec(digits) ?? [];
  return new Date(`${y}-${m}-${d}T${h}:${min}:${s}Z`);
}
