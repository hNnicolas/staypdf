import { describe, expect, it } from 'vitest';
import { uniqueNames, withExtension } from '../../src/lib/images/formats';
import { isHeic } from '../../src/lib/images/open';

describe('names of converted pictures', () => {
  it('changes only the extension', () => {
    expect(withExtension('IMG_0001.HEIC', 'jpg')).toBe('IMG_0001.jpg');
    expect(withExtension('été.à.la.mer.png', 'webp')).toBe('été.à.la.mer.webp');
    expect(withExtension('photo', 'png')).toBe('photo.png');
    expect(withExtension('.png', 'png')).toBe('image.png');
  });

  it('never gives the same name twice', () => {
    expect(uniqueNames(['a.jpg', 'b.jpg', 'A.jpg', 'a.jpg', 'a-2.jpg'])).toEqual([
      'a.jpg',
      'b.jpg',
      'A-2.jpg',
      'a-3.jpg',
      'a-2-2.jpg',
    ]);
  });
});

describe('HEIC photos', () => {
  const start = (text: string) => new TextEncoder().encode(`\0\0\0 ${text}`);
  it('are known by their content', () => {
    expect(isHeic(start('ftypheic'))).toBe(true);
    expect(isHeic(start('ftypmif1'))).toBe(true);
    expect(isHeic(start('ftypisom'))).toBe(false);
    expect(isHeic(new Uint8Array())).toBe(false);
  });
});
