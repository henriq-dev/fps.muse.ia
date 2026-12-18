# BUG HUNTER — fontes em módulos (item 51, v1.3.2; peso e PWA no item 52, v1.3.3; index.html de deploy na v1.3.4; validação e probe na v1.3.5; performance/PWA na v1.3.6;
divisão dos módulos 03/27 e matriz manual na v1.3.7;
robustez de save/importação e revisão de innerHTML na v1.3.8;
leitura de arena/objetivos e causa predominante na v1.3.9;
tutorial jogável e função clara por arma na v1.4.0;
pressão da arena e comparação de execuções na v1.4.1;
correção do spawn de chefões e gates de release na v1.4.2;
pacote visual 1 na v1.4.3;
meta de draws fatias 1-3 nas v1.4.7-v1.4.9, <250 fechada;
item 54 fatia 1 na v1.5.0: apresentação + mod JSON de sessão;
item 54 fatia 2 na v1.5.1: procedural semeado + worker com fallback;
item 54 fatia 3 na v1.5.2: coop local de tela compartilhada — lista fechada)

O jogo entregue continua sendo **um HTML só, offline** —
gerado com dois nomes de conteúdo idêntico: `jogo-fps-3d.html`
(nome histórico do arquivo único) e `index.html` (o nome que
Vercel/Netlify servem na raiz do deploy, sem precisar digitar
o nome do arquivo na URL). Desde a v1.3.2 o desenvolvimento
acontece nestas fontes separadas e o `build.js` (na raiz do
projeto) remonta o arquivo único na ordem do manifesto. Desde
a v1.3.3 ele também enxuga o gerado (comentários e indentação
fora, linhas e nomes preservados — o peso antes/depois sai no
terminal) e gera os arquivos opcionais do PWA ao lado do HTML.

## Como trabalhar

```sh
node build.js            # gera jogo-fps-3d.html + index.html + PWA
node build.js --check    # confere os dois HTML e o PWA nas fontes
node tests/validate-final-syntax.js  # sintaxe do artefato final + IDs
node tests/smoke.js      # autoteste extraído do HTML gerado
node tests/performance-scenarios.js --static  # perfis declarados
node tests/pwa-offline.js --static  # PWA estático + simulação do SW
node tests/performance-scenarios.js  # mede no Chrome headless
node tests/pwa-offline.js --browser  # PWA + reload offline no Chrome
```

Ou, com o `package.json` da raiz (sem dependências, só atalhos):
`npm run build`, `npm run check`, `npm run syntax`,
`npm run smoke`, `npm run perf:static`, `npm run pwa`,
`npm run perf`, `npm run pwa:browser`, `npm run release` e
os dois gates de release (v1.4.2, auditoria v1.4.1):

- **`npm run release:static`** — gate sem navegador:
  `build --check` + sintaxe final + smoke + perf estático +
  PWA estático/simulação, nesta ordem. É o mesmo conteúdo do
  `npm run release` (alias mantido por compatibilidade).
  Prova build/lógica/declarações; **não** prova runtime em
  navegador (foi assim que o spawn de chefão quebrado passou
  na v1.4.1).
- **`npm run release:browser`** — gate com Chromium:
  `release:static` + `node tests/performance-scenarios.js`
  (medição real dos 3 perfis, incluindo o palco do chefão) +
  `node tests/pwa-offline.js --browser`. Qualquer cenário com
  `status: fail` faz o script sair com código ≠ 0 e derruba o
  gate, mesmo que os demais perfis passem; meta de draws não
  atingida continua reportada sem derrubar (medição completa
  ≠ meta atingida; `--strict-targets` no perf pra exigir a
  meta). Sem Chrome/Node ≥ 22 os scripts de navegador saem
  com código 2 e o gate **não** passa — ambiente mínimo usa o
  `release:static` e declara o limite, sem fingir medição.

Os scripts de navegador
pedem Chrome/Chromium (`CHROME_BIN` aponta o binário) e
Node >= 22 pelo WebSocket global do CDP; sem isso eles
saem com código 2 e dizem o roteiro manual, sem fingir
medição.

Edite as fontes em `src/`, gere, valide na ordem acima e só
então jogue/entregue o HTML. Não edite o `jogo-fps-3d.html`
nem o `index.html` gerados na mão: a próxima geração apaga a
edição (e o `--check` acusa a diferença).

**Sintaxe: não rode `node --check src/game/*.js`.** Os módulos
de `src/game/` são fragmentos concatenados dentro de uma IIFE
(`00-prelude.js` abre, `28-validacao-performance-pwa.js` fecha), então
isolados eles não são programas válidos e o `--check` neles dá
falso erro. Quem valida a sintaxe que vai pro navegador é o
`tests/validate-final-syntax.js`: ele extrai cada bloco
`<script>` do HTML gerado (vendor + jogo), roda `node --check`
neles e ainda confere IDs duplicados e referências literais
`$("...")`/`getElementById("...")`/`querySelector("#...")`
contra os IDs do documento.

**Probe de boot e partida no navegador (v1.3.5; sequência
completa na v1.3.6):** abra o jogo com `?test` na URL
(ex.: `index.html?test`) pra rodar, nesta ordem, probe de
boot/partida + cenários de performance + cenário de PWA;
`?test=boot`, `?test=perf` e `?test=pwa` isolam cada um.
Além da suíte pura do `?smoke`, o probe joga uma sequência
curta e determinística
pelos caminhos reais — boot sem exceção, menu visível, renderer/
cena/primeiro frame, início de partida, spawn da onda, tiro com
dano e morte, coleta de pickup, pausa/retomada, save gravado e
relido, game over e retorno ao menu — registrando
`window.onerror`, `unhandledrejection` e perda de contexto
WebGL. O resultado estruturado sai no painel, no console e em
`window.__bugHunter.probe.result()` (com `done: true` no fim;
`window.__bugHunterProbeResult` é o mesmo objeto), então uma
automação espera esse sinal em vez de depender de dump do DOM
com o loop rodando. O save do jogador é guardado antes e
restaurado byte a byte no fim (inclusive apagar a chave se ela
não existia), com a restauração conferida como passo do
resultado. Durante a sequência o probe usa qualidade gráfica
baixa (palco declarado: em WebGL por software o frame leva
segundos e o spawn natural demoraria minutos de relógio) e
devolve a qualidade do jogador no fim. O probe não prova Pointer Lock real, toque, gamepad,
áudio audível, instalação do PWA nem FPS em aparelho físico —
isso continua sendo teste manual no aparelho.

**Cenários de performance reproduzíveis (v1.3.6):**
`index.html?test=perf` (ou `node
tests/performance-scenarios.js`, que serve a pasta e abre
esse endereço num Chrome headless) mede três perfis fixos
declarados em `CONFIG.validation.perf`, todos em qualidade
**Alta, 1280×720, pixelRatio 1**, com 6 frames de
aquecimento descartados e 30 frames reais amostrados:

| Perfil | Palco declarado | Meta de draws |
| --- | --- | ---: |
| Menu sem combate | Datacenter (mapa 0), onda 0, 5 atores do menu, câmera fixa da órbita em (24.5, 9.5, 0), FOV 66 | ≤ 220 |
| Onda cheia no mapa mais pesado | Rua Neon (mapa 1), onda 12, 11 vivos (2 bug, 2 bot, 2 drone, vírus, explosivo, atirador, invisível, bruto) todos à vista, câmera do jogador em (120, 1.62, 20), FOV 75 | ≤ 249 (**< 250**) |
| Chefão com efeitos/projéteis | Datacenter (mapa 0), onda 10, ROBÔ CEO 500 em fase 2 com escudo + 5 de escolta, 18 orbes, 240 partículas, 12 traçantes e 2 projéteis amigos repostos no palco, câmera em (0, 1.62, 13.8), FOV 75 | ≤ 320 |

Inimigos e efeitos são repostos nas posições declaradas a
cada frame amostrado (velocidade/cooldown travados) pra
composição não sair de vista: é palco de render/update
reproduzível, não partida simulada. O resultado estruturado
sai no painel, no console e em
`window.__bugHunterPerfResult` (`done: true` no fim), com
draw calls por passe (total, cena residual, sombra média e
pico, pós, arma/viewmodel, inimigos/efeitos), triângulos,
geometrias, frame time médio/mediano/p95, FPS, contagem de
entidades, meta por perfil e ambiente (viewport,
pixelRatio, toque, WebGL por software ou hardware). O save
do jogador é guardado antes e restaurado byte a byte no
fim, conferido como passo do resultado. **Medição completa
e meta atingida são separadas**: o script sai 0 com a
medição completa mesmo se uma meta cair (use
`--strict-targets` pra transformar meta perdida em falha).

**Números registrados e limite honesto:** a meta de
**< 250 draws com onda cheia toda à vista FECHOU na
v1.4.9** (fatia 3: emissivo por vértice, batch de escopo
do inimigo por papel e fusão de papel de skin da arma).
Mesmo protocolo `?test=perf`, 30/30 amostras, 5/5 passos
(WebGL por software; raster 640×360 no harness local só
pra velocidade, como na v1.4.8 — draws não dependem de
resolução): menu 219→**168**, onda cheia 269,5→**199,7**
(cena 67, sombra 10,7, pós 11, arma 13, inim/fx 98;
dominante inimigos/FX) e chefão 279,4→**206,7**. O pior
caso histórico era 451–511 draws (v1.3.0). Draws/
triângulos/geometrias medidos em
WebGL por software são comparáveis entre versões; frame
time/FPS de software **não** provam desempenho em aparelho
físico — isso só a mesma execução no aparelho prova, e o
resultado marca `softwareGL` pra não misturar os dois.

**Item 54, fatia 1 (v1.5.0): apresentação + mod JSON.**
Apresentação (configurações do menu/pausa ou **F8**) é só
camada DOM: jogando, HUD/toque/toast/números de dano somem,
entram barras de letterbox e um botão discreto de saída;
menu/pausa/loja voltam ao normal sem desligar a preferência
da sessão. Não pausa, não solta Pointer Lock e não toca na
cena — draws WebGL não mudam. Mod JSON (menu, caixa
🧩 MOD JSON DA SESSÃO) é declarativo e validado: formato
`bug-hunter-mod`, versão 1, nome curto e cinco
multiplicadores clampados (`weaponDamage` 0,25–3,
`enemyHp` 0,25–4, `enemySpeed` 0,5–1,75, `enemyDamage`
0–3, `score` 0–3). Vale só na sessão/aba, congela no
`startGame` e a partida vira laboratório: sem recorde,
ranking, desafio do dia, progresso de história, conquistas,
lifetime, comparação, replay/código BH2 nem compra de skin
permanente; pressão adaptativa desliga e código BH2 aceito
ignora o mod.

**Item 54, fatia 2 (v1.5.1): procedural semeado + worker.**
O layout da arena sai da seed da partida: barris e vidros
que já existem (instanciados desde a v1.4.8, zero draw
novo) são reposicionados por mapa com validação contra
colisores estáticos, portais, objetivo, elevador e pads —
candidato inválido não nasce e o item fica onde estava.
Código BH2 reproduz o mesmo layout (a seed viaja no
código) e o desafio do dia deriva o layout da data, igual
pra todo mundo naquele dia; menu e tutorial ficam no
layout original e vidro de fachada da Rua Neon não sai do
prédio. O código do layout (ex.: `L-8K2QX`) aparece no
feed, na pausa e no diagnóstico. Um Web Worker de Blob
(single-file, offline) pré-computa plano das próximas
ondas e layouts serializando as mesmas funções puras do
jogo; sem suporte, com erro, resposta inválida ou timeout
de 1,5 s, o cálculo síncrono idêntico assume e o worker
desliga pela sessão — o gameplay nunca espera a thread.
Status na caixa 🧬 do menu e no diagnóstico.

**Item 54, fatia 3 (v1.5.2): coop local — lista fechada.**
Segundo técnico **no mesmo aparelho e na mesma tela**: o P2
é um avatar no mundo (câmera, HUD principal, loja, elevador
e game over continuam do P1; tela dividida foi recusada
porque dobraria os passes de render e quebraria a meta de
draws da v1.4.9). Entrada: setas + `.` atira + `/` dash +
`Enter` pula, ou o **segundo** controle conectado
(analógico esquerdo move, direito mira, RT atira, B dash,
A pula; com um controle só, ele continua do P1). Movimento
e mira são relativos à câmera do P1 e o tiro trava no
inimigo mais próximo no cone/alcance com linha de visão
(camuflado fora da mira; P2 não quebra vidro/barril). Vida
própria com queda e retorno ao lado do P1 em 8 s (60%,
proteção de 2 s, P1 perto revive 3× mais rápido),
regeneração fora de combate, pamonha do P2 cura o P2 e o
item de vida da loja é da equipe (revive). ~45% dos
inimigos perseguem o P2 (chefão fica no P1), orbe/corpo a
corpo/pavio/pisada/explosão acertam os dois, inimigos com
+35% de vida e pressão desligada. Opt-in de sessão na
caixa 👥 do menu, congela no `startGame`, código BH2 e
tutorial ignoram, e a partida fica isolada de
recorde/ranking/dia/história/conquistas/lifetime/
comparação/replay/BH2/skin pelo guarda único
`runIsolated()` (mod OU coop). Custo de render só no coop:
avatar de 11 malhas (4 com sombra); no solo o grupo fica
invisível e o custo é zero. **Com a v1.5.2 a lista inteira
(itens 0–54 + meta de draws) fecha**; resta teste em
aparelho real.

## Mapa das fontes

| Arquivo | O que é |
| --- | --- |
| `src/00-head.html` | doctype, meta, ícone e todo o CSS |
| `src/01-body.html` | HUD, overlays (menu, pausa, loja, game over) e botões mobile |
| `src/vendor/three-r186.min.js` | Three.js r186 minificado (MIT), incorporado |
| `src/game/00-prelude.js` | abertura da IIFE + mapa de seções |
| `src/game/01-config.js` … `28-validacao-performance-pwa.js` | as 28 seções numeradas do script do jogo, na ordem real do arquivo (28 = cenários de performance/PWA da v1.3.6) |
| `src/game/03a…03d-*.js` | seção 03 dividida na v1.3.7: regras puras de save/desafio (03a), perfil/controles/história (03b), migração/persistência do save (03c) e PWA/equipe/LOD (03d) — mesma ordem de concatenação |
| `src/game/27a…27c-*.js` | seção 27 dividida na v1.3.7: autoteste puro (27a), probe de boot/partida (27b) e inicialização + gancho `?test` (27c) |
| `TESTES-MANUAIS.md` (raiz do projeto) | matriz de aparelhos reais pra preencher à mão: PC, notebook, Android entrada/intermediário, iPhone e gamepad, com cenários `?test=boot/perf/pwa`, Pointer Lock, toque, áudio e PWA |
| `src/99-tail.html` | fechamento do body/html |
| `src/pwa/` | modelos do PWA opcional: manifest, service worker e ícone SVG |

As seções do jogo dependem da ordem (constantes e modelos são
criados antes do estado e do loop). O manifesto com a ordem fica
no `build.js`; não reordene um módulo sem conferir quem usa o
que ele define. Subseções (05.1, 06.2, 12.1…) vivem dentro do
arquivo da seção-mãe — exceto 03 e 27, divididas em submódulos
a/b/c/d na v1.3.7 só por responsabilidade, sem mudar
comportamento: a concatenação na ordem do manifesto reproduz o
HTML anterior byte a byte (fora a string de versão), o que o
`build --check` + smoke provam a cada entrega. A suíte do 27a
segue grande porque `runSmokeTests` é uma função só; dividi-la
exige mexer no extrator do `tests/smoke.js` e ficou pra depois.

**Testes em aparelho real:** o que a automação não prova
(Pointer Lock, toque, gamepad, áudio audível, PWA instalado,
FPS físico) se registra na matriz de `TESTES-MANUAIS.md`, na
raiz do projeto — uma linha por aparelho/sessão, com os
cenários `?test=boot`, `?test=perf` e `?test=pwa` rodados no
próprio aparelho.

## Regras que o build protege

- Nenhum módulo pode conter `</script>` (fecharia o bloco no
  navegador) — o build falha antes de gerar.
- O HTML gerado não pode referenciar rede externa
  (`src`/`href` http) — o jogo é single-file offline.
- `node tests/smoke.js` extrai CONFIG, tabelas e funções puras
  do HTML gerado e roda a mesma suíte do `?smoke` no navegador.
- `node tests/validate-final-syntax.js` valida a sintaxe do
  script final concatenado (não dos módulos isolados) e os IDs
  do HTML contra as referências literais do jogo.
- `node tests/performance-scenarios.js --static` confere os
  três perfis declarados; sem `--static`, mede no Chrome.
- `node tests/pwa-offline.js --static` confere manifest,
  ícones, precache e diagnóstico, e simula o service worker
  gerado (instalação, falha opcional/crítica, troca de
  versão, fetch offline); `--browser` roda o cenário e o
  reload offline num Chrome real.

## Deploy e PWA instalável (opcional, v1.3.3; index.html na v1.3.4)

O HTML solto continua sendo o jogo completo: abrir o
`jogo-fps-3d.html` (ou o `index.html`) do disco joga offline,
sem buscar nada. Pra **hospedar** (Vercel, Netlify ou qualquer
host estático), suba estes arquivos **juntos, na mesma pasta**
(na raiz do deploy), mantendo os nomes:

- `index.html` (o jogo; é o que a raiz do deploy abre e pra
  onde apontam o `start_url`/`id` do manifest)
- `jogo-fps-3d.html` (o mesmo conteúdo, nome histórico — link
  antigo continua funcionando e o service worker guarda os
  dois no precache)
- `manifest.webmanifest`
- `sw.js`
- `icon-192.png` e `icon-512.png` (o `icon.svg` é bônus)

Aí o navegador pode oferecer a instalação e aparece o botão
**Instalar** no menu; depois de instalado, o service worker
guarda o jogo em cache e ele abre offline. Sem hospedar os
arquivos do PWA, nada quebra: o jogo nem tenta registrá-los
fora de http(s)/topo de página. Se eles faltarem no servidor,
o jogo segue normal, mas a falha **não é silenciosa em
desenvolvimento** (v1.3.6): registro e precache registram
diagnóstico (`pwaDiagnostics` no gancho `?test`, aviso no
console em modo de teste e no console do service worker).
Item crítico do precache faltando (`index.html` ou
`manifest.webmanifest`) falha a instalação pra não mascarar
pacote incompleto; item opcional faltando (nome histórico,
ícones) é registrado e o resto instala.

**Cenário automático de PWA (v1.3.6):** hospedado em
http(s) no topo, `index.html?test=pwa` executa registro,
ativação/`controllerchange`, itens do cache da versão,
troca de versão (cache antigo sintético
`bug-hunter-v0.0.0-pwa-test` + novo worker ativando tem que
remover o antigo e manter o atual; depois o registro
canônico é restaurado) e abertura pelo cache sem rede
(`only-if-cached`), publicando
`window.__bugHunterPwaResult` com `done: true`. Fora de
http(s)/topo ou sem service worker, os passos saem como
**pulados com o motivo**, não como aprovados.
`node tests/pwa-offline.js --browser` faz o mesmo num
Chrome headless e ainda emula rede fora e recarrega a
página, provando a abertura offline de verdade.

**Aceite manual do PWA (aparelho real):**

1. Hospede os 7 arquivos acima na mesma pasta/raiz e abra
   a URL em https (ou `http://localhost`) no Chrome do
   Android ou do desktop. Confira a versão no menu.
2. Espere alguns segundos e recarregue uma vez: o service
   worker instala, ativa e passa a controlar a página
   (`index.html?test=pwa` mostra registro, controller e os
   5 itens do cache `bug-hunter-<versão>`).
3. Instale pelo botão **Instalar** do menu, se aparecer,
   ou pelo menu do navegador (Instalar app / Adicionar à
   tela inicial). Abra pelo ícone: tem que abrir em tela
   cheia/paisagem, sem barra do navegador.
4. Feche o app, ligue o modo avião (ou desligue Wi-Fi e
   dados) e abra de novo pelo ícone e pela URL: o jogo tem
   que abrir do cache, na mesma versão, e jogar offline.
5. Atualização: publique uma versão nova dos arquivos na
   mesma URL, abra online, espere e recarregue: a versão
   do menu troca, o cache antigo `bug-hunter-<versão
   anterior>` some (DevTools → Application → Cache Storage
   no desktop) e o passo 4 continua valendo offline.
6. Se algo falhar, abra `index.html?test=pwa` e leia o
   painel/console: falha de precache diz qual arquivo
   faltou; pacote sem `index.html`/`manifest.webmanifest`
   não instala de propósito. Pra recomeçar do zero,
   desinstale o app e limpe os dados do site no navegador.
7. Anote aparelho, navegador, versão e resultado de cada
   passo. Prompt de instalação é critério do navegador:
   não aparecer numa sessão não prova defeito do pacote se
   os passos 2 e 4 passam.


## Save, importação e innerHTML (v1.3.8)

**Limites declarados** (`CONFIG.save`): arquivo de importação
acima de **256 KiB** (`maxImportBytes`) é recusado antes de
ler/parsear; save guardado acima de `maxStoredChars` não é
parseado inteiro (só resgate de campos escalares legíveis);
listas/mapas do save (ranking, dias do desafio, skins, mapas
visitados, eventos de código) são varridos até
`maxScanEntries` (**512**) entradas — save legítimo fica muito
abaixo (5 ranks/dificuldade, 31 dias, 4 skins). A migração
(`migrateSettings`) só copia campos conhecidos, limita todo
número (recorde ≤ 1.000.000.000, inclusive `1e999`/`Infinity`,
que limita no teto em vez de zerar; sens/FOV/mira não-finitos
caem no padrão), aceita booleano só como booleano, saneia nome
(sem `<>&"'``\` e controle, ≤ 12 caracteres) e ignora campo
extra/`__proto__` sem poluir protótipo. Importação valida
formato, versões e presença de campo conhecido **antes** de
tocar no save atual; arquivo truncado, grande demais ou de
versão futura é recusado com o save atual intacto. Fixtures de
cada forma antiga do save (sem `v`, v2…v13) e os casos hostis
(JSON grande, extras, tipos errados, `NaN`/`Infinity` em
texto, nome com HTML/script, truncado) rodam no grupo
"save robusto e innerHTML" do smoke; save válido atual carrega
idêntico e migrar é idempotente.

**Regra de innerHTML:** dado do jogador, do save ou de código
importado **nunca** entra cru em `innerHTML` — vai por
`textContent` ou passa por `escapeHTML` (seção 02). Inventário
revisado na v1.3.8: **39 atribuições** no script do jogo —
9 limpando container (`innerHTML=""`), 2 genéricas internas
(`hudHTML`/`feed`, que só recebem template do próprio jogo) e
28 templates internos controlados (texto do jogo, tabelas
literais e números já saneados/formatados). Os pontos que
misturam dado do jogador escapam explicitamente: nome no
ranking (`renderRankList`), nome do desafio assíncrono (feed e
linha do game over), dica de morte/teclas do jogador
(`renderOverFeedback`, `applyKeyTokens`, tutorial). Não há
`outerHTML`, `insertAdjacentHTML` nem `document.write`. O
`tests/smoke.js` trava a contagem: uso novo de `innerHTML`
quebra o check e exige revisão + atualização deste inventário.

## Leitura de arena e causa predominante (v1.3.9)

**Objetivo sempre legível:** a placa superior mostra capítulo
(na História) + onda + evento da onda + modo/dificuldade numa
linha e inimigos restantes (ou contagem da intermissão/loja do
capítulo) na outra; a placa de missão logo abaixo mantém título
e descrição do objetivo com progresso. O texto sai da regra pura
`objectiveHudLines` (seção 03) e é escrito com `textContent`
(sem `innerHTML` novo — o inventário da v1.3.8 continua 39).
Placas um pouco mais opacas e texto com sombra curta; no celular
em paisagem as larguras são contidas (44–46vw) pra não invadir
vida/placar/radar.

**Indicadores de borda:** ameaça fora do campo de visão
horizontal ganha um triângulo pequeno na borda apontando pra
ela, com a distância em metros; pickup importante fora de tela
ganha um losango com símbolo (★ núcleo raro, ◆ peça da missão,
✚ pamonha com vida baixa, ☕ café sem munição/carga). Tetos em
`CONFIG.hud.edge`: no máximo **5 ameaças + 2 pickups**, alcance
23 m (36 m pra chefão/elite/marcado), atualização no ritmo do
radar (~11 Hz), pool fixo de 7 nós. Invisível camuflado não
aparece (igual ao radar) e pickup comum só entra quando importa
agora — sinal pequeno, forma + distância, sem glow exagerado.
No modo daltônico as cores viram laranja/amarelo (ameaça) e azul
(pickup), e a forma continua distinguindo os dois.

**Causa predominante no game over:** o dano recebido é somado
por fonte durante a partida (`recordDamageTaken`, só dano
efetivo — overkill do golpe fatal não infla quem derrubou;
granada/lança próprios contam como "sua própria explosão").
A tela de game over mostra quem deu o golpe final + dica (como
antes) e, abaixo, a causa predominante com % e total do dano
recebido, mais a dica contra essa fonte quando ela é outra.
Nada disso vai pro save: zera a cada partida.

## Tutorial jogável e função das armas (v1.4.0)

**Tutorial jogável (30–60s):** botão no menu (e nas
configurações do menu) entra numa sequência guiada na arena do
datacenter: mover → mirar e acertar alvo de treino → recarregar
(pente reposto pela metade) → dash → cafezinho → trocar de arma,
com as teclas remapeadas do jogador ou os botões touch atuais.
Os 3 alvos de treino (`CONFIG.tutorial.targets`, 34 de vida) não
atacam nem perseguem. Passo guiado não expira sozinho; pular é
pelo botão na dica, tecla **T** (só quando livre — remapeada, a
ação do jogador vence) ou pela pausa. Não é partida: sem onda,
loja, elevador, recorde, ranking, desafio, história, lifetime,
conquistas nem replay/código — concluir ou pular só marca
`tutorialDone`. Quem já viu não é forçado (entrada sempre
manual; o botão só ganha destaque pra quem nunca fez) e o mini
tutorial da primeira partida continua, agora com o passo de
trocar de arma e o mesmo botão de pular.

**Função clara por arma:** cada uma das 6 declara papel
(`role`/`roleShort` no `WEAPON_DEFS`) e a loja (seletor de
upgrades + detalhe da selecionada) e o HUD de troca (linha sob o
nome da arma equipada) mostram papel + números comparáveis
derivados dos dados reais — dano por tiro (escopeta mostra
`13×8`), cadência (1/intervalo), alcance, e na loja também
pente/recarga/raio/perfuração — com os upgrades da partida
aplicados (`weaponRoleSummary`, seção 03). Nenhum número de
dano/cadência/alcance foi rebalanceado; temporários (arma rara,
turbo, dano geral) ficam fora do comparável e seguem com aviso
próprio. No paisagem baixo a linha encolhe e quebra em duas
linhas contidas; no modo daltônico vira amarelo/branco, sempre
com texto (nunca só cor).

## const/let gradual

A migração é gradual, sem reescrever tudo de uma vez: na v1.3.2
as tabelas literais de topo que nunca são reatribuídas (CONFIG,
DEATH_TIPS, ACHIEVEMENT_DEFS, STORY_CHAPTERS, ENEMY_TYPES,
WEAPON_DEFS, SHOP_ITEMS, GAME_STATES/TRANSITIONS, constantes do
mundo etc.) viraram `const`. Ficaram em `var` de propósito, por
enquanto: objetos com DOM/THREE na inicialização (MAT, VMAT,
HUD_EL), declaradores múltiplos com estado mutável (P_MAX +
pCursor) e todo o estado de partida. O extrator do
`tests/smoke.js` aceita `var`/`const`/`let` nas tabelas e
constantes de topo, então converter mais um lote seguro é só
trocar a palavra e rodar o smoke.

## Pressão da arena e comparação de execuções (v1.4.1)

**Dificuldade por pressão:** ajuste fino dentro da partida, por
cima da dificuldade escolhida (que nunca troca). A cada 2 s de
partida, `pressureTarget` (seção 03) lê vida, dano recebido e
ritmo de abates na janela de 24 s; o nível anda em passos
limitados com zona morta e o multiplicador resultante fica em
**±10%**, aplicado só à vida dos inimigos que nascem depois e
ao dano recebido enquanto ativo. Não muda pontos, fila/seed da
onda, drops, cura nem recordes separados. Começa neutro, só sai
do zero após 40 s e da onda 2, e é declarado: descrição da
dificuldade, aviso no feed ao cruzar ±5%, linha na pausa e
pressão final no resumo da partida. **Desligada no desafio do
dia, em código BH2 e no tutorial** — fila e meta seguem
determinísticas/comparáveis (`pressureEnabledFor`, testado).

**Comparação de duas execuções:** ao fechar uma partida (game
over, voltar ao menu ou reiniciar — ponto único
`finalizeReplay`), um resumo enxuto (~150 bytes: pontos, onda,
tempo, abates, precisão, causa predominante, modo, dificuldade,
pressão final) entra em `settings.recentRuns` (save v14), que
guarda só os **2 mais recentes**. O game over mostra atual ×
anterior lado a lado com deltas e a barra do replay mostra a
linha enxuta da mesma comparação; sem anterior, a tela declara
que a partida vira a referência. Saneamento igual ao resto do
save (ids conhecidos, tetos, sem texto livre na tela — render
só com `textContent`, inventário de `innerHTML` segue 39).
Partida curtíssima abandonada sem amostras não vira referência.

## Correção do spawn de chefões (v1.4.2, auditoria v1.4.1)

**P1:** os builders de `megabug`, `ceobot`, `dronemother` e
`brutesupreme` chamavam `addBossDetails(e, kind)` antes de
`e.group` existir (`createEnemyEntity` só atribui o grupo
depois que o builder retorna). `ceobot`/`brutesupreme`
quebravam com `Cannot read properties of undefined (reading
'add')` (capa/banner com `g.add` direto); `megabug`/
`dronemother` perdiam os detalhes em silêncio, porque os
helpers do kit protegem `parent` nulo. Correção na ordem
segura única, mesmo padrão de `addVariantDetails` desde a
v1.3.0: grupo base construído, detalhes recebem o grupo
explicitamente (`addBossDetails(e, kind, g)`, resolvendo
`group || e.group`), retorno do grupo. `bossDetailMeshes`
conta as malhas de detalhe anexadas por entidade.

**Teste que teria pegado:** o probe `?test` ganhou o passo
`chefao-spawn-fases`: cada um dos 4 chefões nasce pelo
`spawnEnemy` real e precisa ter grupo na cena, `hitMeshes`
com parte `head` e refs certos, barra flutuante oculta +
barra do HUD em `FASE 1/3`, `bossDetailMeshes >= 5` e
transições de fase 2 (escudo visível) e 3 (escudo some) pelo
`damageEnemy` real, sem morrer. O `tests/smoke.js` trava o
padrão estaticamente (toda chamada de
`addBossDetails`/`addVariantDetails` passa o grupo), e o
perfil `chefao-efeitos-projeteis` do `?test=perf` volta a ser
exercitado pelo gate `release:browser`.

**P2:** o `versionKicker` de `src/01-body.html` não guarda
mais versão estática (era `v1.3.4` na v1.4.1): usa o marcador
`__VERSION__`, substituído pelo `build.js` a partir do
CONFIG (build falha sem o marcador) e conferido no HTML
final pelo `tests/validate-final-syntax.js`.

## Pacote visual 1 (v1.4.3, fase visual pós-bug)

Primeiro pacote da fase visual aprovada depois da correção dos
chefões (v1.4.2), na ordem de ganho alto e baixo risco. Sem
item 54, sem asset externo, HTML único offline preservado.

**Materiais por classe.** Quatro classes físicas únicas em
`CONFIG.visual.materialClasses` — metal polido (robôs, armas,
estruturas), metal oxidado (contêineres, dutos, barreiras,
geradores), plástico/borracha (cabos, painéis, caixas, luvas) e
concreto (calçada, parapeito, laje). `classStd`/`sharedClassStd`
(seção 05) resolvem roughness/metalness/env da classe; material
novo escolhe classe em vez de inventar valores. Como a chave do
batch estático inclui roughness/metalness/envMapIntensity,
peças da mesma classe sem mapa fundem juntas: coerência visual
também protege draws. Exceções declaradas: asfalto molhado e
poças da Rua Neon (reflexo falso, pacote 3) e vidros/lentes.

**Texturas procedurais pequenas.** Kit em escala de cinza clara
gerado por canvas na seção 05 (`noiseTex`, `rustTex`,
`grateTex`, `circuitTex`, `concreteTex`, 128–256), tingido pela
cor do material (vertex color depois da fusão). Chão e paredes
dos 4 mapas foram redesenhados em 256 (datacenter, asfalto,
telhado, laboratório) e a parede em 256×128, com variação de
setor, linha de manutenção, mancha, ralo e faixa de alerta
assados na textura. Letreiros com texto e prédios ao fundo
seguem nos tamanhos históricos.

**Chão, paredes e decals.** Faixas de manutenção/perigo/faixa
de pedestre são caixas finas com material básico compartilhado:
fundem no batch `basicVC` que as faixas neon já usam (draw
novo: zero). Grades de drenagem/ventilação usam um material só
(`MAT.grate`) e fundem num batch por mapa. Decals (logo, setas,
perigo, setor) vêm de um atlas único 256×256 com um material
só: teto de 24 por mapa aplicado em `addDecal` e no máximo
1 batch transparente por mapa depois da fusão — teto travado
estaticamente em `tests/smoke.js` contando as colocações.

**Iluminação e fog por mapa.** Assinatura em
`CONFIG.visual.maps`: datacenter azul/ciano/violeta, Rua Neon
magenta/laranja/azul elétrico, telhado azul escuro/vermelho de
emergência, laboratório verde tóxico/branco clínico/amarelo.
Céu, fog (cor e densidade), hemisfério de preenchimento, lua
principal (cor, intensidade e direção própria por mapa) e
exposição ACES por mapa; os 4 slots pontuais do pool seguem
sem luz nova, com cores da assinatura (slot 0 = objetivo,
demais = recorte). O clima mistura amanhecer/apagão a partir da
base do mapa (`MAP_VISUAL_COLORS`, sem alocar por frame).
Bloom ficou um pouco mais seletivo (0,32/0,87): emissivo só no
importante, sem lavar a cena.

**Impactos legíveis.** Perfil puro por tipo de acerto em
`CONFIG.visual.impact` (metal, concreto, vidro, barril, corpo,
headshot, escudo): flash curto no ponto exato, faísca na cor
do material (segunda faísca no acento do inimigo) e anel
expandindo só em headshot (amarelo) e escudo de chefão (azul)
— forma além da cor. Pools fixos na seção 07 com teto por
qualidade (flash 8/16/24, anel 8), reduced-motion encolhe o
flash, reação do alvo segue flinch/knock (escudo absorve com
flinch menor e pulso na bolha). Sem luz nova.

**Testes.** Grupo puro `pacote visual 1 (v1.4.3)` no autoteste
(classes ordenadas, assinaturas contidas e distintas, tetos,
perfis) e trava estática em `tests/smoke.js` (decals por mapa,
sem textura 512 de chão, kit presente, fiação do impacto).
Draws antes/depois se medem nos perfis `?test=perf` ou no
overlay de diagnóstico em aparelho/navegador real; neste
ambiente o Chrome solto segue bloqueado pela política de
WebGL, então a medição de perfil continua pendente de aparelho
— o teto teórico do pacote é +2 batches por mapa (decals +
grades), compensado pelas fusões de classe, e a meta de
<250 draws com onda cheia segue não fechada.
