import {
  MAX_REPEAT_PASSES,
  clampPassCount,
  isTrackInPass,
  normalizePasses,
  passAtElapsed,
  passInterval,
  sanitizePersistedRepeatPlan,
  sectionRegion,
  toggleTrackInPass,
  validateRepeatPlan,
} from "./repeatPlan";

const markers = [
  { id: "m2", name: "REFRÃO", time: 32 },
  { id: "m1", name: "VERSO", time: 8 },
  { id: "m3", name: "PONTE", time: 48 },
];

describe("quantidade de repetições (1x a 10x)", () => {
  it("limita entre 1 e 10", () => {
    expect(MAX_REPEAT_PASSES).toBe(10);
    expect(clampPassCount(0)).toBe(1);
    expect(clampPassCount(1)).toBe(1);
    expect(clampPassCount(10)).toBe(10);
    expect(clampPassCount(11)).toBe(10);
    expect(clampPassCount(99)).toBe(10);
    expect(clampPassCount(NaN)).toBe(1);
  });

  it("validação bloqueia mais de 10 e menos de 1", () => {
    const base = {
      patternLength: 3,
      passes: normalizePasses(null),
      trackKeys: ["teclado"],
      region: { start: 0, end: 8 },
      areaMode: "manual" as const,
      sectionName: null,
    };
    expect(validateRepeatPlan({ ...base, totalPasses: 11 }).errors).not.toHaveLength(0);
    expect(validateRepeatPlan({ ...base, totalPasses: 0 }).errors).not.toHaveLength(0);
    expect(validateRepeatPlan({ ...base, totalPasses: 10 }).errors).toHaveLength(0);
    expect(validateRepeatPlan({ ...base, totalPasses: 1 }).errors).toHaveLength(0);
    expect(validateRepeatPlan({ ...base, totalPasses: Infinity }).errors).toHaveLength(0);
  });
});

describe("vínculo com a seção", () => {
  it("usa do marcador até a próxima seção", () => {
    expect(sectionRegion(markers, { name: "VERSO" }, 64)).toEqual({
      name: "VERSO",
      start: 8,
      end: 32,
    });
    expect(sectionRegion(markers, { id: "m2" }, 64)).toEqual({
      name: "REFRÃO",
      start: 32,
      end: 48,
    });
  });

  it("última seção vai até o fim da música", () => {
    expect(sectionRegion(markers, { name: "ponte" }, 64)).toEqual({
      name: "PONTE",
      start: 48,
      end: 64,
    });
  });

  it("seção inexistente ou vazia retorna null", () => {
    expect(sectionRegion(markers, { name: "SOLO" }, 64)).toBeNull();
    expect(sectionRegion([], { name: "VERSO" }, 64)).toBeNull();
    expect(
      sectionRegion([{ name: "FINAL", time: 64 }], { name: "FINAL" }, 64)
    ).toBeNull();
  });

  it("renomear mantém o vínculo pelo id", () => {
    const renamed = markers.map((m) =>
      m.id === "m2" ? { ...m, name: "REFRÃO FINAL" } : m
    );
    expect(sectionRegion(renamed, { id: "m2", name: "REFRÃO" }, 64)).toEqual({
      name: "REFRÃO FINAL",
      start: 32,
      end: 48,
    });
  });
});

describe("faixas por passagem (exemplo do usuário)", () => {
  const all = ["teclado", "bateria", "baixo", "violao"];
  // 1ª: teclado+bateria+baixo+violão · 2ª: violão+teclado · 3ª: só teclado
  const passes = normalizePasses([
    null,
    ["violao", "teclado"],
    ["teclado"],
  ]);

  it("cada passagem só inclui as faixas escolhidas", () => {
    expect(all.filter((k) => isTrackInPass(passes[0], k))).toEqual(all);
    expect(all.filter((k) => isTrackInPass(passes[1], k))).toEqual([
      "teclado",
      "violao",
    ]);
    expect(all.filter((k) => isTrackInPass(passes[2], k))).toEqual([
      "teclado",
    ]);
  });

  it("padrão é todas as faixas em todas as passagens", () => {
    const fresh = normalizePasses(null);
    expect(fresh).toHaveLength(10);
    expect(fresh.every((p) => p === null)).toBe(true);
  });

  it("alternar a partir de todas e voltar para todas", () => {
    const semBateria = toggleTrackInPass(null, all, "bateria");
    expect(semBateria).toEqual(["teclado", "baixo", "violao"]);
    expect(toggleTrackInPass(semBateria, all, "bateria")).toBeNull();
    expect(toggleTrackInPass(["teclado"], all, "teclado")).toEqual([]);
  });

  it("passagem sem faixa avisa que toca em silêncio", () => {
    const result = validateRepeatPlan({
      totalPasses: 3,
      patternLength: 3,
      passes: normalizePasses([null, [], ["teclado"]]),
      trackKeys: all,
      region: { start: 0, end: 8 },
      areaMode: "manual",
      sectionName: null,
    });
    expect(result.errors).toHaveLength(0);
    expect(result.warnings.join(" ")).toMatch(/2ª passagem.*silêncio/);
  });
});

describe("linha do tempo das passagens", () => {
  const region = { start: 8, end: 16 }; // área de 8s

  it("antes da área não aplica o plano; dentro conta as passagens", () => {
    expect(passAtElapsed(4, 0, region, 3, 3).phase).toBe("before");
    expect(passAtElapsed(8, 0, region, 3, 3)).toEqual({
      phase: "in",
      pass: 1,
      patternIndex: 0,
    });
    expect(passAtElapsed(16, 0, region, 3, 3).pass).toBe(2);
    expect(passAtElapsed(24, 0, region, 3, 3).pass).toBe(3);
    expect(passAtElapsed(32, 0, region, 3, 3).phase).toBe("after");
  });

  it("começando dentro da área, a 1ª passagem é parcial", () => {
    expect(passInterval(1, 12, region)).toEqual({
      startElapsed: 0,
      endElapsed: 4,
    });
    expect(passInterval(2, 12, region)).toEqual({
      startElapsed: 4,
      endElapsed: 12,
    });
    expect(passAtElapsed(0, 12, region, 3, 3).pass).toBe(1);
    expect(passAtElapsed(4, 12, region, 3, 3).pass).toBe(2);
  });

  it("infinito alterna as configurações em ciclo", () => {
    expect(passAtElapsed(8 + 8 * 3, 0, region, Infinity, 3)).toEqual({
      phase: "in",
      pass: 4,
      patternIndex: 0,
    });
    expect(passAtElapsed(8 + 8 * 4, 0, region, Infinity, 3).patternIndex).toBe(1);
  });

  it("1x é uma passagem só e depois sai do plano", () => {
    expect(passAtElapsed(10, 0, region, 1, 1).pass).toBe(1);
    expect(passAtElapsed(16, 0, region, 1, 1).phase).toBe("after");
  });
});

describe("persistência", () => {
  it("sanitiza valores fora do limite e lixo", () => {
    const plan = sanitizePersistedRepeatPlan({
      enabled: true,
      areaMode: "section",
      sectionName: "REFRÃO",
      sectionStart: 32,
      sectionEnd: 48,
      totalPasses: "25",
      patternLength: 99,
      passes: [["Teclado"], "lixo", []],
      finish: "stop",
    });
    expect(plan.totalPasses).toBe("10");
    expect(plan.patternLength).toBe(10);
    expect(plan.passes[0]).toEqual(["teclado"]);
    expect(plan.passes[1]).toBeNull();
    expect(plan.passes[2]).toEqual([]);
    expect(plan.finish).toBe("stop");
    expect(sanitizePersistedRepeatPlan(null).totalPasses).toBe("3");
    expect(
      sanitizePersistedRepeatPlan({ totalPasses: "infinite" }).totalPasses
    ).toBe("infinite");
  });
});
