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
