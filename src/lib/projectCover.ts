/**
 * Capas do projeto desenhadas no programa (arte vetorial própria em
 * canvas, sem imagem de terceiros): capa gerada pelo nome e galeria
 * de capas prontas. A pessoa pode trocar pela galeria do aparelho
 * ou buscar capa automática.
 */
import { READY_COVER_IMAGES } from "./readyCoverImages";

export function projectInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "♪";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[words.length - 1][0]).toUpperCase();
}

/** Matiz estável a partir do nome (mesmo nome = mesma cor). */
export function projectHue(name: string): number {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return hash % 360;
}

export type ReadyCoverId =
  | "ondas-roxo"
  | "ondas-azul"
  | "ondas-dourado"
  | "ondas-verde"
  | "ondas-vermelho"
  | "violao-quente"
  | "violao-azul"
  | "violao-roxo"
  | "violao-verde"
  | "violao-preto"
  | "onda"
  | "faders"
  | "palco"
  | "louvor"
  | "acustico"
  | "rock"
  | "teclado"
  | "bateria";

export const READY_COVERS: { id: ReadyCoverId; label: string }[] = [
  { id: "ondas-roxo", label: "Ondas neon · roxo" },
  { id: "ondas-azul", label: "Ondas neon · azul" },
  { id: "ondas-dourado", label: "Ondas neon · dourado" },
  { id: "ondas-verde", label: "Ondas neon · verde" },
  { id: "ondas-vermelho", label: "Ondas neon · vermelho" },
  { id: "violao-quente", label: "Violão e piano · quente" },
  { id: "violao-azul", label: "Violão e piano · azul" },
  { id: "violao-roxo", label: "Violão e piano · roxo" },
  { id: "violao-verde", label: "Violão e piano · verde" },
  { id: "violao-preto", label: "Violão e piano · preto e dourado" },
  { id: "onda", label: "Onda sonora" },
  { id: "faders", label: "Mesa de faders" },
  { id: "palco", label: "Palco e luzes" },
  { id: "louvor", label: "Louvor" },
  { id: "acustico", label: "Acústico" },
  { id: "rock", label: "Rock" },
  { id: "teclado", label: "Teclado" },
  { id: "bateria", label: "Bateria" },
];

function wrapName(ctx: CanvasRenderingContext2D, name: string, maxWidth: number): string[] {
  const words = (name || "Meu projeto").trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
    if (lines.length >= 2) break;
  }
  if (line && lines.length < 3) lines.push(line);
  return lines.slice(0, 3);
}

function drawName(
  ctx: CanvasRenderingContext2D,
  name: string,
  size: number,
  yBase: number
) {
  ctx.save();
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.shadowColor = "rgba(0,0,0,0.55)";
  ctx.shadowBlur = size * 0.025;
  ctx.fillStyle = "rgba(255,255,255,0.92)";
  ctx.font = `700 ${Math.round(size * 0.045)}px system-ui, sans-serif`;
  ctx.fillText("M U L T I M U S I C", size * 0.09, yBase - size * 0.19);
  ctx.fillStyle = "#ffffff";
  ctx.font = `900 ${Math.round(size * 0.105)}px system-ui, sans-serif`;
  const lines = wrapName(ctx, name, size * 0.82);
  lines.forEach((line, i) => {
    ctx.fillText(line, size * 0.09, yBase - (lines.length - 1 - i) * size * 0.115);
  });
  ctx.restore();
}

function baseGradient(
  ctx: CanvasRenderingContext2D,
  size: number,
  stops: [number, string][]
) {
  const g = ctx.createLinearGradient(0, 0, size, size);
  stops.forEach(([o, c]) => g.addColorStop(o, c));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const glow = ctx.createRadialGradient(size * 0.78, size * 0.16, 0, size * 0.78, size * 0.16, size * 0.75);
  glow.addColorStop(0, "rgba(255,255,255,0.28)");
  glow.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);
  const shade = ctx.createLinearGradient(0, size * 0.45, 0, size);
  shade.addColorStop(0, "rgba(0,0,0,0)");
  shade.addColorStop(1, "rgba(0,0,0,0.55)");
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, size, size);
}

function drawWave(ctx: CanvasRenderingContext2D, size: number, color: string, seed: number) {
  ctx.save();
  ctx.fillStyle = color;
  const bars = 28;
  const bw = size * 0.016;
  for (let i = 0; i < bars; i++) {
    const t = i / (bars - 1);
    const h = size * (0.06 + Math.abs(Math.sin(seed + t * 9.5)) * 0.30 * (0.45 + t * 0.55));
    const x = size * 0.08 + t * size * 0.84;
    ctx.beginPath();
    ctx.roundRect(x, size * 0.42 - h / 2, bw, h, bw / 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawFaders(ctx: CanvasRenderingContext2D, size: number, colors: string[]) {
  ctx.save();
  colors.forEach((color, i) => {
    const x = size * (0.16 + i * 0.17);
    ctx.strokeStyle = "rgba(255,255,255,0.35)";
    ctx.lineWidth = size * 0.012;
    ctx.beginPath();
    ctx.moveTo(x, size * 0.14);
    ctx.lineTo(x, size * 0.58);
    ctx.stroke();
    const y = size * (0.24 + ((i * 37) % 5) * 0.07);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x - size * 0.045, y, size * 0.09, size * 0.055, size * 0.012);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.9)";
    ctx.fillRect(x - size * 0.045, y + size * 0.024, size * 0.09, size * 0.007);
  });
  ctx.restore();
}

/** Capa gerada pelo nome: gradiente escuro elegante, onda, faders
 *  discretos e tipografia com o nome — nada de bloco com iniciais. */
export function generateProjectCover(name: string, size = 512): string {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  const hue = projectHue(name || "Meu projeto");
  baseGradient(ctx, size, [
    [0, `hsl(${hue} 68% 30%)`],
    [0.55, `hsl(${(hue + 38) % 360} 72% 18%)`],
    [1, `hsl(${(hue + 75) % 360} 80% 10%)`],
  ]);
  drawWave(ctx, size, "rgba(255,255,255,0.85)", hue / 40);
  drawFaders(ctx, size, [
    `hsl(${hue} 90% 65%)`,
    `hsl(${(hue + 45) % 360} 90% 62%)`,
    `hsl(${(hue + 90) % 360} 85% 60%)`,
    `hsl(${(hue + 140) % 360} 85% 62%)`,
    `hsl(${(hue + 190) % 360} 85% 65%)`,
  ]);
  drawName(ctx, name || "Meu projeto", size, size * 0.92);
  return canvas.toDataURL("image/png");
}

/** Capa pronta da galeria, com o nome do projeto na arte. */
export function generateReadyCover(id: ReadyCoverId, name: string, size = 512): string {
  if (READY_COVER_IMAGES[id]) return READY_COVER_IMAGES[id];
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  const label = name || "Meu projeto";
  ctx.save();
  switch (id) {
    case "onda":
      baseGradient(ctx, size, [[0, "#0b3b5e"], [0.6, "#0a5e73"], [1, "#06202e"]]);
      drawWave(ctx, size, "rgba(120,230,255,0.95)", 2.2);
      drawWave(ctx, size, "rgba(255,255,255,0.35)", 5.1);
      break;
    case "faders":
      baseGradient(ctx, size, [[0, "#23272f"], [1, "#0c0e12"]]);
      drawFaders(ctx, size, ["#35c4e8", "#7bc950", "#e8b93c", "#ef6f9c", "#b388eb"]);
      break;
    case "palco": {
      baseGradient(ctx, size, [[0, "#1b1035"], [0.6, "#3b1163"], [1, "#0a0618"]]);
      const beams = ["rgba(255,90,200,0.35)", "rgba(80,200,255,0.35)", "rgba(255,210,80,0.32)"];
      beams.forEach((color, i) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(size * (0.2 + i * 0.3), 0);
        ctx.lineTo(size * (0.02 + i * 0.34), size * 0.72);
        ctx.lineTo(size * (0.34 + i * 0.34), size * 0.72);
        ctx.closePath();
        ctx.fill();
      });
      ctx.fillStyle = "rgba(255,255,255,0.9)";
      for (let i = 0; i < 26; i++) {
        ctx.beginPath();
        ctx.arc(size * ((i * 37) % 100) / 100, size * ((i * 53) % 55) / 100, size * 0.006, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case "louvor": {
      baseGradient(ctx, size, [[0, "#f2a65a"], [0.55, "#c7517c"], [1, "#3d1d5e"]]);
      const sun = ctx.createRadialGradient(size / 2, size * 0.46, 0, size / 2, size * 0.46, size * 0.34);
      sun.addColorStop(0, "rgba(255,240,200,0.95)");
      sun.addColorStop(0.55, "rgba(255,190,110,0.55)");
      sun.addColorStop(1, "rgba(255,190,110,0)");
      ctx.fillStyle = sun;
      ctx.fillRect(0, 0, size, size);
      ctx.strokeStyle = "rgba(255,255,255,0.85)";
      ctx.lineWidth = size * 0.014;
      ctx.beginPath();
      ctx.arc(size / 2, size * 0.46, size * 0.17, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case "acustico": {
      baseGradient(ctx, size, [[0, "#8a5a33"], [0.6, "#5e3a1e"], [1, "#2a180c"]]);
      ctx.strokeStyle = "rgba(255,225,180,0.8)";
      ctx.lineWidth = size * 0.01;
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.moveTo(0, size * (0.16 + i * 0.07));
        ctx.lineTo(size, size * (0.30 + i * 0.07));
        ctx.stroke();
      }
      ctx.fillStyle = "rgba(30,16,8,0.85)";
      ctx.beginPath();
      ctx.arc(size * 0.72, size * 0.34, size * 0.16, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,225,180,0.9)";
      ctx.lineWidth = size * 0.016;
      ctx.beginPath();
      ctx.arc(size * 0.72, size * 0.34, size * 0.16, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case "rock": {
      baseGradient(ctx, size, [[0, "#3d0a0a"], [0.6, "#7a1010"], [1, "#120404"]]);
      ctx.fillStyle = "rgba(255,210,60,0.95)";
      ctx.beginPath();
      ctx.moveTo(size * 0.56, size * 0.06);
      ctx.lineTo(size * 0.34, size * 0.46);
      ctx.lineTo(size * 0.50, size * 0.46);
      ctx.lineTo(size * 0.40, size * 0.72);
      ctx.lineTo(size * 0.70, size * 0.34);
      ctx.lineTo(size * 0.53, size * 0.34);
      ctx.closePath();
      ctx.fill();
      drawWave(ctx, size, "rgba(255,255,255,0.5)", 7.7);
      break;
    }
    case "teclado": {
      baseGradient(ctx, size, [[0, "#20242c"], [1, "#0b0d11"]]);
      const whiteW = size / 8;
      for (let i = 0; i < 8; i++) {
        ctx.fillStyle = i % 2 ? "#eef1f4" : "#ffffff";
        ctx.fillRect(i * whiteW + 2, size * 0.18, whiteW - 4, size * 0.44);
      }
      ctx.fillStyle = "#11141a";
      [0, 1, 3, 4, 5].forEach((i) => {
        ctx.fillRect((i + 1) * whiteW - whiteW * 0.3, size * 0.18, whiteW * 0.6, size * 0.27);
      });
      break;
    }
    case "bateria": {
      baseGradient(ctx, size, [[0, "#123524"], [0.6, "#0d5c46"], [1, "#04150f"]]);
      const drum = (x: number, y: number, r: number, color: string) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(size * x, size * y, size * r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,0.85)";
        ctx.lineWidth = size * 0.012;
        ctx.stroke();
      };
      drum(0.5, 0.42, 0.20, "#f4f6f8");
      drum(0.24, 0.30, 0.12, "#35c4e8");
      drum(0.76, 0.30, 0.12, "#e8b93c");
      ctx.strokeStyle = "rgba(255,255,255,0.9)";
      ctx.lineWidth = size * 0.014;
      ctx.beginPath();
      ctx.moveTo(size * 0.18, size * 0.10);
      ctx.lineTo(size * 0.42, size * 0.34);
      ctx.moveTo(size * 0.84, size * 0.10);
      ctx.lineTo(size * 0.60, size * 0.34);
      ctx.stroke();
      break;
    }
  }
  ctx.restore();
  drawName(ctx, label, size, size * 0.92);
  return canvas.toDataURL("image/png");
}

/** Compõe a capa pronta com o nome do projeto no meio, legível. */
export async function compositeReadyCover(
  id: ReadyCoverId,
  name: string,
  size = 512
): Promise<string> {
  const base = READY_COVER_IMAGES[id];
  if (!base) return generateReadyCover(id, name, size);
  const img = new Image();
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error("capa"));
    img.src = base;
  });
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return base;
  ctx.drawImage(img, 0, 0, size, size);
  const shade = ctx.createRadialGradient(size/2, size/2, size*0.05, size/2, size/2, size*0.62);
  shade.addColorStop(0, "rgba(0,0,0,0.52)");
  shade.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, size, size);
  ctx.save();
  ctx.textAlign = "center";
  ctx.shadowColor = "rgba(0,0,0,0.8)";
  ctx.shadowBlur = size * 0.03;
  ctx.fillStyle = "rgba(255,255,255,0.92)";
  ctx.font = `700 ${Math.round(size * 0.04)}px system-ui, sans-serif`;
  ctx.fillText("M U L T I M U S I C", size / 2, size * 0.40);
  ctx.fillStyle = "#ffffff";
  ctx.font = `900 ${Math.round(size * 0.105)}px system-ui, sans-serif`;
  const lines = wrapName(ctx, name || "Meu projeto", size * 0.84);
  lines.forEach((line, i) => {
    ctx.fillText(line, size / 2, size * 0.52 + i * size * 0.115);
  });
  ctx.restore();
  return canvas.toDataURL("image/jpeg", 0.86);
}
