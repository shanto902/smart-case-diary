import { describe, expect, it } from 'vitest';
import { buildSearchTokens } from '../searchQuery';

describe('buildSearchTokens', () => {
  it('strips spoken filler words and generates Bangla/English digit variants', () => {
    const tokens = buildSearchTokens('মামলা নম্বর 125/2026 থানা কিশোরগঞ্জ');

    expect(tokens).toHaveLength(2);
    expect(tokens[0]).toEqual({
      raw: '125/2026',
      enDigits: '125/2026',
      bnDigits: '১২৫/২০২৬',
      altBangla: '125/2026',
    });
    expect(tokens[1].raw).toBe('কিশোরগঞ্জ');
  });

  it('normalizes Bangla character variants like য় -> য়', () => {
    const tokens = buildSearchTokens('কটিয়াদী');
    expect(tokens[0].altBangla).toBe('কটিয়াদী');
  });
});
