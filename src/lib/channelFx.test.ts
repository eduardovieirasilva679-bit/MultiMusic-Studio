import {
  COMP_PRESETS,
  COMP_TYPES,
  compColorCompensation,
  compColorCurve,
  compTransferDb,
  effectiveCompParams,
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

describe("tipos de compressor", () => {
  const base = {
    compEnabled: true,
    threshold: -18,
    ratio: 4,
    attack: 0.01,
    release: 0.25,
    makeup: 0,
  };

  it("cinco tipos com nomes simples; antigo/lixo abre em Limpo", () => {
    expect(COMP_TYPES.map((t) => `${t.label} ${t.sub}`)).toEqual([
      "Limpo preciso",
      "Suave óptico",
      "Rápido punch",
      "Válvula quente",
      "Cola master/bus",
    ]);
    expect(sanitizeChannelFx({ compEnabled: true }).compType).toBe("limpo");
    expect(sanitizeChannelFx({ compType: "xyz" }).compType).toBe("limpo");
    expect(sanitizeChannelFx({ compType: "valvula" }).compType).toBe("valvula");
    for (const preset of COMP_PRESETS) {
      expect(COMP_TYPES.some((t) => t.id === preset.compType)).toBe(true);
    }
  });

  it("cada tipo muda attack/release/joelho/ratio de verdade", () => {
    const eff = (compType: string) =>
      effectiveCompParams(sanitizeChannelFx({ ...base, compType }));
    const limpo = eff("limpo");
    const suave = eff("suave");
    const rapido = eff("rapido");
    const valvula = eff("valvula");
    const cola = eff("cola");
    expect(limpo.attack).toBeCloseTo(0.01);
    expect(suave.attack).toBeGreaterThan(limpo.attack * 3);
    expect(rapido.attack).toBeLessThan(limpo.attack / 3);
    expect(rapido.release).toBeLessThan(limpo.release);
    expect(cola.release).toBeGreaterThan(limpo.release);
    expect(suave.knee).toBeGreaterThan(limpo.knee);
    expect(rapido.knee).toBeLessThan(limpo.knee);
    // Cola contém o ratio mesmo com o fader alto.
    expect(cola.ratio).toBeLessThanOrEqual(4);
    expect(eff("limpo").ratio).toBe(4);
    expect(valvula.drive).toBeGreaterThan(suave.drive);
    expect(limpo.drive).toBe(0);
    expect(limpo.toneGain).toBe(0);
  });

  it("curva: joelho largo do Suave já reduz antes do threshold", () => {
    const suave = sanitizeChannelFx({ ...base, compType: "suave" });
    const rapido = sanitizeChannelFx({ ...base, compType: "rapido" });
    // 6 dB abaixo do threshold: Suave (joelho 30) já segura um pouco,
    // Rápido (joelho 4) ainda passa quase tudo.
    expect(compTransferDb(suave, -24)).toBeLessThan(-24.3);
    expect(compTransferDb(rapido, -24)).toBeGreaterThan(-24.05);
    // Bem acima, os dois comprimem; desligado é identidade.
    expect(compTransferDb(suave, 0)).toBeLessThan(-8);
    expect(
      compTransferDb(sanitizeChannelFx({ compType: "valvula" }), -6)
    ).toBe(-6);
  });

  it("coloração leve sem estourar: Limpo identidade, Válvula satura", () => {
    const limpo = compColorCurve(0);
    expect(limpo[0]).toBe(-1);
    expect(limpo[limpo.length - 1]).toBe(1);
    const valvula = compColorCurve(0.65);
    const peak = Math.max(...Array.from(valvula, (v) => Math.abs(v)));
    expect(peak).toBeLessThanOrEqual(0.98);
    // Meio da curva sobe (harmônicos/saturação), zero continua zero.
    const mid = valvula[Math.floor(valvula.length * 0.75)];
    expect(mid).toBeGreaterThan(0.55);
    expect(Math.abs(valvula[Math.floor(valvula.length / 2)])).toBeLessThan(0.01);
    // Compensação: tipo com cor não vira salto de volume.
    expect(compColorCompensation(0)).toBe(1);
    expect(compColorCompensation(0.65)).toBeLessThan(0.65);
    expect(compColorCompensation(0.65)).toBeGreaterThan(0.5);
  });
});
