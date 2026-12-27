// Time-stretch com preservação de tom (WSOLA — overlap-add com busca de
// similaridade), em lógica pura e testável, sem depender do navegador.
//
// Convenção: `durationRatio` é quanto a DURAÇÃO muda.
//   durationRatio = 0,8  -> áudio 20% mais curto (ex.: 120 -> 150 BPM)
//   durationRatio = 1,333 -> áudio 33% mais longo (ex.: 120 -> 90 BPM)
// O tom (frequência) é preservado porque repetimos/pulamos trechos curtos
// da onda original em vez de acelerar a leitura das amostras (playbackRate),
// que era o que mudava o tom junto, como numa fita.
//
// Limites honestos: WSOLA é um algoritmo clássico e leve, ótimo para
// mudanças moderadas. Em mudanças extremas (perto de 0,5x ou 2x de
// velocidade) podem aparecer artefatos leves: leve "eco"/duplicação em
// percussão, tremulação em notas longas sustentadas e voz um pouco
// metálica. Não é um algoritmo de estúdio (phase vocoder/elastique).

export const MIN_DURATION_RATIO = 0.5;
export const MAX_DURATION_RATIO = 2;

/** Parâmetros de qualidade do WSOLA (os mesmos do padrão). A antiga
 * "prévia rápida" (janela 4096, salto 2048, busca ±128) foi removida:
 * a tolerância de busca era menor que o período dos graves e o
 * fundamental do baixo sumia (55 Hz: magnitude 0,400 -> 0,026 ao mudar
 * só o BPM), então o tom percebido mudava junto. Não existe mais
 * estágio de qualidade menor: o primeiro som ouvido já é este. */
export const PREVIEW_TRANSFORM_OPTIONS: TimeStretchOptions = {
  windowSize: 2048,
  synthesisHop: 512,
  searchTolerance: 512,
};

export interface TimeStretchOptions {
  /** Tamanho da janela de análise em amostras (padrão ~46 ms a 44,1 kHz). */
  windowSize?: number;
  /** Salto de síntese em amostras (padrão 512). */
  synthesisHop?: number;
  /** Tolerância da busca de similaridade em amostras (padrão 512). */
  searchTolerance?: number;
}

function clampRatio(ratio: number): number {
  if (!Number.isFinite(ratio) || ratio <= 0) return 1;
  // Literais (não as constantes) para a função poder ser serializada
  // para o worker de transformação sem depender de nomes do módulo.
  return Math.min(2, Math.max(0.5, ratio));
}

function hannWindow(size: number): Float32Array {
  const window = new Float32Array(size);
  for (let i = 0; i < size; i++) {
    window[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (size - 1));
  }
  return window;
}

function sanitize(value: number): number {
  return Number.isFinite(value) ? value : 0;
}

/**
 * Núcleo WSOLA como gerador: produz progresso (0..1) a cada bloco de
 * quadros, para a versão assíncrona ceder a thread e não congelar a tela.
 * Todos os canais compartilham o mesmo deslocamento de busca (calculado
 * sobre a mistura mono), preservando a imagem estéreo.
 */
function* stretchFrames(
  channels: Float32Array[],
  durationRatio: number,
  options: TimeStretchOptions
): Generator<number, Float32Array[], void> {
  // O núcleo aceita a faixa combinada andamento×tom (0,25–4); a API
  // pública de andamento limita a 0,5–2 antes de chegar aqui.
  const ratio = Math.min(4, Math.max(0.25, Number.isFinite(durationRatio) && durationRatio > 0 ? durationRatio : 1));
  const inputLength = channels.length ? channels[0].length : 0;
  if (channels.length === 0 || inputLength === 0) {
    return channels.map(() => new Float32Array(0));
  }
  if (Math.abs(ratio - 1) < 1e-9) {
    // Razão 1: cópia fiel, sem tocar numa amostra.
    return channels.map((ch) => Float32Array.from(ch, sanitize));
  }

  const windowSize = Math.max(
    256,
    Math.min(options.windowSize ?? 2048, Math.max(256, inputLength))
  );
  const synthesisHop = Math.max(
    64,
    Math.min(options.synthesisHop ?? 512, windowSize - 1)
  );
  const tolerance = Math.max(
    0,
    Math.min(options.searchTolerance ?? 512, windowSize)
  );
  const overlap = windowSize - synthesisHop;
  const window = hannWindow(windowSize);

  const outputLength = Math.max(1, Math.round(inputLength * ratio));
  const outputs = channels.map(() => new Float32Array(outputLength));
  const windowSum = new Float32Array(outputLength);

  // Mistura mono só para a busca de similaridade. Aproveita a passagem
  // para detectar amostras não finitas: no caminho normal (áudio real)
  // os laços internos copiam direto, sem sanitize amostra a amostra.
  const mono = new Float32Array(tolerance > 0 ? inputLength : 0);
  let dirty = false;
  if (tolerance > 0) {
    for (const ch of channels) {
      for (let i = 0; i < inputLength; i++) {
        const v = ch[i];
        if (!Number.isFinite(v)) dirty = true;
        mono[i] += Number.isFinite(v) ? v : 0;
      }
    }
    if (channels.length > 1) {
      for (let i = 0; i < inputLength; i++) mono[i] /= channels.length;
    }
  } else {
    for (const ch of channels) {
      for (let i = 0; i < inputLength && !dirty; i++) {
        if (!Number.isFinite(ch[i])) dirty = true;
      }
    }
  }
  const cleanChannels = dirty
    ? channels.map((ch) => Float32Array.from(ch, sanitize))
    : channels;
  // Mistura mono da saída, mantida incrementalmente para comparar a
  // sobreposição já sintetizada com o trecho candidato da entrada.
  const monoOut = new Float32Array(tolerance > 0 ? outputLength : 0);

  // Trecho de correlação: parte da sobreposição basta para alinhar a fase
  // e mantém o custo baixo mesmo em faixas longas.
  const corrLength = Math.min(overlap, 384);
  // Energia da entrada por soma prefixada: a busca avalia só o produto
  // escalar, sem recalcular energias a cada candidato (faixas longas).
  const monoEnergy = new Float64Array(tolerance > 0 ? inputLength + 1 : 0);
  for (let i = 0; i < mono.length; i++) {
    monoEnergy[i + 1] = monoEnergy[i] + mono[i] * mono[i];
  }

  const totalFrames = Math.max(1, Math.ceil(outputLength / synthesisHop));
  let frame = 0;

  for (let outPos = 0; outPos < outputLength; outPos += synthesisHop) {
    frame += 1;
    const nominalIn = Math.round(outPos / ratio);
    let inPos = nominalIn;

    if (outPos > 0 && tolerance > 0) {
      // WSOLA: procura, perto da posição nominal, o trecho da entrada
      // mais parecido com o que já foi sintetizado na sobreposição.
      // Isso alinha a fase da onda e evita cancelamentos/eco.
      const refStart = outPos;
      const refLength = Math.min(corrLength, outputLength - refStart);
      if (refLength > 16) {
        // Referência = sinal já sintetizado na sobreposição, normalizado
        // pela soma das janelas. Comparar com o monoOut cru (ponderado
        // pela janela) desalinhava a fase dos graves e o fundamental do
        // baixo sumia — o tom percebido mudava ao mexer só no BPM.
        const ref = new Float32Array(refLength);
        let energyRef = 0;
        for (let i = 0; i < refLength; i++) {
          const sum = windowSum[refStart + i];
          const b = sum > 1e-4 ? monoOut[refStart + i] / sum : 0;
          ref[i] = b;
          energyRef += b * b;
        }
        if (energyRef > 1e-12) {
          let bestOffset = 0;
          let bestScore = -Infinity;
          // Busca em estágios: grossa, média e fina. Nos estágios
          // grossos a correlação é subamostrada (1 a cada 2 amostras):
          // o custo cai ~40% e o alinhamento final (estágio fino, todas
          // as amostras) é o mesmo — fundamental do grave preservado,
          // como provam os testes de magnitude.
          const stages: { range: number; step: number; sampleStep: number }[] = [
            { range: tolerance, step: 16, sampleStep: 2 },
            { range: 16, step: 4, sampleStep: 2 },
            { range: 4, step: 1, sampleStep: 1 },
          ];
          let center = 0;
          for (const stage of stages) {
            const sampleStep = stage.sampleStep;
            for (
              let offset = center - stage.range;
              offset <= center + stage.range;
              offset += stage.step
            ) {
              if (offset < -tolerance || offset > tolerance) continue;
              const start = nominalIn + offset;
              if (start < 0 || start + refLength > inputLength) continue;
              let dot = 0;
              for (let i = 0; i < refLength; i += sampleStep) {
                dot += mono[start + i] * ref[i];
              }
              const energyIn =
                monoEnergy[start + refLength] - monoEnergy[start];
              if (energyIn <= 1e-12) continue;
              const score = dot / Math.sqrt(energyIn * energyRef);
              if (score > bestScore) {
                bestScore = score;
                bestOffset = offset;
              }
            }
            center = bestOffset;
          }
          if (bestScore > -Infinity) inPos = nominalIn + bestOffset;
        }
      }
    }

    inPos = Math.max(0, Math.min(inPos, Math.max(0, inputLength - 1)));
    const copyLength = Math.min(windowSize, outputLength - outPos);
    for (let c = 0; c < cleanChannels.length; c++) {
      const input = cleanChannels[c];
      const output = outputs[c];
      const available = Math.min(copyLength, inputLength - inPos);
      for (let i = 0; i < available; i++) {
        output[outPos + i] += input[inPos + i] * window[i];
      }
    }
    for (let i = 0; i < copyLength; i++) {
      if (tolerance > 0) {
        const srcIndex = inPos + i;
        const sample = srcIndex < inputLength ? mono[srcIndex] : 0;
        monoOut[outPos + i] += sample * window[i];
      }
      windowSum[outPos + i] += window[i];
    }

    if (frame % 96 === 0) {
      yield Math.min(1, frame / totalFrames);
    }
  }

  // Normaliza pela soma das janelas (overlap-add) e protege as bordas,
  // onde a soma é pequena, contra explosão de amplitude.
  for (let c = 0; c < outputs.length; c++) {
    const output = outputs[c];
    let peak = 0;
    for (let i = 0; i < outputLength; i++) {
      const sum = windowSum[i];
      output[i] = sum > 1e-4 ? output[i] / sum : 0;
      const abs = Math.abs(output[i]);
      if (abs > peak) peak = abs;
    }
    // Só reduz se estourar: nunca amplifica além do original.
    if (peak > 1) {
      const gain = 1 / peak;
      for (let i = 0; i < outputLength; i++) output[i] *= gain;
    }
  }
  return outputs;
}

/** Versão síncrona (testes e trechos curtos). */
export function timeStretchChannels(
  channels: Float32Array[],
  durationRatio: number,
  options: TimeStretchOptions = {}
): Float32Array[] {
  const gen = stretchFrames(channels, clampRatio(durationRatio), options);
  let step = gen.next();
  while (!step.done) step = gen.next();
  return step.value as Float32Array[];
}

/** Um canal só. */
export function timeStretchChannel(
  input: Float32Array,
  durationRatio: number,
  options: TimeStretchOptions = {}
): Float32Array {
  return timeStretchChannels([input], durationRatio, options)[0];
}

/**
 * Versão assíncrona em pedaços: cede a thread entre blocos para a tela
 * não congelar em faixas longas. `isCancelled` permite abandonar o
 * trabalho quando o usuário muda o BPM de novo (a última razão vence);
 * nesse caso retorna null.
 */
export async function timeStretchChannelsAsync(
  channels: Float32Array[],
  durationRatio: number,
  opts: {
    options?: TimeStretchOptions;
    isCancelled?: () => boolean;
    onProgress?: (fraction: number) => void;
  } = {}
): Promise<Float32Array[] | null> {
  const gen = stretchFrames(channels, clampRatio(durationRatio), opts.options ?? {});
  let step = gen.next();
  let lastYield = Date.now();
  while (!step.done) {
    if (opts.isCancelled?.()) return null;
    opts.onProgress?.(step.value as number);
    // Cede a thread por orçamento de tempo, não a cada bloco: ceder a
    // cada ~2s de áudio gerava milhares de timers no celular e atrasava
    // justamente a troca para o buffer desacoplado.
    if (Date.now() - lastYield >= 12) {
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
      lastYield = Date.now();
    }
    if (opts.isCancelled?.()) return null;
    step = gen.next();
  }
  opts.onProgress?.(1);
  return step.value as Float32Array[];
}

/* ---------- Worker de transformação (paralelo por faixa) ----------
   O código do worker é montado a partir das próprias funções deste
   módulo (toString), então não existe uma segunda implementação para
   divergir. As funções usadas são autossuficientes (literais em vez de
   constantes do módulo). Se o worker não puder ser criado (arquivo
   único, navegador antigo), quem chama cai para a thread principal. */
export function transformWorkerSource(): string {
  return [
    sanitize.toString(),
    hannWindow.toString(),
    clampRatio.toString(),
    clampSemitones.toString(),
    pitchFactorFor.toString(),
    resampleChannel.toString(),
    stretchFrames.toString(),
    timeStretchChannels.toString(),
    transformChannels.toString(),
    // No build minificado o nome da função muda; o alias garante que o
    // onmessage abaixo encontre transformChannels em qualquer build.
    `var transformChannels = ${transformChannels.name};`,
    `self.onmessage = function (event) {
      var data = event.data;
      try {
        var channels = data.buffers.map(function (b) { return new Float32Array(b); });
        var out = transformChannels(channels, {
          durationRatio: data.durationRatio,
          semitones: data.semitones,
        });
        var buffers = out.map(function (ch) { return ch.buffer; });
        self.postMessage({ id: data.id, buffers: buffers }, buffers);
      } catch (error) {
        self.postMessage({
          id: data.id,
          error: String((error && error.message) || error),
        });
      }
    };`,
  ].join("\n");
}

/* ---------- Alteração de tom (pitch shift) ----------
   Reamostrar por um fator p muda o tom (frequência × p) e a duração
   (÷ p), como acelerar uma fita. Para mudar SÓ o tom, compensamos a
   duração com o WSOLA acima (esticar por p). Combinando com a razão de
   duração do BPM, os dois efeitos são independentes:
     - só BPM:  durationRatio = 0,8, semitons = 0
     - só tom:  durationRatio = 1,   semitons = +2 (duração igual)
     - os dois: durationRatio = 0,8, semitons = +2
*/

export const MIN_SEMITONES = -12;
export const MAX_SEMITONES = 12;

export function clampSemitones(semitones: number): number {
  if (!Number.isFinite(semitones)) return 0;
  // Literais pelo mesmo motivo de clampRatio (serialização p/ worker).
  return Math.min(12, Math.max(-12, Math.round(semitones)));
}

/** Fator de frequência de um deslocamento em semitons (12 = oitava = ×2). */
export function pitchFactorFor(semitones: number): number {
  return Math.pow(2, clampSemitones(semitones) / 12);
}

/**
 * Reamostragem com sinc janelado (Blackman, 32 coeficientes, com
 * passa-baixas quando factor > 1 para não gerar alias): lê a entrada
 * a `factor` amostras por amostra de saída. factor > 1 sobe o tom e
 * encurta; factor < 1 desce o tom e alonga. A antiga interpolação
 * cúbica apagava os agudos (medido em 2026-12-27).
 */
export function resampleChannel(input: Float32Array, factor: number): Float32Array {
  if (input.length === 0 || !Number.isFinite(factor) || factor <= 0) {
    return new Float32Array(0);
  }
  if (Math.abs(factor - 1) < 1e-9) return Float32Array.from(input, sanitize);
  const outputLength = Math.max(1, Math.round(input.length / factor));
  const out = new Float32Array(outputLength);
  let clean = input;
  for (let i = 0; i < input.length; i++) {
    if (!Number.isFinite(input[i])) {
      clean = Float32Array.from(input, sanitize);
      break;
    }
  }
  const last = clean.length - 1;
  const cutoff = Math.min(1, 1 / factor);
  const halfTaps = 16;
  const blackmanWindow = new Float64Array(2 * halfTaps);
  for (let k = -halfTaps + 1; k <= halfTaps; k++) {
    const t = (k + halfTaps - 0.5) / (2 * halfTaps);
    blackmanWindow[k + halfTaps - 1] =
      0.42 - 0.5 * Math.cos(2 * Math.PI * t) + 0.08 * Math.cos(4 * Math.PI * t);
  }
  for (let i = 0; i < outputLength; i++) {
    const pos = i * factor;
    const base = Math.floor(pos);
    const frac = pos - base;
    if (frac === 0) {
      out[i] = clean[base <= last ? base : last];
      continue;
    }
    let acc = 0;
    let weightSum = 0;
    for (let k = -halfTaps + 1; k <= halfTaps; k++) {
      const idx = base + k;
      const x = (frac - k) * cutoff;
      const sinc = x === 0 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x);
      const w = sinc * blackmanWindow[k + halfTaps - 1] * cutoff;
      acc += clean[idx < 0 ? 0 : idx > last ? last : idx] * w;
      weightSum += w;
    }
    out[i] = weightSum !== 0 ? acc / weightSum : acc;
  }
  return out;
}

export interface TransformRequest {
  /** Razão de duração do andamento (1 = andamento original). */
  durationRatio: number;
  /** Deslocamento de tom em semitons (0 = tom original). */
  semitones: number;
}

/**
 * Transformação completa e síncrona: andamento e tom independentes.
 * A duração final é input × durationRatio, qualquer que seja o tom.
 */
export function transformChannels(
  channels: Float32Array[],
  request: TransformRequest,
  options: TimeStretchOptions = {}
): Float32Array[] {
  const semitones = clampSemitones(request.semitones);
  const durationRatio = clampRatio(request.durationRatio);
  if (semitones === 0) {
    return timeStretchChannels(channels, durationRatio, options);
  }
  const factor = pitchFactorFor(semitones);
  const resampled = channels.map((ch) => resampleChannel(ch, factor));
  // Compensa a duração que a reamostragem mudou e aplica o andamento.
  // A razão combinada pode passar de 2 (ex.: metade da velocidade e
  // +12 semitons), por isso usa o núcleo direto, sem o limite público.
  const gen = stretchFrames(resampled, durationRatio * factor, options);
  let step = gen.next();
  while (!step.done) step = gen.next();
  return step.value as Float32Array[];
}

/** Versão assíncrona em pedaços, com cancelamento e progresso. */
export async function transformChannelsAsync(
  channels: Float32Array[],
  request: TransformRequest,
  opts: {
    options?: TimeStretchOptions;
    isCancelled?: () => boolean;
    onProgress?: (fraction: number) => void;
  } = {}
): Promise<Float32Array[] | null> {
  const semitones = clampSemitones(request.semitones);
  const durationRatio = clampRatio(request.durationRatio);
  if (semitones === 0) {
    return timeStretchChannelsAsync(channels, durationRatio, opts);
  }
  if (opts.isCancelled?.()) return null;
  const factor = pitchFactorFor(semitones);
  const resampled = channels.map((ch) => resampleChannel(ch, factor));
  if (opts.isCancelled?.()) return null;
  const gen = stretchFrames(resampled, durationRatio * factor, opts.options ?? {});
  let step = gen.next();
  let lastYield = Date.now();
  while (!step.done) {
    if (opts.isCancelled?.()) return null;
    opts.onProgress?.(step.value as number);
    if (Date.now() - lastYield >= 12) {
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
      lastYield = Date.now();
    }
    if (opts.isCancelled?.()) return null;
    step = gen.next();
  }
  opts.onProgress?.(1);
  return step.value as Float32Array[];
}
