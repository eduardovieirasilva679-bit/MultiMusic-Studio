import {
  biggerArtwork,
  coverSearchTerm,
  coverSearchTerms,
  coverSearchUrl,
  fetchCoverOptions,
  parseCoverResults,
  rankCoverOptions,
  scoreCoverOption,
} from "./coverSearch";

describe("busca de capa pelo nome", () => {
  it("monta o termo com artista quando escrito 'música – artista'", () => {
    expect(coverSearchTerm("Evidências – Chitãozinho & Xororó")).toBe(
      "Evidências Chitãozinho & Xororó"
    );
    expect(coverSearchTerm("  Minha   Música ")).toBe("Minha Música");
    const url = coverSearchUrl("Evidências – Chitãozinho");
    expect(url).toContain("https://itunes.apple.com/search?term=");
    expect(url).toContain("media=music");
    expect(url).toContain("entity=song");
    expect(url).toContain("limit=10");
  });

  it("amplia a capa e parseia opções sem duplicar", () => {
    expect(
      biggerArtwork("https://is1-ssl.mzstatic.com/image/thumb/x/100x100bb.jpg")
    ).toBe("https://is1-ssl.mzstatic.com/image/thumb/x/600x600bb.jpg");
    const options = parseCoverResults({
      results: [
        {
          trackName: "Evidências",
          artistName: "Chitãozinho & Xororó",
          collectionName: "Cowboy do Asfalto",
          artworkUrl100:
            "https://is1-ssl.mzstatic.com/image/thumb/a/100x100bb.jpg",
        },
        {
          trackName: "Evidências (ao vivo)",
          artistName: "Chitãozinho & Xororó",
          artworkUrl100:
            "https://is1-ssl.mzstatic.com/image/thumb/a/100x100bb.jpg",
        },
        { trackName: "Sem capa", artistName: "Alguém" },
        "lixo",
      ],
    });
    expect(options).toHaveLength(1);
    expect(options[0].coverUrl).toContain("600x600bb");
    expect(options[0].artistName).toBe("Chitãozinho & Xororó");
    expect(parseCoverResults(null)).toEqual([]);
    expect(parseCoverResults({ results: [] })).toEqual([]);
  });
});

describe("caso real: Na terra como no céu", () => {
  it("limpa sufixos de trabalho que quebravam a busca", () => {
    expect(coverSearchTerm("Na terra como no céu VS")).toBe("Na terra como no céu");
    expect(coverSearchTerm("Na terra como no céu multitrack")).toBe("Na terra como no céu");
    expect(coverSearchTerm("Na_terra_como_no_ceu_gabi")).toBe("Na terra como no ceu gabi");
    expect(coverSearchTerm("Na terra como no céu - Gabi Sampaio VS")).toBe(
      "Na terra como no céu Gabi Sampaio"
    );
    expect(coverSearchTerms("Na terra como no céu gabi")).toEqual([
      "Na terra como no céu gabi",
      "Na terra como no céu",
    ]);
  });

  it("ranqueia a Gabi Sampaio na frente e rejeita capa de outra música", () => {
    const options = parseCoverResults({
      results: [
        {
          trackName: "1 Bob Marley Vs 30 Caretas",
          artistName: "Froid & Makalister",
          artworkUrl100: "https://is1-ssl.mzstatic.com/image/thumb/errada/100x100bb.jpg",
        },
        {
          trackName: "Na Terra Como no Céu (Here as in Heaven) [feat. Weslei Santos] [Ao Vivo]",
          artistName: "Gabi Sampaio",
          artworkUrl100: "https://is1-ssl.mzstatic.com/image/thumb/certa/100x100bb.jpg",
        },
      ],
    });
    const ranked = rankCoverOptions("Na terra como no céu gabi", options);
    expect(ranked[0].artistName).toBe("Gabi Sampaio");
    expect(scoreCoverOption("Na terra como no céu gabi", ranked[0])).toBeGreaterThanOrEqual(0.75);
    expect(scoreCoverOption("Na terra como no céu VS", options[0])).toBeLessThan(0.75);
  });

  it("busca tenta termo limpo e para na capa correspondente", async () => {
    const urls: string[] = [];
    const fetchFn = async (url: string) => {
      urls.push(url);
      return {
        ok: true,
        json: async () => ({
          results: [
            {
              trackName: "Na Terra Como no Céu (Ao Vivo)",
              artistName: "Gabi Sampaio",
              artworkUrl100: "https://is1-ssl.mzstatic.com/image/thumb/certa/100x100bb.jpg",
            },
          ],
        }),
      };
    };
    const options = await fetchCoverOptions("Na terra como no céu VS", fetchFn);
    expect(options[0].artistName).toBe("Gabi Sampaio");
    expect(decodeURIComponent(urls[0])).toContain("term=Na terra como no céu&");
    expect(urls).toHaveLength(1);
  });

  it("sem rede em todas as tentativas lança; sem resultado devolve vazio", async () => {
    await expect(
      fetchCoverOptions("Na terra como no céu", async () => {
        throw new Error("offline");
      })
    ).rejects.toThrow("rede");
    await expect(
      fetchCoverOptions("Música Que Não Existe Xyz", async () => ({
        ok: true,
        json: async () => ({ results: [] }),
      }))
    ).resolves.toEqual([]);
  });
});
