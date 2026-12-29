/**
 * EQ paramétrico de 4 bandas + compressor por canal, estilo mesa
 * digital (desenho próprio): graves (shelf), médios-graves e
 * médios-agudos (paramétricos) e agudos (shelf), cada banda com
 * frequência, ganho e Q; compressor com threshold, ratio, attack,
 * release e ganho de saída. Guardado por faixa (nome do arquivo) e
 * no Master, vale ao vivo, na exportação e no projeto salvo.
 */

export type EqBand = { freq: number; gain: number; q: number };

export type ChannelFx = {
  eqEnabled: boolean;
  bands: [EqBand, EqBand, EqBand, EqBand];
  compEnabled: boolean;
  threshold: number; // dB, -60..0
  ratio: number; // 1..20
  attack: number; // segundos
  release: number; // segundos
  makeup: number; // dB
};

export const EQ_BAND_LABELS = [
  "Graves",
  "Médios-graves",
  "Médios-agudos",
  "Agudos",
] as const;

export const EQ_BAND_TYPES: BiquadFilterType[] = [
  "lowshelf",
  "peaking",
  "peaking",
  "highshelf",
];

export const DEFAULT_CHANNEL_FX: ChannelFx = {
  eqEnabled: false,
  bands: [
    { freq: 100, gain: 0, q: 0.7 },
    { freq: 400, gain: 0, q: 1 },
    { freq: 2500, gain: 0, q: 1 },
    { freq: 8000, gain: 0, q: 0.7 },
  ],
  compEnabled: false,
  threshold: -18,
  ratio: 3,
  attack: 0.01,
  release: 0.25,
  makeup: 0,
};

const clampNum = (v: unknown, min: number, max: number, fallback: number) => {
  const n = typeof v === "number" ? v : Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
};

export function sanitizeChannelFx(raw: unknown): ChannelFx {
  const d = DEFAULT_CHANNEL_FX;
  if (!raw || typeof raw !== "object") {
    return { ...d, bands: d.bands.map((b) => ({ ...b })) as ChannelFx["bands"] };
  }
  const r = raw as Record<string, unknown>;
  const rawBands = Array.isArray(r.bands) ? r.bands : [];
  const bands = d.bands.map((def, i) => {
    const b = (rawBands[i] ?? {}) as Record<string, unknown>;
    return {
      freq: Math.round(clampNum(b.freq, 20, 16000, def.freq)),
      gain: Math.round(clampNum(b.gain, -15, 15, def.gain) * 10) / 10,
      q: Math.round(clampNum(b.q, 0.3, 8, def.q) * 100) / 100,
    };
  }) as ChannelFx["bands"];
  return {
    eqEnabled: r.eqEnabled === true,
    bands,
    compEnabled: r.compEnabled === true,
    threshold: Math.round(clampNum(r.threshold, -60, 0, d.threshold)),
    ratio: Math.round(clampNum(r.ratio, 1, 20, d.ratio) * 10) / 10,
    attack: clampNum(r.attack, 0.001, 0.3, d.attack),
    release: clampNum(r.release, 0.05, 1, d.release),
    makeup: Math.round(clampNum(r.makeup, -12, 24, d.makeup) * 10) / 10,
  };
}

export function sanitizeFxMap(
  raw: unknown
): Record<string, ChannelFx> {
  if (!raw || typeof raw !== "object") return {};
  const out: Record<string, ChannelFx> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    out[key] = sanitizeChannelFx(value);
  }
  return out;
}

export function isFxActive(fx: ChannelFx): boolean {
  return (
    (fx.eqEnabled && fx.bands.some((b) => b.gain !== 0)) || fx.compEnabled
  );
}

export type EqPreset = { id: string; label: string; bands: ChannelFx["bands"] };

export const EQ_PRESETS: EqPreset[] = [
  {
    id: "plano",
    label: "Plano",
    bands: [
      { freq: 100, gain: 0, q: 0.7 },
      { freq: 400, gain: 0, q: 1 },
      { freq: 2500, gain: 0, q: 1 },
      { freq: 8000, gain: 0, q: 0.7 },
    ],
  },
  {
    id: "voz",
    label: "Voz",
    bands: [
      { freq: 90, gain: -4, q: 0.7 },
      { freq: 300, gain: -2, q: 1 },
      { freq: 3500, gain: 3, q: 1 },
      { freq: 10000, gain: 2, q: 0.7 },
    ],
  },
  {
    id: "violao",
    label: "Violão",
    bands: [
      { freq: 80, gain: -3, q: 0.7 },
      { freq: 250, gain: -2, q: 1 },
      { freq: 5000, gain: 3, q: 1 },
      { freq: 12000, gain: 2, q: 0.7 },
    ],
  },
  {
    id: "teclado",
    label: "Teclado",
    bands: [
      { freq: 100, gain: 1, q: 0.7 },
      { freq: 400, gain: -1, q: 1 },
      { freq: 3000, gain: 1, q: 1 },
      { freq: 10000, gain: 3, q: 0.7 },
    ],
  },
  {
    id: "bateria",
    label: "Bateria",
    bands: [
      { freq: 60, gain: 4, q: 0.7 },
      { freq: 400, gain: -3, q: 1 },
      { freq: 5000, gain: 2, q: 1 },
      { freq: 10000, gain: 3, q: 0.7 },
    ],
  },
  {
    id: "limpar-graves",
    label: "Limpar graves",
    bands: [
      { freq: 120, gain: -8, q: 0.7 },
      { freq: 300, gain: -2, q: 1 },
      { freq: 2500, gain: 0, q: 1 },
      { freq: 8000, gain: 0, q: 0.7 },
    ],
  },
];

export type CompPreset = {
  id: string;
  label: string;
  threshold: number;
  ratio: number;
  attack: number;
  release: number;
  makeup: number;
};

export const COMP_PRESETS: CompPreset[] = [
  { id: "suave", label: "Suave", threshold: -18, ratio: 2, attack: 0.02, release: 0.3, makeup: 2 },
  { id: "voz", label: "Voz", threshold: -20, ratio: 3, attack: 0.01, release: 0.2, makeup: 4 },
  { id: "bateria", label: "Bateria", threshold: -16, ratio: 4, attack: 0.005, release: 0.15, makeup: 3 },
  { id: "cola", label: "Cola (master)", threshold: -14, ratio: 2, attack: 0.03, release: 0.4, makeup: 1 },
];

/**
 * Resposta aproximada do EQ em dB numa frequência (para desenhar a
 * curva): soma das contribuições shelf/paramétricas em escala log.
 * É desenho, não medição — o som quem faz é o BiquadFilterNode.
 */
export function eqResponseDb(
  bands: ChannelFx["bands"],
  freq: number,
  enabled = true
): number {
  if (!enabled) return 0;
  let total = 0;
  bands.forEach((band, i) => {
    if (band.gain === 0) return;
    const octaves = Math.log2(freq / band.freq);
    if (i === 0) {
      // Shelf de graves: ganho cheio abaixo, some acima.
      total += band.gain / (1 + Math.exp(octaves * 2.2));
    } else if (i === 3) {
      total += band.gain / (1 + Math.exp(-octaves * 2.2));
    } else {
      const width = 1.1 / Math.max(0.3, band.q);
      total += band.gain * Math.exp(-(octaves * octaves) / (2 * width * width));
    }
  });
  return total;
}

export function formatFreq(freq: number): string {
  return freq >= 1000
    ? `${Math.round(freq / 100) / 10}k`.replace(".", ",")
    : `${Math.round(freq)}`;
}
