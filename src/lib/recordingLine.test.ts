import {
  MAX_RECORD_SECONDS,
  appendPeak,
  blockPeak,
  formatCountdown,
  isClipping,
  mixBaseIntoTake,
  recordLimitReached,
  recordNearLimit,
  recordRemainingSeconds,
  visiblePeaks,
} from "./recordingLine";

describe("limite de gravação de 7 minutos", () => {
  it("limite é 7:00", () => {
    expect(MAX_RECORD_SECONDS).toBe(420);
  });

  it("contagem regressiva", () => {
    expect(recordRemainingSeconds(0)).toBe(420);
    expect(recordRemainingSeconds(28)).toBe(392);
    expect(formatCountdown(392)).toBe("6:32");
    expect(formatCountdown(420)).toBe("7:00");
    expect(formatCountdown(59.2)).toBe("1:00");
    expect(recordRemainingSeconds(999)).toBe(0);
  });

  it("avisa no último minuto e para aos 7:00", () => {
    expect(recordNearLimit(359)).toBe(false);
    expect(recordNearLimit(360)).toBe(true);
    expect(recordNearLimit(419)).toBe(true);
    expect(recordNearLimit(420)).toBe(false);
    expect(recordLimitReached(419.9)).toBe(false);
    expect(recordLimitReached(420)).toBe(true);
  });
});

describe("picos da linha de gravação", () => {
  it("pico do bloco", () => {
    expect(blockPeak(new Float32Array([0.1, -0.7, 0.3]))).toBeCloseTo(0.7);
    expect(blockPeak(new Float32Array([]))).toBe(0);
  });

  it("acrescenta sem crescer sem fim", () => {
    let peaks: number[] = [];
    for (let i = 0; i < 7000; i++) peaks = appendPeak(peaks, 0.5);
    expect(peaks.length).toBeLessThanOrEqual(6000);
    expect(appendPeak([], 2)).toEqual([1.5]);
  });

  it("rola mostrando os mais recentes", () => {
    expect(visiblePeaks([1, 2, 3, 4], 2)).toEqual([3, 4]);
    expect(visiblePeaks([1, 2], 5)).toEqual([1, 2]);
  });

  it("clip perto de 0 dB", () => {
    expect(isClipping(0.5)).toBe(false);
    expect(isClipping(1)).toBe(true);
  });
});

describe("mixBaseIntoTake (base importada)", () => {
  it("soma a base alinhada e corta no fim da gravação", () => {
    const take = [new Float32Array([0.1, 0.1, 0.1, 0.1])];
    const base = [new Float32Array([1, 1, 1, 1, 1, 1])];
    const out = mixBaseIntoTake(take, base, 2, 2, [{ takeStart: 0.5, baseStart: 0, duration: 2 }]);
    [0.1,1.1,1.1,1.1].forEach((v,i)=>expect(out[0][i]).toBeCloseTo(v,5));
  });
  it("respeita trechos de pausa e reamostra", () => {
    const take = [new Float32Array(8)];
    const base = [new Float32Array([1, 0, 1, 0])]; // 2 Hz
    const out = mixBaseIntoTake(take, base, 2, 4, [
      { takeStart: 0, baseStart: 0, duration: 0.5 },
      { takeStart: 1, baseStart: 1, duration: 0.5 },
    ]);
    expect(out[0][0]).toBeCloseTo(1);
    expect(out[0][4]).toBeCloseTo(1);
    expect(out[0][2]).toBeCloseTo(0);
  });
  it("sem base devolve cópia limpa", () => {
    const take = [new Float32Array([0.5])];
    const out = mixBaseIntoTake(take, [], 48000, 48000, []);
    expect(Array.from(out[0])).toEqual([0.5]);
    expect(out[0]).not.toBe(take[0]);
  });
});
