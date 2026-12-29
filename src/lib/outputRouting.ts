/**
 * Configuração de saídas da mesa: para onde cada faixa vai.
 *
 * Sem interface multicanal, o aparelho entrega 2 canais (L/R) e já
 * resolve o caso clássico de VS: click/voz guia só num lado (retorno
 * da banda) e instrumentos no outro/principal. Com interface que
 * ofereça mais canais de saída, aparecem também os canais extras
 * (3, 4, ...), cada faixa podendo ir só para um deles.
 *
 * A exportação NÃO usa estas rotas: continua sendo a mixagem completa.
 */

export type OutputRoute =
  | "principal"
  | "esquerda"
  | "direita"
  | `canal-${number}`;

export const MAX_OUTPUT_CHANNELS = 8;

export type OutputOption = {
  route: OutputRoute;
  label: string;
  hint: string;
};

/** Opções honestas para o que o destino do aparelho aceita. */
export function outputOptions(maxChannels: number): OutputOption[] {
  const options: OutputOption[] = [
    {
      route: "principal",
      label: "Principal L/R",
      hint: "Estéreo normal, com o pan da faixa",
    },
    {
      route: "esquerda",
      label: "Só esquerda",
      hint: "Soma da faixa só no canal esquerdo",
    },
    {
      route: "direita",
      label: "Só direita",
      hint: "Soma da faixa só no canal direito (retorno)",
    },
  ];
  const extra = Math.min(MAX_OUTPUT_CHANNELS, Math.floor(maxChannels) || 2);
  for (let channel = 3; channel <= extra; channel += 1) {
    options.push({
      route: `canal-${channel}`,
      label: `Canal ${channel}`,
      hint: `Soma da faixa só na saída ${channel} da interface`,
    });
  }
  return options;
}

export function isOutputRoute(value: unknown): value is OutputRoute {
  if (value === "principal" || value === "esquerda" || value === "direita") {
    return true;
  }
  if (typeof value !== "string") return false;
  const match = /^canal-(\d+)$/.exec(value);
  if (!match) return false;
  const channel = Number(match[1]);
  return channel >= 3 && channel <= MAX_OUTPUT_CHANNELS;
}

/** Canal de saída (0-based) mais alto que a rota usa. */
export function routeHighestChannel(route: OutputRoute): number {
  if (route === "principal" || route === "direita") return 1;
  if (route === "esquerda") return 0;
  return Number(route.slice("canal-".length)) - 1;
}

/**
 * Ganhos de entrada L/R para cada canal de saída.
 * - principal: L->0, R->1 (pan intacto);
 * - esquerda/direita/canal N: soma L+R só naquele canal, 0,5 de cada
 *   lado (o caminho do R leva um atraso curto no grafo para conteúdo
 *   invertido entre os canais não cancelar a soma).
 */
export function routeGains(
  route: OutputRoute,
  channels: number
): { left: number[]; right: number[] } {
  const total = Math.max(2, Math.min(MAX_OUTPUT_CHANNELS, channels));
  const left = new Array<number>(total).fill(0);
  const right = new Array<number>(total).fill(0);
  if (route === "principal") {
    left[0] = 1;
    right[1] = 1;
  } else {
    const target = Math.min(total - 1, routeHighestChannel(route));
    left[target] = 0.5;
    right[target] = 0.5;
  }
  return { left, right };
}

/** Click, guia e voz guia: o que normalmente vai só para o retorno. */
export function isCueTrackName(name: string): boolean {
  const normalized = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  return /(^|[^a-z])(click|clique|guia|guide|cue|contagem|metronomo)([^a-z]|$)/.test(
    normalized
  );
}

export const VOICE_GUIDE_ROUTE_KEY = "__voz_guia__";

/** Lê o mapa salvo (nome do arquivo -> rota), descartando lixo. */
export function sanitizeOutputRoutes(
  raw: unknown
): Record<string, OutputRoute> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out: Record<string, OutputRoute> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (key && isOutputRoute(value)) out[key] = value;
  }
  return out;
}
