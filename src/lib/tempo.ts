// Lógica pura de tempo/BPM/metronomo, testável sem navegador.
// Convenção: os tempos da música (posição, marcadores, A/B) são sempre em
// segundos do arquivo original. Mudar o BPM alvo muda a taxa de reprodução
// (playbackRate); o tempo de parede é o tempo musical dividido pela taxa.

import { clamp, visualPosition } from "./audioMath";
import type { LoopConfig } from "./audioMath";

export const MIN_BPM = 30;
export const MAX_BPM = 300;
export const MIN_RATE = 0.5;
export const MAX_RATE = 2;

export function clampBpm(bpm: number): number {
  if (!Number.isFinite(bpm)) return 120;
  // BPM alvo aceita decimal (ex.: 128,5 digitado); duas casas bastam
  // para o valor ser exato sem ruído de ponto flutuante na tela.
  return clamp(Math.round(bpm * 100) / 100, MIN_BPM, MAX_BPM);
}

/** Lê um BPM digitado ("128", "128.5" ou "128,5"); null se inválido. */
export function parseBpmInput(text: string): number | null {
  const cleaned = text.trim().replace(/\s+/g, "").replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(cleaned)) return null;
  const value = Number(cleaned);
  return Number.isFinite(value) ? value : null;
}

/** Formata BPM para a tela em pt-BR, sem zeros à toa (128,5 / 128). */
export function formatBpm(bpm: number): string {
  const rounded = Math.round(clampBpm(bpm) * 100) / 100;
  return String(rounded).replace(".", ",");
}

/** Taxa de reprodução a partir do BPM original e do alvo, com clamp seguro. */
export function playbackRateFor(originalBpm: number, targetBpm: number): number {
  const original = clampBpm(originalBpm);
  const target = clampBpm(targetBpm);
  return clamp(target / original, MIN_RATE, MAX_RATE);
}

/** BPM efetivamente tocado depois do clamp da taxa. */
export function effectiveBpm(originalBpm: number, targetBpm: number): number {
  return clampBpm(originalBpm) * playbackRateFor(originalBpm, targetBpm);
}

/** Segundos de música por tempo (semínima) no BPM original. */
export function secondsPerBeat(originalBpm: number): number {
  return 60 / clampBpm(originalBpm);
}

export interface MusicalPosition {
  /** Compasso atual, começando em 1. */
  bar: number;
  /** Tempo dentro do compasso, de 1 até beatsPerBar. */
  beat: number;
  /** Total de tempos decorridos desde o deslocamento (pode ser fracionário). */
  totalBeats: number;
}

/**
 * Compasso/tempo a partir da posição em segundos da música.
 * offsetSeconds é onde cai o tempo 1 do primeiro compasso (padrão 0).
 */
export function musicalPosition(
  positionSeconds: number,
  originalBpm: number,
  beatsPerBar: number,
  offsetSeconds = 0
): MusicalPosition {
  const beats = clamp(Math.floor(beatsPerBar) || 4, 1, 16);
  const safePosition = Number.isFinite(positionSeconds) ? positionSeconds : 0;
  const safeOffset = Number.isFinite(offsetSeconds) ? offsetSeconds : 0;
  const elapsed = Math.max(0, safePosition - Math.max(0, safeOffset));
  const totalBeats = elapsed / secondsPerBeat(originalBpm);
  const wholeBeats = Math.floor(totalBeats + 1e-9);
  return {
    bar: Math.floor(wholeBeats / beats) + 1,
    beat: (wholeBeats % beats) + 1,
    totalBeats,
  };
}

/**
 * BPM a partir dos instantes dos toques (tap tempo), em milissegundos.
 * Usa só os toques recentes e ignora pausas longas entre eles.
 */
export function tapTempoBpm(tapTimesMs: number[]): number | null {
  // Toque com instante inválido (NaN/Infinity) não pode envenenar a
  // média e devolver NaN como BPM.
  const finite = tapTimesMs.filter((t) => Number.isFinite(t));
  if (finite.length < 2) return null;
  const sorted = [...finite].sort((a, b) => a - b);
  // Recomeça a contagem depois de uma pausa maior que 2s entre toques.
  let start = 0;
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] - sorted[i - 1] > 2000) start = i;
  }
  const taps = sorted.slice(start).slice(-8);
  if (taps.length < 2) return null;
  const intervals: number[] = [];
  for (let i = 1; i < taps.length; i++) {
    const interval = taps[i] - taps[i - 1];
    if (interval > 0) intervals.push(interval);
  }
  if (intervals.length === 0) return null;
  const avg = intervals.reduce((s, v) => s + v, 0) / intervals.length;
  if (!(avg > 0) || !Number.isFinite(avg)) return null;
  return Math.round(clampBpm(60000 / avg));
}

export interface ClickEvent {
  /** Instante do clique em segundos musicais decorridos desde o play. */
  elapsedMusical: number;
  /** Posição na música (segundos do arquivo) onde o clique cai. */
  position: number;
  /** Tempo dentro do compasso (1..beatsPerBar). */
  beat: number;
  /** Compasso (começando em 1) na posição do clique. */
  bar: number;
  /** true no primeiro tempo do compasso. */
  accent: boolean;
  /** true quando é subdivisão (não é o tempo principal). */
  subdivision: boolean;
}

interface Segment {
  /** Início/fim em segundos musicais decorridos desde o play. */
  fromElapsed: number;
  toElapsed: number;
  /** Posição na música no início do trecho (avança 1:1 com o decorrido). */
  fromPosition: number;
}

/**
 * Trechos lineares posição×decorrido que intersectam a janela pedida,
 * considerando a repetição A/B (inclusive infinita, gerada sob demanda).
 */
function segmentsInWindow(
  startAt: number,
  longest: number,
  loop: LoopConfig | null,
  fromElapsed: number,
  toElapsed: number
): Segment[] {
  const segments: Segment[] = [];
  const push = (fromE: number, toE: number, fromPos: number) => {
    if (toE <= fromE) return;
    if (toE < fromElapsed || fromE > toElapsed) return;
    segments.push({ fromElapsed: fromE, toElapsed: toE, fromPosition: fromPos });
  };

  const loopLength = loop ? loop.end - loop.start : 0;
  // Loop degenerado (comprimento ~0, NaN ou adicional inválido):
  // sem a guarda, gerar os ciclos da janela virava laço praticamente
  // infinito e travava a tela. Toca normal, sem repetir.
  if (
    !loop ||
    loop.additional === 0 ||
    !Number.isFinite(loop.start) ||
    !Number.isFinite(loop.end) ||
    !(loopLength > 0.01) ||
    Number.isNaN(loop.additional) ||
    loop.additional < 0
  ) {
    push(0, Math.max(0, longest - startAt), startAt);
    return segments;
  }

  const firstBoundary = loop.end - startAt;
  // Primeira passagem: do início até o B.
  push(0, Math.max(0, firstBoundary), startAt);
  if (loop.additional === Infinity) {
    // Gera só os ciclos que intersectam a janela.
    const firstCycle = Math.max(
      0,
      Math.floor((fromElapsed - firstBoundary) / loopLength)
    );
    const lastCycle = Math.max(
      firstCycle,
      Math.ceil((toElapsed - firstBoundary) / loopLength)
    );
    for (let cycle = firstCycle; cycle <= lastCycle; cycle++) {
      const fromE = firstBoundary + cycle * loopLength;
      push(fromE, fromE + loopLength, loop.start);
    }
    return segments;
  }

  // Só os ciclos que intersectam a janela (adicional enorme não
  // gera milhões de trechos fora dela).
  const firstFiniteCycle = Math.max(
    0,
    Math.floor((fromElapsed - firstBoundary) / loopLength)
  );
  const lastFiniteCycle = Math.min(
    Math.floor(loop.additional) - 1,
    Math.ceil((toElapsed - firstBoundary) / loopLength)
  );
  for (let cycle = firstFiniteCycle; cycle <= lastFiniteCycle; cycle++) {
    const fromE = firstBoundary + cycle * loopLength;
    push(fromE, fromE + loopLength, loop.start);
  }
  const endElapsed = firstBoundary + loop.additional * loopLength;
  if (loop.finish === "continue") {
    push(endElapsed, endElapsed + Math.max(0, longest - loop.end), loop.end);
  }
  return segments;
}

function programSegmentsInWindow(
  program: ProgramClickSegment[],
  fromElapsed: number,
  toElapsed: number
): Segment[] {
  const segments: Segment[] = [];
  for (const seg of program) {
    if (!seg.infinite) {
      if (seg.elapsedEnd < fromElapsed || seg.elapsedStart > toElapsed) continue;
      segments.push({
        fromElapsed: seg.elapsedStart,
        toElapsed: seg.elapsedEnd,
        fromPosition: seg.musicalStart,
      });
      continue;
    }
    const length = seg.musicalEnd - seg.musicalStart;
    // Trecho infinito degenerado (~0): gerar ciclos travaria.
    if (!(length > 0.01) || !Number.isFinite(seg.elapsedStart)) continue;
    const firstCycle = Math.max(
      0,
      Math.floor((fromElapsed - seg.elapsedStart) / length)
    );
    const lastCycle = Math.max(
      firstCycle,
      Math.ceil((toElapsed - seg.elapsedStart) / length)
    );
    for (let cycle = firstCycle; cycle <= lastCycle; cycle++) {
      const fromE = seg.elapsedStart + cycle * length;
      segments.push({
        fromElapsed: fromE,
        toElapsed: fromE + length,
        fromPosition: seg.musicalStart,
      });
    }
  }
  return segments;
}

/**
 * Cliques do metrônomo cujos instantes (em segundos musicais decorridos
 * desde o play) caem em (fromElapsed, toElapsed]. Inclui o instante 0
 * quando fromElapsed < 0, para o clique inicial não se perder.
 * A grade de tempos é definida pelo BPM original e pelo deslocamento;
 * a taxa de reprodução só muda quando cada clique soa no relógio real.
 */
export interface ProgramClickSegment {
  musicalStart: number;
  musicalEnd: number;
  elapsedStart: number;
  elapsedEnd: number;
  infinite?: boolean;
}

export function clickEventsInWindow(opts: {
  startAt: number;
  longest: number;
  loop: LoopConfig | null;
  /** Programação de repetições (vários blocos); substitui o loop único. */
  programSegments?: ProgramClickSegment[] | null;
  originalBpm: number;
  beatsPerBar: number;
  subdivision: number;
  offsetSeconds?: number;
  fromElapsed: number;
  toElapsed: number;
}): ClickEvent[] {
  const {
    startAt,
    longest,
    loop,
    originalBpm,
    beatsPerBar,
    subdivision,
    fromElapsed,
    toElapsed,
  } = opts;
  const offset = Math.max(0, opts.offsetSeconds ?? 0);
  const beats = clamp(Math.floor(beatsPerBar) || 4, 1, 16);
  const sub = clamp(Math.floor(subdivision) || 1, 1, 4);
  const gridStep = secondsPerBeat(originalBpm) / sub;
  if (
    !(gridStep > 0) ||
    !Number.isFinite(fromElapsed) ||
    !Number.isFinite(toElapsed) ||
    !Number.isFinite(startAt) ||
    !Number.isFinite(longest) ||
    toElapsed < fromElapsed
  ) {
    return [];
  }

  const events: ClickEvent[] = [];
  const segments = opts.programSegments
    ? programSegmentsInWindow(opts.programSegments, fromElapsed, toElapsed)
    : segmentsInWindow(startAt, longest, loop, fromElapsed, toElapsed);
  for (const segment of segments) {
    const segFromPos = segment.fromPosition;
    const segToPos = segFromPos + (segment.toElapsed - segment.fromElapsed);
    // Índices da grade (posição = offset + g*gridStep) dentro do trecho.
    const firstG = Math.ceil((segFromPos - offset) / gridStep - 1e-9);
    // Exclui a grade exatamente no fim do trecho: o próximo trecho (volta ao A
    // ou continuação do B) já gera o clique daquele instante, sem duplicar.
    const lastG = Math.floor((segToPos - offset) / gridStep - 1e-7);
    for (let g = Math.max(0, firstG); g <= lastG; g++) {
      const position = offset + g * gridStep;
      const elapsedMusical = segment.fromElapsed + (position - segFromPos);
      const include =
        elapsedMusical > fromElapsed + 1e-9 ||
        (fromElapsed < 0 && elapsedMusical >= 0 && elapsedMusical <= 1e-9);
      if (!include || elapsedMusical > toElapsed + 1e-9) continue;
      const beatIndex = Math.floor(g / sub);
      events.push({
        elapsedMusical,
        position,
        beat: (beatIndex % beats) + 1,
        bar: Math.floor(beatIndex / beats) + 1,
        accent: g % (sub * beats) === 0,
        subdivision: g % sub !== 0,
      });
    }
  }
  return events.sort((a, b) => a.elapsedMusical - b.elapsedMusical);
}

/** Posição visual considerando a taxa: decorrido musical = parede × taxa. */
export function visualPositionAtRate(
  elapsedWall: number,
  rate: number,
  startAt: number,
  loop: LoopConfig | null
): number {
  return visualPosition(elapsedWall * rate, startAt, loop);
}
