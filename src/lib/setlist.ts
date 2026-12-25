// Setlist do modo ao vivo: fila de músicas, cada uma com suas faixas
// WAV (como um projeto). Funções puras de fila/transição/persistência,
// testáveis sem navegador (ver setlist.test.ts).

export type LiveTransition = "imediata" | "pausa-2s";

/**
 * Biblioteca de arquivos prontos do modo ao vivo: no máximo 6 músicas
 * prontas salvas no programa. A biblioteca já é a ordem do show.
 */
export const MAX_LIVE_LIBRARY_SONGS = 6;

export const LIVE_LIBRARY_FULL_MESSAGE =
  "Biblioteca cheia: máximo de 6 músicas prontas. Remova uma para adicionar outra.";

/** Pode adicionar outra música pronta à biblioteca? */
export function canAddToLiveLibrary(currentCount: number): boolean {
  return currentCount < MAX_LIVE_LIBRARY_SONGS;
}

/**
 * Biblioteca antiga com mais de 6 músicas salvas: nada é apagado em
 * silêncio; mostra todas, avisa o limite novo e bloqueia adicionar
 * até voltar a 6 ou menos.
 */
export function liveLibraryOverLimit(currentCount: number): boolean {
  return currentCount > MAX_LIVE_LIBRARY_SONGS;
}

export function transitionDelaySeconds(transition: LiveTransition): number {
  return transition === "pausa-2s" ? 2 : 0;
}

/** Próximo índice da fila, ou null no fim da lista. */
export function nextSongIndex(
  current: number,
  total: number
): number | null {
  if (total <= 0 || current < 0) return null;
  return current + 1 < total ? current + 1 : null;
}

/** Índice anterior, ou null já na primeira música. */
export function previousSongIndex(current: number): number | null {
  return current > 0 ? current - 1 : null;
}

export function isLastSong(current: number, total: number): boolean {
  return total > 0 && current === total - 1;
}

/** Move um item da lista (subir/descer no celular), sem sair dos limites. */
export function moveItem<T>(list: T[], from: number, to: number): T[] {
  if (from < 0 || from >= list.length) return [...list];
  const target = Math.max(0, Math.min(list.length - 1, to));
  if (target === from) return [...list];
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(target, 0, item);
  return next;
}

/**
 * Depois de remover/reordenar, onde fica a música que estava carregada?
 * Segue o id dela; se ela sumiu, aponta para quem ocupou o lugar
 * (ou null se a lista esvaziou).
 */
export function loadedIndexAfterChange(
  songs: { id: string }[],
  loadedId: string | null,
  previousIndex: number
): number | null {
  if (songs.length === 0) return null;
  if (loadedId) {
    const found = songs.findIndex((s) => s.id === loadedId);
    if (found >= 0) return found;
  }
  return Math.max(0, Math.min(songs.length - 1, previousIndex));
}

/* --- Persistência honesta: só a estrutura, nunca os WAV --- */

export interface PersistedSong {
  name: string;
  /** Nomes dos arquivos das faixas (os WAV não são salvos). */
  fileNames: string[];
  /** URL da capa escolhida pela pessoa (só a referência, sem baixar). */
  coverUrl: string | null;
  /** true = capa escolhida/removida pela pessoa: não sobrescrever. */
  coverManual: boolean;
}

export interface PersistedSetlist {
  songs: PersistedSong[];
  transition: LiveTransition;
}

export function sanitizePersistedSetlist(raw: unknown): PersistedSetlist {
  if (!raw || typeof raw !== "object") {
    return { songs: [], transition: "imediata" };
  }
  const o = raw as Record<string, unknown>;
  const songs: PersistedSong[] = [];
  if (Array.isArray(o.songs)) {
    for (const entry of o.songs.slice(0, 100)) {
      if (!entry || typeof entry !== "object") continue;
      const song = entry as Record<string, unknown>;
      const name =
        typeof song.name === "string" && song.name.trim()
          ? song.name.slice(0, 80)
          : "Música";
      const fileNames = Array.isArray(song.fileNames)
        ? song.fileNames
            .filter((f): f is string => typeof f === "string")
            .slice(0, 18)
        : [];
      const rawCover = typeof song.coverUrl === "string" ? song.coverUrl : null;
      const coverUrl =
        rawCover && rawCover.startsWith("https://")
          ? rawCover.slice(0, 500)
          : rawCover &&
              rawCover.startsWith("data:image/") &&
              rawCover.length <= 600000
            ? rawCover
            : null;
      songs.push({ name, fileNames, coverUrl, coverManual: song.coverManual === true });
    }
  }
  return {
    songs,
    transition: o.transition === "pausa-2s" ? "pausa-2s" : "imediata",
  };
}
