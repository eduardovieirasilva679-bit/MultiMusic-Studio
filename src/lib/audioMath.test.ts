import {
  computePeaks,
  decodedMemoryBytes,
  formatMemory,
  formatTime,
  parseSecondsInput,
  validateRepeat,
  visualPosition,
  wallDuration,
} from "./audioMath";

describe("parseSecondsInput", () => {
  it("aceita ponto e vírgula, rejeita vazio sem virar NaN", () => {
    expect(parseSecondsInput("1.5")).toBe(1.5);
    expect(parseSecondsInput("1,5")).toBe(1.5);
    expect(parseSecondsInput("")).toBeNull();
    expect(parseSecondsInput("abc")).toBeNull();
  });
});

describe("formatTime", () => {
  it("formata mm:ss e trata inválidos", () => {
    expect(formatTime(65)).toBe("01:05");
    expect(formatTime(NaN)).toBe("00:00");
    expect(formatTime(-3)).toBe("00:00");
  });
});

describe("validateRepeat", () => {
  const tracks = [
    { name: "voz", duration: 30, repeat: true },
    { name: "curta", duration: 8, repeat: false },
  ];
  it("rejeita B <= A e B além da duração", () => {
    expect(
      validateRepeat({ enabled: true, selectedOnly: false, start: 10, end: 10, longest: 30, tracks }).errors.length
    ).toBeGreaterThan(0);
    expect(
      validateRepeat({ enabled: true, selectedOnly: false, start: 0, end: 40, longest: 30, tracks }).errors.length
    ).toBeGreaterThan(0);
  });
  it("avisa faixa selecionada mais curta que B, sem bloquear as demais", () => {
    const r = validateRepeat({
      enabled: true, selectedOnly: false, start: 0, end: 10, longest: 30, tracks,
    });
    expect(r.errors).toEqual([]);
    expect(r.warnings[0]).toContain("curta");
  });
  it("exige faixa marcada no modo somente selecionadas", () => {
    const r = validateRepeat({
      enabled: true, selectedOnly: true, start: 0, end: 10, longest: 30,
      tracks: [{ name: "voz", duration: 30, repeat: false }],
    });
    expect(r.errors.length).toBeGreaterThan(0);
  });
});

describe("duração total e posição com repetições finitas", () => {
  const loop = { start: 5, end: 15, additional: 2, finish: "continue" as const };
  it("continuação depois do B não é cortada na duração da faixa", () => {
    // Faixa de 30s, play do 0: chega no B aos 15s, repete 2x10s, segue do 15 até 30 (+15s) = 50s.
    expect(wallDuration(0, [{ duration: 30, canRepeat: true }], loop)).toBe(50);
    expect(wallDuration(0, [{ duration: 30, canRepeat: true }], { ...loop, finish: "stop" })).toBe(35);
    expect(wallDuration(0, [{ duration: 30, canRepeat: true }], { ...loop, additional: Infinity })).toBe(Infinity);
  });
  it("1x (additional 0) parando no B dura só até o B", () => {
    const once = { start: 5, end: 15, additional: 0, finish: "stop" as const };
    expect(wallDuration(0, [{ duration: 30, canRepeat: true }], once)).toBe(15);
    expect(
      wallDuration(0, [{ duration: 30, canRepeat: true }], { ...once, finish: "continue" })
    ).toBe(30);
  });
  it("posição visual volta ao A e depois segue do B", () => {
    expect(visualPosition(10, 0, loop)).toBe(10);
    expect(visualPosition(16, 0, loop)).toBe(6);
    expect(visualPosition(36, 0, loop)).toBe(16);
  });
});

describe("computePeaks", () => {
  it("extrai picos reais por trecho", () => {
    const data = new Float32Array([0, 0.5, -1, 0.25, 0, 0, 0.1, 0]);
    const peaks = computePeaks([data], 2);
    expect(peaks[0]).toBe(1);
    expect(peaks[1]).toBeCloseTo(0.1);
  });
});

describe("memória estimada das faixas", () => {
  it("calcula Float32 por canal e formata MB/GB", () => {
    // 4 minutos estéreo a 44.1kHz: 44100*240 amostras * 2 canais * 4 bytes.
    const bytes = decodedMemoryBytes(44100 * 240, 2);
    expect(bytes).toBe(44100 * 240 * 2 * 4);
    expect(formatMemory(bytes)).toBe("81 MB");
    expect(formatMemory(bytes * 18)).toContain("GB");
    expect(decodedMemoryBytes(NaN, 2)).toBe(0);
  });
});
