import { DEMO_MARKERS, DEMO_SECONDS, demoTrackFiles } from "./demoProject";

test("projeto de exemplo: 6 faixas leves geradas no programa", () => {
  const files = demoTrackFiles();
  expect(files.map((f) => f.name)).toEqual([
    "Click.wav",
    "Bateria.wav",
    "Baixo.wav",
    "Teclado.wav",
    "Violão.wav",
    "Melodia guia.wav",
  ]);
  for (const f of files) {
    expect(f.size).toBeGreaterThan(100000);
    expect(f.size).toBeLessThan(4000000);
  }
});

test("partes do exemplo cobrem a música inteira", () => {
  expect(DEMO_MARKERS[0].time).toBe(0);
  expect(DEMO_MARKERS[DEMO_MARKERS.length - 1].end).toBe(DEMO_SECONDS);
  expect(DEMO_MARKERS.map((m) => m.name)).toEqual([
    "Intro",
    "Verso",
    "Refrão",
    "Ponte",
    "Final",
  ]);
});
