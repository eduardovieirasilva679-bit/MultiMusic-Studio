// Leitor de WAV próprio e rápido.
//
// Por quê: em WAV grandes (várias faixas de dezenas de MB), o
// decodeAudioData do Android demora — ele reamostra tudo para a taxa
// do AudioContext e faz cópias internas. Aqui lemos o RIFF direto e
// convertemos as amostras para Float32 na taxa nativa do arquivo, em
// workers em paralelo e em fatias (sem guardar o arquivo bruto
// inteiro na memória). O AudioBuffer nasce na taxa do arquivo: as
// fontes do navegador reamostram na reprodução e o motor em tempo
// real recebe a taxa da faixa (ver realtimeStretch), então faixas de
// taxas diferentes tocam sincronizadas sem reamostrar na importação.
//
// Cobertura: PCM 8/16/24/32 bits e float 32/64, mono/estéreo/
// multicanal, WAVE_FORMAT_EXTENSIBLE, RIFF/RIFX/RF64, taxas de
// 8 kHz a 96 kHz (acima disso o createBuffer não aceita a taxa
// nativa e quem chama cai para o decodeAudioData). Codec fora disso
// (ADPCM, µ-law etc.) também cai para o decodeAudioData. WAV válido
// mas truncado é recusado com motivo, sem salvamento silencioso.

export type WavSampleFormat = "pcm" | "float";

export interface WavHeader {
  format: WavSampleFormat;
  channels: number;
  sampleRate: number;
  bitsPerSample: number;
  validBitsPerSample: number;
  blockAlign: number;
  dataOffset: number;
  dataLength: number;
  frames: number;
  bigEndian: boolean;
}

export interface WavDecoded {
  channels: Float32Array[];
  sampleRate: number;
  frames: number;
  duration: number;
  peaks: number[];
}

export type WavErrorCode =
  | "not-wav"
  | "unsupported"
  | "need-more"
  | "invalid"
  | "truncated";

export interface WavError extends Error {
  code: WavErrorCode;
  /** Mensagem pronta para a pessoa, quando a recusa é definitiva. */
  userMessage?: string;
}

function makeWavError(
  code: WavErrorCode,
  message: string,
  userMessage?: string
): WavError {
  const error = new Error(message) as WavError;
  error.code = code;
  if (userMessage) error.userMessage = userMessage;
  return error;
}

/**
 * Lê o cabeçalho RIFF/WAVE de `bytes` (que pode ser só o começo do
 * arquivo; `fileSize` é o tamanho total). Lança WavError com código:
 * "need-more" se o cabeçalho continua além de `bytes`, "unsupported"
 * para codec fora da cobertura, "truncated" para WAV válido cortado.
 * Função autossuficiente: é serializada para o worker de importação.
 */
export function parseWavHeader(bytes: Uint8Array, fileSize: number): WavHeader {
  const fail = (
    code: WavErrorCode,
    message: string,
    userMessage?: string
  ): never => {
    const error = new Error(message) as WavError;
    error.code = code;
    if (userMessage) error.userMessage = userMessage;
    throw error;
  };
  const total = Math.max(fileSize, bytes.length);
  if (bytes.length < 12) {
    if (total > bytes.length) fail("need-more", "cabeçalho incompleto");
    fail("not-wav", "arquivo pequeno demais para ser WAV");
  }
  const tag = (offset: number) =>
    String.fromCharCode(
      bytes[offset],
      bytes[offset + 1],
      bytes[offset + 2],
      bytes[offset + 3]
    );
  const riffTag = tag(0);
  if (riffTag !== "RIFF" && riffTag !== "RIFX" && riffTag !== "RF64") {
    fail("not-wav", "sem assinatura RIFF");
  }
  if (tag(8) !== "WAVE") fail("not-wav", "RIFF que não é WAVE");
  const bigEndian = riffTag === "RIFX";
  const u16 = (offset: number) =>
    bigEndian
      ? (bytes[offset] << 8) | bytes[offset + 1]
      : bytes[offset] | (bytes[offset + 1] << 8);
  const u32 = (offset: number) =>
    (bigEndian
      ? bytes[offset] * 16777216 +
        (bytes[offset + 1] << 16) +
        (bytes[offset + 2] << 8) +
        bytes[offset + 3]
      : bytes[offset] +
        (bytes[offset + 1] << 8) +
        (bytes[offset + 2] << 16) +
        bytes[offset + 3] * 16777216) >>> 0;
  const u64 = (offset: number) =>
    bigEndian
      ? u32(offset) * 4294967296 + u32(offset + 4)
      : u32(offset) + u32(offset + 4) * 4294967296;

  let fmt: {
    format: WavSampleFormat;
    channels: number;
    sampleRate: number;
    bitsPerSample: number;
    validBitsPerSample: number;
    blockAlign: number;
  } | null = null;
  let dataOffset = -1;
  let dataLength = -1;
  let rf64DataLength = -1;

  let offset = 12;
  while (offset + 8 <= bytes.length) {
    const chunkTag = tag(offset);
    let chunkSize = u32(offset + 4);
    const chunkStart = offset + 8;
    if (chunkTag === "ds64" && chunkSize >= 28) {
      if (chunkStart + 28 > bytes.length) {
        if (total > bytes.length) fail("need-more", "ds64 incompleto");
        fail("invalid", "ds64 truncado");
      }
      rf64DataLength = u64(chunkStart + 8);
    } else if (chunkTag === "fmt ") {
      if (chunkSize < 16) fail("invalid", "fmt curto demais");
      if (chunkStart + 16 > bytes.length) {
        if (total > bytes.length) fail("need-more", "fmt incompleto");
        fail("invalid", "fmt truncado");
      }
      let audioFormat = u16(chunkStart);
      const channels = u16(chunkStart + 2);
      const sampleRate = u32(chunkStart + 4);
      const blockAlign = u16(chunkStart + 12);
      const bitsPerSample = u16(chunkStart + 14);
      let validBitsPerSample = bitsPerSample;
      if (audioFormat === 0xfffe) {
        // WAVE_FORMAT_EXTENSIBLE: o formato real está no GUID.
        if (chunkSize < 40) fail("unsupported", "extensible curto");
        if (chunkStart + 40 > bytes.length) {
          if (total > bytes.length) fail("need-more", "fmt extensible incompleto");
          fail("invalid", "fmt extensible truncado");
        }
        validBitsPerSample = u16(chunkStart + 18) || bitsPerSample;
        audioFormat = u16(chunkStart + 24);
      }
      let format: WavSampleFormat;
      if (audioFormat === 1) format = "pcm";
      else if (audioFormat === 3) format = "float";
      else fail("unsupported", `codec WAV ${audioFormat} fora da cobertura`);
      fmt = {
        format: format!,
        channels,
        sampleRate,
        bitsPerSample,
        validBitsPerSample,
        blockAlign,
      };
      if (dataOffset >= 0) break;
    } else if (chunkTag === "data") {
      dataOffset = chunkStart;
      if (chunkSize === 0xffffffff && rf64DataLength >= 0) {
        dataLength = rf64DataLength;
      } else if (chunkSize === 0xffffffff) {
        // Placeholder de gravador em fluxo (sem RF64/ds64): tamanho
        // 0xFFFFFFFF quer dizer "até o fim do arquivo", não 4 GB de
        // áudio — tratar como tamanho real recusava WAV válido como
        // truncado.
        dataLength = Math.max(0, total - chunkStart);
      } else {
        dataLength = chunkSize;
      }
      if (fmt) break;
      // fmt depois do data é raro: só dá para continuar a varredura se
      // o data couber no que já foi lido; senão, quem chama decide
      // (ler mais ou cair para o decodeAudioData). Com placeholder o
      // data vai até o fim: não há fmt depois dele.
      if (chunkSize === 0xffffffff || chunkStart + chunkSize > bytes.length) {
        fail("need-more", "fmt depois de um data grande");
      }
    }
    if (chunkSize === 0xffffffff) break;
    offset = chunkStart + chunkSize + (chunkSize % 2);
  }

  if (!fmt) {
    if (total > bytes.length && offset + 8 > bytes.length) {
      fail("need-more", "fmt ainda não apareceu");
    }
    fail("invalid", "WAV sem fmt");
  }
  if (dataOffset < 0) {
    if (total > bytes.length) fail("need-more", "data ainda não apareceu");
    fail("invalid", "WAV sem data");
  }
  const info = fmt!;
  const bytesPerSample = Math.ceil(info.bitsPerSample / 8);
  if (
    info.channels < 1 ||
    info.channels > 32 ||
    info.sampleRate < 8000 ||
    info.sampleRate > 96000 ||
    info.blockAlign < info.channels * bytesPerSample
  ) {
    fail(
      "unsupported",
      `WAV fora da cobertura (${info.channels} canais, ${info.sampleRate} Hz)`
    );
  }
  if (
    (info.format === "pcm" &&
      ![8, 16, 24, 32].includes(info.bitsPerSample)) ||
    (info.format === "float" && ![32, 64].includes(info.bitsPerSample))
  ) {
    fail("unsupported", `${info.bitsPerSample} bits fora da cobertura`);
  }
  if (dataOffset + dataLength > total) {
    fail(
      "truncated",
      "data maior que o arquivo",
      "o arquivo WAV está truncado (cortado antes do fim do áudio)"
    );
  }
  const frames = Math.floor(dataLength / info.blockAlign);
  if (frames <= 0) {
    fail("invalid", "WAV sem amostras", "o arquivo WAV não tem áudio");
  }
  return {
    ...info,
    dataOffset,
    dataLength: frames * info.blockAlign,
    frames,
    bigEndian,
  };
}

/**
 * Converte um pedaço do chunk data (alinhado em frames) para os canais
 * Float32 de saída a partir de `startFrame`. Laços especializados por
 * formato/canais: é o caminho quente da importação de WAV grandes.
 * Função autossuficiente (serializada para o worker).
 */
export function convertWavChunk(
  bytes: Uint8Array,
  header: WavHeader,
  output: Float32Array[],
  startFrame: number
): number {
  const channels = header.channels;
  const blockAlign = header.blockAlign;
  const frames = Math.min(
    Math.floor(bytes.length / blockAlign),
    output[0].length - startFrame
  );
  if (frames <= 0) return 0;
  const bits = header.bitsPerSample;
  const bigEndian = header.bigEndian;
  const packed = blockAlign === channels * Math.ceil(bits / 8);

  if (header.format === "float" && bits === 32 && !bigEndian && packed && bytes.byteOffset % 4 === 0) {
    const view = new Float32Array(
      bytes.buffer,
      bytes.byteOffset,
      frames * channels
    );
    // Float pode trazer NaN/Infinity (arquivo defeituoso): viram
    // silêncio, senão contaminam mixer, medidores e exportação.
    if (channels === 1) {
      const out = output[0];
      for (let i = 0; i < frames; i++) {
        const v = view[i];
        out[startFrame + i] = Number.isFinite(v) ? v : 0;
      }
    } else if (channels === 2) {
      const left = output[0];
      const right = output[1];
      for (let i = 0, j = startFrame; i < frames; i++, j++) {
        const l = view[i * 2];
        const r = view[i * 2 + 1];
        left[j] = Number.isFinite(l) ? l : 0;
        right[j] = Number.isFinite(r) ? r : 0;
      }
    } else {
      for (let c = 0; c < channels; c++) {
        const out = output[c];
        for (let i = 0; i < frames; i++) {
          const v = view[i * channels + c];
          out[startFrame + i] = Number.isFinite(v) ? v : 0;
        }
      }
    }
    return frames;
  }

  if (header.format === "pcm" && bits === 16 && !bigEndian && packed && bytes.byteOffset % 2 === 0) {
    const view = new Int16Array(
      bytes.buffer,
      bytes.byteOffset,
      frames * channels
    );
    const scale = 1 / 32768;
    if (channels === 1) {
      const out = output[0];
      for (let i = 0; i < frames; i++) out[startFrame + i] = view[i] * scale;
    } else if (channels === 2) {
      const left = output[0];
      const right = output[1];
      for (let i = 0, j = startFrame; i < frames; i++, j++) {
        left[j] = view[i * 2] * scale;
        right[j] = view[i * 2 + 1] * scale;
      }
    } else {
      for (let c = 0; c < channels; c++) {
        const out = output[c];
        for (let i = 0; i < frames; i++) {
          out[startFrame + i] = view[i * channels + c] * scale;
        }
      }
    }
    return frames;
  }

  if (header.format === "pcm" && bits === 32 && !bigEndian && packed && bytes.byteOffset % 4 === 0) {
    const view = new Int32Array(
      bytes.buffer,
      bytes.byteOffset,
      frames * channels
    );
    const scale = 1 / 2147483648;
    for (let c = 0; c < channels; c++) {
      const out = output[c];
      for (let i = 0; i < frames; i++) {
        out[startFrame + i] = view[i * channels + c] * scale;
      }
    }
    return frames;
  }

  if (header.format === "pcm" && bits === 24 && !bigEndian && packed) {
    // 24 bits é o formato típico dos WAV grandes de estúdio: um laço
    // intercalado só (medido ~35% mais rápido que canal por canal).
    const scale = 1 / 8388608;
    if (channels === 1) {
      const out = output[0];
      let pos = 0;
      for (let i = 0; i < frames; i++, pos += 3) {
        const v = bytes[pos] | (bytes[pos + 1] << 8) | (bytes[pos + 2] << 16);
        out[startFrame + i] = ((v << 8) >> 8) * scale;
      }
    } else if (channels === 2) {
      const left = output[0];
      const right = output[1];
      let pos = 0;
      for (let i = 0, j = startFrame; i < frames; i++, j++, pos += 6) {
        let v = bytes[pos] | (bytes[pos + 1] << 8) | (bytes[pos + 2] << 16);
        left[j] = ((v << 8) >> 8) * scale;
        v = bytes[pos + 3] | (bytes[pos + 4] << 8) | (bytes[pos + 5] << 16);
        right[j] = ((v << 8) >> 8) * scale;
      }
    } else {
      for (let c = 0; c < channels; c++) {
        const out = output[c];
        let pos = c * 3;
        for (let i = 0; i < frames; i++, pos += blockAlign) {
          const v =
            bytes[pos] | (bytes[pos + 1] << 8) | (bytes[pos + 2] << 16);
          out[startFrame + i] = ((v << 8) >> 8) * scale;
        }
      }
    }
    return frames;
  }

  // Caminho geral: 24 bits, 8 bits, float 64, big-endian, blockAlign
  // com folga. Ainda assim um laço só, sem DataView por amostra.
  const bytesPerSample = Math.ceil(bits / 8);
  for (let c = 0; c < channels; c++) {
    const out = output[c];
    let pos = c * bytesPerSample;
    if (header.format === "pcm" && bits === 24) {
      const scale = 1 / 8388608;
      for (let i = 0; i < frames; i++, pos += blockAlign) {
        const v = bigEndian
          ? (bytes[pos] << 16) | (bytes[pos + 1] << 8) | bytes[pos + 2]
          : bytes[pos] | (bytes[pos + 1] << 8) | (bytes[pos + 2] << 16);
        out[startFrame + i] = ((v << 8) >> 8) * scale;
      }
    } else if (header.format === "pcm" && bits === 16) {
      const scale = 1 / 32768;
      for (let i = 0; i < frames; i++, pos += blockAlign) {
        const v = bigEndian
          ? (bytes[pos] << 8) | bytes[pos + 1]
          : bytes[pos] | (bytes[pos + 1] << 8);
        out[startFrame + i] = ((v << 16) >> 16) * scale;
      }
    } else if (header.format === "pcm" && bits === 32) {
      const scale = 1 / 2147483648;
      for (let i = 0; i < frames; i++, pos += blockAlign) {
        const v = bigEndian
          ? (bytes[pos] << 24) |
            (bytes[pos + 1] << 16) |
            (bytes[pos + 2] << 8) |
            bytes[pos + 3]
          : bytes[pos] |
            (bytes[pos + 1] << 8) |
            (bytes[pos + 2] << 16) |
            (bytes[pos + 3] << 24);
        out[startFrame + i] = v * scale;
      }
    } else if (header.format === "pcm" && bits === 8) {
      // PCM de 8 bits no WAV é sem sinal, centrado em 128.
      for (let i = 0; i < frames; i++, pos += blockAlign) {
        out[startFrame + i] = (bytes[pos] - 128) / 128;
      }
    } else {
      // Float 32 big-endian ou float 64: DataView é o caminho seguro.
      const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
      const little = !bigEndian;
      if (bits === 32) {
        for (let i = 0; i < frames; i++, pos += blockAlign) {
          const v = view.getFloat32(pos, little);
          out[startFrame + i] = Number.isFinite(v) ? v : 0;
        }
      } else {
        for (let i = 0; i < frames; i++, pos += blockAlign) {
          const v = view.getFloat64(pos, little);
          out[startFrame + i] = Number.isFinite(v) ? v : 0;
        }
      }
    }
  }
  return frames;
}

/** Picos da forma de onda (mesma amostragem do computePeaks). */
export function computeWavPeaks(
  channels: Float32Array[],
  buckets = 64
): number[] {
  const length = channels[0]?.length ?? 0;
  if (length === 0) return Array.from({ length: buckets }, () => 0);
  const peaks: number[] = [];
  const perBucket = Math.max(1, Math.floor(length / buckets));
  for (let b = 0; b < buckets; b++) {
    let peak = 0;
    const from = b * perBucket;
    const to = Math.min(length, from + perBucket);
    const step = Math.max(1, Math.floor((to - from) / 2000));
    for (const channel of channels) {
      for (let i = from; i < to; i += step) {
        const v = Math.abs(channel[i]);
        if (Number.isFinite(v) && v > peak) peak = v;
      }
    }
    peaks.push(Math.min(1, Math.max(0, peak)));
  }
  return peaks;
}

/** Decodifica um WAV inteiro já em memória (testes e fallback). */
export function decodeWavArrayBuffer(data: ArrayBuffer): WavDecoded {
  const bytes = new Uint8Array(data);
  const header = parseWavHeader(bytes, bytes.length);
  const channels = Array.from(
    { length: header.channels },
    () => new Float32Array(header.frames)
  );
  convertWavChunk(
    bytes.subarray(header.dataOffset, header.dataOffset + header.dataLength),
    header,
    channels,
    0
  );
  return {
    channels,
    sampleRate: header.sampleRate,
    frames: header.frames,
    duration: header.frames / header.sampleRate,
    peaks: computeWavPeaks(channels),
  };
}

/**
 * Fonte do worker de importação de WAV (Blob, sem dependência): recebe
 * o File (referência, sem copiar o arquivo), lê o cabeçalho e depois o
 * data em fatias de ~16 MB convertendo para Float32, e devolve os
 * canais transferidos. Nunca guarda o arquivo bruto inteiro.
 */
export function wavWorkerSource(): string {
  return [
    parseWavHeader.toString(),
    convertWavChunk.toString(),
    computeWavPeaks.toString(),
    `var parseWavHeader = ${parseWavHeader.name};`,
    `var convertWavChunk = ${convertWavChunk.name};`,
    `var computeWavPeaks = ${computeWavPeaks.name};`,
    `
self.onmessage = async function (event) {
  var data = event.data || {};
  var id = data.id;
  try {
    var file = data.file;
    var header = null;
    var headerBytes = Math.min(file.size, 1048576);
    for (;;) {
      var head = new Uint8Array(
        await file.slice(0, headerBytes).arrayBuffer()
      );
      try {
        header = parseWavHeader(head, file.size);
        break;
      } catch (error) {
        if (
          error && error.code === "need-more" &&
          headerBytes < file.size && headerBytes < 16777216
        ) {
          headerBytes = Math.min(file.size, headerBytes * 4);
          continue;
        }
        throw error;
      }
    }
    var channels = [];
    for (var c = 0; c < header.channels; c++) {
      channels.push(new Float32Array(header.frames));
    }
    var sliceFrames = Math.max(
      1,
      Math.floor((16 * 1024 * 1024) / header.blockAlign)
    );
    var frame = 0;
    while (frame < header.frames) {
      var count = Math.min(sliceFrames, header.frames - frame);
      var from = header.dataOffset + frame * header.blockAlign;
      var chunk = new Uint8Array(
        await file.slice(from, from + count * header.blockAlign).arrayBuffer()
      );
      var converted = convertWavChunk(chunk, header, channels, frame);
      if (converted <= 0) {
        var truncated = new Error("leitura curta no data");
        truncated.code = "truncated";
        truncated.userMessage =
          "o arquivo WAV está truncado (cortado antes do fim do áudio)";
        throw truncated;
      }
      frame += converted;
    }
    var buffers = channels.map(function (ch) { return ch.buffer; });
    self.postMessage(
      {
        id: id,
        ok: true,
        sampleRate: header.sampleRate,
        frames: header.frames,
        peaks: computeWavPeaks(channels),
        buffers: buffers,
      },
      buffers
    );
  } catch (error) {
    self.postMessage({
      id: id,
      ok: false,
      code: (error && error.code) || "error",
      message: String((error && error.message) || error),
      userMessage: (error && error.userMessage) || null,
    });
  }
};
`,
  ].join("\n");
}

export { makeWavError };
