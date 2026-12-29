/**
 * Capa gerada pelo programa a partir do nome do projeto: iniciais,
 * cor derivada do nome e barras de equalizador — arte própria, sem
 * imagem de terceiros. A pessoa pode trocar pela galeria ou buscar
 * capa automática; a gerada é o padrão bonito sem esforço.
 */

export function projectInitials(name: string): string {
  const words = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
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

/** Desenha a capa gerada num canvas e devolve data URL (PNG). */
export function generateProjectCover(name: string, size = 320): string {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  const hue = projectHue(name || "Meu projeto");
  const gradient = ctx.createLinearGradient(0, 0, size, size);
  gradient.addColorStop(0, `hsl(${hue} 72% 42%)`);
  gradient.addColorStop(1, `hsl(${(hue + 55) % 360} 78% 24%)`);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  // Barras de equalizador derivadas do nome.
  ctx.fillStyle = "rgba(255,255,255,0.28)";
  const bars = 9;
  const barWidth = size / (bars * 1.7);
  for (let i = 0; i < bars; i++) {
    const seed = Math.abs(Math.sin((hue + 1) * (i + 3) * 1.7));
    const height = size * (0.18 + seed * 0.42);
    const x = size * 0.12 + i * barWidth * 1.7;
    ctx.beginPath();
    ctx.roundRect(x, size - height - size * 0.1, barWidth, height, barWidth / 2);
    ctx.fill();
  }
  ctx.fillStyle = "#ffffff";
  ctx.font = `900 ${Math.round(size * 0.34)}px system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.shadowColor = "rgba(0,0,0,0.35)";
  ctx.shadowBlur = size * 0.03;
  ctx.fillText(projectInitials(name), size / 2, size * 0.38);
  return canvas.toDataURL("image/png");
}
