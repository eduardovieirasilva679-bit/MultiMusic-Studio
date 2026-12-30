/**
 * Tutorial interativo: a pessoa escolhe onde tem dúvida (mesmo menu
 * do programa) e é guiada dentro da página, tocando nas coisas de
 * verdade — o passo avança quando ela toca no elemento destacado.
 * Roteiros puros, testáveis sem navegador.
 */

export type TutorialTopicId =
  | "novo"
  | "salvos"
  | "criar"
  | "aovivo"
  | "exemplo"
  | "edicoes"
  | "tempo"
  | "eq"
  | "saidas"
  | "projeto"
  | "pro"
  | "configuracoes";

export interface TutorialStep {
  title: string;
  body: string;
  /** Seletor CSS do elemento destacado nesta página. */
  sel?: string;
  /** Ou texto visível de botão/rótulo para destacar. */
  text?: string;
  /** false = passo só de leitura (avança no Próximo). */
  advanceOnTap?: boolean;
}

export interface TutorialTopic {
  id: TutorialTopicId;
  label: string;
  hint: string;
  /** Grupo no menu do tutorial. */
  group: "menu" | "mesa";
  steps: TutorialStep[];
}

export const TUTORIAL_TOPICS: TutorialTopic[] = [
  {
    id: "novo",
    label: "Novo projeto",
    hint: "Importar faixas e conhecer a mesa",
    group: "menu",
    steps: [
      { title: "Importar arquivos", body: "Aqui você escolhe os áudios (WAV, MP3, M4A, OGG...). Cada arquivo vira um canal da mesa. Toque no botão para ver — pode cancelar a escolha, nada é apagado.", text: "Importar arquivos" },
      { title: "Onda e partes", body: "A onda mostra as partes coloridas da música. Toque numa parte para pular para ela e tocar até o fim; arraste para buscar a posição.", sel: ".song-wave, .mixer-track-lanes" },
      { title: "Vista Faixas", body: "Toque em Faixas para ver as pistas empilhadas estilo CapCut: mover, cortar, esticar, dividir e fade tocando na faixa.", text: "Faixas" },
      { title: "Mixer", body: "Embaixo ficam os canais: fader de volume, pan, MUTE, SOLO e RPT. Toque num canal para mexer de verdade.", sel: ".channel-bank, .mixer-channels" },
      { title: "Master", body: "O MASTER fica fixo à esquerda e manda no volume geral, até +15 dB. Toque no número de dB para digitar o volume.", sel: ".channel-master, .scribble-master-name" },
      { title: "Engrenagem da mesa", body: "A engrenagem abre Edições do projeto, Tempo/Tom, EQ, Saídas e Projeto. Toque nela para conhecer.", sel: ".header-settings" },
    ],
  },
  {
    id: "salvos",
    label: "Projetos salvos",
    hint: "Abrir, mandar ao ao vivo e excluir",
    group: "menu",
    steps: [
      { title: "Seus projetos guardados", body: "Cada projeto salvo fica aqui com nome, capa, faixas e os áudios guardados neste aparelho.", sel: ".saved-list, .screen-empty" },
      { title: "Abrir na mesa", body: "ABRIR restaura as faixas e a mixagem, sem reimportar. Toque se quiser abrir — o projeto atual continua salvo.", text: "ABRIR" },
      { title: "Mandar ao ao vivo", body: "▶ AO VIVO coloca o projeto na biblioteca do Modo ao vivo, já com os áudios, sem reimportar (máximo 6 músicas).", text: "AO VIVO" },
      { title: "Excluir", body: "EXCLUIR apaga o projeto e os áudios guardados dele. Só toque se tiver certeza — ele pede confirmação antes.", text: "EXCLUIR", advanceOnTap: false },
    ],
  },
  {
    id: "criar",
    label: "Criar faixa",
    hint: "Compasso, clique, PAD e gravação",
    group: "menu",
    steps: [
      { title: "Linha de gravação", body: "No centro fica a linha de gravação: ela mostra os picos do som que você vai gravar, por no máximo 7 minutos, com o tempo restante.", sel: ".create-center .record-line" },
      { title: "Configurações da página", body: "Compasso, clique, metrônomo, PAD, fonte e canal da placa, contagem e monitoração ficam na engrenagem desta página. Toque nela para abrir.", sel: ".create-screen .header-settings" },
      { title: "Gravar faixa", body: "Gravar é aqui: microfone do celular, fone ou placa de áudio. Depois de gravar, ouça e toque em USAR NO PROJETO.", text: "GRAVAR" },
      { title: "Contagem e clique", body: "Antes de gravar, a contagem falada 1-2-3-4 e o clique ajudam a entrar no tempo. O PAD e o clique são só para ouvir: não entram no arquivo gravado.", advanceOnTap: false },
    ],
  },
  {
    id: "aovivo",
    label: "Modo ao vivo",
    hint: "Biblioteca, sequência do show e palco",
    group: "menu",
    steps: [
      { title: "Palco", body: "Aqui aparece a música atual e a próxima. Quando uma acaba, a próxima entra sozinha.", sel: ".live-stage" },
      { title: "Tocar a sequência", body: "TOCAR começa a sequência do show. VOLTAR, PRÓXIMA e PARAR ficam do lado.", text: "TOCAR" },
      { title: "Biblioteca de arquivos prontos", body: "Até 6 músicas prontas, e esta lista já é a ordem do show (↑ ↓ para ordenar). Os áudios ficam guardados: reabrir toca sem reimportar.", text: "BIBLIOTECA DE ARQUIVOS PRONTOS" },
      { title: "Adicionar música pronta", body: "Adicione as faixas de uma música pronta, ou mande um projeto salvo direto da aba Projetos salvos com ▶ AO VIVO.", text: "ADICIONAR MÚSICA PRONTA" },
    ],
  },
  {
    id: "exemplo",
    label: "Projeto de exemplo",
    hint: "Música pronta para testar tudo",
    group: "menu",
    steps: [
      { title: "Dar play", body: "Toque no play e ouça a música de exemplo com as faixas separadas.", sel: ".transport, .stage-transport" },
      { title: "Partes coloridas", body: "Intro, Verso, Refrão, Ponte e Final na onda. Toque numa parte: pula para lá e continua até o fim.", sel: ".song-wave, .mixer-track-lanes" },
      { title: "Mexer no mixer", body: "Suba e desça os faders, teste MUTE, SOLO e o pan de cada canal. Nada quebra: é o exemplo.", sel: ".channel-bank, .mixer-channels" },
      { title: "Testar por você", body: "Quando quiser, saia do tutorial e mexa em tudo. Se bagunçar o exemplo, ↺ Exemplo original volta ao começo.", advanceOnTap: false },
    ],
  },
  {
    id: "edicoes",
    label: "Edições do projeto",
    hint: "Partes, voz guia e repetições",
    group: "mesa",
    steps: [
      { title: "Onda do projeto", body: "Arraste e solte para ir à posição que você quer ouvir.", sel: ".timeline-card" },
      { title: "Voz guia", body: "Ligue a voz guia e escolha feminina, masculina ou a sua voz gravada. ▶ Ouvir fala um exemplo sem tocar a música.", text: "VOZ GUIA" },
      { title: "Detectar seções", body: "O programa sugere Intro, Verso, Refrão, Ponte e Final ouvindo a energia das faixas. Você confere e ajusta.", text: "DETECTAR SEÇÕES" },
      { title: "Parte manual", body: "Você também cria a parte na mão: nome, início e fim (ex.: Refrão de 1:30 até 2:00).", text: "Parte manual" },
      { title: "Repetições programadas", body: "Programe repetir o verso e depois o refrão, com as faixas de cada passagem e o fim que você escolher.", advanceOnTap: false },
    ],
  },
  {
    id: "tempo",
    label: "Tempo/Tom",
    hint: "BPM e tom independentes",
    group: "mesa",
    steps: [
      { title: "BPM sem mudar o tom", body: "Mude a velocidade da música sem mudar os acordes. Só vale com o quadrado do BPM marcado.", text: "BPM" },
      { title: "Tom pelo nome", body: "Escolha o tom pelo nome (G, G#, C, Am...), incluindo tons menores, sem mudar a velocidade. Só vale com o quadrado do tom marcado.", advanceOnTap: false },
      { title: "Independentes", body: "BPM e tom têm quadrados separados: um não interfere no outro, igual ao Music Speed Changer.", advanceOnTap: false },
    ],
  },
  {
    id: "eq",
    label: "EQ e compressor",
    hint: "Por canal, PAD e projeto geral",
    group: "mesa",
    steps: [
      { title: "Escolher o canal", body: "★ Projeto geral (Master) vale para a música toda; cada faixa e o PAD têm EQ e compressor próprios. Toque num chip.", sel: ".eq-channel-list" },
      { title: "Gráfico do EQ", body: "Arraste os pontos coloridos das bandas e o ponto azul HPF, que corta os graves de 20 Hz a 1 kHz.", sel: ".fx-graph" },
      { title: "Aba COMP", body: "O compressor tem tipos com caráter próprio: Limpo, Suave, Rápido, Válvula e Cola. Arraste o ponto T do threshold.", text: "COMP" },
    ],
  },
  {
    id: "saidas",
    label: "Saídas",
    hint: "Click e voz guia só no retorno",
    group: "mesa",
    steps: [
      { title: "Saída de cada faixa", body: "Escolha para onde cada faixa vai: principal, só esquerda, só direita ou canal extra da interface.", sel: ".outputs-card" },
      { title: "Click só no retorno", body: "O atalho manda click e voz guia só para um lado (o retorno), e a música continua no principal para o público.", advanceOnTap: false },
    ],
  },
  {
    id: "projeto",
    label: "Projeto",
    hint: "Salvar e exportar a mixagem",
    group: "mesa",
    steps: [
      { title: "Salvar com os áudios", body: "Salvar guarda nome, capa, mixagem, edições e os arquivos de áudio neste aparelho.", text: "PROJETO" },
      { title: "Exportar", body: "Exporte a mixagem do jeito que você ouve, ou as faixas separadas, em WAV sempre e MP3/M4A/OGG quando o aparelho gera.", text: "EXPORTAR" },
      { title: "Mandar ao ao vivo", body: "Na lista de projetos salvos, ▶ AO VIVO manda o projeto para a biblioteca do show, sem reimportar.", text: "AO VIVO" },
    ],
  },
  {
    id: "pro",
    label: "Conhecer MultiMusic Pro",
    hint: "Recursos planejados",
    group: "menu",
    steps: [
      { title: "O que vem no Pro", body: "Mais vozes da voz guia, importar voz e outros recursos planejados. O Pro ainda está em desenvolvimento e será pago futuramente — nada aqui trava o que você já usa.", sel: ".pro-hero" },
    ],
  },
  {
    id: "configuracoes",
    label: "Configurações",
    hint: "Cor, fonte, visual e salvamento",
    group: "menu",
    steps: [
      { title: "Cor do sistema", body: "Escolha a cor do programa do seu jeito: Azul, Laranja, Roxo, Preto, Branco e mais.", text: "Cor do sistema" },
      { title: "Tamanho da fonte", body: "Letra maior ou menor para enxergar bem no celular, iPad ou computador.", text: "Tamanho da fonte" },
      { title: "Visual da mesa", body: "Tipos de fader, estilo de canal, botões grandes, alto contraste, Master à esquerda ou direita e cores das partes: cada pessoa deixa o programa do seu jeito.", text: "Visual" },
      { title: "Salvamento", body: "Automático salva sozinho a cada edição; manual só quando você tocar em Salvar.", advanceOnTap: false },
    ],
  },
];

export function tutorialTopic(id: TutorialTopicId): TutorialTopic {
  return TUTORIAL_TOPICS.find((t) => t.id === id) ?? TUTORIAL_TOPICS[0];
}
