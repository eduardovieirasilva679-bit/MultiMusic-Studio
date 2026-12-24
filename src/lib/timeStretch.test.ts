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
