# MultiMusic Studio

Mixer multitrack de arquivos WAV que roda direto no navegador (celular, iPad/tablet e computador). Importe até 18 faixas, ajuste volume e pan de cada uma, use mute/solo, marcadores de seção (intro, verso, refrão...) e repetição A/B para ensaiar trechos.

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

- Importação de até 18 arquivos `.wav`, com validação na hora: arquivo corrompido, vazio, de outro formato ou acima do limite é recusado com o motivo, sem derrubar os válidos.
- Reprodução com tocar / pausar / retomar da posição / parar, linha do tempo com busca (arrastar e soltar) e marcadores clicáveis.
- Volume, pan, mute e solo por faixa — tudo ao vivo durante a reprodução, inclusive no trecho depois do ponto B.
- Repetição A/B: trecho, quantidade de repetições adicionais (ou infinito), repetir só faixas selecionadas e continuar depois do B ou parar no B. Configurações inválidas são explicadas na tela.
- Waveform e meters reais (picos do áudio decodificado e nível via `AnalyserNode`).
- Layout responsivo: 1 coluna de faixas no celular, 2 no iPad/tablet, 3 no desktop; barra de transporte fixa embaixo.
- Salvar/duplicar/excluir **nomes** de projetos neste dispositivo e compartilhar o nome do projeto.

## Limitações conhecidas (honestas)

- **Salvar projeto guarda só o nome**, no `localStorage` deste navegador/dispositivo. Os arquivos WAV, mixagem, marcadores e repetição **não** são salvos — ao abrir um projeto, importe as faixas de novo.
- **Gravação de faixas ainda não existe** (a tela é um aviso de “em desenvolvimento”) e **não há versão Pro** para assinar.
- Só arquivos WAV. MP3/OGG/M4A são recusados na importação.
- As faixas são decodificadas inteiras na memória: 18 WAVs longos podem pesar em celulares fracos; o app mostra a memória estimada e avisa quando o projeto fica pesado.
- Pausar/retomar ou buscar posição dentro de uma repetição A/B reinicia a contagem de repetições a partir dali.
- Trocar de app/aba no celular pode pausar o áudio (comportamento do sistema/navegador).
- Mudar a configuração de repetição durante a reprodução reinicia o play da posição atual (com aviso na tela).

## Estrutura

- `src/App.tsx` — interface e motor de reprodução (Web Audio).
- `src/lib/audioMath.ts` — lógica pura de tempo, validação A/B, duração total com repetições e picos da waveform (com testes em `audioMath.test.ts`).
- `src/styles.css` — estilos globais e breakpoints responsivos.
- `QA-RELATORIO.md` — relatório da varredura de QA/UX e roteiro de testes manuais.
