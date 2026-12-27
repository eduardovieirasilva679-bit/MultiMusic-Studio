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
