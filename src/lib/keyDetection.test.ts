import {
  detectKeyFromChroma,
  detectKeyFromTracks,
  isNonTonalTrackName,
  keyName,
  transposedKeyName,
} from "./keyDetection";

const SR = 44100;

function freq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/** Renderiza acordes (cada um `seconds`) com baixo na fundamental. */
function renderChords(
  chords: number[][],
  secondsEach = 1.2,
  harmonics = true
): Float32Array {
  const total = Math.floor(chords.length * secondsEach * SR);
  const out = new Float32Array(total);
  chords.forEach((chord, index) => {
    const start = Math.floor(index * secondsEach * SR);
    const count = Math.floor(secondsEach * SR);
    const notes = [chord[0] - 12, ...chord];
    for (const midi of notes) {
      const f = freq(midi);
      const amp = midi === chord[0] - 12 ? 0.3 : 0.18;
      for (let i = 0; i < count; i++) {
        const t = i / SR;
        const env = Math.min(1, i / (0.02 * SR)) * (1 - 0.3 * (i / count));
        let sample = Math.sin(2 * Math.PI * f * t);
        if (harmonics) {
          sample += 0.45 * Math.sin(2 * Math.PI * f * 2 * t);
          sample += 0.2 * Math.sin(2 * Math.PI * f * 3 * t);
          sample += 0.1 * Math.sin(2 * Math.PI * f * 4 * t);
        }
        out[start + i] += amp * env * sample;
      }
    }
  });
  return out;
}

// Acordes como notas MIDI (Dó central = 60).
const C = [60, 64, 67];
const Am = [57, 60, 64];
const F = [53, 57, 60];
const G = [55, 59, 62];
const Dm = [50, 53, 57];
const E = [52, 56, 59];
const Fs = [54, 58, 61];
const B = [47, 51, 54];
const Cs = [49, 53, 56];
const D = [50, 54, 57];
const A = [57, 61, 64];

describe("detecção de tom", () => {
  it("detecta Dó maior numa progressão C–Am–F–G", () => {
    const audio = renderChords([C, Am, F, G, C, Am, F, G]);
    const result = detectKeyFromTracks([
      { channels: [audio, audio], sampleRate: SR },
    ]);
    expect(result?.name).toBe("Dó maior");
    expect(result?.correlation).toBeGreaterThan(0.7);
  });

  it("detecta Dó maior com piano e baixo em faixas separadas", () => {
    const piano = renderChords([C, Am, F, G, C, Am, F, G]);
    const baixo = renderChords(
      [C, Am, F, G, C, Am, F, G].map((c) => [c[0] - 12]),
      1.2,
      false
    );
    const result = detectKeyFromTracks([
      { channels: [piano], sampleRate: SR },
      { channels: [baixo], sampleRate: SR },
    ]);
    expect(result?.name).toBe("Dó maior");
  });

  it("detecta Lá menor numa progressão Am–Dm–E–Am", () => {
    const audio = renderChords([Am, Dm, E, Am, Am, Dm, E, Am]);
    const result = detectKeyFromTracks([
      { channels: [audio], sampleRate: SR },
    ]);
    expect(result?.name).toBe("Lá menor");
  });

  it("detecta Fá# maior numa progressão F#–B–C#–F#", () => {
    const audio = renderChords([Fs, B, Cs, Fs, Fs, B, Cs, Fs]);
    const result = detectKeyFromTracks([
      { channels: [audio], sampleRate: SR },
    ]);
    expect(result?.name).toBe("Fá# maior");
  });

  it("detecta Ré maior somando várias faixas (baixo + acordes + melodia)", () => {
    const chords = renderChords([D, G, A, D, D, G, A, D]);
    const bass = renderChords(
      [D, G, A, D, D, G, A, D].map((c) => [c[0] - 12]),
      1.2,
      false
    );
    const melody = renderChords(
      [[74], [71], [73], [74], [76], [74], [73], [74]],
      1.2,
      false
    );
    const result = detectKeyFromTracks([
      { channels: [chords], sampleRate: SR },
      { channels: [bass], sampleRate: SR },
      { channels: [melody], sampleRate: SR },
    ]);
    expect(result?.name).toBe("Ré maior");
  });

  it("silêncio não inventa tom", () => {
    const silence = new Float32Array(SR * 4);
    expect(
      detectKeyFromTracks([{ channels: [silence], sampleRate: SR }])
    ).toBeNull();
  });

  it("ruído branco não inventa tom", () => {
    const noise = new Float32Array(SR * 6);
    let seed = 1234567;
    for (let i = 0; i < noise.length; i++) {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      noise[i] = (seed / 2147483648 - 0.5) * 0.6;
    }
    expect(
      detectKeyFromTracks([{ channels: [noise], sampleRate: SR }])
    ).toBeNull();
  });

  it("clique percussivo sozinho não inventa tom", () => {
    const click = new Float32Array(SR * 8);
    for (let beat = 0; beat < 16; beat++) {
      const start = Math.floor(beat * 0.5 * SR);
      for (let i = 0; i < 900 && start + i < click.length; i++) {
        click[start + i] =
          Math.sin(2 * Math.PI * 1568 * (i / SR)) * Math.exp(-i / 120) * 0.7;
      }
    }
    expect(
      detectKeyFromTracks([{ channels: [click], sampleRate: SR }])
    ).toBeNull();
  });

  it("cromagrama chapado ou vazio vira null", () => {
    expect(detectKeyFromChroma(new Array(12).fill(1))).toBeNull();
    expect(detectKeyFromChroma(new Array(12).fill(0))).toBeNull();
    expect(detectKeyFromChroma([])).toBeNull();
  });

  it("nomes em pt-BR e transposição pelos semitons", () => {
    expect(keyName(9, "maior")).toBe("Lá maior");
    expect(keyName(6, "menor")).toBe("Fá# menor");
    expect(keyName(-1, "maior")).toBe("Si maior");
    const detection = {
      root: 9,
      mode: "maior" as const,
      name: "Lá maior",
      correlation: 0.9,
      margin: 0.1,
      confidence: "alta" as const,
    };
    expect(transposedKeyName(detection, 2)).toBe("Si maior");
    expect(transposedKeyName(detection, -3)).toBe("Fá# maior");
    expect(transposedKeyName(detection, 12)).toBe("Lá maior");
  });

  it("faixas de clique/guia ficam fora da análise pelo nome", () => {
    expect(isNonTonalTrackName("click")).toBe(true);
    expect(isNonTonalTrackName("Clique 120")).toBe(true);
    expect(isNonTonalTrackName("metrônomo")).toBe(true);
    expect(isNonTonalTrackName("VOZ GUIA")).toBe(true);
    expect(isNonTonalTrackName("piano")).toBe(false);
    expect(isNonTonalTrackName("baixo")).toBe(false);
  });
});

describe("regressões QA rodada 2 — tom: percussão fora", () => {
  it("click2/drums01/bateria fora da análise de tom", () => {
    for (const name of ["click2", "drums01", "bateria", "01-click", "voz guia"]) {
      expect(isNonTonalTrackName(name)).toBe(true);
    }
    expect(isNonTonalTrackName("piano")).toBe(false);
    expect(isNonTonalTrackName("guitarra")).toBe(false);
  });
});
