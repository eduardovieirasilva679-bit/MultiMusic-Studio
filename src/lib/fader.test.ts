import {
  dbToFaderPosition,
  faderToVolume,
  formatDb,
  formatPan,
  snapPan,
  volumeToDb,
  volumeToFader,
} from "./fader";

describe("fader de mesa", () => {
  it("converte volume <-> posição do fader sem perder o valor", () => {
    [0, 0.1, 0.25, 0.5, 0.8, 1].forEach((volume) => {
      expect(faderToVolume(volumeToFader(volume))).toBeCloseTo(volume, 10);
    });
    expect(volumeToFader(1)).toBe(1);
    expect(volumeToFader(0)).toBe(0);
    expect(faderToVolume(2)).toBe(1);
    expect(faderToVolume(-1)).toBe(0);
  });

  it("dá mais resolução nos volumes baixos (curva quadrática)", () => {
    // Metade do curso do fader = 25% do volume linear (-12 dB).
    expect(faderToVolume(0.5)).toBeCloseTo(0.25, 10);
    expect(volumeToDb(0.5)).toBeCloseTo(-6.02, 1);
    expect(volumeToDb(1)).toBe(0);
    expect(volumeToDb(0)).toBe(-Infinity);
  });

  it("posiciona as marcas da escala em dB de cima para baixo", () => {
    const marks = [0, -5, -10, -20, -40].map(dbToFaderPosition);
    expect(marks[0]).toBe(1);
    for (let i = 1; i < marks.length; i++) {
      expect(marks[i]).toBeLessThan(marks[i - 1]);
      expect(marks[i]).toBeGreaterThan(0);
    }
  });

  it("formata dB e pan como numa mesa", () => {
    expect(formatDb(1)).toBe("0 dB");
    expect(formatDb(0)).toBe("-∞");
    expect(formatDb(0.5)).toBe("-6 dB");
    expect(formatPan(0)).toBe("C");
    expect(formatPan(-0.4)).toBe("L40");
    expect(formatPan(0.75)).toBe("R75");
    expect(formatPan(5)).toBe("R100");
  });

  it("pan encaixa no centro perto de zero e limita a faixa", () => {
    expect(snapPan(0.02)).toBe(0);
    expect(snapPan(-0.03)).toBe(0);
    expect(snapPan(0.5)).toBe(0.5);
    expect(snapPan(-3)).toBe(-1);
    expect(snapPan(Number.NaN)).toBe(0);
  });
});
