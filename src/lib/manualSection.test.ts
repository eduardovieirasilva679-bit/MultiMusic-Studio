import {
  parseManualSectionsByKey,
  parseTimeInput,
  validateManualSection,
  withManualSections,
} from "./manualSection";

describe("parte manual", () => {
  it("lê tempos em mm:ss, segundos e vírgula", () => {
    expect(parseTimeInput("1:30")).toBe(90);
    expect(parseTimeInput("2:00")).toBe(120);
    expect(parseTimeInput("1:30,5")).toBe(90.5);
    expect(parseTimeInput("90")).toBe(90);
    expect(parseTimeInput("90,5")).toBe(90.5);
    expect(parseTimeInput("abc")).toBeNull();
    expect(parseTimeInput("1:75")).toBeNull();
    expect(parseTimeInput("")).toBeNull();
  });

  it("valida nome, ordem, duração e sobreposição", () => {
    const existing = [{ id: "a", name: "Verso", time: 30, end: 60 }];
    expect(validateManualSection("Refrão", 90, 120, 180, existing)).toBeNull();
    expect(validateManualSection("", 90, 120, 180, existing)).toMatch(/nome/);
    expect(validateManualSection("Refrão", 120, 90, 180, existing)).toMatch(/depois do início/);
    expect(validateManualSection("Refrão", 90, 200, 180, existing)).toMatch(/duração/);
    expect(validateManualSection("Refrão", 45, 75, 180, existing)).toMatch(/Sobrepõe/);
    expect(validateManualSection("Refrão", null, 120, 180, existing)).toMatch(/início/);
    // Editar a própria parte não sobrepõe consigo mesma.
    expect(validateManualSection("Verso", 30, 60, 180, existing, "a")).toBeNull();
  });
});

describe("partes manuais por conjunto (mapa, não slot único)", () => {
  it("guardar a música B não apaga as partes da música A", () => {
    let map = withManualSections({}, "a|b", [
      { id: "1", name: "Verso", time: 10, end: 20, manual: true },
    ]);
    map = withManualSections(map, "c|d", [
      { id: "2", name: "Refrão", time: 30, end: 40, manual: true },
    ]);
    expect(map["a|b"]).toHaveLength(1);
    expect(map["c|d"]).toHaveLength(1);
    // Limpar uma chave não toca na outra.
    map = withManualSections(map, "a|b", []);
    expect(map["a|b"]).toBeUndefined();
    expect(map["c|d"]).toHaveLength(1);
  });
  it("migra o slot antigo e sanitiza tempos", () => {
    const map = parseManualSectionsByKey({
      key: "a|b",
      markers: [
        { id: "1", name: "Verso", time: 10, end: 20, manual: true },
        { id: "2", name: "Lixo", time: "x" },
      ],
    });
    expect(map["a|b"]).toHaveLength(1);
    expect(parseManualSectionsByKey(null)).toEqual({});
    expect(
      parseManualSectionsByKey({ byKey: { k: [{ id: "1", name: "V", time: -1, end: 5 }] } })["k"][0].time
    ).toBe(0);
  });
});
