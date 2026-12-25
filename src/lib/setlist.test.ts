import {
  canAddToLiveLibrary,
  isLastSong,
  LIVE_LIBRARY_FULL_MESSAGE,
  liveLibraryOverLimit,
  MAX_LIVE_LIBRARY_SONGS,
  loadedIndexAfterChange,
  moveItem,
  nextSongIndex,
  previousSongIndex,
  sanitizePersistedSetlist,
  transitionDelaySeconds,
} from "./setlist";

describe("fila da setlist", () => {
  it("avança até o fim da lista e para", () => {
    expect(nextSongIndex(0, 3)).toBe(1);
    expect(nextSongIndex(1, 3)).toBe(2);
    expect(nextSongIndex(2, 3)).toBeNull();
    expect(nextSongIndex(0, 0)).toBeNull();
    expect(isLastSong(2, 3)).toBe(true);
    expect(isLastSong(1, 3)).toBe(false);
  });

  it("volta sem passar da primeira", () => {
    expect(previousSongIndex(2)).toBe(1);
    expect(previousSongIndex(0)).toBeNull();
  });

  it("transição imediata é o padrão, pausa curta é 2s", () => {
    expect(transitionDelaySeconds("imediata")).toBe(0);
    expect(transitionDelaySeconds("pausa-2s")).toBe(2);
  });
});

describe("ordenar a setlist", () => {
  it("subir/descer respeita os limites", () => {
    expect(moveItem(["a", "b", "c"], 2, 1)).toEqual(["a", "c", "b"]);
    expect(moveItem(["a", "b", "c"], 0, 1)).toEqual(["b", "a", "c"]);
    expect(moveItem(["a", "b", "c"], 0, -1)).toEqual(["a", "b", "c"]);
    expect(moveItem(["a", "b", "c"], 2, 99)).toEqual(["a", "b", "c"]);
    expect(moveItem(["a"], 5, 0)).toEqual(["a"]);
  });

  it("música carregada segue o id após reordenar/remover outra", () => {
    const songs = [{ id: "b" }, { id: "a" }, { id: "c" }];
    expect(loadedIndexAfterChange(songs, "a", 0)).toBe(1);
    expect(loadedIndexAfterChange([{ id: "a" }], "a", 2)).toBe(0);
    expect(loadedIndexAfterChange([], "a", 0)).toBeNull();
    // A carregada foi removida: aponta para quem ocupou o lugar.
    expect(loadedIndexAfterChange([{ id: "b" }, { id: "c" }], "a", 1)).toBe(1);
  });
});

describe("biblioteca de arquivos prontos (máximo de 6)", () => {
  it("permite adicionar até 6 e bloqueia a 7ª", () => {
    expect(MAX_LIVE_LIBRARY_SONGS).toBe(6);
    expect(canAddToLiveLibrary(0)).toBe(true);
    expect(canAddToLiveLibrary(5)).toBe(true);
    expect(canAddToLiveLibrary(6)).toBe(false);
    expect(canAddToLiveLibrary(7)).toBe(false);
    expect(LIVE_LIBRARY_FULL_MESSAGE).toContain("máximo de 6 músicas prontas");
  });

  it("biblioteca antiga com mais de 6 não é cortada em silêncio", () => {
    expect(liveLibraryOverLimit(6)).toBe(false);
    expect(liveLibraryOverLimit(8)).toBe(true);
    const saved = sanitizePersistedSetlist({
      transition: "imediata",
      songs: Array.from({ length: 8 }, (_, i) => ({
        name: `Música ${i + 1}`,
        fileNames: ["teclado.wav"],
        coverUrl: "https://is1-ssl.mzstatic.com/image/thumb/a/600x600bb.jpg",
      })),
    });
    // Todas continuam salvas/aparecendo; só adicionar fica bloqueado.
    expect(saved.songs).toHaveLength(8);
    expect(canAddToLiveLibrary(saved.songs.length)).toBe(false);
    expect(saved.songs[0].coverUrl).toContain("600x600bb");
  });
});

describe("persistência da estrutura (sem os WAV)", () => {
  it("sanitiza e mantém nomes das músicas e dos arquivos", () => {
    const saved = sanitizePersistedSetlist({
      transition: "pausa-2s",
      songs: [
        { name: "Abertura", fileNames: ["teclado.wav", "baixo.wav"] },
        { name: "", fileNames: "lixo" },
        "lixo",
      ],
    });
    expect(saved.transition).toBe("pausa-2s");
    expect(saved.songs).toEqual([
      {
        name: "Abertura",
        fileNames: ["teclado.wav", "baixo.wav"],
        coverUrl: null,
        coverManual: false,
      },
      { name: "Música", fileNames: [], coverUrl: null, coverManual: false },
    ]);
    expect(sanitizePersistedSetlist(null)).toEqual({
      songs: [],
      transition: "imediata",
    });
  });
});
