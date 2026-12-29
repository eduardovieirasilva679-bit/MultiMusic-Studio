/**
 * PAD ambiente que acompanha o tom: acorde sintetizado no próprio
 * aparelho (sem arquivo externo), na tônica do tom da música.
 * Fundamental forte (é ela que a medição e o ouvido seguem), quinta,
 * oitava e terça suaves, filtro lento para não ficar parado.
 * Quando o quadrado de tom muda o tom resultante (ex.: Lá -> Sol),
 * as frequências deslizam juntas em tempo real, sem clique.
 */

import type { KeyMode } from "./keyDetection";

export type PadSettings = {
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
  const pc = ((Math.round(rootPc) % 12) + 12) % 12;
  return 110 * Math.pow(2, (pc - 9) / 12);
}

export type PadVoice = {
  /** Semitons acima da tônica. */
  semitones: number;
  gain: number;
  type: OscillatorType;
  detuneCents: number;
};

/** Vozes do acorde: fundamental manda, resto é cor. */
export function padVoices(mode: KeyMode): PadVoice[] {
  return [
    { semitones: 0, gain: 0.5, type: "sine", detuneCents: 0 },
    { semitones: 0, gain: 0.16, type: "triangle", detuneCents: 5 },
    { semitones: 7, gain: 0.22, type: "sine", detuneCents: -3 },
    { semitones: 12, gain: 0.16, type: "sine", detuneCents: 3 },
    { semitones: mode === "maior" ? 4 : 3, gain: 0.13, type: "sine", detuneCents: 0 },
    { semitones: 19, gain: 0.06, type: "sine", detuneCents: -5 },
  ];
}

export function padVoiceFrequency(rootPc: number, semitones: number): number {
  return padRootFrequency(rootPc) * Math.pow(2, semitones / 12);
}
