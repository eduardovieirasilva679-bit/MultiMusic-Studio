/**
 * Gravações da própria voz para a voz guia, guardadas no aparelho via
 * IndexedDB (sobrevivem ao fechar o app). Se o IndexedDB não estiver
 * disponível, quem chama mantém a gravação só na sessão e avisa.
 */

const DB_NAME = "multimusic-voz-guia";
const STORE = "gravacoes";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB indisponível"));
      return;
    }
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function withStore<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const request = run(db.transaction(STORE, mode).objectStore(STORE));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } finally {
    db.close();
  }
}

export async function saveRecording(key: string, blob: Blob): Promise<void> {
  await withStore("readwrite", (store) => store.put(blob, key));
}

export async function deleteRecording(key: string): Promise<void> {
  await withStore("readwrite", (store) => store.delete(key));
}

export async function loadAllRecordings(): Promise<Map<string, Blob>> {
  const db = await openDb();
  try {
    return await new Promise<Map<string, Blob>>((resolve, reject) => {
      const store = db.transaction(STORE, "readonly").objectStore(STORE);
      const keysRequest = store.getAllKeys();
      const valuesRequest = store.getAll();
      let keys: IDBValidKey[] | null = null;
      let values: Blob[] | null = null;
      const done = () => {
        if (keys && values) {
          const map = new Map<string, Blob>();
          keys.forEach((key, i) => {
            if (typeof key === "string" && values![i] instanceof Blob) {
              map.set(key, values![i]);
            }
          });
          resolve(map);
        }
      };
      keysRequest.onsuccess = () => {
        keys = keysRequest.result;
        done();
      };
      valuesRequest.onsuccess = () => {
        values = valuesRequest.result as Blob[];
        done();
      };
      keysRequest.onerror = () => reject(keysRequest.error);
      valuesRequest.onerror = () => reject(valuesRequest.error);
    });
  } finally {
    db.close();
  }
}

/* Gravações de faixa (Criar faixa): lista guardada no aparelho,
   sem nuvem. Cada gravação guarda nome, áudio e duração. */
export type StoredTake = {
  id: string;
  name: string;
  blob: Blob;
  duration: number;
  mimeType: string;
  createdAt: number;
  /**
   * Complemento de monitoração usado ao gravar (PAD e clique que a
   * pessoa ouvia). NÃO está misturado no áudio gravado — o arquivo é
   * só o microfone, limpo. Ao usar no projeto, pad e clique voltam
   * como canais próprios, alinhados no tempo da gravação.
   */
  monitor?: {
    pad: unknown | null;
    click: boolean;
    bpm: number;
    beatsPerBar: number;
    subdivision: number;
  } | null;
  /** Canal da placa escolhido e compensação de atraso aplicada. */
  input?: { channel: string; compensationMs: number } | null;
};

const TAKES_DB_NAME = "multimusic-gravacoes";
const TAKES_STORE = "takes";

function openTakesDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB indisponível"));
      return;
    }
    const request = indexedDB.open(TAKES_DB_NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(TAKES_STORE, { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function withTakesStore<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
  const db = await openTakesDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const request = run(db.transaction(TAKES_STORE, mode).objectStore(TAKES_STORE));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } finally {
    db.close();
  }
}

export async function saveTake(take: StoredTake): Promise<void> {
  await withTakesStore("readwrite", (store) => store.put(take));
}

export async function deleteTake(id: string): Promise<void> {
  await withTakesStore("readwrite", (store) => store.delete(id));
}

export async function loadTakes(): Promise<StoredTake[]> {
  const all = await withTakesStore<StoredTake[]>("readonly", (store) =>
    store.getAll()
  );
  return (all ?? [])
    .filter((t) => t && typeof t.id === "string" && t.blob instanceof Blob)
    .sort((a, b) => b.createdAt - a.createdAt);
}

/* Áudios do projeto guardados no aparelho (salvamento automático/
   manual) quando cabem: restaurar sem reimportar. Sem nuvem. */
const PROJECT_AUDIO_DB = "multimusic-projeto-audios";
const PROJECT_AUDIO_STORE = "audios";

function openProjectAudioDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB indisponível"));
      return;
    }
    const request = indexedDB.open(PROJECT_AUDIO_DB, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(PROJECT_AUDIO_STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveProjectAudios(
  files: { name: string; blob: Blob }[]
): Promise<void> {
  const db = await openProjectAudioDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(PROJECT_AUDIO_STORE, "readwrite");
      const store = tx.objectStore(PROJECT_AUDIO_STORE);
      store.clear();
      files.forEach((f) => store.put(f.blob, f.name));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export async function loadProjectAudios(): Promise<File[]> {
  const db = await openProjectAudioDb();
  try {
    return await new Promise<File[]>((resolve, reject) => {
      const store = db
        .transaction(PROJECT_AUDIO_STORE, "readonly")
        .objectStore(PROJECT_AUDIO_STORE);
      const keysRequest = store.getAllKeys();
      const valuesRequest = store.getAll();
      let keys: IDBValidKey[] | null = null;
      let values: Blob[] | null = null;
      const done = () => {
        if (keys && values) {
          resolve(
            keys
              .map((key, i) =>
                typeof key === "string" && values![i] instanceof Blob
                  ? new File([values![i]], key, { type: values![i].type })
                  : null
              )
              .filter((f): f is File => f !== null)
          );
        }
      };
      keysRequest.onsuccess = () => { keys = keysRequest.result; done(); };
      valuesRequest.onsuccess = () => { values = valuesRequest.result as Blob[]; done(); };
      keysRequest.onerror = () => reject(keysRequest.error);
      valuesRequest.onerror = () => reject(valuesRequest.error);
    });
  } finally {
    db.close();
  }
}
