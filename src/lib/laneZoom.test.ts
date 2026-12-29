import {
  followScrollLeft,
  playheadScreenX,
  clampZoomIndex,
  followPlayheadScrollLeft,
  laneRowHeight,
  rulerStepSeconds,
  LANE_ZOOM_X_LEVELS,
  visibleTimeWindow,
  dragSeekTime,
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
    expect(laneRowHeight(1)).toBe(36);
    expect(laneRowHeight(0.7)).toBe(25);
    expect(laneRowHeight(3.4)).toBe(122);
  });
});

import {
  anchoredScrollLeft,
  anchoredScrollTop,
  clampZoomValue,
  pinchAxis,
  pinchZoomValue,
  stepZoomLevel,
  LANE_ZOOM_Y_LEVELS,
} from "./laneZoom";

describe("pinça com dois dedos", () => {
  it("afastar os dedos aumenta o zoom e aproximar diminui, com limites", () => {
    expect(pinchZoomValue(1, 100, 200, LANE_ZOOM_X_LEVELS)).toBeCloseTo(2, 5);
    expect(pinchZoomValue(4, 200, 100, LANE_ZOOM_X_LEVELS)).toBeCloseTo(2, 5);
    expect(pinchZoomValue(1, 50, 5000, LANE_ZOOM_X_LEVELS)).toBe(12);
    expect(pinchZoomValue(12, 500, 10, LANE_ZOOM_X_LEVELS)).toBe(1);
    expect(clampZoomValue(0.2, LANE_ZOOM_Y_LEVELS)).toBe(0.7);
    expect(clampZoomValue(99, LANE_ZOOM_Y_LEVELS)).toBe(3.4);
  });

  it("botões −/+ andam para o próximo nível a partir do valor da pinça", () => {
    expect(stepZoomLevel(2, LANE_ZOOM_X_LEVELS, 1)).toBe(2.5);
    expect(stepZoomLevel(2, LANE_ZOOM_X_LEVELS, -1)).toBe(1.5);
    expect(stepZoomLevel(12, LANE_ZOOM_X_LEVELS, 1)).toBe(12);
    expect(stepZoomLevel(1, LANE_ZOOM_X_LEVELS, -1)).toBe(1);
  });

  it("eixo pela direção dominante: horizontal é tempo, vertical é faixas", () => {
    expect(pinchAxis(80, 10, 160, 14)).toBe("x");
    expect(pinchAxis(10, 80, 14, 170)).toBe("y");
    expect(pinchAxis(80, 80, 86, 84)).toBeNull(); // gesto pequeno: ainda não decide
    expect(pinchAxis(160, 20, 60, 24)).toBe("x"); // fechar a pinça também é tempo
  });

  it("zoom ancorado: o instante sob o meio da pinça não pula", () => {
    // Pista base 300px, nome 100px, sem rolagem, pinça no meio (250px).
    // Sob o meio está (250-100)/300 = 50% da música.
    const next = anchoredScrollLeft({
      startScrollLeft: 0,
      startAnchorX: 250,
      currentAnchorX: 250,
      nameWidth: 100,
      baseWidth: 300,
      startZoom: 1,
      newZoom: 4,
      maxScrollLeft: 100 + 1200 - 400,
    });
    // Com zoom 4x, 50% fica em 100 + 600 = 700; rolagem = 700 - 250.
    expect(next).toBeCloseTo(450, 5);
    // Meio da pinça andando junto desloca a rolagem na mesma medida.
    const moved = anchoredScrollLeft({
      startScrollLeft: 0,
      startAnchorX: 250,
      currentAnchorX: 300,
      nameWidth: 100,
      baseWidth: 300,
      startZoom: 1,
      newZoom: 4,
      maxScrollLeft: 900,
    });
    expect(moved).toBeCloseTo(400, 5);
    // Nunca passa dos limites.
    expect(
      anchoredScrollLeft({
        startScrollLeft: 0, startAnchorX: 390, currentAnchorX: 390,
        nameWidth: 100, baseWidth: 300, startZoom: 1, newZoom: 12, maxScrollLeft: 3300,
      })
    ).toBeLessThanOrEqual(3300);
  });

  it("altura das faixas ancorada no meio da pinça vertical", () => {
    const next = anchoredScrollTop({
      startScrollTop: 100,
      startAnchorY: 150,
      currentAnchorY: 150,
      startRowHeight: 46,
      newRowHeight: 92,
      maxScrollTop: 1000,
    });
    expect(next).toBeCloseTo(350, 5);
  });
});

describe("linha estilo CapCut começando no canto esquerdo", () => {
  // Pista de 4000px numa tela de 400px (música longa com zoom).
  it("início no canto: sem rolagem e linha no canto esquerdo", () => {
    expect(followScrollLeft(0, 100, 4000, 400)).toBe(0);
    expect(playheadScreenX(0, 100, 4000, 400)).toBe(0);
    // 2,5s = 100px: linha ainda andando da esquerda para o meio.
    expect(followScrollLeft(2.5, 100, 4000, 400)).toBe(0);
    expect(playheadScreenX(2.5, 100, 4000, 400)).toBe(100);
  });
  it("meio: linha fixa no centro e a música desliza", () => {
    expect(followScrollLeft(50, 100, 4000, 400)).toBe(1800);
    expect(playheadScreenX(50, 100, 4000, 400)).toBe(200);
    expect(playheadScreenX(60, 100, 4000, 400)).toBe(200);
  });
  it("fim: linha anda do centro até o canto direito, sem vazio", () => {
    expect(followScrollLeft(100, 100, 4000, 400)).toBe(3600);
    expect(playheadScreenX(100, 100, 4000, 400)).toBe(400);
    expect(playheadScreenX(97.5, 100, 4000, 400)).toBe(300);
    expect(followScrollLeft(999, 100, 4000, 400)).toBe(3600);
  });
  it("música que cabe inteira na tela não rola", () => {
    expect(followScrollLeft(50, 100, 380, 400)).toBe(0);
    expect(playheadScreenX(0, 100, 380, 400)).toBe(0);
    expect(playheadScreenX(50, 100, 380, 400)).toBe(190);
    expect(playheadScreenX(100, 100, 380, 400)).toBe(380);
  });
  it("régua escolhe passo legível pelo zoom", () => {
    expect(rulerStepSeconds(50)).toBe(2); // 8s em 400px
    expect(rulerStepSeconds(600)).toBe(0.5);
    expect(rulerStepSeconds(2)).toBe(60); // música longa sem zoom
    expect(rulerStepSeconds(0)).toBe(10);
  });
  it("arrastar a linha: direita vai para frente, esquerda volta", () => {
    // Música longa (433s) em zoom 1x: 380px -> ~0,88px/s.
    const px = 380 / 433;
    expect(dragSeekTime(100, 88, px, 433)).toBeCloseTo(200.2, 0);
    expect(dragSeekTime(100, -44, px, 433)).toBeCloseTo(49.9, 0);
    expect(dragSeekTime(10, -1000, px, 433)).toBe(0);
    expect(dragSeekTime(400, 1000, px, 433)).toBe(433);
    expect(dragSeekTime(50, 0, px, 433)).toBe(50);
  });
});
