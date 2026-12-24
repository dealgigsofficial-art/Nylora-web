import React, { useEffect, useId, useRef, useState } from 'react';
import { FileText, Pause, Play } from 'lucide-react';
import type { VoiceNoteData } from '../types';

/**
 * Immutable locked color palette for every Voice Note player instance.
 * Ensures colors never mutate when `+` is pressed or when text is attached.
 */
const LOCKED_VOICE_PALETTE = Object.freeze({
  gradientStart: '#A855F7',
  gradientMid: '#EC4899',
  gradientEnd: '#F5D08A',
  darkBase: '#1B0E2B',
  border: 'rgba(245, 208, 138, 0.55)',
  activeBar: '#F5D08A',
  inactiveBar: 'rgba(255, 255, 255, 0.26)',
  accentText: '#F5D08A',
});

function buildPlayerAmoebaPath(cx: number, cy: number, baseR: number, phase: number, amp: number): string {
  if (amp <= 0.05) {
    // True static circle when paused / idle
    return `M ${(cx + baseR).toFixed(2)} ${cy.toFixed(2)} A ${baseR} ${baseR} 0 1 0 ${(cx - baseR).toFixed(
      2
    )} ${cy.toFixed(2)} A ${baseR} ${baseR} 0 1 0 ${(cx + baseR).toFixed(2)} ${cy.toFixed(2)} Z`;
  }

  const count = 16;
  const pts: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < count; i++) {
    const theta = (i / count) * Math.PI * 2;
    const harmonic =
      Math.sin(2 * theta + phase * 1.1) * 0.42 +
      Math.cos(3 * theta - phase * 1.4) * 0.34 +
      Math.sin(5 * theta + phase * 0.9) * 0.24;
    const r = baseR + amp * harmonic;
    pts.push({
      x: cx + Math.cos(theta) * r,
      y: cy + Math.sin(theta) * r,
    });
  }

  let d = '';
  for (let i = 0; i < count; i++) {
    const p0 = pts[(i - 1 + count) % count];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % count];
    const p3 = pts[(i + 2) % count];

    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;

    if (i === 0) d += `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)} `;
    d += `C ${c1x.toFixed(2)} ${c1y.toFixed(2)}, ${c2x.toFixed(2)} ${c2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)} `;
  }
  return `${d}Z`;
}

export const VoiceNoteBubblePlayer: React.FC<{
  voiceNote: VoiceNoteData;
  isPlaying: boolean;
  progressPct: number;
  speed: 1 | 1.5 | 2;
  showTranscript: boolean;
  onTogglePlay: () => void;
  onSeek: (pct: number) => void;
  onCycleSpeed: () => void;
  onToggleTranscript: () => void;
}> = ({
  voiceNote,
  isPlaying,
  progressPct,
  speed,
  showTranscript,
  onTogglePlay,
  onSeek,
  onCycleSpeed,
  onToggleTranscript,
}) => {
  const uid = useId().replace(/:/g, '');
  const gradId = `vn-grad-${uid}`;
  const phaseRef = useRef(0);
  const ampRef = useRef(0);
  const [orbPath, setOrbPath] = useState(() => buildPlayerAmoebaPath(24, 24, 18, 0, 0));

  useEffect(() => {
    let rafId = 0;
    let active = true;

    const tick = () => {
      if (!active) return;
      if (isPlaying) {
        phaseRef.current += 0.11 * speed;
        const targetAmp = 4.2;
        ampRef.current += (targetAmp - ampRef.current) * 0.2;
        setOrbPath(buildPlayerAmoebaPath(24, 24, 18, phaseRef.current, ampRef.current));
        rafId = requestAnimationFrame(tick);
      } else {
        // Smoothly morph back into a pure static circle when paused
        ampRef.current += (0 - ampRef.current) * 0.22;
        if (ampRef.current <= 0.06) {
          ampRef.current = 0;
          setOrbPath(buildPlayerAmoebaPath(24, 24, 18, phaseRef.current, 0));
          return; // Stop RAF cleanly once converged to static circle
        }
        setOrbPath(buildPlayerAmoebaPath(24, 24, 18, phaseRef.current, ampRef.current));
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      active = false;
      cancelAnimationFrame(rafId);
    };
  }, [isPlaying, speed]);

  const remainingSec = Math.max(
    0,
    Math.round((voiceNote.durationSec * (100 - progressPct)) / 100)
  );

  return (
    <div className="space-y-2.5 min-w-[228px]">
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={onTogglePlay}
          aria-label={isPlaying ? 'Pause voice note' : 'Play voice note'}
          className="relative w-12 h-12 flex items-center justify-center shrink-0 active:scale-95 transition-transform"
        >
          <svg
            viewBox="0 0 48 48"
            className="absolute inset-0 w-12 h-12 overflow-visible pointer-events-none"
            aria-hidden="true"
          >
            <defs>
              <radialGradient id={gradId} cx="35%" cy="30%" r="72%">
                <stop offset="0%" stopColor={LOCKED_VOICE_PALETTE.gradientEnd} stopOpacity="0.9" />
                <stop offset="48%" stopColor={LOCKED_VOICE_PALETTE.gradientMid} stopOpacity="0.88" />
                <stop offset="85%" stopColor={LOCKED_VOICE_PALETTE.gradientStart} stopOpacity="0.92" />
                <stop offset="100%" stopColor={LOCKED_VOICE_PALETTE.darkBase} />
              </radialGradient>
            </defs>
            <path
              d={orbPath}
              fill={`url(#${gradId})`}
              stroke={LOCKED_VOICE_PALETTE.border}
              strokeWidth="1.25"
            />
          </svg>
          <span className="relative z-10 text-white drop-shadow">
            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
          </span>
        </button>

        <div
          className="flex-1 flex items-center gap-[3px] h-8 cursor-pointer"
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const pct = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
            onSeek(pct);
          }}
        >
          {voiceNote.waveform.map((amp, i) => {
            const barPct = (i / voiceNote.waveform.length) * 100;
            const active = barPct <= progressPct;
            return (
              <div
                key={i}
                style={{
                  height: `${Math.max(24, amp * 100)}%`,
                  backgroundColor: active
                    ? LOCKED_VOICE_PALETTE.activeBar
                    : LOCKED_VOICE_PALETTE.inactiveBar,
                }}
                className="flex-1 rounded-full transition-all duration-150"
              />
            );
          })}
        </div>

        <button
          type="button"
          onClick={onCycleSpeed}
          className="px-2 py-1 rounded-lg bg-white/10 text-[11px] font-mono-num text-[#F4F4F6] shrink-0"
        >
          {speed}x
        </button>
      </div>

      <div className="flex items-center justify-between text-[11px] text-[#8E8E9B]">
        <span className="font-mono-num">
          0:{String(remainingSec).padStart(2, '0')}
        </span>
        <button
          type="button"
          onClick={onToggleTranscript}
          style={{ color: LOCKED_VOICE_PALETTE.accentText }}
          className="font-medium flex items-center gap-1"
        >
          <FileText className="w-3 h-3" />
          {showTranscript ? 'Hide transcript' : 'AI Transcript'}
        </button>
      </div>

      {showTranscript && (
        <p className="text-xs text-[#C8C8D4] leading-relaxed pt-1 border-t border-white/10">
          {voiceNote.transcript}
        </p>
      )}
    </div>
  );
};
