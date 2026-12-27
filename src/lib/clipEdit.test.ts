import {
  clipSpan,
  defaultClipEdit,
  isClipEdited,
  mapClipSegments,
  moveClip,
  normalizeClipEdit,
  trimClipEnd,
  trimClipStart,
} from "./clipEdit";

describe("edição de bloco da faixa", () => {
  it("padrão é a faixa inteira desde o zero", () => {
    expect(defaultClipEdit(60)).toEqual({ offset: 0, trimStart: 0, trimEnd: 60 });
    expect(clipSpan(defaultClipEdit(60))).toEqual({ start: 0, end: 60, length: 60 });
    expect(isClipEdited(defaultClipEdit(60), 60)).toBe(false);
  });

  it("movimentar desloca e não passa do zero", () => {
    const moved = moveClip(defaultClipEdit(60), 5);
    expect(clipSpan(moved)).toEqual({ start: 5, end: 65, length: 60 });
    expect(moveClip(moved, -10).offset).toBe(0);
  });

  it("cortar o início anda a borda e o corte juntos; expandir volta", () => {
    const cut = trimClipStart(defaultClipEdit(60), 10, 60);
    expect(cut).toEqual({ offset: 10, trimStart: 10, trimEnd: 60 });
    expect(clipSpan(cut)).toEqual({ start: 10, end: 60, length: 50 });
    const back = trimClipStart(cut, -10, 60);
    expect(back).toEqual({ offset: 0, trimStart: 0, trimEnd: 60 });
    // Não expande além do arquivo nem corta abaixo do mínimo.
    expect(trimClipStart(cut, -30, 60).trimStart).toBe(0);
    expect(clipSpan(trimClipStart(cut, 100, 60)).length).toBeCloseTo(0.5);
  });

  it("cortar o fim e expandir de volta", () => {
    const cut = trimClipEnd(defaultClipEdit(60), -15, 60);
    expect(cut.trimEnd).toBe(45);
    expect(trimClipEnd(cut, 100, 60).trimEnd).toBe(60);
    expect(clipSpan(trimClipEnd(cut, -100, 60)).length).toBeCloseTo(0.5);
  });

  it("normaliza valores inválidos", () => {
    expect(normalizeClipEdit(null, 60)).toEqual(defaultClipEdit(60));
    expect(normalizeClipEdit({ offset: -3, trimStart: 90, trimEnd: 10 }, 60)).toEqual({
      offset: 0,
      trimStart: 59.5,
      trimEnd: 60,
    });
  });

  it("mapeia trechos da linha para dentro do arquivo, cortando fora do bloco", () => {
    // Bloco começa aos 5s da linha, com corte de 10s no início do arquivo:
    // linha 5..55 = arquivo 10..60.
    const edit = { offset: 5, trimStart: 10, trimEnd: 60 };
    expect(
      mapClipSegments(
        [{ elapsedStart: 0, musicalStart: 0, musicalEnd: 60 }],
        edit
      )
    ).toEqual([{ elapsedStart: 5, musicalStart: 10, musicalEnd: 60, infinite: undefined }]);
    // Seek para 20s da linha: arquivo 25s.
    expect(
      mapClipSegments(
        [{ elapsedStart: 0, musicalStart: 20, musicalEnd: 60 }],
        edit
      )
    ).toEqual([{ elapsedStart: 0, musicalStart: 25, musicalEnd: 60, infinite: undefined }]);
    // Trecho totalmente antes do bloco some (silêncio).
    expect(
      mapClipSegments(
        [{ elapsedStart: 0, musicalStart: 0, musicalEnd: 5 }],
        edit
      )
    ).toEqual([]);
    // Loop de repetição dentro do bloco vira loop do trecho do arquivo.
    expect(
      mapClipSegments(
        [{ elapsedStart: 30, musicalStart: 25, musicalEnd: 45, infinite: true }],
        edit
      )
    ).toEqual([
      { elapsedStart: 30, musicalStart: 30, musicalEnd: 50, infinite: true },
    ]);
  });
});
