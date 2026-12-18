# BUG HUNTER — Matriz de testes manuais em aparelhos reais

Validação que a automação **não** prova: Pointer Lock real, toque,
gamepad físico, áudio audível, instalação do PWA e FPS em aparelho
de verdade. Esta matriz é o roteiro pra preencher à mão, uma linha
por aparelho/sessão. Criada na v1.3.7 (fila de validação da
auditoria); vale pra qualquer versão — anote a versão testada.

## Como usar

1. **Anote o ambiente antes de jogar:** aparelho, sistema, navegador
   e versão, resolução da tela, qualidade gráfica escolhida no jogo
   e FPS cap configurado (menu → configurações). Sem isso o número
   de FPS não é comparável entre sessões.
2. **Rode os cenários automáticos no próprio aparelho** (hospedado
   em https ou `http://localhost`; abrindo o arquivo do disco eles
   também rodam, menos o de PWA):
   - `index.html?test=boot` — probe de boot/partida (menu, onda,
     tiro, pickup, pausa, save, game over). Esperado: todos os
     passos ✓ e `done: true` no painel. O save é restaurado no fim.
   - `index.html?test=perf` — três perfis fixos (menu, onda cheia,
     chefão) em Alta 1280×720. Anote draws/frame time/FPS de cada
     perfil e se `softwareGL` veio ligado (se veio, o FPS não prova
     o aparelho). Meta de draws **fechada na v1.4.9**: onda cheia
     toda à vista 199,7 (< 250) no protocolo de referência.
   - `index.html?test=pwa` — só hospedado: registro do service
     worker, itens do cache `bug-hunter-<versão>`, troca de versão
     e abertura pelo cache. Fora de https/localhost os passos saem
     como pulados com o motivo — isso não é falha.
   - `index.html?smoke` — suíte pura rápida (opcional; o
     `?test=boot` já inclui o essencial no aparelho).
3. **Jogue de verdade por pelo menos uma onda cheia e um chefão**
   (ou até a onda 5, o que vier primeiro) seguindo o roteiro da
   seção "Roteiro por área" abaixo.
4. **Preencha a matriz** com ✓ (passou), ✗ (falhou — descreva na
   coluna de observações) ou — (não se aplica). Uma sessão nova =
   uma linha nova; não apague linhas antigas, elas são o histórico
   de regressão entre versões.

## Matriz de aparelhos

| Data | Versão | Aparelho / classe | Sistema | Navegador (versão) | Resolução | Qualidade | FPS cap | ?test=boot | ?test=perf (draws menu/onda/chefão · FPS) | ?test=pwa | Pointer Lock / mouse | Toque | Gamepad | Áudio | PWA instalado + offline | Resultado geral | Observações |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| _ex.: 2026-12-20_ | _v1.3.7_ | _PC desktop (GPU dedicada)_ | _Windows 11_ | _Chrome 1xx_ | _1920×1080_ | _Alta_ | _sem cap_ | _✓ 13/13_ | _…/…/… · … fps_ | _✓_ | _✓_ | _—_ | _—_ | _✓_ | _✓_ | _✓_ | _exemplo de preenchimento — apagar_ |
|  |  | PC desktop |  |  |  |  |  |  |  |  |  | — |  |  |  |  |  |
|  |  | Notebook (GPU integrada) |  |  |  |  |  |  |  |  |  | — |  |  |  |  |  |
|  |  | Android de entrada |  |  |  |  |  |  |  |  | — |  |  |  |  |  |  |
|  |  | Android intermediário |  |  |  |  |  |  |  |  | — |  |  |  |  |  |  |
|  |  | iPhone (Safari) |  |  |  |  |  |  |  |  | — |  |  |  |  |  |  |
|  |  | Gamepad (pareado a PC/Android) |  |  |  |  |  | — | — | — | — | — |  |  | — |  | modelo do controle: |

Classes mínimas da fila: PC, notebook, Android de entrada, Android
intermediário, iPhone se houver aparelho disponível e um gamepad.
Se uma classe não tiver aparelho, deixe a linha vazia e anote
"sem aparelho" em observações — linha vazia honesta vale mais que
resultado chutado.

## Roteiro por área (o que conferir jogando)

### Boot e menu
- [ ] Menu abre na versão esperada, sem tela preta nem erro amigável.
- [ ] Girar o celular pra retrato mostra o aviso de girar; voltar
      pra paisagem retoma sem travar.
- [ ] Trocar de aba/app no meio da partida pausa o jogo; voltar
      não dispara rajada de tiros nem pula o relógio da onda.

### Pointer Lock e mouse (PC/notebook)
- [ ] Clicar pra jogar trava o ponteiro; mirar é suave, sem salto
      no primeiro movimento.
- [ ] Esc pausa e solta o ponteiro; retomar religa sem clique extra
      disparando tiro.
- [ ] ADS (botão direito), troca de arma (1–6/roda), recarga, dash
      (Shift), pulo duplo e corpo a corpo (V) respondem.
- [ ] Sensibilidade e rebind de teclas persistem ao reabrir.

### Toque (Android/iPhone)
- [ ] Joystick virtual, mirar arrastando, atirar, ADS, pular, dash,
      recarregar e interagir sem sobreposição no HUD em paisagem.
- [ ] Layout de botões personalizado persiste; multi-toque
      (mover + mirar + atirar ao mesmo tempo) não cancela comando.
- [ ] Vibração (se ligada) vibra no dano sem travar o frame.

### Gamepad
- [ ] Controle conecta e o jogo reconhece (menu navega pelo
      analógico/D-pad, confirmar/voltar funcionam).
- [ ] Analógicos com deadzone confortável, gatilhos atiram/ADS,
      botões de pulo/dash/recarga/interagir na posição esperada.
- [ ] Vibração do controle no dano (se o modelo tiver atuador);
      desconectar no meio da partida não trava o jogo.

### Áudio
- [ ] Tiros, dano, pickup, onda e chefão audíveis; volume de
      efeitos e de música separados funcionam e persistem.
- [ ] Áudio espacial: inimigo à esquerda soa à esquerda.
- [ ] Pausar/retomar não empilha sons nem deixa trilha travada.
- [ ] No celular, som sai depois do primeiro toque (política do
      navegador) e não some ao bloquear/desbloquear a tela.

### Partida completa
- [ ] Ondas sobem, loja abre entre ondas (comprar arma/skin/upgrade
      desconta e persiste), elevador troca de mapa no ciclo.
- [ ] Chefão aparece com fases (escudo/ponto fraco) e morre dando
      recompensa; game over mostra estatísticas e recorde.
- [ ] Fechar e reabrir mantém recorde, conquistas, skins e
      configurações (save). Exportar/importar backup funciona.

### PWA e offline (hospedado)
- [ ] `?test=pwa` verde; botão **Instalar** aparece ou o navegador
      oferece instalar/adicionar à tela inicial.
- [ ] App instalado abre em tela cheia/paisagem pelo ícone.
- [ ] Modo avião: abre pelo ícone e pela URL, mesma versão, joga
      offline. (Passo a passo completo no `src/README.md`,
      "Aceite manual do PWA".)
- [ ] Publicar versão nova na mesma URL atualiza o cache e a
      versão do menu troca após recarregar online.

### Coop local (v1.5.2, item 54 fatia 3)
- [ ] Ligar o coop na caixa 👥 do menu e entrar: P2 aparece ao
      lado do P1, placa do P2 no HUD, setas movem o P2 sem mover
      o P1, `.` atira com trava de alvo, `/` dash, `Enter` pula.
- [ ] Segundo controle conectado: analógicos/RT/B/A comandam o
      P2 e o primeiro controle continua do P1; com um controle
      só, ele não é roubado do P1.
- [ ] Parte dos inimigos persegue o P2; orbe, corpo a corpo,
      explosivo e pisada de chefão machucam os dois.
- [ ] P2 cai e volta ao lado do P1 (perto revive mais rápido);
      pamonha do P2 cura o P2; item de vida da loja revive.
- [ ] Elevador/loja/pausa com os dois; P1 morre = game over;
      recorde/ranking/história intactos depois da partida coop.
- [ ] FPS com os dois em onda cheia (avatar = +11 malhas).

### Performance percebida
- [ ] Qualidade Automática segura o FPS sem serrilhar demais;
      Baixa/Média/Alta trocam sem quebrar sombra nem HUD.
- [ ] Onda cheia + chefão com efeitos: sem engasgo longo
      (anote FPS do overlay de diagnóstico, se ligado).
- [ ] Aparelho esquenta/drena bateria de forma aceitável em
      10 min de partida (anote % de bateria, se der).

## Critério de aprovação da sessão

- **✓ Aprovada:** `?test=boot` verde, partida jogável até o chefão
  (ou onda 5) sem travar, controles da classe respondendo e save
  persistindo. Meta de draws do `?test=perf` é registrada, não
  bloqueia (fechada na v1.4.9 — ver acima).
- **✗ Reprovada:** qualquer trava, perda de save, controle morto
  ou cenário automático vermelho. Descreva o passo exato em
  observações e, se der, foto/vídeo da tela.
- **Parcial:** joga, mas com defeito menor anotado (ex.: vibração
  ausente, prompt de instalação não apareceu com `?test=pwa`
  verde — prompt é critério do navegador, não defeito do pacote).

## Registro rápido (copiar por sessão)

```text
Data:            Versão:
Aparelho:        Sistema:
Navegador:       Resolução:
Qualidade:       FPS cap:
?test=boot:      ?test=perf (draws/FPS):
?test=pwa:       PWA instalado/offline:
Pointer Lock:    Toque:    Gamepad:    Áudio:
Resultado:       Observações:
```
