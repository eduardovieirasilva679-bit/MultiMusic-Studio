import { sanitizeProjectSnapshot } from "./projectSnapshot";

describe("sanitizar snapshot ao aplicar", () => {
  it("limita BPM/compasso/tom/pad/marcadores/repetição/rotas adulterados", () => {
    const snap = sanitizeProjectSnapshot({
      name: "Música",
      coverUrl: "javascript:alert(1)",
      masterVolume: 999,
      markers: [
        { id: "a", name: "Verso", time: -5, end: 30, manual: true },
        { id: "a", name: "Duplicada", time: 40, end: 50 },
        { id: "b", name: "Refrão", time: 1e9, end: 1e9 + 10 },
        { name: "Sem tempo", time: "x" },
      ],
      repeatEnabled: true,
      repeatFinish: "stop",
      repeatBlocks: [
        {
          id: "bloco-1",
          areaMode: "manual",
          manualStart: "999999",
          manualEnd: "-3",
          totalPasses: "99",
          passes: [],
        },
      ],
      outputRoutes: { click: "direita", baixo: "canal-99", voz: "inventada" },
      pad: { enabled: true, volume: 99, pan: 5, manualRoot: 7, manualMode: "menor" },
      tempo: {
        originalBpm: 99999,
        targetBpm: 1,
        semitones: 40,
        beatsPerBar: 0,
        subdivision: 99,
        clickEnabled: true,
        clickVolume: 5,
      },
      tracks: [
        {
          name: "Click",
          volume: 999,
          pan: -9,
          mute: true,
          color: "vermelho",
          clip: { offset: 1e9, trimStart: 0, trimEnd: 60, stretch: 99, repeatUntil: 1e9 },
        },
      ],
    });
    expect(snap).not.toBeNull();
    expect(snap!.coverUrl).toBeNull();
    expect(snap!.masterVolume).toBeLessThanOrEqual(5.63);
    expect(snap!.markers.map((m) => m.id)).toEqual(["a", "b"]);
    expect(snap!.markers[0].time).toBe(0);
    expect(snap!.markers[1].time).toBeLessThanOrEqual(4 * 60 * 60);
    expect(snap!.repeatBlocks[0].manualStart).toBe(String(4 * 60 * 60));
    expect(snap!.repeatBlocks[0].manualEnd).toBe("0");
    expect(snap!.outputRoutes).toEqual({ click: "direita" });
    // PAD nunca volta tocando ao abrir.
    expect(snap!.pad.enabled).toBe(false);
    expect(snap!.pad.volume).toBeLessThanOrEqual(5.63);
    expect(snap!.tempo.originalBpm).toBe(300);
    expect(snap!.tempo.targetBpm).toBe(30);
    expect(snap!.tempo.semitones).toBe(12);
    expect(snap!.tempo.beatsPerBar).toBe(1);
    expect(snap!.tempo.subdivision).toBe(4);
    expect(snap!.tempo.clickVolume).toBe(1);
    expect(snap!.tracks[0].pan).toBe(-1);
    expect(snap!.tracks[0].color).toBeNull();
    expect(snap!.tracks[0].clip.offset).toBeLessThanOrEqual(4 * 60 * 60);
    expect(snap!.tracks[0].clip.repeatUntil).toBeLessThanOrEqual(4 * 60 * 60);
    expect(snap!.tracks[0].clip.stretch).toBe(4);
  });

  it("snapshot ilegível devolve null e faixa sem corte sinaliza trimEnd 0", () => {
    expect(sanitizeProjectSnapshot(null)).toBeNull();
    expect(sanitizeProjectSnapshot("lixo")).toBeNull();
    const snap = sanitizeProjectSnapshot({
      tracks: [{ name: "Baixo" }],
    });
    expect(snap!.tracks[0].clip.trimEnd).toBe(0);
    expect(snap!.tempo.originalBpm).toBe(120);
  });
});
