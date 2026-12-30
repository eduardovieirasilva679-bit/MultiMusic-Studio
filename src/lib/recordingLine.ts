/* Linha de gravação ao vivo (picos estilo CapCut) e limite de
   duração da gravação: no máximo 7 minutos por gravação, com
   contagem regressiva, aviso no último minuto e parada automática
   salvando o que foi gravado. Vale na mesa e em Criar faixa. */

export const MAX_RECORD_SECONDS = 7 * 60; // 7:00
export const RECORD_WARN_SECONDS = 60; // aviso no último minuto
/* Cada barrinha da linha guarda o pico de ~80 ms de som. */
export const PEAK_BUCKET_MS = 80;

export function recordRemainingSeconds(elapsedSeconds: number): number {
  return Math.max(0, MAX_RECORD_SECONDS - Math.max(0, elapsedSeconds));
}

export function recordNearLimit(elapsedSeconds: number): boolean {
  const remaining = recordRemainingSeconds(elapsedSeconds);
  return remaining > 0 && remaining <= RECORD_WARN_SECONDS;
}

export function recordLimitReached(elapsedSeconds: number): boolean {
  return elapsedSeconds >= MAX_RECORD_SECONDS;
}

/* "6:32" a partir de segundos (contagem regressiva). */
export function formatCountdown(seconds: number): string {
  const total = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${minutes}:${String(rest).padStart(2, "0")}`;
}

/* Pico (0..1+) de um bloco de amostras. */
export function blockPeak(samples: ArrayLike<number>): number {
  let peak = 0;
  for (let i = 0; i < samples.length; i++) {
    const value = Math.abs(samples[i]);
    if (value > peak) peak = value;
  }
  return peak;
}

/* Acrescenta o pico do instante à linha, sem crescer sem fim:
   7 minutos a 80 ms dão ~5250 barrinhas, teto com folga. */
export function appendPeak(peaks: number[], peak: number): number[] {
  const next = peaks.length >= 6000 ? peaks.slice(peaks.length - 5999) : peaks.slice();
  next.push(Math.max(0, Math.min(1.5, peak)));
  return next;
}

/* Quais picos cabem na largura da tela: os mais recentes, rolando
   como no CapCut quando a linha enche. */
export function visiblePeaks(peaks: number[], maxBars: number): number[] {
  if (maxBars <= 0) return [];
  return peaks.length <= maxBars ? peaks.slice() : peaks.slice(peaks.length - maxBars);
}

export function isClipping(peak: number): boolean {
  return peak >= 0.99;
}

/* Base importada para gravar em cima: trechos ouvidos durante a
   gravação (pausar/continuar gera vários trechos). */
export interface BaseSegment {
  /** Segundo da gravação em que o trecho começa. */
  takeStart: number;
  /** Segundo da base em que o trecho começa. */
  baseStart: number;
  /** Duração do trecho ouvido, em segundos. */
  duration: number;
}

/* Mistura a base nos canais gravados, alinhada pelos trechos
   ouvidos, reamostrando a base para a taxa da gravação. O arquivo
   final tem a duração da gravação (base cortada no fim dela). */
export function mixBaseIntoTake(
  takeChannels: Float32Array[],
  baseChannels: Float32Array[],
  baseSampleRate: number,
  takeSampleRate: number,
  segments: BaseSegment[],
  baseGain = 1
): Float32Array[] {
  const outCount = Math.max(1, Math.min(2, Math.max(takeChannels.length, baseChannels.length)));
  const length = takeChannels[0]?.length ?? 0;
  const out: Float32Array[] = [];
  for (let ch = 0; ch < outCount; ch++) {
    const src = takeChannels[Math.min(ch, takeChannels.length - 1)] ?? new Float32Array(length);
    out.push(Float32Array.from(src.subarray(0, length)));
  }
  if (baseChannels.length === 0 || baseSampleRate <= 0 || takeSampleRate <= 0) return out;
  for (const seg of segments) {
    if (!(seg.duration > 0)) continue;
    const startSample = Math.max(0, Math.round(seg.takeStart * takeSampleRate));
    const segSamples = Math.round(seg.duration * takeSampleRate);
    for (let i = 0; i < segSamples && startSample + i < length; i++) {
      const basePos = (seg.baseStart + i / takeSampleRate) * baseSampleRate;
      const idx = Math.floor(basePos);
      const frac = basePos - idx;
      for (let ch = 0; ch < outCount; ch++) {
        const base = baseChannels[Math.min(ch, baseChannels.length - 1)];
        const a = base[idx] ?? 0;
        const b = base[idx + 1] ?? a;
        out[ch][startSample + i] += (a + (b - a) * frac) * baseGain;
      }
    }
  }
  return out;
}
