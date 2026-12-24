import type { TuningSystem } from '../math/tunings';
import { ET12 } from '../math/tunings';
import type { StringProperties } from '../math/physics';
import { GUITAR_MODELS } from './GuitarModels';

export interface GuitarString extends StringProperties {
  id: number;
  name: string;
  tuningSystem: TuningSystem;
  totalFrets: number;
  startingDegree?: number;
  defaultDegree?: number;
  activeFrets?: number[]; // Array of fret indices to render (if undefined, render all)
  ghostFrets?: number[]; // Array of fret indices to visually shadow
  activePresetIds?: string[]; // To track explicitly which UI buttons are active
}

// 12-TET MIDI degrees (C4 = 60)
export const ET12_DEGREES_GUITAR: Record<number, number> = {
  1: 64, // E4
  2: 59, // B3
  3: 55, // G3
  4: 50, // D3
  5: 45, // A2
  6: 40, // E2
  7: 38, // D2
  8: 36, // C2
};

export const ET12_DEGREES_VIOLA: Record<number, number> = {
  1: 69, // A4
  2: 62, // D4
  3: 55, // G3
  4: 48, // C3
};

export const ET12_DEGREES_BASS: Record<number, number> = {
  1: 43, // G2
  2: 38, // D2
  3: 33, // A1
  4: 28, // E1
};

export const ET12_DEGREES_CELLO: Record<number, number> = {
  1: 57, // A3
  2: 50, // D3
  3: 43, // G2
  4: 36, // C2
};

export const ET12_DEGREES_VIOLIN: Record<number, number> = {
  1: 76, // E5
  2: 69, // A4
  3: 62, // D4
  4: 55, // G3
};

export interface FretboardState {
  modelId: string;
  strings: GuitarString[];
  scaleLength: number; // Global scale length in mm
  visibleFretboardLength: number; // mm from nut to the physical end of the fretboard
}

export interface ChordNote {
  stringId: number;
  relativeFret: number;
  absoluteDegree: number;
}

export type TuningKey = 'ET12' | 'DAlessandro' | 'HarryPartch';

export interface StringTuningConfig {
  freq: number;
  degree: number;
}

const ET12_DEGREES_BY_MODEL: Record<string, Record<number, number>> = {
  'pyramid-8-classical': ET12_DEGREES_GUITAR,
  'viola-4-4': ET12_DEGREES_VIOLA,
  'violin-4-4': ET12_DEGREES_VIOLIN,
  'cello-4-4': ET12_DEGREES_CELLO,
  'contrabajo-3-4': ET12_DEGREES_BASS,
};

// D'Alessandro exact Wilson formulas (anchor: A4 = 440 Hz at degree 33)
const DALESSANDRO_BY_MODEL: Record<string, Record<number, StringTuningConfig>> = {
  'pyramid-8-classical': { 1: { freq: 330, degree: 16 }, 2: { freq: 247.5, degree: -2 }, 3: { freq: 198, degree: -15 }, 4: { freq: 148.5, degree: -33 }, 5: { freq: 110, degree: -51 }, 6: { freq: 82.5, degree: -68 }, 7: { freq: 74.25, degree: -75 }, 8: { freq: 66, degree: -82 } },
  'viola-4-4': { 1: { freq: 440, degree: 33 }, 2: { freq: 297, degree: 9 }, 3: { freq: 198, degree: -15 }, 4: { freq: 132, degree: -40 } },
  'violin-4-4': { 1: { freq: 660, degree: 58 }, 2: { freq: 440, degree: 33 }, 3: { freq: 297, degree: 9 }, 4: { freq: 198, degree: -15 } },
  'cello-4-4': { 1: { freq: 220, degree: -9 }, 2: { freq: 148.5, degree: -33 }, 3: { freq: 99, degree: -57 }, 4: { freq: 66, degree: -82 } },
  'contrabajo-3-4': { 1: { freq: 99, degree: -57 }, 2: { freq: 74.25, degree: -75 }, 3: { freq: 55, degree: -93 }, 4: { freq: 41.25, degree: -110 } },
};

// Harry Partch 11-limit JI exact formulas (anchor: G3 = 196 Hz at degree 0)
const PARTCH_BY_MODEL: Record<string, Record<number, StringTuningConfig>> = {
  'pyramid-8-classical': { 1: { freq: 326.6666666666667, degree: 31 }, 2: { freq: 245, degree: 14 }, 3: { freq: 196, degree: 0 }, 4: { freq: 147, degree: -18 }, 5: { freq: 110.25, degree: -35 }, 6: { freq: 81.66666666666667, degree: -55 }, 7: { freq: 73.5, degree: -61 }, 8: { freq: 65.33333333333333, degree: -68 } },
  'viola-4-4': { 1: { freq: 441, degree: 51 }, 2: { freq: 294, degree: 25 }, 3: { freq: 196, degree: 0 }, 4: { freq: 130.66666666666666, degree: -25 } },
  'violin-4-4': { 1: { freq: 661.5, degree: 75 }, 2: { freq: 441, degree: 51 }, 3: { freq: 294, degree: 25 }, 4: { freq: 196, degree: 0 } },
  'cello-4-4': { 1: { freq: 220.5, degree: 8 }, 2: { freq: 147, degree: -18 }, 3: { freq: 98, degree: -43 }, 4: { freq: 65.33333333333333, degree: -68 } },
  'contrabajo-3-4': { 1: { freq: 98, degree: -43 }, 2: { freq: 73.5, degree: -61 }, 3: { freq: 55.125, degree: -78 }, 4: { freq: 41.34375, degree: -97 } },
};

export function getStringTuningConfig(modelId: string, tuningKey: TuningKey, stringId: number): StringTuningConfig | undefined {
  if (tuningKey === 'DAlessandro') return (DALESSANDRO_BY_MODEL[modelId] ?? DALESSANDRO_BY_MODEL['pyramid-8-classical'])[stringId];
  if (tuningKey === 'HarryPartch') return (PARTCH_BY_MODEL[modelId] ?? PARTCH_BY_MODEL['pyramid-8-classical'])[stringId];
  const model = GUITAR_MODELS[modelId];
  const defaultString = model?.defaultStrings.find((s) => s.id === stringId);
  if (!defaultString) return undefined;
  const degreeMap = ET12_DEGREES_BY_MODEL[modelId] ?? ET12_DEGREES_GUITAR;
  return { freq: defaultString.baseFreq, degree: degreeMap[stringId] ?? 0 };
}

function tuningSystemToKey(name: string): TuningKey {
  if (name === "D'Alessandro") return 'DAlessandro';
  if (name === "Harry Partch's 11-limit JI") return 'HarryPartch';
  return 'ET12';
}

export function createFretboardState(modelId: string, tuningSystem: TuningSystem = ET12): FretboardState {
  const model = GUITAR_MODELS[modelId];
  if (!model) throw new Error(`Model not found: ${modelId}`);

  const physicalBoundaryMm = model.visibleFretboardLengthMm ?? (
    model.scaleLength * (1 - 1 / Math.pow(2, model.maxFrets / 12))
  );
  const tuningKey = tuningSystemToKey(tuningSystem.name);

  return {
    modelId: model.id,
    scaleLength: model.scaleLength,
    visibleFretboardLength: physicalBoundaryMm,
    strings: model.defaultStrings.map(s => {
      const cfg = getStringTuningConfig(modelId, tuningKey, s.id);
      const startingDegree = cfg?.degree ?? 0;
      return {
        id: s.id,
        name: s.name,
        baseFreq: cfg?.freq ?? s.baseFreq,
        scaleLength: model.scaleLength,
        gauge: s.gauge,
        isWound: s.isWound,
        material: s.material,
        tension: s.tension,
        enabled: s.enabled,
        actionHeight: s.actionHeight,
        useTrueTemperament: false,
        tuningSystem: tuningSystem,
        startingDegree: startingDegree,
        defaultDegree: startingDegree,
        totalFrets: tuningKey === 'ET12' ? (model.maxFrets > 0 ? model.maxFrets + 1 : 25) : 0
      };
    })
  };
}

export const initialFretboardState: FretboardState = createFretboardState('pyramid-8-classical');
