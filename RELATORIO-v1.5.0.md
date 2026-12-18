# BUG HUNTER v1.5.0 — Relatório técnico

Item 54, fatia 1: **modo apresentação** + **modding JSON de sessão**.
Autorização: Henrique pediu para aplicar a lista na ordem que Muse achasse
melhor e depois mandou continuar de onde parou. A meta de draws já estava
fechada na v1.4.9 (onda cheia 199,7), então esta entrega abriu o item 54
pelos dois subitens mais fáceis e de menor risco.

## Ordem das atividades

1. Leitura do estado v1.4.9: `CHECKLIST.md`, `ROADMAP.md`,
   `ATUALIZACOES.txt`, fontes em `src/`, testes e `vercel.json`.
2. Base registrada antes de editar: build `--check`, sintaxe final,
   smoke 1191/1191, perf estático e PWA estático verdes.
3. Escolha da fatia: apresentação (camada DOM) e mod JSON declarativo
   (regras puras + multiplicadores em pontos centrais). Procedural,
   workers e coop ficaram fora por tocarem seed/render, concorrência e
   entrada/câmera/HUD, respectivamente.
4. Regras puras do mod em `src/game/03d-regras-pwa-equipe-lod.js` e
   limites/modelo em `CONFIG.item54` (`src/game/01-config.js`).
5. Estado de sessão/partida em `src/game/12-estado.js`:
   `sessionMod`, `runMod`, `presentationMode` e guardas de isolamento.
6. Multiplicadores nos donos existentes: tiro/corpo a corpo/granada,
   spawn de inimigo, dano no jogador e `addScore`.
7. Fluxo em `src/game/21-fluxo.js` e loja/história em
   `src/game/16-missoes-loja.js`: congelar no `startGame`, ignorar em
   código BH2, tutorial sem mod e partida sem progresso salvo.
8. Interface: CSS/HTML da apresentação, botão nas configurações do
   menu/pausa, F8, caixa do mod no menu e handlers em
   `src/game/25-botoes-opcoes.js`.
9. Testes: grupo puro novo no smoke, travas estáticas em
   `tests/smoke.js` e passo `apresentacao-mod-json` no probe
   `?test=boot`.
10. Build do arquivo único, `release:static`, cópia idêntica para o
    artefato, auditoria visual desktop/celular, documentação e zip.

## O que foi entregue

### 1. Modo apresentação

- Liga/desliga nas configurações do menu e da pausa, ou com **F8**.
- Jogando: HUD, controles touch, toast de conquista e números de dano
  somem; entram barras pretas de letterbox e um botão discreto
  “APRESENTAÇÃO · SAIR (F8)” acima da área segura inferior.
- Menu, pausa, loja e game over voltam ao normal sem desligar a
  escolha da sessão; ao retomar, a camada limpa volta.
- Não pausa o jogo, não solta Pointer Lock, não muda entrada, câmera,
  cena nem pós-processamento. É DOM/CSS, portanto não cria draw WebGL.
- `prefers-reduced-motion` remove as transições das barras/botão.

### 2. Modding JSON de sessão

Caixa **🧩 MOD JSON DA SESSÃO** no menu, com modelo preenchível:

```json
{
  "format": "bug-hunter-mod",
  "version": 1,
  "name": "Arena pesada",
  "multipliers": {
    "weaponDamage": 1.25,
    "enemyHp": 1.5,
    "enemySpeed": 0.9,
    "enemyDamage": 1.1,
    "score": 1.5
  }
}
```

- Formato/versão próprios, teto de 32.768 caracteres, nome saneado
  (40 caracteres) e somente números finitos.
- Faixas com clamp e aviso: dano das armas 0,25–3x; vida dos inimigos
  0,25–4x; velocidade dos inimigos 0,5–1,75x; dano dos inimigos
  0–3x; pontos 0–3x.
- Campo desconhecido é ignorado e declarado. JSON quebrado,
  formato/versão errados, ausência de `multipliers` ou multiplicador
  não numérico recusam o mod inteiro — nada aplica pela metade.
- Vale só na sessão/aba e congela no início da partida. Trocar ou
  remover pelo menu não muda a partida em curso.
- Dano das armas cobre as 6 armas, corpo a corpo e granada; barril e
  dano próprio não viram “dano de inimigo”. Vida/velocidade só valem
  para inimigo de partida real, não ator do menu nem alvo de tutorial.
- Partida com mod é laboratório: sem recorde, ranking, desafio do dia,
  progresso de história, conquistas, lifetime, comparação de
  execuções, replay/código BH2 nem compra de skin permanente.
  Pressão adaptativa desliga para não somar ajuste escondido.
- Código BH2 aceito ignora o mod para a comparação continuar justa;
  tutorial jogável também roda sem mod. Nada do mod entra no save.

## Conceitos praticados

- **Regras puras testáveis**: parse/saneamento/resumo do mod e decisão
  da camada de apresentação fora do DOM, extraíveis pelo smoke.
- **Validação defensiva de entrada do jogador**: formato versionado,
  teto de tamanho, tipos, números finitos, clamp com aviso e recusa
  atômica.
- **Snapshot de configuração**: escolha da sessão separada da cópia
  congelada da partida (`sessionMod` × `runMod`).
- **Isolamento de progresso**: guardas nos donos de recorde, ranking,
  dia, história, conquistas, lifetime, replay e skin permanente.
- **Camada visual por estado**: CSS condicionado a
  `body.presentationMode:not(.overlayOpen)`, sem novo estado de jogo.
- **Pontos centrais de multiplicação**: spawn, dano e score existentes,
  sem caminhos paralelos de gameplay.
- **Acessibilidade de entrada**: F8 não dispara digitando em
  input/textarea/select/contentEditable; botão de saída só é focável
  quando visível.

## Justificativa da lógica

Apresentação e mod JSON eram os subitens com maior valor por risco:
um não toca renderização nem simulação; o outro é declarativo, sem
executar código do jogador e sem persistência. A alternativa de salvar
o mod no perfil foi recusada porque contaminaria recorde e progresso;
a de aplicar ao vivo na partida foi recusada porque mudaria inimigos
já nascidos e quebraria a leitura do resultado. Congelar no
`startGame` mantém a partida coerente do primeiro ao último spawn.
Ignorar o mod em BH2 preserva a promessa do código assíncrono: mesma
fila, mesma meta, comparação justa.

## Item 54: feito e restante

Feito nesta fatia:

- [x] Modo apresentação.
- [x] Modding JSON declarativo de sessão.

Restante, do mais fácil ao mais difícil:

1. **Procedural semeado** — variação determinística de arena/eventos
   sem quebrar seed, BH2, colisores nem a meta de draws.
2. **Workers com fallback** — tirar trabalho do loop principal sem
   quebrar single-file offline, `file://` nem aparelhos sem worker.
3. **Coop local** — segundo jogador, entrada, câmera/HUD, dano,
   respawn e balanceamento; é o subitem mais invasivo.

## Verificação

- Base v1.4.9 antes da edição: smoke 1191/1191 e gates estáticos
  verdes.
- v1.5.0: `node build.js` gerou `jogo-fps-3d.html` e `index.html`
  idênticos (1.801.030 bytes; gzip 497.486).
- `npm run release:static` verde: build `--check`, sintaxe final,
  smoke **1209/1209** (grupo novo do item 54: 18/18), perf estático e
  PWA estático/simulação.
- Draws: a fatia não altera cena, materiais, batches, pós nem
  viewmodel; apresentação é DOM e mod é aritmética em spawn/dano/score.
  Os tetos e a meta `<250` da v1.4.9 permanecem declarados e o perf
  estático continua exigindo `targetDrawCalls:249`. Medição nova de
  draws em navegador não foi refeita nesta fatia.
- Auditoria do artefato capturou menu desktop e celular em v1.5.0 sem
  erro de console na sessão de probe; a auditoria automática estourou
  o timeout de 180 s ao fechar o navegador (mesma família de limite
  já registrada em entregas anteriores), então o probe completo
  `?test=boot` com o passo novo ainda precisa de uma execução em
  navegador/aparelho para fechar a prova runtime.
- Não verificado em aparelho físico: sensação do F8/letterbox no
  realme/PC, Pointer Lock com apresentação ligada e FPS real. Isso
  continua sendo teste manual do Henrique.
- `vercel.json` confirmado na raiz do projeto e incluído no zip
  (`buildCommand: npm run build`, `outputDirectory: "."`).
