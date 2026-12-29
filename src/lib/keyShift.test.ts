import {
  keyLabelEn,
  keyLabelPtEn,
  sanitizeManualSongKey,
  semitonesToTarget,
  targetRoot,
} from "./keyShift";

describe("tom pelos nomes", () => {
  it("nomes internacionais e completos", () => {
    expect(keyLabelEn(7, "maior")).toBe("G");
    expect(keyLabelEn(8, "maior")).toBe("G#");
    expect(keyLabelEn(9, "menor")).toBe("Am");
    expect(keyLabelPtEn(7, "maior")).toBe("Sol (G)");
    expect(keyLabelPtEn(9, "menor")).toBe("Lá menor (Am)");
    expect(keyLabelPtEn(0, "maior")).toBe("Dó (C)");
  });

  it("caminho mais curto em semitons", () => {
    expect(semitonesToTarget(9, 7)).toBe(-2); // Lá -> Sol
    expect(semitonesToTarget(9, 11)).toBe(2); // Lá -> Si
    expect(semitonesToTarget(0, 11)).toBe(-1); // Dó -> Si
    expect(semitonesToTarget(0, 6)).toBe(6);
    expect(semitonesToTarget(7, 7)).toBe(0);
  });

  it("alvo depois dos semitons e sanitize do manual", () => {
    expect(targetRoot(9, -2)).toBe(7);
    expect(targetRoot(0, -1)).toBe(11);
    expect(sanitizeManualSongKey({ root: 9, mode: "maior" })).toEqual({
      root: 9,
      mode: "maior",
    });
    expect(sanitizeManualSongKey({ root: 99, mode: "maior" })).toBeNull();
    expect(sanitizeManualSongKey(null)).toBeNull();
  });
});
