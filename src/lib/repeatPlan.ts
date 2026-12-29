// Plano de repetições: área vinculada a uma seção (verso/refrão/ponte…)
// ou A/B manual, de 1x a 10x (ou infinito), com as faixas que tocam em
// cada passagem. Funções puras, testáveis sem navegador nem Web Audio
// (ver repeatPlan.test.ts).

export const MAX_REPEAT_PASSES = 10;
/** Máximo de blocos de repetição programados na mesma música. */
export const MAX_REPEAT_BLOCKS = 6;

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
  /** Fim próprio da parte manual; ausente = até o próximo marcador. */
  end?: number | null;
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
  // Parte manual tem fim próprio (ex.: refrão 1:30-2:00); sem fim,
  // vale até o próximo marcador ou o fim da música.
  const end =
    marker.end && marker.end > marker.time
      ? Math.min(marker.end, duration || marker.end)
      : next
        ? next.time
        : duration;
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
  if (!(length > 0) || !Number.isFinite(elapsed)) {
    return { phase: "after", pass: 0, patternIndex: 0 };
  }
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

/* --- Múltiplos blocos programados (verso, depois refrão…) --- */

export interface ResolvedRepeatBlock {
  id: string;
  label: string;
  region: { start: number; end: number };
  /** 1..10 ou Infinity (só o último bloco, pela posição, pode ser infinito). */
  totalPasses: number;
  patternLength: number;
  passes: PassSelection[];
}

/** Blocos sempre executados na ordem em que aparecem na música. */
export function sortRepeatBlocks<T extends { region: { start: number; end: number } }>(
  blocks: T[]
): T[] {
  return [...blocks].sort(
    (a, b) => a.region.start - b.region.start || a.region.end - b.region.end
  );
}

/** Pares de blocos cujas áreas se sobrepõem (encostar no fim não sobrepõe). */
export function overlappingBlocks(
  blocks: ResolvedRepeatBlock[]
): [ResolvedRepeatBlock, ResolvedRepeatBlock][] {
  const sorted = sortRepeatBlocks(blocks);
  const pairs: [ResolvedRepeatBlock, ResolvedRepeatBlock][] = [];
  for (let i = 0; i < sorted.length; i++) {
    for (let j = i + 1; j < sorted.length; j++) {
      if (sorted[j].region.start < sorted[i].region.end - 1e-9) {
        pairs.push([sorted[i], sorted[j]]);
      }
    }
  }
  return pairs;
}

export interface ProgramSegment {
  musicalStart: number;
  musicalEnd: number;
  elapsedStart: number;
  elapsedEnd: number; // Infinity no trecho infinito
  /** Índice do bloco (na ordem da música) ou null fora de bloco. */
  blockIndex: number | null;
  /** Passagem 1-based dentro do bloco, ou null fora de bloco. */
  pass: number | null;
  patternIndex: number;
  /** Trecho que repete para sempre (passagens 2, 3, 4… do bloco infinito). */
  infinite?: boolean;
}

export interface RepeatProgram {
  segments: ProgramSegment[];
  /** Duração total desde o play (Infinity com bloco infinito). */
  totalElapsed: number;
  /** true quando a programação para no fim do último bloco executado. */
  stoppedAtBlockEnd: boolean;
  /** Posição musical onde para (fim do último bloco), se stoppedAtBlockEnd. */
  endPosition: number | null;
  /** Blocos efetivamente executados a partir de startAt (ordem da música). */
  executedBlocks: ResolvedRepeatBlock[];
}

/**
 * Monta a linha do tempo da programação a partir de startAt.
 * Semântica: toca normal; ao chegar na área de um bloco, repete conforme
 * o bloco; terminou, continua e repete o próximo bloco ao alcançá-lo.
 * Bloco cuja área já passou (fim <= startAt) não executa neste play —
 * vale na próxima vez que a área for alcançada (voltar/buscar/recomeçar).
 * Começar dentro da área conta como 1ª passagem parcial. Depois do
 * último bloco executado vale o fim escolhido (continuar/parar); se
 * nenhum bloco executa, a música toca até o fim normalmente.
 */
export function buildRepeatProgram(
  startAt: number,
  longest: number,
  blocks: ResolvedRepeatBlock[],
  finish: "continue" | "stop"
): RepeatProgram {
  const safeStartAt = Number.isFinite(startAt) ? Math.max(0, startAt) : 0;
  const safeLongest = Number.isFinite(longest) ? Math.max(0, longest) : 0;
  const sorted = sortRepeatBlocks(blocks).filter(
    (b) =>
      Number.isFinite(b.region.start) &&
      Number.isFinite(b.region.end) &&
      b.region.end > b.region.start &&
      b.region.end > safeStartAt
  );
  const segments: ProgramSegment[] = [];
  let cursor = safeStartAt;
  let elapsed = 0;
  const push = (
    musicalStart: number,
    musicalEnd: number,
    blockIndex: number | null,
    pass: number | null,
    patternIndex = 0
  ) => {
    if (musicalEnd <= musicalStart) return;
    segments.push({
      musicalStart,
      musicalEnd,
      elapsedStart: elapsed,
      elapsedEnd: elapsed + (musicalEnd - musicalStart),
      blockIndex,
      pass,
      patternIndex,
    });
    elapsed += musicalEnd - musicalStart;
  };

  sorted.forEach((block, blockIndex) => {
    const { start, end } = block.region;
    const pattern = clampPassCount(block.patternLength);
    if (cursor < start) push(cursor, start, null, null);
    // 1ª passagem (parcial se o play começou dentro da área).
    push(Math.max(cursor, start), end, blockIndex, 1, 0);
    // Infinito só vale no ÚLTIMO bloco executado. Infinito no meio
    // (plano salvo/adulterado) gerava elapsed Infinity e trechos
    // inalcançáveis depois dele; aqui ele toca uma passagem só e a
    // programação segue (a validação avisa a pessoa na tela).
    if (block.totalPasses === Infinity && blockIndex === sorted.length - 1) {
      segments.push({
        musicalStart: start,
        musicalEnd: end,
        elapsedStart: elapsed,
        elapsedEnd: Infinity,
        blockIndex,
        pass: 2,
        patternIndex: 1 % pattern,
        infinite: true,
      });
      elapsed = Infinity;
      cursor = end;
      return;
    }
    const total = clampPassCount(block.totalPasses);
    for (let pass = 2; pass <= total; pass++) {
      push(start, end, blockIndex, pass, (pass - 1) % pattern);
    }
    cursor = end;
  });

  const stoppedAtBlockEnd =
    finish === "stop" && sorted.length > 0 && Number.isFinite(elapsed);
  if (!stoppedAtBlockEnd && Number.isFinite(elapsed) && cursor < safeLongest) {
    push(cursor, safeLongest, null, null);
  }
  return {
    segments,
    totalElapsed: elapsed,
    stoppedAtBlockEnd,
    endPosition: stoppedAtBlockEnd ? sorted[sorted.length - 1].region.end : null,
    executedBlocks: sorted,
  };
}

export interface ProgramPhase {
  blockIndex: number;
  pass: number;
  patternIndex: number;
}

/** Em qual bloco/passagem estamos neste instante (null = fora de bloco). */
export function programPhaseAtElapsed(
  program: RepeatProgram,
  elapsed: number
): ProgramPhase | null {
  for (const seg of program.segments) {
    if (elapsed < seg.elapsedStart) return null;
    if (elapsed >= seg.elapsedEnd) continue;
    if (seg.blockIndex === null || seg.pass === null) return null;
    if (seg.infinite) {
      const length = seg.musicalEnd - seg.musicalStart;
      const cycle = Math.floor((elapsed - seg.elapsedStart) / length);
      const pass = seg.pass + cycle;
      return {
        blockIndex: seg.blockIndex,
        pass,
        patternIndex: (pass - 1) % Math.max(1, inferPattern(seg, program)),
      };
    }
    return {
      blockIndex: seg.blockIndex,
      pass: seg.pass,
      patternIndex: seg.patternIndex,
    };
  }
  return null;
}

function inferPattern(seg: ProgramSegment, program: RepeatProgram): number {
  const block = program.executedBlocks[seg.blockIndex ?? 0];
  return block ? clampPassCount(block.patternLength) : 1;
}

/** Posição visual na música a partir do tempo decorrido da programação. */
export function programPositionAtElapsed(
  program: RepeatProgram,
  elapsed: number,
  startAt: number,
  longest: number
): number {
  for (const seg of program.segments) {
    if (elapsed < seg.elapsedStart) break;
    if (elapsed < seg.elapsedEnd) {
      if (seg.infinite) {
        const length = seg.musicalEnd - seg.musicalStart;
        return seg.musicalStart + ((elapsed - seg.elapsedStart) % length);
      }
      return seg.musicalStart + (elapsed - seg.elapsedStart);
    }
  }
  if (program.stoppedAtBlockEnd && program.endPosition !== null) {
    return program.endPosition;
  }
  return Math.min(longest, startAt + Math.max(0, elapsed));
}

/** Validação da programação inteira (limite, sobreposição, infinito). */
export function validateRepeatBlocks(
  blocks: ResolvedRepeatBlock[]
): RepeatPlanValidation {
  const errors: string[] = [];
  const warnings: string[] = [];
  if (blocks.length === 0) {
    errors.push("Adicione pelo menos uma repetição ao plano.");
  }
  if (blocks.length > MAX_REPEAT_BLOCKS) {
    errors.push(
      `Máximo de ${MAX_REPEAT_BLOCKS} repetições programadas por música. Remova uma para adicionar outra.`
    );
  }
  const sorted = sortRepeatBlocks(blocks);
  sorted.forEach((block, i) => {
    if (block.totalPasses === Infinity && i !== sorted.length - 1) {
      errors.push(
        `“${block.label}” está infinito, mas há outra repetição depois dele na música: o infinito só pode ser o último bloco.`
      );
    }
  });
  overlappingBlocks(blocks).forEach(([a, b]) => {
    errors.push(
      `As áreas de “${a.label}” e “${b.label}” se sobrepõem. Ajuste as seções/tempos para uma terminar antes de a outra começar.`
    );
  });
  return { errors, warnings };
}

/* --- Repetição é opcional: nunca bloqueia o play --- */

export interface RepeatPlayDecision {
  /** true só com plano ligado E válido; senão a música toca normal. */
  usePlan: boolean;
  /** Aviso curto, uma única vez, ou null sem aviso. */
  warning: string | null;
  /** Plano ligado mas incompleto: desativar automaticamente para não
   *  avisar a cada play (o estado salvo não pode virar nag). */
  autoDisable: boolean;
}

/**
 * Decisão do play/exportação diante do plano de repetições.
 * Plano desligado: toca normal, sem aviso. Plano ligado e válido:
 * aplica a programação. Plano ligado mas incompleto/inválido (ex.:
 * bloco sem parte selecionada, estado salvo de outra música): toca a
 * música normal e avisa o que falta — selecionar uma parte para
 * repetição nunca é requisito para dar play.
 */
export function repeatPlanPlayDecision(
  enabled: boolean,
  errors: string[]
): RepeatPlayDecision {
  if (!enabled) return { usePlan: false, warning: null, autoDisable: false };
  if (errors.length === 0) return { usePlan: true, warning: null, autoDisable: false };
  return {
    usePlan: false,
    autoDisable: true,
    warning:
      `Repetições desativadas: plano incompleto (${errors[0]}) ` +
      "Complete na página Edições do projeto (engrenagem da mesa) e ligue de novo quando quiser.",
  };
}

/* --- Persistência (localStorage), com leitura segura e migração --- */

export interface PersistedRepeatBlock {
  id: string;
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
}

export interface PersistedRepeatPlan {
  enabled: boolean;
  blocks: PersistedRepeatBlock[];
  finish: "continue" | "stop";
  selectedOnly: boolean;
}

export function defaultRepeatBlock(id = "bloco-1"): PersistedRepeatBlock {
  return {
    id,
    areaMode: "manual",
    sectionName: null,
    sectionStart: null,
    sectionEnd: null,
    manualStart: "0",
    manualEnd: "10",
    totalPasses: "3",
    patternLength: 3,
    passes: normalizePasses(null),
  };
}

export const DEFAULT_REPEAT_PLAN: PersistedRepeatPlan = {
  enabled: false,
  blocks: [defaultRepeatBlock()],
  finish: "continue",
  selectedOnly: false,
};

/** Teto de tempo de um bloco de repetição: 4 horas (como as pistas). */
export const MAX_REPEAT_TIME_SECONDS = 4 * 60 * 60;

function clampRepeatTime(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  return Math.min(MAX_REPEAT_TIME_SECONDS, Math.max(0, value));
}

function clampRepeatTimeText(value: unknown, fallback: string): string {
  if (typeof value !== "string") return fallback;
  const parsed = Number(value.replace(",", "."));
  if (!Number.isFinite(parsed)) return fallback;
  return String(
    Math.min(MAX_REPEAT_TIME_SECONDS, Math.max(0, parsed))
  );
}

function sanitizeBlock(raw: unknown, fallbackId: string): PersistedRepeatBlock {
  const base = defaultRepeatBlock(fallbackId);
  if (!raw || typeof raw !== "object") return base;
  const o = raw as Record<string, unknown>;
  const totalRaw = typeof o.totalPasses === "string" ? o.totalPasses : "";
  const totalPasses =
    totalRaw === "infinite"
      ? "infinite"
      : String(clampPassCount(Number(totalRaw) || 3));
  const finiteTotal = totalPasses === "infinite" ? null : Number(totalPasses);
  const sectionStart = clampRepeatTime(o.sectionStart);
  const sectionEndRaw = clampRepeatTime(o.sectionEnd);
  const sectionEnd =
    sectionStart !== null && sectionEndRaw !== null && sectionEndRaw > sectionStart
      ? sectionEndRaw
      : null;
  return {
    id: typeof o.id === "string" && o.id ? o.id : fallbackId,
    areaMode: o.areaMode === "section" ? "section" : "manual",
    sectionName:
      typeof o.sectionName === "string" && o.sectionName.trim()
        ? o.sectionName.slice(0, 80)
        : null,
    sectionStart,
    sectionEnd,
    manualStart: clampRepeatTimeText(o.manualStart, "0"),
    manualEnd: clampRepeatTimeText(o.manualEnd, "10"),
    totalPasses,
    patternLength: clampPassCount(
      typeof o.patternLength === "number"
        ? o.patternLength
        : finiteTotal ?? 3
    ),
    passes: normalizePasses(o.passes),
  };
}

export function sanitizePersistedRepeatPlan(
  raw: unknown
): PersistedRepeatPlan {
  if (!raw || typeof raw !== "object") {
    return { ...DEFAULT_REPEAT_PLAN, blocks: [defaultRepeatBlock()] };
  }
  const o = raw as Record<string, unknown>;
  let blocks: PersistedRepeatBlock[];
  if (Array.isArray(o.blocks) && o.blocks.length > 0) {
    const seenIds = new Set<string>();
    blocks = o.blocks
      .slice(0, MAX_REPEAT_BLOCKS)
      .map((b, i) => {
        const block = sanitizeBlock(b, `bloco-${i + 1}`);
        // Ids repetidos quebravam a ligação com as seções e a tela.
        if (seenIds.has(block.id)) block.id = `bloco-${i + 1}-${seenIds.size}`;
        seenIds.add(block.id);
        return block;
      });
  } else {
    // Plano antigo (um bloco só, campos na raiz): migra sem perder nada.
    blocks = [sanitizeBlock(o, "bloco-1")];
  }
  return {
    enabled: o.enabled === true,
    blocks,
    finish: o.finish === "stop" ? "stop" : "continue",
    selectedOnly: o.selectedOnly === true,
  };
}
