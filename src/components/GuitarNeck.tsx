import React, { useCallback, useMemo } from 'react';
import type { FretboardState, ChordNote, GuitarString } from '../core/models/FretboardState';
import { String as GuitarStringComponent } from './String';

interface GuitarNeckProps {
  fretboardState: FretboardState;
  isFlipped: boolean;
  visualGuide: 'JI' | 'Harmonics';
  showTTDemo: boolean;
  onUpdateStringProps: (stringId: number, updates: Partial<GuitarString>) => void;
  clickMode: 'play' | 'ghost' | 'chord';
  chordNotes: ChordNote[];
  onToggleChordNote: (note: ChordNote) => void;
}

export const GuitarNeck: React.FC<GuitarNeckProps> = React.memo(({ 
  fretboardState, isFlipped, visualGuide, showTTDemo, onUpdateStringProps, clickMode, chordNotes, onToggleChordNote
}) => {
  const handleFretClick = useCallback((freq: number) => {
    console.log(`OSC Message Emitted: /mnote ${freq.toFixed(2)}Hz`);
    // Future OSC implementation goes here
  }, []);

  const renderedStrings = useMemo(
    () => [...fretboardState.strings].filter(s => s.enabled).sort((a, b) => isFlipped ? a.id - b.id : b.id - a.id),
    [fretboardState.strings, isFlipped]
  );
  const chordFretByString = useMemo(() => {
    const map = new Map<number, number>();
    chordNotes.forEach(n => map.set(n.stringId, n.relativeFret));
    return map;
  }, [chordNotes]);

  return (
    <div 
      className={`guitar-neck-wrapper ${isFlipped ? 'flipped' : ''}`}
      style={{
        padding: isFlipped ? '10px 20px 10px 145px' : '10px 145px 10px 20px'
      }}
    >
      <div className="guitar-neck">
        {renderedStrings.map(stringData => (
          <GuitarStringComponent
            key={stringData.id}
            stringData={stringData}
            visibleLengthMm={fretboardState.visibleFretboardLength}
            modelId={fretboardState.modelId}
            isFlipped={isFlipped}
            visualGuide={visualGuide}
            showTTDemo={showTTDemo}
            onFretClick={handleFretClick}
            clickMode={clickMode}
            onUpdateStringProps={onUpdateStringProps}
            activeChordFret={chordFretByString.get(stringData.id)}
            onToggleChordNote={onToggleChordNote}
          />
        ))}
      </div>
    </div>
  );
});
