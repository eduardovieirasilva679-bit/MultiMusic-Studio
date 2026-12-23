import { useEffect, useRef, useState } from "react";
import type { ChangeEvent } from "react";

type Track = {
  id: number;
  file: File;
  name: string;
  volume: number;
  pan: number;
  mute: boolean;
  solo: boolean;
};

type Screen =
  | "abertura"
  | "inicio"
  | "multitracks"
  | "gravacao"
  | "projetos"
  | "configuracoes"
  | "pro";

const bg = "#10151d";
const panel = "#1d2733";
const green = "#22c9a5";

const btn: React.CSSProperties = {
  width: "100%",
  padding: 16,
  borderRadius: 10,
  border: "1px solid #344454",
  background: panel,
  color: "white",
  fontWeight: "bold",
  textAlign: "left",
  cursor: "pointer",
  marginBottom: 10,
};

function Meter({ value }: { value: number }) {
  return (
    <div
      style={{
        height: 130,
        width: 15,
        background: "#10151d",
        display: "flex",
        flexDirection: "column-reverse",
        gap: 2,
        padding: 2,
        borderRadius: 4,
      }}
    >
      {Array.from({ length: 20 }, (_, i) => {
        const active = value * 20 >= i + 1;
        const color = i >= 18 ? "#ef4444" : i >= 15 ? "#eab308" : "#22c55e";
        return (
          <div
            key={i}
            style={{
              flex: 1,
              borderRadius: 2,
              background: active ? color : "#344454",
            }}
          />
        );
      })}
    </div>
  );
}

export default function App() {
  const [screen, setScreen] = useState<Screen>("abertura");
  const [tracks, setTracks] = useState<Track[]>([]);
  const [playing, setPlaying] = useState(false);
  const [message, setMessage] = useState("Importe suas faixas WAV");
  const [master, setMaster] = useState(1);
  const [levels, setLevels] = useState<number[][]>([]);
  const [masterLevels, setMasterLevels] = useState([0, 0]);

  const ctx = useRef<AudioContext | null>(null);
  const sources = useRef<AudioBufferSourceNode[]>([]);
  const gains = useRef<GainNode[]>([]);
  const pans = useRef<StereoPannerNode[]>([]);
  const analysers = useRef<AnalyserNode[]>([]);
  const masterGain = useRef<GainNode | null>(null);
  const masterAnalysers = useRef<AnalyserNode[]>([]);
  const runId = useRef(0);

  useEffect(() => {
    if (screen !== "abertura") return;
    const timer = window.setTimeout(() => setScreen("inicio"), 3000);
    return () => window.clearTimeout(timer);
  }, [screen]);

  function peak(analyser: AnalyserNode) {
    const data = new Float32Array(analyser.fftSize);
    analyser.getFloatTimeDomainData(data);
    let result = 0;
    for (const n of data) result = Math.max(result, Math.abs(n));
    return Math.min(1, result);
  }

  function updateMix(list: Track[]) {
    const soloExists = list.some((t) => t.solo);
    list.forEach((t, i) => {
      if (gains.current[i]) {
        gains.current[i].gain.setTargetAtTime(
          t.mute || (soloExists && !t.solo) ? 0 : t.volume,
          ctx.current?.currentTime || 0,
          0.02
        );
      }
      if (pans.current[i]) {
        pans.current[i].pan.setTargetAtTime(
          t.pan,
          ctx.current?.currentTime || 0,
          0.02
        );
      }
    });
  }

  useEffect(() => {
    updateMix(tracks);
  }, [tracks]);

  useEffect(() => {
    if (masterGain.current && ctx.current) {
      masterGain.current.gain.setTargetAtTime(
        master,
        ctx.current.currentTime,
        0.02
      );
    }
  }, [master]);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      setLevels(analysers.current.map((a) => [peak(a), peak(a)]));
      setMasterLevels(masterAnalysers.current.map(peak));
    }, 50);
    return () => window.clearInterval(timer);
  }, [playing]);

  function clearAudio() {
    sources.current.forEach((s) => {
      try {
        s.onended = null;
        s.stop();
        s.disconnect();
      } catch {}
    });

    gains.current.forEach((n) => {
      try {
        n.disconnect();
      } catch {}
    });
    pans.current.forEach((n) => {
      try {
        n.disconnect();
      } catch {}
    });
    analysers.current.forEach((n) => {
      try {
        n.disconnect();
      } catch {}
    });
    masterAnalysers.current.forEach((n) => {
      try {
        n.disconnect();
      } catch {}
    });

    try {
      masterGain.current?.disconnect();
    } catch {}

    sources.current = [];
    gains.current = [];
    pans.current = [];
    analysers.current = [];
    masterAnalysers.current = [];
    masterGain.current = null;

    setLevels([]);
    setMasterLevels([0, 0]);
  }

  function stop() {
    runId.current++;
    clearAudio();
    setPlaying(false);
    setMessage("Reprodução parada");
  }

  function importFiles(e: ChangeEvent<HTMLInputElement>) {
    stop();
    const files = Array.from(e.target.files || []).filter((f) =>
      f.name.toLowerCase().endsWith(".wav")
    );

    const list = files.map(
      (file, i): Track => ({
        id: Date.now() + i,
        file,
        name: file.name.replace(/\.wav$/i, ""),
        volume: 1,
        pan: 0,
        mute: false,
        solo: false,
      })
    );

    setTracks(list);
    setMessage(`${list.length} faixa(s) importada(s)`);
    e.target.value = "";
  }

  function editTrack(id: number, changes: Partial<Track>) {
    setTracks((old) =>
      old.map((t) => (t.id === id ? { ...t, ...changes } : t))
    );
  }

  async function play() {
    if (!tracks.length) {
      setMessage("Importe primeiro suas faixas WAV");
      return;
    }

    stop();
    const currentRun = runId.current;

    try {
      const audio = ctx.current || new AudioContext();
      ctx.current = audio;
      await audio.resume();

      const buffers = await Promise.all(
        tracks.map((t) =>
          t.file.arrayBuffer().then((b) => audio.decodeAudioData(b))
        )
      );

      if (currentRun !== runId.current) return;

      const masterNode = audio.createGain();
      masterNode.gain.value = master;
      masterNode.connect(audio.destination);
      masterGain.current = masterNode;

      const masterSplit = audio.createChannelSplitter(2);
      const masterAnalyser = audio.createAnalyser();
      masterAnalyser.fftSize = 256;
      masterNode.connect(masterAnalyser);
      masterAnalyser.connect(masterSplit);

      const left = audio.createAnalyser();
      const right = audio.createAnalyser();
      left.fftSize = right.fftSize = 256;
      masterSplit.connect(left, 0);
      masterSplit.connect(right, 1);
      masterAnalysers.current = [left, right];

      buffers.forEach((buffer) => {
        const source = audio.createBufferSource();
        const gain = audio.createGain();
        const pan = audio.createStereoPanner();
        const analyser = audio.createAnalyser();

        source.buffer = buffer;
        analyser.fftSize = 256;

        source.connect(gain);
        gain.connect(pan);
        pan.connect(masterNode);
        pan.connect(analyser);

        sources.current.push(source);
        gains.current.push(gain);
        pans.current.push(pan);
        analysers.current.push(analyser);
      });

      updateMix(tracks);
      setLevels(tracks.map(() => [0, 0]));

      let finished = 0;
      sources.current.forEach((source) => {
        source.onended = () => {
          if (currentRun !== runId.current) return;
          finished++;
          if (finished === sources.current.length) {
            clearAudio();
            setPlaying(false);
            setMessage("Reprodução finalizada");
          }
        };
      });

      const startAt = audio.currentTime + 0.15;
      sources.current.forEach((source) => source.start(startAt));

      setPlaying(true);
      setMessage("Reproduzindo...");
    } catch (error) {
      console.error(error);
      clearAudio();
      setPlaying(false);
      setMessage("Erro ao reproduzir o áudio");
    }
  }

  const back = () => setScreen("inicio");

  if (screen === "abertura") {
    return (
      <main
        style={{
          minHeight: "100vh",
          background: "#080d12",
          color: "white",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: "Arial",
        }}
      >
        <style>{`
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      @keyframes wave {
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  0%,100% { transform: scaleY(.25); opacity:.5 }
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              50% { transform: scaleY(1); opacity:1 }
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        }
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  @keyframes appear {
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              from { opacity:0; transform:translateY(15px) }
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          to { opacity:1; transform:translateY(0) }
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    }
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            `}</style>
        <div
          style={{ display: "flex", gap: 5, height: 100, alignItems: "center" }}
        >
          {Array.from({ length: 31 }, (_, i) => (
            <div
              key={i}
              style={{
                width: 5,
                height: 25 + ((i * 17) % 65),
                borderRadius: 8,
                background: i % 2 ? "#16a8c8" : green,
                animation: `wave ${
                  0.45 + (i % 5) * 0.13
                }s ease-in-out infinite`,
                animationDelay: `${i * 0.035}s`,
              }}
            />
          ))}
        </div>
        <div style={{ textAlign: "center", animation: "appear 1.2s both" }}>
          <h1 style={{ fontSize: 38, margin: "15px 0 3px" }}>MultiMusic</h1>
          <div style={{ color: green, letterSpacing: 8, fontWeight: "bold" }}>
            STUDIO
          </div>
        </div>
        <p
          style={{
            position: "absolute",
            bottom: 25,
            color: "#71818e",
            letterSpacing: 3,
            fontSize: 11,
          }}
        >
          YOUR MUSIC. YOUR STUDIO.
        </p>
      </main>
    );
  }

  if (screen === "inicio") {
    const options: [string, Screen, string][] = [
      [
        "🎚️ USAR MULTITRACKS",
        "multitracks",
        "Importar, reproduzir e mixar suas músicas.",
      ],
      ["🎙️ CRIAÇÃO DE FAIXAS", "gravacao", "Gravar voz e instrumentos."],
      ["📁 PROJETOS SALVOS", "projetos", "Acessar seus trabalhos."],
      ["👑 CONHECER MULTIMUSIC PRO", "pro", "Conheça os recursos exclusivos."],
      ["⚙️ CONFIGURAÇÕES", "configuracoes", "Preferências do aplicativo."],
    ];

    return (
      <main
        style={{
          minHeight: "100vh",
          background: bg,
          color: "white",
          padding: 24,
          fontFamily: "Arial",
        }}
      >
        <header style={{ textAlign: "center", padding: "25px 0" }}>
          <h1 style={{ color: green, fontSize: 34 }}>MultiMusic</h1>
          <b style={{ color: green, letterSpacing: 7 }}>STUDIO</b>
          <p style={{ color: "#9eacbb" }}>
            Seu estúdio musical onde você estiver.
          </p>
        </header>
        <h3>O que você deseja fazer?</h3>
        {options.map(([title, target, description]) => (
          <button key={target} style={btn} onClick={() => setScreen(target)}>
            {title}
            <div
              style={{
                fontSize: 12,
                color: "#9eacbb",
                marginTop: 7,
                fontWeight: "normal",
              }}
            >
              {description}
            </div>
          </button>
        ))}
      </main>
    );
  }

  if (screen !== "multitracks") {
    const titles: Record<
      Exclude<Screen, "abertura" | "inicio" | "multitracks">,
      string
    > = {
      gravacao: "Criação de faixas",
      projetos: "Projetos",
      configuracoes: "Configurações",
      pro: "MultiMusic PRO",
    };

    return (
      <main
        style={{
          minHeight: "100vh",
          background: bg,
          color: "white",
          padding: 24,
          fontFamily: "Arial",
        }}
      >
        <h1 style={{ color: green }}>{titles[screen]}</h1>
        <p style={{ color: "#9eacbb" }}>
          {screen === "pro"
            ? "Transposição ampliada, edição avançada, biblioteca exclusiva e ferramentas para apresentações."
            : screen === "projetos"
            ? "Aqui ficará sua biblioteca de projetos salvos."
            : screen === "gravacao"
            ? "Aqui construiremos o ambiente para gravar voz e instrumentos."
            : "Configurações de áudio, interfaces, gravação e preferências."}
        </p>
        {screen === "projetos" && (
          <button style={btn} onClick={() => setScreen("multitracks")}>
            + ABRIR MIXER
          </button>
        )}
        <button style={btn} onClick={back}>
          VOLTAR AO MENU
        </button>
      </main>
    );
  }

  return (
    <main
      style={{
        minHeight: "100vh",
        background: bg,
        color: "white",
        padding: 16,
        fontFamily: "Arial",
        boxSizing: "border-box",
      }}
    >
      <header
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 10,
          flexWrap: "wrap",
        }}
      >
        <div>
          <h1 style={{ color: green, marginBottom: 2 }}>MultiMusic</h1>
          <p style={{ color: "#9eacbb", marginTop: 0 }}>STUDIO · MULTITRACKS</p>
        </div>
        <button
          onClick={() => {
            stop();
            back();
          }}
          style={{
            padding: 12,
            background: "#304052",
            color: "white",
            border: 0,
            borderRadius: 8,
          }}
        >
          ← MENU
        </button>
      </header>

      <section
        style={{
          background: panel,
          padding: 16,
          borderRadius: 14,
          marginBottom: 15,
        }}
      >
        <h2>Player</h2>
        <label
          style={{
            display: "block",
            padding: 14,
            background: "#304052",
            borderRadius: 8,
            textAlign: "center",
            cursor: "pointer",
          }}
        >
          📂 IMPORTAR FAIXAS WAV
          <input
            type="file"
            accept=".wav,audio/wav"
            multiple
            onChange={importFiles}
            style={{ display: "none" }}
          />
        </label>

        <div style={{ display: "flex", gap: 10, marginTop: 12 }}>
          <button
            onClick={playing ? stop : play}
            style={{
              ...btn,
              background: playing ? "#8b3030" : "#176b58",
              textAlign: "center",
              margin: 0,
            }}
          >
            {playing ? "■ STOP" : "▶ PLAY"}
          </button>
          <button
            onClick={stop}
            style={{ ...btn, textAlign: "center", margin: 0 }}
          >
            STOP
          </button>
        </div>
        <p style={{ color: "#9eacbb", fontSize: 13 }}>{message}</p>
      </section>

      <section
        style={{
          background: panel,
          padding: 16,
          borderRadius: 14,
          marginBottom: 15,
        }}
      >
        <h2>MASTER</h2>
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          {masterLevels.map((v, i) => (
            <div key={i} style={{ textAlign: "center" }}>
              <Meter value={v} />
              <small>{i === 0 ? "L" : "R"}</small>
            </div>
          ))}
          <div style={{ flex: 1 }}>
            <b>Volume MASTER</b>
            <h2 style={{ color: green }}>{Math.round(master * 100)}%</h2>
            <input
              type="range"
              min="0"
              max="2"
              step="0.01"
              value={master}
              onChange={(e) => setMaster(Number(e.target.value))}
              style={{ width: "100%" }}
            />
            <small style={{ color: "#9eacbb" }}>
              Acima de 100% pode causar distorção.
            </small>
          </div>
        </div>
      </section>

      <h2>Faixas ({tracks.length})</h2>
      <div
        style={{
          display: "flex",
          gap: 12,
          overflowX: "auto",
          paddingBottom: 15,
          alignItems: "stretch",
        }}
      >
        {tracks.map((track, i) => (
          <section
            key={track.id}
            style={{
              minWidth: 220,
              width: 220,
              flexShrink: 0,
              background: panel,
              borderRadius: 12,
              padding: 12,
              boxSizing: "border-box",
            }}
          >
            <input
              value={track.name}
              onChange={(e) => editTrack(track.id, { name: e.target.value })}
              style={{
                width: "100%",
                boxSizing: "border-box",
                background: "#10151d",
                color: "white",
                border: "1px solid #344454",
                padding: 9,
                borderRadius: 6,
                fontWeight: "bold",
              }}
            />

            <div
              style={{
                display: "flex",
                justifyContent: "center",
                gap: 18,
                margin: "15px 0",
              }}
            >
              {[0, 1].map((side) => (
                <div key={side} style={{ textAlign: "center" }}>
                  <Meter value={levels[i]?.[side] || 0} />
                  <small>{side === 0 ? "L" : "R"}</small>
                </div>
              ))}
            </div>

            <b>VOLUME {Math.round(track.volume * 100)}%</b>
            <input
              type="range"
              min="0"
              max="1.5"
              step="0.01"
              value={track.volume}
              onChange={(e) =>
                editTrack(track.id, { volume: Number(e.target.value) })
              }
              style={{ width: "100%" }}
            />

            <b>
              PAN{" "}
              {track.pan === 0
                ? "CENTRO"
                : track.pan < 0
                ? `${Math.round(Math.abs(track.pan) * 100)}% L`
                : `${Math.round(track.pan * 100)}% R`}
            </b>
            <input
              type="range"
              min="-1"
              max="1"
              step="0.01"
              value={track.pan}
              onChange={(e) =>
                editTrack(track.id, { pan: Number(e.target.value) })
              }
              style={{ width: "100%" }}
            />

            <button
              onClick={() => editTrack(track.id, { pan: 0 })}
              style={{ ...btn, padding: 8, textAlign: "center", marginTop: 5 }}
            >
              CENTRALIZAR PAN
            </button>

            <div style={{ display: "flex", gap: 8 }}>
              <button
                onClick={() => editTrack(track.id, { mute: !track.mute })}
                style={{
                  ...btn,
                  textAlign: "center",
                  padding: 10,
                  background: track.mute ? "#a33" : "#304052",
                }}
              >
                MUTE
              </button>
              <button
                onClick={() => editTrack(track.id, { solo: !track.solo })}
                style={{
                  ...btn,
                  textAlign: "center",
                  padding: 10,
                  background: track.solo ? "#a87916" : "#304052",
                }}
              >
                SOLO
              </button>
            </div>
          </section>
        ))}
      </div>

      {!tracks.length && (
        <p style={{ color: "#9eacbb" }}>
          Suas faixas aparecerão aqui, lado a lado.
        </p>
      )}
    </main>
  );
}
