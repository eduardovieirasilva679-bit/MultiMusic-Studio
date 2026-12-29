/**
 * Edição de faixas nas pistas: cada faixa é um bloco que pode ser
 * movimentado (offset), cortado nas bordas (trim, sem apagar o áudio),
 * esticado/encolhido no tempo (stretch, sem mudar o tom — como o
 * arrastar a borda no CapCut) e duplicado. Lógica pura: converte entre
 * o tempo das pistas e o tempo dentro do arquivo da faixa.
 */

export type ClipEdit = {
  /** Onde o bloco começa nas pistas (segundos, >= 0). */
  offset: number;
  /** Corte no início do arquivo (segundos dentro do arquivo). */
  trimStart: number;
  /** Corte no fim do arquivo (segundos dentro do arquivo). */
  trimEnd: number;
  /**
   * Fator de esticamento: a duração do bloco nas pistas é
   * (trimEnd - trimStart) × stretch. 1 = original; 2 = o dobro do
   * tempo (áudio esticado sem mudar o tom); 0,5 = metade.
   */
  stretch: number;
  /** Fade-in em segundos das pistas (0 = sem fade). */
  fadeIn: number;
  /** Fade-out em segundos das pistas (0 = sem fade). */
  fadeOut: number;
  /**
   * Repetir o padrão do bloco até este instante das pistas
   * (0 = desligado). É o caso do click curto numa música longa:
   * em vez de esticar além de 400% (o espaçamento ficaria errado),
   * o padrão original se repete até o final, mantendo o andamento.
   */
  repeatUntil?: number;
};

export const MIN_CLIP_SECONDS = 0.5;
/**
 * Teto da linha da música (offset/repeatUntil): 4 horas. Sem teto, um
 * valor salvo/adulterado enorme (ex.: 1e9) criava duração absurda,
 * rolagem infinita e milhares de voltas do padrão. Música de verdade
 * (mesmo show longo) fica muito abaixo disso.
 */
export const MAX_CLIP_TIMELINE_SECONDS = 4 * 60 * 60;

export function clampTimelineSeconds(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.min(MAX_CLIP_TIMELINE_SECONDS, value);
}
/** Limites honestos do esticamento: 25% a 400% da duração original. */
export const MIN_STRETCH = 0.25;
export const MAX_STRETCH = 4;

export function clampStretch(stretch: number): number {
  if (!Number.isFinite(stretch) || stretch <= 0) return 1;
  return Math.min(MAX_STRETCH, Math.max(MIN_STRETCH, stretch));
}

export function defaultClipEdit(duration: number): ClipEdit {
  return {
    offset: 0,
    trimStart: 0,
    trimEnd: Math.max(0, duration),
    stretch: 1,
    fadeIn: 0,
    fadeOut: 0,
    repeatUntil: 0,
  };
}

/** Teto de cada fade (como as barrinhas do CapCut): 10s. */
export const MAX_FADE_SECONDS = 10;

export function clampFade(fade: number, spanLength: number): number {
  if (!Number.isFinite(fade) || fade <= 0) return 0;
  return Math.min(MAX_FADE_SECONDS, Math.max(0, spanLength), fade);
}

/** Garante valores válidos para uma faixa com a duração dada. */
export function normalizeClipEdit(
  edit: Partial<ClipEdit> | null | undefined,
  duration: number
): ClipEdit {
  const d = Math.max(0, duration);
  if (d === 0) return { offset: 0, trimStart: 0, trimEnd: 0, stretch: 1, fadeIn: 0, fadeOut: 0, repeatUntil: 0 };
  const num = (v: unknown, fallback: number) =>
    typeof v === "number" && Number.isFinite(v) ? v : fallback;
  let trimStart = Math.min(Math.max(0, num(edit?.trimStart, 0)), d);
  let trimEnd = Math.min(Math.max(0, num(edit?.trimEnd, d)), d);
  if (trimEnd - trimStart < MIN_CLIP_SECONDS) {
    // Bloco mínimo: expande para o lado que couber.
    trimEnd = Math.min(d, trimStart + MIN_CLIP_SECONDS);
    trimStart = Math.max(0, trimEnd - MIN_CLIP_SECONDS);
  }
  const offset = clampTimelineSeconds(num(edit?.offset, 0));
  const stretch = clampStretch(num(edit?.stretch, 1));
  const baseLength = (trimEnd - trimStart) * stretch;
  const rawRepeat = clampTimelineSeconds(num(edit?.repeatUntil, 0));
  const repeatUntil =
    rawRepeat > offset + baseLength + 0.001 ? rawRepeat : 0;
  const spanLength = repeatUntil > 0 ? repeatUntil - offset : baseLength;
  const fadeIn = clampFade(num(edit?.fadeIn, 0), spanLength);
  const fadeOut = clampFade(num(edit?.fadeOut, 0), spanLength);
  return { offset, trimStart, trimEnd, stretch, fadeIn, fadeOut, repeatUntil };
}

export type ClipSpan = { start: number; end: number; length: number };

/** Duração de uma passagem do padrão, sem a repetição até o final. */
export function clipBaseLength(edit: ClipEdit): number {
  return Math.max(0, edit.trimEnd - edit.trimStart) * clampStretch(edit.stretch);
}

/** Onde o bloco fica nas pistas (esticamento + repetição). */
export function clipSpan(edit: ClipEdit): ClipSpan {
  const base = clipBaseLength(edit);
  const repeatUntil = edit.repeatUntil ?? 0;
  const length =
    repeatUntil > edit.offset + base ? repeatUntil - edit.offset : base;
  return { start: edit.offset, end: edit.offset + length, length };
}

/** Movimentar: desloca o bloco inteiro, sem deixar começar antes do zero. */
export function moveClip(edit: ClipEdit, deltaSeconds: number): ClipEdit {
  const offset = clampTimelineSeconds(
    Math.max(0, edit.offset + (Number.isFinite(deltaSeconds) ? deltaSeconds : 0))
  );
  const applied = offset - edit.offset;
  return {
    ...edit,
    offset,
    repeatUntil: edit.repeatUntil
      ? clampTimelineSeconds(edit.repeatUntil + applied)
      : 0,
  };
}

/**
 * Cortar/expandir a borda esquerda: a borda anda nas pistas e o
 * corte dentro do arquivo acompanha (dividido pelo esticamento); a
 * borda direita fica fixa. Arrastar para a esquerda além do corte
 * expande de volta (o áudio não foi apagado).
 */
export function trimClipStart(
  edit: ClipEdit,
  deltaSeconds: number,
  duration: number
): ClipEdit {
  const stretch = clampStretch(edit.stretch);
  const trimLength = edit.trimEnd - edit.trimStart;
  // Delta nas pistas -> delta dentro do arquivo.
  const maxFileDelta = trimLength - MIN_CLIP_SECONDS;
  const minFileDelta = -edit.trimStart; // não expande além do início
  const safeDelta = Number.isFinite(deltaSeconds) ? deltaSeconds : 0;
  const fileDelta = Math.min(
    Math.max(safeDelta / stretch, minFileDelta),
    maxFileDelta
  );
  // Também não começa antes do zero das pistas.
  const boundedFile = Math.max(fileDelta, -edit.offset / stretch);
  // Preserva fade-in/out e repeatUntil: cortar a borda esquerda não
  // pode apagar o fade nem o "repetir até o final" (a borda direita,
  // incluindo o fim da repetição, fica fixa).
  return normalizeClipEdit(
    {
      ...edit,
      offset: edit.offset + boundedFile * stretch,
      trimStart: edit.trimStart + boundedFile,
      trimEnd: edit.trimEnd,
      stretch,
    },
    duration
  );
}

/** Cortar/expandir a borda direita; a esquerda fica fixa. */
export function trimClipEnd(
  edit: ClipEdit,
  deltaSeconds: number,
  duration: number
): ClipEdit {
  const stretch = clampStretch(edit.stretch);
  const maxFileDelta = duration - edit.trimEnd;
  const minFileDelta = -(edit.trimEnd - edit.trimStart - MIN_CLIP_SECONDS);
  const safeDelta = Number.isFinite(deltaSeconds) ? deltaSeconds : 0;
  const fileDelta = Math.min(
    Math.max(safeDelta / stretch, minFileDelta),
    maxFileDelta
  );
  return normalizeClipEdit(
    { ...edit, trimEnd: edit.trimEnd + fileDelta, stretch },
    duration
  );
}

/**
 * Esticar/encolher arrastando a borda direita: a esquerda (offset e
 * corte) fica fixa e a duração do bloco muda de deltaSeconds na linha
 * da música, mudando só o fator de esticamento (25%–400%).
 */
export function stretchClipEnd(
  edit: ClipEdit,
  deltaSeconds: number,
  duration: number
): ClipEdit {
  return stretchClipToLength(edit, clipBaseLength(edit) + deltaSeconds, duration);
}

/**
 * Esticar/encolher arrastando a borda esquerda: a borda direita fica
 * fixa nas pistas; o começo anda e o fator acompanha. Não
 * começa antes do zero.
 */
export function stretchClipStart(
  edit: ClipEdit,
  deltaSeconds: number,
  duration: number
): ClipEdit {
  const baseLength = clipBaseLength(edit);
  const baseEnd = edit.offset + baseLength;
  const trimLength = Math.max(MIN_CLIP_SECONDS, edit.trimEnd - edit.trimStart);
  const targetLength = Math.min(
    Math.max(baseLength - deltaSeconds, trimLength * MIN_STRETCH),
    trimLength * MAX_STRETCH,
    baseEnd // offset não fica negativo
  );
  const next = stretchClipToLength(edit, targetLength, duration);
  return normalizeClipEdit(
    { ...next, offset: Math.max(0, baseEnd - clipBaseLength(next)) },
    duration
  );
}

/** Estica o bloco para durar targetLength segundos nas pistas. */
export function stretchClipToLength(
  edit: ClipEdit,
  targetLength: number,
  duration: number
): ClipEdit {
  const trimLength = Math.max(MIN_CLIP_SECONDS, edit.trimEnd - edit.trimStart);
  const bounded = Math.min(
    Math.max(targetLength, trimLength * MIN_STRETCH),
    trimLength * MAX_STRETCH
  );
  const stretch = clampStretch(bounded / trimLength);
  return normalizeClipEdit({ ...edit, stretch }, duration);
}

/**
 * Fator para a faixa terminar junto com o fim do projeto (a faixa mais
 * longa): estica até projectEnd, respeitando o teto de 400%. Devolve
 * também se o teto impediu de alcançar o fim.
 */
export function stretchToProjectEnd(
  edit: ClipEdit,
  projectEnd: number,
  duration: number
): { edit: ClipEdit; reached: boolean; looped: boolean } {
  const targetLength = Math.max(0, projectEnd - edit.offset);
  const trimLength = Math.max(MIN_CLIP_SECONDS, edit.trimEnd - edit.trimStart);
  if (targetLength > trimLength * MAX_STRETCH) {
    // Além de 400% esticar destruiria o espaçamento (o click viraria
    // outro andamento): repete o padrão original até o final.
    const next = normalizeClipEdit(
      { ...edit, stretch: 1, repeatUntil: projectEnd },
      duration
    );
    return { edit: next, reached: true, looped: true };
  }
  const next = stretchClipToLength(
    { ...edit, repeatUntil: 0 },
    targetLength,
    duration
  );
  return {
    edit: next,
    reached: Math.abs(clipSpan(next).end - projectEnd) < 0.05,
    looped: false,
  };
}

export type TimelineSegment = {
  elapsedStart: number;
  musicalStart: number;
  musicalEnd: number;
  infinite?: boolean;
  /**
   * Trecho do arquivo que se repete em ciclo até este instante
   * decorrido (voltas completas do padrão "até o final" agrupadas
   * num trecho só, em vez de milhares de trechos de um ciclo).
   */
  loopUntilElapsed?: number;
  /**
   * Trecho que volta a tocar a cada `loopPeriod` segundos decorridos,
   * para sempre (parte de um trecho infinito que cruza a volta do
   * padrão: cada pedaço repete no seu lugar do período, sem virar
   * vários loops contínuos sobrepostos).
   */
  loopPeriod?: number;
};

/**
 * Converte trechos das pistas (com ou sem plano de repetições)
 * para trechos dentro do arquivo da faixa, cortando o que cai fora do
 * bloco. O elapsed (quando toca) acompanha o corte. Com esticamento, o
 * trecho dentro do arquivo é mais curto/longo que o trecho na linha da
 * música na razão do fator — quem toca aplica a taxa correspondente
 * (tempo real: rate/stretch; buffer calculado: duração × stretch).
 * Trecho infinito (loop) vira loop da parte que sobra dentro do bloco.
 */
export function mapClipSegments(
  segments: readonly TimelineSegment[],
  edit: ClipEdit
): TimelineSegment[] {
  const span = clipSpan(edit);
  const stretch = clampStretch(edit.stretch);
  const pattern = clipBaseLength(edit);
  const out: TimelineSegment[] = [];
  if (!(pattern > 0) || !Number.isFinite(span.start) || !Number.isFinite(span.end)) {
    return out;
  }
  for (const seg of segments) {
    if (
      !Number.isFinite(seg.elapsedStart) ||
      !Number.isFinite(seg.musicalStart) ||
      !Number.isFinite(seg.musicalEnd) ||
      seg.musicalEnd <= seg.musicalStart
    ) {
      continue;
    }
    const start = Math.max(seg.musicalStart, span.start);
    const end = Math.min(seg.musicalEnd, span.end);
    if (end <= start) continue;
    // Período do trecho infinito: a área repetida inteira. Cada pedaço
    // mapeado volta no seu lugar desse período (loopPeriod), em vez de
    // cada volta do padrão virar um loop contínuo próprio (sobreposto).
    const loopPeriod = seg.infinite
      ? seg.musicalEnd - seg.musicalStart
      : undefined;
    // Com repetição até o final, o padrão se repete: cada volta vira
    // um trecho dentro do arquivo, mantendo o espaçamento original.
    // Sem teto de ciclos (o teto antigo de 2000 cortava o áudio de
    // padrão curto em música longa): voltas completas consecutivas
    // são agrupadas num trecho só com loopUntilElapsed.
    const firstCycle = Math.max(0, Math.floor((start - edit.offset) / pattern));
    let cycle = firstCycle;
    while (true) {
      const cycleStart = edit.offset + cycle * pattern;
      if (cycleStart >= end) break;
      const subStart = Math.max(start, cycleStart);
      const subEnd = Math.min(end, cycleStart + pattern);
      if (subEnd <= subStart) {
        cycle += 1;
        continue;
      }
      const isFullCycle =
        Math.abs(subStart - cycleStart) < 1e-9 &&
        Math.abs(subEnd - (cycleStart + pattern)) < 1e-9;
      if (isFullCycle && !loopPeriod) {
        // Agrupa todas as voltas completas seguintes num trecho só.
        let lastFull = cycle;
        while (edit.offset + (lastFull + 2) * pattern <= end + 1e-9) {
          lastFull += 1;
        }
        const runEnd = edit.offset + (lastFull + 1) * pattern;
        const elapsedStart = seg.elapsedStart + (cycleStart - seg.musicalStart);
        if (lastFull > cycle) {
          out.push({
            elapsedStart,
            musicalStart: edit.trimStart,
            musicalEnd: edit.trimEnd,
            loopUntilElapsed: seg.elapsedStart + (runEnd - seg.musicalStart),
          });
        } else {
          out.push({
            elapsedStart,
            musicalStart: edit.trimStart,
            musicalEnd: edit.trimEnd,
          });
        }
        cycle = lastFull + 1;
        continue;
      }
      out.push({
        elapsedStart: seg.elapsedStart + (subStart - seg.musicalStart),
        musicalStart: edit.trimStart + (subStart - cycleStart) / stretch,
        musicalEnd: edit.trimStart + (subEnd - cycleStart) / stretch,
        ...(loopPeriod ? { loopPeriod } : {}),
      });
      cycle += 1;
    }
  }
  return out;
}

export function isClipEdited(edit: ClipEdit, duration: number): boolean {
  return (
    edit.offset > 0.001 ||
    edit.trimStart > 0.001 ||
    edit.trimEnd < duration - 0.001 ||
    Math.abs(clampStretch(edit.stretch) - 1) > 0.001 ||
    edit.fadeIn > 0.001 ||
    edit.fadeOut > 0.001 ||
    (edit.repeatUntil ?? 0) > 0.001
  );
}

/**
 * Ganho do fade numa posição das pistas: 0 no começo do bloco
 * subindo até 1 no fim do fade-in; 1 até começar o fade-out, caindo a
 * 0 no fim do bloco. Fora do bloco, 0. Se os fades se sobrepõem
 * (bloco curto), vale o menor dos dois ganhos.
 */
export function fadeGainAt(edit: ClipEdit, timelinePos: number): number {
  const span = clipSpan(edit);
  if (timelinePos < span.start || timelinePos > span.end) return 0;
  let gain = 1;
  if (edit.fadeIn > 0) {
    gain = Math.min(gain, (timelinePos - span.start) / edit.fadeIn);
  }
  if (edit.fadeOut > 0) {
    gain = Math.min(gain, (span.end - timelinePos) / edit.fadeOut);
  }
  return Math.min(1, Math.max(0, gain));
}

/**
 * Dividir o bloco em dois onde está a linha do play: a parte esquerda
 * mantém offset/fade-in e perde o fade-out; a direita começa na linha,
 * mantém o fade-out e perde o fade-in. Devolve null se a linha está
 * fora do bloco ou perto demais da borda (menos de 0,5s de arquivo de
 * cada lado) — quem chama avisa sem travar nada.
 */
export function splitClipAt(
  edit: ClipEdit,
  timelinePos: number,
  duration: number
): { left: ClipEdit; right: ClipEdit } | null {
  const span = clipSpan(edit);
  const stretch = clampStretch(edit.stretch);
  if (!Number.isFinite(timelinePos)) return null;
  const filePos = edit.trimStart + (timelinePos - edit.offset) / stretch;
  if (timelinePos <= span.start || timelinePos >= span.end) {
    return null;
  }
  const pattern = clipBaseLength(edit);
  if ((edit.repeatUntil ?? 0) > span.start + pattern && pattern > 0) {
    // Bloco repetindo até o final. Um ClipEdit por lado só representa
    // a divisão sem sobrepor nem desalinhar o padrão em três casos:
    // (a) linha exatamente numa volta do padrão — esquerda repete até
    //     a linha, direita recomeça o padrão inteiro e repete até o
    //     mesmo fim;
    // (b) depois da linha não há nova volta (resta só o fim do padrão
    //     atual) — direita é esse pedaço único, sem repetir;
    // (c) linha na primeira volta e sem nova volta depois dela —
    //     os dois lados são pedaços únicos.
    // Fora disso, a direita precisaria tocar o resto do padrão e
    // depois o padrão inteiro repetindo, o que um bloco só não
    // expressa: devolve null em vez de sobrepor/desalinhar o áudio.
    const phase = (timelinePos - edit.offset) % pattern;
    const phaseFile = edit.trimStart + phase / stretch;
    const atCycleBoundary = phase < 1e-9 || pattern - phase < 1e-9;
    const remaining = span.end - timelinePos;
    const noWrapAfter = remaining <= pattern - phase + 1e-9;
    if (atCycleBoundary) {
      const left =
        timelinePos > span.start + pattern + 0.001
          ? normalizeClipEdit(
              { ...edit, repeatUntil: timelinePos, fadeOut: 0 },
              duration
            )
          : normalizeClipEdit(
              { ...edit, repeatUntil: 0, fadeOut: 0 },
              duration
            );
      // Última volta parcial: a direita é só o pedaço que resta,
      // sem estender além do fim original.
      const right =
        remaining > pattern + 0.001
          ? normalizeClipEdit(
              { ...edit, offset: timelinePos, fadeIn: 0 },
              duration
            )
          : normalizeClipEdit(
              {
                ...edit,
                offset: timelinePos,
                trimEnd: edit.trimStart + remaining / stretch,
                repeatUntil: 0,
                fadeIn: 0,
              },
              duration
            );
      if (clipSpan(left).end > timelinePos + 1e-9) return null;
      if (Math.abs(clipSpan(right).end - span.end) > 1e-6) return null;
      return { left, right };
    }
    if (!noWrapAfter) return null;
    if (
      phaseFile - edit.trimStart < MIN_CLIP_SECONDS ||
      edit.trimEnd - phaseFile < MIN_CLIP_SECONDS
    ) {
      return null;
    }
    const left =
      timelinePos > span.start + pattern + 0.001
        ? normalizeClipEdit(
            { ...edit, repeatUntil: timelinePos, fadeOut: 0 },
            duration
          )
        : normalizeClipEdit(
            { ...edit, trimEnd: phaseFile, repeatUntil: 0, fadeOut: 0 },
            duration
          );
    const right = normalizeClipEdit(
      {
        ...edit,
        offset: timelinePos,
        trimStart: phaseFile,
        // Só o que resta até o fim original (pode ser volta parcial).
        trimEnd: phaseFile + remaining / stretch,
        repeatUntil: 0,
        fadeIn: 0,
      },
      duration
    );
    if (clipSpan(left).end > timelinePos + 1e-9) return null;
    if (Math.abs(clipSpan(right).end - span.end) > 1e-6) return null;
    return { left, right };
  }
  if (
    filePos - edit.trimStart < MIN_CLIP_SECONDS ||
    edit.trimEnd - filePos < MIN_CLIP_SECONDS
  ) {
    return null;
  }
  const left = normalizeClipEdit(
    { ...edit, trimEnd: filePos, fadeOut: 0, repeatUntil: 0 },
    duration
  );
  const right = normalizeClipEdit(
    { ...edit, offset: timelinePos, trimStart: filePos, fadeIn: 0, repeatUntil: 0 },
    duration
  );
  return { left, right };
}
