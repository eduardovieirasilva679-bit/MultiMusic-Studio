// Detecção automática de seções por heurística de energia/atividade.
//
// IMPORTANTE (honestidade): isto NÃO entende a música. Ele só percebe onde
// a energia e o conjunto de faixas ativas mudam de forma sustentada e chuta
// nomes prováveis (intro/verso/refrão/ponte/final). O resultado é uma
// sugestão editável para o usuário conferir e ajustar — a UI deixa isso claro.

export interface TrackWindows {
  duration: number;
  /** RMS por janela (janela = windowSeconds), do início da faixa. */
  rms: number[];
}

export interface DetectedSection {
  name: string;
  /** Início da seção em segundos. */
  time: number;
}

export interface SectionDetectionOptions {
  windowSeconds?: number;
  /** Distância mínima entre fronteiras, em segundos. */
  minSectionSeconds?: number;
  maxSections?: number;
}

function percentile(values: number[], p: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(
    sorted.length - 1,
    Math.max(0, Math.floor(p * sorted.length))
  );
  return sorted[index];
}

function mean(values: number[]): number {
  return values.length ? values.reduce((s, v) => s + v, 0) / values.length : 0;
}

function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  const length = Math.min(a.length, b.length);
  for (let i = 0; i < length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

interface WindowFeatures {
  /** Vetor por janela: [energia total, fração de faixas ativas, RMS normalizado por faixa...]. */
  features: number[][];
  /** Energia total normalizada (0..~1) por janela, para rotulagem. */
  energy: number[];
  windowSeconds: number;
  duration: number;
}

function buildFeatures(
  tracks: TrackWindows[],
  windowSeconds: number
): WindowFeatures {
  const duration = tracks.length
    ? Math.max(...tracks.map((t) => t.duration))
    : 0;
  const windowCount = Math.max(0, Math.ceil(duration / windowSeconds));
  // Normaliza cada faixa pelo seu próprio nível típico alto, para uma faixa
  // gravada baixa ainda contar como "ativa" e uma alta não dominar tudo.
  const trackScales = tracks.map((track) => {
    const scale = percentile(track.rms.filter((v) => v > 0), 0.9);
    return scale > 0 ? scale : 1;
  });
  const rawEnergy: number[] = [];
  for (let w = 0; w < windowCount; w++) {
    let sumSquares = 0;
    tracks.forEach((track) => {
      const rms = track.rms[w] ?? 0;
      sumSquares += rms * rms;
    });
    rawEnergy.push(Math.sqrt(sumSquares));
  }
  const energyScale = percentile(rawEnergy.filter((v) => v > 0), 0.9) || 1;

  const features: number[][] = [];
  const energy: number[] = [];
  for (let w = 0; w < windowCount; w++) {
    const perTrack = tracks.map((track, i) =>
      Math.min(1.5, (track.rms[w] ?? 0) / trackScales[i])
    );
    const activeRatio = tracks.length
      ? perTrack.filter((v) => v > 0.08).length / tracks.length
      : 0;
    const normalizedEnergy = Math.min(1.5, rawEnergy[w] / energyScale);
    energy.push(normalizedEnergy);
    // Energia e atividade pesam mais que cada faixa individual.
    features.push([normalizedEnergy * 1.5, activeRatio * 1.5, ...perTrack]);
  }
  return { features, energy, windowSeconds, duration };
}

function meanVector(vectors: number[][]): number[] {
  if (vectors.length === 0) return [];
  const size = vectors[0].length;
  const result = new Array<number>(size).fill(0);
  vectors.forEach((vector) => {
    for (let i = 0; i < size; i++) result[i] += vector[i] / vectors.length;
  });
  return result;
}

function euclidean(a: number[], b: number[]): number {
  let sum = 0;
  const length = Math.min(a.length, b.length);
  for (let i = 0; i < length; i++) sum += (a[i] - b[i]) ** 2;
  return Math.sqrt(sum);
}

/** Curva de novidade: distância entre os ~4s anteriores e os ~4s seguintes. */
function noveltyCurve(features: number[][], windowSeconds: number): number[] {
  const context = Math.max(2, Math.round(4 / windowSeconds));
  const novelty = new Array<number>(features.length).fill(0);
  for (let i = context; i < features.length - context; i++) {
    const before = meanVector(features.slice(i - context, i));
    const after = meanVector(features.slice(i, i + context));
    novelty[i] = euclidean(before, after);
  }
  // Suavização leve para não reagir a um pico isolado de 0,5s.
  return novelty.map((value, i) => {
    const from = Math.max(0, i - 1);
    const to = Math.min(novelty.length, i + 2);
    return mean(novelty.slice(from, to));
  });
}

function pickBoundaries(
  novelty: number[],
  windowSeconds: number,
  duration: number,
  minSectionSeconds: number,
  maxSections: number
): number[] {
  const context = Math.max(2, Math.round(4 / windowSeconds));
  const minGapWindows = Math.max(1, Math.round(minSectionSeconds / windowSeconds));
  const edgeWindows = Math.max(context, Math.round(6 / windowSeconds));
  const candidates: { index: number; value: number }[] = [];
  for (let i = edgeWindows; i < novelty.length - edgeWindows; i++) {
    const isLocalMax =
      novelty[i] >= novelty[i - 1] && novelty[i] >= novelty[i + 1];
    if (isLocalMax && novelty[i] > 0) {
      candidates.push({ index: i, value: novelty[i] });
    }
  }
  if (candidates.length === 0) return [];

  // Limiar adaptativo: fração do pico mais forte, com piso absoluto para
  // música uniforme (novidade perto de zero) não gerar seções inventadas.
  const maxValue = Math.max(...candidates.map((c) => c.value));
  const threshold = Math.max(0.22, maxValue * 0.35);
  const strong = candidates
    .filter((c) => c.value >= threshold)
    .sort((a, b) => b.value - a.value);

  const chosen: number[] = [];
  for (const candidate of strong) {
    if (chosen.length >= maxSections - 1) break;
    const time = candidate.index * windowSeconds;
    if (time < 6 || duration - time < 6) continue;
    if (chosen.every((other) => Math.abs(other - candidate.index) >= minGapWindows)) {
      chosen.push(candidate.index);
    }
  }
  return chosen.sort((a, b) => a - b).map((index) => index * windowSeconds);
}

interface SegmentInfo {
  start: number;
  end: number;
  energy: number;
  featureMean: number[];
}

function labelSegments(segments: SegmentInfo[]): string[] {
  if (segments.length === 1) return ["SEÇÃO 1"];
  const energies = segments.map((s) => s.energy);
  const highEnergy = percentile(energies, 0.7);
  const medianEnergy = percentile(energies, 0.5);

  // Trecho repetido: parecido com outro trecho não vizinho, duração similar.
  const repeated = segments.map((segment, i) =>
    segments.some((other, j) => {
      if (Math.abs(i - j) < 2) return false;
      const durationRatio =
        (segment.end - segment.start) / Math.max(0.1, other.end - other.start);
      return (
        durationRatio > 0.55 &&
        durationRatio < 1.8 &&
        cosineSimilarity(segment.featureMean, other.featureMean) > 0.92
      );
    })
  );

  const names: (string | null)[] = segments.map(() => null);
  const first = segments[0];
  const last = segments[segments.length - 1];
  if (first.end - first.start <= 24 || first.energy < medianEnergy) {
    names[0] = "INTRO";
  }
  if (
    segments.length > 2 &&
    (last.end - last.start <= 24 || last.energy < medianEnergy)
  ) {
    names[segments.length - 1] = "FINAL";
  }

  // Refrão provável: repetido e/ou energia alta (sem marcar intro/final).
  segments.forEach((segment, i) => {
    if (names[i]) return;
    if (repeated[i] || segment.energy >= highEnergy) names[i] = "REFRÃO";
  });

  const chorusCount = names.filter((n) => n === "REFRÃO").length;
  let chorusesSeen = 0;
  segments.forEach((segment, i) => {
    if (names[i] === "REFRÃO") chorusesSeen += 1;
    if (names[i]) return;
    const nextIsChorus = names[i + 1] === "REFRÃO";
    if (chorusCount >= 2 && chorusesSeen >= 2 && !repeated[i]) {
      names[i] = "PONTE";
    } else if (nextIsChorus) {
      names[i] = "PRÉ-REFRÃO";
    } else {
      names[i] = "VERSO";
    }
  });

  return names.map((name, i) => name ?? `SEÇÃO ${i + 1}`);
}

/**
 * Sugere seções a partir das janelas de RMS das faixas.
 * Retorna sempre pelo menos uma seção começando em 0.
 */
export function detectSections(
  tracks: TrackWindows[],
  options: SectionDetectionOptions = {}
): DetectedSection[] {
  const windowSeconds = options.windowSeconds ?? 0.5;
  const minSectionSeconds = options.minSectionSeconds ?? 8;
  const maxSections = Math.max(1, options.maxSections ?? 10);
  const usable = tracks.filter((t) => t.duration > 0 && t.rms.length > 0);
  if (usable.length === 0) return [];
  const duration = Math.max(...usable.map((t) => t.duration));
  if (duration < 24) return [{ name: "SEÇÃO 1", time: 0 }];

  const { features, energy } = buildFeatures(usable, windowSeconds);
  const novelty = noveltyCurve(features, windowSeconds);
  const boundaries = pickBoundaries(
    novelty,
    windowSeconds,
    duration,
    minSectionSeconds,
    maxSections
  );
  const starts = [0, ...boundaries];
  const segments: SegmentInfo[] = starts.map((start, i) => {
    const end = i + 1 < starts.length ? starts[i + 1] : duration;
    const fromWindow = Math.floor(start / windowSeconds);
    const toWindow = Math.max(fromWindow + 1, Math.floor(end / windowSeconds));
    return {
      start,
      end,
      energy: mean(energy.slice(fromWindow, toWindow)),
      featureMean: meanVector(features.slice(fromWindow, toWindow)),
    };
  });
  const names = labelSegments(segments);
  return segments.map((segment, i) => ({
    name: names[i],
    time: Math.round(segment.start * 10) / 10,
  }));
}
