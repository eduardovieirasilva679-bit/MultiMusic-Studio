import { READY_COVERS, projectHue, projectInitials } from "./projectCover";

describe("projectCover", () => {
  it("galeria com 18 capas prontas nomeadas", () => {
    expect(READY_COVERS.map((c) => c.id)).toEqual([
      "ondas-roxo", "ondas-azul", "ondas-dourado", "ondas-verde", "ondas-vermelho",
      "violao-quente", "violao-azul", "violao-roxo", "violao-verde", "violao-preto",
      "onda", "faders", "palco", "louvor", "acustico", "rock", "teclado", "bateria",
    ]);
    for (const c of READY_COVERS) expect(c.label.length).toBeGreaterThan(2);
  });
  it("iniciais e matiz estáveis pelo nome", () => {
    expect(projectInitials("A atmosfera")).toBe("AA");
    expect(projectInitials("Meu projeto")).toBe("MP");
    expect(projectHue("A atmosfera")).toBe(projectHue("A atmosfera"));
  });
});
