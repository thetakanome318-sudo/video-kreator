import type { MusicMood } from '../types/studio';

interface ActiveSoundBed {
  stop: () => void;
  audioCtx: AudioContext;
  destination: MediaStreamAudioDestinationNode;
}

const CHORD_PROGRESSIONS: Record<Exclude<MusicMood, 'none'>, number[][]> = {
  ambient: [
    [220.0, 261.63, 329.63, 392.0],
    [174.61, 220.0, 261.63, 349.23],
    [196.0, 246.94, 293.66, 392.0],
    [164.81, 196.0, 246.94, 329.63],
  ],
  lofi: [
    [261.63, 329.63, 392.0, 493.88],
    [220.0, 261.63, 329.63, 392.0],
    [174.61, 220.0, 261.63, 329.63],
    [196.0, 246.94, 293.66, 349.23],
  ],
  cinematic: [
    [146.83, 220.0, 293.66, 349.23],
    [116.54, 174.61, 233.08, 293.66],
    [130.81, 196.0, 261.63, 329.63],
    [110.0, 164.81, 220.0, 277.18],
  ],
  upbeat: [
    [261.63, 329.63, 392.0, 523.25],
    [196.0, 246.94, 293.66, 392.0],
    [220.0, 261.63, 329.63, 440.0],
    [174.61, 220.0, 261.63, 349.23],
  ],
};

export function createStudioAudioEngine(
  mood: MusicMood,
  voiceoverBuffer: AudioBuffer | null,
  enableSpeaker: boolean,
  musicVolume = 0.22
): ActiveSoundBed {
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const audioCtx = new AudioCtx();
  const destination = audioCtx.createMediaStreamDestination();
  const masterGain = audioCtx.createGain();
  masterGain.gain.value = 0.9;
  masterGain.connect(destination);
  if (enableSpeaker) {
    masterGain.connect(audioCtx.destination);
  }

  let stopped = false;
  const timers: number[] = [];
  const activeNodes: AudioNode[] = [];

  if (voiceoverBuffer) {
    const voiceSource = audioCtx.createBufferSource();
    voiceSource.buffer = voiceoverBuffer;
    const voiceGain = audioCtx.createGain();
    voiceGain.gain.value = 1.0;
    voiceSource.connect(voiceGain);
    voiceGain.connect(masterGain);
    voiceSource.start(audioCtx.currentTime + 0.05);
    activeNodes.push(voiceSource, voiceGain);
  }

  if (mood !== 'none') {
    const chords = CHORD_PROGRESSIONS[mood];
    const stepMs = mood === 'upbeat' ? 1800 : mood === 'lofi' ? 2600 : mood === 'cinematic' ? 3600 : 3200;
    const bedGain = audioCtx.createGain();
    bedGain.gain.value = voiceoverBuffer ? musicVolume * 0.55 : musicVolume;

    const filter = audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = mood === 'upbeat' ? 2200 : mood === 'cinematic' ? 1300 : mood === 'lofi' ? 980 : 1150;
    filter.connect(bedGain);
    bedGain.connect(masterGain);

    let chordIndex = 0;

    const triggerChord = () => {
      if (stopped || audioCtx.state === 'closed') return;
      const now = audioCtx.currentTime;
      const chord = chords[chordIndex % chords.length];
      const dur = stepMs / 1000;

      chord.forEach((freq, idx) => {
        const osc = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        osc.type = mood === 'cinematic' ? 'sawtooth' : mood === 'upbeat' ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq * (idx === 0 ? 0.5 : 1), now);

        const peak = (idx === 0 ? 0.24 : 0.14) / chord.length;
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(peak, now + Math.min(0.45, dur * 0.25));
        g.gain.exponentialRampToValueAtTime(0.0001, now + dur * 0.98);

        osc.connect(g);
        g.connect(filter);
        osc.start(now);
        osc.stop(now + dur + 0.05);
      });

      // Gentle rhythmic pulse for upbeat & lofi
      if (mood === 'upbeat' || mood === 'lofi') {
        const beats = mood === 'upbeat' ? 4 : 2;
        for (let b = 0; b < beats; b++) {
          const t = now + (b * dur) / beats;
          const kick = audioCtx.createOscillator();
          const kg = audioCtx.createGain();
          kick.type = 'sine';
          kick.frequency.setValueAtTime(mood === 'upbeat' ? 135 : 95, t);
          kick.frequency.exponentialRampToValueAtTime(38, t + 0.12);
          kg.gain.setValueAtTime(mood === 'upbeat' ? 0.18 : 0.1, t);
          kg.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
          kick.connect(kg);
          kg.connect(bedGain);
          kick.start(t);
          kick.stop(t + 0.18);
        }
      }

      chordIndex += 1;
    };

    triggerChord();
    const id = window.setInterval(triggerChord, stepMs);
    timers.push(id);
  }

  return {
    audioCtx,
    destination,
    stop: () => {
      stopped = true;
      timers.forEach((id) => window.clearInterval(id));
      activeNodes.forEach((n) => {
        try {
          if ('stop' in n && typeof (n as OscillatorNode).stop === 'function') {
            (n as AudioBufferSourceNode).stop();
          }
          n.disconnect();
        } catch {
          // ignore already-stopped nodes
        }
      });
      if (audioCtx.state !== 'closed') {
        audioCtx.close().catch(() => {});
      }
    },
  };
}

export async function decodeWavToAudioBuffer(blob: Blob): Promise<AudioBuffer> {
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  try {
    const arr = await blob.arrayBuffer();
    return await ctx.decodeAudioData(arr);
  } finally {
    ctx.close().catch(() => {});
  }
}
