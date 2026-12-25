// Funções puras de tempo/repetição/waveform, separadas para poderem ser
// testadas sem navegador nem Web Audio (ver audioMath.test.ts).

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "00:00";
  const safe = Math.floor(seconds);
  const minutes = Math.floor(safe / 60);
  const remaining = safe % 60;
  return `${String(minutes).padStart(2, "0")}:${String(remaining).padStart(2, "0")}`;
}

/** Aceita "1.5" e "1,5" (pt-BR). Retorna null para vazio/inválido (nunca NaN). */
export function parseSecondsInput(raw: string): number | null {
  const normalized = raw.trim().replace(",", ".");
  if (normalized === "") return null;
  const value = Number(normalized);
  return Number.isFinite(value) ? value : null;
}

export interface RepeatTrackInfo {
  name: string;
  duration: number;
  repeat: boolean;
}

export interface RepeatValidation {
  errors: string[];
  warnings: string[];
}

export function validateRepeat(opts: {
  enabled: boolean;
  selectedOnly: boolean;
  start: number | null;
  end: number | null;
  longest: number;
  tracks: RepeatTrackInfo[];
}): RepeatValidation {
  const errors: string[] = [];
  const warnings: string[] = [];
  if (!opts.enabled) return { errors, warnings };

  const { start, end, longest, tracks } = opts;
  if (start === null) errors.push("Informe o ponto A (início da repetição) em segundos.");
  if (end === null) errors.push("Informe o ponto B (final da repetição) em segundos.");
  if (start !== null && start < 0) errors.push("O ponto A não pode ser negativo.");
  if (start !== null && end !== null && end <= start) {
    errors.push("O ponto B precisa ser maior que o ponto A.");
  }
  if (tracks.length === 0) {
    errors.push("Importe pelo menos uma faixa para usar a repetição A/B.");
  } else if (end !== null && end > longest) {
    errors.push(
      `O ponto B (${formatTime(end)}) passa da duração da faixa mais longa (${formatTime(longest)}).`
    );
  }
  if (errors.length > 0) return { errors, warnings };

  const candidates = opts.selectedOnly ? tracks.filter((t) => t.repeat) : tracks;
  if (opts.selectedOnly && candidates.length === 0) {
    errors.push("Marque REPETIR em pelo menos uma faixa ou desative “somente faixas selecionadas”.");
    return { errors, warnings };
  }
  const tooShort = candidates.filter((t) => end !== null && t.duration < end);
  const canRepeat = candidates.filter((t) => end !== null && t.duration >= end);
  if (canRepeat.length === 0) {
    errors.push("Nenhuma faixa selecionada alcança o ponto B, então nada repetiria.");
  } else if (tooShort.length > 0) {
    warnings.push(
      `Estas faixas são mais curtas que o ponto B e não vão repetir: ${tooShort
        .map((t) => t.name)
        .join(", ")}.`
    );
  }
  return { errors, warnings };
}

export interface LoopConfig {
  start: number; // A
  end: number; // B
  /** Repetições adicionais além da primeira passagem. Infinity = infinito. */
  additional: number;
  finish: "continue" | "stop";
}

/** Segundos (desde o play) em que as repetições terminam e a música segue do B. */
export function repeatEndElapsed(startAt: number, loop: LoopConfig): number {
  const loopLength = loop.end - loop.start;
  return loop.end - startAt + loop.additional * loopLength;
}

/** Posição visual na linha do tempo a partir do tempo decorrido desde o play. */
export function visualPosition(
  elapsed: number,
  startAt: number,
  loop: LoopConfig | null
): number {
  if (!loop || loop.additional === 0) return startAt + elapsed;
  const firstBoundaryElapsed = loop.end - startAt;
  if (elapsed < firstBoundaryElapsed) return startAt + elapsed;
  const loopLength = loop.end - loop.start;
  const endElapsed = repeatEndElapsed(startAt, loop);
  if (elapsed < endElapsed) {
    return loop.start + ((elapsed - firstBoundaryElapsed) % loopLength);
  }
  return loop.end + (elapsed - endElapsed);
}

/**
 * Duração total real da reprodução (tempo de relógio), incluindo as
 * repetições finitas e a continuação depois do B. Infinity se loop infinito.
 */
export function wallDuration(
  startAt: number,
  tracks: { duration: number; canRepeat: boolean }[],
  loop: LoopConfig | null
): number {
  if (loop && loop.additional === Infinity) return Infinity;
  if (!loop) {
    return Math.max(0, ...tracks.map((t) => t.duration - startAt));
  }
  // additional = 0 é o plano de 1x: uma passagem só, parando no B se
  // finish = "stop" (a seleção de faixas da passagem ainda vale).
  const endElapsed = repeatEndElapsed(startAt, loop);
  if (loop.finish === "stop") return endElapsed;
  return Math.max(
    0,
    ...tracks.map((t) =>
      t.canRepeat
        ? endElapsed + Math.max(0, t.duration - loop.end)
        : t.duration - startAt
    )
  );
}

/** Picos reais (0..1) por trecho, a partir dos canais decodificados. */
export function computePeaks(channels: Float32Array[], buckets = 64): number[] {
  const length = channels[0]?.length ?? 0;
  if (length === 0) return Array.from({ length: buckets }, () => 0);
  const peaks: number[] = [];
  const perBucket = Math.max(1, Math.floor(length / buckets));
  for (let b = 0; b < buckets; b++) {
    let peak = 0;
    const from = b * perBucket;
    const to = Math.min(length, from + perBucket);
    // Passo para não varrer milhões de amostras à toa em arquivos longos.
    const step = Math.max(1, Math.floor((to - from) / 2000));
    for (const channel of channels) {
      for (let i = from; i < to; i += step) {
        const v = Math.abs(channel[i]);
        if (v > peak) peak = v;
      }
    }
    peaks.push(clamp(peak, 0, 1));
  }
  return peaks;
}

/**
 * Memória estimada de um AudioBuffer decodificado: amostras Float32
 * (4 bytes) por canal. É o que pesa no celular/iPad com muitas faixas.
 */
export function decodedMemoryBytes(frames: number, channels: number): number {
  if (!Number.isFinite(frames) || !Number.isFinite(channels)) return 0;
  return Math.max(0, Math.floor(frames)) * Math.max(0, Math.floor(channels)) * 4;
}

export function formatMemory(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 MB";
  const mb = bytes / (1024 * 1024);
  if (mb < 1) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  if (mb < 1024) return `${Math.round(mb)} MB`;
  return `${(mb / 1024).toFixed(1).replace(".", ",")} GB`;
}
