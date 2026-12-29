/* Preferências visuais da mesa (Configurações → Visual).
   Só apresentação, para cada pessoa deixar o programa do seu jeito e
   facilitar o uso: nenhum estilo muda o som, os gestos ou os limites
   (arrastar, dB digitável, +15 dB, CLIP e duplo toque valem em todos). */

export type FaderStyleId =
  | "ui24"
  | "classico"
  | "minimalista"
  | "led"
  | "palco"
  | "robusto"
  | "console";
export type ChannelStyleId = "fino" | "largo" | "limpo";
export type WaveStyleId = "partes" | "faixas" | "simples";
export type ButtonSizeId = "normal" | "grande";
export type ChannelNameSizeId = "normal" | "grande";
export type MasterSideId = "esquerda" | "direita";
export type SectionStyleId = "coloridas" | "uma-cor" | "so-linha";
export type SectionKindId =
  | "intro"
  | "verso"
  | "pre-refrao"
  | "refrao"
  | "ponte"
  | "final";

export interface VisualSettings {
  faderStyle: FaderStyleId;
  channelStyle: ChannelStyleId;
  waveStyle: WaveStyleId;
  /** Botões da mesa maiores, para dedo grande ou uso no palco. */
  buttonSize: ButtonSizeId;
  /** Mostrar/ocultar elementos do canal: quem não usa limpa a tela. */
  showPan: boolean;
  showRpt: boolean;
  showMeters: boolean;
  channelNameSize: ChannelNameSizeId;
  /** Texto e bordas mais fortes, para palco com luz forte. */
  highContrast: boolean;
  /** Mostrar acordes tocando acima da onda (estimativa automática). */
  showChords: boolean;
  masterSide: MasterSideId;
  /** Separação das partes na onda: cor por parte, uma cor só ou só a linha. */
  sectionStyle: SectionStyleId;
  /** Cor escolhida pela pessoa para cada tipo de parte. */
  sectionColors: Record<SectionKindId, string>;
}

export const DEFAULT_VISUAL_SETTINGS: VisualSettings = {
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
};

/** Paleta de cores nomeadas das partes (a mesma das faixas). */
export const SECTION_COLOR_OPTIONS: { name: string; value: string }[] = [
  { name: "Amarelo", value: "#e8b93c" },
  { name: "Azul", value: "#3fa7d6" },
  { name: "Laranja", value: "#f3722c" },
  { name: "Verde", value: "#7bc950" },
  { name: "Roxo", value: "#b388eb" },
  { name: "Rosa", value: "#ef6f9c" },
  { name: "Turquesa", value: "#4ecdc4" },
  { name: "Vermelho", value: "#ef6461" },
  { name: "Azul claro", value: "#8ecae6" },
  { name: "Verde-água", value: "#43aa8b" },
  { name: "Lilás", value: "#c77dff" },
  { name: "Dourado", value: "#ffb703" },
  { name: "Verde claro", value: "#90be6d" },
  { name: "Coral", value: "#ff8c69" },
  { name: "Cinza azulado", value: "#9db4c0" },
  { name: "Creme", value: "#f2e14c" },
];

export const SECTION_KIND_IDS: SectionKindId[] = [
  "intro",
  "verso",
  "pre-refrao",
  "refrao",
  "ponte",
  "final",
];

export const FADER_STYLES: { id: FaderStyleId; label: string; hint: string }[] = [
  { id: "ui24", label: "Fader preto", hint: "O atual, cap grafite com ranhuras" },
  { id: "classico", label: "Clássico analógico", hint: "Cap largo com linha colorida" },
  { id: "minimalista", label: "Minimalista fino", hint: "Só trilho e ponto" },
  { id: "led", label: "Digital LED", hint: "Coluna de LEDs acendendo" },
  { id: "palco", label: "Fader fino de palco", hint: "Trilho fino, cap pequeno com linha colorida" },
  { id: "robusto", label: "Fader robusto", hint: "Cap largo segmentado, fácil de pegar" },
  { id: "console", label: "Fader de console", hint: "Cap metálico prateado com ranhuras" },
];

export const CHANNEL_STYLES: { id: ChannelStyleId; label: string; hint: string }[] = [
  { id: "fino", label: "Fino igual ao Master", hint: "O atual, mais canais na tela" },
  { id: "largo", label: "Largo", hint: "Mais informação e alvos maiores" },
  { id: "limpo", label: "Só fader e nome", hint: "Limpo, fader mais alto" },
];

export const WAVE_STYLES: { id: WaveStyleId; label: string; hint: string }[] = [
  { id: "partes", label: "Partes coloridas", hint: "O atual, intro/verso/refrão na onda" },
  { id: "faixas", label: "Faixas empilhadas", hint: "Pistas editáveis como padrão" },
  { id: "simples", label: "Onda simples", hint: "Só a onda, sem blocos de parte" },
];

export const BUTTON_SIZES: { id: ButtonSizeId; label: string; hint: string }[] = [
  { id: "normal", label: "Normal", hint: "O tamanho atual dos botões" },
  { id: "grande", label: "Grande", hint: "Mais fácil de tocar no palco" },
];

export const CHANNEL_NAME_SIZES: {
  id: ChannelNameSizeId;
  label: string;
  hint: string;
}[] = [
  { id: "normal", label: "Normal", hint: "Nome do canal como hoje" },
  { id: "grande", label: "Grande", hint: "Nome do canal bem legível" },
];

export const SECTION_STYLES: { id: SectionStyleId; label: string; hint: string }[] = [
  {
    id: "coloridas",
    label: "Coloridas por parte",
    hint: "Refrão azul, ponte roxa, verso amarelo…",
  },
  {
    id: "uma-cor",
    label: "Uma cor só",
    hint: "Blocos da cor do sistema, separados pela linha",
  },
  {
    id: "so-linha",
    label: "Só a linha",
    hint: "Sem bloco, só a marca e o nome da parte",
  },
];

export const MASTER_SIDES: { id: MasterSideId; label: string; hint: string }[] = [
  { id: "esquerda", label: "À esquerda", hint: "Master fixo na esquerda" },
  { id: "direita", label: "À direita", hint: "Master fixo na direita" },
];

function pick<T extends string>(
  value: unknown,
  options: readonly { id: T }[],
  fallback: T
): T {
  return options.some((o) => o.id === value) ? (value as T) : fallback;
}

function pickBool(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

/** Aceita qualquer coisa salva (versão antiga, lixo) e devolve válido. */
export function sanitizeVisualSettings(raw: unknown): VisualSettings {
  const obj =
    raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const d = DEFAULT_VISUAL_SETTINGS;
  return {
    faderStyle: pick(obj.faderStyle, FADER_STYLES, d.faderStyle),
    channelStyle: pick(obj.channelStyle, CHANNEL_STYLES, d.channelStyle),
    waveStyle: pick(obj.waveStyle, WAVE_STYLES, d.waveStyle),
    buttonSize: pick(obj.buttonSize, BUTTON_SIZES, d.buttonSize),
    showPan: pickBool(obj.showPan, d.showPan),
    showRpt: pickBool(obj.showRpt, d.showRpt),
    showMeters: pickBool(obj.showMeters, d.showMeters),
    channelNameSize: pick(obj.channelNameSize, CHANNEL_NAME_SIZES, d.channelNameSize),
    highContrast: pickBool(obj.highContrast, d.highContrast),
    showChords: pickBool(obj.showChords, d.showChords),
    masterSide: pick(obj.masterSide, MASTER_SIDES, d.masterSide),
    sectionStyle: pick(obj.sectionStyle, SECTION_STYLES, d.sectionStyle),
    sectionColors: sanitizeSectionColors(obj.sectionColors),
  };
}

function sanitizeSectionColors(raw: unknown): Record<SectionKindId, string> {
  const obj =
    raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const out = { ...DEFAULT_VISUAL_SETTINGS.sectionColors };
  for (const kind of SECTION_KIND_IDS) {
    const value = obj[kind];
    if (
      typeof value === "string" &&
      SECTION_COLOR_OPTIONS.some((c) => c.value === value)
    ) {
      out[kind] = value;
    }
  }
  return out;
}

/** Vista da mesa que cada visual da onda abre como padrão. */
export function waveStyleDefaultView(style: WaveStyleId): "onda" | "faixas" {
  return style === "faixas" ? "faixas" : "onda";
}
