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
  // NaN vira silêncio; +Infinity encosta no teto (+15 dB), não zera.
  if (Number.isNaN(value)) return 0;
  return Math.max(0, Math.min(MAX_VOLUME, value));
}

export function clamp01(value: number): number {
  if (Number.isNaN(value)) return 0;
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
  if (Number.isNaN(db)) return 0;
  if (db === Infinity) return 1;
  if (db === -Infinity) return 0;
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
  if (Number.isNaN(pan) || Math.abs(pan) < 0.005) return "C";
  const amount = Math.round(Math.abs(Math.max(-1, Math.min(1, pan))) * 100);
  return pan < 0 ? `L${amount}` : `R${amount}`;
}

/**
 * Matriz cruzada do pan: cada canal de entrada é direcionado para
 * os dois lados, como num pan de mesa — não é só balance.
 *
 * A versão anterior (splitter -> ganho L / ganho R -> merger) era
 * balance: só atenuava cada lado. Numa faixa estéreo com conteúdo
 * só no canal esquerdo (stem mono gravado em arquivo estéreo, caso
 * comum), girar o pan para a direita zerava o esquerdo e o direito
 * estava vazio: o som sumia ("quando mudo o pan pro lado direito
 * ele some", medido: RMS 0,354 no centro -> 0 em R100).
 *
 * Aqui o conteúdo ATRAVESSA: pan >= 0 mantém o canal direito e
 * move o esquerdo para a direita (R100: L+R somados só na direita);
 * pan <= 0 é o espelho. Centro é identidade (estéreo intacto),
 * a soma mono L+R fica constante em qualquer posição (não vira
 * volume no alto-falante) e nenhum conteúdo some em nenhum extremo.
 * Faixa mono entra duplicada com inputScale 0,707, para o centro
 * ficar igual ao de antes e o extremo somar 1,414 de um lado só.
 */
export function panMatrix(
  pan: number,
  channels = 2
): {
  inputScale: number;
  leftToLeft: number;
  leftToRight: number;
  rightToLeft: number;
  rightToRight: number;
} {
  const clamped = Number.isNaN(pan)
    ? 0
    : Math.max(-1, Math.min(1, pan));
  const inputScale = channels <= 1 ? Math.SQRT1_2 : 1;
  if (clamped >= 0) {
    return {
      inputScale,
      leftToLeft: 1 - clamped,
      leftToRight: clamped,
      rightToLeft: 0,
      rightToRight: 1,
    };
  }
  return {
    inputScale,
    leftToLeft: 1,
    leftToRight: 0,
    rightToLeft: -clamped,
    rightToRight: 1 + clamped,
  };
}

/**
 * Quanto do caminho cruzado do pan passa pelo atraso curto anti-
 * cancelamento (0 = direto, 1 = atrasado). O atraso de 0,5 ms somado
 * ao caminho direto cria filtro pente (entalhes em 1/3/5 kHz) —
 * coloração/ruído audível com pan moderado. Ele só é necessário nos
 * extremos, onde L+R somam de um lado só e conteúdo antifase
 * cancelaria; abaixo de 70% o cruzado vai direto, sem pente.
 */
export function panCrossDelayMix(pan: number): number {
  const a = Math.abs(Number.isNaN(pan) ? 0 : Math.max(-1, Math.min(1, pan)));
  if (a <= 0.7) return 0;
  if (a >= 1) return 1;
  const t = (a - 0.7) / 0.3;
  return t * t * (3 - 2 * t);
}

/** Ímã no centro do pan: perto de 0, encaixa em 0 (duplo toque também centra). */
export function snapPan(pan: number, threshold = 0.04): number {
  if (Number.isNaN(pan)) return 0;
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
  if (Number.isNaN(raw)) return null;
  // Número gigante digitado (Infinity) encosta no limite, com aviso.
  const db = Math.max(MIN_DB, Math.min(MAX_GAIN_DB, raw));
  return {
    db,
    volume: db <= MIN_DB ? 0 : Math.pow(10, db / 20),
    clamped: db !== raw,
  };
}
