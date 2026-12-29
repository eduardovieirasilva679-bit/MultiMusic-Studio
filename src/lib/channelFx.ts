/**
 * EQ paramétrico de 4 bandas + compressor por canal, estilo mesa
 * digital (desenho próprio): graves (shelf), médios-graves e
 * médios-agudos (paramétricos) e agudos (shelf), cada banda com
 * frequência, ganho e Q, mais corte de graves (HPF) arrastável
 * estilo mesa digital; compressor com threshold, ratio, attack,
 * release e ganho de saída, em tipos com caráter próprio (Limpo,
 * Suave/óptico, Rápido/punch, Válvula/quente e Cola/master-bus):
 * cada tipo muda de verdade joelho (knee), attack/release efetivos,
 * curva e coloração leve (saturação suave + tom), sem estourar.
 * Guardado por faixa (nome do arquivo) e
 * no Master, vale ao vivo, na exportação e no projeto salvo.
 */

export type EqBand = { freq: number; gain: number; q: number };

export type CompType = "limpo" | "suave" | "rapido" | "valvula" | "cola";

export type ChannelFx = {
  eqEnabled: boolean;
  bands: [EqBand, EqBand, EqBand, EqBand];
  /** Corte de graves (HPF), independente do EQ de bandas. */
  hpfEnabled: boolean;
  hpfFreq: number; // Hz, 20..1000
  compEnabled: boolean;
  /** Tipo/carater do compressor; projeto antigo abre em Limpo. */
  compType: CompType;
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

export const HPF_MIN_FREQ = 20;
export const HPF_MAX_FREQ = 1000;

export const DEFAULT_CHANNEL_FX: ChannelFx = {
  eqEnabled: false,
  hpfEnabled: false,
  hpfFreq: 80,
  bands: [
    { freq: 100, gain: 0, q: 0.7 },
    { freq: 400, gain: 0, q: 1 },
    { freq: 2500, gain: 0, q: 1 },
    { freq: 8000, gain: 0, q: 0.7 },
  ],
  compEnabled: false,
  compType: "limpo",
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
    hpfEnabled: r.hpfEnabled === true,
    hpfFreq: Math.round(
      clampNum(r.hpfFreq, HPF_MIN_FREQ, HPF_MAX_FREQ, d.hpfFreq)
    ),
    compEnabled: r.compEnabled === true,
    compType: isCompType(r.compType) ? r.compType : d.compType,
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
    (fx.eqEnabled && fx.bands.some((b) => b.gain !== 0)) ||
    fx.hpfEnabled ||
    fx.compEnabled
  );
}

export type EqPreset = {
  id: string;
  label: string;
  bands: ChannelFx["bands"];
  hpfEnabled: boolean;
  hpfFreq: number;
};

export const EQ_PRESETS: EqPreset[] = [
  {
    id: "plano",
    label: "Plano",
    hpfEnabled: false,
    hpfFreq: 80,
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
    hpfEnabled: true,
    hpfFreq: 80,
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
    hpfEnabled: true,
    hpfFreq: 70,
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
    hpfEnabled: false,
    hpfFreq: 80,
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
    hpfEnabled: false,
    hpfFreq: 80,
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
    hpfEnabled: true,
    hpfFreq: 100,
    bands: [
      { freq: 120, gain: -8, q: 0.7 },
      { freq: 300, gain: -2, q: 1 },
      { freq: 2500, gain: 0, q: 1 },
      { freq: 8000, gain: 0, q: 0.7 },
    ],
  },
];


export type CompTypeSpec = {
  id: CompType;
  label: string;
  /** Apelido simples mostrado junto do nome. */
  sub: string;
  desc: string;
  color: string;
  /** Joelho (knee) em dB: largo = entra macio, estreito = firme. */
  knee: number;
  /** Multiplicadores sobre attack/release dos faders. */
  attackMult: number;
  releaseMult: number;
  /** Escala do ratio dos faders (Cola ainda limita o teto). */
  ratioScale: number;
  ratioMax: number;
  /** Saturação leve 0..1 (0 = sem coloração). */
  drive: number;
  /** Tom leve depois do compressor. */
  toneType: BiquadFilterType;
  toneFreq: number;
  toneGain: number;
};

export const COMP_TYPES: CompTypeSpec[] = [
  {
    id: "limpo", label: "Limpo", sub: "preciso", color: "#38b6ff",
    desc: "Curva firme, sem coloração. Voz e uso geral.",
    knee: 8, attackMult: 1, releaseMult: 1, ratioScale: 1, ratioMax: 20,
    drive: 0, toneType: "highshelf", toneFreq: 8000, toneGain: 0,
  },
  {
    id: "suave", label: "Suave", sub: "óptico", color: "#2ee66b",
    desc: "Ataque macio e joelho largo. Voz natural, sem apertar.",
    knee: 30, attackMult: 3.5, releaseMult: 1.8, ratioScale: 0.85, ratioMax: 20,
    drive: 0.18, toneType: "highshelf", toneFreq: 7500, toneGain: -0.8,
  },
  {
    id: "rapido", label: "Rápido", sub: "punch", color: "#ff8a3c",
    desc: "Ataque rápido e presença. Bateria e percussão com pegada.",
    knee: 4, attackMult: 0.15, releaseMult: 0.55, ratioScale: 1.15, ratioMax: 20,
    drive: 0.32, toneType: "highshelf", toneFreq: 6000, toneGain: 1,
  },
  {
    id: "valvula", label: "Válvula", sub: "quente", color: "#ffb300",
    desc: "Saturação leve e graves cheios. Teclado, violão e voz quente.",
    knee: 24, attackMult: 1.8, releaseMult: 1.35, ratioScale: 0.9, ratioMax: 20,
    drive: 0.65, toneType: "lowshelf", toneFreq: 220, toneGain: 1,
  },
  {
    id: "cola", label: "Cola", sub: "master/bus", color: "#b06bff",
    desc: "Ataque lento e ratio contido. Junta a mix sem esmagar.",
    knee: 18, attackMult: 3, releaseMult: 2, ratioScale: 0.75, ratioMax: 4,
    drive: 0.12, toneType: "lowshelf", toneFreq: 180, toneGain: 0.5,
  },
];

export function isCompType(value: unknown): value is CompType {
  return COMP_TYPES.some((t) => t.id === value);
}

export function compTypeSpec(type: CompType): CompTypeSpec {
  return COMP_TYPES.find((t) => t.id === type) ?? COMP_TYPES[0];
}

export type EffectiveComp = {
  threshold: number;
  ratio: number;
  attack: number;
  release: number;
  knee: number;
  makeup: number;
  drive: number;
  toneType: BiquadFilterType;
  toneFreq: number;
  toneGain: number;
};

/**
 * Parâmetros que o compressor realmente usa: os faders da pessoa
 * com o caráter do tipo por cima (attack/release multiplicados,
 * joelho do tipo, ratio contido na Cola). Desligado, a cadeia usa
 * ratio 1 e sem coloração — aqui devolvemos o caráter ligado.
 */
export function effectiveCompParams(fx: ChannelFx): EffectiveComp {
  const spec = compTypeSpec(fx.compType);
  return {
    threshold: fx.threshold,
    ratio: Math.min(
      spec.ratioMax,
      Math.max(1, fx.ratio * spec.ratioScale)
    ),
    attack: Math.min(0.9, Math.max(0.0002, fx.attack * spec.attackMult)),
    release: Math.min(1, Math.max(0.02, fx.release * spec.releaseMult)),
    knee: spec.knee,
    makeup: fx.makeup,
    drive: spec.drive,
    toneType: spec.toneType,
    toneFreq: spec.toneFreq,
    toneGain: spec.toneGain,
  };
}

/**
 * Saída (dB) do compressor para uma entrada (dB), com joelho macio
 * do tipo — é a curva desenhada no gráfico e a mesma conta do
 * DynamicsCompressorNode. Desligado devolve a entrada.
 */
export function compTransferDb(fx: ChannelFx, inputDb: number): number {
  if (!fx.compEnabled) return inputDb;
  const { threshold, ratio, knee, makeup } = effectiveCompParams(fx);
  const over = inputDb - threshold;
  let out: number;
  if (2 * over < -knee) {
    out = inputDb;
  } else if (2 * Math.abs(over) <= knee) {
    out =
      inputDb +
      ((1 / ratio - 1) * Math.pow(over + knee / 2, 2)) / (2 * knee);
  } else {
    out = threshold + over / ratio;
  }
  return out + makeup;
}

/**
 * Curva de saturação leve do tipo (WaveShaper): tanh normalizado,
 * pico continua no máximo ~0,98 — colore sem estourar. Drive 0 é
 * identidade (Limpo não colore nada).
 */
/**
 * Compensação de nível da coloração: a saturação normalizada sobe
 * o meio do sinal, então o tipo devolve parte do ganho para trocar
 * de tipo não virar salto de volume nem estourar o pico.
 */
export function compColorCompensation(drive: number): number {
  const d = Math.min(1, Math.max(0, drive));
  return 1 / (1 + d * 1.1);
}

export function compColorCurve(drive: number, points = 257): Float32Array {
  const curve = new Float32Array(points);
  const d = Math.min(1, Math.max(0, drive));
  for (let i = 0; i < points; i++) {
    const x = (i / (points - 1)) * 2 - 1;
    if (d === 0) {
      curve[i] = x;
    } else {
      const k = 1 + d * 2.2;
      curve[i] = (Math.tanh(k * x) / Math.tanh(k)) * 0.979;
    }
  }
  return curve;
}

export type CompPreset = {
  id: string;
  label: string;
  compType: CompType;
  threshold: number;
  ratio: number;
  attack: number;
  release: number;
  makeup: number;
};

export const COMP_PRESETS: CompPreset[] = [
  { id: "suave", label: "Suave", compType: "suave", threshold: -18, ratio: 2, attack: 0.02, release: 0.3, makeup: 2 },
  { id: "voz", label: "Voz", compType: "limpo", threshold: -20, ratio: 3, attack: 0.01, release: 0.2, makeup: 4 },
  { id: "bateria", label: "Bateria", compType: "rapido", threshold: -16, ratio: 4, attack: 0.005, release: 0.15, makeup: 3 },
  { id: "cola", label: "Cola (master)", compType: "cola", threshold: -14, ratio: 2, attack: 0.03, release: 0.4, makeup: 1 },
];

/**
 * Resposta aproximada do EQ em dB numa frequência (para desenhar a
 * curva): soma das contribuições shelf/paramétricas em escala log.
 * É desenho, não medição — o som quem faz é o BiquadFilterNode.
 */
export function hpfResponseDb(
  freq: number,
  hpfFreq: number,
  enabled = true
): number {
  if (!enabled || freq <= 0) return 0;
  // Magnitude de um passa-altas Butterworth de 2ª ordem (Q 0,707),
  // o mesmo filtro do BiquadFilterNode: -3 dB na frequência de corte.
  const ratio = hpfFreq / freq;
  return -10 * Math.log10(1 + Math.pow(ratio, 4));
}

export function eqResponseDb(
  bands: ChannelFx["bands"],
  freq: number,
  enabled = true,
  hpf?: { enabled: boolean; freq: number }
): number {
  let total = hpf ? hpfResponseDb(freq, hpf.freq, hpf.enabled) : 0;
  if (!enabled) return total;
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
