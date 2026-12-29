/**
 * Sanitização do snapshot de um projeto salvo ao APLICAR na mesa.
 *
 * O snapshot vem do IndexedDB/localStorage: pode ser de versão
 * antiga, estar truncado ou adulterado. Antes, os valores entravam
 * crus (BPM 99999, compasso 0, pad tocando sozinho, marcadores com
 * tempo negativo, rota de saída inventada, repetição até 1e9) e
 * quebravam a mesa ou o som. Aqui tudo é limitado ao que a tela
 * aceita; o que não presta cai para o padrão, sem travar a abertura.
 */

import { clampTimelineSeconds, normalizeClipEdit } from "./clipEdit";
import type { ClipEdit } from "./clipEdit";
import { MAX_VOLUME } from "./fader";
import { sanitizeOutputRoutes } from "./outputRouting";
import type { OutputRoute } from "./outputRouting";
import { sanitizePadSettings } from "./pad";
import type { PadSettings } from "./pad";
import { sanitizePersistedRepeatPlan } from "./repeatPlan";
import type { PersistedRepeatBlock } from "./repeatPlan";
import { clampBpm } from "./tempo";

export type SanitizedMarker = {
  id: string;
  name: string;
  time: number;
  end: number | null;
  manual: boolean;
};

export type SanitizedSnapshotTrack = {
  name: string;
  volume: number;
  pan: number;
  mute: boolean;
  solo: boolean;
  repeat: boolean;
  color: string | null;
  clip: ClipEdit;
};

export type SanitizedProjectSnapshot = {
  name: string | null;
  coverUrl: string | null;
  coverManual: boolean;
  masterVolume: number;
  markers: SanitizedMarker[];
  repeatEnabled: boolean;
  repeatFinish: "continue" | "stop";
  repeatBlocks: PersistedRepeatBlock[];
  outputRoutes: Record<string, OutputRoute>;
  pad: PadSettings;
  tempo: {
    originalBpm: number;
    targetBpm: number;
    semitones: number;
    beatsPerBar: number;
    subdivision: number;
    clickEnabled: boolean;
    clickVolume: number;
  };
  tracks: SanitizedSnapshotTrack[];
};

const num = (value: unknown, fallback: number): number =>
  typeof value === "number" && Number.isFinite(value) ? value : fallback;

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

function sanitizeMarkers(raw: unknown): SanitizedMarker[] {
  if (!Array.isArray(raw)) return [];
  const out: SanitizedMarker[] = [];
  const seen = new Set<string>();
  for (const entry of raw.slice(0, 200)) {
    if (!entry || typeof entry !== "object") continue;
    const m = entry as Record<string, unknown>;
    if (typeof m.time !== "number" || !Number.isFinite(m.time)) continue;
    const time = clampTimelineSeconds(Math.max(0, m.time));
    const id =
      typeof m.id === "string" && m.id ? m.id.slice(0, 80) : `parte-${out.length}`;
    if (seen.has(id)) continue;
    seen.add(id);
    const endRaw =
      typeof m.end === "number" && Number.isFinite(m.end)
        ? clampTimelineSeconds(m.end)
        : null;
    out.push({
      id,
      name:
        typeof m.name === "string" && m.name.trim()
          ? m.name.slice(0, 80)
          : "Parte",
      time,
      end: endRaw !== null && endRaw > time ? endRaw : null,
      manual: m.manual === true,
    });
  }
  return out.sort((a, b) => a.time - b.time);
}

function sanitizeTracks(raw: unknown): SanitizedSnapshotTrack[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 18).map((entry) => {
    const t =
      entry && typeof entry === "object"
        ? (entry as Record<string, unknown>)
        : {};
    const clipRaw =
      t.clip && typeof t.clip === "object"
        ? (t.clip as Record<string, unknown>)
        : {};
    // Duração real da faixa só existe depois de importar: normaliza
    // com teto da linha e quem aplica renormaliza com a duração.
    const clip =
      num(clipRaw.trimEnd, 0) <= 0
        ? // Sem corte guardado: trimEnd 0 sinaliza "usa a faixa inteira".
          {
            offset: 0,
            trimStart: 0,
            trimEnd: 0,
            stretch: 1,
            fadeIn: 0,
            fadeOut: 0,
            repeatUntil: 0,
          }
        : normalizeClipEdit(
      {
        offset: num(clipRaw.offset, 0),
        trimStart: Math.max(0, num(clipRaw.trimStart, 0)),
        trimEnd: Math.max(0, num(clipRaw.trimEnd, 0)),
        stretch: num(clipRaw.stretch, 1),
        fadeIn: num(clipRaw.fadeIn, 0),
        fadeOut: num(clipRaw.fadeOut, 0),
        repeatUntil: num(clipRaw.repeatUntil, 0),
      },
      Math.max(
        num(clipRaw.trimEnd, 0),
        num(clipRaw.trimStart, 0) + 0.5
      )
    );
    return {
      name: typeof t.name === "string" ? t.name.slice(0, 80) : "",
      volume: clamp(num(t.volume, 1), 0, MAX_VOLUME),
      pan: clamp(num(t.pan, 0), -1, 1),
      mute: t.mute === true,
      solo: t.solo === true,
      repeat: t.repeat === true,
      color:
        typeof t.color === "string" && /^#[0-9a-fA-F]{3,8}$/.test(t.color)
          ? t.color
          : null,
      clip,
    };
  });
}

export function sanitizeProjectSnapshot(
  raw: unknown
): SanitizedProjectSnapshot | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const snap = raw as Record<string, unknown>;
  const tempoRaw =
    snap.tempo && typeof snap.tempo === "object"
      ? (snap.tempo as Record<string, unknown>)
      : {};
  const repeat = sanitizePersistedRepeatPlan({
    enabled: snap.repeatEnabled,
    finish: snap.repeatFinish,
    blocks: snap.repeatBlocks,
  });
  const coverRaw = typeof snap.coverUrl === "string" ? snap.coverUrl : null;
  return {
    name:
      typeof snap.name === "string" && snap.name.trim()
        ? snap.name.slice(0, 80)
        : null,
    coverUrl:
      coverRaw &&
      (coverRaw.startsWith("https://") ||
        (coverRaw.startsWith("data:image/") && coverRaw.length <= 600000))
        ? coverRaw.slice(0, 600000)
        : null,
    coverManual: snap.coverManual === true,
    masterVolume: clamp(num(snap.masterVolume, 1), 0, MAX_VOLUME),
    markers: sanitizeMarkers(snap.markers),
    repeatEnabled: repeat.enabled,
    repeatFinish: repeat.finish,
    repeatBlocks: repeat.blocks,
    outputRoutes: sanitizeOutputRoutes(snap.outputRoutes),
    // PAD nunca volta tocando ao abrir: a pessoa liga quando quiser.
    pad: { ...sanitizePadSettings(snap.pad), enabled: false },
    tempo: {
      originalBpm: clampBpm(num(tempoRaw.originalBpm, 120)),
      targetBpm: clampBpm(num(tempoRaw.targetBpm, 120)),
      semitones: Math.round(clamp(num(tempoRaw.semitones, 0), -12, 12)),
      beatsPerBar: Math.round(clamp(num(tempoRaw.beatsPerBar, 4), 1, 16)),
      subdivision: Math.round(clamp(num(tempoRaw.subdivision, 1), 1, 4)),
      clickEnabled: tempoRaw.clickEnabled === true,
      clickVolume: clamp(num(tempoRaw.clickVolume, 0.7), 0, 1),
    },
    tracks: sanitizeTracks(snap.tracks),
  };
}
