import { detectSections } from "./sectionDetection";
import type { TrackWindows } from "./sectionDetection";

const WINDOW = 0.5;

/** Faixa sintética: blocos de [duraçãoSegundos, rms]. */
function track(blocks: [number, number][]): TrackWindows {
  const rms: number[] = [];
  blocks.forEach(([seconds, level]) => {
    const count = Math.round(seconds / WINDOW);
    for (let i = 0; i < count; i++) rms.push(level);
  });
  return { duration: rms.length * WINDOW, rms };
}

describe("detectSections", () => {
  it("encontra fronteiras perto das transições de energia", () => {
    // Intro fraca 16s, trecho forte 24s, trecho fraco 24s, forte 24s.
    const tracks = [
      track([
        [16, 0.05],
        [24, 0.6],
        [24, 0.15],
        [24, 0.6],
      ]),
      track([
        [16, 0],
        [24, 0.5],
        [24, 0],
        [24, 0.5],
      ]),
    ];
    const sections = detectSections(tracks);
    expect(sections.length).toBeGreaterThanOrEqual(3);
    expect(sections[0]).toMatchObject({ name: "INTRO", time: 0 });
    const times = sections.map((s) => s.time);
    // Alguma fronteira perto de 16s e outra perto de 40s (tolerância de 4s).
    expect(times.some((t) => Math.abs(t - 16) <= 4)).toBe(true);
    expect(times.some((t) => Math.abs(t - 40) <= 4)).toBe(true);
  });

  it("música uniforme não gera dezenas de seções", () => {
    const sections = detectSections([track([[120, 0.4]]), track([[120, 0.3]])]);
    expect(sections.length).toBeLessThanOrEqual(2);
  });

  it("música curta ou sem faixas não inventa seções", () => {
    expect(detectSections([])).toEqual([]);
    expect(detectSections([track([[10, 0.5]])])).toEqual([
      { name: "SEÇÃO 1", time: 0 },
    ]);
  });

  it("respeita o máximo de seções e a distância mínima", () => {
    // Alterna energia a cada 10s por 3 minutos: muitas transições reais.
    const blocks: [number, number][] = [];
    for (let i = 0; i < 18; i++) blocks.push([10, i % 2 === 0 ? 0.1 : 0.7]);
    const sections = detectSections([track(blocks)]);
    expect(sections.length).toBeLessThanOrEqual(10);
    for (let i = 1; i < sections.length; i++) {
      expect(sections[i].time - sections[i - 1].time).toBeGreaterThanOrEqual(8);
    }
  });

  it("trecho forte repetido tende a ser rotulado como refrão", () => {
    const tracks = [
      track([
        [12, 0.05], // intro
        [20, 0.25], // verso
        [20, 0.7], // refrão
        [20, 0.25], // verso
        [20, 0.7], // refrão de novo
        [12, 0.05], // final
      ]),
    ];
    const sections = detectSections(tracks);
    const names = sections.map((s) => s.name);
    expect(names[0]).toBe("INTRO");
    expect(names).toContain("REFRÃO");
  });
});
