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
  return (
    Number.isFinite(currentCount) && currentCount < MAX_LIVE_LIBRARY_SONGS
  );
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
  if (!Number.isFinite(current) || !Number.isFinite(total)) return null;
  const cur = Math.floor(current);
  const tot = Math.floor(total);
  if (tot <= 0 || cur < 0) return null;
  return cur + 1 < tot ? cur + 1 : null;
}

/** Índice anterior, ou null já na primeira música. */
export function previousSongIndex(current: number): number | null {
  return Number.isFinite(current) && current > 0
    ? Math.floor(current) - 1
    : null;
}

export function isLastSong(current: number, total: number): boolean {
  return (
    Number.isFinite(current) &&
    Number.isFinite(total) &&
    total > 0 &&
    Math.floor(current) === Math.floor(total) - 1
  );
}

/** Move um item da lista (subir/descer no celular), sem sair dos limites. */
export function moveItem<T>(list: T[], from: number, to: number): T[] {
  // Índice NaN: splice(NaN) removia o primeiro item sem avisar.
  if (!Number.isFinite(from) || !Number.isFinite(to)) return [...list];
  const fromIndex = Math.floor(from);
  if (fromIndex < 0 || fromIndex >= list.length) return [...list];
  const target = Math.max(0, Math.min(list.length - 1, Math.floor(to)));
  if (target === fromIndex) return [...list];
  const next = [...list];
  const [item] = next.splice(fromIndex, 1);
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
  const safePrevious = Number.isFinite(previousIndex)
    ? Math.floor(previousIndex)
    : 0;
  return Math.max(0, Math.min(songs.length - 1, safePrevious));
}

/* --- Persistência da estrutura; os áudios moram no projeto salvo --- */

export interface PersistedSong {
  name: string;
  /** Nomes dos arquivos das faixas. */
  fileNames: string[];
  /** Projeto salvo de onde vieram os áudios (null = ainda sem vínculo). */
  projectId?: string | null;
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
      songs.push({
        name,
        fileNames,
        coverUrl,
        coverManual: song.coverManual === true,
        projectId:
          typeof song.projectId === "string" && song.projectId
            ? song.projectId.slice(0, 80)
            : null,
      });
    }
  }
  return {
    songs,
    transition: o.transition === "pausa-2s" ? "pausa-2s" : "imediata",
  };
}

/** Nome comparável: minúsculas, sem acento, espaços aparados. */
export function normalizeSongName(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export interface StoredProjectLike {
  id: string;
  name: string;
  audioSaved: boolean;
  snapshot?: unknown;
}

function storedProjectFileNames(project: StoredProjectLike): string[] {
  const snap = project.snapshot as
    | { tracks?: { fileName?: unknown }[] }
    | null
    | undefined;
  if (!snap || !Array.isArray(snap.tracks)) return [];
  return snap.tracks
    .map((t) => (typeof t?.fileName === "string" ? t.fileName : ""))
    .filter(Boolean);
}

/** Prefixo do registro só-do-ao-vivo (fora de Projetos salvos). */
export const LIVE_ONLY_ID_PREFIX = "aovivo-";

export function isLiveOnlyStorageId(id: string | null | undefined): boolean {
  return typeof id === "string" && id.startsWith(LIVE_ONLY_ID_PREFIX);
}

/**
 * Id de armazenamento dos áudios de uma música da biblioteca: SEMPRE
 * um registro próprio só-do-ao-vivo. Nunca reaproveita o id de um
 * projeto real (persistir a música sobrescreveria nome/capa/snapshot
 * do projeto da pessoa). Se já é só-do-ao-vivo, mantém (estável entre
 * sessões pelo projectId guardado na setlist).
 */
export function liveOnlyStorageId(song: {
  id: string;
  projectId?: string | null;
}): string {
  if (isLiveOnlyStorageId(song.projectId)) return song.projectId as string;
  return `${LIVE_ONLY_ID_PREFIX}${song.id}`;
}

/**
 * Acha o projeto salvo com os áudios desta música da biblioteca, para
 * tocar no ao vivo SEM reimportar. Ordem: vínculo direto (projectId),
 * conjunto de arquivos EXATAMENTE igual, nome EXATAMENTE igual depois
 * de normalizar (acento/caixa/espaço). Nome parecido (prefixo) ou
 * arquivos quase iguais NÃO casam: tocar a música errada no palco é
 * pior que pedir reimportar. Só vale projeto com áudios guardados.
 */
export function findStoredProjectForSong<T extends StoredProjectLike>(
  song: { name: string; fileNames: string[]; projectId?: string | null },
  projects: readonly T[]
): T | null {
  const withAudio = projects.filter((p) => p.audioSaved);
  if (song.projectId) {
    const linked = withAudio.find((p) => p.id === song.projectId);
    if (linked) return linked;
  }
  const wanted = song.fileNames.map((f) => f.toLowerCase()).sort();
  if (wanted.length > 0) {
    const byFiles = withAudio.find((project) => {
      const files = storedProjectFileNames(project)
        .map((f) => f.toLowerCase())
        .sort();
      return (
        files.length === wanted.length &&
        files.every((f, i) => f === wanted[i])
      );
    });
    if (byFiles) return byFiles;
  }
  const wantedName = normalizeSongName(song.name);
  if (wantedName) {
    const byName = withAudio.find(
      (p) => normalizeSongName(p.name) === wantedName
    );
    if (byName) return byName;
  }
  return null;
}
