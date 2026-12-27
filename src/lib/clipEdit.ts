/**
 * Edição de faixas na linha da música: cada faixa é um bloco que pode ser
 * movimentado (offset), cortado nas bordas (trim, sem apagar o áudio) e
 * duplicado. Lógica pura: converte entre o tempo da linha da música e o
 * tempo dentro do arquivo da faixa.
 */

export type ClipEdit = {
  /** Onde o bloco começa na linha da música (segundos, >= 0). */
  offset: number;
  /** Corte no início do arquivo (segundos dentro do arquivo). */
  trimStart: number;
  /** Corte no fim do arquivo (segundos dentro do arquivo). */
  trimEnd: number;
};

export const MIN_CLIP_SECONDS = 0.5;

export function defaultClipEdit(duration: number): ClipEdit {
  return { offset: 0, trimStart: 0, trimEnd: Math.max(0, duration) };
}

/** Garante valores válidos para uma faixa com a duração dada. */
export function normalizeClipEdit(
  edit: Partial<ClipEdit> | null | undefined,
  duration: number
): ClipEdit {
  const d = Math.max(0, duration);
  if (d === 0) return { offset: 0, trimStart: 0, trimEnd: 0 };
  const num = (v: unknown, fallback: number) =>
    typeof v === "number" && Number.isFinite(v) ? v : fallback;
  let trimStart = Math.min(Math.max(0, num(edit?.trimStart, 0)), d);
  let trimEnd = Math.min(Math.max(0, num(edit?.trimEnd, d)), d);
  if (trimEnd - trimStart < MIN_CLIP_SECONDS) {
    // Bloco mínimo: expande para o lado que couber.
    trimEnd = Math.min(d, trimStart + MIN_CLIP_SECONDS);
    trimStart = Math.max(0, trimEnd - MIN_CLIP_SECONDS);
  }
  const offset = Math.max(0, num(edit?.offset, 0));
  return { offset, trimStart, trimEnd };
}

export type ClipSpan = { start: number; end: number; length: number };

/** Onde o bloco fica na linha da música. */
export function clipSpan(edit: ClipEdit): ClipSpan {
  const length = Math.max(0, edit.trimEnd - edit.trimStart);
  return { start: edit.offset, end: edit.offset + length, length };
}

/** Movimentar: desloca o bloco inteiro, sem deixar começar antes do zero. */
export function moveClip(edit: ClipEdit, deltaSeconds: number): ClipEdit {
  return { ...edit, offset: Math.max(0, edit.offset + deltaSeconds) };
}

/**
 * Cortar/expandir a borda esquerda: a borda anda na linha da música e o
 * corte dentro do arquivo acompanha; a borda direita fica fixa. Arrastar
 * para a esquerda além do corte expande de volta (o áudio não foi apagado).
 */
export function trimClipStart(
  edit: ClipEdit,
  deltaSeconds: number,
  duration: number
): ClipEdit {
  const span = clipSpan(edit);
  const maxDelta = span.length - MIN_CLIP_SECONDS;
  const minDelta = -edit.trimStart; // não expande além do início do arquivo
  const delta = Math.min(Math.max(deltaSeconds, minDelta), maxDelta);
  // Também não começa antes do zero da linha da música.
  const bounded = Math.max(delta, -edit.offset);
  return normalizeClipEdit(
    {
      offset: edit.offset + bounded,
      trimStart: edit.trimStart + bounded,
      trimEnd: edit.trimEnd,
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
  const maxDelta = duration - edit.trimEnd;
  const minDelta = -(edit.trimEnd - edit.trimStart - MIN_CLIP_SECONDS);
  const delta = Math.min(Math.max(deltaSeconds, minDelta), maxDelta);
  return normalizeClipEdit(
    { ...edit, trimEnd: edit.trimEnd + delta },
    duration
  );
}

export type TimelineSegment = {
  elapsedStart: number;
  musicalStart: number;
  musicalEnd: number;
  infinite?: boolean;
};

/**
 * Converte trechos da linha da música (com ou sem plano de repetições)
 * para trechos dentro do arquivo da faixa, cortando o que cai fora do
 * bloco. O elapsed (quando toca) acompanha o corte. Trecho infinito
 * (loop) vira loop da parte que sobra dentro do bloco.
 */
export function mapClipSegments(
  segments: readonly TimelineSegment[],
  edit: ClipEdit
): TimelineSegment[] {
  const span = clipSpan(edit);
  const out: TimelineSegment[] = [];
  for (const seg of segments) {
    const start = Math.max(seg.musicalStart, span.start);
    const end = Math.min(seg.musicalEnd, span.end);
    if (end <= start) continue;
    out.push({
      elapsedStart: seg.elapsedStart + (start - seg.musicalStart),
      musicalStart: edit.trimStart + (start - edit.offset),
      musicalEnd: edit.trimStart + (end - edit.offset),
      infinite: seg.infinite,
    });
  }
  return out;
}

export function isClipEdited(edit: ClipEdit, duration: number): boolean {
  return (
    edit.offset > 0.001 ||
    edit.trimStart > 0.001 ||
    edit.trimEnd < duration - 0.001
  );
}
