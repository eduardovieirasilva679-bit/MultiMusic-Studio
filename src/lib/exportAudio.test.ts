import {
  EXPORT_FORMATS,
  encodeWav,
  estimatedExportBytes,
  exportFileName,
  exportFormatById,
  supportedExportMime,
} from "./exportAudio";

describe("exportação: WAV codificado pelo app", () => {
  it("gera cabeçalho RIFF/WAVE PCM 16 bits com duração certa", () => {
    const sampleRate = 44100;
    const left = new Float32Array(sampleRate); // 1 segundo
    const right = new Float32Array(sampleRate);
    left[0] = 1;
    right[0] = -1;
    const wav = encodeWav([left, right], sampleRate);
    const view = new DataView(wav);
    const text = (o: number, n: number) =>
      String.fromCharCode(...new Uint8Array(wav, o, n));
    expect(text(0, 4)).toBe("RIFF");
    expect(text(8, 4)).toBe("WAVE");
    expect(view.getUint16(20, true)).toBe(1); // PCM
    expect(view.getUint16(22, true)).toBe(2); // estéreo
    expect(view.getUint32(24, true)).toBe(sampleRate);
    expect(view.getUint16(34, true)).toBe(16);
    expect(view.getUint32(40, true)).toBe(sampleRate * 2 * 2);
    expect(wav.byteLength).toBe(44 + sampleRate * 4);
    expect(view.getInt16(44, true)).toBe(0x7fff); // L = +1
    expect(view.getInt16(46, true)).toBe(-0x8000); // R = -1
  });

  it("limita amostras fora de -1..1 em vez de estourar", () => {
    const wav = encodeWav([new Float32Array([2, -2])], 8000);
    const view = new DataView(wav);
    expect(view.getInt16(44, true)).toBe(0x7fff);
    expect(view.getInt16(46, true)).toBe(-0x8000);
  });
});

describe("exportação: formatos que o aparelho consegue gerar", () => {
  it("WAV está sempre disponível, mesmo sem MediaRecorder", () => {
    expect(supportedExportMime(exportFormatById("wav"), () => false)).toBe(
      "audio/wav"
    );
  });

  it("comprimido só entra se o aparelho declarar o mimeType", () => {
    const chromeLike = (mime: string) =>
      mime.startsWith("audio/ogg") || mime.startsWith("audio/webm");
    expect(supportedExportMime(exportFormatById("ogg"), chromeLike)).toContain(
      "audio/ogg"
    );
    expect(supportedExportMime(exportFormatById("mp3"), chromeLike)).toBeNull();
    expect(supportedExportMime(exportFormatById("m4a"), chromeLike)).toBeNull();
    const safariLike = (mime: string) => mime.startsWith("audio/mp4");
    expect(supportedExportMime(exportFormatById("m4a"), safariLike)).toContain(
      "audio/mp4"
    );
  });

  it("nome do arquivo usa o projeto e a extensão do formato escolhido", () => {
    expect(exportFileName("Meu show", exportFormatById("mp3"))).toBe(
      "Meu show.mp3"
    );
    expect(exportFileName("Meu show.wav", exportFormatById("m4a"))).toBe(
      "Meu show.m4a"
    );
    expect(exportFileName("a/b:c", exportFormatById("wav"))).toBe("a-b-c.wav");
    expect(exportFileName("  ", exportFormatById("ogg"))).toBe("mixagem.ogg");
  });

  it("estimativa de tamanho: WAV bem maior que comprimido", () => {
    const wav = estimatedExportBytes(exportFormatById("wav"), 60, 44100);
    const mp3 = estimatedExportBytes(exportFormatById("mp3"), 60, 44100);
    expect(wav).toBeGreaterThan(mp3 * 4);
    expect(EXPORT_FORMATS.map((f) => f.id)).toEqual([
      "wav",
      "mp3",
      "m4a",
      "ogg",
      "webm",
    ]);
  });
});

describe("regressões QA rodada 2 — exportação WAV", () => {
  it("sampleRate NaN cai para 44100 no cabeçalho", () => {
    const wav = encodeWav([new Float32Array([0.5, Number.NaN, Infinity])], Number.NaN);
    const view = new DataView(wav);
    expect(view.getUint32(24, true)).toBe(44100);
    expect(view.getInt16(44 + 2, true)).toBe(0); // NaN vira silêncio
    expect(view.getInt16(44 + 4, true)).toBe(0x7fff); // Infinity encosta
    expect(estimatedExportBytes(exportFormatById("wav"), Number.NaN, Number.NaN)).toBe(44);
  });

  it("acima de 4 GB recusa com motivo, sem alocar", () => {
    const fake = { length: 0x80000000 } as unknown as Float32Array;
    expect(() => encodeWav([fake, fake], 44100)).toThrow(/4 GB/);
  });
});
