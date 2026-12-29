import {
  RealtimeStretchEngine,
  floatToInt16,
  realtimeWorkletSource,
} from "./realtimeStretch";

const SAMPLE_RATE = 44100;

function sine(freq: number, seconds: number, amplitude = 0.5): Float32Array {
  const out = new Float32Array(Math.round(SAMPLE_RATE * seconds));
  for (let i = 0; i < out.length; i++) {
    out[i] = amplitude * Math.sin((2 * Math.PI * freq * i) / SAMPLE_RATE);
  }
  return out;
}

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

/** Renderiza o motor em blocos de 128, como o AudioWorklet. */
function renderEngine(
  engine: RealtimeStretchEngine,
  seconds: number
): Float32Array {
  const total = Math.round(seconds * SAMPLE_RATE);
  const out = new Float32Array(total);
  let written = 0;
  while (written < total) {
    const block = new Float32Array(Math.min(128, total - written));
    engine.render([block]);
    out.set(block, written);
    written += block.length;
  }
  return out;
}

function renderUntilEnded(
  engine: RealtimeStretchEngine,
  maxSeconds: number
): { samples: Float32Array; seconds: number } {
  const chunks: Float32Array[] = [];
  let total = 0;
  const max = Math.round(maxSeconds * SAMPLE_RATE);
  while (!engine.ended && total < max) {
    const block = new Float32Array(128);
    engine.render([block]);
    chunks.push(block);
    total += block.length;
  }
  const samples = new Float32Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    samples.set(chunk, offset);
    offset += chunk.length;
  }
  return { samples, seconds: total / SAMPLE_RATE };
}

function spectralPeak(samples: Float32Array): number {
  const start = Math.floor(samples.length * 0.25);
  const segment = samples.subarray(start, Math.floor(samples.length * 0.75));
  let bestFreq = 0;
  let bestPower = -1;
  for (let f = 60; f <= 700; f += 1) {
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

function magnitudeAt(samples: Float32Array, freq: number): number {
  const len = Math.min(4 * SAMPLE_RATE, samples.length);
  const start = Math.floor((samples.length - len) / 2);
  let re = 0;
  let im = 0;
  for (let i = 0; i < len; i++) {
    const a = (2 * Math.PI * freq * i) / SAMPLE_RATE;
    re += samples[start + i] * Math.cos(a);
    im -= samples[start + i] * Math.sin(a);
  }
  return (Math.hypot(re, im) / len) * 2;
}

function clickInterval(samples: Float32Array): number {
  const peaks: number[] = [];
  let lastPeak = -SAMPLE_RATE;
  for (let i = 1; i < samples.length - 1; i++) {
    if (
      samples[i] > 0.3 &&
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

function wholeTrack(seconds: number) {
  return [{ elapsedStart: 0, musicalStart: 0, musicalEnd: seconds }];
}

describe("motor em tempo real — quatro estados medidos", () => {
  const cases = [
    { name: "nenhum", rate: 1, semitones: 0, freq: 220, seconds: 8, interval: 0.5 },
    {
      name: "só BPM 120→170",
      rate: 170 / 120,
      semitones: 0,
      freq: 220,
      seconds: 8 * (120 / 170),
      interval: 0.5 * (120 / 170),
    },
    {
      name: "só tom +5",
      rate: 1,
      semitones: 5,
      freq: 220 * Math.pow(2, 5 / 12),
      seconds: 8,
      interval: 0.5,
    },
    {
      name: "só tom −5",
      rate: 1,
      semitones: -5,
      freq: 220 * Math.pow(2, -5 / 12),
      seconds: 8,
      interval: 0.5,
    },
    {
      name: "BPM 120→170 e tom +5",
      rate: 170 / 120,
      semitones: 5,
      freq: 220 * Math.pow(2, 5 / 12),
      seconds: 8 * (120 / 170),
      interval: 0.5 * (120 / 170),
    },
  ];
  for (const c of cases) {
    it(c.name, () => {
      const tone = new RealtimeStretchEngine([sine(220, 8)], SAMPLE_RATE);
      tone.start(wholeTrack(8), c.rate, c.semitones);
      const rendered = renderUntilEnded(tone, 12);
      const clicks = new RealtimeStretchEngine([clicksOnly(8)], SAMPLE_RATE);
      clicks.start(wholeTrack(8), c.rate, c.semitones);
      const clickRendered = renderUntilEnded(clicks, 12);
      const freq = spectralPeak(rendered.samples);
      const interval = clickInterval(clickRendered.samples);
      // eslint-disable-next-line no-console
      console.log(
        `[tempo real] ${c.name}: freq=${freq.toFixed(1)}Hz (esperado ${c.freq.toFixed(1)}) ` +
          `duração=${rendered.seconds.toFixed(3)}s (esperado ${c.seconds.toFixed(3)}) ` +
          `clique=${interval.toFixed(3)}s (esperado ${c.interval.toFixed(3)})`
      );
      expect(Math.abs(rendered.seconds - c.seconds)).toBeLessThan(0.05);
      expect(Math.abs(freq - c.freq) / c.freq).toBeLessThan(0.04);
      expect(Math.abs(interval - c.interval)).toBeLessThan(0.03);
      expect(rendered.samples.every((v) => Number.isFinite(v))).toBe(true);
    });
  }
});

describe("motor em tempo real — fundamental do grave preservado", () => {
  for (const freq of [55, 82.4, 110]) {
    it(`só BPM 120→170 preserva ${freq} Hz`, () => {
      const engine = new RealtimeStretchEngine(
        [bassNote(freq, 12)],
        SAMPLE_RATE
      );
      engine.start(wholeTrack(12), 170 / 120, 0);
      const { samples } = renderUntilEnded(engine, 12);
      expect(magnitudeAt(samples, freq)).toBeGreaterThan(0.3);
    });
    it(`só BPM 120→85 preserva ${freq} Hz`, () => {
      const engine = new RealtimeStretchEngine(
        [bassNote(freq, 12)],
        SAMPLE_RATE
      );
      engine.start(wholeTrack(12), 85 / 120, 0);
      const { samples } = renderUntilEnded(engine, 20);
      expect(magnitudeAt(samples, freq)).toBeGreaterThan(0.3);
    });
    it(`só tom +5 move ${freq} Hz sem apagar`, () => {
      const engine = new RealtimeStretchEngine(
        [bassNote(freq, 12)],
        SAMPLE_RATE
      );
      engine.start(wholeTrack(12), 1, 5);
      const { samples, seconds } = renderUntilEnded(engine, 14);
      expect(magnitudeAt(samples, freq * Math.pow(2, 5 / 12))).toBeGreaterThan(
        0.3
      );
      expect(Math.abs(seconds - 12)).toBeLessThan(0.05);
    });
  }
});

describe("motor em tempo real — mudança ao vivo e trechos", () => {
  it("mudar o tom durante a reprodução reflete em fração de segundo", () => {
    const engine = new RealtimeStretchEngine([sine(220, 8)], SAMPLE_RATE);
    engine.start(wholeTrack(8), 1, 0);
    renderEngine(engine, 1);
    engine.setParams(1, 12);
    // Janela que começa 100 ms depois da mudança já está na oitava.
    renderEngine(engine, 0.1);
    const after = renderEngine(engine, 1);
    expect(spectralPeak(after)).toBeGreaterThan(420);
    expect(spectralPeak(after)).toBeLessThan(460);
  });

  it("mudar o BPM durante a reprodução acelera sem subir o tom", () => {
    const engine = new RealtimeStretchEngine([sine(220, 12)], SAMPLE_RATE);
    engine.start(wholeTrack(12), 1, 0);
    renderEngine(engine, 1);
    engine.setParams(2, 0);
    renderEngine(engine, 0.1);
    const after = renderEngine(engine, 1);
    expect(spectralPeak(after)).toBeGreaterThan(210);
    expect(spectralPeak(after)).toBeLessThan(232);
    // Já foram 3,2s musicais (1s a 1x + 1,1s a 2x); restam 8,8s
    // musicais a 2x = ~4,4s reais.
    const rest = renderUntilEnded(engine, 8);
    expect(rest.seconds).toBeGreaterThan(4.2);
    expect(rest.seconds).toBeLessThan(4.6);
  });

  it("sem ajuste é cópia fiel na resolução Int16 (bypass)", () => {
    const input = sine(330, 2);
    const engine = new RealtimeStretchEngine([input], SAMPLE_RATE);
    engine.start(wholeTrack(2), 1, 0);
    const out = renderEngine(engine, 1);
    let maxDiff = 0;
    for (let i = 0; i < out.length; i++) {
      maxDiff = Math.max(maxDiff, Math.abs(out[i] - input[i]));
    }
    expect(maxDiff).toBeLessThanOrEqual(1 / 32768);
  });

  it("trechos repetem: salto de volta ao início da área", () => {
    const engine = new RealtimeStretchEngine([sine(220, 4)], SAMPLE_RATE);
    engine.start(
      [
        { elapsedStart: 0, musicalStart: 0, musicalEnd: 1 },
        { elapsedStart: 1, musicalStart: 0, musicalEnd: 1 },
        { elapsedStart: 2, musicalStart: 1, musicalEnd: 4 },
      ],
      170 / 120,
      0
    );
    const { seconds } = renderUntilEnded(engine, 8);
    // 5s musicais a 170/120 acabam em ~3,53s reais.
    expect(seconds).toBeGreaterThan(3.45);
    expect(seconds).toBeLessThan(3.62);
  });

  it("trecho infinito não termina sozinho", () => {
    const engine = new RealtimeStretchEngine([sine(220, 4)], SAMPLE_RATE);
    engine.start(
      [{ elapsedStart: 0, musicalStart: 1, musicalEnd: 2, infinite: true }],
      1.5,
      3
    );
    const out = renderEngine(engine, 3);
    expect(engine.ended).toBe(false);
    expect(out.some((v) => Math.abs(v) > 0.1)).toBe(true);
  });

  it("estéreo mantém canais separados", () => {
    const engine = new RealtimeStretchEngine(
      [sine(220, 4), sine(440, 4)],
      SAMPLE_RATE
    );
    engine.start(wholeTrack(4), 170 / 120, 0);
    const left: number[] = [];
    const right: number[] = [];
    while (!engine.ended) {
      const l = new Float32Array(128);
      const r = new Float32Array(128);
      engine.render([l, r]);
      left.push(...l);
      right.push(...r);
    }
    expect(spectralPeak(Float32Array.from(left))).toBeLessThan(240);
    expect(spectralPeak(Float32Array.from(right))).toBeGreaterThan(420);
  });
});

describe("fonte do AudioWorklet", () => {
  it("registra o processador e responde às mensagens", () => {
    const source = realtimeWorkletSource();
    expect(source).toContain("multimusic-realtime-stretch");
    expect(source).toContain("registerProcessor");
    // Executa a fonte com globais falsos do AudioWorklet.
    let ProcessorClass: (new () => {
      port: {
        onmessage: ((event: { data: unknown }) => void) | null;
        postMessage: (msg: unknown) => void;
      };
      process: (inputs: unknown, outputs: Float32Array[][]) => boolean;
    }) | null = null;
    const messages: unknown[] = [];
    class FakeProcessor {
      port = {
        onmessage: null as ((event: { data: unknown }) => void) | null,
        postMessage: (msg: unknown) => messages.push(msg),
      };
    }
    const registerProcessor = (
      _name: string,
      cls: typeof ProcessorClass
    ) => {
      ProcessorClass = cls;
    };
    // eslint-disable-next-line no-new-func
    new Function(
      "AudioWorkletProcessor",
      "registerProcessor",
      "sampleRate",
      "currentFrame",
      source
    )(FakeProcessor, registerProcessor, SAMPLE_RATE, 0);
    expect(ProcessorClass).not.toBeNull();
    const processor = new ProcessorClass!();
    const input = sine(220, 4);
    processor.port.onmessage!({
      data: { type: "data", channels: [Float32Array.from(input).buffer] },
    });
    processor.port.onmessage!({
      data: {
        type: "start",
        segments: wholeTrack(4),
        rate: 170 / 120,
        semitones: 0,
        startFrame: 0,
      },
    });
    const collected: number[] = [];
    for (let i = 0; i < Math.round(SAMPLE_RATE / 128); i++) {
      const out = [new Float32Array(128), new Float32Array(128)];
      expect(processor.process([], [out])).toBe(true);
      collected.push(...out[0]);
    }
    expect(spectralPeak(Float32Array.from(collected))).toBeLessThan(240);
    expect(messages).toHaveLength(0);
  });
});

describe("faixa em taxa diferente da do contexto (WAV nativo)", () => {
  // WAV importado na taxa nativa (48 kHz) tocando num contexto de
  // 44,1 kHz: duração e tom têm que sair certos sem reamostrar na
  // importação, nos quatro estados.
  const inputRate = 48000;
  const input = new Float32Array(inputRate * 8);
  for (let i = 0; i < input.length; i++) {
    input[i] = 0.5 * Math.sin((2 * Math.PI * 220 * i) / inputRate);
  }
  const cases = [
    { rate: 1, semitones: 0, freq: 220, seconds: 8 },
    { rate: 170 / 120, semitones: 0, freq: 220, seconds: 8 / (170 / 120) },
    { rate: 1, semitones: 5, freq: 294, seconds: 8 },
    { rate: 170 / 120, semitones: 5, freq: 294, seconds: 8 / (170 / 120) },
  ];
  cases.forEach(({ rate, semitones, freq, seconds }) => {
    it(`rate=${rate.toFixed(2)} semitons=${semitones}: ${freq} Hz em ~${seconds.toFixed(2)}s`, () => {
      const engine = new RealtimeStretchEngine(
        [Float32Array.from(input)],
        inputRate,
        SAMPLE_RATE
      );
      engine.start(wholeTrack(8), rate, semitones);
      const rendered = renderUntilEnded(engine, 12);
      expect(rendered.seconds).toBeCloseTo(seconds, 1);
      expect(Math.abs(spectralPeak(rendered.samples) - freq)).toBeLessThan(8);
    });
  });
});

describe("motor em tempo real — faixa esticada (taxa dividida pelo fator)", () => {
  it("esticar 200% (taxa 0,5) dobra a duração e espaça o clique, tom igual", () => {
    const tone = new RealtimeStretchEngine([sine(220, 4)], SAMPLE_RATE);
    tone.start(wholeTrack(4), 0.5, 0);
    const rendered = renderUntilEnded(tone, 12);
    expect(Math.abs(rendered.seconds - 8)).toBeLessThan(0.05);
    expect(Math.abs(spectralPeak(rendered.samples) - 220) / 220).toBeLessThan(0.04);
    const clicks = new RealtimeStretchEngine([clicksOnly(4)], SAMPLE_RATE);
    clicks.start(wholeTrack(4), 0.5, 0);
    const clickRendered = renderUntilEnded(clicks, 12);
    expect(Math.abs(clickInterval(clickRendered.samples) - 1)).toBeLessThan(0.03);
  });
  it("esticar 400% (taxa 0,25) quadruplica a duração, tom igual", () => {
    const tone = new RealtimeStretchEngine([sine(220, 2)], SAMPLE_RATE);
    tone.start(wholeTrack(2), 0.25, 0);
    const rendered = renderUntilEnded(tone, 12);
    expect(Math.abs(rendered.seconds - 8)).toBeLessThan(0.08);
    expect(Math.abs(spectralPeak(rendered.samples) - 220) / 220).toBeLessThan(0.04);
  });
  it("encolher a 50% (taxa 2) metade da duração, tom igual", () => {
    const tone = new RealtimeStretchEngine([sine(220, 8)], SAMPLE_RATE);
    tone.start(wholeTrack(8), 2, 0);
    const rendered = renderUntilEnded(tone, 12);
    expect(Math.abs(rendered.seconds - 4)).toBeLessThan(0.05);
    expect(Math.abs(spectralPeak(rendered.samples) - 220) / 220).toBeLessThan(0.04);
  });
  it("Int16: erro de quantização inaudível e metade da memória", () => {
    const original = sine(440, 1, 0.9);
    const quantized = floatToInt16(original);
    expect(quantized.byteLength).toBe(original.byteLength / 2);
    let maxError = 0;
    let errorEnergy = 0;
    let signalEnergy = 0;
    for (let i = 0; i < original.length; i++) {
      const error = Math.abs(original[i] - quantized[i] / 32768);
      maxError = Math.max(maxError, error);
      errorEnergy += error * error;
      signalEnergy += original[i] * original[i];
    }
    // Máximo teórico 1/65536; SNR acima de 90 dB = inaudível.
    expect(maxError).toBeLessThanOrEqual(1 / 32768);
    expect(10 * Math.log10(signalEnergy / errorEnergy)).toBeGreaterThan(90);
    // Motor aceita Int16 direto e o bypass devolve o tom fiel.
    const engine = new RealtimeStretchEngine([quantized], SAMPLE_RATE);
    engine.start(wholeTrack(1), 1, 0);
    const rendered = renderUntilEnded(engine, 2);
    expect(Math.abs(spectralPeak(rendered.samples) - 440) / 440).toBeLessThan(0.02);
  });
});

describe("regressões QA rodada 2 — motor em tempo real", () => {
  it("segmentos NaN/sobrepostos não travam nem calam o motor", () => {
    const engine = new RealtimeStretchEngine([sine(220, 4)], SAMPLE_RATE);
    engine.start(
      [
        { elapsedStart: Number.NaN, musicalStart: 0, musicalEnd: 4 },
        { elapsedStart: 0, musicalStart: 0, musicalEnd: 2 },
        // Sobreposto começando depois: vale o mais recente.
        { elapsedStart: 1, musicalStart: 2, musicalEnd: 4 },
        { elapsedStart: 0, musicalStart: Number.NaN, musicalEnd: 4 },
      ],
      1,
      0
    );
    const out = renderEngine(engine, 3);
    expect(out.every(Number.isFinite)).toBe(true);
    const rms = Math.sqrt(
      out.reduce((acc, v) => acc + v * v, 0) / out.length
    );
    expect(rms).toBeGreaterThan(0.1);
  });

  it("gap de silêncio não vaza cauda do grão anterior (OLA limpa)", () => {
    // Tom forte, gap, depois silêncio do arquivo: depois do gap não
    // pode sobrar cauda audível do trecho anterior.
    const data = sine(220, 4, 0.9);
    const engine = new RealtimeStretchEngine([data], SAMPLE_RATE);
    engine.start(
      [
        { elapsedStart: 0, musicalStart: 0, musicalEnd: 1 },
        // Segundo trecho é o fim do arquivo (quase silêncio não há;
        // usamos trecho válido mas após gap longo) — o ponto é o
        // intervalo do gap em si ficar em silêncio de verdade.
        { elapsedStart: 3, musicalStart: 3, musicalEnd: 4 },
      ],
      0.5,
      0
    );
    const out = renderEngine(engine, 2.5);
    // Janela bem dentro do gap (1,6s–2,4s decorridos a rate 0,5 o
    // primeiro trecho de 1s musical dura 2s de parede; gap depois).
    const gapStart = Math.floor(2.1 * SAMPLE_RATE);
    const gap = out.subarray(gapStart, Math.floor(2.45 * SAMPLE_RATE));
    const peak = Math.max(...Array.from(gap).map(Math.abs));
    expect(peak).toBeLessThan(0.02);
  });

  it("loopPeriod repete o pedaço no seu lugar, sem sobrepor", () => {
    const engine = new RealtimeStretchEngine([sine(220, 4, 0.8)], SAMPLE_RATE);
    engine.start(
      [
        {
          elapsedStart: 0,
          musicalStart: 0,
          musicalEnd: 0.5,
          loopPeriod: 1,
        },
      ],
      1,
      0
    );
    const out = renderEngine(engine, 2.5);
    const rmsWindow = (from: number, to: number) => {
      const slice = out.subarray(
        Math.floor(from * SAMPLE_RATE),
        Math.floor(to * SAMPLE_RATE)
      );
      return Math.sqrt(
        slice.reduce((acc, v) => acc + v * v, 0) / slice.length
      );
    };
    expect(rmsWindow(0.05, 0.45)).toBeGreaterThan(0.2);
    expect(rmsWindow(0.55, 0.95)).toBeLessThan(0.02);
    expect(rmsWindow(1.05, 1.45)).toBeGreaterThan(0.2);
    expect(rmsWindow(1.55, 1.95)).toBeLessThan(0.02);
    expect(engine.ended).toBe(false);
  });

  it("loopUntilElapsed repete o ciclo e para no fim do grupo", () => {
    const engine = new RealtimeStretchEngine([sine(220, 4, 0.8)], SAMPLE_RATE);
    engine.start(
      [
        {
          elapsedStart: 0,
          musicalStart: 0,
          musicalEnd: 0.5,
          loopUntilElapsed: 2,
        },
      ],
      1,
      0
    );
    const { samples, seconds } = renderUntilEnded(engine, 4);
    expect(seconds).toBeGreaterThan(1.9);
    expect(seconds).toBeLessThan(2.2);
    const rms = Math.sqrt(
      samples.reduce((acc, v) => acc + v * v, 0) / samples.length
    );
    expect(rms).toBeGreaterThan(0.2);
  });

  it("sinc não lê fora do segmento nem gera DC na borda", () => {
    // Arquivo com DC forte fora do trecho e silêncio dentro: com
    // mudança de tom (leitura interpolada), o trecho silencioso não
    // pode vazar o DC de fora do trim.
    const data = new Float32Array(SAMPLE_RATE * 2).fill(0.9);
    data.fill(0, SAMPLE_RATE / 2, SAMPLE_RATE + SAMPLE_RATE / 2);
    const engine = new RealtimeStretchEngine([data], SAMPLE_RATE);
    engine.start(
      [{ elapsedStart: 0, musicalStart: 0.5, musicalEnd: 1.5 }],
      1,
      5
    );
    const out = renderEngine(engine, 0.8);
    const middle = out.subarray(
      Math.floor(0.2 * SAMPLE_RATE),
      Math.floor(0.6 * SAMPLE_RATE)
    );
    const peak = Math.max(...Array.from(middle).map(Math.abs));
    expect(peak).toBeLessThan(0.05);
  });
});
