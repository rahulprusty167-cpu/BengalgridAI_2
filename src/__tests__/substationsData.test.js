import { describe, it, expect } from 'vitest';
import { CURATED_SUBSTATIONS, PINCODE_OPTIONS } from '../data/substationsData';

describe('substationsData - integrity & West Bengal bounds', () => {
  it('contains 50 unique substations (WB_SS_01..WB_SS_50) with complete metadata inside West Bengal', () => {
    expect(CURATED_SUBSTATIONS).toHaveLength(50);
    const seenIds = new Set();
    for (let i = 0; i < CURATED_SUBSTATIONS.length; i++) {
      const s = CURATED_SUBSTATIONS.at(i);
      const expectedId = `WB_SS_${String(i + 1).padStart(2, '0')}`;
      expect(s.id).toBe(expectedId);
      expect(seenIds.has(s.id)).toBe(false);
      seenIds.add(s.id);

      expect(typeof s.name).toBe('string');
      expect(s.name.length).toBeGreaterThan(3);
      expect(typeof s.area).toBe('string');
      expect(s.area.length).toBeGreaterThan(1);
      expect(s.pincode).toMatch(/^\d{6}$/);
      expect(['WBSEDCL', 'CESC', 'WBSETCL']).toContain(s.operator);
      expect(s.voltage_kv).toBeGreaterThan(0);
      expect(s.capacity_mva).toBeGreaterThan(0);

      // Strict Greater Kolkata / North 24 Parganas / Howrah / Hooghly West Bengal bounds
      expect(s.lat).toBeGreaterThanOrEqual(21.5);
      expect(s.lat).toBeLessThanOrEqual(27.5);
      expect(s.lon).toBeGreaterThanOrEqual(85.5);
      expect(s.lon).toBeLessThanOrEqual(90.0);
    }
  });

  it('has 10 unique PINCODE_OPTIONS mapped to existing substations', () => {
    expect(PINCODE_OPTIONS).toHaveLength(10);
    const validPincodes = new Set(CURATED_SUBSTATIONS.map(s => s.pincode));
    const seenOpts = new Set();
    for (const opt of PINCODE_OPTIONS) {
      expect(opt.pincode).toMatch(/^\d{6}$/);
      expect(seenOpts.has(opt.pincode)).toBe(false);
      seenOpts.add(opt.pincode);
      expect(validPincodes.has(opt.pincode)).toBe(true);
    }
  });
});
