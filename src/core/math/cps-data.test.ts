import { describe, it, expect } from 'vitest';
import { HEXANY_1_6, HEXANY_5_6 } from './hexany-data';
import { PENTADEKANY_2_6, PENTADEKANY_4_6 } from './pentadekany-data';

interface PresetItem {
  group: string;
  name: string;
  degrees: number[];
}

function assertValidPresetCollection(collection: Record<string, PresetItem[]>) {
  for (const items of Object.values(collection)) {
    for (const item of items) {
      expect(item.group.length).toBeGreaterThan(0);
      expect(item.name.length).toBeGreaterThan(0);
      expect(item.degrees.length).toBeGreaterThan(0);
      for (const degree of item.degrees) {
        expect(Number.isInteger(degree)).toBe(true);
        expect(degree).toBeGreaterThanOrEqual(0);
        expect(degree).toBeLessThanOrEqual(41);
      }
    }
  }
}

describe('CPS Hexany and Pentadekany datasets', () => {
  it('generates expected subset counts for HEXANY_1_6 and HEXANY_5_6', () => {
    for (const dataset of [HEXANY_1_6, HEXANY_5_6]) {
      expect(dataset.Pentanies).toHaveLength(6);
      expect(dataset.Tetranies).toHaveLength(15);
      expect(dataset.Trianies).toHaveLength(20);
      expect(dataset.Dyanies).toHaveLength(15);
      assertValidPresetCollection(dataset);
    }
  });

  it('generates expected subset counts for PENTADEKANY_2_6 and PENTADEKANY_4_6', () => {
    for (const dataset of [PENTADEKANY_2_6, PENTADEKANY_4_6]) {
      expect(dataset.Pentanies).toHaveLength(6);
      expect(dataset.Hexanies).toHaveLength(15);
      expect(dataset.Dekanies).toHaveLength(6);
      expect(dataset.Trianies).toHaveLength(20);
      expect(dataset.Dyanies).toHaveLength(60);
      assertValidPresetCollection(dataset);
    }
  });
});
