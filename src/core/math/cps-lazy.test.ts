import { describe, it, expect } from 'vitest';

describe('CPSLibrary dynamic import', () => {
  it('loads preset collections and generates relative frets lazily', async () => {
    const cps = await import('./CPSLibrary');
    expect(cps.DALESSANDRO_PRESETS.length).toBeGreaterThan(0);
    expect(cps.PARTCH_PRESETS.length).toBeGreaterThan(0);
    expect(cps.generateRelativeFrets([0, 7], 0, 12, 14)).toEqual([7, 12]);
  });

  it('maps 3)6 Eikosany Wilson degrees to real degrees and organizes D\'Alessandro CPS Subsets like analizadorEDO/web', async () => {
    const cps = await import('./CPSLibrary');
    const dyany1 = cps.DALESSANDRO_PRESETS.find((p) => p.id === '3-6-e-dyanies-0');
    expect(dyany1).toBeDefined();
    expect(dyany1?.degrees).toEqual([6, 30]);
    expect(dyany1?.structure).toBe('Eikosany');
    expect(dyany1?.type).toBe('Dyanies');
    expect(dyany1?.label).toBe('#1 (1·5·7, 3·5·7)');

    const structureIds = cps.DALESSANDRO_STRUCTURE_GROUPS.flatMap((g) => g.items.map((i) => i.id));
    expect(structureIds).toContain('Eikosany');
    expect(structureIds).toContain('2_6_Pentadekany');
    expect(structureIds).toContain('4_6_Pentadekany');
    expect(structureIds).toContain('1_6_Hexany');
    expect(structureIds).toContain('5_6_Hexany');
    expect(structureIds).toContain('0_6_Monany');
    expect(structureIds).toContain('6_6_Monany');
    expect(structureIds).toContain('Pentatonic');
    expect(structureIds).toContain('Ptolemy_Even_Diatonic_Utonal');
    expect(cps.DALESSANDRO_PRESETS.filter((p) => p.structure === 'Eikosany' && p.type === 'Dyanies')).toHaveLength(90);
    expect(cps.DALESSANDRO_PRESETS.filter((p) => p.structure === '2_6_Pentadekany' && p.type === 'Dyanies')).toHaveLength(60);
  });
});
