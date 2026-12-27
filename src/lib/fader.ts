// Conversões puras do fader/pan estilo mesa digital (testáveis sem DOM).
// O volume da faixa é linear no motor de áudio (1 = 0 dB) e o fader
// sobe até +15 dB de ganho por canal/master, a pedido do usuário
// ("mesmo que clip o som"): sem limitador segurando o volume, só
// indicador visual de clip. Curva quadrática para dar mais resolução
// nos volumes baixos, como num fader físico. Valores salvos antigos
// (0..1) continuam válidos: 1 continua sendo 0 dB.

/** Ganho máximo do fader, em dB acima de 0. */
export const MAX_GAIN_DB = 15;
/** Volume linear correspondente a +15 dB (~5,62x). */
export const MAX_VOLUME = Math.pow(10, MAX_GAIN_DB / 20);

export function clampVolume(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(MAX_VOLUME, value));
}

export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

/** Posição do fader (0 = embaixo, 1 = topo) a partir do volume linear. */
export function volumeToFader(volume: number): number {
  return Math.sqrt(clampVolume(volume) / MAX_VOLUME);
}

/** Volume linear a partir da posição do fader. */
export function faderToVolume(position: number): number {
  const pos = clamp01(position);
  return pos * pos * MAX_VOLUME;
}

/** Volume linear -> dB (0 dB no máximo, -Infinity no silêncio). */
export function volumeToDb(volume: number): number {
  const v = clampVolume(volume);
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

/**
 * Ganhos L/R do pan (lei de volume percebido constante).
 *
 * O StereoPannerNode mantém a potência total, mas a soma mono
 * (alto-falante do celular, caixa mono) cai 3 dB nos extremos —
 * no aparelho isso soa como "o pan está funcionando como volume".
 * Aqui a soma L+R fica constante em qualquer posição: centro
 * estéreo 1/1, extremo 2/0; mono centro 0,707/0,707 (igual ao
 * centro de antes, sem pulo de nível) e extremo 1,414/0. O lado
 * para onde o pan aponta ganha, o outro perde, e o volume
 * percebido não muda ao girar o pan.
 */
export function panGains(
  pan: number,
  channels = 2
): { left: number; right: number } {
  const clamped = Number.isFinite(pan)
    ? Math.max(-1, Math.min(1, pan))
    : 0;
  const theta = ((clamped + 1) * Math.PI) / 4;
  const cos = Math.cos(theta);
  const sin = Math.sin(theta);
  // Compensação da soma mono: sem ela, L+R cairia nos extremos.
  const compensation = Math.SQRT2 / (cos + sin);
  const scale = channels <= 1 ? Math.SQRT1_2 : 1;
  return {
    left: Math.SQRT2 * cos * compensation * scale,
    right: Math.SQRT2 * sin * compensation * scale,
  };
}

/** Ímã no centro do pan: perto de 0, encaixa em 0 (duplo toque também centra). */
export function snapPan(pan: number, threshold = 0.04): number {
  if (!Number.isFinite(pan)) return 0;
  const clamped = Math.max(-1, Math.min(1, pan));
  return Math.abs(clamped) <= threshold ? 0 : clamped;
}

/** Mostrador digital do canal, estilo mesa: "-9,7 dB", "0,0 dB", "-∞ dB". */
export function formatDbDisplay(volume: number): string {
  const db = volumeToDb(volume);
  if (!Number.isFinite(db)) return "-∞ dB";
  const text = db.toFixed(1).replace(".", ",").replace("-0,0", "0,0");
  return `${text} dB`;
}

/** Menor dB digitável no mostrador (fundo da escala do fader). */
export const MIN_DB = -60;

/**
 * Lê o dB digitado no mostrador: "-9,7", "+15", "0", "-9.7 dB".
 * Fora da faixa (-60 a +15) ajusta ao limite e avisa via `clamped`.
 * Texto inválido retorna null (o valor anterior fica).
 */
export function parseDbInput(
  text: string
): { db: number; volume: number; clamped: boolean } | null {
  const cleaned = text
    .trim()
    .toLowerCase()
    .replace(/\s*db\s*$/, "")
    .replace(",", ".")
    .replace(/^\+/, "");
  if (!/^-?\d+(\.\d+)?$/.test(cleaned)) return null;
  const raw = Number(cleaned);
  if (!Number.isFinite(raw)) return null;
  const db = Math.max(MIN_DB, Math.min(MAX_GAIN_DB, raw));
  return {
    db,
    volume: db <= MIN_DB ? 0 : Math.pow(10, db / 20),
    clamped: db !== raw,
  };
}
