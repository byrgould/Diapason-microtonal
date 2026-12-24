import React, { useEffect, useRef, useState } from 'react';
import { oscService } from '../core/osc/OscService';

interface FretletProps {
  degree: number; // e.g. 0 to 42 for D'Alessandro
  absoluteDegree?: number;
  positionMm: number; // distance from nut in mm
  visibleLengthMm: number; // visual bound
  isFlipped: boolean;
  frequency: number;
  clickMode: 'play' | 'ghost' | 'chord';
  isGhost?: boolean;
  onToggleGhost: (degree: number) => void;
  isChordActive?: boolean;
  onToggleChordNote: (degree: number, absoluteDegree: number) => void;
  realDegree?: number;
}

export const Fretlet: React.FC<FretletProps> = React.memo(({
  degree,
  positionMm,
  visibleLengthMm,
  isFlipped,
  frequency,
  clickMode,
  isGhost,
  onToggleGhost,
  absoluteDegree,
  isChordActive,
  onToggleChordNote,
  realDegree
}) => {
  const [localOscActive, setLocalOscActive] = useState(false);
  const oscTimerRef = useRef<{ timer: ReturnType<typeof setTimeout>; degree?: number } | null>(null);

  useEffect(() => () => {
    if (oscTimerRef.current) {
      clearTimeout(oscTimerRef.current.timer);
      if (oscTimerRef.current.degree !== undefined) oscService.triggerNote(oscTimerRef.current.degree, false);
      oscTimerRef.current = null;
    }
  }, []);

  // Nut is on the left if flipped, right if not flipped.
  const positionPercent = (positionMm / visibleLengthMm) * 100;

  // Don't render frets that are mathematically outside our visible fretboard range
  // Added a 0.1mm epsilon to prevent floating point errors from hiding the exact limit fret (e.g. fret 21)
  if (positionMm > visibleLengthMm + 0.1) return null;

  const triggerBlip = () => {
    if (oscTimerRef.current) {
      clearTimeout(oscTimerRef.current.timer);
      if (oscTimerRef.current.degree !== undefined) oscService.triggerNote(oscTimerRef.current.degree, false);
    }
    setLocalOscActive(true);
    if (absoluteDegree !== undefined) oscService.triggerNote(absoluteDegree, true);
    const timer = setTimeout(() => {
      setLocalOscActive(false);
      if (absoluteDegree !== undefined) oscService.triggerNote(absoluteDegree, false);
      oscTimerRef.current = null;
    }, 150);
    oscTimerRef.current = { timer, degree: absoluteDegree };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((clickMode === 'chord' || e.shiftKey) && !isGhost) {
      if (absoluteDegree !== undefined) onToggleChordNote(degree, absoluteDegree);
      triggerBlip();
    } else if (clickMode === 'play' && !isGhost) {
      triggerBlip();
    } else if (clickMode === 'ghost') {
      onToggleGhost(degree);
    }
  };

  return (
    <div
      className={`fretlet ${localOscActive ? 'active-osc' : ''} ${isGhost ? 'ghost' : ''} ${isChordActive ? 'chord-active' : ''}`}
      style={{ left: isFlipped ? `${positionPercent}%` : `${100 - positionPercent}%` }}
      onPointerDown={handlePointerDown}
      onContextMenu={(e) => { e.preventDefault(); onToggleGhost(degree); }}
      title={`${realDegree !== undefined ? `Grado: ${realDegree} | ` : ''}${frequency.toFixed(2)} Hz | ${positionMm.toFixed(2)} mm`}
    >
      <div className="fretlet-line"></div>
    </div>
  );
});
