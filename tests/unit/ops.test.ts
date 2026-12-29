import { PDFDocument } from '@cantoo/pdf-lib';
import { describe, expect, it } from 'vitest';
import { rewriteWithoutOrphans } from '../../src/lib/clean';
import { merge, organize, protect, unlock } from '../../src/lib/ops';
import { openPdf, PasswordError } from '../../src/lib/pdf';
import { containsText, fixture, pdfinfo, pdftotext } from './helpers';

describe('merge', () => {
  it('joins pages in order', async () => {
    const out = await merge([{ bytes: fixture('three-pages.pdf') }, { bytes: fixture('secret.pdf') }]);
    expect(pdfinfo(out)).toMatch(/Pages:\s+4/);
    const text = pdftotext(out);
    expect(text.indexOf('Page number 3')).toBeLessThan(text.indexOf('Account holder'));
  });

  it('does not modify its input', async () => {
    const input = fixture('three-pages.pdf');
    const copy = input.slice();
    await merge([{ bytes: input }, { bytes: input }]);
    expect(input).toEqual(copy);
  });
});

describe('organize', () => {
  it('reorders, rotates and really removes pages', async () => {
    const out = await organize({ bytes: fixture('three-pages.pdf') }, [
      { index: 2, rotate: 90 },
      { index: 0, rotate: 0 },
    ]);
    const doc = await PDFDocument.load(out);
    expect(doc.getPageCount()).toBe(2);
    expect(doc.getPage(0).getRotation().angle).toBe(90);
    const text = pdftotext(out);
    expect(text).toContain('Page number 3');
    expect(text).not.toContain('Page number 2');
    expect(containsText(out, 'Page number 2')).toBe(false);
  });
});

describe('passwords', () => {
  it('refuses to open without the password', async () => {
    await expect(openPdf(fixture('protected.pdf'))).rejects.toBeInstanceOf(PasswordError);
    await expect(openPdf(fixture('protected.pdf'), 'nope')).rejects.toMatchObject({ wrong: true });
  });

  it('removes a known password', async () => {
    const out = await unlock({ bytes: fixture('protected.pdf'), password: 'test1234' });
    expect(pdfinfo(out)).toMatch(/Encrypted:\s+no/);
    expect(pdftotext(out)).toContain('Protected content');
  });

  it('protects with AES-256', async () => {
    const out = await protect({ bytes: fixture('secret.pdf') }, 'correct horse');
    expect(() => pdfinfo(out)).toThrow();
    expect(pdfinfo(out, 'correct horse')).toMatch(/Encrypted:\s+yes .*AES-256/);
    expect(containsText(out, 'Account holder')).toBe(false);
    expect(pdftotext(out, 'correct horse')).toContain('Account holder');
  });
});

describe('rewriteWithoutOrphans', () => {
  it('drops objects nothing refers to', async () => {
    const doc = await PDFDocument.load(fixture('secret.pdf'));
    doc.context.register(doc.context.flateStream('BT /F1 12 Tf (ORPHAN-MARKER) Tj ET'));
    const withOrphan = await doc.save({ useObjectStreams: false });
    expect(containsText(withOrphan, 'ORPHAN-MARKER')).toBe(true);
    const cleaned = await rewriteWithoutOrphans(withOrphan);
    expect(containsText(cleaned, 'ORPHAN-MARKER')).toBe(false);
    expect(pdftotext(cleaned)).toContain('Account holder');
  });
});
