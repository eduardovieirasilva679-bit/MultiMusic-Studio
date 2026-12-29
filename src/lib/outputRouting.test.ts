import {
  isCueTrackName,
  isOutputRoute,
  outputOptions,
  routeGains,
  routeHighestChannel,
  sanitizeOutputRoutes,
} from "./outputRouting";

describe("outputOptions", () => {
  it("aparelho estéreo: principal, esquerda e direita, sem fingir mais", () => {
    expect(outputOptions(2).map((o) => o.route)).toEqual([
      "principal",
      "esquerda",
      "direita",
    ]);
    expect(outputOptions(0).map((o) => o.route)).toEqual([
      "principal",
      "esquerda",
      "direita",
    ]);
  });

  it("interface multicanal ganha canais extras até o teto", () => {
    expect(outputOptions(4).map((o) => o.route)).toContain("canal-4");
    expect(outputOptions(32).map((o) => o.route)).toContain("canal-8");
    expect(outputOptions(32).map((o) => o.route)).not.toContain("canal-9");
  });
});

describe("routeGains", () => {
  it("principal mantém L e R separados (pan intacto)", () => {
    expect(routeGains("principal", 2)).toEqual({
      left: [1, 0],
      right: [0, 1],
    });
  });

  it("direita soma só no R; esquerda só no L", () => {
    expect(routeGains("direita", 2)).toEqual({
      left: [0, 0.5],
      right: [0, 0.5],
    });
    expect(routeGains("esquerda", 2)).toEqual({
      left: [0.5, 0],
      right: [0.5, 0],
    });
  });

  it("canal extra soma só naquele canal", () => {
    const gains = routeGains("canal-4", 4);
    expect(gains.left).toEqual([0, 0, 0, 0.5]);
    expect(gains.right).toEqual([0, 0, 0, 0.5]);
    expect(routeHighestChannel("canal-4")).toBe(3);
  });
});

describe("rotas salvas e nomes de retorno", () => {
  it("valida rotas", () => {
    expect(isOutputRoute("direita")).toBe(true);
    expect(isOutputRoute("canal-3")).toBe(true);
    expect(isOutputRoute("canal-99")).toBe(false);
    expect(isOutputRoute("fone")).toBe(false);
  });

  it("sanitize descarta lixo", () => {
    expect(
      sanitizeOutputRoutes({ "click.wav": "direita", x: "nada", y: 3 })
    ).toEqual({ "click.wav": "direita" });
    expect(sanitizeOutputRoutes(null)).toEqual({});
  });

  it("click/guia são retorno; instrumento não", () => {
    expect(isCueTrackName("click")).toBe(true);
    expect(isCueTrackName("Guia vocal")).toBe(true);
    expect(isCueTrackName("bass")).toBe(false);
    expect(isCueTrackName("guitar_lead")).toBe(false);
  });
});
