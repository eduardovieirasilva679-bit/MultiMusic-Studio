/**
 * Parte manual da música (ex.: "Refrão de 1:30 até 2:00"): leitura de
 * tempos digitados e validação, em português, sem DOM.
 */

/** Aceita "1:30", "1:30,5", "90", "90,5", "90.5". Null se inválido. */
export function parseTimeInput(raw: string): number | null {
  const text = raw.trim().replace(",", ".");
  if (!text) return null;
  if (/^\d+(\.\d+)?$/.test(text)) {
    const value = Number(text);
    return Number.isFinite(value) ? value : null;
  }
  const match = /^(\d+):([0-5]?\d)(\.\d+)?$/.exec(text);
  if (!match) return null;
  const minutes = Number(match[1]);
  const seconds = Number(match[2]) + (match[3] ? Number(match[3]) : 0);
  return minutes * 60 + seconds;
}

export interface SectionLike {
  id: string;
  name: string;
  time: number;
  end?: number | null;
}

export function validateManualSection(
  name: string,
  start: number | null,
  end: number | null,
  duration: number,
  existing: SectionLike[],
  excludeId?: string
): string | null {
  if (!name.trim()) return "Dê um nome para a parte (ex.: Refrão).";
  if (start === null) return "Informe o início no formato 1:30 (minutos:segundos).";
  if (end === null) return "Informe o fim no formato 2:00 (minutos:segundos).";
  if (start < 0) return "O início não pode ser negativo.";
  if (end <= start) return "O fim precisa ser depois do início.";
  if (duration > 0 && end > duration) {
    return "O fim passa da duração da música.";
  }
  const overlap = existing.find((m) => {
    if (m.id === excludeId) return false;
    const mEnd = m.end && m.end > m.time ? m.end : m.time;
    // Parte com fim definido sobrepõe se os intervalos se cruzam;
    // marcador simples sobrepõe se cai dentro do intervalo novo.
    return (start < mEnd && m.time < end) || (mEnd === m.time && m.time > start && m.time < end);
  });
  if (overlap) {
    return `Sobrepõe a parte “${overlap.name}”. Ajuste os tempos ou exclua a outra parte.`;
  }
  return null;
}

/* --- Partes manuais guardadas por conjunto de faixas (mapa) --- */

export interface ManualMarkerLike extends SectionLike {
  manual?: boolean;
}

export type ManualSectionsByKey = Record<string, ManualMarkerLike[]>;

const MAX_MANUAL_KEYS = 50;
const MAX_MANUAL_PER_KEY = 200;
const MAX_MANUAL_TIME = 4 * 60 * 60;

function sanitizeManualMarkers(raw: unknown): ManualMarkerLike[] {
  if (!Array.isArray(raw)) return [];
  const out: ManualMarkerLike[] = [];
  const seen = new Set<string>();
  for (const entry of raw.slice(0, MAX_MANUAL_PER_KEY)) {
    if (!entry || typeof entry !== "object") continue;
    const m = entry as Record<string, unknown>;
    const time =
      typeof m.time === "number" && Number.isFinite(m.time)
        ? Math.min(MAX_MANUAL_TIME, Math.max(0, m.time))
        : null;
    if (time === null) continue;
    const id =
      typeof m.id === "string" && m.id ? m.id.slice(0, 80) : `manual-${out.length}`;
    if (seen.has(id)) continue;
    seen.add(id);
    const endRaw =
      typeof m.end === "number" && Number.isFinite(m.end)
        ? Math.min(MAX_MANUAL_TIME, m.end)
        : null;
    out.push({
      id,
      name:
        typeof m.name === "string" && m.name.trim()
          ? m.name.slice(0, 80)
          : "Parte",
      time,
      end: endRaw !== null && endRaw > time ? endRaw : null,
      manual: true,
    });
  }
  return out.sort((a, b) => a.time - b.time);
}

/**
 * Lê o mapa { chaveDoConjunto: partes } guardado no aparelho.
 * Migra o formato antigo de slot único { key, markers } para o mapa,
 * sem perder as partes da música que estava guardada. Slot único era
 * o defeito: guardar a música B apagava as partes da música A.
 */
export function parseManualSectionsByKey(raw: unknown): ManualSectionsByKey {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const o = raw as Record<string, unknown>;
  // Formato antigo: { key, markers }
  if (typeof o.key === "string" && Array.isArray(o.markers)) {
    const markers = sanitizeManualMarkers(o.markers);
    return markers.length ? { [o.key]: markers } : {};
  }
  const byKey =
    o.byKey && typeof o.byKey === "object" && !Array.isArray(o.byKey)
      ? (o.byKey as Record<string, unknown>)
      : o;
  const out: ManualSectionsByKey = {};
  for (const [key, value] of Object.entries(byKey).slice(0, MAX_MANUAL_KEYS)) {
    if (!key) continue;
    const markers = sanitizeManualMarkers(value);
    if (markers.length) out[key] = markers;
  }
  return out;
}

/** Devolve o mapa com as partes desta chave atualizadas (sem tocar nas outras). */
export function withManualSections(
  byKey: ManualSectionsByKey,
  key: string,
  markers: readonly ManualMarkerLike[]
): ManualSectionsByKey {
  const clean = sanitizeManualMarkers(
    markers.filter((m) => m.manual)
  );
  const next: ManualSectionsByKey = { ...byKey };
  if (clean.length) next[key] = clean;
  else delete next[key];
  // Teto de conjuntos guardados: os mais recentes ficam (inserção por último).
  const keys = Object.keys(next);
  if (keys.length > MAX_MANUAL_KEYS) {
    for (const old of keys.slice(0, keys.length - MAX_MANUAL_KEYS)) {
      if (old !== key) delete next[old];
    }
  }
  return next;
}
