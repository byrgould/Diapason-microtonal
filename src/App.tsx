import { useState, useEffect, useCallback, useRef } from 'react';
import { GuitarNeck } from './components/GuitarNeck';
import { ControlPanel } from './components/ControlPanel';
import { StringSettingsPanel } from './components/StringSettingsPanel';
import { FretConstructorPanel } from './components/FretConstructorPanel';
import { OscSettingsPanel } from './components/OscSettingsPanel';
import { createFretboardState, getStringTuningConfig } from './core/models/FretboardState';
import type { FretboardState, GuitarString, ChordNote, TuningKey } from './core/models/FretboardState';
import { oscService } from './core/osc/OscService';
import { GUITAR_MODELS } from './core/models/GuitarModels';
import { ET12, DAlessandro, HarryPartch } from './core/math/tunings';
import { 
  loadSavedFretboardState, 
  saveFretboardState, 
  loadSavedAppSettings, 
  saveAppSettings 
} from './core/storage/storage';
import './index.css';

function App() {
  const [savedSettings] = useState(() => loadSavedAppSettings());
  const [fretboardState, setFretboardState] = useState<FretboardState>(() => loadSavedFretboardState());
  const [isFlipped, setIsFlipped] = useState(savedSettings.isFlipped);
  const [useTrueTemperament, setUseTrueTemperament] = useState(savedSettings.useTrueTemperament);
  const [visualGuide, setVisualGuide] = useState<'JI' | 'Harmonics'>(savedSettings.visualGuide);
  const [clickMode, setClickMode] = useState<'play' | 'ghost' | 'chord'>(savedSettings.clickMode);
  const [chordNotes, setChordNotes] = useState<ChordNote[]>([]);
  const chordTimerRef = useRef<{ timer: ReturnType<typeof setTimeout>; degrees: number[] } | null>(null);

  // Sync state to LocalStorage
  useEffect(() => {
    saveFretboardState(fretboardState);
  }, [fretboardState]);

  useEffect(() => {
    let currentTuningName: 'ET12' | 'DAlessandro' | 'HarryPartch' = 'ET12';
    const firstTuning = fretboardState.strings[0]?.tuningSystem.name;
    if (firstTuning === "D'Alessandro") currentTuningName = 'DAlessandro';
    else if (firstTuning === "Harry Partch's 11-limit JI") currentTuningName = 'HarryPartch';

    saveAppSettings({
      isFlipped,
      useTrueTemperament,
      visualGuide,
      clickMode,
      currentTuningName
    });
  }, [isFlipped, useTrueTemperament, visualGuide, clickMode, fretboardState]);

  const playChord = useCallback(() => {
    if (chordNotes.length === 0) return;
    if (chordTimerRef.current) {
      clearTimeout(chordTimerRef.current.timer);
      chordTimerRef.current.degrees.forEach(d => oscService.triggerNote(d, false));
    }

    // Deduplicate absolute degrees to prevent sending multiple Note On/Off commands
    // for the same pitch, which can cause hanging notes in synthesizers.
    const uniqueDegrees = Array.from(new Set(chordNotes.map(n => n.absoluteDegree)));
    uniqueDegrees.forEach(degree => {
      oscService.triggerNote(degree, true);
    });
    const timer = setTimeout(() => {
      uniqueDegrees.forEach(degree => {
        oscService.triggerNote(degree, false);
      });
      chordTimerRef.current = null;
    }, 150);
    chordTimerRef.current = { timer, degrees: uniqueDegrees };
  }, [chordNotes]);

  useEffect(() => {
    return () => {
      if (chordTimerRef.current) {
        clearTimeout(chordTimerRef.current.timer);
        chordTimerRef.current.degrees.forEach(d => oscService.triggerNote(d, false));
        chordTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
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

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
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


  const handleUpdateStringProps = useCallback((stringId: number, updates: Partial<GuitarString>) => {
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
  }, []);

  const handleToggleChordNote = useCallback((note: ChordNote) => {
    setChordNotes(prev => {
      const exists = prev.some(n => n.stringId === note.stringId && n.relativeFret === note.relativeFret);
      if (exists) {
        return prev.filter(n => !(n.stringId === note.stringId && n.relativeFret === note.relativeFret));
      }
      return [...prev.filter(n => n.stringId !== note.stringId), note];
    });
  }, []);

  // Display name is derived from the first string's tuning system
  const currentTuningName = fretboardState.strings[0].tuningSystem.name;

  return (
    <div className="app-container">
      <header className="app-header">
        <h1>Diapasón Microtonal</h1>
        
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
          onToggleChordNote={handleToggleChordNote}
        />
      </main>
    </div>
  );
}

export default App;
