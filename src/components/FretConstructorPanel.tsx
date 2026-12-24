import React, { useEffect, useMemo, useState } from 'react';
import type { FretboardState, GuitarString } from '../core/models/FretboardState';
import type { PresetSubset } from '../core/math/CPSLibrary';
import { GUITAR_MODELS } from '../core/models/GuitarModels';

type CPSLibraryModule = typeof import('../core/math/CPSLibrary');
let cachedCpsLib: CPSLibraryModule | null = null;
const EMPTY_PRESETS: PresetSubset[] = [];

interface FretConstructorPanelProps {
  fretboardState: FretboardState;
  onUpdateStringProps: (stringId: number, updates: Partial<GuitarString>) => void;
}

export const FretConstructorPanel: React.FC<FretConstructorPanelProps> = React.memo(({ fretboardState, onUpdateStringProps }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [selectedStringId, setSelectedStringId] = useState<number>(fretboardState.strings[0].id);
  const [cpsLib, setCpsLib] = useState<CPSLibraryModule | null>(cachedCpsLib);
  const [loadError, setLoadError] = useState<string | null>(null);

  const activeString = fretboardState.strings.find(s => s.id === selectedStringId) ?? fretboardState.strings[0];
  const isDAlessandro = activeString?.tuningSystem.name.includes("D'Alessandro");
  const isPartch = activeString?.tuningSystem.name.includes("Partch");
  const isMicrotonal = Boolean(isDAlessandro || isPartch);

  useEffect(() => {
    if (!isOpen || !isMicrotonal || cpsLib) return;
    let cancelled = false;
    import('../core/math/CPSLibrary')
      .then((mod) => {
        cachedCpsLib = mod;
        if (!cancelled) {
          setLoadError(null);
          setCpsLib(mod);
        }
      })
      .catch(() => {
        if (!cancelled) setLoadError('No se pudo cargar la biblioteca de trastes.');
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, isMicrotonal, cpsLib]);

  const scaleSize = isDAlessandro ? 42 : (isPartch ? 43 : 12);
  const presets = useMemo(
    () => (!cpsLib ? EMPTY_PRESETS : (isDAlessandro ? cpsLib.DALESSANDRO_PRESETS : (isPartch ? cpsLib.PARTCH_PRESETS : EMPTY_PRESETS))),
    [cpsLib, isDAlessandro, isPartch]
  );
  const presetById = useMemo(() => new Map(presets.map(p => [p.id, p])), [presets]);
  const groupedPresets = useMemo(() => Object.entries(
    presets.reduce((acc, preset) => {
      const g = preset.group || 'Otros';
      (acc[g] ??= []).push(preset);
      return acc;
    }, {} as Record<string, PresetSubset[]>)
  ), [presets]);
  const activePresetIdSet = useMemo(() => new Set(activeString?.activePresetIds ?? []), [activeString?.activePresetIds]);

  const handleApplyPreset = (presetId: string) => {
    if (!activeString || !cpsLib) return;

    let newActivePresetIds = activeString.activePresetIds ? [...activeString.activePresetIds] : [];
    newActivePresetIds = activePresetIdSet.has(presetId)
      ? newActivePresetIds.filter(id => id !== presetId)
      : [...newActivePresetIds, presetId];

    if (newActivePresetIds.length === 0) {
      onUpdateStringProps(activeString.id, { totalFrets: 0, activeFrets: undefined, activePresetIds: [] });
    } else {
      const allActiveFrets = new Set<number>();
      for (const id of newActivePresetIds) {
        const preset = presetById.get(id);
        if (preset) {
          cpsLib.generateRelativeFrets(preset.degrees, activeString.startingDegree || 0, scaleSize, 100)
            .forEach(f => allActiveFrets.add(f));
        }
      }
      onUpdateStringProps(activeString.id, {
        totalFrets: 100,
        activeFrets: Array.from(allActiveFrets).sort((a, b) => a - b),
        activePresetIds: newActivePresetIds
      });
    }
  };

  const handleClearFrets = () => {
    if (!activeString) return;
    onUpdateStringProps(activeString.id, { 
      totalFrets: 0, 
      activeFrets: undefined,
      ghostFrets: [],
      activePresetIds: []
    });
  };

  const handleFillAllFrets = () => {
    if (!activeString) return;
    onUpdateStringProps(activeString.id, { 
      totalFrets: 100, 
      activeFrets: undefined,
      activePresetIds: []
    });
  };

  return (
    <div className={`string-settings-panel ${isOpen ? 'open' : 'closed'}`} style={{ marginTop: '10px' }}>
      <button type="button" className="panel-header" aria-expanded={isOpen} onClick={() => setIsOpen(!isOpen)} style={{ backgroundColor: '#2563eb' }}>
        <span>Constructor Interactivo de {GUITAR_MODELS[fretboardState.modelId]?.isFretless ? 'digitaciones' : 'Trastes'}</span>
        <span aria-hidden="true">{isOpen ? '▲' : '▼'}</span>
      </button>
      
      {isOpen && (
        <div className="panel-content" style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
          
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <label htmlFor="constructor-string-select" style={{ fontWeight: 'bold' }}>Seleccionar Cuerda:</label>
            <select 
              id="constructor-string-select"
              value={activeString?.id ?? ''} 
              onChange={(e) => setSelectedStringId(Number(e.target.value))}
              style={{ padding: '5px', borderRadius: '4px', background: '#1e293b', color: 'white', border: '1px solid #334155' }}
            >
              {fretboardState.strings.map(s => (
                <option key={s.id} value={s.id}>Cuerda {s.id} ({s.tuningSystem.getNoteName?.(s.startingDegree ?? 0, s.baseFreq) || `${s.baseFreq.toFixed(1)}Hz`})</option>
              ))}
            </select>
          </div>

          {(isDAlessandro || isPartch) ? (
            <>
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                <button 
                  type="button"
                  onClick={handleClearFrets}
                  style={{ background: '#ef4444', color: 'white', border: 'none', padding: '8px 12px', borderRadius: '4px', cursor: 'pointer' }}
                >
                  Lienzo en Blanco (Limpiar)
                </button>
                <button 
                  type="button"
                  onClick={handleFillAllFrets}
                  style={{ background: '#3b82f6', color: 'white', border: 'none', padding: '8px 12px', borderRadius: '4px', cursor: 'pointer' }}
                >
                  Llenar Todos los Trastes
                </button>
              </div>

              <div>
                <h4 style={{ marginBottom: '10px', color: '#cbd5e1' }}>Subconjuntos / Bibliotecas</h4>
                <div style={{ maxHeight: '45vh', overflowY: 'auto', paddingRight: '5px' }}>
                  {loadError && <p style={{ color: '#f87171' }}>{loadError}</p>}
                  {!loadError && !cpsLib && <p style={{ color: '#94a3b8' }}>Cargando biblioteca...</p>}
                  {groupedPresets.map(([groupName, groupPresets]) => (
                    <details key={groupName} style={{ marginBottom: '10px', background: '#1e293b', borderRadius: '4px', overflow: 'hidden' }}>
                      <summary style={{ padding: '8px 12px', cursor: 'pointer', background: '#334155', fontWeight: 'bold', userSelect: 'none' }}>
                        {groupName} ({groupPresets.length})
                      </summary>
                      <div style={{ padding: '10px', display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '10px' }}>
                        {groupPresets.map(preset => {
                          const isActive = activePresetIdSet.has(preset.id);
                          return (
                            <button 
                              type="button"
                              key={preset.id}
                              onClick={() => handleApplyPreset(preset.id)}
                              style={{ 
                                background: isActive ? '#22c55e' : '#334155', 
                                color: 'white', 
                                border: isActive ? '1px solid #16a34a' : '1px solid #475569', 
                                padding: '8px', 
                                borderRadius: '4px', 
                                cursor: 'pointer',
                                textAlign: 'left',
                                transition: 'background-color 0.2s, border-color 0.2s',
                                fontSize: '0.85rem'
                              }}
                              title={`Grados: ${preset.degrees.join(', ')}`}
                            >
                              {preset.name}
                            </button>
                          );
                        })}
                      </div>
                    </details>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <p style={{ color: '#94a3b8' }}>El constructor interactivo está disponible para sistemas microtonales (D'Alessandro o Partch).</p>
          )}

        </div>
      )}
    </div>
  );
});
