import { importConcurrency, mapWithConcurrency } from "./importTracks";

const MB = 1024 * 1024;

describe("importConcurrency", () => {
  it("limita o paralelo conforme os núcleos", () => {
    const files = Array.from({ length: 12 }, () => 4 * MB);
    expect(importConcurrency(8, files)).toBe(4);
    expect(importConcurrency(6, files)).toBe(3);
    expect(importConcurrency(4, files)).toBe(3);
    expect(importConcurrency(2, files)).toBe(2);
    expect(importConcurrency(undefined, files)).toBe(3);
    // WAV longo (~31 MB): teto 3 para não estourar a memória.
    expect(
      importConcurrency(8, Array.from({ length: 12 }, () => 31 * MB))
    ).toBe(3);
  });

  it("reduz com arquivos brutos muito grandes e nunca passa do total", () => {
    expect(importConcurrency(8, [50 * MB, 50 * MB, 50 * MB])).toBe(2);
    // WAV grande pelo parser rápido em workers: um paralelo a mais.
    expect(
      importConcurrency(8, Array.from({ length: 12 }, () => 69 * MB), true)
    ).toBe(3);
    expect(
      importConcurrency(8, Array.from({ length: 12 }, () => 31 * MB), true)
    ).toBe(4);
    expect(importConcurrency(8, [4 * MB])).toBe(1);
    expect(importConcurrency(8, [])).toBe(1);
  });
});

describe("mapWithConcurrency", () => {
  it("respeita o limite, preserva a ordem e avisa cada término", async () => {
    let inFlight = 0;
    let maxInFlight = 0;
    const doneOrder: number[] = [];
    const outcomes = await mapWithConcurrency(
      [30, 5, 20, 1, 10],
      2,
      async (ms, index) => {
        inFlight += 1;
        maxInFlight = Math.max(maxInFlight, inFlight);
        await new Promise((r) => setTimeout(r, ms));
        inFlight -= 1;
        return index * 10;
      },
      (outcome) => doneOrder.push(outcome.index)
    );
    expect(maxInFlight).toBe(2);
    expect(outcomes.map((o) => o.value)).toEqual([0, 10, 20, 30, 40]);
    // O item rápido (índice 1) termina antes do lento (índice 0):
    // é esse aviso que põe a faixa na mesa sem esperar as outras.
    expect(doneOrder.indexOf(1)).toBeLessThan(doneOrder.indexOf(0));
    expect(doneOrder).toHaveLength(5);
  });

  it("erro de um item não derruba os demais", async () => {
    const outcomes = await mapWithConcurrency(
      ["ok", "ruim", "ok2"],
      3,
      async (item) => {
        if (item === "ruim") throw new Error("não decodifica");
        return item;
      }
    );
    expect(outcomes[0].value).toBe("ok");
    expect(outcomes[1].error).toBeInstanceOf(Error);
    expect(outcomes[2].value).toBe("ok2");
  });
});

describe("regressões QA rodada 2 — importTracks", () => {
  it("concorrência NaN não deixa itens sem processar", async () => {
    const outcomes = await mapWithConcurrency([1, 2, 3], Number.NaN, async (v) => v * 2);
    expect(outcomes.map((o) => o.value)).toEqual([2, 4, 6]);
    const inf = await mapWithConcurrency([1, 2], Infinity, async (v) => v);
    expect(inf.map((o) => o.value)).toEqual([1, 2]);
  });

  it("onDone que lança não derruba os demais itens", async () => {
    const outcomes = await mapWithConcurrency(
      [1, 2, 3],
      2,
      async (v) => v * 10,
      () => {
        throw new Error("UI quebrou");
      }
    );
    expect(outcomes.map((o) => o.value)).toEqual([10, 20, 30]);
  });

  it("concorrência pelo maior arquivo, não pela média", () => {
    // Dois WAV enormes + vários pequenos: média baixa, mas o teto
    // de memória vale pelo maior.
    const mixed = [100 * MB, 100 * MB, ...Array.from({ length: 10 }, () => 1 * MB)];
    expect(importConcurrency(8, mixed)).toBe(2);
    expect(importConcurrency(Number.NaN, [4 * MB, 4 * MB, 4 * MB, 4 * MB])).toBe(3);
  });
});
