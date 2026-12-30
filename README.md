# MultiMusic Studio

Mixer multitrack de arquivos de áudio (WAV, MP3, M4A, OGG e outros) que roda direto no navegador (celular, iPad/tablet e computador), com **introdução, menu principal** e interface compacta de **mesa de som digital**: canais lado a lado com fader vertical, pan, mute/solo e medidor de LEDs, navegação compacta pela engrenagem da mesa e temas de cores no estilo de mesas digitais (azul, laranja, amarelo e verde). Importe até 18 faixas e use marcadores de seção (intro, verso, refrão...), detecção automática de seções, repetição A/B, mudança de BPM com metrônomo e clique sincronizado para ensaiar trechos — sem rolagem de página.

Feito com React 18 + TypeScript (Create React App / react-scripts 5) e Web Audio API. Sem backend: nenhum áudio sai do seu dispositivo.

## Como rodar

Pré-requisito: Node.js 18+ (testado com Node 24) e npm.

```bash
npm install
npm start        # desenvolvimento, abre em http://localhost:3000
```

Outros comandos:

```bash
npm run build      # build de produção na pasta build/
npm test           # testes unitários da lógica de tempo/repetição
npm run typecheck  # verificação de tipos (tsc --noEmit)
```

O `homepage: "."` no `package.json` faz o build usar caminhos relativos, então a pasta `build/` funciona também em subpastas (ex.: GitHub Pages de repositório).

## O que funciona

- Importação de até 18 arquivos de áudio — **WAV, MP3, M4A/AAC, OGG, FLAC e o áudio de MP4/MOV** (e outros que o navegador decodifique) — no mixer e na biblioteca do Modo ao vivo, com validação por decodificação real: arquivo corrompido, vazio, renomeado, de formato não aceito ou acima do limite é recusado com o motivo, sem derrubar os válidos. O suporte a cada formato depende do navegador/aparelho; formato comprimido mantém a qualidade do arquivo original e, decodificado, ocupa a mesma memória que um WAV da mesma duração.
- **Exportar/salvar no aparelho** (página PROJETO, pela engrenagem da mesa): baixa a mixagem do jeito que você ouve (volume, pan, mute/solo, master, BPM/tom aplicados e repetições programadas finitas) ou cada faixa separada, com nome editável e formato à escolha — **WAV sempre** (codificado pelo app) e **MP3/M4A/OGG/WEBM somente quando o navegador consegue gerá-los de verdade** (MediaRecorder; o que o aparelho não gera aparece desabilitado com o motivo). Comprimido é gerado em tempo real a ~192 kbps.
- Reprodução com tocar / pausar / retomar da posição / parar, linha da música com busca (arrastar e soltar) e marcadores clicáveis.
- Volume, pan, mute e solo por faixa — tudo ao vivo durante a reprodução, inclusive no trecho depois do ponto B.
- Repetição A/B: trecho, quantidade de repetições adicionais (ou infinito), repetir só faixas selecionadas e continuar depois do B ou parar no B. Configurações inválidas são explicadas na tela.
- Waveform e meters reais (picos do áudio decodificado e nível via `AnalyserNode`).
- **Detecção automática de seções**: botão na linha da música analisa a energia e as faixas ativas e sugere marcadores de intro/verso/pré-refrão/refrão/ponte/final. É uma estimativa editável, não uma certeza — confira e ajuste.
- **Tempo/Tom e metrônomo**: BPM original e alvo (fader horizontal realista estilo mesa, igual ao fader de volume girado, com escala 30–300 e duplo toque para voltar ao original; botões −5/−1/+1/+5/÷2/×2 e tap tempo) e tom em semitons (−12 a +12). **As alterações só entram no som quando os quadrados “Ativar alteração de BPM” e “Ativar alteração de tom” estão marcados** (padrão: desmarcados; mexer nos controles só prepara o valor). Com o quadrado marcado, mudar o BPM **preserva o tom** e mudar o tom **preserva o andamento** (time-stretch WSOLA + reamostragem, gerado em segundo plano com aviso “ajustando…”); BPM e tom são independentes e combináveis. Compasso de 1/4 a 16/4, subdivisões do clique (1–4 por tempo), primeiro tempo, clique sincronizado acompanhando o BPM que está valendo para as faixas e metrônomo independente ficam em **Criar faixa** (menu principal), para preparar a gravação — o metrônomo toca no BPM original e no compasso configurados lá. As configurações continuam valendo para o projeto inteiro: o transporte mostra o compasso (ex.: “162 BPM · Tom +4 · 4/4”) e a página TEMPO/TOM indica onde compasso e clique foram parar. O transporte mostra sempre o BPM e o tom que estão valendo (ex.: “170 BPM · Tom 0”). Os valores preparados ficam salvos neste dispositivo, mas os quadrados sempre começam desmarcados ao abrir o app — nada interfere sem um clique novo. A geração do ajuste roda em paralelo por faixa (workers, com fallback) e o primeiro som ouvido já é o ajuste com qualidade; enquanto gera, o som anterior continua e o diagnóstico mostra a porcentagem.
- **Introdução e menu principal**: o app abre numa capa em tela cheia no tema escolhido, com animação de equalizador e um único botão, “TOQUE PARA ENTRAR”, que entra com som curto de abertura. O menu principal tem **Novo projeto**, **Projetos salvos**, **Criar faixa**, **Conhecer MultiMusic Pro** e **Configurações**; com faixas carregadas, também aparece **Continuar projeto atual**. Da mesa, o botão MENU no cabeçalho volta ao menu sem apagar as faixas (pausando a reprodução).
- **Interface de mesa digital compacta, sem rolagem de página**: cabeçalho enxuto numa linha só (☰, selo “Mixer”, Importar arquivos e engrenagem) e transporte fixo embaixo com play/pause/stop, posição, BPM/compasso e master. O **MIXER é a tela principal, sem faixa de abas**; a **engrenagem ao lado de Importar arquivos** abre **LINHA DA MÚSICA**, **TEMPO/TOM** e **PROJETO**, cada página em tela própria com botão **← MIXER** para voltar (trocar de página não interrompe a reprodução e o transporte continua visível). Rolagem só dentro da página ou do banco de canais.
- **Mixer no layout novo (imagem do usuário)**: em cima, as faixas empilhadas uma embaixo da outra, cada uma com sua própria linha musical (forma de onda da faixa na pista, nome à esquerda, playhead comum e marcadores); uma divisória horizontal marcada separa de baixo, onde fica só o mixer — fader de volume com o **nome da faixa embaixo**, pan, MUTE e SOLO por canal e o **MASTER fixo à esquerda** (sempre visível ao rolar os canais), um pouco menor e mais estreito que os canais. Nas pistas de cima dá para **movimentar** as faixas (arrastar o bloco), **cortar** início/fim arrastando as bordas, **duplicar** e **excluir** (com confirmação e DESFAZER); a **faixa 1 é a principal, referência fixa** (selo “principal”) e não se movimenta — as demais se movimentam em relação a ela. Com muitas faixas, as pistas rolam na vertical sem esconder o mixer de baixo. A edição vale no play, nas repetições, no BPM/tom e na exportação, igual à edição completa da página Linha da música.
- **Linha da música estilo CapCut, começando no canto esquerdo**: no início as faixas começam no canto usando a largura toda (sem metade da tela vazia) e a linha do play anda da esquerda até o meio; com zoom, passando do meio ela fixa no centro e a música desliza embaixo dela, e no trecho final anda do centro até o canto direito. Em zoom 1× a música inteira cabe na tela e a linha anda sobre ela. **Arrastar a linha do tempo** (régua/fundo) navega e busca ao soltar, e há **régua de tempo** (mm:ss conforme o zoom) com marcadores/seções e região de repetição sobre as pistas. As faixas são linhas de onda de ponta a ponta, com o nome sobre o bloco e bloco selecionado com borda clara e alças nas pontas; o zoom é só na pinça com dois dedos (horizontal aproxima o tempo ancorado na linha do play, vertical muda a altura das faixas), sem botões −/+. Embaixo nada muda: barra fina do play e mixer de canais finos com RPT e Master à esquerda.
- **Mover, cortar, esticar, dividir e fade (funções claras, estilo CapCut)**: tocar na **faixa** (nome ou bloco, sem arrastar) seleciona e mostra na barra do play **↔ Mover**, **✂ Cortar**, **⇔ Esticar**, **✂ Dividir**, **◐ Fade**, duplicar e excluir (barra rola para o lado se apertar). **Esticar** muda a duração da faixa **sem mudar o tom** (25% a 400%, selo com a % no bloco): arrastar as bordas no modo Esticar ou tocar em **até o final** para a faixa curta (ex.: o click) terminar junto com a mais longa — se precisaria passar de 400%, o **padrão original se repete até o final** (selo “↻ até o final”, espaçamento mantido, vale no play/exportação/desfazer); −/+ ajustam e **100%** volta ao original — nos extremos o som perde qualidade, avisado na tela. Vale no play (tempo real ou cálculo prévio), nas repetições, com BPM/tom, na exportação e no desfazer, e fica lembrado no aparelho. **Dividir** corta a faixa em duas onde está a linha do play (duas faixas editáveis, máximo de 18; linha fora da faixa só avisa). **Fade** tem barrinhas **in/out** de 0 a 10 segundos por faixa, desenhadas na forma de onda, valendo no play e na exportação. Ao entrar em **Mover/Cortar/Esticar**, a linha **aproxima o zoom** (janela de ~45 s) e traz a borda certa para perto do centro — numa música de 7 minutos em zoom 1×, 1 px valia mais de 1 s e a alça do fim ficava fora da tela; botões **⇤/⇥** levam a vista às bordas e a rolagem centrada pausa durante a edição. No modo **Mover**, a faixa fica destacada, arrastar o bloco movimenta e ◀ ▶ ajustam de 0,1 em 0,1 segundo; no modo **Cortar**, as alças das bordas ficam grandes (34 px) para aparar início/fim sem apagar o áudio (dá para expandir de volta), com ajuste fino de início/fim na barra. **✓ Concluir** volta à barra normal. A faixa 1 principal continua fixa para mover (a tela explica) e pode ser cortada. Arrastar o bloco também move fora do modo — inclusive pegando perto do começo e segurando um pouco antes de arrastar; arrastar a linha do tempo navega/busca e dividir corta onde está a **linha do play**, sem um gesto roubar o outro.
- **Cor do sistema nas Configurações**: Azul (grafite/azul com ciano), Laranja (preto com laranja), Amarelo (cinza com amarelo/verde) e Verde, com amostras de cor; aplica na hora em todas as telas e fica salva neste dispositivo. Cor e fonte ficam **só nas Configurações do menu principal**; a engrenagem da mesa abre as páginas da mesa (Linha da música, Tempo/Tom e Projeto).
- **Tamanho da fonte nas Configurações**: Pequena, Normal (padrão), Grande e Muito grande, com prévia “Aa” em cada opção; aplica na hora em todas as telas (capa, menu, mesa, linha da música, tempo/BPM e projeto) e fica salvo neste dispositivo. Na paisagem de altura curta, a mesa usa uma escala máxima um pouco menor para o fader continuar inteiro ao rotacionar.
- Layout responsivo com rotação: retrato compacto; ao girar para paisagem a mesa aproveita a largura sem cortar nada — no celular deitado cabeçalho e transporte ficam finos, os canais/master cabem inteiros e organizados na altura (fader completo visível, cap menor, master sem itens duplicados e escala só com 0/−10/−40 deitado) e rolam na horizontal quando não couberem todos; no iPad deitado os controles ficam grandes. Vale para celular deitado, iPad nos dois sentidos e desktop.
- **Visual da mesa nas Configurações** (seção Visual, junto de cor do sistema e tamanho da fonte; tudo aplica na hora e fica salvo no aparelho, com prévia desenhada de cada opção): tipo de fader (Fader preto, Clássico analógico, Minimalista fino, Digital LED, Fader fino de palco, Fader robusto e Fader de console — desenho próprio; arrastar, dB digitável, +15 dB, CLIP e duplo toque iguais em todos), estilo dos canais (Fino igual ao Master, Largo, Só fader e nome), visual da onda (Partes coloridas, Faixas empilhadas como padrão, Onda simples — a alternância manual Onda/Faixas na mesa continua respeitada), partes da música (Coloridas por parte com a cor de cada tipo escolhível na paleta de 16 cores nomeadas — padrão intro verde, verso amarelo, pré-refrão laranja, refrão azul, ponte roxa, final verde-água —, Uma cor só ou Só a linha; tocar na parte continua pulando), tamanho dos botões (Normal/Grande), mostrar/ocultar pan, RPT e medidores, nome do canal normal/grande, alto contraste para luz forte e Master fixo à esquerda (padrão) ou à direita.
- **Escolher o PAD no Novo projeto**: setinha ▾ ao lado do botão PAD no transporte da mesa abre painel compacto com tipo de pad (ambiente, igreja/órgão, cordas, brilho, escuro, shimmer louvor), acompanhar o tom ou tom livre, volume e ligar/desligar — mesmo PAD de Criar faixa/Saídas, sem sair da mesa.
- **PAD em Criar faixa**: cartão “PAD COM OS TONS” com seletor de tom por nome (C…B e Cm…Bm, ou Automático seguindo a música), ligar/desligar com fade e volume, funcionando junto do metrônomo/clique para ensaio. É o mesmo PAD da mesa (um som só, canal próprio no mixer, acompanha a mudança de tom quando o quadrado está marcado).
- **Gravar faixa em Criar faixa**: fonte escolhível entre as entradas que o aparelho libera (microfone interno, fone com microfone, interface USB — listadas com `enumerateDevices`; nomes podem só aparecer após permitir o microfone), permissão só ao gravar, contagem de um compasso opcional, nível de entrada ao vivo, pausar/continuar/parar, ouvir, regravar e apagar. Sem processamento por padrão (eco/ruído/ganho desligados; limpeza ligável). A gravação fica guardada no aparelho (IndexedDB, sem nuvem), baixa em **WAV** (conversão do formato que o aparelho gera — M4A no iPhone, WebM/Opus em muitos Androids) e entra no projeto como faixa editável com nome editável.
- **Tipos de pad e pad solto**: cinco timbres sintetizados (Ambiente suave, Igreja/órgão, Cordas, Brilho, Escuro) escolhíveis na mesa (engrenagem › SAÍDAS) e em Criar faixa. O pad pode **acompanhar o tom da música** (padrão, desliza com o quadrado de tom) ou ficar **solto em tom livre** — música em Dm, pad em F, por exemplo — sem a mudança de tom mexer nele.
- **Edições do projeto**: a página da engrenagem antes chamada Linha da música agora é **Edições do projeto**, com a **edição de faixa completa ali dentro** (selecionar a faixa e Mover/Cortar/Esticar/Dividir/Fade/Duplicar/Excluir/voltar ao original, mesmos controles da mesa), além de partes, repetições e voz guia. As pistas da mesa continuam sem legenda.
- **Projeto pesado sem aviso repetido**: música longa com várias faixas é o uso normal e não gera mais aviso a cada importação. A memória real estimada fica como informação discreta na página Projeto; aviso só com risco real (~2,6 GB) e dispensar vale para sempre.
- **Memória enxuta para músicas pesadas**: o motor de BPM/tom guarda a cópia das faixas em **Int16** (metade do Float32, erro ~-96 dB, resolução do próprio WAV de 16 bits), sem pré-copiar dados durante o play direto e com cache de decodificação pequeno — projeto de ~2 GB estimado cabe com folga maior no celular/iPad. Faixa muito grande continua podendo ir com metade da taxa, com selo visível.
- **Nome e capa do projeto**: ao tocar em Novo projeto, a pessoa dá o nome (sugestão editável, com “Só tocar” para não travar) e escolhe a capa — da galeria, gerada pelo programa a partir do nome (iniciais e cores) ou buscada pelo nome. Na mesa, onde ficava o selo Mixer, ficam **capa miniatura + nome do projeto**, com o nome da página discreto abaixo; tocar ali renomeia/troca a capa. Nome e capa valem no repertório, projetos salvos e exportação, e ao levar o projeto ao **Modo ao vivo** (botão na página Projeto) a mesma capa e o mesmo nome acompanham, sem busca por cima; renomear num lugar reflete no outro.
- **Salvamento automático ou manual** (Configurações › Salvamento do projeto): Automático (padrão) salva sozinho a cada edição — nome, capa, mixagem, edições de faixa, partes, repetições e tom/BPM preparados — com indicador discreto “Salvo ✓” e hora no cabeçalho; Manual só salva ao tocar em Salvar Projeto, com aviso de alterações não salvas. Áudios são guardados no aparelho (IndexedDB) quando cabem (até ~200 MB) e restauram pelo menu; projeto maior pede reimportar, avisado na tela.
- **Acordes tocando** (Configurações › Visual › Mostrar acordes tocando, desligado por padrão; toque rápido “Acordes” na mesa): estimativa automática do acorde por trecho a partir das faixas musicais (click/guia/percussão fora pelo nome), maior/menor e sétima quando há confiança, suavizada para não piscar. Faixa discreta acima da onda com o acorde atual grande + próximo e linha de acordes tocável para pular; os nomes acompanham a mudança de tom do quadrado. É sugestão automática: tocar num acorde permite corrigir, e a correção fica guardada no aparelho por conjunto de faixas.
- **Calha de rolagem das pistas**: espaço reservado de 26 px no canto direito da vista Faixas, com barra visível que indica posição/tamanho da vista e arrasta para rolar e ver as faixas de baixo — sem mover bloco, sem buscar a música e sem brigar com a pinça; vale em retrato e paisagem. A barra horizontal dos canais do mixer também ficou visível.
- Salvar/duplicar/excluir **nomes** de projetos neste dispositivo e compartilhar o nome do projeto.

## Limitações conhecidas (honestas)

- **Salvar projeto guarda só o nome**, no `localStorage` deste navegador/dispositivo. Os arquivos de áudio, mixagem, marcadores e repetição **não** são salvos — ao abrir um projeto, importe as faixas de novo.
- **Gravação de faixas** funciona em Criar faixa (microfone/fone/interface que o aparelho liberar, guardada no aparelho via IndexedDB, baixar em WAV e usar no projeto como faixa editável); limites por aparelho/navegador estão na tela. **Não há versão Pro** para comprar ou assinar; a tela do Pro só apresenta recursos planejados, sem preço.
- Importação/exportação de formatos comprimidos dependem do navegador/aparelho: o que ele não decodifica é recusado com o motivo, e o que ele não gera aparece desabilitado na exportação (WAV sempre funciona). Exportar comprimido leva o tempo da música (tempo real) e o plano de repetições em infinito precisa virar finito para exportar.
- As faixas são decodificadas inteiras na memória: 18 faixas longas (de qualquer formato) podem pesar em celulares fracos; o app mostra a memória estimada e avisa quando o projeto fica pesado.
- Pausar/retomar ou buscar posição dentro de uma repetição A/B reinicia a contagem de repetições a partir dali.
- Trocar de app/aba no celular pode pausar o áudio (comportamento do sistema/navegador).
- Mudar a configuração de repetição ou de tempo durante a reprodução reinicia o play da posição atual (com aviso na tela).
- **BPM/tom com artefatos em extremos**: a taxa de andamento é limitada a 0,5×–2× e o tom a ±12 semitons. O ajuste usa WSOLA (algoritmo leve): em mudanças extremas podem aparecer artefatos leves (eco em percussão, tremulação em notas longas, voz um pouco metálica). Gerar o ajuste de faixas longas leva alguns segundos em segundo plano e usa memória extra (uma cópia ajustada por faixa, incluída na estimativa).
- A detecção de seções é heurística (energia/atividade): músicas muito uniformes, com dinâmica gradual ou arranjo atípico podem gerar sugestões erradas ou poucas seções.

## Estrutura

- `src/App.tsx` — interface e motor de reprodução (Web Audio).
- `src/lib/audioMath.ts` — lógica pura de tempo, validação A/B, duração total com repetições e picos da waveform (com testes em `audioMath.test.ts`).
- `src/lib/tempo.ts` — BPM/taxa de reprodução, compasso/tempo, tap tempo e agendamento de cliques (com testes em `tempo.test.ts`).
- `src/lib/sectionDetection.ts` — heurística de detecção automática de seções (com testes sintéticos em `sectionDetection.test.ts`).
- `src/lib/timeStretch.ts` — time-stretch WSOLA com preservação de tom e pitch shift em semitons, independentes e combináveis (com testes de duração/frequência em `timeStretch.test.ts`).
- `src/lib/fader.ts` — conversões puras do fader/pan de mesa (volume↔posição com curva, escala em dB, rótulos L/C/R, ímã do centro do pan), com testes em `fader.test.ts`.
- `src/styles.css` — shell compacto sem rolagem de página, temas de mesa via variáveis CSS (`data-theme`), channel strips/faders/LEDs e breakpoints de rotação.
- `QA-RELATORIO.md` — relatório da varredura de QA/UX e roteiro de testes manuais.

Ao mudar o BPM ou o tom com o quadrado marcado, o ajuste é gerado uma única vez depois que você para de mexer, com progresso na página TEMPO/TOM; o som novo entra sozinho quando termina, mesmo durante o play.

### Tempo e tom (referência: Audacity)

Como nos efeitos "Alterar andamento" e "Alterar tom" do Audacity, mudar o
BPM muda só a velocidade e mudar o tom (semitons) muda só os acordes e a
sonoridade — nunca um junto do outro. O ajuste é gerado em dois estágios
desacoplados (prévia rápida e depois qualidade WSOLA), com progresso
visível; enquanto a prévia não fica pronta, o som anterior continua. O
diagnóstico em TEMPO/TOM mostra BPM de → para, percentual, semitons,
quadrados e o estado real (ajustando/aplicado desacoplado/qualidade/erro).

### Cores do sistema e cor por faixa

Nas Configurações, a cor do sistema tem oito opções nomeadas pela cor:
Azul (padrão), Laranja, Amarelo, Verde, Roxo, Vermelho, Rosa e Turquesa.
A escolha muda na hora em todas as telas e fica salva no aparelho.

Cada faixa do mixer tem uma cor própria na plaquinha do nome, automática
e variada ao importar. Para trocar, toque na bolinha de cor no canal e
escolha numa paleta de 16 cores nomeadas. A cor escolhida fica salva
neste aparelho pelo nome do arquivo da faixa e volta ao reimportar um
arquivo com o mesmo nome (o projeto ainda salva só o nome do projeto,
não os arquivos WAV). O MASTER continua na cor do sistema.

## Mixer com linha da música

Na aba **MIXER**, a parte de cima mostra sempre a **linha da música**: forma de onda combinada real das faixas, playhead, marcadores/seções, região A/B e toque/arrasto para buscar a posição. Embaixo fica o banco de canais com faders mais baixos e o MASTER menor à direita. A aba **LINHA DA MÚSICA** continua com as ferramentas completas de seções, marcadores e repetição A/B.

## Faders bem menores no mixer (2026.12.25)

A pedido do Eduardo (“Tem como diminuir mais?”), MASTER e faders ficaram
ainda menores e a linha da música (em cima) ganhou a altura que sobrou.
Medidas: retrato 412×915 banco de canais 199px com caps 30×38px
(master 24×33px) e linha 519px; paisagem 915×412 banco 130px, caps
26×32px (master 21×27px), linha 147px; paisagem 800×360 banco 123px,
caps 25×30px (master 20×26px), linha 112px; iPad deitado linha 230px,
caps 36×48px (master 29×41px). O fader de BPM não mudou.
Selo: “Versão 2026.12.25 · faders bem menores”.

## Plano de repetições: vários blocos programados (2026.12.25)

Na aba **LINHA DA MÚSICA**, o cartão **PLANO DE REPETIÇÕES** programa
**até 6 blocos de repetição na mesma música** — ex.: repetir o VERSO e
depois o REFRÃO. A música toca normal, repete cada bloco ao chegar
nele, continua e repete o próximo; depois do último bloco vale o fim
escolhido.

- **Blocos**: lista recolhível com resumo (“1 · VERSO · 2x ·
  00:00–00:03 · depois continua”), botão **+ ADICIONAR REPETIÇÃO**
  (já entra na próxima seção livre, se houver), duplicar e remover.
  Os blocos executam na ordem em que aparecem na música e as áreas
  **não podem se sobrepor** (aviso em pt-BR). Bloco cuja área já
  passou quando você dá play vale na próxima vez que a área for
  alcançada (voltar/buscar/recomeçar); começar dentro da área conta
  como 1ª passagem parcial.
- **Cada bloco** tem área vinculada a uma seção (verso, refrão, ponte
  etc., inclusive detectada automaticamente — do início da seção até a
  próxima seção/fim) ou A/B manual, quantidade de **1x a 10x** e
  faixas de cada passagem por chips com nome e cor — ex.: 1ª
  teclado+bateria+baixo+violão, 2ª violão+teclado, 3ª só teclado
  (atalhos TODAS e COPIAR ANTERIOR; padrão todas em todas; passagem
  sem faixa toca em silêncio, com aviso). É uma camada sobre
  mute/solo/volume: fora dos blocos tudo volta ao normal.
- **Infinito** só pode ser o **último bloco** pela posição (senão os
  próximos nunca chegariam); alterna as configurações de faixas em
  ciclo. Adicionar um bloco depois de um infinito converte o infinito
  para a quantidade configurada, com aviso.
- **Depois da última repetição**: continuar a música (segue do fim da
  última área, todas as faixas de volta) ou parar (acaba no fim do
  último bloco).
- Durante o play, linha da música, transporte e cartão mostram
  “Bloco 2 · REFRÃO · Repetição 1 de 2 · teclado, violao”.
- A programação fica salva neste aparelho (blocos, áreas, quantidades,
  fim e faixas por passagem pelo nome do arquivo) e volta ao
  reimportar faixas com o mesmo nome; o plano antigo de um bloco migra
  sozinho para a lista. Se a seção de um bloco sumir, avisa e aquele
  bloco volta para o A/B manual nos tempos que tinha; renomear mantém
  o vínculo. No Modo ao vivo, a próxima música só entra depois da
  programação inteira.

Selo: “Versão 2026.12.25 · várias repetições programadas”.

## Modo ao vivo / setlist (2026.12.25)

Item próprio **Modo ao vivo** no menu principal (além de Novo projeto,
Projetos salvos, Criar faixa, Conhecer MultiMusic Pro e Configurações).

- Setlist ordenável de músicas; cada música tem suas faixas WAV
  separadas, igual a um projeto, com nome editável, nº de faixas,
  duração e memória estimada. Adicionar importando os WAV da música,
  subir/descer, duplicar e remover.
- Ao tocar, a música atual roda na mesa com o mixer funcionando
  (volume/pan/mute/solo/master e linha da música); quando acaba —
  respeitando o plano de repetições e o fim escolhido — a próxima
  entra automaticamente, sem toque. Botões grandes de palco: VOLTAR,
  TOCAR/PAUSAR, PRÓXIMA e PARAR, com música atual/próxima e posição
  na lista (ex.: música 3 de 8). Na mesa, o transporte ganha
  anterior/próxima durante o ao vivo.
- Transição imediata (padrão) ou pausa curta de 2s. Sem crossfade.
- Memória: só a música atual fica decodificada e a próxima é
  pré-carregada se couber (a anterior é liberada). Músicas com muitas
  faixas longas pesam — o limite prático é a memória do aparelho.
- Os WAV não são salvos: a setlist guarda só os nomes das músicas e
  dos arquivos; ao reabrir, reimporte os WAV de cada música
  (botão REIMPORTAR ÁUDIO). Ajustes de mixer e marcadores de cada música
  são lembrados durante a sessão ao trocar de música.

Selo: “Versão 2026.12.25 · repetições e modo ao vivo”.

### Biblioteca de arquivos prontos, sequência e capas (2026.12.25)

- No Modo ao vivo, a lista é a **Biblioteca de arquivos prontos**, com
  **no máximo 6 músicas prontas** (contador visível, ex.: 4 de 6). Ao
  chegar em 6, adicionar/duplicar bloqueia com o aviso “Biblioteca
  cheia: máximo de 6 músicas prontas. Remova uma para adicionar
  outra.” Biblioteca antiga com mais de 6 não é apagada: mostra todas
  e bloqueia adicionar até voltar a 6 ou menos.
- Só aparecem as músicas já salvas no programa: a biblioteca persiste
  no aparelho (`multimusic-setlist`) e reaparece ao reabrir. Os WAV
  continuam não salvos — cada música mostra “Pronta para tocar” ou
  “Salva no programa · precisa reimportar os áudios”, com REIMPORTAR ÁUDIO.
- A biblioteca já é a **Sequência do show**: número da posição em cada
  música, subir/descer (↑ ↓) bem visíveis, ordem salva no aparelho e
  respeitada no avanço automático.
- **Capa automática pelo nome**: ao adicionar/renomear/reabrir sem
  capa, o app busca sozinho na iTunes Search API (pública, sem chave)
  e aplica a melhor correspondência, sem bloquear o uso. Escrever
  “música – artista” ajuda a acertar. Sem internet/sem resultado fica
  um placeholder ♪, sem avisos repetidos, e tenta de novo ao renomear
  ou reabrir. A capa aparece na biblioteca/sequência e em destaque no
  palco (atual grande, próxima em miniatura).
- **Trocar capa**: abre as opções encontradas (capa + música/artista)
  para escolher outra, **Escolher da galeria** (imagem do aparelho,
  reduzida para no máximo ~512px e salva leve junto da música; se não
  couber, avisa e mantém a anterior), **Remover capa** e **Usar capa
  automática**. Capa escolhida da galeria ou das opções é manual:
  renomear não sobrescreve. Só a URL da capa da busca é referenciada;
  nenhuma imagem de terceiros é baixada/embutida no repositório.

Selo anterior: “Versão 2026.12.25 · biblioteca ao vivo com capas automáticas”.

## Varredura de rotação e QA completo (2026-12-25)

Matriz varrida com Chrome/Puppeteer local, fotografando e auditando
corte/sobreposição/rolagem em 16 estados por viewport (introdução,
menu, Configurações, Projetos salvos, Criar faixa, MultiMusic Pro,
Modo ao vivo vazio/com música, trocar capa, mixer vazio/com faixas,
paleta de cor, LINHA DA MÚSICA, TEMPO/TOM, PROJETO): celular
412×915, 360×740, 915×412, 800×360, 740×360; iPad 820×1180,
768×1024, 1180×820, 1024×768; computador 1366×768 e 1920×1080 —
240 auditorias sem estouro horizontal. Extras: fonte Muito grande
(1,30) em celular retrato/paisagem e iPad, tema Amarelo, conteúdo
máximo (18 faixas com nomes longos, plano 10x com 180 chips,
biblioteca 6/6) e fluxos de ponta a ponta com rotação no meio do
play, no palco e em TEMPO/TOM (estado e posição preservados).

Defeitos achados e corrigidos nesta varredura:
- Aviso (toast) de sucesso/info nunca sumia e cobria os faders:
  agora some sozinho (4,5s/6,5s; erro fica até fechar) e em
  paisagem curta fica contido à direita, sem cobrir o banco todo.
- Fundo branco aparecia ao girar/rolar além do shell: fundo escuro
  e `color-scheme: dark` em html/body; `viewport-fit=cover` para a
  área segura (notch) valer de verdade no iPhone/iPad.
- Palco do ao vivo mostrava tempo/RETOMAR da sessão anterior sem
  música carregada: agora 00:00/00:00 e TOCAR.
- MUTE/SOLO/RPT cortavam o texto com fonte muito grande (iPad):
  fonte com clamp e sem estourar o canal.
- Bolinha de cor da faixa tinha alvo de toque de ~20px: área de
  toque ampliada sem mudar o desenho.
- Caixa de foco visual em volta do título a cada troca de tela:
  título com foco programático não desenha contorno.
- Abas desiguais/apertadas em retrato: larguras iguais, texto
  inteiro com clamp.

Selo: “Versão 2026.12.25 · rotação e varredura completa”.
Limitação honesta: varredura local com faixas sintéticas curtas;
a confirmação final é girar celular e iPad reais nas telas
principais (mixer tocando, TEMPO/TOM, palco do ao vivo).

## BPM e tom independentes de verdade (2026-12-25)

Relato no aparelho, depois da correção anterior: “quando usamos a
velocidade ele está subindo de tom e não está acelerando” (referência
de comportamento: Music Speed Changer — velocidade só muda o
andamento, tom só muda a altura, audível na hora).

Causa provada com material musical (baixo/acordes/voz/percussão): a
“prévia rápida” WSOLA (janela 4096, salto 2048, busca de similaridade
±128 amostras, correlação de 64 amostras contra a referência crua)
apagava o fundamental dos graves — nota de 55 Hz caía de magnitude
0,400 para 0,026 e 82,4 Hz para 0,010 ao mudar só o BPM 120→170; a
nota do baixo sumia e o tom percebido mudava junto. A senoide de
220 Hz dos testes anteriores não revelava isso. Como a prévia era o
que tocava por mais tempo com faixas longas, era esse o som ouvido.
Agravante: os quadrados voltavam marcados da sessão anterior — tom
ligado com semitons ≠ 0 sem a pessoa perceber fazia o BPM parecer
acoplado.

Correção: prévia removida (estágio único com qualidade); núcleo WSOLA
com janela 2048, salto 512, busca ±512, correlação de 384 amostras
contra a referência normalizada pela soma das janelas e busca fina
até 1 amostra — fundamental preservado (0,400 em 55/82,4/110 Hz, só
BPM e só tom); faixas transformadas em paralelo em workers (fallback
para a thread principal); quadrados sempre desmarcados ao abrir;
transporte mostrando sempre BPM e tom valendo.

Prova no caminho completo do app (Chrome local, 6 faixas estéreo de
60 s nomeadas teclado/baixo/bateria/voz/violão/guitarra, play ligado,
medindo o buffer que realmente toca): original 60,00 s com
fundamental do baixo em 82,4 Hz (mag 0,28); só BPM 120→170 → buffer
42,35 s, fundamental intacto em 82,4 Hz (0,28), playbackRate 1;
só tom +5 → buffer 60,00 s, fundamental em 110 Hz (0,28). Com plano
de repetições ativo (A/B 0–10 s, 3x), as fontes agendadas usam o
buffer de 42,4 s com playbackRate 1. Selo: “Versão 2026.12.25 · BPM e
tom independentes de verdade”. Limite honesto: com muitas faixas
longas o ajuste leva alguns segundos (som anterior continua,
diagnóstico mostra %); a confirmação final é no aparelho.

## Mudanças de BPM/tom mais rápidas

O usuário confirmou no aparelho que BPM e tom independentes funcionam
e pediu que as mudanças carreguem mais rápido. Otimizações, sem
voltar a acoplar nem apagar grave (mesmo núcleo, mesma qualidade):

- **Janela inicial:** com música longa (>45 s) e sem plano de
  repetições ativo, processa primeiro os 15 s musicais à frente da
  posição atual de todas as faixas e a mudança entra audível; o
  restante completa em trechos de 30 s em segundo plano, na ordem em
  que será ouvido (diagnóstico: "MUDANÇA APLICADA — completando o
  restante %"). Emendas com contexto de 0,75 s e crossfade de 50 ms.
  Buscar além do trecho pronto aguarda a conclusão; exportar exige o
  ajuste completo.
- **Cache de ajustes:** voltar a um BPM/tom já calculado entra na
  hora (teto de ~256 MB para ajustes antigos).
- **Núcleo WSOLA ~40% mais rápido:** correlação subamostrada nos
  estágios grossos da busca (estágio fino igual), sem sanitize
  amostra a amostra no caminho normal, reamostragem sem chamadas por
  amostra. Fundamental do grave continua preservado (testes verdes).
- **Workers:** pool persistente entre gerações (até 8), também para
  uma faixa só; debounce de 300→150 ms; cancelar encerra os workers
  ocupados de verdade.

Medições neste ambiente (antes → depois): núcleo sequencial
6 faixas×60 s só BPM 3,40→2,19 s e só tom 4,07→2,33 s;
12×180 s só BPM 16,5→9,1 s e só tom 24,9→14,0 s. No navegador
(6 faixas estéreo de 60 s, play ligado): antes a mudança só entrava
ao concluir tudo (~6 s); agora entra em ~2,2 s (só BPM 120→170 e só
tom +5) e completa em 6,3 s / 7,6 s; voltar ao ajuste anterior pelo
cache: ~0,1 s. Selo: "Versão 2026.12.25 · mudanças mais rápidas".
Limite honesto: no celular os tempos variam com o aparelho e a
quantidade/duração das faixas; a confirmação é no aparelho dele.

## BPM e tom em tempo real (sem carregamento)

O usuário testou a aceleração anterior e disse que ainda estava muito
lento no aparelho. A estratégia mudou: em vez de pré-calcular buffers,
BPM/tom agora são processados **em tempo real durante a reprodução**
(AudioWorklet, um motor WSOLA em fluxo por faixa, `src/lib/realtimeStretch.ts`),
como no Music Speed Changer. A posição musical avança na taxa do BPM
(só velocidade) e a leitura dentro de cada grão avança no fator do tom
(só altura) — independentes por construção. Mexer no fader/botões ou
marcar/desmarcar os quadrados atualiza os parâmetros dos nós que já
estão tocando: o som muda em fração de segundo (~40 ms de agendamento
+ ~12 ms de quadro), sem reiniciar a reprodução; posição, clique
sincronizado e plano de repetições acompanham a nova taxa. Módulo e
dados das faixas são pré-carregados durante a reprodução direta para a
primeira marcação também entrar na hora. Diagnóstico mostra "TEMPO
REAL ATIVO — mudança imediata, sem carregamento" com BPM e tom
valendo. Qualidade: mesmos parâmetros que preservaram o grave
(janela 2048, salto 512, busca ±512, correlação 384 normalizada);
medições nos quatro estados e fundamental de 55/82,4/110 Hz verdes em
`realtimeStretch.test.ts`. CPU medida neste ambiente (material
musical estéreo, BPM 175 + tom +5): 6 faixas 11,7%, 12 faixas 23,2%,
18 faixas 34,8% de um núcleo. Fallback honesto: sem AudioWorklet, ou
com mais de ~800 MB decodificados (o tempo real guarda uma cópia dos
dados por faixa), cai para o cálculo prévio (janela inicial + cache)
com o motivo no diagnóstico — nunca para som acoplado. Exportar
continua offline: gera os buffers ajustados sob demanda na exportação.
Selo: "Versão 2026.12.25 · BPM e tom em tempo real". Confirmação da
velocidade continua sendo no aparelho dele.

## Importação de faixas mais rápida

Importar muitas faixas longas era sequencial e a mesa só aparecia
quando tudo terminava. Agora a primeira faixa decodifica sozinha para
aparecer na mesa o quanto antes e o restante decodifica em paralelo
com limite sensato (2–3 por vez conforme núcleos/tamanho, para não
estourar a memória do celular), cada faixa entrando na mesa assim que
fica pronta, na ordem de seleção, com progresso real ("X de Y faixas
· Z já na mesa, pode mexer nelas"). A cópia desnecessária do arquivo
bruto antes do decode foi removida. Vale para o mixer e para a
biblioteca do Modo ao vivo (adicionar, reimportar, carregar e
pré-carregar a próxima música). Medido neste ambiente com faixas
estéreo de 3 min: 12 WAV — primeira faixa 4,7 s → 0,5 s, total
4,7 s → 4,5 s; 12 MP3 — primeira 7,1 s → 0,7 s, total 7,1 s → 5,9 s;
18 WAV — primeira 19,2 s → 0,4 s, total 19,2 s → 9,9 s. O decode é
quem manda no tempo (picos da waveform ≈1%); MP3 decodifica mais
devagar que WAV da mesma duração, apesar de o arquivo ser menor.
Selo: "Versão 2026.12.25 · importação mais rápida".

## Importação ainda mais rápida (2026-12-25)

A mesa agora aparece praticamente na hora: ao selecionar os arquivos,
todos os canais entram já como "⏳ carregando…" (nome, cor e fader no
lugar) e vão ficando prontos em segundo plano. O play libera assim que
a primeira faixa decodifica — dá para tocar com as prontas enquanto o
restante carrega, e as faixas novas entram na reprodução em lotes (a
cada 4 prontas e ao terminar), sem parar a música. Importar durante o
play não interrompe mais a reprodução. Tem botão "Cancelar
importação" (retira as que ainda carregavam), cache de decodificação
da sessão (reimportar o mesmo arquivo não decodifica de novo) e
paralelismo medido de novo: 3–4 decodes simultâneos é o ponto ótimo
(acima disso o total não melhora e a primeira faixa demora mais).
Medido neste ambiente, faixas estéreo de 3 min, antes → depois
(mesa visível / primeira tocável / todas prontas): 12 WAV
3,9/3,9/3,9 s → 0,08/0,76/4,4 s; 12 MP3 6,6/6,6/6,6 s →
0,05/0,81/6,7 s; 18 WAV 13,5/13,5/13,5 s → 0,05/0,41/6,5 s. O total
até todas prontas continua limitado pelo decode do navegador (MP3
mais lento que WAV); o ganho é a mesa e o play praticamente imediatos.
Selo: "Versão 2026.12.25 · importação ainda mais rápida".

## WAV grandes bem mais rápidos (2026-12-25)

WAV grandes (várias faixas de dezenas de MB) ainda demoravam no
celular: o `decodeAudioData` reamostra tudo para a taxa do contexto e
faz cópias internas. Agora WAV entra por um leitor próprio
(`src/lib/wavParser.ts`): parser RIFF direto (PCM 8/16/24/32 bits,
float 32/64, mono/estéreo/multicanal, WAVE_FORMAT_EXTENSIBLE,
RIFF/RIFX/RF64, 8–96 kHz) convertendo para Float32 em workers em
paralelo, lendo o arquivo em fatias de ~16 MB sem guardar o bruto
inteiro. A faixa fica na taxa nativa do arquivo (ex.: 48 kHz): as
fontes do navegador reamostram na reprodução e o motor em tempo real
recebe a taxa da faixa, então faixas de taxas diferentes tocam
sincronizadas sem reamostrar na importação. Codec fora da cobertura
(ADPCM etc.), taxa acima de 96 kHz e arquivo renomeado caem para o
`decodeAudioData`; WAV truncado é recusado com o motivo. Outros
formatos (MP3/M4A/OGG/FLAC/MP4) continuam pelo `decodeAudioData`.
Medido neste ambiente com WAV estéreo de 4 min a 48 kHz/24 bits
(~69 MB cada), antes → depois (mesa visível / primeira tocável /
todas prontas): 12 faixas 0,12/1,65/13,5 s → 0,08/0,7–0,9/7,0–7,3 s;
18 faixas 0,06/1,62/27,2 s → 0,05/0,6/6,7–7,7 s. A memória
decodificada continua a mesma (~92 MB por faixa dessas; aviso
mantido) — o ganho é não reamostrar nem copiar o bruto na importação.
Selo: "Versão 2026.12.25 · WAV grandes bem mais rápidos".

## Digitar o BPM (2026-12-25)

Na aba TEMPO/TOM, além da barra/fader, a pessoa pode **digitar o BPM
alvo** que quiser num campo grande com teclado numérico no celular:
aceita inteiro e decimal com vírgula ou ponto (ex.: 128, 128,5),
confirmando com Enter, saindo do campo ou no botão **APLICAR**. O
fader acompanha o valor digitado e o campo acompanha fader, botões
±1/±5, ÷2/×2, tap tempo e voltar ao original. Fora da faixa de 30 a
300 o valor é ajustado ao limite com aviso; texto inválido volta ao
valor anterior com aviso. Com o quadrado de BPM marcado, o valor
digitado entra em tempo real; desmarcado, só prepara. O BPM original
em Criar faixa já era campo e ganhou o mesmo teclado decimal.
Selo: "Versão 2026.12.25 · digitar o BPM".

## Linha da música editável com voz guia (2026-12-26)

A aba **LINHA DO TEMPO** virou **LINHA DA MÚSICA** em tudo que a pessoa
vê. Nela, o cartão **EDIÇÃO DAS FAIXAS** mostra cada faixa como um bloco
numa pista: arrastar o bloco **movimenta** a faixa no tempo (com silêncio
antes, se começar depois do zero), arrastar as bordas **corta** início/fim
sem apagar o áudio (arrastar de volta expande), ⧉ **duplica** a faixa com
o mesmo corte para posicionar em outro lugar, ↺ volta ao original e
**DESFAZER** desfaz os últimos passos. A edição vale no play, no plano de
repetições, no BPM/tom em tempo real e na exportação, e fica lembrada
neste aparelho pelo nome do arquivo (reimportar o mesmo arquivo reaplica).

A **VOZ GUIA** (interruptor na aba, começa desligada para não falar sem
pedir; ao ligar, fala um exemplo) diz o nome da parte ao tocar nela e,
com "anunciar durante a música", avisa ao entrar em cada parte. Ao ligar,
ela vira uma **faixa do projeto**: canal VOZ GUIA no mixer (volume, mute,
solo, cor) e pista própria na edição, com um bloco de anúncio por parte
que dá para movimentar, editar o texto, duplicar e apagar/restaurar.
Três vozes: **FEMININA** e **MASCULINA** usam as vozes em português do
próprio aparelho (escolhidas pelo nome conhecido; se o aparelho só tem
uma voz em português, a tela avisa que podem soar iguais) e **MINHA VOZ**
grava a voz da pessoa por anúncio pelo microfone, guardada no aparelho
(IndexedDB) para reabrir sem regravar. Na exportação, a voz gravada entra
na mixagem; a voz sintetizada do aparelho não entra (avisado na tela).
Mais vozes e importar voz ficam como recurso futuro do **MultiMusic Pro**
(pago futuramente), apenas apresentados como "em breve no Pro", sem trava
no que já é grátis. Selo: "Versão 2026.12.26 · linha da música editável
com voz guia".

### Voz guia sem mudar o tom (2026-12-26)

Regra do Eduardo: a faixa **VOZ GUIA é a única que não muda quando o tom
muda** — permanece natural. Vale para feminina, masculina, MINHA VOZ
gravada, anúncios durante a música e exportação: a fala/gravação nunca
passa pelo pitch-shift (tempo real, cálculo prévio ou exportação) nem
acelera com o BPM; o BPM só muda **onde** o anúncio entra, para
acompanhar a música. As outras faixas mudam de tom normalmente, com o
quadrado de tom independente. A tela avisa junto da voz guia: "A voz
guia não muda com o tom — é a única faixa que permanece natural."
Selo: "Versão 2026.12.26 · voz guia sem mudar o tom".

### Play sem precisar de repetição (2026-12-26)

Defeito reportado pelo Eduardo com print do aparelho: com o plano de
repetições ligado e o bloco A/B manual sem ponto A definido, o play era
recusado com "Plano de repetições inválido: Bloco 1 (A/B manual):
Informe o ponto A..." e a música não tocava. Correção: **repetição é
opcional** — com faixas prontas, o play sempre toca. Plano ligado mas
incompleto/inválido (bloco sem parte selecionada, A/B inválido, estado
salvo de outra música) toca a música normal, sem repetições, com aviso
em português dizendo o que falta corrigir ou desativar o plano; o
mesmo vale para a exportação. Plano ligado e válido continua
aplicando a programação normalmente. Selo: "Versão 2026.12.26 · play
sem precisar de repetição".

## Mesa compacta com menu na engrenagem (2026-12-26)

Ideia do Eduardo para ganhar espaço: cor do sistema e tamanho da
fonte saíram da engrenagem da mesa e ficam **só nas Configurações do
menu principal**. A engrenagem ao lado de **+ IMPORTAR ÁUDIO** virou o
menu da mesa: abre **LINHA DA MÚSICA**, **TEMPO/TOM** e **PROJETO**,
cada página separadamente, com barra fina de título e botão
**← MIXER**. O MIXER é a tela principal, sem a faixa de abas; o
transporte continua visível em todas as páginas e trocar de página
não para a reprodução. Ganho medido no navegador (2 faixas): retrato
412×915, painel 740→787 px (+47; linha da música 519→553, canais
199→212); paisagem 915×412, painel 292→325 px (+33, tudo para os
canais: 131→164). Selo: "Versão 2026.12.26 · mesa compacta com menu
na engrenagem". Aguardando a imagem de referência dele para ajustes
finos do layout compacto.

## Barra-limite do mixer com tom detectado (2026-12-26)

Entre as pistas (linhas da música) e o mixer de baixo há uma
**barra-limite** bem definida, no lugar da divisória: **▶/❚❚ play e
pausa, ■ stop, tempo atual/total, BPM que está valendo** (toque abre a
página Tempo/Tom) e o **tom detectado da música** (ex.: "Tom Dó
maior", com confiança alta/média). No mixer o transporte de rodapé
saiu — play/stop/tempo/BPM moram na barra-limite, sem duplicação; nas
outras páginas (Linha da música, Tempo/Tom, Projeto) o rodapé continua
visível. Ganho de altura para os canais (3 faixas): retrato 412×915
233→253 px (+20), paisagem 915×412 152→156 px (+4), iPad retrato
820×1180 312→333 px (+21).

A detecção de tom ouve as faixas musicais importadas (clique e voz
guia ficam fora pelo nome): cromagrama de picos espectrais com
supressão de harmônicos, em janelas espalhadas pela música (começo e
fim pesam mais), correlacionado com os perfis de tonalidade de
Krumhansl–Schmuckler maior/menor. Roda em segundo plano ao importar,
sem travar a tela, e fica em cache por conjunto de faixas. Sem faixas,
silêncio, ruído ou evidência fraca mostram **"Tom —"** (nunca inventa);
durante a análise, "Tom detectando…". Se o quadrado de tom estiver
marcado, a barra mostra o tom resultante (ex.: "Tom Dó maior → Ré
maior" com +2 semitons), e a página Tempo/Tom repete a informação.
Limitações honestas: é uma estimativa — música que modula no meio,
poucas notas, percussão sozinha ou relativa maior/menor muito
empatada podem errar ou ficar sem tom. Selo: "Versão 2026.12.26 ·
barra do play com tom detectado".

## Faders estilo mesa digital, +15 dB, zoom, avisos e temas (2026-12-26)

Selo: "Versão 2026.12.26 · faders estilo mesa digital". Banco de
canais no estilo da referência Ui24 (desenho próprio, sem marca):
tira grafite estreita, mostrador digital ciano de dB no topo, pan
mini, MUTE/SOLO claros acendendo vermelho/amarelo, LEDs em coluna
(verde/amarelo/vermelho) ao lado do slot, cap prateado com ranhuras,
nome embaixo com a cor da faixa na borda, canal tocado com destaque
laranja e MASTER fixo à esquerda com cap vermelho. Ganho até
**+15 dB** por canal e no master, sem limitador (a pedido do
usuário, mesmo clipando), com indicador **CLIP** no mostrador;
duplo toque volta a 0 dB. Escala +15/+10/+5/0/-6/-12/-24/-40
conforme a altura. Responsivo por tamanho: celular compacto,
tablet com mais canais e faders maiores, computador como mesa
profissional (canais de 128px, cap 40×48, Ctrl+roda = zoom).

Zoom das pistas em dois eixos (botões Tempo/Faixas +/− e Normal):
horizontal até 12× rolando para o lado e seguindo o playhead;
vertical de pistas baixas (mais faixas) a grandes (1–2 faixas).
Parte manual na página Linha da música (nome com sugestões,
início/fim em mm:ss ou pela posição atual, validação e
sobreposição avisada), servindo para voz guia e repetições e
lembrada no aparelho; detectar de novo oferece manter as manuais.
Plano de repetições incompleto salvo desativa sozinho uma vez, sem
aviso a cada play; projeto pesado vira selo fino dispensável e
lembrado; avisos no topo, sem cobrir canais. Faixa pesada
(>160 MB decodificada) é guardada com metade da taxa de
amostragem — metade da memória (8 faixas estéreo de 8 min:
~1,47 GB → ~0,74 GB), com aviso honesto e selo
“metade da taxa” na faixa (menos brilho acima de ~11 kHz; filtro FIR
preserva até ~10,5 kHz e suprime alias). Cores do sistema ganharam **Preto, Cinza
e Branco** (Branco com texto escuro legível em tudo).

Selo: "Versão 2026.12.27 · zoom com dois dedos". Nas pistas,
**pinça com dois dedos** (celular e tablet): afastar/aproximar os
dedos na horizontal dá zoom no tempo ancorado no meio da pinça (a
música não pula); na vertical, muda a altura das faixas. O eixo é
travado pela direção dominante do gesto. Um dedo rola a área,
toque curto no fundo da pista busca a posição e arrastar
bloco/borda continua igual — começar a pinça cancela o arrasto em
curso sem confirmar. Sem zoom da página do navegador
(`touch-action: none` na área das pistas). Botões Tempo/Faixas
−/+ e Normal continuam, andando entre os níveis a partir do valor
da pinça; computador mantém Ctrl+roda.
O mostrador digital de dB do canal e do MASTER é editável: tocar
abre a digitação do valor (ex.: -9,7, 0, +15; vírgula ou ponto,
teclado numérico no celular), Enter ou sair do campo confirma,
Esc cancela; fora de -60 a +15 ajusta ao limite com aviso curto e
texto inválido volta ao anterior. O fader acompanha o valor
digitado.

## Canais mais estreitos (2026-12-27)

Selo: "Versão 2026.12.27 · canais mais estreitos". As tiras do
mixer foram estreitadas de forma bem perceptível, mantendo o estilo
Ui24 completo (mostrador de dB digitável, pan, MUTE/SOLO, LEDs,
escala, cap prateado, nome embaixo com cor e MASTER fixo à
esquerda). No celular em retrato (412px), o canal foi de 106 para
72px e o MASTER de 88 para 64px: cabem 4 canais inteiros ao lado
do MASTER sem rolar (antes 2; capacidade de 2,91 para 4,61 canais).
O fader continua com 44px de largura tocável — quem encolheu foi o
entorno (padding, escala e LEDs). Celular deitado: 76px por canal
e 68px de MASTER, com os 8 canais de teste visíveis sem rolar.
Tablet: 90px em retrato e 94px em paisagem; computador: 102px,
sem deixar a tira fina demais em tela grande.

## Barra do play mais fina e MASTER preto (2026-12-27)

Selo: "Versão 2026.12.27 · barra do play mais fina". A pedido do
usuário, com print marcado em verde, a barra-limite entre as pistas
e o mixer ficou bem mais fina e o MASTER mais estreito, devolvendo
espaço à tela. Celular retrato (412x915): barra 60 -> 34px
(play/stop 36x30px, tempo/BPM/tom legíveis) e MASTER 64 -> 50px,
com as pistas ganhando 26px de altura. Celular paisagem
(915x412): barra 50 -> 32px, MASTER 68 -> 54px e banco de canais
156 -> 174px. iPad retrato/paisagem: barra 64 -> 38px e MASTER
78/80 -> 64/66px. Computador: barra 68 -> 40px e MASTER
88 -> 72px. O cap do MASTER deixou o vermelho e virou
grafite/preto com ranhuras e linha central clara, mais escuro que
os caps prateados dos canais; a borda inferior do nome acompanhou
para preto. O indicador CLIP continua vermelho, pois é alerta;
com ele aceso no MASTER estreito, a unidade "dB" some para o
número continuar inteiro. Limite de toque: play/stop ficam com
30px de altura no retrato e 28px no celular deitado, e a área de
arrasto do fader do MASTER com 28-30px de largura no celular.

## Tela mais limpa e compacta + paisagem corrigida (2026-12-27)

Selo: "Versão 2026.12.27 · tela mais limpa e compacta". A área das
pistas perdeu a legenda "LINHA DA MÚSICA" e os textos de zoom: ficam
só −/+ (tempo), −/+ (faixas) e ⟲ quando há zoom, sem símbolos
nem legendas, com rótulos acessíveis completos. RPT, duplicar e excluir saíram das pistas e
aparecem ao **segurar a faixa** (toque longo de 550 ms), num menu
compacto embaixo com fechar tocando fora; Enter/Espaço no nome da
faixa e Shift+F10 no bloco abrem o mesmo menu pelo teclado. Toque
curto, arrasto de bloco/borda e pinça continuam como antes. Sem os
botões fixos, a linha musical do celular retrato foi de 148 para
288px de largura.

Pistas mais baixas: altura padrão 46 -> 36px (zoom de faixas de
25 a 122px). Barra do play ainda menor: celular retrato 34 -> 28px
(play/stop 36x30 -> 32x24px), tempo/BPM/tom legíveis. Cabeçalho das
pistas: 72 -> 28px no retrato. Banco de canais no retrato:
253 -> 401px de altura, com as 8 faixas de teste visíveis nas pistas.

Paisagem de celular corrigida (print dele: uma pista gigante, barra
alta e mixer cortado): cabeçalho fino, zoom só com símbolos de 24px,
pistas de ~26px por padrão ajustadas à altura curta, barra de 28px e
banco inteiro embaixo. Em 915x412 com zoom de tempo 1,5x: 4 pistas
visíveis, banco de 180px terminando em 409/412. Em 915x360 e
800x360: 3 pistas visíveis e banco de 148px terminando em 357/360,
sem corte. iPad retrato/paisagem sem regressão (8 pistas visíveis,
barra de 32px). Limite de toque honesto: play/stop com 24px de
altura no celular e botões de zoom de 24-28px, abaixo dos 44px
ideais, a pedido de compactar bem a tela.

## Canais finos igual ao Master, RPT embaixo e busca na linha (2026-12-27)

Selo: "Versão 2026.12.27 · canais finos igual ao Master, com RPT
embaixo". Os canais de baixo ficaram finos igual ao MASTER: celular
retrato canal 72 -> 54px e MASTER 50px, cabendo 6 canais inteiros
ao lado do MASTER em 412px (antes 4); paisagem 76 -> 56px (MASTER
52), iPad retrato 90 -> 68px (62), iPad paisagem 94 -> 72px (66),
computador 102 -> 76px (70). Mostrador de dB digitável, pan,
MUTE/SOLO, LEDs, escala, cap prateado, nome com cor e CLIP
continuam no canal fino; no celular a unidade "dB" some para o
número caber inteiro.

Cada canal ganhou o botão **RPT** embaixo de MUTE/SOLO, mesmo
estado do plano de repetições, acendendo quando ativo. O RPT saiu
da parte de cima por completo. **Tocar no nome da faixa** (toque
curto, sem segurar) mostra duplicar/excluir **na barra do
play/stop**, substituindo temporariamente play/tempo/BPM/tom;
fechar ou tocar fora restaura a barra. Zoom continua só com
−/+ e −/+, sem símbolos nem legendas.

Busca corrigida: **tocar na forma de onda** move o playhead para
aquele ponto (tocando ou pausado, o play continua dali) e
**arrastar perto da linha do playhead** (±18px) move a posição com
o tempo acompanhando na barra, inclusive com zoom. Arrastar o
bloco continua movimentando a faixa, a borda corta e a pinça dá
zoom. O aviso de posição não rouba mais o toque das pistas.

## Arrastar move e expande (2026-12-27)

Selo: "Versão 2026.12.27 · arrastar move e expande". Divisão de
gestos das pistas, simples e definitiva:

- **Arrastar o bloco sempre move a faixa** (exceto a 1 principal),
  mesmo com as opções abertas na barra do play.
- **Arrastar as bordas sempre corta e expande de volta** (alças
  visíveis de 14px), sem precisar entrar em modo antes. Os modos
  Mover/Cortar da barra continuam como ajuda (ajuste fino de 0,1 s
  e alças grandes de 30px), nunca como pré-requisito.
- **Toque curto só abre as opções tocando no nome da faixa** (área
  do nome à esquerda). Tocar no bloco/forma de onda busca onde
  ouvir; segurar o bloco não abre opções (é para arrastar).
- Com as opções abertas não há mais fundo cobrindo a tela: as
  pistas continuam livres e fechar no ✕ da barra volta ao play.

## Zoom só com mais e menos (2026-12-27)

Selo: "Versão 2026.12.27 · zoom só com mais e menos". A pedido do
usuário, os símbolos ↔ e ↕ saíram dos controles de zoom das
pistas: ficam dois pares de − e + (tempo e faixas, separados por
um respiro), sem legenda, com rótulos acessíveis completos; o ⟲
de voltar ao normal continua discreto, só quando há zoom.

## Zoom só na pinça (2026-12-27)

Selo: "Versão 2026.12.27 · zoom só na pinça". A pedido do usuário
("pode tirar o + e o − também, vou aproximar na pinça mesmo"), os
dois pares de −/+ e o ⟲ saíram da fileira das pistas; fica só o
tempo. Zoom do tempo e altura das faixas só na pinça de dois dedos
(no computador, Ctrl+roda continua). Mover/Cortar/Esticar/Fade
continuam aproximando o zoom sozinhos ao entrar no modo.

## Faixas começando no canto + qualidade do áudio (2026-12-27)

Selo: "Versão 2026.12.27 · faixas começando no canto". O usuário
perguntou por que as faixas começavam no meio (metade esquerda vazia)
e escolheu começar no canto esquerdo: rolagem limitada entre 0 e
(largura − tela), sem respiro de meia tela (`followScrollLeft`/
`playheadScreenX` em `src/lib/laneZoom.ts`). Linha do play do canto
ao centro, fixa no centro com a música deslizando quando há zoom, e
do centro ao canto direito no fim; música que cabe inteira na tela
não rola. Arrastar a linha do tempo busca pela proporção do dedo
(vale no início/fim), pinça ancora na linha do play, dividir corta
na linha do play e os modos de edição continuam aproximando o zoom
com bordas alcançáveis.

Qualidade ("o áudio tá vindo com baixa qualidade"): a causa era o
caminho de reamostragem. Com um efeito ligado numa faixa só (ex.: o
click esticado), **todas** as faixas passavam pelo motor em tempo
real, que reamostrava da taxa da faixa para a do aparelho com
interpolação cúbica — medido: 16 kHz perdia ~37% (44,1k→48k) e faixa
reduzida a 24 kHz perdia quase todo o brilho com alias. Correções:
só a faixa com efeito passa pelo motor/buffer calculado, as outras
tocam **direto do buffer original** (reamostragem do navegador; sem
nenhum efeito, som idêntico ao original — WSOLA em rate=1/tom=0 já
era cópia exata, erro zero medido); a leitura do motor e a
reamostragem offline viraram **sinc janelado Blackman** (tabela de
fases no motor); a metade da taxa em faixa pesada (>160 MB
decodificada; ex.: estéreo 48 kHz acima de ~7:16) agora usa **filtro
FIR** (8 kHz intacto, alias de 18 kHz ~0, contra 0,18 da média de
pares) e a faixa ganha selo **“metade da taxa”** além do aviso na
importação.

Pan de verdade (2026-12-27): usuário relatou "o pan está funcionando como volume". Causa medida: o `StereoPannerNode` mantém a potência total, mas em faixa mono a soma mono (alto-falante do celular) caía 3 dB nos extremos (RMS mono 0,250 no centro → 0,177 em L/R total), soando como queda de volume; além disso o pan mini do canal fino tinha 48×20px sem rótulos L/C/R e o toque era absoluto (tocar na borda jogava o pan para o extremo de uma vez). Correção: cadeia própria splitter→ganhos L/R→merger com lei de soma constante (`panGains` em `src/lib/fader.ts`, testada: estéreo centro 1/1 e extremo 2/0, mono centro 0,707/0,707 igual ao centro de antes e extremo 1,414/0, soma L+R constante em qualquer posição), valendo ao vivo, no motor direto e no de tempo real (mesma cadeia depois do ganho), na exportação e na voz guia gravada (canal da voz guia ganhou pan de verdade no lugar do espaçador; a voz sintetizada do aparelho não tem como ser direcionada e sai no centro). Gesto: arrasto relativo para os lados a partir de onde o dedo pegou (toque parado não pula, arrasto vertical não muda nada), pan mais alto (48×26px retrato, 50×20px paisagem) com L, valor (C/L40/R75) e R visíveis sobre a trilha. Prova `qa-shots/pan.mjs` (faixas estéreo/mono/bass/click de 12 s): retrato 412×915 e paisagem 915×412 — tocar na borda mantém centro, arrastar −40px leva a L100 e +80px a R100 com dB do canal intacto (0,0 dB o tempo todo), arrasto vertical não muda pan nem dB, sem estouro; RMS offline mono centro L/R 0,250/0,250, L total 0,500/0, R total 0/0,500, soma mono 0,250 constante (antes caía para 0,177); estéreo centro 0,354/0,354, extremos só de um lado (0,707/0), soma mono constante. Fotos `qa-shots/pan-retrato-esquerda.png`, `pan-retrato-direita.png`, `pan-paisagem-*.png`. Selo: "Versão 2026.12.27 · pan de verdade". Limitação honesta: nos extremos a potência total sobe até +3 dB no fone (é o preço de a soma mono não cair; no alto-falante do celular o volume fica constante, que era o defeito relatado) e nada confirmado ainda no aparelho do usuário — o teste que decide é arrastar o pan de uma faixa mono (click/bass) no alto-falante e no fone.

Pan sem sumir (2026-12-27): usuário, de fone, relatou "quando mudo o pan pro lado direito ele some". Causa medida: a cadeia anterior era balance (splitter→ganho L/ganho R→merger), não pan — numa faixa estéreo com conteúdo só no canal esquerdo (stem mono em arquivo estéreo), R100 zerava o esquerdo e o direito estava vazio (RMS 0,354 no centro → 0 em R100; espelho idêntico para conteúdo só no direito em L100). Correção: matriz cruzada `panMatrix` em `src/lib/fader.ts` (splitter→4 ganhos→merger): o conteúdo atravessa de lado, centro é identidade (estéreo intacto), extremos somam L+R de um lado só, soma mono constante em qualquer posição (não volta a virar volume) e mono entra com escala 0,707 (centro igual ao de antes). Vale ao vivo nos dois motores, na exportação e na voz guia gravada, pois todos usam a mesma `createPanChain`. Saída mono de verdade (`destination.maxChannelCount` 1) agora pede 1 canal "speakers", somando L+R em vez de descartar um lado; com fone/estéreo ficam 2 canais e o pan é de verdade. Prova `qa-shots/pan-direita.mjs` (faixas só-esquerdo/só-direito/mono/estéreo): retrato 412×915 e paisagem 915×412, arrastar chega em R100 e volta a L100 com dB intacto e sem estouro; RMS matriz — só-L em R100: L=0/R=0,354; só-R em L100: L=0,354/R=0; mono R100: 0/0,500; ambos R100: 0/0,707; soma mono constante em todos os casos. Fotos `qa-shots/pan-direita-retrato-r100.png` e `pan-direita-paisagem-r100.png`. Selo: "Versão 2026.12.27 · pan sem sumir". Limitação honesta: nada confirmado ainda no fone do usuário — o teste que decide é girar o pan da faixa que sumia para R100 e ouvir só no ouvido direito.

Pan funcionando ao vivo (2026-12-27): usuário, de fone, relatou que mesmo na versão "pan sem sumir" continuava sem som ao mudar o pan. Reprodução do gesto exato com captura da saída real (tap no destino, L/R separados, play tocando, arrasto de toque no canal): faixa só-esquerdo, mono e motor tempo real (tom +2) já passavam ao vivo no Chrome local (centro L=0,283/R=0 → R100 L=0/R=0,283 → L100 L=0,283/R=0, durante o play e mudando pausado). O defeito reproduzido foi conteúdo invertido entre os canais (R = −L): nos extremos a matriz soma L+R de um lado só e a soma cancela — centro RMS 0,283/0,283 → R100 e L100 RMS 0/0, silêncio total no fone, igual ao relato. Correções: atraso de 0,5 ms só nos caminhos cruzados da matriz (o conteúdo cruzado não cancela o direto; no centro os ganhos cruzados são 0 e o estéreo fica intacto), analysers de medição fora da série do som (master e faixa vão direto, medidor escuta de lado com ganho 0), sem forçar `channelCount` do destino, e `cancelScheduledValues` nos updates de pan durante o arrasto para não acumular automação. Prova `qa-shots/pan-ao-vivo.mjs` e `qa-shots/pan-antifase.mjs` (bass/drums/guitar/piano/click de 40 s, retrato 412×915, solo no bass, captura no destino): só-esquerdo R100 L=0/R=0,283 e L100 L=0,283/R=0 durante o play, pausado e com tom +2 no tempo real; antifase R100 L=0/R=0,192 e L100 L=0,192/R=0 (antes 0/0), com tom +2 R=0,061. Foto `qa-shots/pan-ao-vivo-r100.png`. Selo: "Versão 2026.12.27 · pan funcionando ao vivo". Limitação honesta: nada confirmado ainda no fone do usuário — o teste que decide é abrir esta versão (selo novo), dar play e arrastar o pan de uma faixa até R100/L100 ouvindo só do lado escolhido, sem sumir.

Visual novo da mesa, saídas, PAD e tom pelos nomes (2026-12-29): a partir do print do Automate Live que o usuário aprovou ("Gostei do visual das faixas" → "O visual inteiro parecido"), a mesa ganhou repertório com capas e transporte grande no topo (voltar/play/parar, tempo grande, BPM/compasso e botão PAD), UMA onda principal da música com as partes coloridas por cima (sigla I/V/PR/R e nome embaixo, cor por tipo de parte, tocar numa parte pula para ela, arrastar busca) e o mixer de canais finos embaixo com o Master fixo à esquerda como ele definiu. Desenho próprio inspirado, sem marca/assets de terceiros. A vista "Faixas" mantém as pistas editáveis estilo CapCut (mover/cortar/esticar/dividir/fade, pinça, começar no canto, pan, RPT embaixo); edição aberta força a vista Faixas. Configuração de saídas na engrenagem (SAÍDAS): cada faixa, voz guia gravada e PAD podem ir para Principal L/R, só esquerda, só direita ou canal extra quando a interface oferece mais canais (detectado do destino, sem fingir); atalhos click/guia só na direita/esquerda e tudo no principal; vale ao vivo nos dois motores, lembrado por nome do arquivo, exportação continua mixagem completa. PAD ambiente sintetizado no aparelho (sem arquivo), no tom da música, acompanhando o quadrado de tom em tempo real com deslize sem clique, canal próprio (volume/mute/pan/saída), fade suave, funciona parado e tocando, tom manual nas Saídas e entra na exportação se ligado (avisado). Mudança de tom pelos nomes na página Tempo/Tom: seletor com maiores e menores completos (C...B e Cm...Bm), "Lá menor (Am) → Sol menor (Gm)", semitons calculados pelo caminho mais curto, base detectada ou manual (correção de modo incluída), −1/+1 continuam funcionando e a barra do play mostra atual → alvo por nome. Selo: "Versão 2026.12.29 · visual novo, saídas e PAD".

## Linha na direção certa + projeto salvo com áudios (2026-12-29)

Relatos do usuário: "estou com um probleminha pra movimentar a linha,
eu movo pra um lado quando quero ir pro outro" e "o projeto não está
salvando os arquivos de áudio" (Projetos salvos vazio, aviso antigo
"só o nome"). Correções: arrastar a linha do tempo (régua/fundo das
pistas) agora leva a linha do play com o dedo — direita vai para
frente, esquerda volta, igual à onda e ao toque na régua
(`dragSeekTime` em `src/lib/laneZoom.ts`, testado). Salvar guarda o
projeto de verdade no aparelho (`src/lib/projectStore.ts`, IndexedDB
`multimusic-projetos`): nome, capa, mixagem, edições, partes,
repetições, saídas, PAD, tom/BPM e os arquivos de áudio originais das
faixas, no automático (a cada edição) e no manual (botão Salvar),
sem o teto antigo de ~200 MB. Projetos salvos lista capa, nome, data,
número de faixas e tamanho guardado, com espaço livre estimado;
abrir restaura as faixas tocando sem reimportar; excluir apaga os
áudios guardados. Se os áudios não couberem no espaço do aparelho,
salva o estado e avisa claro, sem perder o projeto em uso. Nomes da
versão antiga migram para a lista marcados sem áudio. Selo: "Versão
2026.12.29 · linha na direção certa e projeto salvo com áudios".

Gravação limpa com complemento (2026-12-29): ao gravar em Criar faixa
ouvindo PAD e clique/metrônomo, o arquivo contém só o microfone —
monitoração separada da gravação, cancelamento de eco ligado durante
a monitoração e recomendação de fone na tela (sem bloquear). PAD e
clique usados ficam guardados como complemento da gravação e, ao usar
no projeto, voltam como canais próprios (PAD no canal dele, clique
sincronizado no BPM/compasso da gravação), alinhados desde o início,
sem nada misturado na faixa gravada. Novo tipo de pad "Shimmer
louvor" (timbre parecido com pad worship em G maior recriado e
sintetizado no aparelho, sem copiar gravação): camadas desafinadas
suaves, oitava acima brilhando, ataque lento e cauda ambiente com
reverb sintetizado (impulso gerado), fundamental forte, em todos os
tons maiores/menores, solto ou acompanhando. Cartão Salvamento nas
Configurações com opções empilhadas limpas e indicador "Salvo" só
quando gravou de verdade, com tamanho guardado visível. Selo final:
"Versão 2026.12.29 · projeto salvo com áudios e gravação limpa".

Placa de áudio, EQ e compressor (2026-12-29): em Criar faixa, painel
PLACA / ENTRADA com escolha do dispositivo e do canal da placa
(Entrada 1, Entrada 2, Estéreo 1+2 e mais canais quando o navegador
entrega), nível ao vivo por canal, taxa de amostragem e latência
estimada que o navegador informa (sem medida, a tela diz), monitoração
da entrada no fone com volume (sem vazar para o arquivo limpo, com
aviso de fone) e compensação de atraso automática pela latência
medida + ajuste fino manual em ms, para a gravação cair alinhada ao
usar no projeto. Gravar um canal só ou com compensação gera WAV já
recortado/alinhado; estéreo sem compensação fica no formato leve do
aparelho. Escolhas guardadas no aparelho (`src/lib/inputPanel.ts`).
Página EQ no menu da engrenagem da mesa (entre Tempo/Tom e Saídas), com lista de canais + Master para escolher e o mesmo painel com abas EQ/COMP estilo mesa digital embutido — sem botão FX ocupando o canal; o transporte continua embaixo para tocar enquanto ajusta. (gráfico grande escuro, pontos numerados arrastáveis, faders verticais FREQ/Q/GAIN e RATIO/ATTACK/RELEASE/GAIN, medidores IN/OUT/COMP) com EQ paramétrico de 4 bandas
(graves, médios-graves, médios-agudos, agudos; frequência, ganho e Q
por banda, curva arrastável, ligar/desligar, presets voz, violão,
teclado, bateria e limpar graves) e compressor (threshold, ratio,
attack, release, ganho de saída, medidor de redução ao vivo,
ligar/desligar, presets suaves), estilo mesa digital com desenho
próprio (`src/lib/channelFx.ts`). Vale ao vivo nos dois motores, na
exportação e no projeto salvo, guardado por faixa; a gravação
continua limpa no arquivo, o efeito é só do projeto. Galeria de
capas prontas enxugada a pedido do usuário: saíram Violão e piano
quente/roxo/preto e dourado, Mesa de faders, Acústico, Teclado e
Bateria (11 capas); projeto que já usa capa removida continua com a
imagem guardada dele, e pedir uma removida cai para a mais parecida.
Selo: "Versão 2026.12.29 · página EQ na engrenagem".
- **Linha de gravação com picos no meio da mesa**: botão discreto **● Gravar** na área da onda/faixas (contador **gravações N de 5** e opção **Ouvindo faixas / Individual**), sem poluir a tela quando não grava. Ao gravar, aparece a linha estilo CapCut desenhando os picos do som em tempo real (barrinhas rolando, linha do instante atual, nível e CLIP), na mesa e em Criar faixa. Gravando na mesa, ouve as faixas existentes (ou individual, só clique/PAD se ligados), o arquivo fica limpo só do microfone/placa e ao parar a faixa nova entra no projeto alinhada à posição de início, editável como as outras (nome, cor, volume/pan/mute/solo/RPT, EQ/compressor, saída, mover/cortar/esticar/dividir/fade/duplicar/excluir e salvar no projeto). **Até 5 faixas gravadas por projeto** — a sexta é bloqueada com aviso claro, sem apagar nada. **Limite de 7 minutos por gravação**, com contagem regressiva visível, aviso no último minuto e parada automática aos 7:00 salvando o que gravou. **Contagem falada antes de gravar** (Desligada, 1-2-3, 1-2-3-4 ou 1-2-3-4-5, em Criar faixa), sincronizada com o BPM/compasso valendo, na voz da voz guia (feminina/masculina/minha voz quando der, senão a do aparelho); a gravação só começa depois da contagem e ela não entra no arquivo limpo.

Correção gravação + EQ maior + exemplo/tutorial (2026-12-29): a linha
de gravação com picos, limite de 7 min, contagem falada e até 5
gravações ficam em **Criar faixa** (o lugar de gravar), não na
mesa/Novo projeto — botão ● Gravar e contador saíram da mesa. Em
Criar faixa: contador "gravações N de 5", Ouvindo faixas/Individual
quando há projeto, linha de picos no meio, lista das gravações; ao
parar continua em Criar faixa e a gravação entra no projeto pelo
USAR NO PROJETO, editável (nome, cor etc.). Página EQ maior: gráfico
em cima ocupando a largura (retrato 340×476, antes 208×230; paisagem
867×262), pontos grandes arrastáveis e faders FREQ/Q/GAIN **embaixo**
do gráfico, grandes (190 px no retrato); compressor igual, faders e
medidores embaixo. **Projeto de exemplo** no menu: música de 32 s
gerada no programa (Click, Bateria, Baixo, Teclado, Violão, Melodia
guia; Am–F–C–G a 120 BPM), partes coloridas, capa ondas neon roxo,
já mixado, sem baixar nada. **Tutorial** passo a passo (10 passos,
próximo/voltar/pular, "toque em:" em cada passo) e, no fim,
**Testar agora** abre a mesa livre sem travas; **↺ Exemplo original**
volta ao exemplo com um toque. Selo: "Versão 2026.12.29 · exemplo,
tutorial e EQ maior".

Gráfico do EQ/COMP de ponta a ponta, sem margens mortas dos lados.
Selo: "Versão 2026.12.29 · EQ de ponta a ponta".

Corte de graves (HPF) no EQ (2026-12-29): função estilo mesa digital
pedida a partir de vídeo do usuário — ponto azul **HPF** arrastável na
esquerda do gráfico da página EQ, cortando os graves abaixo da
frequência escolhida, de **20 Hz até 1 kHz** (confirmado pelo
usuário). Nome na tela em português simples: **Corte de graves
(HPF)**, com botão ligar/desligar, slider e valor em Hz visível; a
curva acompanha e a área cortada fica sombreada. Independente do EQ
de bandas (vale mesmo com o EQ desligado), por canal e no Master,
ao vivo, na exportação e no projeto salvo (`hpfEnabled`/`hpfFreq` em
`src/lib/channelFx.ts`; projeto antigo sem o campo abre desligado).
Presets Voz (80 Hz) e Limpar graves (100 Hz) já ligam o corte; Plano
desliga. Selo: "Versão 2026.12.29 · corte de graves (HPF) no EQ".

## Compressor corrigido (2026-12-29)
Gráfico do COMP mais largo e menos alto igual ao EQ, de ponta a ponta
sem deformar, ponto T redondo sempre dentro do gráfico e faders
RATIO/ATTACK/RELEASE/GAIN e medidores IN/OUT/COMP inteiros embaixo
(retrato) ou ao lado (paisagem compacta), sem rolagem escondendo.
Selo: "Versão 2026.12.29 · compressor corrigido".

## Tipos de compressor (2026-12-29)
Na aba COMP, seletor de tipo de compressor com cartões e mini-curva
de cada caráter, nomes próprios simples (sem marca/modelo): **Limpo**
(preciso, sem coloração), **Suave** (óptico: ataque macio, joelho
largo de 30 dB, voz natural), **Rápido** (punch: attack bem rápido,
joelho estreito, presença — bateria/percussão), **Válvula** (quente:
saturação leve normalizada sem estourar + graves cheios) e **Cola**
(master/bus: ataque lento, ratio contido até 4, junta a mix). Cada
tipo muda de verdade joelho (knee), attack/release efetivos, curva
do gráfico (joelho macio) e coloração leve (saturação + tom), por
cima dos faders da pessoa; a descrição mostra o ataque/release
efetivos. Presets atuais continuam (Suave/Voz/Bateria/Cola) e já
escolhem o tipo correspondente. Tipo guardado por canal/Master
(`compType` em `src/lib/channelFx.ts`; projeto antigo abre em
Limpo), vale ao vivo, na exportação e no projeto salvo.
Selo: "Versão 2026.12.29 · tipos de compressor".

## Ordem das faixas, Projeto geral e PAD no EQ (2026-12-29)
- **Ordem das faixas**: arrastar a faixa para cima/baixo nas pistas
  (vertical; horizontal continua movendo no tempo) ou arrastar o
  canal para os lados pela alça ⠿ do mixer reordena. É uma ordem só:
  pistas e mixer refletem na hora. Quem cai na posição 1 vira a
  faixa principal (selo acompanha, aviso na tela); desfazer volta.
  Teclado: Ctrl/Cmd+↑/↓ nas pistas, ←/→ na alça do mixer. A ordem
  vai no projeto salvo/automático. `src/lib/trackOrder.ts`.
- **Projeto geral (Master)**: na página EQ, primeiro chip, destacado
  com ★ — EQ e compressor da música toda (é o Master de sempre,
  agora fácil de achar), ao vivo, na exportação e no projeto salvo.
- **PAD no EQ**: chip PAD com EQ e compressor próprios do pad
  (inclui HPF e tipos de compressor), ao vivo, na exportação (com o
  PAD ligado) e no projeto salvo (`padFx`).
- **Ponto T redondo em qualquer tela**: os gráficos de EQ/COMP
  desenham nas medidas reais da caixa (1 unidade = 1 px); antes a
  proporção fixa esticava os círculos em oval no iPad paisagem.
- **Som sem travada (caminho básico)**: FX desligado agora é bypass
  de verdade (cadeia desconectada, não processa), roteador de saída
  só conecta os ganhos da rota em uso, medidores menores e
  quantizados, pistas memoizadas e folga de início proporcional ao
  nº de faixas para todas começarem juntas.
Selo: "Versão 2026.12.29 · ordem das faixas, Projeto geral e PAD no EQ".

## Partes, voz guia e ao vivo sem reimportar (2026-12-29)
- Clicar numa parte (onda colorida) pula para lá **e toca até o fim**
  da música, atravessando os próximos cortes; repetições programadas
  continuam valendo. Em Edições do projeto o ▶ do marcador já fazia
  isso. Se a fala da voz guia interromper a sessão de áudio no iPad
  bem no corte, o contexto retoma sozinho e a música não para.
- **Voz guia no iPad**: fala robusta para iOS — sem `cancel()` colado
  no `speak()` (calava a fala), utterance guardada viva, `resume()`
  se pausada, desbloqueio no primeiro toque, e aviso claro se o
  aparelho bloquear, indicando gravar a própria voz (MINHA VOZ toca
  sempre). Botão **▶ Ouvir** em cada voz (feminina/masculina/minha)
  em Edições do projeto, falando “Refrão. Verso.” sem escolher e
  sem tocar a música.
- **Modo ao vivo sem reimportar**: a biblioteca usa os áudios do
  projeto salvo (vínculo direto, mesmos arquivos ou mesmo nome);
  música adicionada direto no ao vivo também guarda os áudios no
  aparelho. Reimportar só se realmente não houver áudio guardado.
  Em **Projetos salvos**, botão **▶ AO VIVO** em cada projeto manda
  direto para a biblioteca (máximo 6, aviso claro se cheio ou sem
  áudios guardados).
Selo: "Versão 2026.12.29 · partes, voz guia e ao vivo sem reimportar".

Menu principal na ordem pedida (2026-12-29): Novo projeto, Projetos salvos, Criar faixa, Modo ao vivo, Projeto de exemplo, Tutorial, Conhecer MultiMusic Pro, Configurações; Continuar projeto atual continua no topo quando há faixas.


## 2026-12-29 — tutorial guiado, capa pelo nome, ordem, travada, EQ geral/PAD, partes/voz, ao vivo

Selo: “Versão 2026.12.29 · tutorial guiado e capa pelo nome” (local, sem push).

- Ordem das faixas arrastando nas pistas (vertical) e pela alça ⠿ no
  mixer; mesma ordem nos dois, faixa 1 principal acompanha, desfazer,
  teclado, projeto salvo. Prova `qa-shots/ordem-faixas.mjs` TUDO OK.
- Travada/ruído só tocando sem efeito: bypass real de FX desligado,
  roteador de saída só com ganhos da rota, analysers 512, medidores
  quantizados/memoizados, worklet sem alocação por quadro. Medição
  13 faixas/120 s CPU 4×: script 3.959→~1.785 ms, p95 33,2→16,8 ms.
  Restam 2 tarefas ~195 ms sob CPU 4×; aparelho real não confirmado.
- EQ/comp “★ Projeto geral (Master)” em destaque + chip PAD com
  EQ/comp próprios; gráficos nas medidas reais (ponto T redondo no
  iPad, razão 1,000). Prova `qa-shots/eq-geral-pad.mjs` TUDO OK.
- Clicar numa parte pula e continua até o fim; voz guia iOS robusta
  (sem cancel colado, watchdog com aviso, desbloqueio no toque) e
  botão ▶ Ouvir em cada voz. Prova `qa-shots/parte-voz-guia.mjs` OK.
- Ao vivo usa áudios do projeto salvo sem reimportar (vínculo/mesmos
  arquivos/nome), botão ▶ AO VIVO em Projetos salvos (máx. 6).
  Prova `qa-shots/aovivo-sem-reimportar.mjs` TUDO OK.
- Menu: Novo, Salvos, Criar, Ao vivo, Exemplo, Tutorial, Pro,
  Configurações (Continuar no topo). Prova `qa-shots/menu-ordem.mjs`.
- Tutorial interativo: segundo menu só com Novo Projeto, Projetos
  salvos, Modo ao vivo, Criar faixa (nessa ordem); guia dentro da
  página com destaque, tocar no elemento avança, pular/sair/outra
  dúvida, sem apagar projeto.
- Capa do álbum pelo nome: busca automática ao nomear o projeto
  (iTunes country=BR), capa gerada não bloqueia mais a busca no ao
  vivo, botão BUSCAR CAPA PELO NOME na biblioteca, aviso claro
  quando não acha/sem internet. Prova com “Na terra como no céu”
  (capa real da Gabi Sampaio) em `qa-shots/tutorial-capa.mjs` TUDO OK
  (resposta real da API; navegador de teste sem saída direta).

> 29/12/2026: varredura completa de QA (ver `QA-RELATORIO.md`) — correções de salvamento/ao vivo/undo/gravação, busca de capa pelo nome e menu principal sem o card do projeto de exemplo (acessível pelo tutorial). Selo nas Configurações: "Versão 2026.12.29 · varredura de erros, capa pelo nome e menu sem exemplo".

- 2026-12-29 ruído só com faixas: atraso anti-cancelamento do pan criava filtro pente (entalhes −9,5 dB em 1/3/5 kHz medidos offline com pan 50%); agora o cruzado vai direto até 70% e o atraso entra só rumo aos extremos. Cadeia leve: FX sem efeito nem cria nós, roteador de saída cria só os ganhos da rota (2/faixa no Principal, antes 36), parar desconecta FX/saída. Cadeia no centro medida transparente (dif. máx. 2,4e-7 vs soma direta, 15 faixas).

- 2026-12-29 Criar faixa novo: topo igual ao da mesa (menu, capa/nome, Importar arquivos, engrenagem; transporte/PAD/tempo da gravação/BPM), tudo da página (compasso/clique/metronomo, PAD/tons, fonte/canal da placa, contagem, monitoração, compensação, nome) nas configurações da engrenagem dela, linha de gravação grande no centro (máx. 7:00, escala 0–7 min, progresso e tempo restante). Abaixo da linha, base importada para gravar em cima (ouvir/trocar/remover, volume), com escolha guardada: só o áudio gravado (limpo) ou base junto misturada alinhada no arquivo (pausa/continuar mantém alinhamento). Fotos antes/depois em `qa-shots/criar-faixa/`.
