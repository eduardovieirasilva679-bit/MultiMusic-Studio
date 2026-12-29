import { moveTrackToIndex, reorderTargetIndex } from "./trackOrder";

const tracks = ["a", "b", "c", "d"].map((id) => ({ id }));
const ids = (list: { id: string }[]) => list.map((t) => t.id).join("");

describe("moveTrackToIndex", () => {
  it("move para baixo e para cima", () => {
    expect(ids(moveTrackToIndex(tracks, "a", 2))).toBe("bcad");
    expect(ids(moveTrackToIndex(tracks, "d", 1))).toBe("adbc");
  });

  it("troca quem é a principal (posição 0)", () => {
    expect(ids(moveTrackToIndex(tracks, "c", 0))).toBe("cabd");
    expect(ids(moveTrackToIndex(tracks, "a", 3))).toBe("bcda");
  });

  it("limita o índice e ignora id desconhecido", () => {
    expect(ids(moveTrackToIndex(tracks, "b", 99))).toBe("acdb");
    expect(ids(moveTrackToIndex(tracks, "b", -5))).toBe("bacd");
    expect(ids(moveTrackToIndex(tracks, "x", 1))).toBe("abcd");
    expect(ids(moveTrackToIndex(tracks, "b", 1))).toBe("abcd");
  });

  it("não altera a lista original nem os itens", () => {
    const next = moveTrackToIndex(tracks, "a", 3);
    expect(ids(tracks)).toBe("abcd");
    expect(next[3]).toBe(tracks[0]);
  });
});

describe("reorderTargetIndex", () => {
  it("conta os centros passados pelo dedo", () => {
    const others = [10, 30, 50];
    expect(reorderTargetIndex(others, 5)).toBe(0);
    expect(reorderTargetIndex(others, 20)).toBe(1);
    expect(reorderTargetIndex(others, 40)).toBe(2);
    expect(reorderTargetIndex(others, 80)).toBe(3);
  });
});

describe("regressões QA rodada 2 — ordem das faixas", () => {
  it("índice NaN não move a faixa para a frente", () => {
    expect(ids(moveTrackToIndex(tracks, "c", Number.NaN))).toBe("abcd");
    expect(ids(moveTrackToIndex(tracks, "a", Infinity))).toBe("bcda");
    expect(reorderTargetIndex([10, Number.NaN, 50], Number.NaN)).toBe(0);
  });
});
