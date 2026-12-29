/**
 * Zoom das pistas das pistas: matemática pura da janela
 * visível. Zoom horizontal (tempo) amplia a largura da pista e a área
 * rola para o lado; zoom vertical muda a altura das pistas (menos
 * zoom = mais faixas na tela, mais zoom = uma ou duas faixas grandes).
 */

export const LANE_ZOOM_X_LEVELS = [1, 1.5, 2.5, 4, 7, 12];
export const LANE_ZOOM_Y_LEVELS = [0.7, 0.85, 1, 1.6, 2.4, 3.4];
export const LANE_ZOOM_X_DEFAULT = 0; // índice de 1x
export const LANE_ZOOM_Y_DEFAULT = 2; // índice de 1x

export function clampZoomIndex(index: number, levels: number[]): number {
  if (!Number.isFinite(index)) return 0;
  return Math.max(0, Math.min(levels.length - 1, Math.round(index)));
}

/** Janela de tempo visível na pista com zoom, em segundos. */
export function visibleTimeWindow(
  scrollLeft: number,
  viewportWidth: number,
  laneWidth: number,
  nameWidth: number,
  duration: number
): { start: number; end: number } {
  if (duration <= 0 || laneWidth <= 0) return { start: 0, end: Math.max(0, duration) };
  const start = Math.max(0, ((scrollLeft - nameWidth) / laneWidth) * duration);
  const end = Math.min(
    duration,
    ((scrollLeft + viewportWidth - nameWidth) / laneWidth) * duration
  );
  return { start, end: Math.max(start, end) };
}

/**
 * Rolagem para seguir o playhead durante o play: só mexe quando o
 * playhead sai da área visível (com margem), recolocando-o a 30% da
 * largura. Retorna null quando não precisa rolar — assim o arrasto
 * manual da pessoa não briga com a rolagem automática.
 */
export function followPlayheadScrollLeft(
  progress: number,
  scrollLeft: number,
  viewportWidth: number,
  laneWidth: number,
  nameWidth: number
): number | null {
  if (laneWidth <= viewportWidth) return null;
  const x = nameWidth + Math.max(0, Math.min(1, progress)) * laneWidth;
  const margin = viewportWidth * 0.08;
  if (x >= scrollLeft + margin && x <= scrollLeft + viewportWidth - margin) {
    return null;
  }
  const maxScroll = nameWidth + laneWidth - viewportWidth;
  return Math.max(0, Math.min(maxScroll, x - viewportWidth * 0.3));
}

/** Altura de cada pista conforme o zoom vertical. */
export function laneRowHeight(zoomY: number, base = 36): number {
  return Math.round(base * zoomY);
}

/** Limita um valor contínuo de zoom à faixa dos níveis (pinça suave). */
export function clampZoomValue(value: number, levels: number[]): number {
  if (!Number.isFinite(value)) return levels[0];
  return Math.max(levels[0], Math.min(levels[levels.length - 1], value));
}

/** Próximo nível dos botões −/+ a partir de um valor contínuo da pinça. */
export function stepZoomLevel(value: number, levels: number[], direction: 1 | -1): number {
  const eps = 1e-6;
  if (direction > 0) {
    return levels.find((level) => level > value + eps) ?? levels[levels.length - 1];
  }
  const below = levels.filter((level) => level < value - eps);
  return below.length > 0 ? below[below.length - 1] : levels[0];
}

/**
 * Zoom da pinça: afastar os dedos aumenta, aproximar diminui, na
 * proporção da distância entre eles no eixo escolhido.
 */
export function pinchZoomValue(
  startZoom: number,
  startDistance: number,
  currentDistance: number,
  levels: number[]
): number {
  if (startDistance <= 0) return clampZoomValue(startZoom, levels);
  return clampZoomValue(startZoom * (currentDistance / startDistance), levels);
}

export type PinchAxis = "x" | "y";

/**
 * Eixo da pinça pela direção dominante do gesto: se a distância
 * horizontal entre os dedos mudou mais, é zoom do tempo; se a
 * vertical mudou mais, é altura das faixas. Retorna null enquanto o
 * gesto ainda é pequeno demais para decidir (trava o eixo depois).
 */
export function pinchAxis(
  startDx: number,
  startDy: number,
  currentDx: number,
  currentDy: number,
  threshold = 14
): PinchAxis | null {
  const changeX = Math.abs(Math.abs(currentDx) - Math.abs(startDx));
  const changeY = Math.abs(Math.abs(currentDy) - Math.abs(startDy));
  if (Math.max(changeX, changeY) < threshold) return null;
  return changeX >= changeY ? "x" : "y";
}

/**
 * Rolagem horizontal ancorada no ponto entre os dedos: o instante da
 * música que estava sob o meio da pinça continua sob ele depois do
 * zoom, para a música não pular.
 */
export function anchoredScrollLeft(params: {
  startScrollLeft: number;
  startAnchorX: number; // meio da pinça no início, relativo à área das pistas
  currentAnchorX: number; // meio da pinça agora, relativo à área das pistas
  nameWidth: number;
  baseWidth: number;
  startZoom: number;
  newZoom: number;
  maxScrollLeft: number;
}): number {
  const { startScrollLeft, startAnchorX, currentAnchorX, nameWidth, baseWidth, startZoom, newZoom, maxScrollLeft } = params;
  const startLaneWidth = Math.max(1, baseWidth * startZoom);
  const ratio = (startScrollLeft + startAnchorX - nameWidth) / startLaneWidth;
  const next = nameWidth + ratio * baseWidth * newZoom - currentAnchorX;
  return Math.max(0, Math.min(Math.max(0, maxScrollLeft), next));
}

/** Rolagem vertical ancorada no meio da pinça ao mudar a altura das faixas. */
export function anchoredScrollTop(params: {
  startScrollTop: number;
  startAnchorY: number;
  currentAnchorY: number;
  startRowHeight: number;
  newRowHeight: number;
  maxScrollTop: number;
}): number {
  const { startScrollTop, startAnchorY, currentAnchorY, startRowHeight, newRowHeight, maxScrollTop } = params;
  const scale = startRowHeight > 0 ? newRowHeight / startRowHeight : 1;
  const next = (startScrollTop + startAnchorY) * scale - currentAnchorY;
  return Math.max(0, Math.min(Math.max(0, maxScrollTop), next));
}

/**
 * Edições do projeto estilo CapCut, começando no canto esquerdo (escolha
 * do usuário em 2026-12-27: sem metade da tela vazia no início).
 * A rolagem é limitada entre 0 e (largura da pista − tela), sem
 * respiro de meia tela: no início as faixas começam no canto e a
 * linha do play anda da esquerda até o meio; passando do meio ela
 * fixa no centro e a música desliza embaixo; no trecho final ela
 * anda do centro até o canto direito. Música que cabe inteira na
 * tela não rola: a linha anda sobre ela.
 */
export function followScrollLeft(
  time: number,
  duration: number,
  laneWidth: number,
  viewportWidth: number
): number {
  if (duration <= 0 || laneWidth <= 0 || viewportWidth <= 0) return 0;
  const timePx = Math.max(0, Math.min(1, time / duration)) * laneWidth;
  const maxScroll = Math.max(0, laneWidth - viewportWidth);
  return Math.max(0, Math.min(maxScroll, timePx - viewportWidth / 2));
}

/**
 * Posição da linha do play na tela (px a partir da esquerda da área
 * das pistas) para um instante, seguindo a mesma regra da rolagem:
 * canto esquerdo no início, centro no meio, canto direito no fim.
 */
export function playheadScreenX(
  time: number,
  duration: number,
  laneWidth: number,
  viewportWidth: number
): number {
  if (duration <= 0 || laneWidth <= 0 || viewportWidth <= 0) return 0;
  const timePx = Math.max(0, Math.min(1, time / duration)) * laneWidth;
  return timePx - followScrollLeft(time, duration, laneWidth, viewportWidth);
}

/**
 * Passo da régua de tempo (segundos entre marcas) para as etiquetas
 * ficarem legíveis em qualquer zoom: o menor passo "redondo" que
 * ocupa pelo menos ~64px na tela.
 */
export function rulerStepSeconds(pxPerSecond: number): number {
  const steps = [0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600];
  if (!(pxPerSecond > 0)) return 10;
  for (const step of steps) {
    if (step * pxPerSecond >= 64) return step;
  }
  return steps[steps.length - 1];
}

/**
 * Arrastar a linha do tempo (régua/fundo das pistas): a linha do play
 * segue o dedo — arrastar para a DIREITA leva a música para FRENTE e
 * para a esquerda volta, igual à onda da música e ao toque na régua.
 * (Antes era invertido: o conteúdo seguia o dedo e a música andava
 * para o lado contrário do que a pessoa queria — relato de 2026-12-29.)
 */
export function dragSeekTime(
  startTime: number,
  dxPx: number,
  pxPerSecond: number,
  duration: number
): number {
  if (!(pxPerSecond > 0) || duration <= 0) return Math.max(0, startTime);
  return Math.max(0, Math.min(duration, startTime + dxPx / pxPerSecond));
}
