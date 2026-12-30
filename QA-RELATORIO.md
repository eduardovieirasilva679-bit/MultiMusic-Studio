# QA — MultiMusic Studio (varredura QA sênior + UX)

Data: 24/12/2026 · Escopo: código extraído do zip enviado pelo usuário, corrigido localmente (sem push). Arquitetura e visual mantidos (React 18 + react-scripts 5, tema dark + verde `#22c9a5`, tela única `src/App.tsx`).

## Estado de base (antes das correções)

- `npm install`: OK (com avisos de depreciação típicos do react-scripts 5).
- `npm run build` do código original: **passava**.
- `npx tsc --noEmit` do código original: **falhava** — TypeScript 4.4.4 antigo demais para os `@types` atuais e `tsconfig.json` sem `skipLibCheck`/opções padrão do CRA (erros de parse dentro de `node_modules/@types`).
- Não havia testes, `.gitignore`, README nem favicon/manifest reais.

## Erros encontrados e corrigidos

### Críticos / altos

1. **Sem PAUSE** — só PLAY/STOP, e STOP zerava a posição. → Botões TOCAR / PAUSAR / RETOMAR (da posição atual) / PARAR na barra fixa inferior.
2. **Arquivo WAV inválido só falhava no play e derrubava tudo.** → Decodificação e validação já na importação, por arquivo; inválidos são recusados com motivo e os válidos entram normalmente. Duração e waveform reais já vêm da importação.
3. **Repetição finita cortava a continuação**: o stop por `elapsed >= longest` encerrava antes do trecho depois do B. → Duração total real calculada (faixa mais longa + repetições × trecho, por faixa) em `src/lib/audioMath.ts`, com teste unitário cobrindo exatamente esse caso.
4. **Meters falsos** (`Math.random()`) e **waveform decorativa**. → Meters reais via `AnalyserNode` por faixa e no master (RMS, atualização ~10fps em vez de re-render a 60fps); waveform com picos reais do `AudioBuffer`.
5. **Salvar projeto dizia “salvo” mas guardava só o nome**; `JSON.parse` do `localStorage` sem `try/catch` (dado corrompido quebrava a tela); nome vazio era salvo; não dava para excluir; duplicar só renomeava. → Textos honestos (“SALVAR NOME”, aviso de que os WAVs não são salvos), leitura/escrita seguras com validação do formato, nome obrigatório, excluir nome de projeto, duplicar gera nome único e salva, tela de configurações apaga todos os nomes.
6. **Novo projeto apagava tudo sem confirmação** e não resetava vários estados (repetição, master, relatório de importação, input de arquivo...). → Confirmação quando há trabalho na sessão e reset completo.
7. **Remover faixa parava todo o áudio sem aviso** e sem recalcular duração. → Confirmação nomeando a faixa; se estava tocando, pausa na posição atual (avisado); duração recalculada (é derivada das faixas) e posição limitada à nova duração.

### Médios

8. **Importação silenciosa**: não-WAV e excedentes do limite de 12 eram ignorados sem explicação; progresso era falso (delay fixo); input não era limpo em retornos antecipados (re-selecionar o mesmo arquivo não disparava); ids podiam colidir (`Date.now() + random`). → Relatório de recusados com motivo por arquivo (formato, vazio, limite, falha de decodificação), progresso real por arquivo, `finally` limpando o input, ids com `crypto.randomUUID()` (fallback forte), nomes de faixa duplicados ganham sufixo `(2)`.
9. **Repetição A/B inválida era ignorada em silêncio** (B ≤ A, B além da duração, faixa selecionada mais curta que B, nenhuma faixa marcada); limpar o campo numérico virava `NaN`. → Validação com mensagens claras em pt-BR na própria tela (erros bloqueiam o play, avisos nomeiam as faixas curtas demais), inputs aceitam vírgula decimal (`1,5`) e vazio vira mensagem, não `NaN`. Opção “0 repetições” adicionada; duração total estimada com repetições é mostrada.
10. **Seek disparava `playAudio` a cada `onChange`** (rajada de restarts ao arrastar). → Arrastar só mostra a posição; o seek é confirmado ao soltar o dedo/mouse, ao soltar a tecla ou ao sair do campo.
11. **Mute/solo/repetir durante o play não tinham efeito** nas fontes já criadas; volume/pan da continuação do loop não acompanhava ajustes. → Todas as faixas têm fonte criada e mute/solo/volume/pan são aplicados ao vivo no gain/pan; a continuação depois do B usa o **mesmo** gain/pan da faixa. Mudar a configuração de repetição durante o play reinicia da posição atual com aviso (configuração inválida mantém a reprodução atual e avisa).
12. **Play/marcador além da duração** de uma faixa. → Fontes só iniciam se a posição está dentro da faixa; marcador/seek além do fim gera mensagem clara; seek até o fim encerra de forma previsível.
13. **Status longe da ação e sempre verde** (erro igual a sucesso). → Barra fixa inferior com status visível em qualquer rolagem, cores distintas (sucesso verde, erro vermelho, info azul), `role="status"`/`role="alert"` + `aria-live`, botão de fechar.
14. **Botão “CENTRALIZAR” do master resetava o volume** para 100%. → Renomeado para “VOLUME 100%”.
15. **Tela de abertura de 3s sem como pular.** → 2,5s + botão “PULAR ABERTURA” (com foco inicial) e respeito a `prefers-reduced-motion`.
16. **Telas placeholder pareciam funcionais** (gravação com botão “PREPARAR GRAVAÇÃO”, Pro como se existisse). → Selos “EM DESENVOLVIMENTO”, botões desabilitados explicando a indisponibilidade, descrições honestas já no menu.
17. **Marcadores** duplicados/vazios/fora da duração e **nome de faixa vazio**. → Duplicado (mesmo nome a <0,5s) é recusado com aviso; nome vazio reverte com aviso; marcador fora da duração é recusado; marcadores ordenados por tempo.

### Baixos / configuração / acessibilidade

18. `public/index.html`: `lang="en"`, título “React App”, referências a `manifest.json`/`favicon.ico` inexistentes (404), noscript em inglês. → `pt-BR`, título/descrição do MultiMusic Studio, favicon SVG real (`public/favicon.svg`), sem referências quebradas, `theme-color` do tema dark.
19. `src/styles.css` não era importado; CSS global inline num `<style>` no App. → Importado em `src/index.tsx`, global movido para lá, incluindo foco visível (`:focus-visible`), botões desabilitados com aparência clara, alvos de toque ≥44px, sliders com área de toque de 44px, inputs com 16px (sem zoom automático do iOS), `prefers-reduced-motion`.
20. `.eslintrc.json` referenciava parser fora das devDependencies; `package.json` genérico de template com `loader-utils` desnecessário. → `.eslintrc.json` removido, `eslintConfig: react-app` no `package.json`, nome/descrição do projeto, `loader-utils` removido, TypeScript 4.4.4 → 4.9.5 (compatível com react-scripts 5), `@types/node`/`@types/jest` fixados em versões compatíveis (os transitivos atuais quebram o parse do TS), `homepage: "."` para funcionar em subpasta/GitHub Pages, script `typecheck`.
21. `tsconfig.json` mínimo/incompleto. → Configuração padrão do CRA (com `skipLibCheck`, `strict` mantido). O build não precisou alterá-lo.
22. Acessibilidade: labels sem `htmlFor`/`id`, botões só com símbolo sem `aria-label`, checkboxes pequenos. → Labels associados em todos os campos, `aria-label` nos botões de símbolo/ação, checkboxes de 24px com rótulo clicável de 44px, `aria-valuetext` na linha do tempo, `role="progressbar"` na importação.
23. Compartilhar sem `navigator.share` só dizia “indisponível”. → Fallback copia o texto para a área de transferência.

## Responsivo (celular, iPad e computador)

Breakpoints em `src/styles.css`:

| Faixa de tela | Largura | Grade de faixas | Menu inicial |
|---|---|---|---|
| Celular | até 640px (ex.: 360–430px) | 1 coluna | 1 coluna |
| iPad/tablet | 641–1180px (retrato e paisagem) | 2 colunas | 2 colunas |
| Desktop | acima de 1180px | 3 colunas | 3 colunas |

- Container central com `max-width: 1240px` (sem cards gigantes esticados no desktop) e `overflow-x: hidden` + `min-width: 0` nos cards: sem rolagem horizontal em nenhuma faixa.
- Barra de transporte + status **fixa embaixo** em todas as telas (tocar/pausar/parar e tempo sempre visíveis, sem rolar), com `padding-bottom` compensando no conteúdo e `env(safe-area-inset-bottom)` para aparelhos com notch/barra gestual.
- Alvos de toque ≥44px (botões, checkboxes com rótulo, sliders), inputs/selects com fonte de 16px (iOS não dá zoom ao focar), textos legíveis sem zoom.
- A grade antiga piorava em landscape (forçava 1 coluna); agora landscape de iPad (ex.: 1180px) usa 2 colunas e desktop largo usa 3.

**Como testar cada faixa de tela:** no navegador do computador, abra as ferramentas de desenvolvedor (F12) → modo responsivo/dispositivo e confira as larguras **390px** (celular), **768px** e **1024px** (iPad retrato/paisagem) e **1440px** (desktop): grade muda de colunas, não aparece rolagem horizontal, a barra inferior não cobre o último card e os botões continuam grandes para o dedo. No aparelho real, teste também girar o iPad/celular durante a reprodução.

> Honestidade da validação visual: neste ambiente não há navegador disponível para captura de tela, então a responsividade foi validada por CSS/breakpoints e leitura do layout — **não** por screenshots. Vale conferir nos aparelhos reais do usuário.

## Verificação executada

- `npx tsc --noEmit` → **passa** (antes falhava).
- `CI=true npm test` → **8 testes passam** (`src/lib/audioMath.test.ts`: parse de segundos com vírgula/vazio, formatação de tempo, validação A/B, duração total e posição visual com repetições finitas — incluindo o corte da continuação — e picos de waveform). Não há testes de interface/áudio automatizados; o comportamento real de áudio depende do navegador/aparelho e precisa do teste manual abaixo.
- `CI=true npm run build` → **passa sem warnings** (56,3 kB JS + 1,3 kB CSS após gzip). Build assume hospedagem em `./` (caminhos relativos).
- `node_modules/` e `build/` estão no `.gitignore` e **não** fazem parte do que deve ir ao GitHub. `package-lock.json` deve ir (trava as versões).

## Limitações conhecidas restantes

- Salvar projeto guarda **só o nome**, neste dispositivo/navegador. Faixas, mixagem, marcadores e repetição não persistem.
- Gravação de faixas e versão Pro **não implementadas** (telas avisam isso).
- Somente WAV; faixas decodificadas inteiras na memória (12 WAVs longos podem pesar em celular fraco).
- Pausar/retomar ou buscar posição dentro da repetição A/B reinicia a contagem de repetições a partir dali.
- Mudar a repetição durante o play reinicia da posição atual (com aviso) — fontes Web Audio já agendadas não mudam de loop de forma confiável.
- Trocar de app/aba no celular pode pausar o áudio (sistema/navegador).
- Sem testes automatizados de UI/áudio; validação visual responsiva foi por CSS, sem screenshots.

## Roteiro de teste manual

1. **Importar**: selecione 2–3 WAVs válidos → entram com duração e waveform; selecione junto um `.mp3`, um `.wav` corrompido (renomeie um `.txt` para `.wav`) e um arquivo vazio → só os válidos entram e o relatório explica cada recusa. Selecione o mesmo arquivo de novo → importa outra vez (nome ganha `(2)`). Tente passar de 12 faixas → excedentes são relatados.
2. **Play/pause/seek**: TOCAR → PAUSAR no meio → RETOMAR continua do mesmo ponto; PARAR zera. Arraste a linha do tempo tocando → a música só muda ao soltar. Busque até o fim → encerra com aviso.
3. **Mute/solo/volume/pan ao vivo**: durante o play, alterne MUDO e SOLO, mexa volume/pan e master → efeito imediato, meters acompanham o som real (silêncio = meter parado).
4. **Repetição A/B finita**: A=5, B=10, 2 repetições, “continuar depois do B” → trecho toca 3 vezes no total e a música segue do B até o fim (não corta). Repita com “parar no B” → para no B ao fim das repetições. Teste B ≤ A, B além da duração, campo vazio e `1,5` → mensagens claras, sem travar.
5. **Repetição infinita e selecionadas**: infinito → repete até PAUSAR/PARAR. “Somente selecionadas” com uma faixa marcada → só ela repete; sem nenhuma marcada → erro explicado. Mude A/B durante o play → reinicia da posição com aviso.
6. **Marcadores**: crie marcadores em posições diferentes, toque a partir de um, tente duplicar o mesmo nome na mesma posição, apague o nome de um marcador (reverte com aviso), exclua um.
7. **Projetos**: salve com nome vazio (erro), salve um nome, duplique duas vezes (nomes únicos), abra em “Projetos salvos” (aviso de importar WAVs), exclua um nome, apague todos em Configurações. NOVO com faixas carregadas pede confirmação e zera tudo.
8. **Responsivo**: larguras 390 / 768 / 1024 / 1440px (ver seção acima), girar o aparelho, conferir barra inferior e tamanho dos botões/sliders com o dedo.

## Rotação (celular e iPad deitados)

- A grade de faixas e o menu mudam de colunas pela largura ao rotacionar: celular em retrato 1 coluna, celular deitado 2 colunas, iPad em retrato 2 colunas, iPad deitado 2 ou 3 colunas conforme o modelo, desktop 3 colunas.
- Em paisagem com pouca altura (celular deitado), a barra fixa de transporte/status fica compacta, mantendo alvos de toque de pelo menos 44px, para não cobrir um terço da tela.
- As margens laterais respeitam a área segura (notch) nos dois sentidos da rotação, e a altura da página usa `100dvh` para acompanhar as barras do navegador ao girar o aparelho.
- Teste manual sugerido: abrir o multitrack com faixas importadas, girar o celular e o iPad nos dois sentidos durante a reprodução e conferir que transporte, linha do tempo e sliders continuam visíveis e utilizáveis, sem rolagem horizontal.

## Limite de faixas: 12 → 18

- Limite subiu para 18 faixas por projeto, a pedido do usuário.
- Como cada faixa decodificada ocupa memória (uma faixa estéreo de 4 minutos ≈ 81 MB), 18 faixas longas podem passar de 1,4 GB de RAM. O app agora mostra a memória estimada das faixas carregadas e avisa, sem bloquear, quando o projeto passa de cerca de 1,2 GB.
- Teste manual sugerido: importar 18 WAVs reais no celular e no iPad, tocar, rotacionar e observar se o navegador mantém a reprodução sem fechar a aba.

## Novas funções: detecção de seções + BPM/compasso/metronomo

### Detecção automática de seções
- Botão “DETECTAR SEÇÕES AUTOMATICAMENTE” no card da linha do tempo (desabilitado sem faixas, estado “analisando” com processamento em lotes para não travar a tela). Se já houver marcadores, pede confirmação antes de substituir.
- Método (`src/lib/sectionDetection.ts`): janelas de 0,5s com RMS por faixa normalizado, energia total e fração de faixas ativas; curva de novidade comparando a média dos ~4s anteriores com os ~4s seguintes; picos com limiar adaptativo (fração do pico mais forte, com piso absoluto), distância mínima de 8s entre fronteiras e no máximo 10 seções.
- Rotulagem provável: INTRO/FINAL por posição, duração e energia; REFRÃO para trecho repetido (similaridade) e/ou energia alta; PRÉ-REFRÃO antes de refrão; PONTE para trecho único depois de pelo menos dois refrões; VERSO nos demais; “SEÇÃO 1” quando não há fronteira clara.
- **Limitação honesta:** é heurística de energia/atividade, não compreensão musical. Pode errar fronteiras e nomes, principalmente em músicas uniformes, com dinâmica gradual, intro longa ou arranjo atípico. A UI e o status dizem que são sugestões para conferir; marcadores seguem editáveis, removíveis e clicáveis.

### BPM, compasso e metrônomo
- Card “TEMPO / BPM”: BPM original (30–300, padrão 120), BPM alvo com fader horizontal realista, botões −5/−1/+1/+5/÷2/×2, tap tempo (“TOCAR NO RITMO”), voltar ao original, grade de compasso 1/4 até 16/4 e subdivisões 1–4 por tempo.
- A velocidade de reprodução muda de verdade (`playbackRate = BPM alvo / BPM original`, limitada a 0,5×–2×, com o BPM efetivo mostrado). Posição visual, linha do tempo, marcadores, seek, pausa/retomada, repetição A/B finita/infinita/parar no B e duração total estimada consideram a taxa (tempos da música continuam em segundos do arquivo; o relógio real é dividido pela taxa).
- **Limitação honesta:** mudar a velocidade altera o tom junto (efeito “fita”). Manter o tom (time-stretch) fica como evolução futura.
- Clique sincronizado opcional durante a reprodução, com acento no tempo 1, cliques fracos nas subdivisões, volume próprio e deslocamento do primeiro tempo em segundos; agendamento com lookahead a partir da posição musical, incluindo as voltas do A/B, sem duplicar ao pausar/buscar/reiniciar. Compasso/tempo atual aparece no card, na linha do tempo e na barra inferior.
- Metrônomo independente (sem faixas): iniciar/parar, número grande do tempo, marcadores 1..N do compasso e contagem de compassos; mudar BPM/compasso/subdivisão com ele tocando reinicia a contagem após uma breve pausa. Trocar tempo/compasso/subdivisão/clique durante o play das faixas reinicia da posição atual com aviso, como já ocorria com a repetição.
- Preferências de tempo (BPMs, compasso, subdivisão, clique, volume e deslocamento) persistem no `localStorage` com leitura validada.

### Roteiro manual das novas funções (celular e iPad)
1. **Detecção**: importe uma música real completa (várias faixas), toque em DETECTAR SEÇÕES → confira quantas seções foram sugeridas, se as fronteiras caem perto das viradas reais e renomeie/exclua o que estiver errado. Repita com uma música bem uniforme → não deve inventar dezenas de seções. Com marcadores existentes, confirme que ele pede confirmação antes de substituir.
2. **BPM**: com BPM original 120, alvo 90 → música mais lenta e tom mais grave; alvo 150 → mais rápida e tom mais agudo; confira posição/linha do tempo e marcadores coerentes. Teste o fader de BPM, −5/−1/+1/+5, ÷2, ×2, tap tempo tocando no ritmo e “voltar ao original”.
3. **Compassos e subdivisões**: selecione 3/4, 5/4 e 6/4 na grade; ligue o clique sincronizado e confira acento no tempo 1 e contagem de compasso/tempo. Alterne subdivisões 1, 2, 3 e 4.
4. **Clique + A/B + velocidade**: A/B finito e infinito com BPM alterado e clique ligado → cliques acompanham as voltas sem duplicar; pausar, buscar posição e retomar não duplicam cliques; “parar no B” para no ponto certo também com velocidade alterada.
5. **Metrônomo sozinho**: iniciar/parar, número do tempo e contagem de compassos em 4/4 e 5/4, mudar BPM/compasso com ele tocando.
6. **Rotação**: girar celular e iPad (retrato/paisagem) com o card de tempo aberto, grade de compasso aberta e metrônomo tocando → sem rolagem horizontal, botões tocáveis, barra inferior sem cobrir o conteúdo.

## Redesign: mesa digital compacta (substitui o layout anterior)

Pedido do usuário: mesmo modelo e funcionalidades, mas compacto, com pouca
informação por tela, navegação fácil, menos scroll e visual de mesa digital
(Yamaha, Soundcraft Ui24 etc.). O motor de áudio/tempo/seções não foi
alterado; mudou a organização da interface (`src/App.tsx` + `src/styles.css`,
nova lógica pura em `src/lib/fader.ts`).

### O que mudou

- **Shell sem rolagem de página** (`100dvh`, `overflow: hidden` no body):
  cabeçalho compacto (logo, nome do projeto + contagem de faixas, seletor de
  tema, botão importar), barra de abas, área central com **um painel por
  vez** e transporte fixo embaixo (tocar/pausar/retomar, parar, posição/
  duração, compasso/tempo quando aplicável, chip de BPM/compasso que abre a
  aba de tempo e nível do master). Avisos viraram toast sobre o transporte,
  sem empurrar o layout. Rolagem só dentro do painel (vertical) ou do banco
  de canais (horizontal). A tela de abertura e o menu inicial saíram: o app
  abre direto no mixer.
- **Abas** `MIXER | LINHA DO TEMPO | TEMPO/BPM | PROJETO`
  (`role=tablist/tab/tabpanel`, `aria-selected`, setas/Home/End com foco
  itinerante). Trocar de aba **não** interrompe reprodução, clique nem
  metrônomo — o estado vive no App e só o painel visível muda (antes, sair
  do multitrack pausava). Medidores/forma de onda são divs (sem canvas),
  então montar/desmontar painel não quebra o loop de atualização.
  - **MIXER**: canais verticais lado a lado (rolagem horizontal quando não
    cabem): número, etiqueta colorida (scribble strip) com nome editável,
    remover discreto, duração, pan arrastável, botões quadrados MUTE
    (vermelho)/SOLO (amarelo)/RPT (cor do tema) que acendem, medidor de LEDs
    vertical com nível real, fader vertical com escala 0/−5/−10/−20/−40 dB
    e valor em %/dB. Canal **MASTER** destacado, fixo à direita
    (`position: sticky`) mesmo rolando os canais, presente também sem
    faixas. Estado vazio convidativo com botão de importar.
  - **LINHA DO TEMPO**: forma de onda geral (picos reais combinados) com
    playhead, marcadores e região A/B desenhados, seek arrastar-e-soltar,
    detecção automática de seções, criação/edição/exclusão de marcadores e
    toda a repetição A/B, compactos.
  - **TEMPO/BPM**: BPM alvo grande com fader realista e botões, tap tempo, BPM
    original, compasso 1/4–16/4 em grade ao tocar, subdivisões, clique
    sincronizado (volume/deslocamento) e metrônomo independente — em grade
    de 2 colunas em telas largas.
  - **PROJETO**: nome/salvar/duplicar/compartilhar/novo, projetos salvos
    (abrir/excluir), importar + memória estimada + relatório de recusados,
    ajuda/limitações recolhível, apagar nomes salvos e os
    placeholders honestos de gravação e Pro.
- **Temas de mesa** via variáveis CSS (`data-theme` no shell), persistidos
  em `localStorage` (`multimusic-theme`): **Azul** (grafite/azul com
  ciano, padrão), **Laranja** (preto com laranja/vermelho),
  **Amarelo** (cinza escuro com amarelo/verde) e **Verde**
  (o tema anterior). Canais, faders, LEDs, botões acesos, abas, transporte
  e painéis respondem ao tema; LEDs mantêm verde/amarelo/vermelho de mesa.
- **Fader e pan próprios e acessíveis** (sem range rotacionado, que quebra
  no iOS): `role=slider`, `aria-valuenow/valuetext`, pointer events com
  captura (toque e mouse), setas/PageUp/PageDown/Home/End, duplo
  toque/clique no fader volta a 0 dB e no pan centraliza (com ímã no
  centro ao arrastar). Curva quadrática do fader (mais resolução em volume
  baixo) em `src/lib/fader.ts`, com testes. Volume/pan/mute/solo continuam
  ao vivo no play e no loop A/B (mesmo motor de antes).
- **Responsivo com rotação**: celular retrato (canais com rolagem
  horizontal, cabeçalho/transporte enxutos), celular paisagem de altura
  curta (cabeçalho, abas, pan, faders e transporte compactos, alvos
  principais ≥40px), iPad retrato/paisagem (mais canais visíveis, grades de
  2 colunas nos painéis largos) e desktop (largura aproveitada, canais mais
  largos). Safe-area insets nas laterais e embaixo, inputs de texto com
  16px (sem zoom do iOS), foco visível na cor do tema.

### Verificação executada (redesign)

- `npx tsc --noEmit` → **passa**.
- `CI=true npm test` → **28 testes passam** (23 anteriores + 5 novos de
  fader/pan em `src/lib/fader.test.ts`: ida-e-volta volume↔fader, curva,
  escala em dB, rótulos dB/pan, ímã do centro).
- `CI=true npm run build` → **passa sem warnings novos** (63,1 kB JS +
  4,4 kB CSS após gzip; só o aviso de depreciação do Node já existente).
- Sem dependências novas. Auditoria manual do JSX novo conferiu a presença
  de todas as funções anteriores (importar/memória/relatório, canais,
  master, linha do tempo/marcadores/detecção, A/B, BPM/compasso/subdivisões/
  clique/metrônomo, projeto/salvos, placeholders).
- **Honestidade visual**: sem navegador/aparelho real neste ambiente, o
  layout foi validado por CSS/estrutura e build — **não** por screenshot.
  O roteiro abaixo é o que precisa ser conferido no celular/iPad reais.

### Roteiro manual do redesign (celular, iPad e computador)

1. **Abas sem parar o som**: importe faixas, dê play e troque entre MIXER,
   LINHA DO TEMPO, TEMPO/BPM e PROJETO → o áudio não pausa, posição e
   medidores continuam coerentes ao voltar; com clique ligado, ele continua
   sincronizado após trocar de aba; idem metrônomo sozinho.
2. **Canais de mesa**: arraste faders e pans com o dedo durante o play
   (efeito imediato), duplo toque no fader (volta a 0 dB) e no pan
   (centraliza), MUTE/SOLO/RPT acendem nas cores certas, medidores de LED
   acompanham o nível real, master fica visível à direita ao rolar os
   canais. Importe **18 faixas** e role o banco de canais até o fim.
3. **Temas**: troque entre Azul, Laranja, Amarelo e
   Verde em cada aba → tudo muda de cor com texto legível; feche e
   reabra o app → o tema escolhido continua.
4. **Rotação em cada aba**: gire celular e iPad (retrato/paisagem) no
   MIXER (faders utilizáveis deitado), na LINHA DO TEMPO, no TEMPO/BPM com
   a grade de compasso aberta e no PROJETO → sem rolagem de página, sem
   conteúdo cortado, transporte sempre visível.
5. **A/B e clique após trocar de aba**: configure A/B finito e infinito com
   clique ligado, troque de aba durante as voltas → repetições e cliques
   seguem sem duplicar; pausar/retomar pelo transporte em qualquer aba.
6. **Teclado (computador)**: Tab até as abas e navegue com setas; foque um
   fader/pan e ajuste com setas, Home/End; foco sempre visível.


## Introdução e menu principal restaurados (sobre a mesa compacta)

Pedido do usuário: o redesign compacto ficou melhor, mas a introdução e as
opções de menu tinham se perdido. Estrutura definida por ele, desenvolvida
por partes a partir do que já existia: 1) introdução com capa e som;
2) menu principal com Novo projeto, Projetos salvos, Criar faixa e
Conhecer MultiMusic Pro; depois a mesa compacta atual, intacta.

### O que mudou

- **Máquina de telas** no `src/App.tsx`
  (`intro | menu | salvos | criar | pro | mesa`), com o estado de
  faixas/projeto/tempo vivendo no App: navegar entre telas não apaga
  faixas, marcadores nem configurações. O app abre na introdução.
- **Introdução**: capa em tela cheia respondendo ao tema
  (Azul/Laranja/Amarelo/Verde), logo MM, nome, slogan, selos de recursos,
  barras de equalizador animadas em CSS e “TOQUE PARA ENTRAR”. O som de
  abertura é um arpejo curto sintetizado via WebAudio (~1 s), disparado
  pelo toque de entrar — sem autoplay, como os navegadores exigem. É um
  botão só (“TOQUE PARA ENTRAR”, removido o antigo “Clique para entrar” a
  pedido do usuário). Teclado: Enter/Espaço no botão de entrar (foco
  inicial nele). Entrar é um toque só e não depende do som funcionar.
- **Menu principal**: cinco cards grandes com ícones SVG próprios (sem
  emoji como ícone), grade 1 coluna no celular e 2 colunas em telas
  largas/paisagem curta.
  - **Novo projeto**: reaproveita a lógica existente; com faixas/marcadores
    carregados pede confirmação e, se cancelar, permanece no menu; se
    criar, vai para a mesa limpa no MIXER.
  - **Projetos salvos**: lista os nomes existentes, abrir vai para a mesa
    com o nome (mantendo faixas da sessão, como já era na aba PROJETO),
    excluir pede confirmação, estado vazio amigável com atalho para novo
    projeto e aviso honesto de que só o nome é salvo neste aparelho, não
    os WAV. Voltar ao menu.
  - **Criar faixa**: será só para gravar áudio e salvar no celular,
    marcada como em desenvolvimento (desenvolvimento futuro, a pedido do
    usuário). Importar WAV fica em Novo projeto e Projetos salvos, que
    abrem a mesa completa (mixer, BPM etc.). Voltar ao menu.
  - **Conhecer MultiMusic Pro**: apresentação dos benefícios planejados
    (mais faixas, gravação, efeitos por canal, projeto completo salvo,
    apresentação ao vivo, exportar mixagem), marcada como em
    desenvolvimento, sem preço nem promessa de compra/lançamento. Voltar
    ao menu.
  - **Configurações**: página própria (quinta opção do menu, ícone de
    engrenagem) com a **cor do sistema** centralizada — amostras de cor
    (swatches) Azul/Laranja/Amarelo/Verde em radiogroup acessível,
    aplicando na hora em todas as telas e persistindo em `localStorage`.
    Os seletores duplicados do topo do menu, do cabeçalho da mesa e da
    aba PROJETO foram removidos; no cabeçalho da mesa fica só uma
    engrenagem discreta que abre as Configurações e volta para a mesa
    (vindo do menu, voltar retorna ao menu), sem perder faixas/estado e
    pausando a reprodução ao sair da mesa, como ao ir ao menu.
  - Com faixas carregadas, o menu mostra também **Continuar projeto
    atual** (nome + contagem) para voltar à mesa sem perder nada.
- **Mesa intacta**: abas MIXER | LINHA DO TEMPO | TEMPO/BPM | PROJETO,
  temas pelas cores, 18 faixas, seções automáticas, BPM/compasso/
  metrônomo e A/B sem alteração de motor. Ganhou só o botão discreto
  **MENU** no cabeçalho, que volta ao menu sem apagar faixas e pausa a
  reprodução (e para o metrônomo independente), já que o transporte só
  existe na mesa. A aba PROJETO continua com nome/salvar/importar/
  ajuda, reaproveitando os mesmos handlers das telas novas (abrir salvo,
  excluir, novo projeto, importar) — sem lógica duplicada.
- **Responsivo/rotação** em todas as telas: celular retrato/paisagem
  (intro e menu compactos na altura curta), iPad e desktop, safe-area,
  alvos ≥44px, foco visível e foco inicial em cada tela, pt-BR, temas
  funcionando na intro/menu/telas. `prefers-reduced-motion` desliga a
  animação da intro.
- Sem dependências novas e sem lógica pura nova (logo, sem testes novos).

### Verificação executada (intro/menu)

- `npx tsc --noEmit` → **passa**.
- `CI=true npm test` → **28 testes passam** (os mesmos de antes; motor de
  áudio/tempo/seções/fader não foi alterado).
- `CI=true npm run build` → **passa sem warnings novos** (65,8 kB JS +
  6,1 kB CSS após gzip; só o aviso de depreciação do Node já existente).
- **Honestidade visual**: sem aparelho real neste ambiente, intro/menu
  foram validados por estrutura/CSS e build — **não** por screenshot nem
  ouvindo o som de abertura. Conferir no celular/iPad pelo roteiro abaixo.

### Roteiro manual da intro/menu (celular, iPad e computador)

1. **Abrir o app** → capa da introdução no tema salvo, equalizador
   animado, um botão só (“TOQUE PARA ENTRAR”, sem “Clique para entrar”);
   tocar em qualquer lugar da capa → som curto de abertura e menu
   principal. No computador, Enter/Espaço com o foco na capa também entra.
2. **Menu**: tocar em cada opção — Novo projeto (mesa limpa no MIXER),
   Projetos salvos, Criar faixa, Conhecer MultiMusic Pro e Configurações —
   e voltar com ← MENU/← VOLTAR em cada tela. Em Configurações, trocar a
   cor pelas amostras e conferir intro/menu/mesa na cor nova, inclusive
   fechando e reabrindo o app (cor salva). Na mesa, abrir as Configurações
   pela engrenagem do cabeçalho tocando música → pausa, troca a cor, volta
   para a mesma aba/faixas.
3. **Projetos salvos**: sem nenhum nome → estado vazio e atalho de novo
   projeto; salvar um nome na aba PROJETO, voltar ao menu → nome aparece;
   ABRIR leva à mesa com o nome; EXCLUIR pede confirmação.
4. **Criar faixa**: gravação aparece como em desenvolvimento, sem botão
   funcional e sem importar WAV; atalhos levam a Novo projeto e Projetos
   salvos, onde importar WAV e a mesa completa estão disponíveis.
5. **Com faixas carregadas**: dar play na mesa, tocar em MENU → reprodução
   pausa e o menu mostra “Continuar projeto atual” com nome/contagem;
   continuar volta à mesa com faixas e posição preservadas. Novo projeto
   a partir do menu pede confirmação; cancelar mantém tudo.
6. **Rotação**: girar celular e iPad na intro, no menu e em cada tela
   (salvos/criar/pro/configurações) → sem conteúdo cortado, botões tocáveis, nada de
   rolagem horizontal.

## Fader de volume com visual de mesa real (2026-12-24)

A pedido do usuário, a partir de uma imagem de referência de faders
realistas, o visual do fader de volume (canais e master) foi redesenhado
sem mudar lógica de volume/pan/áudio nem testes:

- Refinado depois que o usuário viu a primeira versão e achou pouco
  fiel à referência: cap bem mais alto, altura ~2x a largura
  (46×84px no retrato; 50×88px no celular deitado e 54×96px no
  iPad/desktop deitado), grafite/preto com degradê metálico forte
  (topo claro, meio escuro, base quase preta), cintura côncava nas
  laterais (clip-path), ranhuras horizontais fortes e numerosas acima
  e abaixo, linha central branca de 3px atravessando o cap inteiro e
  sombra projetada para a direita/baixo. Canais alargados (118px no
  retrato, 140px no celular deitado, 162px no iPad deitado) para
  caber cap + escala sem apertar.
- Trilho como slot PRETO grosso (9px), pontas arredondadas e
  rebaixado, passando por trás do cap; sem preenchimento azul e sem
  filete colorido do tema.
- Escala densa: tracinhos menores a cada 7px e maiores a cada 35px
  dos dois lados do slot, rótulos 0/−5/−10/−15/−20/−40 dB alinhados
  ao curso do centro do cap; nenhum ganho acima de 0 dB foi inventado
  e o mapeamento volume/dB não mudou. O curso do centro do cap
  respeita metade da altura do cap em cada orientação (42/44/48px)
  para ele não sair da área nem cobrir botões/valor.
- Acessibilidade intacta: `role=slider`, aria, setas/Home/End, duplo
  toque volta a 0 dB, arrastar com pointer events. O pan horizontal não
  foi alterado.

Paisagem grande (pedido complementar do usuário): ao girar o celular/
iPad, os elementos ficam grandes aproveitando a tela, sem encolher —
canais mais largos (140px no celular deitado, 162px no iPad/desktop
deitado), fader mais alto com cap maior, botões MUTE/SOLO/RPT e pan
maiores e fontes de nomes/valores maiores; o MASTER acompanha o
mesmo tamanho dos canais (mesma largura de faixa e mesmo cap), só
destacado por cor/borda e fixo à direita. Para
caber, cabeçalho, abas e transporte ficam finos em paisagem (sem sumir
com funções essenciais) e o mixer ocupa quase toda a altura; a rolagem
horizontal dos canais continua quando não couberem todos. Retrato segue
compacto como antes.

Roteiro manual: conferir cap/escala nos canais e no master, arrastar com
o dedo durante o play, duplo toque (0 dB), girar celular/iPad nos dois
sentidos (paisagem grande sem cortar conteúdo, arrastar funcionando,
canais rolando na horizontal e master fixo) e trocar os 4 temas (cap
grafite legível em todos). Sem validação visual em aparelho real neste
ambiente — só CSS/estrutura, tipos, testes e build.

## Fader de BPM com o mesmo visual de mesa (2026-12-24)

O usuário aprovou o fader de volume realista e pediu o mesmo no BPM.
O slider horizontal da aba TEMPO/BPM virou componente próprio
(`BpmFader`, sem input range), com o cap de mesa girado 90°:

- Cap largo grafite/preto (84×46px no retrato; 88×50px no celular
  deitado e 96×54px no iPad/desktop deitado), degradê metálico,
  ranhuras VERTICAIS fortes dos dois lados, linha central branca
  VERTICAL de 3px, cintura côncava nas laterais superior/inferior e
  sombra projetada — o mesmo cap do volume, deitado.
- Slot horizontal PRETO grosso (9px), pontas arredondadas e
  rebaixado, sem preenchimento colorido do tema.
- Escala com tracinhos menores a cada 7px e maiores a cada 35px
  acima e abaixo do slot, números 30/75/120/165/210/255/300
  alinhados ao centro do cap. Faixa e mapeamento intactos:
  30–300 BPM linear, passo de 1, velocidade/clique/persistência
  sem mudança.
- Acessibilidade no padrão do fader de volume: `role=slider`,
  `aria-valuemin/max/now/text` (“X BPM”), setas ±1,
  PageUp/PageDown ±10, Home/End (30/300), pointer events com
  captura, foco visível e duplo toque/clique voltando ao BPM
  original (avisado na tela e no aria-label).
- Layout compacto mantido: botões −5/−1/+1/+5/÷2/×2, tap tempo e
  compasso continuam no lugar, sem rolagem horizontal; em paisagem
  cap e trilho crescem como no mixer. Fader de volume e pan não
  foram alterados.

Roteiro manual: arrastar o fader de BPM mudando o valor e a
velocidade das faixas durante o play, duplo toque voltando ao
original, teclado (setas/PageUp/PageDown/Home/End), girar
celular/iPad na aba TEMPO/BPM conferindo cap maior deitado sem
cortar botões, e trocar os 4 temas (cap grafite legível em todos).
Sem validação visual em aparelho real neste ambiente — só
CSS/estrutura, tipos, testes e build.


Ajuste fino posterior (2026-12-24): a pedido do usuário, o MASTER
ficou explicitamente do MESMO tamanho dos canais — largura única via
variável `--channel-width` (118px retrato celular, 126px a partir de
641px, 134px a partir de 1181px, 140px celular deitado, 162px
iPad/desktop deitado) e mesmo cap de fader, com o espaçador do master
igual à altura do bloco de pan dos canais para a área do fader ter a
mesma altura. O fader de BPM usa as mesmas variáveis de cap
(`--cap-short`/`--cap-long`: 46×84 retrato, 50×88 celular deitado,
54×96 iPad deitado) com largura/altura trocadas, ou seja, o mesmo cap
do master/volume apenas deitado — mesmo degradê, ranhuras, linha
central branca, cintura, sombra, slot preto de 9px e escala com
tracinhos. Conferir no aparelho: master alinhado e do mesmo tamanho
dos canais em pé e deitado, e o fader de BPM idêntico ao do master
girado.


## Correção: paisagem curta sem corte (print do celular deitado)

- **Causa do corte**: em paisagem de altura curta, cabeçalho + abas +
  transporte ocupavam grande parte da altura e os blocos fixos do canal
  (scribble, pan, botões, área do fader com mínimo de 120px e valor)
  somavam mais que o painel; a faixa transbordava e o fader do MASTER
  ficava abaixo da área visível, com o estado vazio cortado no topo.
- **Correção por construção**: área do fader flexível (`flex: 1` com
  `min-height: 0`, sem mínimo fixo), faixa com `max-height: 100%`,
  cabeçalho/abas/transporte finos em paisagem curta (botões de 34/32/
  38px), blocos do canal compactos (scribble 30px, pan 30px, botões
  32px) e cap menor (40×62px; 36×54px se a altura for ≤380px, com
  chrome ainda mais fino). O canal/master inteiro — scribble, pan/
  botões, fader com cap e escala, valor — fica visível sem rolar.
- **Estado vazio** compacto em paisagem (barras 30px, título/texto/
  botão menores; barras somem em altura ≤380px), inteiro ao lado do
  master. Outras abas mantêm rolagem interna com cartões compactos.
- **Sem regressão**: retrato igual; iPad deitado (altura ≥501px) mantém
  canais largos e cap 54×96px. Master continua do mesmo tamanho dos
  canais e sticky à direita; com faixas, canais rolam na horizontal.
- **Roteiro**: girar o celular com a mesa vazia (estado vazio e fader
  do master inteiros), importar faixas e girar (todos os faders
  visíveis, arrastar funcionando), conferir as outras abas deitado e
  girar o iPad nos dois sentidos.

## Ajuste: MASTER menor e mais estreito

A pedido do usuário (2026-12-24), o MASTER deixou de ter o mesmo
tamanho dos canais e ficou um pouco menor e mais estreito, organizado
em retrato e paisagem, mantendo o desenho realista aprovado (cap
grafite com ranhuras, linha branca central, slot preto proporcional,
escala com tracinhos) e o destaque/sticky à direita. Canais e fader
de BPM não mudaram.

Dimensões finais (master contra canais):
- Retrato celular: faixa 94px contra 118px; cap 36×72 contra 46×84.
- A partir de 641px: faixa 100px contra 126px; cap 36×72.
- A partir de 1181px: faixa 106px contra 134px; cap 36×72.
- Celular deitado (altura ≤500px): faixa 98px contra 124px;
  cap 32×52 contra 40×62.
- Celular deitado bem baixo (altura ≤380px): faixa 92px contra 116px;
  cap 30×48 contra 36×54.
- iPad/desktop deitado: faixa 128px contra 162px; cap 42×80 contra
  54×96.

O `VerticalFader` ganhou a variante `master`, com o cálculo do curso
(capHalf) sincronizado no JS para o cap menor; escala, medidor,
scribble “M MASTER”, “L / R STEREO”, botão 100% e valor alinhados sem
corte nem sobreposição, inclusive na altura curta em que o master
precisa continuar inteiro visível ao rotacionar. Acessibilidade
intacta (role=slider, aria, teclado, duplo toque 0 dB, pointer
events). Roteiro: conferir o master menor/estreito e organizado em
pé e deitado (celular e iPad), arrastar o fader do master durante o
play, duplo toque para 100% e girar com faixas importadas conferindo
que nada corta.

## Paisagem curta organizada (correção do print do usuário)

Causa: deitado, scribble + L/R STEREO + espaçador + caixa “100%” +
valor comiam a altura da faixa do master; a área do fader encolhia
abaixo do curso do cap e os 6 rótulos absolutos da escala
(0/−5/−10/−15/−20/−40) se amontoavam sobre a caixa de % e o valor.

Correção por orçamento de altura em paisagem ≤500px (degrau ≤380px):
master sem redundâncias deitado (sem “L / R STEREO”, sem espaçador,
sem caixa “100%” duplicada — o valor embaixo já mostra % e dB),
escala deitada só com 0/−10/−40, blocos fixos com `flex: none` e
área do fader flexível com mínimo real (96px; 84px no degrau baixo).

Orçamento calculado:
- Viewport 412px: cabeçalho 36 + abas 32 + transporte 44 = 112;
  painel ~300, faixa ~292. Canal fixo ~116 → fader ~176px.
  Master fixo ~58 → fader ~234px, cap de 52px com folga.
- Viewport 360px: cabeçalho 32 + abas 28 + transporte 37 = 97;
  painel ~263, faixa ~255. Canal fixo ~108 → fader ~147px.
  Master fixo ~58 → fader ~197px, cap de 52px sem sobrepor o valor.

Retrato e iPad sem regressão. Roteiro: girar o celular no mixer
vazio e com faixas importadas — master organizado, escala legível,
cap sem colar no valor; conferir LINHA DO TEMPO, TEMPO/BPM e
PROJETO deitado.

## Faders mais estreitos (ajuste fino a pedido do usuário)

Caps de volume visivelmente mais estreitos, alturas e curso
(capHalf) inalterados, desenho realista mantido (grafite, ranhuras,
linha branca central, cintura, sombra), slot preto proporcionalmente
mais fino (canais/BPM 9px → 7px; master 7px → 6px) e tracinhos da
escala reposicionados para perto do slot. Zona de arrastar do fader
não encolheu (só o cap estreitou).

Larguras finais do cap (largura × altura):
- Retrato: canais/BPM 38×84px (antes 46×84); master 30×72px
  (antes 36×72). BPM é o mesmo cap deitado: 84×38px.
- Celular deitado (≤500px): canais/BPM 34×62px (antes 40×62);
  master 27×52px (antes 32×52).
- Celular deitado bem baixo (≤380px): canais/BPM 30×54px
  (antes 36×54); master 25×48px (antes 30×48).
- iPad/desktop deitado: canais/BPM 46×96px (antes 54×96);
  master 36×80px (antes 42×80).

Sem regressão esperada em paisagem organizada, retrato, master
menor que os canais e acessibilidade (slider/aria/teclado/duplo
toque). Roteiro: conferir caps mais estreitos e ainda tocáveis em
pé e deitado, arrastar canais/master/BPM e duplo toque.

## Tamanho da fonte nas Configurações

Nova seção “Tamanho da fonte” abaixo de “Cor do sistema”, com quatro
opções em radiogroup acessível no mesmo padrão visual dos cartões de
cor (prévia “Aa” em tamanho fixo de cada opção, “Selecionada/Usar
este tamanho”): Pequena (escala 0,88), Normal (1 — padrão, visual
atual idêntico), Grande (1,15) e Muito grande (1,30). Persiste em
localStorage (`multimusic-font-size`, leitura validada como o tema) e
aplica na hora em capa, menu, configurações, mesa, linha do tempo,
tempo/BPM e projeto.

Implementação: todos os `font-size` em px do CSS viraram
`calc(Npx * var(--font-scale))`; títulos e números grandes (≥30px e
clamp) usam `--font-scale-display`, mais suave (60% do desvio), para
não estourar a tela. Sem zoom global. Na paisagem de altura curta
(≤500px), cabeçalho, abas, mixer e transporte limitam a escala a
1,12 para preservar a paisagem organizada (fader inteiro, sem
sobreposição); telas de conteúdo usam a escala cheia com rolagem
interna. Selo de versão mantido nas Configurações.

Conferência visual local (navegador de teste, build local): em
“Muito grande”, Configurações em pé mostram os quatro cartões com
prévia e selo; mesa deitada 800×360 com master inteiro e escala
legível; mesa em pé utilizável (aba “LINHA DO TEMPO” quebra em duas
linhas, sem corte essencial).

Roteiro no aparelho: nos 4 tamanhos, em pé e deitado, conferir capa,
menu, configurações, mixer (vazio e com faixas, arrastando faders),
linha do tempo, tempo/BPM e projeto; fechar e reabrir o app para
confirmar que o tamanho ficou salvo; voltar para Normal e confirmar
o visual de sempre.


## BPM sem mudar o tom + tom sem mudar o andamento + quadrados de ativação

- **Problema relatado:** “quando aumentamos o bpm está interferindo no som” — a causa era o `playbackRate`, que muda velocidade e tom juntos (efeito fita).
- **Correção:** `src/lib/timeStretch.ts` com WSOLA (overlap-add com busca de similaridade em estágios, canais com deslocamento compartilhado para preservar a imagem estéreo) para mudar o andamento preservando o tom; pitch shift por reamostragem cúbica + WSOLA compensando a duração, para mudar o tom preservando o andamento. BPM e tom independentes e combináveis (quatro estados: nenhum, só BPM, só tom, os dois).
- **Quadrados de ativação:** “Ativar alteração de BPM” e “Ativar alteração de tom” na aba TEMPO/TOM, grandes e tocáveis, `role=checkbox` com `aria-checked`. **Padrão: os dois DESMARCADOS** (nada interfere no som sem o usuário clicar; estado salvo é respeitado). Desmarcado, fader/tap/÷2/×2 e botões de semitom só preparam o valor. Marcar/desmarcar durante o play continua da posição musical atual. Valores, quadrados e semitons persistem nas preferências de tempo.
- **Integração:** buffers originais preservados; buffers ajustados gerados em segundo plano em pedaços (progresso “ajustando o tempo e o tom das faixas… N/M”), cache de uma versão por faixa (anterior descartada, memória estimada inclui a cópia). Play com ajuste ainda gerando aguarda e começa ao ficar pronto — nunca toca com o tom alterado pelo caminho antigo. Reprodução com `playbackRate = 1`; posições musicais (segundos do arquivo) mapeadas para o buffer ajustado (÷ taxa), então linha do tempo, marcadores/seções, seek, pausa/retomada, A/B, duração estimada e detecção de seções seguem coerentes. Clique sincronizado acompanha o BPM que está valendo para as faixas; metrônomo independente segue no BPM alvo. Transporte mostra o BPM valendo e “Tom +N” quando ativo.
- **Limites honestos:** andamento 0,5×–2×, tom ±12 semitons; WSOLA é leve e em extremos pode gerar artefatos leves (eco em percussão, tremulação em notas longas, voz metálica). Faixas longas/muitas levam segundos para ajustar (sem congelar a tela).
- **Testes puros novos** (`timeStretch.test.ts`): razão 1 idêntica; 120→150 encurta 0,8 e 120→90 alonga 1,333 mantendo 440 Hz; bordas sem NaN/clipping; estéreo sem trocar lados; só tom +2/−3 muda a frequência sem mudar a duração; BPM 120→150 com tom +2 combina duração e frequência independentes; assíncrono com cancelamento.
- **Roteiro de ouvido:** com voz/instrumento conhecido — (1) quadrados desmarcados: mexer no BPM e no tom não muda nada; (2) só BPM 120→150: mais rápido, mesmo tom; 120→90: mais lento, mesmo tom; (3) só tom −3: mais grave, mesmo andamento; (4) os dois: 150 BPM e +2 semitons; (5) ativar/desativar durante o play: continua da posição, sem voltar ao início; (6) clique ligado acompanha o andamento valendo.

## Correção: BPM marcado não mudava o som (2026-12-24)
- Causa: cada toque em +5/−5 ou passo do fader cancelava e reiniciava a geração WSOLA de todas as faixas (debounce de só 300 ms); em faixas longas/muitas no celular ela não terminava e o som seguia o original, com o transporte já mostrando o BPM alvo como se valesse.
- Correção: debounce de 800 ms (gera uma vez, no valor final), progresso visível com % na aba TEMPO/TOM, transporte mostrando “Ajustando… <BPM anterior>” até aplicar, selo “✓ Ajuste aplicado”, dica quando o valor é igual ao original, troca garantida durante o play ao concluir e WSOLA otimizado (correlação 64 amostras, busca em estágios mais grossa).
- Verificação: faixa sintética de 60 s, play ligado, marcar o quadrado e subir 120→150 com toques rápidos em +5: estado aplicado chegou e a reprodução continuou na nova velocidade sem parar/reiniciar.

## BPM/tom não mudava no celular — híbrido imediato + qualidade (2026-12-24)

Causa provável no aparelho: com muitas faixas longas, a pré-geração WSOLA de
todas as faixas demorava demais, podia falhar por memória sem aviso e o play
ficava bloqueado/esperando — na prática, "não muda nada". Correção híbrida,
tendo o Audacity como referência de comportamento (efeitos "Alterar
andamento" e "Alterar tom", tipo SoundTouch/WSOLA, implementação própria,
sem copiar código): ao marcar os quadrados e mudar os valores, a alteração
entra no som NA HORA via playbackRate (andamento e tom audíveis), enquanto
os buffers ajustados com qualidade (tom preservado no BPM, andamento
preservado no tom) são gerados em segundo plano com progresso; ao concluir,
troca na posição atual. Erro de geração vira aviso claro e mantém a
alteração imediata — nunca silêncio. Diagnóstico visível em TEMPO/TOM:
BPM de → para com percentual e razão, semitons, quadrados e estado
(aplicado/ajustando/erro), como os parâmetros claros do Audacity.
Teste pesado local: 6 faixas sintéticas de 3 min, play ligado, BPM
120→170 e tom +5: aplicado com qualidade em ~14 s neste ambiente, com a
mudança audível desde o primeiro instante pelo caminho imediato.

## Mais cores e cor por faixa (2026-12-25)

- Sistema: novos temas Roxo, Vermelho, Rosa e Turquesa além de Azul
  (padrão), Laranja, Amarelo e Verde — nomes só pela cor, variáveis CSS
  completas, grade de amostras em 2 colunas no celular e 4 a partir de
  700px, sem corte em pé/deitado.
- Faixa: cor automática variada ao importar; seletor discreto (bolinha)
  na plaquinha abre paleta de 16 cores nomeadas (radiogroup acessível,
  fecha ao escolher, tocar fora, ✕ ou Esc). A cor vale para a plaquinha
  e para a borda superior do canal; MASTER segue a cor do sistema.
  Persistência honesta: localStorage `multimusic-track-colors` por nome
  do arquivo, reaplicada ao reimportar o mesmo nome.
- Conferência visual local: Configurações em retrato 412×915 (8 temas),
  mixer retrato e paisagem 915×412 com 4 faixas de cores variadas
  (canais/master inteiros, fundo em 359/412), paleta aberta e escolha
  Rosa salva para a faixa "voz". Nome da faixa compactado para não
  truncar com o novo botão.
- Selo de versão atualizado: "Versão 2026.12.25 · mais cores".

## Linha da música no mixer e faders mais baixos (2026-12-25)

- Pedido a partir do print marcado: vermelho (cima) = linha da música; verde (baixo) = faders menores.
- Retrato 412×915 medido: linha da música 378px, banco de canais 340px, cap do canal 38×60px e do master 30×52px, transporte inteiro embaixo.
- Paisagem 915×412: linha 86px, canais 191px, caps 34×48px (master 27×42px). Paisagem 800×360: linha 68px, canais 167px, caps 30×44px (master 25×38px). Sem corte do banco/master; escala do mixer só com 0/−10/−40 para não amontoar.
- Seek testado tocando a 75% da linha: posição foi para 00:04 de 00:06, sincronizada com o transporte.
- Estado vazio compacto na área da linha, com importar; canais aparecem embaixo ao importar.
- Selo: “Versão 2026.12.25 · linha da música no mixer”.

## Faders menores (2026.12.25)

Usuário: “o master e os faders ainda estão grandes”. Banco de canais e
caps reduzidos em retrato e paisagem; altura liberada foi para a linha
da música. Antes/depois medidos em foto com 4 faixas: retrato 412×915
banco 340→253px, cap canal 38×60→34×46, master 30×52→27×40, linha
378→465px; paisagem 915×412 banco 191→155px, caps 34×48→30×40,
master 27×42→24×34, linha 86→122px; paisagem 800×360 banco
167→143px, caps 30×44→28×36, master 25×38→22×30, linha 68→92px.
Defeito visto e corrigido na foto: em paisagem o valor do canal ficava
abaixo do banco; blocos secundários compactados (plaquinha 22px, pan
18px sem rótulos, botões 20px) e valor inteiro dentro do banco nos
três viewports. Curso do cap (capHalf) sincronizado no JS; BPM intacto.

## Faders bem menores (2026.12.25)

Usuário: “Tem como diminuir mais?”. Nova redução visível do banco de
canais e dos caps, com a altura liberada para a linha da música.
Antes/depois medidos em foto com 4 faixas: retrato 412×915 banco
253→199px, cap canal 34×46→30×38, master 27×40→24×33, linha
465→519px; paisagem 915×412 banco 155→130px, caps 30×40→26×32,
master 24×34→21×27, linha 122→147px; paisagem 800×360 banco
143→123px, caps 28×36→25×30, master 22×30→20×26, linha 92→112px;
iPad deitado linha 190→230px, caps 40×56→36×48, master 32×48→29×41.
Blocos secundários compactados (plaquinha/pan/botões menores, L/R
oculto no retrato) e defeito corrigido na foto: valor do canal
cortava 1–4px em paisagem; após compactar, valor inteiro dentro do
banco nos três viewports (fundos 829/838, 355/359 e 303/307px).
Curso do cap (capHalf) sincronizado no JS; fader de BPM intacto.
Selo: “Versão 2026.12.25 · faders bem menores”.

## Plano de repetições por seção e faixa (2026-12-25)

- Pedido: repetições até 10x, vinculadas à área definida (ponte, verso,
  refrão etc.), faixas definidas por passagem (1ª teclado/bateria/
  baixo/violão, 2ª violão+teclado, 3ª só teclado) e fim definido
  (continuar a música ou acabar nas repetições).
- Implementado na aba LINHA DO TEMPO (cartão PLANO DE REPETIÇÕES):
  área por seção (início até próxima seção/fim) ou A/B manual; 1x–10x
  ou infinito com ciclo de configurações; chips nome+cor por passagem
  com TODAS/COPIAR ANTERIOR; fim continuar/parar; indicador
  “Repetição N de M · faixas” na linha da música, transporte e cartão.
- Motor: ganho do plano por faixa (camada sobre mute/solo/volume),
  agendado nos limites das passagens com rampa de ±20ms e lookahead
  (funciona no infinito); fora da área o ganho volta a 1.
- Persistência em `multimusic-repeat-plan` (área nome/tempos,
  quantidade, fim, faixas por nome de arquivo); religa a seção pelo
  nome quando os marcadores voltam; renomear mantém vínculo pelo id;
  excluir a seção vinculada avisa e volta ao A/B manual nos tempos
  dela. Novo projeto mantém o plano salvo para reaplicar ao reimportar.
- Lógica pura em `src/lib/repeatPlan.ts` + testes (limites 1–10,
  região da seção, faixas por passagem, linha do tempo das passagens,
  ciclo do infinito, persistência sanitizada).
- Exercitado no navegador local (412×915 e 915×412) com
  teclado/bateria/baixo/violao sintéticos de 6s, área 00:00–00:02, 3x:
  1ª passagem medidores das 4 faixas >0; 2ª só teclado+violao;
  3ª só teclado; fim PARAR parou em 00:02 com aviso; fim CONTINUAR
  seguiu depois do B com as 4 faixas de volta e tocou até o fim.
  Vínculo de seção conferido: VERSO 00:00–00:03 até o REFRÃO.
- Defeitos reais achados e corrigidos no teste: (1) `source.stop()`
  antes de `source.start()` lançava InvalidStateError e quebrava o
  play com repetições finitas; (2) Novo projeto apagava o plano salvo,
  impedindo reaplicar ao reimportar.

## Modo ao vivo / setlist (2026-12-25)

- Pedido: “usarmos no ao vivo, quando acabar uma música já entra na
  outra”, cada música com suas faixas separadas igual ao projeto.
- Item próprio “Modo ao vivo” no menu principal, sem remover nem
  reordenar os itens definidos (Novo projeto, Projetos salvos, Criar
  faixa, Conhecer MultiMusic Pro, Configurações).
- Setlist: adicionar música importando os WAV dela, nome editável,
  nº de faixas/duração/memória estimada, subir/descer, duplicar,
  remover e reimportar. Palco com música atual/próxima, posição
  (N de M), botões grandes VOLTAR/TOCAR-PAUSAR/PRÓXIMA/PARAR,
  transição imediata ou pausa de 2s, abrir a mesa com o mixer
  funcionando e anterior/próxima no transporte da mesa.
- Memória: só a atual decodificada; próxima pré-carregada se
  atual+próxima ≤ ~1,2 GB estimados, senão carrega na troca com aviso;
  anterior liberada. Persistência só da estrutura
  (`multimusic-setlist`: nomes das músicas/arquivos + transição);
  WAV não são salvos e a UI avisa para reimportar ao reabrir.
  Mixer/marcadores por música lembrados na sessão.
- Lógica pura em `src/lib/setlist.ts` + testes (fila, fim da lista,
  reordenar, música carregada após mudança, transição, persistência).
- Exercitado local com 3 músicas sintéticas (3s/3s/2s): avanço
  automático 1→2→3 sem toque, fim da lista com aviso, voltar manual,
  pausa, próxima manual, parar e mesa/mixer da música atual.
  Fotos retrato 412×915 e paisagem 915×412 conferidas sem corte.
- Defeito real achado e corrigido: limpar o input de arquivos antes
  de ler a seleção esvaziava o FileList e adicionar música falhava
  em silêncio.
- Limitações honestas: sem crossfade (transição imediata ou pausa de
  2s); sem pré-carga, a troca espera a decodificação da próxima;
  plano de repetições é um só para a sessão (vale para a música que
  estiver tocando, com a área/seção dela); WAV e ajustes por música
  não persistem entre aberturas do app.
- Selo final: “Versão 2026.12.25 · repetições e modo ao vivo”.

## Biblioteca ao vivo com 6 músicas, sequência e capas (2026.12.25)

- Desenho: lista única — a **Biblioteca de arquivos prontos** já é a
  **Sequência do show** (número da posição, ↑ ↓, ordem persistida e
  respeitada no avanço automático), sem duplicar listas no celular.
- Limite de **6 músicas prontas**: contador “N de 6”, adicionar e
  duplicar desabilitados em 6 com aviso “Biblioteca cheia: máximo de
  6 músicas prontas. Remova uma para adicionar outra.”; guarda também
  no handler de arquivos. Biblioteca antiga com mais de 6: nada é
  apagado, aviso do limite novo e bloqueio até voltar a ≤6
  (lógica pura + testes em `src/lib/setlist.ts`).
- Persistência: `multimusic-setlist` guarda nomes, arquivos, transição
  e capa (URL da busca ou data URL leve da galeria) + marca manual.
  WAV não são salvos; ao reabrir cada música aparece salva pedindo
  reimportar, com estado claro por música.
- **Capa automática** (`src/lib/coverSearch.ts` + testes): busca na
  iTunes Search API pelo nome (artista entra se escrito
  “música – artista”), aplica a 1ª correspondência em segundo plano
  ao adicionar/renomear/reabrir, sem bloquear e sem avisos repetidos;
  sem resultado/internet fica placeholder ♪. **Trocar capa** mostra
  até 6 opções para escolher, **Escolher da galeria** reduz a imagem
  para ≤512px (JPEG, teto de tamanho e teste de espaço; sem caber,
  avisa e mantém a anterior), **Remover capa** e **Usar capa
  automática**. Escolha manual nunca é sobrescrita ao renomear.
  Capa na biblioteca/sequência e no palco (atual grande, próxima
  miniatura; paisagem curta limita a capa do palco a 96px).
- Verificação local: tsc, testes e build sem warnings novos.
  Exercitado no navegador local (412×915 e 915×412): adicionar até
  6 de 6, 7ª bloqueada com aviso, remover e readicionar, renomear
  para “Evidências – Chitãozinho & Xororó” e a capa entrar sozinha,
  nome inventado com placeholder, descer a 1ª e a sequência mudar,
  capa da galeria aplicada e preservada ao renomear, recarregar e
  manter biblioteca/capas com WAV pedindo reimportação. Fotos
  `biblioteca-retrato.png` e `biblioteca-paisagem.png` conferidas.
  Nota: o Chrome deste ambiente não sai para a internet (proxy
  incompatível), então a resposta da API foi interceptada no teste
  com uma resposta real capturada dela; a API real foi conferida por
  fora (200, CORS `*`, capas encontradas). No celular com internet a
  busca é direta; sem internet, placeholder sem quebrar.
- Limitações: a automática pode vir errada (usar Trocar capa/galeria);
  capa da busca precisa de internet para carregar a imagem; galeria
  ocupa espaço local (limitado e avisado). Nada confirmado ainda no
  aparelho do Eduardo.
- Selo anterior: “Versão 2026.12.25 · biblioteca ao vivo com capas automáticas”.

## Varredura de rotação e QA completo (2026-12-25)

Matriz varrida com Chrome/Puppeteer local, fotografando e auditando
corte/sobreposição/rolagem em 16 estados por viewport (introdução,
menu, Configurações, Projetos salvos, Criar faixa, MultiMusic Pro,
Modo ao vivo vazio/com música, trocar capa, mixer vazio/com faixas,
paleta de cor, LINHA DO TEMPO, TEMPO/TOM, PROJETO): celular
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


## Várias repetições programadas (2026-12-25)

Pedido: mais de uma parte de repetição na mesma música (ex.: verso e
depois refrão). Implementado como lista de até 6 blocos no cartão
PLANO DE REPETIÇÕES (recolhíveis, resumo fechado, + ADICIONAR
REPETIÇÃO pegando a próxima seção livre, duplicar, remover), cada
bloco com área por seção/A/B manual, 1x–10x, faixas por passagem e o
fim global (continuar/parar) depois do último bloco. Execução na
ordem da posição na música; sobreposição de áreas bloqueada com
mensagem em pt-BR; infinito só no último bloco (adicionar bloco
depois converte o infinito em quantidade finita, com aviso); bloco já
passado ao dar play vale na próxima vez que a área for alcançada;
começar dentro da área é 1ª passagem parcial. Motor por trechos
programados por faixa (fontes agendadas contíguas, ganho do plano com
rampa de ±20ms por bloco/passagem), camada sobre mute/solo/volume/pan,
RPT e faixas curtas por bloco, clique sincronizado e posição visual
pela programação, Modo ao vivo avançando só após a programação
inteira. Plano antigo de um bloco migra sozinho; seção
excluída/renomeada tratada por bloco; trocar de música no ao vivo
solta os vínculos sem desvincular para A/B.

Verificação: tsc ✅, testes 75/75 (8 novos: ordem, programação
verso→refrão continuar/parar, bloco passado/parcial, sobreposição,
infinito só no último + ciclo, limite de 6, migração), build sem
warnings. Exercitado no Chrome local com teclado/bateria/baixo/violao
sintéticos de 6s, marcadores VERSO 0s/REFRÃO 3s/FINAL 5s: migração do
plano antigo conferida no resumo e no localStorage; + ADICIONAR pegou
o REFRÃO; refrão ajustado para 3x com chips (2ª violão+teclado, 3ª só
teclado); play mostrou no indicador Bloco 1 VERSO 1/2 (tudo) → 2/2
(só teclado) → Bloco 2 REFRÃO 1/3 (tudo) → 2/3 (teclado, violao) →
3/3 (só teclado) → parou em 00:05 com “Repetições concluídas”. Em
segunda rodada no mixer, medidores confirmaram: verso 2ª só teclado
(88%, demais 0%), entre blocos tudo de volta, refrão 2ª teclado+
violao (bateria/baixo 0%), depois do último bloco tudo de volta
(continuar). Sobreposição A/B 0–4 × 3–5 mostrou o erro em pt-BR.
Fotos `blocos-retrato.png`, `blocos-lista-retrato.png` (412×915) e
`blocos-paisagem.png` (915×412) conferidas sem corte/sobreposição.
Limitações: programação é uma só para a sessão/música tocando (não é
por música da biblioteca); mudar durante o play reinicia da posição
atual; faixas sintéticas curtas — confirmação final no aparelho do
Eduardo com as faixas reais. Selo: “Versão 2026.12.25 · várias
repetições programadas”.

## BPM e tom acoplados no aparelho — causa raiz e correção (2026-12-25)

- **Relato:** ao acionar o BPM o tom mudava junto, e ao acionar o tom a
  velocidade mudava também.
- **Causa raiz:** o híbrido anterior tocava, enquanto os buffers WSOLA
  geravam, o buffer original com `playbackRate = taxa × fator de tom`.
  `playbackRate` por natureza muda velocidade e tom juntos (efeito fita);
  com faixas reais longas/muitas no celular, esse estágio durava o tempo
  todo que ele ouvia — ou seja, na prática o efeito era o acoplado. O
  buffer de qualidade estava correto, mas chegava tarde demais para ser
  o que ele ouvia.
- **Correção:** o caminho acoplado foi removido por completo
  (`source.playbackRate` sempre 1). Agora são dois estágios, ambos
  desacoplados: (1) prévia rápida (janela 4096, salto 2048, busca de
  similaridade limitada a 128) — só BPM muda a velocidade, só tom muda os
  acordes, desde o primeiro instante em que o efeito entra; (2) qualidade
  WSOLA em segundo plano, trocando na posição atual. Enquanto a prévia
  não fica pronta, o som anterior continua com diagnóstico "AJUSTANDO %";
  play com ajuste pendente aguarda com aviso. Desmarcar um quadrado gera a
  combinação sem aquele efeito, mantendo o outro; desmarcar os dois volta
  ao original na hora. Debounce caiu para 300 ms e a geração cede a thread
  por orçamento de tempo (12 ms), não a cada bloco — milhares de timers a
  menos no celular. Diagnóstico mostra o estado real, sem dizer
  "qualidade" durante o ajuste.
- **Prova medida** (senoide de 220 Hz para frequência por pico espectral +
  cliques a cada 0,5 s para ritmo, 8 s; testes em `timeStretch.test.ts`):
  prévia e qualidade, nos quatro estados — nenhum: 220 Hz, 8,000 s,
  clique 0,500 s; só BPM 120→170: 220 Hz, 5,647 s, clique ~0,36 s; só tom
  +5: 294 Hz (esperado 293,7), 8,000 s, clique ~0,50 s; só tom −5: 165 Hz
  (esperado 164,8), 8,000 s, clique ~0,50 s; os dois: 294 Hz, 5,647 s,
  clique ~0,35 s. Nota: OLA sem busca deslocava o pico espectral
  (204/306/177 Hz) — por isso a prévia mantém busca limitada.
- **Exercício no navegador local** (4 faixas sintéticas nomeadas, play
  ligado, 412×915): marcar só BPM 120→170 (transporte 170 BPM, tom 0),
  desmarcar, marcar só tom +5 (120 BPM · Tom +5), marcar os dois
  (170 BPM · Tom +5), desmarcar só o tom (170 BPM, tom 0), desmarcar o BPM
  (original). Diagnóstico acompanhou ajustando → aplicado desacoplado →
  qualidade em cada troca.
- **Limite honesto:** com muitas faixas longas, a prévia leva alguns
  segundos (o som anterior continua e o diagnóstico mostra o %); a prova
  final é o ouvido no aparelho com as faixas reais.

## BPM sobe o tom e não acelera — causa e correção (2026-12-25)

- **Relato:** “O problema está no som, quando usamos a velocidade ele
  está subindo de tom e não está acelerando” (referência de
  comportamento: Music Speed Changer 14.2.2-pl — velocidade só no
  andamento, tom só na altura, independente e audível na hora).
- **Investigação:** parâmetros App.tsx → timeStretch conferidos sem
  troca/inversão (`durationRatio = 1/rate`, `semitones` separados;
  `playbackRate` das fontes sempre 1, inclusive nos segmentos do
  plano de repetições). O defeito estava no estágio ouvido: a prévia
  rápida WSOLA (4096/2048, busca ±128, correlação de 64 amostras
  contra referência não normalizada) destruía o fundamental dos
  graves em material musical — magnitudes medidas (original 0,400):
  55 Hz → 0,026 (só BPM 120→170), 0,013 (120→85), 0,010 (só tom +5);
  82,4 Hz → 0,010/0,000/0,027; 110 Hz → 0,002 (só BPM 170). Tremulação
  de 21,5 Hz (taxa de quadros) na voz. A senoide de 220 Hz não
  revelava. Agravante de estado: quadrados restaurados marcados da
  sessão anterior podiam manter o tom alterado sem a pessoa perceber.
- **Correção:** prévia removida, estágio único com qualidade; núcleo
  WSOLA janela 2048/salto 512/busca ±512, correlação de 384 amostras
  contra referência normalizada pela soma das janelas, busca fina até
  1 amostra; geração em paralelo por faixa em workers inline (fonte
  montada das próprias funções, com alias para o build minificado;
  fallback para thread principal provado); quadrados sempre
  desmarcados ao abrir (valores preparados persistem); transporte
  sempre mostrando “BPM · Tom N”.
- **Prova:** testes novos de fundamental do grave (55/82,4/110 Hz, só
  BPM 170/85 e só tom +5, magnitude > 0,32) e da fonte do worker;
  medição nos quatro estados mantida. Caminho completo no Chrome
  local com 6 faixas estéreo de 60 s (teclado/baixo/bateria/voz/
  violão/guitarra), play ligado, medindo o buffer que toca: original
  60,00 s, mag@82,4 Hz = 0,28; só BPM 120→170 → 42,35 s, mag@82,4 =
  0,28, rate 1 (aplicado em ~6 s neste ambiente); só tom +5 → 60,00 s,
  mag@110 Hz = 0,28. Com plano de repetições ativo (0–10 s, 3x):
  fontes com buffer de 42,4 s e rate 1. Quadrados salvos marcados não
  voltaram ligados (diagnóstico inicial: ambos desmarcados, Tom 0).
- **Selo:** “Versão 2026.12.25 · BPM e tom independentes de verdade”.
- **Limite honesto:** ajuste de muitas faixas longas leva segundos
  (som anterior continua, % no diagnóstico); nada confirmado ainda no
  aparelho — roteiro: marcar só BPM 120→170 (diagnóstico: quadrado
  tom desmarcado, Tom 0; transporte “170 BPM · Tom 0”; só acelera),
  desmarcar, marcar só tom +12/−12 (transporte “120 BPM · Tom +12”;
  só os acordes mudam).

## Importação de MP3/M4A/OGG/outros + exportação com formato à escolha (2026-12-25)

- **Importação:** WAV, MP3, M4A/AAC, OGG/OGA, FLAC, áudio de MP4/MOV
  (e WEBM/OPUS/AIFF/CAF) tentados em todos os seletores (mixer e
  biblioteca do ao vivo, adicionar/reimportar), com `accept` amplo
  (`audio/*` + extensões) e validação por decodificação real
  (`decodeAudioData`): extensão não aceita, arquivo vazio e arquivo
  que o aparelho não decodifica são recusados com motivo em pt-BR no
  relatório, sem travar os demais. Nome da faixa sem extensão;
  persistência por nome (cores/plano/biblioteca) vale para as novas
  extensões. Textos “WAV” viraram “áudio” com a lista de formatos e
  os avisos honestos (qualidade do comprimido = a do original;
  memória decodificada igual à de um WAV da mesma duração).
- **Exportação (aba PROJETO, cartão EXPORTAR / SALVAR NO APARELHO):**
  mixagem renderizada offline como a pessoa ouve (volume/pan/
  mute/solo/master, BPM/tom aplicados, plano de repetições finito;
  infinito pede troca para finito com aviso) ou faixas separadas
  (um arquivo por faixa), nome editável (padrão: nome do projeto),
  duração e tamanho estimados, progresso e download para
  Downloads/arquivos. **WAV sempre** (PCM 16 bits codificado pelo
  app, `src/lib/exportAudio.ts`); **MP3/M4A/OGG/WEBM só quando o
  MediaRecorder do aparelho declara o mimeType** — o resto aparece
  desabilitado “(indisponível)”, sem fingir formato pela extensão.
  Comprimido é gravado em tempo real a ~192 kbps (leva o tempo da
  música; aviso para manter a tela aberta).
- **Prova local:** arquivos reais gerados com ffmpeg (MP3, M4A/AAC,
  OGG/Vorbis, FLAC, MP4 com AAC) importados misturados no Chrome
  local: 5 faixas entraram (teclado/bateria/baixo/violão/voz),
  tocaram, e `quebrado.mp3`/`letra.txt` foram recusados com os
  motivos certos; biblioteca do ao vivo aceitou música em MP3+OGG.
  Exportação no Chrome local: formatos liberados WAV/M4A/WEBM,
  MP3 e OGG desabilitados com motivo; “Meu projeto.wav” baixado
  (1.058.444 bytes, 6,000 s, decodifica de volta) e
  “Meu projeto.m4a” (147.341 bytes, ~5,96 s, container
  mov/mp4/m4a, decodifica de volta). Fotos:
  `formatos-mixer-retrato.png`, `exportar-projeto-retrato.png`,
  `exportar-projeto-paisagem.png` em `~/workspace/qa-shots/`.
- **Testes:** novos `audioFormats.test.ts` (aceitação/extensões/
  mensagens) e `exportAudio.test.ts` (cabeçalho WAV, clipping,
  suporte por aparelho, nome/tamanho). Suíte completa verde sem
  regressão de BPM/tom.
- **Selo:** “Versão 2026.12.25 · importar e exportar MP3 e outros
  formatos”.
- **Limites honestos:** suporte real a cada formato varia por
  aparelho/navegador (ex.: neste Chrome, importar OGG funciona mas
  gerar OGG/MP3 não; gerar M4A/WEBM funciona). Nada confirmado ainda
  no celular/iPad dele — roteiro: importar um MP3 real no mixer e na
  biblioteca; exportar a mixagem em WAV e no comprimido liberado no
  aparelho e abrir o arquivo baixado.

## Mudanças de BPM/tom mais rápidas

- **Pedido:** usuário confirmou BPM/tom independentes no aparelho e
  pediu carregamento mais rápido das mudanças.
- **Otimizações:** janela inicial de 15 s musicais à frente da
  posição (música >45 s, sem plano de repetições) com restante em
  trechos de 30 s em segundo plano e diagnóstico "MUDANÇA APLICADA —
  completando o restante %"; cache de ajustes já calculados (teto
  ~256 MB); núcleo WSOLA com correlação subamostrada nos estágios
  grossos e laços sem sanitize por amostra; pool de workers
  persistente até 8 (também p/ 1 faixa); debounce 150 ms;
  cancelamento encerrando workers. Exportar exige ajuste completo;
  buscar além do trecho pronto aguarda.
- **Antes → depois (este ambiente):** núcleo sequencial 6×60 s só
  BPM 3,40→2,19 s, só tom 4,07→2,33 s; 12×180 s só BPM 16,5→9,1 s,
  só tom 24,9→14,0 s. Navegador 412×915, 6 faixas estéreo de 60 s,
  play ligado (`qa-shots/mudancas-rapidas.mjs`): entrada da mudança
  ~6 s (só ao concluir) → 2,18 s (só BPM) / 2,27 s (só tom);
  conclusão 6,30 s / 7,57 s; retorno pelo cache 0,10 s. Foto:
  `mudancas-rapidas.png`.
- **Regressão:** fundamental do grave e quatro estados verdes;
  suíte completa 102/102, tsc e build sem warnings novos.
- **Selo:** "Versão 2026.12.25 · mudanças mais rápidas".
- **Limites honestos:** tempos no celular variam; com plano de
  repetições ativo a geração é completa antes de entrar (sem janela)
  para nunca repetir trecho vazio. Confirmação final no aparelho.

## BPM e tom em tempo real (AudioWorklet)

- **Pedido:** após a aceleração anterior, usuário: "Ainda está muito
  lento o carregamento" no aparelho. Estratégia trocada para
  processamento em tempo real, como o Music Speed Changer.
- **Arquitetura:** motor WSOLA em fluxo por faixa
  (`src/lib/realtimeStretch.ts`, lógica pura + casca AudioWorklet via
  Blob, sem dependência). Posição musical avança `rate` (só BPM);
  leitura do grão avança `2^(semitons/12)` (só tom). Trechos do plano
  de repetições (saltos, infinito, fim parar/continuar) são os mesmos
  do caminho offline; ganhos por passagem, mute/solo/volume/pan,
  clique e posição acompanham a taxa, reancorando o relógio musical
  a cada mudança. Parâmetros aplicam num quadro comum a todas as
  faixas (~40 ms) sem reiniciar; desmarcar os dois entra em bypass
  fiel. Pré-carga de módulo+dados durante o play direto. Exportação
  gera offline sob demanda (conferido: 2×60 s a 170 BPM exportou WAV
  de 42,35 s).
- **Qualidade medida** (`realtimeStretch.test.ts`, render em blocos de
  128 como o worklet): só BPM 120→170 freq 220,0 Hz, duração 5,645 s,
  clique 0,355 s; só tom +5 freq 294,0 Hz, duração 8,002 s, clique
  0,500 s; só tom −5 freq 165,0 Hz; combinados idem. Fundamental de
  55/82,4/110 Hz preservado (magnitude >0,30) só BPM 170/85 e só tom
  +5. Mudança de tom/BPM no meio da renderização reflete na janela de
  100 ms seguinte. Bypass é cópia fiel; trechos repetem; infinito não
  termina; estéreo separado.
- **Latência/CPU:** navegador 412×915, 6 faixas estéreo de 60 s, play
  ligado (`qa-shots/tempo-real.mjs`, foto `tempo-real.png`): marcar
  BPM, +5, marcar tom, desmarcar cada um — diagnóstico "TEMPO REAL
  ATIVO" imediato em todos (clique→diagnóstico ~0,2 s incluindo o
  toque automatizado; aplicação do som agendada a +40 ms). Sem
  reinício da reprodução ao mexer nos controles (defeito achado na
  foto e corrigido: chave de repetições separada de BPM/tom/clique).
  CPU do motor (Node, material musical estéreo, 175 BPM + tom +5,
  10 s de áudio): 6 faixas 11,7%, 12 faixas 23,2%, 18 faixas 34,8%
  de um núcleo.
- **Fallback:** sem AudioWorklet ou >~800 MB decodificados (cópia dos
  dados por faixa no worklet), cálculo prévio anterior com motivo no
  diagnóstico; erro do worklet também cai para o cálculo prévio.
- **Regressão:** suíte completa 123/123, tsc e build sem warnings
  novos (JS `main.a0015451.js`).
- **Selo:** "Versão 2026.12.25 · BPM e tom em tempo real".
- **Limites honestos:** artefatos leves possíveis em mudanças
  extremas (WSOLA); primeira marcação sem pré-carga (play já com
  ajuste) paga módulo+cópia dos dados uma vez; CPU/memória no
  celular dele ainda não confirmadas — roteiro: tocar as faixas
  reais, marcar só BPM e subir bem (mudança deve entrar na hora, com
  "TEMPO REAL ATIVO" no diagnóstico), arrastar o fader, marcar só o
  tom +12/−12, desmarcar cada quadrado.

## Compasso e clique em Criar faixa (2026-12-25)

- **Pedido:** a partir do print da aba TEMPO/TOM, mover o cartão
  "COMPASSO E CLIQUE" para usar só na área de Criar faixa.
- **Mudança:** cartão COMPASSO E CLIQUE (BPM original, compasso
  1/4–16/4, subdivisão, primeiro tempo, clique junto com as faixas
  e volume) e cartão METRÔNOMO saíram da aba TEMPO/TOM e foram para
  **Criar faixa** (menu principal), acima do aviso honesto de
  gravação em desenvolvimento. A aba TEMPO/TOM ficou só com
  diagnóstico, BPM e tom em tempo real, mais uma linha discreta
  indicando onde compasso e clique foram parar e os valores atuais.
- **Metrônomo de verdade em Criar faixa:** toca no BPM original e no
  compasso configurados ali, com contagem visual (tempo/compasso);
  trocar BPM/compasso/subdivisão com ele tocando reinicia no novo
  valor. Ao entrar na mesa ou voltar ao menu, o metrônomo para
  (sem ficar tocando sem botão de parar na tela).
- **Nada quebrou:** configurações são as mesmas do projeto e
  persistem (`multimusic-tempo`); clique sincronizado no mixer,
  transporte com compasso, plano de repetições e Modo ao vivo
  inalterados.
- **Prova** (`qa-shots/compasso-criar.mjs`, fotos
  `criar-compasso-retrato.png`, `criar-metronomo-retrato.png`,
  `criar-compasso-paisagem.png`, `tempo-sem-compasso-retrato.png`,
  `tempo-sem-compasso-paisagem.png`): Criar faixa com os cartões em
  412×915 e 915×412 (lado a lado em paisagem); trocar para 5/4 em
  Criar faixa e o transporte refletiu "120 BPM · Tom 0 · 5/4";
  metrônomo contando "Compasso 2 · 120 BPM em 5/4"; TEMPO/TOM sem
  cartão de compasso nem metrônomo, com a indicação discreta;
  persistência conferida (beatsPerBar 5 salvo).
- **Regressão:** tsc limpo, suíte completa 123/123, build sem
  warnings novos (JS `main.5ad03e62.js`, CSS `main.6c96609c.css`).
- **Selo:** "Versão 2026.12.25 · compasso e clique em Criar faixa".

## Importação mais rápida (2026-12-25)

- **Pergunta:** "conseguimos acelerar o processo de importar as faixas?"
- **Onde o tempo ia** (Chrome local, faixas estéreo sintéticas de
  3 min geradas com ffmpeg, `qa-shots/importbench/`): decode domina
  (12 WAV: leitura ~1,3 s somados, decode ~3,6 s, picos ~0,07 s;
  12 MP3: leitura ~0,5 s, decode ~6,3 s, picos ~0,08 s). Picos já eram
  leves (passo amostral). O app decodificava uma faixa por vez, com
  cópia do ArrayBuffer (`data.slice(0)`) e só mostrava a mesa no fim:
  primeira faixa utilizável = tempo total.
- **Otimizações:** primeira faixa sozinha (aparece rápido), restante
  em paralelo com limite 2–3 (`src/lib/importTracks.ts`, testes em
  `importTracks.test.ts`), cada faixa entra na mesa ao ficar pronta
  na ordem de seleção, progresso real por faixa, sem cópia do buffer
  bruto, geração de ajuste pausada durante a importação progressiva
  (não competir CPU com o decode). Mesmo pool na biblioteca do ao
  vivo (medir/adicionar, carregar música, pré-carga da próxima).
- **Antes → depois no app** (primeira faixa / metade / total):
  12 WAV 4,70/4,70/4,70 s → 0,49/2,73/4,49 s;
  12 MP3 7,08/7,08/7,08 s → 0,74/3,48/5,86 s;
  18 WAV 19,19/19,19/19,19 s → 0,36/2,71/9,92 s.
  MP3 importa mais devagar que WAV da mesma duração (decode do codec
  custa mais que ler o WAV maior); depois de decodificado, a memória
  é a mesma. Paralelo acima de 3 não ajudou nas medições e só aumenta
  memória em voo, por isso o teto.
- **Prova:** foto `importbench/importando-progresso.png` (1 de 7, faixa
  já na mesa); ordem preservada faixa01–06; `quebrado.mp3` recusado
  com motivo; play + BPM 120→170 em tempo real imediato após importar
  (diagnóstico "TEMPO REAL ATIVO · 170 BPM · Tom 0"); biblioteca ao
  vivo aceitou música de 6 MP3 de 3 min em 2,9 s (medição paralela).
- **Regressão:** tsc limpo, suíte completa 127/127, build sem warnings
  novos. Selo: "Versão 2026.12.25 · importação mais rápida".
- **Limites honestos:** tempos variam com aparelho e arquivos reais;
  18 faixas longas continuam pesando ~1,1 GB decodificadas (aviso de
  memória mantido). Roteiro para ele: importar as faixas reais de uma
  vez e ver a primeira já na mesa em menos de 1 s, mexendo nela
  enquanto o restante entra; conferir o selo nas Configurações.

## Importação ainda mais rápida (2026-12-25)

- **Pedido:** "Tem como ser um pouco mais rápido?" (depois da
  importação progressiva/paralela).
- **Baseline medido** (Chrome local 412×915, faixas estéreo de 3 min,
  `qa-shots/importbench2/bench.mjs`): mesa só com todas as faixas e
  play bloqueado durante a importação — mesa/primeira tocável/todas
  prontas: 12 WAV 3,93/3,93/3,93 s; 12 MP3 6,57/6,57/6,57 s;
  18 WAV 13,48/13,48/13,48 s.
- **Paralelismo medido** (decode cru, 4 núcleos neste ambiente):
  12 WAV total conc. 1/2/3/4/6 = 6,5/5,3/5,1/5,3/5,4 s; 12 MP3
  conc. 2/3/4/6 = 6,9/5,9/5,6/5,7 s; 18 WAV conc. 3/4/6 =
  8,0/7,9/8,6 s. Primeira faixa é mais rápida com menos paralelo.
  Limite novo: 4 (≥8 núcleos), 3 (≥4), teto 3 para arquivos >20 MB
  e 2 para >40 MB (`importTracks.ts` + testes atualizados).
- **Mudanças:** canais placeholder instantâneos "⏳ carregando…"
  (nome/cor/fader, edição durante o carregamento é preservada);
  play liberado com a primeira faixa pronta e durante a importação;
  importar não para mais a reprodução; faixas prontas durante o play
  entram em lotes (a cada 4 e ao fim; com plano de repetições ativo
  entram no próximo play, para não bagunçar as passagens); botão
  "Cancelar importação"; cache de decode da sessão por
  nome+tamanho+data (teto ~512 MB, descarte dos antigos) valendo
  também para a biblioteca ao vivo; exportar/detectar seções pedem
  aguardar o carregamento; faixa removida carregando não volta.
- **Depois** (mesa/primeira tocável/todas prontas, sem play durante):
  12 WAV 0,08/0,76/4,45 s; 12 MP3 0,05/0,81/6,66 s;
  18 WAV 0,05/0,41/6,48 s. Com play durante a importação o play
  entrou em 0,79–0,84 s (WAV) e a reprodução foi vista ativa nos
  três cenários; o total até todas prontas sobe um pouco porque o
  decode divide CPU com a reprodução (honesto: tocar cedo custa um
  pouco do total). CPU compartilhada deste ambiente oscila os totais
  entre rodadas; mesa e primeira tocável foram consistentes <1 s.
- **Prova:** fotos `importbench2/carregando-final2-18WAV.png` (mesa
  montada com canais carregando) e `final-final2-*.png`; play durante
  a importação exercitado nos três cenários (`playingSeen: true`).
- **Regressão:** tsc limpo, suíte 127/127, build sem warnings novos
  (JS `main.b99b5456.js`). Selo: "Versão 2026.12.25 · importação
  ainda mais rápida".
- **Limites honestos:** o total até todas prontas continua mandado
  pelo decode do navegador — não há decode mais rápido por formato
  além do `decodeAudioData`; MP3 segue mais lento que WAV. Nada
  confirmado ainda no aparelho dele. Roteiro: importar as faixas
  reais e ver a mesa montada na hora, dar play assim que a primeira
  ficar pronta e ouvir as outras entrarem; testar cancelar uma
  importação grande; conferir o selo nas Configurações.

## WAV grandes bem mais rápidos (2026-12-25)

- **Pedido:** usuário confirmou que são WAV grandes, várias faixas, e
  que no celular ainda demorava bastante mesmo após a importação
  progressiva/paralela.
- **Diagnóstico provado:** `decodeAudioData` em WAV grande reamostra
  para a taxa do contexto e copia internamente. Baseline (Chrome
  local 412×915, `qa-shots/wav-grandes/bench.mjs`, WAV estéreo de
  4 min a 48 kHz/24 bits, ~69 MB cada): 12 faixas mesa/primeira
  tocável/todas prontas = 0,12/1,65/13,5 s; 18 faixas =
  0,06/1,62/27,2 s.
- **Mudança:** leitor WAV próprio (`src/lib/wavParser.ts`): RIFF/RIFX/
  RF64, fmt/data em qualquer ordem alcançável, PCM 8/16/24/32 e
  float 32/64, mono/estéreo/multicanal (até 32), WAVE_FORMAT_
  EXTENSIBLE, 8–96 kHz. Conversão em pool de workers (até 4) lendo o
  File em fatias de ~16 MB e transferindo os canais Float32 — nunca
  guarda o bruto inteiro; sem worker, mesmo parser na thread
  principal em fatias. Faixa na taxa nativa: `AudioBuffer` nasce a
  48 kHz, fontes reamostram na reprodução e o motor em tempo real
  ganhou razão taxa-da-faixa/taxa-do-contexto (quatro estados
  medidos a 48→44,1 kHz em `realtimeStretch.test.ts`). Paralelismo
  de importação um nível maior para WAV pelo parser rápido
  (`importTracks.ts`). Fallback para `decodeAudioData`: codec fora
  da cobertura, taxa >96 kHz, arquivo renomeado/não-WAV. WAV válido
  truncado/sem áudio: recusa com motivo específico no painel, sem
  salvamento silencioso. Outros formatos inalterados.
- **Depois** (duas rodadas): 12 faixas 0,08/0,72–0,89/7,0–7,3 s;
  18 faixas 0,05/0,60–0,64/6,7–7,7 s — total ~2× (12) a ~3,7× (18)
  mais rápido, primeira tocável ~2,4×. Memória decodificada igual
  (~92 MB/faixa; 18 ≈ 1,66 GB, aviso mantido); transitório do bruto
  caiu de arquivo inteiro para fatias de 16 MB por worker.
- **Fidelidade:** testes do parser (16/24/32/8 bits, float 32/64,
  mono/estéreo/4 canais, extensible, chunk ímpar, truncado,
  unsupported, need-more) e erro máximo ≤1 passo de quantização em
  24 bits com amostras pseudoaleatórias. No navegador: 2 WAV grandes
  + 1 truncado — truncado recusado com o motivo, duração 04:00
  correta, play e BPM 120→170 + tom +5 em tempo real com
  diagnóstico "TEMPO REAL ATIVO · 170 BPM · Tom +5" a 48 kHz.
- **Regressão:** tsc limpo, suíte completa 141/141, build sem
  warnings novos (JS `main.749cf26f.js`). Selo: "Versão 2026.12.25 ·
  WAV grandes bem mais rápidos".
- **Limites honestos:** tempos variam com aparelho/arquivos; acima de
  96 kHz ou codec exótico volta ao decode lento; 18 faixas grandes
  seguem pesando ~1,66 GB decodificadas e o tempo real pode cair
  para o cálculo prévio pelo teto de memória já existente. Nada
  confirmado ainda no aparelho dele. Roteiro: importar os WAV reais
  de uma vez, ver a primeira tocável em menos de 1 s e todas prontas
  bem antes; conferir o selo nas Configurações.

## Digitar o BPM (2026-12-25)

- **Pedido:** além da barra/fader, a pessoa poder escrever o tempo
  que quiser no BPM.
- **Mudança:** campo numérico grande do BPM alvo na aba TEMPO/TOM
  (`inputMode="decimal"`, botão APLICAR, Enter/blur confirma, Esc
  cancela), aceitando inteiro e decimal com vírgula ou ponto
  (`parseBpmInput`/`formatBpm` em `src/lib/tempo.ts`); `clampBpm`
  passou a preservar decimal (duas casas) na faixa 30–300, tap tempo
  continua inteiro. Fora da faixa: ajusta ao limite com aviso em
  pt-BR; texto inválido: volta ao valor anterior com aviso. Campo,
  fader, botões ±1/±5, ÷2/×2, tap e voltar ao original sincronizados
  nos dois sentidos; quadrado marcado = valor digitado entra em
  tempo real, desmarcado = só prepara. BPM original em Criar faixa
  já era campo; só ganhou teclado decimal, sem duplicar.
- **Prova no navegador** (`qa-shots/digitar-bpm.mjs`, 412×915 e
  915×412, fotos `digitar-bpm-retrato.png`/`digitar-bpm-paisagem.png`
  conferidas sem corte): digitar 128 (Enter) → campo/fader 128;
  128,5 (blur) → 128,5/128.5; 500 (Aplicar) → 300 com aviso de
  limite; "abc" → volta a 300 com aviso de inválido; seta no fader e
  botão −5 atualizam o campo; quadrado marcado + digitar 150 →
  diagnóstico "TEMPO REAL ATIVO · valendo 150 BPM". Testes novos de
  parse/clamp/formato em `tempo.test.ts`.
- **Regressão:** tsc limpo, suíte completa verde, build sem warnings
  novos. Selo: "Versão 2026.12.25 · digitar o BPM".
- **Limites honestos:** nada confirmado ainda no aparelho dele;
  roteiro: digitar 128, depois 128,5, confirmar e ver o fader
  acompanhar; arrastar o fader e ver o número acompanhar; com o
  quadrado marcado, digitar outro valor e ouvir entrar na hora.

## Linha da música editável com voz guia (2026-12-26)

- **Renomeação:** aba LINHA DO TEMPO → LINHA DA MÚSICA (aba, título,
  mensagem de exportação, acessibilidade); busca no código sem ocorrência
  visível do nome antigo (restam comentários internos sobre a linha de
  passagens do plano). Fonte da aba ajustada por vw para caber inteira no
  retrato (412×915 e 915×412 conferidos, sem corte nem apertar as outras).
- **Voz guia ao selecionar:** interruptor VOZ GUIA começa DESLIGADO (sem
  surpresa sonora), lembrado no aparelho, exemplo falado ao ligar. Fala o
  nome como escrito ao tocar na parte (botão ▶ do marcador, botão 🔊,
  seek na linha rápida do mixer e na linha da música). Sem
  speechSynthesis: aviso honesto em pt-BR, nada quebra.
- **Faixa VOZ GUIA:** canal no mixer (volume/mute/solo/cor; solo cala as
  faixas, mute/solo de faixa calam a voz) e pista na edição com blocos de
  anúncio por parte: movimentar arrastando, editar texto, duplicar,
  apagar/restaurar. "Anunciar durante a música" (opção separada,
  desligada) fala ao cruzar o bloco; voltar a posição rearma os anúncios
  à frente, como faixa guia tocando de novo na passagem de repetição.
  Edições dos anúncios valem na sessão.
- **3 vozes:** FEMININA/MASCULINA escolhem entre as vozes pt do aparelho
  por nome conhecido (Maria/Francisca/Luciana… × Daniel/Felipe/Ricardo…);
  sem nome reconhecido usa vozes diferentes da lista; com uma voz só,
  aviso na tela de que podem soar iguais. MINHA VOZ grava por anúncio pelo
  microfone (permissão só ao gravar, erro em pt-BR), com ouvir/regravar/
  apagar; gravações guardadas no aparelho via IndexedDB por nome da parte
  (sem IndexedDB, valem na sessão com aviso). Anúncio sem gravação cai
  para a voz do aparelho com aviso. Exportação: voz gravada entra na
  mixagem; voz sintetizada não entra, avisado no cartão de exportar.
  Pro futuro (pago): mais vozes e importar voz, só apresentados como
  "em breve no Pro" na tela do Pro e junto do seletor, sem implementação
  fingida nem trava no grátis.
- **Edição das faixas:** bloco por faixa na pista; movimentar (offset com
  silêncio antes), cortar bordas (trim sem apagar, expandir de volta,
  mínimo 0,5 s), duplicar com o mesmo corte (respeita o máximo de 18),
  voltar ao original e desfazer (até 20 passos). Mapeamento linha→arquivo
  nos dois motores (buffer e tempo real), plano de repetições, forma de
  onda geral, duração total e exportação. Editar tocando reinicia da
  mesma posição. Edição lembrada no aparelho pelo nome do arquivo e por
  música do modo ao vivo na sessão. Teclado: setas movimentam, Shift corta
  início, Alt corta fim.
- **Prova:** testes novos `clipEdit.test.ts`/`voiceGuide.test.ts` (offset/
  trim/expandir/mínimo, mapeamento de trechos e loop, escolha de voz,
  anúncios editáveis); navegador (`qa-shots/voz-guia2.mjs`, fala
  espionada, microfone falso): aba renomeada sem texto antigo, exemplos
  feminina=Maria/masculina=Daniel, gravar→guardar→ouvir sem sintetizar,
  movimentar +10 s, cortar fim, duplicar 2→3 blocos, desfazer 3→2,
  anúncio PONTE durante o play, edição lembrada ao reimportar; aviso de
  voz única provado em `qa-shots/uma-voz.mjs`. Fotos:
  `linha-musica-editavel-retrato.png`, `linha-musica-editavel-paisagem.png`,
  `voz-guia-canal-retrato.png`, `voz-guia-seletor-retrato.png`.
- **Limites honestos:** voz feminina/masculina depende das vozes do
  aparelho dele; gravação depende de permissão de microfone; nada
  confirmado ainda no aparelho. Selo: "Versão 2026.12.26 · linha da
  música editável com voz guia".

## Voz guia sem mudar o tom (2026-12-26)

- Regra explícita em `src/lib/voiceGuide.ts`
  (`GUIDE_VOICE_NATURAL`/`guideVoiceTransform`/
  `guideAnnouncementStartSeconds`): semitons 0, razão de duração 1,
  playbackRate 1, detune 0, pitch/rate da fala 1 — ignorando tom e BPM
  valendo para as outras faixas. Aplicada na fala sintetizada, na
  gravação tocando ao vivo e na fonte da exportação (só a posição do
  anúncio acompanha o BPM: `ann.time / rate`). Linha na tela junto da
  voz guia e texto da exportação atualizados.
- **Prova com números** (`voiceGuide.test.ts`, senoide de 220 Hz):
  com tom +12 e −12, a saída da voz guia é amostra por amostra igual ao
  original (220 Hz, mesma duração), enquanto a faixa comum vai a
  ~440 Hz (+12) e ~110 Hz (−12); com BPM dobrado, a duração da fala não
  muda e o anúncio de 30 s musicais entra aos 15 s de relógio (60 s com
  metade do andamento). Suíte 160/160, tsc e build verdes
  (JS `main.8a292402.js`). Selo: "Versão 2026.12.26 · voz guia sem
  mudar o tom". Nada confirmado ainda no aparelho dele.

## Play sem precisar de repetição (2026-12-26)

- **Defeito (print do aparelho do Eduardo):** mixer com faixas
  importadas, play recusado com o aviso vermelho "Plano de repetições
  inválido: Bloco 1 (A/B manual): Informe o ponto A (início da
  repetição) em segundos." Causa raiz: `playAudio` retornava sem tocar
  quando `repeatEnabled && repeatValidation.errors.length > 0`; o plano
  ligado persistido com bloco incompleto virava requisito para tocar.
  A exportação tinha o mesmo bloqueio.
- **Correção:** decisão pura `repeatPlanPlayDecision` em
  `src/lib/repeatPlan.ts` — plano só é aplicado se ligado **e** válido;
  ligado e inválido toca/exporta a música normal com aviso "Tocando
  sem repetições. Repetições não aplicadas: <primeiro erro> Corrija no
  Plano de repetições, na aba Linha da música, ou desative o plano."
  A caixa de erros do plano também avisa que o play não trava. Mudar a
  programação durante o play para um estado inválido reinicia normal
  com o mesmo aviso, em vez de manter a programação antiga com erro.
- **Prova:** regressão em `repeatPlan.test.ts` (desligado, válido,
  sem parte selecionada, estado antigo persistido inválido) e roteiro
  `qa-shots/play-sem-repeticao.mjs` no navegador (412×915, 2 faixas):
  antes da correção, 3 de 5 cenários com play bloqueado na posição
  00:00; depois, 7/7 tocando com posição avançando (00:01) — padrão,
  plano antigo sem parte, bloco incompleto B<A, plano válido (Rep 1/2
  no transporte), formato antigo migrado, **exato do print (A/B manual
  sem ponto A nem B)** e só com B. Foto:
  `qa-shots/play-sem-repeticao-print.png`. Suíte 164/164, tsc e build
  verdes (JS `main.c64f4ece.js`). Selo: "Versão 2026.12.26 · play sem
  precisar de repetição". Nada confirmado ainda no aparelho dele.

## Mesa compacta com menu na engrenagem (2026-12-26)

- **Pedido (Eduardo):** mover cor do sistema e tamanho da fonte da
  engrenagem da mesa para as Configurações do menu principal e colocar
  LINHA DA MÚSICA, TEMPO/TOM e PROJETO dentro da engrenagem, cada
  página abrindo separadamente, para ganhar espaço. Ele ainda vai
  mandar uma imagem de referência para ajustes finos.
- **Implementação:** faixa de abas removida; MIXER é a tela principal.
  Engrenagem ao lado de IMPORTAR ÁUDIO abre menu compacto (3 itens com
  descrição, fecha tocando fora/Esc, página atual destacada); cada
  página tem barra fina com ← MIXER e título. Transporte visível em
  todas as páginas (uso ao vivo: play/pause/stop e chip BPM/tom sempre
  à mão; o chip abre TEMPO/TOM). Cor/fonte só nas Configurações do
  menu principal — sem seletor de cor no cabeçalho da mesa. Textos que
  diziam "aba" passaram a dizer "página (engrenagem da mesa)".
- **Ganho medido** (`qa-shots/mesa-compacta-medida.mjs`, 2 faixas,
  antes → depois): retrato 412×915 painel 740→787 px (+47), linha da
  música 519→553 (+34), banco de canais 199→212 (+13); paisagem
  915×412 painel 292→325 px (+33), banco 131→164 (+33), linha da
  música 147→147. iPad 820×1180 e 1180×820 sem estouro horizontal,
  menu inteiro na tela.
- **Prova:** `qa-shots/mesa-compacta.mjs` retrato e paisagem — menu
  com as 3 páginas e sem cor/fonte, cada página abre separada com
  voltar e conteúdo, play continua tocando ao trocar de página e ao
  voltar, menu fecha tocando fora, chip do transporte abre TEMPO/TOM,
  Configurações do menu com cor+fonte e selo novo. Fotos:
  `qa-shots/mesa-compacta-mixer-{retrato,paisagem}.png`,
  `mesa-compacta-menu-{retrato,paisagem,ipad-retrato,ipad-paisagem}.png`
  e uma por página/orientação. Selo: "Versão 2026.12.26 · mesa
  compacta com menu na engrenagem". Nada confirmado ainda no aparelho.

## Mixer no layout novo (imagem do usuário) — 26/12/2026

Selo: “Versão 2026.12.26 · mixer no layout novo”. Cabeçalho numa linha só
(☰, selo “Mixer”, Importar faixas, engrenagem); em cima as faixas
empilhadas, cada uma com sua linha musical editável (movimentar, cortar
nas bordas, duplicar, excluir com confirmação e DESFAZER; faixa 1
principal fixa com selo, não se movimenta); divisória marcada; embaixo
só o mixer (volume com nome embaixo do fader, pan, MUTE, SOLO) e MASTER
fixo à esquerda.

Medidas antes → depois (3 faixas): retrato 412×915 cabeçalho 59→55px,
área superior 553→522px, canais 212→233px; paisagem 915×412 cabeçalho
39→39px, área superior 147→147px, canais 164→152px (divisória de 6px);
iPad retrato 820×1180 cabeçalho 59→55px, canais 285→312px; iPad
paisagem 1180×820 cabeçalho 55→55px, canais 448→433px.

Prova: `qa-shots/mixer-layout-novo.mjs` (retrato/paisagem/iPad, play,
fader, engrenagem, fonte muito grande) e `qa-shots/mixer-pistas.mjs`
(MASTER à esquerda, selo principal, faixa 1 não movimenta, faixa 2
movimenta por teclado e arrasto, cortar fim, duplicar 3→4, excluir
4→3 com confirmação, desfazer, 12 faixas com pistas rolando e mixer
visível) — tudo certo. Fotos em `qa-shots/mixer-pistas-*.png` e
comparação com a imagem do usuário em
`qa-shots/mixer-layout-comparacao.png`. tsc, 164/164 testes e build
verdes (JS `main.6debcc47.js`, CSS `main.1db4b0ce.css`).

## Barra-limite com play e tom detectado — 26/12/2026

Selo: "Versão 2026.12.26 · barra do play com tom detectado". A
divisória entre pistas e canais virou barra-limite com ▶/❚❚, ■,
tempo, chip de BPM (abre Tempo/Tom), anterior/próxima no modo ao vivo
e chip do tom detectado com confiança. Rodapé de transporte removido
só no mixer (continua nas outras páginas). Canais ganharam altura:
retrato 233→253px, paisagem 152→156px, iPad retrato 312→333px
(barra de 60/50/64px substituindo divisória + rodapé).

Detecção (`src/lib/keyDetection.ts`): cromagrama por picos espectrais
(FFT 8192, limiar relativo, supressão de harmônicos 2f–6f, graves com
peso maior), janelas espalhadas pelas faixas musicais (clique/voz guia
fora pelo nome; começo/fim com peso maior), perfis
Krumhansl–Schmuckler maior/menor, limiares de correlação/margem e
guarda contra nota única. Análise em segundo plano em fatias, cache
por faixas/cortes; "Tom detectando…" / "Tom —" honestos; tom
resultante com semitons valendo na barra e na página Tempo/Tom.

Prova: 11 testes novos (`keyDetection.test.ts`) — Dó maior
(C–Am–F–G, faixa única e piano+baixo separados), Lá menor
(Am–Dm–E–Am), Fá# maior (F#–B–C#–F#), Ré maior com 3 faixas;
silêncio, ruído branco e clique sozinho não inventam tom. Navegador
(`qa-shots/barra-limite.mjs`, click+piano+baixo em Dó maior):
retrato/paisagem/iPad com "Tom Dó maior" confiança alta, play/stop na
barra, tempo inteiro sem corte, chip BPM abrindo Tempo/Tom com rodapé
e tom detectado, voltar ao mixer sem rodapé, +2 semitons mostrando
"Tom Dó maior → Ré maior", fonte muito grande sem estouro, MASTER à
esquerda mantido — tudo certo. Fotos `qa-shots/barra-limite-*.png`.
tsc, 175/175 testes e build verdes (JS `main.1a2f47fe.js`, CSS
`main.8d74e048.css`). Nada confirmado ainda no aparelho dele;
precisão em músicas reais (modulação, relativa empatada) é estimativa.

## Faders Ui24 + volume +15 dB + zoom + avisos + pesado + temas — 26/12/2026

Selo: "Versão 2026.12.26 · faders estilo mesa digital".
- Estilo Ui24 (desenho próprio): tira grafite, mostrador ciano de
  dB, pan mini, MUTE/SOLO claros (vermelho/amarelo ativos), LEDs
  24 segmentos, cap prateado 34×36 retrato / 30×30 paisagem /
  38×44 iPad deitado / 40×48 computador, MASTER à esquerda cap
  vermelho menor, canal tocado laranja. Fotos retrato/paisagem/
  iPad/computador 1366×768 e 1920×1080 (`qa-shots/faders-ui24-*.png`,
  comparação em `faders-ui24-comparacao.png`), 8 canais tocando,
  medidores acesos, sem estouro.
- Ganho +15 dB canal/master sem limitador, CLIP no mostrador,
  duplo toque = 0 dB. Prova de exportação (`qa-shots/ganho15.mjs`):
  pico 0,0707 a 0 dB -> 0,3976 a +15 dB, razão 5,625 = 15,0 dB.
- Zoom das pistas (`qa-shots/zoom-pistas.mjs`, `lib/laneZoom`):
  normal sem rolagem; 12× pista de 1776px rolável, pistas de
  156px (1–2 visíveis); arrastar para o lado; cortar no zoom
  1776->1716px; play segue playhead (scrollLeft 488); zoom
  mínimo pistas de 25px; Normal restaura.
- Avisos (`qa-shots/avisos-pesado.mjs`): estado do print (plano
  A/B sem ponto A) — play toca, aviso curto no topo sem cobrir
  canais, plano desativado e salvo, segundo play limpo. Projeto
  pesado vira selo fino dispensável/lembrado por conjunto.
- Arquivos pesados (`lib/downsample`): faixa >160 MB decodificada
  guardada com metade da taxa; 8 estéreo de 8 min ~1,47->0,74 GB.
  Prova: WAV estéreo de 8 min/48 kHz importado em ~1,6 s com
  aviso honesto, play e BPM em tempo real funcionando. Limite:
  ainda não é streaming — projeto gigante continua limitado pela
  RAM; próximo passo seria Int16/streaming em janelas.
- Parte manual (`qa-shots/parte-manual.mjs`, `lib/manualSection`):
  Refrão 1:30–2:00 digitado, sobreposição recusada, Ponte pela
  posição atual, detecção mantendo manuais, excluir, persistência
  ao reimportar.
- Temas Preto/Cinza/Branco (`qa-shots/temas-novos.mjs`): contraste
  medido texto/badge/mostrador > 13:1 nos três, fotos de capa,
  configurações, mixer e paisagem.

## Zoom com dois dedos (2026-12-27)

Selo: "Versão 2026.12.27 · zoom com dois dedos". Pinça nas pistas
com eixo travado pela direção dominante: horizontal = zoom do
tempo ancorado no meio da pinça, vertical = altura das faixas
ancorada. Zoom virou valor contínuo (botões andam entre níveis);
um dedo rola manualmente, toque curto busca posição, pinça
cancela arrasto de bloco/borda desfazendo, `touch-action: none`
impede zoom da página. Dica "pinça p/ zoom" junto dos controles.
- Matemática (`lib/laneZoom` + testes): proporção da pinça com
  limites 1–12×/0,55–3,4×, eixo dominante, âncora horizontal e
  vertical, botões a partir de valor contínuo.
- Navegador (`qa-shots/pinca-zoom.mjs`, pinça simulada com dois
  ponteiros, 8 faixas): retrato 412×915 pinça 80->240px = 3× com
  rolagem ancorada (scrollLeft 178), fechar volta a 1×, pinça
  vertical pistas 48->138px, cortar pós-pinça 370->320px, um dedo
  rola 0->108px; paisagem 915×412 pinça 90->270px = 3× ancorado
  (scrollLeft 677); `visualViewport.scale` sempre 1, sem estouro.
  Fotos `qa-shots/pinca-antes/depois-retrato.png` e
  `pinca-antes/depois-paisagem.png`.
- Limite honesto: gesto simulado no navegador; a sensação no
  aparelho real (celular/tablet do usuário) ainda não foi
  confirmada por ele.
- Digitar o dB (`qa-shots/digitar-db.mjs`, `lib/fader.parseDbInput`
  + testes): retrato -9,7 e +15 no canal, 40 ajusta a 15 com
  aviso de limite, "abc" volta ao anterior com aviso, Esc
  cancela, MASTER -3,5 ao sair do campo e -90 vira -∞; paisagem
  0 no canal e +15 no MASTER, sem estouro. Fotos
  `qa-shots/digitar-db-retrato.png` e `digitar-db-paisagem.png`.

## Canais mais estreitos — 27/12/2026

Selo: "Versão 2026.12.27 · canais mais estreitos". Pedido do
usuário: estreitar a faixa do mixer para melhorar a visualização.
Redução num passo só, estilo Ui24 completo preservado.

Medidas antes -> depois (8 canais importados, MASTER à esquerda;
capacidade = canais que cabem ao lado do MASTER sem rolar):
- Celular retrato 412x915: canal 106 -> 72px, MASTER 88 -> 64px,
  capacidade 2,91 -> 4,61, canais inteiros visíveis 2 -> 4 (o 5º
  aparece pela metade). Fader tocável mantido em 44px de largura,
  MUTE/SOLO 31x28px, mostrador 64x24px, cap 28x36px.
- Celular paisagem 915x412: canal 116 -> 76px, MASTER 96 -> 68px,
  capacidade 6,99 -> 11,04, os 8 canais inteiros sem rolar (antes
  6). A regra de tablet (700-1365px) não alarga mais o celular
  deitado. Mostrador 68x22px, MUTE/SOLO 33x24px, fader 44px.
- iPad retrato 820x1180: canal 116 -> 90px, MASTER 96 -> 78px,
  capacidade 6,10 -> 8,07, os 8 canais inteiros (antes 6).
- iPad paisagem 1180x820: canal 116 -> 94px, MASTER 96 -> 80px,
  capacidade 9,17 -> 11,49.
- Computador 1366x768 e 1920x1080: canal 128 -> 102px, MASTER
  104 -> 88px, capacidade 9,70 -> 12,33 e 14,03 -> 17,76.

Prova (`qa-shots/canais-estreitos.mjs`, fotos
`qa-shots/canais-antes-*.png`, `qa-shots/canais-depois-*.png` e
comparação `qa-shots/canais-estreitos-comparacao.png`): retrato,
paisagem, iPad retrato/paisagem e computador 1366/1920 com 8
canais tocando, medidores acesos, banco inteiro e sem estouro
horizontal. No canal estreito: arrastar o fader 0,0 -> 11,6 dB,
pan mexe, MUTE/SOLO acendem, digitar -9,7 no mostrador funciona.
Fonte muito grande no retrato sem estouro e com o banco inteiro;
nomes longos abreviam com reticências e a cor continua visível.
tsc, 192/192 testes e build verdes (JS `main.1656d851.js`, CSS
`main.854d6382.css`). Nada confirmado ainda no aparelho dele.

## Barra do play mais fina + MASTER estreito/preto — 27/12/2026

Selo: "Versão 2026.12.27 · barra do play mais fina". Pedido do
usuário com print marcado em verde (linha horizontal na barra do
play/stop e vertical no MASTER), mais o cap do MASTER preto em
vez de vermelho. Somente local, sem publicação.

Medidas antes -> depois (8 faixas importadas, tocando):
- Celular retrato 412x915: barra 60 -> 34px (play/stop
  48x46 -> 36x30px; tempo, 120 BPM e "Tom Lá maior" legíveis),
  MASTER 64 -> 50px (mostrador 43x24px, fader 28px de largura,
  cap preto 20x28px, nome MASTER inteiro), pistas
  519 -> 545px (+26px), banco mantido em 253px.
- Celular paisagem 915x412: barra 50 -> 32px (play/stop
  52x40 -> 38x28px), MASTER 68 -> 54px (cap 20x24px), banco
  156 -> 174px (+18px), pistas mantidas em 147px.
- iPad retrato 820x1180: barra 64 -> 38px, MASTER 78 -> 64px,
  pistas 700 -> 726px (+26px).
- iPad paisagem 1180x820: barra 64 -> 38px, MASTER 80 -> 66px,
  banco 439 -> 465px (+26px).
- Computador 1366x768 e 1920x1080: barra 68 -> 40px, MASTER
  88 -> 72px, banco +28px nos dois.

Cap do MASTER: grafite/preto com ranhuras e linha central clara,
mais escuro que os prateados; borda inferior do nome MASTER
também saiu do vermelho para preto. CLIP continua vermelho
(rgb(229,72,77) medido); com CLIP aceso, a unidade "dB" do
mostrador do MASTER some para o número ficar inteiro.

Prova (`qa-shots/barra-fina-master.mjs`, fotos
`qa-shots/barra-fina-antes-*.png`, `barra-fina-depois-*.png` e
comparação `barra-fina-comparacao.png`): retrato, paisagem, iPad
retrato/paisagem e computador 1366/1920 com play funcionando,
BPM/tom visíveis, banco inteiro e sem estouro horizontal; no
retrato, stop zera, play/pausa funciona, chip BPM abre Tempo/Tom,
volta ao mixer e digitar -3,5 no MASTER estreito funciona.
Mesa vazia (estado do print) com barra de 34px e MASTER de 50px;
fonte muito grande sem estouro e barra mantida em 34px.
Limites honestos de toque: play/stop com 30px de altura no
retrato e 28px no celular deitado (abaixo dos 44px ideais, a
pedido de afinar bem a barra); arrasto do fader do MASTER com
28-30px de largura no celular. Nada confirmado ainda no
aparelho dele.

## Tela mais limpa e compacta + paisagem — 27/12/2026

Selo: "Versão 2026.12.27 · tela mais limpa e compacta". Pedidos com
prints do aparelho: tirar a legenda "LINHA DA MÚSICA", zoom só com
−/+, play/stop menores, RPT/duplicar/excluir ao segurar a faixa,
pistas menores e paisagem virada sem corte (uma pista gigante, barra
alta e mixer quase invisível no print dele, zoom de tempo 1,5x).

Medidas antes -> depois (8 faixas importadas):
- Retrato 412x915: cabeçalho das pistas 72 -> 28px, sem legenda nem
  palavras de zoom (↔ −/+ ↕ −/+); pista 51 -> 36px, 8/8 visíveis;
  linha musical 148 -> 288px sem botões fixos; barra 34 -> 28px,
  play/stop 36x30 -> 32x24px; banco 253 -> 401px, fim em 909/915.
- Paisagem 915x412: cabeçalho 38 -> 24px, zoom 38 -> 24px só com
  símbolos; pista 46 -> 26px, visíveis 1 -> 4; barra 32 -> 28px,
  play/stop 38x28 -> 34x24px; banco 174 -> 180px, fim em 409/412.
  Com zoom de tempo 1,5x (estado do print): 4 pistas visíveis,
  barra de 28px e banco inteiro.
- Paisagem 915x360 e 800x360, zoom 1,5x: 3 pistas visíveis, barra
  de 28px, banco de 148px terminando em 357/360, sem corte.
- iPad retrato 820x1180: pista 78 -> 36px, 8/8 visíveis, barra
  38 -> 32px, banco 333 -> 430px. iPad paisagem 1180x820: pista
  46 -> 36px, visíveis 3 -> 8, barra 38 -> 32px, banco 465 -> 352px
  (altura redistribuída para as pistas), fim em 814/820.

Prova (`qa-shots/tela-compacta.mjs`, fotos
`qa-shots/tela-compacta-antes-*.png`, `tela-compacta-depois-*.png`,
menu em `tela-compacta-depois-menu-retrato.png` e comparação em
`tela-compacta-comparacao.png`): segurar a faixa (toque longo
simulado) abre RPT/duplicar/excluir; RPT alterna e fecha, duplicar
8 -> 9 faixas, excluir 9 -> 8; zoom tempo/faixas só com símbolos
funciona e ⟲ restaura; play/stop na barra menor funcionam; fonte
muito grande sem estouro e barra mantida em 28px. Dois defeitos
achados e corrigidos no caminho: soltar o dedo do toque longo
fechava o menu recém-aberto pelo clique no fundo, e o ponteiro
ficava preso fazendo o próximo toque virar falsa pinça.
Limites de toque: play/stop 24px de altura e zoom 24-28px no
celular, abaixo dos 44px ideais, a pedido de compactar. Nada
confirmado ainda no aparelho dele.

## Canais finos + RPT embaixo + opções na barra + busca — 27/12/2026

Selo: "Versão 2026.12.27 · canais finos igual ao Master, com RPT
embaixo". Print dele: MASTER fino e canais largos; depois RPT nos
canais de baixo, fora de cima, opções na barra do play com toque
curto na faixa e defeito de não conseguir mover onde quer ouvir.

Medidas antes -> depois (8 faixas): retrato 412x915 canal 72 ->
54px, MASTER 50px, canais inteiros 4 -> 6; paisagem 915x412 canal
76 -> 56px, MASTER 52px, 8/8; iPad retrato 90 -> 68px (MASTER
62), iPad paisagem 94 -> 72px (66), computador 102 -> 76px (70),
8/8 nos três. Canal fino retrato: mostrador 48x22, MUTE/SOLO
23x26, RPT 48x22, fader 34px de largura, cap 22x34.

Prova (`qa-shots/canais-finos.mjs`, fotos antes/depois e
comparação): fader arrasta até 12,2 dB, pan mexe, MUTE/SOLO
acendem, digitar -9,7 e +15,0 funciona; RPT liga/desliga pelo
canal de baixo; toque curto no nome abre duplicar/excluir dentro
da barra do play (28px, sem RPT, play some) e fechar restaura
play/stop/BPM/tom; toque na forma de onda busca 00:05/00:09
pausado sem abrir opções; arrastar o playhead de ~60% a ~25%
mostra 00:02 durante e depois; play continua da posição; toque
na onda tocando pula para ~80% e segue tocando; arrastar bloco
move a faixa sem opções nem busca; com zoom de tempo o toque na
onda busca ~50%. Zoom só ↔ −/+ ↕ −/+ confirmado no fonte, no
build (sem "pinça p/ zoom") e na foto; "LINHA DA MÚSICA" só
restou como título da página da engrenagem. Defeito achado na
prova: o aviso de posição cobria as pistas e roubava o toque do
playhead — aviso agora não bloqueia toque (só o botão fechar).
tsc, 192/192 testes e build verdes. Limites de toque: MUTE/SOLO
23px de largura no retrato e RPT 22px de altura, abaixo dos 44px
ideais, pelo pedido de canal fino igual ao Master. Nada
confirmado ainda no aparelho dele.

## 2026-12-27 · Mover a faixa de volta + modos Mover/Cortar

Relato do usuário após a entrega dos canais finos: “Agora não consigo mover a faixa”. Reproduzido antes da correção (script `qa-shots/mover-faixa.mjs`, 8 faixas, retrato e paisagem): arrastar pelo meio movia, mas pegando o bloco perto do começo o gesto virava busca (posição 00:02, faixa parada) e segurar ~700 ms antes de arrastar também não movia.

Causas encontradas (três gestos roubando o arrasto):
1. A zona de ±18 px do playhead capturava o toque por cima do bloco — com a posição em 00:00, pegar o bloco pelo começo virava busca.
2. O toque longo de 550 ms nas pistas abria as opções e cancelava o arrasto em curso, resetando o bloco.
3. A área invisível das alças de corte (ajuste de toque do navegador) roubava o arrasto perto das bordas, virando corte; e a captura de ponteiro da área da linha da música prendia um ponteiro fantasma, fazendo o toque seguinte virar uma falsa pinça (opções e busca paravam de responder).

Correção: arrastar o bloco sempre move (exceto faixa 1 principal); playhead arrasta pela alça ▼ visível no topo da pista ou pelo fundo fora do bloco; toque longo só no nome; alças de corte só recebem toque no modo Cortar; ponteiro que solta fora das pistas é esquecido. Novas funções explícitas pedidas pelo usuário: tocar no nome mostra **↔ Mover** e **✂ Cortar** na barra do play (junto de duplicar/excluir/fechar); modo Mover com destaque, arrasto e ajuste fino ◀ ▶ de 0,1 s; modo Cortar com alças de 30 px, ajuste fino de início/fim e expansão de volta sem apagar o áudio; **✓ Concluir** restaura play/busca/opções. Faixa 1: Mover bloqueado com explicação na tela, Cortar funcionando.

Prova (`qa-shots/mover-cortar.mjs`, retrato 412×915 e paisagem 915×412, 8 faixas): mover perto do começo (offset 00:00→00:02, largura 180→180, sem busca), segurar e arrastar, toque na onda busca (→00:07), alça ▼ arrasta onde ouvir (00:07→00:04), opções na barra, modo Mover (arrasto + fino + concluir), modo Cortar (fim 180→132 px, início 151→183 px, expandir 100→124 px, concluir), principal (mover bloqueado com aviso, cortar 288→248 px), arrasto com zoom de tempo e paisagem (mover, opções e cortar 498→428 px) — tudo OK. Fotos em `qa-shots/mover-cortar-*.png`. Selo: “Versão 2026.12.27 · mover e cortar a faixa”. Limitação honesta: nada confirmado ainda no aparelho do usuário; a alça ▼ tem 24×11 px (o toque curto na onda continua buscando, como alternativa).

## 2026-12-27 · Arrastar move e expande (opções não bloqueiam mais)

Relato do usuário: “eu não consigo mover ou expandir a faixa, qualquer clique que eu dou nela já abre as configurações que me impossibilita de fazer isso”. Reproduzido antes da correção (`qa-shots/arrastar-move-expande.mjs`, 8 faixas): 13 falhas — com as opções abertas, arrastar bloco/borda não movia nada (left 103→103, largura 180→180); borda sem modo também não cortava nem expandia; segurar/contextmenu no bloco abria as opções.

Causas: (1) ao abrir as opções, um fundo em tela cheia (`.lane-track-menu-backdrop`, fixed inset 0, z-index 58) cobria as pistas — só a barra do play (z 59) respondia; (2) as alças de corte estavam com `pointer-events: none` fora do modo Cortar, então expandir/cortar pela borda exigia entrar no modo; (3) o `contextmenu` das pistas abria as opções em qualquer ponto da faixa (segurar para arrastar no Android dispara contextmenu); (4) no modo Cortar, arrastar o bloco não movia.

Correção: fundo removido (opções só na barra, fechar no ✕); alças sempre tocáveis (14px visíveis, 30px no modo Cortar como ajuda); arrastar o bloco sempre move, inclusive com opções abertas e no modo Cortar; toque curto só abre opções no nome da faixa; toque na onda busca; contextmenu nas pistas só impede o menu do navegador; faixa 1 principal fixa para mover, cortar/expandir vale; pinça/rolagem intactas.

Prova depois (`qa-shots/arrastar-move-expande.mjs`, retrato 412×915 e paisagem 915×412, 8 faixas) — TUDO OK: toque no bloco busca (→00:07 retrato, →00:06 paisagem) sem abrir opções; arrastar bloco move (left 103→159 retrato, 98→162 paisagem); segurar/contextmenu no bloco não abre opções; toque no nome abre opções sem backdrop; com opções abertas arrastar move (103→151), borda corta (largura 180→148) e expande de volta (148→172); sem modo, borda direita corta (180→132) e expande (132→164); principal não move (103→103), corta (288→248) e expande (248→272); paisagem com opções abertas move (98→154), corta (498→458) e expande (458→486); fechar volta ao play. Fotos em `qa-shots/arrastar-move-expande-*.png`. Regressão `qa-shots/mover-cortar.mjs`: modos Mover/Cortar, busca, alça ▼, principal e zoom OK; 2 checagens antigas de “mover pegando a 16px do começo” agora cortam o início, porque pegar na borda é cortar/expandir pela nova divisão (meio do bloco move). Selo: “Versão 2026.12.27 · arrastar move e expande”. Nada confirmado ainda no aparelho do usuário.

## 2026-12-27 · Esticar, dividir e fade (estilo CapCut)

Pedido do usuário com print/vídeo do CapCut: a faixa “click” curta precisava ir até o final junto com as outras — função de **esticar áudio** sem mudar o tom; depois escolheu **Dividir e Fade junto do Esticar**, tudo na barra ao tocar no nome da faixa.

Implementação: fator `stretch` (25%–400%) e `fadeIn`/`fadeOut` (0–10 s) no `ClipEdit` (`src/lib/clipEdit.ts`, lógica pura testada: `stretchClipEnd/Start/ToLength`, `stretchToProjectEnd`, `splitClipAt`, `fadeGainAt`; cortar/mapear trechos convertem pela razão do fator). Play em tempo real: taxa do motor dividida pelo fator da faixa e elapsed dos trechos na mesma razão (clamp do motor ampliado para 0,125–8); fallback/exportação: buffer calculado com `durationRatio = stretch/rate` e posições escaladas. Fade: nó de ganho com envelope agendado dos trechos da linha da música (play e exportação, com/sem repetições), desenho na onda e selo de % no bloco. Dividir: duas faixas independentes na linha do play (máx. 18, desfazer vale, aviso curto se a linha estiver fora). Barra de opções rola para o lado no celular; modos Esticar (até o final, −/+, 100%, % e duração na barra) e Fade (barrinhas in/out) na barra do play. Edições lembradas no aparelho como as outras; voz guia continua natural (não é faixa comum). Testes novos: clipEdit 20/20 (esticar/dividir/fade) e motor em tempo real com taxa 0,5/0,25/2 (duração dobra/quadruplica/metade, tom igual, clique espaça).

Prova (`qa-shots/esticar-dividir-fade.mjs`, click 2 s + duas faixas de 8 s): retrato 412×915 — opções com Esticar/Dividir/Fade; **até o final** igualou o click à mais longa (72→288 px, 400% · 00:08, selo 400%); arrastar a borda no modo Esticar encolheu (288→218 px, 303%); desfazer restaurou (288 px); play buscado a 00:07 tocou até o fim; **dividir** a longa em 00:04 criou duas faixas de 144+144 px somando a original, e dividir fora da faixa avisou sem travar; **fade** 4 s/4 s desenhado na onda (143+143 px) e exportação WAV com solo medindo RMS início 0,017 / meio 0,215 / fim 0,017 em 8,00 s. Paisagem 915×412: até o final igualou (797=797 px) sem estouro. Fotos `qa-shots/esticar-*.png`, `dividir-retrato.png`, `fade-modo-retrato.png`. Selo: “Versão 2026.12.27 · esticar, dividir e fade”.

Limites honestos: esticamento entre 25% e 400% — click muito mais curto que a música pode não alcançar o final só esticando (a tela avisa quando bate no teto) e nos extremos o som perde qualidade (WSOLA). Fade em bloco infinito de repetição vale na primeira passagem. Nada confirmado ainda no aparelho do usuário.


## Linha da música estilo CapCut (2026-12-27)

Pedido aprovado pelo usuário a partir dos vídeos do CapCut: parte de cima refeita com a **linha do play fixa no centro** e a música deslizando embaixo dela. Respiro de meia tela antes do início e depois do fim para os dois extremos poderem ficar no centro; rolagem sincronizada à posição com interpolação suave entre os tiques do relógio; **arrastar a linha do tempo** (régua/fundo) navega com o tempo acompanhando e busca ao soltar; **régua de tempo** com passo legível por zoom (`rulerStepSeconds`), marcadores/seções e região de repetição sobre as pistas; faixas de onda de ponta a ponta com nome sobre o bloco, bloco selecionado com borda clara e alças nas pontas; pinça ancorada no centro, zoom −/+ e altura das faixas como antes. Toque curto na faixa seleciona e abre Mover/Cortar/Esticar/Dividir/Fade/Duplicar/Excluir na barra do play; arrastar bloco move e bordas cortam/expandem mesmo com opções abertas; dividir corta na linha central. Embaixo nada muda (barra fina, canais finos com RPT, Master à esquerda). Matemática pura em `src/lib/laneZoom.ts` (`centerScrollLeft`, `centerTime`, `rulerStepSeconds`) com testes.

Prova (`qa-shots/capcut-linha.mjs`, 8 faixas de 8 s; antes capturado da build anterior): retrato 412×915 — centro exato (206=meio), início da música no centro, régua 00:00–00:08, mixer inteiro (909/915); play deslizou (scrollLeft 0→98, bloco 206→108, centro fixo); arrastar a régua buscou 00:05 e de volta 00:00; tocar na faixa selecionou e abriu opções; arrastar bloco moveu (206→265) com opções abertas; modos Esticar e Fade abriram; dividir na linha central em 00:04 criou a 9ª faixa; borda direita cortou após navegar ao fim; pinça ampliou a pista 380→971 px mantendo o instante central. Paisagem 915×412: centro fixo, mixer inteiro (409/412), play deslizou (scrollLeft→181). iPad retrato 820×1180: centro e régua por segundo. Fotos `qa-shots/capcut-antes-*.png`, `capcut-depois-*.png` e `capcut-comparacao.png`. Suíte 212/212, tsc e build verdes. Selo: “Versão 2026.12.27 · linha da música estilo CapCut”.

Limitações honestas: no zoom 1× a música inteira ocupa a largura da tela, então no início/fim metade da área fica vazia (é o comportamento do CapCut; zoom + aproxima); a alça da borda direita só aparece ao navegar até perto do fim ou dar zoom; toque curto no bloco agora abre as opções (antes buscava) — buscar é arrastando a linha do tempo ou tocando no fundo/régua. Nada confirmado ainda no aparelho do usuário.

## 2026-12-27 · Mover/cortar/esticar funcionando + click repetindo até o final

Relato do usuário: “O visual está ótimo, mas a funcionalidade péssima” → “Mover/cortar/esticar a faixa não funciona”; print do aparelho: música 07:14, posição 03:41, zoom 1×, click já a 400% só até ~03:30.

Causa reproduzida no estado real (`qa-shots/mover-cortar-esticar-longo.mjs`, 6 faixas de 433 s + click de 60 s, retrato 412×915, zoom 1×): a pista inteira tem 380 px para 433 s (1 px ≈ 1,14 s) — arrastar 80 px movia a faixa 91 s, sem controle; a alça do fim das faixas longas ficava fora da tela (x=575 numa área até 399); tocar no click curto (53 px, nome por cima) nem abria as opções; e o teto de 400% impedia o click de alcançar o fim. Testes anteriores com faixas de 8 s escondiam tudo isso.

Correção: ao entrar em Mover/Cortar/Esticar/Fade, a linha aproxima o zoom (janela de ~45 s) e traz a borda certa para perto do centro, sem mudar a posição; botões ⇤/⇥ levam a vista às bordas; a rolagem centrada pausa no modo de edição e durante o arrasto (não briga com o dedo, inclusive tocando); alças de 34 px por cima do nome/linha central; nome da faixa sem roubar o arrasto; aviso sem bloquear toque nas pistas; barra de edição compacta com Concluir visível. **Click até o final de verdade:** se “até o final” precisaria passar de 400%, o padrão original se repete até o fim (`repeatUntil` no `ClipEdit`, selo “↻ até o final”, barra “↻ repetindo até 07:13”), mantendo o espaçamento — vale no play, repetições, exportação (mesmo mapeamento de trechos), desfazer e fica lembrado no aparelho; 100% volta ao original sem repetição.

Prova depois (mesmo script, faixas longas): retrato — tocar na faixa abre opções; Mover arrastou 80 px = começa 00:00→00:07 (left 48→127, rolagem parada); Cortar com alça visível no centro cortou 00:00→00:05; tocar no click curto abriu opções; Esticar com alça do fim alcançável 100%→111% (01:00→01:06); **até o final: click repetindo até 07:13**, fim igual ao bass; desfazer tirou a repetição e refazer voltou; mover tocando arrastou sem a rolagem brigar (scroll parado). Paisagem 915×412: mover 00:00→00:03, mixer inteiro. Fotos `qa-shots/longo-*.png`. Testes unitários novos do loop (trechos repetem o padrão, fase no meio da volta). Selo: “Versão 2026.12.27 · mover cortar esticar funcionando”. Limitação honesta: nada confirmado ainda no aparelho do usuário; dividir uma faixa repetindo recomeça o padrão na segunda parte; padrão muito curto gera muitos trechos (teto interno de 2000 voltas por trecho).

Zoom só com mais e menos (2026-12-27): símbolos ↔/↕ removidos dos controles de zoom das pistas a pedido do usuário; ficam dois pares de −/+ sem legenda (rótulos acessíveis completos) e ⟲ discreto só com zoom. Prova `qa-shots/zoom-simbolos.mjs` retrato/paisagem: sem símbolos, + do tempo amplia a pista, + das faixas aumenta a altura, ⟲ volta ao normal e some. Selo: “Versão 2026.12.27 · zoom só com mais e menos”.

Zoom só na pinça (2026-12-27): botões −/+ (dois pares) e ⟲ removidos da fileira das pistas a pedido do usuário; zoom só na pinça de dois dedos (horizontal tempo ancorado no centro, vertical altura das faixas; computador mantém Ctrl+roda) e os modos Mover/Cortar/Esticar continuam aproximando sozinhos. Prova `qa-shots/zoom-pinca.mjs` com faixas longas de 433 s (estado dele): retrato 412×915 e paisagem 915×412 sem botões na fileira (só o tempo), pinça horizontal 80→240px bloco 380→1140px retrato e 891→2673px paisagem mantendo o instante do centro e sem zoom da página, fechar afasta de volta, pinça vertical pistas 36→108px retrato e 26→78px paisagem, modo Mover aproximou sozinho (380→4560px). Fotos `qa-shots/zoom-pinca-*.png`. Selo: “Versão 2026.12.27 · zoom só na pinça”.

Faixas começando no canto + qualidade do áudio (2026-12-27): usuário viu as faixas começando no meio com metade esquerda vazia e escolheu começar no canto esquerdo; também relatou "o áudio tá vindo com baixa qualidade". Linha: rolagem clamp 0..(largura−tela) sem respiro de meia tela (`followScrollLeft`/`playheadScreenX`, testes novos em laneZoom), linha do play canto→centro→canto direito, arrasto busca pela proporção do dedo, pinça ancorada na linha do play, dividir na linha do play, modos aproximam com bordas alcançáveis. Prova `qa-shots/canto-esquerdo.mjs` (6 faixas longas de 433 s + 3 curtas de 8 s): retrato início scroll=0 bloco=0 linha=3; zoom 1× música inteira com linha andando (05:30 linha=293); arrastar volta 05:30→02:28; fim 07:06 linha=377/386; pinça 380→1140px mantendo instante e linha no centro (196), arrastar com zoom scroll 386→546 linha fixa no centro; tocar abre opções, Mover aproxima (bloco 4560px) com Concluir, dividir 6→7 faixas; paisagem início no canto com mixer inteiro e linha andando; curta sem rolagem, linha 3→196→377. Fotos `qa-shots/canto-*.png`. Qualidade: medição com sinal sintético — WSOLA rate=1/tom=0 erro zero (idêntico); causa era todas as faixas passarem pelo motor quando uma tinha efeito, reamostrando 44,1k→48k com cúbica (16 kHz 0,150→0,095; 20 kHz 0,100→0,042) e faixa reduzida a 24 kHz quase sem brilho com alias; metade da taxa disparava em estéreo 48 kHz acima de ~7:16 (442 s sim, 433 s não) com média de pares (8 kHz −25%, alias de 18 kHz = 0,18). Correções: só faixa com efeito usa motor/buffer calculado (resto direto do original, inclusive exportação; ligar BPM/tom global durante o play reinicia se nem todas estavam no motor), sinc janelado Blackman 32 coeficientes com tabela de fases no motor e na reamostragem offline (16 kHz 0,121; 20 kHz 0,067), FIR de 63 coeficientes na metade da taxa (8 kHz 0,500 intacto, alias 0,0001) com selo "metade da taxa" na faixa além do aviso. Suíte 215/215, tsc e build verdes (JS main.3d00901d.js). Selo: "Versão 2026.12.27 · faixas começando no canto". Limitações: nada confirmado ainda no aparelho; faixa pesada continua com metade da taxa por memória (agora avisada com selo); WSOLA com efeito extremo continua com artefatos leves de algoritmo clássico.

Pan de verdade (2026-12-27): usuário relatou "o pan está funcionando como volume". Causa medida: o `StereoPannerNode` mantém a potência total, mas em faixa mono a soma mono (alto-falante do celular) caía 3 dB nos extremos (RMS mono 0,250 no centro → 0,177 em L/R total), soando como queda de volume; além disso o pan mini do canal fino tinha 48×20px sem rótulos L/C/R e o toque era absoluto (tocar na borda jogava o pan para o extremo de uma vez). Correção: cadeia própria splitter→ganhos L/R→merger com lei de soma constante (`panGains` em `src/lib/fader.ts`, testada: estéreo centro 1/1 e extremo 2/0, mono centro 0,707/0,707 igual ao centro de antes e extremo 1,414/0, soma L+R constante em qualquer posição), valendo ao vivo, no motor direto e no de tempo real (mesma cadeia depois do ganho), na exportação e na voz guia gravada (canal da voz guia ganhou pan de verdade no lugar do espaçador; a voz sintetizada do aparelho não tem como ser direcionada e sai no centro). Gesto: arrasto relativo para os lados a partir de onde o dedo pegou (toque parado não pula, arrasto vertical não muda nada), pan mais alto (48×26px retrato, 50×20px paisagem) com L, valor (C/L40/R75) e R visíveis sobre a trilha. Prova `qa-shots/pan.mjs` (faixas estéreo/mono/bass/click de 12 s): retrato 412×915 e paisagem 915×412 — tocar na borda mantém centro, arrastar −40px leva a L100 e +80px a R100 com dB do canal intacto (0,0 dB o tempo todo), arrasto vertical não muda pan nem dB, sem estouro; RMS offline mono centro L/R 0,250/0,250, L total 0,500/0, R total 0/0,500, soma mono 0,250 constante (antes caía para 0,177); estéreo centro 0,354/0,354, extremos só de um lado (0,707/0), soma mono constante. Fotos `qa-shots/pan-retrato-esquerda.png`, `pan-retrato-direita.png`, `pan-paisagem-*.png`. Selo: "Versão 2026.12.27 · pan de verdade". Limitação honesta: nos extremos a potência total sobe até +3 dB no fone (é o preço de a soma mono não cair; no alto-falante do celular o volume fica constante, que era o defeito relatado) e nada confirmado ainda no aparelho do usuário — o teste que decide é arrastar o pan de uma faixa mono (click/bass) no alto-falante e no fone.

Pan sem sumir (2026-12-27): usuário, de fone, relatou "quando mudo o pan pro lado direito ele some". Causa medida: a cadeia anterior era balance (splitter→ganho L/ganho R→merger), não pan — numa faixa estéreo com conteúdo só no canal esquerdo (stem mono em arquivo estéreo), R100 zerava o esquerdo e o direito estava vazio (RMS 0,354 no centro → 0 em R100; espelho idêntico para conteúdo só no direito em L100). Correção: matriz cruzada `panMatrix` em `src/lib/fader.ts` (splitter→4 ganhos→merger): o conteúdo atravessa de lado, centro é identidade (estéreo intacto), extremos somam L+R de um lado só, soma mono constante em qualquer posição (não volta a virar volume) e mono entra com escala 0,707 (centro igual ao de antes). Vale ao vivo nos dois motores, na exportação e na voz guia gravada, pois todos usam a mesma `createPanChain`. Saída mono de verdade (`destination.maxChannelCount` 1) agora pede 1 canal "speakers", somando L+R em vez de descartar um lado; com fone/estéreo ficam 2 canais e o pan é de verdade. Prova `qa-shots/pan-direita.mjs` (faixas só-esquerdo/só-direito/mono/estéreo): retrato 412×915 e paisagem 915×412, arrastar chega em R100 e volta a L100 com dB intacto e sem estouro; RMS matriz — só-L em R100: L=0/R=0,354; só-R em L100: L=0,354/R=0; mono R100: 0/0,500; ambos R100: 0/0,707; soma mono constante em todos os casos. Fotos `qa-shots/pan-direita-retrato-r100.png` e `pan-direita-paisagem-r100.png`. Selo: "Versão 2026.12.27 · pan sem sumir". Limitação honesta: nada confirmado ainda no fone do usuário — o teste que decide é girar o pan da faixa que sumia para R100 e ouvir só no ouvido direito.

Pan funcionando ao vivo (2026-12-27): usuário, de fone, relatou que mesmo na versão "pan sem sumir" continuava sem som ao mudar o pan. Reprodução do gesto exato com captura da saída real (tap no destino, L/R separados, play tocando, arrasto de toque no canal): faixa só-esquerdo, mono e motor tempo real (tom +2) já passavam ao vivo no Chrome local (centro L=0,283/R=0 → R100 L=0/R=0,283 → L100 L=0,283/R=0, durante o play e mudando pausado). O defeito reproduzido foi conteúdo invertido entre os canais (R = −L): nos extremos a matriz soma L+R de um lado só e a soma cancela — centro RMS 0,283/0,283 → R100 e L100 RMS 0/0, silêncio total no fone, igual ao relato. Correções: atraso de 0,5 ms só nos caminhos cruzados da matriz (o conteúdo cruzado não cancela o direto; no centro os ganhos cruzados são 0 e o estéreo fica intacto), analysers de medição fora da série do som (master e faixa vão direto, medidor escuta de lado com ganho 0), sem forçar `channelCount` do destino, e `cancelScheduledValues` nos updates de pan durante o arrasto para não acumular automação. Prova `qa-shots/pan-ao-vivo.mjs` e `qa-shots/pan-antifase.mjs` (bass/drums/guitar/piano/click de 40 s, retrato 412×915, solo no bass, captura no destino): só-esquerdo R100 L=0/R=0,283 e L100 L=0,283/R=0 durante o play, pausado e com tom +2 no tempo real; antifase R100 L=0/R=0,192 e L100 L=0,192/R=0 (antes 0/0), com tom +2 R=0,061. Foto `qa-shots/pan-ao-vivo-r100.png`. Selo: "Versão 2026.12.27 · pan funcionando ao vivo". Limitação honesta: nada confirmado ainda no fone do usuário — o teste que decide é abrir esta versão (selo novo), dar play e arrastar o pan de uma faixa até R100/L100 ouvindo só do lado escolhido, sem sumir.

Visual novo da mesa + saídas + PAD + tom pelos nomes (2026-12-29): prova `qa-shots/visual-novo-saidas-pad.mjs` (bass/drums/guitar/piano/click de 48 s em Am, partes manuais Intro/Verso/Pré-Refrão/Refrão, retrato 412×915 e paisagem 915×412) — TUDO OK. Retrato: topo com repertório/transporte/PAD, partes I/V/PR/R coloridas sobre a onda, mixer inteiro (bankBottom 909/915), Master à esquerda, sem estouro; tocar no Refrão pulou para 00:30 e o play andou; vista Faixas com 5 blocos editáveis e volta para a onda. Saídas medidas ao vivo no destino: click solo roteado para a direita L=0/R=0,038; bass solo para a esquerda L=0,347/R=0; principal L=0,353/R=0,353. PAD ligado em Am: fundamental 110,4 Hz; seletor de tom com 24 alvos (maiores e menores completos), base Am manual + quadrado + alvo Gm mostrando "Lá menor (Am) → Sol menor (Gm) -2 semitom(ns) · valendo"; depois, pad 96,9 Hz (Sol) e piano 393 Hz (440→392, −2 semitons) medidos no destino. Paisagem: mixer inteiro (409/412), onda de 84 px com as 4 partes, barra do play "Tom Lá menor (Am) → Sol menor (Gm)". Fotos: `qa-shots/visual-novo-comparacao.png` (referência do usuário × nosso), `visual-novo-retrato.png`, `visual-novo-paisagem.png`, `visual-novo-faixas-retrato.png`, `saidas-retrato.png`, `pad-retrato.png`, `tom-nomes-retrato.png`, `tom-nomes-paisagem.png`. Limites honestos: canais extras de saída dependem da interface/aparelho (no navegador de prova, estéreo L/R); voz sintetizada do aparelho não é direcionável (sai no principal, avisado); nada confirmado ainda no aparelho do usuário — testar pinça/edição na vista Faixas, click só num lado do fone e PAD entre músicas.

## Visuais da mesa + PAD/gravação em Criar faixa + calha de rolagem (2026-12-29)

Pedidos em sequência: mais visuais nas Configurações (faders etc.), facilitar o uso de cada pessoa, partes coloridas/só linha com cor escolhida pela pessoa, PAD com os tons em Criar faixa, gravação pelo microfone/todos os métodos do celular e, com foto de muitas faixas em paisagem, espaço no canto direito para rolar.

Implementação: `src/lib/visualSettings.ts` (tipos, padrões = visual atual, sanitização tolerante, testes) + atributos `data-*` no shell e CSS próprio por opção; seção Visual nas Configurações com prévia desenhada, radiogroups e interruptores acessíveis, seletor de cor por tipo de parte (16 cores nomeadas). PAD em Criar faixa reusa o mesmo estado/motor da mesa. Gravação: `getUserMedia` com fonte escolhível (`enumerateDevices`), contagem, nível ao vivo, pausa, lista em IndexedDB (`multimusic-gravacoes`), baixar WAV via `encodeWav`, usar no projeto pela importação normal. Calha: 26 px reservados à direita das pistas com thumb proporcional arrastável (toque, mouse e teclado), fora da área dos blocos; corrigida também a altura das pistas, que passava por baixo da barra do play e escondia a última faixa.

Provas locais (build de produção servida, retrato 412×915 e paisagem 915×412):
- `qa-shots/visuais-mesa.mjs` — TUDO OK: padrão Ui24/fino/partes coloridas/Master esquerda; cores do exemplo medidas (intro rgb(123,201,80), verso rgb(232,185,60), pré rgb(243,114,44), refrão rgb(63,167,214), ponte rgb(179,136,235)); seção Visual com 23 prévias, 19 radios, 4 interruptores, 6 linhas de cor; arrastar por toque mudou o dB em cada fader (Clássico 0,0→10,7; Minimalista 10,7→−23,6; LED −23,6→10,7; Ui24 10,7→−23,6); canal largo 86 px inteiro; limpo só fader e nome; onda simples sem blocos; Faixas como padrão editável e alternância manual respeitada; uma cor só; só-linha sem bloco e tocar no Refrão pulou para 00:22; cor escolhida do Refrão (vermelho rgb(239,100,97)) vale na onda; botões grandes (toggle 34 px) + alto contraste + Master à direita encostado na borda (355–405/412 retrato, 859–911/915 paisagem) sem cortar; nome grande 14 px; pan/RPT/medidores ocultos; escolhas lembradas ao reabrir (localStorage completo). Fotos `qa-shots/visuais-*.png`.
- `qa-shots/visuais-criar.mjs` — TUDO OK (microfone simulado do Chrome com tom de 440 Hz): cartões Compasso/Metrônomo/PAD/Gravar; seletor com Automático + 24 tons; PAD em Gm medido 96,9 Hz e metrônomo junto sem derrubar o pad; entradas listadas; gravando com nível 58%, pausar/continuar/parar; gravação “Voz teste” 00:04 guardada no aparelho com player; baixar gerou `Voz teste.wav`; usar no projeto criou a faixa editável na mesa com um canal PAD só e a faixa tocou (438,7 Hz). Fotos `qa-shots/criar-*.png`. Defeito achado e corrigido na prova: relógio da pausa contava errado.
- `qa-shots/visuais-calha.mjs` — TUDO OK (14 faixas, paisagem): calha de 26 px com thumb; última faixa não visível antes; arrastar a calha até o fim (scrollTop 325/325, aria 100%) mostrou a faixa 14 inteira (220–246 px, acima da barra do play) sem mudar o tempo (00:00/00:20); retrato sem estouro. Fotos `qa-shots/calha-antes-paisagem.png`, `calha-depois-paisagem.png`, `calha-retrato.png`.

Selo: “Versão 2026.12.29 · visuais, gravação, pads e Edições do projeto” (atualizado nas rodadas seguintes da mesma entrega). Limites honestos: gravação e entradas dependem do aparelho/navegador (interface USB multicanal entra como a entrada que o sistema liberar; formato nativo varia, baixar converte para WAV); prova de gravação com microfone simulado, não com o aparelho do usuário; nada confirmado ainda no celular/iPad/computador dele — testar faders com o dedo, PAD+metrônomo, gravar com fone/interface e rolar muitas faixas pela calha em paisagem.

## Pads soltos/tipos + Edições do projeto + memória + acordes (2026-12-29)

Pedidos seguintes na mesma entrega: mais tipos de pad e pad solto em tom livre (música em Dm, pad em F); renomear Linha da música para Edições do projeto com edição de faixa completa ali; fim do aviso repetido de projeto pesado; ler músicas mais pesadas no celular/iPad; mostrar os acordes tocando estilo cifra sem letra, ativável nas Configurações.

Implementação: `PadType` (ambiente/igreja/cordas/brilho/escuro, vozes e filtro próprios em `src/lib/pad.ts`) + `freeKey` (tom livre independente, nem o quadrado de tom mexe; padrão acompanha; tom manual antigo migra para livre), controles iguais em Criar faixa e Saídas. Página renomeada em todas as referências visíveis (menu, título, avisos, aria) e painel de edição completa em Edições do projeto reusando as mesmas funções da mesa. Aviso de pesado: limiar 1,2 GB → 2,6 GB (risco real), dispensa permanente, memória real discreta na página Projeto — a estimativa estava certa (Float32 decodificado ≈160 MB/faixa estéreo de 7 min), o defeito era o limiar e a dispensa por conjunto de faixas. Memória: motor em tempo real em Int16 (canais+mono, energia Float32; cópia do BPM/tom pela metade, erro de quantização ≤1/32768 e SNR >90 dB medidos em teste), sem pré-cópia de dados durante o play direto (antes dobrava a memória sem necessidade), cache de decodificação 512→160 MB sem faixas pesadas, limite do tempo real 800 MB→1,6 GB. Números do caso dele (12 faixas estéreo de 8 min a 48 kHz): buffers ~1,1 GB com metade da taxa nas pesadas; cópia do motor antes ~1,1 GB Float32+mono+energia, agora ~0,55 GB Int16; play direto sem cópia nenhuma. Próximo passo documentado se precisar: streaming em janelas do play direto (materializar só ~30 s por faixa a partir de Int16 guardado, ~92 MB/faixa em vez de 184 MB Float32 cheio). Acordes: `src/lib/chords.ts` (cromagrama por janela de 0,5 s das faixas musicais, modelos maior/menor/7/m7, suavização por voto, correção manual guardada por conjunto de faixas), ativação nas Configurações e toque rápido na mesa, faixa acima da onda com atual grande + próximo e linha tocável, nomes transpostos pelo quadrado de tom.

Prova `qa-shots/pads-edicoes-acordes.mjs` (retrato/paisagem): pad solto em F com música em Dm medido no destino, troca de tipo mantendo o tom; página Edições do projeto sem resto do nome antigo e mover/cortar/esticar até o final/fade/duplicar/excluir dentro dela; progressão Am–F–C–G detectada na ordem com atual/próximo e nomes acompanhando +2 semitons (Am→Bm); duas músicas pesadas seguidas (10 faixas de 6 min) sem aviso de projeto pesado e play andando. Fotos `qa-shots/pad-solto-*.png`, `edicoes-projeto-*.png`, `acordes-*.png`, `pesada-mesa-limpa.png`. Limites honestos: acorde é estimativa (arranjo denso, inversões e acordes estendidos podem errar; correção manual disponível); memória provada com faixas sintéticas longas, não com o projeto real dele no aparelho.

## Nome/capa do projeto + salvamento automático/manual (2026-12-29)

Pedido com foto: nome do projeto visível onde estava o selo Mixer, nome ao criar com capa da galeria ou gerada pelo nome, página discreta abaixo; ao ir ao ao vivo, mesma capa e mesmo nome. Depois: salvamento Manual/Automático nas Configurações.

Implementação: folha Novo projeto (nome com sugestão editável, capa gerada por `src/lib/projectCover.ts` — iniciais, cor do nome, equalizador —, galeria redimensionada, busca pelo nome, “Só tocar” sem travar); cabeçalho com capa+nome e página/faixas/Salvo discretos abaixo, toque renomeia/troca capa; repertório, salvos (capa guardada por nome), exportação e “Levar ao Modo ao vivo” com mesma identidade (capa manual, sem busca por cima; renomear reflete nos dois sentidos). Salvamento: automático padrão com respiro de 1,2 s a cada edição (estado completo em `multimusic-project-state`, áudios no IndexedDB até ~200 MB com nota honesta acima disso), manual com aviso de não salvo e botão Salvar Projeto; reabrir restaura nome/capa/partes e oferece restaurar áudios guardados pelo menu.

Prova `qa-shots/projeto-nome-capa-salvamento.mjs` — TUDO OK: folha pede nome com capa gerada; “Culto Domingo” no cabeçalho com capa e Mixer discreto abaixo, retrato/paisagem sem estouro; automático salvou sozinho com “Salvo ✓” e estado com 2 faixas; levar ao ao vivo guardou mesmo nome e capa (data URL) na setlist; manual escolhido nas Configurações, edição mostrou “alterações não salvas”, Salvar Projeto gravou e indicador voltou; reabrir restaurou nome e ofereceu restaurar áudios. Fotos `qa-shots/projeto-novo-nome-capa.png`, `projeto-cabecalho-retrato.png`, `projeto-cabecalho-paisagem.png`, `salvamento-opcoes.png`, `projeto-restaurar-menu.png`.

## Linha na direção certa + projeto salvo com áudios (2026-12-29)

Defeitos relatados com foto/vídeo: arrasto da linha invertido e
projeto sem salvar os áudios (lista vazia, aviso "só o nome").
Causas: `t = startTime - dx/px` nas pistas (conteúdo seguia o dedo,
música andava ao contrário) e salvamento antigo só de nome/estado,
com áudios limitados a ~200 MB fora da lista de projetos.
Correções: `dragSeekTime` (direita = frente) com teste unitário;
`src/lib/projectStore.ts` (IndexedDB: metadados + áudios originais
por projeto, assinatura para não regravar áudios a cada edição,
exclusão apaga os áudios, estimativa de espaço); lista com
capa/nome/data/faixas/tamanho; abrir restaura mixagem/edições e toca
sem reimportar; automático e manual conforme Configurações; aviso
antigo removido de todas as telas.

Prova `qa-shots/linha-direcao-projeto-salvo.mjs` (3 faixas de 240 s,
retrato 412×915 e paisagem 915×412) — TUDO OK: autosave guardou
"Teste Salvo" com áudios (31.752.132 bytes, 3 faixas) no IndexedDB;
arrastar a régua 120 px para a direita levou 0→81 s e 60 px para a
esquerda voltou 81→40 s; recarregar a página e abrir em Projetos
salvos (lista com capa, 29/12, 3 faixas, áudios guardados 30 MB,
espaço livre estimado) restaurou as 3 faixas e o play andou
(00:02/04:00) sem reimportar; paisagem sem estouro. Fotos
`qa-shots/linha-direcao-retrato.png`, `projetos-salvos-lista.png`,
`projeto-restaurado-mesa.png`, `projeto-restaurado-paisagem.png`.
Limite honesto: o espaço do IndexedDB depende do aparelho/navegador;
projeto cujos áudios não couberem salva o estado e avisa (testado o
caminho de sucesso; quota real só no aparelho dele). Nada confirmado
ainda no celular do usuário.

Gravação limpa + shimmer + cartão Salvamento (2026-12-29): prova
`qa-shots/gravacao-limpa-pad-clique.mjs` (microfone simulado 440 Hz,
PAD em Lá + metrônomo ligados) — arquivo gravado com 440 Hz forte
(0,242) e sem o tom do pad (110 Hz ≈ 0,0000) nem cliques
(1046/1568 Hz ≈ 0,0000); complemento guardado (pad+clique, 120 BPM)
e projeto com faixa limpa + canal PAD separado. Prova
`qa-shots/pad-shimmer-louvor.mjs` (tom livre G maior): fundamental
98 Hz forte (0,052), oitava brilhando 392 Hz = 0,0080 contra 0,0001
do ambiente (~64×), seletor com "Shimmer louvor" em foto
`qa-shots/pad-shimmer-seletor.png`. Comparação honesta: é timbre
parecido sintetizado (camadas + oitava + reverb gerado), não a
gravação do vídeo. Prova `qa-shots/salvamento-cartao.mjs`: opções
Automático/Manual empilhadas (73 px, título/descrição/estado
separados) em retrato, paisagem e fonte muito grande, sem estouro;
indicador "Salvo ✓ 11:33 … Áudios guardados (20 MB) … espaço livre
estimado: 1,0 GB" só após gravar no IndexedDB; lista com o projeto
de teste e capa. Fotos `qa-shots/salvamento-cartao-*.png`,
`salvamento-lista-teste.png`, `gravacao-limpa-*.png`.


## Novos faders e Fader preto — 29/12/2026

- Primeiro tipo renomeado de Ui24 para **Fader preto** nas telas (id salvo antigo continua valendo, sem perder a escolha).
- Novos tipos com desenho próprio inspirado nas fotos do usuário: **Fader fino de palco** (trilho fino, cap pequeno com linha da cor da faixa), **Fader robusto** (cap largo segmentado) e **Fader de console** (cap metálico prateado com ranhuras, canal grafite). Arrastar, dB digitável, +15 dB, CLIP, duplo toque e acessibilidade iguais em todos.
- `qa-shots/faders-novos.mjs` — TUDO OK: 7 tipos nas Configurações com Fader preto primeiro e sem Ui24 na tela; arrastar mudou o dB em cada tipo novo (palco 0,0→10,7 cap 20x14; robusto 0,0→−23,6 cap 34x36; console 0,0→10,7 cap 30x38), duplo toque voltou a 0,0, mixer inteiro retrato (909/915) e console paisagem (409/412), preferência antiga `ui24` reabre como Fader preto selecionado. Fotos `qa-shots/faders-novos-*.png`, comparação em `faders-novos-comparacao.png`.
- Selo: “Versão 2026.12.29 · novos faders e Fader preto”.


## Capas prontas com cores — 29/12/2026

- Galeria de 18 capas prontas ao criar projeto, renomear/trocar capa e no Modo ao vivo: tema principal **Ondas neon** em roxo, azul, dourado, verde e vermelho (arte gerada escolhida pelo usuário, otimizada para 512px WebP, 11–15 KB cada, embutida — 142 KB no total das 10 imagens), violão e piano em 5 cores como extras, e 8 temas desenhados no programa (onda, faders, palco, louvor, acústico, rock, teclado, bateria). Nome do projeto sobreposto no meio da capa, legível, atualizando ao renomear; prévia grande de 148px ao escolher.
- Capa gerada pelo nome refeita: gradiente escuro elegante, onda, faders discretos e tipografia com o nome — sem bloco com iniciais.
- `qa-shots/capas-prontas.mjs` — TUDO OK: 18 capas com Ondas neon roxo primeiro, nome “A atmosfera” no meio das prévias, 3 capas aplicadas na prévia grande (ondas roxo, ondas dourado, violão quente) e capa+nome no cabeçalho da mesa. Fotos `qa-shots/capas-*.png`.
- Selo: “Versão 2026.12.29 · capas prontas com cores e novos faders”. Build JS `main.c45e1a3b.js` (687 KB, gzip 298,76 KB), CSS `main.d1af5331.css`.

## Placa de áudio, EQ/compressor e capas enxugadas — 29/12/2026

- Painel PLACA / ENTRADA em Criar faixa (`src/lib/inputPanel.ts`): dispositivo, canal da placa (Entrada 1/2, Estéreo 1+2, mais canais quando o navegador entrega), nível por canal ao vivo, taxa de amostragem, latência estimada honesta, monitoração no fone com volume e aviso anti-eco, compensação automática + ajuste fino manual (ms). Escolhas guardadas no aparelho. Limpeza de eco/ruído só quando pedida (processamento derruba placa para mono).
- Botão FX por canal e no Master (`src/lib/channelFx.ts`), painel com abas EQ/COMP pela referência visual do usuário (desenho próprio, sem marca): gráfico escuro grande, curva branca com pontos coloridos numerados 1–4 arrastáveis, faders verticais FREQ/Q/GAIN; compressor com gráfico de transferência azul, ponto T de threshold arrastável, faders RATIO/ATTACK/RELEASE/GAIN e medidores IN/OUT/COMP. EQ paramétrico 4 bandas com frequência/ganho/Q, curva arrastável, presets (voz, violão, teclado, bateria, limpar graves) e compressor com threshold/ratio/attack/release/saída, medidor de redução ao vivo e presets suaves. Cadeia ganho → FX → pan → saída → master (Master: fader → FX → saída), ao vivo nos dois motores, exportação e projeto salvo, guardado por nome de arquivo. Gravação continua limpa; efeito só no projeto.
- Capas removidas a pedido do usuário (marcador verde nas fotos): Violão e piano quente/roxo/preto e dourado, Mesa de faders, Acústico, Teclado e Bateria. Galeria com 11 capas (ondas neon 5 cores, violão azul/verde, onda sonora, palco e luzes, louvor, rock); imagens embutidas das removidas saíram do pacote e id antigo cai para a capa mais parecida (`resolveReadyCoverId`); capa já composta no projeto continua igual.
- `qa-shots/placa-eq-comp.mjs` — TUDO OK: entrada estéreo simulada (L 220 Hz, R 1320 Hz) entregando 2 canais a 44,1 kHz, latência estimada 50 ms, medidores dos canais 1 e 2 ao vivo; gravando só a Entrada 2 com ajuste fino de 50 ms, o arquivo ficou mono com 1320 Hz = 0,250 e 220 Hz ≈ 0,0000, compensação total de 100 ms guardada na gravação e escolhas do painel persistidas; painel FX com curva, 4 bandas e presets, agudos em −15 dB e compressor Bateria (ratio 4) guardados por faixa, redução ao vivo de −3 dB tocando, sem estouro horizontal em retrato/paisagem. Fotos `qa-shots/placa-painel-*.png`, `fx-painel-*.png`, `fx-comp-reducao.png`.
- Limites honestos: canais e latência dependem do que o navegador/placa libera (prova com entrada simulada estéreo; placa real no computador do usuário ainda não confirmada); monitoração no alto-falante pode vazar no microfone — tela recomenda fone.
- Selo: "Versão 2026.12.29 · placa, EQ e compressor".

## Página EQ na engrenagem — 29/12/2026

- Usuário não gostou do botão FX no canal e pediu uma página para EQ no menu da engrenagem (foto do menu). Nova página **EQ** entre Tempo/Tom e Saídas, abrindo separadamente com ← MIXER como as outras: lista de canais + Master (chips com cor da faixa e selo "FX ligado"), painel EQ/COMP atual embutido na página, mesmo estado por faixa/Master sem duplicar ajuste, transporte visível embaixo para tocar enquanto ajusta.
- Botão FX removido dos canais e do Master (mixer mais limpo: MUTE/SOLO e RPT em linha inteira; Master só 100%); sem painel sobreposto ao voltar da página EQ para o mixer.
- `qa-shots/eq-pagina.mjs` — TUDO OK: menu EDIÇÕES DO PROJETO > TEMPO/TOM > EQ > SAÍDAS > PROJETO; página EQ com 2 canais + Master, painel embutido, play tocando enquanto agudos foram para −12 dB e o ajuste ficou guardado por faixa com chip "FX ligado"; Master na aba COMP; sem estouro horizontal retrato/paisagem; voltar ao mixer sem painel sobreposto e sem botão FX. Fotos `qa-shots/eq-menu-engrenagem.png`, `eq-pagina-retrato.png`, `eq-pagina-paisagem.png`, `eq-mixer-sem-fx.png`.
- Selo: "Versão 2026.12.29 · página EQ na engrenagem".

## Linha de gravação com picos, limite de 7 min, contagem falada e até 5 gravações (29/12/2026)

- Linha de gravação no meio da mesa (foto da mesa vazia do usuário): botão discreto ● Gravar + contador "gravações N de 5" + Ouvindo faixas/Individual; sem gravar, nenhuma linha polui a tela. Gravando (mesa ou Criar faixa), canvas desenha picos de ~80 ms rolando estilo CapCut, linha do instante atual, nível e CLIP (`src/lib/recordingLine.ts`).
- Gravar na mesa ouvindo as faixas (play só entra junto com a gravação, depois da contagem) ou individual (pausa as faixas; clique/PAD seguem se ligados); arquivo limpo; ao parar, faixa nova entra alinhada à posição de início e é faixa normal editável (nome/cor/volume/pan/mute/solo/RPT/EQ/compressor/saída/mover/cortar/esticar/dividir/fade/duplicar/excluir/salvar).
- Até 5 faixas gravadas por projeto: sexta bloqueada com aviso claro na mesa, ao usar gravação de Criar faixa e ao duplicar gravação, sem apagar nada.
- Limite de 7 minutos por gravação (mesa e Criar faixa): contagem regressiva visível, aviso no último minuto (tela + aviso uma vez) e parada automática aos 7:00 salvando o que gravou.
- Contagem falada antes de gravar: Desligada/3/4/5 tempos (seletor em Criar faixa, guardado no aparelho, migração do liga/desliga antigo), voz da voz guia (feminina/masculina/minha voz se houver gravação do número, senão voz do aparelho), sincronizada com o BPM valendo; gravador só liga depois, contagem fora do arquivo limpo.
- `qa-shots/linha-gravacao.mjs` — TUDO OK com entrada simulada: contador 0 de 5 sem linha antes; contagem visível; picos desenhando (pixels medidos no canvas), regressiva "restam 6:58", retrato/paisagem sem estouro; parar colocou "Gravação 1" no projeto (contador 1 de 5, canal na mesa, salvo); seletor 0/3/4/5 em Criar faixa. Fotos `linha-gravacao-retrato.png`, `linha-gravacao-paisagem.png`, `linha-gravacao-faixa-nova.png`, `linha-gravacao-criar.png`.
- Testes: suíte completa 30 suítes/276 testes antes da contagem falada; focados recordingLine+inputPanel 16/16 depois. Selo: "Versão 2026.12.29 · linha de gravação e contagem falada".

## Correção: gravação em Criar faixa, EQ maior, exemplo e tutorial — 29/12/2026

- Usuário corrigiu: "Era pra jogar as coisas no criar faixa, você jogou no novo projeto". Linha de picos, limite de 7 min, contagem falada e até 5 gravações movidos para **Criar faixa**; botão ● Gravar, contador e linha removidos da mesa/Novo projeto. Em Criar faixa: contador "gravações N de 5" (limite na lista de gravações), Ouvindo faixas/Individual quando há faixas no projeto (play de apoio só entra depois da contagem e pausa ao parar), arquivo limpo, lista com USAR NO PROJETO/BAIXAR/REGRAVAR/APAGAR; ao parar **continua em Criar faixa** (não pula para a mesa) e a faixa entra no projeto pelo botão, editável como as outras.
- EQ maior a pedido ("Será que podemos fazer o EQ maior?" + foto "coloca isso embaixo"): na página EQ, gráfico em cima ocupando a largura e faders FREQ/Q/GAIN embaixo, grandes; compressor com faders/medidores embaixo também. Formato do desenho acompanha retrato/paisagem e redesenha ao girar. Medido: retrato gráfico 208×230 → **340×476**, faders 140 → **190 px** embaixo; paisagem **867×262** com faders embaixo; sem estouro horizontal.
- Projeto de exemplo + tutorial para testadores: menu com **Projeto de exemplo** e **Tutorial**. Exemplo gerado no programa (`src/lib/demoProject.ts`, nada baixa): 32 s, 120 BPM, Am–F–C–G, faixas Click/Bateria/Baixo/Teclado/Violão/Melodia guia sintetizadas a 22050 Hz, partes Intro/Verso/Refrão/Ponte/Final, capa ondas neon roxo, tom detectado Lá menor (Am). Tutorial de 10 passos (importar, play/partes, mixer, mover/cortar, BPM/tom, EQ, gravar em Criar faixa, salvar/Modo ao vivo) com próximo/voltar/pular e "👉 Toque em:" em cada passo. No fim, **Testar agora** abre a mesa livre sem travas e **↺ Exemplo original** (também na mesa do exemplo) restaura o original com um toque.
- `qa-shots/gravacao-criar-eq-maior.mjs` — TUDO OK: contador/contagem/picos/regressiva em Criar faixa retrato+paisagem, parar mantém em Criar faixa com gravação na lista, mesa sem botão/contador/linha, EQ grande com faders embaixo retrato+paisagem. `qa-shots/exemplo-tutorial.mjs` — TUDO OK: 6 canais + partes + tutorial passo 1/2, pular fecha, play anda (00:02), restaurar volta aos 6 canais, último passo com Testar agora abre mesa livre. Fotos `criar-gravando-*.png`, `mesa-limpa-sem-gravar.png`, `eq-antes-retrato.png`, `eq-maior-*.png`, `eq-maior-comparacao.png`, `exemplo-tocando.png`, `tutorial-passo1/2.png`, `tutorial-final.png`.
- Testes: suíte completa 30 suítes/276 antes do exemplo; `demoProject.test.ts` 2/2 depois. Selo: "Versão 2026.12.29 · exemplo, tutorial e EQ maior". Build JS `main.59f62929.js`, CSS `main.af719f92.css`.
- Limites honestos: nada confirmado ainda no aparelho do usuário; exemplo é sintetizado simples (não é gravação real) e o tutorial destaca o lugar por texto "toque em:", sem seta sobre o botão.

## PAD no Novo projeto e EQ mais largo — 29/12/2026

- Pedido: opção de escolher o PAD na aba Novo projeto. Setinha ▾ ao lado do botão PAD no transporte abre painel compacto na mesa com os 6 tipos (ambiente, igreja/órgão, cordas, brilho, escuro, shimmer louvor), acompanhar o tom/tom livre com grade de tons, volume e ligar/desligar, reutilizando `padControls()` — mesmo estado de Criar faixa e Saídas, topo sem poluir.
- Foto do EQ no aparelho: "coloca ele mais estreito e mais largo". Gráfico da página EQ menos alto e largura toda (retrato 340×476 → **340×256**, paisagem **867×173**), faders FREQ/Q/GAIN embaixo encurtados para 92 px e **inteiros na tela** (base em 909 de 915 px, sem cortar no transporte).
- `qa-shots/pad-novo-projeto-eq-largo.mjs` — TUDO OK: seletor abriu na mesa com tipos/tom/volume, escolheu shimmer + tom livre F + ligou (estado guardado), fechou, paisagem sem estouro; EQ retrato/paisagem medido acima. Fotos `pad-novo-projeto-retrato.png`, `pad-novo-projeto-ligado.png`, `pad-novo-projeto-paisagem.png`, `eq-largo-retrato.png`, `eq-largo-paisagem.png`.
- Selo: "Versão 2026.12.29 · PAD no Novo projeto e EQ mais largo". Nada confirmado ainda no aparelho do usuário.

- Foto do EQ no aparelho: gráfico só no meio com margens pretas ("estica para a direita e esquerda"). Causa: viewBox retrato 440×620 numa caixa 340×256 com preserveAspectRatio padrão (letterbox). Correção: viewBox acompanhando a caixa (retrato 680×512, paisagem 960×220) + `preserveAspectRatio="none"` nos gráficos EQ e COMP — curva de ponta a ponta.
- `qa-shots/eq-ponta-a-ponta.mjs` — TUDO OK: retrato gráfico 340×256, curva a 1 px de cada borda, faders inteiros (base 909/915); paisagem 867×173, curva a 1 px das bordas, sem estouro. Fotos `eq-ponta-retrato.png`, `eq-ponta-paisagem.png`.
- Selo: "Versão 2026.12.29 · EQ de ponta a ponta". Nada confirmado ainda no aparelho do usuário.

## Corte de graves (HPF) no EQ — 29/12/2026

- Pedido a partir de vídeo da Ui24 do usuário (ponto azul arrastável
  cortando graves; usuário confirmou corte até 1 kHz). Ponto azul
  **HPF** na esquerda do gráfico da página EQ, arrastável de **20 Hz
  a 1 kHz** (arrastar liga), curva acompanhando com área cortada
  sombreada e linha tracejada na frequência; linha de controle
  **Corte de graves (HPF)** com ligar/desligar, slider logarítmico e
  valor em Hz. Independente do EQ de bandas, por canal e Master,
  mesma cadeia `createFxChain` ao vivo e na exportação (passa-altas
  Butterworth Q 0,707 antes das bandas; desligado vira allpass
  transparente), guardado por faixa/Master e no projeto salvo
  (`hpfEnabled`/`hpfFreq`, sanitizados 20–1000; antigo sem campo =
  desligado). Presets Voz/Limpar graves ligam o HPF, Plano desliga.
  Tutorial menciona o ponto azul.
- `qa-shots/eq-hpf.mjs` — TUDO OK: faixa sintética 50 Hz + 1000 Hz
  (0,30 cada); arrastar o ponto azul ligou o HPF em **300 Hz** e
  guardou; slider chegou a **1 kHz**; retrato/paisagem sem estouro
  horizontal; exportação da mixagem medida no WAV baixado: **50 Hz =
  0,0060** (cortado) e **1000 Hz = 0,2230** (preservado). Fotos
  `eq-hpf-retrato.png` (gráfico cortando), `eq-hpf-controle-retrato.png`
  (linha de controle) e `eq-hpf-paisagem.png`.
- Testes focados `channelFx.test.ts` 7/7 (faixa 20–1000, curva -3 dB
  no corte, presets). Selo: "Versão 2026.12.29 · corte de graves (HPF) no EQ". Build JS `main.bc810650.js`, CSS
  `main.55726b5e.css`. Nada confirmado ainda no aparelho do usuário.

## Compressor corrigido (2026-12-29)
- Causa: regra antiga `flex-basis: 100%` em coluna esticava o gráfico
  do COMP na altura e o desenho retrato deformava o ponto T em oval.
- Correção: desenho largo próprio do compressor, gráfico com altura
  fixa (retrato 340×210, paisagem 459×124), ponto T limitado dentro
  do gráfico e faders/medidores inteiros embaixo/ao lado.
- Prova `comp-corrigido.mjs` TUDO OK: retrato T 24×25 dentro, faders
  terminando em 842/915; paisagem T 23×20 dentro, faders em 372/412;
  sem estouro horizontal. Fotos `comp-corrigido-retrato.png` e
  `comp-corrigido-paisagem.png`. Selo: "Versão 2026.12.29 ·
  compressor corrigido". Nada confirmado ainda no aparelho do usuário.

## Tipos de compressor — 29/12/2026
- Pedido do usuário: vários tipos de compressor como opção, todos,
  com nome alterado por direitos autorais — nada de marca/modelo/
  visual copiado no app. Seletor na aba COMP com 5 cartões (mini-
  curva própria de cada caráter): **Limpo** (preciso, joelho 8 dB,
  sem coloração), **Suave** (óptico: joelho 30 dB, attack ×3,5,
  release ×1,8, agudos −0,8 dB), **Rápido** (punch: joelho 4 dB,
  attack ×0,15, release ×0,55, presença +1 dB), **Válvula**
  (quente: joelho 24 dB, saturação tanh normalizada pico ~0,98 +
  graves +1 dB) e **Cola** (master/bus: joelho 18 dB, attack ×3,
  release ×2, ratio contido até 4). Gráfico usa a curva com joelho
  macio do tipo (`compTransferDb`); cadeia ao vivo/exportação usa
  `effectiveCompParams` + WaveShaper de coloração + tom leve, só
  com o compressor ligado (desligado = transparente). Presets
  Suave/Voz/Bateria/Cola continuam e escolhem o tipo junto.
  `compType` guardado por faixa/Master e no projeto salvo; antigo
  sem o campo abre em Limpo. Tutorial menciona os tipos.
- Testes focados `channelFx.test.ts` 11/11 (5 tipos/nomes, antigo =
  Limpo, attack/release/joelho/ratio efetivos diferentes, joelho
  largo reduz antes do threshold, coloração sem estourar).
- `qa-shots/comp-tipos.mjs` — TUDO OK: seletor com os 5 tipos
  (nomes próprios, sem marca/modelo), Válvula escolhida liga e
  guarda por faixa, paisagem sem estouro. Exportação da mixagem com
  faixa sintética em rajadas (100 Hz forte/fraco, threshold −24,
  ratio 4, attack 10 ms, release 250 ms, gain 0) medida no WAV:
  RMS da entrada da rajada Rápido 0,2495 < Suave 0,3824 (attack de
  verdade); harmônico 300/100 Hz Válvula 0,138 contra Limpo 0,003
  (coloração de verdade); picos Limpo/Suave/Rápido/Válvula =
  0,482/0,664/0,385/0,547, nenhum estoura (compensação de nível da
  coloração). Preset Cola continua e escolhe o tipo Cola. Fotos
  `comp-tipos-seletor-retrato.png` e `comp-tipos-seletor-paisagem.png`.
  Suíte completa 31 suítes/285 testes. Selo: "Versão 2026.12.29 ·
  tipos de compressor". Nada confirmado ainda no aparelho do usuário.

## Ordem das faixas + travada/ruído + Projeto geral/PAD no EQ — 29/12/2026
- Ordem: `qa-shots/ordem-faixas.mjs` TUDO OK (arrastar nas pistas
  reflete no mixer e vice-versa, Teclado virou principal com selo,
  toque curto abre opções, horizontal move no tempo sem reordenar,
  paisagem sem estouro). Fotos `ordem-antes-retrato.png`,
  `ordem-depois-retrato.png`, `ordem-depois-paisagem.png`.
  `trackOrder.test.ts` 5/5.
- Travada/ruído só com faixas tocando, sem efeito: medição
  `qa-shots/audio-glitch.mjs` (13 faixas estéreo de 120 s, vista
  Faixas, play 15 s + rolagem, CPU limitada 4×). Antes: script
  3.959 ms, tarefa total 7.184 ms, quadro p95 33,2 ms, tarefas
  longas 204/80/52 ms. Depois (bypass real de FX desligado,
  roteador enxuto, analysers 512, medidores quantizados/memoizados,
  `LanePeaks` memoizado, `songPeaks` memoizado, efeitos com
  dependências, worklet sem alocação por quadro): script ~1.785 ms
  (−55%), tarefa ~5.839 ms, p95 16,8 ms. Restam 2 tarefas longas
  ~195 ms sob CPU 4× (início do play e rolagem brusca); folga de
  início proporcional às faixas evita flam/ruído no começo. Não
  confirmado no aparelho do usuário.
- Projeto geral/PAD/T redondo: `qa-shots/eq-geral-pad.mjs` TUDO OK
  com 12 faixas no iPad paisagem (1180×820, igual à foto do
  usuário): chip "★ Projeto geral (Master)" primeiro, PAD último,
  comp do geral e EQ do PAD guardados separados; ponto T medido
  40,8×40,8 (razão 1,000) no iPad paisagem/retrato e 21,6×21,6 no
  celular, sem estouro. Fotos `eq-geral-ipad-paisagem.png`,
  `eq-pad-ipad-paisagem.png`, `eq-pad-ipad-retrato.png`,
  `eq-pad-celular.png`. Selo: "Versão 2026.12.29 · ordem das
  faixas, Projeto geral e PAD no EQ". Somente local, sem push.

- Suíte completa: 32 suítes/290 testes. Regressões `eq-hpf.mjs` e `comp-tipos.mjs` TUDO OK após bypass/roteador. Build JS `main.cc3f4fc5.js`, CSS `main.ed9a55cb.css`.

## Partes/voz guia/ao vivo sem reimportar — 29/12/2026
- `qa-shots/parte-voz-guia.mjs` TUDO OK (fala instrumentada, iPad
  paisagem, projeto de exemplo): ▶ Ouvir nas 3 vozes sem trocar a
  escolha nem tocar a música; minha voz sem gravação avisa claro;
  clicar na Intro já toca, atravessa 8 s e 16 s sem parar e anuncia
  "Verso" e "Refrão" ao entrar. Fotos `voz-guia-ouvir-ipad.png`,
  `parte-continua-voz.png`. Causas tratadas p/ iOS: cancel+speak no
  mesmo instante, utterance coletada, síntese pausada, falta de
  desbloqueio por gesto e interrupção da sessão de áudio no corte
  (contexto retoma no tick e no fim da fala). Se bloquear, aviso
  claro + alternativa MINHA VOZ. Não confirmado no iPad do usuário.
- `qa-shots/aovivo-sem-reimportar.mjs` TUDO OK: importar 4 faixas,
  salvar, Projetos salvos ▶ AO VIVO, recarregar (fechar/abrir),
  Modo ao vivo tocou (posição 3 s) sem reimportar; música antiga
  sem vínculo ("Na terra como no ceu gabi", mesmos arquivos) casou
  com o projeto salvo e tocou sem reimportar. Fotos
  `aovivo-mandado-salvos.png`, `aovivo-tocando-sem-reimportar.png`.
  `setlist.test.ts` 11/11 (casamento por vínculo/arquivos/nome).
  Selo: "Versão 2026.12.29 · partes, voz guia e ao vivo sem
  reimportar". Somente local, sem push.

- Menu: `qa-shots/menu-ordem.mjs` TUDO OK no iPad paisagem — Continuar no topo e cartões em Novo projeto, Projetos salvos, Criar faixa, Modo ao vivo, Projeto de exemplo, Tutorial, Conhecer MultiMusic Pro, Configurações. Foto `menu-ordem-ipad.png`.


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

## Varredura completa 29/12/2026 (tarde)

Escopo: introdução, menu, Novo projeto, Projetos salvos, Criar faixa/gravação, Modo ao vivo, Tutorial guiado, Pro, Configurações, mesa (onda/faixas/mixer), engrenagem (Edições, Tempo/Tom, EQ Geral/PAD/faixas, Saídas, Projeto), exportação e salvamento; celular/iPad/PC, retrato/paisagem, rotação com estado. Fotos em `~/workspace/qa-shots/varredura-2026-12-29/` (65 arquivos), sem erros de console e sem estouro horizontal nas 5 telas.

Corrigidos (principalmente perda de dados): autosave não sobrescreve projeto ao carregar música do ao vivo nem ao abrir projeto salvo (id só troca após carga; falha mantém mesa); autosave suspenso com faixa carregando/importando; reimportar no ao vivo não apaga projeto vinculado; excluir cancela salvamento pendente e fila serial com geração; undo limpo ao trocar de conjunto e remoção restaurável; partes manuais por música; tom manual vinculado ao projeto; snapshot sanitizado ao aplicar; teto em offset/repeatUntil; áudios do projeto lidos por prefixo (sem getAll); gravação com contagem cancelável, trava de início, onerror e fallback de dispositivo; ao vivo pula música que falha, avanço por id e remoção apaga áudios órfãos; casamento música/projeto só por nome igual; PAD não volta tocando ao abrir; exemplo não se salva sozinho e saiu do menu principal (fica pelo tutorial); fallback roundRect; texto do Pro atualizado; renomear gravação com debounce; busca de capa pelo nome provada com rede real ("Na terra como no céu" — foto `qa-shots/capa-nome-real.png`).

Validação: tsc limpo, 35 suítes / 315 testes, build OK. Selo: "Versão 2026.12.29 · varredura de erros, capa pelo nome e menu sem exemplo".

Pendente de aparelho real: capa no iPad/celular do usuário, voz guia anunciando, pan no fone, pinça, gravação com placa, travada/ruído com as faixas dele. Pendente de código (não bloqueante): teto/cancelamento de exportação gigante, clique gerado pelo Master/retorno, identidade de faixa por nome de arquivo, quota do localStorage para capas da setlist.

Segunda rodada (libs): clipEdit dividir/cortar sem sobrepor nem perder fade/"até o final", segmentos infinitos sem empilhar, motor tempo real sem eco após silêncio e busca WSOLA normalizada, importação robusta a concorrência inválida, WAV placeholder/float NaN, voz masculina não casa "female", loop/tap tempo seguros, repetições infinitas, PAD normalizado, clamps de fader, índices NaN, click2/drums01 fora da análise harmônica, exportação WAV validada.

## Ruído só com faixas (2026-12-29, vídeo Furioso oceano 15 faixas)
- Vídeo: energia alta em agudos, crest baixo; cadeia no centro transparente no null test offline (15 faixas, dif. máx. 2,4e-7).
- Causa medida: atraso de 0,5 ms no caminho cruzado do pan somado ao direto = filtro pente, entalhes de −9,5 dB em 1/3/5 kHz com pan 50%. Correção: cruzado direto até 70%, atraso em crossfade só rumo aos extremos (antifase continua audível no extremo). Depois: resposta plana 1,5 em 500 Hz–5 kHz.
- Carga: FX desligado não cria nós; roteador cria só ganhos da rota; stop desconecta FX/saída — menos nós por faixa, menos risco de estalo por CPU com muitas faixas longas.
- Pendente aparelho: confirmar ruído sumiu com as faixas dele; se persistir, medir clipping da soma (15 faixas em 0 dB) e CPU do aparelho.

## Criar faixa novo (2026-12-29, noite)
- Topo igual ao da foto/mesa; configurações da página na engrenagem dela; linha de gravação no centro sempre visível, máx. 7:00 com escala/progresso/restante.
- Base importada abaixo da linha: toca ao gravar (depois da contagem), pausa/continuar junto, volume, ouvir/trocar/remover. Escolha: só gravado (limpo) ou base junto (`mixBaseIntoTake`, trechos alinhados, reamostra, corta na duração gravada), guardada no aparelho.
- Prova: fotos antes/depois celular/iPad/PC retrato+paisagem sem estouro horizontal (`qa-shots/criar-faixa/`); e2e com microfone simulado importando base, gravando nas duas escolhas, usando no projeto. Pendente aparelho real: gravar com base no celular/iPad dele e vazamento sem fone.
