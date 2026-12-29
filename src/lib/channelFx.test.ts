import {
  COMP_PRESETS,
  EQ_PRESETS,
  eqResponseDb,
  isFxActive,
  sanitizeChannelFx,
  sanitizeFxMap,
} from "./channelFx";

describe("EQ e compressor por canal", () => {
  it("padrão desligado e plano; lixo volta ao padrão", () => {
    const fx = sanitizeChannelFx(null);
    expect(fx.eqEnabled).toBe(false);
    expect(fx.compEnabled).toBe(false);
    expect(fx.bands).toHaveLength(4);
    expect(isFxActive(fx)).toBe(false);
    const clamped = sanitizeChannelFx({
      eqEnabled: true,
      bands: [{ freq: 99999, gain: 99, q: 99 }],
      threshold: -99,
      ratio: 99,
      makeup: 99,
    });
    expect(clamped.bands[0]).toEqual({ freq: 16000, gain: 15, q: 8 });
    expect(clamped.threshold).toBe(-60);
    expect(clamped.ratio).toBe(20);
    expect(clamped.makeup).toBe(24);
  });

  it("mapa por faixa sanitiza cada canal", () => {
    const map = sanitizeFxMap({ "voz.wav": { compEnabled: true }, x: 3 });
    expect(map["voz.wav"].compEnabled).toBe(true);
    expect(map["x"].eqEnabled).toBe(false);
    expect(sanitizeFxMap(null)).toEqual({});
  });

  it("presets existem e são válidos", () => {
    expect(EQ_PRESETS.map((p) => p.label)).toEqual([
      "Plano",
      "Voz",
      "Violão",
      "Teclado",
      "Bateria",
      "Limpar graves",
    ]);
    for (const preset of EQ_PRESETS) {
      const fx = sanitizeChannelFx({ eqEnabled: true, bands: preset.bands });
      expect(fx.bands).toEqual(preset.bands);
    }
    expect(COMP_PRESETS.length).toBeGreaterThanOrEqual(3);
  });

  it("curva: cortar agudos derruba a resposta em 12 kHz", () => {
    const fx = sanitizeChannelFx({
      eqEnabled: true,
      bands: [
        { freq: 100, gain: 0, q: 0.7 },
        { freq: 400, gain: 0, q: 1 },
        { freq: 2500, gain: 0, q: 1 },
        { freq: 8000, gain: -12, q: 0.7 },
      ],
    });
    expect(eqResponseDb(fx.bands, 12000)).toBeLessThan(-9);
    expect(Math.abs(eqResponseDb(fx.bands, 200))).toBeLessThan(1);
    expect(eqResponseDb(fx.bands, 12000, false)).toBe(0);
    expect(isFxActive(fx)).toBe(true);
  });
});
