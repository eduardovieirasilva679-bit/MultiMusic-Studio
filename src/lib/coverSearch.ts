// Busca de capa pelo nome da música (iTunes Search API, pública e
// sem chave, CORS liberado). Funções puras de montagem/parse/ranking,
// testáveis sem rede; a busca com tentativas recebe o fetch por
// parâmetro. A capa é melhoria visual: sem internet ou sem
// resultado, o app segue com a capa gerada pelo nome. Só
// referenciamos a URL da capa; nenhuma imagem é baixada/embutida.
//
// Lições do caso real "Na terra como no céu":
// - o nome do projeto costuma vir com sufixo de trabalho ("VS",
//   "playback", "multitrack", "gabi"): "… VS" fazia o iTunes
//   devolver outra música e "… multitrack" devolvia zero;
// - pegar o primeiro resultado sem conferir o título aplicava capa
//   errada. Aqui o termo é limpo e os resultados são ranqueados
//   pelo título/artista antes de aplicar.

export interface CoverOption {
  trackName: string;
  artistName: string;
  collectionName: string;
  /** URL da capa em tamanho bom para o palco. */
  coverUrl: string;
  /** URL menor para a grade de opções. */
  thumbUrl: string;
}

const WORK_SUFFIXES = new Set([
  "vs",
  "playback",
  "playbacks",
  "multitrack",
  "multitracks",
  "stems",
  "stem",
  "karaoke",
  "copia",
  "copy",
  "final",
  "master",
  "mix",
  "editado",
  "editada",
]);

function normalizeText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Termo de busca a partir do nome da música/projeto: tira extensão,
 * underscores, sufixos de trabalho (VS/playback/multitrack…) e
 * pontuação, mantendo "música artista" quando escrito com travessão.
 */
export function coverSearchTerm(songName: string): string {
  let term = songName
    .replace(/\.(wav|mp3|m4a|aac|ogg|flac|mp4|mov)$/i, "")
    .replace(/[_]+/g, " ")
    .replace(/\s*[–—-]\s*/g, " ")
    .replace(/[()[\]{}]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  // Sufixos de trabalho no fim, um ou mais ("… VS playback").
  for (;;) {
    const words = term.split(" ");
    const last = normalizeText(words[words.length - 1] ?? "");
    if (words.length > 2 && WORK_SUFFIXES.has(last)) {
      term = words.slice(0, -1).join(" ");
    } else {
      break;
    }
  }
  // "multi track" / "backing track" no fim.
  term = term.replace(/\s+(multi|backing)\s+track$/i, "").trim();
  return term;
}

/**
 * Tentativas de termo, da mais específica para a mais limpa:
 * nome limpo; sem a última palavra (apelido do artista, ex. "gabi",
 * quando ela atrapalha); só as primeiras palavras do título.
 */
export function coverSearchTerms(songName: string): string[] {
  const cleaned = coverSearchTerm(songName);
  const terms: string[] = [];
  const add = (term: string) => {
    const value = term.replace(/\s+/g, " ").trim();
    if (value.length >= 3 && !terms.includes(value)) terms.push(value);
  };
  add(cleaned);
  const words = cleaned.split(" ");
  if (words.length >= 4) add(words.slice(0, -1).join(" "));
  if (words.length >= 7) add(words.slice(0, -2).join(" "));
  return terms;
}

export function coverSearchUrl(
  songName: string,
  limit = 10,
  options?: { country?: string; entity?: "song" | "album" }
): string {
  const term = encodeURIComponent(coverSearchTerm(songName));
  const country = options?.country ?? "BR";
  const entity = options?.entity ?? "song";
  return `https://itunes.apple.com/search?term=${term}&media=music&entity=${entity}&limit=${limit}&country=${country}&lang=pt_br`;
}

/** artworkUrl100 -> versão maior (600x600) quando o padrão bate. */
export function biggerArtwork(url: string): string {
  return url.replace(/\/\d+x\d+bb\.(jpg|png)$/i, "/600x600bb.$1");
}

export function parseCoverResults(raw: unknown): CoverOption[] {
  if (!raw || typeof raw !== "object") return [];
  const results = (raw as Record<string, unknown>).results;
  if (!Array.isArray(results)) return [];
  const options: CoverOption[] = [];
  const seen = new Set<string>();
  for (const entry of results) {
    if (!entry || typeof entry !== "object") continue;
    const r = entry as Record<string, unknown>;
    const artwork =
      typeof r.artworkUrl100 === "string" && r.artworkUrl100.startsWith("https://")
        ? r.artworkUrl100
        : null;
    if (!artwork) continue;
    const coverUrl = biggerArtwork(artwork);
    if (seen.has(coverUrl)) continue;
    seen.add(coverUrl);
    options.push({
      trackName:
        typeof r.trackName === "string"
          ? r.trackName
          : typeof r.collectionName === "string"
            ? r.collectionName
            : "Música",
      artistName: typeof r.artistName === "string" ? r.artistName : "",
      collectionName:
        typeof r.collectionName === "string" ? r.collectionName : "",
      coverUrl,
      thumbUrl: artwork,
    });
    if (options.length >= 10) break;
  }
  return options;
}

/**
 * Nota 0..1 de correspondência entre o nome pedido e uma opção:
 * título igual/prefixo manda; palavra do artista no nome (ex.
 * "gabi") ajuda; versão playback/karaokê que não foi pedida perde.
 */
export function scoreCoverOption(songName: string, option: CoverOption): number {
  const wanted = normalizeText(coverSearchTerm(songName));
  const title = normalizeText(option.trackName);
  const artist = normalizeText(option.artistName);
  if (!wanted || !title) return 0;
  const wantedWords = wanted.split(" ");
  const titleWords = new Set(title.split(" "));
  const titleHits = wantedWords.filter((w) => titleWords.has(w)).length;
  let score = titleHits / wantedWords.length;
  if (title === wanted) score += 0.35;
  else if (title.startsWith(wanted)) score += 0.25;
  else if (wanted.startsWith(title)) score += 0.15;
  const artistWords = artist.split(" ").filter((w) => w.length >= 3);
  if (artistWords.some((w) => wantedWords.includes(w))) score += 0.2;
  for (const versionWord of ["playback", "karaoke", "instrumental"]) {
    if (titleWords.has(versionWord) && !wantedWords.includes(versionWord)) {
      score -= 0.15;
    }
  }
  return Math.max(0, Math.min(1.2, score));
}

export function rankCoverOptions(
  songName: string,
  options: readonly CoverOption[]
): CoverOption[] {
  return [...options].sort(
    (a, b) => scoreCoverOption(songName, b) - scoreCoverOption(songName, a)
  );
}

/** Nota mínima para aplicar a capa sozinho, sem a pessoa escolher. */
export const COVER_AUTO_MIN_SCORE = 0.75;

type FetchLike = (
  url: string
) => Promise<{ ok: boolean; json: () => Promise<unknown> }>;

/**
 * Busca com tentativas: termo limpo no Brasil, termos mais curtos,
 * outro país e entidade álbum. Para na primeira tentativa com capa
 * bem correspondente; devolve as opções ranqueadas da melhor
 * tentativa. Lança só se TODAS as tentativas falharem na rede
 * (para a tela distinguir "sem internet" de "não achei").
 */
export async function fetchCoverOptions(
  songName: string,
  fetchFn: FetchLike = (url) => fetch(url)
): Promise<CoverOption[]> {
  const attempts: { term: string; country?: string; entity?: "song" | "album" }[] = [];
  for (const term of coverSearchTerms(songName)) {
    attempts.push({ term });
  }
  const [firstTerm] = coverSearchTerms(songName);
  if (firstTerm) {
    attempts.push({ term: firstTerm, country: "US" });
    attempts.push({ term: firstTerm, entity: "album" });
  }
  let best: CoverOption[] = [];
  let bestScore = 0;
  let networkFailures = 0;
  for (const attempt of attempts) {
    let options: CoverOption[];
    try {
      const response = await fetchFn(
        coverSearchUrl(attempt.term, 10, {
          country: attempt.country,
          entity: attempt.entity,
        })
      );
      if (!response.ok) throw new Error("rede");
      options = rankCoverOptions(songName, parseCoverResults(await response.json()));
    } catch {
      networkFailures += 1;
      continue;
    }
    const score = options.length
      ? scoreCoverOption(songName, options[0])
      : 0;
    if (score > bestScore) {
      best = options;
      bestScore = score;
    }
    if (bestScore >= COVER_AUTO_MIN_SCORE) break;
  }
  if (best.length === 0 && networkFailures === attempts.length && attempts.length > 0) {
    throw new Error("rede");
  }
  return best;
}
