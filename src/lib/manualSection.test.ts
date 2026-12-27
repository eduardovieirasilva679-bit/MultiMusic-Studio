import { parseTimeInput, validateManualSection } from "./manualSection";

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
