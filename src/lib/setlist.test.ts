import {
  canAddToLiveLibrary,
  findStoredProjectForSong,
  isLastSong,
  LIVE_LIBRARY_FULL_MESSAGE,
  liveLibraryOverLimit,
  MAX_LIVE_LIBRARY_SONGS,
  isLiveOnlyStorageId,
  liveOnlyStorageId,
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
        projectId: null,
      },
      {
        name: "Música",
        fileNames: [],
        coverUrl: null,
        coverManual: false,
        projectId: null,
      },
    ]);
    expect(sanitizePersistedSetlist(null)).toEqual({
      songs: [],
      transition: "imediata",
    });
  });
});

describe("biblioteca usa os áudios do projeto salvo", () => {
  const projects = [
    {
      id: "p1",
      name: "Na terra como no céu",
      audioSaved: true,
      snapshot: {
        tracks: [
          { fileName: "BGV.wav" },
          { fileName: "BASS.wav" },
          { fileName: "CLICK.wav" },
        ],
      },
    },
    { id: "p2", name: "Outra", audioSaved: false, snapshot: null },
  ];
  it("casa pelos mesmos arquivos mesmo com nome diferente", () => {
    const found = findStoredProjectForSong(
      {
        name: "Na terra como no ceu gabi",
        fileNames: ["BGV.wav", "BASS.wav", "CLICK.wav"],
        projectId: null,
      },
      projects
    );
    expect(found?.id).toBe("p1");
  });
  it("vínculo direto vence e sem áudio guardado não casa", () => {
    expect(
      findStoredProjectForSong(
        { name: "X", fileNames: [], projectId: "p1" },
        projects
      )?.id
    ).toBe("p1");
    expect(
      findStoredProjectForSong(
        { name: "Outra", fileNames: [], projectId: "p2" },
        projects
      )
    ).toBeNull();
  });
  it("casa pelo nome sem acento", () => {
    expect(
      findStoredProjectForSong(
        { name: "na terra como no ceu", fileNames: [], projectId: null },
        projects
      )?.id
    ).toBe("p1");
  });
});

describe("casamento seguro com projeto salvo", () => {
  const projects = [
    {
      id: "p1",
      name: "Na terra como no céu",
      audioSaved: true,
      snapshot: { tracks: [{ fileName: "BGV.wav" }, { fileName: "BASS.wav" }, { fileName: "CLICK.wav" }] },
    },
  ];
  it("nome só parecido (prefixo) não casa", () => {
    expect(
      findStoredProjectForSong(
        { name: "Na terra como no ceu gabi", fileNames: [], projectId: null },
        projects
      )
    ).toBeNull();
    expect(
      findStoredProjectForSong(
        { name: "Na terra", fileNames: [], projectId: null },
        projects
      )
    ).toBeNull();
  });
  it("arquivos quase iguais não casam; conjunto exato casa", () => {
    expect(
      findStoredProjectForSong(
        { name: "Outra", fileNames: ["BGV.wav", "BASS.wav"], projectId: null },
        projects
      )
    ).toBeNull();
    expect(
      findStoredProjectForSong(
        { name: "Outra", fileNames: ["click.wav", "BGV.wav", "BASS.wav"], projectId: null },
        projects
      )?.id
    ).toBe("p1");
  });
  it("persistir música do ao vivo nunca usa o id de projeto real", () => {
    expect(liveOnlyStorageId({ id: "s1", projectId: "projeto-real" })).toBe("aovivo-s1");
    expect(liveOnlyStorageId({ id: "s1", projectId: null })).toBe("aovivo-s1");
    expect(liveOnlyStorageId({ id: "s2", projectId: "aovivo-s1" })).toBe("aovivo-s1");
    expect(isLiveOnlyStorageId("aovivo-s1")).toBe(true);
    expect(isLiveOnlyStorageId("projeto-real")).toBe(false);
  });
});

describe("regressões QA rodada 2 — setlist índices NaN", () => {
  it("índice NaN não remove nem aponta para NaN", () => {
    expect(moveItem(["a", "b", "c"], Number.NaN, 2)).toEqual(["a", "b", "c"]);
    expect(moveItem(["a", "b", "c"], 0, Number.NaN)).toEqual(["a", "b", "c"]);
    expect(nextSongIndex(Number.NaN, 3)).toBeNull();
    expect(previousSongIndex(Number.NaN)).toBeNull();
    expect(isLastSong(Number.NaN, 3)).toBe(false);
    expect(
      loadedIndexAfterChange([{ id: "x" }, { id: "y" }], null, Number.NaN)
    ).toBe(0);
    expect(canAddToLiveLibrary(Number.NaN)).toBe(false);
  });
});
