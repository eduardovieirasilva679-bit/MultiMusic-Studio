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

/** Decima por 2 com média de pares (anti-alias simples). */
export function downsampleChannels(channels: Float32Array[]): {
  channels: Float32Array[];
  frames: number;
} {
  const out = channels.map((ch) => {
    const frames = Math.ceil(ch.length / 2);
    const result = new Float32Array(frames);
    for (let i = 0; i < frames; i++) {
      const a = ch[i * 2];
      const b = i * 2 + 1 < ch.length ? ch[i * 2 + 1] : a;
      result[i] = (a + b) / 2;
    }
    return result;
  });
  return { channels: out, frames: out[0]?.length ?? 0 };
}
