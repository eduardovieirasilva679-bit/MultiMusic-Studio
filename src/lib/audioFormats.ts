// Formatos de áudio aceitos na importação.
//
// A validação de verdade é a decodificação (decodeAudioData): esta
// lista só decide o que vale a pena tentar decodificar e o que o
// seletor de arquivos mostra. Um arquivo com extensão aceita mas que
// o aparelho não decodifica (codec interno não suportado, arquivo
// corrompido ou renomeado) é recusado na importação com o motivo —
// o suporte real a cada formato depende do navegador/aparelho.

/** Extensões tentadas na importação (sem ponto, minúsculas). */
export const SUPPORTED_AUDIO_EXTENSIONS = [
  "wav",
  "mp3",
  "m4a",
  "aac",
  "ogg",
  "oga",
  "flac",
  "mp4",
  "mov",
  "webm",
  "opus",
  "aif",
  "aiff",
  "caf",
] as const;

/**
 * Valor do atributo `accept` dos seletores de arquivo: `audio/*` mais
 * as extensões explícitas (e vídeo MP4/MOV, cujo áudio também entra),
 * para o Android/iPad mostrarem os arquivos em vez de escondê-los.
 */
export const AUDIO_FILE_ACCEPT =
  "audio/*,video/mp4,video/quicktime," +
  SUPPORTED_AUDIO_EXTENSIONS.map((ext) => `.${ext}`).join(",");

/** Extensão do arquivo em minúsculas, sem ponto ("" se não houver). */
export function fileExtension(fileName: string): string {
  const match = /\.([^/.]+)$/.exec(fileName.trim());
  return match ? match[1].toLowerCase() : "";
}

/** O nome do arquivo tem uma extensão que tentamos decodificar? */
export function isSupportedAudioFileName(fileName: string): boolean {
  return (SUPPORTED_AUDIO_EXTENSIONS as readonly string[]).includes(
    fileExtension(fileName)
  );
}

/** Nome da faixa: nome do arquivo sem a extensão. */
export function trackBaseName(fileName: string): string {
  return fileName.replace(/\.[^/.]+$/, "") || "Faixa";
}

/** Rótulo curto do formato para mensagens (ex.: "MP3", "WAV"). */
export function audioFormatLabel(fileName: string): string {
  const ext = fileExtension(fileName);
  return ext ? ext.toUpperCase() : "áudio";
}

/** Motivo de recusa quando a extensão nem é tentada. */
export function unsupportedFormatMessage(fileName: string): string {
  return `“${fileName}” recusado: formato não aceito. Importe WAV, MP3, M4A, AAC, OGG, FLAC ou o áudio de um MP4/MOV.`;
}

/** Motivo de recusa quando o aparelho não conseguiu decodificar. */
export function undecodableMessage(fileName: string): string {
  return `“${fileName}” recusado: este aparelho não conseguiu decodificar o arquivo (corrompido, renomeado ou codec não suportado neste navegador).`;
}
