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

  it("decima por 2 com filtro FIR: preserva 8 kHz e suprime alias de 18 kHz", () => {
    const sr = 48000;
    const n = sr;
    const ch = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      ch[i] =
        0.5 * Math.sin((2 * Math.PI * 8000 * i) / sr) +
        0.5 * Math.sin((2 * Math.PI * 18000 * i) / sr);
    }
    const { channels, frames } = downsampleChannels([ch]);
    expect(frames).toBe(n / 2);
    const band = (x: Float32Array, rate: number, f: number) => {
      const w = (2 * Math.PI * f) / rate;
      const coef = 2 * Math.cos(w);
      let s1 = 0;
      let s2 = 0;
      for (let i = 4096; i < x.length - 4096; i++) {
        const s0 = x[i] + coef * s1 - s2;
        s2 = s1;
        s1 = s0;
      }
      return (Math.sqrt(s1 * s1 + s2 * s2 - coef * s1 * s2) / (x.length - 8192)) * 2;
    };
    // 8 kHz quase intacto (média de pares perdia ~25%).
    expect(band(channels[0], 24000, 8000)).toBeGreaterThan(0.45);
    // 18 kHz não volta como alias de 6 kHz (média de pares: ~0,18).
    expect(band(channels[0], 24000, 6000)).toBeLessThan(0.02);
  });

  it("preserva duração e nível de sinal constante", () => {
    const ch = new Float32Array(1000).fill(0.5);
    const { channels, frames } = downsampleChannels([ch]);
    expect(frames).toBe(500);
    expect(channels[0][250]).toBeCloseTo(0.5, 3);
  });
});
