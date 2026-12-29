import {
  currentSectionId,
  sectionRanges,
  sectionVisual,
} from "./sectionVisual";

describe("sectionVisual", () => {
  it("sigla e cor por tipo de parte", () => {
    expect(sectionVisual("Intro").sigla).toBe("I");
    expect(sectionVisual("Verso 2").sigla).toBe("V");
    expect(sectionVisual("Pré-Refrão").sigla).toBe("PR");
    expect(sectionVisual("Refrão").sigla).toBe("R");
    expect(sectionVisual("Ponte").sigla).toBe("P");
    expect(sectionVisual("Final").sigla).toBe("F");
    expect(sectionVisual("Intro").color).not.toBe(sectionVisual("Refrão").color);
  });

  it("nome livre ganha sigla das iniciais", () => {
    expect(sectionVisual("Parte nova").sigla).toBe("PN");
  });
});

describe("sectionRanges", () => {
  const markers = [
    { id: "r", name: "Refrão", time: 60 },
    { id: "i", name: "Intro", time: 0 },
    { id: "v", name: "Verso", time: 20, end: 45 },
  ];

  it("ordena, usa fim manual e fecha na próxima parte/fim da música", () => {
    const ranges = sectionRanges(markers, 120);
    expect(ranges.map((r) => [r.id, r.start, r.end])).toEqual([
      ["i", 0, 20],
      ["v", 20, 45],
      ["r", 60, 120],
    ]);
  });

  it("sem duração não desenha nada e trecho vazio some", () => {
    expect(sectionRanges(markers, 0)).toEqual([]);
    expect(
      sectionRanges([{ id: "x", name: "Intro", time: 130 }], 120)
    ).toEqual([]);
  });

  it("parte atual pela posição", () => {
    const ranges = sectionRanges(markers, 120);
    expect(currentSectionId(ranges, 10)).toBe("i");
    expect(currentSectionId(ranges, 50)).toBeNull();
    expect(currentSectionId(ranges, 119)).toBe("r");
  });
});
