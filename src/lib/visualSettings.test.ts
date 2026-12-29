import {
  BUTTON_SIZES,
  CHANNEL_NAME_SIZES,
  CHANNEL_STYLES,
  DEFAULT_VISUAL_SETTINGS,
  FADER_STYLES,
  MASTER_SIDES,
  SECTION_COLOR_OPTIONS,
  SECTION_STYLES,
  WAVE_STYLES,
  sanitizeVisualSettings,
  waveStyleDefaultView,
} from "./visualSettings";

describe("visualSettings", () => {
  it("padrão é o visual atual (Fader preto, fino, partes, Master à esquerda)", () => {
    expect(DEFAULT_VISUAL_SETTINGS).toEqual({
      faderStyle: "ui24",
      channelStyle: "fino",
      waveStyle: "partes",
      buttonSize: "normal",
      showPan: true,
      showRpt: true,
      showMeters: true,
      channelNameSize: "normal",
      highContrast: false,
      showChords: false,
      masterSide: "esquerda",
      sectionStyle: "coloridas",
      sectionColors: {
        intro: "#7bc950",
        verso: "#e8b93c",
        "pre-refrao": "#f3722c",
        refrao: "#3fa7d6",
        ponte: "#b388eb",
        final: "#43aa8b",
      },
    });
    expect(sanitizeVisualSettings(null)).toEqual(DEFAULT_VISUAL_SETTINGS);
    expect(sanitizeVisualSettings("lixo")).toEqual(DEFAULT_VISUAL_SETTINGS);
  });

  it("mantém escolhas válidas e corrige inválidas uma a uma", () => {
    expect(
      sanitizeVisualSettings({
        faderStyle: "led",
        channelStyle: "largo",
        waveStyle: "simples",
        buttonSize: "grande",
        showPan: false,
        showRpt: false,
        showMeters: false,
        channelNameSize: "grande",
        highContrast: true,
        showChords: true,
        masterSide: "direita",
        sectionStyle: "so-linha",
        sectionColors: { refrao: "#ef6461", ponte: "#4ecdc4" },
      })
    ).toEqual({
      faderStyle: "led",
      channelStyle: "largo",
      waveStyle: "simples",
      buttonSize: "grande",
      showPan: false,
      showRpt: false,
      showMeters: false,
      channelNameSize: "grande",
      highContrast: true,
      showChords: true,
      masterSide: "direita",
      sectionStyle: "so-linha",
      sectionColors: {
        intro: "#7bc950",
        verso: "#e8b93c",
        "pre-refrao": "#f3722c",
        refrao: "#ef6461",
        ponte: "#4ecdc4",
        final: "#43aa8b",
      },
    });
    expect(
      sanitizeVisualSettings({
        faderStyle: "neon",
        channelStyle: "limpo",
        showPan: "sim",
        masterSide: "meio",
      })
    ).toEqual({
      ...DEFAULT_VISUAL_SETTINGS,
      channelStyle: "limpo",
    });
  });

  it("opções completas com nome em pt-BR", () => {
    expect(FADER_STYLES.map((f) => f.id)).toEqual([
      "ui24",
      "classico",
      "minimalista",
      "led",
      "palco",
      "robusto",
      "console",
    ]);
    expect(FADER_STYLES[0].label).toBe("Fader preto");
    expect(sanitizeVisualSettings({ faderStyle: "ui24" }).faderStyle).toBe("ui24");
    for (const id of ["palco", "robusto", "console"] as const) {
      expect(sanitizeVisualSettings({ faderStyle: id }).faderStyle).toBe(id);
    }
    expect(CHANNEL_STYLES.map((c) => c.id)).toEqual(["fino", "largo", "limpo"]);
    expect(WAVE_STYLES.map((w) => w.id)).toEqual(["partes", "faixas", "simples"]);
    expect(BUTTON_SIZES.map((b) => b.id)).toEqual(["normal", "grande"]);
    expect(CHANNEL_NAME_SIZES.map((c) => c.id)).toEqual(["normal", "grande"]);
    expect(MASTER_SIDES.map((m) => m.id)).toEqual(["esquerda", "direita"]);
    expect(SECTION_STYLES.map((s) => s.id)).toEqual([
      "coloridas",
      "uma-cor",
      "so-linha",
    ]);
    expect(SECTION_COLOR_OPTIONS).toHaveLength(16);
    expect(
      SECTION_COLOR_OPTIONS.find((c) => c.value === "#3fa7d6")?.name
    ).toBe("Azul");
    for (const opt of [
      ...FADER_STYLES,
      ...CHANNEL_STYLES,
      ...WAVE_STYLES,
      ...BUTTON_SIZES,
      ...CHANNEL_NAME_SIZES,
      ...MASTER_SIDES,
      ...SECTION_STYLES,
    ]) {
      expect(opt.label.length).toBeGreaterThan(2);
      expect(opt.hint.length).toBeGreaterThan(2);
    }
  });

  it("visual da onda define a vista padrão da mesa", () => {
    expect(waveStyleDefaultView("partes")).toBe("onda");
    expect(waveStyleDefaultView("simples")).toBe("onda");
    expect(waveStyleDefaultView("faixas")).toBe("faixas");
  });
});
