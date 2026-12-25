import {
  timeStretchChannel,
  timeStretchChannels,
  timeStretchChannelsAsync,
} from "./timeStretch";

const SAMPLE_RATE = 44100;

function sine(freq: number, seconds: number, amplitude = 0.7): Float32Array {
  const length = Math.round(SAMPLE_RATE * seconds);
  const out = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    out[i] = amplitude * Math.sin((2 * Math.PI * freq * i) / SAMPLE_RATE);
  }
  return out;
}

/** Frequência dominante por contagem de cruzamentos de zero (trecho central). */
function dominantFrequency(samples: Float32Array): number {
  const start = Math.floor(samples.length * 0.25);
  const end = Math.floor(samples.length * 0.75);
  let crossings = 0;
  for (let i = start + 1; i < end; i++) {
    if ((samples[i - 1] < 0 && samples[i] >= 0) || (samples[i - 1] > 0 && samples[i] <= 0)) {
      crossings++;
    }
  }
  const seconds = (end - start) / SAMPLE_RATE;
  return crossings / 2 / seconds;
}

function peak(samples: Float32Array): number {
  let max = 0;
  for (const v of samples) max = Math.max(max, Math.abs(v));
  return max;
}

describe("timeStretch (WSOLA, preservação de tom)", () => {
  it("razão 1 devolve praticamente o mesmo sinal", () => {
    const input = sine(440, 1);
    const out = timeStretchChannel(input, 1);
    expect(out.length).toBe(input.length);
    let maxDiff = 0;
    for (let i = 0; i < input.length; i++) {
      maxDiff = Math.max(maxDiff, Math.abs(out[i] - input[i]));
    }
    expect(maxDiff).toBeLessThan(1e-6);
  });

  it("acelerar 120→150 BPM encurta a duração na proporção (0,8)", () => {
    const input = sine(440, 2);
    const out = timeStretchChannel(input, 120 / 150);
    expect(out.length).toBe(Math.round(input.length * 0.8));
  });

  it("desacelerar 120→90 BPM alonga a duração na proporção (1,333)", () => {
    const input = sine(440, 2);
    const out = timeStretchChannel(input, 120 / 90);
    expect(out.length).toBe(Math.round(input.length * (120 / 90)));
  });

  it("preserva o tom ao acelerar: 440 Hz continua ~440 Hz (não sobe como fita)", () => {
    const out = timeStretchChannel(sine(440, 2), 120 / 150);
    const freq = dominantFrequency(out);
    // Com playbackRate seria 440 * 1,25 = 550 Hz.
    expect(freq).toBeGreaterThan(420);
    expect(freq).toBeLessThan(460);
  });

  it("preserva o tom ao desacelerar: 440 Hz continua ~440 Hz (não desce como fita)", () => {
    const out = timeStretchChannel(sine(440, 2), 120 / 90);
    const freq = dominantFrequency(out);
    // Com playbackRate seria 440 * 0,75 = 330 Hz.
    expect(freq).toBeGreaterThan(420);
    expect(freq).toBeLessThan(460);
  });

  it("bordas sem NaN e sem clipping absurdo", () => {
    for (const ratio of [0.5, 0.8, 1.333, 2]) {
      const out = timeStretchChannel(sine(220, 1.5, 0.95), ratio);
      expect(out.every((v) => Number.isFinite(v))).toBe(true);
      expect(peak(out)).toBeLessThanOrEqual(1.0001);
      // Nem silêncio: o sinal continua presente.
      expect(peak(out)).toBeGreaterThan(0.5);
    }
  });

  it("estéreo: canais mantêm duração e tom, sem trocar de lado", () => {
    const left = sine(440, 1.5);
    const right = sine(660, 1.5);
    const [outL, outR] = timeStretchChannels([left, right], 0.8);
    expect(outL.length).toBe(outR.length);
    expect(dominantFrequency(outL)).toBeGreaterThan(420);
    expect(dominantFrequency(outL)).toBeLessThan(460);
    expect(dominantFrequency(outR)).toBeGreaterThan(630);
    expect(dominantFrequency(outR)).toBeLessThan(690);
  });

  it("razão fora da faixa é limitada a 0,5–2 de duração", () => {
    const input = sine(440, 1);
    expect(timeStretchChannel(input, 0.1).length).toBe(
      Math.round(input.length * 0.5)
    );
    expect(timeStretchChannel(input, 10).length).toBe(input.length * 2);
  });

  it("versão assíncrona produz o mesmo resultado e respeita cancelamento", async () => {
    const input = sine(440, 1);
    const sync = timeStretchChannel(input, 0.8);
    const asyncOut = await timeStretchChannelsAsync([input], 0.8);
    expect(asyncOut).not.toBeNull();
    expect(asyncOut![0].length).toBe(sync.length);
    expect(dominantFrequency(asyncOut![0])).toBeGreaterThan(420);

    const cancelled = await timeStretchChannelsAsync([sine(440, 3)], 1.5, {
      isCancelled: () => true,
    });
    expect(cancelled).toBeNull();
  });
});

import { transformChannels, pitchFactorFor } from "./timeStretch";

describe("transformação combinada andamento + tom", () => {
  it("só BPM: acelera sem mudar o tom", () => {
    const out = transformChannels([sine(440, 2)], {
      durationRatio: 120 / 150,
      semitones: 0,
    })[0];
    expect(out.length).toBe(Math.round(44100 * 2 * 0.8));
    expect(dominantFrequency(out)).toBeGreaterThan(420);
    expect(dominantFrequency(out)).toBeLessThan(460);
  });

  it("só tom +2: sobe o tom sem mudar a duração", () => {
    const input = sine(440, 2);
    const out = transformChannels([input], {
      durationRatio: 1,
      semitones: 2,
    })[0];
    expect(Math.abs(out.length - input.length)).toBeLessThan(4410);
    const expected = 440 * pitchFactorFor(2); // ~494 Hz
    expect(dominantFrequency(out)).toBeGreaterThan(expected * 0.94);
    expect(dominantFrequency(out)).toBeLessThan(expected * 1.06);
  });

  it("só tom −3: desce o tom mantendo o andamento/duração", () => {
    const input = sine(440, 2);
    const out = transformChannels([input], {
      durationRatio: 1,
      semitones: -3,
    })[0];
    expect(Math.abs(out.length - input.length)).toBeLessThan(4410);
    const expected = 440 * pitchFactorFor(-3); // ~370 Hz
    expect(dominantFrequency(out)).toBeGreaterThan(expected * 0.94);
    expect(dominantFrequency(out)).toBeLessThan(expected * 1.06);
  });

  it("BPM 120→150 com tom +2: duração do BPM e tom do semitom, independentes", () => {
    const input = sine(440, 2);
    const out = transformChannels([input], {
      durationRatio: 120 / 150,
      semitones: 2,
    })[0];
    expect(Math.abs(out.length - input.length * 0.8)).toBeLessThan(4410);
    const expected = 440 * pitchFactorFor(2);
    expect(dominantFrequency(out)).toBeGreaterThan(expected * 0.94);
    expect(dominantFrequency(out)).toBeLessThan(expected * 1.06);
    expect(out.every((v) => Number.isFinite(v))).toBe(true);
    expect(peak(out)).toBeLessThanOrEqual(1.0001);
  });
});

import {
  transformChannels as transformForMeasure,
  transformWorkerSource,
} from "./timeStretch";

/** Cliques isolados a cada 0,5 s (120 BPM) para medir o ritmo. */
function clicksOnly(seconds: number): Float32Array {
  const out = new Float32Array(Math.round(SAMPLE_RATE * seconds));
  for (let t = 0.25; t < seconds; t += 0.5) {
    const at = Math.round(t * SAMPLE_RATE);
    for (let i = 0; i < 300 && at + i < out.length; i++) {
      out[at + i] += 0.9 * Math.exp(-i / 50);
    }
  }
  return out;
}

/** Intervalo mediano entre cliques detectados (ritmo resultante). */
function clickInterval(samples: Float32Array): number {
  const peaks: number[] = [];
  let lastPeak = -SAMPLE_RATE;
  for (let i = 1; i < samples.length - 1; i++) {
    if (
      samples[i] > 0.35 &&
      samples[i] >= samples[i - 1] &&
      samples[i] >= samples[i + 1] &&
      i - lastPeak > SAMPLE_RATE * 0.15
    ) {
      peaks.push(i);
      lastPeak = i;
    }
  }
  const intervals: number[] = [];
  for (let i = 1; i < peaks.length; i++) {
    intervals.push((peaks[i] - peaks[i - 1]) / SAMPLE_RATE);
  }
  intervals.sort((a, b) => a - b);
  return intervals[Math.floor(intervals.length / 2)];
}

/** Pico espectral por Goertzel (robusto à modulação da prévia OLA). */
function spectralPeak(samples: Float32Array): number {
  const start = Math.floor(samples.length * 0.25);
  const segment = samples.subarray(start, Math.floor(samples.length * 0.75));
  let bestFreq = 0;
  let bestPower = -1;
  for (let f = 80; f <= 600; f += 1) {
    const w = (2 * Math.PI * f) / SAMPLE_RATE;
    const coeff = 2 * Math.cos(w);
    let s1 = 0;
    let s2 = 0;
    for (let i = 0; i < segment.length; i++) {
      const s0 = segment[i] + coeff * s1 - s2;
      s2 = s1;
      s1 = s0;
    }
    const power = s1 * s1 + s2 * s2 - coeff * s1 * s2;
    if (power > bestPower) {
      bestPower = power;
      bestFreq = f;
    }
  }
  return bestFreq;
}

describe("BPM e tom desacoplados — medição nos quatro estados", () => {
  const input = sine(220, 8, 0.5);
  const clicks = clicksOnly(8);
  const cases = [
    {
      name: "nenhum",
      request: { durationRatio: 1, semitones: 0 },
      freq: 220,
      seconds: 8,
      interval: 0.5,
    },
    {
      name: "só BPM 120→170",
      request: { durationRatio: 120 / 170, semitones: 0 },
      freq: 220,
      seconds: 8 * (120 / 170),
      interval: 0.5 * (120 / 170),
    },
    {
      name: "só tom +5",
      request: { durationRatio: 1, semitones: 5 },
      freq: 220 * pitchFactorFor(5),
      seconds: 8,
      interval: 0.5,
    },
    {
      name: "só tom −5",
      request: { durationRatio: 1, semitones: -5 },
      freq: 220 * pitchFactorFor(-5),
      seconds: 8,
      interval: 0.5,
    },
    {
      name: "BPM 120→170 e tom +5",
      request: { durationRatio: 120 / 170, semitones: 5 },
      freq: 220 * pitchFactorFor(5),
      seconds: 8 * (120 / 170),
      interval: 0.5 * (120 / 170),
    },
  ];
  // Estágio único: o primeiro som ouvido já é o ajuste com qualidade.
  for (const stage of [
    { name: "qualidade WSOLA (único som ouvido)", options: {} },
  ]) {
    for (const c of cases) {
      it(`${stage.name}: ${c.name}`, () => {
        const out = transformForMeasure([input], c.request, stage.options)[0];
        const clickOut = transformForMeasure(
          [clicks],
          c.request,
          stage.options
        )[0];
        const seconds = out.length / SAMPLE_RATE;
        const freq = spectralPeak(out);
        const interval = clickInterval(clickOut);
        // eslint-disable-next-line no-console
        console.log(
          `[medição] ${stage.name} | ${c.name}: freq=${freq.toFixed(1)}Hz ` +
            `(esperado ${c.freq.toFixed(1)}) duração=${seconds.toFixed(3)}s ` +
            `(esperado ${c.seconds.toFixed(3)}) clique=${interval.toFixed(3)}s ` +
            `(esperado ${c.interval.toFixed(3)})`
        );
        expect(Math.abs(seconds - c.seconds)).toBeLessThan(0.02);
        expect(Math.abs(freq - c.freq) / c.freq).toBeLessThan(0.04);
        expect(Math.abs(interval - c.interval)).toBeLessThan(0.03);
      });
    }
  }
});

/** Nota grave com harmônicos, como um baixo sustentado. */
function bassNote(freq: number, seconds: number): Float32Array {
  const out = new Float32Array(Math.round(SAMPLE_RATE * seconds));
  const harmonics = [1, 0.5, 0.25, 0.12];
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    let s = 0;
    harmonics.forEach((amp, h) => {
      s += amp * Math.sin(2 * Math.PI * freq * (h + 1) * t);
    });
    out[i] = s * 0.4;
  }
  return out;
}

/** Magnitude numa frequência exata (Goertzel, trecho central de 4 s). */
function magnitudeAt(samples: Float32Array, freq: number): number {
  const start = Math.floor(samples.length / 2) - 2 * SAMPLE_RATE;
  const len = 4 * SAMPLE_RATE;
  let re = 0;
  let im = 0;
  for (let i = 0; i < len; i++) {
    const a = (2 * Math.PI * freq * i) / SAMPLE_RATE;
    re += samples[start + i] * Math.cos(a);
    im -= samples[start + i] * Math.sin(a);
  }
  return (Math.hypot(re, im) / len) * 2;
}

describe("fundamental do grave não some (defeito relatado no aparelho)", () => {
  // A antiga prévia rápida apagava o fundamental: 55 Hz caía de 0,400
  // para 0,026 ao mudar só o BPM, e o tom percebido mudava junto.
  for (const freq of [55, 82.4, 110]) {
    it(`só BPM 120→170 preserva o fundamental de ${freq} Hz`, () => {
      const input = bassNote(freq, 12);
      const out = transformForMeasure([input], {
        durationRatio: 120 / 170,
        semitones: 0,
      })[0];
      expect(magnitudeAt(out, freq)).toBeGreaterThan(0.32);
      expect(magnitudeAt(out, freq * 2)).toBeGreaterThan(0.14);
    });
    it(`só BPM 120→85 preserva o fundamental de ${freq} Hz`, () => {
      const input = bassNote(freq, 12);
      const out = transformForMeasure([input], {
        durationRatio: 120 / 85,
        semitones: 0,
      })[0];
      expect(magnitudeAt(out, freq)).toBeGreaterThan(0.32);
    });
    it(`só tom +5 move o fundamental de ${freq} Hz sem apagar`, () => {
      const input = bassNote(freq, 12);
      const out = transformForMeasure([input], {
        durationRatio: 1,
        semitones: 5,
      })[0];
      const target = freq * pitchFactorFor(5);
      expect(magnitudeAt(out, target)).toBeGreaterThan(0.32);
      expect(out.length).toBe(input.length);
    });
  }
});

describe("fonte do worker de transformação", () => {
  it("executa e transforma igual à thread principal", () => {
    const source = transformWorkerSource();
    const messages: { buffers?: ArrayBuffer[]; error?: string }[] = [];
    const self: {
      onmessage: ((event: { data: unknown }) => void) | null;
      postMessage: (msg: { buffers?: ArrayBuffer[]; error?: string }) => void;
    } = {
      onmessage: null,
      postMessage: (msg) => messages.push(msg),
    };
    // eslint-disable-next-line no-new-func
    new Function("self", source)(self);
    expect(typeof self.onmessage).toBe("function");
    const input = bassNote(82.4, 12);
    const copy = Float32Array.from(input);
    self.onmessage!({
      data: {
        id: "t1",
        buffers: [copy.buffer],
        durationRatio: 120 / 170,
        semitones: 0,
      },
    });
    expect(messages).toHaveLength(1);
    expect(messages[0].error).toBeUndefined();
    const out = new Float32Array(messages[0].buffers![0]);
    const expected = transformForMeasure([input], {
      durationRatio: 120 / 170,
      semitones: 0,
    })[0];
    expect(out.length).toBe(expected.length);
    expect(magnitudeAt(out, 82.4)).toBeGreaterThan(0.3);
  });
});
