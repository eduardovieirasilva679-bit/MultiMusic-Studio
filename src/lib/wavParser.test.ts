import {
  decodeWavArrayBuffer,
  parseWavHeader,
  wavWorkerSource,
} from "./wavParser";
import type { WavError } from "./wavParser";

/** Monta um WAV em memória com as amostras dadas (intercaladas). */
function buildWav(options: {
  format?: number;
  channels?: number;
  sampleRate?: number;
  bits?: number;
  samples: number[];
  extensible?: boolean;
  extraChunk?: boolean;
  declaredDataBytes?: number;
}): ArrayBuffer {
  const format = options.format ?? 1;
  const channels = options.channels ?? 2;
  const sampleRate = options.sampleRate ?? 48000;
  const bits = options.bits ?? 16;
  const bytesPerSample = Math.ceil(bits / 8);
  const blockAlign = channels * bytesPerSample;
  const frames = Math.floor(options.samples.length / channels);
  const dataBytes = frames * blockAlign;
  const fmtSize = options.extensible ? 40 : 16;
  const extra = options.extraChunk ? 8 + 5 + 1 : 0; // chunk ímpar + pad
  const total = 12 + 8 + fmtSize + extra + 8 + dataBytes;
  const buffer = new ArrayBuffer(total);
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  const tag = (offset: number, text: string) => {
    for (let i = 0; i < 4; i++) bytes[offset + i] = text.charCodeAt(i);
  };
  tag(0, "RIFF");
  view.setUint32(4, total - 8, true);
  tag(8, "WAVE");
  let offset = 12;
  tag(offset, "fmt ");
  view.setUint32(offset + 4, fmtSize, true);
  const fmt = offset + 8;
  view.setUint16(fmt, options.extensible ? 0xfffe : format, true);
  view.setUint16(fmt + 2, channels, true);
  view.setUint32(fmt + 4, sampleRate, true);
  view.setUint32(fmt + 8, sampleRate * blockAlign, true);
  view.setUint16(fmt + 12, blockAlign, true);
  view.setUint16(fmt + 14, bits, true);
  if (options.extensible) {
    view.setUint16(fmt + 16, 22, true); // cbSize
    view.setUint16(fmt + 18, bits, true); // validBits
    view.setUint32(fmt + 20, 0x3, true); // channel mask
    view.setUint16(fmt + 24, format, true); // subformat GUID (início)
    // Restante do GUID padrão KSDATAFORMAT.
    const guidTail = [
      0x00, 0x00, 0x10, 0x00, 0x80, 0x00, 0x00, 0xaa, 0x00, 0x38, 0x9b, 0x71,
    ];
    guidTail.forEach((b, i) => {
      bytes[fmt + 28 + i] = b;
    });
  }
  offset = fmt + fmtSize;
  if (options.extraChunk) {
    tag(offset, "LIST");
    view.setUint32(offset + 4, 5, true);
    offset += 8 + 5 + 1;
  }
  tag(offset, "data");
  view.setUint32(offset + 4, options.declaredDataBytes ?? dataBytes, true);
  let pos = offset + 8;
  for (const sample of options.samples) {
    if (format === 3 && bits === 32) {
      view.setFloat32(pos, sample, true);
    } else if (format === 3 && bits === 64) {
      view.setFloat64(pos, sample, true);
    } else if (bits === 16) {
      view.setInt16(pos, Math.round(sample * 32768), true);
    } else if (bits === 24) {
      const v = Math.round(sample * 8388608);
      bytes[pos] = v & 0xff;
      bytes[pos + 1] = (v >> 8) & 0xff;
      bytes[pos + 2] = (v >> 16) & 0xff;
    } else if (bits === 32) {
      view.setInt32(pos, Math.round(sample * 2147483648), true);
    } else if (bits === 8) {
      bytes[pos] = Math.round(sample * 128) + 128;
    }
    pos += bytesPerSample;
  }
  return buffer;
}

describe("parser WAV rápido", () => {
  it("16 bits estéreo 48 kHz: canais, taxa, duração e amostras fiéis", () => {
    const samples = [0, 0.5, -0.5, 1 - 1 / 32768, 0.25, -1];
    const decoded = decodeWavArrayBuffer(buildWav({ samples }));
    expect(decoded.sampleRate).toBe(48000);
    expect(decoded.frames).toBe(3);
    expect(decoded.duration).toBeCloseTo(3 / 48000, 9);
    expect(Array.from(decoded.channels[0])).toEqual([0, -0.5, 0.25]);
    expect(decoded.channels[1][0]).toBeCloseTo(0.5, 6);
    expect(decoded.channels[1][1]).toBeCloseTo(1, 4);
    expect(decoded.channels[1][2]).toBe(-1);
  });

  it("24 bits mono 44,1 kHz com chunk extra ímpar antes do data", () => {
    const decoded = decodeWavArrayBuffer(
      buildWav({
        channels: 1,
        sampleRate: 44100,
        bits: 24,
        samples: [0.5, -0.25, 0.123456],
        extraChunk: true,
      })
    );
    expect(decoded.channels).toHaveLength(1);
    expect(decoded.sampleRate).toBe(44100);
    expect(decoded.channels[0][0]).toBeCloseTo(0.5, 6);
    expect(decoded.channels[0][1]).toBeCloseTo(-0.25, 6);
    expect(decoded.channels[0][2]).toBeCloseTo(0.123456, 5);
  });

  it("float 32 e float 64 mantêm os valores", () => {
    const f32 = decodeWavArrayBuffer(
      buildWav({ format: 3, bits: 32, samples: [0.1, -0.2, 0.3, -0.4] })
    );
    expect(f32.channels[0][0]).toBeCloseTo(0.1, 6);
    expect(f32.channels[1][1]).toBeCloseTo(-0.4, 6);
    const f64 = decodeWavArrayBuffer(
      buildWav({ format: 3, bits: 64, channels: 1, samples: [0.123456789] })
    );
    expect(f64.channels[0][0]).toBeCloseTo(0.123456789, 6);
  });

  it("32 bits PCM e 8 bits PCM", () => {
    const pcm32 = decodeWavArrayBuffer(
      buildWav({ bits: 32, channels: 1, samples: [0.5, -0.5] })
    );
    expect(pcm32.channels[0][0]).toBeCloseTo(0.5, 6);
    const pcm8 = decodeWavArrayBuffer(
      buildWav({ bits: 8, channels: 1, samples: [0, 0.5, -1] })
    );
    expect(Array.from(pcm8.channels[0])).toEqual([0, 0.5, -1]);
  });

  it("multicanal e WAVE_FORMAT_EXTENSIBLE", () => {
    const decoded = decodeWavArrayBuffer(
      buildWav({
        channels: 4,
        bits: 24,
        sampleRate: 96000,
        extensible: true,
        samples: [0.1, 0.2, 0.3, 0.4, -0.1, -0.2, -0.3, -0.4],
      })
    );
    expect(decoded.channels).toHaveLength(4);
    expect(decoded.sampleRate).toBe(96000);
    expect(decoded.channels[3][0]).toBeCloseTo(0.4, 5);
    expect(decoded.channels[0][1]).toBeCloseTo(-0.1, 5);
  });

  it("WAV truncado é recusado com motivo, sem salvamento silencioso", () => {
    const wav = buildWav({
      samples: [0.1, 0.2, 0.3, 0.4],
      declaredDataBytes: 1024 * 1024,
    });
    let caught: WavError | null = null;
    try {
      decodeWavArrayBuffer(wav);
    } catch (error) {
      caught = error as WavError;
    }
    expect(caught?.code).toBe("truncated");
    expect(caught?.userMessage).toMatch(/truncado/);
  });

  it("codec fora da cobertura pede fallback; não-WAV também", () => {
    const adpcm = buildWav({ format: 2, samples: [0, 0] });
    expect(() => decodeWavArrayBuffer(adpcm)).toThrow(
      expect.objectContaining({ code: "unsupported" })
    );
    const mp3ish = new Uint8Array([0x49, 0x44, 0x33, 0, 0, 0, 0, 0, 0, 0, 0, 0]).buffer as ArrayBuffer;
    expect(() => decodeWavArrayBuffer(mp3ish)).toThrow(
      expect.objectContaining({ code: "not-wav" })
    );
  });

  it("cabeçalho parcial pede mais bytes em vez de recusar", () => {
    const wav = new Uint8Array(
      buildWav({ samples: [0.1, 0.2], extraChunk: true })
    );
    expect(() => parseWavHeader(wav.subarray(0, 20), wav.length)).toThrow(
      expect.objectContaining({ code: "need-more" })
    );
    const header = parseWavHeader(wav.subarray(0, 64), wav.length);
    expect(header.frames).toBe(1);
    expect(header.sampleRate).toBe(48000);
  });

  it("fidelidade: erro máximo de 1 passo de quantização em 24 bits", () => {
    let seed = 123456789;
    const random = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    const samples = Array.from({ length: 20000 }, () => random() * 2 - 1);
    const decoded = decodeWavArrayBuffer(
      buildWav({ bits: 24, samples })
    );
    let maxError = 0;
    samples.forEach((sample, i) => {
      const channel = decoded.channels[i % 2];
      const value = channel[Math.floor(i / 2)];
      maxError = Math.max(maxError, Math.abs(value - sample));
    });
    expect(maxError).toBeLessThanOrEqual(1 / 8388608 + 1e-9);
  });

  it("fonte do worker é executável e autocontida", () => {
    const source = wavWorkerSource();
    expect(source).toContain("onmessage");
    expect(source).toContain("parseWavHeader");
    // Compila sem executar (sem globais de worker no teste).
    expect(() => new Function(source)).not.toThrow();
  });
});

describe("regressões QA rodada 2 — WAV placeholder e float inválido", () => {
  it("dataSize 0xFFFFFFFF (placeholder de gravador) lê até o fim do arquivo", () => {
    const decoded = decodeWavArrayBuffer(
      buildWav({
        samples: [0.5, -0.5, 0.25, -0.25],
        declaredDataBytes: 0xffffffff,
      })
    );
    expect(decoded.frames).toBe(2);
    expect(decoded.channels[0][0]).toBeCloseTo(0.5, 6);
    expect(decoded.channels[1][1]).toBeCloseTo(-0.25, 6);
  });

  it("float NaN/Infinity viram silêncio, valores bons ficam", () => {
    const decoded = decodeWavArrayBuffer(
      buildWav({
        format: 3,
        bits: 32,
        channels: 1,
        samples: [0.5, Number.NaN, Infinity, -Infinity, -0.25],
      })
    );
    expect(Array.from(decoded.channels[0])).toEqual([0.5, 0, 0, 0, -0.25]);
    const decoded64 = decodeWavArrayBuffer(
      buildWav({
        format: 3,
        bits: 64,
        channels: 1,
        samples: [Number.NaN, 0.25],
      })
    );
    expect(Array.from(decoded64.channels[0])).toEqual([0, 0.25]);
    expect(decoded.peaks.every(Number.isFinite)).toBe(true);
  });
});
