(function(){
"use strict";

/* Modo de teste (v1.3.5; cenários na v1.3.6): a detecção
   mora aqui, antes de qualquer seção, pra registrar erro de
   boot desde o primeiro bloco — o probe de boot/partida da
   seção 27 e os cenários da seção 28 leem bhBootErrors.
   ?smoke roda só a suíte pura; ?test roda a suíte + probe de
   boot/partida + performance + PWA, nessa ordem;
   ?test=boot, ?test=perf e ?test=pwa isolam cada cenário
   (o script tests/performance-scenarios.js usa o perf).
   Sem parâmetro, nenhum coletor é instalado e nada muda em
   produção. */
var bhTestMode=/[?&](?:test|smoke)(?:[=&]|$)/
  .test(window.location.search);
var bhTestValue=(function(){
  var m=/[?&]test(?:=([^&#]*))?(?:[&#]|$)/
    .exec(window.location.search);
  if(!m)return null;
  var v=String(m[1]||"").toLowerCase();
  return v==="boot"||v==="perf"||v==="pwa"||v==="all"
    ?v:"all";
})();
var bhProbeMode=bhTestValue!==null;
var bhBootErrors=[];
if(bhTestMode){
  window.addEventListener("error",function(e){
    bhBootErrors.push({kind:"error",
      message:e&&e.message?String(e.message):"erro sem mensagem",
      at:Date.now()});
  });
  window.addEventListener("unhandledrejection",function(e){
    var r=e?e.reason:null;
    bhBootErrors.push({kind:"unhandledrejection",
      message:r&&r.message?String(r.message):String(r),
      at:Date.now()});
  });
}

/* =====================================================================
   BUG HUNTER — script do jogo (single-file, offline)
   O Three.js minificado fica no <script> anterior; tudo do jogo está
   neste bloco, numa IIFE só. As seções abaixo estão na ORDEM REAL do
   arquivo: várias dependem dessa ordem (constantes e modelos são
   criados antes do estado e do loop), então não reordene um bloco
   sem conferir quem usa o que ele define.

   MAPA DE SEÇÕES
     01 · CONFIG central (constantes de ajuste)
     02 · Base e utilidades ($, erro, aparelho, clamp/lerp/rand...)
     03 · Configurações e save versionado (+ vibração; backup v1.2.5;
          conquistas, nome e gamepad puros v1.2.7; controles
          personalizáveis puros v1.3.0; áudio espacial/trilha e
          história puros v1.3.1; desafio assíncrono/replay
          puros v1.3.2; equipe/LOD/oclusão/PWA
          puros v1.3.3; apresentação/mod JSON puros v1.5.0;
          procedural/worker puros v1.5.1)
     04 · Áudio (tudo sintetizado; espacial e trilha dinâmica v1.3.1)
     05 · Renderer e cena
          05.1 Texturas procedurais · 05.2 Materiais
          05.3 Geometria compartilhada e colisores · 05.4 Luzes (pool fixo)
          05.5 Mapa 1 — datacenter (arena, props, atmosfera)
     06 · Mapa 2 — rua neon · Mapa 3 — telhado · Mapa 4 —
          laboratório de backup (v1.3.1) + interativos +
          layout procedural semeado (v1.5.1)
          06.2 Batching e instancing da cena estática (v1.2.0)
          06.3 Batching/instancing dinâmico (v1.3.0)
          06.1 Grade espacial de colisão, cache de alvos e AABB
     07 · Partículas e traçantes (instanciados v1.3.0)
     08 · Pickups (modelos, pool e spawn; núcleo raro v1.2.9)
     09 · Kit visual compartilhado (armas + inimigos)
     10 · Inimigos — modelos (+ atirador/invisível/explosivo v1.2.8)
     11 · Armas — viewmodels
     12 · Estado do jogo (jogador, armas, ondas, placar)
          12.1 HUD, feed, banner, mini tutorial (v1.2.2) +
          tutorial jogável e papel das armas (v1.4.0), combo (v1.2.3),
          acessibilidade de mira (v1.2.4) e toast de conquista (v1.2.7)
     13 · Inimigos — lógica (pool por tipo, barras de vida e
          comportamentos novos v1.2.8)
          13.1 Projéteis inimigos e pool de orbes
     14 · Dano no jogador e coleta de pickups
     15 · Tiro e armas — lógica (upgrades/rara v1.2.9)
     16 · Missões, chefão (fases v1.2.9), mapas, loja e história
     17 · Ondas (vírus; sobrevivência; desafio do dia com seed v1.2.5;
          curva suave e eventos de onda v1.2.8; plano semeado
          em todos os modos v1.3.2; worker de pré-cálculo
          com fallback síncrono v1.5.1)
     18 · Jogador e câmera (movimento, ADS, viewmodel)
     19 · Radar
     20 · Qualidade (preset gráfico e resolução dinâmica do auto)
     21 · Fluxo do jogo (máquina de estados, Pointer Lock)
     22 · Ambiente vivo (monitores, letreiros, núcleo, clima)
     23 · Entradas unificadas (comandos) — teclado e mouse
     24 · Entradas — toque e controle/Gamepad (mesmos comandos da 23)
     25 · Botões e opções (modo, dificuldade, tutorial, acessibilidade,
          backup v1.2.5, perfil/conquistas/ranking com nome v1.2.7,
          teclas/layout/sens por arma v1.3.0; volumes e
          capítulos da história v1.3.1; desafio/replay
          fantasma v1.3.2; instalar PWA v1.3.3;
          apresentação/mod JSON v1.5.0;
          procedural/worker v1.5.1)
     26 · Loop principal (passo fixo de física 60 Hz; robustez v1.2.4;
          draw calls por passe no diagnóstico v1.2.6)
     27 · Início (boot, gancho de teste, autoteste ?smoke v1.2.6
          e probe de boot/partida ?test v1.3.5)
     28 · Validação (cenários de performance reproduzíveis e
          cenário de PWA instalação/atualização/offline v1.3.6;
          fecha a IIFE)
   ===================================================================== */

