import {
  DEFAULT_VOICE_GUIDE,
  GUIDE_VOICE_NATURAL,
  guideAnnouncementStartSeconds,
  guideVoiceTransform,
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
      sanitizeVoiceGuideSettings({ volume: 99, color: "roxo" }).volume
    ).toBeCloseTo(5.623, 3); // teto de +15 dB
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

import { transformChannels } from "./timeStretch";

describe("regra: a voz guia não muda com o tom", () => {
  const sampleRate = 44100;
  const sine = (hz: number, seconds = 1) => {
    const data = new Float32Array(Math.round(sampleRate * seconds));
    for (let i = 0; i < data.length; i++) {
      data[i] = 0.8 * Math.sin((2 * Math.PI * hz * i) / sampleRate);
    }
    return data;
  };
  // Frequência dominante por cruzamentos de zero (senoide limpa).
  const dominantHz = (data: Float32Array) => {
    let crossings = 0;
    for (let i = 1; i < data.length; i++) {
      if (data[i - 1] < 0 && data[i] >= 0) crossings++;
    }
    return crossings / (data.length / sampleRate);
  };

  it("com tom +12 e -12 a voz guia continua em 220 Hz; a faixa comum muda", () => {
    const voice = sine(220);
    for (const semitones of [12, -12]) {
      const natural = guideVoiceTransform({ semitones, playbackRate: 1 });
      expect(natural).toEqual(GUIDE_VOICE_NATURAL);
      const [guideOut] = transformChannels([Float32Array.from(voice)], {
        durationRatio: natural.durationRatio,
        semitones: natural.semitones,
      });
      // Amostra por amostra igual ao original: nada foi aplicado.
      expect(guideOut.length).toBe(voice.length);
      expect(Array.from(guideOut)).toEqual(Array.from(voice));
      expect(Math.abs(dominantHz(guideOut) - 220)).toBeLessThan(2);

      const [trackOut] = transformChannels([Float32Array.from(voice)], {
        durationRatio: 1,
        semitones,
      });
      const expected = semitones === 12 ? 440 : 110;
      expect(Math.abs(dominantHz(trackOut) - expected)).toBeLessThan(15);
    }
  });

  it("BPM alterado não acelera a fala; só muda onde o anúncio entra", () => {
    const voice = sine(220);
    const natural = guideVoiceTransform({ semitones: 12, playbackRate: 2 });
    expect(natural.utterancePitch).toBe(1);
    expect(natural.utteranceRate).toBe(1);
    expect(natural.playbackRate).toBe(1);
    expect(natural.detuneCents).toBe(0);
    const [guideOut] = transformChannels([Float32Array.from(voice)], {
      durationRatio: natural.durationRatio,
      semitones: natural.semitones,
    });
    expect(guideOut.length).toBe(voice.length); // mesma duração da fala
    // Posição acompanha o BPM: anúncio aos 30 s musicais entra aos 15 s
    // de relógio com o dobro do andamento, aos 60 s com metade.
    expect(guideAnnouncementStartSeconds(30, 2)).toBe(15);
    expect(guideAnnouncementStartSeconds(30, 0.5)).toBe(60);
    expect(guideAnnouncementStartSeconds(30, 1)).toBe(30);
  });
});

describe("regressões QA rodada 2 — voz guia", () => {
  it('"female" não casa como voz masculina', () => {
    const voices = [
      { lang: "pt-BR", name: "Microsoft Female Voice" },
      { lang: "pt-BR", name: "Voz Desconhecida" },
    ];
    expect(pickVoiceByKind(voices, "feminina").voice?.name).toContain("Female");
    expect(pickVoiceByKind(voices, "masculina").voice?.name).toBe("Voz Desconhecida");
  });
});
