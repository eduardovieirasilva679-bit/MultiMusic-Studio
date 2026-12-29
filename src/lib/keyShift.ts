/**
 * Mudança de tom PELOS NOMES dos tons (C, C#, D, ..., G, Am), como no
 * vídeo de referência: a pessoa escolhe o tom alvo pelo nome e o app
 * calcula os semitons sozinho pelo caminho mais curto.
 */

import { NOTE_NAMES_PT } from "./keyDetection";
import type { KeyMode } from "./keyDetection";

export const NOTE_NAMES_EN = [
  "C",
  "C#",
  "D",
  "D#",
  "E",
  "F",
  "F#",
  "G",
  "G#",
  "A",
  "A#",
  "B",
] as const;

function pc(root: number): number {
  return ((Math.round(root) % 12) + 12) % 12;
}

/** Nome curto internacional: "G", "G#", "Am", "F#m". */
export function keyLabelEn(root: number, mode: KeyMode): string {
  return `${NOTE_NAMES_EN[pc(root)]}${mode === "menor" ? "m" : ""}`;
}

/** Nome completo para a tela: "Sol (G)", "Lá menor (Am)". */
export function keyLabelPtEn(root: number, mode: KeyMode): string {
  const pt =
    mode === "menor" ? `${NOTE_NAMES_PT[pc(root)]} menor` : NOTE_NAMES_PT[pc(root)];
  return `${pt} (${keyLabelEn(root, mode)})`;
}

/**
 * Semitons do tom atual até o alvo pelo caminho mais curto
 * (-6..+6). Lá -> Sol = -2; Lá -> Si = +2; Dó -> Si = -1.
 */
export function semitonesToTarget(fromRoot: number, toRoot: number): number {
  let diff = pc(toRoot) - pc(fromRoot);
  if (diff > 6) diff -= 12;
  if (diff < -6) diff += 12;
  return diff;
}

/** Tônica resultante depois de aplicar os semitons. */
export function targetRoot(fromRoot: number, semitones: number): number {
  return pc(fromRoot + semitones);
}

export type ManualSongKey = { root: number; mode: KeyMode };

export function sanitizeManualSongKey(raw: unknown): ManualSongKey | null {
  if (!raw || typeof raw !== "object") return null;
  const value = raw as Record<string, unknown>;
  if (
    typeof value.root !== "number" ||
    !Number.isFinite(value.root) ||
    value.root < 0 ||
    value.root > 11
  ) {
    return null;
  }
  if (value.mode !== "maior" && value.mode !== "menor") return null;
  return { root: Math.round(value.root), mode: value.mode };
}
