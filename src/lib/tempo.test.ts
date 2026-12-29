import {
  clampBpm,
  clickEventsInWindow,
  effectiveBpm,
  formatBpm,
  parseBpmInput,
  musicalPosition,
  playbackRateFor,
  tapTempoBpm,
  visualPositionAtRate,
} from "./tempo";

describe("playbackRateFor", () => {
  it("120→90 desacelera e 120→150 acelera, com clamp 0,5×–2×", () => {
    expect(playbackRateFor(120, 90)).toBeCloseTo(0.75);
    expect(playbackRateFor(120, 150)).toBeCloseTo(1.25);
    expect(playbackRateFor(120, 30)).toBe(0.5);
    expect(playbackRateFor(60, 300)).toBe(2);
    expect(effectiveBpm(120, 30)).toBe(60);
  });
});

describe("musicalPosition", () => {
  it("compasso/tempo em 4/4, 3/4 e 5/4 a 120 BPM (0,5s por tempo)", () => {
    expect(musicalPosition(0, 120, 4)).toMatchObject({ bar: 1, beat: 1 });
    expect(musicalPosition(1.5, 120, 4)).toMatchObject({ bar: 1, beat: 4 });
    expect(musicalPosition(2, 120, 4)).toMatchObject({ bar: 2, beat: 1 });
    expect(musicalPosition(3, 120, 3)).toMatchObject({ bar: 3, beat: 1 });
    expect(musicalPosition(2.5, 120, 5)).toMatchObject({ bar: 2, beat: 1 });
    // Deslocamento do primeiro tempo.
    expect(musicalPosition(0.25, 120, 4, 0.25)).toMatchObject({ bar: 1, beat: 1 });
  });
});

describe("tapTempoBpm", () => {
  it("calcula pelos toques e ignora pausa longa", () => {
    expect(tapTempoBpm([0, 500, 1000, 1500])).toBe(120);
    expect(tapTempoBpm([0])).toBeNull();
    expect(tapTempoBpm([0, 500, 9000, 9400, 9800])).toBe(150);
  });
});

describe("clickEventsInWindow", () => {
  const base = {
    startAt: 0,
    longest: 30,
    loop: null,
    originalBpm: 120,
    beatsPerBar: 4,
    subdivision: 1,
  };

  it("gera cliques na grade, com acento no tempo 1", () => {
    const events = clickEventsInWindow({ ...base, fromElapsed: -0.01, toElapsed: 2.1 });
    expect(events.map((e) => e.position)).toEqual([0, 0.5, 1, 1.5, 2]);
    expect(events[0].accent).toBe(true);
    expect(events[1].accent).toBe(false);
    expect(events[4]).toMatchObject({ bar: 2, beat: 1, accent: true });
  });

  it("subdivisões geram cliques fracos entre os tempos", () => {
    const events = clickEventsInWindow({
      ...base,
      subdivision: 2,
      fromElapsed: -0.01,
      toElapsed: 0.6,
    });
    expect(events.map((e) => e.position)).toEqual([0, 0.25, 0.5]);
    expect(events[1].subdivision).toBe(true);
    expect(events[2].subdivision).toBe(false);
  });

  it("janela seguinte não duplica cliques já agendados", () => {
    const first = clickEventsInWindow({ ...base, fromElapsed: -0.01, toElapsed: 1 });
    const second = clickEventsInWindow({ ...base, fromElapsed: 1, toElapsed: 2 });
    const all = [...first, ...second].map((e) => e.elapsedMusical);
    expect(new Set(all).size).toBe(all.length);
  });

  it("repetição A/B repete os cliques do trecho sem duplicar na volta", () => {
    const loop = { start: 2, end: 4, additional: 1, finish: "continue" as const };
    const events = clickEventsInWindow({
      ...base,
      loop,
      fromElapsed: -0.01,
      toElapsed: 8,
    });
    const elapsed = events.map((e) => e.elapsedMusical);
    expect(new Set(elapsed).size).toBe(elapsed.length);
    // Posições: 0..3,5 (primeira passagem), volta 2..3,5, segue 4 em diante.
    expect(events.map((e) => e.position)).toContain(2);
    expect(events.filter((e) => e.position === 2).length).toBe(2);
  });

  it("loop infinito gera cliques sob demanda em janela distante", () => {
    const loop = { start: 2, end: 4, additional: Infinity, finish: "continue" as const };
    const events = clickEventsInWindow({
      ...base,
      loop,
      fromElapsed: 100,
      toElapsed: 102,
    });
    expect(events.length).toBeGreaterThan(0);
    expect(events.every((e) => e.position >= 2 && e.position < 4)).toBe(true);
  });
});

describe("visualPositionAtRate", () => {
  it("posição avança conforme a taxa", () => {
    expect(visualPositionAtRate(10, 0.75, 0, null)).toBeCloseTo(7.5);
    expect(visualPositionAtRate(10, 1.25, 0, null)).toBeCloseTo(12.5);
  });
});

describe("BPM digitado", () => {
  it("aceita inteiro, ponto e vírgula decimal", () => {
    expect(parseBpmInput("128")).toBe(128);
    expect(parseBpmInput("128.5")).toBe(128.5);
    expect(parseBpmInput(" 128,5 ")).toBe(128.5);
  });
  it("recusa texto inválido", () => {
    expect(parseBpmInput("")).toBeNull();
    expect(parseBpmInput("abc")).toBeNull();
    expect(parseBpmInput("12a8")).toBeNull();
    expect(parseBpmInput("1.2.3")).toBeNull();
    expect(parseBpmInput("-90")).toBeNull();
  });
  it("clamp mantém decimal e limita à faixa 30–300", () => {
    expect(clampBpm(128.5)).toBe(128.5);
    expect(clampBpm(500)).toBe(300);
    expect(clampBpm(10)).toBe(30);
    expect(playbackRateFor(120, 128.5)).toBeCloseTo(128.5 / 120);
  });
  it("formata em pt-BR sem zeros à toa", () => {
    expect(formatBpm(128)).toBe("128");
    expect(formatBpm(128.5)).toBe("128,5");
    expect(formatBpm(128.25)).toBe("128,25");
  });
});

describe("regressões QA rodada 2 — tempo", () => {
  it("loop de comprimento ~0 não trava a geração de cliques", () => {
    const events = clickEventsInWindow({
      startAt: 0,
      longest: 60,
      loop: { start: 10, end: 10 + 1e-9, additional: Infinity, finish: "continue" },
      originalBpm: 120,
      beatsPerBar: 4,
      subdivision: 1,
      fromElapsed: -0.1,
      toElapsed: 4,
    });
    expect(events.length).toBeGreaterThan(0);
    expect(events.length).toBeLessThan(100);
    expect(
      clickEventsInWindow({
        startAt: 0, longest: 60, loop: null, originalBpm: 120,
        beatsPerBar: 4, subdivision: 1,
        fromElapsed: 0, toElapsed: Infinity,
      })
    ).toEqual([]);
  });

  it("tap tempo ignora instantes NaN e duplicados", () => {
    expect(tapTempoBpm([0, Number.NaN, 500, 1000])).toBe(120);
    expect(tapTempoBpm([0, 0, 500, 1000])).toBe(120);
    expect(tapTempoBpm([Number.NaN, Number.NaN])).toBeNull();
    expect(formatBpm(Number.NaN)).not.toContain("NaN");
  });
});
