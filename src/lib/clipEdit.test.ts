import {
  clampStretch,
  clipSpan,
  defaultClipEdit,
  isClipEdited,
  mapClipSegments,
  moveClip,
  MAX_CLIP_TIMELINE_SECONDS,
  normalizeClipEdit,
  stretchClipEnd,
  stretchClipStart,
  stretchClipToLength,
  fadeGainAt,
  splitClipAt,
  stretchToProjectEnd,
  trimClipEnd,
  trimClipStart,
} from "./clipEdit";

describe("edição de bloco da faixa", () => {
  it("padrão é a faixa inteira desde o zero", () => {
    expect(defaultClipEdit(60)).toEqual({ offset: 0, trimStart: 0, trimEnd: 60, stretch: 1, fadeIn: 0, fadeOut: 0, repeatUntil: 0 });
    expect(clipSpan(defaultClipEdit(60))).toEqual({ start: 0, end: 60, length: 60 });
    expect(isClipEdited(defaultClipEdit(60), 60)).toBe(false);
  });

  it("movimentar desloca e não passa do zero", () => {
    const moved = moveClip(defaultClipEdit(60), 5);
    expect(clipSpan(moved)).toEqual({ start: 5, end: 65, length: 60 });
    expect(moveClip(moved, -10).offset).toBe(0);
  });

  it("cortar o início anda a borda e o corte juntos; expandir volta", () => {
    const cut = trimClipStart(defaultClipEdit(60), 10, 60);
    expect(cut).toEqual({ offset: 10, trimStart: 10, trimEnd: 60, stretch: 1, fadeIn: 0, fadeOut: 0, repeatUntil: 0 });
    expect(clipSpan(cut)).toEqual({ start: 10, end: 60, length: 50 });
    const back = trimClipStart(cut, -10, 60);
    expect(back).toEqual({ offset: 0, trimStart: 0, trimEnd: 60, stretch: 1, fadeIn: 0, fadeOut: 0, repeatUntil: 0 });
    // Não expande além do arquivo nem corta abaixo do mínimo.
    expect(trimClipStart(cut, -30, 60).trimStart).toBe(0);
    expect(clipSpan(trimClipStart(cut, 100, 60)).length).toBeCloseTo(0.5);
  });

  it("cortar o fim e expandir de volta", () => {
    const cut = trimClipEnd(defaultClipEdit(60), -15, 60);
    expect(cut.trimEnd).toBe(45);
    expect(trimClipEnd(cut, 100, 60).trimEnd).toBe(60);
    expect(clipSpan(trimClipEnd(cut, -100, 60)).length).toBeCloseTo(0.5);
  });

  it("normaliza valores inválidos", () => {
    expect(normalizeClipEdit(null, 60)).toEqual(defaultClipEdit(60));
    expect(normalizeClipEdit({ offset: -3, trimStart: 90, trimEnd: 10 }, 60)).toEqual({
      offset: 0,
      trimStart: 59.5,
      trimEnd: 60,
      stretch: 1,
      fadeIn: 0,
      fadeOut: 0,
      repeatUntil: 0,
    });
  });

  it("mapeia trechos da linha para dentro do arquivo, cortando fora do bloco", () => {
    // Bloco começa aos 5s da linha, com corte de 10s no início do arquivo:
    // linha 5..55 = arquivo 10..60.
    const edit = { offset: 5, trimStart: 10, trimEnd: 60, stretch: 1, fadeIn: 0, fadeOut: 0 };
    expect(
      mapClipSegments(
        [{ elapsedStart: 0, musicalStart: 0, musicalEnd: 60 }],
        edit
      )
    ).toEqual([{ elapsedStart: 5, musicalStart: 10, musicalEnd: 60, infinite: undefined }]);
    // Seek para 20s da linha: arquivo 25s.
    expect(
      mapClipSegments(
        [{ elapsedStart: 0, musicalStart: 20, musicalEnd: 60 }],
        edit
      )
    ).toEqual([{ elapsedStart: 0, musicalStart: 25, musicalEnd: 60, infinite: undefined }]);
    // Trecho totalmente antes do bloco some (silêncio).
    expect(
      mapClipSegments(
        [{ elapsedStart: 0, musicalStart: 0, musicalEnd: 5 }],
        edit
      )
    ).toEqual([]);
    // Loop de repetição dentro do bloco vira loop do trecho do arquivo.
    expect(
      mapClipSegments(
        [{ elapsedStart: 30, musicalStart: 25, musicalEnd: 45, infinite: true }],
        edit
      )
    ).toEqual([
      { elapsedStart: 30, musicalStart: 30, musicalEnd: 50, loopPeriod: 20 },
    ]);
  });
});

describe("esticar a faixa (sem mudar o tom)", () => {
  it("fator multiplica a duração do bloco e conta como edição", () => {
    const stretched = { offset: 0, trimStart: 0, trimEnd: 30, stretch: 2, fadeIn: 0, fadeOut: 0 };
    expect(clipSpan(stretched)).toEqual({ start: 0, end: 60, length: 60 });
    expect(isClipEdited(stretched, 30)).toBe(true);
    expect(isClipEdited({ ...stretched, stretch: 1, fadeIn: 0, fadeOut: 0 }, 30)).toBe(false);
  });

  it("limita o fator entre 25% e 400%", () => {
    expect(clampStretch(10)).toBe(4);
    expect(clampStretch(0.01)).toBe(0.25);
    expect(clampStretch(Number.NaN)).toBe(1);
    expect(normalizeClipEdit({ stretch: 99 }, 60).stretch).toBe(4);
    // Edição antiga salva sem stretch continua valendo como 100%.
    expect(normalizeClipEdit({ offset: 2 }, 60).stretch).toBe(1);
  });

  it("arrastar a borda direita estica e encolhe, esquerda fixa", () => {
    const base = defaultClipEdit(30);
    const longer = stretchClipEnd(base, 30, 30);
    expect(longer.stretch).toBeCloseTo(2);
    expect(clipSpan(longer)).toEqual({ start: 0, end: 60, length: 60 });
    const shorter = stretchClipEnd(base, -15, 30);
    expect(shorter.stretch).toBeCloseTo(0.5);
    expect(clipSpan(shorter).length).toBeCloseTo(15);
    // Teto de 400% e piso de 25% seguram o arrasto.
    expect(stretchClipEnd(base, 10000, 30).stretch).toBe(4);
    expect(stretchClipEnd(base, -10000, 30).stretch).toBe(0.25);
  });

  it("arrastar a borda esquerda mantém o fim fixo e não passa do zero", () => {
    const base = { offset: 10, trimStart: 0, trimEnd: 30, stretch: 1, fadeIn: 0, fadeOut: 0 };
    const longer = stretchClipStart(base, -10, 30);
    expect(clipSpan(longer).start).toBeCloseTo(0);
    expect(clipSpan(longer).end).toBeCloseTo(40);
    expect(longer.stretch).toBeCloseTo(40 / 30);
    const shorter = stretchClipStart(base, 15, 30);
    expect(clipSpan(shorter).end).toBeCloseTo(40);
    expect(clipSpan(shorter).length).toBeCloseTo(15);
  });

  it("esticar até o final iguala a faixa mais longa", () => {
    // Click de 60s, música de 433s (7:13): fator ~7,2 passa do teto
    // de 400%, então o padrão original se repete até o final.
    const click = { ...defaultClipEdit(60), stretch: 4 };
    const capped = stretchToProjectEnd(click, 433, 60);
    expect(capped.reached).toBe(true);
    expect(capped.looped).toBe(true);
    expect(capped.edit.stretch).toBe(1);
    expect(capped.edit.repeatUntil).toBe(433);
    expect(clipSpan(capped.edit).end).toBeCloseTo(433);
    // Os trechos de reprodução repetem o padrão mantendo o espaçamento.
    const segs = mapClipSegments(
      [{ elapsedStart: 0, musicalStart: 0, musicalEnd: 433 }],
      capped.edit
    );
    // Voltas completas agrupadas num trecho com loopUntilElapsed +
    // a volta parcial final: sem teto de ciclos cortando o áudio.
    expect(segs.length).toBe(2);
    expect(segs[0]).toMatchObject({
      elapsedStart: 0,
      musicalStart: 0,
      musicalEnd: 60,
      loopUntilElapsed: 420,
    });
    expect(segs[1].elapsedStart).toBe(420);
    expect(segs[1].musicalEnd).toBeCloseTo(433 - 420);
    // Começar no meio de uma volta cai na fase certa do padrão.
    const mid = mapClipSegments(
      [{ elapsedStart: 0, musicalStart: 221, musicalEnd: 433 }],
      capped.edit
    );
    expect(mid[0].musicalStart).toBeCloseTo(41);
    expect(isClipEdited(capped.edit, 60)).toBe(true);
    // Click de 180s até 433s: alcança com ~241%.
    const ok = stretchToProjectEnd(defaultClipEdit(180), 433, 180);
    expect(ok.reached).toBe(true);
    expect(clipSpan(ok.edit).end).toBeCloseTo(433);
    expect(ok.edit.stretch).toBeCloseTo(433 / 180);
    // Com offset, o alvo desconta onde o bloco começa.
    const moved = { offset: 10, trimStart: 0, trimEnd: 100, stretch: 1, fadeIn: 0, fadeOut: 0 };
    expect(clipSpan(stretchToProjectEnd(moved, 210, 100).edit).end).toBeCloseTo(210);
  });

  it("esticar para uma duração alvo e voltar ao original", () => {
    const base = { offset: 0, trimStart: 10, trimEnd: 40, stretch: 1, fadeIn: 0, fadeOut: 0 };
    const stretched = stretchClipToLength(base, 42, 60);
    expect(stretched.stretch).toBeCloseTo(1.4);
    expect(clipSpan(stretched).length).toBeCloseTo(42);
    expect(stretchClipToLength(stretched, 30, 60).stretch).toBeCloseTo(1);
  });

  it("cortar com esticamento converte o delta da linha para o arquivo", () => {
    const stretched = { offset: 0, trimStart: 0, trimEnd: 30, stretch: 2, fadeIn: 0, fadeOut: 0 };
    // Arrastar a borda direita 10s para dentro na linha = 5s de arquivo.
    const cut = trimClipEnd(stretched, -10, 30);
    expect(cut.trimEnd).toBeCloseTo(25);
    expect(clipSpan(cut).length).toBeCloseTo(50);
    // Início: 10s na linha = 5s de arquivo, offset anda 10s, fim fixo.
    const cutStart = trimClipStart(stretched, 10, 30);
    expect(cutStart.trimStart).toBeCloseTo(5);
    expect(cutStart.offset).toBeCloseTo(10);
    expect(clipSpan(cutStart).end).toBeCloseTo(60);
  });

  it("mapeia trechos esticados para dentro do arquivo na razão do fator", () => {
    // Arquivo de 30s esticado 2x: linha 0..60 = arquivo 0..30.
    const edit = { offset: 0, trimStart: 0, trimEnd: 30, stretch: 2, fadeIn: 0, fadeOut: 0 };
    expect(
      mapClipSegments(
        [{ elapsedStart: 0, musicalStart: 0, musicalEnd: 60 }],
        edit
      )
    ).toEqual([{ elapsedStart: 0, musicalStart: 0, musicalEnd: 30, infinite: undefined }]);
    // Começar a ouvir no meio da linha (30s) entra no meio do arquivo (15s).
    expect(
      mapClipSegments(
        [{ elapsedStart: 0, musicalStart: 30, musicalEnd: 60 }],
        edit
      )[0].musicalStart
    ).toBeCloseTo(15);
  });
});

describe("dividir a faixa onde está a linha do play", () => {
  it("divide no meio: durações somam e cada lado é independente", () => {
    const base = { offset: 0, trimStart: 0, trimEnd: 60, stretch: 1, fadeIn: 2, fadeOut: 3 };
    const parts = splitClipAt(base, 25, 60)!;
    expect(clipSpan(parts.left)).toEqual({ start: 0, end: 25, length: 25 });
    expect(clipSpan(parts.right)).toEqual({ start: 25, end: 60, length: 35 });
    expect(parts.left.fadeIn).toBe(2);
    expect(parts.left.fadeOut).toBe(0);
    expect(parts.right.fadeIn).toBe(0);
    expect(parts.right.fadeOut).toBe(3);
  });
  it("divide faixa esticada respeitando o fator", () => {
    const base = { offset: 0, trimStart: 0, trimEnd: 30, stretch: 2, fadeIn: 0, fadeOut: 0 };
    const parts = splitClipAt(base, 20, 30)!;
    expect(parts.left.trimEnd).toBeCloseTo(10);
    expect(clipSpan(parts.left).length).toBeCloseTo(20);
    expect(clipSpan(parts.right).length).toBeCloseTo(40);
  });
  it("linha fora do bloco ou na borda devolve null", () => {
    const base = defaultClipEdit(60);
    expect(splitClipAt(base, 0, 60)).toBeNull();
    expect(splitClipAt(base, 60, 60)).toBeNull();
    expect(splitClipAt(base, 90, 60)).toBeNull();
    expect(splitClipAt(base, 0.2, 60)).toBeNull();
    expect(splitClipAt(base, 59.8, 60)).toBeNull();
  });
});

describe("fade-in e fade-out da faixa", () => {
  const edit = { offset: 10, trimStart: 0, trimEnd: 60, stretch: 1, fadeIn: 5, fadeOut: 10 };
  it("ganho sobe no fade-in, fica 1 no meio e cai no fade-out", () => {
    expect(fadeGainAt(edit, 5)).toBe(0);
    expect(fadeGainAt(edit, 10)).toBe(0);
    expect(fadeGainAt(edit, 12.5)).toBeCloseTo(0.5);
    expect(fadeGainAt(edit, 15)).toBe(1);
    expect(fadeGainAt(edit, 40)).toBe(1);
    expect(fadeGainAt(edit, 65)).toBeCloseTo(0.5);
    expect(fadeGainAt(edit, 70)).toBe(0);
    expect(fadeGainAt(edit, 80)).toBe(0);
  });
  it("sem fade o ganho é 1 dentro do bloco; fade conta como edição", () => {
    expect(fadeGainAt(defaultClipEdit(60), 30)).toBe(1);
    expect(isClipEdited(edit, 60)).toBe(true);
  });
  it("normaliza fade acima de 10s ou da duração do bloco", () => {
    expect(normalizeClipEdit({ fadeIn: 99 }, 60).fadeIn).toBe(10);
    expect(normalizeClipEdit({ fadeOut: 99, trimEnd: 4 }, 60).fadeOut).toBe(4);
    expect(normalizeClipEdit({ fadeIn: -2 }, 60).fadeIn).toBe(0);
  });
});

describe("teto de offset/repeatUntil", () => {
  it("valor salvo enorme não cria duração absurda", () => {
    const edit = normalizeClipEdit(
      { offset: 1e9, trimStart: 0, trimEnd: 60, repeatUntil: 1e9 },
      60
    );
    expect(edit.offset).toBe(MAX_CLIP_TIMELINE_SECONDS);
    // repeatUntil no teto não passa do bloco já no teto: desliga.
    expect(edit.repeatUntil).toBe(0);
    expect(
      normalizeClipEdit({ offset: 0, trimEnd: 60, repeatUntil: 1e9 }, 60)
        .repeatUntil
    ).toBe(MAX_CLIP_TIMELINE_SECONDS);
  });
  it("mover para muito longe para no teto, com repeatUntil junto", () => {
    const base = { offset: 0, trimStart: 0, trimEnd: 30, stretch: 1, fadeIn: 0, fadeOut: 0, repeatUntil: 433 };
    const moved = moveClip(base, 1e9);
    expect(moved.offset).toBe(MAX_CLIP_TIMELINE_SECONDS);
    expect(moved.repeatUntil).toBe(MAX_CLIP_TIMELINE_SECONDS);
    expect(moveClip(base, Number.NaN).offset).toBe(0);
  });
});

describe("regressões QA rodada 2 — clipEdit", () => {
  it("cortar a borda esquerda preserva fade e repeatUntil", () => {
    const edit = {
      offset: 0, trimStart: 0, trimEnd: 10, stretch: 1,
      fadeIn: 2, fadeOut: 3, repeatUntil: 100,
    };
    const cut = trimClipStart(edit, 2, 10);
    expect(cut.trimStart).toBe(2);
    expect(cut.offset).toBe(2);
    expect(cut.fadeIn).toBe(2);
    expect(cut.fadeOut).toBe(3);
    expect(cut.repeatUntil).toBe(100);
    expect(clipSpan(cut).end).toBe(100);
  });

  it("dividir bloco repetindo não sobrepõe nem desalinha o padrão", () => {
    const edit = {
      offset: 0, trimStart: 0, trimEnd: 10, stretch: 1,
      fadeIn: 1, fadeOut: 1, repeatUntil: 95,
    };
    // Meio de uma volta com voltas depois: não representável sem
    // desalinhar — null em vez de áudio sobreposto/errado.
    expect(splitClipAt(edit, 25, 10)).toBeNull();
    expect(splitClipAt(edit, 5, 10)).toBeNull();
    // Exatamente numa volta: esquerda repete até a linha, direita
    // recomeça o padrão inteiro até o mesmo fim.
    const atBoundary = splitClipAt(edit, 30, 10)!;
    expect(clipSpan(atBoundary.left).end).toBe(30);
    expect(atBoundary.left.repeatUntil).toBe(30);
    expect(clipSpan(atBoundary.right).start).toBe(30);
    expect(clipSpan(atBoundary.right).end).toBe(95);
    expect(atBoundary.right.trimStart).toBe(0);
    expect(atBoundary.right.repeatUntil).toBe(95);
    // Última volta parcial: direita é só o resto, sem passar do fim.
    const tail = splitClipAt(edit, 92, 10)!;
    expect(clipSpan(tail.left).end).toBe(92);
    expect(clipSpan(tail.right).start).toBe(92);
    expect(clipSpan(tail.right).end).toBeCloseTo(95);
    expect(tail.right.trimStart).toBeCloseTo(2);
    expect(tail.right.trimEnd).toBeCloseTo(5);
  });

  it("mapClipSegments não multiplica infinite nem corta em 2000 ciclos", () => {
    const edit = {
      offset: 0, trimStart: 0, trimEnd: 10, stretch: 1,
      fadeIn: 0, fadeOut: 0, repeatUntil: 100,
    };
    // Trecho infinito cruzando voltas do padrão: pedaços com
    // loopPeriod, nenhum loop contínuo próprio.
    const inf = mapClipSegments(
      [{ elapsedStart: 0, musicalStart: 5, musicalEnd: 25, infinite: true }],
      edit
    );
    expect(inf.length).toBeGreaterThan(1);
    expect(inf.every((s) => !s.infinite && s.loopPeriod === 20)).toBe(true);
    // Padrão curto em linha longa: >2000 voltas agrupadas, sem corte.
    const short = {
      offset: 0, trimStart: 0, trimEnd: 0.5, stretch: 1,
      fadeIn: 0, fadeOut: 0, repeatUntil: 3600,
    };
    const many = mapClipSegments(
      [{ elapsedStart: 0, musicalStart: 0, musicalEnd: 3600 }],
      short
    );
    expect(many).toHaveLength(1);
    expect(many[0].loopUntilElapsed).toBe(3600);
    // Segmento NaN é ignorado, não envenena a lista.
    expect(
      mapClipSegments(
        [{ elapsedStart: Number.NaN, musicalStart: 0, musicalEnd: 10 }],
        edit
      )
    ).toEqual([]);
  });
});
