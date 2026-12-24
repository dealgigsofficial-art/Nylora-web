import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, animate, motion, useMotionValue } from 'motion/react';
import {
  Bookmark,
  Camera,
  Mic,
  Paperclip,
  Pause,
  Play,
  Send,
  Smile,
  Sticker,
  Trash2,
  X,
} from 'lucide-react';
import type { VoiceNoteData } from '../types';
import { NyloraScheduleSheet } from './ChatModals';

const QUICK_EMOJIS = ['✨', '💛', '🔥', '🖤', '👏', '🎙️', '🎶', '🥂', '🌙', '💫', '🫶', '⚡'];
const STUDIO_STICKERS = [
  { label: 'Obsidian Gold', glyph: '◈✦' },
  { label: 'Nocturne Mic', glyph: '🎙️✧' },
  { label: 'Spatial Wave', glyph: '〰️✦' },
  { label: 'Velvet Applause', glyph: '👏✨' },
];

interface SavedVoiceDraft {
  id: string;
  voice: VoiceNoteData;
  savedAt: string;
}

/**
 * Generates a single unified, asymmetric multi-lobe organic amoeba contour.
 * When amp === 0, yields a smooth sculpted sphere of radius `baseR`.
 * Uses 7 harmonic angular modes so opposite lobes expand and retract asymmetrically.
 */
function buildUnifiedAmoebaPath(
  cx: number,
  cy: number,
  baseR: number,
  phase: number,
  amp: number
): string {
  const count = 18;
  const pts: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < count; i++) {
    const theta = (i / count) * Math.PI * 2;
    const harmonic =
      Math.sin(2 * theta + phase * 1.05) * 0.36 +
      Math.cos(3 * theta - phase * 1.35) * 0.34 +
      Math.sin(5 * theta + phase * 0.85) * 0.2 +
      Math.cos(7 * theta + phase * 1.7) * 0.1;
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

    if (i === 0) {
      d += `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)} `;
    }
    d += `C ${c1x.toFixed(2)} ${c1y.toFixed(2)}, ${c2x.toFixed(2)} ${c2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)} `;
  }
  return `${d}Z`;
}

function buildWaveRibbonPath(
  width: number,
  cy: number,
  phase: number,
  amp: number,
  freq: number,
  phaseOffset: number
): string {
  const steps = 26;
  const pts: Array<{ x: number; y: number }> = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = t * width;
    const env = Math.sin(t * Math.PI) * (0.65 + 0.35 * t);
    const y = cy + Math.sin(t * freq * Math.PI * 2 - phase + phaseOffset) * amp * env;
    pts.push({ x, y });
  }
  return pts
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
}

export const VoiceFirstComposer: React.FC<{
  canEmoji?: boolean;
  canSticker?: boolean;
  canMedia?: boolean;
  onSendVoiceNote: (voice: VoiceNoteData, scheduledFor?: string) => void;
  onSendEmojiOrSticker: (content: string) => void;
  onQuickCamera: () => void;
  onOpenAttachments: () => void;
  onNotify: (msg: string) => void;
}> = ({
  canEmoji = true,
  canSticker = true,
  canMedia = true,
  onSendVoiceNote,
  onSendEmojiOrSticker,
  onQuickCamera,
  onOpenAttachments,
  onNotify,
}) => {
  const [voiceActive, setVoiceActive] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [audioLevel, setAudioLevel] = useState(0.08);
  const [waveformSamples, setWaveformSamples] = useState<number[]>([0.4, 0.7, 0.5, 0.85, 0.6, 0.75]);
  const [trayMode, setTrayMode] = useState<'emoji' | 'sticker' | null>(null);
  const [scheduleSheetOpen, setScheduleSheetOpen] = useState(false);
  const [savedDrafts, setSavedDrafts] = useState<SavedVoiceDraft[]>([]);
  const [draftsTrayOpen, setDraftsTrayOpen] = useState(false);
  const [draftToSchedule, setDraftToSchedule] = useState<SavedVoiceDraft | null>(null);

  // Unified single 3D amoeba mesh SVG path + flat specular interior highlight curve
  const [amoebaD, setAmoebaD] = useState(() => buildUnifiedAmoebaPath(56, 56, 28, 0, 0));
  const [amoebaSpecD, setAmoebaSpecD] = useState(() => buildUnifiedAmoebaPath(50, 49, 17, 0, 0));
  const [wavePaths, setWavePaths] = useState<[string, string, string]>(() => [
    buildWaveRibbonPath(156, 18, 0, 0, 2.2, 0),
    buildWaveRibbonPath(156, 18, 0, 0, 3.0, 1.4),
    buildWaveRibbonPath(156, 18, 0, 0, 1.6, 2.6),
  ]);

  const orbY = useMotionValue(0);
  const didDragRef = useRef(false);
  const sendHoldTimerRef = useRef<number | null>(null);
  const sendLongPressedRef = useRef(false);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafAudioRef = useRef<number | null>(null);

  const phaseRef = useRef(0);
  const wavePhaseRef = useRef(0);
  const currentAmpRef = useRef(0);
  const audioLevelRef = useRef(0.08);
  const isPausedRef = useRef(false);

  useEffect(() => {
    audioLevelRef.current = audioLevel;
  }, [audioLevel]);

  useEffect(() => {
    isPausedRef.current = isPaused;
  }, [isPaused]);

  const stopAudioMonitor = () => {
    if (rafAudioRef.current) cancelAnimationFrame(rafAudioRef.current);
    rafAudioRef.current = null;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
  };

  // Real Web Audio AnalyserNode level detection; falls back cleanly to speaking/silent windows if mic unavailable
  useEffect(() => {
    if (!voiceActive || isPaused) {
      setAudioLevel(0.08);
      stopAudioMonitor();
      return;
    }

    let cancelled = false;
    let tick = 0;

    const startFallback = () => {
      const iv = window.setInterval(() => {
        if (cancelled) return;
        tick += 1;
        const mod = tick % 24;
        const speaking = mod < 14;
        const next = speaking
          ? Math.min(0.98, 0.4 + Math.abs(Math.sin(tick * 0.85)) * 0.56)
          : 0.08;
        setAudioLevel(next);
        if (speaking) {
          setWaveformSamples((prev) => [...prev.slice(-17), Number(next.toFixed(2))]);
        }
      }, 125);
      return () => window.clearInterval(iv);
    };

    let cleanupFallback: (() => void) | null = null;

    if (navigator.mediaDevices?.getUserMedia) {
      navigator.mediaDevices
        .getUserMedia({ audio: true })
        .then((stream) => {
          if (cancelled) {
            stream.getTracks().forEach((t) => t.stop());
            return;
          }
          streamRef.current = stream;
          const AudioCtx =
            window.AudioContext ||
            (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
          const ctx = new AudioCtx();
          audioCtxRef.current = ctx;
          const src = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 64;
          src.connect(analyser);
          const data = new Uint8Array(analyser.frequencyBinCount);
          let lastSampleAt = 0;

          const loop = (now: number) => {
            if (cancelled) return;
            analyser.getByteFrequencyData(data);
            const avg = data.reduce((a, b) => a + b, 0) / data.length;
            const norm = avg < 16 ? 0.08 : Math.min(1, avg / 82);
            setAudioLevel(norm);
            if (norm > 0.24 && now - lastSampleAt > 140) {
              lastSampleAt = now;
              setWaveformSamples((prev) => [...prev.slice(-17), Number(norm.toFixed(2))]);
            }
            rafAudioRef.current = requestAnimationFrame(loop);
          };
          rafAudioRef.current = requestAnimationFrame(loop);
        })
        .catch(() => {
          if (!cancelled) cleanupFallback = startFallback();
        });
    } else {
      cleanupFallback = startFallback();
    }

    return () => {
      cancelled = true;
      if (cleanupFallback) cleanupFallback();
      stopAudioMonitor();
    };
  }, [voiceActive, isPaused]);

  // Real-time asymmetric amoeba morphing ONLY while actively speaking; holds exact frozen shape when silent
  useEffect(() => {
    if (!voiceActive) {
      phaseRef.current = 0;
      wavePhaseRef.current = 0;
      currentAmpRef.current = 0;
      setAmoebaD(buildUnifiedAmoebaPath(56, 56, 28, 0, 0));
      setAmoebaSpecD(buildUnifiedAmoebaPath(50, 49, 17, 0, 0));
      setWavePaths([
        buildWaveRibbonPath(156, 18, 0, 0, 2.2, 0),
        buildWaveRibbonPath(156, 18, 0, 0, 3.0, 1.4),
        buildWaveRibbonPath(156, 18, 0, 0, 1.6, 2.6),
      ]);
      return;
    }

    let rafId: number;
    const step = () => {
      const level = audioLevelRef.current;
      const pausedNow = isPausedRef.current;
      const speakingNow = !pausedNow && level > 0.24;

      if (pausedNow) {
        if (currentAmpRef.current > 0.05) {
          currentAmpRef.current += (0 - currentAmpRef.current) * 0.2;
          if (currentAmpRef.current <= 0.05) currentAmpRef.current = 0;
          setAmoebaD(buildUnifiedAmoebaPath(56, 56, 29, phaseRef.current, currentAmpRef.current));
          setAmoebaSpecD(
            buildUnifiedAmoebaPath(51, 49, 17, phaseRef.current * 0.92, currentAmpRef.current * 0.62)
          );
          const waveAmp = currentAmpRef.current * 0.55;
          setWavePaths([
            buildWaveRibbonPath(156, 18, wavePhaseRef.current, waveAmp, 2.3, 0),
            buildWaveRibbonPath(156, 18, wavePhaseRef.current * 1.18, waveAmp * 0.76, 3.1, 1.5),
            buildWaveRibbonPath(156, 18, wavePhaseRef.current * 0.85, waveAmp * 0.54, 1.7, 2.8),
          ]);
        }
      } else if (speakingNow) {
        phaseRef.current += 0.085 + level * 0.06;
        wavePhaseRef.current += 0.2 + level * 0.12;
        const targetAmp = 4.5 + level * 11.5;
        currentAmpRef.current += (targetAmp - currentAmpRef.current) * 0.28;

        setAmoebaD(buildUnifiedAmoebaPath(56, 56, 33, phaseRef.current, currentAmpRef.current));
        setAmoebaSpecD(
          buildUnifiedAmoebaPath(
            51,
            49,
            19,
            phaseRef.current * 0.92,
            currentAmpRef.current * 0.62
          )
        );
        const waveAmp = 4 + level * 10;
        setWavePaths([
          buildWaveRibbonPath(156, 18, wavePhaseRef.current, waveAmp, 2.3, 0),
          buildWaveRibbonPath(156, 18, wavePhaseRef.current * 1.18, waveAmp * 0.76, 3.1, 1.5),
          buildWaveRibbonPath(156, 18, wavePhaseRef.current * 0.85, waveAmp * 0.54, 1.7, 2.8),
        ]);
      }
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [voiceActive]);

  // Seconds counter
  useEffect(() => {
    if (!voiceActive || isPaused) return;
    const iv = window.setInterval(() => {
      setSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(iv);
  }, [voiceActive, isPaused]);

  const enterLockedRecording = () => {
    setTrayMode(null);
    setDraftsTrayOpen(false);
    setVoiceActive(true);
    setIsPaused(false);
    setSeconds(0);
    setWaveformSamples([0.35, 0.65, 0.5, 0.8, 0.6]);
    setAmoebaD(buildUnifiedAmoebaPath(56, 56, 32, 0.4, 2));
    setAmoebaSpecD(buildUnifiedAmoebaPath(51, 49, 19, 0.4, 1.2));
    animate(orbY, -68, { type: 'spring', stiffness: 420, damping: 28 });
  };

  const resetToIdle = () => {
    setVoiceActive(false);
    setIsPaused(false);
    setSeconds(0);
    animate(orbY, 0, { type: 'spring', stiffness: 420, damping: 30 });
  };

  const buildVoicePayload = (): VoiceNoteData => {
    const padded =
      waveformSamples.length >= 12
        ? waveformSamples.slice(-14)
        : [...waveformSamples, 0.45, 0.72, 0.58, 0.84, 0.52, 0.68].slice(0, 14);
    return {
      durationSec: Math.max(2, seconds),
      waveform: padded,
      transcript: '3D amoeba voice note recorded in Nylora Voice-First mode.',
    };
  };

  const handleSendNow = () => {
    const payload = buildVoicePayload();
    resetToIdle();
    onSendVoiceNote(payload);
  };

  const handleDiscard = () => {
    resetToIdle();
    onNotify('Voice note discarded');
  };

  const handleSaveDraft = () => {
    const payload = buildVoicePayload();
    const now = new Date();
    const savedAt = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    setSavedDrafts((prev) => [{ id: `vd-${Date.now()}`, voice: payload, savedAt }, ...prev]);
    resetToIdle();
    setDraftsTrayOpen(true);
    onNotify('Voice take saved to Drafts');
  };

  const isSpeaking = audioLevel > 0.24 && !isPaused;

  return (
    <div
      style={{ touchAction: 'none' }}
      className="relative shrink-0 z-30 px-3 pt-2 pb-3 pb-safe select-none"
    >
      {/* Saved Drafts Stash Tray (shown when toggled or right after bookmarking a take) */}
      <AnimatePresence>
        {draftsTrayOpen && savedDrafts.length > 0 && !voiceActive && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.96 }}
            className="mb-2.5 p-3 rounded-3xl bg-[#09080d]/95 backdrop-blur-2xl border border-[#F5D08A]/25 space-y-2 max-w-md mx-auto shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#F5D08A] flex items-center gap-1.5">
                <Bookmark className="w-3.5 h-3.5" /> Saved Voice Takes ({savedDrafts.length})
              </span>
              <button
                type="button"
                onClick={() => setDraftsTrayOpen(false)}
                className="p-1 text-[#8E8E9B] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-1.5 max-h-36 overflow-y-auto no-scrollbar">
              {savedDrafts.map((d) => (
                <div
                  key={d.id}
                  className="px-3 py-2 rounded-2xl bg-white/[0.04] border border-white/[0.07] flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-white font-mono-num">
                      0:{String(d.voice.durationSec).padStart(2, '0')} · {d.savedAt}
                    </p>
                    <p className="text-[11px] text-[#8E8E9B] truncate">Stashed voice take</p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => setDraftToSchedule(d)}
                      className="px-2.5 py-1.5 rounded-xl bg-white/[0.06] text-[11px] font-medium text-[#F5D08A] hover:bg-white/10"
                    >
                      Schedule
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSendVoiceNote(d.voice);
                        setSavedDrafts((prev) => prev.filter((x) => x.id !== d.id));
                      }}
                      className="px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-[#A855F7] to-[#EC4899] text-[11px] font-semibold text-white"
                    >
                      Send
                    </button>
                    <button
                      type="button"
                      onClick={() => setSavedDrafts((prev) => prev.filter((x) => x.id !== d.id))}
                      aria-label="Delete draft"
                      className="p-1.5 text-[#8E8E9B] hover:text-[#EC4899]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Inline Emoji OR Studio Sticker Tray when Idle Left buttons are tapped */}
      <AnimatePresence>
        {trayMode && !voiceActive && (
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            className="mb-2.5 p-3 rounded-3xl glass-obsidian-elevated space-y-2.5 max-w-md mx-auto"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#F5D08A]">
                {trayMode === 'emoji' ? 'Emojis' : 'Studio Stickers'}
              </span>
              <button
                type="button"
                onClick={() => setTrayMode(null)}
                className="p-1 text-[#8E8E9B] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {trayMode === 'emoji' && canEmoji && (
              <div className="grid grid-cols-6 gap-1.5">
                {QUICK_EMOJIS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => {
                      onSendEmojiOrSticker(em);
                      setTrayMode(null);
                    }}
                    className="h-10 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] text-lg flex items-center justify-center active:scale-90 transition"
                  >
                    {em}
                  </button>
                ))}
              </div>
            )}

            {trayMode === 'sticker' && canSticker && (
              <div className="grid grid-cols-2 gap-1.5">
                {STUDIO_STICKERS.map((st) => (
                  <button
                    key={st.label}
                    type="button"
                    onClick={() => {
                      onSendEmojiOrSticker(`${st.glyph} ${st.label}`);
                      setTrayMode(null);
                    }}
                    className="px-3 py-2.5 rounded-xl bg-gradient-to-r from-[#A855F7]/15 to-[#F5D08A]/10 border border-white/10 text-left flex items-center justify-between text-xs text-white active:scale-95 transition"
                  >
                    <span>{st.label}</span>
                    <span>{st.glyph}</span>
                  </button>
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Discreet Stash Pill if drafts exist when tray is closed */}
      {savedDrafts.length > 0 && !draftsTrayOpen && !voiceActive && (
        <div className="flex justify-center mb-1.5">
          <button
            type="button"
            onClick={() => setDraftsTrayOpen(true)}
            className="px-3 py-1 rounded-full bg-[#09080d] border border-[#F5D08A]/30 text-[11px] font-medium text-[#F5D08A] flex items-center gap-1.5 hover:border-[#F5D08A]/60 transition"
          >
            <Bookmark className="w-3 h-3" /> {savedDrafts.length} saved voice take{savedDrafts.length > 1 ? 's' : ''}
          </button>
        </div>
      )}

      {/* Locked Bottom Pill */}
      <div className="relative flex flex-col items-center">
        <div
          className={`w-full max-w-md rounded-[32px] glass-obsidian-elevated px-3 py-2 transition-colors ${
            voiceActive
              ? 'border-[#A855F7]/50 shadow-[0_12px_40px_rgba(168,85,247,0.28)]'
              : 'border-white/[0.12]'
          }`}
        >
          {/* Active Locked State: Left Trash (1) + Tap-to-Schedule Linear Wave Bridge + Right 3 Controls (Save Draft/Bookmark, Pause/Resume, Send) */}
          {voiceActive ? (
            <div className="relative flex items-center justify-between gap-2 min-h-[56px]">
              {/* Left (1 control): Dustbin / Delete */}
              <motion.button
                type="button"
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                onClick={handleDiscard}
                aria-label="Discard voice recording"
                className="min-w-[44px] min-h-[44px] rounded-full bg-[#EC4899]/20 border border-[#EC4899]/40 text-[#EC4899] flex items-center justify-center active:scale-90 transition shrink-0 z-10"
              >
                <Trash2 className="w-4 h-4" />
              </motion.button>

              {/* Tapping the live waveform bridge also opens Nylora Glass Scheduler */}
              <button
                type="button"
                onClick={() => setScheduleSheetOpen(true)}
                aria-label="Schedule voice note"
                className="flex-1 min-w-0 flex items-center gap-2 px-1 py-1 rounded-2xl hover:bg-white/[0.03] transition text-left"
              >
                <div className="flex items-center gap-1.5 shrink-0">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      isPaused ? 'bg-[#8E8E9B]' : isSpeaking ? 'bg-[#EC4899]' : 'bg-[#F5D08A]'
                    }`}
                  />
                  <span className="font-mono-num text-xs text-[#F4F4F6]">
                    0:{String(seconds).padStart(2, '0')}
                  </span>
                </div>

                <svg
                  viewBox="0 0 156 36"
                  className="flex-1 h-9 overflow-visible"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <defs>
                    <linearGradient id="nylora-wave-1" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#A855F7" stopOpacity="0.9" />
                      <stop offset="55%" stopColor="#EC4899" stopOpacity="0.95" />
                      <stop offset="100%" stopColor="#F5D08A" stopOpacity="1" />
                    </linearGradient>
                    <linearGradient id="nylora-wave-2" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#F5D08A" stopOpacity="0.25" />
                      <stop offset="60%" stopColor="#A855F7" stopOpacity="0.7" />
                      <stop offset="100%" stopColor="#EC4899" stopOpacity="0.85" />
                    </linearGradient>
                  </defs>
                  <path
                    d={wavePaths[2]}
                    fill="none"
                    stroke="rgba(255,255,255,0.18)"
                    strokeWidth="1.2"
                    strokeLinecap="round"
                  />
                  <path
                    d={wavePaths[1]}
                    fill="none"
                    stroke="url(#nylora-wave-2)"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                  />
                  <path
                    d={wavePaths[0]}
                    fill="none"
                    stroke="url(#nylora-wave-1)"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                  />
                </svg>
              </button>

              {/* Right (3 controls): Save Draft / Bookmark, Pause/Resume, Send */}
              <motion.div
                initial={{ opacity: 0, x: 8 }}
                animate={{ opacity: 1, x: 0 }}
                className="flex items-center gap-1 shrink-0 z-10"
              >
                <button
                  type="button"
                  onClick={handleSaveDraft}
                  aria-label="Save draft voice note"
                  className="min-w-[38px] min-h-[38px] rounded-full bg-white/[0.06] border border-white/10 text-[#F5D08A] flex items-center justify-center active:scale-90 transition"
                >
                  <Bookmark className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setIsPaused((p) => !p)}
                  aria-label={isPaused ? 'Resume recording' : 'Pause recording'}
                  className="min-w-[38px] min-h-[38px] rounded-full bg-white/[0.06] border border-white/10 text-white flex items-center justify-center active:scale-90 transition"
                >
                  {isPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onPointerDown={() => {
                    sendLongPressedRef.current = false;
                    sendHoldTimerRef.current = window.setTimeout(() => {
                      sendLongPressedRef.current = true;
                      setScheduleSheetOpen(true);
                    }, 430);
                  }}
                  onPointerUp={() => {
                    if (sendHoldTimerRef.current) clearTimeout(sendHoldTimerRef.current);
                  }}
                  onPointerCancel={() => {
                    if (sendHoldTimerRef.current) clearTimeout(sendHoldTimerRef.current);
                  }}
                  onPointerLeave={() => {
                    if (sendHoldTimerRef.current) clearTimeout(sendHoldTimerRef.current);
                  }}
                  onClick={() => {
                    if (!sendLongPressedRef.current) {
                      handleSendNow();
                    }
                  }}
                  aria-label="Send voice note (hold to schedule)"
                  className="min-w-[42px] min-h-[42px] rounded-full bg-gradient-to-tr from-[#A855F7] to-[#EC4899] text-white flex items-center justify-center shadow-lg active:scale-90 transition"
                >
                  <Send className="w-4 h-4" />
                </button>
              </motion.div>
            </div>
          ) : (
            /* Idle State: Symmetric 2 Left (Emoji, Sticker) / Centered Unified 3D Mic / 2 Right (Camera, Attachment) */
            <div className="grid grid-cols-[1fr_auto_1fr] items-center min-h-[56px]">
              {/* Left (2 controls): Emoji + Sticker */}
              <div className="flex items-center justify-start gap-1.5">
                <button
                  type="button"
                  disabled={!canEmoji}
                  onClick={() => setTrayMode((m) => (m === 'emoji' ? null : 'emoji'))}
                  aria-label="Emojis"
                  className={`min-w-[42px] min-h-[42px] rounded-full flex items-center justify-center transition active:scale-95 disabled:opacity-35 ${
                    trayMode === 'emoji'
                      ? 'bg-[#F5D08A]/20 text-[#F5D08A]'
                      : 'bg-white/[0.05] text-[#F5D08A] hover:text-white'
                  }`}
                >
                  <Smile className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  disabled={!canSticker}
                  onClick={() => setTrayMode((m) => (m === 'sticker' ? null : 'sticker'))}
                  aria-label="Stickers"
                  className={`min-w-[42px] min-h-[42px] rounded-full flex items-center justify-center transition active:scale-95 disabled:opacity-35 ${
                    trayMode === 'sticker'
                      ? 'bg-[#A855F7]/25 text-[#F5D08A]'
                      : 'bg-white/[0.05] text-[#C8C8D4] hover:text-white'
                  }`}
                >
                  <Sticker className="w-5 h-5" />
                </button>
              </div>

              {/* Center Spacer holding geometric center inside the pill */}
              <div className="w-16 h-14" />

              {/* Right (2 controls): Camera + Attachment */}
              <div className="flex items-center justify-end gap-1.5">
                <button
                  type="button"
                  disabled={!canMedia}
                  onClick={onQuickCamera}
                  aria-label="Camera"
                  className="min-w-[42px] min-h-[42px] rounded-full bg-white/[0.05] text-[#C8C8D4] hover:text-white flex items-center justify-center disabled:opacity-35 active:scale-95 transition"
                >
                  <Camera className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onOpenAttachments}
                  aria-label="Attachments"
                  className="min-w-[42px] min-h-[42px] rounded-full bg-white/[0.05] text-[#C8C8D4] hover:text-white flex items-center justify-center active:scale-95 transition"
                >
                  <Paperclip className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Bounded Vertical Track — ZERO connector stem, SINGLE unified 3D Amoeba Mesh */}
        <div className="pointer-events-none absolute left-1/2 -translate-x-1/2 bottom-2 h-[144px] w-32 flex items-end justify-center z-20">
          <motion.div
            style={{ y: orbY }}
            drag="y"
            dragConstraints={{ top: -72, bottom: 0 }}
            dragElastic={0.08}
            onDragStart={() => {
              didDragRef.current = true;
            }}
            onDragEnd={(_, info) => {
              const curY = orbY.get();
              if (!voiceActive && (info.offset.y <= -24 || curY <= -24)) {
                enterLockedRecording();
              } else if (voiceActive && (info.offset.y >= 24 || curY >= -44)) {
                handleSendNow();
              } else {
                animate(orbY, voiceActive ? -68 : 0, {
                  type: 'spring',
                  stiffness: 420,
                  damping: 30,
                });
              }
              window.setTimeout(() => {
                didDragRef.current = false;
              }, 80);
            }}
            onClick={() => {
              if (didDragRef.current) return;
              if (!voiceActive) {
                enterLockedRecording();
              } else {
                // Tap active voice amoeba -> open Nylora Obsidian Glass Scheduler
                setScheduleSheetOpen(true);
              }
            }}
            role="button"
            tabIndex={0}
            aria-label={
              voiceActive
                ? 'Active 3D amoeba voice note (tap to schedule, drag down to send)'
                : '3D Microphone (swipe up or tap to record)'
            }
            className="pointer-events-auto relative w-14 h-14 cursor-grab active:cursor-grabbing flex items-center justify-center"
          >
            {/* Single Unified 3D Amoeba Mesh (no separate inner sphere + outer halo ring) */}
            <svg
              viewBox="0 0 112 112"
              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-28 h-28 overflow-visible pointer-events-none"
              style={{
                filter: voiceActive
                  ? 'drop-shadow(0 14px 24px rgba(236,72,153,0.42)) drop-shadow(0 0 16px rgba(168,85,247,0.34))'
                  : 'drop-shadow(0 10px 18px rgba(0,0,0,0.68)) drop-shadow(0 0 14px rgba(168,85,247,0.26))',
              }}
              aria-hidden="true"
            >
              <defs>
                <radialGradient id="nylora-amoeba-body-active" cx="34%" cy="28%" r="72%">
                  <stop offset="0%" stopColor="#F5D08A" />
                  <stop offset="42%" stopColor="#EC4899" />
                  <stop offset="78%" stopColor="#A855F7" />
                  <stop offset="100%" stopColor="#1B0E2B" />
                </radialGradient>
                <radialGradient id="nylora-amoeba-body-idle" cx="34%" cy="26%" r="72%">
                  <stop offset="0%" stopColor="rgba(245,208,138,0.42)" />
                  <stop offset="40%" stopColor="rgba(168,85,247,0.52)" />
                  <stop offset="86%" stopColor="#12121A" />
                  <stop offset="100%" stopColor="#07070A" />
                </radialGradient>
                <linearGradient id="nylora-amoeba-spec" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.46" />
                  <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
                </linearGradient>
                <clipPath id="nylora-amoeba-clip">
                  <path d={amoebaD} />
                </clipPath>
              </defs>

              {/* Unified Morphing 3D Body */}
              <path
                d={amoebaD}
                fill={voiceActive ? 'url(#nylora-amoeba-body-active)' : 'url(#nylora-amoeba-body-idle)'}
                stroke={voiceActive ? 'rgba(245, 208, 138, 0.78)' : 'rgba(255, 255, 255, 0.24)'}
                strokeWidth={voiceActive ? '1.5' : '1.1'}
              />

              {/* Internal Sculpted Specular Highlight Clipped Inside Unified Amoeba */}
              <path
                d={amoebaSpecD}
                fill="url(#nylora-amoeba-spec)"
                clipPath="url(#nylora-amoeba-clip)"
              />
            </svg>

            <Mic className="relative z-10 w-6 h-6 text-white drop-shadow" />
          </motion.div>
        </div>
      </div>

      {/* Custom Nylora Obsidian-Glass Voice Scheduler */}
      <NyloraScheduleSheet
        open={scheduleSheetOpen}
        onClose={() => setScheduleSheetOpen(false)}
        title="Schedule Voice Note"
        ctaLabel="Schedule Voice Note"
        onConfirmSchedule={(whenText) => {
          const payload = buildVoicePayload();
          resetToIdle();
          onSendVoiceNote(payload, whenText);
        }}
      />

      {/* Custom Nylora Obsidian-Glass Draft Scheduler */}
      <NyloraScheduleSheet
        open={!!draftToSchedule}
        onClose={() => setDraftToSchedule(null)}
        title="Schedule Saved Voice Take"
        ctaLabel="Schedule Voice Note"
        onConfirmSchedule={(whenText) => {
          if (!draftToSchedule) return;
          onSendVoiceNote(draftToSchedule.voice, whenText);
          setSavedDrafts((prev) => prev.filter((x) => x.id !== draftToSchedule.id));
          setDraftToSchedule(null);
        }}
      />
    </div>
  );
};
