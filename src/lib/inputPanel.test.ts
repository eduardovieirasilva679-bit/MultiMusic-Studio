import {
  applyLatencyCompensation,
  channelIndices,
  channelOptions,
  estimateLatencyMs,
  hasExactDeviceId,
  isDeviceUnavailableError,
  withoutExactDeviceId,
  sanitizeInputPanel,
  selectChannels,
  takeNeedsProcessing,
  totalCompensationMs,
} from "./inputPanel";

describe("painel de entrada da placa de áudio", () => {
  it("sanitiza escolhas guardadas e volta ao padrão no lixo", () => {
    expect(sanitizeInputPanel(null).channel).toBe("1+2");
    const s = sanitizeInputPanel({
      deviceId: "placa-1",
      channel: "2",
      monitorInput: true,
      monitorVolume: 5,
      autoLatency: false,
      manualLatencyMs: 9999,
      cleanAudio: true,
      countInBeats: 0,
    });
    expect(s).toEqual({
      deviceId: "placa-1",
      channel: "2",
      monitorInput: true,
      monitorVolume: 1,
      autoLatency: false,
      manualLatencyMs: 500,
      cleanAudio: true,
      countInBeats: 0,
    });
    expect(sanitizeInputPanel({ channel: "9+3" }).channel).toBe("1+2");
    expect(sanitizeInputPanel({ channel: "3+5" }).channel).toBe("1+2");
  });

  it("opções crescem com os canais que a placa entrega", () => {
    expect(channelOptions(2).map((o) => o.value)).toEqual(["1", "2", "1+2"]);
    expect(channelOptions(4).map((o) => o.value)).toEqual([
      "1",
      "2",
      "1+2",
      "3",
      "3+4",
      "4",
    ]);
  });

  it("índices respeitam o que chegou, sem gravar silêncio", () => {
    expect(channelIndices("2", 2)).toEqual([1]);
    expect(channelIndices("1+2", 2)).toEqual([0, 1]);
    expect(channelIndices("3+4", 4)).toEqual([2, 3]);
    expect(channelIndices("2", 1)).toEqual([0]);
    expect(channelIndices("4", 2)).toEqual([1]);
  });

  it("seleciona só o canal 2 de uma entrada estéreo", () => {
    const left = new Float32Array([0.1, 0.1]);
    const right = new Float32Array([0.9, 0.9]);
    expect(selectChannels([left, right], "2")).toEqual([right]);
    expect(selectChannels([left, right], "1")).toEqual([left]);
    expect(selectChannels([left, right], "1+2")).toEqual([left, right]);
  });

  it("latência estimada soma o que o navegador informa", () => {
    expect(
      estimateLatencyMs({ baseLatency: 0.005, outputLatency: 0.01, trackLatency: 0.003 })
    ).toBe(18);
    expect(estimateLatencyMs({ baseLatency: 0.01 })).toBe(10);
    expect(estimateLatencyMs({})).toBeNull();
    expect(estimateLatencyMs({ baseLatency: 0, outputLatency: null })).toBeNull();
  });

  it("compensação total junta automática e ajuste fino", () => {
    expect(
      totalCompensationMs({ autoLatency: true, manualLatencyMs: 5 }, 18)
    ).toBe(23);
    expect(
      totalCompensationMs({ autoLatency: false, manualLatencyMs: 12 }, 18)
    ).toBe(12);
    expect(
      totalCompensationMs({ autoLatency: true, manualLatencyMs: -3 }, null)
    ).toBe(-3);
  });

  it("compensação positiva corta o começo e alinha para trás", () => {
    const ch = new Float32Array(4800).fill(0.5);
    ch[2400] = 1; // ataque em 50 ms
    const out = applyLatencyCompensation([ch], 48000, 50)[0];
    expect(out.length).toBe(2400);
    expect(out[0]).toBe(1); // ataque caiu no início
  });

  it("compensação negativa acrescenta silêncio no começo", () => {
    const ch = new Float32Array([1, 0.5]);
    const out = applyLatencyCompensation([ch], 1000, -10)[0];
    expect(out.length).toBe(12);
    expect(out[10]).toBe(1);
    expect(applyLatencyCompensation([ch], 1000, 0)[0]).toBe(ch);
  });

  it("só reprocessa quando canal ou compensação pedem", () => {
    expect(takeNeedsProcessing("1+2", 0, 2)).toBe(false);
    expect(takeNeedsProcessing("2", 0, 2)).toBe(true);
    expect(takeNeedsProcessing("1+2", 20, 2)).toBe(true);
    expect(takeNeedsProcessing("1", 0, 1)).toBe(false);
  });
});

describe("entrada escolhida sumiu: fallback para a padrão", () => {
  it("reconhece Overconstrained/NotFound e tira só o deviceId", () => {
    expect(isDeviceUnavailableError({ name: "OverconstrainedError" })).toBe(true);
    expect(isDeviceUnavailableError({ name: "NotFoundError" })).toBe(true);
    expect(isDeviceUnavailableError({ name: "NotAllowedError" })).toBe(false);
    const constraints = {
      deviceId: { exact: "placa-sumiu" },
      echoCancellation: false,
    } as MediaTrackConstraints;
    expect(hasExactDeviceId(constraints)).toBe(true);
    const fallback = withoutExactDeviceId(constraints);
    expect(fallback.deviceId).toBeUndefined();
    expect(fallback.echoCancellation).toBe(false);
    expect(hasExactDeviceId(fallback)).toBe(false);
  });
});
