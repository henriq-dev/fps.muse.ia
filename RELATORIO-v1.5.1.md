# BUG HUNTER v1.5.1 — Relatório técnico

Item 54, fatia 2: **procedural semeado** + **workers com fallback**.
Autorização: Henrique pediu para aplicar a lista na ordem que Muse
achasse melhor e depois mandou continuar. A fatia 1 (v1.5.0) entregou
apresentação + mod JSON; esta entrega os dois subitens seguintes, na
ordem do mais fácil ao mais difícil. Resta só o coop local.

## Ordem das atividades

1. Leitura do estado v1.5.0: `CHECKLIST.md`, `ROADMAP.md`,
   `ATUALIZACOES.txt`, fontes em `src/`, testes e `vercel.json`.
2. Base registrada antes de editar: `release:static` verde, smoke
   1209/1209.
3. Desenho da fatia: procedural reposicionando barris/vidros
   instanciados que já existem (zero objeto/draw novo), com a seed da
   partida como fonte — assim BH2 e desafio do dia reproduzem o mesmo
   layout em vez de quebrarem. Worker só pré-computa o que é puro
   (plano de onda e layout), com fallback síncrono idêntico.
4. Regras puras em `src/game/03d-regras-pwa-equipe-lod.js`
   (`layoutSeedForRun`, `layoutVariantCode`, `proceduralLayout`,
   `validWavePlanResult`, `validLayoutResult`) e parâmetros em
   `CONFIG.item54.procedural`/`worker` (`src/game/01-config.js`).
5. Aplicação em `src/game/06-mapas.js`: itens/obstáculos/zonas por
   mapa, grupo+x/z+colisor andando juntos, grade de colisão
   remontável (`rebuildColliderGrid`) e instâncias por matriz local
   (grupo × local no sync).
6. Worker em `src/game/17-ondas.js`: fonte montada serializando as
   mesmas funções puras (`toString`) + recorte do CONFIG; prefetch de
   layouts e das próximas 2 ondas no `startWave`; `takeWavePlan`
   consome o cache ou calcula síncrono.
7. Fluxo: feed com o código do layout no `startGame`, layout do mapa
   de destino no `switchMap` (elevador), layout original restaurado
   no menu/game over, código na pausa e status no diagnóstico.
8. Interface: caixa 🧬 ARENA PROCEDURAL + WORKER no menu com status
   ao vivo; nota do desafio BH2 atualizada (mesma fila **e** mesmo
   layout).
9. Testes: grupo puro novo no smoke (22 asserções), travas estáticas
   em `tests/smoke.js`, passo `procedural-worker` no probe
   `?test=boot` e simulação do worker em Node executando a fonte
   serializada real.
10. Build do arquivo único, `release:static`, cópia idêntica para o
    artefato, auditoria visual, documentação e zip.

## O que foi entregue

### 1. Procedural semeado

- Cada partida reposiciona **barris e vidros dos 4 mapas** a partir
  da **seed da partida** (`runSeed`): mesma seed, mesmo layout, em
  qualquer aparelho. O layout é estável durante a partida inteira
  (por mapa) e muda na próxima partida/seed.
- **Código BH2 reproduz o layout** junto com a fila de ondas, porque
  a seed viaja no código. **Desafio do dia** deriva o layout da
  data: todo mundo joga no mesmo layout naquele dia, como já
  acontecia com a fila. Menu e tutorial ficam no layout original.
- Candidato sorteado em anel (barril 1,2–3,4 m; vidro 0,8–2,2 m) e
  validado: dentro da arena, longe de portal (3,2 m), objetivo
  (3,4 m), elevador (3,0 m), pad de pickup (2,2 m) e nascimento do
  jogador, sem encostar em colisor estático nem em item já colocado.
  Sem candidato válido em 8 tentativas, o item fica onde nasceu —
  posição original é sempre segura.
- Vidro de fachada da Rua Neon **não se move** (pertence ao prédio);
  os barris da rua se movem normalmente.
- Grupo, posição lógica, colisor, grade espacial de colisão, proxy
  de tiro e instância visual andam juntos. Quebrar vidro, explodir
  barril, restaurar na onda seguinte, elevador e loja seguem os
  caminhos de sempre.
- Código curto do layout (ex.: `L-8K2QX`) no feed da largada, na
  pausa e no diagnóstico — dá pra comparar layout sem colar seed.
- Nenhum objeto, colisor ou draw novo: são os mesmos barris/vidros
  instanciados da v1.4.8, só em outro lugar.

### 2. Workers com fallback

- Um **Web Worker de Blob** (dentro do arquivo único, offline, sem
  rede) pré-computa o **plano das próximas 2 ondas** e os **layouts
  dos 4 mapas** fora do loop principal, a cada `startWave`.
- A fonte do worker é montada **serializando as mesmas funções
  puras do jogo** (`Function.prototype.toString`) mais o recorte do
  `CONFIG` que elas leem — não existe cópia manual pra
  dessincronizar quando o balanceamento mudar.
- O gameplay **nunca espera a thread**: `startWave` e a aplicação do
  layout usam o cache se ele chegou; se não chegou, calculam
  síncrono com as mesmas funções, resultado idêntico.
- Sem `Worker`/`Blob`, erro na thread, `postMessage` recusado,
  resposta fora do formato (validada por `validWavePlanResult`/
  `validLayoutResult`) ou **timeout de 1,5 s** desligam o worker
  pela sessão e o caminho síncrono assume — inclusive em `file://`
  e em iframe que bloqueia blob.
- Status visível na caixa 🧬 do menu e no diagnóstico
  (`WORKER n/n jobs · ms · FB n`), com o motivo quando desligado.
- Nada do layout nem do worker entra no save; recorde, ranking,
  história, conquistas e replay não mudam de regra.

## Conceitos praticados

- **Determinismo por seed compartilhada**: a mesma seed que já
  definia a fila de ondas agora define o layout, então BH2/dia
  ganham reprodutibilidade em vez de perdê-la.
- **Geração procedural com validação**: sorteio em anel + rejeição
  por restrições (zonas, obstáculos, itens colocados) + fallback
  para a posição autoral — variação sem quebrar arena, spawn nem
  objetivo.
- **Matriz local × grupo**: instância visual desacoplada da posição
  do grupo, permitindo mover interativos instanciados sem
  reconstruir conjuntos nem gastar draw.
- **Grade espacial remontável**: índice de colisão refeito a partir
  das posições atuais quando o layout muda entre partidas.
- **Worker como otimização, não fonte de verdade**: prefetch
  assíncrono com cache por chave, validação defensiva da resposta,
  timeout com desligamento e fallback síncrono bit a bit idêntico.
- **Serialização de funções puras**: uma única implementação roda
  na thread principal e no worker, eliminando deriva entre os dois
  caminhos.
- **Observabilidade**: código do layout e estatísticas do worker
  (jobs, ms, fallbacks, motivo de desligamento) visíveis pro
  jogador/testador, sem esconder quando o fallback assumiu.

## Justificativa da lógica

Procedural e worker eram os subitens seguintes na ordem de risco.
A alternativa de gerar geometria nova (caixas de cobertura
procedurais) foi recusada nesta fatia: custaria draw novo, colisores
novos e risco de navegação da IA, para um ganho visual parecido com
o de reposicionar barris/vidros — que já são os elementos táticos da
arena (explosivo e cobertura quebrável). Derivar o layout da seed
existente, em vez de criar um modo opt-in isolado dos recordes, foi
deliberado: a fila de ondas já varia por seed e conta para recorde;
o layout seguir a mesma regra mantém BH2/dia justos e comparáveis,
sem criar uma segunda classe de partida. O worker pré-computa só
funções puras porque são as únicas cujo resultado é idêntico fora da
thread principal e validável na volta; física, IA e renderização
continuam no loop, onde o estado vivo mora. Fallback síncrono
idêntico (e não "esperar o worker") garante que aparelho sem worker,
`file://` e iframe restrito jogam exatamente o mesmo jogo.

## Item 54: feito e restante

Feito até aqui:

- [x] Modo apresentação (v1.5.0).
- [x] Modding JSON declarativo de sessão (v1.5.0).
- [x] Procedural semeado (v1.5.1).
- [x] Workers com fallback (v1.5.1).

Restante:

1. **Coop local** — segundo jogador, entrada, câmera/HUD, dano,
   respawn e balanceamento; é o subitem mais invasivo e o último da
   lista.

## Verificação

- Base v1.5.0 antes da edição: smoke 1209/1209 e gates estáticos
  verdes.
- v1.5.1: `node build.js` gerou `jogo-fps-3d.html` e `index.html`
  idênticos (1.820.639 bytes; gzip 504.064).
- `npm run release:static` verde: build `--check`, sintaxe final,
  smoke **1231/1231** (grupo novo da fatia 2: 22/22), perf estático
  e PWA estático/simulação.
- Worker provado em Node executando a **fonte serializada real**
  (`computeWorkerSource`) num contexto isolado: plano das ondas
  1/4/5/7/12/20, plano do desafio do dia e layout idênticos ao
  cálculo síncrono, fila e evento inclusive.
- Draws: a fatia não cria objeto, material, conjunto de instâncias
  nem passe novo — reposiciona os mesmos barris/vidros instanciados
  da v1.4.8 (matriz local × grupo no sync). Os tetos por subsistema
  e a meta `<250` da v1.4.9 (onda cheia 199,7) seguem declarados e o
  perf estático continua exigindo `targetDrawCalls:249`. Medição de
  draws em navegador **não foi refeita** nesta fatia: o Chrome
  headless local não sobe neste ambiente (política WebGL do
  sandbox) e a auditoria automática estourou o timeout de 180 s ao
  fechar o navegador, como nas entregas anteriores — as capturas
  desktop/celular saíram (menu v1.5.1 sem regressão visível, sem
  erro de console na sessão de probe).
- O passo novo `procedural-worker` do probe `?test=boot` (layout
  aplicado/determinístico/restaurado + job real do worker ou
  fallback idêntico) ainda precisa de uma execução completa em
  navegador/aparelho para fechar a prova runtime, junto com a
  sensação do layout novo e do FPS real no realme/PC.
- `vercel.json` confirmado na raiz do projeto e incluído no zip
  (`buildCommand: npm run build`, `outputDirectory: "."`).
