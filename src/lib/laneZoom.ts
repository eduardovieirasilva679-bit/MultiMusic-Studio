/**
 * Zoom das pistas da linha da música: matemática pura da janela
 * visível. Zoom horizontal (tempo) amplia a largura da pista e a área
 * rola para o lado; zoom vertical muda a altura das pistas (menos
 * zoom = mais faixas na tela, mais zoom = uma ou duas faixas grandes).
 */

export const LANE_ZOOM_X_LEVELS = [1, 1.5, 2.5, 4, 7, 12];
export const LANE_ZOOM_Y_LEVELS = [0.55, 0.75, 1, 1.6, 2.4, 3.4];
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
export function laneRowHeight(zoomY: number, base = 46): number {
  return Math.round(base * zoomY);
}
