# BUG HUNTER — CHECKLIST

FPS 3D single-file offline (Three.js r186 embutido), controles PC/Mobile, 6 armas, ondas, chefões, elevador, loja e configurações.
Entregas incrementais de 1 a 2 itens por vez, do mais fácil ao mais difícil, sem quebrar Pointer Lock, ondas, elevador e loja.
**Versão atual: v1.4.6** — Pacote Visual 4 fechando a fase: orçamento por subsistema, FX instanciado, AO falso, bloom seletivo e perfis; resta só o item 54, fora da caixa, que só entra com pedido explícito. Meta de <250 draws com onda cheia toda à vista segue não fechada (451–511 no pior caso medido).

## Concluídos

- [x] Base jogável single-file offline com Three.js r186, controles PC/Mobile, 6 armas, ondas, chefões, elevador, loja e configurações *(v1.0.0)*
- [x] **1. FPS Cap Mobile e Trava de Pulo do Mouse:** `fpsCap: isTouch ? 60 : 0` como padrão (quando não há save) + `clamp(-150, 150)` no `mousemove` ignorando o 1º evento após Pointer Lock. *(v1.0.1, reaplicado na v1.0.2)*
- [x] **2. Buffer de Input Semiautomático:** Guardar clique por `0.15s` (`shotBufferUntil`) para Escopeta, Sniper e Lança-Pamonha dispararem assim que o cooldown liberar. *(v1.0.1, reaplicado na v1.0.2)*
- [x] Mescla da v17 do Henrique como base de otimizações, com correção de 4 regressões dela: cor das partículas sem upload pra GPU, orçamento de partículas esgotando no menu/loja, dispose liberando material compartilhado e sombra podendo não voltar ao sair do gráfico baixo. *(v1.0.2)*

- [x] Melhorias visuais nas armas: painéis, trilhos, telas, LEDs pulsantes com cor própria, clarão colorido por arma e animações de pump, ferrolho, slide, carregador e pamonha nas 6 armas. *(v1.0.3)*
- [x] Melhorias visuais nos inimigos: carapaça segmentada, blindagem, núcleo com anel, sensores, luzes de estado, barras de vida com fantasma de dano e identidade própria por chefão. *(v1.0.3)*

- [x] Correção da mira/ADS: distância de ADS por arma, anéis/red dots menores e alinhados ao centro, pump da escopeta menor e madeira escurecida. *(v1.0.4)*
- [x] Recalibração do brilho no modo Alta: bloom mais fraco e estreito, threshold maior, exposição e luzes reduzidas e superfícies menos especulares. *(v1.0.4)*
- [x] Organização do código: índice e 27 seções numeradas no script, `CONFIG` central com as constantes de ajuste e save versionado com migração (`v:2`, save antigo preservado). *(v1.0.5)*
- [x] Organização das pastas: projeto em `bug-hunter/` com HTML do jogo, `CHECKLIST.md`, `ROADMAP.md`, `ATUALIZACOES.txt` e zip por versão. *(v1.0.5)*
- [x] Mira configurável: 5 cores, tamanho 6–20px, abertura 2–18px, esconder no ADS, prévia ao vivo e persistência no save. *(v1.0.6, item 1 do roadmap)*
- [x] Feedback de tiro: hitmarker por tipo de acerto, número de dano flutuante agregado, som de headshot e flash do inimigo. *(v1.0.6, item 2 do roadmap)*
- [x] Retrato do técnico no HUD e estatísticas de fim de partida: SVG inline reativo a dano/vida baixa e grade com tempo, headshots, dano sem overkill e recorde. *(v1.0.7, item 3 do roadmap)*
- [x] **3. Probabilidades e Suavizações Independentes de FPS:** chances por frame e lerps convertidos para formas por tempo, idênticos a 60 FPS. *(v1.0.7, item 4 do roadmap)*
- [x] **4. Controle de Vozes e Pausa do Web Audio API:** teto de 24 vozes com prioridades, limpeza em `onended`, cooldown de explosão e retomada sem rajada. *(v1.0.8, item 5 do roadmap)*
- [x] Overlay de diagnóstico opcional: FPS, frame time, draw calls, triângulos, geometrias e vozes, persistido no save. *(v1.0.8, item 6 do roadmap)*
- [x] **5. Otimização de Partículas:** lista de índices ativos com swap-remove, cor só no spawn e orçamento por qualidade preservado. *(v1.0.9, item 7 do roadmap)*
- [x] **6. Pré-aquecimento da Rua Neon e Telemetria:** compile do mapa 2 fora do combate com estado restaurado, PMREM liberado e overlay com partículas/Rua. *(v1.0.9, item 8 do roadmap)*
- [x] **7. HUD e Radar Orientados a Mudanças (Dirty Flags):** cache de elementos, escrita só quando muda e radar a ~11 Hz. *(v1.1.0, item 9 do roadmap)*
- [x] Dash e pulo duplo: toque no Shift ou botão mobile, cooldown no HUD e colisão respeitada. *(v1.1.0, item 10 do roadmap)*
- [x] Arma corpo a corpo: chave de fenda com V ou botão mobile, arco curto, dano 85 e cooldown. *(v1.1.1, item 11 do roadmap)*
- [x] Skins das armas na loja: padrão, neon, carbono e pamonha dourada, permanentes no save. *(v1.1.1, item 12 do roadmap)*
- [x] **8. Eliminação de Alocações no Loop:** temporários globais com dono declarado e rascunhos reutilizáveis nos caminhos quentes. *(v1.1.2, item 13 do roadmap)*
- [x] **9. Cache de Alvos de Tiro e Linha de Visão AABB:** alvos remontados só em mudança e LOS por segmento × AABB com cache de 0,12s. *(v1.1.2, item 14 do roadmap)*
- [x] Inimigo novo: vírus replicante da onda 3 que se divide em dois minis, uma geração só. *(v1.1.3, item 15 do roadmap)*
- [x] Modo sobrevivência sem loja: ondas infinitas diretas e ranking local top 5 separado. *(v1.1.3, item 16 do roadmap)*
- [x] Desafios diários offline: regra determinística pela data, 5 regras rotativas e recorde por dia. *(v1.1.4, item 17 do roadmap)*
- [x] **10. Passo de Física Fixo (60 Hz) e Varredura de Projéteis:** acumulador com teto anti-espiral e impacto mais cedo por segmento. *(v1.1.4, item 18 do roadmap)*
- [x] **11. Redução de Sombras e Luzes Dinâmicas:** pool fixo de luzes por mapa, peça pequena sem sombra e shadowMap a cada 2 frames. *(v1.1.5, item 19 do roadmap)*
- [x] **12. Qualidade Adaptativa com Resolução Dinâmica:** escala 60–100% com histerese no Automática e teto de inimigos desacoplado. *(v1.1.5, item 20 do roadmap)*
- [x] Máquina de estados explícita: tabela de transições e entrada comum num lugar só. *(v1.1.6, item 21 do roadmap)*
- [x] Entrada unificada: teclado, mouse e toque nos mesmos comandos internos. *(v1.1.6, item 22 do roadmap)*
- [x] Clima e hora dinâmicos: chuva variando, apagão com lanterna da onda 3 e amanhecer gradual. *(v1.1.7, item 23 do roadmap)*
- [x] **13. Pool de Projéteis, Granadas e Pickups:** objetos reutilizados com materiais cacheados, sem dispose de compartilhado. *(v1.1.7, item 24 do roadmap)*
- [x] **14. Pool Completo de Inimigos e Barras de Vida:** pool por tipo com reset total, chefões inclusos. *(v1.1.8, item 25 do roadmap)*
- [x] Correção de HUD: bloco único de habilidades, ajuda fora do combate e HUD esmaecido atrás dos painéis. *(v1.1.8, capturas do Henrique)*
- [x] Terceiro mapa: telhado do datacenter com antenas e cidade neon, elevador em ciclo pelos 3 mapas. *(v1.1.9, item 26 do roadmap)*
- [x] **15. Batching e Instancing da Cena Estática:** cena estática 770→77 / 399→95 / 285→56 malhas por mapa; total em combate ainda passa de 250 com onda cheia por causa de viewmodel e inimigos, candidato da próxima lista. *(v1.2.0, item 27 do roadmap)*

## Próximas etapas (do mais fácil ao mais difícil)
- [x] **28. HUD do celular em paisagem sem sobreposição.** *(v1.2.1)*
- [x] **29. Acabamento rápido: ícone, theme-color, gancho só com ?test e docs.** *(v1.2.1)*
- [x] **30. Seletor de dificuldade.** *(v1.2.2)*
- [x] **31. Mini tutorial na primeira partida.** *(v1.2.2)*
- [x] **32. Feedback rápido: hit-stop, tom dos tiros e dica no game over.** *(v1.2.3)*
- [x] **33. Estatísticas de vida inteira, combo e precisão por arma.** *(v1.2.3)*
- [x] **34. Modo daltônico e sensibilidade de ADS.** *(v1.2.4)*
- [x] **35. Robustez de tela: erro amigável, girar celular e pausa ao perder foco.** *(v1.2.4)*
- [x] **36. Desafio do dia determinístico com seed na fila.** *(v1.2.5)*
- [x] **37. Backup do progresso e validação do save.** *(v1.2.5)*
- [x] **38. Teste automático no projeto.** *(v1.2.6)*
- [x] **39. Medir draw calls por passe.** *(v1.2.6)*
- [x] **40. Conquistas, perfil e ranking com nome.** *(v1.2.7)*
- [x] **41. Suporte a controle (Gamepad API).** *(v1.2.7)*
- [x] **42. Curva de dificuldade e eventos de onda.** *(v1.2.8)*
- [x] **43. Variedade de inimigos.** *(v1.2.8)*
- [x] **44. Upgrades e armas raras.** *(v1.2.9)*
- [x] **45. Chefão com fases.** *(v1.2.9)*
- [x] **46. Controles personalizáveis.** *(v1.3.0)*
- [x] **47. Instancing dinâmico e meta de 250 draw calls.** *(v1.3.0)*
- [x] **48. Áudio espacial e trilha dinâmica.** *(v1.3.1)*
- [x] **49. Modo história e mapa 4.** *(v1.3.1)*
- [x] **50. Replay e código de desafio assíncrono.** *(v1.3.2)*
- [x] **51. Módulos no desenvolvimento e const/let gradual.** *(v1.3.2)*
- [x] **52. Peso e PWA instalável.** *(v1.3.3)*
- [x] **53. IA em equipe, LOD e oclusão.** *(v1.3.3)*
- [x] **Deploy e documentação.** index.html gerado pelo build, PWA apontando pra raiz e ROADMAP sem duplicar Fase 2. *(v1.3.4)*
- [x] **Validação de runtime.** validate-final-syntax, package.json e probe de boot/partida com save restaurado. *(v1.3.5)*
- [x] **Performance e PWA medíveis.** Perfis fixos ?test=perf, cenário ?test=pwa e scripts de teste; medição em aparelho real pendente. *(v1.3.6)*
- [x] **Módulos e matriz.** 03/27 divididos por responsabilidade e TESTES-MANUAIS.md pronto pra preencher. *(v1.3.7)*
- [x] **Save e injeção.** Migração/importação à prova de JSON hostil e innerHTML só com template interno. *(v1.3.8)*
- [x] **Leitura de arena.** Objetivo no HUD, ameaça/pickup fora de tela com teto e causa predominante. *(v1.3.9)*
- [x] **Tutorial e armas.** Treino guiado isolado dos recordes e função clara das 6 armas. *(v1.4.0)*
- [x] **Pressão e comparação.** Ajuste ±10% declarado, fora do dia/BH2, e últimas 2 execuções lado a lado. *(v1.4.1)*
- [x] **P1 chefões.** Grupo explícito nos builders, spawn dos 4 com fases no probe e gates de release. *(v1.4.2)*
- [x] **Pacote Visual 1.** Classes de material, kit cinza, decals com teto e luz/fog por mapa. *(v1.4.3)*
- [x] **Pacote Visual 2.** Silhuetas, dano em estágios, fases legíveis e flash por arma sem custo de draw. *(v1.4.4)*
- [x] **Pacote Visual 3.** Atmosfera em camadas, detalhe próximo sem colisor e menu com prévia. *(v1.4.5)*
- [x] **Pacote Visual 4.** Orçamento por subsistema, instancing, sombras inteligentes e perfis por aparelho. *(v1.4.6)*
- [ ] **54. Extras fora da caixa, só com pedido explícito.**
