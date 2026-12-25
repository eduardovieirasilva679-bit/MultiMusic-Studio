import {
  biggerArtwork,
  coverSearchTerm,
  coverSearchUrl,
  parseCoverResults,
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
    expect(url).toContain("limit=6");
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
