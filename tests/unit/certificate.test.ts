import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { integer, oid, read, readOid, readTime, time } from '../../src/lib/certificate/der';
import { openIdentity } from '../../src/lib/certificate/identity';
import { createCertificate } from '../../src/lib/certificate/x509';
import { hasCertifiedSignature, load, stamp } from '../../src/lib/pdf/document';
import { seal } from '../../src/lib/pdf/seal';
import { certificateFile, pdfsig } from '../certificates';
import { fixture, pdfinfo, pdftotext } from './helpers';

const valid = (report: string) => report.match(/Signature is Valid/g)?.length ?? 0;
const png = Uint8Array.from(
  atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='),
  (char) => char.charCodeAt(0),
);
const picture = { png, page: 0, x: 60, y: 60, width: 120, height: 40 };

describe('DER', () => {
  it('writes numbers, names and dates as the standard says', () => {
    expect([...integer(Uint8Array.of(0, 0, 0x80))]).toEqual([2, 2, 0, 0x80]);
    expect([...oid('1.2.840.113549')]).toEqual([6, 6, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d]);
    expect(readOid(read(oid('2.16.840.1.101.3.4.2.1')))).toBe('2.16.840.1.101.3.4.2.1');
    for (const year of [2026, 2049, 2050]) {
      const date = new Date(Date.UTC(year, 11, 31, 23, 59, 58));
      expect(readTime(read(time(date)))).toEqual(date);
    }
  });
});

describe('certificate files', () => {
  it.each([
    ['RSA', {}],
    ['RSA, old ciphers', { old: true }],
    ['P-256', { key: 'p256' }],
    ['P-384', { key: 'p384' }],
    ['a password with accents', { password: 'Élève à 12 €' }],
    ['a password with accents, old ciphers', { password: 'Élève', old: true }],
    ['no password', { password: '' }],
  ] as const)('signs with %s', async (_, options) => {
    const password = 'password' in options ? options.password : 'secret';
    const identity = await openIdentity(certificateFile(options), password);
    expect(identity.certificate).toMatchObject({ holderName: 'Zoé Lefèvre', issuerName: 'Test CA', selfSigned: false });
    expect(identity.chain).toHaveLength(2);
    const report = pdfsig(await seal(fixture('chrome.pdf'), [], identity));
    expect(valid(report)).toBe(1);
    expect(report).toContain('ETSI.CAdES.detached');
    expect(report).toContain('Total document signed');
  });

  it('tells a wrong password from a wrong file', async () => {
    const file = certificateFile();
    await expect(openIdentity(file, 'Secret')).rejects.toMatchObject({ code: 'wrong_password' });
    await expect(openIdentity(fixture('chrome.pdf'), 'secret')).rejects.toMatchObject({ code: 'not_certificate' });
    await expect(openIdentity(file.slice(0, 900), 'secret')).rejects.toMatchObject({ code: 'not_certificate' });
  });
});

describe('sealed PDF', () => {
  const own = createCertificate('Zoé Lefèvre', 'Identity not verified');

  it.each(['chrome', 'libreoffice', 'form', 'membership', 'rotated', 'cropped', 'photos', 'japanese', 'long'])(
    'signs %s.pdf without breaking it',
    async (name) => {
      const bytes = fixture(`${name}.pdf`);
      const signed = await seal(bytes, [picture], await own);
      expect(signed.slice(0, bytes.length)).toEqual(bytes);
      const report = pdfsig(signed);
      expect(valid(report)).toBe(1);
      expect(report).toContain('Total document signed');
      expect(pdftotext(signed)).toBe(pdftotext(bytes));
      expect(pdfinfo(signed).match(/Pages:.*/)?.[0]).toBe(pdfinfo(bytes).match(/Pages:.*/)?.[0]);
      expect(hasCertifiedSignature(await load(signed))).toBe(true);
    },
  );

  it.each(['chrome', 'form'])('keeps the first signature valid when a second person signs %s.pdf', async (name) => {
    const first = await seal(fixture(`${name}.pdf`), [picture], await own);
    const second = await seal(first, [], await openIdentity(certificateFile(), 'secret'));
    const report = pdfsig(second);
    expect(valid(report)).toBe(2);
    expect(report).toContain('Signature1');
    expect(report).toContain('Signature2');
  });

  it('shows any later change', async () => {
    const signed = await seal(await stamp(fixture('chrome.pdf'), []), [picture], await own);
    signed[200]! ^= 1;
    expect(pdfsig(signed)).toContain('Digest Mismatch');
  });

  it.each(['rsa', 'p256', 'p384'] as const)('follows CAdES for OpenSSL too, with a key in %s', async (key) => {
    const identity = await openIdentity(certificateFile({ key }), 'secret');
    const signed = await seal(fixture('chrome.pdf'), [], identity);
    const range = /ByteRange \[ (\d+) (\d+) (\d+) (\d+)/.exec(Buffer.from(signed).toString('latin1'));
    const [, end = 0, start = 0] = range?.slice(1).map(Number) ?? [];
    const dir = mkdtempSync(join(tmpdir(), 'staypdf-cades-'));
    const hex = Buffer.from(signed.subarray(end + 1, start - 1)).toString('latin1');
    writeFileSync(join(dir, 'signature.der'), Buffer.from(hex, 'hex'));
    writeFileSync(join(dir, 'content'), Buffer.concat([signed.subarray(0, end), signed.subarray(start)]));
    const authority = Buffer.from(identity.chain[1]!.der).toString('base64');
    writeFileSync(join(dir, 'ca.pem'), `-----BEGIN CERTIFICATE-----\n${authority}\n-----END CERTIFICATE-----\n`);
    const args = [
      'cms',
      '-verify',
      '-cades',
      '-CAfile',
      'ca.pem',
      '-purpose',
      'any',
      '-binary',
      '-inform',
      'DER',
      '-in',
      'signature.der',
    ];
    execFileSync('openssl', [...args, '-content', 'content', '-out', 'verified'], { cwd: dir, stdio: 'pipe' });
  });

  it('makes a certificate that says nobody checked it', async () => {
    const { certificate } = await own;
    const file = join(mkdtempSync(join(tmpdir(), 'staypdf-own-')), 'own.der');
    writeFileSync(file, certificate.der);
    const text = execFileSync(
      'openssl',
      ['x509', '-inform', 'DER', '-in', file, '-noout', '-text', '-nameopt', 'utf8'],
      {
        encoding: 'utf8',
      },
    );
    expect(text).toMatch(/OU ?= ?Identity not verified/);
    expect(text).toMatch(/CN ?= ?Zoé Lefèvre/);
    expect(text).toContain('Digital Signature, Non Repudiation');
    expect(text).toContain('CA:FALSE');
    execFileSync('openssl', ['verify', '-CAfile', file, file], { stdio: 'pipe' });
  });
});
