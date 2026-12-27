import {
  dbToFaderPosition,
  faderToVolume,
  formatDb,
  formatDbDisplay,
  formatPan,
  MAX_VOLUME,
  panGains,
  snapPan,
  volumeToDb,
  volumeToFader,
} from "./fader";

describe("fader de mesa", () => {
  it("converte volume <-> posição do fader sem perder o valor", () => {
    [0, 0.1, 0.25, 0.5, 0.8, 1, 2, MAX_VOLUME].forEach((volume) => {
      expect(faderToVolume(volumeToFader(volume))).toBeCloseTo(volume, 10);
    });
    expect(volumeToFader(MAX_VOLUME)).toBe(1);
    // 0 dB (volume 1) fica abaixo do topo: sobra curso para +15 dB.
    expect(volumeToFader(1)).toBeCloseTo(0.422, 3);
    expect(volumeToFader(0)).toBe(0);
    expect(faderToVolume(2)).toBe(MAX_VOLUME);
    expect(faderToVolume(-1)).toBe(0);
  });

  it("dá mais resolução nos volumes baixos (curva quadrática)", () => {
    // Metade do curso = 25% do ganho máximo (+15 dB -> ~+3 dB).
    expect(faderToVolume(0.5)).toBeCloseTo(MAX_VOLUME / 4, 10);
    expect(volumeToDb(MAX_VOLUME)).toBeCloseTo(15, 6);
    expect(volumeToDb(0.5)).toBeCloseTo(-6.02, 1);
    expect(volumeToDb(1)).toBe(0);
    expect(volumeToDb(0)).toBe(-Infinity);
  });

  it("posiciona as marcas da escala em dB de cima para baixo", () => {
    const marks = [15, 10, 5, 0, -6, -12, -24, -40].map(dbToFaderPosition);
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
    expect(formatDbDisplay(1)).toBe("0,0 dB");
    expect(formatDbDisplay(0.5)).toBe("-6,0 dB");
    expect(formatDbDisplay(0)).toBe("-∞ dB");
    expect(formatDbDisplay(MAX_VOLUME)).toBe("15,0 dB");
    expect(formatPan(0)).toBe("C");
    expect(formatPan(-0.4)).toBe("L40");
    expect(formatPan(0.75)).toBe("R75");
    expect(formatPan(5)).toBe("R100");
  });

  it("pan mantém a soma mono constante (não vira volume)", () => {
    // Estéreo: centro 1/1, extremos 2/0 e 0/2, soma sempre 2.
    expect(panGains(0, 2).left).toBeCloseTo(1, 10);
    expect(panGains(0, 2).right).toBeCloseTo(1, 10);
    expect(panGains(-1, 2).left).toBeCloseTo(2, 10);
    expect(panGains(-1, 2).right).toBeCloseTo(0, 10);
    expect(panGains(1, 2).left).toBeCloseTo(0, 10);
    expect(panGains(1, 2).right).toBeCloseTo(2, 10);
    // Mono: centro igual ao de antes (0,707), soma sempre 1,414.
    expect(panGains(0, 1).left).toBeCloseTo(Math.SQRT1_2, 10);
    expect(panGains(-1, 1).left).toBeCloseTo(Math.SQRT2, 10);
    for (const pan of [-1, -0.5, -0.25, 0, 0.3, 0.7, 1]) {
      const stereo = panGains(pan, 2);
      expect(stereo.left + stereo.right).toBeCloseTo(2, 10);
      const mono = panGains(pan, 1);
      expect(mono.left + mono.right).toBeCloseTo(Math.SQRT2, 10);
    }
    // Lado certo ganha: pan para a esquerda, L > R.
    expect(panGains(-0.5, 2).left).toBeGreaterThan(panGains(-0.5, 2).right);
    expect(panGains(0.5, 2).right).toBeGreaterThan(panGains(0.5, 2).left);
    expect(panGains(Number.NaN, 2)).toEqual(panGains(0, 2));
    expect(panGains(9, 2)).toEqual(panGains(1, 2));
  });

  it("pan encaixa no centro perto de zero e limita a faixa", () => {
    expect(snapPan(0.02)).toBe(0);
    expect(snapPan(-0.03)).toBe(0);
    expect(snapPan(0.5)).toBe(0.5);
    expect(snapPan(-3)).toBe(-1);
    expect(snapPan(Number.NaN)).toBe(0);
  });
});

import { parseDbInput } from "./fader";

describe("digitar o dB no mostrador", () => {
  it("aceita vírgula, ponto, sinal e sufixo dB", () => {
    expect(parseDbInput("-9,7")?.db).toBeCloseTo(-9.7, 5);
    expect(parseDbInput("-9.7 dB")?.db).toBeCloseTo(-9.7, 5);
    expect(parseDbInput("+15")?.db).toBe(15);
    expect(parseDbInput("0")?.volume).toBeCloseTo(1, 10);
    expect(parseDbInput(" -6 ")?.volume).toBeCloseTo(0.501, 3);
    expect(parseDbInput("+15")?.volume).toBeCloseTo(MAX_VOLUME, 10);
  });

  it("fora da faixa ajusta ao limite e sinaliza", () => {
    const high = parseDbInput("40");
    expect(high?.db).toBe(15);
    expect(high?.clamped).toBe(true);
    const low = parseDbInput("-90");
    expect(low?.db).toBe(-60);
    expect(low?.volume).toBe(0);
    expect(low?.clamped).toBe(true);
    expect(parseDbInput("-9,7")?.clamped).toBe(false);
  });

  it("texto inválido retorna null", () => {
    expect(parseDbInput("abc")).toBeNull();
    expect(parseDbInput("")).toBeNull();
    expect(parseDbInput("-")).toBeNull();
    expect(parseDbInput("1,2,3")).toBeNull();
    expect(parseDbInput("--5")).toBeNull();
  });
});
