/**
 * Projetos salvos de verdade no aparelho (IndexedDB): nome, capa,
 * mixagem/edições (snapshot) E os arquivos de áudio originais das
 * faixas, para abrir e tocar sem reimportar. Sem nuvem: tudo fica
 * neste aparelho, e excluir o projeto apaga os áudios guardados.
 */

export type StoredProjectMeta = {
  id: string;
  name: string;
  coverUrl: string | null;
  coverManual: boolean;
  savedAt: number;
  /** Soma dos bytes dos arquivos de áudio guardados. */
  audioBytes: number;
  /** true = áudios guardados; false = só o estado (não coube). */
  audioSaved: boolean;
  trackCount: number;
  /** Snapshot completo do projeto (mixagem, edições, partes…). */
  snapshot: unknown;
  /** true = áudios guardados só para a biblioteca do ao vivo. */
  liveOnly?: boolean;
};

export type StoredProjectAudio = {
  name: string;
  blob: Blob;
};

const DB_NAME = "multimusic-projetos";
const PROJECTS_STORE = "projetos";
const AUDIOS_STORE = "audios";

/** Chave de um áudio dentro do projeto (ordem preservada). */
export function projectAudioKey(projectId: string, index: number): string {
  return `${projectId}::${String(index).padStart(3, "0")}`;
}

/** Prefixo de todas as chaves de áudio de um projeto. */
export function projectAudioPrefix(projectId: string): string {
  return `${projectId}::`;
}

/**
 * Limites [início, fim] do intervalo de chaves do projeto, para ler/
 * apagar SÓ os áudios dele com IDBKeyRange — nunca getAll() da loja
 * inteira (com vários projetos grandes, isso carregava todos os
 * áudios de todos os projetos na memória só para abrir um).
 */
export function projectAudioKeyBounds(projectId: string): [string, string] {
  const prefix = projectAudioPrefix(projectId);
  return [prefix, `${prefix}\uffff`];
}

function projectAudioRange(projectId: string): IDBKeyRange {
  const [lower, upper] = projectAudioKeyBounds(projectId);
  return IDBKeyRange.bound(lower, upper);
}

/** Assinatura dos arquivos: muda só quando os áudios mudam. */
export function projectAudioSignature(
  files: readonly { name: string; size: number; lastModified?: number }[]
): string {
  return files
    .map((f) => `${f.name}|${f.size}|${f.lastModified ?? 0}`)
    .join(";");
}

/** Lista ordenada do mais recente para o mais antigo. */
export function sortStoredProjects(
  projects: readonly StoredProjectMeta[]
): StoredProjectMeta[] {
  return [...projects].sort((a, b) => b.savedAt - a.savedAt);
}

export function totalAudioBytes(
  files: readonly { size: number }[]
): number {
  return files.reduce((sum, f) => sum + f.size, 0);
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB indisponível"));
      return;
    }
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(PROJECTS_STORE)) {
        db.createObjectStore(PROJECTS_STORE, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(AUDIOS_STORE)) {
        db.createObjectStore(AUDIOS_STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error("Transação abortada"));
  });
}

export async function saveStoredProjectMeta(
  meta: StoredProjectMeta
): Promise<void> {
  const db = await openDb();
  try {
    const tx = db.transaction(PROJECTS_STORE, "readwrite");
    tx.objectStore(PROJECTS_STORE).put(meta);
    await txDone(tx);
  } finally {
    db.close();
  }
}

/**
 * Substitui os áudios guardados do projeto pelos arquivos atuais.
 * Se não couber (quota), a transação aborta e os áudios anteriores
 * continuam guardados — quem chama avisa sem perder o projeto em uso.
 */
export async function saveStoredProjectAudios(
  projectId: string,
  files: readonly StoredProjectAudio[]
): Promise<void> {
  const db = await openDb();
  try {
    const tx = db.transaction(AUDIOS_STORE, "readwrite");
    const store = tx.objectStore(AUDIOS_STORE);
    const keysRequest = store.getAllKeys(projectAudioRange(projectId));
    keysRequest.onsuccess = () => {
      keysRequest.result.forEach((key) => {
        store.delete(key);
      });
      files.forEach((f, i) => store.put(f.blob, projectAudioKey(projectId, i)));
      // Nomes guardados à parte, na mesma transação.
      store.put(
        JSON.stringify(files.map((f) => f.name)),
        `${projectId}::nomes`
      );
    };
    await txDone(tx);
  } finally {
    db.close();
  }
}

export async function listStoredProjects(
  includeLiveOnly = false
): Promise<StoredProjectMeta[]> {
  const db = await openDb();
  try {
    const all = await new Promise<StoredProjectMeta[]>((resolve, reject) => {
      const request = db
        .transaction(PROJECTS_STORE, "readonly")
        .objectStore(PROJECTS_STORE)
        .getAll();
      request.onsuccess = () => resolve(request.result as StoredProjectMeta[]);
      request.onerror = () => reject(request.error);
    });
    return sortStoredProjects(
      (all ?? []).filter(
        (p) =>
          p &&
          typeof p.id === "string" &&
          typeof p.name === "string" &&
          (includeLiveOnly || !p.liveOnly)
      )
    );
  } finally {
    db.close();
  }
}

export async function loadStoredProjectAudios(
  projectId: string
): Promise<File[]> {
  const db = await openDb();
  try {
    return await new Promise<File[]>((resolve, reject) => {
      const store = db
        .transaction(AUDIOS_STORE, "readonly")
        .objectStore(AUDIOS_STORE);
      const range = projectAudioRange(projectId);
      const keysRequest = store.getAllKeys(range);
      const valuesRequest = store.getAll(range);
      let keys: IDBValidKey[] | null = null;
      let values: unknown[] | null = null;
      const done = () => {
        if (!keys || !values) return;
        const prefix = `${projectId}::`;
        let names: string[] = [];
        const entries: { index: number; blob: Blob }[] = [];
        keys.forEach((key, i) => {
          if (typeof key !== "string" || !key.startsWith(prefix)) return;
          const suffix = key.slice(prefix.length);
          if (suffix === "nomes" && typeof values![i] === "string") {
            try {
              const parsed = JSON.parse(values![i] as string);
              if (Array.isArray(parsed)) names = parsed.map(String);
            } catch {
              names = [];
            }
            return;
          }
          const index = Number(suffix);
          if (Number.isFinite(index) && values![i] instanceof Blob) {
            entries.push({ index, blob: values![i] as Blob });
          }
        });
        entries.sort((a, b) => a.index - b.index);
        resolve(
          entries.map(
            (entry, i) =>
              new File([entry.blob], names[i] ?? `faixa-${i + 1}.wav`, {
                type: entry.blob.type,
              })
          )
        );
      };
      keysRequest.onsuccess = () => {
        keys = keysRequest.result;
        done();
      };
      valuesRequest.onsuccess = () => {
        values = valuesRequest.result as unknown[];
        done();
      };
      keysRequest.onerror = () => reject(keysRequest.error);
      valuesRequest.onerror = () => reject(valuesRequest.error);
    });
  } finally {
    db.close();
  }
}

/** Exclui o projeto e todos os áudios guardados dele. */
export async function deleteStoredProject(projectId: string): Promise<void> {
  const db = await openDb();
  try {
    const tx = db.transaction([PROJECTS_STORE, AUDIOS_STORE], "readwrite");
    tx.objectStore(PROJECTS_STORE).delete(projectId);
    const audios = tx.objectStore(AUDIOS_STORE);
    const keysRequest = audios.getAllKeys(projectAudioRange(projectId));
    keysRequest.onsuccess = () => {
      keysRequest.result.forEach((key) => {
        audios.delete(key);
      });
    };
    await txDone(tx);
  } finally {
    db.close();
  }
}

/** Espaço livre estimado do aparelho, quando o navegador informa. */
export async function estimateStorage(): Promise<{
  usage: number;
  quota: number;
} | null> {
  try {
    if (!navigator.storage?.estimate) return null;
    const est = await navigator.storage.estimate();
    if (typeof est.quota !== "number") return null;
    return { usage: est.usage ?? 0, quota: est.quota };
  } catch {
    return null;
  }
}
