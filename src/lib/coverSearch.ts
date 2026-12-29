// Busca de capa pelo nome da música (iTunes Search API, pública e
// sem chave). Funções puras de montagem/parse, testáveis sem rede.
// A capa é melhoria visual: sem internet ou sem resultado, o app
// segue funcionando normalmente. Só referenciamos a URL da capa
// escolhida pela pessoa; nenhuma imagem é baixada/embutida.

export interface CoverOption {
  trackName: string;
  artistName: string;
  collectionName: string;
  /** URL da capa em tamanho bom para o palco. */
  coverUrl: string;
  /** URL menor para a grade de opções. */
  thumbUrl: string;
}

/**
 * Termo de busca a partir do nome da música. Se a pessoa escrever
 * "música – artista" (ou "música - artista"), o artista entra no
 * termo e acerta mais.
 */
export function coverSearchTerm(songName: string): string {
  return songName.replace(/\s*[–—-]\s*/g, " ").replace(/\s+/g, " ").trim();
}

export function coverSearchUrl(songName: string, limit = 6): string {
  const term = encodeURIComponent(coverSearchTerm(songName));
  return `https://itunes.apple.com/search?term=${term}&media=music&entity=song&limit=${limit}&country=BR&lang=pt_br`;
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
      trackName: typeof r.trackName === "string" ? r.trackName : "Música",
      artistName: typeof r.artistName === "string" ? r.artistName : "",
      collectionName:
        typeof r.collectionName === "string" ? r.collectionName : "",
      coverUrl,
      thumbUrl: artwork,
    });
    if (options.length >= 6) break;
  }
  return options;
}
