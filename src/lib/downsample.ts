/**
 * Projetos pesados: faixa muito grande é guardada com metade da taxa
 * de amostragem (ex.: 48 kHz -> 24 kHz), cortando a memória
 * decodificada pela metade para o celular aguentar projetos como o
 * de 8 faixas estéreo de 8 minutos (~1,5 GB -> ~0,75 GB). Perda
 * honesta: some o brilho acima de ~12 kHz nessas faixas; faixas
 * normais nunca são reduzidas.
 */

/** Acima disto (por faixa decodificada), vale reduzir a taxa. */
export const HEAVY_TRACK_BYTES = 160 * 1024 * 1024;

export function shouldDownsample(
  frames: number,
  channels: number,
  sampleRate: number
): boolean {
  if (sampleRate < 44100) return false;
  return frames * channels * 4 > HEAVY_TRACK_BYTES;
}

/**
 * Decima por 2 com filtro FIR passa-baixas de verdade (sinc janelado
 * Blackman, 63 coeficientes, corte em 0,45 da nova taxa): preserva o
 * brilho até ~10,5 kHz (a 24 kHz) e suprime o alias que a antiga
 * média de pares deixava passar (18 kHz voltava como 6 kHz audível e
 * 8 kHz perdia 2,5 dB — medido em 2026-12-27).
 */
export function downsampleChannels(channels: Float32Array[]): {
  channels: Float32Array[];
  frames: number;
} {
  const TAPS = 63;
  const HALF = (TAPS - 1) / 2;
  const cutoff = 0.225; // fração da taxa original (0,45 da nova)
  const kernel = new Float64Array(TAPS);
  let kernelSum = 0;
  for (let i = 0; i < TAPS; i++) {
    const x = i - HALF;
    const sinc =
      x === 0
        ? 2 * cutoff
        : Math.sin(2 * Math.PI * cutoff * x) / (Math.PI * x);
    const blackman =
      0.42 -
      0.5 * Math.cos((2 * Math.PI * i) / (TAPS - 1)) +
      0.08 * Math.cos((4 * Math.PI * i) / (TAPS - 1));
    kernel[i] = sinc * blackman;
    kernelSum += kernel[i];
  }
  for (let i = 0; i < TAPS; i++) kernel[i] /= kernelSum;
  const out = channels.map((ch) => {
    const frames = Math.ceil(ch.length / 2);
    const result = new Float32Array(frames);
    for (let n = 0; n < frames; n++) {
      const center = n * 2;
      let acc = 0;
      for (let i = 0; i < TAPS; i++) {
        const idx = center + i - HALF;
        if (idx >= 0 && idx < ch.length) acc += ch[idx] * kernel[i];
      }
      result[n] = acc;
    }
    return result;
  });
  return { channels: out, frames: out[0]?.length ?? 0 };
}
