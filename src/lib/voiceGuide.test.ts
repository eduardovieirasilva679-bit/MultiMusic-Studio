import {
  DEFAULT_VOICE_GUIDE,
  resolveAnnouncements,
  nextAnnouncement,
  pickVoiceByKind,
  pickPortugueseVoice,
  sanitizeVoiceGuideSettings,
  sectionAtPosition,
  spokenSectionName,
} from "./voiceGuide";

const sections = [
  { id: "intro", name: "INTRO", time: 0 },
  { id: "verso", name: "VERSO", time: 10 },
  { id: "refrao", name: "REFRÃO", time: 30 },
  { id: "ponte", name: "PONTE", time: 50 },
];

describe("voz guia", () => {
  it("começa desligada, sem surpresa sonora", () => {
    expect(DEFAULT_VOICE_GUIDE.enabled).toBe(false);
    expect(DEFAULT_VOICE_GUIDE.announceDuringPlayback).toBe(false);
    expect(DEFAULT_VOICE_GUIDE.volume).toBe(1);
    expect(sanitizeVoiceGuideSettings(null)).toEqual(DEFAULT_VOICE_GUIDE);
    expect(sanitizeVoiceGuideSettings({ enabled: true })).toEqual({
      ...DEFAULT_VOICE_GUIDE,
      enabled: true,
    });
    expect(
      sanitizeVoiceGuideSettings({ volume: 2, color: "roxo" }).volume
    ).toBe(1);
    expect(
      sanitizeVoiceGuideSettings({ enabled: "sim", announceDuringPlayback: 1 })
    ).toEqual(DEFAULT_VOICE_GUIDE);
  });

  it("prefere voz pt-BR, depois português, senão nenhuma", () => {
    const en = { lang: "en-US", name: "English" };
    const ptPt = { lang: "pt-PT", name: "Português Portugal" };
    const ptBr = { lang: "pt_BR", name: "Português Brasil" };
    expect(pickPortugueseVoice([en, ptPt, ptBr])).toBe(ptBr);
    expect(pickPortugueseVoice([en, ptPt])).toBe(ptPt);
    expect(pickPortugueseVoice([en])).toBeNull();
    expect(pickPortugueseVoice([])).toBeNull();
  });

  it("fala o nome como a pessoa escreveu", () => {
    expect(spokenSectionName("  Verso   2 ")).toBe("Verso 2");
    expect(spokenSectionName("REFRÃO")).toBe("REFRÃO");
  });

  it("acha a parte que contém a posição", () => {
    expect(sectionAtPosition(sections, 0)?.id).toBe("intro");
    expect(sectionAtPosition(sections, 29.9)?.id).toBe("verso");
    expect(sectionAtPosition(sections, 30)?.id).toBe("refrao");
    expect(sectionAtPosition(sections, 999)?.id).toBe("ponte");
    expect(sectionAtPosition(sections.slice(1), 5)).toBeNull();
    expect(sectionAtPosition([], 5)).toBeNull();
  });

  it("anuncia só ao entrar numa parte diferente (repetição não repete)", () => {
    const refrao = sections[2];
    const ponte = sections[3];
    expect(nextAnnouncement(null, refrao)?.id).toBe("refrao");
    // Volta do loop para a mesma parte: quieto.
    expect(nextAnnouncement("refrao", refrao)).toBeNull();
    expect(nextAnnouncement("refrao", ponte)?.id).toBe("ponte");
    expect(nextAnnouncement("refrao", null)).toBeNull();
  });
  it("anúncios nascem das partes e aceitam edição, apagar e duplicar", () => {
    const list = resolveAnnouncements(
      sections,
      {
        refrao: { text: "Refrão, todo mundo", delta: -2 },
        ponte: { deleted: true },
      },
      [{ id: "copia-1", text: "REFRÃO", time: 35 }]
    );
    expect(list.map((a) => [a.text, a.time, a.deleted])).toEqual([
      ["INTRO", 0, false],
      ["VERSO", 10, false],
      ["Refrão, todo mundo", 28, false],
      ["REFRÃO", 35, false],
      ["PONTE", 50, true],
    ]);
    expect(list[3].markerId).toBeNull();
  });
  it("escolhe feminina/masculina pelo nome e avisa quando não distingue", () => {
    const maria = { lang: "pt-BR", name: "Microsoft Maria" };
    const daniel = { lang: "pt-BR", name: "Microsoft Daniel" };
    expect(pickVoiceByKind([daniel, maria], "feminina")).toEqual({
      voice: maria,
      distinguishable: true,
      portugueseCount: 2,
    });
    expect(pickVoiceByKind([daniel, maria], "masculina").voice).toBe(daniel);
    // Uma voz só: mesma para as duas, sem fingir diferença.
    const unica = pickVoiceByKind([maria], "masculina");
    expect(unica.voice).toBe(maria);
    expect(unica.distinguishable).toBe(false);
    expect(unica.portugueseCount).toBe(1);
    // Nomes desconhecidos: vozes diferentes da lista.
    const a = { lang: "pt-BR", name: "Voz A" };
    const b = { lang: "pt-BR", name: "Voz B" };
    expect(pickVoiceByKind([a, b], "feminina").voice).toBe(a);
    expect(pickVoiceByKind([a, b], "masculina").voice).toBe(b);
    expect(pickVoiceByKind([], "feminina").voice).toBeNull();
  });
});
