# BUG HUNTER v1.5.2 — Relatório técnico

Item 54, fatia 3: **coop local** — o último subitem da lista.
Autorização: Henrique pediu para aplicar a lista na ordem que Muse
achasse melhor ("vai conforme vc achar melhor, importante e aplicar
a lista") e depois mandou continuar ("Ok, pode continuar 🔥"). As
fatias 1–2 entregaram apresentação + mod JSON (v1.5.0) e procedural
semeado + workers com fallback (v1.5.1). **Com esta entrega, a lista
inteira fecha** — resta apenas teste em aparelho real.

## Ordem das atividades

1. Leitura do estado v1.5.1: `CHECKLIST.md`, `ROADMAP.md`,
   `ATUALIZACOES.txt`, fontes em `src/`, testes e `vercel.json`.
2. Base registrada antes de editar: `release:static` verde, smoke
   1231/1231.
3. Desenho da fatia: coop de **tela compartilhada** com o P2 como
   avatar no mundo, opt-in de sessão e isolado do progresso solo —
   o mesmo padrão de cerca do mod JSON. Tela dividida recusada com
   justificativa de draws (abaixo).
4. Parâmetros em `CONFIG.item54.coop` (`src/game/01-config.js`) e
   regras puras em `src/game/03d-regras-pwa-equipe-lod.js`
   (`coopEnemyHpMul`, `coopTargetFor`, `coopKeysInput`,
   `coopAimIndex`, `coopDownTick`, `coopRespawnHp`, `coopRegenHp`).
5. Estado e isolamento: `sessionCoop`/`runCoop` e o guarda único
   `runIsolated()` (mod OU coop) na seção 12, substituindo os
   guardas de recorde/dia/pressão/conquistas; loja/história/skin
   (16), fluxo/pausa/game over (21) e replay (25) passam pela mesma
   cerca, sem duplicar a lista de exceções.
6. Avatar e simulação do P2 na seção 18 (movimento relativo à
   câmera, dash/pulo por borda, tiro com trava de alvo e linha de
   visão, dano/queda/retorno, segundo controle), chamado no passo
   fixo de física do loop (26). Setas deixam de mover o P1 em coop
   (`moveVectorFrom(..., noArrows)`).
7. IA na seção 13: alvo por inimigo (`e.coopTarget`, sorteado no
   nascimento; chefão fica no P1), `tx/tz`/`distPlayer` viram o alvo
   e papéis/cerco/pavio/corpo a corpo leem daí; oclusão, LOD e
   esquiva continuam medidos da câmera do P1 (`distCam`). Orbe,
   projétil, detonação, pisada de chefão e explosão (15) acertam os
   dois; pickup (14) vai pro técnico mais próximo.
8. Interface: caixa 👥 COOP LOCAL no menu, placa do P2 no HUD
   (vida, queda/contagem, controles), ponto quadrado no radar,
   linha no diagnóstico, feed/pausa/game over declarando o coop e
   o isolamento. Elevador e troca de mapa levam o P2 junto (16).
9. Testes: grupo puro novo no smoke (24 asserções), travas estáticas
   em `tests/smoke.js` (fatia 3 + guardas migrados pra
   `runIsolated()`), passo `coop-local` no probe `?test=boot`.
10. Build do arquivo único, `release:static`, cópia idêntica para o
    artefato, auditoria visual, documentação e zip.

## O que foi entregue

### Coop local de tela compartilhada

- **Opt-in de sessão** na caixa 👥 do menu: congela no `startGame`,
  some ao fechar a aba, nada entra no save. Código BH2 aceito e
  tutorial jogam sem coop (com aviso no feed), igual ao mod.
- **P2 no mesmo teclado**: setas movem (relativo à câmera do P1,
  sem arrastar o P1 — as setas deixam de ser secundárias do P1 em
  coop), **`.` atira, `/` dash, `Enter` pula**. Se o P1 remapeou
  alguma ação pra uma dessas teclas, a ação do P1 vence e a tecla
  do P2 desliga (mesma regra do T do tutorial).
- **P2 no controle**: o **segundo** controle conectado (analógico
  esquerdo move, direito mira, RT atira, B dash, A pula). Com um
  controle só, ele continua do P1 como desde a v1.2.7 e o P2 usa as
  setas — nenhum controle é roubado.
- **Avatar visível no mundo**: segundo técnico violeta (azul no modo
  daltônico) com pernas que balançam, faixa luminosa, arma de
  suporte e anel no chão; caído, tomba e o anel pisca; protegido no
  retorno, fica translúcido. Placa própria no HUD e quadrado no
  radar.
- **Tiro com assistência declarada**: sem câmera própria não há mira
  fina, então o tiro trava no inimigo vivo mais próximo dentro do
  cone da mira e do alcance (30 m), com linha de visão — parede
  protege, camuflado não entra na mira. O P2 não quebra vidro nem
  barril. Dano/cadência declarados no CONFIG (15, 0,16 s).
- **Vida, queda e retorno**: 100 de vida, regeneração fora de
  combate (6 s sem dano), queda com retorno ao lado do P1 em 8 s
  com 60% da vida e 2 s de proteção; P1 perto revive 3× mais
  rápido. Pamonha coletada pelo P2 cura o P2; o item de vida da
  loja é da equipe (+20 de teto pros dois, cura 50 e revive o P2
  caído). Se o **P1** cair, a partida acaba — o P1 é o âncora.
- **IA dividida**: ~45% dos inimigos perseguem o P2 (sorteio no
  nascimento, chefão sempre no P1; P2 caído devolve o alvo pro P1).
  Corpo a corpo, orbe do drone/atirador/cobertura, laser do
  atirador, pavio e detonação do explosivo, pisada dos chefões e
  explosões (inclusive fogo amigo do lança-pamonha) acertam os dois
  pela mesma regra de área/alvo.
- **Balanceamento declarado**: inimigos nascem com **+35% de vida**,
  pressão adaptativa desligada, fila da onda e layout procedural
  intactos (a seed não muda). Vale em normal/sobrevivência/dia/
  história, sempre isolado.
- **Isolamento total**: sem recorde, ranking, desafio do dia,
  progresso de história (capítulo repete depois da loja),
  conquistas, lifetime, comparação de execuções, replay/código BH2
  nem compra de skin permanente. O game over mostra abates e quedas
  do P2 em vez de recorde.

### Custo de render (draws)

- **Solo: zero draw novo.** O avatar só renderiza em partida coop
  (`coopGroup.visible`); fora dela o grupo fica invisível e a placa
  do HUD é DOM oculto. A meta de <250 draws com onda cheia da
  v1.4.9 (199,7) continua valendo onde foi medida.
- **Coop: +11 malhas** (pernas, torso, faixa, cabeça, visor, braços,
  arma, ponta e anel), 4 projetando sombra. Traçante, partículas e
  sons reusam os pools existentes. O diagnóstico declara o custo.
- **Tela dividida foi recusada de propósito**: renderizar a cena
  duas vezes dobraria os passes (~200 draws viram ~400, fora sombra
  e pós) e quebraria a meta fechada na v1.4.9, além de exigir um
  segundo HUD/viewmodel/estado de arma. A tela compartilhada entrega
  o segundo jogador no mesmo aparelho sem tocar no solo.

## Conceitos praticados

- **Segundo jogador como entidade do mundo, não como segunda
  câmera**: estado próprio (posição, vida, dash, mira) simulado no
  mesmo passo fixo de física, com a câmera/HUD/loja/game over do P1
  intactos.
- **Alvo generalizado na IA**: `tx/tz` já era o ponto perseguido;
  trocar a origem (núcleo/P2/P1) fez papéis, cerco, pavio e corpo a
  corpo funcionarem pro P2 sem caminho paralelo — e o que é da
  câmera (oclusão, LOD, esquiva) foi separado em `distCam`.
- **Guarda único de isolamento**: `runIsolated()` = mod OU coop
  substituiu os guardas espalhados, então a cerca de
  recorde/ranking/história/conquistas/replay/skin tem um dono só e
  o próximo modo isolado entra num lugar.
- **Entrada dividida sem roubo**: setas migram do P1 pro P2 só em
  coop (`noArrows`), o primeiro controle continua do P1 e o segundo
  é do P2; tecla remapeada do P1 vence a do P2.
- **Assistência de mira declarada**: cone + alcance + linha de visão
  como regra pura testável (`coopAimIndex`), em vez de hitscan
  invisível ou mira fina impossível sem câmera.
- **Balanceamento explícito**: +35% de vida, fração de alvo e
  pressão desligada declarados no CONFIG, no menu, no feed e na
  pausa — nada de ajuste escondido.
- **Custo de render declarado**: avatar com contagem de malhas
  conhecida, invisível no solo, e a recusa da tela dividida
  justificada em draws.

## Justificativa da lógica

O coop era o subitem mais invasivo porque toca entrada, câmera,
HUD, dano, IA e balanceamento ao mesmo tempo. A forma incremental e
segura foi tratar o P2 como **companheiro no mundo do P1**: o jogo
solo não muda de comportamento (avatar invisível, setas voltam a ser
secundárias, IA mira o P1, nenhum draw novo) e o coop entra como
camada opt-in isolada do progresso, no mesmo padrão que o mod JSON
provou na fatia 1. Reaproveitar `tx/tz` como alvo evitou duplicar a
IA; separar `distCam` evitou que oclusão/LOD/esquiva — que são da
câmera de quem renderiza — passassem a medir do P2. O P1 como âncora
(câmera, loja, elevador, game over) mantém Pointer Lock, ondas,
loja e elevador exatamente como estavam; o preço declarado é o P2
não ter câmera nem armas próprias, compensado pela mira assistida e
pelo retorno rápido ao lado do P1. Isolar a partida (em vez de criar
recorde coop) protege o progresso solo e mantém BH2/dia comparáveis,
como nas fatias anteriores.

## Lista: fechada

- [x] Apresentação limpa (v1.5.0).
- [x] Modding JSON declarativo de sessão (v1.5.0).
- [x] Procedural semeado (v1.5.1).
- [x] Workers com fallback (v1.5.1).
- [x] Coop local (v1.5.2).

**A lista inteira (itens 0–54 + meta de draws) está aplicada.**
Resta apenas o que automação não prova: teste em aparelho real
(Pointer Lock, toque, gamepad físico — inclusive o segundo controle
do coop e a sensação de jogar a dois —, FPS, PWA instalado e os
cenários `?test=boot/perf/pwa` no aparelho), registrado na matriz de
`TESTES-MANUAIS.md`.

## Verificação

- Base v1.5.1 antes da edição: smoke 1231/1231 e gates estáticos
  verdes.
- v1.5.2: `node build.js` gerou `jogo-fps-3d.html` e `index.html`
  idênticos.
- `npm run release:static` verde: build `--check`, sintaxe final,
  smoke **1255/1255** (grupo novo da fatia 3: 24/24), perf estático
  e PWA estático/simulação.
- Travas estáticas novas em `tests/smoke.js`: caixa/placa do coop,
  congelamento no `startGame`, isolamento, avatar só em coop,
  entrada dividida, segundo controle e passo do probe; as travas da
  fatia 1 foram migradas pro guarda `runIsolated()`.
- Draws: **não remedidos em navegador** nesta fatia (sem
  Chrome/Chromium neste ambiente, como nas entregas anteriores). O
  argumento é estrutural e declarado: no solo o avatar está
  invisível (zero draw novo, meta da v1.4.9 intacta) e no coop o
  custo é o avatar de 11 malhas; os tetos por subsistema e o
  `targetDrawCalls:249` do perf estático seguem exigidos. A
  auditoria automática capturou menu desktop/celular; o passo novo
  `coop-local` do probe `?test=boot` (avatar ao lado, vida do
  inimigo +35%, tiro do P2, guardas, queda e retorno) ainda precisa
  de uma execução completa em navegador/aparelho.
- `vercel.json` confirmado na raiz do projeto e incluído no zip
  (`buildCommand: npm run build`, `outputDirectory: "."`).
