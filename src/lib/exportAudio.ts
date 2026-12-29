// Exportação da mixagem: WAV codificado aqui (sempre funciona) e
// formatos comprimidos somente quando o navegador realmente sabe
// gerá-los (MediaRecorder com o mimeType suportado). Nada de fingir
// formato trocando só a extensão do arquivo.

export type ExportFormatId = "wav" | "mp3" | "m4a" | "ogg" | "webm";

export type ExportFormat = {
  id: ExportFormatId;
  label: string;
  extension: string;
  /** mimeTypes tentados no MediaRecorder, em ordem de preferência. */
  mimeCandidates: string[];
  /** WAV é codificado pelo próprio app: funciona em qualquer aparelho. */
  alwaysAvailable: boolean;
  hint: string;
};

export const EXPORT_FORMATS: ExportFormat[] = [
  {
    id: "wav",
    label: "WAV",
    extension: "wav",
    mimeCandidates: ["audio/wav"],
    alwaysAvailable: true,
    hint: "Qualidade total, arquivo maior. Funciona em todo aparelho.",
  },
  {
    id: "mp3",
    label: "MP3",
    extension: "mp3",
    mimeCandidates: ["audio/mpeg", "audio/mp3"],
    alwaysAvailable: false,
    hint: "Arquivo pequeno, abre em qualquer lugar.",
  },
  {
    id: "m4a",
    label: "M4A (AAC)",
    extension: "m4a",
    mimeCandidates: [
      "audio/mp4;codecs=mp4a.40.2",
      "audio/mp4",
      "audio/x-m4a",
      "audio/aac",
    ],
    alwaysAvailable: false,
    hint: "Arquivo pequeno, ótimo no iPhone/iPad e no Android.",
  },
  {
    id: "ogg",
    label: "OGG (Opus)",
    extension: "ogg",
    mimeCandidates: ["audio/ogg;codecs=opus", "audio/ogg"],
    alwaysAvailable: false,
    hint: "Arquivo pequeno, comum no Android e no computador.",
  },
  {
    id: "webm",
    label: "WEBM (Opus)",
    extension: "webm",
    mimeCandidates: ["audio/webm;codecs=opus", "audio/webm"],
    alwaysAvailable: false,
    hint: "Arquivo pequeno, abre no Chrome e no Android.",
  },
];

export function exportFormatById(id: ExportFormatId): ExportFormat {
  return EXPORT_FORMATS.find((f) => f.id === id) ?? EXPORT_FORMATS[0];
}

/**
 * O formato pode ser gerado neste aparelho? WAV sempre; os demais só
 * se o MediaRecorder declarar suporte a algum mimeType do formato.
 */
export function supportedExportMime(
  format: ExportFormat,
  isTypeSupported: (mime: string) => boolean
): string | null {
  if (format.alwaysAvailable) return format.mimeCandidates[0];
  return format.mimeCandidates.find((mime) => {
    try {
      return isTypeSupported(mime);
    } catch {
      return false;
    }
  }) ?? null;
}

/** Nome de arquivo seguro a partir do nome do projeto/faixa. */
export function exportFileName(baseName: string, format: ExportFormat): string {
  const clean =
    baseName
      .trim()
      .replace(/\.(wav|mp3|m4a|aac|ogg|oga|flac|mp4|mov|webm|opus)$/i, "")
      .replace(/[\\/:*?"<>|]/g, "-")
      .replace(/\s+/g, " ")
      .slice(0, 80)
      .trim() || "mixagem";
  return `${clean}.${format.extension}`;
}

/** Tamanho estimado do arquivo exportado, em bytes. */
export function estimatedExportBytes(
  format: ExportFormat,
  durationSeconds: number,
  sampleRate: number
): number {
  const duration =
    Number.isFinite(durationSeconds) && durationSeconds > 0
      ? durationSeconds
      : 0;
  const rate =
    Number.isFinite(sampleRate) && sampleRate > 0 ? sampleRate : 44100;
  if (format.id === "wav") {
    // PCM 16 bits estéreo + cabeçalho.
    return Math.round(44 + duration * rate * 2 * 2);
  }
  // Comprimidos são gravados a ~192 kbps.
  return Math.round((duration * 192_000) / 8);
}

/**
 * Codifica canais Float32 (-1..1) como WAV PCM de 16 bits
 * intercalado. Valores fora da faixa são limitados (clipping duro),
 * como num arquivo WAV comum.
 */
export function encodeWav(
  channels: Float32Array[],
  sampleRate: number
): ArrayBuffer {
  const channelCount = Math.max(1, channels.length);
  const frames = channels[0]?.length ?? 0;
  const bytesPerSample = 2;
  const blockAlign = channelCount * bytesPerSample;
  const dataBytes = frames * blockAlign;
  // Taxa inválida (NaN/0) viraria 0 no cabeçalho e o arquivo não
  // abriria em lugar nenhum: cai para 44,1 kHz.
  const safeSampleRate =
    Number.isFinite(sampleRate) && sampleRate > 0
      ? Math.min(384000, Math.max(8000, Math.round(sampleRate)))
      : 44100;
  // RIFF clássico guarda o tamanho em 32 bits: acima de ~4 GB o
  // cabeçalho transborda e o arquivo nasce corrompido. Recusa com
  // motivo claro em vez de tentar alocar e travar o aparelho.
  if (dataBytes > 0xffffffff - 36) {
    throw new Error(
      "A exportação em WAV passaria de 4 GB e o formato não aceita. Exporte em partes ou em formato comprimido."
    );
  }
  const buffer = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buffer);
  const writeText = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i++) {
      view.setUint8(offset + i, text.charCodeAt(i));
    }
  };
  writeText(0, "RIFF");
  view.setUint32(4, 36 + dataBytes, true);
  writeText(8, "WAVE");
  writeText(12, "fmt ");
  view.setUint32(16, 16, true); // tamanho do fmt
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, channelCount, true);
  view.setUint32(24, safeSampleRate, true);
  view.setUint32(28, safeSampleRate * blockAlign, true); // byte rate
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true); // bits por amostra
  writeText(36, "data");
  view.setUint32(40, dataBytes, true);
  let offset = 44;
  for (let frame = 0; frame < frames; frame++) {
    for (let ch = 0; ch < channelCount; ch++) {
      const rawSample = channels[ch]?.[frame] ?? 0;
      // NaN vira silêncio; ±Infinity encosta no limite.
      const sample = Number.isNaN(rawSample)
        ? 0
        : Math.max(-1, Math.min(1, rawSample));
      view.setInt16(
        offset,
        sample < 0 ? Math.round(sample * 0x8000) : Math.round(sample * 0x7fff),
        true
      );
      offset += bytesPerSample;
    }
  }
  return buffer;
}
