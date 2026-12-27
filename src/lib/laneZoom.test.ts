import {
  clampZoomIndex,
  followPlayheadScrollLeft,
  laneRowHeight,
  LANE_ZOOM_X_LEVELS,
  visibleTimeWindow,
} from "./laneZoom";

describe("zoom das pistas", () => {
  it("limita o índice de zoom aos níveis", () => {
    expect(clampZoomIndex(-3, LANE_ZOOM_X_LEVELS)).toBe(0);
    expect(clampZoomIndex(99, LANE_ZOOM_X_LEVELS)).toBe(LANE_ZOOM_X_LEVELS.length - 1);
    expect(clampZoomIndex(2, LANE_ZOOM_X_LEVELS)).toBe(2);
  });

  it("janela visível: sem zoom mostra a música inteira; com zoom, um trecho", () => {
    // Pista de 400px, nome de 100px, viewport de 500px, música de 60s.
    expect(visibleTimeWindow(0, 500, 400, 100, 60)).toEqual({ start: 0, end: 60 });
    // Zoom 4x: pista de 1600px rolada 700px.
    const win = visibleTimeWindow(700, 500, 1600, 100, 60);
    expect(win.start).toBeCloseTo(22.5, 5);
    expect(win.end).toBeCloseTo(41.25, 5);
  });

  it("segue o playhead só quando ele sai da área visível", () => {
    // Sem zoom (pista cabe): nunca rola.
    expect(followPlayheadScrollLeft(0.9, 0, 500, 400, 100)).toBeNull();
    // Playhead visível: não mexe (não briga com o arrasto manual).
    expect(followPlayheadScrollLeft(0.2, 0, 500, 1600, 100)).toBeNull();
    // Playhead saiu pela direita: rola recolocando a 30%.
    const next = followPlayheadScrollLeft(0.5, 0, 500, 1600, 100);
    expect(next).toBeCloseTo(100 + 800 - 150, 5);
    // No fim, não passa do máximo.
    const end = followPlayheadScrollLeft(1, 0, 500, 1600, 100);
    expect(end).toBe(100 + 1600 - 500);
  });

  it("altura da pista acompanha o zoom vertical", () => {
    expect(laneRowHeight(1)).toBe(46);
    expect(laneRowHeight(0.55)).toBe(25);
    expect(laneRowHeight(3.4)).toBe(156);
  });
});
