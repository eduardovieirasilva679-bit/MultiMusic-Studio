// Plano de repetições: área vinculada a uma seção (verso/refrão/ponte…)
// ou A/B manual, de 1x a 10x (ou infinito), com as faixas que tocam em
// cada passagem. Funções puras, testáveis sem navegador nem Web Audio
// (ver repeatPlan.test.ts).

export const MAX_REPEAT_PASSES = 10;

/**
 * Faixas de uma passagem, por chave do nome do arquivo (minúsculas).
 * null = todas as faixas (padrão, comportamento antigo). Lista vazia =
 * nenhuma faixa: a passagem toca em silêncio (permitido, com aviso).
 */
export type PassSelection = string[] | null;

export interface SectionMarker {
  id?: string;
  name: string;
  time: number;
}

export interface SectionRegion {
  name: string;
  start: number;
  end: number;
}

/** Quantidade de passagens sempre entre 1 e 10 (inteiro). */
export function clampPassCount(value: number): number {
  if (!Number.isFinite(value)) return 1;
  return Math.max(1, Math.min(MAX_REPEAT_PASSES, Math.round(value)));
}

/** Normaliza as seleções para exatamente 10 passagens configuráveis. */
export function normalizePasses(raw: unknown): PassSelection[] {
  const passes: PassSelection[] = Array.from(
    { length: MAX_REPEAT_PASSES },
    () => null
  );
  if (!Array.isArray(raw)) return passes;
  raw.slice(0, MAX_REPEAT_PASSES).forEach((entry, i) => {
    if (entry === null) {
      passes[i] = null;
    } else if (Array.isArray(entry)) {
      passes[i] = Array.from(
        new Set(
          entry
            .filter((k): k is string => typeof k === "string")
            .map((k) => k.toLowerCase())
        )
      );
    }
  });
  return passes;
}

/**
 * Trecho de uma seção: do marcador dela até o próximo marcador ou o fim
 * da música. Marcadores são ordenados por tempo; em empate de nome vale
 * o primeiro. Retorna null se a seção não existe ou o trecho é inválido.
 */
export function sectionRegion(
  markers: SectionMarker[],
  selector: { id?: string | null; name?: string | null },
  duration: number
): SectionRegion | null {
  const sorted = [...markers]
    .filter((m) => Number.isFinite(m.time) && m.time >= 0)
    .sort((a, b) => a.time - b.time);
  let index = -1;
  if (selector.id) index = sorted.findIndex((m) => m.id === selector.id);
  if (index < 0 && selector.name) {
    const wanted = selector.name.trim().toLowerCase();
    index = sorted.findIndex((m) => m.name.trim().toLowerCase() === wanted);
  }
  if (index < 0) return null;
  const marker = sorted[index];
  const next = sorted[index + 1];
  const end = next ? next.time : duration;
  if (!(end > marker.time)) return null;
  return { name: marker.name, start: marker.time, end };
}

export function isTrackInPass(
  selection: PassSelection,
  trackKey: string
): boolean {
  if (selection === null) return true;
  return selection.includes(trackKey.toLowerCase());
}

/** Liga/desliga uma faixa na passagem, partindo de "todas" se preciso. */
export function toggleTrackInPass(
  selection: PassSelection,
  allTrackKeys: string[],
  trackKey: string
): PassSelection {
  const key = trackKey.toLowerCase();
  const current =
    selection === null
      ? allTrackKeys.map((k) => k.toLowerCase())
      : [...selection];
  const next = current.includes(key)
    ? current.filter((k) => k !== key)
    : [...current, key];
  // Voltou a ter todas as faixas atuais: guarda como "todas" (null),
  // para faixas importadas depois também entrarem na passagem.
  const all = allTrackKeys.map((k) => k.toLowerCase());
  if (all.length > 0 && all.every((k) => next.includes(k))) return null;
  return next;
}

export interface RepeatPlanValidation {
  errors: string[];
  warnings: string[];
}

export function validateRepeatPlan(opts: {
  /** Total de vezes que a área toca: 1..10 ou Infinity. */
  totalPasses: number;
  /** Passagens com faixas configuradas (ciclo, no infinito). */
  patternLength: number;
  passes: PassSelection[];
  /** Chaves das faixas importadas. */
  trackKeys: string[];
  region: { start: number; end: number } | null;
  areaMode: "manual" | "section";
  sectionName: string | null;
}): RepeatPlanValidation {
  const errors: string[] = [];
  const warnings: string[] = [];
  if (
    opts.totalPasses !== Infinity &&
    (!Number.isInteger(opts.totalPasses) ||
      opts.totalPasses < 1 ||
      opts.totalPasses > MAX_REPEAT_PASSES)
  ) {
    errors.push(
      `A quantidade de repetições precisa ser de 1x a ${MAX_REPEAT_PASSES}x (ou infinito).`
    );
  }
  if (
    !Number.isInteger(opts.patternLength) ||
    opts.patternLength < 1 ||
    opts.patternLength > MAX_REPEAT_PASSES
  ) {
    errors.push(
      `Configure de 1 a ${MAX_REPEAT_PASSES} passagens de faixas.`
    );
  }
  if (!opts.region || !(opts.region.end > opts.region.start)) {
    errors.push(
      opts.areaMode === "section"
        ? `A seção vinculada${opts.sectionName ? ` “${opts.sectionName}”` : ""} não foi encontrada ou está vazia. Escolha outra seção ou use o A/B manual.`
        : "A área de repetição está inválida: o ponto B precisa ser maior que o ponto A."
    );
  }
  const configured = Math.min(
    clampPassCount(opts.patternLength),
    opts.passes.length
  );
  for (let i = 0; i < configured; i++) {
    const selection = opts.passes[i];
    if (selection !== null) {
      const audible = selection.filter((k) =>
        opts.trackKeys.map((t) => t.toLowerCase()).includes(k)
      );
      if (audible.length === 0) {
        warnings.push(
          `A ${i + 1}ª passagem está sem nenhuma faixa: ela vai tocar em silêncio.`
        );
      }
    }
  }
  return { errors, warnings };
}

/* --- Linha do tempo das passagens (tempos musicais desde o play) --- */

export interface PassPhase {
  phase: "before" | "in" | "after";
  /** Passagem atual (1-based); 0 fora da área. */
  pass: number;
  /** Índice da configuração de faixas (0-based), já com o ciclo. */
  patternIndex: number;
}

function firstPassStartElapsed(startAt: number, regionStart: number): number {
  return Math.max(0, regionStart - startAt);
}

/** Intervalo [início, fim) em segundos musicais desde o play. */
export function passInterval(
  pass: number,
  startAt: number,
  region: { start: number; end: number }
): { startElapsed: number; endElapsed: number } {
  const length = region.end - region.start;
  const firstEnd = region.end - startAt;
  if (pass <= 1) {
    return {
      startElapsed: firstPassStartElapsed(startAt, region.start),
      endElapsed: firstEnd,
    };
  }
  const startElapsed = firstEnd + (pass - 2) * length;
  return { startElapsed, endElapsed: startElapsed + length };
}

export function passAtElapsed(
  elapsed: number,
  startAt: number,
  region: { start: number; end: number },
  totalPasses: number,
  patternLength: number
): PassPhase {
  const pattern = clampPassCount(patternLength);
  if (elapsed < firstPassStartElapsed(startAt, region.start)) {
    return { phase: "before", pass: 0, patternIndex: 0 };
  }
  const length = region.end - region.start;
  const firstEnd = region.end - startAt;
  const pass =
    elapsed < firstEnd
      ? 1
      : 2 + Math.floor((elapsed - firstEnd) / length);
  if (totalPasses !== Infinity && pass > totalPasses) {
    return { phase: "after", pass: 0, patternIndex: 0 };
  }
  return { phase: "in", pass, patternIndex: (pass - 1) % pattern };
}

/* --- Persistência (localStorage), com leitura segura --- */

export interface PersistedRepeatPlan {
  enabled: boolean;
  areaMode: "manual" | "section";
  sectionName: string | null;
  sectionStart: number | null;
  sectionEnd: number | null;
  manualStart: string;
  manualEnd: string;
  /** "1".."10" (vezes que a área toca) ou "infinite". */
  totalPasses: string;
  patternLength: number;
  passes: PassSelection[];
  finish: "continue" | "stop";
  selectedOnly: boolean;
}

export const DEFAULT_REPEAT_PLAN: PersistedRepeatPlan = {
  enabled: false,
  areaMode: "manual",
  sectionName: null,
  sectionStart: null,
  sectionEnd: null,
  manualStart: "0",
  manualEnd: "10",
  totalPasses: "3",
  patternLength: 3,
  passes: normalizePasses(null),
  finish: "continue",
  selectedOnly: false,
};

export function sanitizePersistedRepeatPlan(
  raw: unknown
): PersistedRepeatPlan {
  if (!raw || typeof raw !== "object") return { ...DEFAULT_REPEAT_PLAN };
  const o = raw as Record<string, unknown>;
  const totalRaw = typeof o.totalPasses === "string" ? o.totalPasses : "";
  const totalPasses =
    totalRaw === "infinite"
      ? "infinite"
      : String(clampPassCount(Number(totalRaw) || 3));
  const finiteTotal =
    totalPasses === "infinite" ? null : Number(totalPasses);
  return {
    enabled: o.enabled === true,
    areaMode: o.areaMode === "section" ? "section" : "manual",
    sectionName:
      typeof o.sectionName === "string" && o.sectionName.trim()
        ? o.sectionName
        : null,
    sectionStart:
      typeof o.sectionStart === "number" && Number.isFinite(o.sectionStart)
        ? o.sectionStart
        : null,
    sectionEnd:
      typeof o.sectionEnd === "number" && Number.isFinite(o.sectionEnd)
        ? o.sectionEnd
        : null,
    manualStart: typeof o.manualStart === "string" ? o.manualStart : "0",
    manualEnd: typeof o.manualEnd === "string" ? o.manualEnd : "10",
    totalPasses,
    patternLength: clampPassCount(
      typeof o.patternLength === "number"
        ? o.patternLength
        : finiteTotal ?? 3
    ),
    passes: normalizePasses(o.passes),
    finish: o.finish === "stop" ? "stop" : "continue",
    selectedOnly: o.selectedOnly === true,
  };
}
