import {
  READY_COVERS,
  projectHue,
  projectInitials,
  resolveReadyCoverId,
} from "./projectCover";

describe("projectCover", () => {
  it("galeria com 11 capas prontas nomeadas", () => {
    expect(READY_COVERS.map((c) => c.id)).toEqual([
      "ondas-roxo", "ondas-azul", "ondas-dourado", "ondas-verde", "ondas-vermelho",
      "violao-azul", "violao-verde",
      "onda", "palco", "louvor", "rock",
    ]);
    for (const c of READY_COVERS) expect(c.label.length).toBeGreaterThan(2);
  });
  it("capa removida cai para a mais parecida, sem quebrar", () => {
    expect(resolveReadyCoverId("violao-quente")).toBe("violao-azul");
    expect(resolveReadyCoverId("violao-roxo")).toBe("ondas-roxo");
    expect(resolveReadyCoverId("violao-preto")).toBe("violao-azul");
    expect(resolveReadyCoverId("faders")).toBe("onda");
    expect(resolveReadyCoverId("acustico")).toBe("violao-azul");
    expect(resolveReadyCoverId("teclado")).toBe("palco");
    expect(resolveReadyCoverId("bateria")).toBe("rock");
    expect(resolveReadyCoverId("ondas-verde")).toBe("ondas-verde");
  });
  it("iniciais e matiz estáveis pelo nome", () => {
    expect(projectInitials("A atmosfera")).toBe("AA");
    expect(projectInitials("Meu projeto")).toBe("MP");
    expect(projectHue("A atmosfera")).toBe(projectHue("A atmosfera"));
  });
});
