import { EIKOSANY_DATA } from './eikosany-data';
import { HEXANY_1_6, HEXANY_5_6 } from './hexany-data';
import { PENTADEKANY_2_6, PENTADEKANY_4_6 } from './pentadekany-data';
import { MONANY_0_6, MONANY_6_6 } from './monany-data';
import { OTHER_COLLECTIONS } from './other-collections';
import { PARTCH_COLLECTIONS } from './partch-collections';

export interface PresetSubset {
  id: string;
  group: string;
  name: string;
  label?: string;
  structure?: string;
  type?: string;
  subGroup?: string;
  degrees: number[];
}

export interface StructureMenuItem {
  id: string;
  label: string;
  types?: readonly string[];
}

export interface StructureMenuGroup {
  label: string;
  items: readonly StructureMenuItem[];
}

interface RawSubsetEntry {
  group?: string;
  name: string;
  degrees: number[];
}

// EIKOSANY_DATA stores Wilson degrees (1..30) that map uniquely to real degrees (0..41).
const EIKOSANY_WILSON_TO_REAL: Record<number, number> = {
  1: 2, 2: 3, 4: 6, 6: 9, 8: 12,
  9: 13, 11: 16, 12: 17, 13: 20, 15: 22,
  17: 24, 18: 26, 19: 27, 22: 30, 23: 31,
  24: 33, 26: 35, 27: 37, 29: 40, 30: 41
};

const CPS_STRUCTURES = new Set([
  'Eikosany',
  '2_6_Pentadekany',
  '4_6_Pentadekany',
  '1_6_Hexany',
  '5_6_Hexany',
  '0_6_Monany',
  '6_6_Monany',
]);

const REDUNDANT_PREFIX_RE = /^(?:Monany|Dyany|Triany|Tetrany|Pentany|Hexany|Dekany)\s+\d+:\s*/;

export function formatCpsSetLabel(structure: string, index: number, name: string): string {
  if (!CPS_STRUCTURES.has(structure)) {
    return name;
  }
  const cleanName = name.replace(REDUNDANT_PREFIX_RE, '');
  return `#${index + 1} ${cleanName}`;
}

export const DALESSANDRO_STRUCTURE_GROUPS: readonly StructureMenuGroup[] = [
  {
    label: 'CPS Subsets',
    items: [
      { id: 'Eikosany', label: '3)6 Eikosany 1·3·5·7·9·11', types: ['Dyanies', 'Trianies', 'Tetranies', 'Hexanies', 'Dekanies'] },
      { id: '2_6_Pentadekany', label: '2)6 Pentadekany', types: ['Dyanies', 'Trianies', 'Pentanies', 'Hexanies', 'Dekanies'] },
      { id: '4_6_Pentadekany', label: '4)6 Pentadekany', types: ['Dyanies', 'Trianies', 'Pentanies', 'Hexanies', 'Dekanies'] },
      { id: '1_6_Hexany', label: '1)6 Hexany', types: ['Dyanies', 'Trianies', 'Tetranies', 'Pentanies'] },
      { id: '5_6_Hexany', label: '5)6 Hexany', types: ['Dyanies', 'Trianies', 'Tetranies', 'Pentanies'] },
      { id: '0_6_Monany', label: '0)6 Monany', types: ['Monanies'] },
      { id: '6_6_Monany', label: '6)6 Monany', types: ['Monanies'] },
    ],
  },
  {
    label: 'Colecciones Completas y Pigtails',
    items: [
      { id: 'CPS_Macros', label: 'Colecciones Completas CPS y Pigtails', types: ['Colecciones Completas CPS', 'Pigtails (Teclas Adicionales)'] },
    ],
  },
  {
    label: 'Otras colecciones > Secuencia ptolemaica',
    items: [
      { id: 'Pentatonic', label: 'Escala pentatónica' },
      { id: 'Diatonic', label: 'Escala diatónica' },
      { id: 'Tetrachord_Major', label: 'Tetracordio Mayor' },
      { id: 'Tetrachord_Major_Utonal', label: 'Tetracordio Mayor (Recíproco)' },
      { id: 'Tetrachord_Minor', label: 'Tetracordio Menor' },
      { id: 'Tetrachord_Minor_Utonal', label: 'Tetracordio Menor (Recíproco)' },
    ],
  },
  {
    label: 'Otras colecciones > Géneros de Ptolomeo',
    items: [
      { id: 'Archytas_Enharmonic', label: 'Enarmónico de Arquitas' },
      { id: 'Archytas_Enharmonic_Utonal', label: 'Enarmónico de Arquitas (Recíproco)' },
      { id: 'Archytas_Chromatic', label: 'Cromático de Arquitas' },
      { id: 'Archytas_Chromatic_Utonal', label: 'Cromático de Arquitas (Recíproco)' },
      { id: 'Ptolemy_Soft_Chromatic', label: 'Cromático blando de Ptolomeo' },
      { id: 'Ptolemy_Soft_Chromatic_Utonal', label: 'Cromático blando de Ptolomeo (Recíproco)' },
      { id: 'Ptolemy_Tense_Chromatic', label: 'Cromático tenso de Ptolomeo' },
      { id: 'Ptolemy_Tense_Chromatic_Utonal', label: 'Cromático tenso de Ptolomeo (Recíproco)' },
      { id: 'Archytas_Ptolemy_Tonic_Diatonic', label: 'Diatónico tónico de Arquitas/Ptolomeo' },
      { id: 'Archytas_Ptolemy_Tonic_Diatonic_Utonal', label: 'Diatónico tónico de Arquitas/Ptolomeo (Recíproco)' },
      { id: 'Didymus_Diatonic', label: 'Diatónico de Dídimo' },
      { id: 'Didymus_Diatonic_Utonal', label: 'Diatónico de Dídimo (Recíproco)' },
      { id: 'Ptolemy_Soft_Diatonic', label: 'Diatónico blando de Ptolomeo' },
      { id: 'Ptolemy_Soft_Diatonic_Utonal', label: 'Diatónico blando de Ptolomeo (Recíproco)' },
      { id: 'Ptolemy_Ditonic_Diatonic', label: 'Diatónico ditónico de Ptolomeo' },
      { id: 'Ptolemy_Ditonic_Diatonic_Utonal', label: 'Diatónico ditónico de Ptolomeo (Recíproco)' },
      { id: 'Ptolemy_Tense_Diatonic', label: 'Diatónico tenso de Ptolomeo' },
      { id: 'Ptolemy_Tense_Diatonic_Utonal', label: 'Diatónico tenso de Ptolomeo (Recíproco)' },
      { id: 'Ptolemy_Even_Diatonic', label: 'Diatónico equitativo de Ptolomeo' },
      { id: 'Ptolemy_Even_Diatonic_Utonal', label: 'Diatónico equitativo de Ptolomeo (Recíproco)' },
    ],
  },
];

const CPS_MACROS: PresetSubset[] = [
  { group: "Colecciones Completas CPS", id: 'da-monany-0-6', name: '0)6 Monany', degrees: [0] },
  { group: "Colecciones Completas CPS", id: 'da-hexany-1-6', name: '1)6 Hexany', degrees: [0, 7, 14, 21, 25, 34] },
  { group: "Colecciones Completas CPS", id: 'da-pentadekany-2-6', name: '2)6 Pentadekany', degrees: [2, 6, 7, 12, 14, 17, 21, 22, 25, 27, 31, 33, 34, 37, 41] },
  { group: "Colecciones Completas CPS", id: 'da-eikosany-3-6', name: '3)6 Eikosany', degrees: [2, 3, 6, 9, 12, 13, 16, 17, 20, 22, 24, 26, 27, 30, 31, 33, 35, 37, 40, 41] },
  { group: "Colecciones Completas CPS", id: 'da-pentadekany-4-6', name: '4)6 Pentadekany', degrees: [1, 3, 8, 9, 13, 16, 20, 23, 24, 26, 30, 32, 35, 36, 40] },
  { group: "Colecciones Completas CPS", id: 'da-hexany-5-6', name: '5)6 Hexany', degrees: [1, 8, 15, 23, 32, 36] },
  { group: "Colecciones Completas CPS", id: 'da-monany-6-6', name: '6)6 Monany', degrees: [15] },
  { group: "Pigtails (Teclas Adicionales)", id: 'da-pigtail-4', name: 'Linear position +26: Grado 4', degrees: [4] },
  { group: "Pigtails (Teclas Adicionales)", id: 'da-pigtail-5', name: 'Linear position +26: Grado 5', degrees: [5] },
  { group: "Pigtails (Teclas Adicionales)", id: 'da-pigtail-10', name: 'Linear position +9: Grado 10', degrees: [10] },
  { group: "Pigtails (Teclas Adicionales)", id: 'da-pigtail-11', name: 'Linear position +9: Grado 11', degrees: [11] },
  { group: "Pigtails (Teclas Adicionales)", id: 'da-pigtail-18', name: 'Linear position -1: Grado 18', degrees: [18] },
  { group: "Pigtails (Teclas Adicionales)", id: 'da-pigtail-19', name: 'Linear position -1: Grado 19', degrees: [19] },
  { group: "Pigtails (Teclas Adicionales)", id: 'da-pigtail-28', name: '3)6 1-3-7-9-11-15 Eikosany: Grado 28', degrees: [28] },
  { group: "Pigtails (Teclas Adicionales)", id: 'da-pigtail-29', name: '3)6 1-3-7-9-11-15 Eikosany: Grado 29', degrees: [29] },
  { group: "Pigtails (Teclas Adicionales)", id: 'da-pigtail-38', name: 'Linear position +36: Grado 38', degrees: [38] },
  { group: "Pigtails (Teclas Adicionales)", id: 'da-pigtail-39', name: 'Linear position +36: Grado 39', degrees: [39] }
].map((macro) => ({
  ...macro,
  label: macro.name,
  structure: 'CPS_Macros',
  type: macro.group,
  subGroup: macro.group,
}));

const PARTCH_MACROS: PresetSubset[] = [
  { group: "Identidades de Límite (Completas)", id: 'hp-limit-1', name: 'Límite 1 (Fundamental)', degrees: [0] },
  { group: "Identidades de Límite (Completas)", id: 'hp-limit-3', name: 'Identidades Exactas Límite 3', degrees: [8, 11, 18, 25, 32, 35] },
  { group: "Identidades de Límite (Completas)", id: 'hp-limit-5', name: 'Identidades Exactas Límite 5', degrees: [1, 4, 7, 12, 14, 19, 24, 29, 31, 36, 39, 42] },
  { group: "Identidades de Límite (Completas)", id: 'hp-limit-7', name: 'Identidades Exactas Límite 7', degrees: [3, 9, 10, 16, 17, 21, 22, 26, 27, 33, 34, 40] },
  { group: "Identidades de Límite (Completas)", id: 'hp-limit-11', name: 'Identidades Exactas Límite 11', degrees: [2, 5, 6, 13, 15, 20, 23, 28, 30, 37, 38, 41] }
];

export const DALESSANDRO_PRESETS: PresetSubset[] = [...CPS_MACROS];
export const PARTCH_PRESETS: PresetSubset[] = [...PARTCH_MACROS];

function flattenCpsFamily(
  categoryLabel: string,
  structureId: string,
  data: Record<string, readonly RawSubsetEntry[]>,
  prefixId: string
) {
  for (const [typeKey, arr] of Object.entries(data)) {
    arr.forEach((item, idx) => {
      const subGroup = item.group || typeKey;
      const degrees = structureId === 'Eikosany'
        ? item.degrees.map((wd) => EIKOSANY_WILSON_TO_REAL[wd] ?? wd)
        : item.degrees;

      DALESSANDRO_PRESETS.push({
        id: `${prefixId}-${typeKey.toLowerCase()}-${idx}`,
        group: `${categoryLabel} - ${subGroup}`,
        name: item.name,
        label: formatCpsSetLabel(structureId, idx, item.name),
        structure: structureId,
        type: typeKey,
        subGroup,
        degrees,
      });
    });
  }
}

flattenCpsFamily('3)6 Eikosany', 'Eikosany', EIKOSANY_DATA, '3-6-e');
flattenCpsFamily('2)6 Pentadekany', '2_6_Pentadekany', PENTADEKANY_2_6, '2-6-p');
flattenCpsFamily('4)6 Pentadekany', '4_6_Pentadekany', PENTADEKANY_4_6, '4-6-p');
flattenCpsFamily('1)6 Hexany', '1_6_Hexany', HEXANY_1_6, '1-6-h');
flattenCpsFamily('5)6 Hexany', '5_6_Hexany', HEXANY_5_6, '5-6-h');
flattenCpsFamily('0)6 Monany', '0_6_Monany', MONANY_0_6, '0-6-m');
flattenCpsFamily('6)6 Monany', '6_6_Monany', MONANY_6_6, '6-6-m');

for (const [collectionKey, arr] of Object.entries(OTHER_COLLECTIONS)) {
  const formattedKey = collectionKey.replace(/_/g, ' ');
  arr.forEach((item, idx) => {
    const subGroup = item.group || formattedKey;
    DALESSANDRO_PRESETS.push({
      id: `other-${collectionKey.toLowerCase()}-${idx}`,
      group: `Otras Colecciones - ${formattedKey}`,
      name: item.group ? `${item.group}: ${item.name}` : item.name,
      label: item.name,
      structure: collectionKey,
      type: collectionKey,
      subGroup,
      degrees: item.degrees,
    });
  });
}

for (const [category, arr] of Object.entries(PARTCH_COLLECTIONS)) {
  if (Array.isArray(arr)) {
    arr.forEach((item: RawSubsetEntry, idx: number) => {
      const formattedCategory = category.replace(/_/g, ' ');
      const groupName = item.group ? `${item.group} - ${formattedCategory}` : formattedCategory;

      PARTCH_PRESETS.push({
        id: `partch-${category.toLowerCase()}-${idx}`,
        group: groupName,
        name: item.name,
        degrees: item.degrees
      });
    });
  }
}

export function generateRelativeFrets(
  absoluteDegrees: number[],
  startingDegree: number,
  totalNotesInOctave: number,
  maxFrets: number = 100
): number[] {
  const activeFrets: number[] = [];
  const degreeSet = new Set(absoluteDegrees);

  for (let relativeFret = 1; relativeFret <= maxFrets; relativeFret++) {
    let currentAbsoluteDegree = (startingDegree + relativeFret) % totalNotesInOctave;
    if (currentAbsoluteDegree < 0) currentAbsoluteDegree += totalNotesInOctave;
    if (degreeSet.has(currentAbsoluteDegree)) {
      activeFrets.push(relativeFret);
    }
  }

  return activeFrets;
}
