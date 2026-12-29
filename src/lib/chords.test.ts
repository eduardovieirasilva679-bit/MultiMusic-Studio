import {
  analyzeChords,
  chordLabel,
  chordSegmentsFromWindows,
  estimateChord,
  isPercussionTrackName,
} from "./chords";

const SR = 44100;
function chordTone(freqs: number[], seconds: number): Float32Array {
  const out = new Float32Array(Math.round(SR * seconds));
  for (let i = 0; i < out.length; i++) {
    let v = 0;
    for (const f of freqs) v += 0.22 * Math.sin((2 * Math.PI * f * i) / SR);
    out[i] = v;
  }
  return out;
}

describe("acordes tocando (estimativa)", () => {
  it("rótulos com transposição do quadrado de tom", () => {
    expect(chordLabel(9, "menor")).toBe("Am");
    expect(chordLabel(9, "menor", 2)).toBe("Bm");
    expect(chordLabel(5, "maior")).toBe("F");
    expect(chordLabel(7, "7")).toBe("G7");
    expect(chordLabel(2, "m7")).toBe("Dm7");
  });

  it("percussão/click fora da análise", () => {
    expect(isPercussionTrackName("drums")).toBe(true);
    expect(isPercussionTrackName("bateria")).toBe(true);
    expect(isPercussionTrackName("click")).toBe(true);
    expect(isPercussionTrackName("piano")).toBe(false);
    expect(isPercussionTrackName("guitar_acoustic")).toBe(false);
  });

  it("cromagrama de Am estima Am; de F estima F", () => {
    const am = new Array(12).fill(0.02);
    am[9] = 1; am[0] = 0.8; am[4] = 0.85;
    expect(estimateChord(am)).toMatchObject({ root: 9, quality: "menor" });
    const f = new Array(12).fill(0.02);
    f[5] = 1; f[9] = 0.8; f[0] = 0.85;
    expect(estimateChord(f)).toMatchObject({ root: 5, quality: "maior" });
  });

  it("progressão Am–F–C–G detectada na ordem", async () => {
    const parts = [
      chordTone([110, 220, 261.63, 329.63], 4), // Am
      chordTone([87.31, 174.61, 220, 261.63], 4), // F
      chordTone([130.81, 196, 261.63, 329.63], 4), // C
      chordTone([98, 196, 246.94, 293.66], 4), // G
    ];
    const total = parts.reduce((s, p) => s + p.length, 0);
    const mix = new Float32Array(total);
    let offset = 0;
    for (const part of parts) {
      mix.set(part, offset);
      offset += part.length;
    }
    const segments = await analyzeChords(
      [{ channels: [mix], sampleRate: SR, musicalToBufferTime: (t) => t }],
      16
    );
    const labels = segments.map((s) => chordLabel(s.root, s.quality));
    // Ordem principal sem repetir vizinhos.
    const order = labels.filter((l, i) => i === 0 || l !== labels[i - 1]);
    expect(order.slice(0, 4)).toEqual(["Am", "F", "C", "G"]);
  });

  it("suavização não pisca com uma janela errada no meio", () => {
    const am = new Array(12).fill(0.02);
    am[9] = 1; am[0] = 0.8; am[4] = 0.85;
    const f = new Array(12).fill(0.02);
    f[5] = 1; f[9] = 0.8; f[0] = 0.85;
    const windows = [am, am, f, am, am].map((chroma, i) => ({
      time: i * 0.5,
      chroma,
    }));
    const segments = chordSegmentsFromWindows(windows, 0.5, 2.5);
    expect(segments).toHaveLength(1);
    expect(chordLabel(segments[0].root, segments[0].quality)).toBe("Am");
  });
});

describe("regressões QA rodada 2 — percussão com número colado", () => {
  it("click2/drums01 são percussão", () => {
    for (const name of ["click2", "click2.wav", "drums01", "01-bateria", "click_02", "DRUMS 2", "bateria01.wav"]) {
      expect(isPercussionTrackName(name)).toBe(true);
    }
    for (const name of ["piano", "guitarra", "violao2", "teclado01"]) {
      expect(isPercussionTrackName(name)).toBe(false);
    }
  });
});
