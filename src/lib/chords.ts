/**
 * Acordes tocando (estimativa automática, estilo cifra sem letra):
 * cromagrama por janela das faixas musicais (click/guia/percussão
 * fora), acorde estimado por trecho com modelos maior/menor/7ª,
 * suavizado para não piscar. É sugestão — a pessoa pode corrigir um
 * acorde tocando nele, e a correção fica guardada no aparelho.
 */

import { chromaForFrame } from "./keyDetection";
import { NOTE_NAMES_EN } from "./keyShift";

export type ChordQuality = "maior" | "menor" | "7" | "m7";

export type ChordSegment = {
  start: number;
  end: number;
  root: number;
  quality: ChordQuality;
  confidence: number;
};

export const CHORD_QUALITY_OPTIONS: { id: ChordQuality; label: string }[] = [
  { id: "maior", label: "Maior" },
  { id: "menor", label: "Menor (m)" },
  { id: "7", label: "Com sétima (7)" },
  { id: "m7", label: "Menor com sétima (m7)" },
];

export function chordLabel(
  root: number,
  quality: ChordQuality,
  transposeSemitones = 0
): string {
  const pc = (((Math.round(root + transposeSemitones) % 12) + 12) % 12);
  const name = NOTE_NAMES_EN[pc];
  switch (quality) {
    case "menor":
      return `${name}m`;
    case "7":
      return `${name}7`;
    case "m7":
      return `${name}m7`;
    default:
      return name;
  }
}

/** Percussão não tem acorde: fora da análise harmônica. */
export function isPercussionTrackName(name: string): boolean {
  const normalized = name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();
  return /\b(click|clique|metronomo|metronome|voz guia|guia|drums?|bateria|percussao|percussion|shaker|tamborim|pandeiro|conga|bongo|hi-?hat|caixa|bumbo|kick|snare)\b/.test(
    normalized
  );
}

const TEMPLATES: { quality: ChordQuality; notes: [number, number][] }[] = [
  { quality: "maior", notes: [[0, 1], [4, 0.85], [7, 0.9]] },
  { quality: "menor", notes: [[0, 1], [3, 0.85], [7, 0.9]] },
  { quality: "7", notes: [[0, 1], [4, 0.8], [7, 0.75], [10, 0.7]] },
  { quality: "m7", notes: [[0, 1], [3, 0.8], [7, 0.75], [10, 0.7]] },
];

/**
 * Acorde mais provável de um cromagrama: cosseno com o modelo do
 * acorde menos a energia fora dele. Confiança pela margem sobre o
 * segundo colocado (0..1).
 */
export function estimateChord(chroma: number[]): {
  root: number;
  quality: ChordQuality;
  confidence: number;
  score: number;
} | null {
  const total = chroma.reduce((s, v) => s + Math.max(0, v), 0);
  if (!(total > 0)) return null;
  const norm = Math.sqrt(
    chroma.reduce((s, v) => s + Math.max(0, v) * Math.max(0, v), 0)
  );
  if (!(norm > 0)) return null;
  let best: { root: number; quality: ChordQuality; score: number } | null =
    null;
  let second = -Infinity;
  for (let root = 0; root < 12; root++) {
    for (const template of TEMPLATES) {
      let dot = 0;
      let templateNorm = 0;
      const inChord = new Set<number>();
      for (const [interval, weight] of template.notes) {
        const pc = (root + interval) % 12;
        inChord.add(pc);
        dot += Math.max(0, chroma[pc]) * weight;
        templateNorm += weight * weight;
      }
      let outside = 0;
      for (let pc = 0; pc < 12; pc++) {
        if (!inChord.has(pc)) outside += Math.max(0, chroma[pc]);
      }
      // Sétima só entra se a nota da sétima estiver presente de
      // verdade; senão o acorde simples ganha (menos piscada).
      const seventhBonus =
        template.notes.length > 3 ? -0.04 : 0;
      const score =
        dot / (norm * Math.sqrt(templateNorm)) -
        0.35 * (outside / total) +
        seventhBonus;
      if (!best || score > best.score) {
        second = best ? best.score : second;
        best = { root, quality: template.quality, score };
      } else if (score > second) {
        second = score;
      }
    }
  }
  if (!best) return null;
  const confidence = Math.max(
    0,
    Math.min(1, (best.score - second) * 4 + best.score * 0.5)
  );
  return { ...best, confidence };
}

export type ChordWindow = {
  time: number;
  chroma: number[] | null;
};

/**
 * Janelas -> trechos: suaviza com voto da vizinhança (não pisca),
 * junta trechos iguais e absorve trechos curtos demais (<1 s).
 */
export function chordSegmentsFromWindows(
  windows: ChordWindow[],
  windowSeconds: number,
  duration: number
): ChordSegment[] {
  const estimates = windows.map((w) =>
    w.chroma ? estimateChord(w.chroma) : null
  );
  const smoothed = estimates.map((estimate, i) => {
    if (!estimate) return null;
    const votes = new Map<string, { count: number; estimate: NonNullable<typeof estimate> }>();
    for (let j = Math.max(0, i - 1); j <= Math.min(estimates.length - 1, i + 1); j++) {
      const other = estimates[j];
      if (!other) continue;
      const key = `${other.root}|${other.quality}`;
      const entry = votes.get(key) ?? { count: 0, estimate: other };
      entry.count += j === i ? 2 : 1;
      votes.set(key, entry);
    }
    let winner = estimate;
    let bestCount = -1;
    votes.forEach((entry) => {
      if (entry.count > bestCount) {
        bestCount = entry.count;
        winner = entry.estimate;
      }
    });
    return winner;
  });
  const segments: ChordSegment[] = [];
  smoothed.forEach((estimate, i) => {
    if (!estimate) return;
    const start = windows[i].time;
    const end = Math.min(duration, start + windowSeconds);
    const last = segments[segments.length - 1];
    if (
      last &&
      last.root === estimate.root &&
      last.quality === estimate.quality &&
      Math.abs(last.end - start) <= windowSeconds * 1.5
    ) {
      last.end = end;
      last.confidence = Math.max(last.confidence, estimate.confidence);
    } else {
      segments.push({
        start,
        end,
        root: estimate.root,
        quality: estimate.quality,
        confidence: estimate.confidence,
      });
    }
  });
  // Trecho curto entre dois iguais some; curto solto junta no vizinho.
  const cleaned: ChordSegment[] = [];
  for (const segment of segments) {
    const last = cleaned[cleaned.length - 1];
    if (last && segment.end - segment.start < 1) {
      last.end = segment.end;
      continue;
    }
    if (
      last &&
      last.root === segment.root &&
      last.quality === segment.quality
    ) {
      last.end = segment.end;
      continue;
    }
    cleaned.push({ ...segment });
  }
  return cleaned;
}

export type ChordSourceTrack = {
  channels: Float32Array[];
  sampleRate: number;
  /** Mapeia tempo musical -> tempo dentro do arquivo (corte/esticar). */
  musicalToBufferTime: (musicalSeconds: number) => number | null;
};

/**
 * Análise completa em janelas de 0,5 s, cedendo a thread entre
 * blocos para não travar a mesa em música longa.
 */
export async function analyzeChords(
  tracks: ChordSourceTrack[],
  duration: number,
  isCancelled: () => boolean = () => false
): Promise<ChordSegment[]> {
  const windowSeconds = 0.5;
  const windows: ChordWindow[] = [];
  const count = Math.max(0, Math.floor(duration / windowSeconds));
  for (let i = 0; i < count; i++) {
    if (isCancelled()) return [];
    const time = i * windowSeconds + windowSeconds / 2;
    const accumulator = new Array(12).fill(0);
    let frames = 0;
    for (const track of tracks) {
      const bufferTime = track.musicalToBufferTime(time);
      if (bufferTime === null) continue;
      const frame = chromaForFrame(
        track.channels,
        track.sampleRate,
        bufferTime * track.sampleRate
      );
      if (!frame) continue;
      const weight = Math.min(1, frame.rms / 0.08);
      for (let pc = 0; pc < 12; pc++) {
        accumulator[pc] += frame.chroma[pc] * weight;
      }
      frames++;
    }
    windows.push({
      time: i * windowSeconds,
      chroma: frames > 0 ? accumulator : null,
    });
    if (i % 40 === 39) {
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  }
  return chordSegmentsFromWindows(windows, windowSeconds, duration);
}

/** Correções manuais guardadas: chave do conjunto + início do trecho. */
export type ChordCorrections = Record<
  string,
  { root: number; quality: ChordQuality }
>;

export function chordCorrectionKey(signature: string, start: number): string {
  return `${signature}|${Math.round(start * 2) / 2}`;
}

export function sanitizeChordCorrections(raw: unknown): ChordCorrections {
  if (!raw || typeof raw !== "object") return {};
  const out: ChordCorrections = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!value || typeof value !== "object") continue;
    const v = value as Record<string, unknown>;
    if (
      typeof v.root === "number" &&
      v.root >= 0 &&
      v.root <= 11 &&
      (v.quality === "maior" ||
        v.quality === "menor" ||
        v.quality === "7" ||
        v.quality === "m7")
    ) {
      out[key] = { root: Math.round(v.root), quality: v.quality };
    }
  }
  return out;
}
