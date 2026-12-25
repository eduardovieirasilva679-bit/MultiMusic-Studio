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
import { clampSemitones, transformChannelsAsync } from "./lib/timeStretch";
import {
  dbToFaderPosition,
  faderToVolume,
  formatDb,
  formatPan,
  snapPan,
  volumeToFader,
} from "./lib/fader";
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
  /** Cor da plaquinha do canal, escolhida pela pessoa. */
  color: string;
  duration: number;
  peaks: number[];
  memoryBytes: number;
};

type Marker = { id: string; name: string; time: number };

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
  /** Chave da transformação (andamento+tom) usada nesta reprodução. */
  transformKey: string;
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
// Acima disso, avisa que o projeto pode pesar no celular/iPad (não bloqueia).
const MEMORY_WARN_BYTES = 1200 * 1024 * 1024;
const PROJECTS_KEY = "multimusic-projects";
const TEMPO_KEY = "multimusic-tempo";
const THEME_KEY = "multimusic-theme";
const FONT_SIZE_KEY = "multimusic-font-size";
const TRACK_COLORS_KEY = "multimusic-track-colors";

type ThemeId = "yamaha" | "ui24" | "x32" | "classico" | "roxo" | "vermelho" | "rosa" | "turquesa";
type FontSizeId = "pequena" | "normal" | "grande" | "muito-grande";
type TabId = "mixer" | "linha-do-tempo" | "tempo" | "projeto";
type ScreenId = "intro" | "menu" | "salvos" | "criar" | "pro" | "configuracoes" | "mesa";

const THEMES: { id: ThemeId; label: string; swatch: string; swatch2: string }[] = [
  { id: "yamaha", label: "Azul", swatch: "#35b6e8", swatch2: "#2f7fd0" },
  { id: "ui24", label: "Laranja", swatch: "#ff7a1a", swatch2: "#e5484d" },
  { id: "x32", label: "Amarelo", swatch: "#f5c518", swatch2: "#57cc5e" },
  { id: "classico", label: "Verde", swatch: "#22c9a5", swatch2: "#1a9e80" },
  { id: "roxo", label: "Roxo", swatch: "#a06bff", swatch2: "#6d3bd1" },
  { id: "vermelho", label: "Vermelho", swatch: "#ff5a5f", swatch2: "#c62828" },
  { id: "rosa", label: "Rosa", swatch: "#ff7eb6", swatch2: "#d6337a" },
  { id: "turquesa", label: "Turquesa", swatch: "#2dd4bf", swatch2: "#0e9594" },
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

/* Cores do scribble strip (etiqueta colorida do canal, como nas mesas).
   Ao importar, cada faixa ganha uma cor automática variada; a pessoa
   pode trocar no seletor do canal. A escolha fica salva neste aparelho
   pelo nome do arquivo da faixa e é reaplicada ao reimportar uma faixa
   com o mesmo nome (o projeto ainda salva só o nome do projeto). */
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

type MenuIconId = "novo" | "salvos" | "criar" | "pro" | "importar" | "gravar" | "continuar" | "configuracoes";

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

/** Medidor vertical de LEDs do canal (nível real via AnalyserNode). */
function LedMeter({ value, label }: { value: number; label: string }) {
  const amount = clamp(value, 0, 1);
  const segments = 18;
  return (
    <div className="led-meter" role="img" aria-label={`${label}: ${Math.round(amount * 100)}%`}>
      {Array.from({ length: segments }).map((_, i) => {
        const level = i / segments;
        const lit = level < amount;
        const zone = i >= segments - 2 ? "peak" : i >= segments - 5 ? "hot" : "ok";
        return <span key={i} className={`led led-${zone}${lit ? " led-on" : ""}`} />;
      })}
    </div>
  );
}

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
 *  Mixer (faders mais baixos, abaixo da linha da música): canais
 *  retrato 60px, celular deitado 48px (44px bem baixo), iPad deitado
 *  68px; master retrato 52px, deitado 42px (38px bem baixo), iPad
 *  58px. BPM mantém o cap antigo: 84/62/54/96px. */
function faderCapHalf(
  variant: "channel" | "master" | "bpm" = "channel"
): number {
  const master = variant === "master";
  const bpm = variant === "bpm";
  if (typeof window === "undefined") return bpm ? 42 : master ? 26 : 30;
  if (
    window.matchMedia(
      "(orientation: landscape) and (min-height: 501px) and (min-width: 700px)"
    ).matches
  ) {
    return bpm ? 48 : master ? 29 : 34;
  }
  if (
    window.matchMedia("(orientation: landscape) and (max-height: 380px)")
      .matches
  ) {
    return bpm ? 27 : master ? 19 : 22;
  }
  if (
    window.matchMedia("(orientation: landscape) and (max-height: 500px)")
      .matches
  ) {
    return bpm ? 31 : master ? 21 : 24;
  }
  return bpm ? 42 : master ? 26 : 30;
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
        {[0, -5, -10, -15, -20, -40].map((db) => (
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
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(value * 100)}
        aria-valuetext={`${Math.round(value * 100)}%, ${formatDb(value)}`}
        title="Arraste para ajustar. Duplo toque/clique volta a 0 dB."
        onPointerDown={(e) => {
          dragging.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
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
            onChange(1);
          }
        }}
      >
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
        aria-valuetext={`${clampBpm(value)} BPM`}
        title="Arraste para ajustar o BPM. Duplo toque/clique volta ao BPM original."
        onPointerDown={(e) => {
          dragging.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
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
        Arraste o fader · duplo toque volta ao original ({clampBpm(originalBpm)} BPM)
      </small>
    </div>
  );
}

interface PanProps {
  value: number;
  onChange: (pan: number) => void;
  label: string;
}

/** Pan estilo mesa: arrastar, setas, duplo toque/clique para centralizar. */
function PanControl({ value, onChange, label }: PanProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const dragging = useRef(false);

  const updateFromPointer = (clientX: number) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 24) return;
    onChange(snapPan(((clientX - rect.left - 12) / (rect.width - 24)) * 2 - 1));
  };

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
        title="Arraste para ajustar o pan. Duplo toque/clique centraliza."
        onPointerDown={(e) => {
          dragging.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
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
  repeatRegion,
}: {
  peaks: number[];
  progress: number;
  markers: Marker[];
  duration: number;
  repeatRegion: { start: number; end: number } | null;
}) {
  return (
    <div className="waveform" aria-hidden="true">
      {repeatRegion && duration > 0 && (
        <div
          className="waveform-repeat"
          style={{
            left: `${(repeatRegion.start / duration) * 100}%`,
            width: `${Math.max(0, ((repeatRegion.end - repeatRegion.start) / duration) * 100)}%`,
          }}
        />
      )}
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
      bpmChangeEnabled: parsed.bpmChangeEnabled === true,
      pitchChangeEnabled: parsed.pitchChangeEnabled === true,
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
  const [settingsReturn, setSettingsReturn] = useState<"menu" | "mesa">("menu");
  const [tracks, setTracks] = useState<Track[]>([]);
  const [colorPickerTrackId, setColorPickerTrackId] = useState<string | null>(null);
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
  } | null>(null);
  // Transformação que está REALMENTE aplicada ao som (buffers prontos).
  // Enquanto a nova gera, o transporte continua mostrando esta.
  const [appliedTransform, setAppliedTransform] = useState<{
    key: string;
    bpm: number;
    semitones: number;
  }>({ key: "1.0000|0", bpm: initialTempo.originalBpm, semitones: 0 });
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
  const [stretchError, setStretchError] = useState<string | null>(null);

  const audioContext = useRef<AudioContext | null>(null);
  const buffers = useRef<Map<string, AudioBuffer>>(new Map());
  // Cache da transformação atual (andamento/tom), uma versão por faixa:
  // a anterior é descartada ao trocar, para não acumular memória.
  const stretchedBuffers = useRef<
    Map<string, { key: string; buffer: AudioBuffer }>
  >(new Map());
  const stretchGeneration = useRef(0);
  const pendingPlay = useRef<{ startAt: number; reason?: string } | null>(null);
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
  // Taxa preparada pelo fader; só vale para o som com o quadrado marcado.
  const preparedRate = playbackRateFor(originalBpm, targetBpm);
  const playbackRate = bpmChangeEnabled ? preparedRate : 1;
  const currentEffectiveBpm = bpmChangeEnabled
    ? Math.round(effectiveBpm(originalBpm, targetBpm))
    : originalBpm;
  const effectiveSemitones = pitchChangeEnabled ? semitones : 0;
  const transformKey = `${playbackRate.toFixed(4)}|${effectiveSemitones}`;
  const needsTransform = playbackRate !== 1 || effectiveSemitones !== 0;
  const transformPending =
    tracks.length > 0 && needsTransform && appliedTransform.key !== transformKey;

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
      // Só o que está VALENDO entra na chave: mexer nos valores preparados
      // com o quadrado desmarcado não reinicia nem altera o som.
      bpmEfetivo: currentEffectiveBpm,
      tomEfetivo: effectiveSemitones,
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
        "As faixas estão tocando: use o clique sincronizado na aba TEMPO/TOM, ou pause para usar o metrônomo sozinho."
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
        showStatus("error", "Nenhum arquivo WAV válido foi selecionado. Veja os motivos no painel de importação.");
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
          const savedColors = readTrackColors();
          const track: Track = {
            id: newId(),
            file,
            name,
            sourceName: baseName,
            color:
              savedColors[baseName.toLowerCase()] ||
              CHANNEL_COLORS[
                (tracks.length + newTracks.length) % CHANNEL_COLORS.length
              ],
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
          `${newTracks.length} faixa(s) importada(s); ${report.length} arquivo(s) recusado(s). Motivos no painel de importação.${memoryWarning}`
        );
      } else {
        showStatus("error", "Nenhuma faixa foi importada. Veja os motivos no painel de importação.");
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
    stretchedBuffers.current.delete(track.id);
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

  const isTransformReady = (): boolean =>
    !needsTransform ||
    tracks.every(
      (track) => stretchedBuffers.current.get(track.id)?.key === transformKey
    );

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

    // Híbrido robusto: se os buffers ajustados (tom preservado) ainda
    // não estão prontos, toca JÁ com playbackRate (andamento e tom
    // mudam na hora, de forma audível) enquanto a geração roda em
    // segundo plano; ao concluir, troca para o buffer ajustado na
    // posição atual. Nunca fica "não muda nada" em silêncio, mesmo
    // com muitas faixas longas ou se a geração falhar.
    const transformReady = !needsTransform || isTransformReady();
    const usingFallback = needsTransform && !transformReady;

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
      const originalBuffer = buffers.current.get(track.id);
      if (!originalBuffer) return;
      const buffer =
        needsTransform && transformReady
          ? stretchedBuffers.current.get(track.id)?.buffer ?? originalBuffer
          : originalBuffer;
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
        loop.end <= track.duration;
      wallTracks.push({ duration: track.duration, canRepeat });

      const sources: AudioBufferSourceNode[] = [];
      if (startAt < track.duration) {
        const source = context.createBufferSource();
        source.buffer = buffer;
        // Buffer ajustado: playbackRate 1 (tom preservado) e posições
        // musicais divididas pela taxa. Fallback imediato: buffer
        // original com playbackRate = taxa x fator de tom, posições
        // musicais diretas — mudança audível na hora.
        const pitchFactor = Math.pow(2, effectiveSemitones / 12);
        source.playbackRate.value = usingFallback ? rate * pitchFactor : 1;
        const posDivisor = usingFallback ? 1 : rate;
        source.connect(gain);
        if (canRepeat && loop) {
          source.loop = true;
          source.loopStart = loop.start / posDivisor;
          source.loopEnd = loop.end / posDivisor;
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
              continuation.playbackRate.value = usingFallback
                ? rate * Math.pow(2, effectiveSemitones / 12)
                : 1;
              continuation.connect(gain);
              continuation.start(
                ctxStart + endElapsed / rate,
                loop.end / (usingFallback ? 1 : rate)
              );
              sources.push(continuation);
            }
          }
        }
        source.start(ctxStart, startAt / (usingFallback ? 1 : rate));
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
      transformKey: usingFallback ? `fallback:${transformKey}` : transformKey,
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
      usingFallback
        ? "Aplicando já no som (andamento/tom novos) enquanto ajusto as faixas com qualidade…"
        : reason ??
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
      // Se a nova transformação ainda está sendo gerada, quem reinicia
      // da posição atual é a conclusão da geração, não este timer.
      if (needsTransform && !isTransformReady()) return;
      const pos = currentVisualPosition();
      void playAudioRef.current(
        pos,
        `Configuração atualizada — reprodução reiniciada de ${formatTime(pos)}.`
      );
    }, 800);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repeatKeyNow, playing]);

  /* Geração dos buffers ajustados (andamento sem mudar o tom e/ou tom
     sem mudar o andamento), em segundo plano e em pedaços. Mudar o
     valor de novo cancela a geração anterior: a última razão vence.
     Ao concluir: se havia play aguardando, toca; se estava tocando com
     a transformação anterior, continua da posição musical atual. */
  const playingRef = useRef(playing);
  playingRef.current = playing;
  const tracksRef = useRef(tracks);
  tracksRef.current = tracks;
  // Só importação/remoção reinicia a geração; volume/pan/nome, não.
  const trackIdsKey = tracks.map((t) => t.id).join(",");
  useEffect(() => {
    if (!needsTransform || tracks.length === 0) {
      setStretching(null);
      setStretchError(null);
      if (!needsTransform) {
        setAppliedTransform((prev) =>
          prev.key === transformKey
            ? prev
            : { key: transformKey, bpm: currentEffectiveBpm, semitones: effectiveSemitones }
        );
      }
      return;
    }
    if (isTransformReady()) {
      setStretching(null);
      setAppliedTransform((prev) =>
        prev.key === transformKey
          ? prev
          : { key: transformKey, bpm: currentEffectiveBpm, semitones: effectiveSemitones }
      );
      return;
    }
    const generation = ++stretchGeneration.current;
    const key = transformKey;
    const rate = playbackRate;
    const semitonesNow = effectiveSemitones;
    const bpmNow = currentEffectiveBpm;
    const trackSnapshot = tracksRef.current;
    // Debounce: só gera quando o usuário parar de mexer (~800 ms).
    // Arrastar o fader ou tocar +5 várias vezes NÃO reinicia a geração
    // a cada passo — gera uma única vez, para o valor final. Sem isso,
    // em faixas longas/muitas no celular a geração nunca terminava e o
    // som continuava o original.
    setStretchError(null);
    setStretching({ done: 0, total: trackSnapshot.length, percent: 0, waiting: true });
    // Mudou durante o play e ainda não está pronto: reinicia JÁ em
    // fallback audível da posição atual, sem esperar a geração.
    if (
      playingRef.current &&
      playback.current &&
      playback.current.transformKey !== key &&
      playback.current.transformKey !== `fallback:${key}`
    ) {
      const pos = currentVisualPosition();
      void playAudioRef.current(pos);
    }
    const timer = setTimeout(() => {
      void (async () => {
       try {
        const context = getAudioContext();
        const missing = trackSnapshot.filter(
          (track) => stretchedBuffers.current.get(track.id)?.key !== key
        );
        let done = trackSnapshot.length - missing.length;
        setStretching({
          done,
          total: trackSnapshot.length,
          percent: Math.round((done / trackSnapshot.length) * 100),
          waiting: false,
        });
        for (const track of missing) {
          if (stretchGeneration.current !== generation) return;
          const original = buffers.current.get(track.id);
          if (!original) continue;
          const channels = Array.from(
            { length: original.numberOfChannels },
            (_, ch) => original.getChannelData(ch)
          );
          const doneAtStart = done;
          const transformed = await transformChannelsAsync(
            channels,
            { durationRatio: 1 / rate, semitones: semitonesNow },
            {
              isCancelled: () => stretchGeneration.current !== generation,
              onProgress: (fraction) => {
                if (stretchGeneration.current !== generation) return;
                setStretching({
                  done: doneAtStart,
                  total: trackSnapshot.length,
                  percent: Math.min(
                    99,
                    Math.round(((doneAtStart + fraction) / trackSnapshot.length) * 100)
                  ),
                  waiting: false,
                });
              },
            }
          );
          if (!transformed || stretchGeneration.current !== generation) return;
          const length = transformed[0]?.length ?? 0;
          if (length === 0) continue;
          const buffer = context.createBuffer(
            transformed.length,
            length,
            original.sampleRate
          );
          transformed.forEach((data, ch) => buffer.copyToChannel(data, ch));
          stretchedBuffers.current.set(track.id, { key, buffer });
          done += 1;
          setStretching({
            done,
            total: trackSnapshot.length,
            percent: Math.round((done / trackSnapshot.length) * 100),
            waiting: false,
          });
        }
        if (stretchGeneration.current !== generation) return;
        setStretching(null);
        setAppliedTransform({ key, bpm: bpmNow, semitones: semitonesNow });
        const pending = pendingPlay.current;
        pendingPlay.current = null;
        if (pending) {
          void playAudioRef.current(pending.startAt, pending.reason);
        } else if (
          playingRef.current &&
          playback.current &&
          playback.current.transformKey !== key
        ) {
          // Troca garantida durante o play, da posição musical atual.
          const pos = currentVisualPosition();
          void playAudioRef.current(
            pos,
            `Andamento/tom ajustados e aplicados — continuando de ${formatTime(pos)}.`
          );
        } else {
          showStatus(
            "success",
            "Faixas ajustadas e aplicadas: andamento e tom como você escolheu."
          );
        }
       } catch (error) {
        if (stretchGeneration.current !== generation) return;
        setStretching(null);
        const message =
          error instanceof Error ? error.message : "erro desconhecido";
        setStretchError(
          `Não consegui gerar o ajuste com qualidade (${message}). ` +
            "O som continua com a alteração aplicada de forma imediata " +
            "(o tom acompanha o BPM até o ajuste ficar pronto). " +
            "Tente com menos faixas ou feche outros aplicativos."
        );
        showStatus(
          "error",
          "Ajuste com qualidade falhou; mantive a alteração audível imediata. Veja o aviso em TEMPO/TOM."
        );
       }
      })();
    }, 800);
    return () => {
      clearTimeout(timer);
      stretchGeneration.current += 1;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transformKey, trackIdsKey]);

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
          : "Não encontrei fronteiras claras entre seções nesta música, então criei só uma sugestão inicial. Você pode criar os marcadores manualmente nos botões de marcador."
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

  const newProject = (): boolean => {
    const hasWork = tracks.length > 0 || markers.length > 0;
    if (
      hasWork &&
      !window.confirm(
        "Criar um novo projeto apaga as faixas e marcadores da sessão atual (os nomes salvos continuam). Continuar?"
      )
    ) {
      return false;
    }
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
    return true;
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

  const originalMemory = tracks.reduce((sum, t) => sum + t.memoryBytes, 0);
  // Com alteração ativa existe também a cópia ajustada de cada faixa
  // (duração ÷ taxa); a estimativa soma as duas, sem esconder o custo.
  const totalMemory = needsTransform
    ? Math.round(originalMemory + originalMemory / playbackRate)
    : originalMemory;
  const overallPeaks =
    tracks.length === 0
      ? Array.from({ length: 64 }, () => 0)
      : Array.from({ length: 64 }, (_, i) =>
          Math.max(...tracks.map((t) => t.peaks[i] ?? 0))
        );
  const repeatRegion =
    repeatEnabled && repeatStart !== null && repeatEnd !== null && repeatEnd > repeatStart
      ? { start: repeatStart, end: repeatEnd }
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

  const tabs: { id: TabId; label: string }[] = [
    { id: "mixer", label: "MIXER" },
    { id: "linha-do-tempo", label: "LINHA DO TEMPO" },
    { id: "tempo", label: "TEMPO/TOM" },
    { id: "projeto", label: "PROJETO" },
  ];

  const selectTab = (tab: TabId) => {
    // Trocar de aba NÃO para a reprodução nem o metrônomo: o estado vive
    // no App e só o painel visível muda.
    if (tab === "projeto") {
      const { names, error } = readSavedProjects();
      setProjects(names);
      if (error) {
        showStatus("error", "Os nomes de projetos salvos estavam corrompidos e foram ignorados.");
      }
    }
    setActiveTab(tab);
  };

  const onTabKeyDown = (e: React.KeyboardEvent, index: number) => {
    let next: number | null = null;
    if (e.key === "ArrowRight") next = (index + 1) % tabs.length;
    else if (e.key === "ArrowLeft") next = (index - 1 + tabs.length) % tabs.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = tabs.length - 1;
    if (next === null) return;
    e.preventDefault();
    selectTab(tabs[next].id);
    document.getElementById(`tab-${tabs[next].id}`)?.focus();
  };

  const refreshProjects = () => {
    const { names, error } = readSavedProjects();
    setProjects(names);
    if (error) {
      showStatus("error", "Os nomes de projetos salvos estavam corrompidos e foram ignorados.");
    }
  };

  const goToDesk = (tab: TabId = "mixer") => {
    setActiveTab(tab);
    setScreen("mesa");
  };

  const goToMenu = () => {
    // O transporte so existe na mesa: sair para o menu pausa a reproducao
    // (sem apagar faixas) e para o metronomo independente.
    if (playing) pauseAudio();
    if (metronomePlayingRef.current) stopMetronome();
    refreshProjects();
    setScreen("menu");
  };

  const openSavedProject = (name: string) => {
    setProjectName(name);
    goToDesk("mixer");
    showStatus(
      "info",
      tracks.length > 0
        ? `Nome “${name}” carregado. As faixas do mixer foram mantidas.`
        : `Nome “${name}” carregado. Importe os arquivos WAV do projeto.`
    );
  };

  const startNewProjectFromMenu = () => {
    if (newProject()) goToDesk("mixer");
  };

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

  const goToSettings = (from: "menu" | "mesa") => {
    // Sair da mesa pausa a reproducao (transporte so existe na mesa),
    // sem apagar faixas nem perder o estado do projeto.
    if (from === "mesa") {
      if (playing) pauseAudio();
      if (metronomePlayingRef.current) stopMetronome();
    }
    setSettingsReturn(from);
    setScreen("configuracoes");
  };

  const backFromSettings = () => {
    if (settingsReturn === "mesa") {
      goToDesk(activeTab);
    } else {
      goToMenu();
    }
  };

  useEffect(() => {
    const targetId =
      screen === "intro"
        ? "intro-enter"
        : screen === "mesa"
        ? `tab-${activeTab}`
        : `screen-title-${screen}`;
    document.getElementById(targetId)?.focus({ preventScroll: true });
    // activeTab entra so para focar a aba certa ao chegar na mesa.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen]);

  const importButtonLabel = importing
    ? `IMPORTANDO ${importing.current}/${importing.total}…`
    : tracks.length >= MAX_TRACKS
    ? `LIMITE ${MAX_TRACKS} FAIXAS`
    : "＋ IMPORTAR WAV";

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

  const masterStrip = (
      <article className="channel-strip channel-master" aria-label="Canal master">
        <div className="scribble scribble-master">
          <span className="scribble-master-name">MASTER</span>
        </div>
        <div className="channel-meta">L / R STEREO</div>
        <div className="master-spacer" aria-hidden="true" />
        <div className="channel-buttons">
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
        <div className="channel-value">
          {Math.round(volumeMaster * 100)}% · {formatDb(volumeMaster)}
        </div>
      </article>
  );

  const importingBox = importing && (
    <div className="importing-box">
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={importing.total}
        aria-valuenow={importing.current}
        aria-label={`Importando ${importing.name}`}
        className="progress-track"
      >
        <div
          className="progress-fill"
          style={{ width: `${Math.round((importing.current / importing.total) * 100)}%` }}
        />
      </div>
      <small>
        Lendo “{importing.name}” ({importing.current} de {importing.total})…
      </small>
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
    <main className="app-shell" data-theme={theme} data-font-size={fontSize}>
      <input
        ref={fileInputRef}
        type="file"
        accept=".wav,audio/wav,audio/x-wav"
        multiple
        style={{ display: "none" }}
        aria-label="Selecionar arquivos WAV"
        onChange={(e) => void importFiles(e.target.files)}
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
              <span>Até {MAX_TRACKS} faixas WAV</span>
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
                : "Comece um projeto, abra um nome salvo ou crie suas faixas."}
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
                      ? "Nenhum nome salvo ainda"
                      : `${projects.length} nome(s) neste aparelho`}
                  </small>
                </span>
                <span className="menu-arrow" aria-hidden="true">→</span>
              </button>
              <button className="menu-card" onClick={() => setScreen("criar")}>
                <MenuIcon id="criar" />
                <span>
                  <strong>Criar faixa</strong>
                  <small>Gravar áudio e salvar no celular</small>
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
              <button className="menu-card" onClick={() => goToSettings("menu")}>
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
          {screenHeader("Projetos salvos", "Nomes guardados neste aparelho.")}
          <div className="screen-content">
            <div className="card screen-card">
              <div className="alert-box alert-warning screen-note" role="note">
                Por enquanto, salvar guarda <strong>só o nome do projeto</strong> neste
                aparelho — os arquivos WAV não são guardados. Ao abrir, importe as
                faixas de novo na mesa.
              </div>
              {projects.length === 0 ? (
                <div className="screen-empty">
                  <MenuIcon id="salvos" />
                  <h2>Nenhum projeto salvo ainda</h2>
                  <p>
                    Crie um projeto na mesa e use SALVAR NOME na aba PROJETO para ele
                    aparecer aqui.
                  </p>
                  <button className="btn btn-primary btn-large" onClick={startNewProjectFromMenu}>
                    CRIAR NOVO PROJETO
                  </button>
                </div>
              ) : (
                <div className="saved-list" aria-label={`${projects.length} projetos salvos`}>
                  {projects.map((name) => (
                    <div key={name} className="saved-row saved-row-large">
                      <strong title={name}>{name}</strong>
                      <span className="saved-actions">
                        <button
                          className="btn btn-primary"
                          onClick={() => openSavedProject(name)}
                          aria-label={`Abrir projeto ${name} na mesa`}
                        >
                          ABRIR
                        </button>
                        <button
                          className="btn btn-danger"
                          onClick={() => deleteProjectName(name)}
                          aria-label={`Excluir nome de projeto ${name}`}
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

      {screen === "criar" && (
        <section className="screen" aria-label="Criar faixa">
          {screenHeader("Criar faixa", "Gravar áudio e salvar no celular.")}
          <div className="screen-content">
            <div className="card screen-card create-card create-card-disabled">
              <MenuIcon id="gravar" />
              <h2>Gravar voz/instrumento</h2>
              <p>
                <strong className="warning-text">EM DESENVOLVIMENTO</strong>
              </p>
              <p className="muted">
                Esta parte será só para gravar áudio pelo microfone ou interface e
                salvar a faixa no celular. Ela ainda não funciona nesta versão e
                será desenvolvida depois.
              </p>
              <p className="muted">
                Para importar faixas WAV e usar o mixer, BPM e o restante da mesa,
                entre em <strong>Novo projeto</strong> ou em{" "}
                <strong>Projetos salvos</strong>.
              </p>
              <button className="btn btn-ghost btn-large btn-block" disabled aria-disabled="true">
                GRAVAÇÃO INDISPONÍVEL
              </button>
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
                <li><strong>Mais faixas</strong><span>Projetos maiores que o limite atual.</span></li>
                <li><strong>Gravação</strong><span>Voz e instrumentos direto no app.</span></li>
                <li><strong>Efeitos por canal</strong><span>EQ, reverb, delay e mais.</span></li>
                <li><strong>Projeto completo salvo</strong><span>Faixas, mixagem e marcadores juntos.</span></li>
                <li><strong>Apresentação ao vivo</strong><span>Lista de músicas e cenas para o palco.</span></li>
                <li><strong>Exportar mixagem</strong><span>Gerar o áudio final do projeto.</span></li>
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
              aria-label={
                settingsReturn === "mesa"
                  ? "Voltar para a mesa"
                  : "Voltar ao menu principal"
              }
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
              <p className="muted version-stamp">
                Versão 2026.12.25 · linha da música no mixer
              </p>
            </div>
          </div>
        </section>
      )}

      {screen === "mesa" && (
        <>
      <header className="app-header">
        <button
          className="btn btn-ghost btn-small header-menu"
          onClick={goToMenu}
          aria-label="Voltar ao menu principal sem apagar as faixas"
        >
          ☰ <span className="header-menu-label">MENU</span>
        </button>
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">MM</span>
          <span className="brand-text">
            MULTIMUSIC <strong>STUDIO</strong>
          </span>
        </div>
        <div className="header-project" title={projectName}>
          {projectName.trim() || "Meu projeto"}
          <span className="header-project-meta">
            {tracks.length}/{MAX_TRACKS} faixas
          </span>
        </div>
        <button
          className="btn btn-ghost btn-small header-settings"
          onClick={() => goToSettings("mesa")}
          aria-label="Configurações"
          title="Configurações"
        >
          <MenuIcon id="configuracoes" />
        </button>
        <button
          className="btn btn-primary btn-small header-import"
          onClick={() => fileInputRef.current?.click()}
          disabled={!!importing || tracks.length >= MAX_TRACKS}
        >
          {importButtonLabel}
        </button>
      </header>

      <nav className="tab-bar" role="tablist" aria-label="Painéis do mixer">
        {tabs.map((tab, index) => (
          <button
            key={tab.id}
            id={`tab-${tab.id}`}
            role="tab"
            aria-selected={activeTab === tab.id}
            aria-controls={`panel-${tab.id}`}
            tabIndex={activeTab === tab.id ? 0 : -1}
            className={`tab${activeTab === tab.id ? " tab-active" : ""}`}
            onClick={() => selectTab(tab.id)}
            onKeyDown={(e) => onTabKeyDown(e, index)}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      <div className="panel-area">
        {activeTab === "mixer" && (
          <section
            id="panel-mixer"
            role="tabpanel"
            aria-labelledby="tab-mixer"
            className="panel panel-mixer"
          >
            {importingBox}
            {importReportBox}
            {totalMemory > MEMORY_WARN_BYTES && (
              <div className="memory-warning" role="alert">
                Projeto pesado ({formatMemory(totalMemory)} estimados): em celular/iPad
                pode travar. Remova faixas ou use arquivos mais curtos se travar.
              </div>
            )}
            <section className="mixer-songline" aria-label="Linha da música">
              <div className="mixer-songline-head">
                <strong>LINHA DA MÚSICA</strong>
                <span>
                  {formatTime(displayPosition)} / {formatTime(duration)}
                  {repeatRegion
                    ? ` · A/B ${formatTime(repeatRegion.start)}–${formatTime(repeatRegion.end)}`
                    : ""}
                </span>
              </div>
              {tracks.length === 0 ? (
                <div className="mixer-songline-empty">
                  <div className="empty-mixer-bars" aria-hidden="true">
                    {Array.from({ length: 17 }).map((_, i) => (
                      <span key={i} style={{ height: `${25 + ((i * 23) % 70)}%` }} />
                    ))}
                  </div>
                  <h2>Sua mesa está vazia</h2>
                  <p>
                    Importe até {MAX_TRACKS} faixas WAV: a linha da música aparece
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
                  aria-label="Linha da música: toque para ir à posição"
                  aria-valuemin={0}
                  aria-valuemax={Math.round(duration)}
                  aria-valuenow={Math.round(displayPosition)}
                  aria-valuetext={`${formatTime(displayPosition)} de ${formatTime(duration)}`}
                  onPointerDown={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const ratio = clamp((e.clientX - rect.left) / rect.width, 0, 1);
                    scrubRef.current = ratio * duration;
                    setScrub(scrubRef.current);
                    e.currentTarget.setPointerCapture(e.pointerId);
                  }}
                  onPointerMove={(e) => {
                    if (scrubRef.current === null) return;
                    const rect = e.currentTarget.getBoundingClientRect();
                    const ratio = clamp((e.clientX - rect.left) / rect.width, 0, 1);
                    scrubRef.current = ratio * duration;
                    setScrub(scrubRef.current);
                  }}
                  onPointerUp={() => {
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
                  <OverallWaveform
                    peaks={overallPeaks}
                    progress={duration > 0 ? clamp(displayPosition / duration, 0, 1) : 0}
                    markers={markers}
                    duration={duration}
                    repeatRegion={repeatRegion}
                  />
                  {markers.map((marker) => (
                    <span
                      key={marker.id}
                      className="mixer-songline-marker-label"
                      style={{
                        left: `${duration > 0 ? Math.min(96, (marker.time / duration) * 100) : 0}%`,
                      }}
                    >
                      {marker.name}
                    </span>
                  ))}
                </div>
              )}
            </section>
            {tracks.length === 0 ? (
              <div className="channel-bank" aria-label="Canais do mixer">
                <div className="mixer-bank-hint" aria-hidden="true">
                  Os canais aparecem aqui, com faders mais baixos e o MASTER à direita.
                </div>
                {masterStrip}
              </div>
            ) : (
              <div className="channel-bank" aria-label="Canais do mixer">
                {tracks.map((track, index) => {
                  const color = track.color;
                  return (
                    <article
                      key={track.id}
                      className="channel-strip"
                      style={{ "--track-color": color } as CSSProperties}
                    >
                      <div
                        className="scribble"
                        style={{
                          background: `linear-gradient(180deg, ${color}, ${color}dd)`,
                        }}
                      >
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
                        <button
                          className="channel-remove"
                          onClick={() => removeTrack(track)}
                          aria-label={`Remover faixa ${track.name}`}
                          title={`Remover faixa ${track.name}`}
                        >
                          ✕
                        </button>
                      </div>
                      <div className="channel-meta">{formatTime(track.duration)}</div>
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
                          className={`toggle-btn toggle-repeat${track.repeat ? " toggle-on" : ""}`}
                          aria-pressed={track.repeat}
                          aria-label={`Repetir faixa ${track.name} no trecho A/B selecionado`}
                          title="Incluir esta faixa na repetição A/B de faixas selecionadas"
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
                      <div className="channel-value">
                        {Math.round(track.volume * 100)}% · {formatDb(track.volume)}
                      </div>
                    </article>
                  );
                })}

                {masterStrip}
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
            role="tabpanel"
            aria-labelledby="tab-linha-do-tempo"
            className="panel panel-scroll"
          >
            <div className="card timeline-card">
              <div className="card-head">
                <h2>LINHA DO TEMPO</h2>
                <strong className="accent-text">
                  {formatTime(displayPosition)} / {formatTime(duration)}
                </strong>
              </div>
              <OverallWaveform
                peaks={overallPeaks}
                progress={duration > 0 ? clamp(displayPosition / duration, 0, 1) : 0}
                markers={markers}
                duration={duration}
                repeatRegion={repeatRegion}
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
                {repeatRegion
                  ? ` Repetição A/B: ${formatTime(repeatRegion.start)}–${formatTime(repeatRegion.end)}.`
                  : ""}
              </small>
              <button
                className="btn btn-primary btn-block"
                disabled={tracks.length === 0 || detectingSections}
                onClick={() => void detectSectionsAutomatically()}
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
                        onClick={() => void playAudio(marker.time)}
                        aria-label={`Tocar a partir do marcador ${marker.name} em ${formatTime(marker.time)}`}
                      >
                        ▶ {formatTime(marker.time)}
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

            <div className="card">
              <div className="card-head">
                <h2>REPETIÇÃO A / B</h2>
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
              <label className="check-label" htmlFor="repeat-selected">
                <input
                  id="repeat-selected"
                  type="checkbox"
                  checked={repeatSelectedOnly}
                  disabled={!repeatEnabled}
                  onChange={(e) => setRepeatSelectedOnly(e.target.checked)}
                />
                Repetir somente faixas com RPT ligado no mixer
              </label>
              <div className="form-grid">
                <div>
                  <label htmlFor="repeat-start">
                    Início A (segundos){repeatStart !== null ? ` — ${formatTime(repeatStart)}` : ""}
                  </label>
                  <input
                    id="repeat-start"
                    className="text-input"
                    type="text"
                    inputMode="decimal"
                    value={repeatStartInput}
                    disabled={!repeatEnabled}
                    onChange={(e) => setRepeatStartInput(e.target.value)}
                  />
                  <button
                    className="btn btn-ghost btn-small btn-block"
                    disabled={!repeatEnabled}
                    onClick={() => setRepeatStartInput(position.toFixed(1))}
                  >
                    A NA POSIÇÃO ATUAL
                  </button>
                </div>
                <div>
                  <label htmlFor="repeat-end">
                    Final B (segundos){repeatEnd !== null ? ` — ${formatTime(repeatEnd)}` : ""}
                  </label>
                  <input
                    id="repeat-end"
                    className="text-input"
                    type="text"
                    inputMode="decimal"
                    value={repeatEndInput}
                    disabled={!repeatEnabled}
                    onChange={(e) => setRepeatEndInput(e.target.value)}
                  />
                  <button
                    className="btn btn-ghost btn-small btn-block"
                    disabled={!repeatEnabled}
                    onClick={() => setRepeatEndInput(position.toFixed(1))}
                  >
                    B NA POSIÇÃO ATUAL
                  </button>
                </div>
                <div>
                  <label htmlFor="repeat-count">Repetições adicionais</label>
                  <select
                    id="repeat-count"
                    className="text-input"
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
                </div>
                <div>
                  <label htmlFor="repeat-finish">Ao terminar as repetições</label>
                  <select
                    id="repeat-finish"
                    className="text-input"
                    value={repeatFinish}
                    disabled={!repeatEnabled || repeatCount === "infinite" || repeatCount === "0"}
                    onChange={(e) => setRepeatFinish(e.target.value as "continue" | "stop")}
                  >
                    <option value="continue">Continuar depois do ponto B</option>
                    <option value="stop">Parar no ponto B</option>
                  </select>
                </div>
              </div>
              <div className="chip-row">
                <button
                  className="btn btn-ghost btn-small"
                  disabled={!repeatEnabled}
                  onClick={() => {
                    setRepeatStartInput("0");
                    setRepeatEndInput(String(Math.min(10, duration || 10)));
                  }}
                >
                  RESETAR A/B
                </button>
                {loopTotalFromStart !== null && (
                  <span className="muted">
                    {Number.isFinite(loopTotalFromStart)
                      ? `Do início, leva cerca de ${formatTime(loopTotalFromStart)} no total.`
                      : "Infinito: toca até pausar/parar."}
                  </span>
                )}
              </div>
              {repeatEnabled && repeatValidation.errors.length > 0 && (
                <div className="alert-box alert-error" role="alert">
                  {repeatValidation.errors.map((err, i) => (
                    <div key={i}>• {err}</div>
                  ))}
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
                Mudar a repetição ou o tempo durante o play reinicia da posição atual.
              </small>
            </div>
          </section>
        )}

        {activeTab === "tempo" && (
          <section
            id="panel-tempo"
            role="tabpanel"
            aria-labelledby="tab-tempo"
            className="panel panel-scroll"
          >
            <div className="tempo-layout">
              <div className="card" role="status" aria-label="Diagnóstico de tempo e tom">
                <h2>DIAGNÓSTICO</h2>
                <p className="muted">
                  BPM: {originalBpm} → {targetBpm} (
                  {playbackRate >= 1 ? "+" : ""}
                  {Math.round((playbackRate - 1) * 100)}%, razão{" "}
                  {playbackRate.toFixed(2).replace(".", ",")}×) · Quadrado BPM:{" "}
                  {bpmChangeEnabled ? "MARCADO" : "desmarcado"} · Tom:{" "}
                  {effectiveSemitones > 0 ? "+" : ""}
                  {effectiveSemitones} semitom(ns) · Quadrado tom:{" "}
                  {pitchChangeEnabled ? "MARCADO" : "desmarcado"} · Estado:{" "}
                  {stretchError
                    ? "ERRO no ajuste com qualidade (alteração imediata ativa)"
                    : stretching
                      ? `AJUSTANDO ${stretching.percent}% — som novo já aplicado de forma imediata`
                      : needsTransform
                        ? "APLICADO com qualidade"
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
                        ? `Ajustando para ${currentEffectiveBpm} BPM… ainda tocando a ${appliedTransform.bpm} BPM até ficar pronto.`
                        : targetBpm === originalBpm
                          ? `Ativado, mas o BPM alvo é igual ao original (${originalBpm}). Mude o valor no fader ou nos botões +5/−5 para ouvir diferença.`
                          : `Valendo: ${currentEffectiveBpm} BPM, com o tom preservado.`
                      : `Desativado: toca no andamento original (${originalBpm} BPM). O fader só prepara o valor.`
                  }
                />
                <div className="bpm-label">BPM ALVO</div>
                <div className="bpm-value" aria-live="polite">
                  {targetBpm}
                </div>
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
                      (cerca de {currentEffectiveBpm} BPM
                      {currentEffectiveBpm !== targetBpm
                        ? ", limitado a 0,5×–2×"
                        : ""}
                      ), <strong>sem mudar o tom</strong>.
                    </>
                  ) : (
                    <>
                      Preparado: {targetBpm} BPM (
                      {preparedRate.toFixed(2).replace(".", ",")}×). Marque o
                      quadrado acima para valer — o tom é preservado, não muda
                      junto como numa fita.
                    </>
                  )}
                </p>
                {stretching && (
                  <div className="alert-box alert-warning" role="status">
                    {stretching.waiting
                      ? "Você mexeu no valor — o ajuste começa assim que parar de mexer, para gerar uma vez só no valor final."
                      : `Ajustando as faixas… ${stretching.percent}% (${stretching.done}/${stretching.total} pronta(s)). O som novo entra sozinho quando terminar, mesmo durante o play — não precisa parar e dar play de novo.`}
                  </div>
                )}
                {!stretching && bpmChangeEnabled && targetBpm !== originalBpm && !transformPending && tracks.length > 0 && (
                  <div className="alert-box alert-success" role="status">
                    ✓ Ajuste aplicado: tocando a {currentEffectiveBpm} BPM com o tom preservado.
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
                        ? "Ativado, mas em 0 semitons é o tom original. Toque em +1 ou −1 para ouvir diferença."
                        : transformPending
                          ? `Ajustando o tom para ${semitones > 0 ? "+" : ""}${semitones}… ainda no tom anterior até ficar pronto.`
                          : `Valendo: tom ${semitones > 0 ? "+" : ""}${semitones} semitom(ns), andamento preservado.`
                      : "Desativado: tom original. Os botões só preparam o valor."
                  }
                />
                <div className="bpm-label">TOM (SEMITONS)</div>
                <div className="bpm-value" aria-live="polite">
                  {semitones > 0 ? `+${semitones}` : semitones}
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

              <div className="card">
                <h2>COMPASSO E CLIQUE</h2>
                <div className="form-grid">
                  <div>
                    <label htmlFor="bpm-original">BPM original da música</label>
                    <input
                      id="bpm-original"
                      className="text-input"
                      type="text"
                      inputMode="numeric"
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
                        ? `Compasso ${metronomeBar} · ${targetBpm} BPM em ${beatsPerBar}/4.`
                        : "Sozinho, sem as faixas, no BPM alvo e compasso escolhidos."}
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
          </section>
        )}

        {activeTab === "projeto" && (
          <section
            id="panel-projeto"
            role="tabpanel"
            aria-labelledby="tab-projeto"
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
                />
                <div className="chip-row">
                  <button className="btn btn-primary btn-small" onClick={saveProjectName}>SALVAR NOME</button>
                  <button className="btn btn-ghost btn-small" onClick={duplicateProject}>DUPLICAR</button>
                  <button className="btn btn-ghost btn-small" onClick={shareProject}>COMPARTILHAR</button>
                  <button className="btn btn-danger btn-small" onClick={newProject}>NOVO PROJETO</button>
                </div>
                <p className="muted">
                  Salvar guarda <strong>só o nome</strong>, neste dispositivo. Os WAV não
                  são salvos: ao abrir depois, importe as faixas de novo.
                </p>
                <h3>Projetos salvos ({projects.length})</h3>
                {projects.length === 0 ? (
                  <p className="muted">Nenhum nome salvo ainda.</p>
                ) : (
                  <div className="saved-list">
                    {projects.map((name) => (
                      <div key={name} className="saved-row">
                        <strong title={name}>{name}</strong>
                        <span className="saved-actions">
                          <button
                            className="btn btn-primary btn-small"
                            onClick={() => openSavedProject(name)}
                            aria-label={`Abrir projeto ${name}`}
                          >
                            ABRIR
                          </button>
                          <button
                            className="btn btn-danger btn-small"
                            onClick={() => deleteProjectName(name)}
                            aria-label={`Excluir nome de projeto ${name}`}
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
                    ? ` · memória estimada: ${formatMemory(totalMemory)}`
                    : ""}
                  . Só arquivos WAV; inválidos são recusados com o motivo.
                </p>
                {totalMemory > MEMORY_WARN_BYTES && (
                  <div className="alert-box alert-warning" role="alert">
                    Projeto pesado para celular/iPad: se travar, remova faixas ou use
                    arquivos mais curtos.
                  </div>
                )}
                <details className="help-details">
                  <summary>Limites e ajuda rápida</summary>
                  <ul>
                    <li>Até {MAX_TRACKS} faixas WAV por projeto; outros formatos são recusados.</li>
                    <li>Salvar guarda só o nome do projeto neste dispositivo — nenhum áudio sai do aparelho.</li>
                    <li>Alteração de BPM e de tom só valem com os quadrados marcados na aba TEMPO/TOM; o BPM preserva o tom e o tom preserva o andamento. Mudanças extremas podem gerar artefatos leves.</li>
                    <li>Seções automáticas são sugestões pela energia: confira os marcadores.</li>
                    <li>Pausar/buscar dentro do A/B reinicia a contagem de repetições.</li>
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
                  APAGAR NOMES SALVOS
                </button>
              </div>

              <div className="card">
                <h2>CRIAÇÃO DE FAIXAS</h2>
                <p>
                  <strong className="warning-text">EM DESENVOLVIMENTO</strong> — a gravação
                  ainda não funciona nesta versão.
                </p>
                <p className="muted">
                  A ideia futura é gravar voz e instrumentos (com cabo P10, via interface
                  de áudio). Por enquanto, grave em outro app, exporte em WAV e importe
                  no mixer.
                </p>
                <button className="btn btn-ghost btn-block" disabled aria-disabled="true">
                  GRAVAÇÃO INDISPONÍVEL NESTA VERSÃO
                </button>
              </div>

              <div className="card">
                <h2>MULTIMUSIC PRO</h2>
                <p>
                  <strong className="warning-text">EM DESENVOLVIMENTO</strong> — ainda não
                  há versão Pro para assinar; isto é só uma prévia das ideias.
                </p>
                <ul className="pro-list">
                  <li>Mais ferramentas de edição e mixagem avançada.</li>
                  <li>Projetos personalizados e apresentação ao vivo.</li>
                  <li>Transposição e recursos extras de BPM.</li>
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

      <footer className="transport" aria-label="Transporte">
        {playing ? (
          <button className="btn btn-primary transport-main" onClick={pauseAudio} aria-label="Pausar reprodução">
            ❚❚ <span className="transport-label">PAUSAR</span>
          </button>
        ) : (
          <button
            className="btn btn-primary transport-main"
            onClick={() => void playAudio()}
            disabled={tracks.length === 0 || !!importing}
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
        <div className="transport-time" aria-hidden="true">
          {formatTime(displayPosition)} / {formatTime(duration)}
          {(clickEnabled || playbackRate !== 1) && tracks.length > 0
            ? ` · C${currentMusical.bar} T${currentMusical.beat}`
            : ""}
        </div>
        <button
          className="transport-chip"
          onClick={() => selectTab("tempo")}
          aria-label={transformPending ? `Ajustando as faixas, ainda tocando a ${appliedTransform.bpm} BPM. Abrir painel de tempo e tom` : `Andamento valendo ${currentEffectiveBpm} BPM${effectiveSemitones !== 0 ? `, tom ${effectiveSemitones > 0 ? "mais" : "menos"} ${Math.abs(effectiveSemitones)} semitons` : ""}, compasso ${beatsPerBar} por 4${clickEnabled ? ", clique ligado" : ""}. Abrir painel de tempo e tom`}
        >
          {transformPending
            ? `Ajustando… ${appliedTransform.bpm} BPM`
            : `${currentEffectiveBpm} BPM`}
          {!transformPending && effectiveSemitones !== 0
            ? ` · Tom ${effectiveSemitones > 0 ? "+" : ""}${effectiveSemitones}`
            : ""}{" "}
          · {beatsPerBar}/4{clickEnabled ? " · CLIQUE" : ""}
        </button>
        <div className="transport-master" aria-hidden="true">
          MASTER {Math.round(volumeMaster * 100)}%
        </div>
      </footer>
        </>
      )}
      {screen !== "mesa" && statusToast}
    </main>
  );
}
