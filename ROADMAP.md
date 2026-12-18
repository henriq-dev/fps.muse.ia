# BUG HUNTER — Roadmap de Melhorias

Visão rápida: lista única juntando as ideias de gameplay, visual e código, sem duplicar o que já está no checklist de otimização.
Ordem rigorosa do mais fácil ao mais difícil; 1 a 2 itens por entrega, sem quebrar PC/Mobile, Pointer Lock, 6 armas, ondas, elevador e loja.
Base atual: v1.5.2 (fase visual fechada; meta de draws FECHADA na v1.4.9 — onda cheia 199,7; item 54 fechado nas três fatias: apresentação + mod JSON, procedural + workers, coop local). Fases 0–4 (itens 0–27), Fase 5 (itens 28–53) e item 54 fechados — **lista inteira aplicada**; resta só teste em aparelho real. Resto documentado no ATUALIZACOES.txt.
Numeração das fases (limpeza na v1.3.4): as Fases 0–4 são as faixas de dificuldade da lista original (itens 0–27). A lista consolidada aprovada em 2026-12-16 nasceu chamada de "Fase 2", duplicando o nome da faixa média (itens 7–14); ela foi renomeada pra **Fase 5**, que é a sequência real depois da Fase 4. Nenhum item mudou de número, ordem ou marcação — só o nome da seção.

## Fase 0 — Organizar a casa (antes de tudo)

- [x] **0.1 Organização do código** *(v1.0.5)* — script em seções nomeadas com índice, `CONFIG` central para constantes e save versionado com migração. Comportamento idêntico ao da v1.0.4.
- [x] **0.2 Organização das pastas** *(v1.0.5)* — projeto com casa fixa: `bug-hunter/` contendo o HTML do jogo, `CHECKLIST.md`, `ROADMAP.md` e os zips de cada versão; o jogo continua single-file offline, a pasta é só do projeto, não do runtime.

## Fase 1 — Fácil: feedback e ajustes

- [x] **1. Mira configurável** *(v1.0.6)* — cor, tamanho e abertura da mira nas configurações, com opção de esconder no ADS.
- [x] **2. Feedback de tiro** *(v1.0.6)* — hitmarker, número de dano, som de headshot e inimigo piscando no ponto atingido.
- [x] **3. Foto do técnico no HUD + estatísticas de fim de partida** *(v1.0.7)* — retrato, tempo, precisão, maior onda e dano causado na tela de game over.
- [x] **4. Item 3 do checklist** *(v1.0.7)* — probabilidades e suavizações independentes de FPS.
- [x] **5. Item 4 do checklist** *(v1.0.8)* — controle de vozes e pausa do Web Audio API, com limpeza em `onended`.
- [x] **6. Overlay de diagnóstico opcional** *(v1.0.8)* — FPS, frame time, draw calls e geometrias (`renderer.info`), ligável nas configurações.

## Fase 2 — Médio: gameplay e performance pontual

- [x] **7. Item 5 do checklist** *(v1.0.9)* — partículas com índices ativos, sem varrer 1.400 slots por frame.
- [x] **8. Item 6 do checklist** *(v1.0.9)* — pré-aquecimento da Rua Neon (`renderer.compile`) e telemetria.
- [x] **9. Item 7 do checklist** *(v1.1.0)* — HUD e radar orientados a mudanças (dirty flags, radar a 10–15 Hz).
- [x] **10. Dash e pulo duplo** *(v1.1.0)* — mobilidade para fugir de cerco, com botão mobile próprio.
- [x] **11. Arma corpo a corpo** *(v1.1.1)* — chave de fenda/teclado com V e botão mobile, sem gastar munição.
- [x] **12. Skins das armas na loja** *(v1.1.1)* — visuais compráveis, incluindo a pamonha dourada, salvos no perfil.
- [x] **13. Item 8 do checklist** *(v1.1.2)* — eliminação de alocações no loop (vetores temporários em tiro, explosão e LOS).
- [x] **14. Item 9 do checklist** *(v1.1.2)* — cache de alvos de tiro e linha de visão AABB.

## Fase 3 — Difícil: sistemas novos

- [x] **15. Inimigo novo** *(v1.1.3)* — vírus que se divide em dois ao morrer, ou técnico zumbi que conserta os outros.
- [x] **16. Modo sobrevivência sem loja** *(v1.1.3)* — ondas infinitas com ranking local salvo.
- [x] **17. Desafios diários offline** *(v1.1.4)* — seed pela data com regras rotativas (só escopeta, cafezinho infinito etc.).
- [x] **18. Item 10 do checklist** *(v1.1.4)* — passo de física fixo a 60 Hz e varredura de projéteis.
- [x] **19. Item 11 do checklist** *(v1.1.5)* — redução de sombras e luzes dinâmicas.
- [x] **20. Item 12 do checklist** *(v1.1.5)* — qualidade adaptativa com resolução dinâmica.
- [x] **21. Máquina de estados explícita** *(v1.1.6)* — menu, jogando, pausa, loja e game over com transição única, no lugar de flags espalhadas.
- [x] **22. Entrada unificada** *(v1.1.6)* — teclado, mouse e toque virando o mesmo comando interno.

## Fase 4 — Mais difícil: conteúdo grande e otimização profunda

- [x] **23. Clima e hora dinâmicos** *(v1.1.7)* — chuva forte, apagão com lanterna e amanhecer mudando a luz dos mapas.
- [x] **24. Item 13 do checklist** *(v1.1.7)* — pool de projéteis, granadas e pickups.
- [x] **25. Item 14 do checklist** *(v1.1.8, + correção de HUD)* — pool completo de inimigos e barras de vida.
- [x] **26. Terceiro mapa: telhado do datacenter** *(v1.1.9)* — antenas, cidade neon embaixo, acesso pelo elevador.
- [x] **27. Item 15 do checklist** *(v1.2.0; meta de 250 em combate com onda cheia fica pra próxima lista)* — batching e instancing da cena estática (< 250 draw calls).

## Fora da fila por enquanto

- Reescrever em framework ou quebrar o jogo em vários arquivos: o single-file offline é requisito, não acidente.
- Teste automático roda no desenvolvimento a cada entrega (sintaxe, zero rede, fluxos críticos), sem virar item do jogo.

## Fase 5 — lista consolidada (2026-12-16, aprovada pelo Henrique)

> Era a antiga "Fase 2 — lista consolidada"; renomeada na v1.3.4 pra não duplicar a Fase 2 das faixas de dificuldade (itens 7–14). Itens 28–54, sem mudança de número, ordem ou marcação.

Base: v1.2.0. Regra mantida: do mais fácil ao mais difícil, 1–2 itens por entrega, testando cada versão.

- [x] **28. HUD do celular em paisagem sem sobreposição** *(v1.2.1)* — compactar painéis em telas baixas, arma sem cobrir pontos/radar, MIRA fora da placa de vida, RECAR./PAUSE separados.
- [x] **29. Acabamento rápido** *(v1.2.1)* — ícone SVG + theme-color, gancho `__bugHunter` só com `?test`, documentação reconciliada.
- [x] **30. Seletor de dificuldade** *(v1.2.2)* — Fácil/Normal/Difícil no CONFIG e no save.
- [x] **31. Mini tutorial na primeira partida** *(v1.2.2)* — dicas curtas com flag no save.
- [x] **32. Feedback rápido** *(v1.2.3)* — hit-stop, variação de tom dos tiros e dica contextual no game over.
- [x] **33. Estatísticas de vida inteira** *(v1.2.3)* — totais, combo e precisão por arma.
- [x] **34. Acessibilidade de mira** *(v1.2.4)* — modo daltônico e sensibilidade separada de ADS.
- [x] **35. Robustez de tela** *(v1.2.4)* — erro amigável/WebGL perdido, aviso de girar o celular e pausa ao perder foco.
- [x] **36. Desafio do dia determinístico** *(v1.2.5)* — fila de inimigos com seed (mulberry32 por data+onda).
- [x] **37. Backup do progresso** *(v1.2.5)* — exportar/importar save JSON e validação rigorosa do save.
- [x] **38. Teste automático no projeto** *(v1.2.6)* — smoke + partida de ponta a ponta a cada entrega.
- [x] **39. Medir draw calls por passe** *(v1.2.6)* — sombra, bloom, viewmodel e inimigos separados no diagnóstico.
- [x] **40. Conquistas, perfil e ranking com nome** *(v1.2.7)* — marcos locais e iniciais estilo arcade.
- [x] **41. Suporte a controle (Gamepad API)** *(v1.2.7)* — terceira fonte na entrada unificada.
- [x] **42. Curva de dificuldade e eventos de onda** *(v1.2.8)* — menos esponja de vida, mais perigo e variação.
- [x] **43. Variedade de inimigos** *(v1.2.8)* — atirador de cobertura, invisível temporário, explosivo ao morrer.
- [x] **44. Upgrades e armas raras** *(v1.2.9)* — progressão na loja e drops de chefão.
- [x] **45. Chefão com fases** *(v1.2.9)* — padrões por faixa de vida, arena no telhado.
- [x] **46. Controles personalizáveis** *(v1.3.0)* — rebind de teclas, botões mobile reposicionáveis e sensibilidade por arma.
- [x] **47. Instancing dinâmico** *(v1.3.0)* — inimigos, projéteis e efeitos; fechar <250 draw calls com onda cheia. Entregue com a meta **não fechada** no pior caso (onda cheia toda à vista: 451–511 medidos); segue declarada, não escondida.
- [x] **48. Áudio espacial e trilha dinâmica** *(v1.3.1)* — direção/distância e intensidade por onda.
- [x] **49. Modo história e mapa 4** *(v1.3.1)* — missões encadeadas, só após desempenho.
- [x] **50. Replay e código de desafio assíncrono** *(v1.3.2)* — seed + resultado compartilhável sem servidor.
- [x] **51. Módulos no desenvolvimento** *(v1.3.2)* — fontes separadas e build que gera o arquivo único; const/let gradual.
- [x] **52. Peso e PWA** *(v1.3.3)* — Three.js enxuto e instalação offline sem quebrar o arquivo único.
- [x] **53. IA em equipe e LOD/oclusão** *(v1.3.3)* — flanquear, proteger chefão, detalhe por distância.
- [x] **Meta de draws, fatia 1** *(v1.4.7)* — instancing vivo/keep dos inimigos, batch estático enxuto, tetos apertados; <250 segue aberto (334,5 medidos, dominante inimigos/FX).
- [x] **Meta de draws, fatia 2** *(v1.4.8)* — vidros/barris instanciados por mapa (cena da onda cheia 126→66) e bloom 5→3 mips (pós 15→11); onda cheia 335,5→269,5, <250 segue aberto (dominante inimigos/FX 158).
- [x] **Meta de draws, fatia 3** *(v1.4.9)* — emissivo por vértice, batch de escopo do inimigo por papel e fusão de papel de skin da arma; onda cheia 269,5→199,7 (inim/fx 158→98, arma 20→13), **meta <250 fechada**.
- [x] **54. Extras fora da caixa, fatia 1** *(v1.5.0)* — modo apresentação limpo (F8/configurações, letterbox, HUD/toque ocultos só jogando) e modding JSON declarativo de sessão (5 multiplicadores validados/clampados; partida sem recorde/ranking/história/conquistas/replay/BH2). Pedido explícito registrado: aplicar a lista na ordem que Muse achasse melhor + continuar de onde parou.
- [x] **54. Extras fora da caixa, fatia 2** *(v1.5.1)* — procedural semeado (barris/vidros pela seed da partida; BH2 e desafio do dia reproduzem o mesmo layout; zero draw novo) + workers com fallback (Blob single-file pré-computando plano/layout com as mesmas funções puras; fallback síncrono idêntico).
- [x] **54. Extras fora da caixa, fatia 3** *(v1.5.2)* — coop local de tela compartilhada (P2 avatar no mundo: setas + ./Enter ou segundo controle; vida/queda/retorno próprios; parte dos inimigos mira o P2; +35% de vida nos inimigos; isolado de recorde/ranking/história/conquistas/replay/BH2; tela dividida recusada pra não dobrar os passes de render). **Lista fechada.**
