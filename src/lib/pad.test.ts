import {
  PAD_TYPE_OPTIONS,
  padFilter,
  padRootFrequency,
  padVoiceFrequency,
  padVoices,
  sanitizePadSettings,
  shimmerImpulse,
  padAttackTau,
} from "./pad";

describe("pad que acompanha o tom", () => {
  it("Lá = 110 Hz e Sol = 98 Hz (desce junto com o tom)", () => {
    expect(padRootFrequency(9)).toBeCloseTo(110, 5);
    expect(padRootFrequency(7)).toBeCloseTo(98, 0);
    expect(padRootFrequency(0)).toBeCloseTo(65.41, 1);
  });

  it("fundamental é a voz mais forte; terça muda maior/menor", () => {
    const maior = padVoices("maior");
    const menor = padVoices("menor");
    expect(Math.max(...maior.map((v) => v.gain))).toBe(maior[0].gain);
    expect(maior.some((v) => v.semitones === 4)).toBe(true);
    expect(menor.some((v) => v.semitones === 3)).toBe(true);
    expect(padVoiceFrequency(9, 12)).toBeCloseTo(220, 5);
  });

  it("sanitize descarta lixo e limita valores", () => {
    expect(sanitizePadSettings(null).enabled).toBe(false);
    const pad = sanitizePadSettings({
      enabled: true,
      volume: 99,
      pan: -4,
      manualRoot: 7,
      manualMode: "menor",
    });
    expect(pad.volume).toBeLessThanOrEqual(5.62);
    expect(pad.pan).toBe(-1);
    expect(pad.manualRoot).toBe(7);
    expect(sanitizePadSettings({ manualRoot: 42 }).manualRoot).toBeNull();
  });

  it("tipos de pad têm timbres diferentes e fundamental presente", () => {
    const signatures = PAD_TYPE_OPTIONS.map((o) =>
      padVoices("menor", o.id)
        .map((v) => `${v.semitones}:${v.type}:${v.gain}`)
        .join("|")
    );
    expect(new Set(signatures).size).toBe(PAD_TYPE_OPTIONS.length);
    for (const option of PAD_TYPE_OPTIONS) {
      const voices = padVoices("menor", option.id);
      expect(voices.some((v) => v.semitones === 0)).toBe(true);
      expect(padFilter(option.id).frequency).toBeGreaterThan(0);
    }
    // Escuro bem mais fechado que brilho.
    expect(padFilter("escuro").frequency).toBeLessThan(
      padFilter("brilho").frequency
    );
  });

  it("pad solto: padrão acompanha; tom manual antigo vira livre", () => {
    expect(sanitizePadSettings(null).freeKey).toBe(false);
    expect(sanitizePadSettings(null).padType).toBe("ambiente");
    expect(
      sanitizePadSettings({ manualRoot: 5, manualMode: "maior" }).freeKey
    ).toBe(true);
    expect(
      sanitizePadSettings({ freeKey: false, manualRoot: 5 }).freeKey
    ).toBe(false);
    expect(sanitizePadSettings({ padType: "cordas" }).padType).toBe("cordas");
    expect(sanitizePadSettings({ padType: "lixo" }).padType).toBe("ambiente");
  });
  it("shimmer louvor: fundamental forte, oitava brilhando, cauda longa", () => {
    const voices = padVoices("maior", "shimmer");
    expect(Math.max(...voices.map((v) => v.gain))).toBe(voices[0].gain);
    expect(voices.filter((v) => v.semitones === 12).length).toBe(2);
    expect(voices.filter((v) => v.semitones === 24).length).toBe(2);
    expect(padVoices("menor", "shimmer").some((v) => v.semitones === 3)).toBe(true);
    expect(padFilter("shimmer").frequency).toBeGreaterThan(padFilter("brilho").frequency);
    expect(padAttackTau("shimmer")).toBeGreaterThan(padAttackTau("ambiente"));
    const [l, r] = shimmerImpulse(44100, 3.5);
    expect(l.length).toBe(Math.floor(44100 * 3.5));
    const head = Math.max(...Array.from(l.slice(0, 4410)).map(Math.abs));
    const tail = Math.max(...Array.from(l.slice(-4410)).map(Math.abs));
    expect(head).toBeGreaterThan(tail * 5);
    expect(l[100]).not.toBe(r[100]);
    expect(sanitizePadSettings({ padType: "shimmer" }).padType).toBe("shimmer");
  });
});

describe("regressões QA rodada 2 — pad", () => {
  it("ganho normalizado: soma 1 em todos os tipos", () => {
    for (const option of PAD_TYPE_OPTIONS) {
      for (const mode of ["maior", "menor"] as const) {
        const voices = padVoices(mode, option.id);
        const sum = voices.reduce((acc, v) => acc + Math.abs(v.gain), 0);
        expect(sum).toBeCloseTo(1, 6);
        expect(Math.max(...voices.map((v) => v.gain))).toBeGreaterThan(0);
      }
    }
  });

  it("NaN não vira frequência nem impulso quebrado", () => {
    expect(Number.isFinite(padRootFrequency(Number.NaN))).toBe(true);
    expect(Number.isFinite(padVoiceFrequency(Number.NaN, Number.NaN))).toBe(true);
    const [l, r] = shimmerImpulse(Number.NaN, Number.NaN, Number.NaN);
    expect(l.length).toBeGreaterThan(0);
    expect(r.length).toBe(l.length);
    expect(Array.from(l.slice(0, 100)).every(Number.isFinite)).toBe(true);
  });
});
