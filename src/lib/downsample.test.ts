import {
  downsampleChannels,
  HEAVY_TRACK_BYTES,
  shouldDownsample,
} from "./downsample";

describe("projetos pesados: metade da taxa, metade da memória", () => {
  it("8 faixas estéreo de 8 min a 48 kHz: cada uma é pesada e cai pela metade", () => {
    const frames = 480 * 48000;
    const bytes = frames * 2 * 4;
    expect(bytes).toBeGreaterThan(HEAVY_TRACK_BYTES);
    expect(shouldDownsample(frames, 2, 48000)).toBe(true);
    // 8 faixas: ~1,47 GB -> ~0,74 GB decodificados.
    expect((bytes * 8) / 1e9).toBeCloseTo(1.47, 2);
    expect((bytes * 8) / 2 / 1e9).toBeCloseTo(0.74, 2);
  });

  it("faixa normal nunca é reduzida", () => {
    expect(shouldDownsample(240 * 44100, 2, 44100)).toBe(false);
    expect(shouldDownsample(480 * 48000, 2, 22050)).toBe(false);
  });

  it("decima por 2 com média de pares, preservando duração e nível", () => {
    const ch = new Float32Array([1, 1, -1, -1, 0.5, 0.5]);
    const { channels, frames } = downsampleChannels([ch]);
    expect(frames).toBe(3);
    expect(Array.from(channels[0])).toEqual([1, -1, 0.5]);
  });
});
