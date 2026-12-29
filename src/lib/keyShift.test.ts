import {
  keyLabelEn,
  keyLabelPtEn,
  parseManualSongKeyByOwner,
  sanitizeManualSongKey,
  withManualSongKey,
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

describe("tom manual vinculado ao dono", () => {
  it("tom global antigo sem dono é descartado, não vaza para outra música", () => {
    expect(parseManualSongKeyByOwner({ root: 7, mode: "maior" })).toEqual({});
  });
  it("cada projeto/música guarda o seu", () => {
    let map = withManualSongKey({}, "projeto:a", { root: 7, mode: "maior" });
    map = withManualSongKey(map, "musica:b", { root: 9, mode: "menor" });
    expect(map["projeto:a"]).toEqual({ root: 7, mode: "maior" });
    expect(map["musica:b"]).toEqual({ root: 9, mode: "menor" });
    map = withManualSongKey(map, "projeto:a", null);
    expect(map["projeto:a"]).toBeUndefined();
    expect(
      parseManualSongKeyByOwner({ byOwner: { x: { root: 99, mode: "maior" }, y: { root: 0, mode: "menor" } } })
    ).toEqual({ y: { root: 0, mode: "menor" } });
  });
});
