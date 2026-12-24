// Conversões puras do fader/pan estilo mesa digital (testáveis sem DOM).
// O volume da faixa continua linear 0..1 no motor de áudio; o fader usa
// uma curva quadrática para dar mais resolução nos volumes baixos, como
// num fader físico (a marca de 0 dB fica no topo, sem ganho extra).

export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

/** Posição do fader (0 = embaixo, 1 = topo) a partir do volume linear. */
export function volumeToFader(volume: number): number {
  return Math.sqrt(clamp01(volume));
}

/** Volume linear a partir da posição do fader. */
export function faderToVolume(position: number): number {
  const pos = clamp01(position);
  return pos * pos;
}

/** Volume linear -> dB (0 dB no máximo, -Infinity no silêncio). */
export function volumeToDb(volume: number): number {
  const v = clamp01(volume);
  if (v <= 0) return -Infinity;
  return 20 * Math.log10(v);
}

/** Posição no fader de uma marca de escala em dB (ex.: -10). */
export function dbToFaderPosition(db: number): number {
  if (!Number.isFinite(db)) return 0;
  return volumeToFader(Math.pow(10, db / 20));
}

/** Rótulo curto de volume para o canal: "0 dB", "-6 dB", "-∞". */
export function formatDb(volume: number): string {
  const db = volumeToDb(volume);
  if (!Number.isFinite(db)) return "-∞";
  return `${Math.round(db)} dB`;
}

/** Pan -1..1 -> rótulo de mesa: "C", "L40", "R75". */
export function formatPan(pan: number): string {
  if (!Number.isFinite(pan) || Math.abs(pan) < 0.005) return "C";
  const amount = Math.round(Math.abs(Math.max(-1, Math.min(1, pan))) * 100);
  return pan < 0 ? `L${amount}` : `R${amount}`;
}

/** Ímã no centro do pan: perto de 0, encaixa em 0 (duplo toque também centra). */
export function snapPan(pan: number, threshold = 0.04): number {
  if (!Number.isFinite(pan)) return 0;
  const clamped = Math.max(-1, Math.min(1, pan));
  return Math.abs(clamped) <= threshold ? 0 : clamped;
}
