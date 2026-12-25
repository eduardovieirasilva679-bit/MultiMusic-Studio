// Setlist do modo ao vivo: fila de músicas, cada uma com suas faixas
// WAV (como um projeto). Funções puras de fila/transição/persistência,
// testáveis sem navegador (ver setlist.test.ts).

export type LiveTransition = "imediata" | "pausa-2s";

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
      songs.push({ name, fileNames });
    }
  }
  return {
    songs,
    transition: o.transition === "pausa-2s" ? "pausa-2s" : "imediata",
  };
}
