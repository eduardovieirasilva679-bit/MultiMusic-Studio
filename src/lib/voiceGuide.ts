/**
 * Voz guia das partes da música: lógica pura (sem DOM) para escolher a voz
 * em português do aparelho, achar a parte atual e decidir quando anunciar.
 * A fala em si usa o speechSynthesis do próprio aparelho — nada é baixado.
 */

import { MAX_VOLUME } from "./fader";

export type VoiceLike = { lang: string; name: string };

export type SectionLike = { id: string; name: string; time: number };

export type VoiceGuideSettings = {
  /** Interruptor principal: fala o nome da parte ao selecionar. */
  enabled: boolean;
  /** Opção separada: anuncia a parte ao entrar nela durante a reprodução. */
  announceDuringPlayback: boolean;
  /** Canal VOZ GUIA no mixer: volume linear (1 = 0 dB, até +15 dB), mute, solo e cor. */
  volume: number;
  /** Pan do canal da voz guia (-1 esquerda .. 1 direita). Vale para a
   *  voz gravada (play e exportação); a voz sintetizada do aparelho
   *  não tem como ser direcionada e sai no centro. */
  pan: number;
  mute: boolean;
  solo: boolean;
  color: string;
  /** Qual voz fala: feminina/masculina do aparelho ou a gravada pela pessoa. */
  voiceKind: VoiceKind;
};

export type VoiceKind = "feminina" | "masculina" | "minha";

/**
 * Começa DESLIGADO: voz que fala sozinha sem a pessoa pedir é surpresa
 * sonora. O botão fica bem visível na página Edições do projeto e, ao ligar,
 * fala um exemplo na hora para a pessoa confirmar que funciona.
 */
export const DEFAULT_VOICE_GUIDE: VoiceGuideSettings = {
  enabled: false,
  announceDuringPlayback: false,
  volume: 1,
  pan: 0,
  mute: false,
  solo: false,
  color: "#c77dff",
  voiceKind: "feminina",
};

export function sanitizeVoiceGuideSettings(
  raw: unknown
): VoiceGuideSettings {
  if (!raw || typeof raw !== "object") return { ...DEFAULT_VOICE_GUIDE };
  const obj = raw as Partial<VoiceGuideSettings>;
  const volume =
    typeof obj.volume === "number" && Number.isFinite(obj.volume)
      ? Math.min(MAX_VOLUME, Math.max(0, obj.volume))
      : DEFAULT_VOICE_GUIDE.volume;
  return {
    enabled: obj.enabled === true,
    announceDuringPlayback: obj.announceDuringPlayback === true,
    volume,
    pan:
      typeof obj.pan === "number" && Number.isFinite(obj.pan)
        ? Math.max(-1, Math.min(1, obj.pan))
        : DEFAULT_VOICE_GUIDE.pan,
    mute: obj.mute === true,
    solo: obj.solo === true,
    color:
      typeof obj.color === "string" && /^#[0-9a-f]{6}$/i.test(obj.color)
        ? obj.color
        : DEFAULT_VOICE_GUIDE.color,
    voiceKind:
      obj.voiceKind === "masculina" || obj.voiceKind === "minha"
        ? obj.voiceKind
        : "feminina",
  };
}

/** Prefere pt-BR, depois qualquer português; sem voz pt, usa a padrão. */
export function pickPortugueseVoice<T extends VoiceLike>(
  voices: readonly T[]
): T | null {
  if (voices.length === 0) return null;
  const norm = (lang: string) => lang.toLowerCase().replace("_", "-");
  return (
    voices.find((v) => norm(v.lang) === "pt-br") ??
    voices.find((v) => norm(v.lang).startsWith("pt")) ??
    null
  );
}

/** Nome falado como a pessoa escreveu (só apara espaços repetidos). */
export function spokenSectionName(name: string): string {
  return name.replace(/\s+/g, " ").trim();
}

/**
 * Parte que contém a posição: o último marcador com início <= posição.
 * Antes do primeiro marcador não há parte (null). Empate de tempo: vale o
 * último na ordem dada (a lista já vem ordenada por tempo).
 */
export function sectionAtPosition<T extends SectionLike>(
  sortedSections: readonly T[],
  position: number
): T | null {
  let current: T | null = null;
  for (const section of sortedSections) {
    if (section.time <= position + 0.001) current = section;
    else break;
  }
  return current;
}

/**
 * Decide o anúncio durante a reprodução: só fala ao ENTRAR numa parte
 * diferente da última anunciada. Nas passagens de repetição a música volta
 * para a mesma parte (mesmo id), então não repete o anúncio a cada volta.
 * Retorna a parte a anunciar, ou null para ficar quieto.
 */
export function nextAnnouncement<T extends SectionLike>(
  lastAnnouncedId: string | null,
  current: T | null
): T | null {
  if (!current) return null;
  if (current.id === lastAnnouncedId) return null;
  return current;
}

/* --- Anúncios editáveis da faixa VOZ GUIA --- */

/** Edição da pessoa sobre o anúncio automático de uma parte. */
export type AnnouncementOverride = {
  /** Texto falado no lugar do nome da parte. */
  text?: string;
  /** Deslocamento em segundos em relação ao início da parte. */
  delta?: number;
  /** Anúncio apagado pela pessoa (dá para restaurar). */
  deleted?: boolean;
};

/** Anúncio criado/duplicado pela pessoa, independente de parte. */
export type CustomAnnouncement = { id: string; text: string; time: number };

export type Announcement = {
  id: string;
  text: string;
  time: number;
  /** Parte de origem, ou null para anúncio duplicado/criado. */
  markerId: string | null;
  deleted: boolean;
};

/**
 * Monta os blocos da faixa VOZ GUIA: um anúncio por parte (no início dela),
 * com as edições da pessoa por cima, mais os anúncios duplicados/criados.
 */
export function resolveAnnouncements(
  sections: readonly SectionLike[],
  overrides: Readonly<Record<string, AnnouncementOverride>>,
  customs: readonly CustomAnnouncement[]
): Announcement[] {
  const fromSections = sections.map((section) => {
    const override = overrides[section.id];
    return {
      id: `parte-${section.id}`,
      text: override?.text?.trim() ? override.text : section.name,
      time: Math.max(0, section.time + (override?.delta ?? 0)),
      markerId: section.id,
      deleted: override?.deleted === true,
    };
  });
  const fromCustoms = customs.map((custom) => ({
    id: custom.id,
    text: custom.text,
    time: Math.max(0, custom.time),
    markerId: null,
    deleted: false,
  }));
  return [...fromSections, ...fromCustoms].sort((a, b) => a.time - b.time);
}

/* --- Voz feminina / masculina do aparelho --- */

// Nomes conhecidos de vozes pt-BR/pt-PT e marcadores de gênero que os
// sistemas costumam expor no nome da voz.
const FEMALE_VOICE_HINTS = [
  "maria", "francisca", "luciana", "vitória", "vitoria", "camila",
  "fernanda", "juliana", "ana", "letícia", "leticia", "raquel",
  "joana", "ines", "inês", "female", "feminina", "mulher",
  "google português", "google portugues",
];
const MALE_VOICE_HINTS = [
  "daniel", "felipe", "ricardo", "carlos", "joão", "joao", "paulo",
  "antônio", "antonio", "thiago", "rafael", "male", "masculina", "homem",
];

export type VoiceChoice<T extends VoiceLike> = {
  voice: T | null;
  /** true quando dá para distinguir feminina de masculina neste aparelho. */
  distinguishable: boolean;
  /** Quantas vozes em português o aparelho oferece. */
  portugueseCount: number;
};

function portugueseVoices<T extends VoiceLike>(voices: readonly T[]): T[] {
  const norm = (lang: string) => lang.toLowerCase().replace("_", "-");
  const ptBr = voices.filter((v) => norm(v.lang) === "pt-br");
  return ptBr.length > 0
    ? ptBr
    : voices.filter((v) => norm(v.lang).startsWith("pt"));
}

/**
 * Escolhe a voz feminina ou masculina entre as vozes em português do
 * aparelho, pelo nome conhecido. Sem nome reconhecido, usa vozes
 * diferentes da lista quando há mais de uma; com uma só, feminina e
 * masculina são a mesma voz — e isso é avisado, não fingido.
 */
export function pickVoiceByKind<T extends VoiceLike>(
  voices: readonly T[],
  kind: "feminina" | "masculina"
): VoiceChoice<T> {
  const pt = portugueseVoices(voices);
  if (pt.length === 0) {
    return { voice: null, distinguishable: false, portugueseCount: 0 };
  }
  const hints = kind === "feminina" ? FEMALE_VOICE_HINTS : MALE_VOICE_HINTS;
  const otherHints = kind === "feminina" ? MALE_VOICE_HINTS : FEMALE_VOICE_HINTS;
  // "male" é substring de "female": sem tirar o "female" antes, a
  // voz feminina casava como masculina. Idem "feminina" não pode
  // contar para o lado masculino.
  const matches = (name: string, list: string[]) => {
    let normalized = name.toLowerCase();
    if (list === MALE_VOICE_HINTS) {
      normalized = normalized.replace(/female|feminina/g, " ");
    }
    return list.some((h) => normalized.includes(h));
  };
  const byName = pt.find((v) => matches(v.name, hints));
  const otherByName = pt.find((v) => matches(v.name, otherHints));
  if (byName) {
    return {
      voice: byName,
      distinguishable: pt.length > 1 && byName !== otherByName,
      portugueseCount: pt.length,
    };
  }
  // Sem nome reconhecido: feminina pega a primeira, masculina a segunda
  // (se houver), para ao menos soarem diferentes quando o aparelho deixa.
  const fallback = kind === "feminina" ? pt[0] : pt[1] ?? pt[0];
  return {
    voice: fallback,
    distinguishable: pt.length > 1,
    portugueseCount: pt.length,
  };
}

/* --- Regra: a voz guia NÃO muda com o tom --- */

/**
 * A faixa VOZ GUIA é a única que permanece natural: nem o tom (semitons)
 * nem o BPM alteram a altura ou a velocidade da fala/gravação. O BPM só
 * muda ONDE o anúncio entra (a posição acompanha a música); a voz em si
 * toca sempre como foi falada/gravada. Vale para feminina, masculina,
 * minha voz gravada, anúncios durante a música e exportação.
 */
export const GUIDE_VOICE_NATURAL = {
  /** Semitons aplicados à voz guia: sempre zero. */
  semitones: 0,
  /** Razão de duração aplicada à voz guia: sempre 1 (sem esticar). */
  durationRatio: 1,
  /** playbackRate da fonte da gravação: sempre 1. */
  playbackRate: 1,
  /** detune da fonte da gravação, em cents: sempre 0. */
  detuneCents: 0,
  /** pitch da fala sintetizada: sempre 1 (natural). */
  utterancePitch: 1,
  /** rate da fala sintetizada: sempre 1 (natural). */
  utteranceRate: 1,
} as const;

/**
 * Transformação da voz guia diante do tom/BPM valendo para as outras
 * faixas: ignora os dois e devolve sempre o natural. Existe para a regra
 * ficar explícita e testável, não depender de "ninguém chamou o motor".
 */
export function guideVoiceTransform(_music: {
  semitones: number;
  playbackRate: number;
}): typeof GUIDE_VOICE_NATURAL {
  return GUIDE_VOICE_NATURAL;
}

/**
 * Instante (em segundos de relógio) em que o anúncio entra: a posição
 * musical acompanha o BPM (ann.time / rate), mas a fala/gravação em si
 * não acelera nem muda de tom.
 */
export function guideAnnouncementStartSeconds(
  musicalTime: number,
  playbackRate: number
): number {
  const rate =
    Number.isFinite(playbackRate) && playbackRate > 0 ? playbackRate : 1;
  return Math.max(0, musicalTime) / rate;
}
