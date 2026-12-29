/* Projeto de exemplo para testadores: música de demonstração
   gerada no próprio programa (nada baixa da internet), com faixas
   separadas sintetizadas, partes e acordes Am–F–C–G a 120 BPM.
   Leve: 32 s a 22050 Hz por faixa. */
import { encodeWav } from "./exportAudio";

export const DEMO_NAME = "Projeto de exemplo";
export const DEMO_BPM = 120;
export const DEMO_SECONDS = 32;
const SR = 22050;

export const DEMO_MARKERS = [
  { name: "Intro", time: 0, end: 8 },
  { name: "Verso", time: 8, end: 16 },
  { name: "Refrão", time: 16, end: 24 },
  { name: "Ponte", time: 24, end: 28 },
  { name: "Final", time: 28, end: 32 },
];

/* Am F C G, 2 s cada, repetindo: raízes e notas do acorde. */
const CHORDS = [
  { root: 110.0, notes: [220.0, 261.63, 329.63] }, // Am
  { root: 87.31, notes: [174.61, 220.0, 261.63] }, // F
  { root: 130.81, notes: [261.63, 329.63, 392.0] }, // C
  { root: 98.0, notes: [196.0, 246.94, 293.66] }, // G
];
const chordAt = (t: number) => CHORDS[Math.floor(t / 2) % 4];

type Gen = (t: number, i: number) => number;

function render(gen: Gen, pan = 0): [Float32Array, Float32Array] {
  const n = SR * DEMO_SECONDS;
  const left = new Float32Array(n);
  const right = new Float32Array(n);
  const lg = Math.cos(((pan + 1) * Math.PI) / 4);
  const rg = Math.sin(((pan + 1) * Math.PI) / 4);
  for (let i = 0; i < n; i++) {
    const v = Math.max(-0.95, Math.min(0.95, gen(i / SR, i)));
    left[i] = v * lg * 1.2;
    right[i] = v * rg * 1.2;
  }
  return [left, right];
}

const tone = (freq: number, t: number, decay: number, type = 0) => {
  const ph = 2 * Math.PI * freq * t;
  const wave =
    type === 1
      ? Math.sin(ph) + 0.35 * Math.sin(2 * ph) + 0.12 * Math.sin(3 * ph)
      : Math.sin(ph);
  return wave * Math.exp(-t * decay);
};

/* Ruído determinístico para bateria (sem depender de Math.random). */
const noise = (i: number) => {
  let x = (i * 1103515245 + 12345) & 0x7fffffff;
  x = (x ^ (x >> 13)) & 0x7fffffff;
  return x / 0x40000000 - 1;
};

const beat = (t: number) => t % 0.5; // 120 BPM
const barBeat = (t: number) => Math.floor(t / 0.5) % 4;

export function demoTrackFiles(): File[] {
  const defs: { name: string; pan: number; gen: Gen }[] = [
    {
      name: "Click",
      pan: 0,
      gen: (t) => {
        const b = beat(t);
        if (b > 0.05) return 0;
        return tone(barBeat(t) === 0 ? 1568 : 1046, b, 60) * 0.5;
      },
    },
    {
      name: "Bateria",
      pan: 0,
      gen: (t, i) => {
        const b = beat(t);
        const eighth = t % 0.25;
        let v = 0;
        if (barBeat(t) % 2 === 0 && b < 0.18)
          v += Math.sin(2 * Math.PI * (120 - b * 320) * b) * Math.exp(-b * 16) * 0.9;
        if (barBeat(t) % 2 === 1 && b < 0.14) v += noise(i) * Math.exp(-b * 26) * 0.45;
        if (eighth < 0.04) v += noise(i + 7) * Math.exp(-eighth * 90) * 0.16;
        if (t < 8) v *= 0.45; // intro mais leve
        if (t >= 16 && t < 24) v *= 1.12; // refrão mais forte
        return v;
      },
    },
    {
      name: "Baixo",
      pan: 0,
      gen: (t) => {
        const eighth = t % 0.25;
        return tone(chordAt(t).root, eighth, 7, 1) * 0.55;
      },
    },
    {
      name: "Teclado",
      pan: -0.25,
      gen: (t) => {
        const seg = t % 2;
        const env = Math.min(1, seg * 3) * Math.min(1, (2 - seg) * 3);
        return (
          chordAt(t).notes.reduce((sum, f) => sum + Math.sin(2 * Math.PI * f * t), 0) *
          0.11 *
          env
        );
      },
    },
    {
      name: "Violão",
      pan: 0.3,
      gen: (t) => {
        const step = Math.floor(t / 0.25);
        const local = t % 0.25;
        const notes = chordAt(t).notes;
        const f = notes[step % 3] * (step % 6 >= 3 ? 2 : 1);
        return tone(f, local, 10, 1) * 0.3;
      },
    },
    {
      name: "Melodia guia",
      pan: 0.1,
      gen: (t) => {
        if (t < 8) return 0;
        const notes = [440, 523.25, 659.25, 523.25, 587.33, 659.25, 783.99, 659.25];
        const step = Math.floor((t - 8) / 0.5);
        const local = (t - 8) % 0.5;
        const env = Math.min(1, local * 18) * Math.exp(-local * 2.2);
        return Math.sin(2 * Math.PI * notes[step % notes.length] * t) * 0.24 * env;
      },
    },
  ];
  return defs.map(
    (d) =>
      new File([encodeWav(render(d.gen, d.pan), SR)], `${d.name}.wav`, {
        type: "audio/wav",
      })
  );
}
