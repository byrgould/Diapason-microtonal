import { describe, it, expect } from 'vitest';
import { DALESSANDRO_PRESETS } from './CPSLibrary';
import { calculateFretPosition } from './physics';
import type { StringProperties } from './physics';
import { DAlessandro, HarryPartch } from './tunings';
import { GUITAR_MODELS } from '../models/GuitarModels';
import { getStringTuningConfig } from '../models/FretboardState';

const BASE_STRING: StringProperties = {
  baseFreq: 110,
  scaleLength: 650,
  gauge: 0.88,
  isWound: true,
  material: 'Silver-plated copper',
  tension: 6.4,
  enabled: true,
  actionHeight: 3.5,
};

describe('CPSLibrary', () => {
  it('includes all 15 degrees (including 21) in da-pentadekany-2-6', () => {
    const preset = DALESSANDRO_PRESETS.find((p) => p.id === 'da-pentadekany-2-6');
    expect(preset?.degrees).toHaveLength(15);
    expect(preset?.degrees).toContain(21);
  });
});

describe('calculateFretPosition', () => {
  it('returns 0 for non-finite or non-positive inputs and <= baseFreq', () => {
    expect(calculateFretPosition(Number.NaN, BASE_STRING)).toBe(0);
    expect(calculateFretPosition(Number.POSITIVE_INFINITY, BASE_STRING)).toBe(0);
    expect(calculateFretPosition(220, { ...BASE_STRING, baseFreq: 0 })).toBe(0);
    expect(calculateFretPosition(220, { ...BASE_STRING, scaleLength: -10 })).toBe(0);
    expect(calculateFretPosition(110, BASE_STRING)).toBe(0);
  });

  it('places ideal octave at half scale and clamps compensated values to [0, scaleLength]', () => {
    expect(calculateFretPosition(220, BASE_STRING)).toBeCloseTo(325, 5);
    const extreme = calculateFretPosition(110.1, {
      ...BASE_STRING,
      useTrueTemperament: true,
      actionHeight: 10000,
    });
    expect(extreme).toBeGreaterThanOrEqual(0);
    expect(extreme).toBeLessThanOrEqual(BASE_STRING.scaleLength);
  });
});

describe('GUITAR_MODELS and string tuning configs', () => {
  it('marks bowed instruments as fretless and aligns every D\'Alessandro and Partch degree to its Hz', () => {
    expect(GUITAR_MODELS['pyramid-8-classical'].isFretless).toBe(false);
    for (const id of ['viola-4-4', 'violin-4-4', 'cello-4-4', 'contrabajo-3-4']) {
      expect(GUITAR_MODELS[id].isFretless).toBe(true);
    }

    for (const [modelId, model] of Object.entries(GUITAR_MODELS)) {
      for (const s of model.defaultStrings) {
        const da = getStringTuningConfig(modelId, 'DAlessandro', s.id);
        expect(da).toBeDefined();
        expect(da!.freq).toBeCloseTo(DAlessandro.calculateFrequency!(440, 33, da!.degree), 4);

        const hp = getStringTuningConfig(modelId, 'HarryPartch', s.id);
        expect(hp).toBeDefined();
        expect(hp!.freq).toBeCloseTo(HarryPartch.calculateFrequency!(196, 0, hp!.degree), 4);
      }
    }
  });
});
