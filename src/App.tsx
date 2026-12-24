import { useState, useEffect, useCallback } from 'react';
import { GuitarNeck } from './components/GuitarNeck';
import { ControlPanel } from './components/ControlPanel';
import { StringSettingsPanel } from './components/StringSettingsPanel';
import { FretConstructorPanel } from './components/FretConstructorPanel';
import { OscSettingsPanel } from './components/OscSettingsPanel';
import { initialFretboardState, createFretboardState, getStringTuningConfig } from './core/models/FretboardState';
import type { FretboardState, GuitarString, ChordNote, TuningKey } from './core/models/FretboardState';
import { oscService } from './core/osc/OscService';
import { GUITAR_MODELS } from './core/models/GuitarModels';
import { ET12, DAlessandro, HarryPartch } from './core/math/tunings';
import './index.css';

function App() {
  const [fretboardState, setFretboardState] = useState<FretboardState>(initialFretboardState);
  const [isFlipped, setIsFlipped] = useState(true); // Default to nut on left, high strings on top
  const [useTrueTemperament, setUseTrueTemperament] = useState(false);
  const [visualGuide, setVisualGuide] = useState<'JI' | 'Harmonics'>('JI');
  const [clickMode, setClickMode] = useState<'play' | 'ghost' | 'chord'>('play');
  const [chordNotes, setChordNotes] = useState<ChordNote[]>([]);
  const [isShiftPressed, setIsShiftPressed] = useState(false);

  const playChord = useCallback(() => {
    if (chordNotes.length === 0) return;
    
    // Deduplicate absolute degrees to prevent sending multiple Note On/Off commands
    // for the same pitch, which can cause hanging notes in synthesizers.
    const uniqueDegrees = Array.from(new Set(chordNotes.map(n => n.absoluteDegree)));
    
    // Note On
    uniqueDegrees.forEach(degree => {
      oscService.triggerNote(degree, true);
    });

    // Note Off
    setTimeout(() => {
      uniqueDegrees.forEach(degree => {
        oscService.triggerNote(degree, false);
      });
    }, 150);
  }, [chordNotes]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Shift') setIsShiftPressed(true);
      const target = e.target;
      const isEditing = target instanceof HTMLElement && (
        target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable
      );
      if (isEditing) return;
      if (e.code === 'Space') {
        e.preventDefault(); // Prevent scrolling
        playChord();
      }
      if (e.key === 'Escape') {
        setChordNotes([]);
      }
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Shift') setIsShiftPressed(false);
    };
    
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [playChord]);

  const handleSelectTuning = (tuningName: TuningKey) => {
    const system = tuningName === 'ET12' ? ET12 : (tuningName === 'DAlessandro' ? DAlessandro : HarryPartch);
    const model = GUITAR_MODELS[fretboardState.modelId];

    setFretboardState(prev => ({
      ...prev,
      strings: prev.strings.map(s => {
        const cfg = getStringTuningConfig(prev.modelId, tuningName, s.id);
        const startingDegree = cfg?.degree ?? s.startingDegree ?? 0;
        return {
          ...s,
          baseFreq: cfg?.freq ?? s.baseFreq,
          startingDegree,
          defaultDegree: startingDegree,
          tuningSystem: system,
          totalFrets: tuningName === 'ET12' ? (model?.isFretless ? 25 : 22) : 0,
          activeFrets: undefined,
          ghostFrets: [],
          activePresetIds: []
        };
      })
    }));
    setChordNotes([]);
  };

  const handleSelectInstrument = (modelId: string) => {
    const currentSystem = fretboardState.strings[0].tuningSystem;
    const newState = createFretboardState(modelId, currentSystem);

    // Always disable TT when switching instrument (specifically important for bowed strings)
    setUseTrueTemperament(false);
    setFretboardState(newState);
    setChordNotes([]);
  };


  const handleUpdateStringProps = (stringId: number, updates: Partial<GuitarString>) => {
    setFretboardState(prev => ({
      ...prev,
      strings: prev.strings.map(s => 
        s.id === stringId ? { ...s, ...updates } : s
      )
    }));
    // Clear chords if we modify frets to prevent invalid frets remaining selected
    if (updates.activeFrets !== undefined || updates.ghostFrets !== undefined) {
      setChordNotes([]);
    }
  };

  const handleNewFretboard = () => {
    alert("Función para construir un nuevo diapasón en construcción...");
  };

  // Display name is derived from the first string's tuning system
  const currentTuningName = fretboardState.strings[0].tuningSystem.name;
  const currentModelName = GUITAR_MODELS[fretboardState.modelId].name;

  return (
    <div className="app-container">
      <header className="app-header">
        <h1>Diapasón Microtonal</h1>
        <p style={{ display: 'none' }}>
          {fretboardState.modelId === 'pyramid-8-classical' 
            ? 'Agradecimiento a Tolgahan Çoğulu | ' + currentTuningName 
            : currentModelName + ' — ' + currentTuningName}
        </p>
        
        {chordNotes.length > 0 && (
          <div className="chord-action-bar">
            <span>{chordNotes.length} nota{chordNotes.length > 1 ? 's' : ''} armada{chordNotes.length > 1 ? 's' : ''}</span>
            <button className="chord-btn play" onClick={playChord}>▶ Tocar (Espacio)</button>
            <button className="chord-btn clear" onClick={() => setChordNotes([])}>✖ Limpiar (Esc)</button>
          </div>
        )}
      </header>
      
      <ControlPanel 
        currentModelId={fretboardState.modelId}
        visualGuide={visualGuide}
        onSelectVisualGuide={setVisualGuide}
        clickMode={clickMode}
        onSelectClickMode={setClickMode}
        currentTuningName={currentTuningName}
        showTTDemo={useTrueTemperament && !GUITAR_MODELS[fretboardState.modelId]?.isFretless}
        onSelectInstrument={handleSelectInstrument}
        onSelectTuning={handleSelectTuning as any}
        onNewFretboard={handleNewFretboard}
        onToggleFlip={() => setIsFlipped(!isFlipped)}
        onToggleTTDemo={() => setUseTrueTemperament(!useTrueTemperament)}
      >
        <div className="panels-container">
          <StringSettingsPanel 
            fretboardState={fretboardState}
            onUpdateStringProps={handleUpdateStringProps}
          />
          <FretConstructorPanel 
            fretboardState={fretboardState}
            onUpdateStringProps={handleUpdateStringProps}
          />
          <OscSettingsPanel currentTuning={currentTuningName} />
        </div>
      </ControlPanel>

      <main className="main-content">
        
        <GuitarNeck 
          fretboardState={fretboardState} 
          isFlipped={isFlipped}
          visualGuide={visualGuide}
          showTTDemo={useTrueTemperament}
          onUpdateStringProps={handleUpdateStringProps}
          clickMode={clickMode}
          chordNotes={chordNotes}
          isShiftPressed={isShiftPressed}
          onToggleChordNote={(note) => {
            setChordNotes(prev => {
              // If the exact fret is already selected, unselect it
              const exists = prev.find(n => n.stringId === note.stringId && n.relativeFret === note.relativeFret);
              if (exists) {
                return prev.filter(n => !(n.stringId === note.stringId && n.relativeFret === note.relativeFret));
              }
              // Otherwise, remove any other fret on the same string and add the new one
              const withoutSameString = prev.filter(n => n.stringId !== note.stringId);
              return [...withoutSameString, note];
            });
          }}
        />
      </main>
    </div>
  );
}

export default App;
