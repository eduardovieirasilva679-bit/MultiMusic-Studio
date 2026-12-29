import {
  MAX_RECORD_SECONDS,
  appendPeak,
  blockPeak,
  formatCountdown,
  isClipping,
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
