import { describe, it, expect } from 'vitest';

describe('CPSLibrary dynamic import', () => {
  it('loads preset collections and generates relative frets lazily', async () => {
    const cps = await import('./CPSLibrary');
    expect(cps.DALESSANDRO_PRESETS.length).toBeGreaterThan(0);
    expect(cps.PARTCH_PRESETS.length).toBeGreaterThan(0);
    expect(cps.generateRelativeFrets([0, 7], 0, 12, 14)).toEqual([7, 12]);
  });
});
