// Time-stretch / pitch-shift EM TEMPO REAL (fluxo), para a mudança de
// BPM/tom entrar no som em fração de segundo, como no Music Speed
// Changer, em vez de pré-calcular buffers inteiros antes de ouvir.
//
// Como os dois efeitos ficam independentes no fluxo:
//   - a posição musical (análise) avança `rate` amostras por amostra
//     de saída -> só a VELOCIDADE muda (rate = BPM alvo / BPM original);
//   - dentro de cada grão WSOLA, a leitura avança `pitchFactor`
//     amostras por amostra de saída -> só o TOM muda
//     (pitchFactor = 2^(semitons/12)).
// É o equivalente em fluxo da transformação offline (reamostrar por p
// e compensar a duração com WSOLA): o avanço de análise por quadro é
// salto × rate, independente do tom, e o passo de leitura do grão é p,
// independente do andamento.
//
// Qualidade: mesmos parâmetros que provaram preservar o fundamental do
// grave no caminho offline (janela 2048, salto 512, busca ±512 com
// correlação de 384 amostras contra a referência normalizada). A antiga
// prévia rápida (janela 4096, salto 2048, busca ±128) apagava o grave;
// ela não volta aqui.
//
// O motor é lógica pura (testável sem navegador); o AudioWorklet é só
// uma casca fina montada a partir desta mesma classe (toString), sem
// dependência nova e sem uma segunda implementação para divergir.

export interface RealtimeSegment {
  /** Início do trecho no relógio musical decorrido (segundos). */
  elapsedStart: number;
  /** Posição musical onde o trecho começa (segundos). */
  musicalStart: number;
  /** Posição musical onde o trecho termina (segundos). */
  musicalEnd: number;
  /** Repete o trecho para sempre (bloco infinito do plano). */
  infinite?: boolean;
  /** Repete o trecho em ciclo até este instante decorrido (segundos). */
  loopUntilElapsed?: number;
  /** Volta a tocar a cada loopPeriod segundos decorridos, para sempre. */
  loopPeriod?: number;
}

// Parâmetros do motor (literais dentro da classe, para ela poder ser
// serializada para o AudioWorklet sem depender de nomes do módulo):
// janela 2048, salto de síntese 512, busca ±512, correlação 384.

function clampRateValue(rate: number): number {
  if (!Number.isFinite(rate) || rate <= 0) return 1;
  // BPM vale 0,5–2; faixa esticada (25%–400%) divide a taxa pelo fator,
  // então o motor aceita 0,125 (BPM metade + esticar 400%) até 8
  // (BPM dobro + encolher a 25%). Nos extremos a qualidade cai, mas o
  // tom continua o mesmo e a duração é a pedida.
  return Math.min(8, Math.max(0.125, rate));
}

function clampSemitonesValue(semitones: number): number {
  if (!Number.isFinite(semitones)) return 0;
  return Math.min(12, Math.max(-12, Math.round(semitones)));
}

/**
 * Converte amostras Float32 (-1..1) para Int16: metade da memória,
 * erro de quantização máximo de 1/65536 (~-96 dB, inaudível e igual
 * à resolução do WAV de 16 bits que o usuário importa).
 */
export function floatToInt16(data: Float32Array): Int16Array {
  const out = new Int16Array(data.length);
  for (let i = 0; i < data.length; i++) {
    const v = Number.isFinite(data[i]) ? data[i] : 0;
    out[i] = Math.max(-32768, Math.min(32767, Math.round(v * 32768)));
  }
  return out;
}

export class RealtimeStretchEngine {
  // Amostras guardadas em Int16 (metade da memória do Float32);
  // convertidas na leitura. O mono idem: a cópia do motor cai pela
  // metade.
  private channels: Int16Array[];
  private mono: Int16Array;
  private sampleRate: number;
  /** Amostras da faixa por amostra de saída (taxa da faixa / taxa do
   *  contexto). 1 quando as taxas são iguais; permite importar WAV na
   *  taxa nativa sem reamostrar, mesmo com faixas de taxas diferentes. */
  private rateRatio: number;
  private segments: RealtimeSegment[] = [];
  private rate = 1;
  private semitones = 0;
  /** Relógio musical decorrido, em amostras (avança rate por saída). */
  private elapsedSamples = 0;
  private ola: Float32Array[];
  private monoOla: Float32Array;
  private windowSum: Float32Array;
  private window: Float32Array;
  /** Tabela do sinc janelado: 1024 fases × 32 coeficientes, pronta no
   *  construtor para a leitura não calcular sin/cos por amostra. */
  private sincTable: Float32Array;
  private queue: Float32Array[];
  /** Referência da busca WSOLA, pré-alocada: nada de alocar no
   *  caminho de áudio (era um Float32Array novo a cada quadro). */
  private refBuffer = new Float32Array(384);
  private searchStages: [number, number, number][] = [
    [512, 16, 2],
    [16, 4, 2],
    [4, 1, 1],
  ];
  private queuePos = 0;
  private queueLength = 0;
  private firstFrame = true;
  ended = false;

  constructor(
    channels: (Float32Array | Int16Array)[],
    sampleRate: number,
    outputSampleRate?: number
  ) {
    const toInt16 = (data: Float32Array | Int16Array): Int16Array => {
      if (data instanceof Int16Array) return data;
      const out = new Int16Array(data.length);
      for (let i = 0; i < data.length; i++) {
        const v = Number.isFinite(data[i]) ? data[i] : 0;
        out[i] = Math.max(-32768, Math.min(32767, Math.round(v * 32768)));
      }
      return out;
    };
    this.channels = channels.length
      ? channels.map(toInt16)
      : [new Int16Array(0)];
    this.sampleRate = sampleRate > 0 ? sampleRate : 44100;
    const outRate =
      outputSampleRate && outputSampleRate > 0
        ? outputSampleRate
        : this.sampleRate;
    this.rateRatio =
      Number.isFinite(this.sampleRate / outRate) && this.sampleRate / outRate > 0
        ? this.sampleRate / outRate
        : 1;
    const length = this.channels[0].length;
    this.mono = new Int16Array(length);
    for (let i = 0; i < length; i++) {
      let sum = 0;
      for (const ch of this.channels) sum += ch[i] || 0;
      this.mono[i] = Math.round(sum / this.channels.length);
    }
    this.window = new Float32Array(2048);
    for (let i = 0; i < 2048; i++) {
      this.window[i] =
        0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (2048 - 1));
    }
    this.sincTable = new Float32Array(1024 * 32);
    for (let phase = 0; phase < 1024; phase++) {
      const frac = phase / 1024;
      let sum = 0;
      for (let i = -15; i <= 16; i++) {
        const x = frac - i;
        const sinc = x === 0 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x);
        const t = (i + 15.5) / 32;
        const blackman =
          0.42 - 0.5 * Math.cos(2 * Math.PI * t) + 0.08 * Math.cos(4 * Math.PI * t);
        const w = sinc * blackman;
        this.sincTable[phase * 32 + (i + 15)] = w;
        sum += w;
      }
      if (sum !== 0) {
        for (let i = 0; i < 32; i++) this.sincTable[phase * 32 + i] /= sum;
      }
    }
    this.ola = this.channels.map(() => new Float32Array(2048));
    this.monoOla = new Float32Array(2048);
    this.windowSum = new Float32Array(2048);
    this.queue = this.channels.map(() => new Float32Array(512));
  }

  /** Começa (ou recomeça) a tocar a lista de trechos do zero decorrido. */
  start(segments: RealtimeSegment[], rate: number, semitones: number): void {
    // Segmentos inválidos (NaN/Infinity, fim <= início) fora: um NaN
    // salvo/adulterado não pode travar o relógio nem virar silêncio
    // eterno. Inícios negativos são aparados para zero.
    this.segments = segments
      .filter(
        (s) =>
          s &&
          Number.isFinite(s.elapsedStart) &&
          Number.isFinite(s.musicalStart) &&
          Number.isFinite(s.musicalEnd) &&
          s.musicalEnd > s.musicalStart
      )
      .map((s) => ({
        ...s,
        elapsedStart: Math.max(0, s.elapsedStart),
        musicalStart: Math.max(0, s.musicalStart),
        loopUntilElapsed:
          s.loopUntilElapsed !== undefined &&
          Number.isFinite(s.loopUntilElapsed) &&
          s.loopUntilElapsed > s.elapsedStart
            ? s.loopUntilElapsed
            : undefined,
        loopPeriod:
          s.loopPeriod !== undefined &&
          Number.isFinite(s.loopPeriod) &&
          s.loopPeriod > s.musicalEnd - s.musicalStart
            ? s.loopPeriod
            : undefined,
      }))
      .filter((s) => s.musicalEnd > s.musicalStart)
      .sort((a, b) => a.elapsedStart - b.elapsedStart);
    this.rate = clampRateValue(rate);
    this.semitones = clampSemitonesValue(semitones);
    this.elapsedSamples = 0;
    this.queuePos = 0;
    this.queueLength = 0;
    this.firstFrame = true;
    this.ended = this.segments.length === 0;
    this.clearOla();
  }

  /**
   * Atualiza andamento e tom ao vivo: vale já no próximo quadro de
   * síntese (≤512 amostras, ~12 ms), sem reiniciar a reprodução e sem
   * um efeito arrastar o outro.
   */
  setParams(rate: number, semitones: number): void {
    const nextRate = clampRateValue(rate);
    const nextSemitones = clampSemitonesValue(semitones);
    const wasBypass = this.rate === 1 && this.semitones === 0;
    const isBypass = nextRate === 1 && nextSemitones === 0;
    this.rate = nextRate;
    this.semitones = nextSemitones;
    if (wasBypass !== isBypass) {
      // Entrar/sair do caminho direto: limpa a sobreposição para não
      // misturar grão velho com o som novo.
      this.clearOla();
      this.firstFrame = true;
      this.queuePos = 0;
      this.queueLength = 0;
    }
  }

  private clearOla(): void {
    for (const buf of this.ola) buf.fill(0);
    this.monoOla.fill(0);
    this.windowSum.fill(0);
  }

  /**
   * Trecho vigente no relógio decorrido atual, ou null (silêncio).
   * Trechos sobrepostos: vale o que começou por último (a instrução
   * mais recente), sem um trecho futuro/inativo apagar o vigente.
   */
  private segmentAt(elapsedSamples: number): RealtimeSegment | null {
    let current: RealtimeSegment | null = null;
    let currentStart = -Infinity;
    for (const seg of this.segments) {
      const start = seg.elapsedStart * this.sampleRate;
      const length = (seg.musicalEnd - seg.musicalStart) * this.sampleRate;
      let active = false;
      if (elapsedSamples >= start) {
        if (seg.infinite) {
          active = true;
        } else if (seg.loopPeriod) {
          const phase =
            (elapsedSamples - start) % (seg.loopPeriod * this.sampleRate);
          active = phase < length;
        } else if (seg.loopUntilElapsed !== undefined) {
          active = elapsedSamples < seg.loopUntilElapsed * this.sampleRate;
        } else {
          active = elapsedSamples < start + length;
        }
      }
      if (active && start >= currentStart) {
        current = seg;
        currentStart = start;
      }
    }
    return current;
  }

  private lastSegmentEnd(): number {
    let end = 0;
    for (const seg of this.segments) {
      if (seg.infinite || seg.loopPeriod) return Infinity;
      const segEnd =
        seg.loopUntilElapsed !== undefined
          ? seg.loopUntilElapsed * this.sampleRate
          : (seg.elapsedStart + (seg.musicalEnd - seg.musicalStart)) *
            this.sampleRate;
      end = Math.max(end, segEnd);
    }
    return end;
  }

  /** Lê uma amostra respeitando os limites do trecho (salto/loop). */
  private readSample(
    data: Int16Array,
    pos: number,
    segStart: number,
    segEnd: number,
    infinite: boolean
  ): number {
    let p = pos;
    if (infinite) {
      const length = segEnd - segStart;
      if (length <= 0) return 0;
      p = segStart + (((p - segStart) % length) + length) % length;
    } else if (p < segStart || p >= segEnd) {
      return 0;
    }
    const base = Math.floor(p);
    const frac = p - base;
    const last = data.length - 1;
    if (last < 0) return 0;
    if (frac === 0) {
      // Fora do arquivo é silêncio, não a amostra da borda repetida
      // (clamp gerava DC/zumbido quando o trecho passava do arquivo).
      return base < 0 || base > last ? 0 : (data[base] || 0) / 32768;
    }
    // Sinc janelado (Blackman, 32 coeficientes): a antiga interpolação
    // cúbica apagava os agudos ao reamostrar (16 kHz perdia ~37% de
    // 44,1k para 48k; faixa reduzida a 24k perdia quase tudo e gerava
    // alias — medido em 2026-12-27, "áudio com baixa qualidade").
    // Os coeficientes que caem fora do trecho valem zero (ou voltam
    // pelo loop, no trecho infinito): ler fora do segmento vazava o
    // áudio cortado pelo trim e o clamp na borda do arquivo gerava DC.
    const phase = Math.min(1023, Math.round(frac * 1024)) * 32;
    let acc = 0;
    for (let i = -15; i <= 16; i++) {
      let idx = base + i;
      if (infinite) {
        const length = segEnd - segStart;
        idx =
          segStart +
          ((((idx - segStart) % length) + length) % length);
        idx = Math.floor(idx);
      } else if (idx < segStart || idx >= segEnd) {
        continue;
      }
      if (idx < 0 || idx > last) continue;
      acc += (data[idx] || 0) * this.sincTable[phase + i + 15];
    }
    return acc / 32768;
  }

  /** Sintetiza o próximo quadro de 512 amostras na fila. */
  private synthesizeFrame(): void {
    const sr = this.sampleRate;
    const seg = this.segmentAt(this.elapsedSamples);
    if (!seg) {
      // Silêncio/gap: limpa a sobreposição. Sem isso, a cauda do grão
      // anterior vazava para depois do gap (e a busca WSOLA alinhava
      // o trecho novo contra áudio velho).
      this.clearOla();
      this.firstFrame = true;
      for (const q of this.queue) q.fill(0);
      this.queuePos = 0;
      this.queueLength = 512;
      this.elapsedSamples += 512 * this.rate * this.rateRatio;
      if (this.elapsedSamples >= this.lastSegmentEnd()) this.ended = true;
      return;
    }
    const segStart = seg.musicalStart * sr;
    const segEnd = seg.musicalEnd * sr;
    const segLength = segEnd - segStart;
    const intoSegment = this.elapsedSamples - seg.elapsedStart * sr;
    // Posição nominal em amostra inteira: o grão sem mudança de tom lê
    // amostras exatas (sem interpolação), como no caminho offline.
    const nominal = Math.round(
      segStart +
        (seg.infinite || seg.loopUntilElapsed !== undefined
          ? ((intoSegment % segLength) + segLength) % segLength
          : seg.loopPeriod
            ? intoSegment % (seg.loopPeriod * sr)
            : intoSegment)
    );
    const pitchFactor = Math.pow(2, this.semitones / 12) * this.rateRatio;
    const bypass = this.rate === 1 && this.semitones === 0;

    if (bypass) {
      // Caminho direto: cópia fiel das amostras originais.
      for (let c = 0; c < this.channels.length; c++) {
        const data = this.channels[c];
        const q = this.queue[c];
        for (let i = 0; i < 512; i++) {
          q[i] = this.readSample(
            data,
            nominal + i * this.rateRatio,
            segStart,
            segEnd,
            !!seg.infinite || seg.loopUntilElapsed !== undefined
          );
        }
      }
      this.queuePos = 0;
      this.queueLength = 512;
      this.elapsedSamples += 512 * this.rateRatio;
      if (this.elapsedSamples >= this.lastSegmentEnd()) this.ended = true;
      return;
    }

    // Busca WSOLA: deslocamento que melhor alinha o grão candidato com
    // a sobreposição já sintetizada (referência normalizada, como no
    // caminho offline que preservou o fundamental do grave).
    let offset = 0;
    if (!this.firstFrame) {
      const ref = this.refBuffer;
      let energyRef = 0;
      for (let i = 0; i < 384; i++) {
        const sum = this.windowSum[i];
        const b = sum > 1e-4 ? this.monoOla[i] / sum : 0;
        ref[i] = b;
        energyRef += b * b;
      }
      if (energyRef > 1e-12) {
        let bestOffset = 0;
        let bestScore = -Infinity;
        const stages = this.searchStages;
        let center = 0;
        for (const [range, step, sampleStep] of stages) {
          // Energia da referência NA MESMA densidade de amostragem do
          // candidato: comparar scores de densidades diferentes (passo
          // 2 nas etapas grossas, 1 na fina) com a energia cheia fazia
          // a etapa fina sempre "ganhar", mesmo alinhando pior.
          let sampledRefEnergy = 0;
          for (let i = 0; i < 384; i += sampleStep) {
            sampledRefEnergy += ref[i] * ref[i];
          }
          if (sampledRefEnergy <= 1e-12) continue;
          for (
            let candidate = center - range;
            candidate <= center + range;
            candidate += step
          ) {
            if (candidate < -512 || candidate > 512)
              continue;
            const start = nominal + candidate;
            let dot = 0;
            let candidateEnergy = 0;
            // Caminho rápido da correlação: interpolação linear basta
            // para alinhar a fase e custa uma fração da cúbica — é o
            // laço mais quente do motor em tempo real.
            for (let i = 0; i < 384; i += sampleStep) {
              let pos = start + i * pitchFactor;
              if (seg.infinite || seg.loopUntilElapsed !== undefined) {
                const length = segEnd - segStart;
                pos =
                  segStart + (((pos - segStart) % length) + length) % length;
              } else if (pos < segStart || pos >= segEnd) {
                continue;
              }
              const base = Math.floor(pos);
              const frac = pos - base;
              const a =
                base >= 0 && base < this.mono.length
                  ? (this.mono[base] || 0) / 32768
                  : 0;
              const nextIdx = base + 1;
              const b =
                nextIdx >= segStart &&
                nextIdx < segEnd &&
                nextIdx >= 0 &&
                nextIdx < this.mono.length
                  ? (this.mono[nextIdx] || 0) / 32768
                  : a;
              const v = a + (b - a) * frac;
              dot += v * ref[i];
              candidateEnergy += v * v;
            }
            if (candidateEnergy <= 1e-12) continue;
            const score =
              dot / Math.sqrt(candidateEnergy * sampledRefEnergy);
            if (score > bestScore) {
              bestScore = score;
              bestOffset = candidate;
            }
          }
          center = bestOffset;
        }
        if (bestScore > -Infinity) offset = bestOffset;
      }
    }

    const grainStart = nominal + offset;
    const addGrain = (data: Int16Array, ola: Float32Array) => {
      if (
        pitchFactor === 1 &&
        !seg.infinite &&
        seg.loopUntilElapsed === undefined
      ) {
        // Sem mudança de tom: cópia direta das amostras do grão.
        const from = Math.max(0, Math.ceil(segStart - grainStart));
        const to = Math.min(2048, Math.floor(segEnd - grainStart));
        for (let i = from; i < to; i++) {
          ola[i] += ((data[grainStart + i] || 0) / 32768) * this.window[i];
        }
        return;
      }
      for (let i = 0; i < 2048; i++) {
        ola[i] +=
          this.readSample(
            data,
            grainStart + i * pitchFactor,
            segStart,
            segEnd,
            !!seg.infinite || seg.loopUntilElapsed !== undefined
          ) * this.window[i];
      }
    };
    for (let c = 0; c < this.channels.length; c++) {
      addGrain(this.channels[c], this.ola[c]);
    }
    addGrain(this.mono, this.monoOla);
    for (let i = 0; i < 2048; i++) {
      this.windowSum[i] += this.window[i];
    }

    // Entrega o salto de síntese normalizado e desloca a sobreposição.
    for (let c = 0; c < this.channels.length; c++) {
      const ola = this.ola[c];
      const q = this.queue[c];
      for (let i = 0; i < 512; i++) {
        const sum = this.windowSum[i];
        q[i] = sum > 1e-4 ? ola[i] / sum : 0;
      }
      ola.copyWithin(0, 512);
      ola.fill(0, 2048 - 512);
    }
    this.monoOla.copyWithin(0, 512);
    this.monoOla.fill(0, 2048 - 512);
    this.windowSum.copyWithin(0, 512);
    this.windowSum.fill(0, 2048 - 512);

    this.queuePos = 0;
    this.queueLength = 512;
    this.firstFrame = false;
    this.elapsedSamples += 512 * this.rate * this.rateRatio;
    if (this.elapsedSamples >= this.lastSegmentEnd()) this.ended = true;
  }

  /**
   * Preenche os canais de saída (bloco do worklet, tipicamente 128
   * amostras). Canal mono alimenta os dois lados.
   */
  render(outputs: Float32Array[]): void {
    if (outputs.length === 0) return;
    const frames = outputs[0].length;
    let written = 0;
    while (written < frames) {
      if (this.queuePos >= this.queueLength) {
        if (this.ended && this.queueLength === 0) {
          for (const out of outputs) out.fill(0, written);
          return;
        }
        this.synthesizeFrame();
      }
      const available = Math.min(
        frames - written,
        this.queueLength - this.queuePos
      );
      for (let c = 0; c < outputs.length; c++) {
        const source = this.queue[Math.min(c, this.queue.length - 1)];
        outputs[c].set(
          source.subarray(this.queuePos, this.queuePos + available),
          written
        );
      }
      this.queuePos += available;
      written += available;
      if (this.queuePos >= this.queueLength) {
        this.queuePos = 0;
        this.queueLength = 0;
      }
    }
  }
}

export const REALTIME_PROCESSOR_NAME = "multimusic-realtime-stretch";

/**
 * Fonte do AudioWorklet (Blob, sem dependência): a mesma classe acima
 * serializada + uma casca fina de mensagens. O alias cobre o nome
 * minificado no build de produção.
 */
export function realtimeWorkletSource(): string {
  return [
    clampRateValue.toString(),
    clampSemitonesValue.toString(),
    RealtimeStretchEngine.toString(),
    // Alias só quando o build minificou o nome; sem minificar, a
    // declaração da classe já tem esse nome e redeclarar quebraria.
    RealtimeStretchEngine.name === "RealtimeStretchEngine"
      ? ""
      : `var RealtimeStretchEngine = ${RealtimeStretchEngine.name};`,
    `
class MultimusicRealtimeStretch extends AudioWorkletProcessor {
  constructor() {
    super();
    this.engine = null;
    this.playing = false;
    this.startFrame = 0;
    this.pendingParams = null;
    this.endedPosted = false;
    this.port.onmessage = (event) => {
      const data = event.data || {};
      try {
        if (data.type === "data") {
          const channels = (data.channels || []).map(
            (b) => new Int16Array(b)
          );
          this.engine = new RealtimeStretchEngine(
            channels,
            data.sampleRate || sampleRate,
            sampleRate
          );
          this.playing = false;
        } else if (data.type === "start" && this.engine) {
          this.engine.start(data.segments || [], data.rate, data.semitones);
          this.startFrame = data.startFrame || 0;
          this.playing = true;
          this.endedPosted = false;
          this.pendingParams = null;
        } else if (data.type === "params" && this.engine) {
          this.pendingParams = {
            rate: data.rate,
            semitones: data.semitones,
            applyFrame: data.applyFrame || 0,
          };
        } else if (data.type === "stop") {
          this.playing = false;
          this.pendingParams = null;
        }
      } catch (error) {
        this.port.postMessage({
          type: "error",
          message: String((error && error.message) || error),
        });
      }
    };
  }
  process(inputs, outputs) {
    const output = outputs[0];
    if (!output || output.length === 0) return true;
    if (
      this.pendingParams &&
      currentFrame >= this.pendingParams.applyFrame &&
      this.engine
    ) {
      this.engine.setParams(
        this.pendingParams.rate,
        this.pendingParams.semitones
      );
      this.pendingParams = null;
    }
    if (!this.playing || !this.engine || currentFrame < this.startFrame) {
      for (const channel of output) channel.fill(0);
      return true;
    }
    this.engine.render(output);
    if (this.engine.ended && !this.endedPosted) {
      this.endedPosted = true;
      this.port.postMessage({ type: "ended" });
    }
    return true;
  }
}
registerProcessor("${REALTIME_PROCESSOR_NAME}", MultimusicRealtimeStretch);
`,
  ].join("\n");
}
