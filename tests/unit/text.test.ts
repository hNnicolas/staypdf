import { describe, expect, it } from 'vitest';
import { joinPieces, type Piece } from '../../src/lib/pdf/text';

const piece = (str: string, y: number, hasEOL = false): Piece => ({
  str,
  hasEOL,
  height: 10,
  transform: [10, 0, 0, 10, 50, y],
});

describe('text of a page', () => {
  it('keeps lines, and leaves a blank line between paragraphs', () => {
    const pieces = [piece('One', 700), piece(' two', 700, true), piece('three', 688, true), piece('Next', 660)];
    expect(joinPieces(pieces)).toBe('One two\nthree\n\nNext');
  });

  it('starts a line when the page does not say so', () => {
    expect(joinPieces([piece('Left', 700), piece('Below', 688)])).toBe('Left\nBelow');
  });

  it('gives nothing for a page of spaces', () => {
    expect(joinPieces([piece(' ', 700, true), piece('', 650, true)])).toBe('');
  });
});
