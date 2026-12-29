// Detecção automática do tom da música (a "máquina que ouve o áudio
// e diz o tom"): cromagrama (energia por classe de nota) acumulado em
// janelas espalhadas pelas faixas + correlação com os perfis de
// tonalidade de Krumhansl–Schmuckler (maior e menor, 12 rotações).
//
// Honestidade: silêncio, ruído e percussão sozinha geram cromagrama
// "chapado", correlação baixa e margem pequena — nesses casos o
// resultado é null ("Tom: —" na tela), nunca um tom inventado.

export type KeyMode = "maior" | "menor";

export type KeyDetection = {
  /** Classe da tônica: 0 = Dó, 1 = Dó#, ..., 11 = Si. */
  root: number;
  mode: KeyMode;
  /** Nome em pt-BR, ex.: "Lá maior", "Fá# menor". */
  name: string;
  /** Correlação de Pearson com o perfil vencedor (-1..1). */
  correlation: number;
  /** Vantagem sobre o segundo melhor tom. */
  margin: number;
  confidence: "alta" | "média";
};

export const NOTE_NAMES_PT = [
  "Dó",
  "Dó#",
  "Ré",
  "Ré#",
  "Mi",
  "Fá",
  "Fá#",
  "Sol",
  "Sol#",
  "Lá",
  "Lá#",
  "Si",
] as const;

export function keyName(root: number, mode: KeyMode): string {
  const pc = ((Math.round(root) % 12) + 12) % 12;
  return `${NOTE_NAMES_PT[pc]} ${mode}`;
}

/** Tom resultante quando a pessoa muda o tom em semitons (quadrado marcado). */
export function transposedKeyName(
  detection: KeyDetection,
  semitones: number
): string {
  return keyName(detection.root + semitones, detection.mode);
}

// Perfis de Krumhansl–Schmuckler (estabilidade tonal por grau).
const MAJOR_PROFILE = [
  6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88,
];
const MINOR_PROFILE = [
  6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17,
];

function pearson(a: number[], b: number[]): number {
  const n = a.length;
  const meanA = a.reduce((s, v) => s + v, 0) / n;
  const meanB = b.reduce((s, v) => s + v, 0) / n;
  let num = 0;
  let denA = 0;
  let denB = 0;
  for (let i = 0; i < n; i++) {
    const da = a[i] - meanA;
    const db = b[i] - meanB;
    num += da * db;
    denA += da * da;
    denB += db * db;
  }
  if (denA <= 0 || denB <= 0) return 0;
  return num / Math.sqrt(denA * denB);
}

export type KeyCandidate = {
  root: number;
  mode: KeyMode;
  name: string;
  correlation: number;
};

/** Todos os 24 tons ordenados pela correlação com o cromagrama. */
export function rankKeys(chroma: number[]): KeyCandidate[] {
  if (!chroma || chroma.length !== 12) return [];
  const total = chroma.reduce((s, v) => s + Math.max(0, v), 0);
  if (!(total > 0) || !Number.isFinite(total)) return [];
  const normalized = chroma.map((v) => Math.max(0, v) / total);
  const candidates: KeyCandidate[] = [];
  for (let root = 0; root < 12; root++) {
    for (const [mode, profile] of [
      ["maior", MAJOR_PROFILE],
      ["menor", MINOR_PROFILE],
    ] as [KeyMode, number[]][]) {
      // Cromagrama alinhado ao perfil: grau d = classe (root + d) % 12.
      const aligned = profile.map(
        (_, degree) => normalized[(root + degree) % 12]
      );
      candidates.push({
        root,
        mode,
        name: keyName(root, mode),
        correlation: pearson(aligned, profile),
      });
    }
  }
  return candidates.sort((a, b) => b.correlation - a.correlation);
}

/**
 * Decide o tom a partir de um cromagrama de 12 classes.
 * Retorna null quando a evidência é fraca (correlação baixa ou
 * empate prático entre tons) — melhor "—" do que inventar.
 */
export function detectKeyFromChroma(chroma: number[]): KeyDetection | null {
  const candidates = rankKeys(chroma);
  if (!candidates.length) return null;
  // Uma classe só dominando (nota única, clique tonal) não define tom.
  const total = chroma.reduce((s, v) => s + Math.max(0, v), 0);
  if (total > 0 && Math.max(...chroma) / total > 0.65) return null;
  const best = candidates[0];
  const second = candidates[1];
  const margin = best.correlation - second.correlation;

  // Limiares calibrados nos testes: música tonal de verdade passa com
  // folga; ruído/silêncio/percussão ficam abaixo e viram null.
  if (best.correlation < 0.62 || margin < 0.008) return null;

  return {
    root: best.root,
    mode: best.mode,
    name: keyName(best.root, best.mode),
    correlation: best.correlation,
    margin,
    confidence:
      best.correlation >= 0.85 && margin >= 0.06 ? "alta" : "média",
  };
}

// ---------- Cromagrama a partir do áudio ----------

const FRAME_SIZE = 8192;

/** FFT iterativa radix-2 (magnitude ao quadrado por bin). */
function fftPower(input: Float64Array): Float64Array {
  const n = input.length;
  const re = new Float64Array(input);
  const im = new Float64Array(n);
  // Inversão de bits.
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      const tmp = re[i];
      re[i] = re[j];
      re[j] = tmp;
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wRe = Math.cos(ang);
    const wIm = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let curRe = 1;
      let curIm = 0;
      for (let k = 0; k < len / 2; k++) {
        const aRe = re[i + k];
        const aIm = im[i + k];
        const bRe = re[i + k + len / 2] * curRe - im[i + k + len / 2] * curIm;
        const bIm = re[i + k + len / 2] * curIm + im[i + k + len / 2] * curRe;
        re[i + k] = aRe + bRe;
        im[i + k] = aIm + bIm;
        re[i + k + len / 2] = aRe - bRe;
        im[i + k + len / 2] = aIm - bIm;
        const nextRe = curRe * wRe - curIm * wIm;
        curIm = curRe * wIm + curIm * wRe;
        curRe = nextRe;
      }
    }
  }
  const power = new Float64Array(n / 2);
  for (let i = 0; i < n / 2; i++) power[i] = re[i] * re[i] + im[i] * im[i];
  return power;
}

export type ChromaFrame = { chroma: number[]; rms: number };

/**
 * Cromagrama de uma janela centrada em `centerSample`, somando os
 * canais. Retorna null em janela silenciosa/curta demais.
 */
export function chromaForFrame(
  channels: Float32Array[],
  sampleRate: number,
  centerSample: number
): ChromaFrame | null {
  if (!channels.length || !(sampleRate > 0)) return null;
  const length = Math.min(...channels.map((c) => c.length));
  const start = Math.round(centerSample - FRAME_SIZE / 2);
  if (start < 0 || start + FRAME_SIZE > length) return null;

  const mono = new Float64Array(FRAME_SIZE);
  let sumSquares = 0;
  for (let i = 0; i < FRAME_SIZE; i++) {
    let sample = 0;
    for (const channel of channels) sample += channel[start + i];
    sample /= channels.length;
    sumSquares += sample * sample;
    // Janela de Hann para não vazar energia entre bins vizinhos.
    const hann = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (FRAME_SIZE - 1));
    mono[i] = sample * hann;
  }
  const rms = Math.sqrt(sumSquares / FRAME_SIZE);
  if (rms < 0.002) return null; // silêncio/quase silêncio não vota

  const power = fftPower(mono);
  const chroma = new Array(12).fill(0);
  const binHz = sampleRate / FRAME_SIZE;
  let maxMagnitude = 0;
  for (let bin = 1; bin < power.length; bin++) {
    const freq = bin * binHz;
    if (freq < 50 || freq > 5000) continue;
    maxMagnitude = Math.max(maxMagnitude, Math.sqrt(power[bin]));
  }
  if (!(maxMagnitude > 0)) return null;
  // Picos espectrais: só máximos locais com energia de verdade votam.
  // Sem isso, o vazamento espectral enche todas as classes e achata
  // o cromagrama; e os harmônicos de uma nota votariam como se
  // fossem outras notas (o 3º harmônico do Si é Fá#).
  type Peak = { freq: number; magnitude: number; factor: number };
  const peaks: Peak[] = [];
  for (let bin = 2; bin < power.length - 1; bin++) {
    const freq = bin * binHz;
    if (freq < 50 || freq > 5000) continue;
    const magnitude = Math.sqrt(power[bin]) / maxMagnitude;
    if (magnitude < 0.05) continue;
    if (power[bin] < power[bin - 1] || power[bin] < power[bin + 1]) continue;
    peaks.push({ freq, magnitude, factor: 1 });
  }
  peaks.sort((a, b) => b.magnitude - a.magnitude);
  const accepted = peaks.slice(0, 64);
  for (let i = 0; i < accepted.length; i++) {
    const peak = accepted[i];
    // Suprime os harmônicos (2f..6f) deste pico nos demais.
    for (let j = i + 1; j < accepted.length; j++) {
      const ratio = accepted[j].freq / peak.freq;
      const harmonic = Math.round(ratio);
      if (
        harmonic >= 2 &&
        harmonic <= 6 &&
        Math.abs(ratio - harmonic) / harmonic < 0.02
      ) {
        accepted[j].factor *= 0.4;
      }
    }
    // Compressão suave e graves pesando mais: a fundamental do baixo
    // é onde a tônica costuma morar.
    let weight = Math.pow(peak.magnitude, 0.7) * peak.factor;
    if (peak.freq < 250) weight *= 1.7;
    else if (peak.freq > 2000) weight *= 0.55;
    const midi = 69 + 12 * Math.log2(peak.freq / 440);
    const pc = ((Math.round(midi) % 12) + 12) % 12;
    chroma[pc] += weight;
  }
  const total = chroma.reduce((s, v) => s + v, 0);
  if (!(total > 0)) return null;
  return { chroma: chroma.map((v) => v / total), rms };
}

/** Soma cromagramas de janelas, pesando pela força (com teto). */
export function accumulateChroma(
  accumulator: number[],
  frame: ChromaFrame,
  weightMultiplier = 1
): number[] {
  const weight = Math.min(1, frame.rms / 0.08) * weightMultiplier;
  for (let i = 0; i < 12; i++) accumulator[i] += frame.chroma[i] * weight;
  return accumulator;
}

/**
 * Começo e fim da música pesam mais: é onde a tônica costuma
 * aparecer (abertura e fechamento), o que ajuda a separar o tom da
 * sua relativa maior/menor.
 */
export function framePositionWeight(fraction: number): number {
  if (fraction < 0.12) return 1.8;
  if (fraction > 0.88) return 1.5;
  return 1;
}

export type KeySourceTrack = {
  channels: Float32Array[];
  sampleRate: number;
  /** Trecho a analisar, em segundos (corte da faixa). */
  startSeconds?: number;
  endSeconds?: number;
};

/**
 * Posições (em amostras) das janelas de análise de uma faixa,
 * espalhadas pelo trecho — a música inteira vota, não só o começo.
 */
export function analysisCenters(
  track: KeySourceTrack,
  maxFrames: number
): number[] {
  const length = Math.min(...track.channels.map((c) => c.length));
  const start = Math.max(
    FRAME_SIZE / 2,
    Math.floor((track.startSeconds ?? 0) * track.sampleRate)
  );
  const end = Math.min(
    length - FRAME_SIZE / 2,
    Math.ceil((track.endSeconds ?? length / track.sampleRate) * track.sampleRate)
  );
  if (end <= start || maxFrames <= 0) return [];
  if (maxFrames === 1) return [Math.floor((start + end) / 2)];
  const centers: number[] = [];
  for (let i = 0; i < maxFrames; i++) {
    centers.push(Math.floor(start + ((end - start) * i) / (maxFrames - 1)));
  }
  return centers;
}

/** Detecção síncrona (testes e trechos curtos). */
export function detectKeyFromTracks(
  tracks: KeySourceTrack[],
  maxFramesTotal = 240
): KeyDetection | null {
  const usable = tracks.filter((t) => t.channels.length && t.sampleRate > 0);
  if (!usable.length) return null;
  const perTrack = Math.max(8, Math.floor(maxFramesTotal / usable.length));
  const accumulator = new Array(12).fill(0);
  let frames = 0;
  for (const track of usable) {
    const centers = analysisCenters(track, perTrack);
    for (let index = 0; index < centers.length; index++) {
      const frame = chromaForFrame(
        track.channels,
        track.sampleRate,
        centers[index]
      );
      if (frame) {
        accumulateChroma(
          accumulator,
          frame,
          framePositionWeight(
            centers.length > 1 ? index / (centers.length - 1) : 0.5
          )
        );
        frames++;
      }
    }
  }
  if (frames < 4) return null;
  return detectKeyFromChroma(accumulator);
}

/**
 * Faixas de clique/percussão/guia não têm tom: fora da análise para
 * não diluir o cromagrama das faixas musicais. Número colado no nome
 * ("click2", "drums01", "01-bateria", "click_02") continua sendo
 * percussão — o \b antigo não casava dígito colado na palavra.
 */
export function isNonTonalTrackName(name: string): boolean {
  const normalized = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  return /(?:^|[^a-z0-9]|\d)(click|clique|metronomo|metronome|voz guia|guia|drums?|drumkit|bateria|percussao|percussion|shaker|tamborim|pandeiro|congas?|bongos?|hi-?hat|caixas?|bumbo|kick|snare)(?:[\s_-]*\d+)?(?=$|[^a-z0-9])/.test(
    normalized
  );
}
