import {
  MAX_REPEAT_BLOCKS,
  MAX_REPEAT_PASSES,
  buildRepeatProgram,
  overlappingBlocks,
  programPhaseAtElapsed,
  programPositionAtElapsed,
  sortRepeatBlocks,
  validateRepeatBlocks,
  clampPassCount,
  isTrackInPass,
  normalizePasses,
  passAtElapsed,
  repeatPlanPlayDecision,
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

describe("persistência e migração do plano antigo", () => {
  it("plano antigo de um bloco migra para a lista sem perder nada", () => {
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
      selectedOnly: true,
    });
    expect(plan.blocks).toHaveLength(1);
    expect(plan.blocks[0].sectionName).toBe("REFRÃO");
    expect(plan.blocks[0].totalPasses).toBe("10");
    expect(plan.blocks[0].patternLength).toBe(10);
    expect(plan.blocks[0].passes[0]).toEqual(["teclado"]);
    expect(plan.blocks[0].passes[1]).toBeNull();
    expect(plan.blocks[0].passes[2]).toEqual([]);
    expect(plan.finish).toBe("stop");
    expect(plan.selectedOnly).toBe(true);
    expect(sanitizePersistedRepeatPlan(null).blocks[0].totalPasses).toBe("3");
    expect(
      sanitizePersistedRepeatPlan({ totalPasses: "infinite" }).blocks[0]
        .totalPasses
    ).toBe("infinite");
  });

  it("lista de blocos sanitiza e respeita o máximo", () => {
    const many = Array.from({ length: 9 }, (_, i) => ({
      id: `b${i}`,
      areaMode: "section",
      sectionName: `S${i}`,
      totalPasses: "2",
      passes: [null, ["baixo"]],
    }));
    const plan = sanitizePersistedRepeatPlan({ enabled: true, blocks: many });
    expect(plan.blocks).toHaveLength(MAX_REPEAT_BLOCKS);
    expect(plan.blocks[1].passes[1]).toEqual(["baixo"]);
  });
});

describe("múltiplos blocos programados (verso depois refrão)", () => {
  const verso = {
    id: "v",
    label: "VERSO",
    region: { start: 8, end: 16 },
    totalPasses: 2,
    patternLength: 2,
    passes: normalizePasses([null, ["teclado"]]),
  };
  const refrao = {
    id: "r",
    label: "REFRÃO",
    region: { start: 32, end: 40 },
    totalPasses: 3,
    patternLength: 3,
    passes: normalizePasses([null, ["violao", "teclado"], ["teclado"]]),
  };

  it("ordena pela posição na música, não pela ordem de cadastro", () => {
    expect(sortRepeatBlocks([refrao, verso]).map((b) => b.label)).toEqual([
      "VERSO",
      "REFRÃO",
    ]);
  });

  it("programação: repete verso, continua, repete refrão, continua", () => {
    const program = buildRepeatProgram(0, 64, [refrao, verso], "continue");
    // 0-16 (entrada+verso 1ª), 8-16 (verso 2ª), 16-40, 32-40, 32-40, 40-64
    expect(program.totalElapsed).toBe(64 + 8 + 16);
    expect(programPhaseAtElapsed(program, 4)).toBeNull();
    expect(programPhaseAtElapsed(program, 10)).toEqual({
      blockIndex: 0, pass: 1, patternIndex: 0,
    });
    expect(programPhaseAtElapsed(program, 20)).toEqual({
      blockIndex: 0, pass: 2, patternIndex: 1,
    });
    expect(programPositionAtElapsed(program, 20, 0, 64)).toBe(12);
    expect(programPhaseAtElapsed(program, 30)).toBeNull(); // entre blocos
    // refrão: 1ª aos 40-48 decorridos, 2ª 48-56, 3ª 56-64, depois segue
    expect(programPhaseAtElapsed(program, 44)).toEqual({
      blockIndex: 1, pass: 1, patternIndex: 0,
    });
    expect(programPhaseAtElapsed(program, 52)).toEqual({
      blockIndex: 1, pass: 2, patternIndex: 1,
    });
    expect(programPhaseAtElapsed(program, 60)).toEqual({
      blockIndex: 1, pass: 3, patternIndex: 2,
    });
    expect(programPhaseAtElapsed(program, 70)).toBeNull(); // depois, continua
    expect(programPositionAtElapsed(program, 70, 0, 64)).toBe(46);
    expect(program.stoppedAtBlockEnd).toBe(false);
  });

  it("fim parar: acaba no fim do último bloco", () => {
    const program = buildRepeatProgram(0, 64, [verso, refrao], "stop");
    expect(program.totalElapsed).toBe(40 + 8 + 16);
    expect(program.stoppedAtBlockEnd).toBe(true);
    expect(program.endPosition).toBe(40);
    expect(programPositionAtElapsed(program, 999, 0, 64)).toBe(40);
  });

  it("bloco já passado não executa neste play; dentro da área é 1ª parcial", () => {
    const depois = buildRepeatProgram(20, 64, [verso, refrao], "continue");
    expect(depois.executedBlocks.map((b) => b.label)).toEqual(["REFRÃO"]);
    const dentro = buildRepeatProgram(12, 64, [verso], "continue");
    expect(programPhaseAtElapsed(dentro, 0)).toEqual({
      blockIndex: 0, pass: 1, patternIndex: 0,
    });
    expect(programPhaseAtElapsed(dentro, 4)).toEqual({
      blockIndex: 0, pass: 2, patternIndex: 1,
    });
    const nenhum = buildRepeatProgram(50, 64, [verso, refrao], "stop");
    expect(nenhum.executedBlocks).toHaveLength(0);
    expect(nenhum.totalElapsed).toBe(14);
    expect(nenhum.stoppedAtBlockEnd).toBe(false);
  });

  it("sobreposição é detectada; encostar não sobrepõe", () => {
    const ponte = { ...refrao, id: "p", label: "PONTE", region: { start: 36, end: 44 } };
    expect(overlappingBlocks([refrao, ponte])).toHaveLength(1);
    expect(validateRepeatBlocks([refrao, ponte]).errors.join(" ")).toMatch(
      /sobrepõem/
    );
    const encostado = { ...ponte, region: { start: 40, end: 48 } };
    expect(overlappingBlocks([refrao, encostado])).toHaveLength(0);
    expect(validateRepeatBlocks([verso, refrao]).errors).toHaveLength(0);
  });

  it("infinito só no último bloco e alterna as passagens em ciclo", () => {
    const infinitoCedo = { ...verso, totalPasses: Infinity };
    expect(
      validateRepeatBlocks([infinitoCedo, refrao]).errors.join(" ")
    ).toMatch(/infinito só pode ser o último/);
    const infinitoFim = { ...refrao, totalPasses: Infinity };
    expect(validateRepeatBlocks([verso, infinitoFim]).errors).toHaveLength(0);
    const program = buildRepeatProgram(0, 64, [verso, infinitoFim], "continue");
    expect(program.totalElapsed).toBe(Infinity);
    // refrão 1ª: 40-48 decorrido; ciclos de 8s depois
    expect(programPhaseAtElapsed(program, 44)).toEqual({
      blockIndex: 1, pass: 1, patternIndex: 0,
    });
    expect(programPhaseAtElapsed(program, 52)).toEqual({
      blockIndex: 1, pass: 2, patternIndex: 1,
    });
    expect(programPhaseAtElapsed(program, 52 + 8 * 3)).toEqual({
      blockIndex: 1, pass: 5, patternIndex: 1,
    });
    expect(programPositionAtElapsed(program, 52, 0, 64)).toBe(36);
  });

  it("limite de blocos", () => {
    const blocks = Array.from({ length: MAX_REPEAT_BLOCKS + 1 }, (_, i) => ({
      id: `b${i}`,
      label: `S${i}`,
      region: { start: i * 10, end: i * 10 + 5 },
      totalPasses: 2,
      patternLength: 2,
      passes: normalizePasses(null),
    }));
    expect(validateRepeatBlocks(blocks).errors.join(" ")).toMatch(/Máximo de 6/);
    expect(validateRepeatBlocks([]).errors).not.toHaveLength(0);
  });
});

describe("play sem precisar de repetição (regressão)", () => {
  it("plano desligado toca normal, sem aviso", () => {
    expect(repeatPlanPlayDecision(false, [])).toEqual({
      usePlan: false,
      warning: null,
      autoDisable: false,
    });
    // Mesmo com erro guardado, desligado não avisa nem bloqueia.
    expect(repeatPlanPlayDecision(false, ["qualquer erro"])).toEqual({
      usePlan: false,
      warning: null,
      autoDisable: false,
    });
  });

  it("plano ligado e válido aplica a programação", () => {
    expect(repeatPlanPlayDecision(true, [])).toEqual({
      usePlan: true,
      warning: null,
      autoDisable: false,
    });
  });

  it("plano ligado sem parte selecionada toca normal e avisa o que falta", () => {
    const decision = repeatPlanPlayDecision(true, [
      "Bloco 1 (A/B manual): Informe o ponto A (início da repetição) em segundos.",
    ]);
    expect(decision.usePlan).toBe(false);
    expect(decision.autoDisable).toBe(true);
    expect(decision.warning).toMatch(/Repetições desativadas/);
    expect(decision.warning).toMatch(/Informe o ponto A/);
    expect(decision.warning).toMatch(/engrenagem da mesa/);
  });

  it("estado antigo persistido inválido não vira requisito de play", () => {
    const plan = sanitizePersistedRepeatPlan({
      enabled: true,
      areaMode: "section",
      sectionName: "REFRÃO",
      sectionStart: null,
      sectionEnd: null,
    });
    expect(plan.enabled).toBe(true);
    const validation = validateRepeatPlan({
      totalPasses: 3,
      patternLength: 3,
      passes: plan.blocks[0].passes,
      trackKeys: ["baixo.wav"],
      region: null,
      areaMode: plan.blocks[0].areaMode,
      sectionName: plan.blocks[0].sectionName,
    });
    expect(validation.errors.length).toBeGreaterThan(0);
    const decision = repeatPlanPlayDecision(plan.enabled, validation.errors);
    expect(decision.usePlan).toBe(false);
    expect(decision.warning).toMatch(/não foi encontrada/);
  });
});

describe("sanitização do plano guardado", () => {
  it("tempos enormes/negativos e ids repetidos são limitados", () => {
    const plan = sanitizePersistedRepeatPlan({
      enabled: true,
      blocks: [
        { id: "x", areaMode: "section", sectionStart: -10, sectionEnd: 1e9, manualStart: "999999", manualEnd: "abc", totalPasses: "3", passes: [] },
        { id: "x", areaMode: "manual", manualStart: "10", manualEnd: "20", totalPasses: "2", passes: [] },
      ],
    });
    expect(plan.blocks[0].sectionStart).toBe(0);
    expect(plan.blocks[0].sectionEnd).toBe(4 * 60 * 60);
    expect(plan.blocks[0].manualStart).toBe(String(4 * 60 * 60));
    expect(plan.blocks[0].manualEnd).toBe("10");
    expect(plan.blocks[0].id).not.toBe(plan.blocks[1].id);
  });
});

describe("regressões QA rodada 2 — plano de repetições", () => {
  it("infinito que não é o último bloco não gera Infinity", () => {
    const block = (label: string, start: number, end: number, totalPasses: number) => ({
      id: label, label, region: { start, end }, totalPasses,
      patternLength: 1, passes: [null],
    });
    const program = buildRepeatProgram(
      0, 64,
      [block("verso", 8, 16, Infinity), block("refrao", 32, 40, 2)],
      "continue"
    );
    expect(Number.isFinite(program.totalElapsed)).toBe(true);
    expect(program.segments.every((s) => Number.isFinite(s.elapsedEnd))).toBe(true);
    // O bloco depois do infinito continua alcançável.
    expect(program.segments.some((s) => s.musicalStart === 32)).toBe(true);
    // Infinito no último continua infinito.
    const last = buildRepeatProgram(
      0, 64,
      [block("verso", 8, 16, 2), block("refrao", 32, 40, Infinity)],
      "continue"
    );
    expect(last.totalElapsed).toBe(Infinity);
  });
});
