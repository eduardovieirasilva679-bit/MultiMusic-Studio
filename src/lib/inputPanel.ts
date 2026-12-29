/**
 * Painel de entrada para gravar com placa/interface de áudio
 * (computador) ou microfone/fone (celular).
 *
 * A escolha de canal é uma string simples guardada no aparelho:
 *   "1"   -> só a Entrada 1 (mono)
 *   "2"   -> só a Entrada 2 (mono)
 *   "1+2" -> Estéreo 1+2
 *   "3", "4", "3+4"... quando a placa entrega mais canais.
 *
 * O navegador nem sempre entrega todos os canais da placa: quem
 * chama mostra quantos canais chegaram de verdade e aqui a seleção
 * cai para o que existe, sem inventar canal.
 */

export type InputPanelSettings = {
  deviceId: string;
  channel: string;
  monitorInput: boolean;
  monitorVolume: number; // 0..1
  autoLatency: boolean;
  manualLatencyMs: number; // ajuste fino, pode ser negativo
  cleanAudio: boolean;
  /* Contagem falada antes de gravar: 0 = desligada, 3/4/5 tempos. */
  countInBeats: 0 | 3 | 4 | 5;
};

export const DEFAULT_INPUT_PANEL: InputPanelSettings = {
  deviceId: "",
  channel: "1+2",
  monitorInput: false,
  monitorVolume: 0.8,
  autoLatency: true,
  manualLatencyMs: 0,
  cleanAudio: false,
  countInBeats: 4,
};

export const MAX_INPUT_CHANNELS = 8;
export const MIN_MANUAL_LATENCY_MS = -200;
export const MAX_MANUAL_LATENCY_MS = 500;

const clampNum = (v: unknown, min: number, max: number, fallback: number) => {
  const n = typeof v === "number" ? v : Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
};

export function isValidChannelSelection(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const m = /^([1-8])(?:\+([1-8]))?$/.exec(value.trim());
  if (!m) return false;
  if (m[2] && Number(m[2]) !== Number(m[1]) + 1) return false;
  return true;
}

export function sanitizeInputPanel(raw: unknown): InputPanelSettings {
  const d = DEFAULT_INPUT_PANEL;
  if (!raw || typeof raw !== "object") return { ...d };
  const r = raw as Record<string, unknown>;
  return {
    deviceId: typeof r.deviceId === "string" ? r.deviceId : d.deviceId,
    channel: isValidChannelSelection(r.channel) ? r.channel : d.channel,
    monitorInput: r.monitorInput === true,
    monitorVolume: clampNum(r.monitorVolume, 0, 1, d.monitorVolume),
    autoLatency: r.autoLatency !== false,
    manualLatencyMs: Math.round(
      clampNum(
        r.manualLatencyMs,
        MIN_MANUAL_LATENCY_MS,
        MAX_MANUAL_LATENCY_MS,
        d.manualLatencyMs
      )
    ),
    cleanAudio: r.cleanAudio === true,
    countInBeats:
      r.countInBeats === 0 || r.countInBeats === 3 || r.countInBeats === 4 || r.countInBeats === 5
        ? r.countInBeats
        : r.countIn === false
          ? 0
          : d.countInBeats,
  };
}

/** Índices (base 0) dos canais pedidos, limitados ao que chegou. */
export function channelIndices(selection: string, available: number): number[] {
  const avail = Math.max(1, Math.min(MAX_INPUT_CHANNELS, Math.floor(available) || 1));
  if (!isValidChannelSelection(selection)) return avail >= 2 ? [0, 1] : [0];
  const parts = selection.split("+").map((p) => Number(p) - 1);
  const inside = parts.filter((i) => i >= 0 && i < avail);
  if (inside.length > 0) return inside;
  // Pediu um canal que a placa/navegador não entregou: usa o último
  // canal disponível em vez de gravar silêncio.
  return [avail - 1];
}

export type ChannelOption = { value: string; label: string };

/** Opções do seletor conforme os canais que a entrada entrega. */
export function channelOptions(available: number): ChannelOption[] {
  const avail = Math.max(2, Math.min(MAX_INPUT_CHANNELS, Math.floor(available) || 2));
  const options: ChannelOption[] = [
    { value: "1", label: "Entrada 1 (mono)" },
    { value: "2", label: "Entrada 2 (mono)" },
    { value: "1+2", label: "Estéreo 1+2" },
  ];
  for (let ch = 3; ch <= avail; ch++) {
    options.push({ value: String(ch), label: `Entrada ${ch} (mono)` });
    if (ch % 2 === 1 && ch + 1 <= avail) {
      options.push({ value: `${ch}+${ch + 1}`, label: `Estéreo ${ch}+${ch + 1}` });
    }
  }
  return options;
}

export function channelSelectionLabel(selection: string): string {
  const found = channelOptions(MAX_INPUT_CHANNELS).find(
    (o) => o.value === selection
  );
  return found ? found.label : "Estéreo 1+2";
}

/** Recorta os canais escolhidos de um buffer decodificado. */
export function selectChannels(
  channels: Float32Array[],
  selection: string
): Float32Array[] {
  if (channels.length === 0) return channels;
  return channelIndices(selection, channels.length).map((i) => channels[i]);
}

/**
 * Latência estimada em ms a partir do que o navegador informa:
 * baseLatency + outputLatency do AudioContext e, quando a faixa de
 * entrada informa, o latency dela. Sem nenhum número, null — a tela
 * diz que não deu para medir em vez de inventar.
 */
export function estimateLatencyMs(parts: {
  baseLatency?: number | null;
  outputLatency?: number | null;
  trackLatency?: number | null;
}): number | null {
  const values = [parts.baseLatency, parts.outputLatency, parts.trackLatency]
    .filter((v): v is number => typeof v === "number" && Number.isFinite(v) && v > 0);
  if (values.length === 0) return null;
  return Math.round(values.reduce((a, b) => a + b, 0) * 1000);
}

/** Compensação total: automática (medida) + ajuste fino manual. */
export function totalCompensationMs(
  settings: Pick<InputPanelSettings, "autoLatency" | "manualLatencyMs">,
  measuredMs: number | null
): number {
  const auto = settings.autoLatency && measuredMs !== null ? measuredMs : 0;
  return Math.round(auto + settings.manualLatencyMs);
}

/**
 * Aplica a compensação: positivo = a gravação chegou atrasada em
 * relação ao que a pessoa ouviu, então corta o começo e ela anda
 * para trás, alinhando com as faixas. Negativo = acrescenta silêncio
 * no começo (anda para frente). Nunca apaga a gravação inteira.
 */
export function applyLatencyCompensation(
  channels: Float32Array[],
  sampleRate: number,
  compensationMs: number
): Float32Array[] {
  if (channels.length === 0 || !Number.isFinite(compensationMs) || compensationMs === 0) {
    return channels;
  }
  const frames = Math.round((Math.abs(compensationMs) / 1000) * sampleRate);
  if (frames === 0) return channels;
  if (compensationMs > 0) {
    return channels.map((ch) => {
      const keep = Math.max(1, ch.length - frames);
      return ch.slice(ch.length - keep);
    });
  }
  return channels.map((ch) => {
    const out = new Float32Array(ch.length + frames);
    out.set(ch, frames);
    return out;
  });
}

/** Precisa reprocessar o arquivo (canal único ou compensação)? */
export function takeNeedsProcessing(
  selection: string,
  compensationMs: number,
  recordedChannels: number
): boolean {
  if (compensationMs !== 0) return true;
  const indices = channelIndices(selection, recordedChannels);
  // Estéreo 1+2 de uma gravação estéreo fica como veio (arquivo leve).
  return !(indices.length === recordedChannels && indices[0] === 0);
}

/* --- Entrada escolhida sumiu (placa desconectada): cair para a padrão --- */

/** Erro de getUserMedia quando o deviceId exato não existe mais. */
export function isDeviceUnavailableError(error: unknown): boolean {
  const name =
    error && typeof error === "object" && "name" in error
      ? String((error as { name?: unknown }).name)
      : "";
  return name === "OverconstrainedError" || name === "NotFoundError";
}

/** Mesmas restrições, sem o deviceId exato (entrada padrão do aparelho). */
export function withoutExactDeviceId(
  constraints: MediaTrackConstraints
): MediaTrackConstraints {
  const next = { ...constraints };
  delete next.deviceId;
  return next;
}

export function hasExactDeviceId(
  constraints: MediaTrackConstraints
): boolean {
  const deviceId = constraints.deviceId as
    | { exact?: unknown }
    | string
    | undefined;
  return (
    typeof deviceId === "object" &&
    deviceId !== null &&
    typeof deviceId.exact === "string" &&
    deviceId.exact.length > 0
  );
}
