import React, { useEffect, useRef, useState } from 'react';
import { Mic } from 'lucide-react';

/**
 * Compact tap-only inline amoeba voice recorder & transcriber.
 * - Tap once: listens with a tiny inline animated amoeba indicator (zero screen expansion or drag).
 * - Tap again: stops and writes the transcribed text directly into the host text box (never auto-sends).
 */
export const CompactVoiceMic: React.FC<{
  currentText: string;
  onTranscript: (nextText: string) => void;
  onNotify?: (msg: string) => void;
  ariaLabel?: string;
  className?: string;
  onListeningChange?: (listening: boolean) => void;
}> = ({
  currentText,
  onTranscript,
  onNotify,
  ariaLabel = 'Voice to text',
  className = '',
  onListeningChange,
}) => {
  const [listening, setListening] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [amp, setAmp] = useState(0);

  const baseTextRef = useRef('');
  const transcriptRef = useRef('');
  const recognitionRef = useRef<{ stop: () => void } | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number>(0);

  const cleanupAudio = () => {
    if (rafRef.current) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore stop errors
    }
    recognitionRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    audioCtxRef.current?.close().catch(() => {});
    audioCtxRef.current = null;
  };

  useEffect(() => {
    return () => {
      cleanupAudio();
    };
  }, []);

  const mergeTranscript = (spoken: string) => {
    const clean = spoken.trim();
    if (!clean) return;
    const base = baseTextRef.current.trim();
    onTranscript(base ? `${base} ${clean}` : clean);
  };

  const stopRecording = async () => {
    setListening(false);
    onListeningChange?.(false);
    setAmp(0);

    const recorder = recorderRef.current;
    recorderRef.current = null;
    const speechText = transcriptRef.current.trim();

    if (rafRef.current) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore
    }
    recognitionRef.current = null;

    if (recorder && recorder.state !== 'inactive') {
      const mimeType = recorder.mimeType || 'audio/webm';
      const blob: Blob = await new Promise((resolve) => {
        recorder.onstop = () => resolve(new Blob(chunksRef.current, { type: mimeType }));
        try {
          recorder.stop();
        } catch {
          resolve(new Blob(chunksRef.current, { type: mimeType }));
        }
      });
      cleanupAudio();

      if (!speechText && blob.size > 0) {
        setTranscribing(true);
        try {
          const base64: string = await new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result || '').split(',')[1] || '');
            reader.onerror = () => resolve('');
            reader.readAsDataURL(blob);
          });
          if (base64) {
            const res = await fetch('/api/ai/transcribe', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ audioBase64: base64, mimeType }),
            });
            const data = await res.json().catch(() => ({}));
            if (res.ok && data?.transcript) {
              mergeTranscript(String(data.transcript));
              onNotify?.('Transcribed into text box');
            } else {
              onNotify?.('No clear speech detected');
            }
          }
        } catch {
          onNotify?.('Could not transcribe voice recording');
        } finally {
          setTranscribing(false);
        }
      } else if (speechText) {
        onNotify?.('Voice transcribed — review and send');
      }
      return;
    }

    cleanupAudio();
    if (speechText) {
      onNotify?.('Voice transcribed — review and send');
    }
  };

  const handleToggle = async () => {
    if (transcribing) return;
    if (listening) {
      await stopRecording();
      return;
    }

    baseTextRef.current = currentText;
    transcriptRef.current = '';
    chunksRef.current = [];
    setListening(true);
    onListeningChange?.(true);

    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;

    let startedAny = false;

    if (SpeechRec) {
      try {
        const rec = new (SpeechRec as new () => {
          lang: string;
          continuous: boolean;
          interimResults: boolean;
          onresult: (ev: { results: ArrayLike<{ 0: { transcript: string } }> }) => void;
          onerror: () => void;
          start: () => void;
          stop: () => void;
        })();
        rec.lang = 'en-US';
        rec.continuous = true;
        rec.interimResults = true;
        rec.onresult = (ev) => {
          let full = '';
          for (let i = 0; i < ev.results.length; i++) {
            full += `${ev.results[i][0]?.transcript || ''} `;
          }
          transcriptRef.current = full.trim();
          mergeTranscript(transcriptRef.current);
        };
        rec.onerror = () => {};
        rec.start();
        recognitionRef.current = rec;
        startedAny = true;
      } catch {
        // Fallback to MediaRecorder
      }
    }

    if (navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        streamRef.current = stream;
        startedAny = true;

        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          audioCtxRef.current = ctx;
          const src = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 64;
          src.connect(analyser);
          const dataArr = new Uint8Array(analyser.frequencyBinCount);
          const tick = () => {
            analyser.getByteTimeDomainData(dataArr);
            let peak = 0;
            for (let i = 0; i < dataArr.length; i++) {
              const v = Math.abs(dataArr[i] - 128) / 128;
              if (v > peak) peak = v;
            }
            setAmp(0.18 + peak * 2.1);
            rafRef.current = window.requestAnimationFrame(tick);
          };
          tick();
        }

        if (typeof MediaRecorder !== 'undefined') {
          const rec = new MediaRecorder(stream);
          rec.ondataavailable = (ev) => {
            if (ev.data.size > 0) chunksRef.current.push(ev.data);
          };
          rec.start();
          recorderRef.current = rec;
        }
      } catch {
        if (!startedAny) {
          setListening(false);
          onListeningChange?.(false);
          onNotify?.('Enable microphone permission for voice input');
          return;
        }
      }
    }

    if (!startedAny) {
      setListening(false);
      onListeningChange?.(false);
      onNotify?.('Voice transcription unavailable on this browser');
      return;
    }

    if (!rafRef.current) {
      const t0 = performance.now();
      const pulse = () => {
        const t = (performance.now() - t0) / 1000;
        setAmp(0.28 + Math.abs(Math.sin(t * 4.2)) * 0.48);
        rafRef.current = window.requestAnimationFrame(pulse);
      };
      pulse();
    }
  };

  const scale = 1 + Math.min(0.42, amp * 0.42);

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-label={listening ? 'Stop recording and transcribe' : ariaLabel}
      title={listening ? 'Tap to stop & transcribe' : ariaLabel}
      className={`min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center transition shrink-0 ${
        listening ? 'bg-white/[0.09]' : 'hover:bg-white/[0.06]'
      } ${className}`}
    >
      {listening ? (
        <span className="relative w-5 h-5 flex items-center justify-center">
          <svg viewBox="0 0 36 36" className="w-5 h-5 overflow-visible" aria-hidden="true">
            <defs>
              <radialGradient id="nylora-compact-amoeba" cx="35%" cy="32%" r="68%">
                <stop offset="0%" stopColor="#FCE7A2" />
                <stop offset="48%" stopColor="#EC4899" />
                <stop offset="100%" stopColor="#7E22CE" />
              </radialGradient>
            </defs>
            <path
              d="M18 5C24.5 5.2 29.8 9.8 30.6 16.2C31.4 22.8 26.8 29.6 20 30.7C13.2 31.8 6.4 27.6 5.4 20.8C4.4 13.8 11.2 4.8 18 5Z"
              fill="url(#nylora-compact-amoeba)"
              style={{
                transform: `scale(${scale.toFixed(3)}) rotate(${Math.round(amp * 28)}deg)`,
                transformOrigin: '18px 18px',
                transition: 'transform 85ms ease-out',
              }}
            />
          </svg>
        </span>
      ) : (
        <Mic className={`w-4 h-4 ${transcribing ? 'text-white/50 animate-pulse' : 'text-[#F5D08A]'}`} />
      )}
    </button>
  );
};
