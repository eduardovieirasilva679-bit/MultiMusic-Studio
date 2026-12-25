import {
  AUDIO_FILE_ACCEPT,
  audioFormatLabel,
  fileExtension,
  isSupportedAudioFileName,
  trackBaseName,
  undecodableMessage,
  unsupportedFormatMessage,
} from "./audioFormats";

describe("formatos de áudio aceitos na importação", () => {
  it("aceita WAV, MP3, M4A/AAC, OGG, FLAC e áudio de MP4/MOV", () => {
    [
      "teclado.wav",
      "bateria.mp3",
      "baixo.m4a",
      "voz.aac",
      "violao.ogg",
      "guitarra.oga",
      "piano.flac",
      "show.mp4",
      "ensaio.mov",
      "pad.webm",
      "coro.opus",
      "cordas.aiff",
    ].forEach((name) => expect(isSupportedAudioFileName(name)).toBe(true));
  });

  it("aceita extensão em maiúsculas e com espaços ao redor", () => {
    expect(isSupportedAudioFileName("TECLADO.MP3")).toBe(true);
    expect(isSupportedAudioFileName("baixo.Wav")).toBe(true);
    expect(fileExtension(" voz.M4A ")).toBe("m4a");
  });

  it("recusa extensões que não são de áudio tentado", () => {
    ["letra.txt", "capa.jpg", "projeto.zip", "sem-extensao", "musica."].forEach(
      (name) => expect(isSupportedAudioFileName(name)).toBe(false)
    );
  });

  it("nome da faixa sai sem a extensão, qualquer que seja o formato", () => {
    expect(trackBaseName("teclado.mp3")).toBe("teclado");
    expect(trackBaseName("baixo.final.m4a")).toBe("baixo.final");
    expect(trackBaseName("voz.wav")).toBe("voz");
    expect(trackBaseName(".mp3")).toBe("Faixa");
  });

  it("accept do seletor é amplo: audio/* mais extensões explícitas", () => {
    expect(AUDIO_FILE_ACCEPT).toContain("audio/*");
    [".wav", ".mp3", ".m4a", ".aac", ".ogg", ".oga", ".flac", ".mp4", ".mov"].forEach(
      (ext) => expect(AUDIO_FILE_ACCEPT).toContain(ext)
    );
  });

  it("mensagens de recusa em pt-BR nomeiam o arquivo e o motivo", () => {
    expect(unsupportedFormatMessage("letra.txt")).toContain("letra.txt");
    expect(unsupportedFormatMessage("letra.txt")).toContain("MP3");
    expect(undecodableMessage("falso.mp3")).toContain("falso.mp3");
    expect(undecodableMessage("falso.mp3")).toContain("decodificar");
    expect(audioFormatLabel("teclado.mp3")).toBe("MP3");
    expect(audioFormatLabel("sem-extensao")).toBe("áudio");
  });
});
