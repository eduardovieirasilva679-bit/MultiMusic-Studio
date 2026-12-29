/**
 * PAD ambiente que acompanha o tom: acorde sintetizado no próprio
 * aparelho (sem arquivo externo), na tônica do tom da música.
 * Fundamental forte (é ela que a medição e o ouvido seguem), quinta,
 * oitava e terça suaves, filtro lento para não ficar parado.
 * Quando o quadrado de tom muda o tom resultante (ex.: Lá -> Sol),
 * as frequências deslizam juntas em tempo real, sem clique.
 */

import type { KeyMode } from "./keyDetection";

/** Tipos de pad (timbres sintetizados, desenho próprio). */
export type PadType = "ambiente" | "igreja" | "cordas" | "brilho" | "escuro" | "shimmer";

export const PAD_TYPE_OPTIONS: { id: PadType; label: string; hint: string }[] = [
  { id: "ambiente", label: "Ambiente suave", hint: "O atual, fundo macio" },
  { id: "igreja", label: "Igreja / órgão", hint: "Harmônicos de órgão, firme" },
  { id: "cordas", label: "Cordas", hint: "Cordas sintetizadas, abertas" },
  { id: "brilho", label: "Brilho", hint: "Brilho agudo por cima" },
  { id: "escuro", label: "Escuro", hint: "Grave e fechado, sem brilho" },
  { id: "shimmer", label: "Shimmer louvor", hint: "Camadas suaves, oitava brilhando e cauda ambiente" },
];

export function isPadType(value: unknown): value is PadType {
  return PAD_TYPE_OPTIONS.some((o) => o.id === value);
}

export type PadSettings = {
  /** Timbre do pad. */
  padType: PadType;
  /**
   * Pad solto: true = tom livre escolhido pela pessoa, independente
   * da música (música em Dm, pad em F). false = acompanha o tom da
   * música (padrão), deslizando junto com o quadrado de tom.
   */
  freeKey: boolean;
  enabled: boolean;
  /** Ganho linear do canal (mesma escala dos faders). */
  volume: number;
  pan: number;
  mute: boolean;
  /** Tônica manual (0=Dó ... 11=Si); null = seguir o tom detectado. */
  manualRoot: number | null;
  manualMode: KeyMode | null;
};

export const DEFAULT_PAD: PadSettings = {
  padType: "ambiente",
  freeKey: false,
  enabled: false,
  volume: 0.5,
  pan: 0,
  mute: false,
  manualRoot: null,
  manualMode: null,
};

export function sanitizePadSettings(raw: unknown): PadSettings {
  if (!raw || typeof raw !== "object") return { ...DEFAULT_PAD };
  const value = raw as Record<string, unknown>;
  const root =
    typeof value.manualRoot === "number" &&
    Number.isFinite(value.manualRoot) &&
    value.manualRoot >= 0 &&
    value.manualRoot <= 11
      ? Math.round(value.manualRoot)
      : null;
  return {
    padType: isPadType(value.padType) ? value.padType : DEFAULT_PAD.padType,
    // Versões antigas: tom manual escolhido vira tom livre (solto),
    // preservando o tom que a pessoa já tinha escolhido.
    freeKey:
      typeof value.freeKey === "boolean" ? value.freeKey : root !== null,
    enabled: value.enabled === true,
    volume:
      typeof value.volume === "number" && Number.isFinite(value.volume)
        ? Math.min(5.62, Math.max(0, value.volume))
        : DEFAULT_PAD.volume,
    pan:
      typeof value.pan === "number" && Number.isFinite(value.pan)
        ? Math.min(1, Math.max(-1, value.pan))
        : 0,
    mute: value.mute === true,
    manualRoot: root,
    manualMode:
      value.manualMode === "maior" || value.manualMode === "menor"
        ? value.manualMode
        : null,
  };
}

/**
 * Frequência da tônica do pad: Lá = 110 Hz, Sol = 98 Hz, Dó = 65,4 Hz
 * (oitava grave, fundo sem brigar com a voz).
 */
export function padRootFrequency(rootPc: number): number {
  // Tônica inválida (NaN) cai em Lá, em vez de frequência NaN que
  // quebra o oscilador em silêncio.
  const safe = Number.isFinite(rootPc) ? rootPc : 9;
  const pc = ((Math.round(safe) % 12) + 12) % 12;
  return 110 * Math.pow(2, (pc - 9) / 12);
}

export type PadVoice = {
  /** Semitons acima da tônica. */
  semitones: number;
  gain: number;
  type: OscillatorType;
  detuneCents: number;
};

/** Vozes do acorde por tipo: fundamental manda, resto é o timbre. */
function padVoicesRaw(mode: KeyMode, padType: PadType = "ambiente"): PadVoice[] {
  const third = mode === "maior" ? 4 : 3;
  switch (padType) {
    case "igreja":
      // Órgão: harmônicos inteiros, firmes, sem desafinar.
      return [
        { semitones: 0, gain: 0.42, type: "sine", detuneCents: 0 },
        { semitones: 12, gain: 0.3, type: "sine", detuneCents: 0 },
        { semitones: 19, gain: 0.18, type: "sine", detuneCents: 0 },
        { semitones: 24, gain: 0.12, type: "sine", detuneCents: 0 },
        { semitones: 7, gain: 0.16, type: "triangle", detuneCents: 0 },
        { semitones: third + 12, gain: 0.1, type: "sine", detuneCents: 0 },
      ];
    case "cordas":
      // Cordas: serras desafinadas em pares, abertas pelo filtro.
      return [
        { semitones: 0, gain: 0.2, type: "sawtooth", detuneCents: -7 },
        { semitones: 0, gain: 0.2, type: "sawtooth", detuneCents: 7 },
        { semitones: 7, gain: 0.13, type: "sawtooth", detuneCents: -5 },
        { semitones: 12, gain: 0.13, type: "sawtooth", detuneCents: 5 },
        { semitones: third, gain: 0.09, type: "sawtooth", detuneCents: 0 },
        { semitones: 0, gain: 0.3, type: "sine", detuneCents: 0 },
      ];
    case "brilho":
      // Brilho/shimmer: fundamental macia + harmônicos agudos.
      return [
        { semitones: 0, gain: 0.4, type: "sine", detuneCents: 0 },
        { semitones: 12, gain: 0.18, type: "sine", detuneCents: 4 },
        { semitones: 19, gain: 0.14, type: "sine", detuneCents: -4 },
        { semitones: 24, gain: 0.12, type: "sine", detuneCents: 6 },
        { semitones: 31, gain: 0.07, type: "sine", detuneCents: -6 },
        { semitones: third + 12, gain: 0.08, type: "sine", detuneCents: 0 },
      ];
    case "shimmer":
      // Shimmer de louvor (timbre parecido recriado, sem copiar
      // gravação): fundamental forte, camadas desafinadas suaves,
      // oitava acima brilhando (+12/+24) e terça/quinta macias.
      // A cauda ambiente (reverb sintetizado) entra no grafo.
      return [
        { semitones: 0, gain: 0.5, type: "sine", detuneCents: 0 },
        { semitones: 0, gain: 0.14, type: "triangle", detuneCents: -6 },
        { semitones: 0, gain: 0.14, type: "triangle", detuneCents: 6 },
        { semitones: 7, gain: 0.16, type: "sine", detuneCents: -4 },
        { semitones: third, gain: 0.11, type: "sine", detuneCents: 3 },
        { semitones: 12, gain: 0.2, type: "sine", detuneCents: -5 },
        { semitones: 12, gain: 0.2, type: "sine", detuneCents: 5 },
        { semitones: 19, gain: 0.09, type: "sine", detuneCents: 0 },
        { semitones: 24, gain: 0.13, type: "sine", detuneCents: -7 },
        { semitones: 24, gain: 0.13, type: "sine", detuneCents: 7 },
        { semitones: third + 24, gain: 0.05, type: "sine", detuneCents: 0 },
        { semitones: 36, gain: 0.045, type: "sine", detuneCents: -4 },
        { semitones: 36, gain: 0.045, type: "sine", detuneCents: 4 },
      ];
    case "escuro":
      // Escuro: sub e quinta graves, filtro bem fechado.
      return [
        { semitones: 0, gain: 0.55, type: "sine", detuneCents: 0 },
        { semitones: -12, gain: 0.22, type: "sine", detuneCents: 0 },
        { semitones: 7, gain: 0.16, type: "sine", detuneCents: -2 },
        { semitones: third, gain: 0.08, type: "triangle", detuneCents: 0 },
      ];
    default:
      return [
        { semitones: 0, gain: 0.5, type: "sine", detuneCents: 0 },
        { semitones: 0, gain: 0.16, type: "triangle", detuneCents: 5 },
        { semitones: 7, gain: 0.22, type: "sine", detuneCents: -3 },
        { semitones: 12, gain: 0.16, type: "sine", detuneCents: 3 },
        { semitones: third, gain: 0.13, type: "sine", detuneCents: 0 },
        { semitones: 19, gain: 0.06, type: "sine", detuneCents: -5 },
      ];
  }
}

/**
 * Vozes com ganho normalizado por tipo: a soma dos ganhos é 1 em
 * todos os tipos. Sem isso, trocar de tipo mudava o volume sozinho
 * (shimmer somava ~1,93 contra ~1,0 do escuro) e podia clipar.
 * As proporções internas (fundamental manda) ficam as mesmas.
 */
export function padVoices(mode: KeyMode, padType: PadType = "ambiente"): PadVoice[] {
  const raw = padVoicesRaw(mode, padType);
  const total = raw.reduce((sum, v) => sum + Math.abs(v.gain), 0);
  if (!(total > 0) || !Number.isFinite(total)) return raw;
  const scale = 1 / total;
  return raw.map((v) => ({ ...v, gain: v.gain * scale }));
}

/** Filtro de cada tipo: abertura e respiro (LFO) próprios. */
export function padFilter(padType: PadType): {
  frequency: number;
  lfoRate: number;
  lfoDepth: number;
} {
  switch (padType) {
    case "igreja":
      return { frequency: 1900, lfoRate: 0.03, lfoDepth: 60 };
    case "cordas":
      return { frequency: 1250, lfoRate: 0.05, lfoDepth: 320 };
    case "brilho":
      return { frequency: 4200, lfoRate: 0.09, lfoDepth: 700 };
    case "shimmer":
      return { frequency: 5200, lfoRate: 0.05, lfoDepth: 900 };
    case "escuro":
      return { frequency: 340, lfoRate: 0.04, lfoDepth: 50 };
    default:
      return { frequency: 850, lfoRate: 0.07, lfoDepth: 170 };
  }
}

export function padVoiceFrequency(rootPc: number, semitones: number): number {
  const safe = Number.isFinite(semitones) ? semitones : 0;
  return padRootFrequency(rootPc) * Math.pow(2, safe / 12);
}

/**
 * Impulso do reverb sintetizado do shimmer: ruído com cauda longa e
 * suave (determinístico, sem arquivo). A cauda ambiente é o que dá
 * a sensação de "igreja" do pad de louvor.
 */
export function shimmerImpulse(
  sampleRate: number,
  seconds = 3.5,
  decay = 2.6
): [Float32Array, Float32Array] {
  const safeRate =
    Number.isFinite(sampleRate) && sampleRate > 0
      ? Math.min(192000, Math.max(8000, sampleRate))
      : 44100;
  const safeSeconds =
    Number.isFinite(seconds) && seconds > 0 ? Math.min(10, seconds) : 3.5;
  const safeDecay = Number.isFinite(decay) ? Math.max(0, decay) : 2.6;
  const length = Math.max(1, Math.floor(safeRate * safeSeconds));
  const make = (seed: number) => {
    const data = new Float32Array(length);
    let state = seed >>> 0;
    for (let i = 0; i < length; i++) {
      // LCG determinístico: mesma cauda em todo aparelho.
      state = (state * 1664525 + 1013904223) >>> 0;
      const noise = state / 4294967296 - 0.5;
      data[i] = noise * Math.pow(1 - i / length, safeDecay);
    }
    return data;
  };
  return [make(123456789), make(987654321)];
}

/** Ataque do pad: shimmer entra devagar, como pad de louvor. */
export function padAttackTau(padType: PadType): number {
  return padType === "shimmer" ? 1.1 : 0.4;
}
