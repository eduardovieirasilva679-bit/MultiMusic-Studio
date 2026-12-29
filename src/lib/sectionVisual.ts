/**
 * Visual das partes da música na onda principal da mesa (inspirado no
 * print que o usuário aprovou: blocos coloridos translúcidos sobre a
 * onda, sigla no topo e nome embaixo). Desenho próprio: cor e sigla
 * derivam do nome da parte, sem copiar marca nem assets de ninguém.
 */

export type SectionVisual = {
  /** Sigla curta do bloco: I, V, PR, R, P, F... */
  sigla: string;
  /** Cor do bloco (hex), uma por tipo de parte. */
  color: string;
};

export type SectionRange = {
  id: string;
  name: string;
  start: number;
  end: number;
  sigla: string;
  color: string;
};

function normalizeName(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

/** Tipos de parte com cor escolhível nas Configurações. */
export type SectionKindId =
  | "intro"
  | "verso"
  | "pre-refrao"
  | "refrao"
  | "ponte"
  | "final";

export const SECTION_KINDS: { id: SectionKindId; label: string; sigla: string }[] = [
  { id: "intro", label: "Intro", sigla: "I" },
  { id: "verso", label: "Verso", sigla: "V" },
  { id: "pre-refrao", label: "Pré-refrão", sigla: "PR" },
  { id: "refrao", label: "Refrão", sigla: "R" },
  { id: "ponte", label: "Ponte", sigla: "P" },
  { id: "final", label: "Final", sigla: "F" },
];

const KIND_MATCH: { id: SectionKindId; match: RegExp }[] = [
  { id: "intro", match: /intro|introducao|abertura/ },
  { id: "pre-refrao", match: /pre[-\s]?refrao|pre[-\s]?chorus/ },
  { id: "refrao", match: /refrao|chorus/ },
  { id: "verso", match: /verso|verse|estrofe/ },
  { id: "ponte", match: /ponte|bridge/ },
  { id: "final", match: /final|outro|fim|encerramento/ },
];

/** Tipo da parte pelo nome, ou null para nomes livres. */
export function sectionKind(name: string): SectionKindId | null {
  const normalized = normalizeName(name);
  return KIND_MATCH.find((k) => k.match.test(normalized))?.id ?? null;
}

const KINDS: { match: RegExp; sigla: string; color: string }[] = [
  { match: /contagem|count/, sigla: "C", color: "#8b939c" },
  { match: /intro|introducao|abertura/, sigla: "I", color: "#7bc950" },
  { match: /pre[-\s]?refrao|pre[-\s]?chorus/, sigla: "PR", color: "#f3722c" },
  { match: /refrao|chorus/, sigla: "R", color: "#3fa7d6" },
  { match: /verso|verse|estrofe/, sigla: "V", color: "#e8b93c" },
  { match: /ponte|bridge/, sigla: "P", color: "#b388eb" },
  { match: /final|outro|fim|encerramento/, sigla: "F", color: "#43aa8b" },
  { match: /solo|instrumental/, sigla: "S", color: "#c9a227" },
  { match: /interludio|interlude|transicao/, sigla: "IN", color: "#4f7fa8" },
];

/** Cor e sigla de uma parte pelo nome (exemplo do usuário: intro verde, verso amarelo, pré-refrão laranja, refrão azul, ponte roxa). */
export function sectionVisual(name: string): SectionVisual {
  const normalized = normalizeName(name);
  for (const kind of KINDS) {
    if (kind.match.test(normalized)) {
      return { sigla: kind.sigla, color: kind.color };
    }
  }
  const words = normalized.split(/\s+/).filter(Boolean);
  const sigla =
    words.length >= 2
      ? (words[0][0] + words[1][0]).toUpperCase()
      : (words[0]?.slice(0, 2) ?? "?").toUpperCase();
  return { sigla, color: "#3d7ea6" };
}

/**
 * Trechos das partes para desenhar sobre a onda: cada parte vai do seu
 * início até o fim manual (se houver), a próxima parte ou o fim da
 * música. Marcadores fora da duração são cortados; trecho vazio some.
 */
export function sectionRanges(
  markers: readonly { id: string; name: string; time: number; end?: number | null }[],
  duration: number
): SectionRange[] {
  if (!(duration > 0)) return [];
  const sorted = [...markers].sort((a, b) => a.time - b.time);
  const ranges: SectionRange[] = [];
  sorted.forEach((marker, i) => {
    const start = Math.max(0, Math.min(duration, marker.time));
    const nextStart = i + 1 < sorted.length ? sorted[i + 1].time : duration;
    const rawEnd =
      marker.end !== null && marker.end !== undefined && marker.end > marker.time
        ? marker.end
        : nextStart;
    const end = Math.max(start, Math.min(duration, rawEnd));
    if (end - start < 0.05) return;
    const visual = sectionVisual(marker.name);
    ranges.push({
      id: marker.id,
      name: marker.name,
      start,
      end,
      sigla: visual.sigla,
      color: visual.color,
    });
  });
  return ranges;
}

/** Parte em que a posição atual está (para destacar o bloco), ou null. */
export function currentSectionId(
  ranges: readonly SectionRange[],
  position: number
): string | null {
  const found = ranges.find(
    (range) => position >= range.start && position < range.end
  );
  return found ? found.id : null;
}
