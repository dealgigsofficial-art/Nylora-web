export interface AIReelAudioSpec {
  title: string;
  genre: string;
  mood: string;
  bpm: number;
  rootMidi: number;
  waveformTimbre: string;
  chordOffsets: number[];
  melodyIntervals: number[];
  drumGroove: boolean;
}

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function encodeWavStereo(left: Float32Array, right: Float32Array, sampleRate: number): Blob {
  const numSamples = left.length;
  const buffer = new ArrayBuffer(44 + numSamples * 4);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 4, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 2, true); // Stereo
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 4, true);
  view.setUint16(32, 4, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, numSamples * 4, true);

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    const l = Math.max(-1, Math.min(1, left[i]));
    const r = Math.max(-1, Math.min(1, right[i]));
    view.setInt16(offset, l < 0 ? l * 0x8000 : l * 0x7fff, true);
    view.setInt16(offset + 2, r < 0 ? r * 0x8000 : r * 0x7fff, true);
    offset += 4;
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

export function synthesizeReelAudioWav(spec: AIReelAudioSpec, durationSec = 14): {
  audioUrl: string;
  durationSec: number;
} {
  const sampleRate = 22050;
  const totalSamples = Math.floor(sampleRate * durationSec);
  const left = new Float32Array(totalSamples);
  const right = new Float32Array(totalSamples);

  const bpm = Math.max(70, Math.min(140, spec.bpm || 96));
  const beatDur = 60 / bpm;
  const rootMidi = Math.max(45, Math.min(69, spec.rootMidi || 57));
  const chords = spec.chordOffsets?.length ? spec.chordOffsets : [0, 5, 7, 3];
  const melody = spec.melodyIntervals?.length ? spec.melodyIntervals : [0, 3, 7, 10, 12, 10, 7, 5];

  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate;
    const beat = t / beatDur;
    const bar = Math.floor(beat / 4);
    const beatInBar = beat % 4;

    const chordOffset = chords[bar % chords.length];
    const chordRoot = rootMidi + chordOffset;

    // Warm polyphonic pad chord
    const f1 = midiToFreq(chordRoot - 12);
    const f2 = midiToFreq(chordRoot + 3);
    const f3 = midiToFreq(chordRoot + 7);
    const padEnv = Math.sin(Math.min(1, (beat % 4) * 0.9) * Math.PI * 0.5) * 0.22;
    let pad =
      (Math.sin(2 * Math.PI * f1 * t) * 0.45 +
        Math.sin(2 * Math.PI * f2 * t + 0.3) * 0.3 +
        Math.sin(2 * Math.PI * f3 * t + 0.8) * 0.25) *
      padEnv;

    if (spec.waveformTimbre === 'warm_saw') {
      pad += Math.sin(4 * Math.PI * f2 * t) * 0.06 * padEnv;
    }

    // Melodic shimmer arpeggio
    const stepIdx = Math.floor(beat * 2);
    const stepPhase = (beat * 2) % 1;
    const melMidi = chordRoot + 12 + melody[stepIdx % melody.length];
    const melFreq = midiToFreq(melMidi);
    const melEnv = Math.exp(-stepPhase * 4.2) * 0.19;
    const melL = Math.sin(2 * Math.PI * melFreq * t) * melEnv;
    const melR = Math.sin(2 * Math.PI * melFreq * 1.002 * t + 0.25) * melEnv;

    // Soft nocturnal kick / percussive pulse if drumGroove enabled
    let drum = 0;
    if (spec.drumGroove) {
      const kickPhase = beatInBar % 1;
      const kickFreq = 46 + 90 * Math.exp(-kickPhase * 18);
      drum = Math.sin(2 * Math.PI * kickFreq * t) * Math.exp(-kickPhase * 9) * 0.28;
    }

    // Fade in/out
    const fade = Math.min(1, t * 2) * Math.min(1, (durationSec - t) * 2);
    left[i] = (pad + melL + drum) * fade;
    right[i] = (pad + melR + drum) * fade;
  }

  const blob = encodeWavStereo(left, right, sampleRate);
  return {
    audioUrl: URL.createObjectURL(blob),
    durationSec,
  };
}
