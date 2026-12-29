import {
  COMP_PRESETS,
  EQ_PRESETS,
  eqResponseDb,
  hpfResponseDb,
  isFxActive,
  sanitizeChannelFx,
  sanitizeFxMap,
} from "./channelFx";

describe("EQ e compressor por canal", () => {
  it("padrão desligado e plano; lixo volta ao padrão", () => {
    const fx = sanitizeChannelFx(null);
    expect(fx.eqEnabled).toBe(false);
    expect(fx.hpfEnabled).toBe(false);
    expect(fx.hpfFreq).toBe(80);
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

describe("corte de graves (HPF)", () => {
  it("faixa de 20 Hz a 1 kHz, sanitizada e guardada", () => {
    expect(sanitizeChannelFx({ hpfEnabled: true, hpfFreq: 5 }).hpfFreq).toBe(20);
    expect(
      sanitizeChannelFx({ hpfEnabled: true, hpfFreq: 5000 }).hpfFreq
    ).toBe(1000);
    const fx = sanitizeChannelFx({ hpfEnabled: true, hpfFreq: 120 });
    expect(fx.hpfEnabled).toBe(true);
    expect(fx.hpfFreq).toBe(120);
    expect(isFxActive(fx)).toBe(true);
    // Projeto antigo sem HPF abre desligado, sem quebrar.
    expect(sanitizeChannelFx({ eqEnabled: true }).hpfEnabled).toBe(false);
  });

  it("curva: corta abaixo da frequência e preserva acima", () => {
    // -3 dB na frequência de corte, queda forte uma oitava abaixo.
    expect(hpfResponseDb(100, 100)).toBeCloseTo(-3, 0);
    expect(hpfResponseDb(50, 100)).toBeLessThan(-12);
    expect(Math.abs(hpfResponseDb(1000, 100))).toBeLessThan(0.1);
    expect(hpfResponseDb(50, 100, false)).toBe(0);
    // Vale mesmo com o EQ de bandas desligado.
    const fx = sanitizeChannelFx({ hpfEnabled: true, hpfFreq: 200 });
    expect(
      eqResponseDb(fx.bands, 50, false, { enabled: true, freq: 200 })
    ).toBeLessThan(-20);
    expect(
      Math.abs(
        eqResponseDb(fx.bands, 2000, false, { enabled: true, freq: 200 })
      )
    ).toBeLessThan(0.1);
  });

  it("presets de voz e limpar graves ligam o HPF", () => {
    const voz = EQ_PRESETS.find((p) => p.id === "voz");
    const limpar = EQ_PRESETS.find((p) => p.id === "limpar-graves");
    const plano = EQ_PRESETS.find((p) => p.id === "plano");
    expect(voz?.hpfEnabled).toBe(true);
    expect(limpar?.hpfFreq).toBe(100);
    expect(plano?.hpfEnabled).toBe(false);
  });
});
