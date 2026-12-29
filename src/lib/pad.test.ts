import {
  padRootFrequency,
  padVoiceFrequency,
  padVoices,
  sanitizePadSettings,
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
});
