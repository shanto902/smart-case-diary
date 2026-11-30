import { describe, expect, it } from 'vitest';
import {
  KISHOREGANJ_COURTS,
  KISHOREGANJ_THANAS,
} from '../../services/extraction/dictionaries';
import { findClosestOption } from '../fuzzyMatch';

describe('findClosestOption', () => {
  it('has all 76 Kishoreganj courts', () => {
    expect(KISHOREGANJ_COURTS).toHaveLength(76);
  });

  it('matches spoken Bangla court names to the closest static court', () => {
    expect(findClosestOption('জেলা জজ আদালত কিশোরগঞ্জ', KISHOREGANJ_COURTS)).toBe(
      'জেলা জজ আদালত, কিশোরগঞ্জ'
    );
    expect(findClosestOption('আমলী সি আর ১', KISHOREGANJ_COURTS)).toBe(
      'আমলী সি.আর. আদালত নং-১ (কিশোরগঞ্জ সদর)'
    );
    expect(
      findClosestOption('নারী ও শিশু নির্যাতন দমন ট্রাইব্যুনাল ২', KISHOREGANJ_COURTS)
    ).toBe('নারী ও শিশু নির্যাতন দমন ট্রাইব্যুনাল-২, কিশোরগঞ্জ');
  });

  it('matches spoken Bangla thana names with spelling variants', () => {
    expect(findClosestOption('কটিয়াদি', KISHOREGANJ_THANAS)).toBe('কটিয়াদী');
    expect(findClosestOption('কিশোরগঞ্জ সদর', KISHOREGANJ_THANAS)).toBe(
      'কিশোরগঞ্জ সদর'
    );
  });
});
