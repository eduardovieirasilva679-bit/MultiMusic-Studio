import {
  projectAudioKey,
  projectAudioKeyBounds,
  projectAudioPrefix,
  projectAudioSignature,
  sortStoredProjects,
  totalAudioBytes,
  type StoredProjectMeta,
} from "./projectStore";

const meta = (id: string, savedAt: number): StoredProjectMeta => ({
  id,
  name: id,
  coverUrl: null,
  coverManual: false,
  savedAt,
  audioBytes: 0,
  audioSaved: true,
  trackCount: 1,
  snapshot: null,
});

describe("projetos salvos no aparelho", () => {
  it("chave do áudio preserva a ordem das faixas", () => {
    expect(projectAudioKey("abc", 0)).toBe("abc::000");
    expect(projectAudioKey("abc", 12)).toBe("abc::012");
  });
  it("assinatura muda quando um arquivo muda", () => {
    const a = [{ name: "bass.wav", size: 10, lastModified: 1 }];
    const b = [{ name: "bass.wav", size: 11, lastModified: 1 }];
    expect(projectAudioSignature(a)).not.toBe(projectAudioSignature(b));
    expect(projectAudioSignature(a)).toBe(projectAudioSignature([...a]));
  });
  it("lista do mais recente para o mais antigo", () => {
    const sorted = sortStoredProjects([meta("a", 1), meta("b", 3), meta("c", 2)]);
    expect(sorted.map((p) => p.id)).toEqual(["b", "c", "a"]);
  });
  it("soma os bytes dos áudios guardados", () => {
    expect(totalAudioBytes([{ size: 5 }, { size: 7 }])).toBe(12);
    expect(totalAudioBytes([])).toBe(0);
  });
});

describe("intervalo de chaves por projeto (sem getAll da loja toda)", () => {
  it("limites cobrem só as chaves do projeto", () => {
    const [lower, upper] = projectAudioKeyBounds("abc");
    expect(lower).toBe("abc::");
    expect(projectAudioKey("abc", 0) >= lower).toBe(true);
    expect(projectAudioKey("abc", 17) <= upper).toBe(true);
    expect("abc::nomes" <= upper).toBe(true);
    expect(projectAudioKey("abcd", 0) <= upper).toBe(false);
    expect(projectAudioPrefix("abc")).toBe("abc::");
  });
});
