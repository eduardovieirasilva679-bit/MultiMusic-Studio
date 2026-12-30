import type { BaseSegment } from "./lib/recordingLine";
import { memo, useEffect, useMemo, useRef, useCallback, useState } from "react";
import type { CSSProperties } from "react";
import {
  clamp,
  computePeaks,
  decodedMemoryBytes,
  formatMemory,
  formatTime,
  parseSecondsInput,
  validateRepeat,
} from "./lib/audioMath";
import {
  clampBpm,
  clickEventsInWindow,
  effectiveBpm,
  formatBpm,
  musicalPosition,
  parseBpmInput,
  playbackRateFor,
  tapTempoBpm,
} from "./lib/tempo";
import { detectSections } from "./lib/sectionDetection";
import {
  SECTION_KINDS,
  currentSectionId,
  sectionKind,
  sectionRanges,
} from "./lib/sectionVisual";
import {
  MAX_OUTPUT_CHANNELS,
  VOICE_GUIDE_ROUTE_KEY,
  isCueTrackName,
  outputOptions,
  routeGains,
  routeHighestChannel,
  sanitizeOutputRoutes,
} from "./lib/outputRouting";
import type { OutputRoute } from "./lib/outputRouting";
import {
  PAD_TYPE_OPTIONS,
  padAttackTau,
  padFilter,
  shimmerImpulse,
  padVoiceFrequency,
  padVoices,
  sanitizePadSettings,
} from "./lib/pad";
import type { PadSettings, PadType } from "./lib/pad";
import {
  CHORD_QUALITY_OPTIONS,
  analyzeChords,
  chordCorrectionKey,
  chordLabel,
  isPercussionTrackName,
  sanitizeChordCorrections,
} from "./lib/chords";
import type {
  ChordCorrections,
  ChordQuality,
  ChordSegment,
} from "./lib/chords";
import {
  NOTE_NAMES_EN,
  keyLabelEn,
  keyLabelPtEn,
  parseManualSongKeyByOwner,
  semitonesToTarget,
  targetRoot,
  withManualSongKey,
} from "./lib/keyShift";
import type { ManualSongKeyByOwner } from "./lib/keyShift";
import type { ManualSongKey } from "./lib/keyShift";
import {
  BUTTON_SIZES,
  CHANNEL_NAME_SIZES,
  CHANNEL_STYLES,
  FADER_STYLES,
  MASTER_SIDES,
  SECTION_COLOR_OPTIONS,
  SECTION_STYLES,
  WAVE_STYLES,
  sanitizeVisualSettings,
  waveStyleDefaultView,
} from "./lib/visualSettings";
import type {
  ButtonSizeId,
  ChannelNameSizeId,
  ChannelStyleId,
  FaderStyleId,
  MasterSideId,
  SectionStyleId,
  VisualSettings,
  WaveStyleId,
} from "./lib/visualSettings";

import {
  accumulateChroma,
  analysisCenters,
  chromaForFrame,
  detectKeyFromChroma,
  framePositionWeight,
  isNonTonalTrackName,
  keyName,
  transposedKeyName,
} from "./lib/keyDetection";
import type { KeyDetection } from "./lib/keyDetection";
import {
  pickPortugueseVoice,
  sanitizeVoiceGuideSettings,
  sectionAtPosition,
  spokenSectionName,
} from "./lib/voiceGuide";
import type {
  Announcement,
  AnnouncementOverride,
  CustomAnnouncement,
  VoiceGuideSettings,
} from "./lib/voiceGuide";
import {
  guideAnnouncementStartSeconds,
  guideVoiceTransform,
  pickVoiceByKind,
  resolveAnnouncements,
} from "./lib/voiceGuide";
import type { VoiceKind } from "./lib/voiceGuide";
import {
  COMP_PRESETS,
  COMP_TYPES,
  compColorCompensation,
  compColorCurve,
  compTransferDb,
  compTypeSpec,
  effectiveCompParams,
  DEFAULT_CHANNEL_FX,
  EQ_BAND_LABELS,
  EQ_BAND_TYPES,
  EQ_PRESETS,
  HPF_MAX_FREQ,
  HPF_MIN_FREQ,
  eqResponseDb,
  formatFreq,
  isFxActive,
  sanitizeChannelFx,
  sanitizeFxMap,
} from "./lib/channelFx";
import type { ChannelFx } from "./lib/channelFx";
import {
  applyLatencyCompensation,
  channelIndices,
  hasExactDeviceId,
  isDeviceUnavailableError,
  withoutExactDeviceId,
  channelOptions,
  channelSelectionLabel,
  estimateLatencyMs,
  sanitizeInputPanel,
  selectChannels,
  takeNeedsProcessing,
  totalCompensationMs,
} from "./lib/inputPanel";
import type { InputPanelSettings } from "./lib/inputPanel";
import {
  MAX_RECORD_SECONDS,
  PEAK_BUCKET_MS,
  appendPeak,
  blockPeak,
  formatCountdown,
  isClipping,
  mixBaseIntoTake,
  recordLimitReached,
  recordNearLimit,
  recordRemainingSeconds,
  visiblePeaks,
} from "./lib/recordingLine";
import { DEMO_BPM, DEMO_MARKERS, DEMO_NAME, demoTrackFiles } from "./lib/demoProject";
import {
  tutorialTopic,
  type TutorialTopicId,
} from "./lib/tutorialGuide";
import {
  deleteRecording,
  deleteTake,
  loadAllRecordings,
  loadTakes,
  saveRecording,
  saveTake,
} from "./lib/recordingStore";
import {
  deleteStoredProject,
  estimateStorage,
  listStoredProjects,
  loadStoredProjectAudios,
  projectAudioSignature,
  saveStoredProjectAudios,
  saveStoredProjectMeta,
  totalAudioBytes,
} from "./lib/projectStore";
import type { StoredProjectMeta } from "./lib/projectStore";
import type { StoredTake } from "./lib/recordingStore";
import {
  MAX_FADE_SECONDS,
  clipBaseLength,
  clipSpan,
  defaultClipEdit,
  fadeGainAt,
  isClipEdited,
  mapClipSegments,
  moveClip,
  normalizeClipEdit,
  splitClipAt,
  stretchClipEnd,
  stretchClipStart,
  stretchClipToLength,
  stretchToProjectEnd,
  trimClipEnd,
  trimClipStart,
} from "./lib/clipEdit";
import type { ClipEdit } from "./lib/clipEdit";
import { moveTrackToIndex, reorderTargetIndex } from "./lib/trackOrder";
import {
  clampSemitones,
  transformChannelsAsync,
  transformWorkerSource,
} from "./lib/timeStretch";
import {
  REALTIME_PROCESSOR_NAME,
  floatToInt16,
  realtimeWorkletSource,
} from "./lib/realtimeStretch";
import type { RealtimeSegment } from "./lib/realtimeStretch";
import {
  dbToFaderPosition,
  faderToVolume,
  formatDbDisplay,
  MAX_VOLUME,
  formatPan,
  panCrossDelayMix,
  panMatrix,
  parseDbInput,
  snapPan,
  volumeToDb,
  volumeToFader,
} from "./lib/fader";
import {
  anchoredScrollLeft,
  dragSeekTime,
  anchoredScrollTop,
  followScrollLeft,
  playheadScreenX,
  laneRowHeight,
  rulerStepSeconds,
  pinchAxis,
  pinchZoomValue,
  stepZoomLevel,
  LANE_ZOOM_X_LEVELS,
  LANE_ZOOM_Y_LEVELS,
  type PinchAxis,
} from "./lib/laneZoom";
import { downsampleChannels, shouldDownsample } from "./lib/downsample";
import {
  parseManualSectionsByKey,
  parseTimeInput,
  validateManualSection,
  withManualSections,
} from "./lib/manualSection";
import type { TrackWindows } from "./lib/sectionDetection";
import {
  MAX_REPEAT_BLOCKS,
  MAX_REPEAT_PASSES,
  buildRepeatProgram,
  clampPassCount,
  defaultRepeatBlock,
  isTrackInPass,
  programPhaseAtElapsed,
  programPositionAtElapsed,
  repeatPlanPlayDecision,
  sanitizePersistedRepeatPlan,
  sectionRegion,
  sortRepeatBlocks,
  toggleTrackInPass,
  validateRepeatBlocks,
  validateRepeatPlan,
} from "./lib/repeatPlan";
import type {
  PersistedRepeatBlock,
  PersistedRepeatPlan,
  ProgramPhase,
  RepeatProgram,
  ResolvedRepeatBlock,
} from "./lib/repeatPlan";
import {
  canAddToLiveLibrary,
  findStoredProjectForSong,
  isLiveOnlyStorageId,
  liveOnlyStorageId,
  LIVE_LIBRARY_FULL_MESSAGE,
  liveLibraryOverLimit,
  loadedIndexAfterChange,
  MAX_LIVE_LIBRARY_SONGS,
  moveItem,
  nextSongIndex,
  previousSongIndex,
  sanitizePersistedSetlist,
  transitionDelaySeconds,
} from "./lib/setlist";
import type { LiveTransition } from "./lib/setlist";
import {
  COVER_AUTO_MIN_SCORE,
  coverSearchTerm,
  fetchCoverOptions,
  scoreCoverOption,
} from "./lib/coverSearch";
import {
  EXPORT_FORMATS,
  encodeWav,
  estimatedExportBytes,
  exportFileName,
  exportFormatById,
  supportedExportMime,
} from "./lib/exportAudio";
import type { ExportFormat, ExportFormatId } from "./lib/exportAudio";
import {
  AUDIO_FILE_ACCEPT,
  fileExtension,
  isSupportedAudioFileName,
  trackBaseName,
  undecodableMessage,
  unsupportedFormatMessage,
} from "./lib/audioFormats";
import type { CoverOption } from "./lib/coverSearch";
import {
  READY_COVERS,
  generateProjectCover,
  compositeReadyCover,
  generateReadyCover,
} from "./lib/projectCover";
import type { ReadyCoverId } from "./lib/projectCover";
import { importConcurrency, mapWithConcurrency } from "./lib/importTracks";
import { sanitizeProjectSnapshot } from "./lib/projectSnapshot";
import { SerialSaveQueue } from "./lib/saveQueue";
import {
  computeWavPeaks,
  convertWavChunk,
  parseWavHeader,
  wavWorkerSource,
} from "./lib/wavParser";
import type { WavDecoded, WavError } from "./lib/wavParser";

const PAD_ROUTE_KEY = "__pad__";

type Track = {
  id: string;
  file: File;
  name: string;
  sourceName: string;
  volume: number;
  pan: number;
  mute: boolean;
  solo: boolean;
  repeat: boolean;
  /** Cor da plaquinha do canal, escolhida pela pessoa. */
  color: string;
  duration: number;
  peaks: number[];
  memoryBytes: number;
  /** true = guardada com metade da taxa para caber na memória (selo
   *  na faixa e aviso na importação; menos brilho acima de ~11 kHz). */
  reducedRate?: boolean;
  /** true enquanto o arquivo ainda está decodificando: o canal já está
   *  na mesa (nome/cor/fader), mas ainda não toca. */
  loading?: boolean;
  /** Edição do bloco nas pistas (movimentar/cortar/esticar/fade). */
  offset?: number;
  trimStart?: number;
  trimEnd?: number;
  stretch?: number;
  fadeIn?: number;
  fadeOut?: number;
  repeatUntil?: number;
  /** true = faixa gravada no programa (limite de 5 por projeto). */
  recorded?: boolean;
};

/** Edição normalizada do bloco de uma faixa. */
function clipOf(track: Track): ClipEdit {
  return normalizeClipEdit(
    {
      offset: track.offset,
      trimStart: track.trimStart,
      trimEnd: track.trimEnd,
      stretch: track.stretch,
      fadeIn: track.fadeIn,
      fadeOut: track.fadeOut,
      repeatUntil: track.repeatUntil,
    },
    track.duration
  );
}

/**
 * Pontos do envelope de fade (elapsed musical -> ganho) para agendar
 * no nó de ganho: cruza os trechos das pistas que a faixa toca
 * (com ou sem repetições) com os limites do fade. Sem fade, um ponto
 * só com ganho 1.
 */
function fadeAutomationPoints(
  edit: ClipEdit,
  timelineSegs: readonly {
    elapsedStart: number;
    musicalStart: number;
    musicalEnd: number;
    infinite?: boolean;
  }[],
  wall: number
): { elapsed: number; gain: number }[] {
  if (edit.fadeIn <= 0 && edit.fadeOut <= 0) {
    return [{ elapsed: 0, gain: 1 }];
  }
  const span = clipSpan(edit);
  const marks = [span.start, span.start + edit.fadeIn, span.end - edit.fadeOut, span.end];
  const points: { elapsed: number; gain: number }[] = [];
  for (const seg of timelineSegs) {
    const candidates = [seg.musicalStart, seg.musicalEnd, ...marks].filter(
      (m) => m >= seg.musicalStart && m <= seg.musicalEnd
    );
    for (const musical of candidates) {
      const elapsed = seg.elapsedStart + (musical - seg.musicalStart);
      if (elapsed < -0.001 || elapsed > wall + 0.001) continue;
      points.push({ elapsed: Math.max(0, elapsed), gain: fadeGainAt(edit, musical) });
    }
    if (seg.infinite) break; // fade vale na primeira passagem do loop
  }
  points.sort((a, b) => a.elapsed - b.elapsed);
  const deduped: { elapsed: number; gain: number }[] = [];
  for (const point of points) {
    const last = deduped[deduped.length - 1];
    if (last && Math.abs(last.elapsed - point.elapsed) < 0.001) {
      last.gain = point.gain;
    } else {
      deduped.push({ ...point });
    }
  }
  return deduped.length ? deduped : [{ elapsed: 0, gain: 1 }];
}

/** Agenda o envelope de fade num parâmetro de ganho. */
function scheduleFade(
  param: AudioParam,
  edit: ClipEdit,
  timelineSegs: readonly {
    elapsedStart: number;
    musicalStart: number;
    musicalEnd: number;
    infinite?: boolean;
  }[],
  wall: number,
  ctxStart: number,
  rate: number
) {
  const points = fadeAutomationPoints(edit, timelineSegs, wall);
  param.cancelScheduledValues(ctxStart);
  points.forEach((point, i) => {
    const at = ctxStart + point.elapsed / rate;
    if (i === 0) param.setValueAtTime(point.gain, Math.max(ctxStart, at));
    else param.linearRampToValueAtTime(point.gain, at);
  });
}
function clipEndOf(track: Track): number {
  return clipSpan(clipOf(track)).end;
}

type Marker = { id: string; name: string; time: number; end?: number | null; manual?: boolean };

type StatusKind = "success" | "error" | "info";
type Status = { kind: StatusKind; text: string } | null;

/**
 * Cadeia de pan própria com a matriz cruzada de panMatrix
 * (splitter -> 4 ganhos -> merger): o conteúdo atravessa de lado,
 * então faixa com som só num canal não some ao girar o pan para o
 * outro ("quando mudo o pan pro lado direito ele some" — a cadeia
 * anterior era balance e zerava o lado com conteúdo). A soma mono
 * continua constante, sem virar volume no alto-falante.
 */
type PanChain = {
  input: GainNode;
  output: ChannelMergerNode;
  setPan: (pan: number, atTime?: number) => void;
  disconnect: () => void;
};

function createPanChain(
  context: BaseAudioContext,
  pan: number,
  channels: number
): PanChain {
  // Upmix explícito: faixa mono entra duplicada em L/R antes do
  // splitter (que é "discrete" e não duplica sozinho).
  const input = context.createGain();
  input.channelCount = 2;
  input.channelCountMode = "explicit";
  input.channelInterpretation = "speakers";
  const splitter = context.createChannelSplitter(2);
  const gainLL = context.createGain();
  const gainLR = context.createGain();
  const gainRL = context.createGain();
  const gainRR = context.createGain();
  const gainLRd = context.createGain();
  const gainRLd = context.createGain();
  const output = context.createChannelMerger(2);
  // Atraso curto (0,5 ms) só nos caminhos CRUZADOS e só perto dos
  // extremos (panCrossDelayMix): nos extremos a matriz soma L+R de
  // um lado só, e conteúdo antifase (R = −L) cancelaria e sumiria
  // no fone. Mas atraso somado ao direto cria filtro pente
  // (entalhes em 1/3/5 kHz) — ruído/coloração com pan moderado,
  // relatado tocando só as faixas. Abaixo de 70% o cruzado vai
  // direto; o atrasado entra em crossfade só rumo ao extremo.
  const delayLR = context.createDelay(0.01);
  delayLR.delayTime.value = 0.0005;
  const delayRL = context.createDelay(0.01);
  delayRL.delayTime.value = 0.0005;
  input.connect(splitter);
  splitter.connect(gainLL, 0);
  splitter.connect(gainLR, 0);
  splitter.connect(gainLRd, 0);
  splitter.connect(gainRL, 1);
  splitter.connect(gainRLd, 1);
  splitter.connect(gainRR, 1);
  gainLL.connect(output, 0, 0);
  gainRL.connect(output, 0, 0);
  gainRLd.connect(delayRL);
  delayRL.connect(output, 0, 0);
  gainLR.connect(output, 0, 1);
  gainLRd.connect(delayLR);
  delayLR.connect(output, 0, 1);
  gainRR.connect(output, 0, 1);
  const apply = (value: number, atTime?: number) => {
    const m = panMatrix(value, channels);
    const delayed = panCrossDelayMix(value);
    input.gain.value = m.inputScale;
    const pairs: Array<[GainNode, number]> = [
      [gainLL, m.leftToLeft],
      [gainLR, m.leftToRight * (1 - delayed)],
      [gainLRd, m.leftToRight * delayed],
      [gainRL, m.rightToLeft * (1 - delayed)],
      [gainRLd, m.rightToLeft * delayed],
      [gainRR, m.rightToRight],
    ];
    for (const [node, target] of pairs) {
      if (atTime === undefined) node.gain.value = target;
      else {
        // Arrastar o pan dispara dezenas de updates: cancela a
        // automação anterior para não acumular eventos no parâmetro
        // (no celular isso pode travar o valor ouvido no caminho).
        node.gain.cancelScheduledValues(atTime);
        node.gain.setTargetAtTime(target, atTime, 0.02);
      }
    }
  };
  apply(pan);
  return {
    input,
    output,
    setPan: apply,
    disconnect: () => {
      try {
        input.disconnect();
        splitter.disconnect();
        gainLL.disconnect();
        gainLR.disconnect();
        gainRL.disconnect();
        gainRR.disconnect();
        gainLRd.disconnect();
        gainRLd.disconnect();
        delayLR.disconnect();
        delayRL.disconnect();
        output.disconnect();
      } catch {
        /* já desconectada */
      }
    },
  };
}

/**
 * Roteador de saída de um canal (Configuração de saídas): recebe o
 * estéreo já com pan e entrega no Master na rota escolhida —
 * Principal L/R, só esquerda, só direita ou um canal extra da
 * interface. Fica depois do pan e antes do Master, então volume,
 * mute, solo e pan continuam valendo e a troca é ao vivo nos dois
 * motores. A soma de um lado só leva atraso curto no caminho do R
 * para conteúdo invertido entre os canais não cancelar (mesma lição
 * do pan). Exportação não passa por aqui: é a mixagem completa.
 */
type OutputRouter = {
  input: GainNode;
  output: ChannelMergerNode;
  setRoute: (route: OutputRoute, maxChannels: number, atTime?: number) => void;
};

function createOutputRouter(
  context: BaseAudioContext,
  route: OutputRoute,
  maxChannels: number
): OutputRouter {
  const input = context.createGain();
  input.channelCount = 2;
  input.channelCountMode = "explicit";
  input.channelInterpretation = "speakers";
  const splitter = context.createChannelSplitter(2);
  const output = context.createChannelMerger(MAX_OUTPUT_CHANNELS);
  const delayR = context.createDelay(0.01);
  delayR.delayTime.value = 0.0005;
  input.connect(splitter);
  splitter.connect(delayR, 1);
  // Só os ganhos da rota vigente ficam conectados: no Principal
  // (caso comum) são 2 ganhos por faixa, não 24 processando à toa
  // em cada faixa longa. Trocar de rota conecta o caminho novo,
  // cruza os ganhos com rampa e desconecta o velho depois.
  type RouteEntry = {
    node: GainNode;
    source: AudioNode;
    sourceChannel: number;
    channel: number;
    kind: "left" | "rightDirect" | "rightSummed";
  };
  // Nós criados sob demanda: no Principal são só 2 ganhos por faixa
  // (antes eram 36 nós criados por faixa, 540 num projeto de 15).
  const entryMap = new Map<string, RouteEntry>();
  const entryFor = (
    channel: number,
    kind: RouteEntry["kind"]
  ): RouteEntry => {
    const key = `${channel}:${kind}`;
    let entry = entryMap.get(key);
    if (!entry) {
      const node = context.createGain();
      node.gain.value = 0;
      entry = {
        node,
        source: kind === "rightSummed" ? delayR : splitter,
        sourceChannel: kind === "left" ? 0 : kind === "rightDirect" ? 1 : 0,
        channel,
        kind,
      };
      entryMap.set(key, entry);
    }
    return entry;
  };
  const connected = new Set<RouteEntry>();
  let routeToken = 0;
  const apply = (next: OutputRoute, max: number, atTime?: number) => {
    // Rota para canal que o aparelho não tem cai no Principal, sem
    // fingir saída inexistente (o painel avisa).
    const effective: OutputRoute =
      routeHighestChannel(next) >= Math.max(2, max) ? "principal" : next;
    const gains = routeGains(effective, MAX_OUTPUT_CHANNELS);
    const targetOf = (entry: RouteEntry) =>
      entry.kind === "left"
        ? gains.left[entry.channel]
        : entry.kind === "rightDirect"
          ? effective === "principal"
            ? gains.right[entry.channel]
            : 0
          : effective === "principal"
            ? 0
            : gains.right[entry.channel];
    const needed: RouteEntry[] = [];
    for (let channel = 0; channel < MAX_OUTPUT_CHANNELS; channel += 1) {
      (["left", "rightDirect", "rightSummed"] as const).forEach((kind) => {
        const probe = { channel, kind } as RouteEntry;
        if (targetOf(probe) > 0) needed.push(entryFor(channel, kind));
      });
    }
    const token = ++routeToken;
    for (const entry of needed) {
      if (!connected.has(entry)) {
        entry.node.gain.cancelScheduledValues(atTime ?? context.currentTime);
        entry.node.gain.value = 0;
        entry.source.connect(entry.node, entry.sourceChannel);
        entry.node.connect(output, 0, entry.channel);
        connected.add(entry);
      }
    }
    for (const entry of connected) {
      const target = targetOf(entry);
      if (atTime === undefined) entry.node.gain.value = target;
      else {
        entry.node.gain.cancelScheduledValues(atTime);
        entry.node.gain.setTargetAtTime(target, atTime, 0.02);
      }
    }
    const stale = Array.from(connected).filter(
      (entry) => !needed.includes(entry)
    );
    const dropStale = () => {
      if (routeToken !== token) return;
      for (const entry of stale) {
        try {
          entry.source.disconnect(entry.node, entry.sourceChannel);
          entry.node.disconnect(output, 0, entry.channel);
        } catch { /* já fora */ }
        connected.delete(entry);
      }
    };
    if (atTime === undefined) dropStale();
    else if (stale.length > 0) window.setTimeout(dropStale, 120);
  };
  apply(route, maxChannels);
  return { input, output, setRoute: apply };
}

/**
 * EQ paramétrico de 4 bandas + compressor de um canal, estilo mesa
 * digital: entrada -> corte de graves (HPF, passa-altas) ->
 * graves/médios-graves/médios-agudos/agudos
 * (BiquadFilter) -> compressor (DynamicsCompressor, com o caráter
 * do tipo: joelho, attack/release efetivos) -> coloração leve do
 * tipo (saturação suave + tom) -> ganho de saída. Desligado =
 * transparente (ganhos 0, ratio 1, sem coloração). Canais em
 * "discrete" para não misturar saídas extras da interface.
 */
type FxChain = {
  input: GainNode;
  output: GainNode;
  setFx: (fx: ChannelFx, atTime?: number) => void;
  reductionDb: () => number;
};

function createFxChain(context: BaseAudioContext, fx: ChannelFx): FxChain {
  const discrete = <T extends AudioNode>(node: T): T => {
    try {
      node.channelCountMode = "max";
      node.channelInterpretation = "discrete";
    } catch {
      /* segue no padrão do aparelho */
    }
    return node;
  };
  const input = discrete(context.createGain());
  const output = discrete(context.createGain());
  // Bypass de verdade e preguiçoso: sem efeito ligado (o caso comum,
  // só as faixas tocando) os nós de EQ/comp nem são CRIADOS — antes
  // cada faixa carregava ~10 nós de FX mesmo desligados, pesando no
  // celular com 15 faixas longas (travada/ruído). Ligar cria a
  // cadeia e cruza os ganhos em ~30 ms para não dar clique.
  const bypassGain = discrete(context.createGain());
  const fxGain = discrete(context.createGain());
  fxGain.gain.value = 0;
  input.connect(bypassGain);
  bypassGain.connect(output);
  fxGain.connect(output);
  type FxNodes = {
    hpf: BiquadFilterNode;
    filters: BiquadFilterNode[];
    comp: DynamicsCompressorNode;
    color: WaveShaperNode;
    tone: BiquadFilterNode;
    makeup: GainNode;
  };
  let nodes: FxNodes | null = null;
  const ensureNodes = (): FxNodes => {
    if (nodes) return nodes;
    const hpf = discrete(context.createBiquadFilter());
    hpf.type = "highpass";
    hpf.Q.value = 0.707;
    const filters = EQ_BAND_TYPES.map((type) => {
      const filter = discrete(context.createBiquadFilter());
      filter.type = type;
      return filter;
    });
    const comp = discrete(context.createDynamicsCompressor());
    comp.knee.value = 8;
    const color = discrete(context.createWaveShaper());
    try {
      color.oversample = "2x";
    } catch {
      /* sem oversample no aparelho: segue sem */
    }
    color.curve = compColorCurve(0);
    const tone = discrete(context.createBiquadFilter());
    tone.type = "highshelf";
    tone.gain.value = 0;
    const makeup = discrete(context.createGain());
    hpf.connect(filters[0]);
    filters[0].connect(filters[1]);
    filters[1].connect(filters[2]);
    filters[2].connect(filters[3]);
    filters[3].connect(comp);
    comp.connect(color);
    color.connect(tone);
    tone.connect(makeup);
    makeup.connect(fxGain);
    nodes = { hpf, filters, comp, color, tone, makeup };
    return nodes;
  };
  let lastDrive = 0;
  let fxConnected = false;
  let fxSwitchToken = 0;
  const apply = (next: ChannelFx, atTime?: number) => {
    const set = (param: AudioParam, target: number) => {
      if (atTime === undefined) param.value = target;
      else {
        param.cancelScheduledValues(atTime);
        param.setTargetAtTime(target, atTime, 0.02);
      }
    };
    const fxOn = next.eqEnabled || next.compEnabled || next.hpfEnabled;
    if (!fxOn && !nodes) {
      fxGain.gain.value = 0;
      bypassGain.gain.value = 1;
      return;
    }
    const { hpf, filters, comp, color, tone, makeup } = ensureNodes();
    // Corte de graves (HPF) independente do EQ: desligado vira
    // allpass (transparente), ligado corta abaixo de hpfFreq.
    hpf.type = next.hpfEnabled ? "highpass" : "allpass";
    set(hpf.frequency, next.hpfFreq);
    set(hpf.Q, 0.707);
    filters.forEach((filter, i) => {
      const band = next.bands[i];
      set(filter.frequency, band.freq);
      set(filter.gain, next.eqEnabled ? band.gain : 0);
      set(filter.Q, band.q);
    });
    const eff = effectiveCompParams(next);
    set(comp.threshold, next.compEnabled ? eff.threshold : 0);
    set(comp.ratio, next.compEnabled ? eff.ratio : 1);
    set(comp.knee, eff.knee);
    set(comp.attack, eff.attack);
    set(comp.release, eff.release);
    // Coloração leve do tipo, só com o compressor ligado: saturação
    // suave normalizada (pico ~0,98, sem estourar) + tom leve.
    const drive = next.compEnabled ? eff.drive : 0;
    if (drive !== lastDrive) {
      color.curve = compColorCurve(drive);
      lastDrive = drive;
    }
    tone.type = eff.toneType;
    set(tone.frequency, eff.toneFreq);
    set(tone.gain, next.compEnabled ? eff.toneGain : 0);
    set(
      makeup.gain,
      next.compEnabled
        ? Math.pow(10, next.makeup / 20) * compColorCompensation(eff.drive)
        : 1
    );
    const token = ++fxSwitchToken;
    if (fxOn && !fxConnected) {
      fxConnected = true;
      if (atTime !== undefined) {
        fxGain.gain.cancelScheduledValues(atTime);
        fxGain.gain.setValueAtTime(0, atTime);
        bypassGain.gain.cancelScheduledValues(atTime);
        bypassGain.gain.setValueAtTime(1, atTime);
      }
      input.connect(hpf);
      if (atTime === undefined) {
        fxGain.gain.value = 1;
        bypassGain.gain.value = 0;
      } else {
        fxGain.gain.setTargetAtTime(1, atTime, 0.015);
        bypassGain.gain.setTargetAtTime(0, atTime, 0.015);
      }
    } else if (!fxOn && fxConnected) {
      fxConnected = false;
      if (atTime === undefined) {
        fxGain.gain.value = 0;
        bypassGain.gain.value = 1;
        try { input.disconnect(hpf); } catch { /* já fora */ }
      } else {
        fxGain.gain.cancelScheduledValues(atTime);
        fxGain.gain.setTargetAtTime(0, atTime, 0.015);
        bypassGain.gain.cancelScheduledValues(atTime);
        bypassGain.gain.setTargetAtTime(1, atTime, 0.015);
        // Depois do crossfade, desconecta para parar de processar.
        window.setTimeout(() => {
          if (fxSwitchToken === token && !fxConnected) {
            try { input.disconnect(hpf); } catch { /* já fora */ }
          }
        }, 120);
      }
    } else if (!fxConnected) {
      fxGain.gain.value = 0;
      bypassGain.gain.value = 1;
    }
  };
  apply(fx);
  return {
    input,
    output,
    setFx: apply,
    reductionDb: () =>
      nodes && typeof nodes.comp.reduction === "number"
        ? nodes.comp.reduction
        : 0,
  };
}

type PadGraph = {
  envelope: GainNode;
  voices: { osc: OscillatorNode; semitones: number }[];
  stop: (atTime: number) => void;
};

function buildPadGraph(
  context: BaseAudioContext,
  rootPc: number,
  mode: "maior" | "menor",
  destination: AudioNode,
  padType: PadType = "ambiente"
): PadGraph {
  const envelope = context.createGain();
  envelope.gain.value = 0;
  const filter = context.createBiquadFilter();
  filter.type = "lowpass";
  const filterSpec = padFilter(padType);
  filter.frequency.value = filterSpec.frequency;
  filter.Q.value = 0.4;
  filter.connect(envelope);
  envelope.connect(destination);
  if (padType === "shimmer") {
    // Cauda ambiente: reverb sintetizado no aparelho (impulso
    // gerado, sem arquivo), em paralelo com o som direto.
    try {
      const convolver = context.createConvolver();
      const [left, right] = shimmerImpulse(context.sampleRate);
      const impulse = context.createBuffer(2, left.length, context.sampleRate);
      impulse.copyToChannel(left, 0);
      impulse.copyToChannel(right, 1);
      convolver.buffer = impulse;
      const wet = context.createGain();
      wet.gain.value = 0.5;
      filter.connect(convolver);
      convolver.connect(wet);
      wet.connect(envelope);
    } catch {
      /* sem convolver: shimmer toca direto, ainda com brilho */
    }
  }
  // Filtro respirando devagar: pad vivo, sem ficar parado nem chamar atenção.
  const lfo = context.createOscillator();
  lfo.frequency.value = filterSpec.lfoRate;
  const lfoGain = context.createGain();
  lfoGain.gain.value = filterSpec.lfoDepth;
  lfo.connect(lfoGain);
  lfoGain.connect(filter.frequency);
  const voices = padVoices(mode, padType).map((voice) => {
    const osc = context.createOscillator();
    osc.type = voice.type;
    osc.frequency.value = padVoiceFrequency(rootPc, voice.semitones);
    osc.detune.value = voice.detuneCents;
    const gain = context.createGain();
    gain.gain.value = voice.gain;
    osc.connect(gain);
    gain.connect(filter);
    return { osc, semitones: voice.semitones };
  });
  const startAt = context.currentTime;
  voices.forEach(({ osc }) => osc.start(startAt));
  lfo.start(startAt);
  return {
    envelope,
    voices,
    stop: (atTime: number) => {
      voices.forEach(({ osc }) => {
        try { osc.stop(atTime); } catch { /* já parou */ }
      });
      try { lfo.stop(atTime); } catch { /* já parou */ }
    },
  };
}

type TrackNodes = {
  /** Ganho do plano de repetições (faixas da passagem), antes do volume. */
  planGain: GainNode;
  gain: GainNode;
  fx: FxChain;
  pan: PanChain;
  output: OutputRouter;
  analyser: AnalyserNode;
};

/** Bloco de repetição na tela: o persistido + vínculo vivo com a seção. */
type RepeatBlockState = PersistedRepeatBlock & { linkedId: string | null };

/** Programação de repetições congelada no play (blocos e linha do tempo). */
type PlaybackPlan = {
  program: RepeatProgram;
  finish: "continue" | "stop";
  trackKeys: Record<string, string>;
  trackNames: Record<string, string>;
  /** applies[trackId][blockIndex]: a faixa repete aquele bloco. */
  applies: Record<string, boolean[]>;
};

type CurrentPass = {
  blockId: string;
  blockIndex: number;
  blockLabel: string;
  pass: number;
  totalLabel: string;
  patternIndex: number;
  trackNames: string[];
} | null;

type Playback = {
  ctxStart: number;
  startAt: number;
  plan: PlaybackPlan | null;
  /** Duração total em segundos musicais (relógio real = wall / rate). */
  wall: number;
  longest: number;
  configKey: string;
  rate: number;
  /** Chave da transformação (andamento+tom) usada nesta reprodução. */
  transformKey: string;
  /** true = buffer com qualidade (único estágio que existe). */
  transformQuality: boolean;
  /** true = BPM/tom processados em tempo real (AudioWorklet). */
  realtime?: boolean;
  /** true = todas as faixas estão no motor (BPM/tom global ligado);
   *  false = só as faixas com efeito próprio, o resto toca direto. */
  realtimeAll?: boolean;
  /** Só a programação de repetições (sem BPM/tom/clique). */
  repeatKey?: string;
  originalBpm: number;
  beatsPerBar: number;
  subdivision: number;
  clickEnabled: boolean;
  offsetSeconds: number;
};

interface TempoSettings {
  originalBpm: number;
  targetBpm: number;
  /** Quadrado “Ativar alteração de BPM” (desmarcado = andamento original). */
  bpmChangeEnabled: boolean;
  /** Quadrado “Ativar alteração de tom” (desmarcado = tom original). */
  pitchChangeEnabled: boolean;
  /** Deslocamento de tom preparado, em semitons (-12..+12). */
  semitones: number;
  beatsPerBar: number;
  subdivision: number;
  clickEnabled: boolean;
  clickVolume: number;
  offsetSeconds: number;
}

const MAX_TRACKS = 18;
const MAX_RECORDED_TRACKS = 5;
const isRecordedTrack = (t: Track) =>
  t.recorded === true || /^grava[çc][ãa]o\b/i.test(t.sourceName);
// Aviso de projeto pesado só com risco real no aparelho. O uso normal
// (música de ~7 min, várias faixas WAV estéreo decodificadas em
// Float32 ≈ 160 MB por faixa) passa de 1 GB com facilidade e NÃO é
// defeito: a memória real fica como informação discreta na página
// Projeto. Só acima de ~2,6 GB o risco de travar/fechar é real.
const MEMORY_WARN_BYTES = 2600 * 1024 * 1024;
const PROJECTS_KEY = "multimusic-projects";
const TEMPO_KEY = "multimusic-tempo";
const THEME_KEY = "multimusic-theme";
const FONT_SIZE_KEY = "multimusic-font-size";
const VISUAL_KEY = "multimusic-visual";
const TRACK_COLORS_KEY = "multimusic-track-colors";
const REPEAT_PLAN_KEY = "multimusic-repeat-plan";
const SETLIST_KEY = "multimusic-setlist";
const VOICE_GUIDE_KEY = "multimusic-voice-guide";
const TRACK_EDITS_KEY = "multimusic-track-edits";

function readTrackEdits(): Record<string, ClipEdit> {
  try {
    const raw = localStorage.getItem(TRACK_EDITS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, Partial<ClipEdit>>;
    const out: Record<string, ClipEdit> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (v && typeof v === "object") {
        out[k] = {
          offset: typeof v.offset === "number" ? v.offset : 0,
          trimStart: typeof v.trimStart === "number" ? v.trimStart : 0,
          trimEnd: typeof v.trimEnd === "number" ? v.trimEnd : 0,
          stretch: typeof v.stretch === "number" ? v.stretch : 1,
          fadeIn: typeof v.fadeIn === "number" ? v.fadeIn : 0,
          fadeOut: typeof v.fadeOut === "number" ? v.fadeOut : 0,
          repeatUntil: typeof v.repeatUntil === "number" ? v.repeatUntil : 0,
        };
      }
    }
    return out;
  } catch {
    return {};
  }
}

function saveTrackEdit(sourceName: string, edit: ClipEdit, duration: number) {
  try {
    const all = readTrackEdits();
    if (isClipEdited(edit, duration)) all[sourceName.toLowerCase()] = edit;
    else delete all[sourceName.toLowerCase()];
    localStorage.setItem(TRACK_EDITS_KEY, JSON.stringify(all));
  } catch {
    /* sem armazenamento: a edição vale só nesta sessão */
  }
}

function readVoiceGuideSettings(): VoiceGuideSettings {
  try {
    const raw = localStorage.getItem(VOICE_GUIDE_KEY);
    return sanitizeVoiceGuideSettings(raw ? JSON.parse(raw) : null);
  } catch {
    return sanitizeVoiceGuideSettings(null);
  }
}

function readSetlist() {
  try {
    const raw = localStorage.getItem(SETLIST_KEY);
    return sanitizePersistedSetlist(raw ? JSON.parse(raw) : null);
  } catch {
    return sanitizePersistedSetlist(null);
  }
}

function readRepeatPlan(): PersistedRepeatPlan {
  try {
    const raw = localStorage.getItem(REPEAT_PLAN_KEY);
    return sanitizePersistedRepeatPlan(raw ? JSON.parse(raw) : null);
  } catch {
    return sanitizePersistedRepeatPlan(null);
  }
}

type ThemeId = "yamaha" | "ui24" | "x32" | "classico" | "roxo" | "vermelho" | "rosa" | "turquesa" | "preto" | "cinza" | "branco";
type FontSizeId = "pequena" | "normal" | "grande" | "muito-grande";
type TabId = "mixer" | "linha-do-tempo" | "tempo" | "eq" | "projeto" | "saidas";
type ScreenId = "intro" | "menu" | "salvos" | "criar" | "pro" | "configuracoes" | "mesa" | "aovivo" | "tutorial";

/** Música da setlist: conjunto de faixas de áudio, como um projeto. */
type LiveSong = {
  id: string;
  name: string;
  /** Arquivos desta sessão (não são salvos no aparelho). */
  files: File[];
  fileNames: string[];
  duration: number | null;
  memoryBytes: number | null;
  /** Estrutura restaurada sem os áudios: precisa reimportar. */
  needsImport: boolean;
  /** Projeto salvo com os áudios guardados desta música. */
  projectId: string | null;
  /** URL da capa (automática pelo nome ou escolhida pela pessoa). */
  coverUrl: string | null;
  /** true = pessoa escolheu/removeu: automática não sobrescreve. */
  coverManual: boolean;
  /** Nome para o qual a capa automática atual foi buscada. */
  coverAutoName: string | null;
};

const THEMES: { id: ThemeId; label: string; swatch: string; swatch2: string }[] = [
  { id: "yamaha", label: "Azul", swatch: "#35b6e8", swatch2: "#2f7fd0" },
  { id: "ui24", label: "Laranja", swatch: "#ff7a1a", swatch2: "#e5484d" },
  { id: "x32", label: "Amarelo", swatch: "#f5c518", swatch2: "#57cc5e" },
  { id: "classico", label: "Verde", swatch: "#22c9a5", swatch2: "#1a9e80" },
  { id: "roxo", label: "Roxo", swatch: "#a06bff", swatch2: "#6d3bd1" },
  { id: "vermelho", label: "Vermelho", swatch: "#ff5a5f", swatch2: "#c62828" },
  { id: "rosa", label: "Rosa", swatch: "#ff7eb6", swatch2: "#d6337a" },
  { id: "turquesa", label: "Turquesa", swatch: "#2dd4bf", swatch2: "#0e9594" },
  { id: "preto", label: "Preto", swatch: "#26262a", swatch2: "#000000" },
  { id: "cinza", label: "Cinza", swatch: "#9aa1a9", swatch2: "#5f666e" },
  { id: "branco", label: "Branco", swatch: "#ffffff", swatch2: "#d7dce2" },
];

function readTheme(): ThemeId {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    return THEMES.some((t) => t.id === saved) ? (saved as ThemeId) : "yamaha";
  } catch {
    return "yamaha";
  }
}

/* Tamanho da fonte das letras do sistema (Configurações). A escala vira
   a variável CSS --font-scale-base em [data-font-size]; "normal" = 1,
   ou seja, o visual atual sem nenhuma mudança. */
const FONT_SIZES: { id: FontSizeId; label: string; previewPx: number }[] = [
  { id: "pequena", label: "Pequena", previewPx: 15 },
  { id: "normal", label: "Normal", previewPx: 19 },
  { id: "grande", label: "Grande", previewPx: 24 },
  { id: "muito-grande", label: "Muito grande", previewPx: 30 },
];

function readFontSize(): FontSizeId {
  try {
    const saved = localStorage.getItem(FONT_SIZE_KEY);
    return FONT_SIZES.some((f) => f.id === saved)
      ? (saved as FontSizeId)
      : "normal";
  } catch {
    return "normal";
  }
}

/* Visual da mesa (Configurações): tipo de fader, estilo dos canais,
   visual da onda e facilidades de uso. Só apresentação, guardado
   neste aparelho; padrão = visual atual. */
function readVisualSettings(): VisualSettings {
  try {
    const raw = localStorage.getItem(VISUAL_KEY);
    return sanitizeVisualSettings(raw ? JSON.parse(raw) : null);
  } catch {
    return sanitizeVisualSettings(null);
  }
}


/** Galeria de capas prontas desenhadas no programa. */
function ReadyCoverGallery({
  name,
  currentCover,
  onPick,
}: {
  name: string;
  currentCover: string | null;
  onPick: (id: ReadyCoverId) => void;
}) {
  const previews = useMemo(
    () =>
      READY_COVERS.map((cover) => ({
        ...cover,
        thumb: generateReadyCover(cover.id, name || "Meu projeto", 256),
        full: generateReadyCover(cover.id, name || "Meu projeto"),
      })),
    [name]
  );
  return (
    <>
      <p className="ready-covers-title">Capas prontas</p>
      <div className="ready-covers" role="radiogroup" aria-label="Capas prontas">
        {previews.map((cover) => (
          <button
            key={cover.id}
            type="button"
            role="radio"
            aria-checked={currentCover === cover.full}
            className="ready-cover"
            aria-label={`Capa pronta: ${cover.label}`}
            onClick={() => onPick(cover.id)}
          >
            <span className="ready-cover-art">
              <img src={cover.thumb} alt="" />
              {cover.thumb.startsWith("data:image/webp") && (
                <span className="ready-cover-name">{name || "Meu projeto"}</span>
              )}
            </span>
            <span>{cover.label}</span>
          </button>
        ))}
      </div>
    </>
  );
}

/** Miniatura desenhada de cada opção visual (Configurações). */
function VisualPreview({
  group,
  id,
  on = true,
}: {
  group: "fader" | "channel" | "wave" | "sections" | "buttons" | "name" | "master" | "element" | "contrast";
  id: string;
  on?: boolean;
}) {
  if (group === "fader") {
    return (
      <span className={`visual-preview vp-fader vp-fader-${id}`} aria-hidden="true">
        <span className="vp-fader-track" />
        <span className="vp-fader-fill" />
        <span className="vp-fader-thumb" />
      </span>
    );
  }
  if (group === "channel" || group === "element") {
    const strips = group === "element" ? [0] : id === "fino" ? [0, 1, 2] : [0, 1];
    return (
      <span
        className={`visual-preview vp-channel vp-channel-${group === "element" ? "fino" : id}${group === "element" && !on ? " vp-element-off" : ""}`}
        aria-hidden="true"
      >
        {strips.map((i) => (
          <span key={i} className="vp-strip">
            <i className="vp-db" />
            <i className={`vp-pan${group === "element" && id === "pan" ? " vp-mark" : ""}`} />
            <i className={`vp-btns${group === "element" && id === "rpt" ? " vp-mark" : ""}`} />
            <i className="vp-strip-fader">
              <b className={group === "element" && id === "meters" ? "vp-mark" : ""} />
            </i>
            <i className="vp-name" />
          </span>
        ))}
      </span>
    );
  }
  if (group === "wave") {
    const bars = [35, 55, 80, 45, 90, 65, 40, 75, 95, 50, 70, 38];
    if (id === "faixas") {
      return (
        <span className="visual-preview vp-wave vp-wave-faixas" aria-hidden="true">
          {[0, 1, 2].map((row) => (
            <span key={row} className="vp-wave-row">
              {bars.slice(row * 4, row * 4 + 8).map((h, i) => (
                <i key={i} style={{ height: `${h}%` }} />
              ))}
            </span>
          ))}
        </span>
      );
    }
    return (
      <span className={`visual-preview vp-wave vp-wave-${id}`} aria-hidden="true">
        {id === "partes" && (
          <>
            <span className="vp-wave-block vp-block-a" />
            <span className="vp-wave-block vp-block-b" />
            <span className="vp-wave-block vp-block-c" />
          </>
        )}
        <span className="vp-wave-bars">
          {bars.map((h, i) => (
            <i key={i} style={{ height: `${h}%` }} />
          ))}
        </span>
      </span>
    );
  }
  if (group === "sections") {
    const bars = [40, 70, 55, 90, 60, 85, 45, 75, 95, 50, 65, 42];
    const blocks = [
      { left: "4%", width: "24%", color: "#7bc950", name: "Intro" },
      { left: "30%", width: "30%", color: "#e8b93c", name: "Verso" },
      { left: "62%", width: "34%", color: "#3fa7d6", name: "Refrão" },
    ];
    return (
      <span className={`visual-preview vp-wave vp-sections vp-sections-${id}`} aria-hidden="true">
        {blocks.map((b) => (
          <span
            key={b.name}
            className="vp-wave-block"
            style={
              id === "coloridas"
                ? { left: b.left, width: b.width, background: `${b.color}40`, borderColor: b.color }
                : id === "uma-cor"
                  ? { left: b.left, width: b.width }
                  : { left: b.left, width: b.width, background: "transparent", borderColor: "transparent", borderLeftColor: "var(--accent)" }
            }
          >
            <em>{b.name}</em>
          </span>
        ))}
        <span className="vp-wave-bars">
          {bars.map((h, i) => (
            <i key={i} style={{ height: `${h}%` }} />
          ))}
        </span>
      </span>
    );
  }
  if (group === "buttons") {
    return (
      <span className={`visual-preview vp-buttons vp-buttons-${id}`} aria-hidden="true">
        <i>MUTE</i>
        <i>SOLO</i>
      </span>
    );
  }
  if (group === "name") {
    return (
      <span className={`visual-preview vp-channame vp-channame-${id}`} aria-hidden="true">
        bass
      </span>
    );
  }
  if (group === "master") {
    return (
      <span className={`visual-preview vp-master vp-master-${id}`} aria-hidden="true">
        <i className="vp-master-strip">M</i>
        <i />
        <i />
        <i />
      </span>
    );
  }
  return (
    <span className={`visual-preview vp-contrast${on ? " vp-contrast-on" : ""}`} aria-hidden="true">
      Aa
    </span>
  );
}

/* Cores do scribble strip (etiqueta colorida do canal, como nas mesas).
   Ao importar, cada faixa ganha uma cor automática variada; a pessoa
   pode trocar no seletor do canal. A escolha fica salva neste aparelho
   pelo nome do arquivo da faixa e é reaplicada ao reimportar uma faixa
   com o mesmo nome (e no projeto salvo). */
const TRACK_PALETTE: { name: string; value: string }[] = [
  { name: "Amarelo", value: "#e8b93c" },
  { name: "Azul", value: "#3fa7d6" },
  { name: "Laranja", value: "#f3722c" },
  { name: "Verde", value: "#7bc950" },
  { name: "Roxo", value: "#b388eb" },
  { name: "Rosa", value: "#ef6f9c" },
  { name: "Turquesa", value: "#4ecdc4" },
  { name: "Vermelho", value: "#ef6461" },
  { name: "Azul claro", value: "#8ecae6" },
  { name: "Verde-água", value: "#43aa8b" },
  { name: "Lilás", value: "#c77dff" },
  { name: "Dourado", value: "#ffb703" },
  { name: "Verde claro", value: "#90be6d" },
  { name: "Coral", value: "#ff8c69" },
  { name: "Cinza azulado", value: "#9db4c0" },
  { name: "Creme", value: "#f2e14c" },
];
const CHANNEL_COLORS = TRACK_PALETTE.map((c) => c.value);

function readTrackColors(): Record<string, string> {
  try {
    const raw = localStorage.getItem(TRACK_COLORS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object") return {};
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof v === "string" && CHANNEL_COLORS.includes(v)) out[k] = v;
    }
    return out;
  } catch {
    return {};
  }
}

function saveTrackColor(sourceName: string, color: string) {
  try {
    const all = readTrackColors();
    all[sourceName.toLowerCase()] = color;
    localStorage.setItem(TRACK_COLORS_KEY, JSON.stringify(all));
  } catch {
    /* sem armazenamento: a cor vale só nesta sessão */
  }
}

type MenuIconId = "novo" | "salvos" | "criar" | "pro" | "importar" | "gravar" | "continuar" | "configuracoes" | "aovivo";

function MenuIcon({ id }: { id: MenuIconId }) {
  const paths: Record<MenuIconId, JSX.Element> = {
    novo: (
      <>
        <path d="M12 5v14M5 12h14" />
      </>
    ),
    salvos: (
      <>
        <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" />
        <path d="M3 10h18" />
      </>
    ),
    criar: (
      <>
        <path d="M4 10v4M8 7v10M12 4v16M16 7v10M20 10v4" />
      </>
    ),
    pro: (
      <>
        <path d="m4 18 1.5-9L11 13l3-7 3 7 5.5-4L21 18Z" />
        <path d="M4 21h17" />
      </>
    ),
    importar: (
      <>
        <path d="M12 4v11M7 10l5 5 5-5" />
        <path d="M4 19h16" />
      </>
    ),
    gravar: (
      <>
        <rect x="9" y="3" width="6" height="11" rx="3" />
        <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
      </>
    ),
    continuar: (
      <>
        <path d="m7 5 12 7-12 7Z" />
      </>
    ),
    aovivo: (
      <>
        <path d="M4 6h11M4 12h11M4 18h7" />
        <path d="m16 15 5 3-5 3Z" />
      </>
    ),
    configuracoes: (
      <>
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
      </>
    ),
  };
  return (
    <svg
      className="menu-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {paths[id]}
    </svg>
  );
}

/** Medidor vertical de LEDs do canal (nível real via AnalyserNode).
 *  Memoizado: com muitas faixas tocando, só redesenha o medidor que
 *  mudou de segmento, não os 24 LEDs de todos os canais a cada tique. */
const LedMeter = memo(function LedMeter({ value, label }: { value: number; label: string }) {
  const amount = clamp(value, 0, 1);
  const segments = 24;
  return (
    <div className="led-meter" role="img" aria-label={`${label}: ${Math.round(amount * 100)}%`}>
      {Array.from({ length: segments }).map((_, i) => {
        const level = i / segments;
        const lit = level < amount;
        const zone = i >= segments - 2 ? "peak" : i >= segments - 6 ? "hot" : "ok";
        return <span key={i} className={`led led-${zone}${lit ? " led-on" : ""}`} />;
      })}
    </div>
  );
});

/**
 * Barras de onda de uma pista, memoizadas: são dezenas de elementos
 * por faixa e o tique do play (10x/s) só muda quantas já tocaram.
 * Sem isso, 13 faixas longas redesenhavam ~900 barras a cada tique
 * e a thread principal saturava no celular (travada no som).
 */
const LanePeaks = memo(function LanePeaks(props: {
  peaks: number[];
  peakStart: number;
  peakEnd: number;
  bars: number;
  color: string;
  spanStart: number;
  spanLength: number;
  duration: number;
  repeatUntil: number;
  patternLength: number;
  playedBars: number;
}) {
  const lanePeaks = props.peaks.slice(props.peakStart, props.peakEnd);
  return (
    <span className="clip-peaks" aria-hidden="true">
      {Array.from({ length: props.bars }).map((_, i) => {
        const phase =
          props.repeatUntil > 0 && props.patternLength > 0
            ? (((i / props.bars) * props.spanLength) % props.patternLength) /
              props.patternLength
            : i / props.bars;
        const peak =
          lanePeaks.length > 0
            ? lanePeaks[
                Math.min(lanePeaks.length - 1, Math.floor(phase * lanePeaks.length))
              ] ?? 0
            : 0;
        const played = i < props.playedBars;
        return (
          <span
            key={i}
            className={played ? "mixer-track-bar-played" : undefined}
            style={{
              height: `${Math.max(10, Math.round(Math.sqrt(peak) * 100))}%`,
              background: props.color,
              opacity: played ? 1 : 0.45,
            }}
          />
        );
      })}
    </span>
  );
});

interface FaderProps {
  /** Volume linear 0..1 (o mesmo do motor de áudio). */
  value: number;
  onChange: (volume: number) => void;
  label: string;
  /** "master" usa cap um pouco menor e mais estreito que os canais. */
  variant?: "channel" | "master" | "bpm";
}

/**
 * Fader vertical de verdade, como numa mesa: arrastar com toque/mouse
 * (pointer events, sem range rotacionado que quebra no iOS), setas do
 * teclado, Home/End e duplo toque/clique para voltar a 0 dB.
 */
/** Metade da altura do cap em cada orientação, casando com o CSS.
 *  Mixer (faders bem menores, abaixo das pistas): canais
 *  retrato 38px, celular deitado 32px (30px bem baixo), iPad deitado
 *  48px; master retrato 33px, deitado 27px (26px bem baixo), iPad
 *  41px. BPM mantém o cap antigo: 84/62/54/96px. */
function faderCapHalf(
  variant: "channel" | "master" | "bpm" = "channel"
): number {
  const master = variant === "master";
  const bpm = variant === "bpm";
  if (typeof window === "undefined") return bpm ? 42 : master ? 16.5 : 19;
  if (
    window.matchMedia(
      "(orientation: landscape) and (min-height: 501px) and (min-width: 700px)"
    ).matches
  ) {
    return bpm ? 48 : master ? 20.5 : 24;
  }
  if (
    window.matchMedia("(orientation: landscape) and (max-height: 380px)")
      .matches
  ) {
    return bpm ? 27 : master ? 13 : 15;
  }
  if (
    window.matchMedia("(orientation: landscape) and (max-height: 500px)")
      .matches
  ) {
    return bpm ? 31 : master ? 13.5 : 16;
  }
  return bpm ? 42 : master ? 16.5 : 19;
}

function VerticalFader({ value, onChange, label, variant = "channel" }: FaderProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const dragging = useRef(false);
  const position = volumeToFader(value);
  // O centro do cap alto viaja entre capHalf do topo e capHalf da base,
  // sem sair da área do fader nem cobrir botões/valor em nenhuma orientação.
  const [capHalf, setCapHalf] = useState(() => faderCapHalf(variant));
  useEffect(() => {
    const update = () => setCapHalf(faderCapHalf(variant));
    window.addEventListener("resize", update);
    window.addEventListener("orientationchange", update);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("orientationchange", update);
    };
  }, [variant]);

  const updateFromPointer = (clientY: number) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.height <= capHalf * 2) return;
    onChange(
      faderToVolume(1 - (clientY - rect.top - capHalf) / (rect.height - capHalf * 2))
    );
  };

  return (
    <div
      className={`fader-wrap${variant === "master" ? " fader-wrap-master" : ""}`}
      style={{ "--cap-half": `${capHalf}px` } as CSSProperties}
    >
      <div className="fader-scale" aria-hidden="true">
        {[15, 10, 5, 0, -6, -12, -24, -40].map((db) => (
          <span
            key={db}
            className="fader-scale-mark"
            style={{ bottom: `calc(${capHalf}px + ${dbToFaderPosition(db)} * (100% - ${capHalf * 2}px))` }}
          >
            {db === 0 ? "0" : db}
          </span>
        ))}
      </div>
      <div
        ref={trackRef}
        className="fader"
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-orientation="vertical"
        aria-valuemin={-60}
        aria-valuemax={15}
        aria-valuenow={Math.round(Math.max(-60, volumeToDb(value)))}
        aria-valuetext={formatDbDisplay(value)}
        title="Arraste para ajustar (até +15 dB). Duplo toque/clique volta a 0 dB."
        onPointerDown={(e) => {
          dragging.current = true;
          try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ponteiro já liberado */ }
          updateFromPointer(e.clientY);
        }}
        onPointerMove={(e) => {
          if (dragging.current) updateFromPointer(e.clientY);
        }}
        onPointerUp={() => {
          dragging.current = false;
        }}
        onPointerCancel={() => {
          dragging.current = false;
        }}
        onDoubleClick={() => onChange(1)}
        onKeyDown={(e) => {
          const step =
            e.key === "PageUp" || e.key === "PageDown" ? 0.1 : 0.02;
          if (e.key === "ArrowUp" || e.key === "ArrowRight" || e.key === "PageUp") {
            e.preventDefault();
            onChange(faderToVolume(position + step));
          } else if (
            e.key === "ArrowDown" ||
            e.key === "ArrowLeft" ||
            e.key === "PageDown"
          ) {
            e.preventDefault();
            onChange(faderToVolume(position - step));
          } else if (e.key === "Home") {
            e.preventDefault();
            onChange(0);
          } else if (e.key === "End") {
            e.preventDefault();
            onChange(MAX_VOLUME);
          }
        }}
      >
        <div
          className="fader-fill"
          aria-hidden="true"
          style={{ height: `calc(${capHalf}px + ${position} * (100% - ${capHalf * 2}px))` }}
        />
        <div className="fader-thumb" style={{ bottom: `calc(${capHalf}px + ${position} * (100% - ${capHalf * 2}px))` }} />
      </div>
    </div>
  );
}

interface BpmFaderProps {
  /** BPM alvo atual (30..300). */
  value: number;
  /** BPM original, para onde o duplo toque/clique volta. */
  originalBpm: number;
  onChange: (bpm: number) => void;
}

/**
 * Fader horizontal de BPM no mesmo estilo realista do fader de volume,
 * girado 90°: cap largo grafite com ranhuras verticais, linha central
 * branca vertical, slot preto grosso e escala com tracinhos. Arrastar
 * com toque/mouse (pointer events), setas/PageUp/PageDown/Home/End e
 * duplo toque/clique para voltar ao BPM original.
 */
function BpmFader({ value, originalBpm, onChange }: BpmFaderProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const dragging = useRef(false);
  const position = (clampBpm(value) - 30) / 270;
  // Metade da largura do cap em cada orientação (retrato 84px, celular
  // deitado 62/54px, iPad/desktop deitado 96px), casando com o CSS e
  // com o fader de volume.
  const [capHalf, setCapHalf] = useState(() => faderCapHalf("bpm"));
  useEffect(() => {
    const update = () => setCapHalf(faderCapHalf("bpm"));
    window.addEventListener("resize", update);
    window.addEventListener("orientationchange", update);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("orientationchange", update);
    };
  }, []);

  const updateFromPointer = (clientX: number) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= capHalf * 2) return;
    onChange(
      clampBpm(30 + ((clientX - rect.left - capHalf) / (rect.width - capHalf * 2)) * 270)
    );
  };

  return (
    <div
      className="bpm-fader-wrap"
      style={{ "--cap-half": `${capHalf}px` } as CSSProperties}
    >
      <div
        ref={trackRef}
        className="bpm-fader"
        role="slider"
        tabIndex={0}
        aria-label="BPM alvo, de 30 a 300. Duplo toque ou clique volta ao BPM original."
        aria-orientation="horizontal"
        aria-valuemin={30}
        aria-valuemax={300}
        aria-valuenow={clampBpm(value)}
        aria-valuetext={`${formatBpm(clampBpm(value))} BPM`}
        title="Arraste para ajustar o BPM. Duplo toque/clique volta ao BPM original."
        onPointerDown={(e) => {
          dragging.current = true;
          try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ponteiro já liberado */ }
          updateFromPointer(e.clientX);
        }}
        onPointerMove={(e) => {
          if (dragging.current) updateFromPointer(e.clientX);
        }}
        onPointerUp={() => {
          dragging.current = false;
        }}
        onPointerCancel={() => {
          dragging.current = false;
        }}
        onDoubleClick={() => onChange(clampBpm(originalBpm))}
        onKeyDown={(e) => {
          const step = e.key === "PageUp" || e.key === "PageDown" ? 10 : 1;
          if (e.key === "ArrowRight" || e.key === "ArrowUp" || e.key === "PageUp") {
            e.preventDefault();
            onChange(clampBpm(value + step));
          } else if (
            e.key === "ArrowLeft" ||
            e.key === "ArrowDown" ||
            e.key === "PageDown"
          ) {
            e.preventDefault();
            onChange(clampBpm(value - step));
          } else if (e.key === "Home") {
            e.preventDefault();
            onChange(30);
          } else if (e.key === "End") {
            e.preventDefault();
            onChange(300);
          }
        }}
      >
        <div
          className="bpm-fader-thumb"
          style={{
            left: `calc(${capHalf}px + ${position} * (100% - ${capHalf * 2}px))`,
          }}
          aria-hidden="true"
        />
      </div>
      <div className="bpm-fader-scale" aria-hidden="true">
        {[30, 75, 120, 165, 210, 255, 300].map((bpm) => (
          <span
            key={bpm}
            className="bpm-fader-mark"
            style={{
              left: `calc(${capHalf}px + ${(bpm - 30) / 270} * (100% - ${capHalf * 2}px))`,
            }}
          >
            {bpm}
          </span>
        ))}
      </div>
      <small className="muted bpm-fader-hint">
        Arraste o fader · duplo toque volta ao original ({formatBpm(clampBpm(originalBpm))} BPM)
      </small>
    </div>
  );
}

interface PanProps {
  value: number;
  onChange: (pan: number) => void;
  label: string;
}

/**
 * Pan estilo mesa: arrastar PARA OS LADOS a partir de onde o dedo
 * pegou (arrasto relativo, sem pular para a posição do toque — no
 * canal fino o pan tem ~48px e o toque absoluto jogava o som para
 * um extremo de uma vez, parecendo mudança de volume). Mexer o dedo
 * para cima/baixo não muda nada; setas e duplo toque centralizam.
 */
function PanControl({ value, onChange, label }: PanProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const drag = useRef<null | { pointerId: number; startX: number; startPan: number }>(null);

  return (
    <div className="pan-wrap">
      <div
        ref={trackRef}
        className="pan"
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-orientation="horizontal"
        aria-valuemin={-100}
        aria-valuemax={100}
        aria-valuenow={Math.round(value * 100)}
        aria-valuetext={
          value === 0
            ? "centro"
            : value < 0
            ? `esquerda ${Math.abs(Math.round(value * 100))}%`
            : `direita ${Math.round(value * 100)}%`
        }
        title="Arraste para os lados para ajustar o pan (L esquerda, R direita). Duplo toque/clique centraliza."
        onPointerDown={(e) => {
          drag.current = { pointerId: e.pointerId, startX: e.clientX, startPan: value };
          try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ponteiro já liberado */ }
        }}
        onPointerMove={(e) => {
          const current = drag.current;
          const el = trackRef.current;
          if (!current || current.pointerId !== e.pointerId || !el) return;
          const rect = el.getBoundingClientRect();
          const travel = Math.max(24, rect.width - 16);
          onChange(snapPan(current.startPan + ((e.clientX - current.startX) / travel) * 2));
        }}
        onPointerUp={() => {
          drag.current = null;
        }}
        onPointerCancel={() => {
          drag.current = null;
        }}
        onDoubleClick={() => onChange(0)}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight" || e.key === "ArrowUp") {
            e.preventDefault();
            onChange(snapPan(value + 0.05, 0.001));
          } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
            e.preventDefault();
            onChange(snapPan(value - 0.05, 0.001));
          } else if (e.key === "Home") {
            e.preventDefault();
            onChange(-1);
          } else if (e.key === "End") {
            e.preventDefault();
            onChange(1);
          } else if (e.key === "0" || e.key.toLowerCase() === "c") {
            e.preventDefault();
            onChange(0);
          }
        }}
      >
        <span className="pan-center-mark" aria-hidden="true" />
        <span
          className="pan-thumb"
          style={{ left: `calc(12px + ${(value + 1) / 2} * (100% - 24px))` }}
          aria-hidden="true"
        />
      </div>
      <div className="pan-labels" aria-hidden="true">
        <span>L</span>
        <span className="pan-value">{formatPan(value)}</span>
        <span>R</span>
      </div>
    </div>
  );
}

/** Forma de onda geral (picos reais combinados) com playhead, marcadores e A/B. */
function OverallWaveform({
  peaks,
  progress,
  markers,
  duration,
  repeatRegions,
}: {
  peaks: number[];
  progress: number;
  markers: Marker[];
  duration: number;
  repeatRegions: { start: number; end: number }[];
}) {
  return (
    <div className="waveform" aria-hidden="true">
      {duration > 0 &&
        repeatRegions.map((region, i) => (
          <div
            key={i}
            className="waveform-repeat"
            style={{
              left: `${(region.start / duration) * 100}%`,
              width: `${Math.max(0, ((region.end - region.start) / duration) * 100)}%`,
            }}
          />
        ))}
      <div className="waveform-bars">
        {peaks.map((peak, i) => (
          <span
            key={i}
            className={`waveform-bar${(i + 0.5) / peaks.length <= progress ? " waveform-bar-played" : ""}`}
            style={{ height: `${Math.max(6, Math.round(peak * 100))}%` }}
          />
        ))}
      </div>
      {duration > 0 &&
        markers.map((marker) => (
          <span
            key={marker.id}
            className="waveform-marker"
            style={{ left: `${Math.min(100, (marker.time / duration) * 100)}%` }}
            title={`${marker.name} ${formatTime(marker.time)}`}
          />
        ))}
      <span className="waveform-playhead" style={{ left: `${progress * 100}%` }} />
    </div>
  );
}

/* Linha de gravação ao vivo: picos do som desenhados em tempo real
   estilo CapCut (barrinhas rolando), linha do instante atual, nível
   e CLIP. Desenha em canvas a partir de refs para não redesenhar a
   mesa inteira a cada pico. */
function RecordLine({
  peaksRef,
  levelRef,
  clipRef,
  seconds,
  stateLabel,
}: {
  peaksRef: { current: number[] };
  levelRef: { current: number };
  clipRef: { current: boolean };
  seconds: number;
  stateLabel: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const levelBarRef = useRef<HTMLSpanElement | null>(null);
  const clipBadgeRef = useRef<HTMLSpanElement | null>(null);
  useEffect(() => {
    let raf = 0;
    const draw = () => {
      const canvas = canvasRef.current;
      if (canvas) {
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const width = canvas.clientWidth;
        const height = canvas.clientHeight;
        if (width > 0 && height > 0) {
          if (canvas.width !== Math.round(width * dpr)) {
            canvas.width = Math.round(width * dpr);
            canvas.height = Math.round(height * dpr);
          }
          const ctx = canvas.getContext("2d");
          if (ctx) {
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            ctx.clearRect(0, 0, width, height);
            const accent =
              getComputedStyle(canvas).getPropertyValue("--accent").trim() ||
              "#2f7bff";
            // Linha do meio
            ctx.fillStyle = "rgba(255,255,255,0.18)";
            ctx.fillRect(0, height / 2 - 0.5, width, 1);
            const barW = 3;
            const gap = 1.5;
            const maxBars = Math.max(10, Math.floor(width / (barW + gap)));
            const peaks = visiblePeaks(peaksRef.current, maxBars);
            peaks.forEach((peak, i) => {
              const x = i * (barW + gap);
              const h = Math.max(2, Math.min(1, peak) * (height - 6));
              ctx.fillStyle = isClipping(peak) ? "#ff3b30" : accent;
              ctx.beginPath();
              if (typeof ctx.roundRect === "function") {
                ctx.roundRect(x, (height - h) / 2, barW, h, 1.5);
              } else {
                ctx.rect(x, (height - h) / 2, barW, h);
              }
              ctx.fill();
            });
            // Linha do instante atual, logo depois do último pico
            const headX = Math.min(width - 1, peaks.length * (barW + gap) + 1);
            ctx.fillStyle = "#ff3b30";
            ctx.fillRect(headX, 2, 2, height - 4);
          }
        }
      }
      if (levelBarRef.current) {
        const level = Math.min(1, levelRef.current);
        levelBarRef.current.style.width = `${Math.round(level * 100)}%`;
        levelBarRef.current.style.background =
          level >= 0.99 ? "#ff3b30" : level >= 0.8 ? "#ffb300" : "#37d67a";
      }
      if (clipBadgeRef.current) {
        clipBadgeRef.current.style.opacity = clipRef.current ? "1" : "0.25";
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [peaksRef, levelRef, clipRef]);
  const remaining = recordRemainingSeconds(seconds);
  const near = recordNearLimit(seconds);
  return (
    <div
      className={`record-line${near ? " record-line-near" : ""}`}
      role="status"
      aria-label={`${stateLabel}. Gravados ${formatTime(seconds)} de no máximo 7 minutos; restam ${formatCountdown(remaining)}.`}
    >
      <div className="record-line-head">
        <span className="record-line-dot" aria-hidden="true" />
        <strong>{stateLabel}</strong>
        <span className="record-line-time">
          {formatTime(seconds)} / {formatCountdown(MAX_RECORD_SECONDS)}
        </span>
        <span
          className={`record-line-countdown${near ? " record-line-countdown-warn" : ""}`}
        >
          {near
            ? `⚠ Último minuto: restam ${formatCountdown(remaining)}`
            : `restam ${formatCountdown(remaining)}`}
        </span>
        <span className="record-line-level" aria-hidden="true">
          <span ref={levelBarRef} className="record-line-level-fill" />
        </span>
        <span ref={clipBadgeRef} className="record-line-clip" aria-hidden="true">
          CLIP
        </span>
      </div>
      <canvas ref={canvasRef} className="record-line-canvas" aria-hidden="true" />
    </div>
  );
}


function newId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.floor(
    Math.random() * 1e9
  )}`;
}

function readSavedProjects(): { names: string[]; error: boolean } {
  try {
    const raw = localStorage.getItem(PROJECTS_KEY);
    if (!raw) return { names: [], error: false };
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return { names: [], error: true };
    const names = parsed.filter(
      (n): n is string => typeof n === "string" && n.trim() !== ""
    );
    return { names: Array.from(new Set(names)), error: false };
  } catch {
    return { names: [], error: true };
  }
}

const DEFAULT_TEMPO: TempoSettings = {
  originalBpm: 120,
  targetBpm: 120,
  // Padrão sensato: os dois quadrados DESMARCADOS, para nada interferir
  // no som sem o usuário clicar. Valores salvos são respeitados.
  bpmChangeEnabled: false,
  pitchChangeEnabled: false,
  semitones: 0,
  beatsPerBar: 4,
  subdivision: 1,
  clickEnabled: false,
  clickVolume: 0.7,
  offsetSeconds: 0,
};

function readTempoSettings(): TempoSettings {
  try {
    const raw = localStorage.getItem(TEMPO_KEY);
    if (!raw) return DEFAULT_TEMPO;
    const parsed = JSON.parse(raw) as Partial<TempoSettings>;
    const num = (value: unknown, fallback: number) =>
      typeof value === "number" && Number.isFinite(value) ? value : fallback;
    return {
      originalBpm: clampBpm(num(parsed.originalBpm, DEFAULT_TEMPO.originalBpm)),
      targetBpm: clampBpm(num(parsed.targetBpm, DEFAULT_TEMPO.targetBpm)),
      // Os quadrados NÃO voltam marcados de uma sessão anterior: se o
      // tom ficasse ligado com semitons != 0 sem a pessoa perceber,
      // mexer no BPM manteria o tom alterado e pareceria acoplamento.
      // Os valores preparados voltam; a ativação é sempre um clique
      // novo nesta sessão.
      bpmChangeEnabled: false,
      pitchChangeEnabled: false,
      semitones: clampSemitones(num(parsed.semitones, 0)),
      beatsPerBar: Math.min(16, Math.max(1, Math.floor(num(parsed.beatsPerBar, 4)))),
      subdivision: Math.min(4, Math.max(1, Math.floor(num(parsed.subdivision, 1)))),
      clickEnabled: parsed.clickEnabled === true,
      clickVolume: Math.min(1, Math.max(0, num(parsed.clickVolume, 0.7))),
      offsetSeconds: Math.min(30, Math.max(0, num(parsed.offsetSeconds, 0))),
    };
  } catch {
    return DEFAULT_TEMPO;
  }
}

/* Quadrado de ativação: a alteração (BPM ou tom) só entra no som
   quando o quadrado está marcado. Desmarcado, os controles apenas
   preparam o valor, sem interferir nas faixas. */
function ActivationSquare({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  description: string;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      className={`activation-square${checked ? " activation-on" : ""}`}
      onClick={() => onChange(!checked)}
    >
      <span className="activation-box" aria-hidden="true">
        {checked ? "✓" : ""}
      </span>
      <span className="activation-text">
        <strong>{label}</strong>
        <small>{description}</small>
      </span>
      <span className="activation-state" aria-hidden="true">
        {checked ? "ATIVADO" : "DESATIVADO"}
      </span>
    </button>
  );
}

export default function App() {
  const [screen, setScreen] = useState<ScreenId>("intro");
  const [activeTab, setActiveTab] = useState<TabId>("mixer");
  const [theme, setTheme] = useState<ThemeId>(() => readTheme());
  const [fontSize, setFontSize] = useState<FontSizeId>(() => readFontSize());
  const [visual, setVisual] = useState<VisualSettings>(() =>
    readVisualSettings()
  );
  const updateVisual = (patch: Partial<VisualSettings>) =>
    setVisual((old) => ({ ...old, ...patch }));
  /* Acordes tocando (estimativa automática, correção manual guardada). */
  const [chordSegments, setChordSegments] = useState<ChordSegment[]>([]);
  const [chordsAnalyzing, setChordsAnalyzing] = useState(false);
  const [chordCorrections, setChordCorrections] =
    useState<ChordCorrections>(() => {
      try {
        return sanitizeChordCorrections(
          JSON.parse(localStorage.getItem("multimusic-chord-corrections") ?? "{}")
        );
      } catch {
        return {};
      }
    });
  const [chordEditStart, setChordEditStart] = useState<number | null>(null);
  // Menu da engrenagem da mesa: abre Edições do projeto, Tempo/Tom, Saídas e Projeto.
  const [deskMenuOpen, setDeskMenuOpen] = useState(false);
  // Tutorial passo a passo (null = fechado) e projeto de exemplo.
  const [tutorialStep, setTutorialStep] = useState<number | null>(null);
  const [tutorialTopicId, setTutorialTopicId] =
    useState<TutorialTopicId>("exemplo");
  const [tutorialRect, setTutorialRect] = useState<{
    left: number;
    top: number;
    width: number;
    height: number;
  } | null>(null);
  // Orientação atual: o gráfico do EQ maior redesenha ao girar.
  const [, setOrientationTick] = useState(0);
  useEffect(() => {
    const onResize = () => setOrientationTick((n) => n + 1);
    window.addEventListener("resize", onResize);
    window.addEventListener("orientationchange", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("orientationchange", onResize);
    };
  }, []);
  const [tracks, setTracks] = useState<Track[]>([]);
  // Tom detectado automaticamente das faixas (barra-limite do mixer).
  const [detectedKey, setDetectedKey] = useState<KeyDetection | null>(null);
  const [keyDetecting, setKeyDetecting] = useState(false);
  const keyCacheRef = useRef<Map<string, KeyDetection | null>>(new Map());
  const [colorPickerTrackId, setColorPickerTrackId] = useState<string | null>(null);
  // Canal tocado por último ganha destaque laranja, como o canal
  // selecionado da mesa de referência.
  const [selectedChannelId, setSelectedChannelId] = useState<string | null>(null);
  // Mostrador de dB editável: tocar abre a digitação do valor.
  const [editingDb, setEditingDb] = useState<{ id: string; text: string } | null>(null);
  const dbEditCancelled = useRef(false);
  const [heavyDetailOpen, setHeavyDetailOpen] = useState(false);
  // Dispensar o aviso de projeto pesado vale para sempre (não por
  // conjunto de faixas): quem dispensou não vê de novo a cada música.
  // Valor antigo (chave das faixas) também conta como dispensado.
  const [heavyDismissed, setHeavyDismissed] = useState<boolean>(() => {
    try { return !!localStorage.getItem("multimusic-heavy-dismissed"); } catch { return false; }
  });
  // Zoom das pistas: horizontal (tempo) e vertical (altura das faixas).
  // Valor contínuo para a pinça com dois dedos ser suave; os botões
  // −/+ andam entre os níveis conhecidos.
  const [laneZoomX, setLaneZoomX] = useState(1);
  const [laneZoomY, setLaneZoomY] = useState(1);
  const lanesRef = useRef<HTMLDivElement | null>(null);
  const [laneBaseWidth, setLaneBaseWidth] = useState(320);
  const [laneViewportWidth, setLaneViewportWidth] = useState(360);
  const laneScrollAnim = useRef<number | null>(null);
  const lanePlayheadRef = useRef<HTMLSpanElement | null>(null);
  /* Calha de rolagem das pistas no canto direito (pedido com foto:
     com muitas faixas ele não conseguia rolar para ver as de baixo).
     Espaço reservado, arrastável, sem mover bloco nem buscar. */
  const [laneScroll, setLaneScroll] = useState({ top: 0, height: 0, client: 0 });
  const laneGutterDragRef = useRef(false);
  const syncLaneScroll = () => {
    const el = lanesRef.current;
    if (!el) return;
    setLaneScroll((old) =>
      old.top === el.scrollTop && old.height === el.scrollHeight && old.client === el.clientHeight
        ? old
        : { top: el.scrollTop, height: el.scrollHeight, client: el.clientHeight }
    );
  };
  const laneGutterTo = (clientY: number, gutter: HTMLElement) => {
    const el = lanesRef.current;
    if (!el) return;
    const rect = gutter.getBoundingClientRect();
    const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
    if (maxScroll <= 0 || rect.height <= 0) return;
    const thumbH = Math.max(28, (el.clientHeight / el.scrollHeight) * rect.height);
    const ratio = clamp(
      (clientY - rect.top - thumbH / 2) / Math.max(1, rect.height - thumbH),
      0,
      1
    );
    el.scrollTop = ratio * maxScroll;
    syncLaneScroll();
  };
  useEffect(() => {
    syncLaneScroll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, tracks.length]);
  const laneManualScrollAt = useRef(0);
  const laneProgrammaticScroll = useRef(false);
  // Pinça com dois dedos nas pistas + rolagem manual com um dedo.
  const lanePointers = useRef(new Map<number, { x: number; y: number }>());
  const lanePinch = useRef<null | {
    axis: PinchAxis | null;
    startDx: number;
    startDy: number;
    startZoomX: number;
    startZoomY: number;
    startScrollLeft: number;
    startScrollTop: number;
    startMidX: number;
    startMidY: number;
  }>(null);
  const lanePan = useRef<null | {
    pointerId: number;
    startX: number;
    startY: number;
    startScrollLeft: number;
    startScrollTop: number;
    startTime: number;
    moved: boolean;
    seekLane: HTMLElement | null;
  }>(null);
  const cancelLaneDragRef = useRef<(() => void) | null>(null);
  // Arrasto de edição em curso: a rolagem centrada não briga com ele.
  const laneDragActive = useRef(false);
  // Tocar numa faixa abre duplicar/excluir na barra do play; RPT só no canal de baixo
  // ocupando a largura da pista.
  const [laneActionTrackId, setLaneActionTrackId] = useState<string | null>(null);
  // Faixa sendo reordenada (pistas de cima ou mixer de baixo): o
  // destaque aparece nas duas superfícies, que leem a mesma ordem.
  const [reorderDragId, setReorderDragId] = useState<string | null>(null);
  // Modo explícito de edição da faixa, escolhido na barra do play:
  // MOVER (arrastar o bloco movimenta) ou CORTAR (alças nas bordas).
  const [laneEditMode, setLaneEditMode] = useState<{
    trackId: string;
    mode: "move" | "cut" | "stretch" | "fade";
  } | null>(null);
  /* Edição de faixa dentro de Edições do projeto (mesmas funções da
     mesa, sem precisar voltar): faixa selecionada + modo aberto. */
  const [editPageTrackId, setEditPageTrackId] = useState<string | null>(null);
  const [editPageMode, setEditPageMode] = useState<
    "move" | "cut" | "stretch" | "fade" | null
  >(null);
  const laneLongPress = useRef<null | {
    pointerId: number;
    trackId: string;
    startX: number;
    startY: number;
    timer: ReturnType<typeof setTimeout>;
  }>(null);
  const laneLongPressFired = useRef<number | null>(null);
  // Toque curto no nome/bloco da faixa abre duplicar/excluir na barra
  // do play; tocar no fundo da pista (fora do bloco) busca a posição.
  const laneTap = useRef<null | {
    pointerId: number;
    trackId: string;
    kind: "options" | "seek";
    startX: number;
    startY: number;
    at: number;
  }>(null);
  const laneMenuOpenedAt = useRef(0);
  // Vista da mesa: "onda" (onda da música com as partes coloridas,
  // visual aprovado do print) ou "faixas" (pistas editáveis estilo
  // CapCut). Edição aberta força "faixas" para nada ficar escondido.
  const [songView, setSongView] = useState<"onda" | "faixas">(() => {
    try {
      const saved = localStorage.getItem("multimusic-song-view");
      if (saved === "faixas" || saved === "onda") return saved;
    } catch {
      /* sem armazenamento: usa o visual da onda das Configurações */
    }
    return waveStyleDefaultView(visual.waveStyle);
  });
  // Configuração de saídas: rota por nome de arquivo (volta ao
  // reimportar) + rota da voz guia; canais que o destino aceita.
  const [outputRoutes, setOutputRoutes] = useState<
    Record<string, OutputRoute>
  >(() => {
    try {
      return sanitizeOutputRoutes(
        JSON.parse(localStorage.getItem("multimusic-output-routes") ?? "null")
      );
    } catch {
      return {};
    }
  });
  const outputRoutesRef = useRef(outputRoutes);
  outputRoutesRef.current = outputRoutes;
  const [maxOutputChannels, setMaxOutputChannels] = useState(2);
  const maxOutputChannelsRef = useRef(2);
  const routeForTrack = (track: Track): OutputRoute =>
    outputRoutes[track.sourceName] ?? "principal";
  /* EQ + compressor por canal, guardados por nome de arquivo (volta
     ao reimportar e no projeto salvo) e também no Master. */
  const [fxByTrack, setFxByTrack] = useState<Record<string, ChannelFx>>(() => {
    try {
      return sanitizeFxMap(
        JSON.parse(localStorage.getItem("multimusic-channel-fx") ?? "null")
      );
    } catch {
      return {};
    }
  });
  const [masterFx, setMasterFx] = useState<ChannelFx>(() => {
    try {
      return sanitizeChannelFx(
        JSON.parse(localStorage.getItem("multimusic-master-fx") ?? "null")
      );
    } catch {
      return sanitizeChannelFx(null);
    }
  });
  const [padFx, setPadFx] = useState<ChannelFx>(() => {
    try {
      return sanitizeChannelFx(
        JSON.parse(localStorage.getItem("multimusic-pad-fx") ?? "null")
      );
    } catch {
      return sanitizeChannelFx(null);
    }
  });
  const [fxPanel, setFxPanel] = useState<
    | { kind: "track"; trackId: string }
    | { kind: "master" }
    | { kind: "pad" }
    | null
  >(null);
  const [fxReduction, setFxReduction] = useState(0);
  const [fxTab, setFxTab] = useState<"eq" | "comp">("eq");
  const [fxBand, setFxBand] = useState(0);
  const [fxDragTarget, setFxDragTarget] = useState<"hpf" | number | null>(
    null
  );
  /* Tamanho REAL da caixa dos gráficos de EQ/COMP: o desenho usa
     essas medidas (1 unidade = 1 px), então o ponto T e os pontos
     das bandas ficam redondos em celular, iPad e computador, em
     retrato e paisagem. Antes o desenho tinha proporção fixa e o
     preserveAspectRatio="none" esticava os círculos em oval nas
     telas largas (foto do iPad paisagem). */
  const [fxGraphSize, setFxGraphSize] = useState<{
    eq: { w: number; h: number };
    comp: { w: number; h: number };
  }>({ eq: { w: 0, h: 0 }, comp: { w: 0, h: 0 } });
  const fxEqSvgRef = useRef<SVGSVGElement | null>(null);
  const fxCompSvgRef = useRef<SVGSVGElement | null>(null);
  const measureFxGraphs = useCallback(() => {
    const read = (el: SVGSVGElement | null) =>
      el && el.clientWidth > 40 && el.clientHeight > 40
        ? { w: Math.round(el.clientWidth), h: Math.round(el.clientHeight) }
        : null;
    const eq = read(fxEqSvgRef.current);
    const comp = read(fxCompSvgRef.current);
    if (!eq && !comp) return;
    setFxGraphSize((old) => {
      const next = {
        eq: eq ?? old.eq,
        comp: comp ?? old.comp,
      };
      return next.eq.w === old.eq.w &&
        next.eq.h === old.eq.h &&
        next.comp.w === old.comp.w &&
        next.comp.h === old.comp.h
        ? old
        : next;
    });
  }, []);
  useEffect(() => {
    window.addEventListener("resize", measureFxGraphs);
    window.addEventListener("orientationchange", measureFxGraphs);
    return () => {
      window.removeEventListener("resize", measureFxGraphs);
      window.removeEventListener("orientationchange", measureFxGraphs);
    };
  }, [measureFxGraphs]);
  const masterFxRef = useRef(masterFx);
  masterFxRef.current = masterFx;
  const padFxRef = useRef(padFx);
  padFxRef.current = padFx;
  const masterFxChainRef = useRef<FxChain | null>(null);
  const fxForTrack = (track: Track): ChannelFx =>
    fxByTrack[track.sourceName] ?? DEFAULT_CHANNEL_FX;
  useEffect(() => {
    try {
      localStorage.setItem("multimusic-channel-fx", JSON.stringify(fxByTrack));
    } catch {
      /* sem armazenamento: FX vale nesta sessão */
    }
  }, [fxByTrack]);
  useEffect(() => {
    try {
      localStorage.setItem("multimusic-master-fx", JSON.stringify(masterFx));
    } catch {
      /* sem armazenamento: FX do master vale nesta sessão */
    }
    const context = audioContext.current;
    if (context && masterFxChainRef.current) {
      masterFxChainRef.current.setFx(masterFx, context.currentTime);
    }
  }, [masterFx]);
  // Toque na onda principal: curto numa parte pula para ela; arrastar
  // busca a posição (scrub), como arrastar a linha do tempo.
  const [pad, setPad] = useState<PadSettings>(() => {
    // PAD nunca volta tocando ao abrir o app: configurações voltam,
    // mas quem liga é a pessoa, nesta sessão.
    try {
      return {
        ...sanitizePadSettings(
          JSON.parse(localStorage.getItem("multimusic-pad") ?? "null")
        ),
        enabled: false,
      };
    } catch {
      return sanitizePadSettings(null);
    }
  });
  /* Seletor de PAD aberto na mesa (Novo projeto), sem ir em Criar faixa. */
  const [padPickerOpen, setPadPickerOpen] = useState(false);
  /* Configurações da página Criar faixa (engrenagem dela). */
  const [createSettingsOpen, setCreateSettingsOpen] = useState(false);
  /* Base importada para gravar em cima (abaixo da linha): toca
     enquanto grava; a pessoa escolhe se ela sai junto no arquivo
     gravado ou se sai só o áudio gravado, limpo. */
  const [baseTrack, setBaseTrack] = useState<{ name: string; duration: number } | null>(null);
  const [baseInclude, setBaseInclude] = useState<boolean>(() => {
    try { return localStorage.getItem("multimusic-base-include") === "junto"; } catch { return false; }
  });
  const [baseVolume, setBaseVolume] = useState(0.9);
  const [basePreviewOn, setBasePreviewOn] = useState(false);
  const baseBufferRef = useRef<AudioBuffer | null>(null);
  const baseSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const baseGainRef = useRef<GainNode | null>(null);
  const baseOffsetRef = useRef(0);
  const baseSegRef = useRef<{ takeStart: number; baseStart: number; startedAt: number } | null>(null);
  const baseSegmentsRef = useRef<BaseSegment[]>([]);
  const baseInputRef = useRef<HTMLInputElement | null>(null);
  /* Gravação de faixa em Criar faixa (microfone/fone/interface). */
  type TakeItem = StoredTake & { url: string; saved: boolean };
  const [takes, setTakes] = useState<TakeItem[]>([]);
  const [takeState, setTakeState] = useState<
    "parado" | "contagem" | "gravando" | "pausado"
  >("parado");
  const [takeSeconds, setTakeSeconds] = useState(0);
  const [takeLevels, setTakeLevels] = useState<number[]>([]);
  const [takeCountBeat, setTakeCountBeat] = useState(0);
  /* Painel de entrada (placa/interface no computador, microfone ou
     fone no celular): escolhas guardadas neste aparelho. */
  const [inputPanel, setInputPanel] = useState<InputPanelSettings>(() => {
    try {
      return sanitizeInputPanel(
        JSON.parse(localStorage.getItem("multimusic-input-panel") ?? "null")
      );
    } catch {
      return sanitizeInputPanel(null);
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem("multimusic-input-panel", JSON.stringify(inputPanel));
    } catch {
      /* sem armazenamento: vale na sessão */
    }
  }, [inputPanel]);
  const [inputDevices, setInputDevices] = useState<MediaDeviceInfo[]>([]);
  const [inputTestOn, setInputTestOn] = useState(false);
  const [inputInfo, setInputInfo] = useState<{
    sampleRate: number;
    trackSampleRate: number | null;
    channels: number | null;
    measuredLatencyMs: number | null;
    deviceLabel: string;
  } | null>(null);
  const inputTestStreamRef = useRef<MediaStream | null>(null);
  const inputGraphCleanupRef = useRef<(() => void) | null>(null);
  const inputMonitorGainRef = useRef<GainNode | null>(null);
  const takeProcessRef = useRef<{ channel: string; compensationMs: number }>({
    channel: "1+2",
    compensationMs: 0,
  });
  const [takeName, setTakeName] = useState("");
  const takeRecorderRef = useRef<MediaRecorder | null>(null);
  // Trava síncrona: dois toques rápidos não abrem duas gravações
  // (o estado React ainda não tinha mudado no segundo toque).
  const takeStartingRef = useRef(false);
  const countInTimersRef = useRef<number[]>([]);
  const takeErrorRef = useRef(false);
  const renameTakeTimersRef = useRef<Map<string, number>>(new Map());
  const takeStreamRef = useRef<MediaStream | null>(null);
  const takeChunksRef = useRef<Blob[]>([]);
  const takeStartedAtRef = useRef(0);
  const takeAccumulatedRef = useRef(0);
  const takeTimerRef = useRef<number | null>(null);
  const takeLevelRafRef = useRef<number | null>(null);
  const replaceTakeIdRef = useRef<string | null>(null);
  /* Linha de gravação ao vivo: picos/nível/clip em refs (canvas
     desenha sem redesenhar a mesa) e origem da gravação. */
  const recordPeaksRef = useRef<number[]>([]);
  const recordLevelRef = useRef(0);
  const recordClipRef = useRef(false);
  const recordBucketAtRef = useRef(0);
  const recordBucketPeakRef = useRef(0);
  const recordWarnedRef = useRef(false);
  const recordLimitHitRef = useRef(false);
  const deskRecordRef = useRef<{ startPosition: number; startedPlayback: boolean } | null>(null);
  const [deskRecordHear, setDeskRecordHear] = useState<boolean>(() => {
    try { return localStorage.getItem("multimusic-desk-record-hear") !== "nao"; }
    catch { return true; }
  });
  // Complemento ouvido ao gravar (PAD/clique): monitoração separada,
  // nunca misturada no arquivo — só o microfone é gravado.
  const takeMonitorRef = useRef<StoredTake["monitor"]>(null);
  useEffect(() => {
    let alive = true;
    loadTakes()
      .then((stored) => {
        if (!alive) return;
        setTakes(
          stored.map((t) => ({ ...t, url: URL.createObjectURL(t.blob), saved: true }))
        );
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);
  /* Tom manual VINCULADO ao projeto/música: mapa por dono guardado
     no aparelho. O tom global antigo vazava para a próxima música;
     ao trocar de conjunto, o tom manual da música nova (se houver)
     entra, senão volta o automático. */
  const [manualKeyByOwner, setManualKeyByOwner] =
    useState<ManualSongKeyByOwner>(() => {
      try {
        return parseManualSongKeyByOwner(
          JSON.parse(localStorage.getItem("multimusic-manual-key") ?? "null")
        );
      } catch {
        return {};
      }
    });
  const manualKeyByOwnerRef = useRef(manualKeyByOwner);
  manualKeyByOwnerRef.current = manualKeyByOwner;
  const [manualSongKey, setManualSongKeyState] =
    useState<ManualSongKey | null>(null);
  const manualKeyOwnerRef = useRef<string>("mesa-vazia");
  const manualKeyOwnerFor = (
    projectId: string | null,
    songId: string | null,
    trackNames: readonly string[]
  ): string =>
    projectId
      ? `projeto:${projectId}`
      : songId
        ? `musica:${songId}`
        : trackNames.length
          ? `faixas:${[...trackNames].sort().join("|")}`
          : "mesa-vazia";
  const currentManualKeyOwner = (): string =>
    manualKeyOwnerFor(
      currentProjectId.current,
      loadedSongId.current,
      tracksRefEarly.current.map((t) => t.sourceName)
    );
  /** Aplica o tom manual do dono novo (ou automático, se não houver). */
  const applyManualKeyForOwners = (owners: readonly string[]) => {
    const map = manualKeyByOwnerRef.current;
    const owner = owners.find((o) => map[o]) ?? owners[0] ?? "mesa-vazia";
    manualKeyOwnerRef.current = owner;
    setManualSongKeyState(map[owner] ?? null);
  };
  const resetManualSongKey = () => {
    manualKeyOwnerRef.current = "mesa-vazia";
    setManualSongKeyState(null);
  };
  const setManualSongKey = (key: ManualSongKey | null) => {
    const owner = currentManualKeyOwner();
    manualKeyOwnerRef.current = owner;
    setManualSongKeyState(key);
    setManualKeyByOwner((old) => withManualSongKey(old, owner, key));
  };
  useEffect(() => {
    try {
      localStorage.setItem(
        "multimusic-manual-key",
        JSON.stringify({ byOwner: manualKeyByOwner })
      );
    } catch {
      /* sem armazenamento: tom manual vale nesta sessão */
    }
  }, [manualKeyByOwner]);
  const padNodes = useRef<{
    graph: PadGraph;
    fx: FxChain;
    analyser: AnalyserNode;
    channelGain: GainNode;
    pan: PanChain;
    output: OutputRouter;
    mode: "maior" | "menor";
    padType: PadType;
  } | null>(null);
  const padStopTimer = useRef<number | null>(null);
  useEffect(() => {
    try {
      localStorage.setItem("multimusic-pad", JSON.stringify(pad));
    } catch {
      /* sem armazenamento: pad vale nesta sessão */
    }
  }, [pad]);
  const songWaveTap = useRef<{
    pointerId: number;
    startX: number;
    sectionId: string | null;
  } | null>(null);
  const [projectName, setProjectName] = useState("Meu projeto");
  /* Capa do projeto: gerada pelo nome, da galeria ou buscada.
     Acompanha no repertório, projetos salvos e Modo ao vivo. */
  const [projectCover, setProjectCover] = useState<string | null>(null);
  const [projectCoverManual, setProjectCoverManual] = useState(false);
  // Nome para o qual a capa do álbum atual foi buscada (null = capa
  // gerada/galeria): renomear o projeto busca a capa do nome novo.
  const [projectCoverAutoName, setProjectCoverAutoName] = useState<
    string | null
  >(null);
  const [projectSheet, setProjectSheet] = useState<null | {
    mode: "novo" | "editar";
    name: string;
    coverUrl: string | null;
    coverManual: boolean;
  }>(null);
  const projectCoverInputRef = useRef<HTMLInputElement | null>(null);
  /* Salvamento do projeto: automático (padrão) ou manual. */
  const [saveMode, setSaveMode] = useState<"auto" | "manual">(() => {
    try {
      return localStorage.getItem("multimusic-save-mode") === "manual"
        ? "manual"
        : "auto";
    } catch {
      return "auto";
    }
  });
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [projectDirty, setProjectDirty] = useState(false);
  const [savedAudioNote, setSavedAudioNote] = useState<string | null>(null);
  const [projects, setProjects] = useState<StoredProjectMeta[]>([]);
  // Projeto em uso: o salvamento (automático/manual) grava neste id,
  // com os áudios no IndexedDB. Novo projeto zera o id.
  const currentProjectId = useRef<string | null>(null);
  const savedAudioSignature = useRef<string>("");
  /* Segurança de salvamento (perda de dados):
     - fila serial: um salvamento por vez, na ordem, com geração por
       projeto (excluir invalida pendente/em voo);
     - autosave suspenso durante transição de conjunto (abrir projeto,
       trocar música do ao vivo, novo, exemplo): estado da troca nunca
       é gravado por cima do projeto anterior nem do novo;
     - token da mesa: salvamento capturado da mesa anterior grava no
       id dele, sem mexer no id/indicadores da mesa atual;
     - exemplo e música só-do-ao-vivo não viram projeto salvo sozinhos. */
  const saveQueueRef = useRef(new SerialSaveQueue());
  const autosaveSuspendedRef = useRef(0);
  const autosaveTimerRef = useRef<number | null>(null);
  const pendingAutosaveRef = useRef<{
    id: string | null;
    fire: () => void;
  } | null>(null);
  const mesaTokenRef = useRef(0);
  const demoProjectRef = useRef(false);
  const deskFromLiveOnlyRef = useRef(false);
  const autosaveBlockedIdRef = useRef<string | null>(null);
  const [storageNote, setStorageNote] = useState<string | null>(null);
  const [position, setPosition] = useState(0);
  const [scrub, setScrub] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const playingRef = useRef(false);
  playingRef.current = playing;
  const tracksRefEarly = useRef<Track[]>([]);
  tracksRefEarly.current = tracks;
  const [paused, setPaused] = useState(false);
  const [volumeMaster, setVolumeMaster] = useState(1);
  const [exportFormatId, setExportFormatId] = useState<ExportFormatId>("wav");
  const [exportName, setExportName] = useState("");
  const [exporting, setExporting] = useState<string | null>(null);
  const [masterMeter, setMasterMeter] = useState(0);
  const [trackMeters, setTrackMeters] = useState<Record<string, number>>({});
  // Indicador visual de clip (sem limitador: o ganho até +15 dB é
  // livre, a pedido do usuário; o CLIP só avisa que estourou).
  const [masterClip, setMasterClip] = useState(false);
  const [trackClips, setTrackClips] = useState<Record<string, boolean>>({});
  const clipHoldRef = useRef<Record<string, number>>({});
  const reducedTracksRef = useRef(0);
  const suppressRestartRef = useRef(false);
  const [markers, setMarkers] = useState<Marker[]>([]);
  const [manualName, setManualName] = useState("Refrão");
  const [manualStart, setManualStart] = useState("");
  const [manualEnd, setManualEnd] = useState("");
  const [detectChoiceOpen, setDetectChoiceOpen] = useState(false);
  // Voz guia das partes: começa desligada (sem surpresa sonora) e a
  // escolha fica salva no aparelho.
  const [voiceGuide, setVoiceGuide] = useState<VoiceGuideSettings>(() =>
    readVoiceGuideSettings()
  );
  const voiceGuideRef = useRef(voiceGuide);
  voiceGuideRef.current = voiceGuide;
  const lastAnnouncedSectionId = useRef<string | null>(null);
  // Blocos editáveis da faixa VOZ GUIA (edições valem nesta sessão).
  const [announcementOverrides, setAnnouncementOverrides] = useState<
    Record<string, AnnouncementOverride>
  >({});
  const [customAnnouncements, setCustomAnnouncements] = useState<
    CustomAnnouncement[]
  >([]);
  const [selectedAnnouncementId, setSelectedAnnouncementId] = useState<
    string | null
  >(null);
  const spokenAnnouncementIds = useRef<Set<string>>(new Set());
  const prevAnnouncePosition = useRef<number | null>(null);
  // Desfazer da edição de faixas (últimos passos). Cada passo guarda
  // também os buffers das faixas: desfazer a REMOÇÃO de uma faixa
  // restaura o áudio dela, não só o canal mudo.
  const [editUndoStack, setEditUndoStack] = useState<
    { tracks: Track[]; buffers: Map<string, AudioBuffer> }[]
  >([]);
  /** Trocar o conjunto de faixas zera o desfazer (nada de ressuscitar
   *  faixa da música/projeto anterior na mesa nova). */
  const clearEditUndo = () => setEditUndoStack([]);
  const restartAfterEdit = useRef(false);
  // Gravações da própria voz por anúncio (chave estável por parte/texto).
  const [recordings, setRecordings] = useState<
    Record<string, { url: string; buffer: AudioBuffer | null }>
  >({});
  const recordingsRef = useRef(recordings);
  recordingsRef.current = recordings;
  const [recordingForId, setRecordingForId] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const [deviceVoices, setDeviceVoices] = useState<SpeechSynthesisVoice[]>([]);
  useEffect(() => {
    if (!("speechSynthesis" in window)) return;
    const update = () => setDeviceVoices(window.speechSynthesis.getVoices());
    update();
    window.speechSynthesis.addEventListener?.("voiceschanged", update);
    return () =>
      window.speechSynthesis.removeEventListener?.("voiceschanged", update);
  }, []);
  // Carrega as gravações guardadas no aparelho.
  useEffect(() => {
    let cancelled = false;
    loadAllRecordings()
      .then((map) => {
        if (cancelled || map.size === 0) return;
        setRecordings((old) => {
          const next = { ...old };
          map.forEach((blob, key) => {
            if (!next[key]) {
              next[key] = { url: URL.createObjectURL(blob), buffer: null };
            }
          });
          return next;
        });
      })
      .catch(() => {
        /* sem IndexedDB: gravações valem só na sessão, avisado ao gravar */
      });
    return () => {
      cancelled = true;
    };
  }, []);
  const voiceUnavailableWarned = useRef(false);
  /* Fala da voz guia: guardar a utterance viva até terminar (no iOS
     ela pode ser coletada e a fala some), e vigiar se a fala
     realmente começou — se o aparelho bloquear, avisar claro. */
  const guideUtteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const guideSpeechTimerRef = useRef<number | null>(null);
  const guideSpeechFailedWarned = useRef(false);
  useEffect(() => {
    try {
      localStorage.setItem(VOICE_GUIDE_KEY, JSON.stringify(voiceGuide));
    } catch {
      /* armazenamento indisponível: vale só nesta sessão */
    }
  }, [voiceGuide]);
  const [status, setStatus] = useState<Status>(null);
  // Avisos de sucesso/info somem sozinhos para não cobrir os faders;
  // erro fica até a pessoa fechar, para não perder a informação.
  useEffect(() => {
    if (!status || status.kind === "error") return;
    const t = window.setTimeout(
      () => setStatus(null),
      status.kind === "success" ? 4500 : 6500
    );
    return () => window.clearTimeout(t);
  }, [status]);
  const [initialPlan] = useState<PersistedRepeatPlan>(() => readRepeatPlan());
  const [repeatEnabled, setRepeatEnabled] = useState(initialPlan.enabled);
  const [repeatSelectedOnly, setRepeatSelectedOnly] = useState(
    initialPlan.selectedOnly
  );
  // Blocos de repetição programados (verso, depois refrão…), na ordem
  // em que a pessoa montou; a execução ordena pela posição na música.
  const [repeatBlocks, setRepeatBlocks] = useState<RepeatBlockState[]>(() =>
    initialPlan.blocks.map((b) => ({ ...b, linkedId: null }))
  );
  const [expandedBlockId, setExpandedBlockId] = useState<string | null>(
    initialPlan.blocks[0]?.id ?? null
  );
  const [repeatFinish, setRepeatFinish] = useState<"continue" | "stop">(
    initialPlan.finish
  );
  const [currentPass, setCurrentPass] = useState<CurrentPass>(null);
  const [initialSetlist] = useState(() => readSetlist());
  const [liveSongs, setLiveSongs] = useState<LiveSong[]>(() =>
    initialSetlist.songs.map((song) => ({
      id: newId(),
      name: song.name,
      files: [],
      fileNames: song.fileNames,
      duration: null,
      memoryBytes: null,
      needsImport: true,
      projectId: song.projectId ?? null,
      coverUrl: song.coverUrl,
      coverManual: song.coverManual,
      // Só capa de álbum (https) conta como já buscada; capa gerada
      // (data:) guardada não pode bloquear a busca ao reabrir.
      coverAutoName:
        song.coverUrl?.startsWith("https://") && !song.coverManual
          ? song.name
          : null,
    }))
  );
  const [liveTransition, setLiveTransition] = useState<LiveTransition>(
    initialSetlist.transition
  );
  const [liveActive, setLiveActive] = useState(false);
  const [liveIndex, setLiveIndex] = useState<number | null>(null);
  const [liveLoading, setLiveLoading] = useState<string | null>(null);
  const [coverPicker, setCoverPicker] = useState<{
    songId: string;
    loading: boolean;
    options: CoverOption[];
    error: string | null;
  } | null>(null);
  const coverAttempts = useRef<Set<string>>(new Set());
  const [importing, setImporting] = useState<{
    done: number;
    total: number;
    ready: number;
  } | null>(null);
  const [importReport, setImportReport] = useState<string[]>([]);
  const [initialTempo] = useState<TempoSettings>(() => readTempoSettings());
  const [originalBpmInput, setOriginalBpmInput] = useState(
    String(initialTempo.originalBpm)
  );
  const [targetBpm, setTargetBpm] = useState(initialTempo.targetBpm);
  // Campo para DIGITAR o BPM alvo (além do fader): texto livre enquanto
  // a pessoa escreve; só vira valor ao confirmar (Enter, sair do campo
  // ou botão Aplicar). Fora da edição, acompanha fader/botões/tap.
  const [targetBpmInput, setTargetBpmInput] = useState(
    formatBpm(initialTempo.targetBpm)
  );
  const targetBpmInputFocused = useRef(false);
  const skipTargetBpmBlurCommit = useRef(false);
  useEffect(() => {
    if (!targetBpmInputFocused.current) {
      setTargetBpmInput(formatBpm(targetBpm));
    }
  }, [targetBpm]);
  const commitTargetBpmInput = () => {
    const parsed = parseBpmInput(targetBpmInput);
    if (parsed === null) {
      setTargetBpmInput(formatBpm(targetBpm));
      showStatus(
        "info",
        `BPM inválido; voltei para ${formatBpm(targetBpm)}. Digite um número entre 30 e 300, ex.: 128 ou 128,5.`
      );
      return;
    }
    const clamped = clampBpm(parsed);
    setTargetBpm(clamped);
    setTargetBpmInput(formatBpm(clamped));
    if (clamped !== parsed) {
      showStatus(
        "info",
        `BPM ajustado para ${formatBpm(clamped)}: o limite é de 30 a 300.`
      );
    }
  };
  const [bpmChangeEnabled, setBpmChangeEnabled] = useState(
    initialTempo.bpmChangeEnabled
  );
  const [pitchChangeEnabled, setPitchChangeEnabled] = useState(
    initialTempo.pitchChangeEnabled
  );
  const [semitones, setSemitones] = useState(initialTempo.semitones);
  const [stretching, setStretching] = useState<{
    done: number;
    total: number;
    percent: number;
    waiting: boolean;
    // Mudança já audível (janela inicial pronta), completando o resto.
    applied?: boolean;
  } | null>(null);
  // Transformação que está REALMENTE aplicada ao som (buffers prontos).
  // Enquanto a nova gera, o transporte continua mostrando esta.
  const [appliedTransform, setAppliedTransform] = useState<{
    key: string;
    bpm: number;
    semitones: number;
    quality: boolean;
  }>({
    key: "1.0000|0",
    bpm: initialTempo.originalBpm,
    semitones: 0,
    quality: true,
  });
  const [beatsPerBar, setBeatsPerBar] = useState(initialTempo.beatsPerBar);
  const [subdivision, setSubdivision] = useState(initialTempo.subdivision);
  const [clickEnabled, setClickEnabled] = useState(initialTempo.clickEnabled);
  const [clickVolume, setClickVolume] = useState(initialTempo.clickVolume);
  /* Salvamento do projeto DE VERDADE no aparelho: nome, capa,
     mixagem, edições, partes, repetições, tom/BPM preparados E os
     arquivos de áudio originais das faixas no IndexedDB, para abrir
     em Projetos salvos e tocar sem reimportar. Se os áudios não
     couberem no espaço do aparelho, salva o estado e avisa claro,
     sem perder o projeto em uso. */
  const projectSnapshot = () => ({
    version: 2,
    id: currentProjectId.current,
    savedAt: Date.now(),
    name: projectName,
    coverUrl: projectCover,
    coverManual: projectCoverManual,
    masterVolume: volumeMaster,
    markers,
    repeatEnabled,
    repeatFinish,
    repeatBlocks: repeatBlocks.map(({ linkedId, ...rest }) => rest),
    outputRoutes,
    fxByTrack,
    masterFx,
    padFx,
    pad,
    tempo: {
      originalBpm: Number(originalBpmInput) || initialTempo.originalBpm,
      targetBpm,
      semitones,
      beatsPerBar,
      subdivision,
      clickEnabled,
      clickVolume,
    },
    tracks: tracks.map((t) => ({
      name: t.name,
      sourceName: t.sourceName,
      fileName: t.file.name,
      volume: t.volume,
      pan: t.pan,
      mute: t.mute,
      solo: t.solo,
      repeat: t.repeat,
      color: t.color,
      clip: {
        offset: t.offset ?? 0,
        trimStart: t.trimStart ?? 0,
        trimEnd: t.trimEnd ?? t.duration,
        stretch: t.stretch ?? 1,
        fadeIn: t.fadeIn ?? 0,
        fadeOut: t.fadeOut ?? 0,
        repeatUntil: t.repeatUntil ?? 0,
      },
    })),
  });
  const refreshStoredProjects = async () => {
    try {
      let list = await listStoredProjects();
      // Migração: nomes salvos pela versão antiga (só o nome) viram
      // projetos na lista, marcados sem áudio guardado.
      if (list.length === 0) {
        const { names } = readSavedProjects();
        for (const name of names) {
          await saveStoredProjectMeta({
            id: `legado-${name.toLowerCase()}`,
            name,
            coverUrl: null,
            coverManual: false,
            savedAt: Date.now(),
            audioBytes: 0,
            audioSaved: false,
            trackCount: 0,
            snapshot: null,
          });
        }
        if (names.length > 0) list = await listStoredProjects();
      }
      setProjects(list);
      const est = await estimateStorage();
      if (est) {
        const used = list.reduce((sum, pr) => sum + pr.audioBytes, 0);
        setStorageNote(
          `Projetos guardados neste aparelho: ${formatMemory(used)} de áudios · espaço livre estimado: ${formatMemory(Math.max(0, est.quota - est.usage))}.`
        );
      }
      return list;
    } catch {
      return [];
    }
  };
  type CapturedSave = {
    id: string | null;
    mesaToken: number;
    snapshot: ReturnType<typeof projectSnapshot>;
    files: File[];
    trackCount: number;
    name: string;
    coverUrl: string | null;
    coverManual: boolean;
    anyLoading: boolean;
    isDemo: boolean;
    fromLiveOnly: boolean;
  };
  const captureSave = (nameOverride?: string): CapturedSave => ({
    id: currentProjectId.current,
    mesaToken: mesaTokenRef.current,
    snapshot: { ...projectSnapshot(), name: nameOverride ?? projectName },
    files: tracks.map((t) => t.file),
    trackCount: tracks.length,
    name: nameOverride ?? projectName,
    coverUrl: projectCover,
    coverManual: projectCoverManual,
    anyLoading: !!importing || tracks.some((t) => t.loading),
    isDemo: demoProjectRef.current,
    fromLiveOnly: deskFromLiveOnlyRef.current,
  });
  const cancelPendingAutosave = (onlyId?: string) => {
    const pending = pendingAutosaveRef.current;
    if (!pending) return;
    if (onlyId !== undefined && pending.id !== onlyId) return;
    if (autosaveTimerRef.current !== null) {
      window.clearTimeout(autosaveTimerRef.current);
      autosaveTimerRef.current = null;
    }
    pendingAutosaveRef.current = null;
  };
  /** Edição pendente da mesa anterior: grava já, capturada, no id dela. */
  const flushPendingAutosave = () => {
    const pending = pendingAutosaveRef.current;
    if (!pending) return;
    cancelPendingAutosave();
    pending.fire();
  };
  const suspendAutosave = () => {
    autosaveSuspendedRef.current += 1;
  };
  const resumeAutosave = () => {
    // Respiro para o efeito do autosave enxergar o estado da troca
    // ainda suspenso e só atualizar a linha de base, sem gravar.
    window.setTimeout(() => {
      autosaveSuspendedRef.current = Math.max(
        0,
        autosaveSuspendedRef.current - 1
      );
    }, 60);
  };
  /** Começo de troca de conjunto: nova mesa, desfazer zerado. */
  const beginMesaTransition = () => {
    flushPendingAutosave();
    mesaTokenRef.current += 1;
    clearEditUndo();
    autosaveBlockedIdRef.current = null;
  };

  const saveProjectNow = async (
    announce = false,
    nameOverride?: string,
    captured?: CapturedSave
  ): Promise<void> => {
    const cap = captured ?? captureSave(nameOverride);
    if (cap.trackCount === 0 && !announce) return;
    if (cap.isDemo) {
      if (announce) {
        showStatus(
          "info",
          "O projeto de exemplo não é salvo de verdade. Importe as suas faixas (ou crie um novo projeto) para salvar."
        );
      }
      return;
    }
    if (cap.anyLoading) {
      if (announce) {
        showStatus(
          "info",
          "Aguarde as faixas terminarem de carregar para salvar — assim nenhum áudio fica de fora."
        );
      }
      return;
    }
    // Música só-do-ao-vivo na mesa: autosave não cria projeto salvo
    // dela; salvar manualmente cria um projeto de verdade, com cópia
    // dos áudios no id novo.
    if (!announce && cap.fromLiveOnly && !cap.id) return;
    if (!announce && cap.id && autosaveBlockedIdRef.current === cap.id) {
      return;
    }
    if (announce) autosaveBlockedIdRef.current = null;
    const isCurrentMesa = () => cap.mesaToken === mesaTokenRef.current;
    // Id só-do-ao-vivo nunca vira meta de projeto real.
    let id = cap.id && !isLiveOnlyStorageId(cap.id) ? cap.id : null;
    if (!id) {
      id = newId();
      if (isCurrentMesa()) {
        // Tom manual guardado pelo conjunto de faixas passa a valer
        // para o projeto recém-criado.
        const previousOwner = manualKeyOwnerRef.current;
        currentProjectId.current = id;
        deskFromLiveOnlyRef.current = false;
        savedAudioSignature.current = "";
        if (previousOwner.startsWith("faixas:")) {
          const key = manualKeyByOwnerRef.current[previousOwner];
          if (key) {
            manualKeyOwnerRef.current = `projeto:${id}`;
            setManualKeyByOwner((old) =>
              withManualSongKey(old, `projeto:${id}`, key)
            );
          }
        }
      }
    }
    const projectId = id;
    const generation = saveQueueRef.current.generation(projectId);
    const stillValid = () =>
      saveQueueRef.current.isCurrent(projectId, generation);
    return saveQueueRef.current.enqueue(async () => {
      if (!stillValid()) return;
      const snapshot = { ...cap.snapshot, id: projectId };
      const files = cap.files;
      const audioBytes = totalAudioBytes(files);
      const signature = projectAudioSignature(files);
      let audioSaved =
        cap.trackCount > 0 &&
        isCurrentMesa() &&
        signature === savedAudioSignature.current;
      if (cap.trackCount > 0 && !audioSaved) {
        try {
          await saveStoredProjectAudios(
            projectId,
            files.map((f) => ({ name: f.name, blob: f }))
          );
          if (!stillValid()) return;
          if (isCurrentMesa()) savedAudioSignature.current = signature;
          audioSaved = true;
        } catch {
          audioSaved = false;
        }
      }
      if (!stillValid()) return;
      const meta: StoredProjectMeta = {
        id: projectId,
        name: cap.name.trim() || "Meu projeto",
        coverUrl: cap.coverUrl ?? generateProjectCover(cap.name),
        coverManual: cap.coverManual,
        savedAt: Date.now(),
        audioBytes: audioSaved ? audioBytes : 0,
        audioSaved,
        trackCount: cap.trackCount,
        snapshot,
      };
      try {
        await saveStoredProjectMeta(meta);
      } catch {
        if (announce) {
          showStatus("error", "Não consegui salvar neste aparelho (armazenamento cheio/indisponível). O projeto em uso continua na mesa.");
        }
        return;
      }
      if (!stillValid()) return;
      if (isCurrentMesa()) {
        try {
          localStorage.setItem(
            "multimusic-project-state",
            JSON.stringify({ ...snapshot, id: projectId })
          );
        } catch {
          /* estado rápido opcional: o projeto está no IndexedDB */
        }
        if (cap.trackCount > 0) {
          setSavedAudioNote(
            audioSaved
              ? `Áudios guardados no aparelho (${formatMemory(audioBytes)}): abrir em Projetos salvos toca sem reimportar.`
              : `Estado salvo, mas os áudios (${formatMemory(audioBytes)}) não couberam no espaço deste aparelho — ao abrir, reimporte as faixas. O projeto em uso não foi perdido.`
          );
        }
        const time = new Date().toLocaleTimeString("pt-BR", {
          hour: "2-digit",
          minute: "2-digit",
        });
        setSavedAt(time);
        setProjectDirty(false);
        if (announce) {
          showStatus(
            audioSaved || cap.trackCount === 0 ? "success" : "info",
            audioSaved || cap.trackCount === 0
              ? `Projeto “${meta.name}” salvo com os áudios ✓ ${time}.`
              : `Projeto “${meta.name}” salvo, mas os áudios não couberam neste aparelho.`
          );
        }
      }
      void refreshStoredProjects();
    });
  };
  const saveProjectNowRef = useRef(saveProjectNow);
  saveProjectNowRef.current = saveProjectNow;
  // Automático: salva sozinho a cada edição (com respiro de 1,2 s),
  // capturando o estado da edição. Com faixa carregando/importando
  // espera ficar pronta; durante transição só atualiza a linha de
  // base. Manual: só marca alterações não salvas até tocar em Salvar.
  const projectStateKey = JSON.stringify({
    name: projectName,
    cover: projectCover ? projectCover.length : 0,
    master: volumeMaster,
    markers,
    repeatEnabled,
    repeatFinish,
    blocks: repeatBlocks,
    routes: outputRoutes,
    fx: fxByTrack,
    masterFx,
    padFx,
    pad,
    tempo: [originalBpmInput, targetBpm, semitones, beatsPerBar, subdivision, clickEnabled, clickVolume],
    tracks: tracks.map((t) => [
      t.file.name, t.file.size, t.name, t.volume, t.pan, t.mute, t.solo, t.repeat, t.color,
      [t.offset, t.trimStart, t.trimEnd, t.stretch, t.fadeIn, t.fadeOut, t.repeatUntil].join(","),
    ]),
  });
  const firstProjectStateKey = useRef<string | null>(null);
  const anyTrackLoadingForSave = tracks.some((t) => t.loading);
  useEffect(() => {
    if (firstProjectStateKey.current === null) {
      firstProjectStateKey.current = projectStateKey;
      return;
    }
    if (firstProjectStateKey.current === projectStateKey) return;
    if (saveMode === "manual") {
      firstProjectStateKey.current = projectStateKey;
      if (autosaveSuspendedRef.current === 0) setProjectDirty(true);
      return;
    }
    if (autosaveSuspendedRef.current > 0) {
      firstProjectStateKey.current = projectStateKey;
      return;
    }
    if (importing || anyTrackLoadingForSave) {
      // Não atualiza a linha de base: quando terminar de carregar,
      // o efeito roda de novo e salva o conjunto completo.
      return;
    }
    firstProjectStateKey.current = projectStateKey;
    const captured = captureSave();
    const fire = () => {
      pendingAutosaveRef.current = null;
      autosaveTimerRef.current = null;
      void saveProjectNowRef.current(false, undefined, captured);
    };
    pendingAutosaveRef.current = { id: captured.id, fire };
    autosaveTimerRef.current = window.setTimeout(fire, 1200);
    return () => {
      if (autosaveTimerRef.current !== null) {
        window.clearTimeout(autosaveTimerRef.current);
        autosaveTimerRef.current = null;
      }
      if (pendingAutosaveRef.current?.fire === fire) {
        pendingAutosaveRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectStateKey, saveMode, importing, anyTrackLoadingForSave]);
  // Reabrir o app restaura nome/capa/partes do último projeto; os
  // áudios voltam ao abrir em Projetos salvos (ou Restaurar no menu).
  useEffect(() => {
    try {
      const raw = localStorage.getItem("multimusic-project-state");
      if (!raw) return;
      const parsed = JSON.parse(raw) as { id?: unknown };
      const snap = sanitizeProjectSnapshot(parsed);
      const savedId =
        typeof parsed.id === "string" && !isLiveOnlyStorageId(parsed.id)
          ? parsed.id
          : null;
      if (savedId) {
        currentProjectId.current = savedId;
        applyManualKeyForOwners([`projeto:${savedId}`]);
      }
      if (snap?.name) setProjectName(snap.name);
      if (snap?.coverUrl) {
        setProjectCover(snap.coverUrl);
        setProjectCoverManual(snap.coverManual);
      }
      if (snap && snap.markers.length > 0) setMarkers(snap.markers);
      void refreshStoredProjects().then((list) => {
        const mine = list.find((pr) => pr.id === currentProjectId.current);
        if (mine) {
          setSavedAt(
            new Date(mine.savedAt).toLocaleTimeString("pt-BR", {
              hour: "2-digit",
              minute: "2-digit",
            })
          );
          setSavedAudioNote(
            mine.audioSaved
              ? `Áudios guardados no aparelho (${formatMemory(mine.audioBytes)}): abrir em Projetos salvos toca sem reimportar.`
              : "Os áudios deste projeto não estão guardados (não couberam ou é um nome antigo)."
          );
        }
      });
    } catch {
      /* estado salvo ilegível: começa limpo */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  /** Aplica o snapshot salvo SANITIZADO (nome, capa, partes,
   *  repetições, rotas, pad desligado, tom/BPM limitados). */
  const applyProjectSnapshot = (raw: unknown) => {
    const snap = sanitizeProjectSnapshot(raw);
    if (!snap) return null;
    if (snap.name) setProjectName(snap.name);
    setProjectCover(snap.coverUrl);
    setProjectCoverManual(snap.coverManual);
    setProjectCoverAutoName(
      snap.coverUrl?.startsWith("https://") && !snap.coverManual
        ? snap.name
        : null
    );
    setVolumeMaster(snap.masterVolume);
    setMarkers(snap.markers);
    setRepeatEnabled(snap.repeatEnabled);
    setRepeatFinish(snap.repeatFinish);
    setRepeatBlocks(snap.repeatBlocks.map((b) => ({ ...b, linkedId: null })));
    setOutputRoutes(snap.outputRoutes);
    const rawObj = raw as Record<string, unknown>;
    if (rawObj.fxByTrack) setFxByTrack(sanitizeFxMap(rawObj.fxByTrack));
    if (rawObj.masterFx) setMasterFx(sanitizeChannelFx(rawObj.masterFx));
    setPadFx(sanitizeChannelFx(rawObj.padFx ?? null));
    setPad(snap.pad);
    setOriginalBpmInput(String(snap.tempo.originalBpm));
    setTargetBpm(snap.tempo.targetBpm);
    setSemitones(snap.tempo.semitones);
    setBeatsPerBar(snap.tempo.beatsPerBar);
    setSubdivision(snap.tempo.subdivision);
    setClickEnabled(snap.tempo.clickEnabled);
    setClickVolume(snap.tempo.clickVolume);
    return snap;
  };
  /**
   * Abre um projeto salvo restaurando os áudios guardados, sem
   * reimportar. Só troca id/snapshot/mesa DEPOIS de carregar os
   * áudios: se a carga falhar, a mesa atual e o id dela continuam
   * intactos (antes o autosave gravava as faixas velhas por cima do
   * projeto que tentou abrir). Sem áudio guardado, a mesa limpa.
   */
  const openStoredProject = async (meta: StoredProjectMeta) => {
    if (
      tracks.length > 0 &&
      currentProjectId.current !== meta.id &&
      !window.confirm(
        `Abrir “${meta.name}” substitui as faixas da mesa atual (o projeto atual continua salvo). Continuar?`
      )
    ) {
      return;
    }
    suspendAutosave();
    try {
      if (!meta.audioSaved) {
        beginMesaTransition();
        demoProjectRef.current = false;
        deskFromLiveOnlyRef.current = false;
        loadedSongId.current = null;
        currentProjectId.current = meta.id;
        savedAudioSignature.current = "";
        stopSources();
        buffers.current.clear();
        stretchedBuffers.current.clear();
        stretchGeneration.current += 1;
        setPlaying(false);
        setPaused(false);
        setPosition(0);
        setTracks([]);
        applyProjectSnapshot(meta.snapshot);
        if (!sanitizeProjectSnapshot(meta.snapshot)?.name) {
          setProjectName(meta.name);
        }
        applyManualKeyForOwners([`projeto:${meta.id}`]);
        goToDesk("mixer");
        showStatus(
          "info",
          `Projeto “${meta.name}” aberto sem áudios guardados (não couberam ou é um nome antigo). A mesa foi limpa: importe as faixas dele.`
        );
        return;
      }
      let files: File[];
      try {
        files = await loadStoredProjectAudios(meta.id);
      } catch {
        showStatus(
          "error",
          `Não consegui abrir os áudios de “${meta.name}”. A mesa atual continua como estava.`
        );
        return;
      }
      if (files.length === 0) {
        showStatus(
          "error",
          `Os áudios de “${meta.name}” não foram encontrados neste aparelho. A mesa atual continua como estava.`
        );
        return;
      }
      beginMesaTransition();
      demoProjectRef.current = false;
      deskFromLiveOnlyRef.current = false;
      loadedSongId.current = null;
      currentProjectId.current = meta.id;
      savedAudioSignature.current = projectAudioSignature(files);
      const snap = applyProjectSnapshot(meta.snapshot);
      if (!snap?.name) setProjectName(meta.name);
      applyManualKeyForOwners([`projeto:${meta.id}`]);
      goToDesk("mixer");
      const imported = await importFiles(files, true, {
        manualKeyOwner: `projeto:${meta.id}`,
      });
      if (imported < files.length) {
        // Carga parcial: autosave NÃO sobrescreve o projeto guardado
        // com o subconjunto que decodificou. Salvar manualmente é a
        // decisão explícita de ficar com o que abriu.
        autosaveBlockedIdRef.current = meta.id;
        savedAudioSignature.current = "";
        showStatus(
          "error",
          imported === 0
            ? `Nenhum áudio de “${meta.name}” decodificou neste aparelho. O projeto guardado não foi alterado.`
            : `Só ${imported} de ${files.length} faixas de “${meta.name}” abriram. O projeto guardado não será sobrescrito automaticamente; confira e salve manualmente se quiser ficar assim.`
        );
        return;
      }
      // Mixagem e edições salvas voltam por cima das faixas restauradas.
      if (snap?.tracks.length) {
        setTracks((old) =>
          old.map((t, i) => {
            const saved = snap.tracks[i];
            if (!saved) return t;
            const clip =
              saved.clip.trimEnd > 0
                ? normalizeClipEdit(saved.clip, t.duration)
                : clipOf(t);
            return {
              ...t,
              name: saved.name || t.name,
              volume: saved.volume,
              pan: saved.pan,
              mute: saved.mute,
              solo: saved.solo,
              repeat: saved.repeat,
              color: saved.color || t.color,
              offset: clip.offset,
              trimStart: clip.trimStart,
              trimEnd: clip.trimEnd,
              stretch: clip.stretch,
              fadeIn: clip.fadeIn,
              fadeOut: clip.fadeOut,
              repeatUntil: clip.repeatUntil ?? 0,
            };
          })
        );
      }
      setSavedAt(
        new Date(meta.savedAt).toLocaleTimeString("pt-BR", {
          hour: "2-digit",
          minute: "2-digit",
        })
      );
      showStatus("success", `Projeto “${meta.name}” aberto com os áudios guardados — é só dar play.`);
    } finally {
      resumeAutosave();
    }
  };
  const restoreSavedAudios = async () => {
    const list = await refreshStoredProjects();
    const target =
      list.find((pr) => pr.id === currentProjectId.current && pr.audioSaved) ??
      list.find((pr) => pr.audioSaved);
    if (!target) {
      showStatus("info", "Nenhum projeto com áudios guardados neste aparelho ainda.");
      return;
    }
    await openStoredProject(target);
  };

  const [offsetInput, setOffsetInput] = useState(String(initialTempo.offsetSeconds));
  const [timeSignatureOpen, setTimeSignatureOpen] = useState(false);
  const [detectingSections, setDetectingSections] = useState(false);
  const [metronomePlaying, setMetronomePlaying] = useState(false);
  const [metronomeBeat, setMetronomeBeat] = useState(1);
  const [metronomeBar, setMetronomeBar] = useState(1);
  const [tapHint, setTapHint] = useState("");
  const [stretchError, setStretchError] = useState<string | null>(null);
  // BPM/tom em tempo real (AudioWorklet): "ready" = mudança entra em
  // fração de segundo, sem pré-calcular buffers; "fallback" = aparelho
  // sem AudioWorklet, cai para o cálculo prévio (janela inicial +
  // cache), nunca para som acoplado.
  const [realtimeMode, setRealtimeMode] = useState<
    "unknown" | "ready" | "fallback"
  >("unknown");
  const realtimeModeRef = useRef(realtimeMode);
  realtimeModeRef.current = realtimeMode;

  const audioContext = useRef<AudioContext | null>(null);
  const buffers = useRef<Map<string, AudioBuffer>>(new Map());
  // Cache de decodificação da sessão: reimportar o mesmo arquivo (ou a
  // biblioteca ao vivo reusar) não decodifica de novo. Teto de memória
  // com descarte dos mais antigos para não segurar buffers à toa.
  const decodeCache = useRef<
    Map<
      string,
      {
        buffer: AudioBuffer;
        duration: number;
        peaks: number[];
        memoryBytes: number;
        reducedRate?: boolean;
      }
    >
  >(new Map());
  const importCancelRef = useRef(false);
  // Pool de workers do parser WAV rápido (WAV grandes sem passar pelo
  // decodeAudioData, que reamostra e demora no Android).
  const wavWorkerPool = useRef<{
    workers: Worker[];
    busy: Set<Worker>;
    waiters: Array<(worker: Worker | null) => void>;
    url: string | null;
    failed: boolean;
    nextId: number;
  }>({ workers: [], busy: new Set(), waiters: [], url: null, failed: false, nextId: 1 });
  // Faixa ficou pronta durante o play: entra na reprodução em lote.
  const [joinPending, setJoinPending] = useState(0);
  // Cache da transformação atual (andamento/tom), uma versão por faixa:
  // a anterior é descartada ao trocar, para não acumular memória.
  const stretchedBuffers = useRef<
    Map<
      string,
      {
        key: string;
        buffer: AudioBuffer;
        quality: boolean;
        // Janela inicial: trecho musical já pronto neste buffer
        // (o restante ainda está sendo completado em segundo plano).
        coveredFrom?: number;
        coveredUntil?: number;
      }
    >
  >(new Map());
  // Cache de ajustes já calculados (voltar a um BPM/tom entra na hora).
  // Limitado em memória: ajustes antigos além do teto são descartados.
  const transformCache = useRef<
    Map<string, { key: string; buffer: AudioBuffer; quality: true }>
  >(new Map());
  // Pool de workers persistente entre gerações (não recria a cada ajuste).
  const workerPool = useRef<{ workers: Worker[]; url: string | null }>({
    workers: [],
    url: null,
  });
  const stretchGeneration = useRef(0);
  // Nós de tempo real por faixa (cache: os dados da faixa são enviados
  // ao worklet uma vez e reaproveitados entre plays).
  const realtimeModule = useRef<Promise<boolean> | null>(null);
  const realtimeNodes = useRef<
    Map<string, { buffer: AudioBuffer; node: AudioWorkletNode }>
  >(new Map());
  const activeRealtimeNodes = useRef<Map<AudioWorkletNode, number>>(new Map());
  const pendingPlay = useRef<{ startAt: number; reason?: string } | null>(null);
  const sourcesByTrack = useRef<Map<string, AudioBufferSourceNode[]>>(new Map());
  const nodes = useRef<Map<string, TrackNodes>>(new Map());
  const masterGainRef = useRef<GainNode | null>(null);
  const masterAnalyserRef = useRef<AnalyserNode | null>(null);
  const playback = useRef<Playback | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const scrubRef = useRef<number | null>(null);
  const displayPositionRef = useRef(0);
  const meterBuffer = useRef<Float32Array>(new Float32Array(512));
  const planTimer = useRef<number | null>(null);
  const planSchedule = useRef<{ pb: Playback; nextTransition: number } | null>(
    null
  );
  const currentPassKey = useRef<string>("");
  const fallbackWarnedKey = useRef<string>("");
  const liveFileInputRef = useRef<HTMLInputElement | null>(null);
  const galleryCoverInputRef = useRef<HTMLInputElement | null>(null);
  const pendingGallerySongId = useRef<string | null>(null);
  const pendingSongFiles = useRef<
    { type: "add" } | { type: "reimport"; id: string } | null
  >(null);
  const loadedSongId = useRef<string | null>(null);
  const liveRef = useRef<{
    active: boolean;
    index: number | null;
    transition: LiveTransition;
    songs: LiveSong[];
  }>({ active: false, index: null, transition: "imediata", songs: [] });
  const advanceTimer = useRef<number | null>(null);
  const pendingLivePlay = useRef<string | null>(null);
  const loadSongRef = useRef<
    ((index: number, autoplay: boolean, reason?: string) => Promise<boolean>) | null
  >(null);
  // Pré-carga só da próxima música; a anterior é liberada ao avançar.
  const preloadCache = useRef<
    Map<
      string,
      Map<
        string,
        {
          buffer: AudioBuffer;
          duration: number;
          peaks: number[];
          memoryBytes: number;
          reducedRate?: boolean;
        }
      >
    >
  >(new Map());
  const songSettings = useRef<
    Map<
      string,
      {
        tracks: Record<
          string,
          Pick<
          Track,
          | "volume"
          | "pan"
          | "mute"
          | "solo"
          | "repeat"
          | "color"
          | "offset"
          | "trimStart"
          | "trimEnd"
          | "stretch"
          | "fadeIn"
          | "fadeOut"
          | "repeatUntil"
        >
        >;
        markers: Marker[];
      }
    >
  >(new Map());
  const markersRef = useRef<Marker[]>([]);
  const clickTimer = useRef<number | null>(null);
  const clickOscillators = useRef<Set<OscillatorNode>>(new Set());
  const clickScheduledUntil = useRef<number>(-Infinity);
  const clickVolumeRef = useRef(clickVolume);
  clickVolumeRef.current = clickVolume;
  const metronomeTimer = useRef<number | null>(null);
  const metronomeState = useRef<{
    startCtxTime: number;
    nextClickCtxTime: number;
    nextGridIndex: number;
    bpm: number;
    beatsPerBar: number;
    subdivision: number;
  } | null>(null);
  const metronomePlayingRef = useRef(false);
  const tapTimes = useRef<number[]>([]);

  const duration = useMemo(
    () => (tracks.length ? Math.max(...tracks.map((t) => clipEndOf(t))) : 0),
    [tracks]
  );
  const sortedMarkers = useMemo(
    () => [...markers].sort((a, b) => a.time - b.time),
    [markers]
  );

  // Detecção automática do tom: analisa as faixas musicais prontas
  // (clique/voz guia fora) em segundo plano, em fatias, sem travar a
  // tela. Resultado fica em cache por conjunto de faixas/cortes.
  const keySignature = useMemo(
    () =>
      tracks
        .filter((t) => !t.loading && !isNonTonalTrackName(t.name))
        .map((t) => {
          const clip = clipOf(t);
          return `${t.id}:${t.sourceName}:${t.duration.toFixed(2)}:${clip.trimStart.toFixed(2)}:${clip.trimEnd.toFixed(2)}`;
        })
        .join("|"),
    [tracks]
  );
  const anyTrackLoading = tracks.some((t) => t.loading);
  useEffect(() => {
    if (!keySignature) {
      setDetectedKey(null);
      setKeyDetecting(false);
      return;
    }
    if (anyTrackLoading) {
      setKeyDetecting(true);
      return;
    }
    const cached = keyCacheRef.current.get(keySignature);
    if (cached !== undefined) {
      setDetectedKey(cached);
      setKeyDetecting(false);
      return;
    }
    let cancelled = false;
    setKeyDetecting(true);
    const timer = window.setTimeout(() => {
      void (async () => {
        const usable = tracksRefEarly.current.filter(
          (t) => !t.loading && !isNonTonalTrackName(t.name)
        );
        const perTrack = Math.max(8, Math.floor(240 / Math.max(1, usable.length)));
        const accumulator = new Array(12).fill(0);
        let frames = 0;
        let sinceYield = 0;
        for (const track of usable) {
          const buffer = buffers.current.get(track.id);
          if (!buffer) continue;
          const clip = clipOf(track);
          const channels = Array.from(
            { length: Math.min(2, buffer.numberOfChannels) },
            (_, ch) => buffer.getChannelData(ch)
          );
          const centers = analysisCenters(
            {
              channels,
              sampleRate: buffer.sampleRate,
              startSeconds: clip.trimStart,
              // trimEnd é a posição do fim dentro do arquivo.
              endSeconds: Math.max(clip.trimStart, clip.trimEnd),
            },
            perTrack
          );
          for (let ci = 0; ci < centers.length; ci++) {
            if (cancelled) return;
            const frame = chromaForFrame(channels, buffer.sampleRate, centers[ci]);
            if (frame) {
              accumulateChroma(
                accumulator,
                frame,
                framePositionWeight(centers.length > 1 ? ci / (centers.length - 1) : 0.5)
              );
              frames++;
            }
            if (++sinceYield >= 16) {
              sinceYield = 0;
              await new Promise((resolve) => window.setTimeout(resolve, 0));
            }
          }
        }
        if (cancelled) return;
        const result = frames >= 4 ? detectKeyFromChroma(accumulator) : null;
        keyCacheRef.current.set(keySignature, result);
        setDetectedKey(result);
        setKeyDetecting(false);
      })();
    }, 500);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [keySignature, anyTrackLoading]);

  // Acordes tocando: análise harmônica em segundo plano quando a
  // pessoa ativa nas Configurações (ou no toque rápido da mesa).
  // Faixas musicais só (click/guia/percussão fora pelo nome).
  const chordSignature = tracks
    .map((t) => `${t.sourceName}:${t.duration.toFixed(1)}`)
    .sort()
    .join("|");
  useEffect(() => {
    if (!visual.showChords || tracks.length === 0 || duration <= 0) {
      setChordSegments([]);
      return;
    }
    if (tracks.some((t) => t.loading)) return;
    let cancelled = false;
    setChordsAnalyzing(true);
    const timer = window.setTimeout(() => {
      const sources = tracksRefEarly.current
        .filter((t) => !t.loading && !isPercussionTrackName(t.name))
        .flatMap((track) => {
          const buffer = buffers.current.get(track.id);
          if (!buffer) return [];
          const clip = clipOf(track);
          const span = clipSpan(clip);
          return [
            {
              channels: Array.from(
                { length: Math.min(2, buffer.numberOfChannels) },
                (_, ch) => buffer.getChannelData(ch)
              ),
              sampleRate: buffer.sampleRate,
              musicalToBufferTime: (musical: number) => {
                if (musical < span.start || musical >= span.end) return null;
                const baseLength =
                  (clip.trimEnd - clip.trimStart) * clip.stretch;
                let into = musical - clip.offset;
                if ((clip.repeatUntil ?? 0) > 0 && baseLength > 0) {
                  into = ((into % baseLength) + baseLength) % baseLength;
                }
                return clip.trimStart + into / clip.stretch;
              },
            },
          ];
        });
      void analyzeChords(sources, duration, () => cancelled).then(
        (segments) => {
          if (cancelled) return;
          setChordSegments(segments);
          setChordsAnalyzing(false);
        }
      );
    }, 400);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visual.showChords, chordSignature, duration, anyTrackLoading]);

  // Resolve cada bloco: área viva da seção vinculada (até a próxima
  // seção/fim), tempos salvos enquanto a seção não existe nesta sessão,
  // ou A/B manual. Bloco sem área válida fica com region null.
  const resolvedBlocks = useMemo(
    () =>
      repeatBlocks.map((block) => {
        const live =
          block.areaMode === "section" && block.sectionName
            ? sectionRegion(
                markers,
                { id: block.linkedId, name: block.sectionName },
                duration
              )
            : null;
        const snapshot =
          block.areaMode === "section" &&
          block.sectionStart !== null &&
          block.sectionEnd !== null &&
          block.sectionEnd > block.sectionStart
            ? {
                name: block.sectionName ?? "Seção",
                start: block.sectionStart,
                end: block.sectionEnd,
              }
            : null;
        const manualStart = parseSecondsInput(block.manualStart);
        const manualEnd = parseSecondsInput(block.manualEnd);
        const region =
          block.areaMode === "section"
            ? live ?? snapshot
            : manualStart !== null &&
              manualEnd !== null &&
              manualEnd > manualStart
            ? { name: "A/B manual", start: manualStart, end: manualEnd }
            : null;
        const totalPasses =
          block.totalPasses === "infinite"
            ? Infinity
            : clampPassCount(Number(block.totalPasses) || 1);
        const resolved: ResolvedRepeatBlock | null = region
          ? {
              id: block.id,
              label:
                block.areaMode === "section"
                  ? block.sectionName ?? region.name
                  : "A/B manual",
              region: { start: region.start, end: region.end },
              totalPasses,
              patternLength:
                totalPasses === Infinity
                  ? clampPassCount(block.patternLength)
                  : totalPasses,
              passes: block.passes,
            }
          : null;
        return { block, live, region, manualStart, manualEnd, totalPasses, resolved };
      }),
    [repeatBlocks, markers, duration]
  );
  const validResolvedBlocks = useMemo(
    () =>
      resolvedBlocks
        .map((r) => r.resolved)
        .filter((r): r is ResolvedRepeatBlock => r !== null),
    [resolvedBlocks]
  );
  // Ordem de execução = posição na música.
  const orderedBlocks = useMemo(
    () => sortRepeatBlocks(validResolvedBlocks),
    [validResolvedBlocks]
  );
  const hasInfiniteBlock = orderedBlocks.some(
    (b) => b.totalPasses === Infinity
  );

  const repeatValidation = useMemo(() => {
    const errors: string[] = [];
    const warnings: string[] = [];
    if (!repeatEnabled) return { errors, warnings };
    if (repeatBlocks.length > MAX_REPEAT_BLOCKS) {
      errors.push(
        `Máximo de ${MAX_REPEAT_BLOCKS} repetições programadas por música. Remova uma para adicionar outra.`
      );
    }
    resolvedBlocks.forEach((r, i) => {
      const label =
        r.block.areaMode === "section" && r.block.sectionName
          ? r.block.sectionName
          : "A/B manual";
      const prefix = `Bloco ${i + 1} (${label}): `;
      const base = validateRepeat({
        enabled: true,
        selectedOnly: repeatSelectedOnly,
        start:
          r.block.areaMode === "section"
            ? r.region?.start ?? null
            : r.manualStart,
        end:
          r.block.areaMode === "section" ? r.region?.end ?? null : r.manualEnd,
        longest: duration,
        tracks,
      });
      const plan = validateRepeatPlan({
        totalPasses: r.totalPasses,
        patternLength:
          r.totalPasses === Infinity
            ? clampPassCount(r.block.patternLength)
            : r.totalPasses,
        passes: r.block.passes,
        trackKeys: tracks.map((t) => t.sourceName.toLowerCase()),
        region: r.region,
        areaMode: r.block.areaMode,
        sectionName: r.block.sectionName,
      });
      // Sem duplicar a mesma queixa vinda das duas validações.
      const seen = new Set<string>();
      [...base.errors, ...plan.errors].forEach((e) => {
        if (!seen.has(e)) {
          seen.add(e);
          errors.push(prefix + e);
        }
      });
      [...base.warnings, ...plan.warnings].forEach((w) =>
        warnings.push(prefix + w)
      );
    });
    const program = validateRepeatBlocks(validResolvedBlocks);
    program.errors.forEach((e) => {
      if (!errors.some((x) => x.includes(e))) errors.push(e);
    });
    return { errors, warnings };
  }, [
    repeatEnabled,
    repeatBlocks.length,
    resolvedBlocks,
    validResolvedBlocks,
    repeatSelectedOnly,
    duration,
    tracks,
  ]);

  // Repetição é opcional: plano ligado mas incompleto/inválido (ex.:
  // estado salvo de outra música, bloco sem parte selecionada) NÃO
  // bloqueia o play — a música toca normal e um aviso diz o que falta.
  const repeatDecision = repeatPlanPlayDecision(
    repeatEnabled,
    repeatValidation.errors
  );
  const repeatUsable = repeatDecision.usePlan;

  const updateRepeatBlock = (id: string, changes: Partial<RepeatBlockState>) =>
    setRepeatBlocks((old) =>
      old.map((b) => (b.id === id ? { ...b, ...changes } : b))
    );

  // Persiste a programação neste aparelho: blocos (área nome/tempos,
  // quantidade, faixas de cada passagem pelo nome do arquivo), fim e
  // RPT. Ao reimportar faixas com o mesmo nome, tudo volta.
  useEffect(() => {
    try {
      const plan: PersistedRepeatPlan = {
        enabled: repeatEnabled,
        blocks: repeatBlocks.map((block) => {
          const live = resolvedBlocks.find((r) => r.block.id === block.id)?.live;
          const { linkedId: _linkedId, ...persisted } = block;
          return {
            ...persisted,
            sectionStart: live?.start ?? block.sectionStart,
            sectionEnd: live?.end ?? block.sectionEnd,
          };
        }),
        finish: repeatFinish,
        selectedOnly: repeatSelectedOnly,
      };
      localStorage.setItem(REPEAT_PLAN_KEY, JSON.stringify(plan));
    } catch {
      /* armazenamento indisponível: o plano vale só nesta sessão */
    }
  }, [repeatEnabled, repeatBlocks, resolvedBlocks, repeatFinish, repeatSelectedOnly]);

  // Vínculo com a seção, por bloco: religa pelo nome quando os
  // marcadores aparecem, acompanha renomeação pelo id e, se a seção
  // vinculada sumir, avisa e volta aquele bloco para o A/B manual com
  // os tempos que ela tinha — sem apagar os outros blocos.
  useEffect(() => {
    let changed = false;
    const warnings: string[] = [];
    const next = repeatBlocks.map((block) => {
      if (block.areaMode !== "section" || !block.sectionName) return block;
      const byId = block.linkedId
        ? markers.find((m) => m.id === block.linkedId)
        : undefined;
      if (byId) {
        const region = sectionRegion(markers, { id: byId.id }, duration);
        if (
          region &&
          (region.name !== block.sectionName ||
            region.start !== block.sectionStart ||
            region.end !== block.sectionEnd)
        ) {
          changed = true;
          return {
            ...block,
            sectionName: region.name,
            sectionStart: region.start,
            sectionEnd: region.end,
          };
        }
        return block;
      }
      const byName = markers.find(
        (m) =>
          m.name.trim().toLowerCase() ===
          block.sectionName!.trim().toLowerCase()
      );
      if (byName) {
        const region = sectionRegion(markers, { id: byName.id }, duration);
        if (region) {
          changed = true;
          return {
            ...block,
            linkedId: byName.id,
            sectionName: region.name,
            sectionStart: region.start,
            sectionEnd: region.end,
          };
        }
        return block;
      }
      if (block.linkedId) {
        changed = true;
        const warnKey = `${block.id}|${block.linkedId}|${block.sectionName}`;
        if (fallbackWarnedKey.current !== warnKey) {
          fallbackWarnedKey.current = warnKey;
          warnings.push(
            `A seção “${block.sectionName}” não existe mais: aquela repetição voltou para o A/B manual nos tempos que ela tinha. Vincule outra seção quando quiser.`
          );
        }
        return {
          ...block,
          areaMode: "manual" as const,
          linkedId: null,
          manualStart:
            block.sectionStart !== null
              ? String(block.sectionStart)
              : block.manualStart,
          manualEnd:
            block.sectionEnd !== null ? String(block.sectionEnd) : block.manualEnd,
        };
      }
      return block;
    });
    if (changed) setRepeatBlocks(next);
    if (warnings.length > 0) showStatus("info", warnings.join(" "));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [markers, repeatBlocks, duration]);

  const parsedOriginalBpm = Number(originalBpmInput.replace(",", "."));
  const originalBpmValid =
    Number.isFinite(parsedOriginalBpm) &&
    parsedOriginalBpm >= 30 &&
    parsedOriginalBpm <= 300;
  const originalBpm = originalBpmValid ? Math.round(parsedOriginalBpm) : 120;
  const parsedOffset = parseSecondsInput(offsetInput);
  const offsetSeconds =
    parsedOffset !== null && parsedOffset >= 0 ? Math.min(30, parsedOffset) : 0;
  // Taxa preparada pelo fader; só vale para o som com o quadrado marcado.
  const preparedRate = playbackRateFor(originalBpm, targetBpm);
  const playbackRate = bpmChangeEnabled ? preparedRate : 1;
  const currentEffectiveBpm = bpmChangeEnabled
    ? Math.round(effectiveBpm(originalBpm, targetBpm) * 100) / 100
    : originalBpm;
  const effectiveSemitones = pitchChangeEnabled ? semitones : 0;
  const stretchSignature = tracks
    .map((t) => `${t.id}:${(t.stretch ?? 1).toFixed(4)}`)
    .join(",");
  const anyStretch = tracks.some(
    (t) => Math.abs((t.stretch ?? 1) - 1) > 0.001
  );
  const transformKey = `${playbackRate.toFixed(4)}|${effectiveSemitones}|${stretchSignature}`;
  const needsTransform =
    playbackRate !== 1 || effectiveSemitones !== 0 || anyStretch;
  // Qualidade: só a faixa com efeito passa pelo motor/buffer calculado.
  // Sem efeito próprio (ex.: só o click esticado), a faixa toca direto
  // do buffer original com a reamostragem do navegador — passar pelo
  // motor reamostrava com interpolação pobre e apagava os agudos de
  // TODAS as faixas ("áudio com baixa qualidade", 2026-12-27).
  const trackNeedsTransform = (track: Track): boolean =>
    playbackRate !== 1 ||
    effectiveSemitones !== 0 ||
    Math.abs((track.stretch ?? 1) - 1) > 0.001;
  // Tempo real guarda uma cópia Int16 dos dados de cada faixa no
  // worklet (metade do Float32, mais mono/energia enxutos): acima
  // deste total decodificado, cai para o cálculo prévio com aviso,
  // em vez de estourar a memória e travar o celular.
  const realtimeMemoryOk =
    tracks.reduce((sum, t) => sum + t.memoryBytes, 0) <= 1600 * 1024 * 1024;
  const realtimeActive = realtimeMode === "ready" && realtimeMemoryOk;
  const transformPending =
    tracks.length > 0 &&
    needsTransform &&
    appliedTransform.key !== transformKey &&
    !realtimeActive;

  useEffect(() => {
    try {
      const settings: TempoSettings = {
        originalBpm,
        targetBpm,
        bpmChangeEnabled,
        pitchChangeEnabled,
        semitones,
        beatsPerBar,
        subdivision,
        clickEnabled,
        clickVolume,
        offsetSeconds,
      };
      localStorage.setItem(TEMPO_KEY, JSON.stringify(settings));
    } catch {
      /* armazenamento indisponivel: preferencias valem so nesta sessao */
    }
  }, [originalBpm, targetBpm, bpmChangeEnabled, pitchChangeEnabled, semitones, beatsPerBar, subdivision, clickEnabled, clickVolume, offsetSeconds]);

  markersRef.current = markers;
  liveRef.current = {
    active: liveActive,
    index: liveIndex,
    transition: liveTransition,
    songs: liveSongs,
  };

  // Persiste a estrutura da setlist e o vínculo com o projeto salvo.
  // Os áudios moram no projeto salvo (IndexedDB): ao reabrir, a
  // biblioteca recupera deles sem pedir reimportação.
  useEffect(() => {
    try {
      localStorage.setItem(
        SETLIST_KEY,
        JSON.stringify({
          songs: liveSongs.map((song) => ({
            name: song.name,
            fileNames: song.fileNames,
            coverUrl: song.coverUrl,
            coverManual: song.coverManual,
            projectId: song.projectId,
          })),
          transition: liveTransition,
        })
      );
    } catch {
      /* armazenamento indisponível: setlist vale só nesta sessão */
    }
  }, [liveSongs, liveTransition]);

  // Capa automática pelo nome da música: ao adicionar, renomear ou
  // reabrir sem capa, busca sozinho em segundo plano e aplica a
  // melhor correspondência, sem bloquear o uso e sem avisos chatos.
  // Capa escolhida/removida pela pessoa (coverManual) nunca é
  // sobrescrita. Sem internet/sem resultado: fica o placeholder e
  // tenta de novo quando o nome mudar ou ao reabrir.
  useEffect(() => {
    const pending = liveSongs.filter(
      (song) =>
        !song.coverManual &&
        song.name.trim().length >= 3 &&
        !/^Música \d+$/.test(song.name.trim()) &&
        song.coverAutoName !== song.name &&
        !coverAttempts.current.has(`${song.id}:${song.name}`)
    );
    if (pending.length === 0) return;
    const timer = window.setTimeout(() => {
      pending.forEach((song) => {
        coverAttempts.current.add(`${song.id}:${song.name}`);
        fetchCoverOptions(song.name)
          .then((options) => {
            const best = options[0];
            if (!best || scoreCoverOption(song.name, best) < COVER_AUTO_MIN_SCORE) {
              // Não achou capa correspondente: libera nova tentativa
              // ao renomear/reabrir, sem aplicar capa de outra música.
              coverAttempts.current.delete(`${song.id}:${song.name}`);
              return;
            }
            setLiveSongs((old) =>
              old.map((s) =>
                s.id === song.id && !s.coverManual && s.name === song.name
                  ? {
                      ...s,
                      coverUrl: best.coverUrl,
                      coverAutoName: song.name,
                    }
                  : s
              )
            );
          })
          .catch(() => {
            coverAttempts.current.delete(`${song.id}:${song.name}`);
            /* sem internet: placeholder, tenta ao renomear/reabrir */
          });
      });
    }, 900);
    return () => window.clearTimeout(timer);
  }, [liveSongs]);

  /** Capa da galeria: reduz para no máximo 512px e salva leve. */
  const handleGalleryCover = async (files: FileList | null) => {
    const songId = pendingGallerySongId.current;
    pendingGallerySongId.current = null;
    const file = files && files.length > 0 ? files[0] : null;
    if (galleryCoverInputRef.current) galleryCoverInputRef.current.value = "";
    if (!file || !songId) return;
    try {
      const bitmap = await createImageBitmap(file);
      const scale = Math.min(1, 512 / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("canvas");
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      let dataUrl = canvas.toDataURL("image/jpeg", 0.82);
      if (dataUrl.length > 450000) {
        dataUrl = canvas.toDataURL("image/jpeg", 0.6);
      }
      if (dataUrl.length > 550000) {
        showStatus(
          "error",
          "Essa imagem ficou grande demais para salvar no aparelho. Escolha outra menor; a capa anterior foi mantida."
        );
        return;
      }
      // Confere se cabe no armazenamento local antes de aplicar.
      try {
        const probe = "__multimusic_cover_probe__";
        localStorage.setItem(probe, dataUrl);
        localStorage.removeItem(probe);
      } catch {
        showStatus(
          "error",
          "Sem espaço no aparelho para salvar essa capa. A capa anterior foi mantida."
        );
        return;
      }
      setLiveSongs((old) =>
        old.map((s) =>
          s.id === songId
            ? { ...s, coverUrl: dataUrl, coverManual: true, coverAutoName: null }
            : s
        )
      );
      setCoverPicker(null);
      showStatus("success", "Capa da galeria aplicada e salva no aparelho.");
    } catch {
      showStatus(
        "error",
        "Não consegui usar essa imagem como capa. Tente outra da galeria."
      );
    }
  };

  const openCoverPicker = (song: LiveSong) => {
    setCoverPicker({ songId: song.id, loading: true, options: [], error: null });
    fetchCoverOptions(song.name)
      .then((options) => {
        setCoverPicker((old) =>
          old && old.songId === song.id
            ? {
                songId: song.id,
                loading: false,
                options,
                error:
                  options.length === 0
                    ? `Nenhuma capa encontrada para “${song.name}” (busquei por “${coverSearchTerm(song.name)}”). Confira o nome — vale escrever “música – artista” — ou escolha da galeria.`
                    : null,
              }
            : old
        );
      })
      .catch(() => {
        setCoverPicker((old) =>
          old && old.songId === song.id
            ? {
                songId: song.id,
                loading: false,
                options: [],
                error:
                  "Não consegui buscar a capa agora (sem internet ou serviço fora do ar). A capa atual continua; tente de novo quando estiver conectado.",
              }
            : old
        );
      });
  };

  const showStatus = (kind: StatusKind, text: string) =>
    setStatus({ kind, text });

  // Voz guia com 3 opções: feminina/masculina são vozes em português do
  // próprio aparelho (speechSynthesis, nada é baixado); "minha voz" toca
  // a gravação da pessoa para aquele anúncio.
  const recordingKeyFor = (ann: Announcement): string => {
    if (ann.markerId) {
      const marker = markersRef.current.find((m) => m.id === ann.markerId);
      return `parte:${(marker?.name ?? ann.text).toLowerCase()}`;
    }
    return `copia:${ann.text.toLowerCase()}@${Math.round(ann.time)}`;
  };

  const decodeRecording = async (
    key: string
  ): Promise<AudioBuffer | null> => {
    const entry = recordingsRef.current[key];
    if (!entry) return null;
    if (entry.buffer) return entry.buffer;
    try {
      const context = getAudioContext();
      const response = await fetch(entry.url);
      const buffer = await context.decodeAudioData(
        await response.arrayBuffer()
      );
      setRecordings((old) =>
        old[key] ? { ...old, [key]: { ...old[key], buffer } } : old
      );
      return buffer;
    } catch {
      return null;
    }
  };

  const playRecording = async (key: string, volume: number) => {
    const buffer = await decodeRecording(key);
    if (!buffer) return false;
    const context = getAudioContext();
    await context.resume().catch(() => undefined);
    const source = context.createBufferSource();
    source.buffer = buffer;
    // Regra da voz guia: nunca passa pelo tom/BPM das outras faixas.
    const natural = guideVoiceTransform({
      semitones: effectiveSemitones,
      playbackRate,
    });
    source.playbackRate.value = natural.playbackRate;
    source.detune.value = natural.detuneCents;
    const gain = context.createGain();
    gain.gain.value = volume;
    const pan = createPanChain(
      context,
      voiceGuideRef.current.pan,
      buffer.numberOfChannels
    );
    const output = createOutputRouter(
      context,
      outputRoutesRef.current[VOICE_GUIDE_ROUTE_KEY] ?? "principal",
      maxOutputChannelsRef.current
    );
    source.connect(gain);
    gain.connect(pan.input);
    pan.output.connect(output.input);
    output.output.connect(masterGainRef.current ?? context.destination);
    source.start();
    return true;
  };

  const speakGuide = (
    text: string,
    force = false,
    opts?: { kind?: VoiceKind; announcement?: Announcement }
  ) => {
    const spoken = spokenSectionName(text);
    if (!spoken) return;
    const settings = voiceGuideRef.current;
    if (!force) {
      const trackSolo = tracksRefEarly.current.some((t) => t.solo && !t.mute);
      if (settings.mute || (trackSolo && !settings.solo)) return;
    }
    const kind = opts?.kind ?? settings.voiceKind;
    if (kind === "minha" && opts?.announcement) {
      const key = recordingKeyFor(opts.announcement);
      if (recordingsRef.current[key]) {
        void playRecording(key, settings.volume);
        return;
      }
      if (!voiceUnavailableWarned.current) {
        voiceUnavailableWarned.current = true;
        showStatus(
          "info",
          "Este anúncio ainda não tem a sua voz gravada; por enquanto falo com a voz do aparelho. Toque no bloco do anúncio para gravar."
        );
      }
      // Sem gravação: cai para a voz feminina do aparelho, avisado acima.
    }
    if (!("speechSynthesis" in window) || !("SpeechSynthesisUtterance" in window)) {
      if (!voiceUnavailableWarned.current) {
        voiceUnavailableWarned.current = true;
        showStatus(
          "info",
          "Este aparelho/navegador não tem voz para a voz guia. O resto do programa funciona normalmente."
        );
      }
      return;
    }
    const synth = window.speechSynthesis;
    const utterance = new SpeechSynthesisUtterance(spoken);
    utterance.lang = "pt-BR";
    const deviceKind = kind === "masculina" ? "masculina" : "feminina";
    const voices = synth.getVoices();
    const choice = pickVoiceByKind(voices, deviceKind);
    const voice = choice.voice ?? pickPortugueseVoice(voices);
    if (voice) {
      try {
        utterance.voice = voice as SpeechSynthesisVoice;
      } catch {
        /* voz recusada pelo aparelho: fala com a padrão, sem calar */
      }
    }
    // Regra da voz guia: altura e velocidade da fala sempre naturais,
    // mesmo com o quadrado de tom/BPM marcado para as outras faixas.
    const natural = guideVoiceTransform({
      semitones: effectiveSemitones,
      playbackRate,
    });
    utterance.pitch = natural.utterancePitch;
    utterance.rate = natural.utteranceRate;
    // A voz sintetizada do aparelho aceita no máximo 1; o ganho acima
    // de 0 dB vale para a voz gravada e para as faixas.
    utterance.volume = Math.min(1, settings.volume);
    let started = false;
    const warnIfBlocked = () => {
      if (started || guideSpeechFailedWarned.current) return;
      guideSpeechFailedWarned.current = true;
      showStatus(
        "info",
        `A voz do aparelho não falou “${spoken}” (o iPad/navegador pode bloquear a fala durante a música). Toque em ▶ Ouvir em Edições do projeto para liberar, ou grave a sua voz em MINHA VOZ — a gravação toca sempre, sem depender da voz do aparelho.`
      );
    };
    utterance.onstart = () => {
      started = true;
      guideSpeechFailedWarned.current = false;
    };
    utterance.onend = () => {
      if (guideUtteranceRef.current === utterance) {
        guideUtteranceRef.current = null;
      }
      // No iPad a fala pode interromper a sessão de áudio e pausar
      // as faixas no corte da parte: retomar o contexto ao terminar.
      const context = audioContext.current;
      if (context && context.state !== "running" && playingRef.current) {
        void context.resume().catch(() => undefined);
      }
    };
    utterance.onerror = (event) => {
      if (event.error !== "interrupted" && event.error !== "canceled") {
        warnIfBlocked();
      }
    };
    // Guardar viva até o fim (coleta no iOS calava a fala).
    guideUtteranceRef.current = utterance;
    if (guideSpeechTimerRef.current !== null) {
      window.clearTimeout(guideSpeechTimerRef.current);
      guideSpeechTimerRef.current = null;
    }
    const speakNow = () => {
      try {
        if (synth.paused) synth.resume();
      } catch {
        /* segue para o speak */
      }
      synth.speak(utterance);
      // Se em 1,2 s a fala nem começou nem está na fila, o aparelho
      // bloqueou: avisar em vez de ficar mudo sem explicação.
      window.setTimeout(() => {
        if (!started && !synth.speaking && !synth.pending) warnIfBlocked();
      }, 1200);
    };
    if (synth.speaking || synth.pending) {
      // Cancelar e falar no mesmo instante cala a fala no iOS:
      // cancela a anterior e espera um respiro antes de falar.
      synth.cancel();
      guideSpeechTimerRef.current = window.setTimeout(speakNow, 90);
    } else {
      speakNow();
    }
  };

  const speakSectionIfGuideOn = (name: string, markerId?: string) => {
    if (!voiceGuideRef.current.enabled) return;
    const ann = markerId
      ? announcementsRef.current.find((a) => a.markerId === markerId)
      : undefined;
    if (ann?.deleted) return;
    speakGuide(ann?.text ?? name, false, { announcement: ann });
  };

  /* Gravar a própria voz para um anúncio (microfone só ao gravar). */
  const voiceRecordingStartingRef = useRef(false);
  const startRecording = async (ann: Announcement) => {
    if (voiceRecordingStartingRef.current || recordingForId) return;
    voiceRecordingStartingRef.current = true;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      voiceRecordingStartingRef.current = false;
      showStatus(
        "error",
        "Este aparelho/navegador não permite gravar pelo microfone aqui. Use a voz feminina ou masculina do aparelho."
      );
      return;
    }
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      voiceRecordingStartingRef.current = false;
      showStatus(
        "error",
        "Microfone não liberado. Permita o microfone para gravar a sua voz, ou use a voz feminina/masculina do aparelho."
      );
      return;
    }
    const chunks: Blob[] = [];
    const recorder = new MediaRecorder(stream);
    mediaRecorderRef.current = recorder;
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) chunks.push(event.data);
    };
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      voiceRecordingStartingRef.current = false;
      stream.getTracks().forEach((t) => t.stop());
      setRecordingForId(null);
      const blob = new Blob(chunks, { type: recorder.mimeType || "audio/webm" });
      if (blob.size === 0) {
        showStatus("error", "A gravação ficou vazia; tente de novo.");
        return;
      }
      const key = recordingKeyFor(ann);
      setRecordings((old) => {
        if (old[key]) URL.revokeObjectURL(old[key].url);
        return { ...old, [key]: { url: URL.createObjectURL(blob), buffer: null } };
      });
      saveRecording(key, blob)
        .then(() =>
          showStatus(
            "success",
            `Sua voz para “${ann.text}” gravada e guardada neste aparelho.`
          )
        )
        .catch(() =>
          showStatus(
            "info",
            `Sua voz para “${ann.text}” gravada nesta sessão; este aparelho não deixou guardar, então ao reabrir precisa regravar.`
          )
        );
    };
    recorder.onstop = finish;
    recorder.onerror = () => {
      try {
        if (recorder.state !== "inactive") recorder.stop();
        else finish();
      } catch {
        finish();
      }
    };
    try {
      recorder.start();
    } catch {
      finish();
      return;
    }
    setRecordingForId(ann.id);
    showStatus("info", `Gravando… fale “${ann.text}” e toque em PARAR.`);
  };

  const stopRecording = () => {
    const recorder = mediaRecorderRef.current;
    if (!recorder || recorder.state === "inactive") return;
    try {
      recorder.stop();
    } catch {
      voiceRecordingStartingRef.current = false;
      setRecordingForId(null);
      showStatus("error", "Não consegui parar a gravação normalmente neste aparelho.");
    }
  };

  const eraseRecording = (ann: Announcement) => {
    const key = recordingKeyFor(ann);
    setRecordings((old) => {
      if (old[key]) URL.revokeObjectURL(old[key].url);
      const next = { ...old };
      delete next[key];
      return next;
    });
    void deleteRecording(key).catch(() => undefined);
    showStatus("info", `Gravação de “${ann.text}” apagada.`);
  };


  /* ---------- Gravar faixa (Criar faixa) ----------
     Microfone interno, fone com microfone ou interface USB: a fonte
     é a que o aparelho/navegador liberar (enumerateDevices). Sem
     processamento por padrão (eco/ruído/ganho desligados) para não
     estragar o som; a pessoa pode ligar a limpeza. A gravação vira
     faixa de verdade: ouvir, baixar em WAV, guardar no aparelho e
     usar no projeto como faixa editável na mesa. */
  const refreshInputDevices = async () => {
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const inputs = devices.filter((d) => d.kind === "audioinput");
      setInputDevices(inputs);
      return inputs;
    } catch {
      return [];
    }
  };

  const stopTakeLevel = () => {
    if (takeLevelRafRef.current !== null) {
      cancelAnimationFrame(takeLevelRafRef.current);
      takeLevelRafRef.current = null;
    }
    setTakeLevels([]);
    inputGraphCleanupRef.current?.();
    inputGraphCleanupRef.current = null;
    inputMonitorGainRef.current = null;
  };

  /* Restrições da entrada: pede os canais da placa (ideal, sem
     travar quem só tem microfone mono) e só liga limpeza de
     eco/ruído/ganho se a pessoa pedir — processamento ligado
     costuma derrubar a placa para mono e estragar o timbre. */
  const inputConstraints = (): MediaTrackConstraints => ({
    ...(inputPanel.deviceId
      ? { deviceId: { exact: inputPanel.deviceId } }
      : {}),
    echoCancellation: inputPanel.cleanAudio,
    noiseSuppression: inputPanel.cleanAudio,
    autoGainControl: inputPanel.cleanAudio,
    channelCount: { ideal: 8 },
  });

  /**
   * Abre a entrada escolhida; se ela sumiu (placa desconectada,
   * deviceId exato inválido), cai para a entrada padrão em vez de
   * só dar erro, e limpa a escolha guardada.
   */
  const openInputStream = async (): Promise<{
    stream: MediaStream;
    fellBack: boolean;
  }> => {
    const constraints = inputConstraints();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: constraints,
      });
      return { stream, fellBack: false };
    } catch (error) {
      if (!hasExactDeviceId(constraints) || !isDeviceUnavailableError(error)) {
        throw error;
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: withoutExactDeviceId(constraints),
      });
      setInputPanel((old) => ({ ...old, deviceId: "" }));
      return { stream, fellBack: true };
    }
  };

  const readInputInfo = (stream?: MediaStream) => {
    const ctx = getAudioContext();
    const track = stream?.getAudioTracks()[0];
    const settings = (track?.getSettings() ?? {}) as MediaTrackSettings & {
      latency?: number;
      channelCount?: number;
    };
    const info = {
      sampleRate: ctx.sampleRate,
      trackSampleRate:
        typeof settings.sampleRate === "number" ? settings.sampleRate : null,
      channels:
        typeof settings.channelCount === "number"
          ? Math.min(8, Math.max(1, settings.channelCount))
          : stream
            ? 1
            : null,
      measuredLatencyMs: estimateLatencyMs({
        baseLatency: ctx.baseLatency,
        outputLatency:
          "outputLatency" in ctx
            ? (ctx as AudioContext & { outputLatency?: number }).outputLatency
            : null,
        trackLatency: settings.latency ?? null,
      }),
      deviceLabel: track?.label ?? "",
    };
    setInputInfo(info);
    return info;
  };

  /* Medidores por canal + monitoração da entrada no fone. O grafo
     escuta de lado: o gravador recebe o stream puro, então PAD,
     clique e a própria monitoração nunca vazam para o arquivo. */
  const buildInputGraph = (stream: MediaStream) => {
    stopTakeLevel();
    try {
      const ctx = getAudioContext();
      void ctx.resume().catch(() => undefined);
      const track = stream.getAudioTracks()[0];
      const settings = (track?.getSettings() ?? {}) as MediaTrackSettings & {
        channelCount?: number;
      };
      const channels = Math.min(
        8,
        Math.max(1, settings.channelCount ?? 2)
      );
      const source = ctx.createMediaStreamSource(stream);
      source.channelCount = channels;
      source.channelCountMode = "explicit";
      source.channelInterpretation = "discrete";
      const splitter = ctx.createChannelSplitter(channels);
      source.connect(splitter);
      const analysers: AnalyserNode[] = [];
      for (let ch = 0; ch < channels; ch++) {
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 1024;
        splitter.connect(analyser, ch);
        analysers.push(analyser);
      }
      let monitorGain: GainNode | null = null;
      if (inputPanel.monitorInput) {
        const merger = ctx.createChannelMerger(2);
        const indices = channelIndices(inputPanel.channel, channels);
        indices.forEach((ch, i) => {
          splitter.connect(merger, ch, indices.length === 1 ? 0 : i);
          if (indices.length === 1) splitter.connect(merger, ch, 1);
        });
        monitorGain = ctx.createGain();
        monitorGain.gain.value = inputPanel.monitorVolume;
        merger.connect(monitorGain);
        monitorGain.connect(ctx.destination);
        inputMonitorGainRef.current = monitorGain;
      }
      const buf = new Float32Array(1024);
      const tick = () => {
        let peakNow = 0;
        const levels = analysers.map((analyser) => {
          analyser.getFloatTimeDomainData(buf);
          let sum = 0;
          for (const v of buf) sum += v * v;
          peakNow = Math.max(peakNow, blockPeak(buf));
          return Math.min(1, Math.sqrt(sum / buf.length) * 3);
        });
        setTakeLevels(levels);
        // Linha de gravação: pico de cada ~80 ms vira uma barrinha.
        recordLevelRef.current = peakNow;
        if (isClipping(peakNow)) recordClipRef.current = true;
        if (takeRecorderRef.current?.state === "recording") {
          recordBucketPeakRef.current = Math.max(
            recordBucketPeakRef.current,
            peakNow
          );
          const now = performance.now();
          if (now - recordBucketAtRef.current >= PEAK_BUCKET_MS) {
            recordBucketAtRef.current = now;
            recordPeaksRef.current = appendPeak(
              recordPeaksRef.current,
              recordBucketPeakRef.current
            );
            recordBucketPeakRef.current = 0;
          }
        }
        takeLevelRafRef.current = requestAnimationFrame(tick);
      };
      tick();
      inputGraphCleanupRef.current = () => {
        try { source.disconnect(); } catch { /* já desligado */ }
        try { splitter.disconnect(); } catch { /* já desligado */ }
        if (monitorGain) {
          try { monitorGain.disconnect(); } catch { /* já desligado */ }
        }
      };
    } catch {
      /* sem medidor/monitoração: a gravação continua */
    }
  };

  const stopInputTest = () => {
    inputTestStreamRef.current?.getTracks().forEach((t) => t.stop());
    inputTestStreamRef.current = null;
    setInputTestOn(false);
    stopTakeLevel();
  };

  const toggleInputTest = async () => {
    if (inputTestOn) {
      stopInputTest();
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      showStatus("error", "Este aparelho/navegador não libera entrada de áudio aqui.");
      return;
    }
    try {
      const { stream, fellBack } = await openInputStream();
      inputTestStreamRef.current = stream;
      setInputTestOn(true);
      const info = readInputInfo(stream);
      buildInputGraph(stream);
      void refreshInputDevices();
      showStatus(
        "info",
        `${fellBack ? "A entrada escolhida não está mais disponível; abri a entrada padrão. " : ""}Entrada aberta: ${info.channels ?? "?"} canal(is) a ${Math.round(info.sampleRate / 100) / 10} kHz. Fale ou toque e veja o nível de cada canal; use fone se a monitoração estiver ligada.`
      );
    } catch {
      showStatus(
        "error",
        "Entrada não liberada. Permita o microfone/placa e tente de novo."
      );
    }
  };

  // Trocar canal/monitoração com o teste aberto remonta o grafo na
  // hora, sem reabrir a entrada.
  useEffect(() => {
    if (inputTestOn && inputTestStreamRef.current) {
      buildInputGraph(inputTestStreamRef.current);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inputPanel.channel, inputPanel.monitorInput]);

  useEffect(() => {
    if (inputMonitorGainRef.current) {
      inputMonitorGainRef.current.gain.value = inputPanel.monitorVolume;
    }
  }, [inputPanel.monitorVolume]);

  // Ao entrar em Criar faixa, mostra taxa/latência do aparelho mesmo
  // antes de abrir a entrada (canais só depois de testar/gravar).
  useEffect(() => {
    if (screen === "criar") {
      try {
        readInputInfo(inputTestStreamRef.current ?? undefined);
      } catch {
        /* sem contexto de áudio: o painel avisa */
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen]);

  /* ---------- Base importada para gravar em cima ---------- */
  const stopBaseSource = () => {
    try { baseSourceRef.current?.stop(); } catch { /* já parou */ }
    try { baseSourceRef.current?.disconnect(); } catch { /* já desligado */ }
    try { baseGainRef.current?.disconnect(); } catch { /* já desligado */ }
    baseSourceRef.current = null;
    baseGainRef.current = null;
  };
  const playBaseFrom = (offset: number) => {
    const buffer = baseBufferRef.current;
    if (!buffer || offset >= buffer.duration) return false;
    const ctx = getAudioContext();
    void ctx.resume().catch(() => undefined);
    stopBaseSource();
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.value = baseVolume;
    source.connect(gain);
    gain.connect(ctx.destination);
    source.onended = () => {
      if (baseSourceRef.current === source) {
        baseSourceRef.current = null;
        setBasePreviewOn(false);
      }
    };
    source.start(0, Math.max(0, offset));
    baseSourceRef.current = source;
    baseGainRef.current = gain;
    return true;
  };
  const startBaseForRecording = (takeStart: number) => {
    if (!baseBufferRef.current) return;
    if (baseOffsetRef.current >= baseBufferRef.current.duration) baseOffsetRef.current = 0;
    if (playBaseFrom(baseOffsetRef.current)) {
      baseSegRef.current = {
        takeStart,
        baseStart: baseOffsetRef.current,
        startedAt: getAudioContext().currentTime,
      };
    }
  };
  const pauseBaseForRecording = () => {
    const seg = baseSegRef.current;
    if (seg) {
      const dur = Math.max(0, getAudioContext().currentTime - seg.startedAt);
      if (dur > 0) {
        baseSegmentsRef.current.push({ takeStart: seg.takeStart, baseStart: seg.baseStart, duration: dur });
        baseOffsetRef.current = seg.baseStart + dur;
      }
      baseSegRef.current = null;
    }
    stopBaseSource();
  };
  useEffect(() => {
    if (baseGainRef.current) baseGainRef.current.gain.value = baseVolume;
  }, [baseVolume]);
  const importBaseTrack = async (file: File | null) => {
    if (!file) return;
    try {
      const ctx = getAudioContext();
      const buffer = await ctx.decodeAudioData(await file.arrayBuffer());
      stopBaseSource();
      setBasePreviewOn(false);
      baseBufferRef.current = buffer;
      baseOffsetRef.current = 0;
      baseSegmentsRef.current = [];
      setBaseTrack({ name: file.name.replace(/\.[^.]+$/, ""), duration: buffer.duration });
      showStatus("success", `Base “${file.name}” pronta (${formatTime(buffer.duration)}). Ao gravar, ela toca para você gravar em cima.`);
    } catch {
      showStatus("error", "Não consegui ler esse áudio como base. Tente WAV, MP3, M4A ou OGG.");
    }
  };
  const removeBaseTrack = () => {
    pauseBaseForRecording();
    baseBufferRef.current = null;
    baseOffsetRef.current = 0;
    baseSegmentsRef.current = [];
    setBaseTrack(null);
    setBasePreviewOn(false);
  };
  const toggleBasePreview = () => {
    if (basePreviewOn) {
      stopBaseSource();
      setBasePreviewOn(false);
      return;
    }
    if (playBaseFrom(0)) setBasePreviewOn(true);
  };

  const finishTakeRecording = async (
    blob: Blob,
    mimeType: string,
    seconds: number,
    partial = false
  ) => {
    if (blob.size === 0) {
      showStatus("error", "A gravação ficou vazia; tente de novo mais perto do microfone.");
      return;
    }
    let duration = seconds;
    let finalBlob = blob;
    let finalMime = mimeType;
    const process = takeProcessRef.current;
    try {
      const ctx = getAudioContext();
      const buffer = await ctx.decodeAudioData(await blob.arrayBuffer());
      if (buffer.duration > 0) duration = buffer.duration;
      // Canal da placa + compensação de atraso: recorta só o canal
      // escolhido (ex.: Entrada 2) e anda a gravação para alinhar
      // com o que a pessoa ouviu. Estéreo 1+2 sem compensação fica
      // no formato leve que o aparelho gerou.
      if (
        takeNeedsProcessing(
          process.channel,
          process.compensationMs,
          buffer.numberOfChannels
        )
      ) {
        const all = Array.from(
          { length: buffer.numberOfChannels },
          (_, ch) => buffer.getChannelData(ch)
        );
        const chosen = applyLatencyCompensation(
          selectChannels(all, process.channel),
          buffer.sampleRate,
          process.compensationMs
        );
        finalBlob = new Blob([encodeWav(chosen, buffer.sampleRate)], {
          type: "audio/wav",
        });
        finalMime = "audio/wav";
        duration = chosen[0].length / buffer.sampleRate;
      }
      // Escolha da pessoa: base importada sai JUNTO no arquivo
      // gravado, misturada alinhada; sem marcar, sai só o gravado.
      if (baseInclude && baseBufferRef.current && baseSegmentsRef.current.length > 0) {
        const all = Array.from(
          { length: buffer.numberOfChannels },
          (_, ch) => buffer.getChannelData(ch)
        );
        const chosen = applyLatencyCompensation(
          selectChannels(all, process.channel),
          buffer.sampleRate,
          process.compensationMs
        );
        const base = baseBufferRef.current;
        const baseChannels = Array.from(
          { length: base.numberOfChannels },
          (_, ch) => base.getChannelData(ch)
        );
        const mixed = mixBaseIntoTake(
          chosen, baseChannels, base.sampleRate, buffer.sampleRate,
          baseSegmentsRef.current, baseVolume
        );
        finalBlob = new Blob([encodeWav(mixed, buffer.sampleRate)], { type: "audio/wav" });
        finalMime = "audio/wav";
        duration = mixed[0].length / buffer.sampleRate;
      }
    } catch {
      /* mantém o arquivo e o tempo medido no relógio da gravação */
    }
    const replaceId = replaceTakeIdRef.current;
    replaceTakeIdRef.current = null;
    const existing = replaceId ? takes.find((t) => t.id === replaceId) : undefined;
    const name =
      takeName.trim() ||
      existing?.name ||
      `Gravação ${takes.length + 1}`;
    const take: StoredTake = {
      id: existing?.id ?? newId(),
      name,
      blob: finalBlob,
      duration,
      mimeType: finalMime,
      createdAt: Date.now(),
      monitor: takeMonitorRef.current,
      input: {
        channel: process.channel,
        compensationMs: process.compensationMs,
      },
    };
    let saved = true;
    try {
      await saveTake(take);
    } catch {
      saved = false;
    }
    setTakes((old) => {
      const item = { ...take, url: URL.createObjectURL(finalBlob), saved };
      if (existing) {
        const prev = old.find((t) => t.id === existing.id);
        if (prev) URL.revokeObjectURL(prev.url);
        return old.map((t) => (t.id === existing.id ? item : t));
      }
      return [item, ...old];
    });
    setTakeName("");
    const limitNote = recordLimitHitRef.current
      ? " Parou sozinha no limite de 7 minutos, salvando tudo o que gravou."
      : partial
        ? " A gravação foi interrompida por um erro do aparelho; salvei o que deu até aqui."
        : "";
    showStatus(
      saved ? "success" : "info",
      saved
        ? `${baseInclude && baseTrack ? `“${name}” gravada com a base “${baseTrack.name}” junto (` : `“${name}” gravada limpa, só o áudio gravado (`}${channelSelectionLabel(process.channel)}${process.compensationMs ? `, compensação de ${process.compensationMs} ms` : ""}, ${formatTime(duration)}), e guardada neste aparelho. PAD e clique ficam como complemento, fora do arquivo.${limitNote}`
        : `“${name}” gravada nesta sessão; este aparelho não deixou guardar, baixe ou use no projeto agora.${limitNote}`
    );
    // Gravando em Criar faixa ouvindo as faixas do projeto: ao
    // parar, a reprodução de apoio pausa e a pessoa continua em
    // Criar faixa; a gravação entra no projeto só pelo botão
    // USAR NO PROJETO, onde vira faixa editável (nome, cor etc.).
    const hear = deskRecordRef.current;
    if (hear) {
      deskRecordRef.current = null;
      if (hear.startedPlayback) pauseAudio();
    }
  };

  const startTakeRecording = async (replaceId: string | null = null, onBegin?: () => void): Promise<boolean> => {
    // Trava síncrona antes de qualquer await: toque duplo não abre
    // duas gravações nem dois microfones.
    if (takeStartingRef.current || takeState !== "parado") return false;
    takeStartingRef.current = true;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      takeStartingRef.current = false;
      showStatus(
        "error",
        "Este aparelho/navegador não permite gravar áudio aqui. Tente o Chrome/Android ou Safari/iPhone atualizado, ou importe um arquivo em Novo projeto."
      );
      return false;
    }
    // PAD/clique são monitoração: tocam no fone/alto-falante, mas o
    // gravador recebe SÓ o stream do microfone. Com monitoração
    // ligada, o cancelamento de eco do aparelho ajuda a não captar
    // o alto-falante de volta (fone continua o ideal).
    const monitoring = pad.enabled || metronomePlaying;
    takeMonitorRef.current = {
      pad: pad.enabled ? { ...pad } : null,
      click: metronomePlaying || clickEnabled,
      bpm: originalBpm,
      beatsPerBar,
      subdivision,
    };
    stopInputTest();
    let stream: MediaStream;
    let fellBack = false;
    try {
      const opened = await openInputStream();
      stream = opened.stream;
      fellBack = opened.fellBack;
    } catch {
      takeStartingRef.current = false;
      showStatus(
        "error",
        "Microfone não liberado. Permita o microfone (interno, fone ou interface USB) e tente de novo."
      );
      return false;
    }
    if (fellBack) {
      showStatus(
        "info",
        "A entrada escolhida não está mais disponível; gravando pela entrada padrão do aparelho."
      );
    }
    void refreshInputDevices();
    replaceTakeIdRef.current = replaceId;
    takeStreamRef.current = stream;
    // Taxa/latência reais desta abertura + compensação que vai
    // alinhar a gravação ao usar no projeto.
    const info = readInputInfo(stream);
    takeProcessRef.current = {
      channel: inputPanel.channel,
      compensationMs: totalCompensationMs(inputPanel, info.measuredLatencyMs),
    };
    // Nível por canal + monitoração (escuta de lado, fora do arquivo).
    buildInputGraph(stream);
    const begin = () => {
      const mimeCandidates = [
        "audio/mp4",
        "audio/webm;codecs=opus",
        "audio/webm",
        "audio/ogg;codecs=opus",
      ];
      const mimeType = mimeCandidates.find((m) => {
        try {
          return MediaRecorder.isTypeSupported(m);
        } catch {
          return false;
        }
      });
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);
      takeChunksRef.current = [];
      takeRecorderRef.current = recorder;
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) takeChunksRef.current.push(event.data);
      };
      let finished = false;
      const finish = () => {
        if (finished) return;
        finished = true;
        takeStartingRef.current = false;
        stream.getTracks().forEach((t) => t.stop());
        stopTakeLevel();
        if (takeTimerRef.current !== null) {
          window.clearInterval(takeTimerRef.current);
          takeTimerRef.current = null;
        }
        const seconds =
          takeAccumulatedRef.current +
          (takeStartedAtRef.current
            ? (performance.now() - takeStartedAtRef.current) / 1000
            : 0);
        pauseBaseForRecording();
        setTakeState("parado");
        setTakeSeconds(0);
        const blob = new Blob(takeChunksRef.current, {
          type: recorder.mimeType || mimeType || "audio/webm",
        });
        void finishTakeRecording(
          blob,
          blob.type,
          seconds,
          takeErrorRef.current
        );
        takeErrorRef.current = false;
      };
      recorder.onstop = finish;
      recorder.onerror = () => {
        // Erro do gravador no meio: salva o que já gravou em vez de
        // travar em "gravando" com o microfone aberto.
        takeErrorRef.current = true;
        try {
          if (recorder.state !== "inactive") recorder.stop();
          else finish();
        } catch {
          finish();
        }
      };
      takeAccumulatedRef.current = 0;
      takeStartedAtRef.current = performance.now();
      setTakeSeconds(0);
      recordPeaksRef.current = [];
      recordLevelRef.current = 0;
      recordClipRef.current = false;
      recordBucketPeakRef.current = 0;
      recordBucketAtRef.current = performance.now();
      recordWarnedRef.current = false;
      recordLimitHitRef.current = false;
      takeErrorRef.current = false;
      try {
        recorder.start(250);
      } catch {
        takeErrorRef.current = true;
        finish();
        return;
      }
      setTakeState("gravando");
      takeTimerRef.current = window.setInterval(() => {
        if (!takeStartedAtRef.current) return;
        const elapsed =
          takeAccumulatedRef.current +
          (performance.now() - takeStartedAtRef.current) / 1000;
        setTakeSeconds(Math.min(elapsed, MAX_RECORD_SECONDS));
        // Aviso no último minuto, uma vez.
        if (recordNearLimit(elapsed) && !recordWarnedRef.current) {
          recordWarnedRef.current = true;
          showStatus(
            "info",
            "Último minuto de gravação: o limite é 7 minutos e ela para sozinha salvando o que gravou."
          );
        }
        // Limite de 7 minutos: para sozinho e salva o que gravou.
        if (recordLimitReached(elapsed)) {
          recordLimitHitRef.current = true;
          stopTakeRecording();
        }
      }, 200);
      showStatus(
        "info",
        monitoring
          ? "Gravando só o microfone, limpo — PAD e clique são monitoração e não entram no arquivo. Toque em PAUSAR ou PARAR."
          : "Gravando… toque em PAUSAR ou PARAR quando terminar."
      );
    };
    const countBeats = inputPanel.countInBeats;
    if (countBeats > 0) {
      setTakeState("contagem");
      // Sincronizada com o clique/BPM valendo e o compasso: cada
      // número falado cai num tempo; a gravação só começa depois,
      // no tempo certo, e a contagem não entra no arquivo limpo
      // (o gravador ainda nem ligou).
      const beatMs = 60000 / Math.max(30, currentEffectiveBpm);
      const ctx = getAudioContext();
      void ctx.resume().catch(() => undefined);
      const countWords = ["um", "dois", "três", "quatro", "cinco"];
      countInTimersRef.current.forEach((t) => window.clearTimeout(t));
      countInTimersRef.current = [];
      for (let beat = 1; beat <= countBeats; beat++) {
        countInTimersRef.current.push(
          window.setTimeout(() => {
          setTakeCountBeat(beat);
          speakGuide(countWords[beat - 1], true, {
            announcement: {
              id: `contagem-${beat}`,
              text: String(beat),
              time: 0,
              markerId: null,
              deleted: false,
            },
          });
          try {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = "sine";
            osc.frequency.value = beat === 1 ? 1568 : 1046;
            const now = ctx.currentTime;
            gain.gain.setValueAtTime(0.0001, now);
            gain.gain.linearRampToValueAtTime(0.35, now + 0.004);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now);
            osc.stop(now + 0.09);
          } catch {
            /* contagem visual continua */
          }
          }, (beat - 1) * beatMs)
        );
      }
      countInTimersRef.current.push(
        window.setTimeout(() => {
          countInTimersRef.current = [];
          setTakeCountBeat(0);
          onBegin?.();
          begin();
        }, countBeats * beatMs)
      );
    } else {
      onBegin?.();
      begin();
    }
    return true;
  };

  const pauseTakeRecording = () => {
    const recorder = takeRecorderRef.current;
    if (!recorder) return;
    try {
      if (takeState === "gravando" && recorder.state === "recording") {
        recorder.pause();
        takeAccumulatedRef.current +=
          (performance.now() - takeStartedAtRef.current) / 1000;
        takeStartedAtRef.current = 0;
        setTakeSeconds(takeAccumulatedRef.current);
        pauseBaseForRecording();
        setTakeState("pausado");
      } else if (takeState === "pausado" && recorder.state === "paused") {
        recorder.resume();
        takeStartedAtRef.current = performance.now();
        startBaseForRecording(takeAccumulatedRef.current);
        setTakeState("gravando");
      }
    } catch {
      showStatus("error", "Não consegui pausar/continuar a gravação neste aparelho.");
    }
  };

  const stopTakeRecording = () => {
    // Durante a contagem, PARAR cancela: nenhum timer dispara depois
    // e o microfone fecha sem gravar nada.
    if (takeState === "contagem") {
      countInTimersRef.current.forEach((t) => window.clearTimeout(t));
      countInTimersRef.current = [];
      takeStreamRef.current?.getTracks().forEach((t) => t.stop());
      takeStreamRef.current = null;
      stopTakeLevel();
      deskRecordRef.current = null;
      pauseBaseForRecording();
      takeStartingRef.current = false;
      setTakeCountBeat(0);
      setTakeState("parado");
      showStatus("info", "Contagem cancelada. Nada foi gravado.");
      return;
    }
    const recorder = takeRecorderRef.current;
    if (!recorder || recorder.state === "inactive") return;
    try {
      recorder.stop();
    } catch {
      // Stop seguro: se o aparelho recusar, o onerror/onstop não vem;
      // fecha o microfone e volta ao parado sem travar a tela.
      takeStreamRef.current?.getTracks().forEach((t) => t.stop());
      stopTakeLevel();
      if (takeTimerRef.current !== null) {
        window.clearInterval(takeTimerRef.current);
        takeTimerRef.current = null;
      }
      takeStartingRef.current = false;
      setTakeState("parado");
      setTakeSeconds(0);
      showStatus("error", "Não consegui parar a gravação normalmente; o microfone foi fechado.");
    }
  };

  /* Gravar é em Criar faixa (não na mesa/Novo projeto): linha de
     picos, limite de 7 min, contagem falada e até 5 gravações.
     Ouvindo as faixas do projeto ou individual; arquivo limpo só
     do microfone/placa. Ao parar fica em Criar faixa e entra no
     projeto pelo botão USAR NO PROJETO. */
  const startCreateRecording = async (replaceId: string | null = null) => {
    if (takeStartingRef.current || takeState !== "parado") return;
    if (!replaceId && takes.length >= MAX_RECORDED_TRACKS) {
      showStatus(
        "error",
        `Você já tem ${MAX_RECORDED_TRACKS} gravações (gravações ${takes.length} de ${MAX_RECORDED_TRACKS}). Apague uma gravação para gravar outra — nada foi apagado.`
      );
      return;
    }
    if (!deskRecordHear && playingRef.current) pauseAudio();
    const startPosition = displayPositionRef.current;
    const startedPlayback =
      deskRecordHear && tracks.length > 0 && !playingRef.current;
    deskRecordRef.current = {
      startPosition: startedPlayback && startPosition >= duration ? 0 : startPosition,
      startedPlayback,
    };
    stopBaseSource();
    setBasePreviewOn(false);
    baseOffsetRef.current = 0;
    baseSegmentsRef.current = [];
    baseSegRef.current = null;
    const started = await startTakeRecording(replaceId, () => {
      // As faixas e a base só entram junto com a gravação, depois
      // da contagem falada, para cair alinhadas.
      startBaseForRecording(0);
      if (startedPlayback) {
        void playAudio(startPosition >= duration ? 0 : undefined);
      }
    });
    // Não conseguiu abrir o microfone: desfaz o estado da mesa.
    if (!started) {
      deskRecordRef.current = null;
      if (startedPlayback) pauseAudio();
    }
  };

  const persistTakeName = (take: TakeItem, name: string) => {
    if (!take.saved) return;
    void saveTake({
      id: take.id,
      name,
      blob: take.blob,
      duration: take.duration,
      mimeType: take.mimeType,
      createdAt: take.createdAt,
      monitor: take.monitor ?? null,
      input: take.input ?? null,
    }).catch(() => undefined);
  };
  const renameTake = (take: TakeItem, name: string) => {
    setTakes((old) => old.map((t) => (t.id === take.id ? { ...t, name } : t)));
    // Debounce: digitar não grava o blob inteiro no IndexedDB a cada
    // tecla; salva 600 ms depois de parar (ou ao sair do campo).
    const timers = renameTakeTimersRef.current;
    const previous = timers.get(take.id);
    if (previous !== undefined) window.clearTimeout(previous);
    timers.set(
      take.id,
      window.setTimeout(() => {
        timers.delete(take.id);
        persistTakeName(take, name);
      }, 600)
    );
  };
  const flushRenameTake = (take: TakeItem, name: string) => {
    const timers = renameTakeTimersRef.current;
    const previous = timers.get(take.id);
    if (previous !== undefined) {
      window.clearTimeout(previous);
      timers.delete(take.id);
      persistTakeName(take, name);
    }
  };

  const eraseTake = (take: TakeItem) => {
    const timers = renameTakeTimersRef.current;
    const previous = timers.get(take.id);
    if (previous !== undefined) {
      window.clearTimeout(previous);
      timers.delete(take.id);
    }
    URL.revokeObjectURL(take.url);
    setTakes((old) => old.filter((t) => t.id !== take.id));
    void deleteTake(take.id).catch(() => undefined);
    showStatus("info", `Gravação “${take.name}” apagada deste aparelho.`);
  };

  const downloadTake = async (take: TakeItem) => {
    const safeName = take.name.trim().replace(/[\\/:*?"<>|]+/g, "-") || "gravacao";
    let blob = take.blob;
    let fileName = `${safeName}.${take.mimeType.includes("mp4") ? "m4a" : take.mimeType.includes("ogg") ? "ogg" : "webm"}`;
    try {
      const ctx = getAudioContext();
      const buffer = await ctx.decodeAudioData(await take.blob.arrayBuffer());
      const channels = Array.from({ length: buffer.numberOfChannels }, (_, ch) =>
        buffer.getChannelData(ch)
      );
      blob = new Blob([encodeWav(channels, buffer.sampleRate)], {
        type: "audio/wav",
      });
      fileName = `${safeName}.wav`;
    } catch {
      /* baixa no formato que o aparelho gerou */
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
    showStatus("success", `Baixando “${fileName}” para o aparelho.`);
  };

  const addTakeToProject = async (take: TakeItem) => {
    const recordedCount =
      tracksRefEarly.current.filter(isRecordedTrack).length;
    if (recordedCount >= MAX_RECORDED_TRACKS) {
      showStatus(
        "error",
        `Você já tem ${MAX_RECORDED_TRACKS} faixas gravadas neste projeto (gravações ${recordedCount} de ${MAX_RECORDED_TRACKS}). Apague uma gravação da mesa para colocar outra — a gravação continua guardada em Criar faixa.`
      );
      return;
    }
    const ext = take.mimeType.includes("wav")
      ? "wav"
      : take.mimeType.includes("mp4")
        ? "m4a"
        : take.mimeType.includes("ogg")
          ? "ogg"
          : "webm";
    const file = new File([take.blob], `${take.name.trim() || "Gravação"}.${ext}`, {
      type: take.mimeType || "audio/webm",
    });
    setActiveTab("mixer");
    setScreen("mesa");
    await importFiles([file]);
    setTracks((old) =>
      old.map((t) =>
        t.name === (take.name.trim() || "Gravação")
          ? { ...t, recorded: true }
          : t
      )
    );
    // Complemento: PAD e clique voltam como canais próprios do
    // projeto (não misturados na faixa gravada), no tom/BPM da
    // gravação e alinhados desde o início.
    const monitor = take.monitor;
    if (monitor?.pad) {
      setPad({ ...sanitizePadSettings(monitor.pad), enabled: true, mute: false });
    }
    if (monitor?.click) {
      setClickEnabled(true);
      setOriginalBpmInput(String(monitor.bpm));
      setBeatsPerBar(monitor.beatsPerBar);
      setSubdivision(monitor.subdivision);
    }
    if (monitor?.pad || monitor?.click) {
      showStatus(
        "success",
        "Faixa limpa no projeto, com PAD e clique como complemento em canais separados — nada deles está misturado na gravação."
      );
    }
  };

  /* iPad/iOS: a fala só é liberada depois de um toque da pessoa.
     Se a voz guia já veio ligada de outra sessão, o primeiro toque
     em qualquer lugar libera a fala (utterance muda, volume 0),
     para o anúncio durante a música não nascer bloqueado. */
  const guideSpeechPrimed = useRef(false);
  useEffect(() => {
    const prime = () => {
      if (guideSpeechPrimed.current) return;
      if (!voiceGuideRef.current.enabled) return;
      if (!("speechSynthesis" in window)) return;
      guideSpeechPrimed.current = true;
      try {
        const unlock = new SpeechSynthesisUtterance(" ");
        unlock.volume = 0;
        unlock.lang = "pt-BR";
        window.speechSynthesis.speak(unlock);
      } catch {
        /* sem fala neste aparelho: o aviso aparece ao anunciar */
      }
    };
    window.addEventListener("pointerdown", prime);
    return () => window.removeEventListener("pointerdown", prime);
  }, []);

  const toggleVoiceGuide = (enabled: boolean) => {
    setVoiceGuide((old) => ({ ...old, enabled }));
    lastAnnouncedSectionId.current = null;
    if (enabled) {
      // Exemplo na hora, para a pessoa confirmar que a voz funciona.
      speakGuide("Voz guia ligada. Exemplo: refrão.", true);
    } else if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  };

  // Anúncios resolvidos da faixa VOZ GUIA (partes + edições + cópias).
  const announcements = useMemo(
    () =>
      resolveAnnouncements(
        sortedMarkers,
        announcementOverrides,
        customAnnouncements
      ),
    [sortedMarkers, announcementOverrides, customAnnouncements]
  );
  const announcementsRef = useRef<Announcement[]>([]);
  announcementsRef.current = announcements;

  // Anúncio durante a reprodução (opção separada, desligada por padrão):
  // fala ao cruzar o bloco do anúncio nas pistas. Voltar a
  // posição (seek ou volta de repetição) rearma os anúncios à frente,
  // como uma faixa guia de verdade tocando de novo na passagem.
  useEffect(() => {
    if (!playing) {
      prevAnnouncePosition.current = null;
      return;
    }
    if (!voiceGuide.enabled || !voiceGuide.announceDuringPlayback) return;
    const prev = prevAnnouncePosition.current ?? position - 0.35;
    if (position < prev - 0.5) {
      for (const id of Array.from(spokenAnnouncementIds.current)) {
        const ann = announcementsRef.current.find((a) => a.id === id);
        if (ann && ann.time > position) spokenAnnouncementIds.current.delete(id);
      }
    } else {
      for (const ann of announcementsRef.current) {
        if (ann.deleted) continue;
        if (
          ann.time > prev &&
          ann.time <= position &&
          !spokenAnnouncementIds.current.has(ann.id)
        ) {
          spokenAnnouncementIds.current.add(ann.id);
          speakGuide(ann.text, false, { announcement: ann });
        }
      }
    }
    prevAnnouncePosition.current = position;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, position, voiceGuide]);
  const repeatConfigKey = () =>
    JSON.stringify({
      e: repeatEnabled,
      s: repeatSelectedOnly,
      blocos: orderedBlocks.map((b) => [
        b.id,
        b.region.start,
        b.region.end,
        b.totalPasses === Infinity ? "infinite" : b.totalPasses,
        b.patternLength,
        b.passes.slice(0, b.patternLength),
      ]),
      f: repeatFinish,
      ids: tracks.filter((t) => t.repeat).map((t) => t.id).sort(),
      bpmOriginal: originalBpm,
      // Só o que está VALENDO entra na chave: mexer nos valores preparados
      // com o quadrado desmarcado não reinicia nem altera o som.
      bpmEfetivo: currentEffectiveBpm,
      tomEfetivo: effectiveSemitones,
      compasso: beatsPerBar,
      subdivisao: subdivision,
      clique: clickEnabled,
      deslocamento: offsetSeconds,
    });

  // Só repetições: mudar BPM/tom/clique no tempo real não reinicia a
  // reprodução — é parâmetro ao vivo; só a programação nova reinicia.
  const repeatOnlyKey = () =>
    JSON.stringify({
      e: repeatEnabled,
      s: repeatSelectedOnly,
      blocos: orderedBlocks.map((b) => [
        b.id,
        b.region.start,
        b.region.end,
        b.totalPasses === Infinity ? "infinite" : b.totalPasses,
        b.patternLength,
        b.passes.slice(0, b.patternLength),
      ]),
      f: repeatFinish,
      ids: tracks.filter((t) => t.repeat).map((t) => t.id).sort(),
    });

  const getAudioContext = (): AudioContext => {
    if (!audioContext.current) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      const context = new AC();
      // Canais de saída que o aparelho/interface aceita de verdade:
      // sem interface multicanal são 2 (L/R já resolvem click de um
      // lado e música do outro); com interface, aparecem os extras.
      const detected = Math.max(
        2,
        Math.min(MAX_OUTPUT_CHANNELS, context.destination.maxChannelCount || 2)
      );
      maxOutputChannelsRef.current = detected;
      setMaxOutputChannels(detected);
      const master = context.createGain();
      configureMasterChannels(context, master, detected);
      master.gain.value = volumeMaster;
      const analyser = context.createAnalyser();
      analyser.fftSize = 512;
      // Analyser fora da série: master vai direto ao destino e o
      // medidor escuta de lado (com ganho 0 para ser processado).
      // Assim nenhum nó de medição pode derrubar um canal do som.
      const analyserSink = context.createGain();
      analyserSink.gain.value = 0;
      // EQ + compressor do Master depois do fader, antes da saída;
      // o medidor escuta depois do FX (o que realmente sai).
      const masterFxChain = createFxChain(context, masterFxRef.current);
      master.connect(masterFxChain.input);
      masterFxChain.output.connect(context.destination);
      masterFxChain.output.connect(analyser);
      analyser.connect(analyserSink);
      analyserSink.connect(context.destination);
      masterFxChainRef.current = masterFxChain;
      audioContext.current = context;
      masterGainRef.current = master;
      masterAnalyserRef.current = analyser;
    }
    return audioContext.current;
  };

  /* ---------- BPM/tom em tempo real (AudioWorklet) ----------
     A mudança entra em fração de segundo: cada faixa toca pelo motor
     WSOLA em fluxo (lib/realtimeStretch) e mexer no fader/quadrado só
     atualiza os parâmetros dos nós que já estão tocando. Sem
     AudioWorklet no aparelho, cai para o cálculo prévio existente. */
  const ensureRealtime = (context: AudioContext): Promise<boolean> => {
    if (realtimeModeRef.current === "ready") return Promise.resolve(true);
    if (realtimeModeRef.current === "fallback") return Promise.resolve(false);
    if (!realtimeModule.current) {
      realtimeModule.current = (async () => {
        try {
          if (!context.audioWorklet) throw new Error("sem AudioWorklet");
          const url = URL.createObjectURL(
            new Blob([realtimeWorkletSource()], { type: "text/javascript" })
          );
          try {
            await context.audioWorklet.addModule(url);
          } finally {
            URL.revokeObjectURL(url);
          }
          setRealtimeMode("ready");
          return true;
        } catch {
          setRealtimeMode("fallback");
          return false;
        }
      })();
    }
    return realtimeModule.current;
  };

  /** Nó de tempo real da faixa, com os dados enviados uma única vez. */
  const realtimeNodeFor = (
    context: AudioContext,
    trackId: string,
    buffer: AudioBuffer
  ): AudioWorkletNode => {
    const cached = realtimeNodes.current.get(trackId);
    if (cached && cached.buffer === buffer) return cached.node;
    if (cached) {
      try {
        cached.node.port.postMessage({ type: "stop" });
        cached.node.disconnect();
      } catch {
        /* já desconectado */
      }
    }
    const node = new AudioWorkletNode(context, REALTIME_PROCESSOR_NAME, {
      numberOfInputs: 0,
      numberOfOutputs: 1,
      outputChannelCount: [2],
    });
    node.port.onmessage = (event: MessageEvent) => {
      const data = event.data as { type?: string; message?: string };
      if (data.type === "error") {
        setRealtimeMode("fallback");
        showStatus(
          "error",
          `Tempo real falhou neste aparelho (${data.message ?? "erro"}). Voltei para o cálculo prévio, sem acoplar BPM e tom.`
        );
      }
    };
    // Cópia do motor em Int16: metade da memória do Float32, erro de
    // quantização ~-96 dB (resolução do próprio WAV de 16 bits).
    const copies = Array.from(
      { length: buffer.numberOfChannels },
      (_, ch) => floatToInt16(buffer.getChannelData(ch))
    );
    const transfer = copies.map((c) => c.buffer);
    node.port.postMessage(
      { type: "data", channels: transfer, sampleRate: buffer.sampleRate },
      transfer
    );
    realtimeNodes.current.set(trackId, { buffer, node });
    return node;
  };

  /** Descarta nós de faixas que saíram (troca de música/projeto). */
  const pruneRealtimeNodes = () => {
    const liveBuffers = new Set(buffers.current.values());
    realtimeNodes.current.forEach((entry, trackId) => {
      if (!liveBuffers.has(entry.buffer)) {
        try {
          entry.node.port.postMessage({ type: "stop" });
          entry.node.disconnect();
        } catch {
          /* já desconectado */
        }
        realtimeNodes.current.delete(trackId);
      }
    });
  };

  useEffect(() => {
    void refreshStoredProjects();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (masterGainRef.current && audioContext.current) {
      masterGainRef.current.gain.setTargetAtTime(
        volumeMaster,
        audioContext.current.currentTime,
        0.02
      );
    }
  }, [volumeMaster]);

  // Master/destino com os canais que as rotas pedem (2 no caso
  // comum; mais só quando uma rota usa canal extra que o aparelho
  // tem). Em 2 canais fica "speakers" (fone estéreo, alto-falante
  // soma L+R); acima disso, "discrete" para não misturar as saídas.
  function configureMasterChannels(
    context: AudioContext,
    master: GainNode,
    maxChannels: number
  ) {
    const highest = Math.max(
      1,
      ...Object.values(outputRoutesRef.current).map(routeHighestChannel)
    );
    const needed = Math.max(2, Math.min(maxChannels, highest + 1));
    try {
      master.channelCount = needed;
      master.channelCountMode = "explicit";
      master.channelInterpretation = needed > 2 ? "discrete" : "speakers";
      context.destination.channelCount = needed;
      context.destination.channelInterpretation =
        needed > 2 ? "discrete" : "speakers";
    } catch {
      /* aparelho recusou: segue no padrão dele */
    }
  }

  const applyOutputRoutes = (next: Record<string, OutputRoute>) => {
    outputRoutesRef.current = next;
    setOutputRoutes(next);
    try {
      localStorage.setItem("multimusic-output-routes", JSON.stringify(next));
    } catch {
      /* sem armazenamento: rotas valem nesta sessão */
    }
    const context = audioContext.current;
    if (context && masterGainRef.current) {
      configureMasterChannels(
        context,
        masterGainRef.current,
        maxOutputChannelsRef.current
      );
    }
  };

  const setOutputRoute = (key: string, route: OutputRoute) => {
    const next = { ...outputRoutesRef.current };
    if (route === "principal") delete next[key];
    else next[key] = route;
    applyOutputRoutes(next);
  };

  // Volume/pan/mute/solo ao vivo: todas as faixas têm fonte criada e o
  // mute/solo é aplicado no gain, então mudar durante o play funciona.
  useEffect(() => {
    const context = audioContext.current;
    if (!context) return;
    const hasSolo =
      tracks.some((t) => t.solo && !t.mute) ||
      (voiceGuide.enabled && voiceGuide.solo && !voiceGuide.mute);
    tracks.forEach((track) => {
      const current = nodes.current.get(track.id);
      if (!current) return;
      const audible = !track.mute && (!hasSolo || track.solo);
      current.gain.gain.setTargetAtTime(
        audible ? track.volume : 0,
        context.currentTime,
        0.02
      );
      current.fx.setFx(fxForTrack(track), context.currentTime);
      current.pan.setPan(track.pan, context.currentTime);
      current.output.setRoute(
        routeForTrack(track),
        maxOutputChannelsRef.current,
        context.currentTime
      );
    });
    if (masterGainRef.current) {
      configureMasterChannels(
        context,
        masterGainRef.current,
        maxOutputChannelsRef.current
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tracks, voiceGuide, outputRoutes, fxByTrack]);

  // PAD que acompanha o tom: sintetizado no aparelho, canal próprio,
  // fade suave de entrada/saída, funciona com a música parada (fundo
  // entre músicas) e tocando. O tom segue o detectado (ou o manual) e
  // desliza junto quando o quadrado de tom muda o resultante.
  const songBaseRoot =
    manualSongKey?.root ?? detectedKey?.root ?? pad.manualRoot ?? 9;
  const songBaseMode =
    manualSongKey?.mode ?? detectedKey?.mode ?? pad.manualMode ?? "maior";
  const songBaseLabel = keyLabelPtEn(songBaseRoot, songBaseMode);
  const songTargetRoot = targetRoot(songBaseRoot, semitones);
  const songTargetLabel = keyLabelPtEn(songTargetRoot, songBaseMode);
  // Pad solto (tom livre): a pessoa escolhe qualquer tom, independente
  // da música (música em Dm, pad em F) — nem o quadrado de tom mexe.
  // Acompanhando (padrão): segue o tom da música e desliza com o
  // quadrado de tom.
  const padBaseRoot = pad.freeKey
    ? pad.manualRoot ?? songBaseRoot
    : songBaseRoot;
  const padMode = pad.freeKey
    ? pad.manualMode ?? songBaseMode
    : songBaseMode;
  const padRootPc = pad.freeKey
    ? padBaseRoot
    : padBaseRoot + effectiveSemitones;
  const padKeyLabel = keyName(padRootPc, padMode);
  const inputDetectedChannels = inputInfo?.channels ?? 2;
  const inputSelectedIndices = channelIndices(
    inputPanel.channel,
    inputDetectedChannels
  );
  const inputCompensationMs = totalCompensationMs(
    inputPanel,
    inputInfo?.measuredLatencyMs ?? null
  );
  useEffect(() => {
    try {
      localStorage.setItem("multimusic-pad-fx", JSON.stringify(padFx));
    } catch {
      /* sem armazenamento: EQ do PAD vale nesta sessão */
    }
    const context = audioContext.current;
    if (context && padNodes.current) {
      padNodes.current.fx.setFx(padFx, context.currentTime);
    }
  }, [padFx]);
  useEffect(() => {
    if (!pad.enabled) {
      const nodes = padNodes.current;
      if (nodes && audioContext.current) {
        const now = audioContext.current.currentTime;
        nodes.graph.envelope.gain.cancelScheduledValues(now);
        nodes.graph.envelope.gain.setTargetAtTime(0, now, 0.35);
        nodes.graph.stop(now + 1.6);
        padNodes.current = null;
      }
      return;
    }
    const context = getAudioContext();
    void context.resume().catch(() => undefined);
    const now = context.currentTime;
    if (padStopTimer.current !== null) {
      window.clearTimeout(padStopTimer.current);
      padStopTimer.current = null;
    }
    let nodes = padNodes.current;
    if (!nodes || nodes.mode !== padMode || nodes.padType !== pad.padType) {
      // Troca maior/menor: fade out do acorde velho, entra o novo.
      if (nodes) {
        nodes.graph.envelope.gain.cancelScheduledValues(now);
        nodes.graph.envelope.gain.setTargetAtTime(0, now, 0.3);
        nodes.graph.stop(now + 1.4);
      }
      const channelGain = context.createGain();
      const fx = createFxChain(context, padFxRef.current);
      const analyser = context.createAnalyser();
      analyser.fftSize = 512;
      const pan = createPanChain(context, pad.pan, 2);
      const output = createOutputRouter(
        context,
        outputRoutesRef.current[PAD_ROUTE_KEY] ?? "principal",
        maxOutputChannelsRef.current
      );
      channelGain.connect(fx.input);
      fx.output.connect(pan.input);
      fx.output.connect(analyser);
      pan.output.connect(output.input);
      output.output.connect(masterGainRef.current ?? context.destination);
      const graph = buildPadGraph(context, padRootPc, padMode, channelGain, pad.padType);
      nodes = { graph, fx, analyser, channelGain, pan, output, mode: padMode, padType: pad.padType };
      padNodes.current = nodes;
    }
    // Tom resultante mudou (ex.: Lá -> Sol): frequências deslizam
    // juntas em ~0,8 s, sem clique nem reiniciar o pad.
    nodes.graph.voices.forEach(({ osc, semitones }) => {
      const target = padVoiceFrequency(padRootPc, semitones);
      osc.frequency.cancelScheduledValues(now);
      osc.frequency.setTargetAtTime(target, now, 0.25);
    });
    nodes.graph.envelope.gain.cancelScheduledValues(now);
    nodes.graph.envelope.gain.setTargetAtTime(0.55, now, padAttackTau(pad.padType));
    nodes.channelGain.gain.setTargetAtTime(
      pad.mute ? 0 : pad.volume,
      now,
      0.03
    );
    nodes.pan.setPan(pad.pan, now);
    nodes.output.setRoute(
      outputRoutes[PAD_ROUTE_KEY] ?? "principal",
      maxOutputChannelsRef.current,
      now
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pad, detectedKey, effectiveSemitones, outputRoutes]);

  const togglePad = () => {
    const next = !pad.enabled;
    setPad((old) => ({ ...old, enabled: next }));
    if (next && !pad.freeKey && !detectedKey && !manualSongKey) {
      showStatus(
        "info",
        "PAD ligado em Lá maior (ainda sem tom detectado). Escolha o tom do pad na engrenagem › SAÍDAS, ou importe as faixas para detectar."
      );
    } else {
      showStatus(
        "info",
        next
          ? pad.freeKey
            ? `PAD ligado em ${padKeyLabel} (tom livre, solto da música).`
            : `PAD ligado em ${padKeyLabel}, acompanhando o tom da música.`
          : "PAD desligado."
      );
    }
  };

  const scheduleClick = (
    context: AudioContext,
    when: number,
    accent: boolean,
    isSubdivision: boolean
  ) => {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = "sine";
    oscillator.frequency.value = accent ? 1568 : isSubdivision ? 784 : 1046;
    const volume =
      clickVolumeRef.current * (accent ? 0.9 : isSubdivision ? 0.3 : 0.6);
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(Math.max(0.0002, volume), when + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.055);
    oscillator.connect(gain);
    gain.connect(context.destination);
    clickOscillators.current.add(oscillator);
    oscillator.onended = () => {
      clickOscillators.current.delete(oscillator);
      try {
        gain.disconnect();
      } catch {
        /* ja desconectado */
      }
    };
    oscillator.start(when);
    oscillator.stop(when + 0.07);
  };

  const stopClickScheduler = () => {
    if (clickTimer.current !== null) {
      window.clearInterval(clickTimer.current);
      clickTimer.current = null;
    }
    clickOscillators.current.forEach((oscillator) => {
      try {
        oscillator.stop();
      } catch {
        /* clique ja terminou */
      }
      try {
        oscillator.disconnect();
      } catch {
        /* ja desconectado */
      }
    });
    clickOscillators.current.clear();
    clickScheduledUntil.current = -Infinity;
  };

  // Agenda cliques com lookahead a partir da posicao musical, ja
  // considerando taxa de reproducao e repeticao A/B (sem duplicar).
  const startClickScheduler = (context: AudioContext, pb: Playback) => {
    stopClickScheduler();
    if (!pb.clickEnabled) return;
    clickScheduledUntil.current = -0.01;
    const tick = () => {
      if (playback.current !== pb) return;
      const elapsedMusical = (context.currentTime - pb.ctxStart) * pb.rate;
      const horizon = elapsedMusical + 0.18 * pb.rate;
      if (Number.isFinite(pb.wall) && clickScheduledUntil.current >= pb.wall) return;
      const events = clickEventsInWindow({
        startAt: pb.startAt,
        longest: pb.longest,
        loop: null,
        programSegments: pb.plan ? pb.plan.program.segments : null,
        originalBpm: pb.originalBpm,
        beatsPerBar: pb.beatsPerBar,
        subdivision: pb.subdivision,
        offsetSeconds: pb.offsetSeconds,
        fromElapsed: clickScheduledUntil.current,
        toElapsed: Number.isFinite(pb.wall) ? Math.min(horizon, pb.wall) : horizon,
      });
      events.forEach((event) => {
        const when = pb.ctxStart + event.elapsedMusical / pb.rate;
        if (when < context.currentTime - 0.03) return;
        scheduleClick(
          context,
          Math.max(when, context.currentTime + 0.01),
          event.accent,
          event.subdivision
        );
      });
      clickScheduledUntil.current = horizon;
    };
    tick();
    clickTimer.current = window.setInterval(tick, 40);
  };

  const stopMetronome = (announce = false) => {
    if (metronomeTimer.current !== null) {
      window.clearInterval(metronomeTimer.current);
      metronomeTimer.current = null;
    }
    metronomeState.current = null;
    // Cancela cliques ja agendados (lookahead) para nao soar apos parar.
    clickOscillators.current.forEach((oscillator) => {
      try {
        oscillator.stop();
      } catch {
        /* clique ja terminou */
      }
    });
    clickOscillators.current.clear();
    metronomePlayingRef.current = false;
    setMetronomePlaying(false);
    setMetronomeBeat(1);
    setMetronomeBar(1);
    if (announce) showStatus("info", "Metrônomo parado.");
  };

  const startMetronome = async () => {
    if (playing) {
      showStatus(
        "info",
        "As faixas estão tocando: use o clique sincronizado junto com elas, ou pause para usar o metrônomo sozinho."
      );
      return;
    }
    const context = getAudioContext();
    try {
      await context.resume();
    } catch {
      showStatus("error", "O navegador bloqueou o áudio. Toque em INICIAR METRÔNOMO novamente.");
      return;
    }
    stopMetronome();
    const bpm = originalBpm;
    const beats = beatsPerBar;
    const sub = subdivision;
    const startCtxTime = context.currentTime + 0.06;
    metronomeState.current = {
      startCtxTime,
      nextClickCtxTime: startCtxTime,
      nextGridIndex: 0,
      bpm,
      beatsPerBar: beats,
      subdivision: sub,
    };
    metronomePlayingRef.current = true;
    setMetronomePlaying(true);
    setMetronomeBeat(1);
    setMetronomeBar(1);
    const gridSeconds = 60 / bpm / sub;
    const tick = () => {
      const state = metronomeState.current;
      if (!state) return;
      while (state.nextClickCtxTime < context.currentTime + 0.15) {
        const gridIndex = state.nextGridIndex;
        scheduleClick(
          context,
          Math.max(state.nextClickCtxTime, context.currentTime + 0.01),
          gridIndex % (sub * beats) === 0,
          gridIndex % sub !== 0
        );
        state.nextGridIndex += 1;
        state.nextClickCtxTime += gridSeconds;
      }
      const elapsed = Math.max(0, context.currentTime - state.startCtxTime);
      const totalBeats = Math.floor(elapsed / (60 / bpm));
      setMetronomeBeat((totalBeats % beats) + 1);
      setMetronomeBar(Math.floor(totalBeats / beats) + 1);
    };
    tick();
    metronomeTimer.current = window.setInterval(tick, 40);
    showStatus("info", `Metrônomo tocando a ${bpm} BPM em ${beats}/4.`);
  };

  const stopPlanScheduler = () => {
    if (planTimer.current !== null) {
      window.clearInterval(planTimer.current);
      planTimer.current = null;
    }
    planSchedule.current = null;
    currentPassKey.current = "";
    setCurrentPass(null);
  };

  const stopSources = () => {
    stopClickScheduler();
    stopPlanScheduler();
    sourcesByTrack.current.forEach((sources) => {
      sources.forEach((source) => {
        try {
          source.stop();
        } catch {
          /* fonte já encerrada */
        }
        try {
          source.disconnect();
        } catch {
          /* já desconectada */
        }
      });
    });
    sourcesByTrack.current.clear();
    activeRealtimeNodes.current.forEach((_stretch, node) => {
      try {
        node.port.postMessage({ type: "stop" });
        node.disconnect();
      } catch {
        /* já desconectado */
      }
    });
    activeRealtimeNodes.current.clear();
    nodes.current.forEach((n) => {
      try {
        n.planGain.disconnect();
        n.gain.disconnect();
        n.fx.input.disconnect();
        n.fx.output.disconnect();
        n.pan.disconnect();
        n.output.input.disconnect();
        n.output.output.disconnect();
        n.analyser.disconnect();
      } catch {
        /* já desconectados */
      }
    });
    nodes.current.clear();
    playback.current = null;
    setMasterMeter(0);
    setTrackMeters({});
  };

  useEffect(() => {
    const sourcesMap = sourcesByTrack.current;
    const contextRef = audioContext;
    const clickTimerRef = clickTimer;
    const metronomeTimerRef = metronomeTimer;
    const oscillators = clickOscillators.current;
    return () => {
      if (clickTimerRef.current !== null) window.clearInterval(clickTimerRef.current);
      if (metronomeTimerRef.current !== null)
        window.clearInterval(metronomeTimerRef.current);
      oscillators.forEach((oscillator) => {
        try {
          oscillator.stop();
        } catch {
          /* ignorar */
        }
      });
      sourcesMap.forEach((sources) =>
        sources.forEach((s) => {
          try {
            s.stop();
          } catch {
            /* ignorar */
          }
        })
      );
      contextRef.current?.close().catch(() => undefined);
    };
  }, []);

  /**
   * Agenda os ganhos do plano nos limites de cada passagem, com rampa
   * curta (±20ms) para trocar de faixas sem clique/estalo. É uma camada
   * sobre mute/solo/volume: fora da área (antes/depois) o ganho volta a
   * 1 e as escolhas do usuário ficam intactas. Lookahead de ~2,5s para
   * funcionar também no infinito.
   */
  const planGainValue = (
    plan: PlaybackPlan,
    trackId: string,
    phase: ProgramPhase | null
  ): number => {
    if (!phase) return 1;
    if (!plan.applies[trackId]?.[phase.blockIndex]) return 1;
    const block = plan.program.executedBlocks[phase.blockIndex];
    if (!block) return 1;
    return isTrackInPass(
      block.passes[phase.patternIndex] ?? null,
      plan.trackKeys[trackId] ?? ""
    )
      ? 1
      : 0;
  };

  const startPlanScheduler = (context: AudioContext, pb: Playback) => {
    stopPlanScheduler();
    const plan = pb.plan;
    if (!plan) return;
    // Transições de ganho: início de cada trecho da programação (entrar
    // num bloco, trocar de passagem, sair do bloco) e, no bloco
    // infinito, cada novo ciclo gerado sob demanda com lookahead.
    type Transition = { elapsed: number; to: ProgramPhase | null };
    const finite: Transition[] = [];
    plan.program.segments.forEach((seg) => {
      if (seg.elapsedStart <= 0) return;
      finite.push({
        elapsed: seg.elapsedStart,
        to:
          seg.blockIndex === null || seg.pass === null
            ? null
            : {
                blockIndex: seg.blockIndex,
                pass: seg.pass,
                patternIndex: seg.patternIndex,
              },
      });
    });
    const infiniteSeg = plan.program.segments.find((seg) => seg.infinite);
    let nextFinite = 0;
    let nextCycle = 1; // ciclo 0 do infinito já é a transição do trecho
    let currentPhase: ProgramPhase | null = programPhaseAtElapsed(
      plan.program,
      0
    );
    planSchedule.current = { pb, nextTransition: 0 };
    const tick = () => {
      const schedule = planSchedule.current;
      if (!schedule || schedule.pb !== pb || playback.current !== pb) return;
      const elapsedMusical = (context.currentTime - pb.ctxStart) * pb.rate;
      const horizon = elapsedMusical + 2.5 * pb.rate;
      for (;;) {
        let transition: Transition | null = null;
        if (nextFinite < finite.length && finite[nextFinite].elapsed <= horizon) {
          transition = finite[nextFinite];
          nextFinite += 1;
        } else if (infiniteSeg && infiniteSeg.blockIndex !== null) {
          const length = infiniteSeg.musicalEnd - infiniteSeg.musicalStart;
          const elapsed = infiniteSeg.elapsedStart + nextCycle * length;
          if (elapsed > horizon) break;
          const pass = (infiniteSeg.pass ?? 2) + nextCycle;
          const block = plan.program.executedBlocks[infiniteSeg.blockIndex];
          transition = {
            elapsed,
            to: {
              blockIndex: infiniteSeg.blockIndex,
              pass,
              patternIndex: (pass - 1) % Math.max(1, block?.patternLength ?? 1),
            },
          };
          nextCycle += 1;
        } else {
          break;
        }
        const when = pb.ctxStart + transition.elapsed / pb.rate;
        const fromPhase = currentPhase;
        const toPhase = transition.to;
        nodes.current.forEach((node, trackId) => {
          const from = planGainValue(plan, trackId, fromPhase);
          const to = planGainValue(plan, trackId, toPhase);
          if (from === to) return;
          const param = node.planGain.gain;
          if (when - 0.02 > context.currentTime) {
            param.setValueAtTime(from, when - 0.02);
            param.linearRampToValueAtTime(to, when + 0.02);
          } else {
            param.setTargetAtTime(to, context.currentTime, 0.015);
          }
        });
        currentPhase = transition.to;
        schedule.nextTransition += 1;
      }
      if (
        !infiniteSeg &&
        nextFinite >= finite.length &&
        planTimer.current !== null
      ) {
        window.clearInterval(planTimer.current);
        planTimer.current = null;
      }
    };
    tick();
    planTimer.current = window.setInterval(tick, 250);
  };

  const currentVisualPosition = (): number => {
    const pb = playback.current;
    const context = audioContext.current;
    if (!pb || !context) return position;
    const elapsedMusical = (context.currentTime - pb.ctxStart) * pb.rate;
    return clamp(
      pb.plan
        ? programPositionAtElapsed(pb.plan.program, elapsedMusical, pb.startAt, pb.longest)
        : pb.startAt + elapsedMusical,
      0,
      pb.longest
    );
  };

  const finishPlayback = () => {
    const pb = playback.current;
    const stoppedAtB = pb?.plan?.program.stoppedAtBlockEnd ?? false;
    const endPosition =
      stoppedAtB && pb?.plan?.program.endPosition !== null
        ? pb!.plan!.program.endPosition!
        : 0;
    stopSources();
    setPlaying(false);
    setPaused(false);
    setPosition(endPosition);
    // Modo ao vivo: acabou a música (respeitando o plano de repetições
    // e o fim escolhido), a próxima entra sozinha, sem toque.
    const live = liveRef.current;
    if (live.active && live.index !== null) {
      const nextIdx = nextSongIndex(live.index, live.songs.length);
      if (nextIdx !== null) {
        const next = live.songs[nextIdx];
        const currentId = live.songs[live.index]?.id ?? null;
        const nextId = next.id;
        const delay = transitionDelaySeconds(live.transition);
        showStatus(
          "success",
          delay > 0
            ? `Música concluída. Próxima em ${delay}s: “${next.name}” (${nextIdx + 1} de ${live.songs.length}).`
            : `Música concluída — entrando “${next.name}” (${nextIdx + 1} de ${live.songs.length}).`
        );
        advanceTimer.current = window.setTimeout(() => {
          advanceTimer.current = null;
          // Avança pelo ID: se a lista foi reordenada/removida durante
          // a pausa, o destino continua sendo a próxima música certa.
          const songsNow = liveRef.current.songs;
          let target = songsNow.findIndex((song) => song.id === nextId);
          if (target < 0 && currentId) {
            const currentPos = songsNow.findIndex(
              (song) => song.id === currentId
            );
            target =
              currentPos >= 0
                ? nextSongIndex(currentPos, songsNow.length) ?? -1
                : -1;
          }
          if (target < 0) return;
          void loadSongRef.current?.(
            target,
            true,
            `Tocando “${songsNow[target].name}”.`
          );
        }, delay * 1000);
        return;
      }
      showStatus(
        "success",
        "Fim da setlist: a última música terminou. Obrigado!"
      );
      return;
    }
    showStatus(
      "success",
      stoppedAtB
        ? `Repetições concluídas — parado no fim da última área programada.`
        : "Reprodução concluída."
    );
  };

  const rmsLevel = (analyser: AnalyserNode | null): number => {
    if (!analyser) return 0;
    analyser.getFloatTimeDomainData(meterBuffer.current);
    let sum = 0;
    for (let i = 0; i < meterBuffer.current.length; i++) {
      sum += meterBuffer.current[i] * meterBuffer.current[i];
    }
    return clamp(Math.sqrt(sum / meterBuffer.current.length) * 2.5, 0, 1);
  };

  /** Pico absoluto do último bloco lido por rmsLevel (clip >= ~0 dBFS). */
  const peakLevel = (): number => {
    let peak = 0;
    for (let i = 0; i < meterBuffer.current.length; i++) {
      const a = Math.abs(meterBuffer.current[i]);
      if (a > peak) peak = a;
    }
    return peak;
  };

  // Atualização de posição/meters a ~10fps (não a 60fps).
  const tickRef = useRef<() => void>(() => undefined);
  tickRef.current = () => {
    const pb = playback.current;
    const context = audioContext.current;
    if (!pb || !context) return;
    // iPad: a fala da voz guia (ou outra interrupção da sessão de
    // áudio) pode suspender o contexto bem no corte da parte e a
    // música "para". Retomar na hora, sem a pessoa precisar tocar.
    if (context.state !== "running") {
      void context.resume().catch(() => undefined);
    }
    const elapsedMusical = (context.currentTime - pb.ctxStart) * pb.rate;
    if (Number.isFinite(pb.wall) && elapsedMusical >= pb.wall) {
      finishPlayback();
      return;
    }
    setPosition(
      clamp(
        pb.plan
          ? programPositionAtElapsed(
              pb.plan.program,
              elapsedMusical,
              pb.startAt,
              pb.longest
            )
          : pb.startAt + elapsedMusical,
        0,
        pb.longest
      )
    );
    if (pb.plan) {
      const phase = programPhaseAtElapsed(pb.plan.program, elapsedMusical);
      const key = phase
        ? `${phase.blockIndex}|${phase.pass}|${phase.patternIndex}`
        : "fora";
      if (key !== currentPassKey.current) {
        currentPassKey.current = key;
        if (phase) {
          const block = pb.plan.program.executedBlocks[phase.blockIndex];
          const selection = block?.passes[phase.patternIndex] ?? null;
          const names = Object.keys(pb.plan.trackNames)
            .filter(
              (id) =>
                pb.plan!.applies[id]?.[phase.blockIndex] &&
                isTrackInPass(selection, pb.plan!.trackKeys[id] ?? "")
            )
            .map((id) => pb.plan!.trackNames[id]);
          setCurrentPass({
            blockId: block?.id ?? "",
            blockIndex: phase.blockIndex,
            blockLabel: block?.label ?? "",
            pass: phase.pass,
            totalLabel:
              block?.totalPasses === Infinity
                ? "∞"
                : String(block?.totalPasses ?? ""),
            patternIndex: phase.patternIndex,
            trackNames: names,
          });
        } else {
          setCurrentPass(null);
        }
      }
    }
    const meters: Record<string, number> = {};
    const clips: Record<string, boolean> = {};
    const now = performance.now();
    nodes.current.forEach((n, id) => {
      // Quantizado nos 24 segmentos do LED: valor igual não
      // redesenha o canal inteiro a cada tique.
      meters[id] = Math.round(rmsLevel(n.analyser) * 24) / 24;
      if (peakLevel() >= 0.999) clipHoldRef.current[id] = now + 1000;
      clips[id] = (clipHoldRef.current[id] ?? 0) > now;
    });
    setTrackMeters((old) =>
      Object.keys(meters).length === Object.keys(old).length &&
      Object.entries(meters).every(([id, v]) => old[id] === v)
        ? old
        : meters
    );
    setTrackClips((old) =>
      Object.keys(clips).length === Object.keys(old).length &&
      Object.entries(clips).every(([id, v]) => old[id] === v)
        ? old
        : clips
    );
    setMasterMeter(
      Math.round(rmsLevel(masterAnalyserRef.current) * 24) / 24
    );
    if (fxPanel) {
      const chain =
        fxPanel.kind === "master"
          ? masterFxChainRef.current
          : fxPanel.kind === "pad"
            ? padNodes.current?.fx ?? null
            : nodes.current.get(fxPanel.trackId)?.fx ?? null;
      setFxReduction(chain ? chain.reductionDb() : 0);
    }
    if (peakLevel() >= 0.999) clipHoldRef.current.master = now + 1000;
    setMasterClip((clipHoldRef.current.master ?? 0) > now);
  };

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => tickRef.current(), 100);
    return () => clearInterval(id);
  }, [playing]);

  const updateTrack = (id: string, changes: Partial<Track>) => {
    setTracks((old) => old.map((t) => (t.id === id ? { ...t, ...changes } : t)));
  };

  /* ---------- Edição de faixas nas pistas ---------- */

  const pushEditUndo = () => {
    // Captura agora: dentro do updater o ref já apontaria para o estado novo.
    const snapshot = tracksRefEarly.current;
    const savedBuffers = new Map<string, AudioBuffer>();
    snapshot.forEach((t) => {
      const buffer = buffers.current.get(t.id);
      if (buffer) savedBuffers.set(t.id, buffer);
    });
    setEditUndoStack((old) => [
      ...old.slice(-19),
      { tracks: snapshot, buffers: savedBuffers },
    ]);
  };

  const commitClipEdit = (track: Track) => {
    saveTrackEdit(track.sourceName, clipOf(track), track.duration);
    if (playingRef.current) {
      restartAfterEdit.current = true;
      // Força o efeito de reinício mesmo sem nova mudança de estado.
      setTracks((old) => old.slice());
    }
  };

  const applyClipEdit = (track: Track, edit: ClipEdit) => {
    updateTrack(track.id, {
      offset: edit.offset,
      trimStart: edit.trimStart,
      trimEnd: edit.trimEnd,
      stretch: edit.stretch,
      fadeIn: edit.fadeIn,
      fadeOut: edit.fadeOut,
      repeatUntil: edit.repeatUntil ?? 0,
    });
  };

  /**
   * Reordenar faixas: uma ordem só para as pistas de cima e o mixer
   * de baixo. Quem cair na posição 1 vira a principal (selo
   * acompanha); edição/EQ/saídas/repetições são por faixa, então
   * nada muda no som — nem precisa reiniciar o play.
   */
  const reorderTrackTo = (trackId: string, targetIndex: number): boolean => {
    const current = tracksRefEarly.current;
    const from = current.findIndex((t) => t.id === trackId);
    if (from < 0) return false;
    const next = moveTrackToIndex(current, trackId, targetIndex);
    if (next.every((t, i) => t.id === current[i].id)) return false;
    setTracks(next);
    return true;
  };
  const finishReorder = (track: Track, startIndex: number) => {
    setReorderDragId(null);
    const endIndex = tracksRefEarly.current.findIndex((t) => t.id === track.id);
    if (endIndex < 0 || endIndex === startIndex) return;
    showStatus(
      "success",
      endIndex === 0
        ? `“${track.name}” agora é a faixa 1, a principal.`
        : `“${track.name}” agora é a faixa ${endIndex + 1}.`
    );
  };
  /**
   * Arrasto de reordenação a partir das pistas (vertical) ou do
   * mixer (horizontal): mede os centros das outras faixas a cada
   * movimento e reordena ao vivo, então a outra superfície reflete
   * na hora. `measure` devolve os centros na ordem atual.
   */
  const startReorderDrag = (
    e: React.PointerEvent,
    track: Track,
    axis: "x" | "y",
    measure: (pointer: number) => { id: string; center: number }[]
  ) => {
    e.preventDefault();
    e.stopPropagation();
    const startIndex = tracksRefEarly.current.findIndex((t) => t.id === track.id);
    let undoPushed = false;
    let moved = false;
    laneDragActive.current = true;
    setReorderDragId(track.id);
    const move = (ev: PointerEvent) => {
      const pointer = axis === "y" ? ev.clientY : ev.clientX;
      const others = measure(pointer)
        .filter((m) => m.id !== track.id)
        .map((m) => m.center);
      if (others.length === 0) return;
      const target = reorderTargetIndex(others, pointer);
      const before = tracksRefEarly.current.findIndex((t) => t.id === track.id);
      if (target === before) return;
      if (!undoPushed) {
        pushEditUndo();
        undoPushed = true;
      }
      if (reorderTrackTo(track.id, target)) {
        moved = true;
        try { navigator.vibrate?.(8); } catch { /* sem vibração */ }
      }
    };
    const cleanup = () => {
      laneDragActive.current = false;
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      if (cancelLaneDragRef.current === cancel) cancelLaneDragRef.current = null;
    };
    const up = () => {
      cleanup();
      if (moved) finishReorder(track, startIndex);
      else setReorderDragId(null);
    };
    // Pinça começando no meio: volta para a ordem de antes.
    const cancel = () => {
      cleanup();
      reorderTrackTo(track.id, startIndex);
      setReorderDragId(null);
    };
    cancelLaneDragRef.current = cancel;
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  };

  /**
   * Arrasto de bloco/borda/anúncio com toque ou mouse: captura o ponteiro,
   * converte pixels em segundos pela largura da pista e chama onDelta com
   * o deslocamento total desde o início do arrasto.
   */
  const startLaneDrag = (
    e: React.PointerEvent,
    onDelta: (deltaSeconds: number) => void,
    onDone: () => void
  ) => {
    const lane = (e.currentTarget as HTMLElement).closest(".edit-lane");
    if (!lane || duration <= 0) return;
    e.preventDefault();
    e.stopPropagation();
    const laneWidth = lane.getBoundingClientRect().width;
    const startX = e.clientX;
    laneDragActive.current = true;
    const move = (ev: PointerEvent) => {
      onDelta(((ev.clientX - startX) / laneWidth) * duration);
    };
    const cleanup = () => {
      laneDragActive.current = false;
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      if (cancelLaneDragRef.current === cancel) cancelLaneDragRef.current = null;
    };
    const up = () => {
      cleanup();
      onDone();
    };
    // Pinça com dois dedos começando: desfaz o arrasto e cancela sem
    // confirmar, para o bloco não pular enquanto a pessoa dá zoom.
    const cancel = () => {
      cleanup();
      onDelta(0);
    };
    cancelLaneDragRef.current = cancel;
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  };

  const duplicateTrack = (track: Track) => {
    if (
      isRecordedTrack(track) &&
      tracksRefEarly.current.filter(isRecordedTrack).length >=
        MAX_RECORDED_TRACKS
    ) {
      showStatus(
        "error",
        `Você já tem ${MAX_RECORDED_TRACKS} faixas gravadas neste projeto (gravações ${MAX_RECORDED_TRACKS} de ${MAX_RECORDED_TRACKS}). Apague uma gravação para duplicar outra — nada foi apagado.`
      );
      return;
    }
    if (tracksRefEarly.current.length >= MAX_TRACKS) {
      showStatus(
        "error",
        `A mesa já tem ${MAX_TRACKS} faixas, o máximo. Remova uma para duplicar.`
      );
      return;
    }
    pushEditUndo();
    const used = new Set(
      tracksRefEarly.current.map((t) => t.name.toLowerCase())
    );
    let name = `${track.name} cópia`;
    let suffix = 2;
    while (used.has(name.toLowerCase())) {
      name = `${track.name} cópia ${suffix}`;
      suffix += 1;
    }
    const copy: Track = { ...track, id: newId(), name, solo: false };
    const buffer = buffers.current.get(track.id);
    if (buffer) buffers.current.set(copy.id, buffer);
    setTracks((old) => {
      const index = old.findIndex((t) => t.id === track.id);
      const next = [...old];
      next.splice(index + 1, 0, copy);
      return next;
    });
    if (playingRef.current) restartAfterEdit.current = true;
    showStatus(
      "success",
      `Faixa “${name}” duplicada com o mesmo corte; arraste o bloco dela nas pistas para outra posição.`
    );
  };

  /** Dividir a faixa em duas onde está a linha do play (CapCut). */
  const splitTrack = (track: Track) => {
    if (tracksRefEarly.current.length >= MAX_TRACKS) {
      showStatus(
        "error",
        `A mesa já tem ${MAX_TRACKS} faixas, o máximo. Remova uma para dividir.`
      );
      return;
    }
    const current =
      tracksRefEarly.current.find((t) => t.id === track.id) ?? track;
    const clip = clipOf(current);
    const at = displayPositionRef.current;
    const parts = splitClipAt(clip, at, current.duration);
    if (!parts) {
      showStatus(
        "info",
        `Para dividir ${current.name}, arraste a linha do tempo até a linha do play ficar no meio dela e tente de novo.`
      );
      return;
    }
    pushEditUndo();
    const used = new Set(
      tracksRefEarly.current.map((t) => t.name.toLowerCase())
    );
    let name = `${current.name} 2`;
    let suffix = 3;
    while (used.has(name.toLowerCase())) {
      name = `${current.name} ${suffix}`;
      suffix += 1;
    }
    // Aplica a edição inteira dos dois lados: copiar só alguns
    // campos apagava o repeatUntil (repetir até o final) e fades.
    const left: Track = {
      ...current,
      offset: parts.left.offset,
      trimStart: parts.left.trimStart,
      trimEnd: parts.left.trimEnd,
      stretch: parts.left.stretch,
      fadeIn: parts.left.fadeIn,
      fadeOut: parts.left.fadeOut,
      repeatUntil: parts.left.repeatUntil ?? 0,
    };
    const right: Track = {
      ...current,
      id: newId(),
      name,
      solo: false,
      offset: parts.right.offset,
      trimStart: parts.right.trimStart,
      trimEnd: parts.right.trimEnd,
      stretch: parts.right.stretch,
      fadeIn: parts.right.fadeIn,
      fadeOut: parts.right.fadeOut,
      repeatUntil: parts.right.repeatUntil ?? 0,
    };
    const buffer = buffers.current.get(current.id);
    if (buffer) buffers.current.set(right.id, buffer);
    setTracks((old) => {
      const index = old.findIndex((t) => t.id === current.id);
      if (index < 0) return old;
      const next = [...old];
      next.splice(index, 1, left, right);
      return next;
    });
    saveTrackEdit(left.sourceName, parts.left, left.duration);
    if (playingRef.current) restartAfterEdit.current = true;
    showStatus(
      "success",
      `“${current.name}” dividida em ${formatTime(at)}: agora são duas faixas editáveis.`
    );
  };

  const resetClip = (track: Track) => {
    pushEditUndo();
    const edit = defaultClipEdit(track.duration);
    applyClipEdit(track, edit);
    saveTrackEdit(track.sourceName, edit, track.duration);
    if (playingRef.current) restartAfterEdit.current = true;
    showStatus("info", `Bloco de “${track.name}” voltou ao original.`);
  };

  const undoEdit = () => {
    const entry = editUndoStack[editUndoStack.length - 1];
    if (!entry) return;
    const previous = entry.tracks;
    setEditUndoStack((old) => old.slice(0, -1));
    const keepIds = new Set(previous.map((t) => t.id));
    for (const id of Array.from(buffers.current.keys())) {
      if (!keepIds.has(id)) buffers.current.delete(id);
    }
    // Restaura o buffer de quem tinha sido removida (sem isso o
    // desfazer devolvia um canal sem som).
    entry.buffers.forEach((buffer, id) => {
      if (keepIds.has(id)) buffers.current.set(id, buffer);
    });
    for (const id of Array.from(stretchedBuffers.current.keys())) {
      if (!keepIds.has(id)) stretchedBuffers.current.delete(id);
    }
    previous.forEach((t) =>
      saveTrackEdit(t.sourceName, clipOf(t), t.duration)
    );
    setTracks(previous);
    if (playingRef.current) restartAfterEdit.current = true;
    showStatus("info", "Edição desfeita.");
  };

  /** Motivo de recusa de um arquivo: específico quando o parser WAV
   *  sabe o que houve (truncado, sem áudio), genérico nos demais. */
  const decodeProblemMessage = (file: File, error: unknown): string => {
    const userMessage = (error as WavError | null)?.userMessage;
    return userMessage
      ? `“${file.name}” recusado: ${userMessage}.`
      : undecodableMessage(file.name);
  };

  /** Worker livre do pool do parser WAV, ou null sem worker no aparelho. */
  const acquireWavWorker = (): Promise<Worker | null> => {
    const pool = wavWorkerPool.current;
    if (pool.failed || typeof Worker === "undefined") {
      return Promise.resolve(null);
    }
    const free = pool.workers.find((w) => !pool.busy.has(w));
    if (free) {
      pool.busy.add(free);
      return Promise.resolve(free);
    }
    const maxWorkers = Math.max(
      1,
      Math.min(4, navigator.hardwareConcurrency || 4)
    );
    if (pool.workers.length < maxWorkers) {
      try {
        if (!pool.url) {
          pool.url = URL.createObjectURL(
            new Blob([wavWorkerSource()], { type: "text/javascript" })
          );
        }
        const worker = new Worker(pool.url);
        pool.workers.push(worker);
        pool.busy.add(worker);
        return Promise.resolve(worker);
      } catch {
        pool.failed = true;
        return Promise.resolve(null);
      }
    }
    return new Promise((resolve) => pool.waiters.push(resolve));
  };

  const releaseWavWorker = (worker: Worker) => {
    const pool = wavWorkerPool.current;
    const waiter = pool.waiters.shift();
    if (waiter) {
      waiter(worker); // continua ocupado, agora para quem esperava
      return;
    }
    pool.busy.delete(worker);
  };

  /** WAV pelo parser rápido num worker: lê o File em fatias, converte
   *  para Float32 na taxa nativa e devolve os canais transferidos. */
  const decodeWavInWorker = async (file: File): Promise<WavDecoded> => {
    const worker = await acquireWavWorker();
    if (!worker) throw new Error("sem worker para o parser WAV");
    const pool = wavWorkerPool.current;
    const id = pool.nextId++;
    try {
      return await new Promise<WavDecoded>((resolve, reject) => {
        const onMessage = (event: MessageEvent) => {
          const data = event.data as {
            id?: number;
            ok?: boolean;
            sampleRate?: number;
            frames?: number;
            peaks?: number[];
            buffers?: ArrayBuffer[];
            code?: string;
            message?: string;
            userMessage?: string | null;
          };
          if (data.id !== id) return;
          cleanup();
          if (data.ok && data.buffers && data.sampleRate && data.frames) {
            resolve({
              channels: data.buffers.map((b) => new Float32Array(b)),
              sampleRate: data.sampleRate,
              frames: data.frames,
              duration: data.frames / data.sampleRate,
              peaks: data.peaks ?? [],
            });
          } else {
            const error = new Error(
              data.message ?? "parser WAV falhou"
            ) as WavError;
            error.code = (data.code as WavError["code"]) ?? "invalid";
            if (data.userMessage) error.userMessage = data.userMessage;
            reject(error);
          }
        };
        const onError = (event: ErrorEvent) => {
          cleanup();
          pool.failed = true;
          reject(new Error(event.message || "worker do parser WAV falhou"));
        };
        const cleanup = () => {
          worker.removeEventListener("message", onMessage);
          worker.removeEventListener("error", onError);
        };
        worker.addEventListener("message", onMessage);
        worker.addEventListener("error", onError);
        worker.postMessage({ id, file });
      });
    } finally {
      releaseWavWorker(worker);
    }
  };

  /** Mesmo parser rápido na thread principal, em fatias com respiro
   *  entre elas — só quando o aparelho não tem worker. */
  const decodeWavOnMainThread = async (file: File): Promise<WavDecoded> => {
    let headerBytes = Math.min(file.size, 1024 * 1024);
    let header = null as ReturnType<typeof parseWavHeader> | null;
    for (;;) {
      const head = new Uint8Array(
        await file.slice(0, headerBytes).arrayBuffer()
      );
      try {
        header = parseWavHeader(head, file.size);
        break;
      } catch (error) {
        if (
          (error as WavError).code === "need-more" &&
          headerBytes < file.size &&
          headerBytes < 16 * 1024 * 1024
        ) {
          headerBytes = Math.min(file.size, headerBytes * 4);
          continue;
        }
        throw error;
      }
    }
    const info = header!;
    const channels = Array.from(
      { length: info.channels },
      () => new Float32Array(info.frames)
    );
    const sliceFrames = Math.max(
      1,
      Math.floor((8 * 1024 * 1024) / info.blockAlign)
    );
    let frame = 0;
    while (frame < info.frames) {
      const count = Math.min(sliceFrames, info.frames - frame);
      const from = info.dataOffset + frame * info.blockAlign;
      const chunk = new Uint8Array(
        await file.slice(from, from + count * info.blockAlign).arrayBuffer()
      );
      const converted = convertWavChunk(chunk, info, channels, frame);
      if (converted <= 0) {
        const error = new Error("leitura curta no data") as WavError;
        error.code = "truncated";
        error.userMessage =
          "o arquivo WAV está truncado (cortado antes do fim do áudio)";
        throw error;
      }
      frame += converted;
    }
    return {
      channels,
      sampleRate: info.sampleRate,
      frames: info.frames,
      duration: info.frames / info.sampleRate,
      peaks: computeWavPeaks(channels),
    };
  };

  /** Decodifica um arquivo e mede duração/picos/memória. WAV vai pelo
   *  parser rápido (workers, taxa nativa, sem reamostrar); os outros
   *  formatos — e WAV fora da cobertura do parser — pelo
   *  decodeAudioData, sem cópia do ArrayBuffer. */
  const decodeAudioFile = async (context: AudioContext, file: File) => {
    const cacheKey = `${file.name}|${file.size}|${file.lastModified}`;
    const cached = decodeCache.current.get(cacheKey);
    if (cached) return cached;
    let entry: {
      buffer: AudioBuffer;
      duration: number;
      peaks: number[];
      memoryBytes: number;
      reducedRate?: boolean;
    } | null = null;
    if (fileExtension(file.name) === "wav") {
      try {
        let decoded: WavDecoded;
        try {
          decoded = await decodeWavInWorker(file);
        } catch (workerError) {
          const code = (workerError as WavError).code;
          // Recusa definitiva ou fora da cobertura não tenta de novo
          // na thread principal; falha de infraestrutura, tenta.
          if (code) throw workerError;
          decoded = await decodeWavOnMainThread(file);
        }
        // Faixa pesada: metade da taxa, metade da memória (ver lib/downsample).
        const reduce = shouldDownsample(decoded.frames, decoded.channels.length, decoded.sampleRate);
        const stored = reduce
          ? downsampleChannels(decoded.channels)
          : { channels: decoded.channels, frames: decoded.frames };
        const storedRate = reduce ? decoded.sampleRate / 2 : decoded.sampleRate;
        if (reduce) reducedTracksRef.current += 1;
        const buffer = context.createBuffer(
          stored.channels.length,
          stored.frames,
          storedRate
        );
        stored.channels.forEach((channel, ch) => {
          buffer.copyToChannel(channel, ch);
        });
        entry = {
          buffer,
          duration: decoded.duration,
          peaks: decoded.peaks,
          memoryBytes: decodedMemoryBytes(stored.frames, stored.channels.length),
          reducedRate: reduce,
        };
      } catch (error) {
        const wavError = error as WavError;
        // WAV truncado/sem áudio: recusa com o motivo, sem salvamento
        // silencioso pelo decodeAudioData.
        if (wavError.userMessage) throw wavError;
        // Codec fora da cobertura, arquivo renomeado ou taxa fora da
        // faixa do createBuffer: o decodeAudioData ainda pode abrir.
        entry = null;
      }
    }
    if (!entry) {
      const data = await file.arrayBuffer();
      const buffer = await context.decodeAudioData(data);
      if (buffer.duration <= 0) throw new Error("duração zero");
      const channels = Array.from(
        { length: buffer.numberOfChannels },
        (_, ch) => buffer.getChannelData(ch)
      );
      if (shouldDownsample(buffer.length, buffer.numberOfChannels, buffer.sampleRate)) {
        const stored = downsampleChannels(channels);
        const reduced = context.createBuffer(
          stored.channels.length,
          stored.frames,
          buffer.sampleRate / 2
        );
        stored.channels.forEach((channel, ch) => reduced.copyToChannel(channel, ch));
        reducedTracksRef.current += 1;
        entry = {
          buffer: reduced,
          duration: buffer.duration,
          peaks: computePeaks(channels),
          memoryBytes: decodedMemoryBytes(stored.frames, stored.channels.length),
          reducedRate: true,
        };
      } else {
        entry = {
          buffer,
          duration: buffer.duration,
          peaks: computePeaks(channels),
          memoryBytes: decodedMemoryBytes(buffer.length, buffer.numberOfChannels),
        };
      }
    }
    // Cache só para faixas leves: guardar faixa pesada duplicava a
    // memória ao trocar de música. Teto ~160 MB, descarta os mais
    // antigos (buffers em uso continuam vivos pelas faixas).
    if (entry.memoryBytes <= 80 * 1024 * 1024) {
      decodeCache.current.set(cacheKey, entry);
    }
    let cacheBytes = 0;
    decodeCache.current.forEach((e) => {
      cacheBytes += e.memoryBytes;
    });
    for (const [key, e] of Array.from(decodeCache.current.entries())) {
      if (cacheBytes <= 160 * 1024 * 1024) break;
      if (key === cacheKey) continue;
      decodeCache.current.delete(key);
      cacheBytes -= e.memoryBytes;
    }
    return entry;
  };

  const importFiles = async (
    files: FileList | File[] | null,
    replace = false,
    options?: { manualKeyOwner?: string; fromDemo?: boolean }
  ): Promise<number> => {
    try {
      if (!files || files.length === 0) return 0;
      if (importing) return 0;

      const all = Array.from(files);
      const available = replace ? MAX_TRACKS : MAX_TRACKS - tracks.length;
      const report: string[] = [];
      if (available <= 0) {
        showStatus("error", `Limite de ${MAX_TRACKS} faixas atingido. Remova uma faixa para importar outra.`);
        return 0;
      }

      const audioFiles = all.filter((f) => isSupportedAudioFileName(f.name));
      all
        .filter((f) => !isSupportedAudioFileName(f.name))
        .forEach((f) => report.push(unsupportedFormatMessage(f.name)));
      const toImport = audioFiles.slice(0, available);
      audioFiles
        .slice(available)
        .forEach((f) =>
          report.push(`“${f.name}” não importado: limite de ${MAX_TRACKS} faixas.`)
        );
      if (toImport.length === 0) {
        setImportReport(report);
        showStatus("error", "Nenhum arquivo de áudio válido foi selecionado. Veja os motivos no painel de importação.");
        return 0;
      }
      if (replace) {
        // Substituir o conjunto: desfazer e tom manual do conjunto
        // anterior não vazam para o novo.
        clearEditUndo();
        manualSectionsOwnerRef.current = toImport
          .map((f) => trackBaseName(f.name))
          .sort()
          .join("|");
        manualSectionsLoadedKeyRef.current = null;
        if (options?.manualKeyOwner) {
          applyManualKeyForOwners([options.manualKeyOwner]);
        } else {
          applyManualKeyForOwners([
            manualKeyOwnerFor(
              null,
              null,
              toImport.map((f) => trackBaseName(f.name))
            ),
          ]);
        }
        if (!options?.fromDemo) demoProjectRef.current = false;
      } else {
        // Importar as próprias faixas encerra o modo exemplo.
        demoProjectRef.current = false;
        const owner = manualKeyOwnerRef.current;
        if (owner.startsWith("faixas:") || owner === "mesa-vazia") {
          const names = [
            ...tracksRefEarly.current.map((t) => t.sourceName),
            ...toImport.map((f) => trackBaseName(f.name)),
          ];
          const nextOwner = manualKeyOwnerFor(null, null, names);
          const key =
            manualKeyByOwnerRef.current[owner] ??
            manualKeyByOwnerRef.current[nextOwner];
          manualKeyOwnerRef.current = nextOwner;
          setManualSongKeyState(key ?? null);
          if (key && owner !== nextOwner) {
            setManualKeyByOwner((old) =>
              withManualSongKey(old, nextOwner, key)
            );
          }
        }
      }

      // Não para a reprodução para importar: quem já está tocando
      // continua, e as faixas novas entram quando ficarem prontas.
      const context = getAudioContext();
      const savedColors = readTrackColors();
      const baseTrackCount = replace ? 0 : tracks.length;
      // Nomes únicos definidos na ordem de seleção, mesmo decodificando
      // em paralelo e terminando fora de ordem.
      const usedNames = new Set(replace ? [] : tracks.map((t) => t.name.toLowerCase()));
      const plannedNames = toImport.map((file) => {
        const baseName = trackBaseName(file.name);
        let name = baseName;
        let suffix = 2;
        while (usedNames.has(name.toLowerCase())) {
          name = `${baseName} (${suffix})`;
          suffix += 1;
        }
        usedNames.add(name.toLowerCase());
        return { baseName, name };
      });
      // Mesa na hora: todos os canais entram já como "carregando"
      // (nome, cor e fader no lugar); cada um fica pronto em segundo
      // plano e o play libera assim que a primeira faixa decodifica.
      const placeholders: Track[] = toImport.map((file, index) => ({
        id: newId(),
        file,
        name: plannedNames[index].name,
        sourceName: plannedNames[index].baseName,
        color:
          savedColors[plannedNames[index].baseName.toLowerCase()] ||
          CHANNEL_COLORS[(baseTrackCount + index) % CHANNEL_COLORS.length],
        volume: 1,
        pan: 0,
        mute: false,
        solo: false,
        repeat: false,
        duration: 0,
        peaks: [],
        memoryBytes: 0,
        loading: true,
      }));
      const placeholderIds = new Set(placeholders.map((t) => t.id));
      if (replace) {
        // Abrir projeto salvo: a mesa troca inteira pelas faixas dele.
        stopSources();
        buffers.current.clear();
        stretchedBuffers.current.clear();
        setPlaying(false);
        setPaused(false);
        setPosition(0);
        setTracks(placeholders.slice(0, MAX_TRACKS));
      } else {
        setTracks((old) => [...old, ...placeholders].slice(0, MAX_TRACKS));
      }
      importCancelRef.current = false;
      const newTracks: Track[] = [];
      let doneCount = 0;
      let cancelledCount = 0;
      setImporting({ done: 0, total: toImport.length, ready: 0 });

      // Decodifica já na importação: arquivo inválido é recusado aqui,
      // sem derrubar as faixas válidas nem falhar só na hora do play.
      // A primeira faixa vai sozinha para tocar o quanto antes; o
      // restante decodifica em paralelo com limite sensato.
      const decodeOne = async (file: File, index: number) => {
        const placeholder = placeholders[index];
        const dropPlaceholder = () =>
          setTracks((old) => old.filter((t) => t.id !== placeholder.id));
        try {
          if (importCancelRef.current) {
            cancelledCount += 1;
            dropPlaceholder();
            return null;
          }
          if (file.size === 0) {
            report.push(`“${file.name}” recusado: arquivo vazio.`);
            dropPlaceholder();
            return null;
          }
          const entry = await decodeAudioFile(context, file);
          if (importCancelRef.current) {
            cancelledCount += 1;
            dropPlaceholder();
            return null;
          }
          // Removida da mesa enquanto carregava: não volta sozinha.
          if (!tracksRefEarly.current.some((t) => t.id === placeholder.id)) {
            return null;
          }
          buffers.current.set(placeholder.id, entry.buffer);
          let readyTrack: Track | null = null;
          setTracks((old) =>
            old.map((t) => {
              if (t.id !== placeholder.id) return t;
              // Preserva o que a pessoa já mexeu no canal carregando.
              const savedEdit = normalizeClipEdit(
                readTrackEdits()[t.sourceName.toLowerCase()],
                entry.duration
              );
              readyTrack = {
                ...t,
                duration: entry.duration,
                peaks: entry.peaks,
                memoryBytes: entry.memoryBytes,
                reducedRate: entry.reducedRate,
                loading: false,
                offset: savedEdit.offset,
                trimStart: savedEdit.trimStart,
                trimEnd: savedEdit.trimEnd,
                stretch: savedEdit.stretch,
                fadeIn: savedEdit.fadeIn,
                fadeOut: savedEdit.fadeOut,
                repeatUntil: savedEdit.repeatUntil,
              };
              return readyTrack;
            })
          );
          const track: Track = readyTrack ?? {
            ...placeholder,
            duration: entry.duration,
            peaks: entry.peaks,
            memoryBytes: entry.memoryBytes,
                reducedRate: entry.reducedRate,
            loading: false,
          };
          newTracks.push(track);
          if (playingRef.current) setJoinPending((n) => n + 1);
          return track;
        } catch (error) {
          report.push(decodeProblemMessage(file, error));
          dropPlaceholder();
          return null;
        } finally {
          doneCount += 1;
          setImporting({
            done: doneCount,
            total: toImport.length,
            ready: newTracks.length,
          });
        }
      };
      await decodeOne(toImport[0], 0);
      if (toImport.length > 1) {
        const rest = toImport.slice(1);
        await mapWithConcurrency(
          rest,
          importConcurrency(
            navigator.hardwareConcurrency,
            rest.map((f) => f.size),
            rest.every((f) => fileExtension(f.name) === "wav")
          ),
          (file, i) => decodeOne(file, i + 1)
        );
      }
      if (cancelledCount > 0) {
        report.push(
          `Importação cancelada: ${cancelledCount} faixa(s) que ainda carregavam foram retiradas da mesa.`
        );
      }
      void placeholderIds;

      setImportReport(report);
      const totalMemory =
        (replace ? 0 : tracks.reduce((sum, t) => sum + t.memoryBytes, 0)) +
        newTracks.reduce((sum, t) => sum + t.memoryBytes, 0);
      const reducedNote =
        reducedTracksRef.current > 0
          ? ` ${reducedTracksRef.current} faixa(s) pesada(s) guardada(s) com metade da taxa para caber na memória (menos brilho acima de ~11 kHz nelas; selo “metade da taxa” na faixa).`
          : "";
      reducedTracksRef.current = 0;
      const memoryWarning =
        newTracks.length > 0 &&
        totalMemory > MEMORY_WARN_BYTES &&
        !heavyDismissed
          ? ` Projeto bem pesado: cerca de ${formatMemory(totalMemory)} de memória — se travar, remova faixas.`
          : "";
      if (newTracks.length > 0 && report.length === 0 && !memoryWarning) {
        showStatus("success", `${newTracks.length} faixa(s) importada(s) e pronta(s) para tocar.${reducedNote}`);
      } else if (newTracks.length > 0 && report.length === 0) {
        showStatus("info", `${newTracks.length} faixa(s) importada(s).${reducedNote}${memoryWarning}`);
      } else if (newTracks.length > 0) {
        showStatus(
          "info",
          `${newTracks.length} faixa(s) importada(s); ${report.length} arquivo(s) recusado(s). Motivos no painel de importação.${memoryWarning}`
        );
      } else {
        showStatus("error", "Nenhuma faixa foi importada. Veja os motivos no painel de importação.");
      }
      return newTracks.length;
    } finally {
      setImporting(null);
      // Limpa sempre: selecionar o mesmo arquivo de novo volta a disparar.
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const removeTrack = (track: Track) => {
    const confirmed = window.confirm(
      playing
        ? `Remover a faixa “${track.name}”? A reprodução será pausada na posição atual.`
        : `Remover a faixa “${track.name}”?`
    );
    if (!confirmed) return;
    // Desfazer restaura a faixa COM o buffer (guardado no passo).
    pushEditUndo();
    if (playing) {
      const pos = currentVisualPosition();
      stopSources();
      setPlaying(false);
      setPaused(true);
      setPosition(pos);
    }
    buffers.current.delete(track.id);
    stretchedBuffers.current.delete(track.id);
    const remaining = tracks.filter((t) => t.id !== track.id);
    setTracks(remaining);
    const newLongest = remaining.length
      ? Math.max(...remaining.map((t) => clipEndOf(t)))
      : 0;
    if (position > newLongest) setPosition(newLongest);
    if (remaining.length === 0) {
      setPaused(false);
      setPosition(0);
    }
    showStatus(
      "info",
      `Faixa “${track.name}” removida. Toque em Desfazer para trazer de volta com o áudio.`
    );
  };

  /* ---------- Modo ao vivo / setlist ----------
     Cada música é um conjunto de faixas de áudio, como um projeto. Só a
     música atual fica decodificada (e a próxima pré-carregada, se a
     memória permitir); a anterior é liberada ao avançar. Os áudios não
     são salvos no aparelho: persiste só a estrutura da setlist. */

  const saveCurrentSongSettings = () => {
    const id = loadedSongId.current;
    if (!id) return;
    const settings: Record<
      string,
      Pick<
          Track,
          | "volume"
          | "pan"
          | "mute"
          | "solo"
          | "repeat"
          | "color"
          | "offset"
          | "trimStart"
          | "trimEnd"
          | "stretch"
          | "fadeIn"
          | "fadeOut"
          | "repeatUntil"
        >
    > = {};
    tracksRef.current.forEach((t) => {
      settings[t.sourceName.toLowerCase()] = {
        volume: t.volume,
        pan: t.pan,
        mute: t.mute,
        solo: t.solo,
        repeat: t.repeat,
        color: t.color,
        offset: t.offset,
        trimStart: t.trimStart,
        trimEnd: t.trimEnd,
        stretch: t.stretch,
        fadeIn: t.fadeIn,
        fadeOut: t.fadeOut,
        repeatUntil: t.repeatUntil,
      };
    });
    songSettings.current.set(id, { tracks: settings, markers: markersRef.current });
  };

  const decodeSongTracks = async (song: LiveSong) => {
    const context = getAudioContext();
    const cached = preloadCache.current.get(song.id);
    const saved = songSettings.current.get(song.id);
    const savedColors = readTrackColors();
    const report: string[] = [];
    const files = song.files.slice(0, MAX_TRACKS);
    // Nomes únicos na ordem dos arquivos, mesmo decodificando em paralelo.
    const usedNames = new Set<string>();
    const plannedNames = files.map((file) => {
      const baseName = trackBaseName(file.name);
      let name = baseName;
      let suffix = 2;
      while (usedNames.has(name.toLowerCase())) {
        name = `${baseName} (${suffix})`;
        suffix += 1;
      }
      usedNames.add(name.toLowerCase());
      return { baseName, name };
    });
    const outcomes = await mapWithConcurrency(
      files,
      importConcurrency(
        navigator.hardwareConcurrency,
        files.map((f) => f.size),
        files.every((f) => fileExtension(f.name) === "wav")
      ),
      async (file, index) => {
        const { baseName, name } = plannedNames[index];
        const entry =
          cached?.get(baseName.toLowerCase()) ??
          (await decodeAudioFile(context, file));
        const preset = saved?.tracks[baseName.toLowerCase()];
        const savedEdit = normalizeClipEdit(
          preset?.trimEnd !== undefined
            ? preset
            : readTrackEdits()[baseName.toLowerCase()],
          entry.duration
        );
        const track: Track = {
          id: newId(),
          file,
          name,
          sourceName: baseName,
          color:
            preset?.color ||
            savedColors[baseName.toLowerCase()] ||
            CHANNEL_COLORS[index % CHANNEL_COLORS.length],
          volume: preset?.volume ?? 1,
          pan: preset?.pan ?? 0,
          mute: preset?.mute ?? false,
          solo: preset?.solo ?? false,
          repeat: preset?.repeat ?? false,
          duration: entry.duration,
          peaks: entry.peaks,
          memoryBytes: entry.memoryBytes,
                reducedRate: entry.reducedRate,
          offset: savedEdit.offset,
          trimStart: savedEdit.trimStart,
          trimEnd: savedEdit.trimEnd,
          stretch: savedEdit.stretch,
          fadeIn: savedEdit.fadeIn,
          fadeOut: savedEdit.fadeOut,
          repeatUntil: savedEdit.repeatUntil,
        };
        return { track, buffer: entry.buffer };
      }
    );
    const newTracks: Track[] = [];
    const newBuffers = new Map<string, AudioBuffer>();
    outcomes.forEach((outcome, index) => {
      if (outcome.value) {
        newTracks.push(outcome.value.track);
        newBuffers.set(outcome.value.track.id, outcome.value.buffer);
      } else {
        report.push(decodeProblemMessage(files[index], outcome.error));
      }
    });
    return { tracks: newTracks, buffers: newBuffers, report };
  };

  const preloadNextSong = async (index: number) => {
    const songs = liveRef.current.songs;
    const nextIdx = nextSongIndex(index, songs.length);
    // Libera pré-cargas que não são a próxima música.
    const keepId = nextIdx !== null ? songs[nextIdx].id : null;
    Array.from(preloadCache.current.keys()).forEach((id) => {
      if (id !== keepId) preloadCache.current.delete(id);
    });
    if (nextIdx === null) return;
    let next = songs[nextIdx];
    if (next.needsImport || next.files.length === 0) {
      await hydrateLiveSongs();
      next = liveRef.current.songs[nextIdx];
      if (!next || next.needsImport || next.files.length === 0) return;
    }
    if (preloadCache.current.has(next.id)) return;
    const currentMemory = tracksRef.current.reduce(
      (sum, t) => sum + t.memoryBytes,
      0
    );
    if (
      next.memoryBytes !== null &&
      currentMemory + next.memoryBytes > MEMORY_WARN_BYTES
    ) {
      showStatus(
        "info",
        `Pré-carga da próxima música (“${next.name}”) pulada para não estourar a memória: ela carrega na hora da troca, com uma pausa curta.`
      );
      return;
    }
    try {
      const context = getAudioContext();
      const cache = new Map<
        string,
        {
          buffer: AudioBuffer;
          duration: number;
          peaks: number[];
          memoryBytes: number;
          reducedRate?: boolean;
        }
      >();
      const files = next.files.slice(0, MAX_TRACKS);
      await mapWithConcurrency(
        files,
        importConcurrency(
          navigator.hardwareConcurrency,
          files.map((f) => f.size),
          files.every((f) => fileExtension(f.name) === "wav")
        ),
        async (file) => {
          const entry = await decodeAudioFile(context, file);
          cache.set(trackBaseName(file.name).toLowerCase(), entry);
        }
      );
      // Só guarda se continua sendo a próxima (a lista pode ter mudado).
      const now = liveRef.current;
      if (
        now.index !== null &&
        nextSongIndex(now.index, now.songs.length) !== null &&
        now.songs[nextSongIndex(now.index, now.songs.length)!].id === next.id
      ) {
        preloadCache.current.set(next.id, cache);
      }
    } catch {
      /* pré-carga é otimização: se falhar, carrega na troca */
    }
  };

  /* Biblioteca do ao vivo usa os áudios do projeto salvo: música
     restaurada sem arquivos procura o projeto com os áudios
     guardados (vínculo, mesmos arquivos ou mesmo nome) e carrega
     deles. Reimportar só se realmente não houver áudio guardado. */
  const liveHydratingRef = useRef<Promise<void> | null>(null);
  const hydrateLiveSongs = (): Promise<void> => {
    if (liveHydratingRef.current) return liveHydratingRef.current;
    const run = (async () => {
      const pending = liveRef.current.songs.filter(
        (song) => song.needsImport || song.files.length === 0
      );
      if (pending.length === 0) return;
      let projects: StoredProjectMeta[] = [];
      try {
        projects = await listStoredProjects(true);
      } catch {
        return;
      }
      for (const song of pending) {
        const match = findStoredProjectForSong(song, projects);
        if (!match) continue;
        try {
          const files = await loadStoredProjectAudios(match.id);
          if (files.length === 0) continue;
          setLiveSongs((old) =>
            old.map((s) =>
              s.id === song.id
                ? {
                    ...s,
                    files,
                    fileNames: files.map((f) => f.name),
                    needsImport: false,
                    projectId: match.id,
                  }
                : s
            )
          );
          liveRef.current.songs = liveRef.current.songs.map((s) =>
            s.id === song.id
              ? {
                  ...s,
                  files,
                  fileNames: files.map((f) => f.name),
                  needsImport: false,
                  projectId: match.id,
                }
              : s
          );
        } catch {
          /* sem áudio guardado acessível: segue pedindo reimportar */
        }
      }
    })();
    liveHydratingRef.current = run.finally(() => {
      liveHydratingRef.current = null;
    });
    return liveHydratingRef.current;
  };
  useEffect(() => {
    if (screen === "aovivo") {
      // Nova chance para a capa automática (ex.: estava sem internet).
      coverAttempts.current.clear();
      void hydrateLiveSongs();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen]);

  const loadSong = async (
    index: number,
    autoplay: boolean,
    reason?: string
  ): Promise<boolean> => {
    let song = liveRef.current.songs[index];
    if (!song) return false;
    if (song.needsImport || song.files.length === 0) {
      await hydrateLiveSongs();
      song = liveRef.current.songs[index];
      if (!song) return false;
    }
    if (song.needsImport || song.files.length === 0) {
      showStatus(
        "error",
        `A música “${song.name}” precisa reimportar os arquivos de áudio dela (${song.fileNames.join(", ") || "sem arquivos salvos"}). Toque em REIMPORTAR na biblioteca.`
      );
      return false;
    }
    if (advanceTimer.current !== null) {
      window.clearTimeout(advanceTimer.current);
      advanceTimer.current = null;
    }
    saveCurrentSongSettings();
    setLiveLoading(song.name);
    suspendAutosave();
    try {
      // Decodifica ANTES de parar/trocar: se falhar, a mesa anterior
      // (faixas e id do projeto) continua intacta.
      const decoded = await decodeSongTracks(song);
      if (decoded.tracks.length === 0) {
        showStatus(
          "error",
          `Nenhuma faixa válida em “${song.name}”. ${decoded.report.join(" ")}`
        );
        return false;
      }
      // Para onde o autosave pode gravar: o projeto real da música,
      // ou nenhum (música só-da-biblioteca). Nunca o projeto anterior
      // que estava na mesa — era assim que ele era sobrescrito.
      let targetProjectId: string | null = null;
      if (song.projectId && !isLiveOnlyStorageId(song.projectId)) {
        targetProjectId = song.projectId;
        try {
          const metas = await listStoredProjects(true);
          const meta = metas.find((m) => m.id === song.projectId);
          if (!meta || meta.liveOnly) targetProjectId = null;
        } catch {
          /* sem lista: vale o prefixo já conferido */
        }
      }
      beginMesaTransition();
      demoProjectRef.current = false;
      deskFromLiveOnlyRef.current = targetProjectId === null;
      currentProjectId.current = targetProjectId;
      savedAudioSignature.current = targetProjectId
        ? projectAudioSignature(song.files)
        : "";
      if (
        targetProjectId &&
        decoded.tracks.length < Math.min(song.files.length, MAX_TRACKS)
      ) {
        autosaveBlockedIdRef.current = targetProjectId;
        savedAudioSignature.current = "";
      }
      applyManualKeyForOwners(
        targetProjectId
          ? [`projeto:${targetProjectId}`, `musica:${song.id}`]
          : [`musica:${song.id}`]
      );
      manualSectionsOwnerRef.current = song.files
        .slice(0, MAX_TRACKS)
        .map((f) => trackBaseName(f.name))
        .sort()
        .join("|");
      manualSectionsLoadedKeyRef.current = null;
      stopSources();
      setPlaying(false);
      setPaused(false);
      // Libera a música anterior: só a atual (e a próxima pré-carregada)
      // ficam decodificadas na memória.
      buffers.current = decoded.buffers;
      stretchedBuffers.current.clear();
      stretchGeneration.current += 1;
      loadedSongId.current = song.id;
      setLiveIndex(index);
      // Mesmo nome e mesma capa do ao vivo na mesa.
      setProjectName(song.name);
      setProjectCover(song.coverUrl ?? generateProjectCover(song.name));
      // Capa gerada/automática não é escolha manual: renomear busca
      // a capa do álbum do nome novo.
      setProjectCoverManual(song.coverManual);
      setProjectCoverAutoName(song.coverAutoName);
      // Solta os vínculos de seção da música anterior (nomes/tempos da
      // programação ficam; religa pelo nome se a nova música tiver as
      // mesmas seções).
      setRepeatBlocks((old) => old.map((b) => ({ ...b, linkedId: null })));
      setMarkers(songSettings.current.get(song.id)?.markers ?? []);
      setPosition(0);
      setScrub(null);
      scrubRef.current = null;
      if (autoplay) pendingLivePlay.current = reason ?? `Tocando “${song.name}”.`;
      setTracks(decoded.tracks);
      setImportReport(decoded.report);
      const memory = decoded.tracks.reduce((sum, t) => sum + t.memoryBytes, 0);
      setLiveSongs((old) =>
        old.map((s) =>
          s.id === song.id
            ? {
                ...s,
                duration: Math.max(...decoded.tracks.map((t) => t.duration)),
                memoryBytes: memory,
              }
            : s
        )
      );
      void preloadNextSong(index);
      if (!autoplay) {
        showStatus("success", `Música “${song.name}” carregada na mesa.`);
      }
      return true;
    } finally {
      setLiveLoading(null);
      resumeAutosave();
    }
  };

  /**
   * Avanço do ao vivo: se a próxima falhar (sem áudio, arquivo
   * inválido), pula para a seguinte em vez de deixar o palco em
   * silêncio. Segue o ID da música, não o índice: reordenar/remover
   * durante a pausa não troca o destino.
   */
  const loadSongWithSkip = async (
    startIndex: number,
    autoplay: boolean,
    reason?: string
  ): Promise<boolean> => {
    let index: number | null = startIndex;
    const tried = new Set<string>();
    while (index !== null) {
      const song = liveRef.current.songs[index];
      if (!song || tried.has(song.id)) return false;
      tried.add(song.id);
      const ok = await loadSong(index, autoplay, reason);
      if (ok) return true;
      const songsNow = liveRef.current.songs;
      const currentPos = songsNow.findIndex((s) => s.id === song.id);
      index =
        currentPos >= 0
          ? nextSongIndex(currentPos, songsNow.length)
          : index < songsNow.length
            ? index
            : null;
      if (index !== null) {
        showStatus(
          "info",
          `“${song.name}” não abriu; pulando para “${songsNow[index].name}”.`
        );
      }
    }
    return false;
  };

  // Avanço automático pula música que falhar (ver loadSongWithSkip).
  loadSongRef.current = loadSongWithSkip;

  const playLiveSong = async (index: number) => {
    setLiveActive(true);
    liveRef.current.active = true;
    const song = liveRef.current.songs[index];
    if (!song) return;
    if (loadedSongId.current === song.id && tracksRef.current.length > 0) {
      setLiveIndex(index);
      if (!playing) await playAudio(position >= duration ? 0 : undefined);
      void preloadNextSong(index);
      return;
    }
    await loadSong(index, true);
  };

  const liveGoTo = async (index: number | null, autoplay = true) => {
    if (index === null) return;
    setLiveActive(true);
    liveRef.current.active = true;
    await loadSong(index, autoplay);
  };

  const stopLive = () => {
    if (advanceTimer.current !== null) {
      window.clearTimeout(advanceTimer.current);
      advanceTimer.current = null;
    }
    pendingLivePlay.current = null;
    stopPlayback();
    showStatus("info", "Ao vivo parado. A biblioteca continua montada.");
  };

  const exitLive = () => {
    if (advanceTimer.current !== null) {
      window.clearTimeout(advanceTimer.current);
      advanceTimer.current = null;
    }
    setLiveActive(false);
    liveRef.current.active = false;
    showStatus(
      "info",
      "Modo ao vivo desligado: a música atual não avança sozinha para a próxima."
    );
  };

  /** Valida os áudios de uma música e mede duração/memória, sem reter buffers. */
  const measureSongFiles = async (files: File[]) => {
    const context = getAudioContext();
    const report: string[] = [];
    const candidates = files.slice(0, MAX_TRACKS);
    // Valida decodificando de verdade, em paralelo com limite: é o
    // mesmo decode da importação, sem reter os buffers.
    const outcomes = await mapWithConcurrency(
      candidates,
      importConcurrency(
        navigator.hardwareConcurrency,
        candidates.map((f) => f.size),
        candidates.every((f) => fileExtension(f.name) === "wav")
      ),
      async (file) => {
        if (!isSupportedAudioFileName(file.name)) {
          return { file, problem: unsupportedFormatMessage(file.name) };
        }
        if (file.size === 0) {
          return { file, problem: `“${file.name}” recusado: arquivo vazio.` };
        }
        try {
          const entry = await decodeAudioFile(context, file);
          return {
            file,
            duration: entry.duration,
            memoryBytes: entry.memoryBytes,
                reducedRate: entry.reducedRate,
          };
        } catch (error) {
          return { file, problem: decodeProblemMessage(file, error) };
        }
      }
    );
    const valid: File[] = [];
    let duration = 0;
    let memory = 0;
    outcomes.forEach((outcome) => {
      const result = outcome.value;
      if (!result || result.problem) {
        if (result?.problem) report.push(result.problem);
        return;
      }
      valid.push(result.file);
      duration = Math.max(duration, result.duration ?? 0);
      memory += result.memoryBytes ?? 0;
    });
    if (files.length > MAX_TRACKS) {
      report.push(
        `Limite de ${MAX_TRACKS} faixas por música: ${files.length - MAX_TRACKS} arquivo(s) ficaram de fora.`
      );
    }
    return { valid, report, duration, memory };
  };

  /* Guarda os áudios da música da biblioteca no aparelho (registro
     só do ao vivo, fora da lista de Projetos salvos), para reabrir e
     tocar sem reimportar. Se não couber, avisa sem perder a música. */
  const persistLiveSongAudios = async (song: LiveSong, files: File[]) => {
    // Id PRÓPRIO só-do-ao-vivo, sempre: reaproveitar o id de um
    // projeto real sobrescrevia nome/capa/snapshot dele com o
    // registro da biblioteca.
    const storageId = liveOnlyStorageId(song);
    const generation = saveQueueRef.current.generation(storageId);
    try {
      await saveQueueRef.current.enqueue(async () => {
        if (!saveQueueRef.current.isCurrent(storageId, generation)) return;
        await saveStoredProjectAudios(
          storageId,
          files.map((f) => ({ name: f.name, blob: f }))
        );
        if (!saveQueueRef.current.isCurrent(storageId, generation)) return;
        await saveStoredProjectMeta({
          id: storageId,
          name: song.name,
          coverUrl: song.coverUrl,
          coverManual: song.coverManual,
          savedAt: Date.now(),
          audioBytes: totalAudioBytes(files),
          audioSaved: true,
          trackCount: files.length,
          snapshot: {
            tracks: files.map((f) => ({ fileName: f.name })),
          },
          liveOnly: true,
        });
      });
      setLiveSongs((old) =>
        old.map((s) =>
          s.id === song.id ? { ...s, projectId: storageId } : s
        )
      );
      liveRef.current.songs = liveRef.current.songs.map((s) =>
        s.id === song.id ? { ...s, projectId: storageId } : s
      );
    } catch {
      showStatus(
        "info",
        `Não coube guardar os áudios de “${song.name}” neste aparelho: nesta sessão toca normal, mas ao reabrir pode pedir reimportar.`
      );
    }
  };

  /**
   * Remove a música da biblioteca e apaga os áudios guardados SÓ
   * dela (registro só-do-ao-vivo sem outra música apontando para
   * ele). Projeto real vinculado nunca é apagado daqui.
   */
  const removeLiveSong = (song: LiveSong, index: number) => {
    if (
      !window.confirm(
        `Remover “${song.name}” da biblioteca de arquivos prontos?`
      )
    )
      return;
    const next = liveRef.current.songs.filter((s) => s.id !== song.id);
    if (loadedSongId.current === song.id) {
      loadedSongId.current = null;
      setLiveActive(false);
      liveRef.current.active = false;
      // A mesa continua com as faixas, mas sem vínculo com a música
      // removida: autosave não cria projeto dela sozinho.
      if (deskFromLiveOnlyRef.current) {
        currentProjectId.current = null;
      }
    }
    preloadCache.current.delete(song.id);
    songSettings.current.delete(song.id);
    setLiveSongs(next);
    liveRef.current.songs = next;
    setLiveIndex(
      next.length === 0
        ? null
        : loadedIndexAfterChange(
            next,
            loadedSongId.current,
            liveRef.current.index ?? index
          )
    );
    const storageId = song.projectId;
    const stillUsed =
      storageId !== null &&
      next.some((s) => s.projectId === storageId);
    if (storageId && !stillUsed) {
      void (async () => {
        let orphanLiveOnly = isLiveOnlyStorageId(storageId);
        if (!orphanLiveOnly) {
          try {
            const metas = await listStoredProjects(true);
            orphanLiveOnly =
              metas.find((m) => m.id === storageId)?.liveOnly === true;
          } catch {
            orphanLiveOnly = false;
          }
        }
        if (!orphanLiveOnly) return;
        saveQueueRef.current.invalidate(storageId);
        await saveQueueRef.current
          .enqueue(() => deleteStoredProject(storageId))
          .catch(() => undefined);
      })();
    }
  };

  const handleSongFiles = async (files: FileList | null) => {
    const action = pendingSongFiles.current;
    pendingSongFiles.current = null;
    // Captura os arquivos ANTES de limpar o input: limpar esvazia o
    // FileList e a seleção se perderia.
    const selected = files ? Array.from(files) : [];
    if (liveFileInputRef.current) liveFileInputRef.current.value = "";
    if (selected.length === 0 || !action) return;
    if (
      action.type === "add" &&
      !canAddToLiveLibrary(liveRef.current.songs.length)
    ) {
      showStatus("error", LIVE_LIBRARY_FULL_MESSAGE);
      return;
    }
    setLiveLoading(action.type === "add" ? "nova música" : "reimportação");
    try {
      const measured = await measureSongFiles(selected);
      if (measured.valid.length === 0) {
        showStatus(
          "error",
          `Nenhum áudio válido selecionado. ${measured.report.join(" ")}`
        );
        return;
      }
      if (action.type === "add") {
        const song: LiveSong = {
          id: newId(),
          name: `Música ${liveRef.current.songs.length + 1}`,
          files: measured.valid,
          fileNames: measured.valid.map((f) => f.name),
          duration: measured.duration,
          memoryBytes: measured.memory,
          needsImport: false,
          projectId: null,
          coverUrl: null,
          coverManual: false,
          coverAutoName: null,
        };
        setLiveSongs((old) => [...old, song]);
        void persistLiveSongAudios(song, measured.valid);
        showStatus(
          "success",
          `“${song.name}” entrou na biblioteca de arquivos prontos com ${measured.valid.length} faixa(s) (${formatTime(measured.duration)}). Renomeie na lista se quiser.${measured.report.length ? ` ${measured.report.join(" ")}` : ""}`
        );
      } else {
        setLiveSongs((old) =>
          old.map((s) =>
            s.id === action.id
              ? {
                  ...s,
                  files: measured.valid,
                  fileNames: measured.valid.map((f) => f.name),
                  duration: measured.duration,
                  memoryBytes: measured.memory,
                  needsImport: false,
                }
              : s
          )
        );
        const reimported = liveRef.current.songs.find(
          (s) => s.id === action.id
        );
        if (reimported) void persistLiveSongAudios(reimported, measured.valid);
        preloadCache.current.delete(action.id);
        showStatus(
          "success",
          `Arquivos reimportados: ${measured.valid.length} faixa(s) prontas.${measured.report.length ? ` ${measured.report.join(" ")}` : ""}`
        );
      }
    } finally {
      setLiveLoading(null);
    }
  };


  /* ---------- Exportar mixagem / faixas ----------
     Renderiza offline exatamente o que a pessoa ouve: volume, pan,
     mute/solo, master, BPM/tom aplicados (buffers transformados) e o
     plano de repetições finito. WAV é codificado pelo app; formato
     comprimido só entra se o MediaRecorder do aparelho gerar de
     verdade aquele mimeType (gravado em tempo real a ~192 kbps). */

  const exportMimeFor = (format: ExportFormat): string | null =>
    supportedExportMime(
      format,
      (mime) =>
        typeof MediaRecorder !== "undefined" &&
        MediaRecorder.isTypeSupported(mime)
    );

  const downloadBlob = (blob: Blob, fileName: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  /** Duração musical exportada (com repetições), ou null se infinito. */
  const exportMusicalDuration = (): number | null => {
    if (!repeatUsable) return duration;
    if (hasInfiniteBlock) return null;
    return buildRepeatProgram(0, duration, orderedBlocks, repeatFinish)
      .totalElapsed;
  };

  const renderExportBuffer = async (
    onlyTrackId: string | null,
    onProgress: (label: string) => void
  ): Promise<AudioBuffer> => {
    const musical = exportMusicalDuration();
    if (musical === null) {
      throw new Error(
        "O plano de repetições está em infinito: para exportar, troque o último bloco para uma quantidade finita (1x a 10x) na página EDIÇÕES DO PROJETO (engrenagem da mesa)."
      );
    }
    if (needsTransform && !isTransformQualityReady()) {
      // No tempo real a reprodução não pré-calcula buffers; a
      // exportação gera os buffers ajustados agora, offline, com a
      // mesma qualidade (é o único caminho que ainda calcula antes).
      const context = getAudioContext();
      for (let i = 0; i < tracks.length; i++) {
        const track = tracks[i];
        if (!trackNeedsTransform(track)) continue;
        const entry = stretchedBuffers.current.get(track.id);
        if (entry?.key === transformKey && entry.quality) continue;
        const original = buffers.current.get(track.id);
        if (!original) continue;
        onProgress(
          `Calculando o ajuste de BPM/tom para exportar (${i + 1} de ${tracks.length}: ${track.name})…`
        );
        const copies = Array.from(
          { length: original.numberOfChannels },
          (_, ch) => Float32Array.from(original.getChannelData(ch))
        );
        const transformed = await transformChannelsAsync(copies, {
          durationRatio: clipOf(track).stretch / playbackRate,
          semitones: effectiveSemitones,
        });
        if (!transformed) continue;
        const buffer = context.createBuffer(
          original.numberOfChannels,
          Math.max(1, transformed[0]?.length ?? 1),
          original.sampleRate
        );
        transformed.forEach((data, ch) => {
          buffer.getChannelData(ch).set(data.subarray(0, buffer.length));
        });
        const ready = { key: transformKey, buffer, quality: true as const };
        stretchedBuffers.current.set(track.id, ready);
        transformCache.current.set(`${track.id}|${transformKey}`, ready);
      }
    }
    const rate = playbackRate;
    const sampleRate = getAudioContext().sampleRate;
    const seconds = Math.max(0.1, musical / rate);
    const offline = new OfflineAudioContext(
      2,
      Math.ceil(seconds * sampleRate),
      sampleRate
    );
    const master = offline.createGain();
    master.gain.value = onlyTrackId ? 1 : volumeMaster;
    if (onlyTrackId) {
      master.connect(offline.destination);
    } else {
      const masterFxChain = createFxChain(offline, masterFx);
      master.connect(masterFxChain.input);
      masterFxChain.output.connect(offline.destination);
    }
    const program = repeatUsable
      ? buildRepeatProgram(0, duration, orderedBlocks, repeatFinish)
      : null;
    const plan: PlaybackPlan | null = program
      ? {
          program,
          finish: repeatFinish,
          trackKeys: Object.fromEntries(
            tracks.map((t) => [t.id, t.sourceName.toLowerCase()])
          ),
          trackNames: Object.fromEntries(tracks.map((t) => [t.id, t.name])),
          applies: {},
        }
      : null;
    const hasSolo = tracks.some((t) => t.solo && !t.mute);
    tracks
      .filter((t) => !onlyTrackId || t.id === onlyTrackId)
      .forEach((track) => {
        const originalBuffer = buffers.current.get(track.id);
        if (!originalBuffer) return;
        const buffer = trackNeedsTransform(track)
          ? stretchedBuffers.current.get(track.id)?.buffer ?? originalBuffer
          : originalBuffer;
        const planGain = offline.createGain();
        const fadeGain = offline.createGain();
        const gain = offline.createGain();
        const pan = createPanChain(offline, track.pan, buffer.numberOfChannels);
        const audible =
          onlyTrackId !== null || (!track.mute && (!hasSolo || track.solo));
        gain.gain.value = audible ? track.volume : 0;
        const fx = createFxChain(offline, fxForTrack(track));
        planGain.connect(fadeGain);
        fadeGain.connect(gain);
        gain.connect(fx.input);
        fx.output.connect(pan.input);
        pan.output.connect(master);
        const clip = clipOf(track);
        const clipEnd = clipSpan(clip).end;
        const executed = program?.executedBlocks ?? [];
        const appliesBlocks = executed.map(
          (block) =>
            (!repeatSelectedOnly || track.repeat) &&
            block.region.end <= clipEnd
        );
        if (plan && program) {
          plan.applies[track.id] = appliesBlocks;
          planGain.gain.value = planGainValue(
            plan,
            track.id,
            programPhaseAtElapsed(program, 0)
          );
          program.segments.forEach((seg) => {
            if (seg.elapsedStart <= 0) return;
            const phase =
              seg.blockIndex === null || seg.pass === null
                ? null
                : {
                    blockIndex: seg.blockIndex,
                    pass: seg.pass,
                    patternIndex: seg.patternIndex,
                  };
            const at = seg.elapsedStart / rate;
            const value = planGainValue(plan, track.id, phase);
            planGain.gain.setValueAtTime(
              planGainValue(
                plan,
                track.id,
                programPhaseAtElapsed(program, Math.max(0, seg.elapsedStart - 0.001))
              ),
              Math.max(0, at - 0.02)
            );
            planGain.gain.linearRampToValueAtTime(value, at + 0.02);
          });
        }
        const makeSource = () => {
          const source = offline.createBufferSource();
          source.buffer = buffer;
          source.playbackRate.value = 1;
          source.connect(planGain);
          return source;
        };
        if (!program) {
          scheduleFade(
            fadeGain.gain,
            clip,
            [{ elapsedStart: 0, musicalStart: 0, musicalEnd: duration }],
            duration,
            0,
            rate
          );
          // Bloco editado: começa no offset, do corte inicial ao final
          // (buffer já esticado pelo fator da faixa).
          makeSource().start(
            clip.offset / rate,
            (clip.trimStart * clip.stretch) / rate,
            ((clip.trimEnd - clip.trimStart) * clip.stretch) / rate
          );
        } else {
          const trackProgram = buildRepeatProgram(
            0,
            clipEnd,
            executed.filter((_, i) => appliesBlocks[i]),
            "continue"
          );
          const timelineSegs = trackProgram.segments
            .filter((seg) => !seg.infinite && seg.elapsedStart < musical)
            .map((seg) => {
              const cappedEnd = Math.min(seg.elapsedEnd, musical);
              return {
                elapsedStart: seg.elapsedStart,
                musicalStart: seg.musicalStart,
                musicalEnd: Math.min(
                  seg.musicalStart + (cappedEnd - seg.elapsedStart),
                  clipEnd
                ),
              };
            })
            .filter((seg) => seg.musicalEnd > seg.musicalStart);
          scheduleFade(fadeGain.gain, clip, timelineSegs, musical, 0, rate);
          mapClipSegments(timelineSegs, clip).forEach((seg) => {
            const source = makeSource();
            if (seg.loopUntilElapsed !== undefined) {
              // Voltas completas agrupadas do padrão: loop até o
              // fim do grupo, sem cortar a exportação no 1º ciclo.
              source.loop = true;
              source.loopStart = (seg.musicalStart * clip.stretch) / rate;
              source.loopEnd = (seg.musicalEnd * clip.stretch) / rate;
              source.start(
                seg.elapsedStart / rate,
                (seg.musicalStart * clip.stretch) / rate
              );
              source.stop(seg.loopUntilElapsed / rate);
            } else {
              source.start(
                seg.elapsedStart / rate,
                (seg.musicalStart * clip.stretch) / rate,
                ((seg.musicalEnd - seg.musicalStart) * clip.stretch) / rate
              );
            }
          });
        }
      });
    // Voz guia gravada pela pessoa entra na mixagem exportada; a voz
    // sintetizada do aparelho não pode ser gravada no arquivo.
    if (
      onlyTrackId === null &&
      voiceGuide.enabled &&
      voiceGuide.announceDuringPlayback &&
      voiceGuide.voiceKind === "minha" &&
      !voiceGuide.mute
    ) {
      for (const ann of announcementsRef.current) {
        if (ann.deleted) continue;
        const buffer = await decodeRecording(recordingKeyFor(ann));
        if (!buffer) continue;
        const source = offline.createBufferSource();
        source.buffer = buffer;
        // Exportação: a voz gravada entra natural, sem o tom aplicado
        // às outras faixas; só a posição acompanha o BPM.
        const natural = guideVoiceTransform({
          semitones: effectiveSemitones,
          playbackRate: rate,
        });
        source.playbackRate.value = natural.playbackRate;
        source.detune.value = natural.detuneCents;
        const gain = offline.createGain();
        gain.gain.value = voiceGuide.volume;
        const pan = createPanChain(offline, voiceGuide.pan, buffer.numberOfChannels);
        source.connect(gain);
        gain.connect(pan.input);
        pan.output.connect(master);
        source.start(guideAnnouncementStartSeconds(ann.time, rate));
      }
    }
    if (pad.enabled && !onlyTrackId) {
      // PAD ligado entra na mixagem exportada, no tom resultante e
      // com fade nas pontas (avisado no cartão de exportar).
      const padGain = offline.createGain();
      padGain.gain.value = pad.mute ? 0 : pad.volume;
      const padPan = createPanChain(offline, pad.pan, 2);
      const padFxChain = createFxChain(offline, padFx);
      padGain.connect(padFxChain.input);
      padFxChain.output.connect(padPan.input);
      padPan.output.connect(master);
      const graph = buildPadGraph(offline, padRootPc, padMode, padGain, pad.padType);
      const fade = Math.min(1.2, seconds / 4);
      graph.envelope.gain.setValueAtTime(0, 0);
      graph.envelope.gain.linearRampToValueAtTime(0.55, fade);
      graph.envelope.gain.setValueAtTime(0.55, Math.max(fade, seconds - fade));
      graph.envelope.gain.linearRampToValueAtTime(0, seconds);
      graph.stop(seconds + 0.1);
    }
    onProgress("Renderizando a mixagem…");
    return offline.startRendering();
  };

  const encodeExportBlob = async (
    rendered: AudioBuffer,
    format: ExportFormat,
    onProgress: (label: string) => void
  ): Promise<Blob> => {
    if (format.id === "wav") {
      onProgress("Codificando o WAV…");
      const channels = Array.from(
        { length: rendered.numberOfChannels },
        (_, ch) => rendered.getChannelData(ch)
      );
      return new Blob([encodeWav(channels, rendered.sampleRate)], {
        type: "audio/wav",
      });
    }
    const mime = exportMimeFor(format);
    if (!mime) {
      throw new Error(
        `Este aparelho não consegue gerar ${format.label}. Escolha WAV, que funciona em todo aparelho.`
      );
    }
    // Comprimido: grava a renderização em tempo real pelo
    // MediaRecorder do navegador, sem tocar nos alto-falantes.
    const context = getAudioContext();
    await context.resume();
    const destination = context.createMediaStreamDestination();
    const recorder = new MediaRecorder(destination.stream, {
      mimeType: mime,
      audioBitsPerSecond: 192_000,
    });
    const chunks: Blob[] = [];
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) chunks.push(event.data);
    };
    const done = new Promise<Blob>((resolve, reject) => {
      recorder.onstop = () =>
        resolve(new Blob(chunks, { type: mime.split(";")[0] }));
      recorder.onerror = () =>
        reject(new Error(`Falha ao gerar ${format.label} neste aparelho.`));
    });
    const source = context.createBufferSource();
    source.buffer = rendered;
    source.connect(destination);
    const startedAt = performance.now();
    const timer = window.setInterval(() => {
      const pct = Math.min(
        99,
        Math.round(((performance.now() - startedAt) / 1000 / rendered.duration) * 100)
      );
      onProgress(
        `Gerando ${format.label} em tempo real… ${pct}% (mantenha a tela aberta)`
      );
    }, 500);
    recorder.start(250);
    source.start();
    source.onended = () => {
      window.setTimeout(() => recorder.stop(), 150);
    };
    try {
      return await done;
    } finally {
      window.clearInterval(timer);
    }
  };

  const exportMix = async (separateTracks: boolean) => {
    if (exporting) return;
    if (tracks.some((t) => t.loading)) {
      showStatus("info", "Aguarde as faixas terminarem de carregar para exportar a mixagem completa.");
      return;
    }
    if (tracks.length === 0) {
      showStatus("error", "Importe pelo menos uma faixa para exportar.");
      return;
    }
    const format = exportFormatById(exportFormatId);
    if (!exportMimeFor(format)) {
      showStatus(
        "error",
        `Este aparelho não consegue gerar ${format.label}. Escolha WAV, que funciona em todo aparelho.`
      );
      return;
    }
    const baseName = exportName.trim() || projectName;
    try {
      if (!separateTracks) {
        setExporting("Renderizando a mixagem…");
        const rendered = await renderExportBuffer(null, setExporting);
        const blob = await encodeExportBlob(rendered, format, setExporting);
        const fileName = exportFileName(baseName, format);
        downloadBlob(blob, fileName);
        showStatus(
          "success",
          `Mixagem exportada: ${fileName} (${formatMemory(blob.size)}, ${formatTime(rendered.duration)}). Veja nos Downloads/arquivos do aparelho.${repeatDecision.warning ? ` ${repeatDecision.warning}` : ""}`
        );
      } else {
        for (let i = 0; i < tracks.length; i++) {
          const track = tracks[i];
          setExporting(
            `Exportando faixa ${i + 1} de ${tracks.length}: ${track.name}…`
          );
          const rendered = await renderExportBuffer(track.id, setExporting);
          const blob = await encodeExportBlob(rendered, format, setExporting);
          downloadBlob(blob, exportFileName(track.name, format));
          // Pausa curta entre downloads para o navegador não bloquear.
          await new Promise((resolve) => window.setTimeout(resolve, 600));
        }
        showStatus(
          "success",
          `${tracks.length} faixa(s) exportada(s) em ${format.label}, uma por arquivo. Se o navegador pedir, permita vários downloads.${repeatDecision.warning ? ` ${repeatDecision.warning}` : ""}`
        );
      }
    } catch (error) {
      showStatus(
        "error",
        error instanceof Error
          ? error.message
          : "Não foi possível exportar neste aparelho."
      );
    } finally {
      setExporting(null);
    }
  };

  // Pronto para ouvir = ajuste com qualidade gerado. Não existe
  // estágio de qualidade menor nem caminho acoplado.
  const isTransformReady = (atPosition?: number): boolean =>
    !needsTransform ||
    tracks.filter(trackNeedsTransform).every((track) => {
      const entry = stretchedBuffers.current.get(track.id);
      if (entry?.key !== transformKey) return false;
      if (entry.quality || atPosition === undefined) return true;
      // Janela inicial: só entra se a posição está no trecho pronto.
      return (
        atPosition >= (entry.coveredFrom ?? 0) &&
        atPosition <= (entry.coveredUntil ?? 0) - 0.5
      );
    });
  const isTransformQualityReady = (): boolean =>
    !needsTransform ||
    tracks.filter(trackNeedsTransform).every((track) => {
      const entry = stretchedBuffers.current.get(track.id);
      return entry?.key === transformKey && entry.quality;
    });

  const playAudio = async (
    startOverride?: number,
    reason?: string
  ): Promise<void> => {
    if (tracks.length === 0 || tracks.every((t) => t.loading)) {
      showStatus(
        "error",
        tracks.length === 0
          ? "Importe pelo menos uma faixa de áudio para tocar."
          : "A primeira faixa ainda está carregando; o play libera assim que ela ficar pronta."
      );
      return;
    }
    // Plano incompleto/inválido não trava o play: toca a música
    // normal e o aviso final diz o que falta corrigir.
    if (repeatDecision.autoDisable) {
      // Desativar não pode reiniciar a reprodução nem sobrescrever o aviso.
      suppressRestartRef.current = true;
      setRepeatEnabled(false);
    }
    const repeatWarning = repeatDecision.warning;

    const longest = duration;
    let startAt = Math.max(0, startOverride ?? position);
    if (startAt >= longest) {
      if (startOverride !== undefined) {
        showStatus(
          "error",
          `A posição ${formatTime(startAt)} está além da duração (${formatTime(longest)}).`
        );
        return;
      }
      startAt = 0;
    }

    // Programação inteira congelada no play: blocos ordenados pela
    // posição; bloco cuja área já passou não executa neste play.
    const program = repeatUsable
      ? buildRepeatProgram(startAt, longest, orderedBlocks, repeatFinish)
      : null;
    const plan: PlaybackPlan | null = program
      ? {
          program,
          finish: repeatFinish,
          trackKeys: Object.fromEntries(
            tracks.map((t) => [t.id, t.sourceName.toLowerCase()])
          ),
          trackNames: Object.fromEntries(tracks.map((t) => [t.id, t.name])),
          applies: {},
        }
      : null;
    const wall = program
      ? program.totalElapsed
      : Math.max(0, longest - startAt);

    const context = getAudioContext();
    // Tempo real primeiro: com AudioWorklet, a mudança de BPM/tom não
    // pré-calcula nada — o play começa já e mexer nos controles reflete
    // em fração de segundo. Sem worklet (ou memória demais para a cópia
    // dos dados), cai para os buffers calculados, sem acoplar.
    const useRealtime =
      needsTransform &&
      realtimeMemoryOk &&
      (await ensureRealtime(context));
    // Sem caminho acoplado: playbackRate muda velocidade E tom juntos,
    // então ele nunca é o que o usuário ouve. No cálculo prévio, se o
    // ajuste ainda não ficou pronto, o play aguarda com feedback claro.
    const transformReady =
      useRealtime || !needsTransform || isTransformReady(startAt);
    if (!transformReady) {
      pendingPlay.current = { startAt, reason: repeatWarning ?? reason };
      showStatus(
        "info",
        "Ajustando as faixas com BPM e tom independentes… o play começa assim que ficar pronto, sem mudar o que não deve mudar."
      );
      return;
    }
    const transformQuality = useRealtime || isTransformQualityReady();

    try {
      await context.resume();
    } catch {
      showStatus("error", "O navegador bloqueou o áudio. Toque em TOCAR novamente.");
      return;
    }

    stopMetronome();
    stopSources();
    pruneRealtimeNodes();
    const rate = playbackRate;
    const hasSolo =
      tracks.some((t) => t.solo && !t.mute) ||
      (voiceGuide.enabled && voiceGuide.solo && !voiceGuide.mute);
    // Folga proporcional ao nº de faixas: montar a cadeia de cada
    // uma leva tempo no celular; sem folga, as últimas faixas
    // nasciam atrasadas em relação às primeiras (ruído/flam no
    // começo do play). Com a folga, todas começam juntas.
    const startLead = Math.min(
      0.3,
      (useRealtime ? 0.05 : 0.07) + tracks.length * 0.012
    );
    const ctxStart = context.currentTime + startLead;
    if (useRealtime) {
      setStretching(null);
      setStretchError(null);
      setAppliedTransform({
        key: transformKey,
        bpm: currentEffectiveBpm,
        semitones: effectiveSemitones,
        quality: true,
      });
    }

    tracks.forEach((track) => {
      const originalBuffer = buffers.current.get(track.id);
      if (!originalBuffer) return;
      const clip = clipOf(track);
      const trackNeeds = trackNeedsTransform(track);
      const buffer =
        trackNeeds && transformReady
          ? stretchedBuffers.current.get(track.id)?.buffer ?? originalBuffer
          : originalBuffer;
      const planGain = context.createGain();
      const fadeGain = context.createGain();
      const gain = context.createGain();
      const pan = createPanChain(context, track.pan, buffer.numberOfChannels);
      const analyser = context.createAnalyser();
      analyser.fftSize = 512;
      const audible = !track.mute && (!hasSolo || track.solo);
      gain.gain.value = audible ? track.volume : 0;
      const output = createOutputRouter(
        context,
        routeForTrack(track),
        maxOutputChannelsRef.current
      );
      const fx = createFxChain(context, fxForTrack(track));
      planGain.connect(fadeGain);
      fadeGain.connect(gain);
      gain.connect(fx.input);
      fx.output.connect(pan.input);
      // Pan -> roteador de saída -> master; o medidor da faixa
      // escuta de lado (ganho 0), fora da série do som.
      pan.output.connect(output.input);
      output.output.connect(masterGainRef.current!);
      const analyserSink = context.createGain();
      analyserSink.gain.value = 0;
      pan.output.connect(analyser);
      analyser.connect(analyserSink);
      analyserSink.connect(masterGainRef.current!);
      nodes.current.set(track.id, { planGain, gain, fx, pan, output, analyser });

      // A faixa repete um bloco se o RPT permite e ela alcança o fim
      // da área; quem não repete toca a música normalmente, sem o
      // plano calar a faixa naquele bloco.
      const clipEnd = clipSpan(clip).end;
      const executed = program?.executedBlocks ?? [];
      const appliesBlocks = executed.map(
        (block) =>
          (!repeatSelectedOnly || track.repeat) &&
          block.region.end <= clipEnd
      );
      if (plan && program) {
        plan.applies[track.id] = appliesBlocks;
        planGain.gain.value = planGainValue(
          plan,
          track.id,
          programPhaseAtElapsed(program, 0)
        );
      }

      const sources: AudioBufferSourceNode[] = [];
      if (startAt < clipEnd) {
        // Trechos musicais desta faixa (com ou sem plano de
        // repetições): os mesmos alimentam o buffer calculado e o
        // motor em tempo real, então repetir/seek/fim não mudam.
        type AudioSeg = RealtimeSegment;
        let audioSegs: AudioSeg[] = [];
        if (!program) {
          audioSegs = [
            {
              elapsedStart: 0,
              musicalStart: startAt,
              musicalEnd: Math.min(clipEnd, startAt + wall),
            },
          ];
        } else {
          // Linha do tempo desta faixa: só os blocos que ela repete;
          // o fim "parar" é imposto pelo teto do relógio da programação.
          const trackProgram = buildRepeatProgram(
            startAt,
            clipEnd,
            executed.filter((_, i) => appliesBlocks[i]),
            "continue"
          );
          audioSegs = [];
          trackProgram.segments.forEach((seg) => {
            if (seg.elapsedStart >= wall) return;
            const cappedElapsedEnd = Math.min(seg.elapsedEnd, wall);
            const musicalEnd = seg.infinite
              ? seg.musicalEnd
              : Math.min(
                  seg.musicalStart + (cappedElapsedEnd - seg.elapsedStart),
                  clipEnd
                );
            if (!seg.infinite && musicalEnd <= seg.musicalStart) return;
            const prev = audioSegs[audioSegs.length - 1];
            // Trechos musicais contínuos viram uma fonte só (sem corte).
            if (
              prev &&
              !prev.infinite &&
              !seg.infinite &&
              Math.abs(prev.musicalEnd - seg.musicalStart) < 1e-9 &&
              Math.abs(
                prev.elapsedStart + (prev.musicalEnd - prev.musicalStart) -
                  seg.elapsedStart
              ) < 1e-9
            ) {
              prev.musicalEnd = musicalEnd;
            } else {
              audioSegs.push({
                musicalStart: seg.musicalStart,
                musicalEnd,
                elapsedStart: seg.elapsedStart,
                infinite: seg.infinite,
              });
            }
          });
        }
        // Fade da faixa: envelope no ganho a partir dos trechos da
        // pistas (antes de virar trechos do arquivo).
        scheduleFade(fadeGain.gain, clip, audioSegs, wall, ctxStart, rate);
        // Bloco editado: trechos das pistas viram trechos do
        // arquivo (offset/corte/esticamento), para os dois motores
        // tocarem igual.
        audioSegs = mapClipSegments(audioSegs, clip);
        if (useRealtime && trackNeeds) {
          // Motor em tempo real só para a faixa com efeito: lê os
          // dados originais dela e
          // aplica andamento/tom em fluxo, com os mesmos trechos.
          // Faixa esticada: taxa dividida pelo fator e elapsed dos
          // trechos na mesma razão — duração muda, tom não.
          const node = realtimeNodeFor(context, track.id, originalBuffer);
          node.connect(planGain);
          activeRealtimeNodes.current.set(node, clip.stretch);
          node.port.postMessage({
            type: "start",
            segments: audioSegs.map((seg) => ({
              ...seg,
              elapsedStart: seg.elapsedStart / clip.stretch,
              loopUntilElapsed:
                seg.loopUntilElapsed !== undefined
                  ? seg.loopUntilElapsed / clip.stretch
                  : undefined,
              loopPeriod:
                seg.loopPeriod !== undefined
                  ? seg.loopPeriod / clip.stretch
                  : undefined,
            })),
            rate: rate / clip.stretch,
            semitones: effectiveSemitones,
            startFrame: Math.round(ctxStart * context.sampleRate),
          });
        } else {
          // Buffer já transformado com qualidade: playbackRate
          // sempre 1 e posições musicais divididas pela taxa do BPM.
          // O tom já vem no buffer; nada acopla velocidade e tom aqui.
          const posDivisor = rate;
          audioSegs.forEach((seg) => {
            const source = context.createBufferSource();
            source.buffer = buffer;
            source.playbackRate.value = 1;
            sources.push(source);
            // Buffer calculado já vem esticado pelo fator da faixa:
            // posição/duração dentro dele escalam pelo stretch.
            if (seg.loopPeriod) {
              // Pedaço de trecho infinito que cruza a volta do
              // padrão: uma fonte por período, no seu lugar, sem
              // sobrepor os outros pedaços. Horizonte de 2h /
              // 2000 períodos neste caminho (o motor em tempo real
              // não tem esse teto).
              const startWall = ctxStart + seg.elapsedStart / rate;
              const periodWall = seg.loopPeriod / rate;
              const pieceBuffer =
                ((seg.musicalEnd - seg.musicalStart) * clip.stretch) /
                posDivisor;
              const horizon = Math.min(2 * 60 * 60, periodWall * 2000);
              for (let t = 0; t < horizon; t += periodWall) {
                const pieceSource =
                  t === 0 ? source : context.createBufferSource();
                pieceSource.buffer = buffer;
                pieceSource.playbackRate.value = 1;
                pieceSource.connect(planGain);
                if (t !== 0) sources.push(pieceSource);
                pieceSource.start(
                  startWall + t,
                  (seg.musicalStart * clip.stretch) / posDivisor,
                  pieceBuffer
                );
              }
            } else if (seg.infinite || seg.loopUntilElapsed !== undefined) {
              source.connect(planGain);
              source.loop = true;
              source.loopStart = (seg.musicalStart * clip.stretch) / posDivisor;
              source.loopEnd = (seg.musicalEnd * clip.stretch) / posDivisor;
              source.start(
                ctxStart + seg.elapsedStart / rate,
                (seg.musicalStart * clip.stretch) / posDivisor
              );
              if (seg.loopUntilElapsed !== undefined) {
                // Voltas completas agrupadas: loop até o fim do grupo.
                source.stop(ctxStart + seg.loopUntilElapsed / rate);
              }
            } else {
              source.connect(planGain);
              source.start(
                ctxStart + seg.elapsedStart / rate,
                (seg.musicalStart * clip.stretch) / posDivisor,
                ((seg.musicalEnd - seg.musicalStart) * clip.stretch) /
                  posDivisor
              );
            }
          });
        }
      }
      sourcesByTrack.current.set(track.id, sources);
    });

    playback.current = {
      ctxStart,
      startAt,
      plan,
      wall,
      longest,
      configKey: repeatConfigKey(),
      rate,
      transformKey,
      transformQuality,
      realtime: useRealtime,
      realtimeAll: useRealtime && (rate !== 1 || effectiveSemitones !== 0),
      repeatKey: repeatOnlyKey(),
      originalBpm,
      beatsPerBar,
      subdivision,
      clickEnabled,
      offsetSeconds,
    };
    startClickScheduler(context, playback.current);
    startPlanScheduler(context, playback.current);
    setPosition(startAt);
    setPlaying(true);
    setPaused(false);
    showStatus(
      "info",
      repeatWarning ??
        reason ??
        (startAt > 0
          ? `Reproduzindo a partir de ${formatTime(startAt)}.`
          : "Reproduzindo...")
    );
  };

  const pauseAudio = () => {
    if (!playing) return;
    const pos = currentVisualPosition();
    stopSources();
    setPlaying(false);
    setPaused(true);
    setPosition(pos);
    showStatus("info", `Pausado em ${formatTime(pos)}. Toque em RETOMAR para continuar daí.`);
  };

  const stopPlayback = () => {
    if (advanceTimer.current !== null) {
      window.clearTimeout(advanceTimer.current);
      advanceTimer.current = null;
    }
    pendingLivePlay.current = null;
    pendingPlay.current = null;
    stopSources();
    setPlaying(false);
    setPaused(false);
    setPosition(0);
    showStatus("info", "Reprodução parada e posição zerada.");
  };

  // Mudou a configuração de repetição durante o play: reinicia da posição
  // atual com a nova configuração (fontes já criadas não mudam sozinhas).
  const playAudioRef = useRef(playAudio);
  playAudioRef.current = playAudio;

  // Edição de bloco durante o play: reinicia da posição atual já com o
  // bloco novo (as fontes antigas não mudam sozinhas).
  useEffect(() => {
    if (!restartAfterEdit.current) return;
    restartAfterEdit.current = false;
    if (playingRef.current) {
      void playAudioRef.current(
        currentVisualPosition(),
        "Edição aplicada; tocando da mesma posição."
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tracks]);

  // Música da setlist recém-carregada: toca assim que as faixas dela
  // entram no estado (play com o estado já atualizado).
  useEffect(() => {
    if (!pendingLivePlay.current || tracks.length === 0) return;
    const reason = pendingLivePlay.current;
    pendingLivePlay.current = null;
    void playAudioRef.current(0, reason);
  }, [tracks]);
  // Faixas que ficaram prontas durante o play (importação em segundo
  // plano) entram na reprodução em lote, da posição atual, sem a
  // pessoa precisar parar e dar play de novo. Com plano de repetições
  // ativo não reinicia (não bagunça a contagem das passagens): elas
  // entram no próximo play.
  useEffect(() => {
    if (joinPending === 0) return;
    if (!playingRef.current || playback.current?.plan) {
      setJoinPending(0);
      return;
    }
    // Lotes: durante a importação só entra a cada 4 faixas prontas
    // (reiniciar a cada faixa roubaria CPU do decode e picotaria o
    // som); ao terminar de importar, entram todas as que faltam.
    if (importing && joinPending < 4) return;
    const timer = window.setTimeout(() => {
      setJoinPending(0);
      if (!playingRef.current || playback.current?.plan) return;
      void playAudioRef.current(
        currentVisualPosition(),
        "Faixas novas entraram na reprodução."
      );
    }, 500);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [joinPending, importing]);
  const repeatKeyNow = repeatConfigKey();
  useEffect(() => {
    if (!playing || !playback.current) return;
    if (playback.current.configKey === repeatKeyNow) return;
    // Tempo real: BPM/tom/clique mudam ao vivo, sem reiniciar. Só uma
    // programação de repetições nova reinicia da posição atual.
    if (
      playback.current.realtime &&
      playback.current.repeatKey === repeatOnlyKey()
    ) {
      const pb = playback.current;
      pb.configKey = repeatKeyNow;
      pb.originalBpm = originalBpm;
      pb.beatsPerBar = beatsPerBar;
      pb.subdivision = subdivision;
      pb.clickEnabled = clickEnabled;
      pb.offsetSeconds = offsetSeconds;
      const context = audioContext.current;
      if (context) startClickScheduler(context, pb);
      return;
    }
    if (suppressRestartRef.current) {
      suppressRestartRef.current = false;
      if (playback.current) playback.current.configKey = repeatKeyNow;
      return;
    }
    const timer = setTimeout(() => {
      // A troca para o tempo real pode ter concluído neste intervalo:
      // BPM/tom já valem ao vivo, não reinicia de novo.
      if (
        playback.current?.realtime &&
        playback.current.repeatKey === repeatOnlyKey()
      ) {
        playback.current.configKey = repeatKeyNow;
        return;
      }
      // Se a nova transformação ainda está sendo gerada, quem reinicia
      // da posição atual é a conclusão da geração, não este timer.
      if (needsTransform && !realtimeActive && !isTransformReady()) return;
      const pos = currentVisualPosition();
      void playAudioRef.current(
        pos,
        `Configuração atualizada — reprodução reiniciada de ${formatTime(pos)}.`
      );
    }, 800);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repeatKeyNow, playing]);

  /* Geração dos buffers ajustados, sempre com qualidade (a antiga
     prévia rápida apagava o fundamental dos graves e foi removida).
     Para a mudança entrar rápido com faixas longas: processa primeiro
     a janela à frente da posição atual e ela entra audível, com o
     restante completando em trechos em segundo plano — mesmo núcleo,
     mesma qualidade, sem playbackRate acoplado. Ajuste já calculado
     volta do cache na hora. Workers em pool persistente; sem worker,
     cai para a thread principal. Mudar o valor de novo cancela a
     geração anterior: a última escolha vence. */
  const tracksRef = tracksRefEarly;
  tracksRef.current = tracks;
  // Só importação/remoção reinicia a geração; volume/pan/nome, não.
  const trackIdsKey = tracks.map((t) => t.id).join(",");
  const importingActive = importing !== null;
  useEffect(() => {
    // Durante a importação progressiva as faixas chegam uma a uma:
    // gerar o ajuste a cada chegada desperdiçaria CPU e atrasaria o
    // decode. Ao terminar, este efeito roda de novo (importingActive).
    if (importingActive) return;
    const restartIfPlaying = (reason: string) => {
      if (playingRef.current && playback.current) {
        const pos = currentVisualPosition();
        void playAudioRef.current(pos, reason);
      }
    };
    const key = transformKey;
    const rate = playbackRate;
    const semitonesNow = effectiveSemitones;
    const bpmNow = currentEffectiveBpm;
    const trackSnapshot = tracksRef.current;

    /* Mudança ao vivo no tempo real: atualiza os parâmetros dos nós
       que já estão tocando e reancora o relógio musical (posição,
       clique e plano de repetições acompanham a nova taxa sem salto).
       O som muda em fração de segundo, sem reiniciar a reprodução. */
    const applyLiveRealtime = () => {
      const pb = playback.current;
      const context = audioContext.current;
      if (!pb || !context) return;
      const applyTime = context.currentTime + 0.04;
      if (pb.rate !== rate) {
        const elapsedAtApply = (applyTime - pb.ctxStart) * pb.rate;
        pb.ctxStart = applyTime - elapsedAtApply / rate;
        pb.rate = rate;
      }
      pb.transformKey = key;
      pb.transformQuality = true;
      activeRealtimeNodes.current.forEach((nodeStretch, node) => {
        node.port.postMessage({
          type: "params",
          rate: rate / nodeStretch,
          semitones: semitonesNow,
          applyFrame: Math.round(applyTime * context.sampleRate),
        });
      });
      setStretching(null);
      setStretchError(null);
      setAppliedTransform({
        key,
        bpm: bpmNow,
        semitones: semitonesNow,
        quality: true,
      });
      // Clique e ganhos do plano reagendam com a nova taxa.
      window.setTimeout(() => {
        if (playback.current === pb && playingRef.current) {
          startClickScheduler(context, pb);
          startPlanScheduler(context, pb);
        }
      }, 50);
    };

    if (!needsTransform || tracks.length === 0) {
      setStretching(null);
      setStretchError(null);
      if (!needsTransform) {
        setAppliedTransform((prev) =>
          prev.key === transformKey && prev.quality
            ? prev
            : {
                key: transformKey,
                bpm: currentEffectiveBpm,
                semitones: effectiveSemitones,
                quality: true,
              }
        );
        // Desmarcou os dois durante o play: volta ao original na hora
        // (no tempo real, sem nem reiniciar: o motor entra em bypass).
        if (
          playingRef.current &&
          playback.current &&
          playback.current.transformKey !== transformKey
        ) {
          if (playback.current.realtime) {
            applyLiveRealtime();
          } else {
            restartIfPlaying(
              "Alterações de BPM e tom desligadas — som original."
            );
          }
        }
      }
      return;
    }

    if (realtimeMode === "unknown") {
      // Descobre se o aparelho tem AudioWorklet antes de gastar CPU
      // pré-calculando buffers que o tempo real dispensa.
      void ensureRealtime(getAudioContext());
      return;
    }
    if (realtimeActive) {
      setStretching(null);
      setStretchError(null);
      setAppliedTransform({
        key,
        bpm: bpmNow,
        semitones: semitonesNow,
        quality: true,
      });
      if (playingRef.current && playback.current) {
        if (
          playback.current.realtime &&
          (playback.current.realtimeAll || (rate === 1 && semitonesNow === 0))
        ) {
          if (playback.current.transformKey !== key) applyLiveRealtime();
        } else {
          // Estava tocando direto/calculado: troca para o tempo real
          // da posição atual, sem esperar cálculo nenhum.
          restartIfPlaying(
            "Tempo real ativo: BPM só na velocidade, tom só nos acordes."
          );
        }
      } else {
        // Parado: já envia os dados das faixas aos nós para o play
        // entrar instantâneo quando a pessoa tocar.
        const context = getAudioContext();
        pruneRealtimeNodes();
        for (const track of trackSnapshot) {
          const buffer = buffers.current.get(track.id);
          if (buffer) realtimeNodeFor(context, track.id, buffer);
        }
        const pending = pendingPlay.current;
        if (pending) {
          pendingPlay.current = null;
          void playAudioRef.current(pending.startAt, pending.reason);
        }
      }
      return;
    }
    // Fallback (sem AudioWorklet ou memória demais): cálculo prévio
    // com janela inicial + cache, como antes, sem acoplar.

    const applyNow = (quality: boolean, reason: string) => {
      setAppliedTransform({ key, bpm: bpmNow, semitones: semitonesNow, quality });
      const pending = pendingPlay.current;
      if (pending) {
        pendingPlay.current = null;
        void playAudioRef.current(pending.startAt, pending.reason);
      } else if (
        playingRef.current &&
        playback.current &&
        (playback.current.transformKey !== key ||
          (quality && !playback.current.transformQuality))
      ) {
        restartIfPlaying(reason);
      }
    };

    // Cache: voltar a um ajuste já calculado entra na hora, sem gerar.
    let allCached = trackSnapshot.length > 0;
    for (const track of trackSnapshot.filter(trackNeedsTransform)) {
      const current = stretchedBuffers.current.get(track.id);
      if (current?.key === key && current.quality) continue;
      const cached = transformCache.current.get(`${track.id}|${key}`);
      if (cached) {
        stretchedBuffers.current.set(track.id, cached);
      } else {
        allCached = false;
      }
    }
    if (allCached) {
      setStretching(null);
      setStretchError(null);
      applyNow(true, "Ajuste aplicado: BPM só na velocidade, tom só nos acordes.");
      return;
    }

    const generation = ++stretchGeneration.current;
    setStretchError(null);
    setStretching({
      done: 0,
      total: trackSnapshot.length,
      percent: 0,
      waiting: true,
    });

    // Pool persistente: workers sobrevivem entre gerações; só são
    // encerrados para cancelar trabalho obsoleto ou após erro.
    const stopWorkers = () => {
      workerPool.current.workers.forEach((w) => w.terminate());
      workerPool.current.workers = [];
      if (workerPool.current.url) {
        URL.revokeObjectURL(workerPool.current.url);
        workerPool.current.url = null;
      }
    };
    const getWorkers = (wanted: number): Worker[] => {
      const pool = workerPool.current;
      if (!pool.url) {
        pool.url = URL.createObjectURL(
          new Blob([transformWorkerSource()], { type: "text/javascript" })
        );
      }
      const size = Math.min(
        8,
        wanted,
        navigator.hardwareConcurrency || 2
      );
      while (pool.workers.length < size) {
        pool.workers.push(new Worker(pool.url));
      }
      return pool.workers.slice(0, size);
    };

    /* Janela inicial: com faixas longas, processa primeiro o trecho à
       frente da posição atual (30s musicais) de todas as faixas e a
       mudança entra audível; o restante completa em trechos seguintes,
       na ordem em que será ouvido. Com plano de repetições ativo ou
       música curta, gera tudo de uma vez (sem risco de trecho vazio
       ao repetir/voltar). */
    const totalDuration = Math.max(
      0,
      ...trackSnapshot.map((t) => t.duration)
    );
    const useWindow = !repeatUsable && totalDuration > 45;
    type Chunk = { a: number; b: number };
    const chunks: Chunk[] = [];
    if (!useWindow) {
      chunks.push({ a: 0, b: totalDuration });
    } else {
      const startPos = Math.min(
        totalDuration,
        Math.max(
          0,
          playingRef.current && playback.current
            ? currentVisualPosition()
            : position
        )
      );
      const firstA = Math.max(0, Math.min(startPos - 1, totalDuration - 15));
      const firstB = Math.min(totalDuration, firstA + 15);
      chunks.push({ a: firstA, b: firstB });
      for (let a = firstB; a < totalDuration; a += 30) {
        chunks.push({ a, b: Math.min(totalDuration, a + 30) });
      }
      for (let a = 0; a < firstA; a += 30) {
        chunks.push({ a, b: Math.min(firstA, a + 30) });
      }
    }

    const missing = trackSnapshot.filter((track) => {
      if (!trackNeedsTransform(track)) return false;
      const entry = stretchedBuffers.current.get(track.id);
      return entry?.key !== key || !entry.quality;
    });
    // Buffers parciais (comprimento final, trecho pronto preenchido).
    const partials = new Map<string, AudioBuffer>();
    const context = getAudioContext();
    for (const track of missing) {
      const original = buffers.current.get(track.id);
      if (!original) continue;
      const length = Math.max(
        1,
        Math.round((original.length * clipOf(track).stretch) / rate)
      );
      partials.set(
        track.id,
        context.createBuffer(original.numberOfChannels, length, original.sampleRate)
      );
    }

    type Task = { track: Track; chunkIndex: number; a: number; b: number };
    const tasks: Task[] = [];
    chunks.forEach((chunk, chunkIndex) => {
      for (const track of missing) {
        if (chunk.a < track.duration) {
          tasks.push({ track, chunkIndex, a: chunk.a, b: Math.min(chunk.b, track.duration) });
        }
      }
    });
    const totalWork = tasks.reduce((sum, t) => sum + (t.b - t.a), 0) || 1;
    let doneWork = 0;
    let appliedEntry = false;
    let coveredUntil = chunks[0]?.b ?? totalDuration;
    const chunkRemaining = chunks.map(
      (_, i) => tasks.filter((t) => t.chunkIndex === i).length
    );

    const report = () => {
      if (stretchGeneration.current !== generation) return;
      setStretching({
        done: Math.round(doneWork),
        total: Math.round(totalWork),
        percent: Math.min(100, Math.round((doneWork / totalWork) * 100)),
        waiting: false,
        applied: appliedEntry,
      });
    };

    const placeChunk = (
      track: Track,
      chunk: Chunk,
      sliceStart: number,
      transformed: Float32Array[]
    ) => {
      const buffer = partials.get(track.id);
      const original = buffers.current.get(track.id);
      if (!buffer || !original) return;
      const sr = original.sampleRate;
      const trackStretch = clipOf(track).stretch;
      const trim = Math.round(((chunk.a - sliceStart) * trackStretch) / rate * sr);
      const offset = Math.round(((chunk.a * trackStretch) / rate) * sr);
      const placeLength = Math.min(
        Math.round((((chunk.b - chunk.a) * trackStretch) / rate) * sr),
        buffer.length - offset
      );
      if (placeLength <= 0) return;
      const fade = Math.min(Math.round(0.05 * sr), placeLength);
      transformed.forEach((data, ch) => {
        const target = buffer.getChannelData(ch);
        for (let i = 0; i < placeLength; i++) {
          const sample = data[trim + i] ?? 0;
          // Crossfade curto na emenda com o trecho anterior já pronto.
          if (chunk.a > 0 && i < fade && target[offset + i] !== 0) {
            const t = i / fade;
            target[offset + i] = target[offset + i] * (1 - t) + sample * t;
          } else {
            target[offset + i] = sample;
          }
        }
      });
    };

    const onChunkComplete = (chunkIndex: number) => {
      if (stretchGeneration.current !== generation) return;
      const chunk = chunks[chunkIndex];
      const isLast = chunkIndex === chunks.length - 1;
      if (useWindow && chunkIndex === 0 && !appliedEntry) {
        // Janela inicial pronta em todas as faixas: entra audível.
        appliedEntry = true;
        coveredUntil = chunk.b;
        for (const track of missing) {
          const buffer = partials.get(track.id);
          if (buffer) {
            stretchedBuffers.current.set(track.id, {
              key,
              buffer,
              quality: false,
              coveredFrom: chunk.a,
              coveredUntil: chunk.b,
            });
          }
        }
        report();
        applyNow(
          false,
          "Mudança aplicada: BPM só na velocidade, tom só nos acordes. Completando o restante em segundo plano."
        );
        return;
      }
      if (useWindow && !isLast) {
        // Estende a cobertura contígua a partir da janela inicial.
        if (Math.abs(chunk.a - coveredUntil) < 0.01) {
          coveredUntil = chunk.b;
          for (const track of missing) {
            const entry = stretchedBuffers.current.get(track.id);
            if (entry?.key === key && !entry.quality) {
              entry.coveredUntil = coveredUntil;
            }
          }
          // Se a reprodução está perto do fim do trecho pronto, troca
          // para o buffer estendido antes de qualquer silêncio.
          if (
            playingRef.current &&
            playback.current?.transformKey === key &&
            currentVisualPosition() > coveredUntil - 38
          ) {
            restartIfPlaying(
              "Mudança aplicada: BPM só na velocidade, tom só nos acordes."
            );
          }
        }
      }
    };

    const runTask = async (
      task: Task,
      viaWorker: Worker | null
    ): Promise<void> => {
      const original = buffers.current.get(task.track.id);
      if (!original) {
        doneWork += task.b - task.a;
        chunkRemaining[task.chunkIndex] -= 1;
        if (chunkRemaining[task.chunkIndex] === 0) {
          onChunkComplete(task.chunkIndex);
        }
        return;
      }
      const sr = original.sampleRate;
      const sliceStart = Math.max(0, task.a - 0.75);
      const sliceEnd = Math.min(task.track.duration, task.b + 0.75);
      const from = Math.floor(sliceStart * sr);
      const to = Math.min(original.length, Math.ceil(sliceEnd * sr));
      const copies = Array.from(
        { length: original.numberOfChannels },
        (_, ch) => Float32Array.from(original.getChannelData(ch).subarray(from, to))
      );
      let transformed: Float32Array[];
      if (viaWorker) {
        transformed = await new Promise<Float32Array[]>((resolve, reject) => {
          const onMessage = (event: MessageEvent) => {
            viaWorker.removeEventListener("message", onMessage);
            viaWorker.removeEventListener("error", onError);
            const data = event.data as {
              buffers?: ArrayBuffer[];
              error?: string;
            };
            if (data.error) reject(new Error(data.error));
            else resolve((data.buffers ?? []).map((b) => new Float32Array(b)));
          };
          const onError = (event: ErrorEvent) => {
            viaWorker.removeEventListener("message", onMessage);
            viaWorker.removeEventListener("error", onError);
            reject(new Error(event.message || "worker falhou"));
          };
          viaWorker.addEventListener("message", onMessage);
          viaWorker.addEventListener("error", onError);
          const buffersToSend = copies.map((c) => c.buffer);
          viaWorker.postMessage(
            {
              id: task.track.id,
              buffers: buffersToSend,
              durationRatio: clipOf(task.track).stretch / rate,
              semitones: semitonesNow,
            },
            buffersToSend
          );
        });
      } else {
        const result = await transformChannelsAsync(
          copies,
          {
            durationRatio: clipOf(task.track).stretch / rate,
            semitones: semitonesNow,
          },
          { isCancelled: () => stretchGeneration.current !== generation }
        );
        if (!result) return;
        transformed = result;
      }
      if (stretchGeneration.current !== generation) return;
      placeChunk(task.track, task, sliceStart, transformed);
      doneWork += task.b - task.a;
      report();
      chunkRemaining[task.chunkIndex] -= 1;
      if (chunkRemaining[task.chunkIndex] === 0) {
        onChunkComplete(task.chunkIndex);
      }
    };

    const generate = async (): Promise<boolean> => {
      report();
      let useWorkers = false;
      let workers: Worker[] = [];
      try {
        if (typeof Worker !== "undefined" && tasks.length > 0) {
          workers = getWorkers(tasks.length);
          useWorkers = workers.length > 0;
        }
      } catch {
        useWorkers = false;
        stopWorkers();
      }
      if (useWorkers) {
        try {
          // Barreira por trecho: a janela inicial termina antes de
          // gastar CPU com o restante — é ela que faz a mudança entrar.
          for (let chunkIndex = 0; chunkIndex < chunks.length; chunkIndex++) {
            const chunkTasks = tasks.filter(
              (t) => t.chunkIndex === chunkIndex
            );
            let nextIndex = 0;
            const runWorker = async (worker: Worker): Promise<void> => {
              while (nextIndex < chunkTasks.length) {
                if (stretchGeneration.current !== generation) return;
                const task = chunkTasks[nextIndex++];
                await runTask(task, worker);
              }
            };
            await Promise.all(workers.map((w) => runWorker(w)));
            if (stretchGeneration.current !== generation) return false;
          }
          return stretchGeneration.current === generation;
        } catch {
          stopWorkers();
          if (stretchGeneration.current !== generation) return false;
          // Cai para a thread principal só com o que falta: tarefas já
          // colocadas têm chunkRemaining reduzido; refaz as pendentes.
          const pending = tasks.filter(
            (t) => chunkRemaining[t.chunkIndex] > 0
          );
          chunks.forEach((_, i) => {
            chunkRemaining[i] = pending.filter(
              (t) => t.chunkIndex === i
            ).length;
          });
          // Evita duplicar trabalho já feito dentro do mesmo trecho:
          // na prática o fallback refaz trechos incompletos inteiros,
          // o que é correto (placeChunk sobrescreve o mesmo trecho).
          for (const task of pending) {
            if (stretchGeneration.current !== generation) return false;
            await runTask(task, null);
          }
          return stretchGeneration.current === generation;
        }
      }
      for (const task of tasks) {
        if (stretchGeneration.current !== generation) return false;
        await runTask(task, null);
      }
      return stretchGeneration.current === generation;
    };

    // Debounce curto: arrastar gera uma vez só, no valor final.
    const timer = setTimeout(() => {
      void (async () => {
        try {
          if (!(await generate())) return;
          // Completo: promove os buffers, guarda no cache e entra.
          for (const track of missing) {
            const buffer = partials.get(track.id);
            if (!buffer) continue;
            const entry = { key, buffer, quality: true as const };
            stretchedBuffers.current.set(track.id, entry);
            transformCache.current.set(`${track.id}|${key}`, entry);
          }
          // Teto de memória do cache: descarta ajustes antigos.
          let extraBytes = 0;
          const cacheEntries = [...transformCache.current.entries()];
          for (let i = cacheEntries.length - 1; i >= 0; i--) {
            const [cacheKey, entry] = cacheEntries[i];
            if (entry.key === key) continue;
            extraBytes +=
              entry.buffer.length * entry.buffer.numberOfChannels * 4;
            if (extraBytes > 256 * 1024 * 1024) {
              transformCache.current.delete(cacheKey);
            }
          }
          setStretching(null);
          const wasApplied = appliedEntry;
          applyNow(
            true,
            "Ajuste aplicado com qualidade: BPM só na velocidade, tom só nos acordes."
          );
          if (!wasApplied && !playingRef.current && !pendingPlay.current) {
            showStatus(
              "success",
              "Faixas ajustadas com qualidade: BPM só na velocidade, tom só nos acordes."
            );
          }
        } catch (error) {
          stopWorkers();
          if (stretchGeneration.current !== generation) return;
          setStretching(null);
          const message =
            error instanceof Error ? error.message : "erro desconhecido";
          setStretchError(
            `Não consegui gerar o ajuste (${message}). Mantive o som anterior, sem acoplar BPM e tom. Tente com menos faixas ou feche outros aplicativos.`
          );
          showStatus(
            "error",
            "Ajuste falhou; mantive o som anterior. Veja o aviso em TEMPO/TOM."
          );
        }
      })();
    }, 150);
    return () => {
      clearTimeout(timer);
      stretchGeneration.current += 1;
      // Cancela de verdade o trabalho obsoleto (workers ocupados).
      stopWorkers();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transformKey, trackIdsKey, realtimeMode, importingActive]);

  /* Pré-carga do tempo real durante a reprodução direta: só o módulo
     do worklet. Os dados das faixas NÃO são copiados antes de a
     pessoa marcar o quadrado — copiar tudo durante o play direto
     dobrava a memória do projeto sem necessidade (projeto pesado). */
  useEffect(() => {
    if (!playing || tracks.length === 0 || !realtimeMemoryOk) return;
    if (playback.current?.realtime) return;
    void ensureRealtime(getAudioContext());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, trackIdsKey]);

  const startMetronomeRef = useRef(startMetronome);
  startMetronomeRef.current = startMetronome;
  useEffect(() => {
    if (!metronomePlayingRef.current) return;
    const timer = setTimeout(() => {
      if (metronomePlayingRef.current) void startMetronomeRef.current();
    }, 700);
    return () => clearTimeout(timer);
  }, [originalBpm, beatsPerBar, subdivision]);

  const handleTapTempo = () => {
    const now = performance.now();
    const recent = tapTimes.current.filter((t) => now - t < 4000);
    recent.push(now);
    tapTimes.current = recent.slice(-8);
    const bpm = tapTempoBpm(tapTimes.current);
    if (bpm === null) {
      setTapHint("Continue tocando no ritmo...");
    } else {
      setTargetBpm(bpm);
      setTapHint(`BPM alvo definido pelo toque: ${bpm}.`);
    }
  };

  const commitSeek = (value: number, opts?: { play?: boolean }) => {
    scrubRef.current = null;
    setScrub(null);
    if (tracks.length === 0) return;
    if (value >= duration) {
      stopSources();
      setPlaying(false);
      setPaused(false);
      setPosition(duration);
      showStatus("info", "Você foi até o final da música.");
      return;
    }
    const section = sectionAtPosition(sortedMarkers, value);
    if (section) {
      lastAnnouncedSectionId.current = section.id;
      // Já falou aqui: o anúncio durante a música não repete a mesma
      // parte ao começar a tocar nela.
      const ann = announcementsRef.current.find(
        (a) => a.markerId === section.id
      );
      if (ann) spokenAnnouncementIds.current.add(ann.id);
      speakSectionIfGuideOn(section.name, section.id);
    }
    if (playing || opts?.play) {
      // Clicar numa parte pula para lá E toca até o fim da música
      // (repetições programadas continuam valendo), sem parar no
      // próximo corte.
      void playAudio(value, `Tocando a partir de ${formatTime(value)} até o fim.`);
    } else {
      setPosition(value);
      showStatus(
        "info",
        paused
          ? `Pausado em ${formatTime(value)}. Toque em RETOMAR para tocar daí.`
          : `Posição definida em ${formatTime(value)}.`
      );
    }
  };

  /**
   * Pinça com dois dedos nas pistas (celular/tablet): afastar os dedos
   * na horizontal dá zoom no tempo ancorado no meio da pinça; na
   * vertical, muda a altura das faixas. Um dedo rola a área; toque
   * curto no fundo da pista busca a posição. O navegador não dá zoom
   * na página porque a área usa touch-action: none.
   */
  const cancelLaneLongPress = () => {
    if (laneLongPress.current) clearTimeout(laneLongPress.current.timer);
    laneLongPress.current = null;
  };
  const openLaneActions = (trackId: string) => {
    cancelLaneLongPress();
    if (cancelLaneDragRef.current) {
      cancelLaneDragRef.current();
      // O arrasto cancelado tinha guardado um desfazer idêntico.
      setEditUndoStack((old) => old.slice(0, -1));
    }
    lanePan.current = null;
    // O menu cobre a tela: o pointerup pode não voltar para as
    // pistas. Limpar evita o próximo toque virar uma falsa pinça.
    lanePointers.current.clear();
    lanePinch.current = null;
    scrubRef.current = null;
    setScrub(null);
    laneMenuOpenedAt.current = performance.now();
    setLaneActionTrackId(trackId);
    try { navigator.vibrate?.(18); } catch { /* sem vibração */ }
  };
  /**
   * Entrar num modo de edição (Mover/Cortar/Esticar/Fade): numa música
   * longa em zoom 1×, 1px vale mais de 1s e a alça do fim fica fora da
   * tela — arrastar parecia não funcionar. Ao entrar, aproxima o zoom
   * (janela de ~45s) e traz a borda certa para perto do centro, sem
   * mudar a posição da música; a rolagem centrada pausa no modo e
   * volta ao concluir.
   */
  const scrollLanesToTime = (time: number, zoom: number) => {
    const el = lanesRef.current;
    if (!el || duration <= 0) return;
    laneProgrammaticScroll.current = true;
    el.scrollLeft = followScrollLeft(time, duration, laneBaseWidth * zoom, el.clientWidth);
    laneProgrammaticScroll.current = false;
  };
  const enterLaneEditMode = (
    track: Track,
    mode: "move" | "cut" | "stretch" | "fade"
  ) => {
    const clip = clipOf(track);
    const span = clipSpan(clip);
    const baseEnd = span.start + clipBaseLength(clip);
    const focus =
      mode === "stretch"
        ? Math.max(span.start, baseEnd - 6)
        : mode === "move"
          ? span.start + Math.min(15, span.length / 2)
          : span.start + 6;
    const zoomNeeded = duration > 0 ? duration / 45 : 1;
    const level =
      LANE_ZOOM_X_LEVELS.find((l) => l >= zoomNeeded) ??
      LANE_ZOOM_X_LEVELS[LANE_ZOOM_X_LEVELS.length - 1];
    const zoom = Math.max(laneZoomX, level);
    if (zoom !== laneZoomX) setLaneZoomX(zoom);
    setLaneActionTrackId(null);
    setLaneEditMode({ trackId: track.id, mode });
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        scrollLanesToTime(focus, zoom);
        const el = lanesRef.current;
        const row = el?.querySelector<HTMLElement>(
          `[data-lane-track-id="${track.id}"]`
        );
        if (el && row) {
          el.scrollTop = Math.max(0, row.offsetTop - 24);
        }
      })
    );
  };
  // Gestos na linha estilo CapCut, por zona, sem um roubar o outro:
  // - as faixas começam no canto esquerdo; a linha do play anda até
  //   o meio, fixa no centro com a música deslizando, e no fim anda
  //   até o canto direito (sem metade da tela vazia);
  // - ARRASTAR a linha do tempo (régua/fundo) navega e busca ao soltar;
  // - toque curto na faixa (nome ou bloco) seleciona e abre as opções
  //   na barra do play; ARRASTAR o bloco movimenta a faixa (sempre);
  // - arrastar a BORDA sempre corta/expande de volta, sem modo antes;
  // - com as opções abertas na barra, arrastar continua funcionando
  //   (não há fundo cobrindo as pistas);
  // - pinça dá zoom ancorado no centro; um dedo na vertical rola as
  //   faixas para cima/baixo.
  const lanePointerDownCapture = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if (lanePointers.current.size >= 1) return; // segundo dedo: pinça
    const target = e.target as HTMLElement;
    const row = target.closest<HTMLElement>("[data-lane-track-id]");
    const trackId = row?.dataset.laneTrackId;
    const onBlock = !!target.closest(".clip-block");
    // Toque curto (sem arrastar) na faixa seleciona e abre as opções;
    // arrastar o bloco continua movendo (o toque só vale se o dedo
    // quase não sair do lugar — regressão de 2026-12-27 não volta).
    laneTap.current =
      trackId && (target.closest(".mixer-track-row-name") || (onBlock && !target.closest(".clip-handle")))
        ? { pointerId: e.pointerId, trackId, kind: "options", startX: e.clientX, startY: e.clientY, at: performance.now() }
        : null;
  };
  // Ajuste fino dos modos MOVER/CORTAR pelos botões da barra do play.
  const fineEditTrack = (
    track: Track,
    principal: boolean,
    what: "move" | "cut-start" | "cut-end",
    delta: number
  ) => {
    const current = tracksRefEarly.current.find((t) => t.id === track.id) ?? track;
    const clip = clipOf(current);
    pushEditUndo();
    const next =
      what === "move"
        ? moveClip(clip, delta)
        : what === "cut-start"
          ? principal
            ? normalizeClipEdit(
                { ...clip, trimStart: clip.trimStart + delta },
                current.duration
              )
            : trimClipStart(clip, delta, current.duration)
          : trimClipEnd(clip, delta, current.duration);
    applyClipEdit(current, next);
    saveTrackEdit(current.sourceName, next, current.duration);
    if (playingRef.current) restartAfterEdit.current = true;
  };
  const lanePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const el = e.currentTarget;
    lanePointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (lanePointers.current.size === 2) {
      // Começou a pinça: cancela arrasto de bloco/borda e busca em curso.
      cancelLaneLongPress();
      cancelLaneDragRef.current?.();
      scrubRef.current = null;
      setScrub(null);
      lanePan.current = null;
      const [a, b] = Array.from(lanePointers.current.values());
      const rect = el.getBoundingClientRect();
      lanePinch.current = {
        axis: null,
        startDx: b.x - a.x,
        startDy: b.y - a.y,
        startZoomX: laneZoomX,
        startZoomY: laneZoomY,
        startScrollLeft: el.scrollLeft,
        startScrollTop: el.scrollTop,
        startMidX: (a.x + b.x) / 2 - rect.left,
        startMidY: (a.y + b.y) / 2 - rect.top,
      };
      laneManualScrollAt.current = performance.now();
      return;
    }
    if (lanePointers.current.size > 2) return;
    const target = e.target as HTMLElement;
    const onControl = target.closest("button, .clip-block, .clip-handle");
    lanePan.current = onControl
      ? null
      : {
          pointerId: e.pointerId,
          startX: e.clientX,
          startY: e.clientY,
          startScrollLeft: el.scrollLeft,
          startScrollTop: el.scrollTop,
          startTime: displayPositionRef.current,
          moved: false,
          seekLane: target.closest(".mixer-track-lane, .capcut-ruler") as HTMLElement | null,
        };
    const row = target.closest<HTMLElement>("[data-lane-track-id]");
    const trackId = row?.dataset.laneTrackId;
    // Toque longo só no NOME: segurar o bloco para arrastar não pode
    // abrir opções nem cancelar o arrasto no meio (regressão).
    if (trackId && target.closest(".mixer-track-row-name")) {
      cancelLaneLongPress();
      const pointerId = e.pointerId;
      laneLongPress.current = {
        pointerId,
        trackId,
        startX: e.clientX,
        startY: e.clientY,
        timer: setTimeout(() => {
          laneLongPressFired.current = pointerId;
          openLaneActions(trackId);
        }, 550),
      };
    }
  };
  const lanePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!lanePointers.current.has(e.pointerId)) return;
    const press = laneLongPress.current;
    if (
      press &&
      press.pointerId === e.pointerId &&
      Math.hypot(e.clientX - press.startX, e.clientY - press.startY) > 8
    ) {
      cancelLaneLongPress();
    }
    lanePointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const el = e.currentTarget;
    const pinch = lanePinch.current;
    if (pinch && lanePointers.current.size >= 2) {
      const [a, b] = Array.from(lanePointers.current.values());
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      if (!pinch.axis) {
        pinch.axis = pinchAxis(pinch.startDx, pinch.startDy, dx, dy);
        if (!pinch.axis) return;
      }
      const rect = el.getBoundingClientRect();
      const midY = (a.y + b.y) / 2 - rect.top;
      laneManualScrollAt.current = performance.now();
      if (pinch.axis === "x") {
        const nextZoom = pinchZoomValue(
          pinch.startZoomX,
          Math.max(24, Math.abs(pinch.startDx)),
          Math.max(24, Math.abs(dx)),
          LANE_ZOOM_X_LEVELS
        );
        // Zoom ancorado na linha do play: o instante dela não muda
        // de lugar na tela (canto no início/fim, centro no meio).
        const anchorX = playheadScreenX(
          displayPositionRef.current,
          duration,
          laneBaseWidth * pinch.startZoomX,
          el.clientWidth
        );
        const maxScrollLeft = Math.max(0, laneBaseWidth * nextZoom - el.clientWidth);
        const nextScroll = anchoredScrollLeft({
          startScrollLeft: pinch.startScrollLeft,
          startAnchorX: anchorX,
          currentAnchorX: anchorX,
          nameWidth: 0,
          baseWidth: laneBaseWidth,
          startZoom: pinch.startZoomX,
          newZoom: nextZoom,
          maxScrollLeft,
        });
        setLaneZoomX(nextZoom);
        requestAnimationFrame(() => {
          laneProgrammaticScroll.current = true;
          el.scrollLeft = nextScroll;
          requestAnimationFrame(() => {
            laneProgrammaticScroll.current = false;
          });
        });
      } else {
        const nextZoom = pinchZoomValue(
          pinch.startZoomY,
          Math.max(24, Math.abs(pinch.startDy)),
          Math.max(24, Math.abs(dy)),
          LANE_ZOOM_Y_LEVELS
        );
        const nextScroll = anchoredScrollTop({
          startScrollTop: pinch.startScrollTop,
          startAnchorY: pinch.startMidY,
          currentAnchorY: midY,
          startRowHeight: laneRowHeight(pinch.startZoomY),
          newRowHeight: laneRowHeight(nextZoom),
          maxScrollTop: Math.max(0, el.scrollHeight - el.clientHeight) * 2,
        });
        setLaneZoomY(nextZoom);
        requestAnimationFrame(() => {
          laneProgrammaticScroll.current = true;
          el.scrollTop = nextScroll;
          requestAnimationFrame(() => {
            laneProgrammaticScroll.current = false;
          });
        });
      }
      return;
    }
    const pan = lanePan.current;
    if (pan && pan.pointerId === e.pointerId) {
      const dx = e.clientX - pan.startX;
      const dy = e.clientY - pan.startY;
      if (Math.abs(dx) > 6 || Math.abs(dy) > 6) pan.moved = true;
      if (pan.moved) {
        laneManualScrollAt.current = performance.now();
        laneProgrammaticScroll.current = true;
        if (Math.abs(dx) >= Math.abs(dy) && duration > 0) {
          // Arrastar a linha do tempo: a linha do play segue o dedo —
          // para a direita a música vai para FRENTE, para a esquerda
          // volta (igual à onda e ao toque na régua; antes era
          // invertido). Vale também no início/fim, onde a rolagem
          // está no limite e quem anda é a linha do play; ao soltar,
          // busca a posição.
          const pxPerSecond = (laneBaseWidth * laneZoomX) / duration;
          const t = dragSeekTime(pan.startTime, dx, pxPerSecond, duration);
          el.scrollLeft = followScrollLeft(t, duration, laneBaseWidth * laneZoomX, el.clientWidth);
          scrubRef.current = t;
          setScrub(t);
        } else {
          el.scrollTop = pan.startScrollTop - dy;
        }
        requestAnimationFrame(() => {
          laneProgrammaticScroll.current = false;
        });
      }
    }
  };
  const lanePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (laneLongPress.current?.pointerId === e.pointerId) cancelLaneLongPress();
    const tap = laneTap.current;
    if (tap?.pointerId === e.pointerId) laneTap.current = null;
    const wasTap =
      tap?.pointerId === e.pointerId &&
      Math.hypot(e.clientX - tap.startX, e.clientY - tap.startY) <= 8 &&
      performance.now() - tap.at < 550 &&
      lanePinch.current === null &&
      laneLongPressFired.current !== e.pointerId;
    const wasPinching = lanePinch.current !== null;
    const longPressed = laneLongPressFired.current === e.pointerId;
    if (longPressed) laneLongPressFired.current = null;
    lanePointers.current.delete(e.pointerId);
    if (lanePointers.current.size < 2) lanePinch.current = null;
    const pan = lanePan.current;
    if (pan && pan.pointerId === e.pointerId) {
      lanePan.current = null;
      if (!wasPinching && !longPressed && pan.moved && scrubRef.current !== null) {
        // Soltou a linha do tempo: toca/pausa a partir do centro.
        commitSeek(scrubRef.current);
      } else if (!wasPinching && !longPressed && !pan.moved && pan.seekLane && duration > 0) {
        // Toque curto no fundo da pista/régua busca a posição tocada.
        const rect = pan.seekLane.getBoundingClientRect();
        commitSeek(clamp((e.clientX - rect.left) / rect.width, 0, 1) * duration);
      }
    }
    if (wasTap && tap?.kind === "options") {
      // Toque sem arrastar: cancela o arrasto que mal começou e abre.
      if (cancelLaneDragRef.current) {
        cancelLaneDragRef.current();
        setEditUndoStack((old) => old.slice(0, -1));
      }
      openLaneActions(tap.trackId);
    }
  };

  // Rede de segurança dos gestos: ponteiro que solta fora das pistas
  // (overlay, captura, troca de tela) nunca fica preso virando uma
  // falsa pinça no próximo toque.
  useEffect(() => {
    const forget = (ev: PointerEvent) => {
      if (lanePointers.current.delete(ev.pointerId) && lanePointers.current.size < 2) {
        lanePinch.current = null;
      }
    };
    window.addEventListener("pointerup", forget);
    window.addEventListener("pointercancel", forget);
    return () => {
      window.removeEventListener("pointerup", forget);
      window.removeEventListener("pointercancel", forget);
    };
  }, []);

  const addMarker = (name: string) => {
    if (tracks.length === 0 || duration <= 0) {
      showStatus("error", "Importe uma faixa antes de criar marcadores.");
      return;
    }
    const time = playing ? currentVisualPosition() : position;
    if (time > duration) {
      showStatus("error", "A posição atual está além da duração da música.");
      return;
    }
    const duplicate = markers.some(
      (m) => m.name.toLowerCase() === name.toLowerCase() && Math.abs(m.time - time) < 0.5
    );
    if (duplicate) {
      showStatus("info", `Já existe um marcador “${name}” praticamente nesta posição.`);
      return;
    }
    setMarkers((old) =>
      [...old, { id: newId(), name, time }].sort((a, b) => a.time - b.time)
    );
    showStatus("success", `Marcador “${name}” criado em ${formatTime(time)}.`);
  };

  const updateMarker = (id: string, changes: Partial<Marker>) => {
    setMarkers((old) => old.map((m) => (m.id === id ? { ...m, ...changes } : m)));
  };

  const createManualSection = () => {
    const start = parseTimeInput(manualStart);
    const end = parseTimeInput(manualEnd);
    const error = validateManualSection(manualName, start, end, duration, markers);
    if (error || start === null || end === null) {
      showStatus("error", error ?? "Confira os tempos da parte.");
      return;
    }
    const marker: Marker = {
      id: newId(),
      name: manualName.trim(),
      time: start,
      end,
      manual: true,
    };
    setMarkers((old) => [...old, marker].sort((a, b) => a.time - b.time));
    showStatus(
      "success",
      `Parte manual “${marker.name}” criada de ${formatTime(start)} até ${formatTime(end)}.`
    );
  };

  // Partes manuais lembradas no aparelho POR CONJUNTO de faixas, em
  // mapa { chave: partes }: guardar uma música não apaga as partes
  // das outras (antes era um slot único). O dono acompanha a mesa
  // para marcadores de um conjunto não serem gravados na chave de
  // outro durante a troca.
  const manualSectionsKey = tracks.map((t) => t.sourceName).sort().join("|");
  const manualSectionsOwnerRef = useRef<string | null>(null);
  const manualSectionsLoadedKeyRef = useRef<string | null>(null);
  useEffect(() => {
    if (!manualSectionsKey) return;
    try {
      const raw = localStorage.getItem("multimusic-manual-sections");
      const byKey = parseManualSectionsByKey(raw ? JSON.parse(raw) : null);
      const saved = byKey[manualSectionsKey] ?? [];
      if (manualSectionsOwnerRef.current !== manualSectionsKey) {
        manualSectionsOwnerRef.current = manualSectionsKey;
      }
      if (saved.length > 0) {
        setMarkers((old) => {
          const present = new Set(
            old.map((m) => `${m.id}|${m.name}|${m.time}`)
          );
          const missing = saved.filter(
            (m) => !present.has(`${m.id}|${m.name}|${m.time}`)
          );
          return missing.length
            ? [...old, ...missing].sort((a, b) => a.time - b.time)
            : old;
        });
      }
    } catch { /* armazenamento indisponível */ }
    manualSectionsLoadedKeyRef.current = manualSectionsKey;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [manualSectionsKey]);
  useEffect(() => {
    if (!manualSectionsKey || demoProjectRef.current) return;
    if (manualSectionsOwnerRef.current !== manualSectionsKey) return;
    if (manualSectionsLoadedKeyRef.current !== manualSectionsKey) return;
    try {
      const raw = localStorage.getItem("multimusic-manual-sections");
      const byKey = parseManualSectionsByKey(raw ? JSON.parse(raw) : null);
      localStorage.setItem(
        "multimusic-manual-sections",
        JSON.stringify({
          byKey: withManualSections(
            byKey,
            manualSectionsKey,
            markers.filter((m) => m.manual)
          ),
        })
      );
    } catch { /* armazenamento indisponível */ }
  }, [markers, manualSectionsKey]);

  // Deteccao automatica de secoes: heuristica de energia/atividade sobre os
  // buffers ja decodificados. O resultado e sugestao editavel, nao certeza.
  const detectSectionsAutomatically = async (mode: "keep-manual" | "replace-all" = "keep-manual") => {
    if (tracks.length === 0 || detectingSections) return;
    if (tracks.some((t) => t.loading)) {
      showStatus("info", "Aguarde as faixas terminarem de carregar para detectar as seções.");
      return;
    }
    setDetectChoiceOpen(false);
    setDetectingSections(true);
    showStatus("info", "Analisando as faixas para sugerir as seções da música...");
    try {
      const windowSeconds = 0.5;
      const trackWindows: TrackWindows[] = [];
      for (const track of tracks) {
        const buffer = buffers.current.get(track.id);
        if (!buffer) continue;
        const channels = Array.from(
          { length: buffer.numberOfChannels },
          (_, ch) => buffer.getChannelData(ch)
        );
        const framesPerWindow = Math.max(
          1,
          Math.round(buffer.sampleRate * windowSeconds)
        );
        const windowCount = Math.ceil(buffer.duration / windowSeconds);
        const step = Math.max(1, Math.floor(framesPerWindow / 256));
        const rms: number[] = [];
        for (let w = 0; w < windowCount; w++) {
          const from = w * framesPerWindow;
          const to = Math.min(buffer.length, from + framesPerWindow);
          let sumSquares = 0;
          let samples = 0;
          for (const channel of channels) {
            for (let i = from; i < to; i += step) {
              sumSquares += channel[i] * channel[i];
              samples += 1;
            }
          }
          rms.push(samples > 0 ? Math.sqrt(sumSquares / samples) : 0);
          // Cede a vez para a tela nao travar em musicas longas/muitas faixas.
          if (w % 240 === 239) {
            await new Promise((resolve) => setTimeout(resolve, 0));
          }
        }
        trackWindows.push({ duration: buffer.duration, rms });
        await new Promise((resolve) => setTimeout(resolve, 0));
      }
      const sections = detectSections(trackWindows, { windowSeconds });
      if (sections.length === 0) {
        showStatus("error", "Não foi possível analisar as faixas para sugerir seções.");
        return;
      }
      const detected = sections.map((section) => ({
        id: newId(),
        name: section.name,
        time: section.time,
      }));
      setMarkers((old) =>
        mode === "replace-all"
          ? detected
          : [...old.filter((m) => m.manual), ...detected].sort((a, b) => a.time - b.time)
      );
      showStatus(
        sections.length > 1 ? "success" : "info",
        sections.length > 1
          ? `${sections.length} seções sugeridas automaticamente (${sections
              .map((section) => section.name)
              .join(", ")}). São sugestões pela energia das faixas: confira, renomeie ou exclua os marcadores que não combinarem.`
          : "Não encontrei fronteiras claras entre seções nesta música, então criei só uma sugestão inicial. Você pode criar os marcadores manualmente nos botões de marcador."
      );
    } catch {
      showStatus("error", "A análise das seções falhou. Tente de novo ou crie os marcadores manualmente.");
    } finally {
      setDetectingSections(false);
    }
  };

  /* Nome + capa do projeto valem em todo lugar: cabeçalho da mesa,
     repertório, projetos salvos, exportação e Modo ao vivo. */
  const applyProjectIdentity = (
    name: string,
    coverUrl: string | null,
    coverManual: boolean
  ) => {
    const cleanName = name.trim() || "Meu projeto";
    setProjectName(cleanName);
    setProjectCover(coverUrl);
    setProjectCoverManual(coverManual);
    setProjectCoverAutoName(
      coverUrl?.startsWith("https://") && !coverManual ? cleanName : null
    );
    try {
      const raw = localStorage.getItem("multimusic-project-covers");
      const map = raw ? (JSON.parse(raw) as Record<string, string>) : {};
      if (coverUrl) map[cleanName.toLowerCase()] = coverUrl;
      localStorage.setItem("multimusic-project-covers", JSON.stringify(map));
    } catch {
      /* sem armazenamento: vale nesta sessão */
    }
    // Se o projeto veio do ao vivo, nome/capa refletem lá também —
    // sem buscar outra capa por cima da escolhida/gerada.
    const loadedId = loadedSongId.current;
    if (loadedId) {
      setLiveSongs((old) =>
        old.map((song) =>
          song.id === loadedId
            ? {
                ...song,
                name: cleanName,
                coverUrl,
                coverManual,
                coverAutoName: null,
              }
            : song
        )
      );
    }
  };

  const openNewProjectSheet = () => {
    sheetCoverAttempt.current = "";
    sheetCoverChosenRef.current = false;
    const suggestion = "Meu projeto";
    setProjectSheet({
      mode: "novo",
      name: suggestion,
      coverUrl: generateProjectCover(suggestion),
      coverManual: false,
    });
  };

  const openEditProjectSheet = () => {
    // Abrir a folha não busca por cima de capa escolhida na galeria/
    // pronta, nem repete a busca da capa do álbum já aplicada.
    // Renomear dentro da folha busca o nome novo.
    sheetCoverAttempt.current =
      projectCoverAutoName === projectName.trim() ? projectName.trim() : "";
    sheetCoverChosenRef.current = projectCoverManual;
    setProjectSheet({
      mode: "editar",
      name: projectName,
      coverUrl: projectCover ?? generateProjectCover(projectName),
      coverManual: projectCoverManual,
    });
  };

  const confirmProjectSheet = () => {
    if (!projectSheet) return;
    const name = projectSheet.name.trim() || "Meu projeto";
    const coverUrl =
      projectSheet.coverUrl ??
      (projectSheet.coverManual ? null : generateProjectCover(name));
    if (projectSheet.mode === "novo") {
      if (!newProject()) return;
      applyProjectIdentity(name, coverUrl, projectSheet.coverManual);
      setProjectSheet(null);
      goToDesk("mixer");
      showStatus(
        "success",
        `Projeto “${name}” criado. Importe as faixas para começar.`
      );
    } else {
      applyProjectIdentity(name, coverUrl, projectSheet.coverManual);
      setProjectSheet(null);
      showStatus("success", `Projeto agora é “${name}”, com a capa escolhida.`);
    }
  };

  const handleProjectCoverFile = async (file: File | null) => {
    if (!file || !projectSheet) return;
    try {
      const bitmap = await createImageBitmap(file);
      const size = 320;
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("canvas");
      const scale = Math.max(size / bitmap.width, size / bitmap.height);
      const w = bitmap.width * scale;
      const h = bitmap.height * scale;
      ctx.drawImage(bitmap, (size - w) / 2, (size - h) / 2, w, h);
      let dataUrl = canvas.toDataURL("image/jpeg", 0.82);
      if (dataUrl.length > 450000) dataUrl = canvas.toDataURL("image/jpeg", 0.6);
      if (dataUrl.length > 550000) throw new Error("grande");
      sheetCoverChosenRef.current = true;
      setProjectSheet((old) =>
        old ? { ...old, coverUrl: dataUrl, coverManual: true } : old
      );
    } catch {
      showStatus(
        "error",
        "Não consegui usar essa imagem como capa. Tente outra da galeria."
      );
    }
  };

  const searchProjectCover = () => {
    if (!projectSheet) return;
    const name = projectSheet.name.trim();
    if (!name) return;
    fetchCoverOptions(name)
      .then((options) => {
        const best = options[0];
        if (!best || scoreCoverOption(name, best) < 0.4) {
          showStatus(
            "info",
            `Nenhuma capa encontrada para “${name}” (busquei por “${coverSearchTerm(name)}”). A capa gerada pelo nome continua valendo; confira o nome ou escolha da galeria.`
          );
          return;
        }
        sheetCoverChosenRef.current = true;
        setProjectSheet((old) =>
          old && old.name.trim() === name
            ? { ...old, coverUrl: best.coverUrl, coverManual: false }
            : old
        );
        showStatus(
          "success",
          `Capa encontrada: ${best.trackName} — ${best.artistName}.`
        );
      })
      .catch(() =>
        showStatus(
          "info",
          "Não consegui buscar a capa agora (sem internet ou serviço fora do ar). A capa gerada pelo nome continua valendo."
        )
      );
  };

  // Capa do álbum automática ao nomear o projeto: digitou o nome da
  // música, busca sozinho (sem precisar tocar em "Buscar capa").
  // Capa escolhida nesta folha (galeria/pronta) nunca é sobrescrita;
  // renomear busca de novo mesmo se a capa anterior era do álbum.
  const sheetCoverAttempt = useRef<string>("");
  const sheetCoverChosenRef = useRef(false);
  useEffect(() => {
    if (!projectSheet || sheetCoverChosenRef.current) return;
    const name = projectSheet.name.trim();
    if (
      name.length < 3 ||
      name === "Meu projeto" ||
      /^Música \d+$/.test(name) ||
      sheetCoverAttempt.current === name
    )
      return;
    const timer = window.setTimeout(() => {
      sheetCoverAttempt.current = name;
      fetchCoverOptions(name)
        .then((options) => {
          const best = options[0];
          if (!best || scoreCoverOption(name, best) < COVER_AUTO_MIN_SCORE) {
            sheetCoverAttempt.current = "";
            showStatus(
              "info",
              `Nenhuma capa encontrada para “${name}” (busquei por “${coverSearchTerm(name)}”). A capa gerada pelo nome continua valendo; confira o nome (vale “música – artista”).`
            );
            return;
          }
          setProjectSheet((old) =>
            old && old.name.trim() === name
              ? { ...old, coverUrl: best.coverUrl, coverManual: false }
              : old
          );
          showStatus(
            "success",
            `Capa encontrada pelo nome: ${best.trackName} — ${best.artistName}.`
          );
        })
        .catch(() => {
          sheetCoverAttempt.current = "";
          showStatus(
            "info",
            "Não consegui buscar a capa agora (sem internet?). A capa gerada pelo nome continua valendo."
          );
        });
    }, 900);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectSheet?.name]);

  /**
   * Renomear o projeto na mesa (página Projeto) também busca a capa
   * do álbum do nome novo, se a capa atual não foi escolhida na
   * galeria/pronta pela pessoa.
   */
  const searchDeskProjectCover = (rawName: string) => {
    const name = rawName.trim();
    if (
      name.length < 3 ||
      name === "Meu projeto" ||
      projectCoverManual ||
      projectCoverAutoName === name
    ) {
      return;
    }
    fetchCoverOptions(name)
      .then((options) => {
        const best = options[0];
        if (!best || scoreCoverOption(name, best) < COVER_AUTO_MIN_SCORE) {
          showStatus(
            "info",
            `Nenhuma capa encontrada para “${name}” (busquei por “${coverSearchTerm(name)}”). A capa atual continua; confira o nome (vale “música – artista”).`
          );
          return;
        }
        setProjectCover(best.coverUrl);
        setProjectCoverManual(false);
        setProjectCoverAutoName(name);
        showStatus(
          "success",
          `Capa encontrada pelo nome: ${best.trackName} — ${best.artistName}.`
        );
      })
      .catch(() =>
        showStatus(
          "info",
          "Não consegui buscar a capa agora (sem internet?). A capa atual continua valendo."
        )
      );
  };

  /** Leva o projeto atual ao Modo ao vivo com o mesmo nome e capa. */
  const addProjectToLive = () => {
    if (demoProjectRef.current) {
      showStatus(
        "info",
        "O projeto de exemplo não vai para o Modo ao vivo salvo. Importe as suas faixas primeiro."
      );
      return;
    }
    if (importing || tracks.some((t) => t.loading)) {
      showStatus("info", "Aguarde as faixas terminarem de carregar para levar ao Modo ao vivo.");
      return;
    }
    if (tracks.length === 0) {
      showStatus("info", "Importe as faixas do projeto antes de levar ao ao vivo.");
      return;
    }
    if (!canAddToLiveLibrary(liveSongs.length)) {
      showStatus("error", LIVE_LIBRARY_FULL_MESSAGE);
      return;
    }
    const name = projectName.trim() || "Meu projeto";
    const song: LiveSong = {
      id: newId(),
      name,
      files: tracks.map((t) => t.file),
      fileNames: tracks.map((t) => t.file.name),
      duration: duration > 0 ? duration : null,
      memoryBytes: tracks.reduce((sum, t) => sum + t.memoryBytes, 0),
      needsImport: false,
      projectId: currentProjectId.current,
      coverUrl: projectCover ?? generateProjectCover(name),
      // Capa gerada pelo nome não é escolha manual: a busca da capa
      // do álbum pelo nome continua valendo no ao vivo.
      coverManual: projectCoverManual,
      coverAutoName: null,
    };
    setLiveSongs((old) => [...old, song]);
    // Garante os áudios guardados no projeto salvo: ao reabrir, o ao
    // vivo toca sem reimportar.
    void saveProjectNow(false).then(() => {
      const pid = currentProjectId.current;
      if (pid) {
        setLiveSongs((old) =>
          old.map((s) => (s.id === song.id ? { ...s, projectId: pid } : s))
        );
      }
    });
    showStatus(
      "success",
      `“${name}” entrou no Modo ao vivo com o mesmo nome e a mesma capa.`
    );
  };

  const saveProjectName = () => {
    // SALVAR guarda o projeto inteiro (áudios inclusive), não só o nome.
    void saveProjectNow(true);
  };

  const deleteStoredProjectByMeta = async (meta: StoredProjectMeta) => {
    if (
      !window.confirm(
        `Excluir o projeto “${meta.name}” e os áudios guardados dele neste aparelho?`
      )
    )
      return;
    // Cancela autosave pendente deste projeto e invalida o que
    // estiver em voo: nada recria o projeto depois de excluído.
    // A exclusão entra na mesma fila serial dos salvamentos.
    cancelPendingAutosave(meta.id);
    saveQueueRef.current.invalidate(meta.id);
    try {
      await saveQueueRef.current.enqueue(() =>
        deleteStoredProject(meta.id)
      );
      if (currentProjectId.current === meta.id) {
        currentProjectId.current = null;
        savedAudioSignature.current = "";
        // A mesa continua, mas vira projeto novo ao salvar de novo.
        deskFromLiveOnlyRef.current = false;
      }
      await refreshStoredProjects();
      showStatus("info", `Projeto “${meta.name}” excluído, com os áudios guardados.`);
    } catch {
      showStatus("error", "Não foi possível excluir (armazenamento indisponível).");
    }
  };

  const newProject = (): boolean => {
    const hasWork = tracks.length > 0 || markers.length > 0;
    if (
      hasWork &&
      !window.confirm(
        "Criar um novo projeto limpa a mesa atual (os projetos salvos, com os áudios, continuam em Projetos salvos). Continuar?"
      )
    ) {
      return false;
    }
    suspendAutosave();
    beginMesaTransition();
    demoProjectRef.current = false;
    deskFromLiveOnlyRef.current = false;
    resetManualSongKey();
    manualSectionsOwnerRef.current = null;
    manualSectionsLoadedKeyRef.current = null;
    stopMetronome();
    stopSources();
    buffers.current.clear();
    stretchedBuffers.current.clear();
    stretchGeneration.current += 1;
    pendingPlay.current = null;
    setStretching(null);
    setTracks([]);
    setMarkers([]);
    setPosition(0);
    setScrub(null);
    scrubRef.current = null;
    setPlaying(false);
    setPaused(false);
    // A programação de repetições salva neste aparelho é mantida: ao
    // reimportar faixas com o mesmo nome (e as seções existirem de
    // novo), ela reaplica sozinha. Só solta os vínculos com os
    // marcadores da sessão anterior, mantendo nomes e tempos salvos.
    setRepeatBlocks((old) => old.map((b) => ({ ...b, linkedId: null })));
    setCurrentPass(null);
    setLiveActive(false);
    liveRef.current.active = false;
    loadedSongId.current = null;
    setVolumeMaster(1);
    setImportReport([]);
    currentProjectId.current = null;
    savedAudioSignature.current = "";
    setSavedAt(null);
    setProjectDirty(false);
    setSavedAudioNote(null);
    setProjectName("Meu projeto");
    setProjectCover(null);
    setProjectCoverManual(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
    resumeAutosave();
    showStatus("success", "Novo projeto criado, tudo zerado.");
    return true;
  };

  const duplicateProject = () => {
    if (demoProjectRef.current) {
      showStatus(
        "info",
        "O projeto de exemplo não é salvo de verdade. Importe as suas faixas para duplicar e salvar."
      );
      return;
    }
    const base = projectName.trim() || "Meu projeto";
    const existing = new Set(projects.map((pr) => pr.name.toLowerCase()));
    let candidate = `${base} - cópia`;
    let suffix = 2;
    while (existing.has(candidate.toLowerCase())) {
      candidate = `${base} - cópia ${suffix}`;
      suffix += 1;
    }
    const previousOwner = manualKeyOwnerRef.current;
    const manualKey = manualKeyByOwnerRef.current[previousOwner];
    currentProjectId.current = newId();
    deskFromLiveOnlyRef.current = false;
    savedAudioSignature.current = "";
    if (manualKey) {
      manualKeyOwnerRef.current = `projeto:${currentProjectId.current}`;
      setManualKeyByOwner((old) =>
        withManualSongKey(old, `projeto:${currentProjectId.current}`, manualKey)
      );
    }
    setProjectName(candidate);
    void saveProjectNowRef.current(true, candidate);
  };

  const shareProject = async () => {
    const text = `Projeto MultiMusic Studio: ${projectName.trim() || "Meu projeto"}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: projectName, text });
        showStatus("success", "Projeto compartilhado.");
      } catch {
        showStatus("info", "Compartilhamento cancelado.");
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      showStatus("success", "Texto do projeto copiado — cole onde quiser compartilhar.");
    } catch {
      showStatus("error", "Compartilhamento não disponível neste dispositivo/navegador.");
    }
  };

  const displayPosition = scrub ?? position;
  displayPositionRef.current = displayPosition;
  useEffect(() => {
    const el = lanesRef.current;
    if (!el) return;
    const measure = () => {
      // Pista de ponta a ponta: a largura base é a tela das pistas.
      setLaneViewportWidth(el.clientWidth);
      setLaneBaseWidth(Math.max(160, el.clientWidth - 6));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, songView, tracks.length === 0]);
  // Linha estilo CapCut começando no canto esquerdo: a rolagem segue
  // a posição limitada entre 0 e (largura − tela) — linha do play do
  // canto ao centro, fixa no centro no meio, centro ao canto no fim.
  // Interpolação suave entre os tiques de 100ms do relógio, sem
  // brigar com o arrasto da linha do tempo nem com a pinça. A linha
  // do play é posicionada direto no DOM a partir da rolagem real.
  useEffect(() => {
    const el = lanesRef.current;
    if (!el || duration <= 0 || tracks.length === 0) return;
    const laneW = laneBaseWidth * laneZoomX;
    const paintPlayhead = () => {
      const head = lanePlayheadRef.current;
      if (head) {
        const timePx = clamp(displayPosition / duration, 0, 1) * laneW;
        head.style.left = `${4 + timePx - el.scrollLeft}px`;
      }
    };
    if (lanePan.current || lanePinch.current || laneEditMode || laneDragActive.current) {
      paintPlayhead();
      return;
    }
    const target = followScrollLeft(displayPosition, duration, laneW, el.clientWidth);
    paintPlayhead();
    if (Math.abs(el.scrollLeft - target) < 0.5) return;
    if (laneScrollAnim.current !== null) cancelAnimationFrame(laneScrollAnim.current);
    if (!playing || Math.abs(el.scrollLeft - target) > laneBaseWidth * 0.6) {
      laneProgrammaticScroll.current = true;
      el.scrollLeft = target;
      laneProgrammaticScroll.current = false;
      paintPlayhead();
      return;
    }
    const from = el.scrollLeft;
    const start = performance.now();
    const step = (now: number) => {
      const k = Math.min(1, (now - start) / 110);
      laneProgrammaticScroll.current = true;
      el.scrollLeft = from + (target - from) * k;
      laneProgrammaticScroll.current = false;
      paintPlayhead();
      laneScrollAnim.current = k < 1 ? requestAnimationFrame(step) : null;
    };
    laneScrollAnim.current = requestAnimationFrame(step);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [displayPosition, duration, laneBaseWidth, laneZoomX, playing, tracks.length, laneEditMode]);
  const currentMusical = musicalPosition(
    displayPosition,
    originalBpm,
    beatsPerBar,
    offsetSeconds
  );
  const loopTotalMusical =
    repeatUsable && duration > 0
      ? buildRepeatProgram(0, duration, orderedBlocks, repeatFinish)
          .totalElapsed
      : null;
  const loopTotalFromStart =
    loopTotalMusical === null
      ? null
      : Number.isFinite(loopTotalMusical)
      ? loopTotalMusical / playbackRate
      : loopTotalMusical;

  const originalMemory = tracks.reduce((sum, t) => sum + t.memoryBytes, 0);
  // Com alteração ativa existe também a cópia ajustada de cada faixa
  // (duração ÷ taxa); a estimativa soma as duas, sem esconder o custo.
  const totalMemory = needsTransform
    ? Math.round(originalMemory + originalMemory / playbackRate)
    : originalMemory;
  const overallPeaks =
    tracks.length === 0 || duration <= 0
      ? Array.from({ length: 64 }, () => 0)
      : Array.from({ length: 64 }, (_, i) => {
          const time = ((i + 0.5) / 64) * duration;
          return Math.max(
            0,
            ...tracks.map((t) => {
              const clip = clipOf(t);
              const span = clipSpan(clip);
              if (time < span.start || time > span.end || t.duration <= 0)
                return 0;
              const bufferTime = clip.trimStart + (time - clip.offset);
              const idx = Math.min(
                t.peaks.length - 1,
                Math.floor((bufferTime / t.duration) * t.peaks.length)
              );
              return t.peaks[idx] ?? 0;
            })
          );
        });
  // Onda principal da mesa (vista "onda"): soma dos picos das faixas
  // com resolução maior que a da página Edições do projeto.
  // Memoizado: 220 pontos x todas as faixas a cada tique do play
  // era conta refeita 10x/s sem mudar nada entre um tique e outro.
  const songPeaks = useMemo(
    () =>
      tracks.length === 0 || duration <= 0
      ? Array.from({ length: 220 }, () => 0)
      : Array.from({ length: 220 }, (_, i) => {
          const time = ((i + 0.5) / 220) * duration;
          return Math.max(
            0,
            ...tracks.map((t) => {
              const clip = clipOf(t);
              const span = clipSpan(clip);
              if (time < span.start || time > span.end || t.duration <= 0)
                return 0;
              const bufferTime =
                clip.trimStart + (time - span.start) * clip.stretch;
              const idx = Math.min(
                t.peaks.length - 1,
                Math.floor((bufferTime / t.duration) * t.peaks.length)
              );
              return t.peaks[idx] ?? 0;
            })
          );
        }),
    [tracks, duration]
  );
  const songSections = sectionRanges(sortedMarkers, duration);
  const currentSection = currentSectionId(songSections, displayPosition);
  // Edição aberta (opções/modo) mostra as faixas: nada escondido.
  const effectiveSongView =
    laneEditMode || laneActionTrackId ? "faixas" : songView;
  const chooseSongView = (view: "onda" | "faixas") => {
    setSongView(view);
    try {
      localStorage.setItem("multimusic-song-view", view);
    } catch {
      /* sem armazenamento: vista vale nesta sessão */
    }
  };
  /* Visual da onda nas Configurações: aplica na hora como vista
     padrão; a alternância manual Onda/Faixas na mesa continua
     valendo depois (chooseSongView não mexe nesta preferência). */
  const chooseWaveStyle = (style: WaveStyleId) => {
    updateVisual({ waveStyle: style });
    chooseSongView(waveStyleDefaultView(style));
  };
  const repeatRegions = repeatUsable
    ? orderedBlocks.map((b) => ({ start: b.region.start, end: b.region.end }))
    : [];
  const repeatAreasLabel = orderedBlocks
    .map(
      (b) =>
        `${b.label} ${formatTime(b.region.start)}–${formatTime(b.region.end)}`
    )
    .join(" · ");
  const currentPassLabel = currentPass
    ? `Bloco ${currentPass.blockIndex + 1} · ${currentPass.blockLabel} · Repetição ${currentPass.pass} de ${currentPass.totalLabel}${
        currentPass.trackNames.length > 0
          ? ` · ${currentPass.trackNames.join(", ")}`
          : " · silêncio"
      }`
    : null;

  useEffect(() => {
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      /* armazenamento indisponível: tema vale só nesta sessão */
    }
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem(FONT_SIZE_KEY, fontSize);
    } catch {
      /* armazenamento indisponível: tamanho vale só nesta sessão */
    }
  }, [fontSize]);

  useEffect(() => {
    try {
      localStorage.setItem(VISUAL_KEY, JSON.stringify(visual));
    } catch {
      /* armazenamento indisponível: visual vale só nesta sessão */
    }
  }, [visual]);

  // Canal escolhido na página EQ (mesmo estado do painel; sem
  // duplicar ajuste). Sem escolha válida, primeira faixa ou Master.
  const eqSelection:
    | { kind: "track"; trackId: string }
    | { kind: "master" }
    | { kind: "pad" } =
    fxPanel &&
    (fxPanel.kind === "master" ||
      fxPanel.kind === "pad" ||
      tracks.some((t) => t.id === (fxPanel as { trackId: string }).trackId))
      ? fxPanel
      : tracks[0]
        ? { kind: "track", trackId: tracks[0].id }
        : { kind: "master" };

  // Páginas da mesa abertas pela engrenagem, cada uma em tela própria.
  // O MIXER é a tela principal, sem faixa de abas ocupando altura.
  const deskPages: { id: TabId; label: string; description: string }[] = [
    {
      id: "linha-do-tempo",
      label: "EDIÇÕES DO PROJETO",
      description: "Partes, repetições, edição das faixas e voz guia",
    },
    {
      id: "tempo",
      label: "TEMPO/TOM",
      description: "BPM e tom em tempo real, cada um com seu quadrado",
    },
    {
      id: "eq",
      label: "EQ",
      description: "Equalizador e compressor de cada canal, do PAD e do projeto geral",
    },
    {
      id: "saidas",
      label: "SAÍDAS",
      description: "Configuração de saídas: click/guia no retorno, instrumentos no principal",
    },
    {
      id: "projeto",
      label: "PROJETO",
      description: "Nome, projetos salvos e exportar a mixagem",
    },
  ];

  const focusDeskTitle = () => {
    requestAnimationFrame(() => {
      document.getElementById("desk-page-title")?.focus({ preventScroll: true });
    });
  };

  const openDeskPage = (tab: TabId) => {
    // Trocar de página NÃO para a reprodução: o estado vive no App e
    // só a página visível muda. O transporte continua visível embaixo.
    if (tab === "projeto") {
      void refreshStoredProjects();
    }
    if (tab === "eq" && !fxPanel) {
      setFxPanel(
        tracks[0] ? { kind: "track", trackId: tracks[0].id } : { kind: "master" }
      );
    }
    if (tab === "saidas") {
      // Detecta quantos canais de saída o aparelho/interface aceita.
      try {
        getAudioContext();
      } catch {
        /* sem áudio ainda: painel mostra o caso estéreo */
      }
    }
    setDeskMenuOpen(false);
    setActiveTab(tab);
    focusDeskTitle();
  };

  const backToMixer = () => {
    setDeskMenuOpen(false);
    setActiveTab("mixer");
    focusDeskTitle();
  };

  const refreshProjects = () => {
    void refreshStoredProjects();
  };

  const goToDesk = (tab: TabId = "mixer") => {
    // O metrônomo independente mora em Criar faixa: ao entrar na mesa
    // ele para, para não ficar tocando sem botão de parar na tela.
    if (metronomePlayingRef.current) stopMetronome();
    setDeskMenuOpen(false);
    setActiveTab(tab);
    setScreen("mesa");
  };

  const goToMenu = () => {
    // O transporte so existe na mesa: sair para o menu pausa a reproducao
    // (sem apagar faixas) e para o metronomo independente.
    if (playing) pauseAudio();
    if (metronomePlayingRef.current) stopMetronome();
    setDeskMenuOpen(false);
    refreshProjects();
    setScreen("menu");
  };

  const openSavedProject = (meta: StoredProjectMeta) => {
    void openStoredProject(meta);
  };

  /* Mandar projeto salvo direto para o Modo ao vivo, já com os
     áudios guardados (sem reimportar), respeitando o máximo de 6. */
  const sendSavedProjectToLive = async (meta: StoredProjectMeta) => {
    if (!meta.audioSaved) {
      showStatus(
        "error",
        `“${meta.name}” está sem áudios guardados neste aparelho, então não dá para mandar ao ao vivo ainda. Abra o projeto, importe as faixas e salve — aí ele entra no ao vivo sem reimportar.`
      );
      return;
    }
    if (liveSongs.some((song) => song.projectId === meta.id)) {
      showStatus("info", `“${meta.name}” já está na biblioteca do Modo ao vivo.`);
      setScreen("aovivo");
      return;
    }
    if (!canAddToLiveLibrary(liveSongs.length)) {
      showStatus(
        "error",
        `${LIVE_LIBRARY_FULL_MESSAGE} Remova uma música da biblioteca para mandar “${meta.name}”.`
      );
      return;
    }
    try {
      const files = await loadStoredProjectAudios(meta.id);
      if (files.length === 0) {
        showStatus(
          "error",
          `Os áudios de “${meta.name}” não foram encontrados neste aparelho. Abra o projeto e salve de novo para mandar ao ao vivo.`
        );
        return;
      }
      const song: LiveSong = {
        id: newId(),
        name: meta.name,
        files,
        fileNames: files.map((f) => f.name),
        duration: null,
        memoryBytes: meta.audioBytes,
        needsImport: false,
        projectId: meta.id,
        coverUrl: meta.coverUrl ?? generateProjectCover(meta.name),
        coverManual: meta.coverManual,
        coverAutoName: null,
      };
      setLiveSongs((old) =>
        canAddToLiveLibrary(old.length) ? [...old, song] : old
      );
      showStatus(
        "success",
        `“${meta.name}” entrou no Modo ao vivo com os áudios guardados — sem reimportar.`
      );
      setScreen("aovivo");
    } catch {
      showStatus(
        "error",
        `Não consegui ler os áudios guardados de “${meta.name}” neste aparelho.`
      );
    }
  };

  const startNewProjectFromMenu = () => {
    openNewProjectSheet();
  };

  /* Projeto de exemplo para testadores: música gerada no programa,
     faixas separadas já mixadas, partes coloridas e capa neon.
     Nada baixa da internet. Reabrir volta ao exemplo original. */
  const openDemoProject = async (withTutorial = false) => {
    if (tracks.length > 0 && projectName !== DEMO_NAME) {
      if (!newProject()) return;
    } else if (tracks.length > 0) {
      // Voltar ao exemplo original com um toque: limpa sem perguntar.
      stopSources();
      buffers.current.clear();
      setTracks([]);
      setMarkers([]);
      setPosition(0);
      setPlaying(false);
      setPaused(false);
    }
    suspendAutosave();
    beginMesaTransition();
    // Exemplo não salva de verdade: nem autosave nem Salvar criam
    // projeto guardado dele (importar faixa própria encerra isso).
    demoProjectRef.current = true;
    deskFromLiveOnlyRef.current = false;
    loadedSongId.current = null;
    resetManualSongKey();
    currentProjectId.current = null;
    savedAudioSignature.current = "";
    setProjectName(DEMO_NAME);
    setProjectCover(generateReadyCover("ondas-roxo", DEMO_NAME));
    setProjectCoverManual(true);
    setOriginalBpmInput(String(DEMO_BPM));
    setBeatsPerBar(4);
    goToDesk("mixer");
    try {
      await importFiles(demoTrackFiles(), true, {
        manualKeyOwner: "exemplo",
        fromDemo: true,
      });
      setMarkers(
        DEMO_MARKERS.map((m) => ({ id: newId(), name: m.name, time: m.time, end: m.end, manual: true }))
      );
    } finally {
      resumeAutosave();
    }
    showStatus("success", "Projeto de exemplo pronto: aperte o play e mexa em tudo. Para voltar ao original, toque em ↺ Exemplo original.");
    if (withTutorial) {
      setTutorialTopicId("exemplo");
      setTutorialStep(0);
    }
  };


  /* Tutorial interativo: menu igual ao principal para escolher onde
     tem dúvida; ao escolher, guia dentro da página destacando o
     elemento e avançando quando a pessoa toca nele de verdade.
     Nunca apaga o projeto dela: Novo projeto/Exemplo só guiam na
     mesa atual (exemplo só carrega se a mesa estiver vazia). */
  const startTutorialTopic = (id: TutorialTopicId) => {
    setTutorialTopicId(id);
    setTutorialStep(0);
    if (id === "novo") {
      goToDesk("mixer");
    } else if (id === "exemplo") {
      if (tracks.length === 0) {
        void openDemoProject(false);
      } else {
        goToDesk("mixer");
      }
    } else if (id === "salvos") {
      refreshProjects();
      setScreen("salvos");
    } else if (id === "criar") {
      setScreen("criar");
    } else if (id === "aovivo") {
      setScreen("aovivo");
    } else if (id === "pro") {
      setScreen("pro");
    } else if (id === "configuracoes") {
      setScreen("configuracoes");
    } else {
      const tab: TabId =
        id === "edicoes"
          ? "linha-do-tempo"
          : id === "tempo"
            ? "tempo"
            : id === "eq"
              ? "eq"
              : id === "saidas"
                ? "saidas"
                : "projeto";
      goToDesk(tab);
      openDeskPage(tab);
    }
  };
  const tutorialCurrent =
    tutorialStep !== null
      ? tutorialTopic(tutorialTopicId).steps[tutorialStep] ?? null
      : null;
  const findTutorialTarget = (): HTMLElement | null => {
    if (!tutorialCurrent) return null;
    const visible = (el: Element): el is HTMLElement => {
      const r = (el as HTMLElement).getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    };
    if (tutorialCurrent.sel) {
      for (const el of Array.from(
        document.querySelectorAll(tutorialCurrent.sel)
      )) {
        if (visible(el) && !el.closest(".tutorial-card")) return el;
      }
    }
    if (tutorialCurrent.text) {
      const wanted = tutorialCurrent.text.toLowerCase();
      const candidates = Array.from(
        document.querySelectorAll(
          "button, label, h2, h3, [role='radio'], input, select"
        )
      ).filter(
        (el) =>
          visible(el) &&
          !el.closest(".tutorial-card") &&
          ((el.textContent || "") +
            " " +
            (el.getAttribute("aria-label") || ""))
            .toLowerCase()
            .includes(wanted)
      ) as HTMLElement[];
      candidates.sort(
        (a, b) =>
          a.getBoundingClientRect().width * a.getBoundingClientRect().height -
          b.getBoundingClientRect().width * b.getBoundingClientRect().height
      );
      if (candidates[0]) return candidates[0];
    }
    return null;
  };
  // Destaque acompanha o elemento (rolagem, rotação, página nova).
  useEffect(() => {
    if (tutorialStep === null) {
      setTutorialRect(null);
      return;
    }
    let first = true;
    const update = () => {
      const el = findTutorialTarget();
      if (!el) {
        setTutorialRect(null);
        return;
      }
      if (first) {
        first = false;
        const r = el.getBoundingClientRect();
        if (r.top < 70 || r.bottom > window.innerHeight - 190) {
          el.scrollIntoView({ block: "center", behavior: "smooth" });
        }
      }
      const r = el.getBoundingClientRect();
      setTutorialRect((old) =>
        old &&
        Math.abs(old.left - r.left) < 1 &&
        Math.abs(old.top - r.top) < 1 &&
        Math.abs(old.width - r.width) < 1 &&
        Math.abs(old.height - r.height) < 1
          ? old
          : { left: r.left, top: r.top, width: r.width, height: r.height }
      );
    };
    update();
    const timer = window.setInterval(update, 300);
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tutorialStep, tutorialTopicId, screen, activeTab]);
  // Avança quando a pessoa toca no elemento destacado de verdade.
  useEffect(() => {
    if (tutorialStep === null || !tutorialCurrent) return;
    if (tutorialCurrent.advanceOnTap === false) return;
    const onClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target || target.closest(".tutorial-card")) return;
      const el = findTutorialTarget();
      if (el && (el === target || el.contains(target))) {
        window.setTimeout(() => {
          setTutorialStep((old) => {
            if (old === null) return null;
            const total = tutorialTopic(tutorialTopicId).steps.length;
            return old + 1 < total ? old + 1 : old;
          });
        }, 400);
      }
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tutorialStep, tutorialTopicId, screen, activeTab]);

  /** Som curto de abertura, sintetizado e disparado pelo toque de entrar. */
  const playIntroSound = async () => {
    try {
      const context = getAudioContext();
      await context.resume();
      const startAt = context.currentTime + 0.02;
      const master = context.createGain();
      master.gain.setValueAtTime(0.0001, startAt);
      master.gain.exponentialRampToValueAtTime(0.14, startAt + 0.05);
      master.gain.exponentialRampToValueAtTime(0.0001, startAt + 1.15);
      master.connect(context.destination);
      [261.63, 329.63, 392, 523.25].forEach((frequency, index) => {
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        const noteStart = startAt + index * 0.1;
        oscillator.type = index === 3 ? "sine" : "triangle";
        oscillator.frequency.value = frequency;
        gain.gain.setValueAtTime(0.0001, noteStart);
        gain.gain.exponentialRampToValueAtTime(0.55, noteStart + 0.035);
        gain.gain.exponentialRampToValueAtTime(0.0001, noteStart + 0.72);
        oscillator.connect(gain);
        gain.connect(master);
        oscillator.start(noteStart);
        oscillator.stop(noteStart + 0.78);
      });
    } catch {
      /* Audio bloqueado/indisponivel: entrar no app nao depende do som. */
    }
  };

  const enterApp = () => {
    void playIntroSound();
    refreshProjects();
    setScreen("menu");
  };

  const goToSettings = () => {
    // Cor do sistema e tamanho da fonte moram só nas Configurações do
    // menu principal. A engrenagem da mesa abre as páginas da mesa.
    setScreen("configuracoes");
  };

  const backFromSettings = () => {
    goToMenu();
  };

  useEffect(() => {
    const targetId =
      screen === "intro"
        ? "intro-enter"
        : screen === "mesa"
        ? "desk-page-title"
        : `screen-title-${screen}`;
    document.getElementById(targetId)?.focus({ preventScroll: true });
    // Na mesa, o foco vai para o título da página aberta (Mixer ou a
    // página aberta pela engrenagem).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen]);

  const importButtonLabel = importing
    ? `Importando ${importing.done}/${importing.total}…`
    : tracks.length >= MAX_TRACKS
    ? `Limite ${MAX_TRACKS} faixas`
    : "Importar arquivos";

  const importReportBox = importReport.length > 0 && (
    <div className="report-box" role="alert">
      <strong>Arquivos recusados na última importação:</strong>
      <ul>
        {importReport.map((line, i) => (
          <li key={i}>{line}</li>
        ))}
      </ul>
      <button className="btn btn-ghost btn-small" onClick={() => setImportReport([])}>
        ENTENDI
      </button>
    </div>
  );

  /* Grupo de opções visuais com prévia desenhada (Configurações). */
  const visualOptionGroup = <T extends string>(
    label: string,
    options: { id: T; label: string; hint: string }[],
    value: T,
    onPick: (id: T) => void,
    group: "fader" | "channel" | "wave" | "sections" | "buttons" | "name" | "master"
  ) => (
    <>
      <h3 className="visual-group-title">{label}</h3>
      <div className="theme-swatches visual-options" role="radiogroup" aria-label={label}>
        {options.map((opt) => {
          const selected = value === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={`${label}: ${opt.label}. ${opt.hint}`}
              className={`theme-swatch visual-option${selected ? " theme-swatch-selected" : ""}`}
              onClick={() => onPick(opt.id)}
            >
              <VisualPreview group={group} id={opt.id} />
              <span className="theme-swatch-label">{opt.label}</span>
              <span className="visual-option-hint">{opt.hint}</span>
              <span className="theme-swatch-state">
                {selected ? "Selecionado" : "Usar este"}
              </span>
            </button>
          );
        })}
      </div>
    </>
  );

  const visualToggleRow = (
    label: string,
    hint: string,
    on: boolean,
    onToggle: (next: boolean) => void,
    preview: JSX.Element,
    onText = "Mostrando",
    offText = "Oculto"
  ) => (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={`${label}: ${on ? onText : offText}. ${hint}`}
      className={`visual-toggle${on ? " visual-toggle-on" : ""}`}
      onClick={() => onToggle(!on)}
    >
      {preview}
      <span className="visual-toggle-text">
        <strong>{label}</strong>
        <small>{hint}</small>
      </span>
      <span className="visual-toggle-state" aria-hidden="true">
        {on ? onText : offText}
      </span>
    </button>
  );

  /**
   * Mostrador digital de dB editável: tocar abre a digitação
   * (teclado numérico no celular); Enter ou sair do campo confirma,
   * Esc cancela. Fora de -60 a +15 ajusta ao limite com aviso;
   * texto inválido volta ao valor anterior.
   */
  const dbDisplay = (
    id: string,
    volume: number,
    onChange: (volume: number) => void,
    label: string,
    clip: boolean,
    extraClass = ""
  ) => {
    if (editingDb?.id === id) {
      const confirm = () => {
        if (dbEditCancelled.current) {
          dbEditCancelled.current = false;
          setEditingDb(null);
          return;
        }
        const parsed = parseDbInput(editingDb.text);
        setEditingDb(null);
        if (!parsed) {
          showStatus(
            "info",
            `Valor de dB inválido: “${editingDb.text}”. Use um número de -60 a +15, ex.: -9,7.`
          );
          return;
        }
        onChange(parsed.volume);
        if (parsed.clamped) {
          showStatus(
            "info",
            `dB ajustado para ${parsed.db.toString().replace(".", ",")}: o limite é de -60 a +15.`
          );
        }
      };
      return (
        <input
          className={`channel-db-display channel-db-input ${extraClass}`}
          type="text"
          inputMode="decimal"
          autoFocus
          value={editingDb.text}
          aria-label={`Digitar dB de ${label}, de -60 a +15`}
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => setEditingDb({ id, text: e.target.value })}
          onBlur={confirm}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              e.currentTarget.blur();
            } else if (e.key === "Escape") {
              e.preventDefault();
              dbEditCancelled.current = true;
              e.currentTarget.blur();
            }
          }}
        />
      );
    }
    return (
      <button
        type="button"
        className={`channel-db-display channel-db-button ${extraClass}`}
        aria-label={`${label}: ${formatDbDisplay(volume)}${clip ? ", clipando" : ""}. Toque para digitar o dB.`}
        title="Toque para digitar o dB"
        onClick={() =>
          setEditingDb({
            id,
            text: formatDbDisplay(volume).replace(" dB", "").replace("-∞", "-60"),
          })
        }
      >
        <span className="channel-db-value">
          {formatDbDisplay(volume).replace(" dB", "")}
        </span>
        <span className="channel-db-unit">dB</span>
        {clip && <span className="clip-badge">CLIP</span>}
      </button>
    );
  };

  /* Painel FX estilo mesa digital (referência visual do usuário,
     desenho próprio): abas EQ/COMP, gráfico grande escuro, EQ com
     curva branca e pontos coloridos numerados arrastáveis e faders
     FREQ/Q/GAIN embaixo do gráfico; compressor com gráfico de transferência
     azul, ponto de threshold arrastável, faders RATIO/ATTACK/
     RELEASE/GAIN e medidores IN/OUT/COMP. */
  type FxSelection =
    | { kind: "track"; trackId: string }
    | { kind: "master" }
    | { kind: "pad" };
  const fxPanelRender = (selection: FxSelection | null, embedded = false) => {
    if (!selection) return null;
    const track =
      selection.kind === "track"
        ? tracks.find((t) => t.id === selection.trackId)
        : undefined;
    if (selection.kind === "track" && !track) return null;
    const fx = track
      ? fxForTrack(track)
      : selection.kind === "pad"
        ? padFx
        : masterFx;
    const title = track
      ? track.name
      : selection.kind === "pad"
        ? "PAD"
        : "Projeto geral (Master)";
    const band = fx.bands[fxBand];
    const update = (next: ChannelFx) => {
      if (track) {
        setFxByTrack((old) => ({ ...old, [track.sourceName]: next }));
      } else if (selection.kind === "pad") {
        setPadFx(next);
      } else {
        setMasterFx(next);
      }
    };
    const updateBand = (
      index: number,
      patch: Partial<ChannelFx["bands"][number]>
    ) => {
      const bands = fx.bands.map((b, i) =>
        i === index ? { ...b, ...patch } : b
      ) as ChannelFx["bands"];
      update({ ...fx, eqEnabled: true, bands });
    };
    // Gráfico grande preenchendo a tela: formato do desenho
    // acompanha retrato/paisagem para não sobrar faixa vazia.
    const portrait =
      typeof window !== "undefined" && window.innerHeight >= window.innerWidth;
    const W =
      fxGraphSize.eq.w > 40
        ? fxGraphSize.eq.w
        : embedded
          ? portrait
            ? 680
            : 960
          : 640;
    const H =
      fxGraphSize.eq.h > 40
        ? fxGraphSize.eq.h
        : embedded
          ? portrait
            ? 512
            : 220
          : 440;
    // Unidade de desenho: pontos/texto acompanham a largura real.
    const u = Math.max(0.45, Math.min(0.85, W / 760));
    const freqToX = (freq: number) =>
      (Math.log2(freq / 20) / Math.log2(16000 / 20)) * W;
    const gainToY = (gain: number) => H / 2 - (gain / 15) * (H / 2 - 18);
    const curvePts = Array.from({ length: 97 }, (_, i) => {
      const freq = 20 * Math.pow(16000 / 20, i / 96);
      const db = Math.max(
        -15,
        Math.min(
          15,
          eqResponseDb(fx.bands, freq, fx.eqEnabled, {
            enabled: fx.hpfEnabled,
            freq: fx.hpfFreq,
          })
        )
      );
      return [freqToX(freq), gainToY(db)] as const;
    });
    const curve =
      curvePts
        .map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`)
        .join(" ");
    const curveFill = `${curve} L${W},${gainToY(0)} L0,${gainToY(0)} Z`;
    const dragEq = (event: React.PointerEvent<SVGSVGElement>) => {
      const rect = event.currentTarget.getBoundingClientRect();
      const x = ((event.clientX - rect.left) / rect.width) * W;
      const y = ((event.clientY - rect.top) / rect.height) * H;
      const freq =
        20 * Math.pow(16000 / 20, Math.max(0, Math.min(1, x / W)));
      const gain = Math.max(
        -15,
        Math.min(15, ((H / 2 - y) / (H / 2 - 18)) * 15)
      );
      // Ponto azul do corte de graves (HPF) na esquerda: arrastar
      // ele move só a frequência do corte (20 Hz a 1 kHz) e liga.
      const hpfX = freqToX(fx.hpfFreq);
      const hpfY = gainToY(fx.hpfEnabled ? -3 : 0);
      let target: "hpf" | number =
        fxDragTarget ?? fxBand;
      if (event.type === "pointerdown") {
        const distHpf = Math.hypot(x - hpfX, y - hpfY);
        let best = Infinity;
        let nearest = fxBand;
        fx.bands.forEach((b, i) => {
          const d = Math.hypot(
            x - freqToX(b.freq),
            y - gainToY(fx.eqEnabled ? b.gain : 0)
          );
          if (d < best) {
            best = d;
            nearest = i;
          }
        });
        target = distHpf <= Math.max(56, best) ? "hpf" : nearest;
        setFxDragTarget(target);
        if (target !== "hpf") setFxBand(target);
      }
      if (target === "hpf") {
        update({
          ...fx,
          hpfEnabled: true,
          hpfFreq: Math.round(
            Math.max(HPF_MIN_FREQ, Math.min(HPF_MAX_FREQ, freq))
          ),
        });
        return;
      }
      updateBand(target, {
        freq: Math.round(freq),
        gain: Math.round(gain * 10) / 10,
      });
    };
    // Transferência do compressor: entrada -60..0 dB (x), saída
    // -60..+12 dB (y).
    const compOut = (inputDb: number) => compTransferDb(fx, inputDb);
    // Compressor: desenho largo e menos alto, igual ao EQ, para o
    // ponto T não deformar (preserveAspectRatio="none" só estica
    // sem oval quando a proporção do desenho bate com a da caixa).
    const CW = fxGraphSize.comp.w > 40 ? fxGraphSize.comp.w : W;
    const CH =
      fxGraphSize.comp.h > 40
        ? fxGraphSize.comp.h
        : embedded
          ? portrait
            ? 400
            : 286
          : 340;
    const uc = Math.max(0.45, Math.min(0.85, CW / 760));
    const compX = (db: number) => ((db + 60) / 60) * CW;
    const compY = (db: number) => CH - ((db + 60) / 72) * CH;
    const tCx = Math.max(26 * uc, Math.min(CW - 26 * uc, compX(fx.threshold)));
    const tCy = Math.max(
      26 * uc,
      Math.min(
        CH - 26 * uc,
        compY(Math.max(-60, Math.min(12, compOut(fx.threshold))))
      )
    );
    const compPts = Array.from({ length: 61 }, (_, i) => {
      const inputDb = -60 + i;
      return [compX(inputDb), compY(Math.max(-60, Math.min(12, compOut(inputDb))))] as const;
    });
    const compCurve =
      compPts
        .map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`)
        .join(" ");
    const compFill = `${compCurve} L${CW},${CH} L0,${CH} Z`;
    const dragThreshold = (event: React.PointerEvent<SVGSVGElement>) => {
      const rect = event.currentTarget.getBoundingClientRect();
      const x = ((event.clientX - rect.left) / rect.width) * CW;
      const threshold = Math.round(
        Math.max(-60, Math.min(0, (x / CW) * 60 - 60))
      );
      update({ ...fx, compEnabled: true, threshold });
    };
    const meterDb = (level: number) =>
      level > 0.0001 ? Math.max(-60, 20 * Math.log10(level)) : -60;
    const inLevel = track
      ? trackMeters[track.id] || 0
      : selection.kind === "pad"
        ? pad.enabled
          ? Math.min(1, pad.volume * 0.55)
          : 0
        : masterMeter;
    const inDb = meterDb(inLevel);
    const outDb = Math.max(
      -60,
      Math.min(12, inDb + (fx.compEnabled ? fxReduction + fx.makeup : 0))
    );
    const verticalFader = (
      label: string,
      valueLabel: string,
      min: number,
      max: number,
      step: number,
      value: number,
      onChange: (value: number) => void,
      aria: string,
      colorClass = ""
    ) => (
      <label className={`fx-vfader ${colorClass}`}>
        <span className="fx-vfader-label">{label}</span>
        <strong>{valueLabel}</strong>
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          aria-label={aria}
          onChange={(e) => onChange(Number(e.target.value))}
        />
      </label>
    );
    const meterBar = (label: string, db: number, maxDb: number, cls: string) => (
      <div className="fx-meter-col" aria-label={`Medidor ${label}: ${Math.round(db)} dB`}>
        <div className="fx-meter-track">
          <span
            className={`fx-meter-fill ${cls}`}
            style={{
              height: `${Math.max(0, Math.min(100, ((db + 60) / (maxDb + 60)) * 100))}%`,
            }}
          />
        </div>
        <span>{label}</span>
      </div>
    );
    const panel = (
        <div
          className={`fx-panel${embedded ? " fx-panel-embedded" : ""}`}
          role={embedded ? "region" : "dialog"}
          aria-label={`Equalizador e compressor de ${title}`}
          onClick={(e) => e.stopPropagation()}
          onKeyDown={(e) => {
            if (e.key === "Escape" && !embedded) setFxPanel(null);
          }}
        >
          <div className="color-picker-head">
            <strong>EQ + Compressor</strong>
            <span className="muted">{title}</span>
            {!embedded && (
              <button
                type="button"
                className="btn btn-ghost btn-small"
                onClick={() => setFxPanel(null)}
                aria-label="Fechar o painel de EQ e compressor"
              >
                ✕
              </button>
            )}
          </div>
          <div className="fx-tabs" role="tablist" aria-label="Equalizador ou compressor">
            <button
              type="button"
              role="tab"
              aria-selected={fxTab === "eq"}
              className={`fx-tab fx-tab-eq${fxTab === "eq" ? " fx-tab-on" : ""}`}
              onClick={() => setFxTab("eq")}
            >
              EQ{fx.eqEnabled || fx.hpfEnabled ? " ●" : ""}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={fxTab === "comp"}
              className={`fx-tab fx-tab-comp${fxTab === "comp" ? " fx-tab-on" : ""}`}
              onClick={() => setFxTab("comp")}
            >
              COMP{fx.compEnabled ? " ●" : ""}
            </button>
            {fxTab === "eq" ? (
              <button
                type="button"
                className={`btn btn-small fx-bypass${fx.eqEnabled ? " btn-primary" : " btn-ghost"}`}
                aria-pressed={fx.eqEnabled}
                onClick={() => update({ ...fx, eqEnabled: !fx.eqEnabled })}
              >
                {fx.eqEnabled ? "EQ LIGADO" : "EQ DESLIGADO"}
              </button>
            ) : (
              <button
                type="button"
                className={`btn btn-small fx-bypass${fx.compEnabled ? " btn-primary" : " btn-ghost"}`}
                aria-pressed={fx.compEnabled}
                onClick={() => update({ ...fx, compEnabled: !fx.compEnabled })}
              >
                {fx.compEnabled ? "COMP LIGADO" : "COMP DESLIGADO"}
              </button>
            )}
          </div>
          {fxTab === "eq" ? (
            <>
              <div className="fx-stage">
                <svg
                  ref={(el) => {
                    fxEqSvgRef.current = el;
                    if (el) requestAnimationFrame(measureFxGraphs);
                  }}
                  className="fx-graph"
                  viewBox={`0 0 ${W} ${H}`}
                  preserveAspectRatio="none"
                  role="img"
                  aria-label="Curva do equalizador. Arraste o ponto azul HPF para o corte de graves e os pontos numerados para ajustar cada banda."
                  onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture(e.pointerId);
                    dragEq(e);
                  }}
                  onPointerMove={(e) => {
                    if (e.buttons > 0) dragEq(e);
                  }}
                  onPointerUp={() => setFxDragTarget(null)}
                  onPointerCancel={() => setFxDragTarget(null)}
                >
                  {[20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 16000].map(
                    (freq) => (
                      <g key={freq}>
                        <line x1={freqToX(freq)} y1="0" x2={freqToX(freq)} y2={H} className="fx-grid" />
                        <text x={freqToX(freq) + 3} y={H - 6} className="fx-axis" style={{ fontSize: 15 * u }}>
                          {formatFreq(freq)}
                        </text>
                      </g>
                    )
                  )}
                  {[15, 0, -15].map((db) => (
                    <g key={db}>
                      <line x1="0" y1={gainToY(db)} x2={W} y2={gainToY(db)} className={db === 0 ? "fx-zero" : "fx-grid"} />
                      <text x="6" y={gainToY(db) - 4} className="fx-axis" style={{ fontSize: 15 * u }}>
                        {db > 0 ? `+${db}` : db}
                      </text>
                    </g>
                  ))}
                  {fx.hpfEnabled && (
                    <rect
                      x="0"
                      y="0"
                      width={freqToX(fx.hpfFreq)}
                      height={H}
                      className="fx-hpf-shade"
                    />
                  )}
                  <path d={curveFill} className="fx-curve-fill" />
                  <path d={curve} className="fx-curve-white" fill="none" style={{ strokeWidth: 3.5 * u }} />
                  {fx.hpfEnabled && (
                    <line
                      x1={freqToX(fx.hpfFreq)}
                      y1="0"
                      x2={freqToX(fx.hpfFreq)}
                      y2={H}
                      className="fx-hpf-line"
                    />
                  )}
                  <g>
                    <circle
                      cx={freqToX(fx.hpfFreq)}
                      cy={gainToY(fx.hpfEnabled ? -3 : 0)}
                      r={27 * u}
                      className={`fx-hpf-point${fx.hpfEnabled ? "" : " fx-hpf-point-off"}`}
                    />
                    <text
                      x={freqToX(fx.hpfFreq)}
                      y={gainToY(fx.hpfEnabled ? -3 : 0) + 5}
                      textAnchor="middle"
                      className="fx-hpf-num"
                      style={{ fontSize: 16 * u }}
                    >
                      HPF
                    </text>
                  </g>
                  {fx.bands.map((b, i) => (
                    <g key={i}>
                      <circle
                        cx={freqToX(b.freq)}
                        cy={gainToY(fx.eqEnabled ? b.gain : 0)}
                        r={(i === fxBand ? 29 : 24) * u}
                        className={`fx-point fx-band-${i}${i === fxBand ? " fx-point-on" : ""}`}
                      />
                      <text
                        x={freqToX(b.freq)}
                        y={gainToY(fx.eqEnabled ? b.gain : 0) + 6}
                        textAnchor="middle"
                        className="fx-point-num"
                        style={{ fontSize: 19 * u }}
                      >
                        {i + 1}
                      </text>
                    </g>
                  ))}
                </svg>
                <div className="fx-rail" aria-label={`Faders da banda ${fxBand + 1}, ${EQ_BAND_LABELS[fxBand]}`}>
                  {verticalFader(
                    "FREQ",
                    `${formatFreq(band.freq)}Hz`,
                    0,
                    1000,
                    1,
                    Math.round(
                      (Math.log2(band.freq / 20) / Math.log2(16000 / 20)) * 1000
                    ),
                    (v) =>
                      updateBand(fxBand, {
                        freq: Math.round(20 * Math.pow(16000 / 20, v / 1000)),
                      }),
                    `Frequência de ${EQ_BAND_LABELS[fxBand]} de ${title}`
                  )}
                  {verticalFader(
                    "Q",
                    `${band.q}`,
                    0.3,
                    8,
                    0.1,
                    band.q,
                    (v) => updateBand(fxBand, { q: Math.round(v * 10) / 10 }),
                    `Q de ${EQ_BAND_LABELS[fxBand]} de ${title}`
                  )}
                  {verticalFader(
                    "GAIN",
                    `${band.gain > 0 ? "+" : ""}${band.gain}dB`,
                    -15,
                    15,
                    0.5,
                    band.gain,
                    (v) => updateBand(fxBand, { gain: v }),
                    `Ganho de ${EQ_BAND_LABELS[fxBand]} de ${title} em dB`,
                    "fx-vfader-gain"
                  )}
                </div>
              </div>
              <div className="fx-band-chips" aria-label="Escolher a banda do equalizador">
                {fx.bands.map((b, i) => (
                  <button
                    key={i}
                    type="button"
                    aria-pressed={i === fxBand}
                    className={`fx-band-chip fx-band-${i}${i === fxBand ? " fx-chip-on" : ""}`}
                    onClick={() => setFxBand(i)}
                  >
                    {i + 1} {EQ_BAND_LABELS[i]} · {formatFreq(b.freq)}Hz ·{" "}
                    {b.gain > 0 ? "+" : ""}
                    {b.gain}dB
                  </button>
                ))}
              </div>
              <div
                className="fx-hpf-row"
                aria-label={`Corte de graves (HPF) de ${title}: ${fx.hpfEnabled ? `${fx.hpfFreq} Hz` : "desligado"}`}
              >
                <button
                  type="button"
                  className={`btn btn-small fx-hpf-toggle${fx.hpfEnabled ? " btn-primary" : " btn-ghost"}`}
                  aria-pressed={fx.hpfEnabled}
                  aria-label={`Corte de graves (HPF) de ${title}: ${fx.hpfEnabled ? "ligado" : "desligado"}`}
                  onClick={() =>
                    update({ ...fx, hpfEnabled: !fx.hpfEnabled })
                  }
                >
                  Corte de graves (HPF) {fx.hpfEnabled ? "LIGADO" : "DESLIGADO"}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1000}
                  step={1}
                  value={Math.round(
                    (Math.log2(fx.hpfFreq / HPF_MIN_FREQ) /
                      Math.log2(HPF_MAX_FREQ / HPF_MIN_FREQ)) *
                      1000
                  )}
                  aria-label={`Frequência do corte de graves (HPF) de ${title}, de 20 Hz a 1 kHz`}
                  onChange={(e) =>
                    update({
                      ...fx,
                      hpfEnabled: true,
                      hpfFreq: Math.round(
                        HPF_MIN_FREQ *
                          Math.pow(
                            HPF_MAX_FREQ / HPF_MIN_FREQ,
                            Number(e.target.value) / 1000
                          )
                      ),
                    })
                  }
                />
                <strong>{formatFreq(fx.hpfFreq)}Hz</strong>
              </div>
              <div className="fx-presets" aria-label="Presets de equalizador">
                {EQ_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    className="btn btn-ghost btn-small"
                    onClick={() =>
                      update({
                        ...fx,
                        eqEnabled: true,
                        bands: preset.bands,
                        hpfEnabled: preset.hpfEnabled,
                        hpfFreq: preset.hpfFreq,
                      })
                    }
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <>
              <div
                className="fx-comp-types"
                role="radiogroup"
                aria-label={`Tipo de compressor de ${title}`}
              >
                {COMP_TYPES.map((spec) => {
                  const mini = Array.from({ length: 25 }, (_, i) => {
                    const inputDb = -60 + (i / 24) * 60;
                    const out = compTransferDb(
                      { ...fx, compEnabled: true, compType: spec.id, makeup: 0 },
                      inputDb
                    );
                    const x = (i / 24) * 48;
                    const y = 28 - ((Math.max(-60, Math.min(0, out)) + 60) / 60) * 28;
                    return `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
                  }).join(" ");
                  const on = fx.compType === spec.id;
                  return (
                    <button
                      key={spec.id}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      aria-label={`Compressor ${spec.label} (${spec.sub}): ${spec.desc}`}
                      className={`fx-comp-type${on ? " fx-comp-type-on" : ""}`}
                      style={{ ["--comp-color" as string]: spec.color }}
                      onClick={() =>
                        update({ ...fx, compEnabled: true, compType: spec.id })
                      }
                    >
                      <svg viewBox="0 0 48 28" aria-hidden="true">
                        <path d={mini} fill="none" />
                      </svg>
                      <strong>{spec.label}</strong>
                      <small>{spec.sub}</small>
                    </button>
                  );
                })}
              </div>
              <p className="fx-comp-type-desc" aria-live="polite">
                <strong>
                  {compTypeSpec(fx.compType).label} ·{" "}
                  {compTypeSpec(fx.compType).sub}
                </strong>{" "}
                — {compTypeSpec(fx.compType).desc} Ataque efetivo{" "}
                {Math.round(effectiveCompParams(fx).attack * 1000)} ms,
                release {Math.round(effectiveCompParams(fx).release * 1000)}{" "}
                ms.
              </p>
              <div className="fx-stage fx-stage-comp">
                <svg
                  ref={(el) => {
                    fxCompSvgRef.current = el;
                    if (el) requestAnimationFrame(measureFxGraphs);
                  }}
                  className="fx-graph fx-graph-comp"
                  viewBox={`0 0 ${CW} ${CH}`}
                  preserveAspectRatio="none"
                  role="img"
                  aria-label="Gráfico do compressor. Arraste o ponto T para ajustar o threshold."
                  onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture(e.pointerId);
                    dragThreshold(e);
                  }}
                  onPointerMove={(e) => {
                    if (e.buttons > 0) dragThreshold(e);
                  }}
                >
                  {[-60, -40, -20, 0].map((db) => (
                    <g key={db}>
                      <line x1={compX(db)} y1="0" x2={compX(db)} y2={CH} className="fx-grid" />
                      <text x={compX(db) + 3} y={CH - 6} className="fx-axis" style={{ fontSize: 15 * uc }}>
                        {db}
                      </text>
                      <line x1="0" y1={compY(db)} x2={CW} y2={compY(db)} className="fx-grid" />
                    </g>
                  ))}
                  <path d={compFill} className="fx-comp-fill" />
                  <path d={compCurve} className="fx-comp-line" fill="none" style={{ strokeWidth: 3.5 * uc }} />
                  <circle
                    cx={tCx}
                    cy={tCy}
                    r={24 * uc}
                    className="fx-threshold-point"
                  />
                  <text
                    x={tCx}
                    y={tCy + 6}
                    textAnchor="middle"
                    className="fx-point-num"
                    style={{ fontSize: 19 * uc }}
                  >
                    T
                  </text>
                </svg>
                <div className="fx-comp-controls">
                <div className="fx-meters" aria-label="Medidores do compressor">
                  {meterBar("IN", inDb, 0, "fx-meter-in")}
                  {meterBar("OUT", outDb, 12, "fx-meter-out")}
                  {meterBar(
                    "COMP",
                    fx.compEnabled ? -60 + Math.min(60, Math.abs(fxReduction) * 3) : -60,
                    0,
                    "fx-meter-comp"
                  )}
                </div>
                <div className="fx-rail fx-rail-comp" aria-label="Faders do compressor">
                  {verticalFader(
                    "RATIO",
                    `${fx.ratio}`,
                    1,
                    20,
                    0.5,
                    fx.ratio,
                    (v) => update({ ...fx, compEnabled: true, ratio: v }),
                    `Ratio do compressor de ${title}`
                  )}
                  {verticalFader(
                    "ATTACK",
                    `${Math.round(fx.attack * 1000)}ms`,
                    1,
                    300,
                    1,
                    Math.round(fx.attack * 1000),
                    (v) => update({ ...fx, compEnabled: true, attack: v / 1000 }),
                    `Attack do compressor de ${title}`
                  )}
                  {verticalFader(
                    "RELEASE",
                    `${Math.round(fx.release * 1000)}ms`,
                    50,
                    1000,
                    10,
                    Math.round(fx.release * 1000),
                    (v) => update({ ...fx, compEnabled: true, release: v / 1000 }),
                    `Release do compressor de ${title}`
                  )}
                  {verticalFader(
                    "GAIN",
                    `${fx.makeup > 0 ? "+" : ""}${fx.makeup}dB`,
                    -12,
                    24,
                    0.5,
                    fx.makeup,
                    (v) => update({ ...fx, compEnabled: true, makeup: v }),
                    `Ganho de saída do compressor de ${title}`,
                    "fx-vfader-gain"
                  )}
                </div>
                </div>
              </div>
              <div
                className="fx-gr"
                aria-label={`Redução de ganho do compressor: ${Math.abs(Math.round(fxReduction))} dB`}
              >
                <span>Redução</span>
                <div className="record-meter fx-gr-meter">
                  <span
                    className="record-meter-fill fx-gr-fill"
                    style={{
                      width: `${Math.min(100, (Math.abs(fxReduction) / 20) * 100)}%`,
                    }}
                  />
                </div>
                <strong>{fx.compEnabled ? `${Math.round(fxReduction)} dB` : "—"}</strong>
              </div>
              <label className="fx-slider-row">
                <span>Threshold</span>
                <input
                  type="range"
                  min={-60}
                  max={0}
                  step={1}
                  value={fx.threshold}
                  aria-label={`Threshold do compressor de ${title}`}
                  onChange={(e) =>
                    update({
                      ...fx,
                      compEnabled: true,
                      threshold: Number(e.target.value),
                    })
                  }
                />
                <strong>{fx.threshold} dB</strong>
              </label>
              <div className="fx-presets" aria-label="Presets de compressor">
                {COMP_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    className="btn btn-ghost btn-small"
                    onClick={() =>
                      update({
                        ...fx,
                        compEnabled: true,
                        compType: preset.compType,
                        threshold: preset.threshold,
                        ratio: preset.ratio,
                        attack: preset.attack,
                        release: preset.release,
                        makeup: preset.makeup,
                      })
                    }
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </>
          )}
          <small className="muted">
            Vale ao vivo, na exportação e no projeto salvo. A gravação
            continua limpa no arquivo — o efeito é só do projeto.
          </small>
        </div>
    );
    return embedded ? (
      panel
    ) : (
      <div className="color-picker-backdrop" onClick={() => setFxPanel(null)}>
        {panel}
      </div>
    );
  };

  const masterStrip = (
      <article className="channel-strip channel-master" aria-label="Canal master">
        {dbDisplay("master", volumeMaster, setVolumeMaster, "Volume master", masterClip, "channel-db-master")}
        <div className="master-spacer" aria-hidden="true" />
        <div className="channel-buttons channel-buttons-master channel-buttons-single">
          <button
            className="toggle-btn toggle-repeat"
            onClick={() => setVolumeMaster(1)}
            aria-label="Master em 100 por cento"
          >
            100%
          </button>
        </div>
        <div className="channel-fader-row">
          <LedMeter value={masterMeter} label="Nível master" />
          <VerticalFader
            value={volumeMaster}
            onChange={setVolumeMaster}
            label="Volume master"
            variant="master"
          />
        </div>
        <div className="scribble scribble-master channel-name-below">
          <span className="scribble-master-name">MASTER</span>
        </div>
      </article>
  );

  const importingBox = importing && (
    <div className="importing-box">
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={importing.total}
        aria-valuenow={importing.done}
        aria-label={`Importando faixas: ${importing.done} de ${importing.total}`}
        className="progress-track"
      >
        <div
          className="progress-fill"
          style={{ width: `${Math.round((importing.done / importing.total) * 100)}%` }}
        />
      </div>
      <small>
        Importando… {importing.done} de {importing.total} faixa(s)
        {importing.ready > 0
          ? ` · ${importing.ready} pronta(s) para tocar`
          : " · a mesa já está montada, o play libera na primeira pronta"}
      </small>
      <button
        type="button"
        className="btn btn-ghost btn-small importing-cancel"
        onClick={() => {
          importCancelRef.current = true;
        }}
      >
        Cancelar importação
      </button>
    </div>
  );

  const statusToast = status && (
    <div
      className={`status-toast${screen === "mesa" ? "" : " status-toast-menu"} status-${status.kind}`}
      role={status.kind === "error" ? "alert" : "status"}
      aria-live={status.kind === "error" ? "assertive" : "polite"}
    >
      <span>{status.text}</span>
      <button onClick={() => setStatus(null)} aria-label="Fechar aviso">
        ✕
      </button>
    </div>
  );

  // Compasso, clique e metrônomo moram em Criar faixa (pedido do
  // usuário): é lá que se prepara a gravação. As configurações são as
  // mesmas do projeto — clique sincronizado e transporte na mesa
  // continuam refletindo o que for escolhido aqui.
  /* Tipo de pad + acompanhar/solto, igual em Criar faixa e Saídas. */
  const padControls = () => (
    <>
      <div className="pad-type-row" role="radiogroup" aria-label="Tipo de pad">
        {PAD_TYPE_OPTIONS.map((option) => (
          <button
            key={option.id}
            type="button"
            role="radio"
            aria-checked={pad.padType === option.id}
            aria-label={`Tipo de pad: ${option.label}. ${option.hint}`}
            title={option.hint}
            className={`pad-type-option${pad.padType === option.id ? " pad-key-on" : ""}`}
            onClick={() => setPad((old) => ({ ...old, padType: option.id }))}
          >
            {option.label}
          </button>
        ))}
      </div>
      <div className="pad-type-row" role="radiogroup" aria-label="Tom do pad: acompanhar a música ou tom livre">
        <button
          type="button"
          role="radio"
          aria-checked={!pad.freeKey}
          aria-label="Pad acompanhando o tom da música"
          className={`pad-type-option${!pad.freeKey ? " pad-key-on" : ""}`}
          onClick={() => setPad((old) => ({ ...old, freeKey: false }))}
        >
          Acompanhar o tom da música
        </button>
        <button
          type="button"
          role="radio"
          aria-checked={pad.freeKey}
          aria-label="Pad solto, em tom livre escolhido por você"
          className={`pad-type-option${pad.freeKey ? " pad-key-on" : ""}`}
          onClick={() =>
            setPad((old) => ({
              ...old,
              freeKey: true,
              manualRoot: old.manualRoot ?? songBaseRoot,
              manualMode: old.manualMode ?? songBaseMode,
            }))
          }
        >
          Tom livre (pad solto)
        </button>
      </div>
      {pad.freeKey ? (
        <div
          className="pad-key-grid"
          role="radiogroup"
          aria-label="Tom livre do PAD, maiores e menores"
        >
          {(["maior", "menor"] as const).map((mode) =>
            NOTE_NAMES_EN.map((name, root) => {
              const label = mode === "menor" ? `${name}m` : name;
              const selected =
                pad.manualRoot === root && (pad.manualMode ?? "maior") === mode;
              return (
                <button
                  key={label}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  aria-label={`PAD em ${keyName(root, mode)} (${label})`}
                  className={`pad-key-option${selected ? " pad-key-on" : ""}`}
                  onClick={() =>
                    setPad((old) => ({
                      ...old,
                      freeKey: true,
                      manualRoot: root,
                      manualMode: mode,
                    }))
                  }
                >
                  {label}
                </button>
              );
            })
          )}
        </div>
      ) : (
        <p className="muted pad-follow-note">
          O pad segue o tom da música ({songBaseLabel}
          {effectiveSemitones !== 0 ? `, valendo ${padKeyLabel}` : ""}).
          Em “Tom livre” ele fica solto: a música pode estar em Dm e o
          pad em F, por exemplo.
        </p>
      )}
    </>
  );

  const compassoCliqueCards = () => (
    <div className="create-tempo-layout">
              <div className="card">
                <h2>COMPASSO E CLIQUE</h2>
                <div className="form-grid">
                  <div>
                    <label htmlFor="bpm-original">BPM original da música</label>
                    <input
                      id="bpm-original"
                      className="text-input"
                      type="text"
                      inputMode="decimal"
                      value={originalBpmInput}
                      onChange={(e) => setOriginalBpmInput(e.target.value)}
                      onBlur={() => {
                        if (!originalBpmValid) {
                          setOriginalBpmInput("120");
                          showStatus("info", "BPM original inválido; voltei para 120. Use um valor entre 30 e 300.");
                        } else {
                          setOriginalBpmInput(String(originalBpm));
                        }
                      }}
                      aria-describedby="bpm-original-help"
                    />
                    <small id="bpm-original-help" className="muted">
                      {originalBpmValid ? "Andamento em que as faixas foram gravadas." : "Use um valor entre 30 e 300."}
                    </small>
                  </div>
                  <div>
                    <span id="time-signature-label">Compasso</span>
                    <button
                      className="btn btn-primary btn-block"
                      onClick={() => setTimeSignatureOpen((open) => !open)}
                      aria-expanded={timeSignatureOpen}
                      aria-labelledby="time-signature-label"
                      aria-label={`Compasso atual ${beatsPerBar} por 4. Toque para escolher outro compasso`}
                    >
                      {beatsPerBar}/4 {timeSignatureOpen ? "▲" : "▼"}
                    </button>
                    <small className="muted">Tempos por compasso: 3/4, 4/4, 5/4, 6/4…</small>
                  </div>
                  <div>
                    <span id="subdivision-label">Subdivisão do clique</span>
                    <div className="segmented" role="group" aria-labelledby="subdivision-label">
                      {[
                        { value: 1, label: "1", name: "semínima, um clique por tempo" },
                        { value: 2, label: "2", name: "colcheias, dois cliques por tempo" },
                        { value: 3, label: "3", name: "tercina, três cliques por tempo" },
                        { value: 4, label: "4", name: "semicolcheias, quatro cliques por tempo" },
                      ].map((option) => (
                        <button
                          key={option.value}
                          className={`segmented-btn${subdivision === option.value ? " segmented-on" : ""}`}
                          aria-pressed={subdivision === option.value}
                          aria-label={`Subdivisão ${option.name}`}
                          onClick={() => setSubdivision(option.value)}
                        >
                          {option.label}
                        </button>
                      ))}
                    </div>
                    <small className="muted">Cliques por tempo: 1, 2, 3 ou 4.</small>
                  </div>
                  <div>
                    <label htmlFor="first-beat-offset">Primeiro tempo em (segundos)</label>
                    <input
                      id="first-beat-offset"
                      className="text-input"
                      type="text"
                      inputMode="decimal"
                      value={offsetInput}
                      onChange={(e) => setOffsetInput(e.target.value)}
                      onBlur={() => setOffsetInput(String(offsetSeconds))}
                    />
                    <small className="muted">Se há introdução antes do tempo 1.</small>
                  </div>
                </div>

                {timeSignatureOpen && (
                  <div className="time-signature-box">
                    <div className="card-head">
                      <strong>Escolha o compasso</strong>
                      <button
                        className="btn btn-ghost btn-small"
                        onClick={() => setTimeSignatureOpen(false)}
                        aria-label="Fechar seleção de compasso"
                      >
                        FECHAR ✕
                      </button>
                    </div>
                    <div className="time-signature-grid" role="group" aria-label="Compassos de 1 por 4 até 16 por 4">
                      {Array.from({ length: 16 }, (_, i) => i + 1).map((beats) => (
                        <button
                          key={beats}
                          className={`segmented-btn${beatsPerBar === beats ? " segmented-on" : ""}`}
                          aria-pressed={beatsPerBar === beats}
                          aria-label={`Compasso ${beats} por 4`}
                          onClick={() => {
                            setBeatsPerBar(beats);
                            setTimeSignatureOpen(false);
                            showStatus("info", `Compasso definido para ${beats}/4.`);
                          }}
                        >
                          {beats}/4
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <label className="check-label" htmlFor="click-enabled">
                  <input
                    id="click-enabled"
                    type="checkbox"
                    checked={clickEnabled}
                    onChange={(e) => setClickEnabled(e.target.checked)}
                  />
                  Clique de metrônomo junto com as faixas
                </label>
                <label htmlFor="click-volume">
                  Volume do clique: {Math.round(clickVolume * 100)}%
                </label>
                <input
                  id="click-volume"
                  type="range"
                  min="0"
                  max="1"
                  step="0.01"
                  value={clickVolume}
                  onChange={(e) => setClickVolume(Number(e.target.value))}
                />
                {(clickEnabled || playbackRate !== 1) && tracks.length > 0 && (
                  <p className="muted">
                    Agora: compasso {currentMusical.bar}, tempo {currentMusical.beat} de{" "}
                    {beatsPerBar} ({beatsPerBar}/4).
                  </p>
                )}
              </div>

              <div className="card metronome-card">
                <h2>METRÔNOMO</h2>
                <div className="metronome-display">
                  <div
                    className="metronome-beat"
                    aria-label={
                      metronomePlaying
                        ? `Metrônomo no tempo ${metronomeBeat} de ${beatsPerBar}, compasso ${metronomeBar}`
                        : "Metrônomo parado"
                    }
                  >
                    {metronomePlaying ? metronomeBeat : "–"}
                  </div>
                  <div className="metronome-side">
                    <div className="beat-dots" aria-hidden="true">
                      {Array.from({ length: beatsPerBar }, (_, i) => i + 1).map((beat) => (
                        <span
                          key={beat}
                          className={`beat-dot${metronomePlaying && metronomeBeat === beat ? " beat-dot-active" : ""}`}
                        >
                          {beat}
                        </span>
                      ))}
                    </div>
                    <p className="muted">
                      {metronomePlaying
                        ? `Compasso ${metronomeBar} · ${originalBpm} BPM em ${beatsPerBar}/4.`
                        : "Sozinho, sem as faixas, no BPM original e no compasso escolhidos aqui — para acompanhar a gravação."}
                    </p>
                    {metronomePlaying ? (
                      <button className="btn btn-danger btn-block" onClick={() => stopMetronome(true)}>
                        ■ PARAR METRÔNOMO
                      </button>
                    ) : (
                      <button
                        className="btn btn-primary btn-block"
                        onClick={() => void startMetronome()}
                        disabled={playing}
                        aria-label="Iniciar metrônomo independente"
                      >
                        ▶ INICIAR METRÔNOMO
                      </button>
                    )}
                    {playing && !metronomePlaying && (
                      <small className="muted">Com as faixas tocando, use o clique sincronizado.</small>
                    )}
                  </div>
                </div>
              </div>
    </div>
  );

  const screenHeader = (title: string, subtitle: string) => (
    <header className="screen-header">
      <button
        className="btn btn-ghost btn-small screen-back"
        onClick={goToMenu}
        aria-label="Voltar ao menu principal"
      >
        ← MENU
      </button>
      <div className="screen-heading">
        <h1 id={`screen-title-${screen}`} tabIndex={-1}>{title}</h1>
        <p>{subtitle}</p>
      </div>
    </header>
  );

  return (
    <main
      className="app-shell"
      data-theme={theme}
      data-font-size={fontSize}
      data-fader-style={visual.faderStyle}
      data-channel-style={visual.channelStyle}
      data-wave-style={visual.waveStyle}
      data-button-size={visual.buttonSize}
      data-show-pan={visual.showPan ? "sim" : "nao"}
      data-show-rpt={visual.showRpt ? "sim" : "nao"}
      data-show-meters={visual.showMeters ? "sim" : "nao"}
      data-channel-name-size={visual.channelNameSize}
      data-high-contrast={visual.highContrast ? "sim" : "nao"}
      data-master-side={visual.masterSide}
      data-section-style={visual.sectionStyle}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept={AUDIO_FILE_ACCEPT}
        multiple
        style={{ display: "none" }}
        aria-label="Selecionar arquivos de áudio (WAV, MP3, M4A, OGG e outros)"
        onChange={(e) => void importFiles(e.target.files)}
      />
      <input
        ref={liveFileInputRef}
        type="file"
        accept={AUDIO_FILE_ACCEPT}
        multiple
        style={{ display: "none" }}
        aria-label="Selecionar arquivos de áudio da música da setlist"
        onChange={(e) => void handleSongFiles(e.target.files)}
      />
      <input
        ref={galleryCoverInputRef}
        type="file"
        accept="image/*"
        style={{ display: "none" }}
        aria-label="Escolher capa da galeria do aparelho"
        onChange={(e) => void handleGalleryCover(e.target.files)}
      />

      {screen === "intro" && (
        <section className="screen intro-screen" aria-label="Introdução do MultiMusic Studio">
          <button
            id="intro-enter"
            className="intro-enter"
            onClick={enterApp}
            aria-label="Entrar no MultiMusic Studio com som de abertura"
          >
            <span className="intro-cover" aria-hidden="true">
              <span className="intro-logo">MM</span>
              <span className="intro-bars">
                {Array.from({ length: 25 }).map((_, i) => (
                  <span
                    key={i}
                    style={{
                      height: `${22 + ((i * 29) % 72)}%`,
                      animationDelay: `${(i % 9) * 0.09}s`,
                    }}
                  />
                ))}
              </span>
            </span>
            <span className="intro-title">
              MULTIMUSIC <strong>STUDIO</strong>
            </span>
            <span className="intro-slogan">Seu estúdio no seu bolso.</span>
            <span className="intro-features" aria-hidden="true">
              <span>Até {MAX_TRACKS} faixas · WAV, MP3 e mais</span>
              <span>BPM e compasso</span>
              <span>Seções automáticas</span>
            </span>
            <span className="intro-touch">TOQUE PARA ENTRAR</span>
          </button>
        </section>
      )}

      {screen === "menu" && (
        <section className="screen menu-screen" aria-label="Menu principal">
          <header className="screen-header menu-header">
            <div className="brand" aria-hidden="true">
              <span className="brand-mark">MM</span>
              <span className="brand-text">
                MULTIMUSIC <strong>STUDIO</strong>
              </span>
            </div>
          </header>
          <div className="screen-content menu-content">
            <h1 id="screen-title-menu" className="screen-title" tabIndex={-1}>
              Menu principal
            </h1>
            <p className="screen-subtitle">
              {tracks.length > 0
                ? `${projectName.trim() || "Meu projeto"} · ${tracks.length} faixa(s) carregada(s) nesta sessão.`
                : "Comece um projeto, abra um projeto salvo ou crie suas faixas."}
            </p>
            {tracks.length > 0 && (
              <button
                className="menu-continue"
                onClick={() => goToDesk("mixer")}
                aria-label={`Continuar projeto atual ${projectName.trim() || "Meu projeto"}, com ${tracks.length} faixas`}
              >
                <MenuIcon id="continuar" />
                <span>
                  <strong>Continuar projeto atual</strong>
                  <small>
                    {projectName.trim() || "Meu projeto"} · {tracks.length}/{MAX_TRACKS} faixas
                  </small>
                </span>
                <span className="menu-arrow" aria-hidden="true">→</span>
              </button>
            )}
            {tracks.length === 0 && savedAt && (
              <button
                className="menu-continue"
                onClick={() => void restoreSavedAudios()}
                aria-label={`Restaurar projeto salvo ${projectName.trim() || "Meu projeto"} com os áudios guardados`}
              >
                <MenuIcon id="continuar" />
                <span>
                  <strong>Restaurar projeto salvo</strong>
                  <small>
                    {projectName.trim() || "Meu projeto"} · Salvo ✓ {savedAt}
                  </small>
                </span>
                <span className="menu-arrow" aria-hidden="true">→</span>
              </button>
            )}
            <nav className="menu-grid" aria-label="Opções do menu principal">
              <button className="menu-card" onClick={startNewProjectFromMenu}>
                <MenuIcon id="novo" />
                <span>
                  <strong>Novo projeto</strong>
                  <small>Começar com a mesa limpa</small>
                </span>
                <span className="menu-arrow" aria-hidden="true">→</span>
              </button>
              <button
                className="menu-card"
                onClick={() => {
                  refreshProjects();
                  setScreen("salvos");
                }}
              >
                <MenuIcon id="salvos" />
                <span>
                  <strong>Projetos salvos</strong>
                  <small>
                    {projects.length === 0
                      ? "Nenhum projeto salvo ainda"
                      : `${projects.length} projeto(s) com áudios neste aparelho`}
                  </small>
                </span>
                <span className="menu-arrow" aria-hidden="true">→</span>
              </button>
              <button className="menu-card" onClick={() => setScreen("criar")}>
                <MenuIcon id="criar" />
                <span>
                  <strong>Criar faixa</strong>
                  <small>Compasso, clique e gravar áudio</small>
                </span>
                <span className="menu-arrow" aria-hidden="true">→</span>
              </button>
              <button
                className="menu-card"
                onClick={() => setScreen("aovivo")}
              >
                <MenuIcon id="aovivo" />
                <span>
                  <strong>Modo ao vivo</strong>
                  <small>
                    {liveSongs.length === 0
                      ? "Biblioteca de arquivos prontos: uma música entra na outra"
                      : `Biblioteca com ${liveSongs.length} de ${MAX_LIVE_LIBRARY_SONGS} música(s) pronta(s)`}
                  </small>
                </span>
                <span className="menu-arrow" aria-hidden="true">→</span>
              </button>
              <button className="menu-card" onClick={() => setScreen("tutorial")}>
                <MenuIcon id="pro" />
                <span>
                  <strong>Tutorial</strong>
                  <small>Passo a passo das funções principais</small>
                </span>
                <span className="menu-arrow" aria-hidden="true">→</span>
              </button>
              <button className="menu-card menu-card-pro" onClick={() => setScreen("pro")}>
                <MenuIcon id="pro" />
                <span>
                  <strong>Conhecer MultiMusic Pro</strong>
                  <small>Recursos planejados</small>
                </span>
                <span className="menu-arrow" aria-hidden="true">→</span>
              </button>
              <button className="menu-card" onClick={goToSettings}>
                <MenuIcon id="configuracoes" />
                <span>
                  <strong>Configurações</strong>
                  <small>
                    Cor do sistema: {THEMES.find((t) => t.id === theme)?.label}
                    {" · "}Fonte:{" "}
                    {FONT_SIZES.find((f) => f.id === fontSize)?.label}
                  </small>
                </span>
                <span className="menu-arrow" aria-hidden="true">→</span>
              </button>
            </nav>
          </div>
        </section>
      )}

      {screen === "salvos" && (
        <section className="screen" aria-label="Projetos salvos">
          {screenHeader("Projetos salvos", "Projetos com áudios guardados neste aparelho.")}
          <div className="screen-content">
            <div className="card screen-card">
              <div className="alert-box screen-note" role="note">
                Salvar guarda o projeto <strong>com os arquivos de áudio</strong> neste
                aparelho: abrir restaura as faixas e é só dar play, sem reimportar.
                {storageNote ? ` ${storageNote}` : ""}
              </div>
              {projects.length === 0 ? (
                <div className="screen-empty">
                  <MenuIcon id="salvos" />
                  <h2>Nenhum projeto salvo ainda</h2>
                  <p>
                    Importe as faixas na mesa: com o salvamento automático, o projeto
                    aparece aqui sozinho, com os áudios guardados.
                  </p>
                  <button className="btn btn-primary btn-large" onClick={startNewProjectFromMenu}>
                    CRIAR NOVO PROJETO
                  </button>
                </div>
              ) : (
                <div className="saved-list" aria-label={`${projects.length} projetos salvos`}>
                  {projects.map((meta) => (
                    <div key={meta.id} className="saved-row saved-row-large">
                      <img
                        className="saved-cover"
                        src={meta.coverUrl ?? generateProjectCover(meta.name)}
                        alt=""
                      />
                      <span className="saved-meta">
                        <strong title={meta.name}>{meta.name}</strong>
                        <small>
                          {new Date(meta.savedAt).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}
                          {" · "}{meta.trackCount} faixa(s)
                          {meta.audioSaved
                            ? ` · áudios guardados (${formatMemory(meta.audioBytes)})`
                            : " · sem áudios guardados"}
                        </small>
                      </span>
                      <span className="saved-actions">
                        <button
                          className="btn btn-primary"
                          onClick={() => openSavedProject(meta)}
                          aria-label={`Abrir projeto ${meta.name} na mesa`}
                        >
                          ABRIR
                        </button>
                        <button
                          className="btn btn-ghost"
                          onClick={() => void sendSavedProjectToLive(meta)}
                          aria-label={`Mandar projeto ${meta.name} para o Modo ao vivo, com os áudios guardados, sem reimportar`}
                        >
                          ▶ AO VIVO
                        </button>
                        <button
                          className="btn btn-danger"
                          onClick={() => void deleteStoredProjectByMeta(meta)}
                          aria-label={`Excluir projeto ${meta.name} e os áudios guardados`}
                        >
                          EXCLUIR
                        </button>
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {screen === "aovivo" && (
        <section className="screen" aria-label="Modo ao vivo">
          <header className="screen-header">
            <button
              className="btn btn-ghost btn-small screen-back"
              onClick={() => setScreen("menu")}
              aria-label="Voltar ao menu principal"
            >
              ← MENU
            </button>
            <div className="screen-heading">
              <h1 id="screen-title-aovivo" tabIndex={-1}>Modo ao vivo</h1>
              <p>Biblioteca de arquivos prontos: quando uma música acaba, a próxima entra sozinha.</p>
            </div>
          </header>
          <div className="screen-content">
            <div className="card screen-card live-stage" aria-label="Palco">
              {(() => {
                const current =
                  liveIndex !== null ? liveSongs[liveIndex] : undefined;
                const nextIdx =
                  liveIndex !== null
                    ? nextSongIndex(liveIndex, liveSongs.length)
                    : liveSongs.length > 0
                    ? 0
                    : null;
                const next = nextIdx !== null ? liveSongs[nextIdx] : undefined;
                return (
                  <>
                    <p className="live-now-label">
                      {liveActive ? "AO VIVO" : "SETLIST"}
                      {liveIndex !== null && liveSongs.length > 0
                        ? ` · música ${liveIndex + 1} de ${liveSongs.length}`
                        : ""}
                    </p>
                    {(current?.coverUrl || (!current && next?.coverUrl)) && (
                      <img
                        className="live-stage-cover"
                        src={(current?.coverUrl || next?.coverUrl) as string}
                        alt={`Capa de ${(current || next)?.name ?? "música"}`}
                        loading="lazy"
                        onError={(e) => {
                          (e.target as HTMLImageElement).style.display = "none";
                        }}
                      />
                    )}
                    <h2 className="live-now-name">
                      {liveLoading
                        ? `Carregando “${liveLoading}”…`
                        : current
                        ? current.name
                        : "Nenhuma música carregada"}
                    </h2>
                    <p className="live-next-name">
                      {next?.coverUrl && current && (
                        <img
                          className="live-next-cover"
                          src={next.coverUrl}
                          alt=""
                          loading="lazy"
                          onError={(e) => {
                            (e.target as HTMLImageElement).style.display =
                              "none";
                          }}
                        />
                      )}
                      {next
                        ? `Próxima: ${next.name}${next.needsImport ? " (reimportar áudio)" : ""}`
                        : current
                        ? "Última música da lista"
                        : "Adicione músicas prontas abaixo para montar a biblioteca."}
                    </p>
                    <p className="live-position">
                      {current
                        ? `${formatTime(displayPosition)} / ${formatTime(duration)}`
                        : "00:00 / 00:00"}
                      {currentPassLabel ? ` · ${currentPassLabel}` : ""}
                    </p>
                    <div className="live-controls">
                      <button
                        className="btn btn-ghost live-btn"
                        disabled={
                          liveIndex === null ||
                          previousSongIndex(liveIndex) === null ||
                          !!liveLoading
                        }
                        onClick={() =>
                          void liveGoTo(
                            liveIndex !== null
                              ? previousSongIndex(liveIndex)
                              : null
                          )
                        }
                        aria-label="Voltar para a música anterior"
                      >
                        ⏮<span>VOLTAR</span>
                      </button>
                      {playing ? (
                        <button
                          className="btn btn-primary live-btn live-btn-main"
                          onClick={pauseAudio}
                          aria-label="Pausar"
                        >
                          ❚❚<span>PAUSAR</span>
                        </button>
                      ) : (
                        <button
                          className="btn btn-primary live-btn live-btn-main"
                          disabled={liveSongs.length === 0 || !!liveLoading}
                          onClick={() =>
                            void playLiveSong(liveIndex ?? 0)
                          }
                          aria-label={paused && liveIndex !== null ? "Retomar" : "Tocar a setlist"}
                        >
                          ▶<span>{paused && liveIndex !== null ? "RETOMAR" : "TOCAR"}</span>
                        </button>
                      )}
                      <button
                        className="btn btn-ghost live-btn"
                        disabled={
                          liveIndex === null ||
                          nextSongIndex(liveIndex, liveSongs.length) ===
                            null ||
                          !!liveLoading
                        }
                        onClick={() =>
                          void liveGoTo(
                            liveIndex !== null
                              ? nextSongIndex(liveIndex, liveSongs.length)
                              : null
                          )
                        }
                        aria-label="Próxima música agora"
                      >
                        ⏭<span>PRÓXIMA</span>
                      </button>
                      <button
                        className="btn btn-danger live-btn"
                        disabled={!playing && !paused}
                        onClick={stopLive}
                        aria-label="Parar"
                      >
                        ■<span>PARAR</span>
                      </button>
                    </div>
                    <div className="live-stage-actions">
                      <button
                        className="btn btn-ghost btn-small"
                        disabled={tracks.length === 0}
                        onClick={() => goToDesk("mixer")}
                      >
                        ABRIR A MESA (MIXER)
                      </button>
                      {liveActive && (
                        <button
                          className="btn btn-ghost btn-small"
                          onClick={exitLive}
                        >
                          DESLIGAR AVANÇO AUTOMÁTICO
                        </button>
                      )}
                    </div>
                    <label className="live-transition" htmlFor="live-transition">
                      Transição entre músicas
                      <select
                        id="live-transition"
                        className="text-input"
                        value={liveTransition}
                        onChange={(e) =>
                          setLiveTransition(e.target.value as LiveTransition)
                        }
                      >
                        <option value="imediata">
                          Imediata (a próxima entra ao acabar)
                        </option>
                        <option value="pausa-2s">Pausa curta de 2 segundos</option>
                      </select>
                    </label>
                  </>
                );
              })()}
            </div>

            <div className="card screen-card">
              <div className="card-head">
                <h2>
                  BIBLIOTECA DE ARQUIVOS PRONTOS · {liveSongs.length} de{" "}
                  {MAX_LIVE_LIBRARY_SONGS}
                </h2>
                <button
                  className="btn btn-primary btn-small"
                  disabled={
                    !!liveLoading || !canAddToLiveLibrary(liveSongs.length)
                  }
                  onClick={() => {
                    if (!canAddToLiveLibrary(liveSongs.length)) {
                      showStatus("error", LIVE_LIBRARY_FULL_MESSAGE);
                      return;
                    }
                    pendingSongFiles.current = { type: "add" };
                    liveFileInputRef.current?.click();
                  }}
                >
                  ＋ ADICIONAR MÚSICA PRONTA
                </button>
              </div>
              <p className="muted live-note">
                Aqui só aparecem as músicas já salvas no programa, no
                máximo {MAX_LIVE_LIBRARY_SONGS} arquivos prontos — e esta
                lista já é a ordem do show (use ↑ ↓ para ordenar). Cada
                música tem suas faixas separadas, igual a um projeto. Para
                não pesar no celular, só a música atual fica decodificada
                na memória (a próxima é pré-carregada se couber; a anterior
                é liberada). Os áudios ficam guardados neste aparelho
                junto do projeto salvo: ao reabrir, cada música toca sem
                reimportar. Reimportar só se não houver áudio guardado.
              </p>
              {!canAddToLiveLibrary(liveSongs.length) && (
                <p className="warning-text live-library-full" role="alert">
                  {liveLibraryOverLimit(liveSongs.length)
                    ? `Você tem ${liveSongs.length} músicas salvas de antes e o limite novo é ${MAX_LIVE_LIBRARY_SONGS}: nenhuma foi apagada, mas remova até ficar em ${MAX_LIVE_LIBRARY_SONGS} ou menos para adicionar outra.`
                    : LIVE_LIBRARY_FULL_MESSAGE}
                </p>
              )}
              {liveSongs.length > 0 && (
                <p className="live-sequence-title">
                  SEQUÊNCIA DO SHOW — organize com ↑ ↓; o número é a ordem
                  em que as músicas entram, uma após a outra. A capa entra
                  automaticamente pelo nome da música (vale escrever
                  “música – artista”).
                </p>
              )}
              {liveSongs.length === 0 ? (
                <p className="muted">
                  Nenhuma música pronta ainda (0 de {MAX_LIVE_LIBRARY_SONGS}).
                  Toque em ADICIONAR MÚSICA PRONTA e escolha os áudios dela (WAV, MP3, M4A, OGG…)
                  (teclado, bateria, baixo, violão…).
                </p>
              ) : (
                <ol className="live-list">
                  {liveSongs.map((song, index) => {
                    const isCurrent = index === liveIndex;
                    return (
                      <li
                        key={song.id}
                        className={`live-song${isCurrent ? " live-song-current" : ""}`}
                      >
                        <span className="live-song-number" aria-hidden="true">
                          {index + 1}
                        </span>
                        {song.coverUrl ? (
                          <img
                            className="live-song-cover"
                            src={song.coverUrl}
                            alt={`Capa de ${song.name}`}
                            loading="lazy"
                            onError={(e) => {
                              (e.target as HTMLImageElement).style.display =
                                "none";
                            }}
                          />
                        ) : (
                          <span
                            className="live-song-cover live-song-cover-empty"
                            aria-hidden="true"
                          >
                            ♪
                          </span>
                        )}
                        <div className="live-song-main">
                          <label
                            className="sr-only"
                            htmlFor={`live-song-name-${song.id}`}
                          >
                            Nome da música {index + 1}
                          </label>
                          <input
                            id={`live-song-name-${song.id}`}
                            className="text-input live-song-name"
                            value={song.name}
                            maxLength={80}
                            onChange={(e) =>
                              setLiveSongs((old) =>
                                old.map((s) =>
                                  s.id === song.id
                                    ? { ...s, name: e.target.value }
                                    : s
                                )
                              )
                            }
                            onBlur={(e) => {
                              if (
                                loadedSongId.current === song.id &&
                                e.target.value.trim()
                              ) {
                                setProjectName(e.target.value.trim());
                              }
                              if (!e.target.value.trim()) {
                                setLiveSongs((old) =>
                                  old.map((s) =>
                                    s.id === song.id
                                      ? { ...s, name: `Música ${index + 1}` }
                                      : s
                                  )
                                );
                              }
                            }}
                          />
                          <small className="muted">
                            {song.needsImport
                              ? `Salva no programa · precisa reimportar os áudios: ${song.fileNames.join(", ") || "arquivos não salvos"}`
                              : `Pronta para tocar · ${song.files.length} faixa(s)${song.duration !== null ? ` · ${formatTime(song.duration)}` : ""}${song.memoryBytes !== null ? ` · ~${formatMemory(song.memoryBytes)} decodificada` : ""}`}
                            {isCurrent ? " · na mesa agora" : ""}
                          </small>
                          <div className="live-song-actions">
                            {song.needsImport ? (
                              <button
                                className="btn btn-primary btn-small"
                                disabled={!!liveLoading}
                                onClick={() => {
                                  pendingSongFiles.current = {
                                    type: "reimport",
                                    id: song.id,
                                  };
                                  liveFileInputRef.current?.click();
                                }}
                              >
                                REIMPORTAR ÁUDIO
                              </button>
                            ) : (
                              <button
                                className="btn btn-primary btn-small"
                                disabled={!!liveLoading}
                                onClick={() => void playLiveSong(index)}
                                aria-label={`Tocar ${song.name} agora`}
                              >
                                ▶ TOCAR
                              </button>
                            )}
                            <button
                              className="btn btn-ghost btn-small"
                              disabled={index === 0}
                              aria-label={`Subir ${song.name} na biblioteca`}
                              onClick={() => {
                                const next = moveItem(liveSongs, index, index - 1);
                                setLiveSongs(next);
                                setLiveIndex(
                                  loadedIndexAfterChange(
                                    next,
                                    loadedSongId.current,
                                    liveIndex ?? index
                                  )
                                );
                              }}
                            >
                              ↑
                            </button>
                            <button
                              className="btn btn-ghost btn-small"
                              disabled={index === liveSongs.length - 1}
                              aria-label={`Descer ${song.name} na biblioteca`}
                              onClick={() => {
                                const next = moveItem(liveSongs, index, index + 1);
                                setLiveSongs(next);
                                setLiveIndex(
                                  loadedIndexAfterChange(
                                    next,
                                    loadedSongId.current,
                                    liveIndex ?? index
                                  )
                                );
                              }}
                            >
                              ↓
                            </button>
                            <button
                              className="btn btn-ghost btn-small"
                              disabled={!canAddToLiveLibrary(liveSongs.length)}
                              aria-label={`Duplicar ${song.name}`}
                              onClick={() =>
                                setLiveSongs((old) => {
                                  const copy: LiveSong = {
                                    ...song,
                                    id: newId(),
                                    name: `${song.name} (cópia)`,
                                    files: [...song.files],
                                    fileNames: [...song.fileNames],
                                    // Registro próprio ao persistir:
                                    // compartilhar o id faria uma
                                    // cópia sobrescrever a outra.
                                    projectId: null,
                                  };
                                  const next = [...old];
                                  next.splice(index + 1, 0, copy);
                                  return next;
                                })
                              }
                            >
                              DUPLICAR
                            </button>
                            <button
                              className="btn btn-ghost btn-small"
                              aria-label={`Trocar a capa de ${song.name}`}
                              onClick={() => openCoverPicker(song)}
                            >
                              BUSCAR CAPA PELO NOME
                            </button>
                            {song.coverUrl && (
                              <button
                                className="btn btn-ghost btn-small"
                                aria-label={`Remover a capa de ${song.name}`}
                                onClick={() =>
                                  setLiveSongs((old) =>
                                    old.map((s) =>
                                      s.id === song.id
                                        ? {
                                            ...s,
                                            coverUrl: null,
                                            coverManual: true,
                                            coverAutoName: null,
                                          }
                                        : s
                                    )
                                  )
                                }
                              >
                                REMOVER CAPA
                              </button>
                            )}
                            <button
                              className="btn btn-danger btn-small"
                              aria-label={`Remover ${song.name} da biblioteca`}
                              onClick={() => removeLiveSong(song, index)}
                            >
                              ✕
                            </button>
                          </div>
                          {coverPicker && coverPicker.songId === song.id && (
                            <div
                              className="cover-picker"
                              aria-label={`Opções de capa para ${song.name}`}
                            >
                              <div className="live-song-actions">
                                <button
                                  className="btn btn-primary btn-small"
                                  onClick={() => {
                                    pendingGallerySongId.current = song.id;
                                    galleryCoverInputRef.current?.click();
                                  }}
                                >
                                  ESCOLHER DA GALERIA
                                </button>
                                {song.coverManual && (
                                  <button
                                    className="btn btn-ghost btn-small"
                                    onClick={() => {
                                      Array.from(
                                        coverAttempts.current
                                      ).forEach((key) => {
                                        if (key.startsWith(`${song.id}:`))
                                          coverAttempts.current.delete(key);
                                      });
                                      setLiveSongs((old) =>
                                        old.map((s) =>
                                          s.id === song.id
                                            ? {
                                                ...s,
                                                coverUrl: null,
                                                coverManual: false,
                                                coverAutoName: null,
                                              }
                                            : s
                                        )
                                      );
                                      setCoverPicker(null);
                                      showStatus(
                                        "info",
                                        "Capa automática ligada de novo: buscando pelo nome da música."
                                      );
                                    }}
                                  >
                                    USAR CAPA AUTOMÁTICA
                                  </button>
                                )}
                              </div>
                              <ReadyCoverGallery
                                name={song.name}
                                currentCover={song.coverUrl}
                                onPick={(id) => {
                                  void compositeReadyCover(id, song.name).then((coverUrl) => {
                                    setLiveSongs((old) =>
                                      old.map((s) =>
                                        s.id === song.id
                                          ? { ...s, coverUrl, coverManual: true, coverAutoName: null }
                                          : s
                                      )
                                    );
                                    setCoverPicker(null);
                                    showStatus("success", `Capa de “${song.name}” atualizada.`);
                                  });
                                }}
                              />
                              {coverPicker.loading ? (
                                <p className="muted">
                                  Buscando capas para “{song.name}”…
                                </p>
                              ) : coverPicker.error ? (
                                <>
                                  <p className="warning-text">
                                    {coverPicker.error}
                                  </p>
                                  <div className="live-song-actions">
                                    <button
                                      className="btn btn-primary btn-small"
                                      onClick={() => openCoverPicker(song)}
                                    >
                                      TENTAR DE NOVO
                                    </button>
                                    <button
                                      className="btn btn-ghost btn-small"
                                      onClick={() => setCoverPicker(null)}
                                    >
                                      FECHAR
                                    </button>
                                  </div>
                                </>
                              ) : (
                                <>
                                  <p className="muted">
                                    Toque na capa certa:
                                  </p>
                                  <div className="cover-options">
                                    {coverPicker.options.map((option) => (
                                      <button
                                        key={option.coverUrl}
                                        className="cover-option"
                                        aria-label={`Usar capa de ${option.trackName}, ${option.artistName}`}
                                        onClick={() => {
                                          setLiveSongs((old) =>
                                            old.map((s) =>
                                              s.id === song.id
                                                ? {
                                                    ...s,
                                                    coverUrl: option.coverUrl,
                                                    coverManual: true,
                                                    coverAutoName: null,
                                                  }
                                                : s
                                            )
                                          );
                                          setCoverPicker(null);
                                          showStatus(
                                            "success",
                                            `Capa de “${song.name}” atualizada.`
                                          );
                                        }}
                                      >
                                        <img
                                          src={option.thumbUrl}
                                          alt=""
                                          loading="lazy"
                                        />
                                        <span>
                                          <strong>{option.trackName}</strong>
                                          <small>{option.artistName}</small>
                                        </span>
                                      </button>
                                    ))}
                                  </div>
                                  <button
                                    className="btn btn-ghost btn-small"
                                    onClick={() => setCoverPicker(null)}
                                  >
                                    CANCELAR
                                  </button>
                                </>
                              )}
                            </div>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ol>
              )}
            </div>
          </div>
        </section>
      )}

      {screen === "criar" && (
        <section className="screen create-screen" aria-label="Criar faixa">
          {/* Topo igual ao da mesa (foto do usuário): menu, capa/nome,
              Importar e engrenagem — a engrenagem abre as configurações
              DESTA página. Transporte/PAD/tempo/BPM logo abaixo. */}
          <header className="app-header">
            <button
              className="btn btn-ghost btn-small header-menu"
              onClick={goToMenu}
              aria-label="Voltar ao menu principal sem apagar as faixas"
              title="Menu principal"
            >
              ☰
            </button>
            <button
              type="button"
              className="header-project-identity"
              onClick={openEditProjectSheet}
              aria-label={`Projeto ${projectName.trim() || "Meu projeto"}. Toque para renomear ou trocar a capa`}
              title="Renomear projeto ou trocar a capa"
            >
              {projectCover ? (
                <img className="header-project-cover" src={projectCover} alt="" />
              ) : (
                <span className="header-project-cover header-project-cover-empty" aria-hidden="true">♪</span>
              )}
              <span className="header-project-text">
                <strong>{projectName.trim() || "Meu projeto"}</strong>
                <small>Criar faixa · {tracks.length} faixas</small>
              </span>
            </button>
            <button
              className="btn btn-primary btn-small header-import"
              onClick={() => fileInputRef.current?.click()}
              disabled={!!importing || tracks.length >= MAX_TRACKS}
            >
              {importButtonLabel}
            </button>
            <button
              className={`btn btn-ghost btn-small header-settings${createSettingsOpen ? " header-settings-on" : ""}`}
              onClick={() => setCreateSettingsOpen((open) => !open)}
              aria-expanded={createSettingsOpen}
              aria-controls="create-settings"
              aria-label="Configurações de Criar faixa: compasso, clique, metrônomo, PAD, fonte e canal da placa, contagem, monitoração e compensação"
              title="Configurações de Criar faixa"
            >
              <MenuIcon id="configuracoes" />
            </button>
          </header>
          <div className="stage-top create-stage-top">
            <div className="stage-setlist" role="list" aria-label="Projeto atual">
              <div className="stage-song stage-song-current" role="listitem" aria-current="true" aria-label={`Música atual: ${projectName.trim() || "Meu projeto"}`}>
                {projectCover ? (
                  <img className="stage-song-cover" src={projectCover} alt="" loading="lazy" />
                ) : (
                  <span className="stage-song-cover stage-song-cover-empty" aria-hidden="true">♪</span>
                )}
                <span className="stage-song-name">▶ {projectName.trim() || "Meu projeto"}</span>
              </div>
            </div>
            <div className="stage-transport" aria-label="Transporte">
              <button type="button" className="stage-btn" aria-label="Voltar ao início da música" disabled={tracks.length === 0} onClick={() => commitSeek(0)}>⏮</button>
              {playing ? (
                <button type="button" className="stage-btn stage-btn-play" onClick={pauseAudio} aria-label="Pausar reprodução">❚❚</button>
              ) : (
                <button type="button" className="stage-btn stage-btn-play" onClick={() => void playAudio()} disabled={tracks.length === 0 || tracks.every((t) => t.loading)} aria-label={paused ? "Retomar reprodução da posição atual" : "Tocar"}>▶</button>
              )}
              <button type="button" className="stage-btn" onClick={stopPlayback} disabled={!playing && !paused && position === 0} aria-label="Parar reprodução e zerar a posição">■</button>
              <button
                type="button"
                className={`stage-btn stage-btn-pad${pad.enabled ? " stage-btn-pad-on" : ""}`}
                aria-pressed={pad.enabled}
                aria-label={pad.enabled ? `Desligar o PAD em ${padKeyLabel}` : `Ligar o PAD ambiente em ${padKeyLabel}, acompanhando o tom`}
                title={`PAD em ${padKeyLabel}`}
                onClick={togglePad}
              >
                PAD
                <small>{keyLabelEn(padRootPc, padMode)}</small>
              </button>
              <span className="stage-time" aria-label={`Tempo de gravação ${formatTime(takeSeconds)} de no máximo 7 minutos`}>
                <strong>{formatTime(takeSeconds)}</strong>
                <small>restam {formatCountdown(recordRemainingSeconds(takeSeconds))} / 7:00</small>
              </span>
              <button
                type="button"
                className="stage-bpm"
                onClick={() => setCreateSettingsOpen(true)}
                aria-label={`Andamento ${formatBpm(currentEffectiveBpm)} BPM, compasso ${beatsPerBar} por 4. Abrir as configurações de Criar faixa`}
              >
                <strong>{formatBpm(currentEffectiveBpm)}</strong>
                <small>{beatsPerBar}/4</small>
              </button>
            </div>
          </div>
          <div className="screen-content create-content">
            {createSettingsOpen && (
              <div id="create-settings" className="create-settings" role="region" aria-label="Configurações de Criar faixa">
                <div className="create-settings-head">
                  <h1 id="screen-title-criar" tabIndex={-1}>Configurações de Criar faixa</h1>
                  <button type="button" className="btn btn-ghost btn-small" onClick={() => setCreateSettingsOpen(false)} aria-label="Fechar as configurações de Criar faixa e voltar à linha de gravação">
                    ✕ Fechar
                  </button>
                </div>
                <p className="muted">Compasso, clique, metrônomo, PAD e tudo da gravação ficam aqui. No centro da página fica só a linha de gravação.</p>
{compassoCliqueCards()}
            <div className="card screen-card pad-create-card">
              <h2>PAD COM OS TONS</h2>
              <p className="muted">
                Fundo ambiente no tom que você escolher, para ensaiar e
                criar junto do metrônomo e do clique. É o mesmo PAD da
                mesa: ligar aqui ou lá é um som só, sem duplicar.
              </p>
              <p className="pad-create-now" aria-live="polite">
                {pad.enabled
                  ? `PAD ligado em ${padKeyLabel} (${keyLabelEn(padRootPc, padMode)})`
                  : `PAD desligado · tom escolhido: ${padKeyLabel} (${keyLabelEn(padRootPc, padMode)})`}
                {pad.freeKey
                  ? " · tom livre, solto da música"
                  : effectiveSemitones !== 0
                    ? " · acompanhando a mudança de tom da mesa"
                    : " · acompanhando o tom da música"}
              </p>
              {padControls()}
              <label htmlFor="pad-create-volume">
                Volume do PAD: {Math.round(Math.min(1, pad.volume) * 100)}%
              </label>
              <input
                id="pad-create-volume"
                type="range"
                min="0"
                max="100"
                step="1"
                value={Math.round(Math.min(1, pad.volume) * 100)}
                onChange={(e) =>
                  setPad((old) => ({
                    ...old,
                    volume: Number(e.target.value) / 100,
                    mute: false,
                  }))
                }
              />
              <button
                type="button"
                className={`btn btn-block ${pad.enabled ? "btn-danger" : "btn-primary"}`}
                aria-pressed={pad.enabled}
                aria-label={
                  pad.enabled
                    ? `Desligar o PAD em ${padKeyLabel}`
                    : `Ligar o PAD em ${padKeyLabel}`
                }
                onClick={togglePad}
              >
                {pad.enabled
                  ? `■ DESLIGAR PAD (${keyLabelEn(padRootPc, padMode)})`
                  : `▶ LIGAR PAD (${keyLabelEn(padRootPc, padMode)})`}
              </button>
              <small className="muted">
                Entra e sai com fade suave. Funciona junto do metrônomo
                acima; na mesa, o PAD ganha canal próprio no mixer.
              </small>
            </div>
            <div className="card screen-card record-card">
              <h2>GRAVAR FAIXA</h2>
              <p className="muted">
                Grave pelo microfone do celular, fone com microfone ou
                placa/interface de áudio no computador. A permissão só é
                pedida ao testar a entrada ou gravar. A faixa
                gravada é <strong>só o microfone, limpa</strong>: PAD e
                clique/metronomo são monitoração para você ouvir e não
                entram no arquivo — ao usar no projeto, eles voltam como
                complemento em canais separados. Use fone ao gravar com
                PAD/clique para o alto-falante não vazar no microfone.
              </p>
              <label htmlFor="take-input-device">Fonte de gravação</label>
              <div className="record-source-row">
                <select
                  id="take-input-device"
                  className="text-input"
                  value={inputPanel.deviceId}
                  onChange={(e) =>
                    setInputPanel((old) => ({ ...old, deviceId: e.target.value }))
                  }
                  aria-label="Fonte de gravação: microfone, fone ou interface"
                >
                  <option value="">Automática (a que o aparelho escolher)</option>
                  {inputDevices.map((device, i) => (
                    <option key={device.deviceId || i} value={device.deviceId}>
                      {device.label || `Entrada de áudio ${i + 1}`}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => void refreshInputDevices()}
                >
                  VER ENTRADAS
                </button>
              </div>
              <small className="muted">
                {inputDevices.length === 0
                  ? "Toque em VER ENTRADAS para listar microfone, fone e interface. Alguns aparelhos só mostram os nomes depois de permitir o microfone."
                  : `${inputDevices.length} entrada(s) de áudio neste aparelho. Interface USB e fone aparecem aqui quando conectados e liberados pelo navegador.`}
              </small>
              <div className="input-panel" aria-label="Painel de entrada da placa de áudio">
                <div className="input-panel-head">
                  <strong>PLACA / ENTRADA</strong>
                  <button
                    type="button"
                    className={`btn btn-small ${inputTestOn ? "btn-danger" : "btn-ghost"}`}
                    aria-pressed={inputTestOn}
                    onClick={() => void toggleInputTest()}
                    disabled={takeState !== "parado"}
                  >
                    {inputTestOn ? "■ PARAR TESTE" : "▶ TESTAR ENTRADA"}
                  </button>
                </div>
                <label htmlFor="take-input-channel">Canal da placa</label>
                <select
                  id="take-input-channel"
                  className="text-input"
                  value={inputPanel.channel}
                  onChange={(e) =>
                    setInputPanel((old) => ({ ...old, channel: e.target.value }))
                  }
                  aria-label="Canal da placa de áudio para gravar"
                >
                  {channelOptions(inputDetectedChannels).map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                <small className="muted">
                  {inputInfo?.channels
                    ? `A entrada está entregando ${inputInfo.channels} canal(is)${inputInfo.deviceLabel ? ` · ${inputInfo.deviceLabel}` : ""}. Gravando: ${channelSelectionLabel(inputPanel.channel)}.`
                    : "Toque em TESTAR ENTRADA para ver quantos canais a placa entrega de verdade neste navegador."}
                </small>
                <div className="input-info-grid">
                  <span>
                    Taxa de amostragem
                    <strong>
                      {inputInfo
                        ? `${Math.round(inputInfo.sampleRate / 100) / 10} kHz${inputInfo.trackSampleRate && inputInfo.trackSampleRate !== inputInfo.sampleRate ? ` (entrada ${Math.round(inputInfo.trackSampleRate / 100) / 10} kHz)` : ""}`
                        : "—"}
                    </strong>
                  </span>
                  <span>
                    Latência estimada
                    <strong>
                      {inputInfo?.measuredLatencyMs !== null &&
                      inputInfo?.measuredLatencyMs !== undefined
                        ? `${inputInfo.measuredLatencyMs} ms`
                        : "não informada pelo navegador"}
                    </strong>
                  </span>
                  <span>
                    Compensação aplicada
                    <strong>{inputCompensationMs} ms</strong>
                  </span>
                </div>
                <div className="input-meters" aria-label="Nível de cada canal de entrada">
                  {Array.from({ length: inputDetectedChannels }, (_, ch) => (
                    <div
                      key={ch}
                      className={`input-meter-row${inputSelectedIndices.includes(ch) ? " input-meter-selected" : ""}`}
                    >
                      <span>Entrada {ch + 1}</span>
                      <div className="record-meter">
                        <span
                          className="record-meter-fill"
                          style={{
                            width: `${Math.round((takeLevels[ch] ?? 0) * 100)}%`,
                          }}
                        />
                      </div>
                      <span>{Math.round((takeLevels[ch] ?? 0) * 100)}%</span>
                    </div>
                  ))}
                </div>
                <label className="check-label" htmlFor="take-monitor-input">
                  <input
                    id="take-monitor-input"
                    type="checkbox"
                    checked={inputPanel.monitorInput}
                    onChange={(e) =>
                      setInputPanel((old) => ({
                        ...old,
                        monitorInput: e.target.checked,
                      }))
                    }
                  />
                  Ouvir minha entrada no fone (monitoração)
                </label>
                {inputPanel.monitorInput && (
                  <>
                    <label htmlFor="take-monitor-volume">
                      Volume da monitoração: {Math.round(inputPanel.monitorVolume * 100)}%
                    </label>
                    <input
                      id="take-monitor-volume"
                      type="range"
                      min="0"
                      max="100"
                      step="1"
                      value={Math.round(inputPanel.monitorVolume * 100)}
                      onChange={(e) =>
                        setInputPanel((old) => ({
                          ...old,
                          monitorVolume: Number(e.target.value) / 100,
                        }))
                      }
                    />
                    <small className="muted">
                      Use fone: no alto-falante a monitoração volta para o
                      microfone e pode dar eco/microfonia. A monitoração,
                      o PAD e o clique são só para ouvir — nenhum deles
                      entra no arquivo gravado.
                    </small>
                  </>
                )}
                <label className="check-label" htmlFor="take-auto-latency">
                  <input
                    id="take-auto-latency"
                    type="checkbox"
                    checked={inputPanel.autoLatency}
                    onChange={(e) =>
                      setInputPanel((old) => ({
                        ...old,
                        autoLatency: e.target.checked,
                      }))
                    }
                  />
                  Compensar o atraso automaticamente
                  {inputInfo?.measuredLatencyMs !== null &&
                  inputInfo?.measuredLatencyMs !== undefined
                    ? ` (${inputInfo.measuredLatencyMs} ms medidos)`
                    : " (sem medida neste navegador)"}
                </label>
                <label htmlFor="take-manual-latency">
                  Ajuste fino do atraso: {inputPanel.manualLatencyMs} ms
                </label>
                <div className="input-latency-row">
                  <input
                    id="take-manual-latency"
                    type="range"
                    min="-200"
                    max="500"
                    step="1"
                    value={inputPanel.manualLatencyMs}
                    onChange={(e) =>
                      setInputPanel((old) => ({
                        ...old,
                        manualLatencyMs: Number(e.target.value),
                      }))
                    }
                    aria-label="Ajuste fino da compensação de atraso em milissegundos"
                  />
                  <input
                    className="text-input input-latency-number"
                    type="number"
                    min="-200"
                    max="500"
                    step="1"
                    value={inputPanel.manualLatencyMs}
                    onChange={(e) =>
                      setInputPanel((old) => ({
                        ...old,
                        manualLatencyMs: Math.max(
                          -200,
                          Math.min(500, Number(e.target.value) || 0)
                        ),
                      }))
                    }
                    aria-label="Ajuste fino em milissegundos, digitado"
                  />
                  <span>ms</span>
                </div>
                <small className="muted">
                  A compensação anda a gravação para trás para ela cair
                  alinhada com as faixas ao usar no projeto. Se ainda
                  ficar atrasada, aumente; se adiantar, diminua.
                </small>
              </div>
              <label htmlFor="take-name">Nome da gravação</label>
              <input
                id="take-name"
                className="text-input"
                type="text"
                value={takeName}
                maxLength={60}
                placeholder="Ex.: Voz principal, Violão, Teclado…"
                onChange={(e) => setTakeName(e.target.value)}
              />
              <label htmlFor="take-count-in">Contagem falada antes de gravar</label>
              <select
                id="take-count-in"
                className="text-input"
                value={inputPanel.countInBeats}
                onChange={(e) =>
                  setInputPanel((old) => ({
                    ...old,
                    countInBeats: Number(e.target.value) as 0 | 3 | 4 | 5,
                  }))
                }
                aria-label="Quantos tempos de contagem falada antes de gravar"
              >
                <option value={0}>Desligada</option>
                <option value={3}>1, 2, 3</option>
                <option value={4}>1, 2, 3, 4</option>
                <option value={5}>1, 2, 3, 4, 5</option>
              </select>
              <small className="muted">
                A voz conta no andamento valendo ({formatBpm(currentEffectiveBpm)} BPM,
                compasso {beatsPerBar}/4) e a gravação só começa depois, no
                tempo certo — a contagem não entra no arquivo limpo. Usa a
                voz escolhida na voz guia (feminina, masculina ou a sua).
              </small>
              <label className="check-label" htmlFor="take-clean-audio">
                <input
                  id="take-clean-audio"
                  type="checkbox"
                  checked={inputPanel.cleanAudio}
                  onChange={(e) =>
                    setInputPanel((old) => ({
                      ...old,
                      cleanAudio: e.target.checked,
                    }))
                  }
                />
                Limpar eco e ruído (processamento do aparelho)
              </label>
                              </div>
              </div>
            )}
            <div className="create-center">
              <h2 className="create-center-title">Linha de gravação</h2>
<div className="create-record-bar">
                <span className="desk-record-count" aria-label={`Gravações ${takes.length} de ${MAX_RECORDED_TRACKS}`}>
                  gravações {takes.length} de {MAX_RECORDED_TRACKS}
                </span>
                {tracks.length > 0 ? (
                  <button
                    type="button"
                    className={`btn btn-ghost btn-small desk-record-hear${deskRecordHear ? " pad-key-on" : ""}`}
                    aria-pressed={deskRecordHear}
                    aria-label={deskRecordHear ? "Gravando ouvindo as faixas do projeto. Toque para gravar individual, sem ouvir as faixas" : "Gravando individual, sem ouvir as faixas (só clique/PAD se ligados). Toque para ouvir as faixas ao gravar"}
                    onClick={() => {
                      const next = !deskRecordHear;
                      setDeskRecordHear(next);
                      try { localStorage.setItem("multimusic-desk-record-hear", next ? "sim" : "nao"); } catch { /* sem armazenamento */ }
                    }}
                  >
                    {deskRecordHear ? "🎧 Ouvindo faixas" : "🎧 Individual"}
                  </button>
                ) : (
                  <span className="muted">🎧 Individual (sem faixas no projeto)</span>
                )}
              </div>
              <p className="record-status" aria-live="polite">
                {takeState === "contagem" &&
                  `Contagem… ${takeCountBeat || 1} de ${inputPanel.countInBeats}`}
                {takeState === "gravando" &&
                  `● Gravando ${formatTime(takeSeconds)} · restam ${formatCountdown(recordRemainingSeconds(takeSeconds))} de 7:00${recordNearLimit(takeSeconds) ? " · ⚠ último minuto, para sozinha salvando" : ""}`}
                {takeState === "pausado" &&
                  `Pausado em ${formatTime(takeSeconds)} · restam ${formatCountdown(recordRemainingSeconds(takeSeconds))}`}
                {takeState === "parado" &&
                  "Pronto para gravar (máximo 7 minutos por gravação). Teste a entrada para ver o nível de cada canal ao vivo."}
              </p>
                            <RecordLine
                peaksRef={recordPeaksRef}
                levelRef={recordLevelRef}
                clipRef={recordClipRef}
                seconds={takeSeconds}
                stateLabel={
                  takeState === "contagem"
                    ? `Contagem ${takeCountBeat || 1} de ${inputPanel.countInBeats}`
                    : takeState === "pausado"
                      ? "Gravação pausada"
                      : takeState === "gravando"
                        ? "Gravando"
                        : "Pronto para gravar"
                }
              />
              <div className="create-line-scale" aria-hidden="true">
                <span>0:00</span><span>1:00</span><span>2:00</span><span>3:00</span><span>4:00</span><span>5:00</span><span>6:00</span><span>7:00 máx.</span>
              </div>
              <div className="create-line-progress" aria-hidden="true">
                <span style={{ width: `${Math.min(100, (takeSeconds / MAX_RECORD_SECONDS) * 100)}%` }} />
              </div>
              <div className="create-base" aria-label="Base para gravar em cima">
                <div className="create-base-head">
                  <strong>🎧 Base para gravar em cima</strong>
                  {baseTrack ? (
                    <span className="muted">{baseTrack.name} · {formatTime(baseTrack.duration)}</span>
                  ) : (
                    <span className="muted">Importe um áudio e ouça ele enquanto grava.</span>
                  )}
                </div>
                <input
                  ref={baseInputRef}
                  type="file"
                  accept="audio/*,.wav,.mp3,.m4a,.aac,.ogg,.flac"
                  className="sr-only"
                  aria-label="Importar áudio base para gravar em cima"
                  onChange={(e) => {
                    void importBaseTrack(e.target.files?.[0] ?? null);
                    e.target.value = "";
                  }}
                />
                <div className="create-base-actions">
                  <button type="button" className="btn btn-ghost" disabled={takeState !== "parado"} onClick={() => baseInputRef.current?.click()}>
                    {baseTrack ? "TROCAR BASE" : "IMPORTAR ÁUDIO BASE"}
                  </button>
                  {baseTrack && (
                    <>
                      <button type="button" className="btn btn-ghost" disabled={takeState !== "parado"} aria-pressed={basePreviewOn} onClick={toggleBasePreview}>
                        {basePreviewOn ? "■ PARAR BASE" : "▶ OUVIR BASE"}
                      </button>
                      <button type="button" className="btn btn-ghost" disabled={takeState !== "parado"} onClick={removeBaseTrack}>
                        REMOVER
                      </button>
                    </>
                  )}
                </div>
                {baseTrack && (
                  <>
                    <label htmlFor="base-volume">Volume da base: {Math.round(baseVolume * 100)}%</label>
                    <input
                      id="base-volume"
                      type="range"
                      min="0"
                      max="150"
                      step="1"
                      value={Math.round(baseVolume * 100)}
                      onChange={(e) => setBaseVolume(Number(e.target.value) / 100)}
                      aria-label="Volume da base enquanto grava"
                    />
                    <div className="create-base-choice" role="radiogroup" aria-label="No áudio gravado, o que sai">
                      <button
                        type="button"
                        role="radio"
                        aria-checked={!baseInclude}
                        className={`pad-type-option${!baseInclude ? " pad-key-on" : ""}`}
                        onClick={() => {
                          setBaseInclude(false);
                          try { localStorage.setItem("multimusic-base-include", "limpo"); } catch { /* sem armazenamento */ }
                        }}
                      >
                        Só o áudio gravado (limpo)
                      </button>
                      <button
                        type="button"
                        role="radio"
                        aria-checked={baseInclude}
                        className={`pad-type-option${baseInclude ? " pad-key-on" : ""}`}
                        onClick={() => {
                          setBaseInclude(true);
                          try { localStorage.setItem("multimusic-base-include", "junto"); } catch { /* sem armazenamento */ }
                        }}
                      >
                        Base junto no gravado
                      </button>
                    </div>
                    <small className="muted">
                      {baseInclude
                        ? "No arquivo gravado sai a base misturada com a sua gravação, na duração que você gravar."
                        : "A base é só para ouvir enquanto grava: no arquivo sai só o áudio gravado, limpo. Use fone para a base não vazar no microfone."}
                    </small>
                  </>
                )}
              </div>
<div className="record-actions">
                {takeState === "parado" ? (
                  <button
                    type="button"
                    className="btn btn-primary btn-large"
                    onClick={() => void startCreateRecording()}
                  >
                    ● GRAVAR
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      className="btn btn-ghost btn-large"
                      onClick={pauseTakeRecording}
                      disabled={takeState === "contagem"}
                    >
                      {takeState === "pausado" ? "▶ CONTINUAR" : "⏸ PAUSAR"}
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger btn-large"
                      onClick={stopTakeRecording}
                      aria-label={
                        takeState === "contagem"
                          ? "Cancelar a contagem antes de gravar"
                          : "Parar a gravação"
                      }
                    >
                      {takeState === "contagem" ? "■ CANCELAR" : "■ PARAR"}
                    </button>
                  </>
                )}
              </div>
              {takes.length > 0 && (
                <div className="take-list">
                  <h3>Gravações neste aparelho</h3>
                  {takes.map((take) => (
                    <div key={take.id} className="take-item">
                      <label className="sr-only" htmlFor={`take-name-${take.id}`}>
                        Nome da gravação
                      </label>
                      <input
                        id={`take-name-${take.id}`}
                        className="text-input take-name-input"
                        type="text"
                        value={take.name}
                        maxLength={60}
                        onChange={(e) => renameTake(take, e.target.value)}
                        onBlur={(e) => flushRenameTake(take, e.target.value)}
                      />
                      <span className="muted take-meta">
                        {formatTime(take.duration)} ·{" "}
                        {take.saved ? "guardada no aparelho" : "só nesta sessão"}
                        {take.monitor?.pad || take.monitor?.click
                          ? " · com complemento PAD/clique fora do arquivo"
                          : ""}
                        {take.input
                          ? ` · ${channelSelectionLabel(take.input.channel)}${take.input.compensationMs ? ` · compensação ${take.input.compensationMs} ms` : ""}`
                          : ""}
                      </span>
                      <audio
                        className="take-player"
                        controls
                        src={take.url}
                        aria-label={`Ouvir a gravação ${take.name}`}
                      />
                      <div className="take-actions">
                        <button
                          type="button"
                          className="btn btn-primary"
                          onClick={() => void addTakeToProject(take)}
                        >
                          USAR NO PROJETO
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost"
                          onClick={() => void downloadTake(take)}
                        >
                          BAIXAR WAV
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost"
                          disabled={takeState !== "parado"}
                          onClick={() => void startCreateRecording(take.id)}
                        >
                          REGRAVAR
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost"
                          onClick={() => eraseTake(take)}
                        >
                          APAGAR
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              <small className="muted">
                Limites honestos: o navegador grava no formato que o
                aparelho gera (M4A no iPhone, WebM/Opus em muitos
                Androids); gravar um canal só da placa ou com
                compensação gera WAV já recortado e alinhado. Nem todo
                navegador libera todos os canais da placa — o painel
                mostra quantos chegaram de verdade, e a latência é a
                que o navegador informa (sem medida, vale o ajuste fino).
              </small>
              <div className="create-actions">
                <button className="btn btn-primary btn-large" onClick={startNewProjectFromMenu}>
                  NOVO PROJETO
                </button>
                <button className="btn btn-ghost btn-large" onClick={() => setScreen("salvos")}>
                  PROJETOS SALVOS
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {screen === "tutorial" && (
        <section className="screen menu-screen" aria-label="Tutorial">
          <header className="screen-header menu-header">
            <button
              className="btn btn-ghost btn-small screen-back"
              onClick={() => setScreen("menu")}
              aria-label="Voltar ao menu principal"
            >
              ← MENU
            </button>
            <div className="brand" aria-hidden="true">
              <span className="brand-mark">MM</span>
              <span className="brand-text">
                MULTIMUSIC <strong>STUDIO</strong>
              </span>
            </div>
          </header>
          <div className="screen-content menu-content">
            <h1 id="screen-title-tutorial" className="screen-title" tabIndex={-1}>
              Tutorial
            </h1>
            <p className="screen-subtitle">
              Onde você tem dúvida? Toque numa página e eu guio você
              dentro dela, tocando nas coisas de verdade. Seu projeto
              não é apagado.
            </p>
            <nav className="menu-grid" aria-label="Escolher onde aprender">
              {(["novo", "salvos", "aovivo", "criar"] as TutorialTopicId[]).map(
                (id) => {
                  const topic = tutorialTopic(id);
                  return (
                    <button
                      key={topic.id}
                      className="menu-card"
                      onClick={() => startTutorialTopic(topic.id)}
                      aria-label={`Aprender: ${topic.label}. ${topic.hint}`}
                    >
                      <MenuIcon
                        id={
                          topic.id === "novo"
                            ? "novo"
                            : topic.id === "salvos"
                              ? "salvos"
                              : topic.id === "aovivo"
                                ? "aovivo"
                                : "criar"
                        }
                      />
                      <span>
                        <strong>{topic.label}</strong>
                        <small>{topic.hint}</small>
                      </span>
                      <span className="menu-arrow" aria-hidden="true">→</span>
                    </button>
                  );
                }
              )}
            </nav>
          </div>
        </section>
      )}

      {tutorialStep !== null && tutorialCurrent && (
        <>
          {tutorialRect && (
            <div
              className="tutorial-highlight"
              aria-hidden="true"
              style={{
                left: tutorialRect.left - 6,
                top: tutorialRect.top - 6,
                width: tutorialRect.width + 12,
                height: tutorialRect.height + 12,
              }}
            />
          )}
          <div
            className="tutorial-card"
            role="dialog"
            aria-label={`Tutorial ${tutorialTopic(tutorialTopicId).label}, passo ${tutorialStep + 1} de ${tutorialTopic(tutorialTopicId).steps.length}: ${tutorialCurrent.title}`}
          >
            <div className="tutorial-head">
              <strong>
                {tutorialTopic(tutorialTopicId).label} · {tutorialCurrent.title}
              </strong>
              <span className="muted">
                {tutorialStep + 1} de{" "}
                {tutorialTopic(tutorialTopicId).steps.length}
              </span>
            </div>
            <p>{tutorialCurrent.body}</p>
            {tutorialCurrent.advanceOnTap !== false && (
              <p className="tutorial-where">
                👉 Toque no elemento destacado para avançar (ou use
                Próximo).
              </p>
            )}
            <div className="tutorial-dots" aria-hidden="true">
              {tutorialTopic(tutorialTopicId).steps.map((_, i) => (
                <span
                  key={i}
                  className={i === tutorialStep ? "tutorial-dot-on" : ""}
                />
              ))}
            </div>
            <div className="tutorial-actions">
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setTutorialStep(null)}
                aria-label="Sair do tutorial sem apagar nada"
              >
                Sair
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  setTutorialStep(null);
                  setScreen("tutorial");
                }}
              >
                Outra dúvida
              </button>
              {tutorialStep > 0 && (
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => setTutorialStep(tutorialStep - 1)}
                >
                  ← Voltar
                </button>
              )}
              {tutorialStep <
              tutorialTopic(tutorialTopicId).steps.length - 1 ? (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setTutorialStep(tutorialStep + 1)}
                >
                  Pular passo →
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-primary btn-large"
                  onClick={() => setTutorialStep(null)}
                >
                  ✓ Pronto, ficar aqui
                </button>
              )}
            </div>
          </div>
        </>
      )}

      {screen === "pro" && (
        <section className="screen" aria-label="Conhecer MultiMusic Pro">
          {screenHeader("MultiMusic Pro", "Uma prévia do que está sendo planejado.")}
          <div className="screen-content">
            <div className="card screen-card pro-hero">
              <MenuIcon id="pro" />
              <h2>Mais mesa, mais palco, mais projeto</h2>
              <p>
                <strong className="warning-text">EM DESENVOLVIMENTO</strong> — ainda não
                há versão Pro para comprar ou assinar. Esta tela só apresenta as
                ideias planejadas, sem preço e sem promessa de lançamento.
              </p>
              <ul className="pro-benefits">
                <li><strong>Mais vozes da voz guia</strong><span>Além da feminina, masculina e da sua voz gravada, que já existem na versão atual. Em breve no Pro.</span></li>
                <li><strong>Importar voz</strong><span>Trazer uma voz de fora para a voz guia do aplicativo. Em breve no Pro.</span></li>
                <li><strong>Limites maiores</strong><span>Mais faixas por projeto, mais gravações e biblioteca do Modo ao vivo maior que os limites atuais.</span></li>
              </ul>
              <button className="btn btn-ghost btn-large btn-block" disabled aria-disabled="true">
                PRO EM DESENVOLVIMENTO
              </button>
            </div>
          </div>
        </section>
      )}

      {screen === "configuracoes" && (
        <section className="screen" aria-label="Configurações">
          <header className="screen-header">
            <button
              className="btn btn-ghost btn-small screen-back"
              onClick={backFromSettings}
              aria-label="Voltar ao menu principal"
            >
              ← VOLTAR
            </button>
            <div className="screen-heading">
              <h1 id="screen-title-configuracoes" tabIndex={-1}>
                Configurações
              </h1>
              <p>Preferências deste aparelho.</p>
            </div>
          </header>
          <div className="screen-content">
            <div className="card screen-card">
              <h2>Cor do sistema</h2>
              <p className="muted">
                Escolha a cor da mesa. Ela muda na hora em todas as telas e fica
                salva neste aparelho.
              </p>
              <div
                className="theme-swatches"
                role="radiogroup"
                aria-label="Cor do sistema"
              >
                {THEMES.map((t) => {
                  const selected = theme === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      className={`theme-swatch${selected ? " theme-swatch-selected" : ""}`}
                      onClick={() => setTheme(t.id)}
                    >
                      <span
                        className="theme-swatch-chip"
                        style={{
                          background: `linear-gradient(150deg, ${t.swatch}, ${t.swatch2})`,
                        }}
                        aria-hidden="true"
                      />
                      <span className="theme-swatch-label">{t.label}</span>
                      <span className="theme-swatch-state">
                        {selected ? "Selecionada" : "Usar esta cor"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="card screen-card font-size-card">
              <h2>Tamanho da fonte</h2>
              <p className="muted">
                Escolha o tamanho das letras do sistema. Ele muda na hora em
                todas as telas e fica salvo neste aparelho.
              </p>
              <div
                className="theme-swatches font-size-options"
                role="radiogroup"
                aria-label="Tamanho da fonte"
              >
                {FONT_SIZES.map((f) => {
                  const selected = fontSize === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      className={`theme-swatch font-size-option${
                        selected ? " theme-swatch-selected" : ""
                      }`}
                      onClick={() => setFontSize(f.id)}
                    >
                      <span
                        className="font-size-preview"
                        style={{ fontSize: f.previewPx }}
                        aria-hidden="true"
                      >
                        Aa
                      </span>
                      <span className="theme-swatch-label">{f.label}</span>
                      <span className="theme-swatch-state">
                        {selected ? "Selecionada" : "Usar este tamanho"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="card screen-card visual-card">
              <h2>Visual</h2>
              <p className="muted">
                Deixe a mesa do seu jeito, para facilitar o uso. Cada escolha
                muda na hora e fica salva neste aparelho — o som e as funções
                continuam os mesmos.
              </p>
              {visualOptionGroup<FaderStyleId>(
                "Tipo de fader",
                FADER_STYLES,
                visual.faderStyle,
                (id) => updateVisual({ faderStyle: id }),
                "fader"
              )}
              {visualOptionGroup<ChannelStyleId>(
                "Estilo dos canais",
                CHANNEL_STYLES,
                visual.channelStyle,
                (id) => updateVisual({ channelStyle: id }),
                "channel"
              )}
              {visualOptionGroup<WaveStyleId>(
                "Visual da onda",
                WAVE_STYLES,
                visual.waveStyle,
                chooseWaveStyle,
                "wave"
              )}
              {visualOptionGroup<SectionStyleId>(
                "Partes da música",
                SECTION_STYLES,
                visual.sectionStyle,
                (id) => updateVisual({ sectionStyle: id }),
                "sections"
              )}
              {visual.sectionStyle === "coloridas" && (
                <div className="section-color-pickers">
                  <p className="muted section-color-note">
                    A cor de cada parte é você quem escolhe:
                  </p>
                  {SECTION_KINDS.map((kind) => (
                    <div key={kind.id} className="section-color-row">
                      <span
                        className="section-color-chip"
                        style={{
                          color: visual.sectionColors[kind.id],
                          borderColor: visual.sectionColors[kind.id],
                        }}
                        aria-hidden="true"
                      >
                        {kind.sigla}
                      </span>
                      <span className="section-color-name">{kind.label}</span>
                      <span
                        className="section-color-dots"
                        role="radiogroup"
                        aria-label={`Cor da parte ${kind.label}`}
                      >
                        {SECTION_COLOR_OPTIONS.map((color) => {
                          const selected =
                            visual.sectionColors[kind.id] === color.value;
                          return (
                            <button
                              key={color.value}
                              type="button"
                              role="radio"
                              aria-checked={selected}
                              aria-label={`Cor de ${kind.label}: ${color.name}`}
                              title={color.name}
                              className={`section-color-dot${selected ? " section-color-dot-selected" : ""}`}
                              style={{ background: color.value }}
                              onClick={() =>
                                updateVisual({
                                  sectionColors: {
                                    ...visual.sectionColors,
                                    [kind.id]: color.value,
                                  },
                                })
                              }
                            />
                          );
                        })}
                      </span>
                    </div>
                  ))}
                </div>
              )}
              <h3 className="visual-group-title">Facilitar o uso</h3>
              {visualOptionGroup<ButtonSizeId>(
                "Tamanho dos botões da mesa",
                BUTTON_SIZES,
                visual.buttonSize,
                (id) => updateVisual({ buttonSize: id }),
                "buttons"
              )}
              {visualOptionGroup<ChannelNameSizeId>(
                "Nome do canal",
                CHANNEL_NAME_SIZES,
                visual.channelNameSize,
                (id) => updateVisual({ channelNameSize: id }),
                "name"
              )}
              {visualOptionGroup<MasterSideId>(
                "Master fixo",
                MASTER_SIDES,
                visual.masterSide,
                (id) => updateVisual({ masterSide: id }),
                "master"
              )}
              <div className="visual-toggles">
                {visualToggleRow(
                  "Pan no canal",
                  "Mostrar o pan em cada canal",
                  visual.showPan,
                  (next) => updateVisual({ showPan: next }),
                  <VisualPreview group="element" id="pan" on={visual.showPan} />
                )}
                {visualToggleRow(
                  "Botão RPT no canal",
                  "Escolher canais de repetição no mixer",
                  visual.showRpt,
                  (next) => updateVisual({ showRpt: next }),
                  <VisualPreview group="element" id="rpt" on={visual.showRpt} />
                )}
                {visualToggleRow(
                  "Medidores de nível",
                  "LEDs de nível ao lado do fader",
                  visual.showMeters,
                  (next) => updateVisual({ showMeters: next }),
                  <VisualPreview group="element" id="meters" on={visual.showMeters} />
                )}
                {visualToggleRow(
                  "Alto contraste",
                  "Texto e bordas mais fortes, para luz forte no palco",
                  visual.highContrast,
                  (next) => updateVisual({ highContrast: next }),
                  <VisualPreview group="contrast" id="contraste" on={visual.highContrast} />,
                  "Ligado",
                  "Desligado"
                )}
                {visualToggleRow(
                  "Mostrar acordes tocando",
                  "Estimativa automática acima da onda, estilo cifra sem letra",
                  visual.showChords,
                  (next) => updateVisual({ showChords: next }),
                  <VisualPreview group="element" id="chords" on={visual.showChords} />,
                  "Ligado",
                  "Desligado"
                )}
              </div>
              <div className="card screen-card">
                <h2>Salvamento do projeto</h2>
                <p className="muted">
                  Automático salva sozinho a cada edição: nome, capa,
                  mixagem, edições, partes, repetições, tom/BPM e os
                  arquivos de áudio, guardados neste aparelho para abrir
                  e tocar sem reimportar. Se os áudios não couberem no
                  espaço do aparelho, o app avisa sem perder o projeto.
                </p>
                <div className="save-options" role="radiogroup" aria-label="Salvamento do projeto">
                  {([
                    { id: "auto", label: "Automático", hint: "Salva sozinho a cada edição" },
                    { id: "manual", label: "Manual", hint: "Só salva ao tocar em Salvar" },
                  ] as const).map((option) => (
                    <button
                      key={option.id}
                      type="button"
                      role="radio"
                      aria-checked={saveMode === option.id}
                      aria-label={`Salvamento ${option.label}. ${option.hint}`}
                      className={`save-option${saveMode === option.id ? " save-option-on" : ""}`}
                      onClick={() => {
                        setSaveMode(option.id);
                        try {
                          localStorage.setItem("multimusic-save-mode", option.id);
                        } catch { /* sem armazenamento */ }
                        if (option.id === "auto") {
                          void saveProjectNowRef.current(false);
                        }
                      }}
                    >
                      <span className="save-option-text">
                        <strong>{option.label}</strong>
                        <small>{option.hint}</small>
                      </span>
                      <span className="save-option-state" aria-hidden="true">
                        {saveMode === option.id ? "✓ Selecionado" : "Usar este"}
                      </span>
                    </button>
                  ))}
                </div>
                <p className="save-status" aria-live="polite">
                  {savedAt
                    ? `Salvo ✓ ${savedAt} neste aparelho — o projeto está em Projetos salvos, com os áudios.`
                    : "Ainda não salvo: importe as faixas e o salvamento grava o projeto com os áudios neste aparelho."}
                  {projectDirty ? " Alterações não salvas." : ""}
                  {savedAudioNote ? ` ${savedAudioNote}` : ""}
                  {storageNote ? ` ${storageNote}` : ""}
                </p>
              </div>
              <p className="muted version-stamp">
                Versão 2026.12.29 · Criar faixa novo: linha no centro, base para gravar em cima e configurações na engrenagem
              </p>
            </div>
          </div>
        </section>
      )}

      {projectSheet && (
        <div className="project-sheet-backdrop" role="presentation">
          <div
            className="project-sheet"
            role="dialog"
            aria-modal="true"
            aria-label={
              projectSheet.mode === "novo"
                ? "Novo projeto: nome e capa"
                : "Nome e capa do projeto"
            }
          >
            <h2>{projectSheet.mode === "novo" ? "Novo projeto" : "Nome e capa"}</h2>
            <div className="project-sheet-cover-row">
              {projectSheet.coverUrl ? (
                <img
                  className="project-sheet-cover"
                  src={projectSheet.coverUrl}
                  alt={`Capa de ${projectSheet.name || "Meu projeto"}`}
                />
              ) : (
                <span className="project-sheet-cover project-sheet-cover-empty" aria-hidden="true">♪</span>
              )}
              <div className="project-sheet-cover-actions">
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => projectCoverInputRef.current?.click()}
                >
                  Escolher da galeria
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() =>
                    setProjectSheet((old) =>
                      old
                        ? {
                            ...old,
                            coverUrl: generateProjectCover(old.name),
                            coverManual: false,
                          }
                        : old
                    )
                  }
                >
                  Gerar pelo nome
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={searchProjectCover}
                >
                  Buscar capa pelo nome
                </button>
              </div>
            </div>
            <ReadyCoverGallery
              name={projectSheet.name}
              currentCover={projectSheet.coverUrl}
              onPick={(id) => {
                sheetCoverChosenRef.current = true;
                void compositeReadyCover(id, projectSheet.name || "Meu projeto").then(
                  (coverUrl) =>
                    setProjectSheet((old) =>
                      old ? { ...old, coverUrl, coverManual: true } : old
                    )
                );
              }}
            />
            <label htmlFor="project-sheet-name">Nome do projeto</label>
            <input
              id="project-sheet-name"
              className="text-input"
              type="text"
              value={projectSheet.name}
              maxLength={80}
              autoFocus
              placeholder="Ex.: Culto domingo, Música nova…"
              onChange={(e) => {
                const name = e.target.value;
                setProjectSheet((old) =>
                  old
                    ? {
                        ...old,
                        name,
                        coverUrl: old.coverManual
                          ? old.coverUrl
                          : generateProjectCover(name || "Meu projeto"),
                      }
                    : old
                );
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") confirmProjectSheet();
                if (e.key === "Escape") setProjectSheet(null);
              }}
            />
            <p className="muted">
              A capa gerada usa o nome e as cores do programa. Nome e capa
              aparecem na mesa, no repertório, nos projetos salvos, na
              exportação e no Modo ao vivo.
            </p>
            <div className="project-sheet-actions">
              <button
                type="button"
                className="btn btn-primary btn-large"
                onClick={confirmProjectSheet}
              >
                {projectSheet.mode === "novo" ? "CRIAR PROJETO" : "SALVAR NOME E CAPA"}
              </button>
              {projectSheet.mode === "novo" && (
                <button
                  type="button"
                  className="btn btn-ghost btn-large"
                  onClick={() => {
                    if (!newProject()) return;
                    applyProjectIdentity(
                      "Meu projeto",
                      generateProjectCover("Meu projeto"),
                      false
                    );
                    setProjectSheet(null);
                    goToDesk("mixer");
                  }}
                >
                  Só tocar
                </button>
              )}
              <button
                type="button"
                className="btn btn-ghost btn-large"
                onClick={() => setProjectSheet(null)}
              >
                Cancelar
              </button>
            </div>
            <input
              ref={projectCoverInputRef}
              type="file"
              accept="image/*"
              className="sr-only"
              aria-label="Escolher capa da galeria"
              onChange={(e) => {
                void handleProjectCoverFile(e.target.files?.[0] ?? null);
                e.target.value = "";
              }}
            />
          </div>
        </div>
      )}

      {screen === "mesa" && (
        <>
      <header className="app-header">
        <button
          className="btn btn-ghost btn-small header-menu"
          onClick={goToMenu}
          aria-label="Voltar ao menu principal sem apagar as faixas"
          title="Menu principal"
        >
          ☰
        </button>
        <button
          type="button"
          className="header-project-identity"
          onClick={openEditProjectSheet}
          aria-label={`Projeto ${projectName.trim() || "Meu projeto"}. Toque para renomear ou trocar a capa`}
          title="Renomear projeto ou trocar a capa"
        >
          {projectCover ? (
            <img className="header-project-cover" src={projectCover} alt="" />
          ) : (
            <span className="header-project-cover header-project-cover-empty" aria-hidden="true">♪</span>
          )}
          <span className="header-project-text">
            <strong>{projectName.trim() || "Meu projeto"}</strong>
            <small>
              {activeTab === "mixer"
                ? "Mixer"
                : deskPages.find((page) => page.id === activeTab)?.label}
              {" · "}
              {tracks.length} faixas
              {saveMode === "manual" && projectDirty
                ? " · não salvo"
                : savedAt
                  ? ` · Salvo ✓ ${savedAt}`
                  : ""}
            </small>
          </span>
        </button>
        <button
          className="btn btn-primary btn-small header-import"
          onClick={() => fileInputRef.current?.click()}
          disabled={!!importing || tracks.length >= MAX_TRACKS}
        >
          {importButtonLabel}
        </button>
        <button
          className="btn btn-ghost btn-small header-settings"
          onClick={() => setDeskMenuOpen((open) => !open)}
          aria-haspopup="menu"
          aria-expanded={deskMenuOpen}
          aria-controls="desk-menu"
          aria-label="Abrir menu da mesa: Edições do projeto, Tempo/Tom, EQ, Saídas e Projeto"
          title="Edições do projeto, Tempo/Tom, EQ, Saídas e Projeto"
        >
          <MenuIcon id="configuracoes" />
        </button>
      </header>

      {deskMenuOpen && (
        <>
          <button
            type="button"
            className="desk-menu-backdrop"
            aria-label="Fechar menu da mesa"
            onClick={() => setDeskMenuOpen(false)}
          />
          <nav
            id="desk-menu"
            className="desk-menu"
            role="menu"
            aria-label="Páginas da mesa"
            onKeyDown={(e) => {
              if (e.key === "Escape") setDeskMenuOpen(false);
            }}
          >
            {deskPages.map((page) => (
              <button
                key={page.id}
                type="button"
                role="menuitem"
                className={`desk-menu-item${
                  activeTab === page.id ? " desk-menu-item-current" : ""
                }`}
                aria-current={activeTab === page.id ? "page" : undefined}
                onClick={() => openDeskPage(page.id)}
              >
                <span className="desk-menu-item-label">{page.label}</span>
                <span className="desk-menu-item-description">
                  {page.description}
                </span>
                <span className="desk-menu-item-arrow" aria-hidden="true">
                  ›
                </span>
              </button>
            ))}
          </nav>
        </>
      )}

      {activeTab !== "mixer" && (
        <div className="desk-page-bar">
          <button
            type="button"
            className="btn btn-ghost btn-small desk-back"
            onClick={backToMixer}
            aria-label="Voltar para o mixer"
          >
            ← MIXER
          </button>
          <h1 id="desk-page-title" className="desk-page-title" tabIndex={-1}>
            {deskPages.find((page) => page.id === activeTab)?.label}
          </h1>
        </div>
      )}

      <div className="panel-area">
        {activeTab === "mixer" && (
          <section
            id="panel-mixer"
            aria-label="Mixer"
            className="panel panel-mixer"
          >
            <h1 id="desk-page-title" className="sr-only" tabIndex={-1}>
              Mixer
            </h1>
            {importingBox}
            {importReportBox}
            {totalMemory > MEMORY_WARN_BYTES && !heavyDismissed && (
                <div className="memory-warning" role="status">
                  <button
                    type="button"
                    className="memory-warning-chip"
                    aria-expanded={heavyDetailOpen}
                    onClick={() => setHeavyDetailOpen((v) => !v)}
                  >
                    ⚠ Projeto pesado · {formatMemory(totalMemory)}
                  </button>
                  {heavyDetailOpen && (
                    <span className="memory-warning-detail">
                      Em celular/iPad pode travar. Remova faixas ou use arquivos mais curtos se travar.
                    </span>
                  )}
                  <button
                    type="button"
                    className="memory-warning-close"
                    aria-label="Dispensar o aviso de projeto pesado para sempre"
                    onClick={() => {
                      setHeavyDismissed(true);
                      try { localStorage.setItem("multimusic-heavy-dismissed", "sim"); } catch { /* sem armazenamento */ }
                    }}
                  >
                    ✕
                  </button>
                </div>
              )}
            {/* Topo da mesa no visual aprovado: repertório com capas à
                esquerda e transporte grande à direita (tempo, BPM e
                compasso). Sem função falsa: PAD/ajustar deles não
                entram; engrenagem e importar continuam no cabeçalho. */}
            <div className="stage-top">
              <div
                className="stage-setlist"
                role="list"
                aria-label="Repertório"
              >
                {liveSongs.length > 0 ? (
                  liveSongs.map((song, index) => {
                    const current = liveIndex === index;
                    return (
                      <button
                        key={song.id}
                        type="button"
                        role="listitem"
                        className={`stage-song${current ? " stage-song-current" : ""}`}
                        aria-current={current ? "true" : undefined}
                        aria-label={
                          song.needsImport
                            ? `${song.name}: precisa reimportar os arquivos no Modo ao vivo`
                            : `Tocar ${song.name} do repertório`
                        }
                        onClick={() => {
                          if (song.needsImport) setScreen("aovivo");
                          else void liveGoTo(index);
                        }}
                      >
                        {song.coverUrl ? (
                          <img
                            className="stage-song-cover"
                            src={song.coverUrl}
                            alt=""
                            loading="lazy"
                          />
                        ) : (
                          <span
                            className="stage-song-cover stage-song-cover-empty"
                            aria-hidden="true"
                          >
                            ♪
                          </span>
                        )}
                        <span className="stage-song-name">
                          {current ? "▶ " : ""}
                          {song.name}
                          {current && (detectedKey || manualSongKey)
                            ? ` (${keyLabelEn(songBaseRoot, songBaseMode)})`
                            : ""}
                        </span>
                      </button>
                    );
                  })
                ) : (
                  <div
                    className="stage-song stage-song-current"
                    role="listitem"
                    aria-current="true"
                    aria-label={`Música atual: ${projectName.trim() || "Meu projeto"}`}
                  >
                    {projectCover ? (
                      <img
                        className="stage-song-cover"
                        src={projectCover}
                        alt=""
                        loading="lazy"
                      />
                    ) : (
                      <span
                        className="stage-song-cover stage-song-cover-empty"
                        aria-hidden="true"
                      >
                        ♪
                      </span>
                    )}
                    <span className="stage-song-name">
                      ▶ {projectName.trim() || "Meu projeto"}
                      {detectedKey || manualSongKey
                        ? ` (${keyLabelEn(songBaseRoot, songBaseMode)})`
                        : ""}
                    </span>
                  </div>
                )}
              </div>
              <div className="stage-transport" aria-label="Transporte">
                <button
                  type="button"
                  className="stage-btn"
                  aria-label={
                    liveActive && liveIndex !== null
                      ? "Música anterior do repertório"
                      : "Voltar ao início da música"
                  }
                  disabled={
                    liveActive && liveIndex !== null
                      ? previousSongIndex(liveIndex) === null || !!liveLoading
                      : tracks.length === 0
                  }
                  onClick={() => {
                    if (liveActive && liveIndex !== null) {
                      void liveGoTo(previousSongIndex(liveIndex));
                    } else {
                      commitSeek(0);
                    }
                  }}
                >
                  ⏮
                </button>
                {playing ? (
                  <button
                    type="button"
                    className="stage-btn stage-btn-play"
                    onClick={pauseAudio}
                    aria-label="Pausar reprodução"
                  >
                    ❚❚
                  </button>
                ) : (
                  <button
                    type="button"
                    className="stage-btn stage-btn-play"
                    onClick={() => void playAudio()}
                    disabled={
                      tracks.length === 0 || tracks.every((t) => t.loading)
                    }
                    aria-label={
                      paused ? "Retomar reprodução da posição atual" : "Tocar"
                    }
                  >
                    ▶
                  </button>
                )}
                <button
                  type="button"
                  className="stage-btn"
                  onClick={stopPlayback}
                  disabled={!playing && !paused && position === 0}
                  aria-label="Parar reprodução e zerar a posição"
                >
                  ■
                </button>
                {liveActive && liveIndex !== null && (
                  <button
                    type="button"
                    className="stage-btn"
                    disabled={
                      nextSongIndex(liveIndex, liveSongs.length) === null ||
                      !!liveLoading
                    }
                    onClick={() =>
                      void liveGoTo(nextSongIndex(liveIndex, liveSongs.length))
                    }
                    aria-label="Próxima música do repertório agora"
                  >
                    ⏭
                  </button>
                )}
                <button
                  type="button"
                  className={`stage-btn stage-btn-pad${pad.enabled ? " stage-btn-pad-on" : ""}`}
                  aria-pressed={pad.enabled}
                  aria-label={
                    pad.enabled
                      ? `Desligar o PAD em ${padKeyLabel}`
                      : `Ligar o PAD ambiente em ${padKeyLabel}, acompanhando o tom`
                  }
                  title={`PAD em ${padKeyLabel}`}
                  onClick={togglePad}
                >
                  PAD
                  <small>{keyLabelEn(padRootPc, padMode)}</small>
                </button>
                <button
                  type="button"
                  className={`stage-btn stage-btn-pad-pick${padPickerOpen ? " stage-btn-pad-on" : ""}`}
                  aria-expanded={padPickerOpen}
                  aria-label="Escolher o tipo de pad, o tom e o volume aqui no Novo projeto"
                  title="Escolher o PAD"
                  onClick={() => setPadPickerOpen((open) => !open)}
                >
                  ▾
                </button>
                <span className="stage-time" aria-hidden="true">
                  <strong>{formatTime(displayPosition)}</strong>
                  <small>
                    {formatTime(displayPosition)} / {formatTime(duration)}
                  </small>
                </span>
                <button
                  type="button"
                  className="stage-bpm"
                  onClick={() => openDeskPage("tempo")}
                  aria-label={`Andamento valendo ${formatBpm(currentEffectiveBpm)} BPM, compasso ${beatsPerBar} por 4. Abrir a página Tempo/Tom`}
                >
                  <strong>{formatBpm(currentEffectiveBpm)}</strong>
                  <small>{beatsPerBar}/4</small>
                </button>
              </div>
            </div>
            {padPickerOpen && (
              <section className="pad-desk-picker" aria-label="Escolher o PAD">
                <div className="pad-desk-picker-head">
                  <strong>
                    🎹 PAD · {pad.enabled ? `ligado em ${padKeyLabel}` : "desligado"}
                  </strong>
                  <button
                    type="button"
                    className="btn btn-ghost btn-small"
                    aria-label="Fechar a escolha do PAD"
                    onClick={() => setPadPickerOpen(false)}
                  >
                    ✕ Fechar
                  </button>
                </div>
                {padControls()}
                <div className="pad-desk-picker-foot">
                  <label htmlFor="pad-desk-volume">
                    Volume: {Math.round(Math.min(1, pad.volume) * 100)}%
                  </label>
                  <input
                    id="pad-desk-volume"
                    type="range"
                    min="0"
                    max="100"
                    step="1"
                    value={Math.round(Math.min(1, pad.volume) * 100)}
                    onChange={(e) =>
                      setPad((old) => ({
                        ...old,
                        volume: Number(e.target.value) / 100,
                        mute: false,
                      }))
                    }
                  />
                  <button
                    type="button"
                    className={`btn ${pad.enabled ? "btn-danger" : "btn-primary"}`}
                    aria-pressed={pad.enabled}
                    onClick={togglePad}
                  >
                    {pad.enabled ? "■ Desligar" : "▶ Ligar"}
                  </button>
                </div>
              </section>
            )}
            <section className="mixer-songline" aria-label="Faixas da música">
              <div className="mixer-songline-head">
                {editUndoStack.length > 0 && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-small mixer-undo"
                    aria-label="Desfazer edição"
                    onClick={undoEdit}
                  >
                    ↩
                  </button>
                )}
                <div
                  className="song-view-toggle"
                  role="group"
                  aria-label="Vista das faixas e da onda"
                >
                  <button
                    type="button"
                    className={effectiveSongView === "onda" ? "song-view-on" : ""}
                    aria-pressed={effectiveSongView === "onda"}
                    onClick={() => chooseSongView("onda")}
                  >
                    Onda da música
                  </button>
                  <button
                    type="button"
                    className={effectiveSongView === "faixas" ? "song-view-on" : ""}
                    aria-pressed={effectiveSongView === "faixas"}
                    onClick={() => chooseSongView("faixas")}
                  >
                    Faixas
                  </button>
                </div>
                {projectName === DEMO_NAME && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-small"
                    aria-label="Voltar ao projeto de exemplo original"
                    onClick={() => void openDemoProject(false)}
                  >
                    ↺ Exemplo original
                  </button>
                )}
                <button
                  type="button"
                  className={`btn btn-ghost btn-small chords-toggle${visual.showChords ? " pad-key-on" : ""}`}
                  aria-pressed={visual.showChords}
                  aria-label={
                    visual.showChords
                      ? "Esconder os acordes tocando"
                      : "Mostrar os acordes tocando (estimativa automática)"
                  }
                  onClick={() => updateVisual({ showChords: !visual.showChords })}
                >
                  Acordes
                </button>
                <span className="mixer-songline-time" aria-hidden="true">
                  {formatTime(displayPosition)} / {formatTime(duration)}
                  {repeatRegions.length > 0 ? ` · ${repeatAreasLabel}` : ""}
                  {currentPassLabel ? ` · ${currentPassLabel}` : ""}
                </span>
              </div>
              {visual.showChords && tracks.length > 0 && (() => {
                const corrected = chordSegments.map((segment) => {
                  const correction =
                    chordCorrections[
                      chordCorrectionKey(chordSignature, segment.start)
                    ];
                  return correction
                    ? { ...segment, ...correction, corrected: true }
                    : { ...segment, corrected: false };
                });
                const currentIndex = corrected.findIndex(
                  (segment) =>
                    displayPosition >= segment.start &&
                    displayPosition < segment.end
                );
                const current =
                  currentIndex >= 0 ? corrected[currentIndex] : null;
                const next =
                  currentIndex >= 0
                    ? corrected[currentIndex + 1] ?? null
                    : corrected.find((segment) => segment.start > displayPosition) ??
                      null;
                const editing =
                  chordEditStart !== null
                    ? corrected.find(
                        (segment) => Math.abs(segment.start - chordEditStart) < 0.01
                      ) ?? null
                    : null;
                const saveCorrection = (
                  segment: (typeof corrected)[number],
                  root: number,
                  quality: ChordQuality
                ) => {
                  const key = chordCorrectionKey(chordSignature, segment.start);
                  const nextCorrections = {
                    ...chordCorrections,
                    [key]: { root, quality },
                  };
                  setChordCorrections(nextCorrections);
                  try {
                    localStorage.setItem(
                      "multimusic-chord-corrections",
                      JSON.stringify(nextCorrections)
                    );
                  } catch {
                    /* sem armazenamento: vale nesta sessão */
                  }
                };
                return (
                  <div className="chords-strip" aria-label="Acordes tocando (estimativa automática)">
                    <button
                      type="button"
                      className="chords-current"
                      disabled={!current}
                      aria-label={
                        current
                          ? `Acorde atual ${chordLabel(current.root, current.quality, effectiveSemitones)}. Toque para corrigir`
                          : "Sem acorde estimado nesta posição"
                      }
                      onClick={() =>
                        current && setChordEditStart(current.start)
                      }
                    >
                      {chordsAnalyzing
                        ? "…"
                        : current
                          ? chordLabel(
                              current.root,
                              current.quality,
                              effectiveSemitones
                            )
                          : "—"}
                    </button>
                    <span className="chords-next">
                      {next
                        ? `próximo: ${chordLabel(next.root, next.quality, effectiveSemitones)}`
                        : chordsAnalyzing
                          ? "ouvindo as faixas…"
                          : "estimativa automática · toque no acorde para corrigir"}
                    </span>
                    <div className="chords-line" role="group" aria-label="Linha de acordes da música">
                      {corrected.map((segment) => (
                        <button
                          key={segment.start}
                          type="button"
                          className={`chords-chip${segment === current ? " chords-chip-on" : ""}${segment.corrected ? " chords-chip-fixed" : ""}`}
                          style={{
                            left: `${duration > 0 ? (segment.start / duration) * 100 : 0}%`,
                            width: `${duration > 0 ? Math.max(3, ((segment.end - segment.start) / duration) * 100) : 0}%`,
                          }}
                          aria-label={`Acorde ${chordLabel(segment.root, segment.quality, effectiveSemitones)} em ${formatTime(segment.start)}. Toque para ir e corrigir`}
                          onClick={() => {
                            commitSeek(segment.start + 0.01);
                            setChordEditStart(segment.start);
                          }}
                        >
                          {chordLabel(
                            segment.root,
                            segment.quality,
                            effectiveSemitones
                          )}
                        </button>
                      ))}
                    </div>
                    {editing && (
                      <div className="chords-editor" role="group" aria-label="Corrigir acorde">
                        <span>
                          Corrigir {formatTime(editing.start)}:
                        </span>
                        <select
                          aria-label="Nota do acorde corrigido"
                          value={editing.root}
                          onChange={(e) =>
                            saveCorrection(
                              editing,
                              Number(e.target.value),
                              editing.quality
                            )
                          }
                        >
                          {NOTE_NAMES_EN.map((name, root) => (
                            <option key={name} value={root}>
                              {name}
                            </option>
                          ))}
                        </select>
                        <select
                          aria-label="Tipo do acorde corrigido"
                          value={editing.quality}
                          onChange={(e) =>
                            saveCorrection(
                              editing,
                              editing.root,
                              e.target.value as ChordQuality
                            )
                          }
                        >
                          {CHORD_QUALITY_OPTIONS.map((option) => (
                            <option key={option.id} value={option.id}>
                              {option.label}
                            </option>
                          ))}
                        </select>
                        {editing.corrected && (
                          <button
                            type="button"
                            className="btn btn-ghost btn-small"
                            onClick={() => {
                              const key = chordCorrectionKey(
                                chordSignature,
                                editing.start
                              );
                              const nextCorrections = { ...chordCorrections };
                              delete nextCorrections[key];
                              setChordCorrections(nextCorrections);
                              try {
                                localStorage.setItem(
                                  "multimusic-chord-corrections",
                                  JSON.stringify(nextCorrections)
                                );
                              } catch {
                                /* sem armazenamento */
                              }
                            }}
                          >
                            Voltar ao automático
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn-ghost btn-small"
                          onClick={() => setChordEditStart(null)}
                        >
                          Fechar
                        </button>
                      </div>
                    )}
                  </div>
                );
              })()}
              {tracks.length === 0 ? (
                <div className="mixer-songline-empty">
                  <div className="empty-mixer-bars" aria-hidden="true">
                    {Array.from({ length: 17 }).map((_, i) => (
                      <span key={i} style={{ height: `${25 + ((i * 23) % 70)}%` }} />
                    ))}
                  </div>
                  <h2>Sua mesa está vazia</h2>
                  <p>
                    Importe até {MAX_TRACKS} faixas de áudio (WAV, MP3, M4A, OGG…): as faixas aparecem
                    aqui em cima e os faders ficam embaixo.
                  </p>
                  <button
                    className="btn btn-primary"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={!!importing}
                  >
                    {importButtonLabel}
                  </button>
                </div>
              ) : (
                <div
                  className="mixer-songline-wave"
                  role="slider"
                  tabIndex={0}
                  aria-label="Onda da música: toque para ir à posição"
                  aria-valuemin={0}
                  aria-valuemax={Math.round(duration)}
                  aria-valuenow={Math.round(displayPosition)}
                  aria-valuetext={`${formatTime(displayPosition)} de ${formatTime(duration)}`}
                  onPointerDown={(e) => {
                    // Dentro das pistas quem cuida do gesto são as
                    // pistas (mover/buscar/playhead/pinça). Capturar o
                    // ponteiro aqui prendia um ponteiro fantasma e o
                    // próximo toque virava uma falsa pinça.
                    if ((e.target as HTMLElement).closest(".mixer-track-lanes, .song-wave")) return;
                    if (lanePointers.current.size >= 2 || lanePinch.current) return;
                    if (laneZoomX > 1) return; // com zoom, a área rola para o lado
                    const rect = e.currentTarget.getBoundingClientRect();
                    const ratio = clamp((e.clientX - rect.left) / rect.width, 0, 1);
                    scrubRef.current = ratio * duration;
                    setScrub(scrubRef.current);
                  }}
                  onPointerMove={(e) => {
                    if ((e.target as HTMLElement).closest(".mixer-track-lanes, .song-wave")) return;
                    if (lanePinch.current) return;
                    if (scrubRef.current === null) return;
                    const rect = e.currentTarget.getBoundingClientRect();
                    const ratio = clamp((e.clientX - rect.left) / rect.width, 0, 1);
                    scrubRef.current = ratio * duration;
                    setScrub(scrubRef.current);
                  }}
                  onPointerUp={(e) => {
                    if ((e.target as HTMLElement).closest(".mixer-track-lanes, .song-wave")) return;
                    if (scrubRef.current !== null) commitSeek(scrubRef.current);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "ArrowRight") {
                      e.preventDefault();
                      commitSeek(Math.min(duration, displayPosition + 5));
                    } else if (e.key === "ArrowLeft") {
                      e.preventDefault();
                      commitSeek(Math.max(0, displayPosition - 5));
                    } else if (e.key === "Home") {
                      e.preventDefault();
                      commitSeek(0);
                    } else if (e.key === "End") {
                      e.preventDefault();
                      commitSeek(duration);
                    }
                  }}
                >
                  {effectiveSongView === "onda" ? (
                    <div
                      className="song-wave"
                      role="slider"
                      tabIndex={0}
                      aria-label={
                        visual.waveStyle === "simples"
                          ? "Onda da música: arraste para buscar a posição"
                          : "Onda da música com as partes coloridas: toque numa parte para pular para ela, arraste para buscar a posição"
                      }
                      aria-valuemin={0}
                      aria-valuemax={Math.round(duration)}
                      aria-valuenow={Math.round(displayPosition)}
                      aria-valuetext={`${formatTime(displayPosition)} de ${formatTime(duration)}`}
                      onPointerDown={(e) => {
                        const sectionEl = (e.target as HTMLElement).closest(
                          "[data-section-id]"
                        ) as HTMLElement | null;
                        songWaveTap.current = {
                          pointerId: e.pointerId,
                          startX: e.clientX,
                          sectionId: sectionEl?.dataset.sectionId ?? null,
                        };
                        e.currentTarget.setPointerCapture(e.pointerId);
                        const rect = e.currentTarget.getBoundingClientRect();
                        const ratio = clamp(
                          (e.clientX - rect.left) / rect.width,
                          0,
                          1
                        );
                        scrubRef.current = ratio * duration;
                        setScrub(scrubRef.current);
                      }}
                      onPointerMove={(e) => {
                        if (songWaveTap.current?.pointerId !== e.pointerId)
                          return;
                        const rect = e.currentTarget.getBoundingClientRect();
                        const ratio = clamp(
                          (e.clientX - rect.left) / rect.width,
                          0,
                          1
                        );
                        scrubRef.current = ratio * duration;
                        setScrub(scrubRef.current);
                      }}
                      onPointerUp={(e) => {
                        const tap = songWaveTap.current;
                        songWaveTap.current = null;
                        if (!tap || tap.pointerId !== e.pointerId) return;
                        const section = songSections.find(
                          (sec) => sec.id === tap.sectionId
                        );
                        if (section && Math.abs(e.clientX - tap.startX) < 8) {
                          commitSeek(section.start, { play: true });
                        } else if (scrubRef.current !== null) {
                          commitSeek(scrubRef.current);
                        }
                      }}
                      onPointerCancel={() => {
                        songWaveTap.current = null;
                        scrubRef.current = null;
                        setScrub(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "ArrowRight") {
                          e.preventDefault();
                          commitSeek(Math.min(duration, displayPosition + 5));
                        } else if (e.key === "ArrowLeft") {
                          e.preventDefault();
                          commitSeek(Math.max(0, displayPosition - 5));
                        }
                      }}
                    >
                      {visual.waveStyle !== "simples" &&
                        songSections.map((section) => {
                          const kind = sectionKind(section.name);
                          const partColor =
                            visual.sectionStyle === "coloridas"
                              ? kind
                                ? visual.sectionColors[kind]
                                : section.color
                              : "var(--accent)";
                          return (
                            <div
                              key={section.id}
                              data-section-id={section.id}
                              className={`song-section${currentSection === section.id ? " song-section-current" : ""}`}
                              style={{
                                left: `${duration > 0 ? (section.start / duration) * 100 : 0}%`,
                                width: `${duration > 0 ? ((section.end - section.start) / duration) * 100 : 0}%`,
                                background:
                                  visual.sectionStyle === "so-linha"
                                    ? "transparent"
                                    : `color-mix(in srgb, ${partColor} 18%, transparent)`,
                                borderColor: partColor,
                              }}
                              title={`${section.name} · ${formatTime(section.start)}`}
                            >
                              <span
                                className="song-section-sigla"
                                style={{
                                  color: partColor,
                                  borderColor: partColor,
                                }}
                              >
                                {section.sigla}
                              </span>
                              <span className="song-section-name">
                                {section.name}
                              </span>
                            </div>
                          );
                        })}
                      {duration > 0 &&
                        repeatRegions.map((region, i) => (
                          <div
                            key={`rep-${i}`}
                            className="song-wave-repeat"
                            style={{
                              left: `${(region.start / duration) * 100}%`,
                              width: `${Math.max(0, ((region.end - region.start) / duration) * 100)}%`,
                            }}
                            aria-hidden="true"
                          />
                        ))}
                      <div className="song-wave-bars" aria-hidden="true">
                        {songPeaks.map((peak, i) => {
                          const played =
                            duration > 0 &&
                            ((i + 0.5) / songPeaks.length) * duration <=
                              displayPosition;
                          return (
                            <span
                              key={i}
                              className={played ? "song-wave-bar-played" : ""}
                              style={{
                                height: `${Math.max(5, Math.round(Math.sqrt(peak) * 100))}%`,
                              }}
                            />
                          );
                        })}
                      </div>
                      {songSections.length === 0 && (
                        <span className="song-wave-hint">
                          Sem partes ainda — detecte ou crie na engrenagem ›
                          Edições do projeto
                        </span>
                      )}
                      <span
                        className="song-wave-playhead"
                        aria-hidden="true"
                        style={{
                          left: `${duration > 0 ? clamp(displayPosition / duration, 0, 1) * 100 : 0}%`,
                        }}
                      >
                        <span className="song-wave-knob">▼</span>
                      </span>
                    </div>
                  ) : (
                    <>
                  <div
                    className={`mixer-track-lanes${laneZoomY < 1 ? " lanes-zoom-y-small" : ""}`}
                    id="pistas-faixas"
                    ref={lanesRef}
                    style={{ "--lane-row-h": `${laneRowHeight(laneZoomY)}px` } as CSSProperties}
                    onWheel={(e) => {
                      // Computador: Ctrl + roda do mouse dá zoom no tempo.
                      if (e.ctrlKey || e.metaKey) {
                        e.preventDefault();
                        setLaneZoomX((z) =>
                          stepZoomLevel(z, LANE_ZOOM_X_LEVELS, e.deltaY < 0 ? 1 : -1)
                        );
                      }
                    }}
                    onScroll={(e) => {
                      syncLaneScroll();
                      if (!laneProgrammaticScroll.current) laneManualScrollAt.current = performance.now();
                      // Linha do play acompanha a rolagem real (pinça,
                      // arrasto e edição mexem na rolagem sem render).
                      const head = lanePlayheadRef.current;
                      if (head && duration > 0) {
                        const timePx =
                          clamp(displayPositionRef.current / duration, 0, 1) *
                          laneBaseWidth *
                          laneZoomX;
                        head.style.left = `${4 + timePx - e.currentTarget.scrollLeft}px`;
                      }
                    }}
                    onPointerDownCapture={lanePointerDownCapture}
                    onPointerDown={lanePointerDown}
                    onPointerMove={lanePointerMove}
                    onPointerUp={lanePointerEnd}
                    onPointerCancel={lanePointerEnd}
                    onContextMenu={(e) => {
                      // Segurar a faixa no Android dispara contextmenu:
                      // só impede o menu do navegador. Opções abrem com
                      // toque curto na faixa; segurar o bloco é para
                      // arrastar/mover.
                      e.preventDefault();
                    }}
                  >
                    <div
                      className="capcut-lanes-inner"
                      style={{
                        width: `${Math.round(Math.max(laneViewportWidth, laneBaseWidth * laneZoomX))}px`,
                      }}
                    >
                      <div
                        className="capcut-ruler"
                        style={{ width: `${Math.round(laneBaseWidth * laneZoomX)}px` }}
                        aria-hidden="true"
                      >
                        {duration > 0 &&
                          (() => {
                            const laneW = laneBaseWidth * laneZoomX;
                            const step = rulerStepSeconds(laneW / duration);
                            const ticks = [];
                            for (let t = 0; t <= duration + 0.001 && ticks.length < 240; t += step) {
                              ticks.push(
                                <span
                                  key={t}
                                  className="capcut-ruler-tick"
                                  style={{ left: `${(t / duration) * 100}%` }}
                                >
                                  {formatTime(t)}
                                </span>
                              );
                            }
                            return ticks;
                          })()}
                        {duration > 0 &&
                          repeatRegions.map((region, i) => (
                            <span
                              key={`rep-${i}`}
                              className="capcut-ruler-repeat"
                              style={{
                                left: `${(region.start / duration) * 100}%`,
                                width: `${Math.max(0, ((region.end - region.start) / duration) * 100)}%`,
                              }}
                            />
                          ))}
                        {duration > 0 &&
                          markers.map((marker) => (
                            <span
                              key={marker.id}
                              className="capcut-ruler-marker"
                              style={{ left: `${Math.min(98, (marker.time / duration) * 100)}%` }}
                            >
                              {marker.name}
                            </span>
                          ))}
                      </div>
                    {tracks.map((track, index) => {
                      const clip = clipOf(track);
                      const span = clipSpan(clip);
                      const principal = index === 0;
                      const left = duration > 0 ? (span.start / duration) * 100 : 0;
                      const width = duration > 0 ? (span.length / duration) * 100 : 0;
                      const bars = Math.max(48, Math.min(480, Math.round((laneBaseWidth * laneZoomX) / 5)));
                      const progress =
                        duration > 0 ? clamp(displayPosition / duration, 0, 1) : 0;
                      const peakStart =
                        track.duration > 0
                          ? Math.floor((clip.trimStart / track.duration) * track.peaks.length)
                          : 0;
                      const peakEnd =
                        track.duration > 0
                          ? Math.ceil((clip.trimEnd / track.duration) * track.peaks.length)
                          : 0;
                      const commit = () =>
                        commitClipEdit(
                          tracksRefEarly.current.find((t) => t.id === track.id) ?? track
                        );
                      const editModeHere =
                        laneEditMode?.trackId === track.id ? laneEditMode.mode : null;
                      return (
                        <div
                          className={`mixer-track-row${editModeHere ? ` lane-row-edit-${editModeHere}` : ""}${reorderDragId === track.id ? " lane-reorder-dragging" : ""}`}
                          key={track.id}
                          data-lane-track-id={track.id}
                        >
                          <div
                            className="mixer-track-lane edit-lane"
                            style={{ width: `${Math.round(laneBaseWidth * laneZoomX)}px` }}
                            aria-label={`Pista da faixa ${track.name}`}
                          >
                            {duration > 0 &&
                              repeatRegions.map((region, i) => (
                                <div
                                  key={i}
                                  className="waveform-repeat"
                                  style={{
                                    left: `${(region.start / duration) * 100}%`,
                                    width: `${Math.max(0, ((region.end - region.start) / duration) * 100)}%`,
                                  }}
                                />
                              ))}
                            {!track.loading && (
                              <div
                                className={`clip-block mixer-clip-block${principal ? " mixer-clip-principal" : ""}${laneActionTrackId === track.id || editModeHere ? " clip-selected" : ""}`}
                                role="slider"
                                tabIndex={0}
                                aria-label={
                                  principal
                                    ? `Bloco da faixa principal ${track.name}, referência fixa que não se movimenta. Shift mais setas corta o início, Alt mais setas corta o fim.`
                                    : `Bloco da faixa ${track.name}, começa em ${formatTime(span.start)}, dura ${formatTime(span.length)}. Arraste ou use setas para movimentar, Shift mais setas corta o início, Alt mais setas corta o fim.`
                                }
                                aria-valuemin={0}
                                aria-valuemax={Math.round(duration)}
                                aria-valuenow={Math.round(span.start)}
                                aria-valuetext={`começa em ${formatTime(span.start)}`}
                                style={{
                                  left: `${left}%`,
                                  width: `${Math.max(2, width)}%`,
                                  borderColor: track.color,
                                }}
                                onPointerDown={(e) => {
                                  // Eixo decide o gesto, sem um roubar o
                                  // outro: arrastar na HORIZONTAL move a
                                  // faixa no tempo (sempre, sem modo
                                  // antes); arrastar na VERTICAL muda a
                                  // ordem das faixas (inclusive tirar a
                                  // principal do topo). Toque curto
                                  // continua abrindo as opções.
                                  const blockEl = e.currentTarget as HTMLElement;
                                  const startX = e.clientX;
                                  const startY = e.clientY;
                                  const decide = (ev: PointerEvent) => {
                                    const dx = ev.clientX - startX;
                                    const dy = ev.clientY - startY;
                                    if (Math.hypot(dx, dy) < 10) return;
                                    window.removeEventListener("pointermove", decide);
                                    window.removeEventListener("pointerup", giveUp);
                                    window.removeEventListener("pointercancel", giveUp);
                                    laneTap.current = null;
                                    cancelLaneLongPress();
                                    const fake = {
                                      currentTarget: blockEl,
                                      clientX: startX,
                                      clientY: startY,
                                      preventDefault: () => {},
                                      stopPropagation: () => {},
                                    } as unknown as React.PointerEvent;
                                    if (Math.abs(dy) > Math.abs(dx)) {
                                      const lanesEl = blockEl.closest<HTMLElement>(".mixer-track-lanes");
                                      startReorderDrag(fake, track, "y", (pointer) => {
                                        if (lanesEl) {
                                          const rect = lanesEl.getBoundingClientRect();
                                          if (pointer < rect.top + 36) lanesEl.scrollTop -= 14;
                                          else if (pointer > rect.bottom - 36) lanesEl.scrollTop += 14;
                                        }
                                        return Array.from(
                                          lanesEl?.querySelectorAll<HTMLElement>("[data-lane-track-id]") ?? []
                                        ).map((row) => {
                                          const r = row.getBoundingClientRect();
                                          return { id: row.dataset.laneTrackId ?? "", center: r.top + r.height / 2 };
                                        });
                                      });
                                      return;
                                    }
                                    if (principal) {
                                      if (editModeHere === "move") {
                                        showStatus("info", "A faixa 1 é a principal, referência fixa: ela não se movimenta no tempo. Arraste para cima/baixo para mudar a ordem.");
                                      }
                                      return;
                                    }
                                    const startClip = clipOf(track);
                                    pushEditUndo();
                                    startLaneDrag(
                                      fake,
                                      (delta) => applyClipEdit(track, moveClip(startClip, delta)),
                                      commit
                                    );
                                  };
                                  const giveUp = () => {
                                    window.removeEventListener("pointermove", decide);
                                    window.removeEventListener("pointerup", giveUp);
                                    window.removeEventListener("pointercancel", giveUp);
                                  };
                                  window.addEventListener("pointermove", decide);
                                  window.addEventListener("pointerup", giveUp);
                                  window.addEventListener("pointercancel", giveUp);
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === "ContextMenu" || (e.shiftKey && e.key === "F10")) {
                                    e.preventDefault();
                                    openLaneActions(track.id);
                                    return;
                                  }
                                  if ((e.ctrlKey || e.metaKey) && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
                                    e.preventDefault();
                                    const target = index + (e.key === "ArrowUp" ? -1 : 1);
                                    pushEditUndo();
                                    if (reorderTrackTo(track.id, target)) {
                                      finishReorder(track, index);
                                    }
                                    return;
                                  }
                                  const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
                                  if (!step) return;
                                  e.preventDefault();
                                  if (principal && !e.shiftKey && !e.altKey) {
                                    showStatus("info", "A faixa 1 é a principal, referência fixa: ela não se movimenta. Movimente as faixas abaixo dela.");
                                    return;
                                  }
                                  pushEditUndo();
                                  const next = e.shiftKey
                                    ? principal
                                      ? normalizeClipEdit({ ...clip, trimStart: clip.trimStart + step }, track.duration)
                                      : trimClipStart(clip, step, track.duration)
                                    : e.altKey
                                      ? trimClipEnd(clip, step, track.duration)
                                      : moveClip(clip, step);
                                  applyClipEdit(track, next);
                                  saveTrackEdit(track.sourceName, next, track.duration);
                                  if (playingRef.current) restartAfterEdit.current = true;
                                }}
                              >
                          <span
                            className="mixer-track-row-name"
                            role="button"
                            tabIndex={0}
                            aria-haspopup="menu"
                            aria-label={`Faixa ${index + 1}, ${track.name}. Toque para opções na barra do play, arraste para cima ou para baixo para mudar a ordem, ou pressione Enter.`}
                            style={{
                              background: `linear-gradient(180deg, ${track.color}, ${track.color}dd)`,
                            }}
                            title={principal ? "Faixa principal: fixa no tempo. Arraste para cima/baixo para mudar a ordem; toque para opções." : `${track.name}. Arraste para cima/baixo para mudar a ordem; toque para opções.`}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " " || e.key === "ContextMenu") {
                                e.preventDefault();
                                openLaneActions(track.id);
                              }
                            }}
                            onContextMenu={(e) => { e.preventDefault(); openLaneActions(track.id); }}
                          >
                            <span className="track-reorder-grip" aria-hidden="true">⠿</span>
                            {index + 1} {track.name}
                            {track.loading ? " ⏳" : ""}
                            {principal && (
                              <span className="mixer-principal-badge">principal</span>
                            )}
                            {track.reducedRate && (
                              <span
                                className="mixer-principal-badge"
                                title="Faixa pesada guardada com metade da taxa para caber na memória (menos brilho acima de ~11 kHz)"
                              >
                                metade da taxa
                              </span>
                            )}
                          </span>
                                <span
                                  className="clip-handle clip-handle-left"
                                  role="button"
                                  aria-label={
                                    editModeHere === "stretch"
                                      ? `Esticar o início de ${track.name}`
                                      : `Cortar o início de ${track.name}`
                                  }
                                  title={
                                    editModeHere === "stretch"
                                      ? "Arraste para esticar sem mudar o tom"
                                      : "Arraste para cortar o início"
                                  }
                                  onPointerDown={(e) => {
                                    const startClip = clipOf(track);
                                    pushEditUndo();
                                    startLaneDrag(
                                      e,
                                      (delta) =>
                                        applyClipEdit(
                                          track,
                                          editModeHere === "stretch"
                                            ? stretchClipStart(startClip, delta, track.duration)
                                            : principal
                                              ? normalizeClipEdit({ ...startClip, trimStart: startClip.trimStart + delta / startClip.stretch }, track.duration)
                                              : trimClipStart(startClip, delta, track.duration)
                                        ),
                                      commit
                                    );
                                  }}
                                />
                                <LanePeaks
                                  peaks={track.peaks}
                                  peakStart={peakStart}
                                  peakEnd={peakEnd}
                                  bars={bars}
                                  color={track.color}
                                  spanStart={span.start}
                                  spanLength={span.length}
                                  duration={duration}
                                  repeatUntil={clip.repeatUntil ?? 0}
                                  patternLength={clipBaseLength(clip)}
                                  playedBars={
                                    span.length > 0 && duration > 0
                                      ? Math.max(0, Math.min(bars, Math.floor(((progress * duration - span.start) / span.length) * bars) + 1))
                                      : 0
                                  }
                                />
                                {clip.fadeIn > 0 && span.length > 0 && (
                                  <span
                                    className="clip-fade clip-fade-in"
                                    aria-hidden="true"
                                    style={{ width: `${Math.min(100, (clip.fadeIn / span.length) * 100)}%` }}
                                  />
                                )}
                                {clip.fadeOut > 0 && span.length > 0 && (
                                  <span
                                    className="clip-fade clip-fade-out"
                                    aria-hidden="true"
                                    style={{ width: `${Math.min(100, (clip.fadeOut / span.length) * 100)}%` }}
                                  />
                                )}
                                {(clip.repeatUntil ?? 0) > 0 ? (
                                  <span className="clip-stretch-badge" aria-hidden="true">
                                    ↻ até o final
                                  </span>
                                ) : Math.abs(clip.stretch - 1) > 0.001 && (
                                  <span className="clip-stretch-badge" aria-hidden="true">
                                    {Math.round(clip.stretch * 100)}%
                                  </span>
                                )}
                                <span
                                  className="clip-handle clip-handle-right"
                                  role="button"
                                  aria-label={
                                    editModeHere === "stretch"
                                      ? `Esticar o fim de ${track.name}`
                                      : `Cortar o fim de ${track.name}`
                                  }
                                  title={
                                    editModeHere === "stretch"
                                      ? "Arraste para esticar sem mudar o tom"
                                      : "Arraste para cortar o fim"
                                  }
                                  onPointerDown={(e) => {
                                    const startClip = clipOf(track);
                                    pushEditUndo();
                                    startLaneDrag(
                                      e,
                                      (delta) =>
                                        applyClipEdit(
                                          track,
                                          editModeHere === "stretch"
                                            ? stretchClipEnd(startClip, delta, track.duration)
                                            : trimClipEnd(startClip, delta, track.duration)
                                        ),
                                      commit
                                    );
                                  }}
                                />
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                    {voiceGuide.enabled && (
                      <div className="mixer-track-row">
                        <div className="mixer-track-lane edit-lane" style={{ width: `${Math.round(laneBaseWidth * laneZoomX)}px` }} aria-label="Pista da voz guia">
                          <span className="mixer-track-row-guide" aria-hidden="true" />
                          <span
                            className="mixer-track-row-name capcut-voice-name"
                            style={{
                              background: `linear-gradient(180deg, ${voiceGuide.color}, ${voiceGuide.color}dd)`,
                            }}
                          >
                            🔊 VOZ GUIA
                          </span>
                        </div>
                      </div>
                    )}
                    </div>
                  </div>
                  <span
                    className="capcut-center-playhead"
                    ref={lanePlayheadRef}
                    aria-hidden="true"
                    style={{
                      left: `${4 + playheadScreenX(displayPosition, duration, laneBaseWidth * laneZoomX, laneViewportWidth)}px`,
                    }}
                  >
                    <span
                      className="capcut-center-knob"
                      style={{
                        transform: `translateX(${
                          playheadScreenX(displayPosition, duration, laneBaseWidth * laneZoomX, laneViewportWidth) < 16
                            ? "-12%"
                            : playheadScreenX(displayPosition, duration, laneBaseWidth * laneZoomX, laneViewportWidth) >
                                laneViewportWidth - 16
                              ? "-88%"
                              : "-50%"
                        })`,
                      }}
                    >
                      ▼
                    </span>
                  </span>
                  <div
                    className="lane-scroll-gutter"
                    role="scrollbar"
                    aria-controls="pistas-faixas"
                    aria-label="Rolar as faixas para ver as de baixo"
                    aria-orientation="vertical"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={
                      laneScroll.height > laneScroll.client
                        ? Math.round(
                            (laneScroll.top /
                              Math.max(1, laneScroll.height - laneScroll.client)) *
                              100
                          )
                        : 0
                    }
                    tabIndex={0}
                    onKeyDown={(e) => {
                      const el = lanesRef.current;
                      if (!el) return;
                      if (e.key === "ArrowDown") { e.preventDefault(); el.scrollTop += 60; }
                      if (e.key === "ArrowUp") { e.preventDefault(); el.scrollTop -= 60; }
                      if (e.key === "PageDown") { e.preventDefault(); el.scrollTop += el.clientHeight; }
                      if (e.key === "PageUp") { e.preventDefault(); el.scrollTop -= el.clientHeight; }
                      syncLaneScroll();
                    }}
                    onPointerDown={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      laneGutterDragRef.current = true;
                      e.currentTarget.setPointerCapture(e.pointerId);
                      laneGutterTo(e.clientY, e.currentTarget);
                    }}
                    onPointerMove={(e) => {
                      if (!laneGutterDragRef.current) return;
                      e.preventDefault();
                      laneGutterTo(e.clientY, e.currentTarget);
                    }}
                    onPointerUp={() => { laneGutterDragRef.current = false; }}
                    onPointerCancel={() => { laneGutterDragRef.current = false; }}
                  >
                    <span className="lane-scroll-gutter-label" aria-hidden="true">↕</span>
                    {laneScroll.height > laneScroll.client + 4 && (
                      <span
                        className="lane-scroll-thumb"
                        aria-hidden="true"
                        style={{
                          height: `${Math.max(12, (laneScroll.client / laneScroll.height) * 100)}%`,
                          top: `${(laneScroll.top / laneScroll.height) * 100}%`,
                        }}
                      />
                    )}
                  </div>
                    </>
                  )}
                </div>
              )}
            </section>
            {/* Barra-limite entre as pistas e o mixer: play/stop, tempo,
                BPM valendo e o tom detectado da música. */}
            <div
              className="mixer-limit-bar"
              role="region"
              aria-label="Transporte, BPM e tom da música"
            >
              {laneEditMode && tracks.some((t) => t.id === laneEditMode.trackId) ? (() => {
                const editTrack = tracks.find((t) => t.id === laneEditMode.trackId)!;
                const editIndex = tracks.findIndex((t) => t.id === editTrack.id);
                const editPrincipal = editIndex === 0;
                const editClip = clipOf(editTrack);
                const span = clipSpan(editClip);
                const mode = laneEditMode.mode;
                const modeLabel =
                  mode === "move"
                    ? "↔ Mover"
                    : mode === "cut"
                      ? "✂ Cortar"
                      : mode === "stretch"
                        ? "⇔ Esticar"
                        : "◐ Fade";
                const stretchPct = Math.round(editClip.stretch * 100);
                const otherEnd = Math.max(
                  0,
                  ...tracks
                    .filter((t) => t.id !== editTrack.id && !t.loading)
                    .map((t) => clipEndOf(t))
                );
                const applyAndSave = (next: ClipEdit) => {
                  pushEditUndo();
                  applyClipEdit(editTrack, next);
                  saveTrackEdit(editTrack.sourceName, next, editTrack.duration);
                  if (playingRef.current) restartAfterEdit.current = true;
                };
                return (
                  <div
                    className="limit-track-options limit-edit-mode"
                    role="toolbar"
                    aria-label={
                      mode === "move"
                        ? `Modo mover da faixa ${editTrack.name}: arraste o bloco ou use as setas`
                        : mode === "cut"
                          ? `Modo cortar da faixa ${editTrack.name}: arraste as alças das bordas`
                          : mode === "stretch"
                            ? `Modo esticar da faixa ${editTrack.name}: arraste as bordas para esticar sem mudar o tom, ou toque em até o final`
                            : `Fade da faixa ${editTrack.name}: ajuste o fade-in e o fade-out em segundos`
                    }
                    onKeyDown={(e) => {
                      if (e.key === "Escape") setLaneEditMode(null);
                    }}
                  >
                    <span
                      className="lane-track-menu-name"
                      style={{ borderColor: editTrack.color }}
                    >
                      {modeLabel} {editIndex + 1}
                      <small className="limit-edit-value limit-edit-value-keep">
                        {mode === "move"
                          ? `começa ${formatTime(span.start)}`
                          : mode === "cut"
                            ? `${formatTime(span.start)}–${formatTime(span.start + span.length)}`
                            : mode === "stretch"
                              ? (editClip.repeatUntil ?? 0) > 0
                                ? `↻ repetindo até ${formatTime(span.end)}`
                                : `${stretchPct}% · ${formatTime(span.length)}`
                              : `in ${editClip.fadeIn.toFixed(1).replace(".", ",")}s · out ${editClip.fadeOut.toFixed(1).replace(".", ",")}s`}
                      </small>
                    </span>
                    {mode === "move" ? (
                      <>
                        <button
                          type="button"
                          className="lane-track-menu-btn limit-fine-btn"
                          aria-label="Mover a faixa 0,1 segundo para trás"
                          onClick={() => fineEditTrack(editTrack, editPrincipal, "move", -0.1)}
                        >
                          ◀
                        </button>
                        <button
                          type="button"
                          className="lane-track-menu-btn limit-fine-btn"
                          aria-label="Mover a faixa 0,1 segundo para frente"
                          onClick={() => fineEditTrack(editTrack, editPrincipal, "move", 0.1)}
                        >
                          ▶
                        </button>
                      </>
                    ) : mode === "cut" ? (
                      <>
                        <span className="limit-edit-label" aria-hidden="true">início</span>
                        <button
                          type="button"
                          className="lane-track-menu-btn limit-fine-btn"
                          aria-label="Cortar o início 0,1 segundo para trás"
                          onClick={() => fineEditTrack(editTrack, editPrincipal, "cut-start", -0.1)}
                        >
                          ◀
                        </button>
                        <button
                          type="button"
                          className="lane-track-menu-btn limit-fine-btn"
                          aria-label="Cortar o início 0,1 segundo para frente"
                          onClick={() => fineEditTrack(editTrack, editPrincipal, "cut-start", 0.1)}
                        >
                          ▶
                        </button>
                        <span className="limit-edit-label" aria-hidden="true">fim</span>
                        <button
                          type="button"
                          className="lane-track-menu-btn limit-fine-btn"
                          aria-label="Cortar o fim 0,1 segundo para trás"
                          onClick={() => fineEditTrack(editTrack, editPrincipal, "cut-end", -0.1)}
                        >
                          ◀
                        </button>
                        <button
                          type="button"
                          className="lane-track-menu-btn limit-fine-btn"
                          aria-label="Cortar o fim 0,1 segundo para frente"
                          onClick={() => fineEditTrack(editTrack, editPrincipal, "cut-end", 0.1)}
                        >
                          ▶
                        </button>
                      </>
                    ) : mode === "stretch" ? (
                      <>
                        <button
                          type="button"
                          className="lane-track-menu-btn"
                          data-action="stretch-to-end"
                          disabled={otherEnd <= 0}
                          title="Estica esta faixa até terminar junto com a faixa mais longa, sem mudar o tom"
                          onClick={() => {
                            const result = stretchToProjectEnd(
                              editClip,
                              otherEnd,
                              editTrack.duration
                            );
                            applyAndSave(result.edit);
                            showStatus(
                              "success",
                              result.looped
                                ? `“${editTrack.name}” repetindo até o final (${formatTime(otherEnd)}), espaçamento original.`
                                : `“${editTrack.name}” esticada até o final (${Math.round(result.edit.stretch * 100)}%, ${formatTime(clipSpan(result.edit).length)}), sem mudar o tom.`
                            );
                            scrollLanesToTime(otherEnd, laneZoomX);
                          }}
                        >
                          até o final
                        </button>
                        <button
                          type="button"
                          className="lane-track-menu-btn limit-fine-btn"
                          aria-label="Encolher a faixa um pouco"
                          onClick={() =>
                            applyAndSave(
                              stretchClipToLength(
                                editClip,
                                span.length / 1.05,
                                editTrack.duration
                              )
                            )
                          }
                        >
                          −
                        </button>
                        <button
                          type="button"
                          className="lane-track-menu-btn limit-fine-btn"
                          aria-label="Esticar a faixa um pouco"
                          onClick={() =>
                            applyAndSave(
                              stretchClipToLength(
                                editClip,
                                span.length * 1.05,
                                editTrack.duration
                              )
                            )
                          }
                        >
                          +
                        </button>
                        <button
                          type="button"
                          className="lane-track-menu-btn"
                          data-action="stretch-reset"
                          title="Voltar à duração original (100%)"
                          onClick={() =>
                            applyAndSave(
                              normalizeClipEdit(
                                { ...editClip, stretch: 1, repeatUntil: 0 },
                                editTrack.duration
                              )
                            )
                          }
                        >
                          100%
                        </button>
                      </>
                    ) : (
                      <>
                        <label className="limit-fade-control">
                          <span aria-hidden="true">in</span>
                          <input
                            type="range"
                            min={0}
                            max={Math.min(MAX_FADE_SECONDS, Math.max(0.1, span.length))}
                            step={0.1}
                            value={editClip.fadeIn}
                            aria-label={`Fade-in de ${editTrack.name} em segundos`}
                            onChange={(e) => {
                              const next = normalizeClipEdit(
                                { ...editClip, fadeIn: Number(e.target.value) },
                                editTrack.duration
                              );
                              applyClipEdit(editTrack, next);
                            }}
                            onPointerUp={() => commitClipEdit(
                              tracksRefEarly.current.find((t) => t.id === editTrack.id) ?? editTrack
                            )}
                            onKeyUp={() => commitClipEdit(
                              tracksRefEarly.current.find((t) => t.id === editTrack.id) ?? editTrack
                            )}
                          />
                        </label>
                        <label className="limit-fade-control">
                          <span aria-hidden="true">out</span>
                          <input
                            type="range"
                            min={0}
                            max={Math.min(MAX_FADE_SECONDS, Math.max(0.1, span.length))}
                            step={0.1}
                            value={editClip.fadeOut}
                            aria-label={`Fade-out de ${editTrack.name} em segundos`}
                            onChange={(e) => {
                              const next = normalizeClipEdit(
                                { ...editClip, fadeOut: Number(e.target.value) },
                                editTrack.duration
                              );
                              applyClipEdit(editTrack, next);
                            }}
                            onPointerUp={() => commitClipEdit(
                              tracksRefEarly.current.find((t) => t.id === editTrack.id) ?? editTrack
                            )}
                            onKeyUp={() => commitClipEdit(
                              tracksRefEarly.current.find((t) => t.id === editTrack.id) ?? editTrack
                            )}
                          />
                        </label>
                      </>
                    )}
                    {(mode === "cut" || mode === "stretch") && (
                      <>
                        <button
                          type="button"
                          className="lane-track-menu-btn"
                          data-action="edit-jump-start"
                          title="Levar a vista à borda do início da faixa"
                          onClick={() => scrollLanesToTime(span.start + 6, laneZoomX)}
                        >
                          ⇤
                        </button>
                        <button
                          type="button"
                          className="lane-track-menu-btn"
                          data-action="edit-jump-end"
                          title="Levar a vista à borda do fim da faixa"
                          onClick={() =>
                            scrollLanesToTime(
                              Math.max(
                                span.start,
                                span.start + clipBaseLength(editClip) - 6
                              ),
                              laneZoomX
                            )
                          }
                        >
                          ⇥
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      className="lane-track-menu-btn limit-edit-done"
                      autoFocus
                      onClick={() => setLaneEditMode(null)}
                    >
                      ✓ Concluir
                    </button>
                  </div>
                );
              })() : laneActionTrackId && tracks.some((t) => t.id === laneActionTrackId) ? (() => {
                const actionTrack = tracks.find((t) => t.id === laneActionTrackId)!;
                const actionIndex = tracks.findIndex((t) => t.id === actionTrack.id);
                return (
                  <div
                    className="limit-track-options"
                    role="menu"
                    aria-label={`Opções da faixa ${actionTrack.name}`}
                    onKeyDown={(e) => {
                      if (e.key === "Escape") setLaneActionTrackId(null);
                    }}
                  >
                    <span
                      className="lane-track-menu-name"
                      style={{ borderColor: actionTrack.color }}
                    >
                      {actionIndex + 1} {actionTrack.name}
                    </span>
                    <button
                      type="button"
                      role="menuitem"
                      data-action="move"
                      autoFocus
                      className="lane-track-menu-btn"
                      disabled={actionTrack.loading}
                      title={
                        actionIndex === 0
                          ? "A faixa 1 é a principal, referência fixa: ela não se movimenta"
                          : "Arrastar o bloco para movimentar a faixa"
                      }
                      onClick={() => {
                        if (actionIndex === 0) {
                          showStatus("info", "A faixa 1 é a principal, referência fixa: ela não se movimenta. Movimente as faixas abaixo dela, ou use Cortar nela.");
                          return;
                        }
                        enterLaneEditMode(actionTrack, "move");
                        showStatus("info", `Mover ${actionTrack.name}: arraste o bloco (aproximei a linha).`);
                      }}
                    >
                      ↔ Mover
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      data-action="cut"
                      className="lane-track-menu-btn"
                      disabled={actionTrack.loading}
                      title="Arrastar as alças das bordas para cortar sem apagar o áudio"
                      onClick={() => {
                        enterLaneEditMode(actionTrack, "cut");
                        showStatus("info", `Cortar ${actionTrack.name}: arraste a alça branca. ⇤ ⇥ levam às bordas.`);
                      }}
                    >
                      ✂ Cortar
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      data-action="stretch"
                      className="lane-track-menu-btn"
                      disabled={actionTrack.loading}
                      title="Esticar ou encolher a faixa arrastando as bordas, sem mudar o tom"
                      onClick={() => {
                        enterLaneEditMode(actionTrack, "stretch");
                        showStatus("info", `Esticar ${actionTrack.name}: arraste a alça branca ou toque em “até o final”.`);
                      }}
                    >
                      ⇔ Esticar
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      data-action="split"
                      className="lane-track-menu-btn"
                      disabled={actionTrack.loading}
                      title="Dividir a faixa em duas onde está a linha do play"
                      onClick={() => {
                        setLaneActionTrackId(null);
                        splitTrack(actionTrack);
                      }}
                    >
                      ✂ Dividir
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      data-action="fade"
                      className="lane-track-menu-btn"
                      disabled={actionTrack.loading}
                      title="Fade-in e fade-out da faixa, em segundos"
                      onClick={() => {
                        enterLaneEditMode(actionTrack, "fade");
                        showStatus("info", `Fade de ${actionTrack.name}: arraste as barrinhas in/out (0 a 10 segundos). Vale no play e na exportação.`);
                      }}
                    >
                      ◐ Fade
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      data-action="duplicate"
                      className="lane-track-menu-btn"
                      disabled={actionTrack.loading}
                      onClick={() => {
                        setLaneActionTrackId(null);
                        duplicateTrack(actionTrack);
                      }}
                    >
                      ⧉ Duplicar
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      data-action="delete"
                      className="lane-track-menu-btn lane-track-menu-danger"
                      onClick={() => {
                        setLaneActionTrackId(null);
                        pushEditUndo();
                        removeTrack(actionTrack);
                      }}
                    >
                      ✕ Excluir
                    </button>
                    <button
                      type="button"
                      className="lane-track-menu-close"
                      aria-label="Fechar opções e voltar ao play e stop"
                      onClick={() => setLaneActionTrackId(null)}
                    >
                      ✕
                    </button>
                  </div>
                );
              })() : (
              <>
              {playing ? (
                <button
                  className="btn btn-primary limit-play"
                  onClick={pauseAudio}
                  aria-label="Pausar reprodução"
                >
                  ❚❚
                </button>
              ) : (
                <button
                  className="btn btn-primary limit-play"
                  onClick={() => void playAudio()}
                  disabled={tracks.length === 0 || tracks.every((t) => t.loading)}
                  aria-label={paused ? "Retomar reprodução da posição atual" : "Tocar"}
                >
                  ▶
                </button>
              )}
              <button
                className="btn btn-danger limit-stop"
                onClick={stopPlayback}
                disabled={!playing && !paused && position === 0}
                aria-label="Parar reprodução e zerar a posição"
              >
                ■
              </button>
              {liveActive && liveIndex !== null && (
                <>
                  <button
                    className="btn btn-ghost limit-live-btn"
                    disabled={previousSongIndex(liveIndex) === null || !!liveLoading}
                    onClick={() => void liveGoTo(previousSongIndex(liveIndex))}
                    aria-label="Música anterior da setlist"
                  >
                    ⏮
                  </button>
                  <button
                    className="btn btn-ghost limit-live-btn"
                    disabled={
                      nextSongIndex(liveIndex, liveSongs.length) === null ||
                      !!liveLoading
                    }
                    onClick={() =>
                      void liveGoTo(nextSongIndex(liveIndex, liveSongs.length))
                    }
                    aria-label="Próxima música da setlist agora"
                  >
                    ⏭
                  </button>
                </>
              )}
              <span className="limit-time" aria-hidden="true">
                {formatTime(displayPosition)} / {formatTime(duration)}
                {currentPass
                  ? ` · Rep ${currentPass.pass}/${currentPass.totalLabel}`
                  : ""}
              </span>
              <button
                type="button"
                className="limit-chip limit-bpm"
                onClick={() => openDeskPage("tempo")}
                aria-label={`Andamento valendo ${formatBpm(currentEffectiveBpm)} BPM, compasso ${beatsPerBar} por 4. Abrir a página Tempo/Tom`}
              >
                {transformPending
                  ? `Ajustando… ${formatBpm(appliedTransform.bpm)} BPM`
                  : `${formatBpm(currentEffectiveBpm)} BPM`}
              </button>
              <span
                className="limit-chip limit-key"
                role="status"
                aria-label={
                  detectedKey
                    ? effectiveSemitones !== 0
                      ? `Tom detectado ${detectedKey.name}, valendo ${transposedKeyName(detectedKey, effectiveSemitones)} com a mudança de tom, confiança ${detectedKey.confidence}`
                      : `Tom detectado ${detectedKey.name}, confiança ${detectedKey.confidence}`
                    : keyDetecting
                      ? "Detectando o tom da música"
                      : "Tom ainda não detectado"
                }
                title={
                  detectedKey
                    ? `Tom detectado automaticamente das faixas (confiança ${detectedKey.confidence}). Música que muda de tom no meio pode variar.`
                    : "O tom é detectado automaticamente das faixas importadas."
                }
              >
                {detectedKey || manualSongKey
                  ? effectiveSemitones !== 0
                    ? `Tom ${songBaseLabel} → ${keyLabelPtEn(targetRoot(songBaseRoot, effectiveSemitones), songBaseMode)}`
                    : `Tom ${songBaseLabel}`
                  : keyDetecting
                    ? "Tom detectando…"
                    : "Tom —"}
                {detectedKey && (
                  <small className="limit-key-confidence">
                    {detectedKey.confidence}
                  </small>
                )}
              </span>
              </>
              )}
            </div>
            {/* Sem fundo sobre a tela com as opções abertas: a barra
                do play mostra as opções e as pistas continuam livres
                para arrastar/mover/expandir. Fecha no ✕ da barra. */}
            {tracks.length === 0 ? (
              <div className="channel-bank" aria-label="Canais do mixer">
                {masterStrip}
                <div className="mixer-bank-hint" aria-hidden="true">
                  Os canais aparecem aqui, com o MASTER fixo à esquerda e os faders ao lado.
                </div>
              </div>
            ) : (
              <div className="channel-bank" aria-label="Canais do mixer">
                {masterStrip}
                {tracks.map((track, index) => {
                  const color = track.color;
                  return (
                    <article
                      key={track.id}
                      data-channel-track-id={track.id}
                      className={`channel-strip${track.loading ? " channel-loading" : ""}${selectedChannelId === track.id ? " channel-selected" : ""}${reorderDragId === track.id ? " channel-reorder-dragging" : ""}`}
                      aria-busy={track.loading || undefined}
                      onPointerDownCapture={() => setSelectedChannelId(track.id)}
                      onFocusCapture={() => setSelectedChannelId(track.id)}
                      style={{ "--track-color": color } as CSSProperties}
                    >
                      {track.loading ? (
                        <div className="channel-db-display" aria-label={`Faixa ${track.name} carregando`}>⏳</div>
                      ) : (
                        dbDisplay(
                          track.id,
                          track.volume,
                          (volume) => updateTrack(track.id, { volume }),
                          `Volume da faixa ${track.name}`,
                          !!trackClips[track.id]
                        )
                      )}
                      <PanControl
                        value={track.pan}
                        onChange={(pan) => updateTrack(track.id, { pan })}
                        label={`Pan da faixa ${track.name}`}
                      />
                      <div className="channel-buttons">
                        <button
                          className={`toggle-btn toggle-mute${track.mute ? " toggle-on" : ""}`}
                          aria-pressed={track.mute}
                          aria-label={`Mudo da faixa ${track.name}`}
                          onClick={() => updateTrack(track.id, { mute: !track.mute })}
                        >
                          MUTE
                        </button>
                        <button
                          className={`toggle-btn toggle-solo${track.solo ? " toggle-on" : ""}`}
                          aria-pressed={track.solo}
                          aria-label={`Solo da faixa ${track.name}`}
                          onClick={() => updateTrack(track.id, { solo: !track.solo })}
                        >
                          SOLO
                        </button>
                        <button
                          className={`toggle-btn toggle-repeat toggle-rpt${track.repeat ? " toggle-on" : ""}`}
                          aria-pressed={track.repeat}
                          aria-label={`Repetição da faixa ${track.name}: ${track.repeat ? "entra na repetição" : "fora da repetição"}`}
                          title="Escolher para a repetição"
                          onClick={() => updateTrack(track.id, { repeat: !track.repeat })}
                        >
                          RPT
                        </button>
                      </div>
                      <div className="channel-fader-row">
                        <LedMeter
                          value={trackMeters[track.id] || 0}
                          label={`Nível da faixa ${track.name}`}
                        />
                        <VerticalFader
                          value={track.volume}
                          onChange={(volume) => updateTrack(track.id, { volume })}
                          label={`Volume da faixa ${track.name}`}
                        />
                      </div>
                      <div
                        className="scribble channel-name-below"
                      >
                        <span
                          className="track-reorder-grip channel-reorder-grip"
                          role="button"
                          tabIndex={0}
                          aria-label={`Mudar a ordem da faixa ${track.name}: arraste para os lados, ou use as setas`}
                          title="Arraste para os lados para mudar a ordem das faixas"
                          onPointerDown={(e) => {
                            const gripEl = e.currentTarget as HTMLElement;
                            const bankEl = gripEl.closest<HTMLElement>(".channel-bank");
                            startReorderDrag(e, track, "x", (pointer) => {
                              if (bankEl) {
                                const rect = bankEl.getBoundingClientRect();
                                if (pointer < rect.left + 40) bankEl.scrollLeft -= 16;
                                else if (pointer > rect.right - 40) bankEl.scrollLeft += 16;
                              }
                              return Array.from(
                                bankEl?.querySelectorAll<HTMLElement>("[data-channel-track-id]") ?? []
                              ).map((ch) => {
                                const r = ch.getBoundingClientRect();
                                return { id: ch.dataset.channelTrackId ?? "", center: r.left + r.width / 2 };
                              });
                            });
                          }}
                          onKeyDown={(e) => {
                            if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
                            e.preventDefault();
                            pushEditUndo();
                            if (reorderTrackTo(track.id, index + (e.key === "ArrowLeft" ? -1 : 1))) {
                              finishReorder(track, index);
                            }
                          }}
                        >
                          ⠿
                        </span>
                        <span className="channel-number">{index + 1}</span>
                        <label className="sr-only" htmlFor={`track-name-${track.id}`}>
                          Nome da faixa {index + 1}
                        </label>
                        <input
                          id={`track-name-${track.id}`}
                          className="scribble-name"
                          value={track.name}
                          maxLength={60}
                          onChange={(e) => updateTrack(track.id, { name: e.target.value })}
                          onBlur={(e) => {
                            if (!e.target.value.trim()) {
                              updateTrack(track.id, { name: track.sourceName });
                              showStatus(
                                "info",
                                `A faixa não pode ficar sem nome; voltou para “${track.sourceName}”.`
                              );
                            }
                          }}
                        />
                        <button
                          type="button"
                          className="channel-color-btn"
                          onClick={() => setColorPickerTrackId(track.id)}
                          aria-label={`Escolher a cor da faixa ${track.name}`}
                          title="Cor da faixa"
                        >
                          <span
                            className="channel-color-dot"
                            style={{ background: color }}
                            aria-hidden="true"
                          />
                        </button>
                      </div>
                    </article>
                  );
                })}
                {voiceGuide.enabled && (
                  <article
                    className="channel-strip channel-voice-guide"
                    aria-label="Canal da voz guia"
                    style={{ "--track-color": voiceGuide.color } as CSSProperties}
                  >
                    {dbDisplay(
                      "voz-guia",
                      voiceGuide.volume,
                      (volume) => setVoiceGuide((old) => ({ ...old, volume })),
                      "Volume da voz guia",
                      false
                    )}
                    <PanControl
                      value={voiceGuide.pan}
                      onChange={(pan) => setVoiceGuide((old) => ({ ...old, pan }))}
                      label="Pan da voz guia"
                    />
                    <div className="channel-buttons">
                      <button
                        className={`toggle-btn toggle-mute${voiceGuide.mute ? " toggle-on" : ""}`}
                        aria-pressed={voiceGuide.mute}
                        aria-label="Mudo da voz guia"
                        onClick={() =>
                          setVoiceGuide((old) => ({ ...old, mute: !old.mute }))
                        }
                      >
                        MUTE
                      </button>
                      <button
                        className={`toggle-btn toggle-solo${voiceGuide.solo ? " toggle-on" : ""}`}
                        aria-pressed={voiceGuide.solo}
                        aria-label="Solo da voz guia"
                        onClick={() =>
                          setVoiceGuide((old) => ({ ...old, solo: !old.solo }))
                        }
                      >
                        SOLO
                      </button>
                      <button
                        className="toggle-btn toggle-repeat"
                        aria-label="Ouvir exemplo da voz guia"
                        title="Ouvir exemplo"
                        onClick={() => speakGuide("Refrão.", true)}
                      >
                        ▶ VOZ
                      </button>
                    </div>
                    <div className="channel-fader-row">
                      <LedMeter value={0} label="Nível da voz guia" />
                      <VerticalFader
                        value={voiceGuide.volume}
                        onChange={(volume) =>
                          setVoiceGuide((old) => ({ ...old, volume }))
                        }
                        label="Volume da voz guia"
                      />
                    </div>
                    <div
                      className="scribble channel-name-below"
                    >
                      <span className="channel-number">🔊</span>
                      <span className="scribble-name scribble-static">
                        VOZ GUIA
                      </span>
                      <button
                        type="button"
                        className="channel-color-btn"
                        onClick={() => {
                          const idx = CHANNEL_COLORS.indexOf(voiceGuide.color);
                          const next =
                            CHANNEL_COLORS[(idx + 1) % CHANNEL_COLORS.length];
                          setVoiceGuide((old) => ({ ...old, color: next }));
                        }}
                        aria-label="Trocar a cor da faixa voz guia"
                        title="Cor da voz guia"
                      >
                        <span
                          className="channel-color-dot"
                          style={{ background: voiceGuide.color }}
                          aria-hidden="true"
                        />
                      </button>
                    </div>
                  </article>
                )}
                {pad.enabled && (
                  <article
                    className="channel-strip channel-pad"
                    aria-label={`Canal do PAD em ${padKeyLabel}`}
                    style={{ "--track-color": "#17a398" } as CSSProperties}
                  >
                    {dbDisplay(
                      "pad",
                      pad.volume,
                      (volume) => setPad((old) => ({ ...old, volume })),
                      "Volume do PAD",
                      false
                    )}
                    <PanControl
                      value={pad.pan}
                      onChange={(pan) => setPad((old) => ({ ...old, pan }))}
                      label="Pan do PAD"
                    />
                    <div className="channel-buttons">
                      <button
                        className={`toggle-btn toggle-mute${pad.mute ? " toggle-on" : ""}`}
                        aria-pressed={pad.mute}
                        aria-label="Mudo do PAD"
                        onClick={() =>
                          setPad((old) => ({ ...old, mute: !old.mute }))
                        }
                      >
                        MUTE
                      </button>
                      <button
                        className="toggle-btn toggle-solo toggle-on"
                        aria-pressed={true}
                        aria-label={`PAD ligado em ${padKeyLabel}. Toque para desligar`}
                        title="Desligar o PAD"
                        onClick={togglePad}
                      >
                        PAD
                      </button>
                      <button
                        className="toggle-btn toggle-repeat"
                        aria-label="Escolher o tom e a saída do PAD"
                        title="Tom e saída do PAD"
                        onClick={() => openDeskPage("saidas")}
                      >
                        {keyLabelEn(padRootPc, padMode)}
                      </button>
                    </div>
                    <div className="channel-fader-row">
                      <LedMeter value={pad.mute ? 0 : 0.35} label="Nível do PAD" />
                      <VerticalFader
                        value={pad.volume}
                        onChange={(volume) =>
                          setPad((old) => ({ ...old, volume }))
                        }
                        label="Volume do PAD"
                      />
                    </div>
                    <div className="scribble channel-name-below">
                      <span className="channel-number">🎹</span>
                      <span className="scribble-name scribble-static">PAD</span>
                    </div>
                  </article>
                )}

              </div>
            )}
            {colorPickerTrackId &&
              (() => {
                const pickerTrack = tracks.find(
                  (t) => t.id === colorPickerTrackId
                );
                if (!pickerTrack) return null;
                return (
                  <div
                    className="color-picker-backdrop"
                    onClick={() => setColorPickerTrackId(null)}
                  >
                    <div
                      className="color-picker"
                      role="dialog"
                      aria-label={`Cor da faixa ${pickerTrack.name}`}
                      onClick={(e) => e.stopPropagation()}
                      onKeyDown={(e) => {
                        if (e.key === "Escape") setColorPickerTrackId(null);
                      }}
                    >
                      <div className="color-picker-head">
                        <strong>Cor da faixa</strong>
                        <span className="muted">{pickerTrack.name}</span>
                        <button
                          type="button"
                          className="btn btn-ghost btn-small"
                          onClick={() => setColorPickerTrackId(null)}
                          aria-label="Fechar o seletor de cor"
                        >
                          ✕
                        </button>
                      </div>
                      <div
                        className="color-palette"
                        role="radiogroup"
                        aria-label="Cores da faixa"
                      >
                        {TRACK_PALETTE.map((c) => {
                          const selected = pickerTrack.color === c.value;
                          return (
                            <button
                              key={c.value}
                              type="button"
                              role="radio"
                              aria-checked={selected}
                              aria-label={c.name}
                              title={c.name}
                              className={`color-palette-swatch${
                                selected ? " color-palette-selected" : ""
                              }`}
                              style={{ background: c.value }}
                              onClick={() => {
                                updateTrack(pickerTrack.id, { color: c.value });
                                saveTrackColor(pickerTrack.sourceName, c.value);
                                setColorPickerTrackId(null);
                              }}
                            >
                              {selected ? "✓" : ""}
                            </button>
                          );
                        })}
                      </div>
                      <p className="muted color-picker-note">
                        A cor fica salva neste aparelho para esta faixa e volta
                        ao reimportar um arquivo com o mesmo nome.
                      </p>
                    </div>
                  </div>
                );
              })()}
          </section>
        )}

        {activeTab === "linha-do-tempo" && (
          <section
            id="panel-linha-do-tempo"
            aria-label="Edições do projeto"
            className="panel panel-scroll"
          >
            <div className="card timeline-card">
              <div className="card-head">
                <h2>EDIÇÕES DO PROJETO</h2>
                <strong className="accent-text">
                  {formatTime(displayPosition)} / {formatTime(duration)}
                </strong>
              </div>
              <OverallWaveform
                peaks={overallPeaks}
                progress={duration > 0 ? clamp(displayPosition / duration, 0, 1) : 0}
                markers={markers}
                duration={duration}
                repeatRegions={repeatRegions}
              />
              <label className="sr-only" htmlFor="timeline">
                Posição na música
              </label>
              <input
                id="timeline"
                type="range"
                min="0"
                max={Math.max(duration, 0.01)}
                step="0.05"
                value={Math.min(displayPosition, Math.max(duration, 0.01))}
                disabled={tracks.length === 0}
                aria-valuetext={`${formatTime(displayPosition)} de ${formatTime(duration)}`}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  scrubRef.current = v;
                  setScrub(v);
                }}
                onPointerUp={() => {
                  if (scrubRef.current !== null) commitSeek(scrubRef.current);
                }}
                onKeyUp={() => {
                  if (scrubRef.current !== null) commitSeek(scrubRef.current);
                }}
                onBlur={() => {
                  if (scrubRef.current !== null) commitSeek(scrubRef.current);
                }}
              />
              <small className="muted">
                Arraste e solte para ir à posição.
                {(clickEnabled || playbackRate !== 1) && tracks.length > 0
                  ? ` Compasso ${currentMusical.bar} · tempo ${currentMusical.beat} de ${beatsPerBar}.`
                  : ""}
                {repeatRegions.length > 0
                  ? ` Áreas de repetição programadas: ${repeatAreasLabel}.`
                  : ""}
                {currentPassLabel ? ` ${currentPassLabel}.` : ""}
              </small>
              <div className="voice-guide-box">
                <label className="switch-label" htmlFor="voice-guide">
                  <input
                    id="voice-guide"
                    type="checkbox"
                    checked={voiceGuide.enabled}
                    onChange={(e) => toggleVoiceGuide(e.target.checked)}
                    aria-describedby="voice-guide-hint"
                  />
                  🔊 VOZ GUIA {voiceGuide.enabled ? "LIGADA" : "DESLIGADA"}
                </label>
                <label
                  className="switch-label voice-guide-sub"
                  htmlFor="voice-guide-announce"
                >
                  <input
                    id="voice-guide-announce"
                    type="checkbox"
                    checked={voiceGuide.announceDuringPlayback}
                    disabled={!voiceGuide.enabled}
                    onChange={(e) => {
                      lastAnnouncedSectionId.current = null;
                      setVoiceGuide((old) => ({
                        ...old,
                        announceDuringPlayback: e.target.checked,
                      }));
                    }}
                  />
                  Anunciar durante a música
                </label>
                <small className="muted" id="voice-guide-hint">
                  A voz guia não muda com o tom — é a única faixa que
                  permanece natural. O BPM só muda onde o anúncio entra.
                </small>
                {voiceGuide.enabled && (
                  <>
                    <div
                      className="voice-kind-row"
                      role="radiogroup"
                      aria-label="Tipo de voz da voz guia"
                    >
                      {(
                        [
                          ["feminina", "♀ FEMININA"],
                          ["masculina", "♂ MASCULINA"],
                          ["minha", "🎙 MINHA VOZ"],
                        ] as [VoiceKind, string][]
                      ).map(([kind, label]) => (
                        <div key={kind} className="voice-kind-option">
                        <button
                          type="button"
                          role="radio"
                          aria-checked={voiceGuide.voiceKind === kind}
                          className={`btn btn-ghost btn-small voice-kind-btn${voiceGuide.voiceKind === kind ? " voice-kind-selected" : ""}`}
                          onClick={() => {
                            setVoiceGuide((old) => ({
                              ...old,
                              voiceKind: kind,
                            }));
                            voiceUnavailableWarned.current = false;
                            if (kind === "minha") {
                              showStatus(
                                "info",
                                "Toque num bloco de anúncio na edição abaixo e grave a sua voz para cada parte."
                              );
                            } else {
                              speakGuide(
                                kind === "feminina"
                                  ? "Voz feminina. Exemplo: refrão."
                                  : "Voz masculina. Exemplo: refrão.",
                                true,
                                { kind }
                              );
                            }
                          }}
                        >
                          {label}
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-small voice-kind-listen"
                          aria-label={`Ouvir exemplo da voz ${kind === "minha" ? "gravada por você" : kind}, sem escolher e sem tocar a música`}
                          onClick={() => {
                            voiceUnavailableWarned.current = false;
                            guideSpeechFailedWarned.current = false;
                            if (kind === "minha") {
                              const keys = Object.keys(recordings);
                              const key =
                                keys.find((k) => k === "parte:refrão") ??
                                keys.find((k) => k === "parte:verso") ??
                                keys[0];
                              if (key) {
                                void playRecording(key, voiceGuide.volume);
                              } else {
                                showStatus(
                                  "info",
                                  "Você ainda não gravou a sua voz. Escolha MINHA VOZ e toque num bloco de anúncio abaixo para gravar “Refrão”, “Verso” e as outras partes."
                                );
                              }
                            } else {
                              speakGuide("Refrão. Verso.", true, { kind });
                            }
                          }}
                        >
                          ▶ Ouvir
                        </button>
                        </div>
                      ))}
                    </div>
                    {(() => {
                      const choice = pickVoiceByKind(deviceVoices, "feminina");
                      if (choice.portugueseCount === 0) {
                        return (
                          <small className="muted">
                            Este aparelho não mostrou voz em português; a voz
                            guia pode falar com a voz padrão ou não falar.
                            Grave a sua voz em MINHA VOZ se preferir.
                          </small>
                        );
                      }
                      if (!choice.distinguishable) {
                        return (
                          <small className="muted">
                            Seu aparelho tem uma voz em português
                            {choice.voice ? ` (${choice.voice.name})` : ""}:
                            feminina e masculina podem soar iguais aqui.
                          </small>
                        );
                      }
                      return null;
                    })()}
                    <small className="muted">
                      No MultiMusic Pro (em breve, pago): mais vozes e
                      importar voz para o aplicativo.
                    </small>
                  </>
                )}
                <small className="muted" id="voice-guide-hint">
                  Com a voz guia ligada, tocar numa parte (verso, refrão,
                  ponte…) faz a voz do aparelho dizer o nome dela. Com
                  “anunciar durante a música”, ela avisa ao entrar em cada
                  parte nova, sem repetir nas voltas de repetição.
                </small>
              </div>
              <button
                className="btn btn-primary btn-block"
                disabled={tracks.length === 0 || detectingSections}
                onClick={() =>
                  markers.length > 0
                    ? setDetectChoiceOpen((v) => !v)
                    : void detectSectionsAutomatically()
                }
                aria-label="Detectar seções da música automaticamente"
              >
                {detectingSections
                  ? "ANALISANDO AS FAIXAS…"
                  : "✨ DETECTAR SEÇÕES AUTOMATICAMENTE"}
              </button>
              <small className="muted">
                Sugere intro/verso/refrão/ponte/final pela energia das faixas. É uma
                estimativa editável — confira os marcadores.
              </small>
              {detectChoiceOpen && (
                <div className="chip-row" role="group" aria-label="Detectar de novo: o que substituir">
                  <button type="button" className="btn btn-primary btn-small"
                    onClick={() => void detectSectionsAutomatically("keep-manual")}>
                    Substituir só as automáticas (manter manuais)
                  </button>
                  <button type="button" className="btn btn-ghost btn-small"
                    onClick={() => void detectSectionsAutomatically("replace-all")}>
                    Substituir tudo
                  </button>
                  <button type="button" className="btn btn-ghost btn-small"
                    onClick={() => setDetectChoiceOpen(false)}>
                    Cancelar
                  </button>
                </div>
              )}
              <div className="manual-section-form">
                <strong>Parte manual</strong>
                <span className="muted">Ex.: Refrão de 1:30 até 2:00</span>
                <div className="manual-section-fields">
                  <label>
                    Nome
                    <input
                      className="text-input"
                      value={manualName}
                      maxLength={40}
                      list="manual-section-names"
                      onChange={(e) => setManualName(e.target.value)}
                      aria-label="Nome da parte manual"
                    />
                    <datalist id="manual-section-names">
                      {["Intro", "Verso", "Pré-refrão", "Refrão", "Ponte", "Final"].map((n) => (
                        <option key={n} value={n} />
                      ))}
                    </datalist>
                  </label>
                  <label>
                    Início
                    <input
                      className="text-input"
                      value={manualStart}
                      placeholder="1:30"
                      inputMode="decimal"
                      onChange={(e) => setManualStart(e.target.value)}
                      aria-label="Início da parte manual, minutos e segundos"
                    />
                  </label>
                  <label>
                    Fim
                    <input
                      className="text-input"
                      value={manualEnd}
                      placeholder="2:00"
                      inputMode="decimal"
                      onChange={(e) => setManualEnd(e.target.value)}
                      aria-label="Fim da parte manual, minutos e segundos"
                    />
                  </label>
                </div>
                <div className="chip-row">
                  <button type="button" className="btn btn-ghost btn-small" disabled={tracks.length === 0}
                    onClick={() => setManualStart(formatTime(displayPosition))}>
                    Início = posição atual ({formatTime(displayPosition)})
                  </button>
                  <button type="button" className="btn btn-ghost btn-small" disabled={tracks.length === 0}
                    onClick={() => setManualEnd(formatTime(displayPosition))}>
                    Fim = posição atual
                  </button>
                  <button type="button" className="btn btn-primary btn-small" disabled={tracks.length === 0}
                    onClick={createManualSection}>
                    + CRIAR PARTE MANUAL
                  </button>
                </div>
              </div>
              <div className="chip-row" aria-label="Criar marcador na posição atual">
                {["INTRO", "VERSO", "PRÉ-REFRÃO", "REFRÃO", "PONTE", "FINAL"].map((name) => (
                  <button
                    key={name}
                    className="btn btn-ghost btn-small"
                    disabled={tracks.length === 0}
                    onClick={() => addMarker(name)}
                    aria-label={`Criar marcador ${name} na posição atual`}
                  >
                    + {name}
                  </button>
                ))}
              </div>
              {markers.length === 0 ? (
                <p className="muted">Nenhum marcador ainda. Detecte as seções ou crie manualmente.</p>
              ) : (
                <div className="marker-list">
                  {markers.map((marker) => (
                    <div key={marker.id} className="marker-row">
                      <label className="sr-only" htmlFor={`marker-${marker.id}`}>
                        Nome do marcador em {formatTime(marker.time)}
                      </label>
                      <input
                        id={`marker-${marker.id}`}
                        className="text-input"
                        value={marker.name}
                        maxLength={40}
                        onChange={(e) => updateMarker(marker.id, { name: e.target.value })}
                        onBlur={(e) => {
                          if (!e.target.value.trim()) {
                            updateMarker(marker.id, { name: "Marcador" });
                            showStatus("info", "O marcador não pode ficar sem nome; renomeado para “Marcador”.");
                          }
                        }}
                      />
                      <button
                        className="btn btn-primary btn-small"
                        onClick={() => {
                          speakSectionIfGuideOn(marker.name, marker.id);
                          void playAudio(marker.time);
                        }}
                        aria-label={`Tocar a partir do marcador ${marker.name} em ${formatTime(marker.time)}`}
                      >
                        ▶ {formatTime(marker.time)}
                        {marker.end ? `–${formatTime(marker.end)}` : ""}
                      </button>
                      {marker.manual && (
                        <span className="marker-manual-edit">
                          <input
                            className="text-input marker-time-input"
                            defaultValue={formatTime(marker.time)}
                            aria-label={`Início da parte ${marker.name}`}
                            onBlur={(e) => {
                              const start = parseTimeInput(e.target.value);
                              const error = validateManualSection(marker.name, start, marker.end ?? null, duration, markers, marker.id);
                              if (error || start === null) { showStatus("error", error ?? "Tempo inválido."); e.target.value = formatTime(marker.time); return; }
                              updateMarker(marker.id, { time: start });
                            }}
                          />
                          <input
                            className="text-input marker-time-input"
                            defaultValue={marker.end ? formatTime(marker.end) : ""}
                            aria-label={`Fim da parte ${marker.name}`}
                            onBlur={(e) => {
                              const end = parseTimeInput(e.target.value);
                              const error = validateManualSection(marker.name, marker.time, end, duration, markers, marker.id);
                              if (error || end === null) { showStatus("error", error ?? "Tempo inválido."); e.target.value = marker.end ? formatTime(marker.end) : ""; return; }
                              updateMarker(marker.id, { end });
                            }}
                          />
                        </span>
                      )}
                      <button
                        className="btn btn-ghost btn-small"
                        onClick={() => {
                          if (!voiceGuide.enabled) {
                            showStatus(
                              "info",
                              "Ligue a VOZ GUIA acima para ouvir o nome das partes."
                            );
                            return;
                          }
                          speakGuide(marker.name);
                        }}
                        aria-label={`Ouvir o nome da parte ${marker.name}`}
                        title="Ouvir o nome da parte"
                      >
                        🔊
                      </button>
                      <button
                        className="btn btn-danger btn-small"
                        onClick={() => {
                          setMarkers((old) => old.filter((m) => m.id !== marker.id));
                          showStatus("info", `Marcador “${marker.name}” excluído.`);
                        }}
                        aria-label={`Excluir marcador ${marker.name}`}
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="card edit-card">
              <div className="card-head">
                <h2>EDIÇÃO DAS FAIXAS</h2>
                <button
                  className="btn btn-ghost btn-small"
                  disabled={editUndoStack.length === 0}
                  onClick={undoEdit}
                >
                  ↩ DESFAZER
                </button>
              </div>
              <p className="muted">
                Arraste o bloco para movimentar a faixa, arraste as bordas
                para cortar o início/fim (o áudio não é apagado: arraste de
                volta para expandir) e use ⧉ para duplicar. A edição vale no
                play, nas repetições, no BPM/tom e na exportação, e fica
                lembrada neste aparelho pelo nome do arquivo.
              </p>
              {tracks.length > 0 && (() => {
                const pageTrack =
                  tracks.find((t) => t.id === editPageTrackId) ?? tracks[0];
                const pageIndex = tracks.findIndex((t) => t.id === pageTrack.id);
                const pagePrincipal = pageIndex === 0;
                const pageClip = clipOf(pageTrack);
                const pageSpan = clipSpan(pageClip);
                const pageOtherEnd = Math.max(
                  0,
                  ...tracks
                    .filter((t) => t.id !== pageTrack.id)
                    .map((t) => clipSpan(clipOf(t)).end)
                );
                const pageApplyAndSave = (next: ClipEdit) => {
                  pushEditUndo();
                  applyClipEdit(pageTrack, next);
                  saveTrackEdit(pageTrack.sourceName, next, pageTrack.duration);
                  if (playingRef.current) restartAfterEdit.current = true;
                };
                const modes: {
                  id: "move" | "cut" | "stretch" | "fade";
                  label: string;
                }[] = [
                  { id: "move", label: "↔ Mover" },
                  { id: "cut", label: "✂ Cortar" },
                  { id: "stretch", label: "⇔ Esticar" },
                  { id: "fade", label: "◐ Fade" },
                ];
                return (
                  <div className="edit-page-panel">
                    <strong>Editar faixa aqui mesmo</strong>
                    <div
                      className="edit-page-tracks"
                      role="radiogroup"
                      aria-label="Faixa para editar"
                    >
                      {tracks.map((track, index) => (
                        <button
                          key={track.id}
                          type="button"
                          role="radio"
                          aria-checked={track.id === pageTrack.id}
                          aria-label={`Editar faixa ${index + 1}: ${track.name}`}
                          className={`edit-page-track${track.id === pageTrack.id ? " pad-key-on" : ""}`}
                          style={{ borderColor: track.color }}
                          onClick={() => setEditPageTrackId(track.id)}
                        >
                          {index + 1} · {track.name}
                        </button>
                      ))}
                    </div>
                    <span className="muted" aria-live="polite">
                      {pageIndex + 1} · {pageTrack.name}
                      {pagePrincipal ? " (principal, fixa para mover)" : ""} ·
                      começa {formatTime(pageSpan.start)} · bloco{" "}
                      {formatTime(pageSpan.length)}
                      {pageClip.stretch !== 1
                        ? ` · ${Math.round(pageClip.stretch * 100)}%`
                        : ""}
                      {(pageClip.repeatUntil ?? 0) > 0
                        ? ` · ↻ até ${formatTime(pageSpan.end)}`
                        : ""}
                    </span>
                    <div className="edit-page-actions" role="group" aria-label={`Edições da faixa ${pageTrack.name}`}>
                      {modes.map((mode) => (
                        <button
                          key={mode.id}
                          type="button"
                          aria-pressed={editPageMode === mode.id}
                          disabled={pageTrack.loading}
                          className={`btn btn-ghost${editPageMode === mode.id ? " pad-key-on" : ""}`}
                          onClick={() =>
                            setEditPageMode((old) =>
                              old === mode.id ? null : mode.id
                            )
                          }
                        >
                          {mode.label}
                        </button>
                      ))}
                      <button
                        type="button"
                        className="btn btn-ghost"
                        disabled={pageTrack.loading}
                        aria-label={`Dividir ${pageTrack.name} na posição atual (${formatTime(displayPosition)})`}
                        onClick={() => splitTrack(pageTrack)}
                      >
                        ✂ Dividir
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost"
                        disabled={pageTrack.loading}
                        onClick={() => duplicateTrack(pageTrack)}
                      >
                        ⧉ Duplicar
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost"
                        disabled={pageTrack.loading}
                        onClick={() => resetClip(pageTrack)}
                      >
                        ↺ Original
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger"
                        onClick={() => removeTrack(pageTrack)}
                      >
                        🗑 Excluir
                      </button>
                    </div>
                    {editPageMode === "move" && (
                      <div className="edit-page-controls">
                        {pagePrincipal ? (
                          <span className="muted">
                            A faixa 1 é a principal e fica fixa; as outras
                            se movimentam em relação a ela.
                          </span>
                        ) : (
                          <>
                            <button type="button" className="btn btn-ghost" aria-label="Mover a faixa 0,1 segundo para trás" onClick={() => fineEditTrack(pageTrack, pagePrincipal, "move", -0.1)}>◀ 0,1s</button>
                            <button type="button" className="btn btn-ghost" aria-label="Mover a faixa 1 segundo para trás" onClick={() => fineEditTrack(pageTrack, pagePrincipal, "move", -1)}>◀ 1s</button>
                            <button type="button" className="btn btn-ghost" aria-label="Mover a faixa 1 segundo para frente" onClick={() => fineEditTrack(pageTrack, pagePrincipal, "move", 1)}>1s ▶</button>
                            <button type="button" className="btn btn-ghost" aria-label="Mover a faixa 0,1 segundo para frente" onClick={() => fineEditTrack(pageTrack, pagePrincipal, "move", 0.1)}>0,1s ▶</button>
                            <span className="muted">ou arraste o bloco abaixo</span>
                          </>
                        )}
                      </div>
                    )}
                    {editPageMode === "cut" && (
                      <div className="edit-page-controls">
                        <span>início</span>
                        <button type="button" className="btn btn-ghost" aria-label="Cortar o início 0,1 segundo para trás" onClick={() => fineEditTrack(pageTrack, pagePrincipal, "cut-start", -0.1)}>◀</button>
                        <button type="button" className="btn btn-ghost" aria-label="Cortar o início 0,1 segundo para frente" onClick={() => fineEditTrack(pageTrack, pagePrincipal, "cut-start", 0.1)}>▶</button>
                        <span>fim</span>
                        <button type="button" className="btn btn-ghost" aria-label="Cortar o fim 0,1 segundo para trás" onClick={() => fineEditTrack(pageTrack, pagePrincipal, "cut-end", -0.1)}>◀</button>
                        <button type="button" className="btn btn-ghost" aria-label="Cortar o fim 0,1 segundo para frente" onClick={() => fineEditTrack(pageTrack, pagePrincipal, "cut-end", 0.1)}>▶</button>
                        <span className="muted">corte {formatTime(pageClip.trimStart)}–{formatTime(pageClip.trimEnd)} do arquivo, sem apagar o áudio</span>
                      </div>
                    )}
                    {editPageMode === "stretch" && (
                      <div className="edit-page-controls">
                        <button
                          type="button"
                          className="btn btn-ghost"
                          data-action="edit-page-stretch-to-end"
                          disabled={pageOtherEnd <= 0}
                          onClick={() => {
                            const result = stretchToProjectEnd(
                              pageClip,
                              pageOtherEnd,
                              pageTrack.duration
                            );
                            pageApplyAndSave(result.edit);
                            showStatus(
                              "success",
                              result.looped
                                ? `“${pageTrack.name}” repetindo até o final (${formatTime(pageOtherEnd)}), espaçamento original.`
                                : `“${pageTrack.name}” esticada até o final (${Math.round(result.edit.stretch * 100)}%), sem mudar o tom.`
                            );
                          }}
                        >
                          até o final
                        </button>
                        <button type="button" className="btn btn-ghost" aria-label="Encolher a faixa um pouco" onClick={() => pageApplyAndSave(stretchClipToLength(pageClip, pageSpan.length / 1.05, pageTrack.duration))}>−</button>
                        <span>{Math.round(pageClip.stretch * 100)}%</span>
                        <button type="button" className="btn btn-ghost" aria-label="Esticar a faixa um pouco" onClick={() => pageApplyAndSave(stretchClipToLength(pageClip, pageSpan.length * 1.05, pageTrack.duration))}>+</button>
                        <button type="button" className="btn btn-ghost" onClick={() => pageApplyAndSave(normalizeClipEdit({ ...pageClip, stretch: 1, repeatUntil: 0 }, pageTrack.duration))}>100%</button>
                      </div>
                    )}
                    {editPageMode === "fade" && (
                      <div className="edit-page-controls edit-page-fade">
                        <label>
                          fade in {pageClip.fadeIn.toFixed(1).replace(".", ",")}s
                          <input
                            type="range"
                            min={0}
                            max={Math.min(MAX_FADE_SECONDS, Math.max(0.1, pageSpan.length))}
                            step={0.1}
                            value={pageClip.fadeIn}
                            aria-label={`Fade-in de ${pageTrack.name} em segundos`}
                            onChange={(e) =>
                              applyClipEdit(
                                pageTrack,
                                normalizeClipEdit(
                                  { ...pageClip, fadeIn: Number(e.target.value) },
                                  pageTrack.duration
                                )
                              )
                            }
                            onPointerUp={() => commitClipEdit(tracksRefEarly.current.find((t) => t.id === pageTrack.id) ?? pageTrack)}
                            onKeyUp={() => commitClipEdit(tracksRefEarly.current.find((t) => t.id === pageTrack.id) ?? pageTrack)}
                          />
                        </label>
                        <label>
                          fade out {pageClip.fadeOut.toFixed(1).replace(".", ",")}s
                          <input
                            type="range"
                            min={0}
                            max={Math.min(MAX_FADE_SECONDS, Math.max(0.1, pageSpan.length))}
                            step={0.1}
                            value={pageClip.fadeOut}
                            aria-label={`Fade-out de ${pageTrack.name} em segundos`}
                            onChange={(e) =>
                              applyClipEdit(
                                pageTrack,
                                normalizeClipEdit(
                                  { ...pageClip, fadeOut: Number(e.target.value) },
                                  pageTrack.duration
                                )
                              )
                            }
                            onPointerUp={() => commitClipEdit(tracksRefEarly.current.find((t) => t.id === pageTrack.id) ?? pageTrack)}
                            onKeyUp={() => commitClipEdit(tracksRefEarly.current.find((t) => t.id === pageTrack.id) ?? pageTrack)}
                          />
                        </label>
                      </div>
                    )}
                    <small className="muted">
                      Dividir corta na posição atual ({formatTime(displayPosition)}).
                      Tudo vale no play, repetições, BPM/tom e exportação,
                      igual à mesa.
                    </small>
                  </div>
                );
              })()}
              {tracks.length === 0 ? (
                <p className="muted">
                  Importe faixas para editar os blocos aqui.
                </p>
              ) : (
                <div className="edit-lanes">
                  {voiceGuide.enabled && (
                    <div className="edit-lane-row">
                      <div className="edit-lane-head">
                        <span
                          className="edit-lane-dot"
                          style={{ background: voiceGuide.color }}
                          aria-hidden="true"
                        />
                        <strong>VOZ GUIA</strong>
                        <span className="muted">
                          anúncios das partes · toque num bloco para editar
                        </span>
                      </div>
                      <div
                        className="edit-lane"
                        aria-label="Pista da voz guia com os anúncios das partes"
                      >
                        {announcements.map((ann) => {
                          const left =
                            duration > 0 ? (ann.time / duration) * 100 : 0;
                          const selected = selectedAnnouncementId === ann.id;
                          return (
                            <button
                              key={ann.id}
                              type="button"
                              className={`announcement-block${selected ? " announcement-selected" : ""}${ann.deleted ? " announcement-deleted" : ""}`}
                              style={{
                                left: `${Math.min(96, left)}%`,
                                background: voiceGuide.color,
                              }}
                              aria-label={`Anúncio ${ann.text} em ${formatTime(ann.time)}${ann.deleted ? ", apagado" : ""}. Arraste para movimentar, toque para editar.`}
                              onClick={() => setSelectedAnnouncementId(ann.id)}
                              onPointerDown={(e) => {
                                const startTime = ann.time;
                                let moved = false;
                                startLaneDrag(
                                  e,
                                  (delta) => {
                                    if (Math.abs(delta) > 0.05) moved = true;
                                    const time = Math.max(
                                      0,
                                      Math.min(duration, startTime + delta)
                                    );
                                    if (ann.markerId) {
                                      const marker = markers.find(
                                        (m) => m.id === ann.markerId
                                      );
                                      if (!marker) return;
                                      setAnnouncementOverrides((old) => ({
                                        ...old,
                                        [ann.markerId!]: {
                                          ...old[ann.markerId!],
                                          delta: time - marker.time,
                                        },
                                      }));
                                    } else {
                                      setCustomAnnouncements((old) =>
                                        old.map((c) =>
                                          c.id === ann.id ? { ...c, time } : c
                                        )
                                      );
                                    }
                                  },
                                  () => {
                                    if (moved) {
                                      setSelectedAnnouncementId(ann.id);
                                      showStatus(
                                        "info",
                                        `Anúncio “${ann.text}” movido.`
                                      );
                                    }
                                  }
                                );
                              }}
                            >
                              🔊 {ann.text}
                            </button>
                          );
                        })}
                        <span
                          className="edit-playhead"
                          style={{
                            left: `${duration > 0 ? (displayPosition / duration) * 100 : 0}%`,
                          }}
                          aria-hidden="true"
                        />
                      </div>
                      {(() => {
                        const ann = announcements.find(
                          (a) => a.id === selectedAnnouncementId
                        );
                        if (!ann) return null;
                        return (
                          <div className="announcement-editor">
                            <label
                              className="sr-only"
                              htmlFor="announcement-text"
                            >
                              Texto falado do anúncio
                            </label>
                            <input
                              id="announcement-text"
                              className="text-input"
                              value={ann.text}
                              maxLength={60}
                              onChange={(e) => {
                                const text = e.target.value;
                                if (ann.markerId) {
                                  setAnnouncementOverrides((old) => ({
                                    ...old,
                                    [ann.markerId!]: {
                                      ...old[ann.markerId!],
                                      text,
                                    },
                                  }));
                                } else {
                                  setCustomAnnouncements((old) =>
                                    old.map((c) =>
                                      c.id === ann.id ? { ...c, text } : c
                                    )
                                  );
                                }
                              }}
                            />
                            <span className="muted">
                              em {formatTime(ann.time)}
                            </span>
                            <button
                              className="btn btn-ghost btn-small"
                              onClick={() => speakGuide(ann.text, true, { announcement: ann })}
                            >
                              ▶ OUVIR
                            </button>
                            {voiceGuide.voiceKind === "minha" &&
                              (recordingForId === ann.id ? (
                                <button
                                  className="btn btn-danger btn-small"
                                  onClick={stopRecording}
                                >
                                  ■ PARAR GRAVAÇÃO
                                </button>
                              ) : (
                                <>
                                  <button
                                    className="btn btn-primary btn-small"
                                    onClick={() => void startRecording(ann)}
                                  >
                                    🎙{" "}
                                    {recordings[recordingKeyFor(ann)]
                                      ? "REGRAVAR"
                                      : "GRAVAR MINHA VOZ"}
                                  </button>
                                  {recordings[recordingKeyFor(ann)] && (
                                    <button
                                      className="btn btn-danger btn-small"
                                      onClick={() => eraseRecording(ann)}
                                    >
                                      APAGAR GRAVAÇÃO
                                    </button>
                                  )}
                                </>
                              ))}
                            <button
                              className="btn btn-ghost btn-small"
                              onClick={() => {
                                const copy: CustomAnnouncement = {
                                  id: newId(),
                                  text: ann.text,
                                  time: Math.min(duration, ann.time + 2),
                                };
                                setCustomAnnouncements((old) => [
                                  ...old,
                                  copy,
                                ]);
                                setSelectedAnnouncementId(copy.id);
                                showStatus(
                                  "info",
                                  "Anúncio duplicado; arraste a cópia para a posição."
                                );
                              }}
                            >
                              ⧉ DUPLICAR
                            </button>
                            {ann.markerId ? (
                              ann.deleted ? (
                                <button
                                  className="btn btn-ghost btn-small"
                                  onClick={() =>
                                    setAnnouncementOverrides((old) => ({
                                      ...old,
                                      [ann.markerId!]: {
                                        ...old[ann.markerId!],
                                        deleted: false,
                                      },
                                    }))
                                  }
                                >
                                  RESTAURAR
                                </button>
                              ) : (
                                <button
                                  className="btn btn-danger btn-small"
                                  onClick={() =>
                                    setAnnouncementOverrides((old) => ({
                                      ...old,
                                      [ann.markerId!]: {
                                        ...old[ann.markerId!],
                                        deleted: true,
                                      },
                                    }))
                                  }
                                >
                                  APAGAR
                                </button>
                              )
                            ) : (
                              <button
                                className="btn btn-danger btn-small"
                                onClick={() => {
                                  setCustomAnnouncements((old) =>
                                    old.filter((c) => c.id !== ann.id)
                                  );
                                  setSelectedAnnouncementId(null);
                                }}
                              >
                                APAGAR
                              </button>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                  )}
                  {tracks.map((track) => {
                    const clip = clipOf(track);
                    const span = clipSpan(clip);
                    const left = duration > 0 ? (span.start / duration) * 100 : 0;
                    const width =
                      duration > 0 ? (span.length / duration) * 100 : 0;
                    const edited = isClipEdited(clip, track.duration);
                    const peakStart =
                      track.duration > 0
                        ? Math.floor(
                            (clip.trimStart / track.duration) *
                              track.peaks.length
                          )
                        : 0;
                    const peakEnd =
                      track.duration > 0
                        ? Math.ceil(
                            (clip.trimEnd / track.duration) *
                              track.peaks.length
                          )
                        : 0;
                    const lanePeaks = track.peaks.slice(peakStart, peakEnd);
                    return (
                      <div className="edit-lane-row" key={track.id}>
                        <div className="edit-lane-head">
                          <span
                            className="edit-lane-dot"
                            style={{ background: track.color }}
                            aria-hidden="true"
                          />
                          <strong>{track.name}</strong>
                          <span className="muted">
                            {track.loading
                              ? "carregando…"
                              : `começa ${formatTime(span.start)} · bloco ${formatTime(span.length)}${edited ? ` · corte ${formatTime(clip.trimStart)}–${formatTime(clip.trimEnd)} do arquivo` : ""}`}
                          </span>
                          <span className="edit-lane-actions">
                            <button
                              className="btn btn-ghost btn-small"
                              disabled={track.loading}
                              onClick={() => duplicateTrack(track)}
                              aria-label={`Duplicar faixa ${track.name}`}
                              title="Duplicar faixa (com o mesmo corte)"
                            >
                              ⧉
                            </button>
                            {edited && (
                              <button
                                className="btn btn-ghost btn-small"
                                onClick={() => resetClip(track)}
                                aria-label={`Voltar bloco de ${track.name} ao original`}
                                title="Voltar ao original"
                              >
                                ↺
                              </button>
                            )}
                          </span>
                        </div>
                        <div
                          className="edit-lane"
                          aria-label={`Pista de edição da faixa ${track.name}`}
                        >
                          {!track.loading && (
                            <div
                              className="clip-block"
                              role="slider"
                              tabIndex={0}
                              aria-label={`Bloco da faixa ${track.name}, começa em ${formatTime(span.start)}, dura ${formatTime(span.length)}. Setas movimentam, Shift mais setas corta o início, Alt mais setas corta o fim.`}
                              aria-valuemin={0}
                              aria-valuemax={Math.round(duration)}
                              aria-valuenow={Math.round(span.start)}
                              aria-valuetext={`começa em ${formatTime(span.start)}`}
                              style={{
                                left: `${left}%`,
                                width: `${Math.max(2, width)}%`,
                                borderColor: track.color,
                              }}
                              onPointerDown={(e) => {
                                const startClip = clipOf(track);
                                pushEditUndo();
                                startLaneDrag(
                                  e,
                                  (delta) =>
                                    applyClipEdit(
                                      track,
                                      moveClip(startClip, delta)
                                    ),
                                  () =>
                                    commitClipEdit(
                                      tracksRefEarly.current.find(
                                        (t) => t.id === track.id
                                      ) ?? track
                                    )
                                );
                              }}
                              onKeyDown={(e) => {
                                const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
                                if (!step) return;
                                e.preventDefault();
                                pushEditUndo();
                                const next = e.shiftKey
                                  ? trimClipStart(clip, step, track.duration)
                                  : e.altKey
                                    ? trimClipEnd(clip, step, track.duration)
                                    : moveClip(clip, step);
                                applyClipEdit(track, next);
                                saveTrackEdit(
                                  track.sourceName,
                                  next,
                                  track.duration
                                );
                                if (playingRef.current) {
                                  restartAfterEdit.current = true;
                                }
                              }}
                            >
                              <span
                                className="clip-handle clip-handle-left"
                                role="button"
                                aria-label={`Cortar o início de ${track.name}`}
                                title="Arraste para cortar o início"
                                onPointerDown={(e) => {
                                  const startClip = clipOf(track);
                                  pushEditUndo();
                                  startLaneDrag(
                                    e,
                                    (delta) =>
                                      applyClipEdit(
                                        track,
                                        trimClipStart(
                                          startClip,
                                          delta,
                                          track.duration
                                        )
                                      ),
                                    () =>
                                      commitClipEdit(
                                        tracksRefEarly.current.find(
                                          (t) => t.id === track.id
                                        ) ?? track
                                      )
                                  );
                                }}
                              />
                              <span className="clip-peaks" aria-hidden="true">
                                {lanePeaks.map((peak, i) => (
                                  <span
                                    key={i}
                                    style={{
                                      height: `${Math.max(10, Math.round(Math.sqrt(peak) * 100))}%`,
                                      background: track.color,
                                    }}
                                  />
                                ))}
                              </span>
                              <span
                                className="clip-handle clip-handle-right"
                                role="button"
                                aria-label={`Cortar o fim de ${track.name}`}
                                title="Arraste para cortar o fim"
                                onPointerDown={(e) => {
                                  const startClip = clipOf(track);
                                  pushEditUndo();
                                  startLaneDrag(
                                    e,
                                    (delta) =>
                                      applyClipEdit(
                                        track,
                                        trimClipEnd(
                                          startClip,
                                          delta,
                                          track.duration
                                        )
                                      ),
                                    () =>
                                      commitClipEdit(
                                        tracksRefEarly.current.find(
                                          (t) => t.id === track.id
                                        ) ?? track
                                      )
                                  );
                                }}
                              />
                            </div>
                          )}
                          <span
                            className="edit-playhead"
                            style={{
                              left: `${duration > 0 ? (displayPosition / duration) * 100 : 0}%`,
                            }}
                            aria-hidden="true"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="card repeat-plan-card">
              <div className="card-head">
                <h2>PLANO DE REPETIÇÕES</h2>
                <label className="switch-label" htmlFor="repeat-enabled">
                  <input
                    id="repeat-enabled"
                    type="checkbox"
                    checked={repeatEnabled}
                    onChange={(e) => setRepeatEnabled(e.target.checked)}
                  />
                  ATIVAR
                </label>
              </div>
              <p className="muted repeat-plan-intro">
                Programe várias repetições na mesma música — ex.: repetir o
                VERSO e depois o REFRÃO. Cada bloco tem sua área (seção ou
                A/B manual), quantas vezes toca (1x a {MAX_REPEAT_PASSES}x) e
                quais faixas tocam em cada passagem. A música toca normal,
                repete cada bloco ao chegar nele e segue. Máximo de{" "}
                {MAX_REPEAT_BLOCKS} blocos ({repeatBlocks.length} de{" "}
                {MAX_REPEAT_BLOCKS}).
              </p>

              <div className="repeat-blocks">
                {resolvedBlocks.map((r, blockListIndex) => {
                  const block = r.block;
                  const expanded = expandedBlockId === block.id;
                  const orderIndex = orderedBlocks.findIndex(
                    (b) => b.id === block.id
                  );
                  const label =
                    block.areaMode === "section" && block.sectionName
                      ? block.sectionName
                      : "A/B manual";
                  const countLabel =
                    block.totalPasses === "infinite"
                      ? "infinito ∞"
                      : `${block.totalPasses}x`;
                  const patternLength =
                    r.totalPasses === Infinity
                      ? clampPassCount(block.patternLength)
                      : r.totalPasses;
                  const isLastByPosition =
                    orderIndex === -1 ||
                    orderIndex === orderedBlocks.length - 1;
                  return (
                    <div
                      key={block.id}
                      className={`repeat-block${expanded ? " repeat-block-open" : ""}${
                        currentPass && playing && currentPass.blockId === block.id
                          ? " repeat-block-current"
                          : ""
                      }`}
                    >
                      <div className="repeat-block-head">
                        <button
                          type="button"
                          className="repeat-block-summary"
                          aria-expanded={expanded}
                          aria-label={`${expanded ? "Fechar" : "Abrir"} bloco ${label} ${countLabel}`}
                          onClick={() =>
                            setExpandedBlockId(expanded ? null : block.id)
                          }
                        >
                          <strong>
                            {orderIndex >= 0 ? orderIndex + 1 : blockListIndex + 1}{" "}
                            · {label} · {countLabel}
                          </strong>
                          <span className="muted">
                            {r.region
                              ? `${formatTime(r.region.start)}–${formatTime(r.region.end)}`
                              : "área não definida"}
                            {orderIndex >= 0 &&
                            orderIndex < orderedBlocks.length - 1
                              ? " · depois continua"
                              : ""}
                          </span>
                          <span aria-hidden="true">{expanded ? "▾" : "▸"}</span>
                        </button>
                        <span className="repeat-block-actions">
                          <button
                            type="button"
                            className="btn btn-ghost btn-small"
                            disabled={
                              !repeatEnabled ||
                              repeatBlocks.length >= MAX_REPEAT_BLOCKS
                            }
                            aria-label={`Duplicar bloco ${label}`}
                            onClick={() => {
                              const unused = sortedMarkers.find(
                                (m) =>
                                  !repeatBlocks.some(
                                    (b) =>
                                      b.areaMode === "section" &&
                                      b.sectionName?.trim().toLowerCase() ===
                                        m.name.trim().toLowerCase()
                                  )
                              );
                              const region = unused
                                ? sectionRegion(markers, { id: unused.id }, duration)
                                : null;
                              const copy: RepeatBlockState = {
                                ...block,
                                id: newId(),
                                passes: block.passes.map((sel) =>
                                  sel === null ? null : [...sel]
                                ),
                                ...(unused
                                  ? {
                                      areaMode: "section" as const,
                                      linkedId: unused.id,
                                      sectionName: unused.name,
                                      sectionStart: region?.start ?? unused.time,
                                      sectionEnd: region?.end ?? null,
                                    }
                                  : {}),
                              };
                              setRepeatBlocks((old) => [...old, copy]);
                              setExpandedBlockId(copy.id);
                              showStatus(
                                "info",
                                unused
                                  ? `Bloco duplicado para a seção “${unused.name}”. Ajuste as passagens se quiser.`
                                  : "Bloco duplicado com a mesma área: escolha outra seção ou ajuste o A/B para não sobrepor."
                              );
                            }}
                          >
                            DUPLICAR
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger btn-small"
                            disabled={!repeatEnabled || repeatBlocks.length <= 1}
                            aria-label={`Remover bloco ${label}`}
                            onClick={() => {
                              setRepeatBlocks((old) =>
                                old.filter((b) => b.id !== block.id)
                              );
                              if (expandedBlockId === block.id)
                                setExpandedBlockId(null);
                              showStatus("info", `Bloco “${label}” removido da programação.`);
                            }}
                          >
                            ✕
                          </button>
                        </span>
                      </div>

                      {expanded && (
                        <div className="repeat-block-body">
                          <div
                            className="repeat-area-mode"
                            role="group"
                            aria-label={`Área do bloco ${label}`}
                          >
                            <button
                              type="button"
                              className={`btn btn-small${block.areaMode === "section" ? " btn-primary" : " btn-ghost"}`}
                              aria-pressed={block.areaMode === "section"}
                              disabled={!repeatEnabled}
                              onClick={() =>
                                updateRepeatBlock(block.id, { areaMode: "section" })
                              }
                            >
                              ÁREA: SEÇÃO
                            </button>
                            <button
                              type="button"
                              className={`btn btn-small${block.areaMode === "manual" ? " btn-primary" : " btn-ghost"}`}
                              aria-pressed={block.areaMode === "manual"}
                              disabled={!repeatEnabled}
                              onClick={() =>
                                updateRepeatBlock(block.id, { areaMode: "manual" })
                              }
                            >
                              ÁREA: A/B MANUAL
                            </button>
                          </div>

                          {block.areaMode === "section" ? (
                            <div className="repeat-section-box">
                              <label htmlFor={`repeat-section-${block.id}`}>
                                Seção vinculada
                              </label>
                              <select
                                id={`repeat-section-${block.id}`}
                                className="text-input"
                                disabled={!repeatEnabled || sortedMarkers.length === 0}
                                value={block.linkedId ?? ""}
                                onChange={(e) => {
                                  const marker = sortedMarkers.find(
                                    (m) => m.id === e.target.value
                                  );
                                  if (!marker) return;
                                  const region = sectionRegion(
                                    markers,
                                    { id: marker.id },
                                    duration
                                  );
                                  updateRepeatBlock(block.id, {
                                    linkedId: marker.id,
                                    sectionName: marker.name,
                                    sectionStart: region?.start ?? marker.time,
                                    sectionEnd: region?.end ?? null,
                                  });
                                }}
                              >
                                <option value="" disabled>
                                  {sortedMarkers.length === 0
                                    ? "Nenhuma seção ainda"
                                    : "Escolha a seção…"}
                                </option>
                                {sortedMarkers.map((marker, i) => {
                                  const region = sectionRegion(
                                    markers,
                                    { id: marker.id },
                                    duration
                                  );
                                  return (
                                    <option key={marker.id} value={marker.id}>
                                      {marker.name} · {formatTime(marker.time)}
                                      {region ? `–${formatTime(region.end)}` : ""}
                                      {i === sortedMarkers.length - 1
                                        ? " (até o fim)"
                                        : ""}
                                    </option>
                                  );
                                })}
                              </select>
                              {sortedMarkers.length === 0 ? (
                                <small className="muted">
                                  Detecte as seções automaticamente ou crie
                                  marcadores acima para vincular a repetição a
                                  uma área.
                                  {block.sectionName
                                    ? ` Este bloco espera a seção “${block.sectionName}” e religa sozinho quando ela existir.`
                                    : ""}
                                </small>
                              ) : block.sectionName && r.region ? (
                                <p className="repeat-linked-area" role="status">
                                  Área vinculada:{" "}
                                  <strong>{block.sectionName}</strong> ·{" "}
                                  {formatTime(r.region.start)}–
                                  {formatTime(r.region.end)} (
                                  {formatTime(r.region.end - r.region.start)})
                                  {r.live
                                    ? " — do início da seção até a próxima seção/fim."
                                    : " — tempos salvos; a seção ainda não existe nesta sessão."}
                                </p>
                              ) : (
                                <small className="muted">
                                  Escolha a seção que vai repetir.
                                </small>
                              )}
                            </div>
                          ) : (
                            <div className="form-grid">
                              <div>
                                <label htmlFor={`repeat-start-${block.id}`}>
                                  Início A (segundos)
                                  {r.manualStart !== null
                                    ? ` — ${formatTime(r.manualStart)}`
                                    : ""}
                                </label>
                                <input
                                  id={`repeat-start-${block.id}`}
                                  className="text-input"
                                  type="text"
                                  inputMode="decimal"
                                  value={block.manualStart}
                                  disabled={!repeatEnabled}
                                  onChange={(e) =>
                                    updateRepeatBlock(block.id, {
                                      manualStart: e.target.value,
                                    })
                                  }
                                />
                                <button
                                  className="btn btn-ghost btn-small btn-block"
                                  disabled={!repeatEnabled}
                                  onClick={() =>
                                    updateRepeatBlock(block.id, {
                                      manualStart: position.toFixed(1),
                                    })
                                  }
                                >
                                  A NA POSIÇÃO ATUAL
                                </button>
                              </div>
                              <div>
                                <label htmlFor={`repeat-end-${block.id}`}>
                                  Final B (segundos)
                                  {r.manualEnd !== null
                                    ? ` — ${formatTime(r.manualEnd)}`
                                    : ""}
                                </label>
                                <input
                                  id={`repeat-end-${block.id}`}
                                  className="text-input"
                                  type="text"
                                  inputMode="decimal"
                                  value={block.manualEnd}
                                  disabled={!repeatEnabled}
                                  onChange={(e) =>
                                    updateRepeatBlock(block.id, {
                                      manualEnd: e.target.value,
                                    })
                                  }
                                />
                                <button
                                  className="btn btn-ghost btn-small btn-block"
                                  disabled={!repeatEnabled}
                                  onClick={() =>
                                    updateRepeatBlock(block.id, {
                                      manualEnd: position.toFixed(1),
                                    })
                                  }
                                >
                                  B NA POSIÇÃO ATUAL
                                </button>
                              </div>
                            </div>
                          )}

                          <div className="form-grid">
                            <div>
                              <label htmlFor={`repeat-count-${block.id}`}>
                                Quantas vezes a área toca (máx.{" "}
                                {MAX_REPEAT_PASSES}x)
                              </label>
                              <select
                                id={`repeat-count-${block.id}`}
                                className="text-input"
                                value={block.totalPasses}
                                disabled={!repeatEnabled}
                                onChange={(e) =>
                                  updateRepeatBlock(block.id, {
                                    totalPasses: e.target.value,
                                    ...(e.target.value !== "infinite"
                                      ? {
                                          patternLength: clampPassCount(
                                            Number(e.target.value)
                                          ),
                                        }
                                      : {}),
                                  })
                                }
                              >
                                {Array.from(
                                  { length: MAX_REPEAT_PASSES },
                                  (_, i) => i + 1
                                ).map((n) => (
                                  <option key={n} value={String(n)}>
                                    {n}x{n === 1 ? " (uma passagem só)" : ""}
                                  </option>
                                ))}
                                <option value="infinite" disabled={!isLastByPosition}>
                                  Infinito ∞ (até pausar/parar)
                                  {!isLastByPosition ? " — só o último bloco" : ""}
                                </option>
                              </select>
                              {!isLastByPosition && (
                                <small className="muted">
                                  Infinito só no último bloco da música,
                                  senão os próximos nunca chegariam.
                                </small>
                              )}
                            </div>
                            {block.totalPasses === "infinite" && (
                              <div>
                                <label htmlFor={`repeat-pattern-${block.id}`}>
                                  Alternar faixas entre quantas passagens
                                </label>
                                <select
                                  id={`repeat-pattern-${block.id}`}
                                  className="text-input"
                                  value={String(block.patternLength)}
                                  disabled={!repeatEnabled}
                                  onChange={(e) =>
                                    updateRepeatBlock(block.id, {
                                      patternLength: clampPassCount(
                                        Number(e.target.value)
                                      ),
                                    })
                                  }
                                >
                                  {Array.from(
                                    { length: MAX_REPEAT_PASSES },
                                    (_, i) => i + 1
                                  ).map((n) => (
                                    <option key={n} value={String(n)}>
                                      {n} {n === 1 ? "passagem" : "passagens"} em
                                      ciclo
                                    </option>
                                  ))}
                                </select>
                              </div>
                            )}
                          </div>

                          <h3 className="repeat-passes-title">
                            Faixas de cada passagem
                          </h3>
                          {tracks.length === 0 ? (
                            <p className="muted">
                              Importe as faixas de áudio para escolher quais tocam
                              em cada passagem. Por padrão, todas tocam em
                              todas.
                            </p>
                          ) : (
                            <div className="repeat-passes">
                              {Array.from(
                                { length: patternLength },
                                (_, passIndex) => {
                                  const selection =
                                    block.passes[passIndex] ?? null;
                                  const audibleCount = tracks.filter((t) =>
                                    isTrackInPass(selection, t.sourceName)
                                  ).length;
                                  return (
                                    <div
                                      key={passIndex}
                                      className={`repeat-pass-row${
                                        currentPass &&
                                        playing &&
                                        currentPass.blockId === block.id &&
                                        currentPass.patternIndex === passIndex
                                          ? " repeat-pass-current"
                                          : ""
                                      }`}
                                    >
                                      <div className="repeat-pass-head">
                                        <strong>{passIndex + 1}ª vez</strong>
                                        <span className="muted">
                                          {selection === null
                                            ? "todas as faixas"
                                            : audibleCount === 0
                                            ? "silêncio"
                                            : `${audibleCount} de ${tracks.length} faixas`}
                                        </span>
                                        <span className="repeat-pass-actions">
                                          <button
                                            type="button"
                                            className="btn btn-ghost btn-small"
                                            disabled={
                                              !repeatEnabled ||
                                              selection === null
                                            }
                                            onClick={() =>
                                              updateRepeatBlock(block.id, {
                                                passes: block.passes.map(
                                                  (sel, i) =>
                                                    i === passIndex ? null : sel
                                                ),
                                              })
                                            }
                                          >
                                            TODAS
                                          </button>
                                          {passIndex > 0 && (
                                            <button
                                              type="button"
                                              className="btn btn-ghost btn-small"
                                              disabled={!repeatEnabled}
                                              onClick={() =>
                                                updateRepeatBlock(block.id, {
                                                  passes: block.passes.map(
                                                    (sel, i) =>
                                                      i === passIndex
                                                        ? block.passes[
                                                            passIndex - 1
                                                          ] === null
                                                          ? null
                                                          : [
                                                              ...(block.passes[
                                                                passIndex - 1
                                                              ] as string[]),
                                                            ]
                                                        : sel
                                                  ),
                                                })
                                              }
                                            >
                                              COPIAR ANTERIOR
                                            </button>
                                          )}
                                        </span>
                                      </div>
                                      <div
                                        className="repeat-pass-chips"
                                        role="group"
                                        aria-label={`Faixas da ${passIndex + 1}ª passagem do bloco ${label}`}
                                      >
                                        {tracks.map((track) => {
                                          const on = isTrackInPass(
                                            selection,
                                            track.sourceName
                                          );
                                          return (
                                            <button
                                              key={track.id}
                                              type="button"
                                              className={`repeat-track-chip${on ? " chip-on" : ""}`}
                                              aria-pressed={on}
                                              aria-label={`${track.name} na ${passIndex + 1}ª passagem de ${label}: ${on ? "toca" : "não toca"}`}
                                              disabled={!repeatEnabled}
                                              onClick={() =>
                                                updateRepeatBlock(block.id, {
                                                  passes: block.passes.map(
                                                    (sel, i) =>
                                                      i === passIndex
                                                        ? toggleTrackInPass(
                                                            sel,
                                                            tracks.map(
                                                              (t) => t.sourceName
                                                            ),
                                                            track.sourceName
                                                          )
                                                        : sel
                                                  ),
                                                })
                                              }
                                            >
                                              <span
                                                className="repeat-track-dot"
                                                style={{ background: track.color }}
                                                aria-hidden="true"
                                              />
                                              {track.name}
                                            </button>
                                          );
                                        })}
                                      </div>
                                    </div>
                                  );
                                }
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                className="btn btn-primary btn-block repeat-add-block"
                disabled={
                  !repeatEnabled || repeatBlocks.length >= MAX_REPEAT_BLOCKS
                }
                onClick={() => {
                  const unused = sortedMarkers.find(
                    (m) =>
                      !repeatBlocks.some(
                        (b) =>
                          b.areaMode === "section" &&
                          b.sectionName?.trim().toLowerCase() ===
                            m.name.trim().toLowerCase()
                      )
                  );
                  const region = unused
                    ? sectionRegion(markers, { id: unused.id }, duration)
                    : null;
                  const lastEnd = orderedBlocks.length
                    ? orderedBlocks[orderedBlocks.length - 1].region.end
                    : 0;
                  const base = defaultRepeatBlock(newId());
                  const created: RepeatBlockState = unused
                    ? {
                        ...base,
                        areaMode: "section",
                        linkedId: unused.id,
                        sectionName: unused.name,
                        sectionStart: region?.start ?? unused.time,
                        sectionEnd: region?.end ?? null,
                        totalPasses: "2",
                        patternLength: 2,
                      }
                    : {
                        ...base,
                        linkedId: null,
                        manualStart: String(Math.min(lastEnd, duration || lastEnd)),
                        manualEnd: String(
                          Math.min(
                            (duration || lastEnd + 10),
                            Math.min(lastEnd, duration || lastEnd) + 10
                          )
                        ),
                        totalPasses: "2",
                        patternLength: 2,
                      };
                  // Se havia um bloco infinito, ele deixa de ser o último:
                  // vira a quantidade de passagens configurada, com aviso.
                  let converted = false;
                  setRepeatBlocks((old) => [
                    ...old.map((b) => {
                      if (b.totalPasses !== "infinite") return b;
                      converted = true;
                      return {
                        ...b,
                        totalPasses: String(clampPassCount(b.patternLength)),
                      };
                    }),
                    created,
                  ]);
                  setExpandedBlockId(created.id);
                  showStatus(
                    "info",
                    unused
                      ? `Nova repetição adicionada na seção “${unused.name}” (2x). Ajuste quantidade e faixas no bloco aberto.${converted ? " O bloco que estava infinito virou quantidade finita, porque agora há outro depois dele." : ""}`
                      : `Nova repetição adicionada em A/B manual (2x). Ajuste os tempos para não sobrepor os outros blocos.${converted ? " O bloco que estava infinito virou quantidade finita, porque agora há outro depois dele." : ""}`
                  );
                }}
              >
                + ADICIONAR REPETIÇÃO
                {repeatBlocks.length >= MAX_REPEAT_BLOCKS
                  ? ` (máx. ${MAX_REPEAT_BLOCKS})`
                  : ""}
              </button>

              <fieldset
                className="repeat-finish"
                disabled={!repeatEnabled || hasInfiniteBlock}
              >
                <legend>Depois da última repetição</legend>
                <label className="check-label" htmlFor="repeat-finish-continue">
                  <input
                    id="repeat-finish-continue"
                    type="radio"
                    name="repeat-finish"
                    checked={repeatFinish === "continue"}
                    onChange={() => setRepeatFinish("continue")}
                  />
                  Continuar a música — segue do fim da última área, com todas
                  as faixas de volta ao normal
                </label>
                <label className="check-label" htmlFor="repeat-finish-stop">
                  <input
                    id="repeat-finish-stop"
                    type="radio"
                    name="repeat-finish"
                    checked={repeatFinish === "stop"}
                    onChange={() => setRepeatFinish("stop")}
                  />
                  Parar — a música acaba no fim da última repetição
                </label>
                {hasInfiniteBlock && (
                  <small className="muted">
                    O último bloco está infinito: não há última repetição,
                    toca até pausar/parar.
                  </small>
                )}
              </fieldset>

              <label className="check-label" htmlFor="repeat-selected">
                <input
                  id="repeat-selected"
                  type="checkbox"
                  checked={repeatSelectedOnly}
                  disabled={!repeatEnabled}
                  onChange={(e) => setRepeatSelectedOnly(e.target.checked)}
                />
                Repetir somente faixas com RPT ligado no mixer (as outras
                tocam a música normalmente)
              </label>

              <div className="chip-row">
                {loopTotalFromStart !== null && (
                  <span className="muted">
                    {Number.isFinite(loopTotalFromStart)
                      ? `Do início, com a programação inteira, leva cerca de ${formatTime(loopTotalFromStart)} no total.`
                      : "Infinito no último bloco: toca até pausar/parar."}
                  </span>
                )}
              </div>
              {currentPassLabel && (
                <p className="repeat-current" role="status">
                  ▶ {currentPassLabel}
                  {!hasInfiniteBlock
                    ? repeatFinish === "continue"
                      ? " · depois continua a música"
                      : " · depois para"
                    : ""}
                </p>
              )}
              {repeatEnabled && repeatValidation.errors.length > 0 && (
                <div className="alert-box alert-error" role="alert">
                  {repeatValidation.errors.map((err, i) => (
                    <div key={i}>• {err}</div>
                  ))}
                  <div>
                    Enquanto isso, o play toca a música sem repetições —
                    selecionar uma parte não é requisito para tocar.
                  </div>
                </div>
              )}
              {repeatEnabled && repeatValidation.warnings.length > 0 && (
                <div className="alert-box alert-warning">
                  {repeatValidation.warnings.map((warn, i) => (
                    <div key={i}>• {warn}</div>
                  ))}
                </div>
              )}
              <small className="muted">
                A programação fica salva neste aparelho (blocos, áreas,
                quantidades, fim e faixas de cada passagem pelo nome do
                arquivo) e volta ao reimportar faixas com o mesmo nome. Os
                blocos tocam na ordem em que aparecem na música e as áreas
                não podem se sobrepor. Bloco cuja área já passou quando você
                dá play vale na próxima vez que a área for alcançada (voltar
                ou recomeçar). Mudar a programação durante o play reinicia da
                posição atual. No Modo ao vivo, a próxima música só entra
                depois da programação inteira.
              </small>
            </div>
          </section>
        )}

        {activeTab === "eq" && (
          <section
            id="panel-eq"
            aria-label="Equalizador e compressor por canal"
            className="panel panel-scroll"
          >
            <div className="card eq-page-card">
              <div className="card-head">
                <h2>EQ</h2>
                <strong className="accent-text">
                  {eqSelection.kind === "master"
                    ? "Projeto geral (Master)"
                    : eqSelection.kind === "pad"
                      ? "PAD"
                      : tracks.find((t) => t.id === eqSelection.trackId)?.name}
                </strong>
              </div>
              <p className="muted">
                Escolha o canal e ajuste o equalizador e o compressor
                ouvindo a música tocar — o transporte continua embaixo.
                “Projeto geral” vale para a música toda; o PAD tem EQ e
                compressor próprios. Vale ao vivo, na exportação e no
                projeto salvo.
              </p>
              <div
                className="eq-channel-list"
                role="radiogroup"
                aria-label="Escolher o canal do EQ"
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={eqSelection.kind === "master"}
                  aria-label="Projeto geral (Master): equalizador e compressor da música toda"
                  className={`eq-channel-chip eq-channel-master${eqSelection.kind === "master" ? " eq-channel-chip-on" : ""}`}
                  onClick={() => setFxPanel({ kind: "master" })}
                >
                  ★ Projeto geral (Master)
                  {isFxActive(masterFx) ? <small> · FX ligado</small> : null}
                </button>
                {tracks.map((track, index) => {
                  const selected =
                    eqSelection.kind === "track" &&
                    eqSelection.trackId === track.id;
                  const active = isFxActive(fxForTrack(track));
                  return (
                    <button
                      key={track.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      className={`eq-channel-chip${selected ? " eq-channel-chip-on" : ""}`}
                      onClick={() =>
                        setFxPanel({ kind: "track", trackId: track.id })
                      }
                    >
                      <span
                        className="outputs-dot"
                        style={{ background: track.color }}
                        aria-hidden="true"
                      />
                      {index + 1} {track.name}
                      {active ? <small> · FX ligado</small> : null}
                    </button>
                  );
                })}
                <button
                  type="button"
                  role="radio"
                  aria-checked={eqSelection.kind === "pad"}
                  aria-label="PAD: equalizador e compressor próprios do pad"
                  className={`eq-channel-chip eq-channel-pad${eqSelection.kind === "pad" ? " eq-channel-chip-on" : ""}`}
                  onClick={() => setFxPanel({ kind: "pad" })}
                >
                  PAD
                  {isFxActive(padFx) ? <small> · FX ligado</small> : null}
                </button>
              </div>
              {tracks.length === 0 && (
                <p className="muted">
                  Sem faixas ainda: você já pode ajustar o EQ e o
                  compressor do projeto geral e do PAD. Importe as
                  faixas no mixer e cada canal aparece aqui.
                </p>
              )}
              {fxPanelRender(eqSelection, true)}
            </div>
          </section>
        )}

        {activeTab === "saidas" && (
          <section
            id="panel-saidas"
            aria-label="Configuração de saídas"
            className="panel panel-scroll"
          >
            <div className="card outputs-card">
              <div className="card-head">
                <h2>SAÍDAS</h2>
                <strong className="accent-text">
                  {maxOutputChannels > 2
                    ? `${maxOutputChannels} canais de saída neste aparelho`
                    : "Saída estéreo (L/R) neste aparelho"}
                </strong>
              </div>
              <p className="muted">
                {maxOutputChannels > 2
                  ? "Sua interface oferece canais extras: cada faixa pode ir só para um deles, além de Principal, só esquerda e só direita."
                  : "Sem interface multicanal, o aparelho entrega esquerda e direita — e isso já resolve o VS clássico: click e voz guia só num lado (retorno da banda) e os instrumentos no principal ou no outro lado. Canais extras aparecem aqui quando uma interface oferecer mais saídas; nada é fingido."}
              </p>
              <div className="outputs-shortcuts">
                <button
                  type="button"
                  className="btn btn-primary btn-small"
                  onClick={() => {
                    const next: Record<string, OutputRoute> = {};
                    tracks.forEach((track) => {
                      if (isCueTrackName(track.name)) {
                        next[track.sourceName] = "direita";
                      }
                    });
                    next[VOICE_GUIDE_ROUTE_KEY] = "direita";
                    applyOutputRoutes(next);
                    showStatus(
                      "success",
                      "Click e voz guia só na direita (retorno); instrumentos no principal."
                    );
                  }}
                >
                  Click/guia só na direita
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-small"
                  onClick={() => {
                    const next: Record<string, OutputRoute> = {};
                    tracks.forEach((track) => {
                      if (isCueTrackName(track.name)) {
                        next[track.sourceName] = "esquerda";
                      }
                    });
                    next[VOICE_GUIDE_ROUTE_KEY] = "esquerda";
                    applyOutputRoutes(next);
                    showStatus(
                      "success",
                      "Click e voz guia só na esquerda (retorno); instrumentos no principal."
                    );
                  }}
                >
                  Click/guia só na esquerda
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-small"
                  onClick={() => {
                    applyOutputRoutes({});
                    showStatus("success", "Todas as faixas no principal L/R.");
                  }}
                >
                  Tudo no principal
                </button>
              </div>
              {tracks.length === 0 ? (
                <p className="muted">
                  Importe as faixas no mixer: cada canal aparece aqui para
                  escolher a saída. A escolha fica lembrada neste aparelho
                  pelo nome do arquivo.
                </p>
              ) : (
                <div className="outputs-list">
                  {tracks.map((track, index) => {
                    const route = routeForTrack(track);
                    const unavailable =
                      routeHighestChannel(route) >= maxOutputChannels;
                    return (
                      <div className="outputs-row" key={track.id}>
                        <span
                          className="outputs-dot"
                          style={{ background: track.color }}
                          aria-hidden="true"
                        />
                        <span className="outputs-name">
                          {index + 1} {track.name}
                          {isCueTrackName(track.name) ? (
                            <small> · retorno</small>
                          ) : null}
                          {unavailable ? (
                            <small className="outputs-warn">
                              {" "}
                              · este aparelho não tem esse canal: tocando no
                              principal
                            </small>
                          ) : null}
                        </span>
                        <div
                          className="outputs-options"
                          role="radiogroup"
                          aria-label={`Saída da faixa ${track.name}`}
                        >
                          {outputOptions(maxOutputChannels).map((option) => (
                            <button
                              key={option.route}
                              type="button"
                              role="radio"
                              aria-checked={route === option.route}
                              title={option.hint}
                              className={`outputs-option${route === option.route ? " outputs-option-on" : ""}`}
                              onClick={() =>
                                setOutputRoute(track.sourceName, option.route)
                              }
                            >
                              {option.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                  <div className="outputs-row">
                    <span
                      className="outputs-dot"
                      style={{ background: voiceGuide.color }}
                      aria-hidden="true"
                    />
                    <span className="outputs-name">
                      🔊 VOZ GUIA<small> · retorno</small>
                    </span>
                    <div
                      className="outputs-options"
                      role="radiogroup"
                      aria-label="Saída da voz guia"
                    >
                      {outputOptions(maxOutputChannels).map((option) => {
                        const route =
                          outputRoutes[VOICE_GUIDE_ROUTE_KEY] ?? "principal";
                        return (
                          <button
                            key={option.route}
                            type="button"
                            role="radio"
                            aria-checked={route === option.route}
                            title={option.hint}
                            className={`outputs-option${route === option.route ? " outputs-option-on" : ""}`}
                            onClick={() =>
                              setOutputRoute(VOICE_GUIDE_ROUTE_KEY, option.route)
                            }
                          >
                            {option.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
              <div className="outputs-row outputs-pad-row">
                <span
                  className="outputs-dot"
                  style={{ background: "#17a398" }}
                  aria-hidden="true"
                />
                <span className="outputs-name">
                  🎹 PAD<small> · {pad.enabled ? `ligado em ${padKeyLabel}` : "desligado"}</small>
                </span>
                <div
                  className="outputs-options"
                  role="radiogroup"
                  aria-label="Saída do PAD"
                >
                  {outputOptions(maxOutputChannels).map((option) => {
                    const route = outputRoutes[PAD_ROUTE_KEY] ?? "principal";
                    return (
                      <button
                        key={option.route}
                        type="button"
                        role="radio"
                        aria-checked={route === option.route}
                        title={option.hint}
                        className={`outputs-option${route === option.route ? " outputs-option-on" : ""}`}
                        onClick={() => setOutputRoute(PAD_ROUTE_KEY, option.route)}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="pad-key-settings">
                <strong>Tipo e tom do PAD</strong>
                <span className="muted">
                  {pad.freeKey
                    ? `Tom livre: ${padKeyLabel}, solto da música (nem a mudança de tom mexe nele).`
                    : `Acompanhando o tom da música (${songBaseLabel}${effectiveSemitones !== 0 ? `, valendo ${padKeyLabel}` : ""}).`}
                </span>
                {padControls()}
              </div>
              <p className="muted">
                Vale ao vivo, tocando ou pausado, sem mexer em volume, pan,
                mute ou solo. A voz gravada segue a rota; a voz do aparelho
                (feminina/masculina) sai sempre no principal, porque o
                sistema não deixa direcionar a fala sintetizada. A
                exportação continua sendo a mixagem completa, sem as
                rotas de saída.
              </p>
            </div>
          </section>
        )}

        {activeTab === "tempo" && (
          <section
            id="panel-tempo"
            aria-label="Tempo e tom"
            className="panel panel-scroll"
          >
            <div className="tempo-layout">
              <div className="card" role="status" aria-label="Diagnóstico de tempo e tom">
                <h2>DIAGNÓSTICO</h2>
                <p className="muted">
                  BPM: {originalBpm} → {formatBpm(targetBpm)} (
                  {playbackRate >= 1 ? "+" : ""}
                  {Math.round((playbackRate - 1) * 100)}%, razão{" "}
                  {playbackRate.toFixed(2).replace(".", ",")}×) · Quadrado BPM:{" "}
                  {bpmChangeEnabled ? "MARCADO" : "desmarcado"} · Tom:{" "}
                  {effectiveSemitones > 0 ? "+" : ""}
                  {effectiveSemitones} semitom(ns) · Quadrado tom:{" "}
                  {pitchChangeEnabled ? "MARCADO" : "desmarcado"} · Estado:{" "}
                  {stretchError
                    ? "ERRO no ajuste (sem acoplar BPM e tom)"
                    : realtimeActive && needsTransform
                      ? `TEMPO REAL ATIVO — mudança imediata, sem carregamento · valendo ${formatBpm(currentEffectiveBpm)} BPM · Tom ${effectiveSemitones > 0 ? "+" : ""}${effectiveSemitones}`
                      : stretching?.applied
                        ? `MUDANÇA APLICADA — completando o restante ${stretching.percent}%`
                        : transformPending
                          ? `AJUSTANDO ${stretching?.percent ?? 0}% — som anterior até o ajuste ficar pronto`
                          : needsTransform
                            ? realtimeMode === "fallback"
                              ? "APLICADO com qualidade (tempo real indisponível neste navegador; cálculo prévio) — BPM só na velocidade, tom só nos acordes"
                              : !realtimeMemoryOk
                                ? "APLICADO com qualidade (muitas faixas longas para o tempo real; cálculo prévio) — BPM só na velocidade, tom só nos acordes"
                                : "APLICADO com qualidade — BPM só na velocidade, tom só nos acordes"
                            : "original, sem alteração"}{" "}
                  · Faixas: {tracks.length}
                </p>
                {stretchError && (
                  <div className="alert-box alert-error" role="alert">
                    {stretchError}
                  </div>
                )}
              </div>
              <div className="card bpm-card">
                <ActivationSquare
                  checked={bpmChangeEnabled}
                  onChange={setBpmChangeEnabled}
                  label="Ativar alteração de BPM"
                  description={
                    bpmChangeEnabled
                      ? transformPending
                        ? `Ajustando para ${formatBpm(currentEffectiveBpm)} BPM… ainda tocando a ${formatBpm(appliedTransform.bpm)} BPM até ficar pronto.`
                        : targetBpm === originalBpm
                          ? `Ativado, mas o BPM alvo é igual ao original (${originalBpm}). Mude o valor digitando, no fader ou nos botões +5/−5 para ouvir diferença.`
                          : `Valendo: ${formatBpm(currentEffectiveBpm)} BPM, com o tom preservado.`
                      : `Desativado: toca no andamento original (${originalBpm} BPM). O campo e o fader só preparam o valor.`
                  }
                />
                <label className="bpm-label" htmlFor="bpm-target-input">
                  BPM ALVO — DIGITE OU ARRASTE
                </label>
                <div className="bpm-input-row">
                  <input
                    id="bpm-target-input"
                    className="bpm-input"
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    enterKeyHint="done"
                    value={targetBpmInput}
                    onFocus={(e) => {
                      targetBpmInputFocused.current = true;
                      e.currentTarget.select();
                    }}
                    onChange={(e) => setTargetBpmInput(e.target.value)}
                    onBlur={() => {
                      targetBpmInputFocused.current = false;
                      if (skipTargetBpmBlurCommit.current) {
                        skipTargetBpmBlurCommit.current = false;
                        setTargetBpmInput(formatBpm(targetBpm));
                        return;
                      }
                      commitTargetBpmInput();
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        commitTargetBpmInput();
                        skipTargetBpmBlurCommit.current = true;
                        e.currentTarget.blur();
                      } else if (e.key === "Escape") {
                        skipTargetBpmBlurCommit.current = true;
                        setTargetBpmInput(formatBpm(targetBpm));
                        e.currentTarget.blur();
                      }
                    }}
                    aria-label="Digitar o BPM alvo, de 30 a 300. Aceita decimal, ex.: 128,5"
                    aria-describedby="bpm-target-help"
                  />
                  <span className="bpm-input-unit" aria-hidden="true">
                    BPM
                  </span>
                  <button
                    type="button"
                    className="btn btn-primary bpm-apply"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={commitTargetBpmInput}
                  >
                    APLICAR
                  </button>
                </div>
                <small id="bpm-target-help" className="muted bpm-input-help">
                  Digite o tempo que quiser (30 a 300, aceita 128,5) e
                  confirme — ou arraste a barra abaixo.
                </small>
                <BpmFader
                  value={targetBpm}
                  originalBpm={originalBpm}
                  onChange={(bpm) => setTargetBpm(clampBpm(bpm))}
                />
                <div className="bpm-buttons">
                  <button className="btn btn-ghost btn-small" onClick={() => setTargetBpm((bpm) => clampBpm(bpm - 5))} aria-label="Diminuir BPM alvo em 5">−5</button>
                  <button className="btn btn-ghost btn-small" onClick={() => setTargetBpm((bpm) => clampBpm(bpm - 1))} aria-label="Diminuir BPM alvo em 1">−1</button>
                  <button className="btn btn-ghost btn-small" onClick={() => setTargetBpm((bpm) => clampBpm(bpm + 1))} aria-label="Aumentar BPM alvo em 1">+1</button>
                  <button className="btn btn-ghost btn-small" onClick={() => setTargetBpm((bpm) => clampBpm(bpm + 5))} aria-label="Aumentar BPM alvo em 5">+5</button>
                  <button className="btn btn-ghost btn-small" onClick={() => setTargetBpm((bpm) => clampBpm(bpm / 2))} aria-label="Dividir BPM alvo por 2">÷2</button>
                  <button className="btn btn-ghost btn-small" onClick={() => setTargetBpm((bpm) => clampBpm(bpm * 2))} aria-label="Dobrar BPM alvo">×2</button>
                </div>
                <div className="bpm-buttons">
                  <button className="btn btn-primary" onClick={handleTapTempo} aria-label="Tocar no ritmo para definir o BPM alvo">
                    👆 TOCAR NO RITMO
                  </button>
                  <button
                    className="btn btn-ghost"
                    onClick={() => {
                      setTargetBpm(originalBpm);
                      setTapHint("");
                    }}
                  >
                    VOLTAR AO ORIGINAL
                  </button>
                </div>
                {tapHint && <p className="muted">{tapHint}</p>}
                <p className="muted">
                  {bpmChangeEnabled ? (
                    <>
                      Velocidade valendo:{" "}
                      <strong className="accent-text">
                        {playbackRate.toFixed(2).replace(".", ",")}×
                      </strong>{" "}
                      (cerca de {formatBpm(currentEffectiveBpm)} BPM
                      {currentEffectiveBpm !== targetBpm
                        ? ", limitado a 0,5×–2×"
                        : ""}
                      ), <strong>sem mudar o tom</strong>.
                    </>
                  ) : (
                    <>
                      Preparado: {formatBpm(targetBpm)} BPM (
                      {preparedRate.toFixed(2).replace(".", ",")}×). Marque o
                      quadrado acima para valer — o tom é preservado, não muda
                      junto como numa fita.
                    </>
                  )}
                </p>
                {stretching && (
                  <div className="alert-box alert-warning" role="status">
                    {stretching.waiting
                      ? "Você mexeu no valor — o ajuste começa assim que parar de mexer, para gerar uma vez só no valor final. Até ficar pronto, o som anterior continua, sem acoplar BPM e tom."
                      : stretching.applied
                        ? `✓ Mudança aplicada — completando o restante das faixas em segundo plano… ${stretching.percent}%. BPM só na velocidade, tom só nos acordes.`
                        : `Ajustando as faixas… ${stretching.percent}%. A mudança entra assim que o trecho à frente ficar pronto: BPM só na velocidade, tom só nos acordes.`}
                  </div>
                )}
                {!stretching && bpmChangeEnabled && targetBpm !== originalBpm && !transformPending && tracks.length > 0 && (
                  <div className="alert-box alert-success" role="status">
                    ✓ Ajuste aplicado: tocando a {formatBpm(currentEffectiveBpm)} BPM com o tom preservado.
                  </div>
                )}
              </div>

              <div className="card bpm-card">
                <ActivationSquare
                  checked={pitchChangeEnabled}
                  onChange={setPitchChangeEnabled}
                  label="Ativar alteração de tom"
                  description={
                    pitchChangeEnabled
                      ? semitones === 0
                        ? `Ativado em ${songBaseLabel}, o tom original. Escolha outro tom pelo nome abaixo para ouvir diferença.`
                        : transformPending
                          ? `Ajustando o tom para ${semitones > 0 ? "+" : ""}${semitones}… ainda no tom anterior até ficar pronto.`
                          : `Valendo: ${songBaseLabel} → ${songTargetLabel}, andamento preservado.`
                      : "Desativado: tom original. Os botões só preparam o valor."
                  }
                />
                <p className="muted" role="status">
                  {manualSongKey
                    ? `Tom da música escolhido por você: ${songBaseLabel}.`
                    : detectedKey
                      ? `Tom detectado da música: ${keyLabelPtEn(detectedKey.root, detectedKey.mode)} (confiança ${detectedKey.confidence}). Se a detecção errar, corrija abaixo.`
                      : keyDetecting
                        ? "Detectando o tom da música a partir das faixas…"
                        : "Tom da música ainda não detectado: importe as faixas ou escolha o tom abaixo."}
                </p>
                <div className="bpm-label">TOM DA MÚSICA</div>
                <div
                  className="outputs-options key-base-options"
                  role="group"
                  aria-label="Tom atual da música, para corrigir a detecção"
                >
                  <button
                    type="button"
                    className={`outputs-option${manualSongKey === null ? " outputs-option-on" : ""}`}
                    aria-pressed={manualSongKey === null}
                    onClick={() => setManualSongKey(null)}
                  >
                    Automático
                  </button>
                  {NOTE_NAMES_EN.map((name, root) => (
                    <button
                      key={name}
                      type="button"
                      className={`outputs-option${manualSongKey?.root === root ? " outputs-option-on" : ""}`}
                      aria-pressed={manualSongKey?.root === root}
                      aria-label={`A música está em ${keyLabelPtEn(root, songBaseMode)}`}
                      onClick={() =>
                        setManualSongKey({ root, mode: songBaseMode })
                      }
                    >
                      {keyLabelEn(root, songBaseMode)}
                    </button>
                  ))}
                  {(["maior", "menor"] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      className={`outputs-option${songBaseMode === mode ? " outputs-option-on" : ""}`}
                      aria-pressed={songBaseMode === mode}
                      aria-label={`A música está em tom ${mode}`}
                      onClick={() =>
                        setManualSongKey({ root: songBaseRoot, mode })
                      }
                    >
                      {mode}
                    </button>
                  ))}
                </div>
                <div className="bpm-label">MUDAR PARA O TOM</div>
                <div className="key-shift-value" aria-live="polite">
                  {songBaseLabel} → {songTargetLabel}
                  <small>
                    {semitones === 0
                      ? "tom original"
                      : `${semitones > 0 ? "+" : ""}${semitones} semitom(ns)`}
                    {pitchChangeEnabled ? " · valendo" : " · marque o quadrado para valer"}
                  </small>
                </div>
                <div
                  className="outputs-options key-target-options"
                  role="radiogroup"
                  aria-label="Tom alvo pelo nome"
                >
                  {(["maior", "menor"] as const).map((mode) =>
                    NOTE_NAMES_EN.map((name, root) => {
                      const selected =
                        songTargetRoot === root && songBaseMode === mode;
                      return (
                        <button
                          key={`${mode}-${name}`}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          aria-label={`Mudar para ${keyLabelPtEn(root, mode)}`}
                          className={`outputs-option key-target-option${selected ? " outputs-option-on" : ""}`}
                          onClick={() => {
                            if (mode !== songBaseMode) {
                              // Corrigir o modo (ex.: a música é menor):
                              // a base vira manual no mesmo tom e o pad
                              // acompanha o acorde do modo escolhido.
                              setManualSongKey({ root: songBaseRoot, mode });
                              setPad((old) => ({ ...old, manualMode: null }));
                            }
                            setSemitones(
                              semitonesToTarget(songBaseRoot, root)
                            );
                          }}
                        >
                          {keyLabelEn(root, mode)}
                        </button>
                      );
                    })
                  )}
                </div>
                <div className="bpm-buttons">
                  <button className="btn btn-ghost btn-small" onClick={() => setSemitones((v) => clampSemitones(v - 1))} aria-label="Descer o tom em 1 semitom">−1</button>
                  <button className="btn btn-ghost btn-small" onClick={() => setSemitones((v) => clampSemitones(v + 1))} aria-label="Subir o tom em 1 semitom">+1</button>
                  <button className="btn btn-ghost" onClick={() => setSemitones(0)}>
                    VOLTAR AO TOM ORIGINAL
                  </button>
                </div>
                <p className="muted">
                  De −12 a +12 semitons (12 = uma oitava), sem mudar o
                  andamento. BPM e tom são independentes: dá para usar só um,
                  só o outro ou os dois juntos. Em mudanças extremas de BPM
                  ou de tom podem aparecer artefatos leves no som.
                </p>
              </div>

              <div className="card tempo-moved-note">
                <p className="muted">
                  Compasso e clique agora ficam em <strong>Criar faixa</strong>{" "}
                  (menu principal) — é lá que você configura compasso,
                  subdivisão, primeiro tempo e o metrônomo. As configurações
                  continuam valendo aqui: agora {beatsPerBar}/4, clique{" "}
                  {clickEnabled ? "ligado" : "desligado"} junto com as faixas.
                </p>
              </div>
            </div>
          </section>
        )}

        {activeTab === "projeto" && (
          <section
            id="panel-projeto"
            aria-label="Projeto"
            className="panel panel-scroll"
          >
            <div className="project-layout">
              <div className="card">
                <h2>PROJETO</h2>
                <label htmlFor="project-name">Nome do projeto</label>
                <input
                  id="project-name"
                  className="text-input"
                  value={projectName}
                  maxLength={80}
                  onChange={(e) => setProjectName(e.target.value)}
                  onBlur={(e) => searchDeskProjectCover(e.target.value)}
                />
                <div className="chip-row">
                  <button className="btn btn-primary btn-small" onClick={() => void saveProjectNow(true)}>SALVAR PROJETO</button>
                  <button className="btn btn-ghost btn-small" onClick={saveProjectName}>SALVAR COM ÁUDIOS</button>
                  <button className="btn btn-ghost btn-small" onClick={addProjectToLive}>LEVAR AO MODO AO VIVO</button>
                  <button className="btn btn-ghost btn-small" onClick={openEditProjectSheet}>NOME E CAPA</button>
                  <button className="btn btn-ghost btn-small" onClick={duplicateProject}>DUPLICAR</button>
                  <button className="btn btn-ghost btn-small" onClick={shareProject}>COMPARTILHAR</button>
                  <button className="btn btn-danger btn-small" onClick={newProject}>NOVO PROJETO</button>
                </div>
                <p className="muted">
                  Salvamento {saveMode === "auto" ? "automático" : "manual"}
                  {savedAt ? ` · Salvo ✓ ${savedAt}` : ""}
                  {projectDirty ? " · alterações não salvas" : ""}. Nome,
                  capa, mixagem, edições, partes, repetições, tom/BPM e
                  os arquivos de áudio ficam guardados neste aparelho:
                  abrir em Projetos salvos toca sem reimportar. Se os
                  áudios não couberem no espaço do aparelho, o app avisa
                  e o projeto em uso continua na mesa.
                  {savedAudioNote ? ` ${savedAudioNote}` : ""}
                </p>
                <h3>Projetos salvos ({projects.length})</h3>
                {projects.length === 0 ? (
                  <p className="muted">Nenhum projeto salvo ainda.</p>
                ) : (
                  <div className="saved-list">
                    {projects.map((meta) => (
                      <div key={meta.id} className="saved-row">
                        <img
                          className="saved-cover"
                          src={meta.coverUrl ?? generateProjectCover(meta.name)}
                          alt=""
                        />
                        <span className="saved-meta">
                          <strong title={meta.name}>{meta.name}</strong>
                          <small>
                            {new Date(meta.savedAt).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}
                            {" · "}{meta.trackCount} faixa(s)
                            {meta.audioSaved ? ` · ${formatMemory(meta.audioBytes)}` : " · sem áudios"}
                          </small>
                        </span>
                        <span className="saved-actions">
                          <button
                            className="btn btn-primary btn-small"
                            onClick={() => openSavedProject(meta)}
                            aria-label={`Abrir projeto ${meta.name}`}
                          >
                            ABRIR
                          </button>
                          <button
                            className="btn btn-ghost btn-small"
                            onClick={() => void sendSavedProjectToLive(meta)}
                            aria-label={`Mandar projeto ${meta.name} para o Modo ao vivo, com os áudios guardados, sem reimportar`}
                          >
                            ▶ AO VIVO
                          </button>
                          <button
                            className="btn btn-danger btn-small"
                            onClick={() => void deleteStoredProjectByMeta(meta)}
                            aria-label={`Excluir projeto ${meta.name} e os áudios guardados`}
                          >
                            EXCLUIR
                          </button>
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>


              <div className="card">
                <h2>EXPORTAR / SALVAR NO APARELHO</h2>
                <p className="muted">
                  Baixa a mixagem do jeito que você ouve (volume, pan,
                  mute/solo, master, BPM/tom aplicados e repetições
                  programadas), no formato que você escolher. WAV funciona
                  em todo aparelho; os comprimidos só aparecem liberados
                  quando este aparelho consegue gerá-los de verdade.
                  {pad.enabled
                    ? ` O PAD ligado entra na mixagem exportada, em ${padKeyLabel}.`
                    : ""}
                  {voiceGuide.enabled
                    ? voiceGuide.voiceKind === "minha"
                      ? " Sua voz gravada entra na mixagem exportada (com “anunciar durante a música” ligado), sempre natural: a voz guia não muda com o tom aplicado às outras faixas."
                      : " A voz guia do aparelho não entra no arquivo exportado; só a sua voz gravada entraria."
                    : ""}
                </p>
                <label htmlFor="export-name">Nome do arquivo</label>
                <input
                  id="export-name"
                  className="text-input"
                  value={exportName}
                  placeholder={projectName}
                  maxLength={80}
                  onChange={(e) => setExportName(e.target.value)}
                />
                <div className="chip-row" role="radiogroup" aria-label="Formato de exportação">
                  {EXPORT_FORMATS.map((format) => {
                    const supported = exportMimeFor(format) !== null;
                    const selected = exportFormatId === format.id;
                    return (
                      <button
                        key={format.id}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        className={`btn btn-small ${selected ? "btn-primary" : "btn-ghost"}`}
                        disabled={!supported || !!exporting}
                        title={
                          supported
                            ? format.hint
                            : `Este aparelho não consegue gerar ${format.label}`
                        }
                        onClick={() => setExportFormatId(format.id)}
                      >
                        {format.label}
                        {supported ? "" : " (indisponível)"}
                      </button>
                    );
                  })}
                </div>
                <p className="muted">
                  {exportFormatById(exportFormatId).hint}
                  {tracks.length > 0 && exportMusicalDuration() !== null
                    ? ` Duração exportada: ${formatTime(
                        (exportMusicalDuration() ?? 0) / playbackRate
                      )} · tamanho estimado: ${formatMemory(
                        estimatedExportBytes(
                          exportFormatById(exportFormatId),
                          (exportMusicalDuration() ?? 0) / playbackRate,
                          44100
                        )
                      )}.`
                    : ""}
                  {hasInfiniteBlock && repeatUsable
                    ? " O plano está em infinito: troque o último bloco para uma quantidade finita para exportar."
                    : ""}
                </p>
                {exporting && (
                  <p className="muted" role="status">
                    {exporting}
                  </p>
                )}
                <div className="chip-row">
                  <button
                    className="btn btn-primary"
                    disabled={!!exporting || tracks.length === 0}
                    onClick={() => void exportMix(false)}
                  >
                    ⬇ EXPORTAR MIXAGEM
                  </button>
                  <button
                    className="btn btn-ghost"
                    disabled={!!exporting || tracks.length === 0}
                    onClick={() => void exportMix(true)}
                  >
                    EXPORTAR FAIXAS SEPARADAS
                  </button>
                </div>
                <p className="muted">
                  O arquivo vai para os Downloads/arquivos do aparelho.
                  Formato comprimido é gerado em tempo real (leva o tempo
                  da música) — mantenha a tela aberta até terminar.
                </p>
              </div>

              <div className="card">
                <h2>FAIXAS E APARELHO</h2>
                <button
                  className="btn btn-primary btn-block"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={!!importing || tracks.length >= MAX_TRACKS}
                >
                  {importButtonLabel}
                </button>
                {importingBox}
                {importReportBox}
                <p className="muted">
                  {tracks.length} de {MAX_TRACKS} faixas carregadas
                  {tracks.length > 0
                    ? ` · memória estimada: ${formatMemory(totalMemory)} (normal para música longa com várias faixas; o número é o áudio decodificado no aparelho)`
                    : ""}
                  . WAV, MP3, M4A/AAC, OGG, FLAC e o áudio de MP4/MOV, conforme o aparelho decodifica; inválidos são recusados com o motivo. Formato comprimido (MP3 etc.) mantém a qualidade do arquivo original, e depois de decodificado ocupa a mesma memória que um WAV da mesma duração.
                </p>
                {totalMemory > MEMORY_WARN_BYTES && (
                  <div className="alert-box alert-warning" role="alert">
                    Projeto bem pesado para celular/iPad: se travar, remova faixas ou use
                    arquivos mais curtos. Dispensar o aviso na mesa vale para sempre.
                  </div>
                )}
                <details className="help-details">
                  <summary>Limites e ajuda rápida</summary>
                  <ul>
                    <li>Até {MAX_TRACKS} faixas por projeto: WAV, MP3, M4A/AAC, OGG, FLAC e áudio de MP4/MOV, quando o navegador do aparelho decodifica; o que não decodifica é recusado com o motivo.</li>
                    <li>Salvar guarda o projeto com os arquivos de áudio neste aparelho (nada sai do aparelho); abrir em Projetos salvos restaura as faixas sem reimportar. Excluir o projeto apaga os áudios guardados.</li>
                    <li>Alteração de BPM e de tom só valem com os quadrados marcados na página TEMPO/TOM (engrenagem da mesa); o BPM preserva o tom e o tom preserva o andamento. Mudanças extremas podem gerar artefatos leves.</li>
                    <li>Seções automáticas são sugestões pela energia: confira os marcadores.</li>
                    <li>Plano de repetições: até 6 blocos programados na mesma música (ex.: verso e depois refrão), cada um com área por seção ou A/B manual, 1x a 10x (infinito só no último bloco), faixas por passagem e fim em continuar a música ou parar depois do último bloco.</li>
                    <li>Trocar de app no celular pode pausar o áudio; mantenha a tela ativa.</li>
                    <li>Duplo toque no fader volta a 0 dB; duplo toque no pan centraliza.</li>
                  </ul>
                </details>
                <button
                  className="btn btn-danger btn-small"
                  disabled={projects.length === 0}
                  onClick={() => {
                    if (
                      !window.confirm(
                        `Apagar todos os ${projects.length} projetos salvos e os áudios guardados deles neste aparelho?`
                      )
                    ) {
                      return;
                    }
                    void (async () => {
                      try {
                        for (const meta of projects) {
                          cancelPendingAutosave(meta.id);
                          saveQueueRef.current.invalidate(meta.id);
                        }
                        await saveQueueRef.current.enqueue(async () => {
                          for (const meta of projects) {
                            await deleteStoredProject(meta.id);
                          }
                        });
                        currentProjectId.current = null;
                        savedAudioSignature.current = "";
                        await refreshStoredProjects();
                        showStatus("success", "Todos os projetos salvos foram apagados, com os áudios guardados.");
                      } catch {
                        showStatus("error", "Não foi possível apagar (armazenamento indisponível).");
                      }
                    })();
                  }}
                >
                  APAGAR PROJETOS SALVOS
                </button>
              </div>

              <div className="card">
                <h2>CRIAÇÃO DE FAIXAS</h2>
                <p className="muted">
                  Grave voz e instrumentos pelo microfone do celular, fone
                  com microfone ou interface USB na área <strong>Criar
                  faixa</strong> do menu principal, e use a gravação como
                  faixa editável aqui na mesa.
                </p>
              </div>

              <div className="card">
                <h2>MULTIMUSIC PRO</h2>
                <p>
                  <strong className="warning-text">EM DESENVOLVIMENTO</strong> — ainda não
                  há versão Pro para assinar; isto é só uma prévia das ideias.
                </p>
                <ul className="pro-list">
                  <li>Mais vozes da voz guia e importar voz de fora.</li>
                  <li>Limites maiores de faixas, gravações e biblioteca ao vivo.</li>
                </ul>
                <button className="btn btn-ghost btn-block" disabled aria-disabled="true">
                  PRO INDISPONÍVEL POR ENQUANTO
                </button>
              </div>
            </div>
          </section>
        )}
      </div>

      {statusToast}

      {/* No mixer, play/stop/tempo/BPM moram na barra-limite entre as
          pistas e os canais; o rodapé só aparece nas outras páginas. */}
      {activeTab !== "mixer" && (
      <footer className="transport" aria-label="Transporte">
        {playing ? (
          <button className="btn btn-primary transport-main" onClick={pauseAudio} aria-label="Pausar reprodução">
            ❚❚ <span className="transport-label">PAUSAR</span>
          </button>
        ) : (
          <button
            className="btn btn-primary transport-main"
            onClick={() => void playAudio()}
            disabled={tracks.length === 0 || tracks.every((t) => t.loading)}
            aria-label={paused ? "Retomar reprodução da posição atual" : "Tocar"}
          >
            ▶ <span className="transport-label">{paused ? "RETOMAR" : "TOCAR"}</span>
          </button>
        )}
        <button
          className="btn btn-danger transport-stop"
          onClick={stopPlayback}
          disabled={!playing && !paused && position === 0}
          aria-label="Parar reprodução e zerar a posição"
        >
          ■ <span className="transport-label">PARAR</span>
        </button>
        {liveActive && liveIndex !== null && (
          <>
            <button
              className="btn btn-ghost transport-live-btn"
              disabled={previousSongIndex(liveIndex) === null || !!liveLoading}
              onClick={() => void liveGoTo(previousSongIndex(liveIndex))}
              aria-label="Música anterior da setlist"
            >
              ⏮
            </button>
            <button
              className="btn btn-ghost transport-live-btn"
              disabled={
                nextSongIndex(liveIndex, liveSongs.length) === null ||
                !!liveLoading
              }
              onClick={() =>
                void liveGoTo(nextSongIndex(liveIndex, liveSongs.length))
              }
              aria-label="Próxima música da setlist agora"
            >
              ⏭
            </button>
          </>
        )}
        <div className="transport-time" aria-hidden="true">
          {formatTime(displayPosition)} / {formatTime(duration)}
          {(clickEnabled || playbackRate !== 1) && tracks.length > 0
            ? ` · C${currentMusical.bar} T${currentMusical.beat}`
            : ""}
          {currentPass
            ? ` · Rep ${currentPass.pass}/${currentPass.totalLabel}`
            : ""}
          {liveActive && liveIndex !== null
            ? ` · Música ${liveIndex + 1}/${liveSongs.length}`
            : ""}
        </div>
        <button
          className="transport-chip"
          onClick={() => openDeskPage("tempo")}
          aria-label={transformPending ? `Ajustando as faixas, ainda tocando a ${formatBpm(appliedTransform.bpm)} BPM. Abrir a página Tempo/Tom` : `Andamento valendo ${formatBpm(currentEffectiveBpm)} BPM${effectiveSemitones !== 0 ? `, tom ${effectiveSemitones > 0 ? "mais" : "menos"} ${Math.abs(effectiveSemitones)} semitons` : ""}, compasso ${beatsPerBar} por 4${clickEnabled ? ", clique ligado" : ""}. Abrir a página Tempo/Tom`}
        >
          {transformPending
            ? `Ajustando… ${formatBpm(appliedTransform.bpm)} BPM`
            : `${formatBpm(currentEffectiveBpm)} BPM`}
          {!transformPending
            ? ` · Tom ${effectiveSemitones > 0 ? "+" : ""}${effectiveSemitones}`
            : ""}{" "}
          · {beatsPerBar}/4{clickEnabled ? " · CLIQUE" : ""}
        </button>
        <div className="transport-master" aria-hidden="true">
          MASTER {formatDbDisplay(volumeMaster)}
        </div>
      </footer>
      )}
        </>
      )}
      {screen !== "mesa" && statusToast}
    </main>
  );
}
