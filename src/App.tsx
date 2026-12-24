import { useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import {
  clamp,
  computePeaks,
  decodedMemoryBytes,
  formatMemory,
  formatTime,
  parseSecondsInput,
  validateRepeat,
  visualPosition,
  wallDuration,
} from "./lib/audioMath";
import type { LoopConfig } from "./lib/audioMath";
import {
  clampBpm,
  clickEventsInWindow,
  effectiveBpm,
  musicalPosition,
  playbackRateFor,
  tapTempoBpm,
} from "./lib/tempo";
import { detectSections } from "./lib/sectionDetection";
import type { TrackWindows } from "./lib/sectionDetection";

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
  duration: number;
  peaks: number[];
  memoryBytes: number;
};

type Marker = { id: string; name: string; time: number };

type Screen =
  | "abertura"
  | "inicio"
  | "multitracks"
  | "gravacao"
  | "projetos"
  | "configuracoes"
  | "pro";

type StatusKind = "success" | "error" | "info";
type Status = { kind: StatusKind; text: string } | null;

type TrackNodes = {
  gain: GainNode;
  pan: StereoPannerNode;
  analyser: AnalyserNode;
};

type Playback = {
  ctxStart: number;
  startAt: number;
  loop: LoopConfig | null;
  /** Duração total em segundos musicais (relógio real = wall / rate). */
  wall: number;
  longest: number;
  configKey: string;
  rate: number;
  originalBpm: number;
  beatsPerBar: number;
  subdivision: number;
  clickEnabled: boolean;
  offsetSeconds: number;
};

interface TempoSettings {
  originalBpm: number;
  targetBpm: number;
  beatsPerBar: number;
  subdivision: number;
  clickEnabled: boolean;
  clickVolume: number;
  offsetSeconds: number;
}

const GREEN = "#22c9a5";
const PANEL = "#1d2733";
const MAX_TRACKS = 18;
// Acima disso, avisa que o projeto pode pesar no celular/iPad (não bloqueia).
const MEMORY_WARN_BYTES = 1200 * 1024 * 1024;
const PROJECTS_KEY = "multimusic-projects";
const TEMPO_KEY = "multimusic-tempo";

const btn: CSSProperties = {
  background: GREEN,
  color: "#06120f",
  border: "none",
  borderRadius: 10,
  padding: "13px 16px",
  fontWeight: 800,
  cursor: "pointer",
};

const smallBtn: CSSProperties = { ...btn, padding: "10px 12px", fontSize: 13 };

const dangerBtn: CSSProperties = {
  ...smallBtn,
  background: "#a83f3f",
  color: "white",
};

const card: CSSProperties = {
  background: PANEL,
  border: "1px solid #344454",
  borderRadius: 14,
  padding: 15,
  marginBottom: 13,
  minWidth: 0,
};

const inputStyle: CSSProperties = {
  background: "#0b1118",
  color: "white",
  border: "1px solid #405163",
  borderRadius: 8,
  padding: 10,
  width: "100%",
  minHeight: 44,
};

const sectionTitle: CSSProperties = {
  fontSize: 18,
  fontWeight: 800,
  marginBottom: 12,
  color: GREEN,
};

const mutedText: CSSProperties = { color: "#a9bac5", fontSize: 13, lineHeight: 1.5 };

function newId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.floor(
    Math.random() * 1e9
  )}`;
}

function Meter({ value }: { value: number }) {
  const amount = clamp(value, 0, 1);
  return (
    <div
      aria-hidden="true"
      style={{
        display: "flex",
        gap: 2,
        height: 9,
        background: "#080c10",
        borderRadius: 5,
        overflow: "hidden",
        marginTop: 5,
      }}
    >
      {Array.from({ length: 24 }).map((_, i) => (
        <div
          key={i}
          style={{
            flex: 1,
            background:
              i / 24 < amount
                ? i >= 22
                  ? "#f04444"
                  : i >= 19
                  ? "#e9c84b"
                  : GREEN
                : "#26313c",
          }}
        />
      ))}
    </div>
  );
}

/** Waveform com picos reais do áudio decodificado (não é desenho decorativo). */
function Waveform({ peaks, active }: { peaks: number[]; active: boolean }) {
  return (
    <div
      aria-hidden="true"
      style={{
        display: "flex",
        alignItems: "center",
        gap: 2,
        height: 35,
        overflow: "hidden",
        opacity: active ? 1 : 0.75,
      }}
    >
      {peaks.map((peak, i) => (
        <div
          key={i}
          style={{
            flex: 1,
            minWidth: 2,
            height: `${Math.max(8, Math.round(peak * 100))}%`,
            borderRadius: 3,
            background: active ? GREEN : "#547183",
          }}
        />
      ))}
    </div>
  );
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

function writeSavedProjects(names: string[]): boolean {
  try {
    localStorage.setItem(PROJECTS_KEY, JSON.stringify(names));
    return true;
  } catch {
    return false;
  }
}

const DEFAULT_TEMPO: TempoSettings = {
  originalBpm: 120,
  targetBpm: 120,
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

export default function App() {
  const [screen, setScreen] = useState<Screen>("abertura");
  const [tracks, setTracks] = useState<Track[]>([]);
  const [projectName, setProjectName] = useState("Meu projeto");
  const [projects, setProjects] = useState<string[]>([]);
  const [position, setPosition] = useState(0);
  const [scrub, setScrub] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [paused, setPaused] = useState(false);
  const [volumeMaster, setVolumeMaster] = useState(1);
  const [masterMeter, setMasterMeter] = useState(0);
  const [trackMeters, setTrackMeters] = useState<Record<string, number>>({});
  const [markers, setMarkers] = useState<Marker[]>([]);
  const [status, setStatus] = useState<Status>(null);
  const [repeatEnabled, setRepeatEnabled] = useState(false);
  const [repeatSelectedOnly, setRepeatSelectedOnly] = useState(false);
  const [repeatStartInput, setRepeatStartInput] = useState("0");
  const [repeatEndInput, setRepeatEndInput] = useState("10");
  const [repeatCount, setRepeatCount] = useState("2");
  const [repeatFinish, setRepeatFinish] = useState<"continue" | "stop">("continue");
  const [importing, setImporting] = useState<{
    current: number;
    total: number;
    name: string;
  } | null>(null);
  const [importReport, setImportReport] = useState<string[]>([]);
  const [initialTempo] = useState<TempoSettings>(() => readTempoSettings());
  const [originalBpmInput, setOriginalBpmInput] = useState(
    String(initialTempo.originalBpm)
  );
  const [targetBpm, setTargetBpm] = useState(initialTempo.targetBpm);
  const [beatsPerBar, setBeatsPerBar] = useState(initialTempo.beatsPerBar);
  const [subdivision, setSubdivision] = useState(initialTempo.subdivision);
  const [clickEnabled, setClickEnabled] = useState(initialTempo.clickEnabled);
  const [clickVolume, setClickVolume] = useState(initialTempo.clickVolume);
  const [offsetInput, setOffsetInput] = useState(String(initialTempo.offsetSeconds));
  const [timeSignatureOpen, setTimeSignatureOpen] = useState(false);
  const [detectingSections, setDetectingSections] = useState(false);
  const [metronomePlaying, setMetronomePlaying] = useState(false);
  const [metronomeBeat, setMetronomeBeat] = useState(1);
  const [metronomeBar, setMetronomeBar] = useState(1);
  const [tapHint, setTapHint] = useState("");

  const audioContext = useRef<AudioContext | null>(null);
  const buffers = useRef<Map<string, AudioBuffer>>(new Map());
  const sourcesByTrack = useRef<Map<string, AudioBufferSourceNode[]>>(new Map());
  const nodes = useRef<Map<string, TrackNodes>>(new Map());
  const masterGainRef = useRef<GainNode | null>(null);
  const masterAnalyserRef = useRef<AnalyserNode | null>(null);
  const playback = useRef<Playback | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const scrubRef = useRef<number | null>(null);
  const meterBuffer = useRef<Float32Array>(new Float32Array(2048));
  const warnedConfigKey = useRef<string>("");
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
    () => (tracks.length ? Math.max(...tracks.map((t) => t.duration)) : 0),
    [tracks]
  );
  const repeatStart = parseSecondsInput(repeatStartInput);
  const repeatEnd = parseSecondsInput(repeatEndInput);
  const additionalRepeats =
    repeatCount === "infinite" ? Infinity : Number(repeatCount) || 0;
  const repeatValidation = useMemo(
    () =>
      validateRepeat({
        // Com 0 repetições adicionais a repetição está efetivamente desligada
        // e não deve bloquear o play por causa de A/B.
        enabled: repeatEnabled && additionalRepeats > 0,
        selectedOnly: repeatSelectedOnly,
        start: repeatStart,
        end: repeatEnd,
        longest: duration,
        tracks,
      }),
    [repeatEnabled, additionalRepeats, repeatSelectedOnly, repeatStart, repeatEnd, duration, tracks]
  );

  const parsedOriginalBpm = Number(originalBpmInput.replace(",", "."));
  const originalBpmValid =
    Number.isFinite(parsedOriginalBpm) &&
    parsedOriginalBpm >= 30 &&
    parsedOriginalBpm <= 300;
  const originalBpm = originalBpmValid ? Math.round(parsedOriginalBpm) : 120;
  const parsedOffset = parseSecondsInput(offsetInput);
  const offsetSeconds =
    parsedOffset !== null && parsedOffset >= 0 ? Math.min(30, parsedOffset) : 0;
  const playbackRate = playbackRateFor(originalBpm, targetBpm);
  const currentEffectiveBpm = Math.round(effectiveBpm(originalBpm, targetBpm));

  useEffect(() => {
    try {
      const settings: TempoSettings = {
        originalBpm,
        targetBpm,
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
  }, [originalBpm, targetBpm, beatsPerBar, subdivision, clickEnabled, clickVolume, offsetSeconds]);

  const showStatus = (kind: StatusKind, text: string) =>
    setStatus({ kind, text });

  const repeatConfigKey = () =>
    JSON.stringify({
      e: repeatEnabled,
      s: repeatSelectedOnly,
      a: repeatStart,
      b: repeatEnd,
      c: repeatCount,
      f: repeatFinish,
      ids: tracks.filter((t) => t.repeat).map((t) => t.id).sort(),
      bpmOriginal: originalBpm,
      bpmAlvo: targetBpm,
      compasso: beatsPerBar,
      subdivisao: subdivision,
      clique: clickEnabled,
      deslocamento: offsetSeconds,
    });

  const getAudioContext = (): AudioContext => {
    if (!audioContext.current) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      const context = new AC();
      const master = context.createGain();
      master.gain.value = volumeMaster;
      const analyser = context.createAnalyser();
      analyser.fftSize = 2048;
      master.connect(analyser);
      analyser.connect(context.destination);
      audioContext.current = context;
      masterGainRef.current = master;
      masterAnalyserRef.current = analyser;
    }
    return audioContext.current;
  };

  useEffect(() => {
    const timer = setTimeout(() => setScreen("inicio"), 2500);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    const { names, error } = readSavedProjects();
    setProjects(names);
    if (error) {
      showStatus(
        "error",
        "Os nomes de projetos salvos neste dispositivo estavam corrompidos e foram ignorados."
      );
    }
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

  // Volume/pan/mute/solo ao vivo: todas as faixas têm fonte criada e o
  // mute/solo é aplicado no gain, então mudar durante o play funciona.
  useEffect(() => {
    const context = audioContext.current;
    if (!context) return;
    const hasSolo = tracks.some((t) => t.solo && !t.mute);
    tracks.forEach((track) => {
      const current = nodes.current.get(track.id);
      if (!current) return;
      const audible = !track.mute && (!hasSolo || track.solo);
      current.gain.gain.setTargetAtTime(
        audible ? track.volume : 0,
        context.currentTime,
        0.02
      );
      current.pan.pan.setTargetAtTime(track.pan, context.currentTime, 0.02);
    });
  }, [tracks]);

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
        loop: pb.loop,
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
        "As faixas estão tocando: use o clique sincronizado do card TEMPO / BPM, ou pause para usar o metrônomo sozinho."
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
    const bpm = targetBpm;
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

  const stopSources = () => {
    stopClickScheduler();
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
    nodes.current.forEach((n) => {
      try {
        n.gain.disconnect();
        n.pan.disconnect();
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

  const currentVisualPosition = (): number => {
    const pb = playback.current;
    const context = audioContext.current;
    if (!pb || !context) return position;
    const elapsedMusical = (context.currentTime - pb.ctxStart) * pb.rate;
    return clamp(visualPosition(elapsedMusical, pb.startAt, pb.loop), 0, pb.longest);
  };

  const finishPlayback = () => {
    const pb = playback.current;
    const stoppedAtB =
      pb?.loop && pb.loop.finish === "stop" && pb.loop.additional > 0;
    const endPosition = stoppedAtB && pb?.loop ? pb.loop.end : 0;
    stopSources();
    setPlaying(false);
    setPaused(false);
    setPosition(endPosition);
    showStatus(
      "success",
      stoppedAtB
        ? "Repetições concluídas — parado no ponto B."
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

  // Atualização de posição/meters a ~10fps (não a 60fps).
  const tickRef = useRef<() => void>(() => undefined);
  tickRef.current = () => {
    const pb = playback.current;
    const context = audioContext.current;
    if (!pb || !context) return;
    const elapsedMusical = (context.currentTime - pb.ctxStart) * pb.rate;
    if (Number.isFinite(pb.wall) && elapsedMusical >= pb.wall) {
      finishPlayback();
      return;
    }
    setPosition(
      clamp(visualPosition(elapsedMusical, pb.startAt, pb.loop), 0, pb.longest)
    );
    const meters: Record<string, number> = {};
    nodes.current.forEach((n, id) => {
      meters[id] = rmsLevel(n.analyser);
    });
    setTrackMeters(meters);
    setMasterMeter(rmsLevel(masterAnalyserRef.current));
  };

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => tickRef.current(), 100);
    return () => clearInterval(id);
  }, [playing]);

  const updateTrack = (id: string, changes: Partial<Track>) => {
    setTracks((old) => old.map((t) => (t.id === id ? { ...t, ...changes } : t)));
  };

  const importFiles = async (files: FileList | null) => {
    try {
      if (!files || files.length === 0) return;
      if (importing) return;

      const all = Array.from(files);
      const available = MAX_TRACKS - tracks.length;
      const report: string[] = [];
      if (available <= 0) {
        showStatus("error", `Limite de ${MAX_TRACKS} faixas atingido. Remova uma faixa para importar outra.`);
        return;
      }

      const wavFiles = all.filter((f) => f.name.toLowerCase().endsWith(".wav"));
      all
        .filter((f) => !f.name.toLowerCase().endsWith(".wav"))
        .forEach((f) => report.push(`“${f.name}” recusado: não é um arquivo .wav.`));
      const toImport = wavFiles.slice(0, available);
      wavFiles
        .slice(available)
        .forEach((f) =>
          report.push(`“${f.name}” não importado: limite de ${MAX_TRACKS} faixas.`)
        );
      if (toImport.length === 0) {
        setImportReport(report);
        showStatus("error", "Nenhum arquivo WAV válido foi selecionado. Veja os motivos abaixo do botão de importar.");
        return;
      }

      if (playing) {
        const pos = currentVisualPosition();
        stopSources();
        setPlaying(false);
        setPaused(true);
        setPosition(pos);
      }

      const context = getAudioContext();
      const newTracks: Track[] = [];
      const usedNames = new Set(tracks.map((t) => t.name.toLowerCase()));

      // Decodifica já na importação: arquivo inválido é recusado aqui,
      // sem derrubar as faixas válidas nem falhar só na hora do play.
      for (let i = 0; i < toImport.length; i++) {
        const file = toImport[i];
        setImporting({ current: i + 1, total: toImport.length, name: file.name });
        if (file.size === 0) {
          report.push(`“${file.name}” recusado: arquivo vazio.`);
          continue;
        }
        try {
          const data = await file.arrayBuffer();
          const buffer = await context.decodeAudioData(data.slice(0));
          if (buffer.duration <= 0) {
            report.push(`“${file.name}” recusado: duração zero.`);
            continue;
          }
          const baseName = file.name.replace(/\.[^/.]+$/, "") || "Faixa";
          let name = baseName;
          let suffix = 2;
          while (usedNames.has(name.toLowerCase())) {
            name = `${baseName} (${suffix})`;
            suffix += 1;
          }
          usedNames.add(name.toLowerCase());
          const channels = Array.from(
            { length: buffer.numberOfChannels },
            (_, ch) => buffer.getChannelData(ch)
          );
          const track: Track = {
            id: newId(),
            file,
            name,
            sourceName: baseName,
            volume: 1,
            pan: 0,
            mute: false,
            solo: false,
            repeat: false,
            duration: buffer.duration,
            peaks: computePeaks(channels),
            memoryBytes: decodedMemoryBytes(buffer.length, buffer.numberOfChannels),
          };
          buffers.current.set(track.id, buffer);
          newTracks.push(track);
        } catch {
          report.push(
            `“${file.name}” recusado: não foi possível decodificar (arquivo corrompido ou formato interno não suportado pelo navegador).`
          );
        }
      }

      if (newTracks.length > 0) {
        setTracks((old) => [...old, ...newTracks].slice(0, MAX_TRACKS));
      }
      setImportReport(report);
      const totalMemory =
        tracks.reduce((sum, t) => sum + t.memoryBytes, 0) +
        newTracks.reduce((sum, t) => sum + t.memoryBytes, 0);
      const memoryWarning =
        newTracks.length > 0 && totalMemory > MEMORY_WARN_BYTES
          ? ` Atenção: as faixas usam cerca de ${formatMemory(totalMemory)} de memória; em celular/iPad isso pode travar. Se travar, remova faixas ou use arquivos mais curtos.`
          : "";
      if (newTracks.length > 0 && report.length === 0 && !memoryWarning) {
        showStatus("success", `${newTracks.length} faixa(s) importada(s) e pronta(s) para tocar.`);
      } else if (newTracks.length > 0 && report.length === 0) {
        showStatus("info", `${newTracks.length} faixa(s) importada(s).${memoryWarning}`);
      } else if (newTracks.length > 0) {
        showStatus(
          "info",
          `${newTracks.length} faixa(s) importada(s); ${report.length} arquivo(s) recusado(s). Motivos abaixo do botão de importar.${memoryWarning}`
        );
      } else {
        showStatus("error", "Nenhuma faixa foi importada. Veja os motivos abaixo do botão de importar.");
      }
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
    if (playing) {
      const pos = currentVisualPosition();
      stopSources();
      setPlaying(false);
      setPaused(true);
      setPosition(pos);
    }
    buffers.current.delete(track.id);
    const remaining = tracks.filter((t) => t.id !== track.id);
    setTracks(remaining);
    const newLongest = remaining.length
      ? Math.max(...remaining.map((t) => t.duration))
      : 0;
    if (position > newLongest) setPosition(newLongest);
    if (remaining.length === 0) {
      setPaused(false);
      setPosition(0);
    }
    showStatus("info", `Faixa “${track.name}” removida.`);
  };

  const playAudio = async (
    startOverride?: number,
    reason?: string
  ): Promise<void> => {
    if (tracks.length === 0) {
      showStatus("error", "Importe pelo menos uma faixa WAV para tocar.");
      return;
    }
    if (repeatEnabled && repeatValidation.errors.length > 0) {
      showStatus("error", `Repetição A/B inválida: ${repeatValidation.errors[0]}`);
      return;
    }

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

    const loop: LoopConfig | null =
      repeatEnabled && repeatStart !== null && repeatEnd !== null && additionalRepeats > 0
        ? {
            start: repeatStart,
            end: repeatEnd,
            additional: additionalRepeats,
            finish: repeatFinish,
          }
        : null;
    if (loop && startAt >= loop.end) startAt = loop.start;

    const context = getAudioContext();
    try {
      await context.resume();
    } catch {
      showStatus("error", "O navegador bloqueou o áudio. Toque em TOCAR novamente.");
      return;
    }

    stopMetronome();
    stopSources();
    const rate = playbackRate;
    const hasSolo = tracks.some((t) => t.solo && !t.mute);
    const ctxStart = context.currentTime + 0.05;
    const wallTracks: { duration: number; canRepeat: boolean }[] = [];

    tracks.forEach((track) => {
      const buffer = buffers.current.get(track.id);
      if (!buffer) return;
      const gain = context.createGain();
      const pan = context.createStereoPanner();
      const analyser = context.createAnalyser();
      analyser.fftSize = 2048;
      const audible = !track.mute && (!hasSolo || track.solo);
      gain.gain.value = audible ? track.volume : 0;
      pan.pan.value = track.pan;
      gain.connect(pan);
      pan.connect(analyser);
      analyser.connect(masterGainRef.current!);
      nodes.current.set(track.id, { gain, pan, analyser });

      const canRepeat =
        !!loop &&
        (!repeatSelectedOnly || track.repeat) &&
        loop.end <= buffer.duration;
      wallTracks.push({ duration: buffer.duration, canRepeat });

      const sources: AudioBufferSourceNode[] = [];
      if (startAt < buffer.duration) {
        const source = context.createBufferSource();
        source.buffer = buffer;
        source.playbackRate.value = rate;
        source.connect(gain);
        if (canRepeat && loop) {
          source.loop = true;
          source.loopStart = loop.start;
          source.loopEnd = loop.end;
          if (Number.isFinite(loop.additional)) {
            const endElapsed =
              loop.end - startAt +
              loop.additional * (loop.end - loop.start);
            // endElapsed é tempo musical; no relógio real divide pela taxa.
            source.stop(ctxStart + endElapsed / rate);
            if (loop.finish === "continue" && loop.end < buffer.duration) {
              // Continuação pelo mesmo gain/pan: volume, pan, mute e solo
              // ao vivo valem também para o trecho depois do B.
              const continuation = context.createBufferSource();
              continuation.buffer = buffer;
              continuation.playbackRate.value = rate;
              continuation.connect(gain);
              continuation.start(ctxStart + endElapsed / rate, loop.end);
              sources.push(continuation);
            }
          }
        }
        source.start(ctxStart, startAt);
        sources.push(source);
      }
      sourcesByTrack.current.set(track.id, sources);
    });

    playback.current = {
      ctxStart,
      startAt,
      loop,
      wall: wallDuration(startAt, wallTracks, loop),
      longest,
      configKey: repeatConfigKey(),
      rate,
      originalBpm,
      beatsPerBar,
      subdivision,
      clickEnabled,
      offsetSeconds,
    };
    startClickScheduler(context, playback.current);
    setPosition(startAt);
    setPlaying(true);
    setPaused(false);
    showStatus(
      "info",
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
  const repeatKeyNow = repeatConfigKey();
  useEffect(() => {
    if (!playing || !playback.current) return;
    if (playback.current.configKey === repeatKeyNow) return;
    if (repeatEnabled && repeatValidation.errors.length > 0) {
      if (warnedConfigKey.current !== repeatKeyNow) {
        warnedConfigKey.current = repeatKeyNow;
        showStatus(
          "error",
          `Nova configuração inválida (${repeatValidation.errors[0]}) A reprodução atual foi mantida.`
        );
      }
      return;
    }
    const timer = setTimeout(() => {
      const pos = currentVisualPosition();
      void playAudioRef.current(
        pos,
        `Configuração atualizada — reprodução reiniciada de ${formatTime(pos)}.`
      );
    }, 800);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repeatKeyNow, playing]);

  const startMetronomeRef = useRef(startMetronome);
  startMetronomeRef.current = startMetronome;
  useEffect(() => {
    if (!metronomePlayingRef.current) return;
    const timer = setTimeout(() => {
      if (metronomePlayingRef.current) void startMetronomeRef.current();
    }, 700);
    return () => clearTimeout(timer);
  }, [targetBpm, beatsPerBar, subdivision]);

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

  const commitSeek = (value: number) => {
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
    if (playing) {
      void playAudio(value, `Posição alterada para ${formatTime(value)}.`);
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

  // Deteccao automatica de secoes: heuristica de energia/atividade sobre os
  // buffers ja decodificados. O resultado e sugestao editavel, nao certeza.
  const detectSectionsAutomatically = async () => {
    if (tracks.length === 0 || detectingSections) return;
    if (
      markers.length > 0 &&
      !window.confirm(
        "Detectar seções automaticamente substitui os marcadores atuais pelas sugestões do app. Continuar?"
      )
    ) {
      return;
    }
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
      setMarkers(
        sections.map((section) => ({
          id: newId(),
          name: section.name,
          time: section.time,
        }))
      );
      showStatus(
        sections.length > 1 ? "success" : "info",
        sections.length > 1
          ? `${sections.length} seções sugeridas automaticamente (${sections
              .map((section) => section.name)
              .join(", ")}). São sugestões pela energia das faixas: confira, renomeie ou exclua os marcadores que não combinarem.`
          : "Não encontrei fronteiras claras entre seções nesta música, então criei só uma sugestão inicial. Você pode criar os marcadores manualmente nos botões acima."
      );
    } catch {
      showStatus("error", "A análise das seções falhou. Tente de novo ou crie os marcadores manualmente.");
    } finally {
      setDetectingSections(false);
    }
  };

  const saveProjectName = () => {
    const name = projectName.trim();
    if (!name) {
      showStatus("error", "Dê um nome ao projeto antes de salvar.");
      return;
    }
    const { names, error } = readSavedProjects();
    if (error) {
      showStatus("error", "Os nomes salvos estavam corrompidos; salvando a partir de uma lista nova.");
    }
    const updated = Array.from(new Set([...names, name]));
    if (!writeSavedProjects(updated)) {
      showStatus("error", "Não foi possível salvar neste dispositivo (armazenamento indisponível).");
      return;
    }
    setProjects(updated);
    setProjectName(name);
    showStatus(
      "success",
      `Nome “${name}” salvo neste dispositivo. Atenção: só o nome é salvo — os arquivos WAV não são guardados e precisam ser importados de novo ao abrir.`
    );
  };

  const deleteProjectName = (name: string) => {
    if (!window.confirm(`Excluir o nome de projeto “${name}” deste dispositivo?`)) return;
    const updated = projects.filter((n) => n !== name);
    if (!writeSavedProjects(updated)) {
      showStatus("error", "Não foi possível excluir (armazenamento indisponível).");
      return;
    }
    setProjects(updated);
    showStatus("info", `Nome de projeto “${name}” excluído.`);
  };

  const newProject = () => {
    const hasWork = tracks.length > 0 || markers.length > 0;
    if (
      hasWork &&
      !window.confirm(
        "Criar um novo projeto apaga as faixas e marcadores da sessão atual (os nomes salvos continuam). Continuar?"
      )
    ) {
      return;
    }
    stopMetronome();
    stopSources();
    buffers.current.clear();
    setTracks([]);
    setMarkers([]);
    setPosition(0);
    setScrub(null);
    scrubRef.current = null;
    setPlaying(false);
    setPaused(false);
    setRepeatEnabled(false);
    setRepeatSelectedOnly(false);
    setRepeatStartInput("0");
    setRepeatEndInput("10");
    setRepeatCount("2");
    setRepeatFinish("continue");
    setVolumeMaster(1);
    setImportReport([]);
    setProjectName("Meu projeto");
    if (fileInputRef.current) fileInputRef.current.value = "";
    showStatus("success", "Novo projeto criado, tudo zerado.");
  };

  const duplicateProject = () => {
    const base = projectName.trim() || "Meu projeto";
    const existing = new Set(projects.map((n) => n.toLowerCase()));
    let candidate = `${base} - cópia`;
    let suffix = 2;
    while (existing.has(candidate.toLowerCase())) {
      candidate = `${base} - cópia ${suffix}`;
      suffix += 1;
    }
    const updated = [...projects, candidate];
    if (!writeSavedProjects(updated)) {
      showStatus("error", "Não foi possível duplicar (armazenamento indisponível).");
      return;
    }
    setProjects(updated);
    setProjectName(candidate);
    showStatus(
      "success",
      `Projeto duplicado como “${candidate}” (nome salvo neste dispositivo; as faixas atuais continuam carregadas nesta sessão).`
    );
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

  const goTo = (destination: Screen) => {
    if (destination !== "multitracks") stopMetronome();
    if (destination !== "multitracks" && playing) {
      const pos = currentVisualPosition();
      stopSources();
      setPlaying(false);
      setPaused(true);
      setPosition(pos);
      showStatus("info", `Reprodução pausada em ${formatTime(pos)} ao sair do mixer.`);
    }
    if (destination === "projetos") {
      const { names, error } = readSavedProjects();
      setProjects(names);
      if (error) {
        showStatus("error", "Os nomes de projetos salvos estavam corrompidos e foram ignorados.");
      }
    }
    setScreen(destination);
  };

  const displayPosition = scrub ?? position;
  const currentMusical = musicalPosition(
    displayPosition,
    originalBpm,
    beatsPerBar,
    offsetSeconds
  );
  const loopTotalMusical =
    repeatEnabled &&
    repeatValidation.errors.length === 0 &&
    repeatStart !== null &&
    repeatEnd !== null &&
    additionalRepeats > 0
      ? wallDuration(
          0,
          tracks.map((t) => ({
            duration: t.duration,
            canRepeat:
              (!repeatSelectedOnly || t.repeat) && repeatEnd <= t.duration,
          })),
          {
            start: repeatStart,
            end: repeatEnd,
            additional: additionalRepeats,
            finish: repeatFinish,
          }
        )
      : null;
  const loopTotalFromStart =
    loopTotalMusical === null
      ? null
      : Number.isFinite(loopTotalMusical)
      ? loopTotalMusical / playbackRate
      : loopTotalMusical;

  const menuItems: { label: string; destination: Screen; description: string }[] = [
    {
      label: "USAR MULTITRACKS",
      destination: "multitracks",
      description: "Importe e mixe suas faixas WAV.",
    },
    {
      label: "CRIAÇÃO DE FAIXAS",
      destination: "gravacao",
      description: "Em desenvolvimento — a gravação ainda não funciona nesta versão.",
    },
    {
      label: "PROJETOS SALVOS",
      destination: "projetos",
      description: "Nomes de projetos guardados neste dispositivo (sem os arquivos WAV).",
    },
    {
      label: "CONHECER MULTIMUSIC PRO",
      destination: "pro",
      description: "Em desenvolvimento — ainda não há versão Pro para assinar.",
    },
    {
      label: "CONFIGURAÇÕES",
      destination: "configuracoes",
      description: "Limites do app e dados guardados neste dispositivo.",
    },
  ];

  return (
    <main className="app-shell">
      <header
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 10,
          borderBottom: "1px solid #344454",
          paddingBottom: 12,
          marginBottom: 18,
        }}
      >
        <div>
          <div style={{ fontWeight: 900, letterSpacing: 2 }}>
            MULTIMUSIC <span style={{ color: GREEN }}>STUDIO</span>
          </div>
          <small style={{ color: "#8da0ae" }}>SUA MÚSICA. SEU ESTÚDIO.</small>
        </div>
        {screen !== "abertura" && screen !== "inicio" && (
          <button style={smallBtn} onClick={() => goTo("inicio")} aria-label="Voltar ao menu inicial">
            MENU
          </button>
        )}
      </header>

      {screen === "abertura" && (
        <section
          style={{
            minHeight: "70vh",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            textAlign: "center",
            gap: 8,
          }}
        >
          <div aria-hidden="true" style={{ display: "flex", gap: 5, height: 90, alignItems: "center" }}>
            {Array.from({ length: 31 }).map((_, i) => (
              <div
                key={i}
                className="wave-bars"
                style={{
                  width: 5,
                  height: `${20 + ((i * 19) % 75)}%`,
                  background: GREEN,
                  borderRadius: 8,
                  animationDelay: `${i * 0.035}s`,
                }}
              />
            ))}
          </div>
          <h1 style={{ fontSize: 30, letterSpacing: 3, margin: 0 }}>MULTIMUSIC</h1>
          <h2 style={{ color: GREEN, margin: 0 }}>STUDIO</h2>
          <p style={{ color: "#9aabb8" }}>SUA MÚSICA. SEU ESTÚDIO.</p>
          <button style={btn} onClick={() => setScreen("inicio")} autoFocus>
            PULAR ABERTURA
          </button>
        </section>
      )}

      {screen === "inicio" && (
        <section>
          <h2 style={sectionTitle}>O que você deseja fazer?</h2>
          <div className="menu-grid">
            {menuItems.map((item) => (
              <button
                key={item.destination}
                onClick={() => goTo(item.destination)}
                style={{
                  ...card,
                  marginBottom: 0,
                  color: "white",
                  textAlign: "left",
                  cursor: "pointer",
                  display: "block",
                  width: "100%",
                }}
              >
                <div style={{ color: GREEN, fontWeight: 900 }}>{item.label}</div>
                <small style={{ color: "#a5b4c0" }}>{item.description}</small>
              </button>
            ))}
          </div>
        </section>
      )}

      {screen === "multitracks" && (
        <section>
          <h2 style={sectionTitle}>MIXER MULTITRACK</h2>

          <div style={card}>
            <label htmlFor="project-name">Nome do projeto</label>
            <input
              id="project-name"
              style={{ ...inputStyle, marginTop: 7 }}
              value={projectName}
              maxLength={80}
              onChange={(e) => setProjectName(e.target.value)}
            />
            <div style={{ display: "flex", gap: 7, flexWrap: "wrap", marginTop: 10 }}>
              <button style={smallBtn} onClick={newProject}>NOVO</button>
              <button style={smallBtn} onClick={saveProjectName}>SALVAR NOME</button>
              <button style={smallBtn} onClick={duplicateProject}>DUPLICAR</button>
              <button style={smallBtn} onClick={shareProject}>COMPARTILHAR</button>
            </div>
            <p style={{ ...mutedText, marginBottom: 0 }}>
              Salvar guarda <strong>só o nome</strong>, neste dispositivo. Os arquivos WAV
              não são salvos: ao abrir o projeto depois, importe as faixas de novo.
            </p>
          </div>

          <div style={card}>
            <button
              style={{ ...btn, width: "100%" }}
              onClick={() => fileInputRef.current?.click()}
              disabled={!!importing || tracks.length >= MAX_TRACKS}
            >
              {importing
                ? `IMPORTANDO ${importing.current} DE ${importing.total}...`
                : "＋ IMPORTAR FAIXAS WAV"}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".wav,audio/wav,audio/x-wav"
              multiple
              style={{ display: "none" }}
              aria-label="Selecionar arquivos WAV"
              onChange={(e) => void importFiles(e.target.files)}
            />
            <div style={{ marginTop: 10, color: "#a9bac5", fontSize: 13 }}>
              {tracks.length} de {MAX_TRACKS} faixas carregadas
              {tracks.length >= MAX_TRACKS ? " — limite atingido, remova uma faixa para importar outra." : ""}
              {tracks.length > 0
                ? ` · memória estimada das faixas: ${formatMemory(
                    tracks.reduce((sum, t) => sum + t.memoryBytes, 0)
                  )}`
                : ""}
            </div>
            {tracks.reduce((sum, t) => sum + t.memoryBytes, 0) > MEMORY_WARN_BYTES && (
              <div style={{ marginTop: 6, color: "#e9c84b", fontSize: 13 }}>
                Projeto pesado para celular/iPad: se o navegador travar ou fechar,
                remova algumas faixas ou use arquivos mais curtos.
              </div>
            )}
            {importing && (
              <div style={{ marginTop: 8 }}>
                <div
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={importing.total}
                  aria-valuenow={importing.current}
                  aria-label={`Importando ${importing.name}`}
                  style={{ height: 10, background: "#080c10", borderRadius: 5, overflow: "hidden" }}
                >
                  <div
                    style={{
                      height: "100%",
                      width: `${Math.round((importing.current / importing.total) * 100)}%`,
                      background: GREEN,
                    }}
                  />
                </div>
                <small style={mutedText}>Lendo “{importing.name}”...</small>
              </div>
            )}
            {importReport.length > 0 && (
              <div
                style={{
                  marginTop: 10,
                  background: "#2b2113",
                  border: "1px solid #8a6d2f",
                  borderRadius: 9,
                  padding: 10,
                }}
              >
                <strong style={{ color: "#f0d48a", fontSize: 13 }}>
                  Arquivos recusados na última importação:
                </strong>
                <ul style={{ margin: "6px 0", paddingLeft: 18, fontSize: 13, lineHeight: 1.5 }}>
                  {importReport.map((line, i) => (
                    <li key={i}>{line}</li>
                  ))}
                </ul>
                <button style={smallBtn} onClick={() => setImportReport([])}>
                  ENTENDI
                </button>
              </div>
            )}
          </div>

          <div style={card}>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <label htmlFor="master-volume"><strong>MASTER</strong></label>
              <strong style={{ color: GREEN }}>{Math.round(volumeMaster * 100)}%</strong>
            </div>
            <Meter value={masterMeter} />
            <input
              id="master-volume"
              type="range"
              min="0"
              max="1"
              step="0.01"
              value={volumeMaster}
              onChange={(e) => setVolumeMaster(Number(e.target.value))}
            />
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <button style={smallBtn} onClick={() => setVolumeMaster(1)}>
                VOLUME 100%
              </button>
              <span style={{ fontSize: 12, color: "#9aabb8" }}>L / R STEREO</span>
            </div>
          </div>

          <div style={card}>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <label htmlFor="timeline"><strong>LINHA DO TEMPO</strong></label>
              <strong style={{ color: GREEN }}>
                {formatTime(displayPosition)} / {formatTime(duration)}
              </strong>
            </div>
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
            <small style={mutedText}>
              Arraste e solte para ir até a posição — a reprodução só muda ao soltar.
              {(clickEnabled || playbackRate !== 1) && tracks.length > 0
                ? ` Compasso ${currentMusical.bar} · tempo ${currentMusical.beat} de ${beatsPerBar}.`
                : ""}
            </small>
            <div style={{ marginTop: 10 }}>
              <button
                style={{ ...btn, width: "100%" }}
                disabled={tracks.length === 0 || detectingSections}
                onClick={() => void detectSectionsAutomatically()}
                aria-label="Detectar seções da música automaticamente"
              >
                {detectingSections
                  ? "ANALISANDO AS FAIXAS..."
                  : "✨ DETECTAR SEÇÕES AUTOMATICAMENTE"}
              </button>
              <p style={{ ...mutedText, marginBottom: 0 }}>
                O app analisa a energia das faixas e <strong>sugere</strong> onde ficam
                intro, verso, refrão, ponte e final. É uma estimativa: confira e ajuste
                os marcadores, que continuam editáveis e removíveis.
              </p>
            </div>
            <div style={{ display: "flex", gap: 7, flexWrap: "wrap", marginTop: 10 }}>
              {["INTRO", "VERSO", "PRÉ-REFRÃO", "REFRÃO", "PONTE", "FINAL"].map((name) => (
                <button
                  key={name}
                  style={smallBtn}
                  disabled={tracks.length === 0}
                  onClick={() => addMarker(name)}
                  aria-label={`Criar marcador ${name} na posição atual`}
                >
                  + {name}
                </button>
              ))}
            </div>
            {markers.map((marker) => (
              <div key={marker.id} className="marker-row">
                <label htmlFor={`marker-${marker.id}`} style={{ position: "absolute", left: -9999 }}>
                  Nome do marcador em {formatTime(marker.time)}
                </label>
                <input
                  id={`marker-${marker.id}`}
                  style={inputStyle}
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
                  style={smallBtn}
                  onClick={() => void playAudio(marker.time)}
                  aria-label={`Tocar a partir do marcador ${marker.name} em ${formatTime(marker.time)}`}
                >
                  ▶ {formatTime(marker.time)}
                </button>
                <button
                  style={dangerBtn}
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

          <div style={card}>
            <h3 style={{ color: GREEN, marginTop: 0 }}>TEMPO / BPM</h3>
            <p style={{ ...mutedText, marginTop: 0 }}>
              Informe o BPM original da música e escolha o BPM alvo: as faixas
              tocam mais rápido ou mais devagar de verdade. Nesta versão o tom
              muda junto, como numa fita acelerada — manter o tom é evolução futura.
            </p>

            <div className="tempo-grid">
              <div>
                <label htmlFor="bpm-original">BPM original da música</label>
                <input
                  id="bpm-original"
                  style={inputStyle}
                  type="text"
                  inputMode="numeric"
                  value={originalBpmInput}
                  onChange={(e) => setOriginalBpmInput(e.target.value)}
                  onBlur={() => {
                    if (!originalBpmValid) {
                      setOriginalBpmInput("120");
                      showStatus(
                        "info",
                        "BPM original inválido; voltei para 120. Use um valor entre 30 e 300."
                      );
                    } else {
                      setOriginalBpmInput(String(originalBpm));
                    }
                  }}
                  aria-describedby="bpm-original-help"
                />
                <small id="bpm-original-help" style={mutedText}>
                  {originalBpmValid
                    ? "É o andamento em que as faixas foram gravadas."
                    : "Use um valor entre 30 e 300."}
                </small>
              </div>
              <div>
                <span id="time-signature-label">Compasso</span>
                <button
                  style={{ ...btn, width: "100%", marginTop: 4 }}
                  onClick={() => setTimeSignatureOpen((open) => !open)}
                  aria-expanded={timeSignatureOpen}
                  aria-labelledby="time-signature-label"
                  aria-label={`Compasso atual ${beatsPerBar} por 4. Toque para escolher outro compasso`}
                >
                  {beatsPerBar}/4 {timeSignatureOpen ? "▲" : "▼"}
                </button>
                <small style={mutedText}>
                  Tempos por compasso, como 3/4, 4/4, 5/4 ou 6/4.
                </small>
              </div>
              <div>
                <span id="subdivision-label">Subdivisão do clique</span>
                <div
                  role="group"
                  aria-labelledby="subdivision-label"
                  style={{ display: "flex", gap: 6, marginTop: 4, flexWrap: "wrap" }}
                >
                  {[
                    { value: 1, label: "1", name: "semínima, um clique por tempo" },
                    { value: 2, label: "2", name: "colcheias, dois cliques por tempo" },
                    { value: 3, label: "3", name: "tercina, três cliques por tempo" },
                    { value: 4, label: "4", name: "semicolcheias, quatro cliques por tempo" },
                  ].map((option) => (
                    <button
                      key={option.value}
                      style={{
                        ...smallBtn,
                        flex: "1 1 52px",
                        background: subdivision === option.value ? GREEN : "#344454",
                        color: subdivision === option.value ? "#06120f" : "white",
                      }}
                      aria-pressed={subdivision === option.value}
                      aria-label={`Subdivisão ${option.name}`}
                      onClick={() => setSubdivision(option.value)}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
                <small style={mutedText}>Cliques por tempo: 1, 2, 3 ou 4.</small>
              </div>
            </div>

            {timeSignatureOpen && (
              <div
                style={{
                  marginTop: 12,
                  background: "#141d27",
                  border: "1px solid #405163",
                  borderRadius: 12,
                  padding: 12,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 8,
                  }}
                >
                  <strong>Escolha o compasso</strong>
                  <button
                    style={smallBtn}
                    onClick={() => setTimeSignatureOpen(false)}
                    aria-label="Fechar seleção de compasso"
                  >
                    FECHAR ✕
                  </button>
                </div>
                <div
                  className="time-signature-grid"
                  role="group"
                  aria-label="Compassos de 1 por 4 até 16 por 4"
                >
                  {Array.from({ length: 16 }, (_, i) => i + 1).map((beats) => (
                    <button
                      key={beats}
                      style={{
                        ...smallBtn,
                        background: beatsPerBar === beats ? GREEN : "#344454",
                        color: beatsPerBar === beats ? "#06120f" : "white",
                      }}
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

            <div className="bpm-target">
              <div style={{ color: "#a9bac5", fontSize: 13, fontWeight: 800 }}>
                BPM ALVO
              </div>
              <div className="bpm-target-value" aria-live="polite">
                {targetBpm}
              </div>
              <label htmlFor="bpm-target-slider" style={{ position: "absolute", left: -9999 }}>
                BPM alvo, de 30 a 300
              </label>
              <input
                id="bpm-target-slider"
                type="range"
                min="30"
                max="300"
                step="1"
                value={targetBpm}
                onChange={(e) => setTargetBpm(clampBpm(Number(e.target.value)))}
                aria-valuetext={`${targetBpm} BPM`}
              />
              <div className="bpm-buttons">
                <button style={smallBtn} onClick={() => setTargetBpm((bpm) => clampBpm(bpm - 5))} aria-label="Diminuir BPM alvo em 5">
                  −5
                </button>
                <button style={smallBtn} onClick={() => setTargetBpm((bpm) => clampBpm(bpm - 1))} aria-label="Diminuir BPM alvo em 1">
                  −1
                </button>
                <button style={smallBtn} onClick={() => setTargetBpm((bpm) => clampBpm(bpm + 1))} aria-label="Aumentar BPM alvo em 1">
                  +1
                </button>
                <button style={smallBtn} onClick={() => setTargetBpm((bpm) => clampBpm(bpm + 5))} aria-label="Aumentar BPM alvo em 5">
                  +5
                </button>
                <button style={smallBtn} onClick={() => setTargetBpm((bpm) => clampBpm(bpm / 2))} aria-label="Dividir BPM alvo por 2">
                  ÷2
                </button>
                <button style={smallBtn} onClick={() => setTargetBpm((bpm) => clampBpm(bpm * 2))} aria-label="Dobrar BPM alvo">
                  ×2
                </button>
              </div>
              <div className="bpm-buttons">
                <button style={{ ...btn, flex: "1 1 180px" }} onClick={handleTapTempo} aria-label="Tocar no ritmo para definir o BPM alvo">
                  👆 TOCAR NO RITMO
                </button>
                <button
                  style={{ ...smallBtn, flex: "1 1 180px" }}
                  onClick={() => {
                    setTargetBpm(originalBpm);
                    setTapHint("");
                  }}
                >
                  VOLTAR AO BPM ORIGINAL
                </button>
              </div>
              {tapHint && <p style={{ ...mutedText, marginBottom: 0 }}>{tapHint}</p>}
              <p style={{ ...mutedText, marginBottom: 0 }}>
                Velocidade de reprodução:{" "}
                <strong style={{ color: GREEN }}>
                  {playbackRate.toFixed(2).replace(".", ",")}×
                </strong>{" "}
                (tocando a cerca de {currentEffectiveBpm} BPM
                {currentEffectiveBpm !== targetBpm
                  ? ", limitado à faixa segura de 0,5× a 2×"
                  : ""}
                ). Mudar o tempo durante o play reinicia da posição atual.
              </p>
            </div>

            <label className="check-label" htmlFor="click-enabled" style={{ marginTop: 8 }}>
              <input
                id="click-enabled"
                type="checkbox"
                checked={clickEnabled}
                onChange={(e) => setClickEnabled(e.target.checked)}
              />
              CLIQUE DE METRÔNOMO JUNTO COM AS FAIXAS
            </label>
            <div className="tempo-grid">
              <div>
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
              </div>
              <div>
                <label htmlFor="first-beat-offset">
                  Primeiro tempo começa em (segundos)
                </label>
                <input
                  id="first-beat-offset"
                  style={inputStyle}
                  type="text"
                  inputMode="decimal"
                  value={offsetInput}
                  onChange={(e) => setOffsetInput(e.target.value)}
                  onBlur={() => setOffsetInput(String(offsetSeconds))}
                />
                <small style={mutedText}>
                  Use se a música tem uma introdução antes do tempo 1.
                </small>
              </div>
            </div>
            {(clickEnabled || playbackRate !== 1) && tracks.length > 0 && (
              <p style={mutedText} aria-live="off">
                Agora: compasso {currentMusical.bar}, tempo {currentMusical.beat} de{" "}
                {beatsPerBar} ({beatsPerBar}/4).
              </p>
            )}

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
              <div style={{ flex: "1 1 220px", minWidth: 0 }}>
                <div className="beat-dots" aria-hidden="true">
                  {Array.from({ length: beatsPerBar }, (_, i) => i + 1).map((beat) => (
                    <span
                      key={beat}
                      className={`beat-dot${
                        metronomePlaying && metronomeBeat === beat
                          ? " beat-dot-active"
                          : ""
                      }`}
                    >
                      {beat}
                    </span>
                  ))}
                </div>
                <p style={{ ...mutedText, margin: "8px 0" }}>
                  {metronomePlaying
                    ? `Metrônomo sozinho: compasso ${metronomeBar}, ${targetBpm} BPM em ${beatsPerBar}/4.`
                    : "Metrônomo sozinho, sem as faixas, no BPM alvo e compasso escolhidos."}
                </p>
                {metronomePlaying ? (
                  <button
                    style={{ ...btn, background: "#d95353", color: "white", width: "100%" }}
                    onClick={() => stopMetronome(true)}
                  >
                    ■ PARAR METRÔNOMO
                  </button>
                ) : (
                  <button
                    style={{ ...btn, width: "100%" }}
                    onClick={() => void startMetronome()}
                    disabled={playing}
                    aria-label="Iniciar metrônomo independente"
                  >
                    ▶ INICIAR METRÔNOMO
                  </button>
                )}
                {playing && !metronomePlaying && (
                  <small style={mutedText}>
                    Com as faixas tocando, use o clique sincronizado acima.
                  </small>
                )}
              </div>
            </div>
          </div>

          <div style={card}>
            <h3 style={{ color: GREEN, marginTop: 0 }}>REPETIÇÃO A / B</h3>
            <label className="check-label" htmlFor="repeat-enabled">
              <input
                id="repeat-enabled"
                type="checkbox"
                checked={repeatEnabled}
                onChange={(e) => setRepeatEnabled(e.target.checked)}
              />
              ATIVAR REPETIÇÃO
            </label>
            <br />
            <label className="check-label" htmlFor="repeat-selected">
              <input
                id="repeat-selected"
                type="checkbox"
                checked={repeatSelectedOnly}
                disabled={!repeatEnabled}
                onChange={(e) => setRepeatSelectedOnly(e.target.checked)}
              />
              REPETIR SOMENTE FAIXAS SELECIONADAS
            </label>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
                gap: 10,
                marginTop: 8,
              }}
            >
              <div>
                <label htmlFor="repeat-start">
                  Início A (segundos)
                  {repeatStart !== null ? ` — ${formatTime(repeatStart)}` : ""}
                </label>
                <input
                  id="repeat-start"
                  style={inputStyle}
                  type="text"
                  inputMode="decimal"
                  value={repeatStartInput}
                  disabled={!repeatEnabled}
                  onChange={(e) => setRepeatStartInput(e.target.value)}
                />
                <button
                  style={{ ...smallBtn, width: "100%", marginTop: 7 }}
                  disabled={!repeatEnabled}
                  onClick={() => setRepeatStartInput(position.toFixed(1))}
                >
                  DEFINIR A NA POSIÇÃO ATUAL
                </button>
              </div>
              <div>
                <label htmlFor="repeat-end">
                  Final B (segundos)
                  {repeatEnd !== null ? ` — ${formatTime(repeatEnd)}` : ""}
                </label>
                <input
                  id="repeat-end"
                  style={inputStyle}
                  type="text"
                  inputMode="decimal"
                  value={repeatEndInput}
                  disabled={!repeatEnabled}
                  onChange={(e) => setRepeatEndInput(e.target.value)}
                />
                <button
                  style={{ ...smallBtn, width: "100%", marginTop: 7 }}
                  disabled={!repeatEnabled}
                  onClick={() => setRepeatEndInput(position.toFixed(1))}
                >
                  DEFINIR B NA POSIÇÃO ATUAL
                </button>
              </div>
            </div>

            <button
              style={{ ...smallBtn, marginTop: 10 }}
              disabled={!repeatEnabled}
              onClick={() => {
                setRepeatStartInput("0");
                setRepeatEndInput(String(Math.min(10, duration || 10)));
              }}
            >
              RESETAR A/B
            </button>

            <div style={{ marginTop: 15 }}>
              <label htmlFor="repeat-count">Quantidade de repetições adicionais</label>
              <select
                id="repeat-count"
                style={inputStyle}
                value={repeatCount}
                disabled={!repeatEnabled}
                onChange={(e) => setRepeatCount(e.target.value)}
              >
                <option value="0">Nenhuma (só a passagem normal)</option>
                {[1, 2, 3, 4, 5, 10, 20].map((n) => (
                  <option key={n} value={String(n)}>
                    {n} {n === 1 ? "repetição" : "repetições"}
                  </option>
                ))}
                <option value="infinite">Infinito ∞ (até pausar/parar)</option>
              </select>
              <small style={mutedText}>
                A primeira passagem pelo trecho A-B não entra nessa contagem.
              </small>
            </div>

            <div style={{ marginTop: 15 }}>
              <label htmlFor="repeat-finish">Quando terminar as repetições</label>
              <select
                id="repeat-finish"
                style={inputStyle}
                value={repeatFinish}
                disabled={!repeatEnabled || repeatCount === "infinite" || repeatCount === "0"}
                onChange={(e) => setRepeatFinish(e.target.value as "continue" | "stop")}
              >
                <option value="continue">Continuar a música depois do ponto B</option>
                <option value="stop">Parar automaticamente no ponto B</option>
              </select>
              {(repeatCount === "infinite" || repeatCount === "0") && (
                <small style={mutedText}>
                  {repeatCount === "infinite"
                    ? "No modo infinito não há término automático: use PAUSAR ou PARAR."
                    : "Sem repetições adicionais, a música toca uma vez só."}
                </small>
              )}
            </div>

            {repeatEnabled && repeatValidation.errors.length > 0 && (
              <div
                role="alert"
                style={{
                  marginTop: 12,
                  background: "#3d1a1a",
                  border: "1px solid #a83f3f",
                  borderRadius: 9,
                  padding: 10,
                  color: "#ffd7d7",
                  fontSize: 13,
                  lineHeight: 1.5,
                }}
              >
                {repeatValidation.errors.map((err, i) => (
                  <div key={i}>• {err}</div>
                ))}
              </div>
            )}
            {repeatEnabled && repeatValidation.warnings.length > 0 && (
              <div
                style={{
                  marginTop: 12,
                  background: "#2b2113",
                  border: "1px solid #8a6d2f",
                  borderRadius: 9,
                  padding: 10,
                  color: "#f0d48a",
                  fontSize: 13,
                  lineHeight: 1.5,
                }}
              >
                {repeatValidation.warnings.map((warn, i) => (
                  <div key={i}>• {warn}</div>
                ))}
              </div>
            )}
            {loopTotalFromStart !== null && (
              <p style={mutedText}>
                {Number.isFinite(loopTotalFromStart)
                  ? `Tocando do início com essas repetições, a reprodução leva cerca de ${formatTime(loopTotalFromStart)} no total.`
                  : "No modo infinito, a reprodução continua até você pausar ou parar."}
              </p>
            )}
            <p style={{ ...mutedText, marginBottom: 0 }}>
              As faixas que repetem voltam ao ponto A; as demais tocam uma vez só e podem
              terminar antes. Mudar a repetição ou o tempo durante o play reinicia da posição atual.
            </p>
          </div>

          <h3 style={sectionTitle}>FAIXAS ({tracks.length})</h3>
          <div className="track-grid">
            {tracks.map((track, index) => (
              <div key={track.id} style={{ ...card, marginBottom: 0 }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 7, alignItems: "center" }}>
                  <strong style={{ color: GREEN }}>
                    FAIXA {index + 1} · {formatTime(track.duration)}
                  </strong>
                  <button
                    style={dangerBtn}
                    onClick={() => removeTrack(track)}
                    aria-label={`Remover faixa ${track.name}`}
                  >
                    REMOVER
                  </button>
                </div>

                <label htmlFor={`track-name-${track.id}`} style={{ position: "absolute", left: -9999 }}>
                  Nome da faixa {index + 1}
                </label>
                <input
                  id={`track-name-${track.id}`}
                  style={{ ...inputStyle, marginTop: 9 }}
                  value={track.name}
                  maxLength={60}
                  onChange={(e) => updateTrack(track.id, { name: e.target.value })}
                  onBlur={(e) => {
                    if (!e.target.value.trim()) {
                      updateTrack(track.id, { name: track.sourceName });
                      showStatus("info", `A faixa não pode ficar sem nome; voltou para “${track.sourceName}”.`);
                    }
                  }}
                />

                <div style={{ marginTop: 10 }}>
                  <Waveform peaks={track.peaks} active={playing} />
                  <Meter value={trackMeters[track.id] || 0} />
                </div>

                <div style={{ marginTop: 12 }}>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <label htmlFor={`track-volume-${track.id}`}>VOLUME</label>
                    <span>{Math.round(track.volume * 100)}%</span>
                  </div>
                  <input
                    id={`track-volume-${track.id}`}
                    type="range"
                    min="0"
                    max="1"
                    step="0.01"
                    value={track.volume}
                    onChange={(e) => updateTrack(track.id, { volume: Number(e.target.value) })}
                  />
                </div>

                <div style={{ marginTop: 10 }}>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <label htmlFor={`track-pan-${track.id}`}>PAN</label>
                    <span>
                      {track.pan === 0
                        ? "CENTRO"
                        : track.pan < 0
                        ? `L ${Math.abs(Math.round(track.pan * 100))}%`
                        : `R ${Math.round(track.pan * 100)}%`}
                    </span>
                  </div>
                  <input
                    id={`track-pan-${track.id}`}
                    type="range"
                    min="-1"
                    max="1"
                    step="0.01"
                    value={track.pan}
                    onChange={(e) => updateTrack(track.id, { pan: Number(e.target.value) })}
                  />
                  <button
                    style={{ ...smallBtn, width: "100%", marginTop: 5 }}
                    onClick={() => updateTrack(track.id, { pan: 0 })}
                    aria-label={`Centralizar pan da faixa ${track.name}`}
                  >
                    CENTRALIZAR PAN
                  </button>
                </div>

                <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginTop: 8, fontSize: 13 }}>
                  <label className="check-label" htmlFor={`track-mute-${track.id}`}>
                    <input
                      id={`track-mute-${track.id}`}
                      type="checkbox"
                      checked={track.mute}
                      onChange={(e) => updateTrack(track.id, { mute: e.target.checked })}
                    />
                    MUDO
                  </label>
                  <label className="check-label" htmlFor={`track-solo-${track.id}`}>
                    <input
                      id={`track-solo-${track.id}`}
                      type="checkbox"
                      checked={track.solo}
                      onChange={(e) => updateTrack(track.id, { solo: e.target.checked })}
                    />
                    SOLO
                  </label>
                  <label
                    className="check-label"
                    htmlFor={`track-repeat-${track.id}`}
                    style={{ color: track.repeat ? GREEN : "white" }}
                  >
                    <input
                      id={`track-repeat-${track.id}`}
                      type="checkbox"
                      checked={track.repeat}
                      onChange={(e) => updateTrack(track.id, { repeat: e.target.checked })}
                    />
                    REPETIR
                  </label>
                </div>
              </div>
            ))}
          </div>
          {tracks.length === 0 && (
            <div style={{ ...card, textAlign: "center", color: "#9aabb8" }}>
              Importe suas faixas WAV para começar. Arquivos inválidos são recusados na
              importação, com o motivo explicado.
            </div>
          )}
        </section>
      )}

      {screen === "gravacao" && (
        <section>
          <h2 style={sectionTitle}>CRIAÇÃO DE FAIXAS</h2>
          <div style={card}>
            <p>
              <strong style={{ color: "#f0d48a" }}>EM DESENVOLVIMENTO</strong> — a gravação
              ainda não funciona nesta versão. Nada aqui grava áudio por enquanto.
            </p>
            <p style={mutedText}>
              A ideia futura é gravar voz, violão e instrumentos. Instrumentos com cabo P10
              vão precisar de uma interface de áudio compatível com seu celular ou tablet.
              Por enquanto, grave em outro app, exporte em WAV e importe no mixer
              multitrack.
            </p>
            <button style={btn} disabled aria-disabled="true">
              GRAVAÇÃO INDISPONÍVEL NESTA VERSÃO
            </button>
            <div style={{ marginTop: 10 }}>
              <button style={smallBtn} onClick={() => goTo("multitracks")}>
                IR PARA O MIXER MULTITRACK
              </button>
            </div>
          </div>
        </section>
      )}

      {screen === "projetos" && (
        <section>
          <h2 style={sectionTitle}>PROJETOS SALVOS</h2>
          <div style={card}>
            <p style={mutedText}>
              Aqui ficam só os <strong>nomes</strong> dos projetos, guardados neste
              dispositivo. Os arquivos WAV não são salvos — ao abrir, importe as faixas
              novamente.
            </p>
            <button
              style={btn}
              onClick={() => {
                const { names, error } = readSavedProjects();
                setProjects(names);
                showStatus(
                  error ? "error" : "success",
                  error
                    ? "Os nomes salvos estavam corrompidos e foram ignorados."
                    : "Lista atualizada."
                );
              }}
            >
              ATUALIZAR LISTA
            </button>
            {projects.length === 0 && (
              <p style={{ color: "#a9bac5" }}>
                Nenhum nome de projeto salvo ainda. Salve um pelo mixer multitrack.
              </p>
            )}
            {projects.map((name) => (
              <div
                key={name}
                style={{
                  padding: 12,
                  borderBottom: "1px solid #405163",
                  marginTop: 8,
                  display: "flex",
                  flexWrap: "wrap",
                  gap: 8,
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <strong style={{ overflowWrap: "anywhere" }}>{name}</strong>
                  <div style={{ color: "#a9bac5", fontSize: 12 }}>
                    Só o nome, neste dispositivo.
                  </div>
                </div>
                <div style={{ display: "flex", gap: 7 }}>
                  <button
                    style={smallBtn}
                    onClick={() => {
                      setProjectName(name);
                      goTo("multitracks");
                      showStatus(
                        "info",
                        tracks.length > 0
                          ? `Nome “${name}” carregado. As faixas que já estavam no mixer foram mantidas.`
                          : `Nome “${name}” carregado. Importe os arquivos WAV do projeto.`
                      );
                    }}
                    aria-label={`Abrir projeto ${name}`}
                  >
                    ABRIR
                  </button>
                  <button
                    style={dangerBtn}
                    onClick={() => deleteProjectName(name)}
                    aria-label={`Excluir nome de projeto ${name}`}
                  >
                    EXCLUIR
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {screen === "configuracoes" && (
        <section>
          <h2 style={sectionTitle}>CONFIGURAÇÕES</h2>
          <div style={card}>
            <p>MultiMusic Studio</p>
            <p style={mutedText}>
              Limite atual: {MAX_TRACKS} faixas WAV por projeto. Outros formatos (MP3 etc.)
              são recusados na importação.
            </p>
            <p style={mutedText}>
              Para reprodução multitrack, mantenha o dispositivo com a tela ativa e o áudio
              habilitado. Em celulares, o som pode pausar se você trocar de app.
            </p>
            <p style={mutedText}>
              Dados guardados neste dispositivo: apenas os nomes dos projetos (
              {projects.length} no momento). Nenhum áudio é enviado para servidor algum.
            </p>
            <button
              style={dangerBtn}
              disabled={projects.length === 0}
              onClick={() => {
                if (
                  !window.confirm(
                    `Apagar todos os ${projects.length} nomes de projetos salvos neste dispositivo?`
                  )
                ) {
                  return;
                }
                if (writeSavedProjects([])) {
                  setProjects([]);
                  showStatus("success", "Todos os nomes de projetos salvos foram apagados.");
                } else {
                  showStatus("error", "Não foi possível apagar (armazenamento indisponível).");
                }
              }}
            >
              APAGAR NOMES DE PROJETOS SALVOS
            </button>
          </div>
        </section>
      )}

      {screen === "pro" && (
        <section>
          <h2 style={{ color: "#c5a5ff" }}>MULTIMUSIC PRO</h2>
          <div style={card}>
            <p>
              <strong style={{ color: "#f0d48a" }}>EM DESENVOLVIMENTO</strong> — ainda não
              existe versão Pro para assinar ou comprar. Esta tela é só uma prévia das
              ideias.
            </p>
            <ul style={{ lineHeight: 2, color: "#c7d1da" }}>
              <li>Mais ferramentas de edição.</li>
              <li>Recursos avançados de mixagem.</li>
              <li>Projetos personalizados.</li>
              <li>Ferramentas de apresentação ao vivo.</li>
              <li>Recursos extras de transposição e BPM.</li>
            </ul>
            <button style={btn} disabled aria-disabled="true">
              PRO INDISPONÍVEL POR ENQUANTO
            </button>
          </div>
        </section>
      )}

      {screen !== "inicio" && screen !== "abertura" && (
        <button
          style={{ ...btn, width: "100%", marginTop: 18 }}
          onClick={() => goTo("inicio")}
        >
          VOLTAR AO MENU
        </button>
      )}

      <footer
        style={{
          textAlign: "center",
          color: "#647684",
          fontSize: 11,
          padding: "25px 0 10px",
        }}
      >
        MULTIMUSIC STUDIO
      </footer>

      {(status || screen === "multitracks") && (
        <div className="bottom-bar">
          <div className="bottom-bar-inner">
            {status && (
              <div
                className={`status-box status-${status.kind}`}
                role={status.kind === "error" ? "alert" : "status"}
                aria-live={status.kind === "error" ? "assertive" : "polite"}
                style={{ display: "flex", gap: 8, alignItems: "flex-start" }}
              >
                <span style={{ flex: 1 }}>{status.text}</span>
                <button
                  onClick={() => setStatus(null)}
                  aria-label="Fechar aviso"
                  style={{
                    background: "transparent",
                    border: "none",
                    color: "inherit",
                    cursor: "pointer",
                    minHeight: 44,
                    minWidth: 44,
                    fontSize: 16,
                    padding: 0,
                  }}
                >
                  ✕
                </button>
              </div>
            )}
            {screen === "multitracks" && (
              <div className="transport-row">
                {playing ? (
                  <button style={btn} onClick={pauseAudio} aria-label="Pausar reprodução">
                    ❚❚ PAUSAR
                  </button>
                ) : (
                  <button
                    style={btn}
                    onClick={() => void playAudio()}
                    disabled={tracks.length === 0 || !!importing}
                    aria-label={paused ? "Retomar reprodução da posição atual" : "Tocar"}
                  >
                    {paused ? "▶ RETOMAR" : "▶ TOCAR"}
                  </button>
                )}
                <button
                  style={{ ...btn, background: "#d95353", color: "white" }}
                  onClick={stopPlayback}
                  disabled={!playing && !paused && position === 0}
                  aria-label="Parar reprodução e zerar a posição"
                >
                  ■ PARAR
                </button>
                <div className="transport-time" aria-hidden="true">
                  {formatTime(displayPosition)} / {formatTime(duration)}
                  {playing && (clickEnabled || playbackRate !== 1)
                    ? ` · C${currentMusical.bar} T${currentMusical.beat}`
                    : ""}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
