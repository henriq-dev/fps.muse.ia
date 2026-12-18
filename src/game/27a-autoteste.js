/* 27a · autoteste puro (?smoke) + painel de resultados
   (divisao da secao 27 na v1.3.7, sem mudar comportamento:
   a ordem de concatenacao no build.js e a mesma). A suite
   segue uma funcao so (runSmokeTests), por isso o arquivo
   continua grande. */
/* ============ 27 · INÍCIO ============ */
/* Item 38 do roadmap (v1.2.6): autoteste embutido.
   Com ?smoke (ou ?test) na URL o jogo roda verificações rápidas
   das funções puras e mostra o resultado num painel + console;
   com ?test ele também joga o probe de boot/partida (v1.3.5,
   abaixo) e os cenários de performance/PWA (v1.3.6, seção 28).
   Sem o parâmetro nada roda e nenhum gancho aparece
   em produção (item 29 continua valendo).
   A suíte é pura: não toca settings, save, estado da partida
   nem rede — pode rodar no menu sem efeito colateral.
   O bloco delimitado logo abaixo é extraível pelo
   tests/smoke.js do projeto (Node): ele depende só de CONFIG e
   das funções puras das seções 03 (save/seed/dificuldade/
   combo/estatísticas/conquistas/nome/gamepad; upgrades, arma
   rara e fases do chefão v1.2.9), 10 (inimigos novos), 12
   (tutorial, transições), 17 (curva/eventos/fila) e 18
   (moveVectorFrom), além de computePhysicsSteps (26). */
/* SMOKE-BEGIN */
function runSmokeTests(){
  var started=Date.now();
  var groups={},failures=[],total=0,passed=0,group="";
  function begin(name){group=name;groups[name]={total:0,passed:0};}
  function t(name,cond){
    total++;groups[group].total++;
    if(cond){passed++;groups[group].passed++;}
    else failures.push({group:group,name:name});
  }
  function eq(name,got,want){t(name+" ("+got+" = "+want+")",got===want);}
  function near(name,got,want){
    t(name+" ("+got+" ≈ "+want+")",Math.abs(got-want)<1e-9);}
  function deep(name,got,want){
    t(name,JSON.stringify(got)===JSON.stringify(want));}
  function run(name,fn){
    begin(name);
    try{fn();}
    catch(e){t("exceção: "+(e&&e.message?e.message:e),false);}
  }

  run("save e migração",function(){
    var s=migrateSettings(null);
    eq("save novo na versão atual",s.v,CONFIG.save.version);
    eq("save novo dificuldade padrão",s.difficulty,"normal");
    eq("save novo vê tutorial",s.tutorialDone,false);
    eq("save novo sem recorde",s.best,0);
    deep("save novo só skin padrão",s.skinOwned,["padrao"]);
    var legacy=migrateSettings({best:500});
    eq("recorde antigo vira Normal",legacy.bestByDifficulty.normal,500);
    eq("campo antigo sincronizado",legacy.best,500);
    eq("veterano não vê tutorial",legacy.tutorialDone,true);
    var clamped=migrateSettings({sens:99,fov:10});
    near("sensibilidade limitada",clamped.sens,CONFIG.settings.sensMax);
    eq("FOV limitado",clamped.fov,CONFIG.settings.fovMin);
    var junk=migrateSettings({difficulty:"x",quality:"ultra",
      gameMode:"x",best:-50});
    eq("dificuldade inválida cai no Normal",junk.difficulty,"normal");
    eq("qualidade inválida cai no padrão",junk.quality,
      CONFIG.settings.qualityDefault);
    eq("modo inválido cai no normal",junk.gameMode,"normal");
    eq("recorde negativo zera",junk.best,0);
    var skins=migrateSettings({skinOwned:["neon","neon","x"],
      skinEquipped:"carbono"});
    deep("skins saneadas sem duplicar",skins.skinOwned,
      ["padrao","neon"]);
    eq("equipada não possuída volta ao padrão",
      skins.skinEquipped,"padrao");
    var kept=migrateSettings({skinOwned:["neon"],
      skinEquipped:"neon",tutorialDone:false});
    eq("equipada válida preservada",kept.skinEquipped,"neon");
    eq("tutorialDone explícito preservado",kept.tutorialDone,false);
    var backup=makeSaveBackup({best:123,difficulty:"hard"},
      "2026-12-17T00:00:00Z");
    eq("backup tem formato próprio",backup.format,
      CONFIG.save.backupFormat);
    var parsed=parseSaveBackup(JSON.stringify(backup));
    t("backup válido importa",parsed.ok===true);
    eq("backup preserva recorde",parsed.settings.best,123);
    eq("backup preserva dificuldade",parsed.settings.difficulty,
      "hard");
    t("backup vazio recusado",parseSaveBackup("").ok===false);
    t("backup não-JSON recusado",
      parseSaveBackup("não é json").ok===false);
    t("backup de outro formato recusado",parseSaveBackup(
      JSON.stringify({format:"outro",backupVersion:1,
        save:{best:1}})).ok===false);
    t("backup de versão futura recusado",parseSaveBackup(
      JSON.stringify({format:CONFIG.save.backupFormat,
        backupVersion:99,save:{best:1}})).ok===false);
    t("save de versão futura recusado",parseSaveBackup(
      JSON.stringify({format:CONFIG.save.backupFormat,
        backupVersion:1,save:{v:99,best:1}})).ok===false);
    t("backup sem campos conhecidos recusado",parseSaveBackup(
      JSON.stringify({format:CONFIG.save.backupFormat,
        backupVersion:1,save:{foo:1}})).ok===false);
    eq("save ausente é empty",
      recoverSettingsFromRaw(null).status,"empty");
    eq("save válido é ok",
      recoverSettingsFromRaw('{"best":42}').status,"ok");
    var salvaged=recoverSettingsFromRaw(
      '{"best":777,"difficulty":"hard",quebrado');
    eq("save quebrado é resgatado",salvaged.status,"salvaged");
    eq("resgate mantém recorde",salvaged.settings.best,777);
    eq("resgate mantém dificuldade",
      salvaged.settings.difficulty,"hard");
    eq("lixo sem campos é corrupt",
      recoverSettingsFromRaw("lixo qualquer").status,"corrupt");
    var target={best:1,extra:2};
    var applied=applySettingsInPlace(target,{best:9});
    t("importação troca no mesmo objeto",applied===target);
    eq("importação aplica recorde",target.best,9);
    t("importação remove campo estranho",
      !("extra" in target));
  });

  run("seed do desafio",function(){
    eq("chave de data com zeros",
      dailyDateKey(new Date(2026,0,5)),"2026-01-05");
    eq("seed determinística",dailySeed("2026-12-17"),
      dailySeed("2026-12-17"));
    t("datas vizinhas, seeds diferentes",
      dailySeed("2026-12-17")!==dailySeed("2026-12-18"));
    var rule=dailyRuleForKey("2026-12-17");
    t("regra do dia é conhecida",CONFIG.daily.rules.some(
      function(r){return r.id===rule.id;}));
    eq("regra determinística",dailyRuleForKey("2026-12-17").id,
      rule.id);
    var a=mulberry32(42),b=mulberry32(42),seqA=[],seqB=[],i;
    for(i=0;i<5;i++){seqA.push(a());seqB.push(b());}
    deep("mulberry32 mesma seed, mesma sequência",seqA,seqB);
    t("mulberry32 dentro de [0,1)",seqA.every(
      function(v){return v>=0&&v<1;}));
    t("mulberry32 seeds diferentes divergem",
      mulberry32(1)()!==mulberry32(2)());
    t("seed da onda muda com a onda",
      dailyWaveSeed("2026-12-17",1)!==dailyWaveSeed("2026-12-17",2));
    t("seed da onda muda com a data",
      dailyWaveSeed("2026-12-17",1)!==dailyWaveSeed("2026-12-18",1));
    t("seed da onda não colide com a da regra",
      dailyWaveSeed("2026-12-17",1)!==dailySeed("2026-12-17"));
    var q1=buildWaveQueue(3,dailyWaveRng("2026-12-17",3));
    var q2=buildWaveQueue(3,dailyWaveRng("2026-12-17",3));
    deep("fila do desafio igual pra todo mundo",q1,q2);
    eq("onda 3 tem total da curva + bruto",q1.length,10);
    eq("bruto fecha a fila da onda 3",q1[q1.length-1],"brute");
    var qOther=buildWaveQueue(4,dailyWaveRng("2026-12-18",4));
    var qSame=buildWaveQueue(4,dailyWaveRng("2026-12-17",4));
    t("outro dia, outra fila",JSON.stringify(qOther)!==
      JSON.stringify(qSame));
    var bossQ=buildWaveQueue(5,dailyWaveRng("2026-12-17",5));
    eq("onda de chefão tem total + chefão",bossQ.length,11);
    eq("onda 5 tem exatamente um chefão",bossQ.filter(
      function(x){return ["megabug","ceobot","dronemother",
        "brutesupreme"].indexOf(x)>=0;}).length,1);
    var qWave1=buildWaveQueue(1,dailyWaveRng("2026-12-17",1));
    eq("onda 1 tem 6 inimigos",qWave1.length,6);
    t("onda 1 só bug/bot",qWave1.every(function(x){
      return x==="bug"||x==="bot";}));
  });

  run("dificuldade",function(){
    eq("sanitize aceita válido",sanitizeDifficulty("hard"),"hard");
    eq("sanitize recusa lixo",sanitizeDifficulty("x"),"normal");
    eq("sanitize recusa null",sanitizeDifficulty(null),"normal");
    eq("vida no Fácil",scaledEnemyHp(100,1,"easy"),75);
    eq("vida no Normal é a histórica",
      scaledEnemyHp(100,1,"normal"),100);
    eq("vida no Difícil",scaledEnemyHp(100,1,"hard"),135);
    eq("vida escala com a onda",scaledEnemyHp(50,1.16,"normal"),58);
    eq("vida mínima 1",scaledEnemyHp(1,0.1,"easy"),1);
    near("dano recebido no Fácil",scaledDamageTaken(100,"easy"),65);
    near("dano recebido no Normal",scaledDamageTaken(100,"normal"),
      100);
    near("dano recebido no Difícil",scaledDamageTaken(100,"hard"),
      140);
    eq("cura por onda no Fácil",waveHealAmount("easy"),22);
    eq("cura por onda no Normal",waveHealAmount("normal"),14);
    eq("cura por onda no Difícil",waveHealAmount("hard"),7);
    var best=sanitizeBestByDifficulty(
      {easy:100,normal:50,hard:-1},80);
    eq("recorde Fácil preservado",best.easy,100);
    eq("recorde Normal funde com legado",best.normal,80);
    eq("recorde inválido zera",best.hard,0);
    var rank=sanitizeRankByDifficulty(
      {normal:[{score:100,wave:3,time:60,kills:10}]},
      [{score:100,wave:3,time:60,kills:10},
       {score:50,wave:2,time:30,kills:5}]);
    eq("ranking funde sem duplicar",rank.normal.length,2);
    eq("ranking ordenado",rank.normal[0].score,100);
    var daily=sanitizeDailyByDifficulty(
      {hard:{"2026-12-17":{score:10,wave:2,kills:5,rule:"fast"}}},
      {"2026-12-17":{score:20,wave:3,kills:9,rule:"fast"}});
    eq("desafio legado vira Normal",
      daily.normal["2026-12-17"].score,20);
    eq("desafio Difícil separado",
      daily.hard["2026-12-17"].score,10);
  });

  run("tutorial",function(){
    var steps=tutorialStepsFor(false);
    deep("ordem das dicas",steps.map(function(s){return s.id;}),
      ["move","shoot","reload","dashCoffee","swap"]);
    t("texto de toque difere do PC",
      tutorialStepsFor(true)[0].text!==steps[0].text);
    var st=tutorialCreateState();
    eq("estado inicial inativo",st.active,false);
    eq("inativo não avança",
      tutorialAdvanceState(st,10,steps),null);
    st.active=true;st.moveTime=CONFIG.tutorial.moveSeconds;
    t("mover satisfaz a dica",
      tutorialStepSatisfied(st,"move")===true);
    eq("tempo mínimo de leitura segura a dica",
      tutorialAdvanceState(st,0.5,steps),null);
    eq("dica cumprida avança",
      tutorialAdvanceState(st,0.5,steps),"advanced");
    eq("índice avançou",st.index,1);
    t("atirar ainda não satisfaz",!tutorialStepSatisfied(st,"shoot"));
    st.flags.shoot=true;
    eq("atirar avança",tutorialAdvanceState(st,1,steps),"advanced");
    st.flags.reload=true;
    eq("recarregar avança",
      tutorialAdvanceState(st,1,steps),"advanced");
    t("dash ou cafezinho satisfaz",
      !tutorialStepSatisfied(st,"dashCoffee"));
    st.flags.coffee=true;
    eq("dash/cafezinho avança pra troca",
      tutorialAdvanceState(st,1,steps),"advanced");
    t("trocar de arma ainda não satisfaz",
      !tutorialStepSatisfied(st,"swap"));
    st.flags.swap=true;
    eq("última dica conclui",
      tutorialAdvanceState(st,1,steps),"finished");
    eq("concluído desativa",st.active,false);
    var slow=tutorialCreateState();slow.active=true;
    eq("dica expira sozinha",tutorialAdvanceState(
      slow,CONFIG.tutorial.stepSeconds,steps),"advanced");
  });

  run("combo e estatísticas",function(){
    var combo={count:0,timer:0,best:0};
    comboRegisterKill(combo);
    eq("combo conta abate",combo.count,1);
    eq("combo renova janela",combo.timer,
      CONFIG.combo.windowSeconds);
    comboRegisterKill(combo);comboRegisterKill(combo);
    eq("combo acumula",combo.count,3);
    eq("combo guarda o maior",combo.best,3);
    comboAdvance(combo,1);
    eq("combo vivo dentro da janela",combo.count,3);
    comboAdvance(combo,CONFIG.combo.windowSeconds);
    eq("combo expira",combo.count,0);
    eq("maior combo fica",combo.best,3);
    deep("armas das estatísticas",
      Object.keys(emptyWeaponStats()).sort(),
      CONFIG.stats.weaponKinds.slice().sort());
    var life=sanitizeLifetime({games:-5,kills:"12",bestWave:99999,
      weapons:{rifle:{shots:10,hits:-1,kills:2},
        desconhecida:{shots:99}}});
    eq("lixo negativo zera",life.games,0);
    eq("número em texto aproveita",life.kills,12);
    eq("teto por campo",life.bestWave,9999);
    eq("arma conhecida saneada",life.weapons.rifle.shots,10);
    eq("acerto negativo zera",life.weapons.rifle.hits,0);
    var base=sanitizeLifetime({games:2,kills:10,bestWave:5,
      weapons:{rifle:{shots:100,hits:50,kills:8}}});
    var merged=mergeLifetime(base,{kills:3,bestWave:7,
      weapons:{rifle:{shots:20,hits:5,kills:1}}});
    eq("fusão soma abates",merged.kills,13);
    eq("fusão mantém partidas",merged.games,2);
    eq("fusão guarda melhor onda",merged.bestWave,7);
    eq("fusão soma tiros da arma",merged.weapons.rifle.shots,120);
    eq("fusão não muta a entrada",base.kills,10);
    eq("arma favorita por abates",favoriteWeapon(
      {rifle:{shots:10,hits:5,kills:2},
       smg:{shots:30,hits:9,kills:5}}),"smg");
    eq("sem abate, favorita é a mais disparada",favoriteWeapon(
      {rifle:{shots:10,hits:0,kills:0},
       pistol:{shots:40,hits:0,kills:0}}),"pistol");
    eq("sem tiro, sem favorita",favoriteWeapon(
      emptyWeaponStats()),null);
    eq("precisão simples",weaponAccuracy(20,5),25);
    eq("precisão tem teto de 100",weaponAccuracy(10,15),100);
    eq("precisão sem tiro é zero",weaponAccuracy(0,5),0);
    eq("hit-stop de chefão",hitStopMsFor("boss",false),
      CONFIG.hitstop.bossMs);
    eq("hit-stop desligado com reduced-motion",
      hitStopMsFor("boss",true),0);
    eq("hit-stop só pra abate pesado",hitStopMsFor("bug",false),0);
    near("tom do tiro no piso",shotPitchFactor(0),
      1-CONFIG.audio.shotPitchVar);
    near("tom do tiro no teto",shotPitchFactor(1),
      1+CONFIG.audio.shotPitchVar);
    t("dica por agressor conhecido",
      deathTipFor("brute",3,10).indexOf("escopeta")>=0);
    eq("dica genérica determinística",deathTipFor("x",3,10),
      deathTipFor("x",3,10));
  });

  run("transições de estado",function(){
    deep("estados do jogo",GAME_STATES,
      ["menu","playing","paused","shop","over"]);
    t("menu inicia partida",canTransition("menu","playing"));
    t("menu não pausa",!canTransition("menu","paused"));
    t("menu não abre loja",!canTransition("menu","shop"));
    t("jogando pausa",canTransition("playing","paused"));
    t("jogando abre loja",canTransition("playing","shop"));
    t("jogando morre",canTransition("playing","over"));
    t("jogando reinicia",canTransition("playing","playing"));
    t("jogando volta ao menu",canTransition("playing","menu"));
    t("pausa retoma",canTransition("paused","playing"));
    t("pausa não abre loja",!canTransition("paused","shop"));
    t("pausa não morre",!canTransition("paused","over"));
    t("loja volta ao jogo",canTransition("shop","playing"));
    t("loja não pausa",!canTransition("shop","paused"));
    t("game over reinicia",canTransition("over","playing"));
    t("game over volta ao menu",canTransition("over","menu"));
    t("estado desconhecido recusado",!canTransition("x","playing"));
    t("destino desconhecido recusado",
      !canTransition("playing","x"));
    var phys=computePhysicsSteps(0,1/60,1/60,4,{steps:0,accum:0});
    eq("passo fixo a 60 FPS",phys.steps,1);
    phys=computePhysicsSteps(0,0.5,1/60,4,{steps:0,accum:0});
    eq("teto anti-espiral",phys.steps,4);
    phys=computePhysicsSteps(0,0,1/60,4,{steps:0,accum:0});
    eq("sem dt, sem passo",phys.steps,0);
  });


  run("conquistas e ranking com nome",function(){
    eq("20 conquistas definidas",ACHIEVEMENT_DEFS.length,20);
    eq("ids únicos",new Set(ACHIEVEMENT_DEFS.map(
      function(d){return d.id;})).size,20);
    eq("nome limpo",sanitizePlayerName("  Henrique   R  "),
      "Henrique R");
    eq("nome sem HTML",sanitizePlayerName("<b>HR</b>"),"bHR/b");
    eq("nome tem teto",sanitizePlayerName("123456789012345").length,
      CONFIG.achievements.nameMax);
    eq("nome lixo vira vazio",sanitizePlayerName(42),"");
    var san=sanitizeAchievements({"cacador-100":123,
      "desconhecida":5,"combo-5":true,"onda-5":-3});
    eq("conquista conhecida preserva data",san["cacador-100"],123);
    t("conquista desconhecida fora",!("desconhecida" in san));
    eq("true vira retroativa sem data",san["combo-5"],0);
    t("data negativa fora",!("onda-5" in san));
    var empty=achievementMetrics(null);
    eq("sem prova, sem abate",empty.kills,0);
    eq("sem prova, sem mapa",empty.mapsCount,0);
    var runCtx={lifetime:{games:2,kills:90,headshots:20,bestWave:3,
        bestCombo:4,mapsVisited:[0]},
      run:{kills:15,headshots:6,bestCombo:7,wave:5,bossKills:1,
        wavesCleared:2,maps:[1],mode:"normal",
        difficulty:"normal",playSeconds:600}};
    var m=achievementMetrics(runCtx);
    eq("abates somam vida inteira + partida",m.kills,105);
    eq("headshots somam",m.headshots,26);
    eq("melhor onda é o máximo",m.bestWave,5);
    eq("chefão da partida conta",m.bossKills,1);
    eq("mapas unem vida inteira + partida",m.mapsCount,2);
    eq("rua neon provada",m.mapStreet,1);
    eq("telhado ainda não",m.mapRoof,0);
    var earned=earnedAchievementIds(runCtx);
    t("caçador desbloqueia",earned.indexOf("cacador-100")>=0);
    t("combo 5 desbloqueia",earned.indexOf("combo-5")>=0);
    t("chefão desbloqueia",earned.indexOf("chefao-1")>=0);
    t("combo 10 ainda não",earned.indexOf("combo-10")<0);
    /* retroativo só com prova */
    var oldSave={best:9000,skinOwned:["padrao","neon"],
      lifetime:{games:12,kills:150,headshots:30,bestWave:6,
        bestCombo:6,playSeconds:2000},
      survivalRank:[{score:5000,wave:5,time:300,kills:80}],
      dailyBest:{"2026-12-17":{score:100,wave:2,kills:9,
        rule:"fast"}},
      playerName:"  HR  ",padSens:99,
      achievements:{"inventada":1}};
    var mig=migrateSettings(oldSave);
    eq("nome migrado saneado",mig.playerName,"HR");
    near("sensibilidade do controle limitada",mig.padSens,
      CONFIG.gamepad.sensMax);
    t("retroativa: primeira onda",
      "primeira-onda" in mig.achievements);
    t("retroativa: caçador","cacador-100" in mig.achievements);
    t("retroativa: onda 5","onda-5" in mig.achievements);
    t("retroativa: sobrevivente",
      "sobrevivente-5" in mig.achievements);
    t("retroativa: desafio","desafio-dia" in mig.achievements);
    t("retroativa: skin","skin-1" in mig.achievements);
    t("retroativa: veterano","veterano-10" in mig.achievements);
    t("sem prova: chefão não concede",
      !("chefao-1" in mig.achievements));
    t("sem prova: rua neon não concede",
      !("rua-neon" in mig.achievements));
    t("sem prova: telhado não concede",
      !("telhado" in mig.achievements));
    t("sem prova: Difícil não concede",
      !("dificil-onda" in mig.achievements));
    t("inventada não entra",!("inventada" in mig.achievements));
    eq("retroativa sem data inventada",
      mig.achievements["cacador-100"],0);
    var mig2=migrateSettings(mig);
    deep("migração idempotente",mig2.achievements,mig.achievements);
    var hardProof=migrateSettings({
      survivalRankByDifficulty:{hard:[
        {score:100,wave:2,time:60,kills:10,name:"HR"}]}});
    t("ranking Difícil onda 2 prova a conquista",
      "dificil-onda" in hardProof.achievements);
    /* evaluate: novas, sem mutar, sem repetir */
    var before={"primeira-onda":5};
    var ev=evaluateAchievements(before,runCtx,999);
    t("evaluate não muta a entrada",
      Object.keys(before).length===1);
    t("evaluate devolve as novas",ev.newly.length>0);
    eq("nova ganha a data",ev.unlocked["cacador-100"],999);
    eq("antiga mantém a data",ev.unlocked["primeira-onda"],5);
    eq("segunda avaliação não repete",
      evaluateAchievements(ev.unlocked,runCtx,1000).newly.length,0);
    /* ranking com nome */
    var rankName=sanitizeSurvivalRank([
      {score:100,wave:3,time:60,kills:10,name:"  HR "},
      {score:50,wave:2,time:30,kills:5}],5);
    eq("nome guardado na entrada",rankName[0].name,"HR");
    eq("entrada antiga sem nome válida",rankName[1].name,"");
    var inserted=insertSurvivalRank(rankName,
      {score:200,wave:4,time:90,kills:20,name:"HENRIQUE"},5);
    eq("inserção com nome no topo",inserted.rank[0].name,"HENRIQUE");
    eq("posição da inserção",inserted.position,0);
    var dedup=sanitizeRankByDifficulty({normal:[
      {score:100,wave:3,time:60,kills:10,name:"HR"},
      {score:100,wave:3,time:60,kills:10,name:"OUTRO"}]},
      [{score:100,wave:3,time:60,kills:10,name:"HR"}]);
    eq("mesmo placar, nomes diferentes coexistem",
      dedup.normal.length,2);
    /* contadores novos da vida inteira */
    var life2=sanitizeLifetime({bossKills:3,wavesCleared:7,
      mapsVisited:[2,0,2,9],hardBestWave:4});
    eq("chefões saneados",life2.bossKills,3);
    deep("mapas saneados sem duplicar",life2.mapsVisited,[0,2]);
    var merged2=mergeLifetime(life2,{bossKills:2,wavesCleared:1,
      mapsVisited:[1],hardBestWave:2,survivalBestWave:6});
    eq("fusão soma chefões",merged2.bossKills,5);
    deep("fusão une mapas",merged2.mapsVisited,[0,1,2]);
    eq("fusão guarda maior onda no Difícil",
      merged2.hardBestWave,4);
    eq("fusão guarda onda de sobrevivência",
      merged2.survivalBestWave,6);
  });

  run("controle (gamepad)",function(){
    eq("sensibilidade lixo cai no padrão",sanitizePadSens("x"),
      CONFIG.gamepad.sensDefault);
    near("sensibilidade limitada",sanitizePadSens(99),
      CONFIG.gamepad.sensMax);
    eq("eixo dentro da deadzone é zero",
      padDeadzoneAxis(0.1,0.18),0);
    near("eixo cheio é 1",padDeadzoneAxis(1,0.18),1);
    near("eixo negativo cheio é -1",padDeadzoneAxis(-1,0.18),-1);
    t("eixo parcial reescalado",
      padDeadzoneAxis(0.59,0.18)>0.49&&
      padDeadzoneAxis(0.59,0.18)<0.51);
    var still=padStick(0.1,-0.1,0.18);
    eq("analógico parado é neutro",still.mag,0);
    var diag=padStick(1,1,0.18);
    near("diagonal tem magnitude 1",diag.mag,1);
    t("diagonal mantém direção",diag.x>0.7&&diag.y>0.7);
    var half=padStick(0.59,0,0.18);
    t("meio analógico anda devagar",
      half.x>0.49&&half.x<0.51&&half.mag<0.51);
    eq("botão analógico lê valor",
      padButtonValue({pressed:false,value:0.7}),0.7);
    t("gatilho acima do limiar aperta",
      padButtonDown({value:0.4}));
    t("gatilho abaixo do limiar não aperta",
      !padButtonDown({value:0.2}));
    var fake={axes:[0,-1,1,0],buttons:[]};
    for(var bi=0;bi<16;bi++)fake.buttons.push({pressed:false,value:0});
    fake.buttons[7]={pressed:true,value:1};
    fake.buttons[6]={pressed:false,value:0.5};
    fake.buttons[10]={pressed:true,value:1};
    fake.buttons[0]={pressed:true,value:1};
    var snap=padSnapshot(fake);
    t("foto: RT atira",snap.fire===true);
    t("foto: LT mira",snap.ads===true);
    t("foto: L3 corre",snap.sprint===true);
    t("foto: A apertado",snap.buttons[0]===true);
    near("foto: analógico esquerdo pra frente",snap.move.y,-1);
    near("foto: analógico direito pra direita",snap.look.x,1);
    var none=padSnapshot(null);
    eq("sem controle, foto neutra",none.move.mag+none.look.mag,0);
    t("sem controle, sem tiro",none.fire===false);
    eq("A pula jogando",
      padCommandForButton(0,"playing").cmd,"jump");
    eq("B é dash jogando",
      padCommandForButton(1,"playing").cmd,"dash");
    eq("X recarrega",padCommandForButton(2,"playing").cmd,"reload");
    eq("Y interage/elevador",
      padCommandForButton(3,"playing").cmd,"interact");
    eq("LB é granada",padCommandForButton(4,"playing").cmd,"grenade");
    eq("RB troca de arma",
      padCommandForButton(5,"playing").cmd,"weaponCycle");
    eq("R3 é chave",padCommandForButton(11,"playing").cmd,"melee");
    eq("D-pad cima é cafezinho",
      padCommandForButton(12,"playing").cmd,"ability");
    eq("Start pausa",padCommandForButton(9,"playing").cmd,"pause");
    eq("A confirma no menu",
      padCommandForButton(0,"menu").cmd,"confirm");
    eq("D-pad navega no menu",
      padCommandForButton(13,"menu").cmd,"menuNav");
    eq("Start inicia no menu",
      padCommandForButton(9,"menu").cmd,"start");
    eq("B retoma na pausa",
      padCommandForButton(1,"paused").cmd,"resume");
    eq("B fecha a loja",
      padCommandForButton(1,"shop").cmd,"closeShop");
    eq("Y elevador na loja",
      padCommandForButton(3,"shop").cmd,"elevator");
    eq("B volta ao menu no game over",
      padCommandForButton(1,"over").cmd,"menu");
    var prev=[],curr=[];
    for(var ci=0;ci<16;ci++){prev.push(false);curr.push(false);}
    curr[7]=true;curr[0]=true;curr[10]=true;
    var edges=padEdgeCommands(prev,curr,"playing");
    eq("bordas: tiro + pulo (correr é segurado)",edges.length,2);
    t("borda de tiro desce",edges.some(
      function(c){return c.cmd==="fireDown";}));
    var edgesUp=padEdgeCommands(curr,prev,"playing");
    deep("soltar gatilho sobe o tiro",
      edgesUp.map(function(c){return c.cmd;}),["fireUp"]);
    eq("segurar não repete comando",
      padEdgeCommands(curr,curr,"playing").length,0);
    var lookR=padLookAngles(0,0,{x:1,y:0,mag:1},0.1,1,0,1);
    t("analógico direito gira pra direita",lookR.yaw<0);
    var lookU=padLookAngles(0,0,{x:0,y:-1,mag:1},0.1,1,0,1);
    t("analógico pra cima mira pra cima",lookU.pitch>0);
    var lookNone=padLookAngles(0.5,0.2,{x:0,y:0,mag:0},0.1,1,0,1);
    eq("analógico neutro não gira",lookNone.yaw,0.5);
    var lookFast=padLookAngles(0,0,{x:1,y:0,mag:1},0.1,2,0,1);
    t("sensibilidade maior gira mais",
      Math.abs(lookFast.yaw)>Math.abs(lookR.yaw));
    var lookAds=padLookAngles(0,0,{x:1,y:0,mag:1},0.1,1,1,1);
    t("ADS reduz a mira do controle",
      Math.abs(lookAds.yaw)<Math.abs(lookR.yaw));
    eq("pitch tem teto",
      padLookAngles(0,1.44,{x:0,y:-1,mag:1},1,2,0,1).pitch,1.45);
    eq("menu: analógico pra baixo",
      padMenuStickDirection(0,0.9),"down");
    eq("menu: analógico parado",padMenuStickDirection(0.2,0.2),"");
    var rumble=padRumbleParams([60,40,90]);
    eq("rumble soma a duração",rumble.duration,190);
    t("rumble forte em pancada grande",
      rumble.strongMagnitude>rumble.weakMagnitude);
    eq("rumble tem teto",padRumbleParams([5000]).duration,1000);
    var mv=moveVectorFrom({},{x:0,y:0},{ix:0,iz:0,len:0},
      {x:0.5,y:-0.5});
    near("movimento analógico parcial",mv.ix,0.5);
    var mvCap=moveVectorFrom({w:true},{x:0,y:0},
      {ix:0,iz:0,len:0},{x:0,y:-1});
    near("teclado + controle não passa de 1",mvCap.len,1);
  });

  run("curva e eventos de onda",function(){
    function seqRng(vals){
      var i=0;
      return function(){return vals[Math.min(i++,vals.length-1)];};
    }
    /* fases e totais da curva suave */
    eq("onda 1 é normal",wavePhaseFor(1),"normal");
    eq("onda 4 é pico pré-chefão",wavePhaseFor(4),"peak");
    eq("onda 5 é chefão",wavePhaseFor(5),"boss");
    eq("onda 6 é respiro",wavePhaseFor(6),"breathing");
    eq("onda 7 volta ao normal",wavePhaseFor(7),"normal");
    eq("total onda 1",waveBaseTotal(1),6);
    eq("total onda 2",waveBaseTotal(2),8);
    eq("total onda 3",waveBaseTotal(3),9);
    eq("pico onda 4",waveBaseTotal(4),12);
    eq("escolta do chefão onda 5",waveBaseTotal(5),10);
    eq("respiro onda 6",waveBaseTotal(6),12);
    eq("total onda 7",waveBaseTotal(7),16);
    eq("pico onda 9",waveBaseTotal(9),21);
    eq("escolta onda 10",waveBaseTotal(10),15);
    eq("respiro onda 11",waveBaseTotal(11),19);
    t("curva cresce sem saltos",
      waveBaseTotal(13)>waveBaseTotal(12)&&
      waveBaseTotal(14)-waveBaseTotal(13)<=5);
    /* vida com teto suave e velocidade subindo */
    near("vida onda 1 é a base",hpScaleForWave(1,false),1);
    near("vida onda 8",hpScaleForWave(8,false),1.98);
    near("vida onda 9 desacelera",hpScaleForWave(9,false),2.05);
    near("vida onda 20 sem esponja",hpScaleForWave(20,false),2.82);
    near("vida tem teto",hpScaleForWave(80,false),
      CONFIG.waves.hpScaleCap);
    near("chefão onda 5 na base",hpScaleForWave(5,true),1);
    near("chefão onda 10",hpScaleForWave(10,true),1.275);
    near("chefão tem teto",hpScaleForWave(90,true),
      CONFIG.waves.bossHpScaleCap);
    near("velocidade onda 1",speedScaleForWave(1),1);
    near("velocidade onda 11",speedScaleForWave(11),1.12);
    near("velocidade tem teto",speedScaleForWave(60),
      CONFIG.waves.speedScaleCap);
    /* pesos somam 100 e destravam os novos na onda certa */
    t("pesos somam 100 em toda faixa",
      CONFIG.waves.weights.every(function(stage){
        var sum=0;
        for(var k in stage)if(k!=="from")sum+=stage[k];
        return sum===100;
      }));
    eq("onda 1 sorteio baixo é bug",pickWaveType(1,0), "bug");
    eq("onda 1 sorteio alto é robô",pickWaveType(1,0.9),"bot");
    eq("drone entra na onda 2",pickWaveType(2,0.9),"drone");
    eq("vírus entra na onda 3",pickWaveType(3,0.99),"virus");
    eq("atirador entra na onda 4",pickWaveType(4,0.9),"sniper");
    eq("explosivo entra na onda 4",pickWaveType(4,0.97),"bomber");
    var ghostEarly=false,gi;
    for(gi=0;gi<100;gi++)
      if(pickWaveType(5,gi/100)==="ghost")ghostEarly=true;
    t("invisível não aparece antes da onda 6",!ghostEarly);
    eq("invisível entra na onda 6",pickWaveType(6,0.99),"ghost");
    eq("onda tardia tem atirador",pickWaveType(13,0.7),"sniper");
    /* brutos na curva nova */
    eq("bruto na onda 3",bruteCountForWave(3,null),1);
    eq("um bruto só na onda 6",bruteCountForWave(6,null),1);
    eq("dois brutos da onda 9",bruteCountForWave(9,null),2);
    eq("sem bruto no chefão",bruteCountForWave(15,null),0);
    eq("elite garante bruto",bruteCountForWave(8,"elite"),1);
    eq("enxame sem bruto",bruteCountForWave(9,"swarm"),0);
    /* seleção de evento */
    eq("sem evento antes da onda 4",
      waveEventFor(3,seqRng([0,0]),""),null);
    eq("sem evento no chefão",
      waveEventFor(10,seqRng([0,0]),""),null);
    eq("sem evento no respiro",
      waveEventFor(11,seqRng([0,0]),""),null);
    eq("sorteio alto, sem evento",
      waveEventFor(4,seqRng([0.99]),""),null);
    eq("primeiro evento é enxame",
      waveEventFor(4,seqRng([0,0]),"").id,"swarm");
    eq("evento não repete o anterior",
      waveEventFor(7,seqRng([0,0]),"swarm").id,"drones");
    eq("faixa do elite",waveEventFor(8,seqRng([0,0.55]),"").id,
      "elite");
    eq("faixa do bônus",waveEventFor(9,seqRng([0,0.8]),"").id,
      "bonus");
    /* planos de evento: composição, total e teto */
    var swarm=buildWavePlan(8,seqRng([0,0,0.5]),"");
    eq("plano enxame",swarm.eventId,"swarm");
    eq("enxame tem mais cabeças",swarm.total,
      waveTotalFor(8,"swarm"));
    t("enxame só bug/vírus",swarm.queue.every(function(x){
      return x==="bug"||x==="virus"||x==="virusMini";}));
    eq("teto do enxame é o teto geral",swarm.cap,
      CONFIG.caps.enemies);
    var drones=buildWavePlan(8,seqRng([0,0.3,0.5]),"");
    eq("plano drones",drones.eventId,"drones");
    t("só drones na fila",drones.queue.every(function(x){
      return x==="drone";}));
    eq("teto dos drones",drones.cap,9);
    var elite=buildWavePlan(8,seqRng([0,0.55,0.5]),"");
    eq("plano elite",elite.eventId,"elite");
    eq("elite fecha com bruto",elite.queue[elite.total-1],"brute");
    eq("teto da elite",elite.cap,7);
    t("elite vale o dobro",elite.event.scoreMul===2&&
      elite.event.hpMul>1.5);
    var bonus=buildWavePlan(8,seqRng([0,0.8,0.5]),"");
    eq("plano bônus",bonus.eventId,"bonus");
    t("bônus é onda leve",bonus.total<waveBaseTotal(8));
    t("bônus reforça drops",bonus.event.dropMul>2);
    eq("teto do bônus",bonus.cap,8);
    eq("teto sem evento",waveCapForEvent(null),
      CONFIG.caps.enemies);
    eq("teto de evento desconhecido",waveCapForEvent("x"),
      CONFIG.caps.enemies);
    /* ritmo: abertura, pico, respiro da cauda e eventos */
    near("spawn abertura onda 1",spawnIntervalForWave(1,0,null),
      CONFIG.waves.spawnBase);
    t("pico no meio da fila",
      spawnIntervalForWave(7,0.5,null)<
      spawnIntervalForWave(7,0,null));
    t("respiro na cauda",
      spawnIntervalForWave(7,0.9,null)>
      spawnIntervalForWave(7,0,null));
    t("enxame spawna rápido",
      spawnIntervalForWave(8,0.5,"swarm")<
      spawnIntervalForWave(8,0.5,null));
    t("elite spawna devagar",
      spawnIntervalForWave(8,0.5,"elite")>
      spawnIntervalForWave(8,0.5,null));
    near("ritmo tem piso",spawnIntervalForWave(40,0.5,"swarm"),0.34);
    /* desafio: plano inteiro determinístico, evento incluso */
    var planA=buildWavePlan(7,dailyWaveRng("2026-12-17",7),
      dailyPrevEventId("2026-12-17",7));
    var planB=buildWavePlan(7,dailyWaveRng("2026-12-17",7),
      dailyPrevEventId("2026-12-17",7));
    deep("plano do desafio igual pra todo mundo",
      planA.queue,planB.queue);
    eq("evento do desafio determinístico",planA.eventId,
      planB.eventId);
    var prevEv="",repeat=false,bossOk=true,capOk=true,w;
    for(w=1;w<=20;w++){
      var pl=buildWavePlan(w,dailyWaveRng("2026-12-17",w),
        dailyPrevEventId("2026-12-17",w));
      if(pl.eventId&&pl.eventId===prevEv)repeat=true;
      prevEv=pl.eventId||"";
      if(pl.cap>CONFIG.caps.enemies)capOk=false;
      var bosses=pl.queue.filter(function(x){
        return ["megabug","ceobot","dronemother",
          "brutesupreme"].indexOf(x)>=0;}).length;
      if(isBossWave(w)&&(bosses!==1||pl.eventId))bossOk=false;
      if(!isBossWave(w)&&bosses!==0)bossOk=false;
      if(wavePhaseFor(w)==="breathing"&&pl.eventId)bossOk=false;
    }
    t("desafio nunca repete evento seguido",!repeat);
    t("chefão a cada 5 sem evento, respiro sem evento",bossOk);
    t("teto de simultâneos sempre respeitado",capOk);
    eq("anterior do desafio é texto",
      typeof dailyPrevEventId("2026-12-17",9),"string");
  });

  run("inimigos novos (lógica pura)",function(){
    eq("atirador destrava na onda 4",newEnemyUnlockWave("sniper"),4);
    eq("explosivo destrava na onda 4",newEnemyUnlockWave("bomber"),4);
    eq("invisível destrava na onda 6",newEnemyUnlockWave("ghost"),6);
    eq("tipo clássico sem trava",newEnemyUnlockWave("bug"),0);
    /* atirador de cobertura */
    eq("atirador colado recua",sniperDecision(5,true),"retreat");
    eq("atirador longe avança",sniperDecision(30,true),"advance");
    eq("atirador na faixa mira",sniperDecision(14,true),"aim");
    eq("atirador sem visão reposiciona",
      sniperDecision(14,false),"reposition");
    eq("atirador longe sem visão avança",
      sniperDecision(21,false),"advance");
    eq("atirador longe com visão avança",
      sniperDecision(19,true),"advance");
    eq("atirador no limite mira",sniperDecision(17,true),"aim");
    /* invisível temporário */
    t("invisível revela ao atacar",
      ghostShouldReveal(12,true,0,0)===true);
    t("invisível revela perto",
      ghostShouldReveal(5,false,0,0)===true);
    t("invisível revela na janela de dano",
      ghostShouldReveal(12,false,5,8)===true);
    t("invisível longe não revela à toa",
      ghostShouldReveal(12,false,9,8)===false);
    t("invisível camufla longe",
      ghostShouldCloak(12,9,8)===true);
    t("invisível não camufla perto",
      ghostShouldCloak(5,9,8)===false);
    t("invisível não camufla recém-atingido",
      ghostShouldCloak(12,5,8)===false);
    near("opacidade camuflado é vulto",ghostOpacityTarget(true),
      CONFIG.enemies.ghost.cloakedOpacity);
    t("vulto ainda é visível de leve",
      ghostOpacityTarget(true)>0.05&&ghostOpacityTarget(true)<0.3);
    near("opacidade visível",ghostOpacityTarget(false),
      CONFIG.enemies.ghost.visibleOpacity);
    /* explosivo justo */
    t("pavio acende perto",bomberShouldFuse(2.5)===true);
    t("pavio não acende longe",bomberShouldFuse(6)===false);
    eq("dano colado é o teto",bomberPlayerDamage(0,0),
      CONFIG.enemies.bomber.playerMaxDmg);
    eq("fora do raio não machuca",
      bomberPlayerDamage(CONFIG.enemies.bomber.radius,0),0);
    eq("longe não machuca",bomberPlayerDamage(9,0),0);
    var meleeDmg=bomberPlayerDamage(2.35,0);
    t("matar na chave e ficar custa pouco",
      meleeDmg>0&&meleeDmg<=9);
    t("pular alivia a explosão",
      bomberPlayerDamage(1,2)<bomberPlayerDamage(1,0));
    t("dano cai com a distância",
      bomberPlayerDamage(0.5,0)>bomberPlayerDamage(1.5,0)&&
      bomberPlayerDamage(1.5,0)>bomberPlayerDamage(2.5,0)&&
      bomberPlayerDamage(2.5,0)>bomberPlayerDamage(3.5,0));
    eq("fogo amigo no centro",bomberEnemyDamage(0),
      CONFIG.enemies.bomber.enemyDmg);
    eq("fogo amigo fora do alcance",bomberEnemyDamage(9),0);
    t("fogo amigo no meio do raio",
      bomberEnemyDamage(2)>0&&
      bomberEnemyDamage(2)<CONFIG.enemies.bomber.enemyDmg);
    t("pavio da morte dá tempo de sair",
      CONFIG.enemies.bomber.deathFuseSeconds>=0.8);
    /* dicas e radar dos novos */
    t("dica do atirador fala do laser",
      deathTipFor("sniper",6,20).indexOf("laser")>=0);
    t("dica do invisível fala de aparecer",
      deathTipFor("ghost",8,20).indexOf("aparece")>=0);
    t("dica do explosivo fala de detonar",
      deathTipFor("bomber",6,20).indexOf("detona")>=0);
    t("radar distingue os novos",
      radarEnemyColor("sniper",false)!==
        radarEnemyColor("ghost",false)&&
      radarEnemyColor("ghost",false)!==
        radarEnemyColor("bomber",false));
    t("radar daltônico tem cor pros novos",
      !!radarEnemyColor("sniper",true)&&
      !!radarEnemyColor("ghost",true)&&
      !!radarEnemyColor("bomber",true));
  });

  run("upgrades, arma rara e fases do chefão",function(){
    /* preços: crescem por nível, teto vira null, lixo vira null */
    var c0=weaponUpgradeCost("rifle","damage",0);
    var c1=weaponUpgradeCost("rifle","damage",1);
    var c4=weaponUpgradeCost("rifle","damage",4);
    t("preço de upgrade positivo",c0>0);
    t("preço cresce por nível",c1>c0&&c4>c1);
    eq("nível máximo não tem preço",
      weaponUpgradeCost("rifle","damage",
        CONFIG.weaponUpgrades.maxLevel),null);
    eq("trilha desconhecida sem preço",
      weaponUpgradeCost("rifle","x",0),null);
    eq("arma desconhecida sem preço",
      weaponUpgradeCost("x","damage",0),null);
    t("precisão paga mais que rifle",
      weaponUpgradeCost("sniper","damage",0)>c0);
    t("pistola paga menos que rifle",
      weaponUpgradeCost("pistol","damage",0)<c0);
    CONFIG.stats.weaponKinds.forEach(function(kind){
      CONFIG.weaponUpgrades.order.forEach(function(track){
        var prev=0,ok=true;
        for(var lv=0;lv<CONFIG.weaponUpgrades.maxLevel;lv++){
          var c=weaponUpgradeCost(kind,track,lv);
          if(!(c>prev))ok=false;
          prev=c;
        }
        t("preços crescentes "+kind+"/"+track,ok);
      });
    });
    /* efeitos: nível 0 é a fábrica, cada trilha mexe no seu número */
    var def={damage:20,interval:0.1,reloadTime:1.4,mag:30,
      ammoPickup:60};
    var base=effectiveWeaponStats(def,null);
    eq("nível 0 dano de fábrica",base.damage,20);
    eq("nível 0 pente de fábrica",base.mag,30);
    near("nível 0 cadência de fábrica",base.interval,0.1);
    var dmg5=effectiveWeaponStats(def,{damage:5});
    near("dano nível 5 é +50%",dmg5.damage,30);
    var rate5=effectiveWeaponStats(def,{rate:5});
    t("cadência nível 5 atira mais rápido",
      rate5.interval<base.interval*0.75);
    t("recarga nível 5 é mais rápida",
      rate5.reloadTime<base.reloadTime*0.75);
    var mag2=effectiveWeaponStats(def,{mag:2});
    eq("pente nível 2 é +50%",mag2.mag,45);
    var smallMag=effectiveWeaponStats(
      {damage:155,interval:1.45,reloadTime:2.4,mag:5,ammoPickup:10},
      {mag:1});
    t("pente pequeno ganha pelo menos +1",smallMag.mag>=6);
    var res2=effectiveWeaponStats(def,{reserve:2});
    eq("reserva nível 2 dobra a coleta",res2.ammoPickup,120);
    /* saneamento e estado fresco por partida */
    var sane=sanitizeWeaponUpgradeLevels(
      {damage:99,rate:-2,mag:2.9,reserve:"x",extra:5});
    eq("nível acima do teto limita",sane.damage,
      CONFIG.weaponUpgrades.maxLevel);
    eq("nível negativo zera",sane.rate,0);
    eq("nível fracionário corta",sane.mag,2);
    eq("nível lixo zera",sane.reserve,0);
    t("campo extra ignorado",!("extra" in sane));
    var freshA=emptyWeaponUpgrades(),freshB=emptyWeaponUpgrades();
    freshA.rifle.damage=5;
    eq("estado novo nasce zerado",freshB.rifle.damage,0);
    eq("total soma as trilhas",
      weaponUpgradeTotal({damage:2,rate:1,mag:0,reserve:3}),6);
    eq("total de lixo é zero",weaponUpgradeTotal(null),0);
    /* decisão de persistência: upgrade é da partida, não do save
       — save antigo migra igual e nenhum campo novo aparece */
    var migrated=migrateSettings({best:500,skinOwned:["neon"],
      skinEquipped:"neon"});
    eq("save antigo migra com upgrade fora dele",
      migrated.bestByDifficulty.normal,500);
    t("save não guarda níveis de upgrade",
      !("weaponUpgrades" in migrated)&&
      !("rareWeapon" in migrated));
    var bk=parseSaveBackup(JSON.stringify(
      makeSaveBackup(migrated,"2026-12-17T00:00:00Z")));
    t("backup continua importando",bk.ok===true);
    eq("backup preserva skin",bk.settings.skinEquipped,"neon");
    /* arma rara: janela, arma certa e multiplicadores */
    var rare={kind:"rifle",until:100};
    t("rara ativa dentro do prazo",
      rareWeaponActive(rare,99.9,"rifle")===true);
    t("rara expira no prazo",
      rareWeaponActive(rare,100,"rifle")===false);
    t("rara não vale pra outra arma",
      rareWeaponActive(rare,50,"smg")===false);
    near("dano da rara",rareDamageMulFor(rare,50,"rifle"),
      CONFIG.rareWeapon.damageMul);
    eq("dano normal fora da rara",
      rareDamageMulFor(rare,50,"smg"),1);
    near("cadência da rara",rareIntervalMulFor(rare,50,"rifle"),
      CONFIG.rareWeapon.intervalMul);
    eq("sem rara, multiplicador 1",
      rareDamageMulFor({kind:"",until:0},0,"rifle"),1);
    t("rara dura o bastante pra usar",
      CONFIG.rareWeapon.durationSeconds>=20);
    /* fases do chefão: faixas, transição só sobe, sem repetir */
    eq("vida cheia é fase 1",bossPhaseFor(1000,1000),1);
    eq("acima de 66% é fase 1",bossPhaseFor(670,1000),1);
    eq("66% entra na fase 2",bossPhaseFor(660,1000),2);
    eq("acima de 33% segue fase 2",bossPhaseFor(340,1000),2);
    eq("33% entra na fase 3",bossPhaseFor(330,1000),3);
    eq("quase morto é fase 3",bossPhaseFor(1,1000),3);
    eq("maxHp lixo cai na fase 1",bossPhaseFor(10,0),1);
    eq("transição 1→2 anuncia",bossPhaseTransition(1,600,1000),2);
    eq("sem cruzar faixa não anuncia",
      bossPhaseTransition(2,500,1000),0);
    eq("dano grande pula 1→3",bossPhaseTransition(1,200,1000),3);
    eq("fase nunca desce",bossPhaseTransition(3,900,1000),0);
    /* escudo/ponto fraco: corpo rende menos, cabeça mais, nunca 0 */
    eq("fase 1 corpo normal",bossDamageMul(1,"body"),1);
    eq("fase 1 cabeça normal",bossDamageMul(1,"head"),1);
    t("fase 2 escudo segura o corpo",
      bossDamageMul(2,"body")<1&&bossDamageMul(2,"body")>0.4);
    t("fase 2 ponto fraco rende mais",
      bossDamageMul(2,"head")>1);
    eq("fase 3 sem escudo no corpo",bossDamageMul(3,"body"),1);
    t("fase 3 ponto fraco segue exposto",
      bossDamageMul(3,"head")>1);
    t("nenhuma fase é invulnerável",
      [1,2,3].every(function(p){
        return bossDamageMul(p,"body")>0&&
          bossDamageMul(p,"head")>0;}));
    /* comportamento por fase: mais rápido/agressivo, teto justo */
    var p1=bossPhaseParams(1),p2=bossPhaseParams(2),
      p3=bossPhaseParams(3);
    t("velocidade sobe por fase",
      p2.speedMul>p1.speedMul&&p3.speedMul>p2.speedMul);
    t("habilidade acelera por fase",
      p2.abilityCdMul<p1.abilityCdMul&&
      p3.abilityCdMul<p2.abilityCdMul);
    t("orbes extras por fase",
      p2.orbBonus>=1&&p3.orbBonus>p2.orbBonus);
    t("invocação extra só na fúria",
      p3.summonBonus>=1&&p2.summonBonus===0);
    t("escudo só na fase 2",
      p2.shield===true&&!p1.shield&&!p3.shield);
    t("telegrafo encurta sem sumir",
      p3.telegraphMul<p1.telegraphMul&&p3.telegraphMul>0.6);
    near("cooldown base na fase 1",
      bossAbilityCooldown(1,0,4),4);
    t("cooldown menor na fúria",
      bossAbilityCooldown(3,0,4)<bossAbilityCooldown(2,0,4));
    t("telhado acelera a fúria",
      bossAbilityCooldown(3,2,4)<bossAbilityCooldown(3,0,4));
    near("telhado não muda a fase 2",
      bossAbilityCooldown(2,2,4),bossAbilityCooldown(2,0,4));
    /* dicas de morte coerentes com as fases */
    t("dica do MEGA BUG fala do ponto fraco",
      deathTipFor("megabug",5,50).indexOf("ponto fraco")>=0);
    t("dica do BRUTO SUPREMO fala do escudo",
      deathTipFor("brutesupreme",20,200).indexOf("Escudo")>=0);
  });


  run("controles personalizáveis",function(){
    /* padrões = teclas históricas; save antigo joga igual */
    var def=defaultKeyBindings();
    eq("frente padrão W",def.forward,"w");
    eq("pulo padrão espaço",def.jump," ");
    eq("correr/dash padrão Shift",def.sprint,"shift");
    eq("recarregar padrão R",def.reload,"r");
    eq("cafezinho padrão Q",def.ability,"q");
    var legacy=migrateSettings({best:10});
    deep("save antigo mantém teclas",legacy.keyBindings,def);
    eq("save antigo botões no padrão",
      legacy.touchLayout.scale,1);
    deep("save antigo sem posições salvas",
      legacy.touchLayout.positions,{});
    eq("save antigo sens por arma 1x",
      legacy.weaponSens.sniper,1);
    /* saneamento: lixo, reservada e duplicada caem no padrão */
    var junk=sanitizeKeyBindings({forward:"escape",reload:"r",
      grenade:"r",melee:42,ability:"E",jump:"k"});
    eq("reservada cai no padrão",junk.forward,"w");
    eq("primeira fica com a tecla",junk.reload,"r");
    eq("duplicada volta ao padrão",junk.grenade,"g");
    eq("lixo cai no padrão",junk.melee,"v");
    eq("E reservada (cafezinho fixo)",junk.ability,"q");
    eq("tecla válida preservada",junk.jump,"k");
    var seen={},dup=false;
    CONFIG.controls.order.forEach(function(a){
      if(seen[junk[a]])dup=true;seen[junk[a]]=true;});
    t("nenhuma tecla duplicada",!dup);
    t("todas as ações têm tecla",CONFIG.controls.order.every(
      function(a){return !!junk[a];}));
    /* captura: livre, conflito com troca, reservada recusada */
    var free=rebindKey(def,"reload","t");
    t("captura livre ok",free.ok&&free.bindings.reload==="t");
    eq("captura livre sem troca",free.swapped,null);
    var swap=rebindKey(def,"reload","g");
    t("conflito troca as teclas",swap.ok&&
      swap.bindings.reload==="g"&&swap.bindings.grenade==="r");
    eq("troca nomeia a outra ação",swap.swapped,"grenade");
    var reserved=rebindKey(def,"reload","escape");
    t("reservada recusada",!reserved.ok);
    eq("recusa não toca nos bindings",
      reserved.bindings.reload,"r");
    t("dígito recusado",!rebindKey(def,"reload","3").ok);
    t("seta recusada",!rebindKey(def,"forward","arrowup").ok);
    t("ação desconhecida recusada",
      !rebindKey(def,"voar","t").ok);
    var same=rebindKey(def,"reload","R");
    t("mesma tecla é ok sem troca",same.ok&&!same.swapped);
    var mod=rebindKey(def,"sprint","control");
    t("modificador pode ser capturado",
      mod.ok&&mod.bindings.sprint==="control");
    /* rótulos e tokens dos textos */
    eq("rótulo espaço",keyLabel(" "),"Espaço");
    eq("rótulo shift",keyLabel("shift"),"Shift");
    eq("rótulo letra",keyLabel("q"),"Q");
    eq("token usa tecla atual",
      applyKeyTokens("granada ({grenade})",
        rebindKey(def,"grenade","h").bindings),
      "granada (H)");
    eq("token desconhecido fica",
      applyKeyTokens("{voar}",def),"{voar}");
    t("dica de morte usa tecla atual",
      deathTipFor("brute",3,10,
        rebindKey(def,"grenade","h").bindings)
        .indexOf("(H)")>=0);
    /* tutorial e comandos leem os bindings */
    var custom=rebindKey(def,"reload","t").bindings;
    t("tutorial mostra tecla nova",
      tutorialStepsFor(false,custom)[2].text.indexOf("T")>=0);
    t("tutorial padrão mostra R",
      tutorialStepsFor(false)[2].text.indexOf("R")>=0);
    eq("comando recarregar na tecla nova",
      keyCommand("t","playing",{},custom).cmd,"reload");
    eq("tecla antiga não recarrega mais",
      keyCommand("r","playing",{},custom),null);
    eq("E continua cafezinho fixo",
      keyCommand("e","playing",{},custom).cmd,"ability");
    eq("pulo configurado",
      keyCommand("k","playing",{},
        rebindKey(def,"jump","k").bindings).cmd,"jump");
    eq("movimento configurado",
      moveVectorFrom({i:true},{x:0,y:0},{ix:0,iz:0,len:0},null,
        rebindKey(def,"forward","i").bindings).iz,-1);
    eq("seta continua movendo",
      moveVectorFrom({arrowup:true},{x:0,y:0},
        {ix:0,iz:0,len:0}).iz,-1);
    /* layout touch saneado */
    var layout=sanitizeTouchLayout({scale:9,opacity:0.01,
      positions:{btnFire:{x:50,y:120},btnJump:{x:"a",y:1},
        btnNope:{x:1,y:1}}});
    eq("tamanho limitado",layout.scale,CONFIG.touch.scaleMax);
    eq("opacidade limitada",layout.opacity,
      CONFIG.touch.opacityMin);
    eq("posição y limitada na tela",layout.positions.btnFire.y,92);
    t("posição lixo descartada",!layout.positions.btnJump);
    t("botão desconhecido descartado",!layout.positions.btnNope);
    /* sensibilidade por arma */
    eq("sens arma padrão",weaponSensFactor(null,"rifle"),1);
    eq("sens arma limitada",
      sanitizeWeaponSens({sniper:9}).sniper,
      CONFIG.weaponSens.max);
    eq("sens arma lixo vira 1x",
      sanitizeWeaponSens({smg:"x"}).smg,1);
    near("fator da arma",weaponSensFactor({smg:1.25},"smg"),1.25);
    var migrated=migrateSettings({
      keyBindings:{reload:"t"},
      touchLayout:{scale:1.2,opacity:0.6,
        positions:{btnFire:{x:80,y:70}}},
      weaponSens:{sniper:0.7}});
    eq("migração preserva tecla",migrated.keyBindings.reload,"t");
    eq("migração preserva tamanho",
      migrated.touchLayout.scale,1.2);
    eq("migração preserva posição",
      migrated.touchLayout.positions.btnFire.x,80);
    eq("migração preserva sens da arma",
      migrated.weaponSens.sniper,0.7);
    var backup=makeSaveBackup(migrated,"2026-12-17T00:00:00Z");
    var parsed=parseSaveBackup(JSON.stringify(backup));
    t("backup com controles importa",parsed.ok);
    eq("backup preserva tecla",
      parsed.settings.keyBindings.reload,"t");
    eq("backup preserva layout",
      parsed.settings.touchLayout.positions.btnFire.y,70);
  });

  run("áudio espacial e trilha dinâmica",function(){
    eq("volume padrão",sanitizeVolume(undefined,1),1);
    eq("volume zero é válido",sanitizeVolume(0,1),0);
    eq("volume limita acima",sanitizeVolume(2,1),1);
    eq("volume limita abaixo",sanitizeVolume(-1,1),0);
    near("volume fracionário",sanitizeVolume(0.35,1),0.35);
    eq("volume lixo usa fallback",sanitizeVolume("x",0.7),0.7);
    var origin={x:0,y:1.6,z:0};
    var right=spatialAudioMix({x:10,y:1.6,z:0},origin,0);
    var left=spatialAudioMix({x:-10,y:1.6,z:0},origin,0);
    var front=spatialAudioMix({x:0,y:1.6,z:-10},origin,0);
    var back=spatialAudioMix({x:0,y:1.6,z:10},origin,0);
    near("fonte à direita panoramiza",right.pan,0.92);
    near("fonte à esquerda panoramiza",left.pan,-0.92);
    near("fonte à frente fica no centro",front.pan,0);
    near("fonte atrás fica no centro",back.pan,0);
    eq("frente não marca atrás",front.behind,false);
    eq("atrás é detectado",back.behind,true);
    t("atrás soa mais baixo",back.gain<front.gain);
    near("perto ganha volume cheio",
      spatialAudioMix({x:0,y:1.6,z:-2},origin,0).gain,1);
    t("ganho cai com distância",
      spatialAudioMix({x:0,y:1.6,z:-20},origin,0).gain<
      spatialAudioMix({x:0,y:1.6,z:-8},origin,0).gain);
    near("longe respeita piso",
      spatialAudioMix({x:0,y:1.6,z:-90},origin,0).gain,
      CONFIG.audio.spatial.minGain);
    near("yaw gira o panorama",
      spatialAudioMix({x:0,y:1.6,z:-10},origin,Math.PI/2).pan,
      0.92);
    t("altura é amortecida",
      spatialAudioMix({x:0,y:12,z:-6},origin,0).gain<
      spatialAudioMix({x:0,y:1.6,z:-6},origin,0).gain);
    eq("menu é calmo",musicIntensityFor({mode:"menu"}),
      CONFIG.audio.music.calm);
    eq("loja sobe um pouco",musicIntensityFor({mode:"shop"}),
      CONFIG.audio.music.shop);
    eq("intermissão é respiro",musicIntensityFor(
      {mode:"playing",intermission:3,enemies:0}),
      CONFIG.audio.music.shop);
    eq("combate sobe",musicIntensityFor(
      {mode:"playing",enemies:4,hp:100,maxHp:100}),
      CONFIG.audio.music.combat);
    eq("chefão sobe mais",musicIntensityFor(
      {mode:"playing",enemies:4,boss:true,hp:100,maxHp:100}),
      CONFIG.audio.music.boss);
    eq("vida baixa é o pico",musicIntensityFor(
      {mode:"playing",enemies:4,boss:true,hp:20,maxHp:100}),
      CONFIG.audio.music.lowHp);
    eq("game over acalma",musicIntensityFor({mode:"over"}),
      CONFIG.audio.music.over);
    eq("pausa congela intensidade",musicIntensityFor(
      {mode:"paused"},0.73),0.73);
    var step=approachMusicIntensity(0.18,0.88,0.5,2.8);
    t("transição sobe sem pular",step>0.18&&step<0.88);
    t("transição desce sem pular",
      approachMusicIntensity(0.88,0.18,0.5,2.8)<0.88);
    near("dt zero não move",
      approachMusicIntensity(0.4,0.9,0,2.8),0.4);
    t("tempo longo chega perto",
      approachMusicIntensity(0.18,0.88,8,2.8)>0.85);
    var calm=musicLayerState(CONFIG.audio.music.calm);
    var combat=musicLayerState(CONFIG.audio.music.combat);
    var bossL=musicLayerState(CONFIG.audio.music.boss);
    var low=musicLayerState(1);
    eq("menu sem bumbo",calm.kick,false);
    eq("menu sem caixa",calm.snare,false);
    eq("menu sem chimbal",calm.hat,false);
    eq("combate tem bumbo",combat.kick,true);
    eq("combate tem chimbal",combat.hat,true);
    eq("chefão tem caixa",bossL.snare,true);
    eq("chefão sem coração",bossL.heartbeat,false);
    eq("vida baixa tem coração",low.heartbeat,true);
    t("arp cresce com intensidade",bossL.arp>calm.arp);
    t("passo encurta com intensidade",
      bossL.stepMul<calm.stepMul);
    var migrated=migrateSettings({audioVolume:0.4,
      musicVolume:0});
    near("migração preserva volume geral",
      migrated.audioVolume,0.4);
    eq("migração preserva trilha muda",migrated.musicVolume,0);
    var backup=makeSaveBackup(migrated,"2026-12-17T00:00:00Z");
    var parsed=parseSaveBackup(JSON.stringify(backup));
    t("backup com volumes importa",parsed.ok);
    near("backup preserva volume geral",
      parsed.settings.audioVolume,0.4);
    eq("backup preserva volume da trilha",
      parsed.settings.musicVolume,0);
  });

  run("história e mapa 4",function(){
    eq("cinco capítulos",STORY_CHAPTERS.length,5);
    deep("ondas dos capítulos",
      STORY_CHAPTERS.map(function(c){return c.wave;}),
      [1,2,3,4,5]);
    deep("mapas dos capítulos",
      STORY_CHAPTERS.map(function(c){return c.map;}),
      [0,1,2,3,3]);
    deep("objetivos dos capítulos",
      STORY_CHAPTERS.map(function(c){return c.objective;}),
      ["collect","marked","protect","collect","boss"]);
    eq("capítulo por onda",storyChapterForWave(4).chapter,4);
    eq("onda fora da história",storyChapterForWave(6),null);
    eq("capítulo limitado acima",storyChapterDef(99).chapter,5);
    eq("capítulo limitado abaixo",storyChapterDef(0).chapter,1);
    var fresh=sanitizeStoryProgress(null);
    eq("progresso novo desbloqueia 1",fresh.unlocked,1);
    eq("progresso novo seleciona 1",fresh.selected,1);
    eq("progresso novo não concluído",fresh.completed,false);
    var clamped=sanitizeStoryProgress({unlocked:3,selected:5,
      completions:2,bestByDifficulty:{hard:9000}});
    eq("selecionado não passa do desbloqueado",
      clamped.selected,3);
    eq("conclusões saneadas",clamped.completions,2);
    eq("melhor da história por dificuldade",
      clamped.bestByDifficulty.hard,9000);
    eq("concluído desbloqueia tudo",sanitizeStoryProgress(
      {unlocked:1,selected:1,completed:true}).unlocked,5);
    eq("lixo vira progresso novo",
      sanitizeStoryProgress("x").unlocked,1);
    t("coleta completa cumpre",storyObjectiveMet(1,
      {type:"collect",progress:3,target:3,done:false},true));
    t("coleta incompleta não cumpre",!storyObjectiveMet(1,
      {type:"collect",progress:2,target:3,done:false},true));
    t("marcados done cumpre",storyObjectiveMet(2,
      {type:"marked",progress:2,target:3,done:true},true));
    t("proteção viva cumpre",storyObjectiveMet(3,
      {type:"protect",coreHp:10,failed:false},true));
    t("núcleo caído não cumpre",!storyObjectiveMet(3,
      {type:"protect",coreHp:0,failed:true},true));
    t("chefão done cumpre",storyObjectiveMet(5,
      {type:"boss",done:true,failed:false},true));
    t("sem limpar onda não avança",!storyObjectiveMet(5,
      {type:"boss",done:true,failed:false},false));
    var before=sanitizeStoryProgress({unlocked:1,selected:1});
    var advanced=storyProgressAfterChapter(before,1,1200,
      "normal",true);
    eq("cumprir desbloqueia próximo",
      advanced.progress.unlocked,2);
    eq("cumprir seleciona próximo",
      advanced.progress.selected,2);
    eq("próximo capítulo informado",advanced.nextChapter,2);
    eq("entrada não é mutada",before.unlocked,1);
    var failed=storyProgressAfterChapter(
      sanitizeStoryProgress({unlocked:3,selected:3}),3,900,
      "normal",false);
    eq("falhar repete capítulo",failed.nextChapter,3);
    eq("falhar não bloqueia de novo",
      failed.progress.unlocked,3);
    var final=storyProgressAfterChapter(
      sanitizeStoryProgress({unlocked:5,selected:5}),5,15000,
      "hard",true);
    eq("final conclui campanha",final.progress.completed,true);
    eq("final conta conclusão",final.progress.completions,1);
    eq("final grava melhor difícil",
      final.progress.bestByDifficulty.hard,15000);
    eq("final volta ao capítulo 1",final.nextChapter,1);
    var worse=storyProgressAfterChapter(final.progress,5,1000,
      "hard",true);
    eq("melhor não piora",
      worse.progress.bestByDifficulty.hard,15000);
    eq("rejogar conta outra conclusão",
      worse.progress.completions,2);
    var load1=storyStartLoadout(1);
    var load5=storyStartLoadout(5);
    eq("capítulo 1 sem pontos extras",load1.score,0);
    eq("capítulo 1 carga histórica",load1.grenades,3);
    t("capítulo final tem mais pontos",load5.score>load1.score);
    t("capítulo final tem mais granadas",
      load5.grenades>load1.grenades);
    t("capítulo final tem mais reserva",
      load5.reserveMul>load1.reserveMul);
    eq("carga limitada ao capítulo 5",
      storyStartLoadout(99).score,load5.score);
    var migrated=migrateSettings({gameMode:"story",
      story:{unlocked:4,selected:4}});
    eq("migração aceita modo história",migrated.gameMode,"story");
    eq("migração preserva progresso",migrated.story.unlocked,4);
    var backup=makeSaveBackup(migrated,"2026-12-17T00:00:00Z");
    var parsed=parseSaveBackup(JSON.stringify(backup));
    t("backup da história importa",parsed.ok);
    eq("backup preserva modo",parsed.settings.gameMode,"story");
    eq("backup preserva capítulo",
      parsed.settings.story.selected,4);
    eq("centro do laboratório",mapCenterX(3),360);
    eq("x do laboratório classifica mapa 4",mapOfX(360),3);
    eq("fronteira ainda é telhado",mapOfX(300),2);
    eq("depois da fronteira é laboratório",mapOfX(301),3);
    eq("elevador volta do laboratório",nextMapIndex(3),0);
    eq("onda 7 estreia laboratório",mapForWave(7),3);
    eq("onda 5 continua no telhado",mapForWave(5),2);
    eq("onda 9 volta ao datacenter",mapForWave(9),0);
    deep("mapas visitados aceitam laboratório",
      sanitizeMapsVisited([0,3,9,3]),[0,3]);
  });

  run("desafio assíncrono e replay",function(){
    var base={mode:"normal",difficulty:"hard",seed:123456789,
      target:{score:54321,wave:8,kills:210,time:754},
      name:"HENRIQUE",
      events:[[0,"start","Normal · Difícil"],
        [65.2,"wave","Onda 2 · Rua Neon"],
        [300,"boss","Chefão · onda 5"],
        [754,"death","Caiu na onda 8"]]};
    var code=makeChallengeCode(base);
    t("código tem prefixo BH2",code.indexOf("BH2.")===0);
    var parsed=parseChallengeCode(code);
    t("código válido importa",parsed.ok===true);
    eq("ida e volta preserva modo",parsed.challenge.mode,"normal");
    eq("ida e volta preserva dificuldade",
      parsed.challenge.difficulty,"hard");
    eq("ida e volta preserva seed",parsed.challenge.seed,123456789);
    eq("ida e volta preserva meta",
      parsed.challenge.target.score,54321);
    eq("ida e volta preserva onda da meta",
      parsed.challenge.target.wave,8);
    eq("ida e volta preserva nome",parsed.challenge.name,"HENRIQUE");
    eq("ida e volta preserva eventos",
      parsed.challenge.events.length,4);
    t("espaços e quebras ao colar são tolerados",
      parseChallengeCode("  "+code.slice(0,20)+"\n"+
        code.slice(20)+"  ").ok===true);
    var daily=parseChallengeCode(makeChallengeCode(
      {mode:"daily",difficulty:"easy",dateKey:"2026-12-17",
       target:{score:9000,wave:5,kills:80,time:400},name:"",
       events:[]}));
    t("código do desafio do dia importa",daily.ok===true);
    eq("código diário guarda a data",
      daily.challenge.dateKey,"2026-12-17");
    eq("seed diária deriva da data",daily.challenge.seed,
      dailySeed("2026-12-17"));
    var story=parseChallengeCode(makeChallengeCode(
      {mode:"story",difficulty:"normal",seed:42,chapter:4,
       target:{score:7000,wave:4,kills:60,time:300},name:"TÉCNICO",
       events:[]}));
    t("código de história importa",story.ok===true);
    eq("código de história guarda capítulo",
      story.challenge.chapter,4);
    eq("nome com acento sobrevive ao codec",
      story.challenge.name,"TÉCNICO");
    var survival=parseChallengeCode(makeChallengeCode(
      {mode:"survival",difficulty:"normal",seed:0,
       target:{score:0,wave:1,kills:0,time:10},name:"",
       events:[]}));
    t("seed zero e meta zero são válidos",survival.ok===true);
    t("código vazio recusado",parseChallengeCode("").ok===false);
    t("texto qualquer recusado",
      parseChallengeCode("oi técnico").ok===false);
    t("prefixo errado recusado",
      parseChallengeCode("BH9."+code.split(".")[1]+"."+
        code.split(".")[2]).ok===false);
    var tampered=code.slice(0,-1)+
      (code.slice(-1)==="a"?"b":"a");
    t("checksum adulterado recusado",
      parseChallengeCode(tampered).ok===false);
    t("código cortado recusado",
      parseChallengeCode(code.slice(0,code.length-12)).ok===false);
    t("erro de checksum é amigável",
      /incompleto ou foi alterado/.test(
        parseChallengeCode(tampered).error));
    eq("modo inválido não gera código",makeChallengeCode(
      {mode:"coop",difficulty:"normal",seed:1,
       target:{score:1,wave:1,kills:0,time:1}}),"");
    eq("dificuldade inválida não gera código",makeChallengeCode(
      {mode:"normal",difficulty:"impossivel",seed:1,
       target:{score:1,wave:1,kills:0,time:1}}),"");
    eq("seed negativa não gera código",makeChallengeCode(
      {mode:"normal",difficulty:"normal",seed:-1,
       target:{score:1,wave:1,kills:0,time:1}}),"");
    eq("data inválida não gera código",makeChallengeCode(
      {mode:"daily",difficulty:"normal",dateKey:"17/12/2026",
       target:{score:1,wave:1,kills:0,time:1}}),"");
    eq("capítulo inválido não gera código",makeChallengeCode(
      {mode:"story",difficulty:"normal",seed:1,chapter:9,
       target:{score:1,wave:1,kills:0,time:1}}),"");
    eq("meta absurda não gera código",makeChallengeCode(
      {mode:"normal",difficulty:"normal",seed:1,
       target:{score:99999999999,wave:1,kills:0,time:1}}),"");
    var futureBody=challengeB64Encode(challengeUtf8Encode(
      JSON.stringify({v:99,m:"normal",d:"normal",s:1,
        t:[1,1,0,1],n:"",e:[]})));
    var future=parseChallengeCode("BH2."+futureBody+"."+
      challengeChecksum(futureBody));
    t("versão futura recusada",future.ok===false);
    t("erro de versão futura é amigável",
      /mais nova/.test(future.error));
    var dirtyEvents=sanitizeChallengeEvents(
      [[5,"wave","<b>Onda</b> 2"],[1,"hack","x"],
       [2,"map","Rua Neon"],["x","wave","y"]]);
    eq("eventos sujos saneados e ordenados",
      dirtyEvents.length,2);
    eq("rótulo de evento sem HTML",dirtyEvents[1][2],"bOnda/b 2");
    var many=[];
    for(var i=0;i<80;i++)
      many.push([i*10,i===40?"boss":"wave","Evento "+i]);
    many.push([900,"death","Caiu"]);
    var summary=summarizeReplayEvents(many,28);
    t("resumo respeita o teto",summary.length<=28);
    t("resumo mantém chefão",summary.some(function(e){
      return e[1]==="boss";}));
    t("resumo mantém a morte",summary.some(function(e){
      return e[1]==="death";}));
    t("meta batida no empate",challengeTargetMet(
      parsed.challenge,{score:54321,wave:8,kills:210}).met);
    t("meta não batida por 1 ponto",!challengeTargetMet(
      parsed.challenge,{score:54320,wave:9,kills:300}).met);
    eq("diferença da meta",challengeTargetMet(
      parsed.challenge,{score:54331,wave:8,kills:210}).diff,10);
    var q1=buildWaveQueue(7,runSeedWaveRng(987654321,7),
      seededPrevEventId(987654321,7));
    var q2=buildWaveQueue(7,runSeedWaveRng(987654321,7),
      seededPrevEventId(987654321,7));
    deep("mesma seed, mesma fila fora do desafio diário",q1,q2);
    var q3=buildWaveQueue(7,runSeedWaveRng(123,7),
      seededPrevEventId(123,7));
    t("seed diferente muda a fila",
      JSON.stringify(q1)!==JSON.stringify(q3));
    eq("evento anterior semeado é determinístico",
      seededPrevEventId(987654321,9),
      seededPrevEventId(987654321,9));
    var samples=[[0,0,0,0,10,0,0,100,0,0,0],
      [2,0,4,1,6,Math.PI/2,0.2,80,1,500,3],
      [4,1,120,0,20,-Math.PI/2,0,55,2,900,7]];
    var mid=replaySampleAt(samples,1);
    near("fantasma interpola x",mid.x,2);
    near("fantasma interpola z",mid.z,8);
    near("fantasma interpola yaw",mid.yaw,Math.PI/4);
    eq("fantasma usa vida da amostra recente",mid.hp,100);
    eq("fantasma troca de mapa na amostra",
      replaySampleAt(samples,3).map,0);
    eq("fantasma no fim fica no último mapa",
      replaySampleAt(samples,99).map,1);
    eq("sem amostras, sem fantasma",replaySampleAt([],1),null);
    var wrap=replaySampleAt(
      [[0,0,0,0,0,3.1,0,100,0,0,0],
       [2,0,0,0,0,-3.1,0,100,0,0,0]],1);
    t("yaw do fantasma gira pelo arco curto",
      Math.abs(Math.abs(wrap.yaw)-Math.PI)<0.05);
  });

  run("equipe, LOD, oclusão e PWA",function(){
    /* equipe: papel menos preenchido em relação ao teto */
    eq("onda vazia nasce pressionando",
      assignTeamRole({},"rusher flanker cover shooter".split(" ")),
      "rusher");
    eq("pressão cheia manda flanquear",
      assignTeamRole({rusher:5,flanker:0,cover:0,shooter:0},
        ["rusher","flanker","cover","shooter"]),"flanker");
    eq("bug só pressiona ou flanqueia",
      assignTeamRole({rusher:5,flanker:4,cover:0},
        ["rusher","flanker"]),"rusher");
    eq("cobertura entra quando falta",
      assignTeamRole({rusher:5,flanker:4,cover:0,shooter:3},
        ["rusher","flanker","cover","shooter"]),"cover");
    eq("elegível vazio cai em pressão",
      assignTeamRole({rusher:9},[]),"rusher");
    eq("rótulo de flanco",teamRoleLabel("flanker"),"flank");
    eq("rótulo de cobertura",teamRoleLabel("shooter"),"cover");
    eq("rótulo de atirador é cobertura",
      teamRoleLabel("sniper"),"cover");
    eq("rótulo padrão é pressão",teamRoleLabel("tank"),"press");
    eq("flanco vai pro lado vazio",flankSideFor(2,0,1),1);
    eq("flanco equilibra o outro lado",flankSideFor(0,3,-1),-1);
    eq("empate mantém o sorteio",flankSideFor(1,1,-1),-1);
    t("slots do cerco não empilham",
      Math.abs(teamSlotAngle(1)-teamSlotAngle(0))>2);
    t("slot negativo vira zero",teamSlotAngle(-3)===0);
    t("cobertura avança com pressão colada",
      coverShouldAdvance(2,false));
    t("cobertura segura sem pressão",
      !coverShouldAdvance(1,false));
    t("cobertura avança na recarga",
      coverShouldAdvance(0,true));
    t("token de mordida livre",meleeTokenAvailable(0));
    t("token de mordida no teto fecha",
      !meleeTokenAvailable(CONFIG.enemies.team.meleeAttackersMax));
    /* LOD por distância e qualidade */
    eq("perto é LOD cheio",lodLevelForDistance(5,"high",false),0);
    eq("médio perde detalhe miúdo",
      lodLevelForDistance(CONFIG.enemies.lod.detailDist,"high",false),1);
    eq("longe é LOD 2",
      lodLevelForDistance(CONFIG.enemies.lod.farDist,"high",false),2);
    eq("qualidade baixa antecipa o detalhe",
      lodLevelForDistance(CONFIG.enemies.lod.lowDetailDist,"low",false),1);
    eq("qualidade baixa antecipa o longe",
      lodLevelForDistance(CONFIG.enemies.lod.lowFarDist,"low",false),2);
    eq("chefão nunca perde detalhe",
      lodLevelForDistance(99,"low",true),0);
    eq("distância inválida é LOD cheio",
      lodLevelForDistance(NaN,"high",false),0);
    /* zonas e oclusão */
    eq("zona do datacenter sudoeste",zoneIdFor(0,-5,-5,0),0);
    eq("zona do datacenter nordeste",zoneIdFor(0,5,5,0),3);
    eq("zona da rua usa o centro dela",zoneIdFor(1,130,5,120),7);
    eq("mapa inválido limita a zona",zoneIdFor(9,999,5,360),15);
    eq("outro mapa nem atualiza",occlusionDecision(
      {sameMap:false,dist:5,hasLOS:true}),"skip");
    eq("com visão fica cheio",occlusionDecision(
      {sameMap:true,dist:30,hasLOS:true}),"full");
    eq("atrás de parede longe some",occlusionDecision(
      {sameMap:true,dist:30,hasLOS:false}),"hidden");
    eq("atrás de parede perto aparece",occlusionDecision(
      {sameMap:true,dist:10,hasLOS:false}),"full");
    eq("histerese segura escondido",occlusionDecision(
      {sameMap:true,dist:13,hasLOS:false,wasHidden:true}),"hidden");
    eq("histerese solta ao colar",occlusionDecision(
      {sameMap:true,dist:11,hasLOS:false,wasHidden:true}),"full");
    eq("chefão nunca some",occlusionDecision(
      {sameMap:true,dist:40,hasLOS:false,boss:true}),"full");
    eq("marcado nunca some",occlusionDecision(
      {sameMap:true,dist:40,hasLOS:false,marked:true}),"full");
    eq("pavio aceso nunca some",occlusionDecision(
      {sameMap:true,dist:40,hasLOS:false,fuse:true}),"full");
    eq("atirador mirando nunca some",occlusionDecision(
      {sameMap:true,dist:40,hasLOS:false,aiming:true}),"full");
    /* PWA: só hospedado e no topo */
    t("https no topo ativa PWA",pwaShouldActivate("https:",true));
    t("http no topo ativa PWA",pwaShouldActivate("http:",true));
    t("arquivo solto não busca PWA",
      !pwaShouldActivate("file:",true));
    t("iframe não busca PWA",!pwaShouldActivate("https:",false));
    eq("cache do PWA leva a versão",pwaCacheName("v1.3.3"),
      CONFIG.pwa.cachePrefix+"v1.3.3");
    t("cache saneia a versão",
      pwaCacheName("v1;drop").indexOf(";")<0);
  });

  run("probe de boot e partida (lógica pura)",function(){
    /* v1.3.5: o probe ?test joga de verdade no navegador; aqui
       só a lógica pura dele (registro, resumo, save restaurado) */
    var a=probeStepRecord("boot","Boot",true,"sem exceção",12);
    eq("passo guarda o id",a.id,"boot");
    eq("passo aprovado é booleano",a.ok,true);
    eq("passo guarda o detalhe",a.detail,"sem exceção");
    eq("passo guarda o tempo",a.ms,12);
    var b=probeStepRecord("tiro","Tiro",0,"",-5);
    eq("passo reprovado normaliza ok",b.ok,false);
    eq("tempo negativo vira zero",b.ms,0);
    var longo=probeStepRecord("x","X",true,
      new Array(400).join("a"),1);
    t("detalhe longo é cortado",longo.detail.length<=240);
    var resumo=probeSummarize([a,b]);
    eq("resumo conta o total",resumo.total,2);
    eq("resumo conta aprovados",resumo.passed,1);
    eq("resumo conta reprovados",resumo.failed,1);
    eq("resumo com falha não é ok",resumo.ok,false);
    deep("resumo lista as falhas",resumo.failures,["tiro"]);
    eq("resumo só de aprovados é ok",
      probeSummarize([a]).ok,true);
    eq("resumo vazio não é ok",probeSummarize([]).ok,false);
    eq("resumo de lixo não quebra",probeSummarize(null).total,0);
    t("save ausente restaurado",probeSaveRestored(null,null));
    t("save igual restaurado",
      probeSaveRestored("{\"best\":1}","{\"best\":1}"));
    t("save diferente não restaura",
      !probeSaveRestored("{\"best\":1}","{\"best\":2}"));
    t("save criado pelo probe não restaura",
      !probeSaveRestored(null,"{\"best\":2}"));
    t("save apagado pelo probe não restaura",
      !probeSaveRestored("{\"best\":1}",null));
  });

  run("performance e PWA (cenários v1.3.6)",function(){
    /* perfis fixos declarados: mapa/onda/composição/
       qualidade/resolução/câmera/meta por perfil */
    var profiles=perfProfiles();
    eq("três perfis de performance",profiles.length,3);
    eq("perfil do menu",profiles[0].id,"menu-sem-combate");
    eq("perfil da onda cheia",profiles[1].id,
      "onda-cheia-rua-neon");
    eq("perfil do chefão",profiles[2].id,
      "chefao-efeitos-projeteis");
    profiles.forEach(function(p){
      t("perfil declarado: "+p.id,perfProfileDeclared(p));
      eq("qualidade alta: "+p.id,p.quality,"high");
      eq("resolução declarada: "+p.id,
        p.resolution.width+"x"+p.resolution.height+
        "@"+p.resolution.pixelRatio,"1280x720@1");
    });
    eq("menu sem onda",profiles[0].wave,0);
    eq("menu no datacenter",profiles[0].map,0);
    eq("onda cheia na Rua Neon",profiles[1].map,1);
    eq("onda cheia é a 12",profiles[1].wave,12);
    eq("onda cheia tem 11 vivos",
      perfCompositionCounts(profiles[1]).total,
      CONFIG.caps.enemies);
    eq("chefão na onda 10",profiles[2].wave,10);
    eq("chefão com escolta",
      perfCompositionCounts(profiles[2]).total,6);
    eq("chefão declarado",
      perfCompositionCounts(profiles[2]).byType.ceobot,1);
    t("efeitos do chefão declarados",
      profiles[2].effects.orbs>0&&
      profiles[2].effects.particles>0&&
      profiles[2].effects.tracers>0&&
      profiles[2].effects.friendly>0);
    eq("meta da onda cheia segue <250",
      profiles[1].targetDrawCalls,249);
    t("metas são por perfil",
      profiles[0].targetDrawCalls!==profiles[1].targetDrawCalls&&
      profiles[2].targetDrawCalls!==profiles[1].targetDrawCalls);
    eq("busca de perfil",perfProfileById("menu-sem-combate"),
      profiles[0]);
    eq("perfil inexistente é null",perfProfileById("x"),null);
    t("perfil incompleto não declara",
      !perfProfileDeclared({id:"x",map:0,wave:1}));
    /* estatísticas de frame/draws */
    var frame=perfFrameStats([10,20,30,40]);
    eq("frame conta amostras",frame.count,4);
    eq("frame média",frame.meanMs,25);
    eq("frame mediana",frame.medianMs,20);
    eq("frame p95",frame.p95Ms,40);
    eq("frame FPS médio",frame.fpsMean,40);
    eq("frame vazio não quebra",perfFrameStats([]).count,0);
    eq("frame ignora lixo",
      perfFrameStats([0,-1,NaN,16]).count,1);
    var draw=perfDrawStats([
      {total:100,scene:90,shadow:0,post:10,triangles:1000,
       geometries:50},
      {total:120,scene:110,shadow:20,post:10,
       triangles:1200,geometries:52}]);
    eq("draws médios",draw.total,110);
    eq("sombra média (update a cada 2 frames)",draw.shadow,10);
    eq("sombra pico",draw.shadowPeak,20);
    eq("triângulos médios",draw.triangles,1100);
    eq("geometrias pico",draw.geometriesPeak,52);
    /* meta: software não prova frame time de aparelho */
    var targetOk=perfTargetEvaluation(profiles[1],240,16,
      false);
    t("meta de draws atingida abaixo do teto",
      targetOk.drawMet&&targetOk.met);
    var targetMiss=perfTargetEvaluation(profiles[1],480,16,
      false);
    t("meta de draws não maquiada acima do teto",
      !targetMiss.drawMet&&!targetMiss.met);
    var targetSoft=perfTargetEvaluation(profiles[1],240,
      900,true);
    eq("frame em software não é meta",targetSoft.frameMet,
      null);
    t("software separa draws de FPS",targetSoft.met&&
      !targetSoft.frameTargetApplies);
    /* passos com skip (ambiente sem service worker) */
    var steps=[
      validationStepRecord("a","A","pass","ok",5),
      validationStepRecord("b","B","skip","sem SW",0),
      validationStepRecord("c","C","fail","erro",0)];
    eq("passo pass é ok",steps[0].ok,true);
    eq("passo skip não é ok nem falha",steps[1].status,
      "skip");
    var vsum=validationSummarize(steps);
    eq("resumo conta pass",vsum.passed,1);
    eq("resumo conta skip",vsum.skipped,1);
    eq("resumo conta falha",vsum.failed,1);
    deep("resumo lista falhas",vsum.failures,["c"]);
    t("só skip não é ok",
      !validationSummarize([steps[1]]).ok);
    /* PWA: precache, crítico, limpeza e cobertura */
    eq("precache tem 5 itens",pwaPrecacheUrls().length,5);
    t("index é crítico no precache",
      pwaPrecacheIsCritical("./index.html"));
    t("manifest é crítico no precache",
      pwaPrecacheIsCritical("./manifest.webmanifest"));
    t("ícone é opcional no precache",
      !pwaPrecacheIsCritical("./icon-512.png"));
    var plan=pwaCacheCleanupPlan(
      ["bug-hunter-v1.3.5","bug-hunter-v1.3.6",
       "outro-app-v1"],pwaCacheName("v1.3.6"));
    deep("limpeza remove só cache antigo do jogo",
      plan.remove,["bug-hunter-v1.3.5"]);
    deep("limpeza mantém atual e outro app",plan.keep,
      ["bug-hunter-v1.3.6","outro-app-v1"]);
    var coverage=pwaCacheCoverage([
      "https://exemplo.test/index.html",
      "https://exemplo.test/jogo-fps-3d.html?x=1",
      "https://exemplo.test/manifest.webmanifest",
      "https://exemplo.test/icon-192.png"]);
    eq("cobertura conta presentes",coverage.present.length,4);
    deep("cobertura aponta faltante",coverage.missing,
      ["./icon-512.png"]);
    t("cobertura incompleta não é completa",
      !coverage.complete);
    var diag=pwaDiagnosticRecord("precache-failure",
      "./index.html",new Error(" 404  ao   buscar "));
    eq("diagnóstico guarda evento",diag.event,
      "precache-failure");
    eq("diagnóstico marca crítico",diag.critical,true);
    t("diagnóstico saneia erro",
      diag.error.indexOf("  ")<0&&diag.error.length<=180);
  });

  run("save robusto e innerHTML (v1.3.8)",function(){
    /* fixtures cumulativas: forma do save em cada versao
       (sem "v" = antes da v1.0.5; v2..v13 = campos que cada
       era acrescentou). Migrar preserva o que a fixture prova,
       preenche o resto com padrao e e idempotente. */
    var eras=[
      ["sem v",{sens:1.2,fov:80,best:321,muted:true,
        quality:"high",fpsCap:60,aimAssist:false}],
      ["v2",{v:2,sens:1.2,fov:80,best:321,chColor:"green",
        chSize:10,chGap:8,chHideAds:true}],
      ["v3",{v:3,best:321,diag:true,skinOwned:["neon"],
        skinEquipped:"neon"}],
      ["v4",{v:4,best:321,gameMode:"survival",
        survivalRank:[{score:900,wave:4,time:120,kills:40}]}],
      ["v5",{v:5,best:321,gameMode:"daily",
        dailyBest:{"2026-12-01":{score:700,wave:3,kills:30,
          rule:"fast"}}}],
      ["v6",{v:6,best:321,difficulty:"hard",tutorialDone:true,
        bestByDifficulty:{easy:100,normal:321,hard:222}}],
      ["v7",{v:7,best:321,lifetime:{games:9,kills:400,
        headshots:50,playSeconds:1800,bestWave:6,bestCombo:7,
        weapons:{rifle:{shots:100,hits:60,kills:40}}}}],
      ["v8",{v:8,best:321,adsSens:0.8,colorblind:true,
        chColor:"red"}],
      ["v9",{v:9,best:321,playerName:"HR",padSens:1.4,
        achievements:{"primeira-onda":123}}],
      ["v10",{v:10,best:321,
        keyBindings:{forward:"i",reload:"o"},
        touchLayout:{scale:1.1,opacity:0.9,
          positions:{btnFire:{x:80,y:70}}},
        weaponSens:{rifle:1.2}}],
      ["v11",{v:11,best:321,audioVolume:0.5,musicVolume:0.25,
        gameMode:"story",
        story:{unlocked:3,selected:2,completed:false,
          completions:0,
          bestByDifficulty:{easy:0,normal:0,hard:0}}}],
      ["v12",{v:12,best:321,playerName:"HR",difficulty:"easy",
        survivalRankByDifficulty:{easy:[{score:500,wave:3,
          time:90,kills:20,name:"HR",difficulty:"easy"}],
          normal:[],hard:[]}}],
      ["v13 atual",null]
    ];
    eras[eras.length-1][1]=migrateSettings({best:321,
      playerName:"HR",difficulty:"hard",sens:1.2});
    eras.forEach(function(pair){
      var label=pair[0],fixture=pair[1];
      var mig=migrateSettings(fixture);
      eq("fixture "+label+" migra pra versao atual",mig.v,
        CONFIG.save.version);
      eq("fixture "+label+" preserva recorde Normal",
        mig.bestByDifficulty.normal,321);
      deep("fixture "+label+" idempotente",
        migrateSettings(mig),mig);
      deep("fixture "+label+" serializa sem NaN/Infinity",
        JSON.parse(JSON.stringify(mig)),mig);
      t("fixture "+label+" so campos conhecidos",
        Object.keys(mig).every(function(k){
          return SAVE_KNOWN_KEYS.indexOf(k)>=0;}));
    });
    var atual=eras[eras.length-1][1];
    deep("save valido atual carrega identico",
      migrateSettings(atual),atual);
    eq("v10 preserva tecla",migrateSettings(eras[9][1])
      .keyBindings.forward,"i");
    eq("v11 preserva capitulo",migrateSettings(eras[10][1])
      .story.unlocked,3);
    near("v11 preserva volume",migrateSettings(eras[10][1])
      .audioVolume,0.5);

    /* tipos errados / numeros absurdos / texto NaN-Infinity */
    var hostile=migrateSettings({v:"13",sens:"NaN",fov:"Infinity",
      best:"1e999",chSize:{},chGap:[],fpsCap:"abc",
      quality:42,difficulty:["hard"],gameMode:{},
      aimAssist:"sim",muted:1,adsSens:"-Infinity",
      audioVolume:"NaN",musicVolume:999,padSens:-5,
      playerName:123,skinOwned:"neon",skinEquipped:{},
      survivalRank:{},dailyBest:[],lifetime:"x",
      achievements:[],keyBindings:[],touchLayout:"x",
      weaponSens:7,story:"fim",tutorialDone:"true",
      bestByDifficulty:{easy:"1e999",normal:"NaN",hard:-1},
      extraCampo:"<script>xss(1)<\/script>",
      "__proto__":{polluted:true}});
    eq("hostil: sens NaN cai no padrao",hostile.sens,
      CONFIG.settings.sensDefault);
    eq("hostil: fov Infinity cai no padrao",hostile.fov,
      CONFIG.settings.fovDefault);
    eq("hostil: recorde 1e999 limitado",hostile.best,1000000000);
    eq("hostil: recorde Facil limitado",
      hostile.bestByDifficulty.easy,1000000000);
    t("hostil: booleanos so aceitam boolean",
      hostile.aimAssist===true&&hostile.muted===false);
    eq("hostil: nome nao-texto vira vazio",hostile.playerName,"");
    deep("hostil: skins nao-lista volta ao padrao",
      hostile.skinOwned,["padrao"]);
    t("hostil: campo extra nao entra",
      !("extraCampo" in hostile));
    t("hostil: __proto__ nao polui",
      ({}).polluted===undefined&&!("polluted" in hostile));
    deep("hostil: resultado idempotente e serializavel",
      JSON.parse(JSON.stringify(migrateSettings(hostile))),
      hostile);
    eq("array nao e save",migrateSettings([1,2,3]).best,0);
    eq("best absurdo numerico limitado",
      migrateSettings({best:1e308}).best,1000000000);
    eq("best Infinity limitado",
      migrateSettings({best:Infinity}).best,1000000000);

    /* nome com HTML/script: saneado na entrada e escapado
       na exibicao (defesa em profundidade) */
    var evilName=migrateSettings({
      playerName:"<script>xss(1)<\/script>HR"}).playerName;
    t("nome script sem < > nem aspas",
      evilName.indexOf("<")<0&&evilName.indexOf(">")<0&&
      evilName.length<=CONFIG.achievements.nameMax);
    eq("escapeHTML neutraliza tag",
      escapeHTML('<img src=x onerror="a()">'),
      "&lt;img src=x onerror=&quot;a()&quot;&gt;");
    eq("escapeHTML escapa & primeiro",
      escapeHTML("a & b"),"a &amp; b");
    eq("escapeHTML nulo vira vazio",escapeHTML(null),"");
    eq("escapeHTML numero vira texto",escapeHTML(42),"42");

    /* importacao: grande, extras, truncado, tipos errados */
    function backupText(save,extra){
      var b={format:CONFIG.save.backupFormat,backupVersion:1,
        gameVersion:"v1.3.8",save:save};
      if(extra)Object.keys(extra).forEach(function(k){
        b[k]=extra[k];});
      return JSON.stringify(b);
    }
    var big=backupText({best:10},
      {enchimento:new Array(CONFIG.save.maxImportBytes)
        .join("x")});
    t("importacao grande demais recusada antes do parse",
      big.length>CONFIG.save.maxImportBytes&&
      parseSaveBackup(big).ok===false);
    var nearLimit=backupText({best:10},
      {enchimento:new Array(200000).join("x")});
    t("importacao grande mas dentro do teto importa",
      nearLimit.length<CONFIG.save.maxImportBytes&&
      parseSaveBackup(nearLimit).ok===true);
    var withExtra=parseSaveBackup(backupText(
      {best:77,campoNovo:{a:1},"__proto__":{polluted:true}},
      {outroCampo:"<b>x</b>"}));
    t("importacao com campos extras importa saneada",
      withExtra.ok===true&&withExtra.settings.best===77&&
      !("campoNovo" in withExtra.settings)&&
      ({}).polluted===undefined);
    var validText=backupText({best:55,playerName:"HR"});
    t("arquivo truncado recusado",
      parseSaveBackup(validText.slice(0,
        Math.floor(validText.length/2))).ok===false);
    t("truncado no meio do numero recusado",
      parseSaveBackup('{"format":"'+CONFIG.save.backupFormat+
        '","backupVersion":1,"save":{"best":12').ok===false);
    var wrongTypes=parseSaveBackup(backupText({best:"1e999",
      sens:"NaN",playerName:"<script>x<\/script>",
      lifetime:{games:"Infinity",kills:-3}}));
    t("importacao tipos errados importa saneada",
      wrongTypes.ok===true&&
      wrongTypes.settings.best===1000000000&&
      wrongTypes.settings.sens===CONFIG.settings.sensDefault&&
      wrongTypes.settings.playerName.indexOf("<")<0&&
      wrongTypes.settings.lifetime.games===0);
    t("save guardado gigante nao parseia inteiro",
      recoverSettingsFromRaw('{"best":999,"x":"'+
        new Array(CONFIG.save.maxStoredChars+10).join("y")+
        '"}').settings.best===999);
    var hugeRank=[];
    for(var i=0;i<5000;i++)
      hugeRank.push({score:i,wave:1,time:1,kills:1});
    eq("ranking gigante varre so o teto declarado",
      sanitizeSurvivalRank(hugeRank,5)[0].score,
      CONFIG.save.maxScanEntries-1);
  });

  run("leitura de arena e causa predominante (v1.3.9)",function(){
    /* objetivo: onda/evento/restantes e capítulo na História */
    var obj=objectiveHudLines({runMode:"normal",wave:3,left:7,
      eventIcon:"⚠",eventShort:"ENXAME",intermission:0});
    t("objetivo mostra onda e evento",
      obj.headline.indexOf("ONDA 3")>=0&&
      obj.headline.indexOf("ENXAME")>=0);
    eq("objetivo mostra restantes",obj.detail,
      "INIMIGOS RESTANTES: 7");
    var story=objectiveHudLines({runMode:"story",wave:2,
      chapter:2,chapters:5,left:4,intermission:0});
    t("história mostra capítulo e onda",
      story.headline.indexOf("CAPÍTULO 2/5")>=0&&
      story.headline.indexOf("ONDA 2")>=0);
    eq("intermissão da história é loja do capítulo",
      objectiveHudLines({runMode:"story",wave:2,chapter:2,
        chapters:5,left:0,intermission:4.2}).detail,
      "LOJA DO CAPÍTULO EM 5s");
    t("sobrevivência e dificuldade no objetivo",
      objectiveHudLines({runMode:"survival",wave:6,left:9,
        difficultyName:"Difícil"}).headline
        .indexOf("SOBREVIVÊNCIA")>=0);
    /* rumo relativo e campo de visão */
    near("frente é rumo zero",relativeBearing(0,-5,0),0);
    near("direita é rumo positivo",relativeBearing(5,0,0),
      Math.PI/2);
    near("atrás é rumo pi",Math.abs(relativeBearing(0,5,0)),
      Math.PI);
    t("FOV horizontal cresce com aspect",
      halfHorizontalFov(75,16/9)>halfHorizontalFov(75,4/3));
    /* indicador só fora de tela e dentro do alcance */
    var vp={width:844,height:390,insetX:62,insetTop:112,
      insetBottom:84};
    var half=halfHorizontalFov(75,844/390);
    t("ameaça à frente não ganha indicador",
      edgeMarkerLayout(0,8,half,vp,23).visible===false);
    var behind=edgeMarkerLayout(Math.PI,8,half,vp,23);
    t("ameaça atrás ganha indicador embaixo",
      behind.visible===true&&behind.y>390/2&&
      Math.abs(behind.x-844/2)<1);
    var right=edgeMarkerLayout(Math.PI/2,8,half,vp,23);
    t("ameaça à direita cola na borda direita",
      right.visible===true&&right.x>844-70&&right.angleDeg===90);
    t("ameaça longe demais não polui",
      edgeMarkerLayout(Math.PI,40,half,vp,23).visible===false);
    t("indicador respeita as margens do HUD",
      behind.y<=390-84+1&&right.x<=844-62+1);
    /* prioridade e teto: chefão/elite/marcado na frente */
    t("chefão tem prioridade máxima",
      threatMarkerPriority({type:"megabug",boss:true,dist:20})>
      threatMarkerPriority({type:"bug",dist:3}));
    t("atirador fora de tela vem antes de bug comum",
      threatMarkerPriority({type:"sniper",dist:15})>
      threatMarkerPriority({type:"bug",dist:15}));
    var many=[];
    for(var i=0;i<9;i++)
      many.push({kind:"threat",type:"bug",dist:5+i,
        priority:50-i});
    many.push({kind:"pickup",type:"rare",dist:9,priority:100});
    many.push({kind:"pickup",type:"pamonha",dist:6,priority:80});
    many.push({kind:"pickup",type:"coffee",dist:4,priority:70});
    var chosen=selectEdgeMarkers(many);
    eq("teto de ameaças na borda",
      chosen.filter(function(c){return c.kind==="threat";}).length,
      CONFIG.hud.edge.maxThreats);
    eq("teto de pickups na borda",
      chosen.filter(function(c){return c.kind==="pickup";}).length,
      CONFIG.hud.edge.maxPickups);
    /* pickup só importa quando importa */
    eq("núcleo raro sempre importa",
      pickupMarkerImportance("rare",{hp:100,maxHp:100}),100);
    t("pamonha só com vida baixa",
      pickupMarkerImportance("pamonha",{hp:40,maxHp:100})>0&&
      pickupMarkerImportance("pamonha",{hp:95,maxHp:100})===0);
    t("peça só na missão de coletar",
      pickupMarkerImportance("piece",
        {missionType:"collect",missionDone:false})>0&&
      pickupMarkerImportance("piece",
        {missionType:"marked",missionDone:false})===0);
    t("café só sem munição ou sem carga",
      pickupMarkerImportance("coffee",
        {ammoRatio:0.1,abilityCharge:90})>0&&
      pickupMarkerImportance("coffee",
        {ammoRatio:0.9,abilityCharge:90})===0);
    /* dano por fonte: efetivo, normalizado e dominante */
    var stats=emptyDamageTakenStats();
    recordDamageTaken(stats,"drone",40,100);
    recordDamageTaken(stats,"bug",10,60);
    recordDamageTaken(stats,"grenade",5,50);
    recordDamageTaken(stats,"launcher",5,45);
    eq("granada e lança próprios viram self",stats.self,10);
    recordDamageTaken(stats,"bug",999,20);
    eq("overkill não infla a fonte",stats.bug,30);
    var dom=dominantDamageSource(stats);
    eq("causa predominante é quem mais machucou",dom.type,"drone");
    near("participação da causa predominante",dom.share,40/80);
    eq("rótulo da causa predominante",dom.label,
      "Drone de vigilância");
    t("dica da fonte dominante fala da fonte",
      deathTipFor(dom.type,3,10).indexOf("Drone")>=0);
    var tie=emptyDamageTakenStats();
    recordDamageTaken(tie,"bot",10,100);
    recordDamageTaken(tie,"bug",10,90);
    eq("empate resolve pela ordem declarada",
      dominantDamageSource(tie).type,"bug");
    eq("sem dano não há causa predominante",
      dominantDamageSource(emptyDamageTakenStats()),null);
    var junk=emptyDamageTakenStats();
    recordDamageTaken(junk,"coisa-estranha",7,100);
    recordDamageTaken(junk,"bug",NaN,100);
    recordDamageTaken(junk,"bug",-5,100);
    eq("fonte desconhecida não quebra",junk.unknown,7);
    eq("dano inválido é ignorado",junk.bug,0);
  });

  run("tutorial jogável e função das armas (v1.4.0)",function(){
    /* guiado: 6 passos na ordem ensinada, PC e toque */
    var guided=tutorialStepsFor(false,null,true);
    deep("ordem do tutorial jogável",
      guided.map(function(x){return x.id;}),
      ["move","aimShoot","reload","dash","coffee","swap"]);
    t("guiado de toque fala dos botões atuais",
      tutorialStepsFor(true,null,true)[1].text
        .indexOf("ATIRAR")>=0&&
      tutorialStepsFor(true,null,true)[5].text
        .indexOf("ARMA")>=0);
    var custom=rebindKey(defaultKeyBindings(),"reload","h")
      .bindings;
    custom=rebindKey(custom,"ability","j").bindings;
    t("guiado mostra teclas remapeadas",
      tutorialStepsFor(false,custom,true)[2].text
        .indexOf("H")>=0&&
      tutorialStepsFor(false,custom,true)[4].text
        .indexOf("J")>=0);
    /* passo guiado não expira; mini expira (acima) */
    var g=tutorialCreateState(true);g.active=true;
    eq("guiado não expira sozinho",
      tutorialAdvanceState(g,60,guided),null);
    eq("guiado continua no passo",g.index,0);
    g.moveTime=CONFIG.tutorial.moveSeconds;
    eq("mover avança no guiado",
      tutorialAdvanceState(g,1,guided),"advanced");
    /* mirar+atirar exige mira e acerto no alvo */
    tutorialPrepareState(g,guided);
    g.flags.target=true;
    t("acertar sem mirar não basta",
      !tutorialStepSatisfied(g,"aimShoot"));
    g.lookAmount=CONFIG.tutorial.lookRadians;
    t("mirar e acertar satisfaz",
      tutorialStepSatisfied(g,"aimShoot"));
    eq("mirar+atirar avança",
      tutorialAdvanceState(g,1,guided),"advanced");
    /* preparar limpa a ação do passo (não cumpre de ouvido) */
    g.flags.reload=true;
    eq("preparar devolve o passo",
      tutorialPrepareState(g,guided),"reload");
    t("recarga antiga não cumpre o passo",
      !tutorialStepSatisfied(g,"reload"));
    /* pular: T livre pula, T remapeado é da ação do jogador */
    eq("T livre pula o tutorial",
      keyCommand("t","playing",{tutorialActive:true}).cmd,
      "tutorialSkip");
    eq("sem tutorial, T não faz nada",
      keyCommand("t","playing",{tutorialActive:false}),null);
    var tBound=rebindKey(defaultKeyBindings(),"reload","t")
      .bindings;
    eq("T remapeado continua recarregando",
      keyCommand("t","playing",{tutorialActive:true},
        tBound).cmd,"reload");
    /* alvos declarados e vida de treino */
    eq("três alvos de treino declarados",
      CONFIG.tutorial.targets.length,3);
    eq("alvo cai em dois tiros de rifle",
      CONFIG.tutorial.targetHp,34);
    /* função clara: as 6 têm papel e números dos dados reais */
    eq("seis armas com papel declarado",
      WEAPON_DEFS.filter(function(d){
        return d.role&&d.roleShort;}).length,6);
    var rifle=weaponRoleSummary(WEAPON_DEFS[0],null);
    eq("rifle: dano real",rifle.damage,17);
    near("rifle: cadência real",rifle.rate,1/0.105);
    eq("rifle: alcance real",rifle.range,90);
    t("rifle: compacto legível",
      rifle.compact.indexOf("Versátil")>=0&&
      rifle.compact.indexOf("17 dano")>=0&&
      rifle.compact.indexOf("90m")>=0);
    var shot=weaponRoleSummary(WEAPON_DEFS[1],null);
    eq("escopeta: dano soma os pellets",shot.damage,104);
    t("escopeta: texto mostra pellets",
      shot.damageText.indexOf("13×8")>=0);
    var smg=weaponRoleSummary(WEAPON_DEFS[3],null);
    t("SMG é a maior cadência",
      WEAPON_DEFS.every(function(d){
        return weaponRoleSummary(d,null).rate<=smg.rate;}));
    var sniper=weaponRoleSummary(WEAPON_DEFS[4],null);
    t("precisão é o maior alcance e dano por tiro",
      WEAPON_DEFS.every(function(d){
        var r=weaponRoleSummary(d,null);
        return r.range<=sniper.range&&
          (d.kind==="shotgun"||r.damage<=sniper.damage);}));
    t("precisão declara perfuração",
      sniper.full.indexOf("perfura")>=0);
    var launcher=weaponRoleSummary(WEAPON_DEFS[5],null);
    t("lança declara área e raio",
      launcher.damageText.indexOf("em área")>=0&&
      launcher.full.indexOf("raio")>=0);
    /* upgrades entram no número exibido, sem rebalancear base */
    var up=weaponRoleSummary(WEAPON_DEFS[0],{damage:5,mag:2});
    near("upgrade de dano aparece no resumo",up.damage,25.5);
    eq("upgrade de pente aparece no resumo",up.mag,45);
    eq("base não muda com o resumo",
      weaponRoleSummary(WEAPON_DEFS[0],null).damage,17);
    t("resumo de arma inválida não quebra",
      weaponRoleSummary(null,null).compact==="");
  });

  run("pressão da arena e comparação de partidas (v1.4.1)",
  function(){
    /* limites declarados: nível [-1,1] vira no máximo ±10% */
    near("pressão máxima é +10%",pressureMul(1),1.10);
    near("alívio máximo é −10%",pressureMul(-1),0.90);
    near("nível fora da faixa é limitado",pressureMul(99),1.10);
    near("sem nível é o histórico exato",pressureMul(undefined),1);
    near("nível lixo é neutro",pressureMul("x"),1);
    eq("rótulo de pressão",pressureLabel(0.6),"pressão +6%");
    eq("rótulo de alívio",pressureLabel(-0.6),"alívio -6%");
    eq("rótulo neutro",pressureLabel(0),"pressão neutra");
    /* onde entra e onde nunca entra */
    t("pressão entra no normal",
      pressureEnabledFor("normal",false,false));
    t("pressão entra na sobrevivência",
      pressureEnabledFor("survival",false,false));
    t("pressão entra na história",
      pressureEnabledFor("story",false,false));
    t("desafio do dia sem pressão (determinístico)",
      !pressureEnabledFor("daily",false,false));
    t("código BH2 sem pressão (comparável)",
      !pressureEnabledFor("normal",true,false));
    t("tutorial sem pressão",
      !pressureEnabledFor("normal",false,true));
    /* alvo: graça, onda 1, alívio, pressão, determinismo */
    eq("graça inicial é neutra",pressureTarget({hpFrac:0.1,
      damageRecent:99,killsPerMin:0,runSeconds:10,wave:5}),0);
    eq("onda 1 é neutra",pressureTarget({hpFrac:0.1,
      damageRecent:99,killsPerMin:0,runSeconds:300,wave:1}),0);
    t("machucado e apanhando pede alívio",
      pressureTarget({hpFrac:0.25,damageRecent:50,
        killsPerMin:2,runSeconds:120,wave:3})<-0.5);
    t("saudável, limpo e rápido aperta",
      pressureTarget({hpFrac:1,damageRecent:0,
        killsPerMin:24,runSeconds:120,wave:3})>0.5);
    t("ritmo sozinho não aperta machucado",
      pressureTarget({hpFrac:0.4,damageRecent:10,
        killsPerMin:30,runSeconds:120,wave:3})<0);
    eq("alvo é determinístico",
      pressureTarget({hpFrac:0.8,damageRecent:4,
        killsPerMin:16,runSeconds:120,wave:3}),
      pressureTarget({hpFrac:0.8,damageRecent:4,
        killsPerMin:16,runSeconds:120,wave:3}));
    t("alvo nunca passa do limite",
      Math.abs(pressureTarget({hpFrac:0,damageRecent:999,
        killsPerMin:0,runSeconds:120,wave:9}))<=1);
    /* passo limitado e zona morta */
    near("passo anda no máximo o declarado",
      pressureStep(0,1),CONFIG.pressure.step);
    near("passo de volta também é limitado",
      pressureStep(1,-1),1-CONFIG.pressure.step);
    eq("zona morta não oscila",pressureStep(0.5,0.52),0.5);
    /* efeito só nos dois canais declarados */
    eq("vida do próximo inimigo com pressão",
      scaledEnemyHp(100,1,"normal",1),110);
    eq("vida do próximo inimigo com alívio",
      scaledEnemyHp(100,1,"normal",-1),90);
    eq("sem pressão, vida histórica",
      scaledEnemyHp(100,1,"normal"),100);
    near("dano recebido com pressão",
      scaledDamageTaken(10,"normal",1),11);
    near("pressão compõe com a dificuldade escolhida",
      scaledDamageTaken(10,"hard",-1),10*1.4*0.9);
    /* janela deslizante */
    var events=[[0,10],[10,5],[30,7]];
    eq("janela soma só o recente",
      pressureWindowSum(events,30,24),12);
    eq("poda remove o velho",
      pressurePruneEvents(events,30,24).length,2);
    eq("janela lixo não quebra",
      pressureWindowSum("x",30,24),0);
    /* resumo comparável: construção e precisão com teto */
    var cur=buildRunSummary({score:1500,wave:4,kills:30,
      time:240,shotsFired:50,shotsHit:80,
      dominant:{type:"drone",share:0.5},mode:"normal",
      difficulty:"hard",died:true,pressureLevel:0.6});
    eq("precisão tem teto de 100%",cur.accuracy,100);
    eq("causa predominante no resumo",cur.cause,"drone");
    eq("participação da causa",cur.causeShare,50);
    eq("pressão final no resumo",cur.pressure,6);
    t("resumo é enxuto pro save",
      JSON.stringify(cur).length<220);
    eq("resumo vazio não entra",buildRunSummary({score:0,
      wave:1,kills:0,time:0}),null);
    /* saneamento hostil do resumo vindo do save */
    var hostile=sanitizeRunSummary({score:1e99,wave:-3,
      kills:"x",time:99999999,accuracy:500,
      cause:"<b>hostil</b>",causeShare:80,
      mode:"x",difficulty:"x",died:"sim",pressure:99});
    eq("pontos hostis no teto",hostile.score,1000000000);
    eq("onda hostil no piso",hostile.wave,1);
    eq("causa desconhecida some",hostile.cause,"");
    eq("sem causa, sem participação",hostile.causeShare,0);
    eq("modo desconhecido cai no normal",hostile.mode,"normal");
    eq("pressão hostil no limite declarado",hostile.pressure,10);
    eq("resumo não-objeto é null",sanitizeRunSummary("x"),null);
    /* só os dois mais recentes, atual primeiro */
    var prev=buildRunSummary({score:1000,wave:3,kills:20,
      time:180,shotsFired:40,shotsHit:20,
      dominant:{type:"bug",share:0.4},mode:"survival",
      difficulty:"normal",died:true,pressureLevel:-0.4});
    var runs=pushRecentRun(pushRecentRun([],prev),cur);
    eq("guarda atual + anterior",runs.length,2);
    eq("atual vem primeiro",runs[0].score,1500);
    eq("anterior vem depois",runs[1].score,1000);
    eq("terceira empurra a mais velha",
      pushRecentRun(runs,prev)[1].score,1500);
    deep("lista lixo vira vazia",sanitizeRecentRuns("x"),[]);
    /* deltas da comparação */
    var cmp=compareRunSummaries(cur,prev);
    eq("delta de pontos",cmp.rows[0].delta,500);
    eq("delta de onda",cmp.rows[1].delta,1);
    eq("delta de tempo",cmp.rows[2].delta,60);
    eq("delta de precisão",cmp.rows[3].delta,50);
    eq("causa atual rotulada",cmp.causeCurrent,
      "Drone de vigilância");
    eq("causa anterior rotulada",cmp.causePrevious,
      "Bug rastejante");
    eq("sem anterior não compara",
      compareRunSummaries(cur,null),null);
    /* save v14: migração, backup e idempotência */
    var migrated=migrateSettings({v:13,best:500,
      recentRuns:[cur,prev,cur]});
    eq("save antigo migra pra versão atual",
      migrated.v,CONFIG.save.version);
    eq("migração corta nos dois resumos",
      migrated.recentRuns.length,2);
    eq("migração preserva o recorde",migrated.best,500);
    deep("save sem resumos começa vazio",
      migrateSettings({best:1}).recentRuns,[]);
    var backup=makeSaveBackup({best:7,recentRuns:[cur,prev]},
      "2026-12-17T00:00:00Z");
    var parsed=parseSaveBackup(JSON.stringify(backup));
    t("backup com resumos importa",parsed.ok===true);
    eq("backup preserva a comparação",
      parsed.settings.recentRuns.length,2);
    deep("migrar duas vezes dá no mesmo",
      migrateSettings(migrated).recentRuns,migrated.recentRuns);
  });

  run("pacote visual 1 (v1.4.3)",function(){
    /* classes físicas: quatro, ordenadas e distintas — polido
       reflete mais que oxidado, que reflete mais que plástico,
       que reflete mais que concreto */
    var cls=CONFIG.visual.materialClasses;
    deep("quatro classes declaradas",
      Object.keys(cls).sort(),
      ["concrete","oxidized","plastic","polished"]);
    t("roughness ordenada por classe",
      cls.polished.roughness<cls.oxidized.roughness&&
      cls.oxidized.roughness<cls.plastic.roughness&&
      cls.plastic.roughness<cls.concrete.roughness);
    t("metalness ordenada por classe",
      cls.polished.metalness>cls.oxidized.metalness&&
      cls.oxidized.metalness>cls.plastic.metalness&&
      cls.plastic.metalness>cls.concrete.metalness);
    t("env ordenado por classe",
      cls.polished.env>cls.oxidized.env&&
      cls.oxidized.env>cls.plastic.env&&
      cls.plastic.env>cls.concrete.env);
    eq("classe resolve pelo nome",
      materialClassDef("polished"),cls.polished);
    eq("classe desconhecida é null",
      materialClassDef("vidro"),null);
    /* assinatura por mapa: 4 mapas, fog/exposição contidos
       (sem lavar a cena), luz principal com direção própria */
    eq("quatro assinaturas de mapa",
      CONFIG.visual.maps.length,4);
    t("fog e exposição contidos nos 4 mapas",
      CONFIG.visual.maps.every(function(m){
        return m.fogDensity>=0.006&&m.fogDensity<=0.014&&
          m.exposure>=0.95&&m.exposure<=1.08&&
          m.hemi>0.4&&m.moonIntensity>1&&
          Array.isArray(m.moonDir)&&m.moonDir.length===3;}));
    t("assinaturas distintas entre mapas",
      new Set(CONFIG.visual.maps.map(function(m){
        return m.fog;})).size===4);
    eq("mapa fora do intervalo limita",
      mapVisualDef(99),CONFIG.visual.maps[3]);
    eq("mapa inválido cai no datacenter",
      mapVisualDef("x"),CONFIG.visual.maps[0]);
    /* decals: teto por mapa e 1 batch transparente declarado */
    t("teto de decals declarado",
      CONFIG.visual.decalCapPerMap>0&&
      CONFIG.visual.decalCapPerMap<=32);
    eq("batch de decals por mapa é 1",
      CONFIG.visual.decalBatchCapPerMap,1);
    t("decal dentro do teto",
      decalWithinCap(CONFIG.visual.decalCapPerMap));
    t("decal acima do teto recusa",
      !decalWithinCap(CONFIG.visual.decalCapPerMap+1));
    /* impactos: perfil por material, anel só headshot/escudo,
       teto de flash cresce com a qualidade */
    ["metal","concrete","glass","barrel","enemy","headshot",
     "shield"].forEach(function(kind){
      var p=impactProfileFor(kind);
      t("perfil de impacto "+kind,
        p.count>0&&p.count2>0&&p.flashScale>0&&p.life>0);});
    t("anel só em headshot e escudo",
      impactProfileFor("headshot").ring!==0&&
      impactProfileFor("shield").ring!==0&&
      impactProfileFor("enemy").ring===0&&
      impactProfileFor("metal").ring===0);
    t("headshot e escudo distintos por cor de anel",
      impactProfileFor("headshot").ring!==
      impactProfileFor("shield").ring);
    eq("impacto desconhecido cai em metal",
      impactProfileFor("plasma"),CONFIG.visual.impact.metal);
    t("teto de flash por qualidade",
      CONFIG.visual.flashCap.low<CONFIG.visual.flashCap.med&&
      CONFIG.visual.flashCap.med<CONFIG.visual.flashCap.high);
    eq("textura procedural nova até 256",
      CONFIG.visual.textureMax,256);
  });

  run("pacote visual 2 (v1.4.4)",function(){
    /* silhuetas declaradas e distintas: bruto mais largo e de
       cabeça menor que o robô, bug baixo de perna aberta, drone
       de rotor grande, atirador de rifle longo, invisível de
       manto largo, explosivo de faixa grossa */
    var sil=CONFIG.visual2.silhouette;
    ["bug","bot","brute","drone","virus","sniper","ghost",
     "bomber","megabug","ceobot","dronemother","brutesupreme"]
      .forEach(function(type){
        t("silhueta declarada: "+type,!!silhouetteFor(type));});
    eq("silhueta desconhecida é null",silhouetteFor("x"),null);
    t("bruto ombro mais largo que robô",
      sil.brute.shoulderPad>sil.bot.shoulderPad);
    t("bruto cabeça menor que robô",
      sil.brute.headScale<sil.bot.headScale);
    t("bug baixo e de perna aberta",
      sil.bug.bodyFlatten<0.75&&sil.bug.legSpread>1.1);
    t("drone rotor grande e corpo estreito",
      sil.drone.rotorRadius>=0.38&&sil.drone.bodyWidth<0.85);
    t("atirador rifle longo",sil.sniper.rifleLen>1.2);
    t("invisível manto largo e capuz alto",
      sil.ghost.cloakWidth>1.1&&sil.ghost.hoodHeight>1.1);
    t("explosivo faixa grossa e pavio alto",
      sil.bomber.bandThick>1.3&&sil.bomber.fuseHeight>1.2);
    /* dano visual: estágio sobe conforme a vida cai, escurece
       mais, racha mais quente, faísca mais e só fumaça no fim */
    eq("vida cheia estágio 0",enemyDamageStage(100,100),0);
    eq("66% estágio 1",enemyDamageStage(66,100),1);
    eq("40% estágio 2",enemyDamageStage(40,100),2);
    eq("22% estágio 3",enemyDamageStage(22,100),3);
    eq("morto continua estágio 3",enemyDamageStage(0,100),3);
    eq("sem vida máxima é estágio 0",enemyDamageStage(10,0),0);
    var dv=[0,1,2,3].map(enemyDamageVisualFor);
    t("escurecimento cresce com o estágio",
      dv[0].darken===0&&dv[1].darken<dv[2].darken&&
      dv[2].darken<dv[3].darken&&dv[3].darken<0.6);
    t("rachadura esquenta com o estágio",
      dv[1].crackIntensity<dv[2].crackIntensity&&
      dv[2].crackIntensity<dv[3].crackIntensity);
    t("faísca cresce e fumaça só no estágio final",
      dv[0].sparkRate===0&&dv[1].sparkRate<dv[3].sparkRate&&
      !dv[2].smoke&&dv[3].smoke);
    t("luz falhando a partir do estágio 2",
      !dv[1].flicker&&dv[2].flicker&&dv[3].flicker);
    eq("estágio fora do intervalo limita",
      enemyDamageVisualFor(99).stage,3);
    t("qualidade baixa corta efeito de dano primeiro",
      enemyDamageFxScale("low")<enemyDamageFxScale("med")&&
      enemyDamageFxScale("med")<enemyDamageFxScale("high"));
    /* fases do chefão visíveis sem HUD: 2 escudo azul orbital,
       3 quente com fumaça e animação mais rápida; daltônico com
       paleta própria e fase 1 sem visual especial */
    var p2=bossPhaseVisualFor(2,false),p3=bossPhaseVisualFor(3,false);
    t("fase 2 escudo azul com órbita",
      !!p2&&p2.orbitPerFrame>0&&p2.heat===0&&!p2.smoke);
    t("fase 3 quente, fumaça e animação agressiva",
      !!p3&&p3.heat!==0&&p3.smoke&&p3.animMul>p2.animMul);
    eq("fase 1 sem visual especial",bossPhaseVisualFor(1,false),null);
    var p2c=bossPhaseVisualFor(2,true),p3c=bossPhaseVisualFor(3,true);
    t("daltônico troca a paleta das fases",
      p2c.shield!==p2.shield&&p3c.accent!==p3.accent&&
      p3c.animMul===p3.animMul);
    /* efeito por arma: forma/vida próprias, escopeta larga com
       fumaça, pistola fina, precisão traçante longo, rifle com
       plasma e lança sem cápsula */
    var kinds=["rifle","shotgun","pistol","smg","sniper","launcher"];
    kinds.forEach(function(kind){
      var f=weaponFxProfileFor(kind);
      t("perfil de tiro "+kind,
        f.flashW>0&&f.flashH>0&&f.flashLife>0&&f.tracerLife>0);});
    var fx={};kinds.forEach(function(k){fx[k]=weaponFxProfileFor(k);});
    t("escopeta flash largo, cone de faíscas e fumaça",
      fx.shotgun.flashH>fx.pistol.flashH*2&&
      fx.shotgun.sparks>fx.rifle.sparks&&fx.shotgun.smoke>0);
    t("pistola flash fino e curto",
      fx.pistol.flashH<fx.rifle.flashH&&
      fx.pistol.flashLife<fx.shotgun.flashLife);
    t("precisão traçante mais longo que o resto",
      kinds.every(function(k){
        return k==="sniper"||
          fx.sniper.tracerLife>fx[k].tracerLife;}));
    t("rifle é o plasma: esfera luminosa declarada",
      fx.rifle.plasma!==0&&fx.rifle.plasmaScale>0&&
      fx.rifle.plasmaSpeed>30);
    t("lança sem cápsula, escopeta cartucho grande",
      fx.launcher.casingScale===0&&
      fx.shotgun.casingScale>fx.rifle.casingScale);
    eq("arma desconhecida cai no rifle",
      weaponFxProfileFor("plasma"),fx.rifle);
    t("contagem de efeito cai na qualidade baixa",
      weaponFxCountFor(12,"low")<weaponFxCountFor(12,"med")&&
      weaponFxCountFor(12,"med")<weaponFxCountFor(12,"high")&&
      weaponFxCountFor(0,"high")===0);
    t("tetos de pool crescem com a qualidade",
      CONFIG.visual2.smokeCap.low<CONFIG.visual2.smokeCap.high&&
      CONFIG.visual2.plasmaCap.low<=CONFIG.visual2.plasmaCap.high);
    /* indicador de munição no modelo: acende no quarto final */
    t("munição baixa no quarto final do pente",
      lowAmmoVisual(7,30)&&!lowAmmoVisual(8,30)&&
      lowAmmoVisual(0,6)&&!lowAmmoVisual(6,6));
  });


  run("pacote visual 3 (v1.4.5)",function(){
    var profiles=[0,1,2,3].map(function(m){
      return atmosphereProfileFor(m,false);});
    t("assinatura de atmosfera nos 4 mapas",
      profiles.every(function(p){return p&&p.accent&&p.cloud;}));
    t("mapas internos e externos declarados",
      profiles[0].indoor&&profiles[3].indoor&&
      !profiles[1].indoor&&!profiles[2].indoor);
    t("acentos distintos por mapa",
      new Set(profiles.map(function(p){return p.accent;})).size===4);
    t("daltônico troca acentos sem perder forma",
      [0,1,2,3].every(function(m){
        return atmosphereProfileFor(m,true).accent!==
          atmosphereProfileFor(m,false).accent;}));
    eq("mapa inválido cai no datacenter",
      atmosphereProfileFor("x",false),profiles[0]);
    var low=atmosphereQualityFor("low"),
      med=atmosphereQualityFor("med"),
      high=atmosphereQualityFor("high");
    t("qualidade baixa corta drone, vapor e ondulação",
      low.drones===0&&low.vapor===0&&low.ripples===0&&!low.rain);
    t("tetos dinâmicos crescem com a qualidade",
      low.dynamicCap<med.dynamicCap&&
      med.dynamicCap<high.dynamicCap&&
      low.clouds<med.clouds&&med.clouds<high.clouds);
    [0,1,2,3].forEach(function(m){
      ["low","med","high"].forEach(function(q){
        t("draws dinâmicos mapa "+m+" "+q+" dentro do teto",
          atmosphereDynamicDraws(m,q)<=
            CONFIG.visual3.dynamicCapPerMap[q]);
      });
    });
    var r1=seededRandom(1405),r2=seededRandom(1405);
    t("seed do skyline é determinística",
      r1()===r2()&&r1()===r2());
    var specs=[];
    for(var i=0;i<34;i++)specs.push(backdropTowerSpec(2,i));
    t("skyline em três profundidades",
      new Set(specs.map(function(x){return x.layer;})).size===3);
    t("fachadas variadas sem repetição única",
      new Set(specs.map(function(x){return x.variant;})).size===3);
    t("antenas, painéis, faróis e chaminés aparecem",
      specs.some(function(x){return x.antenna;})&&
      specs.some(function(x){return x.panel;})&&
      specs.some(function(x){return x.beacon;})&&
      specs.some(function(x){return x.chimney;}));
    t("torres variam tamanho e distância",
      new Set(specs.map(function(x){
        return Math.round(x.height);})).size>8&&
      new Set(specs.map(function(x){
        return Math.round(x.distance);})).size>8);
    t("tetos de torre/detalhe/dinâmico declarados",
      atmosphereWithinCaps(1,
        CONFIG.visual3.backdropTowerCapPerMap,
        CONFIG.visual3.nearDetailCapPerMap,
        CONFIG.visual3.dynamicCapPerMap.high,"high")&&
      !atmosphereWithinCaps(1,
        CONFIG.visual3.backdropTowerCapPerMap+1,0,0,"high"));
    var pose=menuCameraPose(10,false),
      reduced=menuCameraPose(10,true);
    t("câmera do menu orbita devagar",
      Math.abs(Math.sqrt(pose.x*pose.x+pose.z*pose.z)-
        CONFIG.visual3.menu.cameraRadius)<0.001&&pose.fov===66);
    t("reduced-motion desacelera e tira balanço do menu",
      Math.abs(reduced.angle)<Math.abs(pose.angle)&&
      reduced.y===CONFIG.visual3.menu.cameraHeight);
    t("ondulação da poça fica em ciclo",
      puddleRipplePhase(0,0.25)===0.25&&
      puddleRipplePhase(2,0.25)>=0&&
      puddleRipplePhase(2,0.25)<1);
    t("telas têm mensagens do universo do jogo",
      CONFIG.visual3.screenMessages.length>=5&&
      CONFIG.visual3.screenMessages.some(function(m){
        return m.indexOf("PAMONHA")>=0;}));
  });

  run("pacote visual 4 (v1.4.6)",function(){
    /* perfis gráficos por aparelho declarados */
    eq("baixo sem bloom nem sombra real",
      graphicsProfileDef("low").bloom,false);
    eq("baixo sem shadowMap",
      graphicsProfileDef("low").shadowMap,0);
    t("baixo mantém sombra de contato e pouca partícula",
      graphicsProfileDef("low").contactShadows&&
      graphicsProfileDef("low").particleMul<
        graphicsProfileDef("med").particleMul);
    t("médio sem bloom, sombra 1024",
      !graphicsProfileDef("med").bloom&&
      graphicsProfileDef("med").shadowMap===1024);
    t("alto com bloom seletivo, FXAA e reflexo falso",
      graphicsProfileDef("high").bloom&&
      graphicsProfileDef("high").fxaa&&
      graphicsProfileDef("high").beams>0);
    t("ultra desktop: sombra 2048 e anisotropia 8",
      graphicsProfileDef("ultra").shadowMap===2048&&
      graphicsProfileDef("ultra").anisotropy===8);
    eq("ultra só no alto sem toque/software",
      graphicsProfileFor("high",false,false),"ultra");
    eq("alto no toque fica alto",
      graphicsProfileFor("high",true,false),"high");
    eq("alto em software fica alto",
      graphicsProfileFor("high",false,true),"high");
    eq("preset baixo/médio não vira ultra",
      graphicsProfileFor("low",false,false)+"/"+
      graphicsProfileFor("med",false,false),"low/med");
    eq("perfil inválido cai no alto",
      graphicsProfileDef("x"),CONFIG.visual4.profiles.high);
    /* bloom seletivo: limiar acima de 1 e lista branca */
    t("limiar do bloom acima de 1 (só lista branca cruza)",
      CONFIG.render.bloom.threshold>=1&&
      CONFIG.visual4.bloomBoost>1);
    t("lista branca do bloom declarada",
      ["placas","olhos","tiros","nucleos","portais",
       "pickups-raros","objetivo"].every(function(k){
        return CONFIG.visual4.bloomWhitelist.indexOf(k)>=0;}));
    t("bloom desligável pelo jogador",
      bloomAllowedFor("high",true,true)&&
      !bloomAllowedFor("high",false,true));
    t("bloom corta no adaptativo e no perfil sem pós",
      !bloomAllowedFor("high",true,false)&&
      !bloomAllowedFor("med",true,true)&&
      !bloomAllowedFor("low",true,true));
    /* sombra inteligente */
    eq("chefão mantém sombra em qualquer perfil",
      shadowDistanceFor("low",true),Infinity);
    t("distância de sombra cresce com o perfil",
      shadowDistanceFor("low",false)===0&&
      shadowDistanceFor("med",false)<
        shadowDistanceFor("high",false)&&
      shadowDistanceFor("high",false)<
        shadowDistanceFor("ultra",false));
    /* oclusão falsa e feixes com teto */
    t("contato instanciado com teto declarado",
      CONFIG.visual4.contact.cap>=32&&
      CONFIG.visual4.contact.staticCapPerMap>0&&
      CONFIG.visual4.contact.opacity<0.6);
    t("feixes com teto por mapa e zero no baixo",
      CONFIG.visual4.beams.capPerMap<=12&&
      graphicsProfileDef("low").beams===0&&
      graphicsProfileDef("ultra").beams<=
        CONFIG.visual4.beams.capPerMap);
    /* FX instanciado: 1 draw por pool */
    eq("quatro pools de FX instanciados",fxInstanceDrawCap(),4);
    t("tetos dos pools preservados",
      CONFIG.visual4.fxInstances.scorch===56&&
      CONFIG.visual4.fxInstances.flash===24&&
      CONFIG.visual4.fxInstances.ring===8&&
      CONFIG.visual4.fxInstances.plasma===8);
    /* partículas por função */
    t("faísca cai, energia e cura sobem",
      particleKindFor("spark").grav>0&&
      particleKindFor("energy").grav<0&&
      particleKindFor("heal").grav<0);
    t("destroço voa mais que poeira",
      particleKindFor("debris").speedMul>
        particleKindFor("dust").speedMul&&
      particleKindFor("dust").lifeMul>
        particleKindFor("spark").lifeMul);
    eq("função inválida cai em faísca",
      particleKindFor("x"),CONFIG.visual4.particleKinds.spark);
    /* vinheta só contextual, reduced-motion respeitado */
    t("vinheta do chefão e do elevador declaradas",
      fxVignetteFor("boss",false).opacity>0&&
      fxVignetteFor("elevator",false).ms>0);
    eq("evento sem vinheta é null",fxVignetteFor("tiro",false),null);
    t("reduced-motion zera aberração e encurta",
      fxVignetteFor("boss",true).aberration===0&&
      fxVignetteFor("boss",true).ms<
        fxVignetteFor("boss",false).ms);
    /* orçamento de draws por subsistema nos perfis */
    perfProfiles().forEach(function(p){
      t("orçamento declarado: "+p.id,
        !!p.drawBudget&&PERF_BUDGET_KEYS.every(function(k){
          return p.drawBudget[k]>0;}));
    });
    var onda=perfProfileById("onda-cheia-rua-neon");
    var dentro=perfBudgetEvaluation(onda,{scene:67,shadow:11,
      post:11,viewmodel:13,enemiesFx:98});
    t("dentro do orçamento passa e nomeia dominante",
      dentro.met&&dentro.dominant==="enemiesFx");
    var fora=perfBudgetEvaluation(onda,{scene:67,shadow:11,
      post:11,viewmodel:13,enemiesFx:260});
    t("estourar parcela falha mesmo com total baixo",
      !fora.met&&fora.over.length===1&&
      fora.over[0]==="enemiesFx"&&
      fora.dominant==="enemiesFx"&&
      fora.parts.enemiesFx.overBy===150);
    t("resumo do orçamento nomeia o estouro",
      perfBudgetSummary(fora).indexOf("ESTOUROU")>=0&&
      perfBudgetSummary(dentro).indexOf("ok")>=0);
    /* instancing vivo (v1.4.7): cor/emissivo/alfa por
       instância lidos do material individual da entidade */
    var vivoStd=enemyLiveInstanceValues({
      color:{r:0.2,g:0.3,b:0.4},
      emissive:{r:1,g:0.4,b:0.25},emissiveIntensity:1.6,
      opacity:0.5});
    t("material vivo padrão vira valores de instância",
      vivoStd[0]===0.2&&vivoStd[3]===1.6&&
      Math.abs(vivoStd[4]-0.64)<1e-9&&vivoStd[6]===0.5);
    var vivoBasic=enemyLiveInstanceValues({
      color:{r:2,g:0.1,b:0.2}});
    t("material básico sem emissivo/opacidade usa neutro",
      vivoBasic[0]===2&&vivoBasic[3]===0&&vivoBasic[6]===1);
    t("material ausente não quebra o sync",
      enemyLiveInstanceValues(null)[6]===1);
    /* fatia 2 dos draws (v1.4.8): plano de instancing dos
       interativos e corte de mips do bloom, puros */
    var planoRua=interactableDrawPlan(16,5,2);
    t("vidros/barris da Rua: 63 draws viram 6",
      planoRua.before===63&&planoRua.after===6);
    var planoVazio=interactableDrawPlan(0,0,2);
    t("mapa sem interativo não cria draw",
      planoVazio.before===0&&planoVazio.after===0);
    var rtFalso=function(){return{texture:{},
      disposed:false,dispose:function(){
        this.disposed=true;}};};
    var passeFalso={nMips:5,
      renderTargetsVertical:[rtFalso(),rtFalso(),rtFalso(),
        rtFalso(),rtFalso()],
      renderTargetsHorizontal:[rtFalso(),rtFalso(),rtFalso(),
        rtFalso(),rtFalso()],
      separableBlurMaterials:[rtFalso(),rtFalso(),rtFalso(),
        rtFalso(),rtFalso()],
      compositeMaterial:{uniforms:{
        blurTexture4:{value:null},blurTexture5:{value:null}}}};
    var nivel3=passeFalso.renderTargetsVertical[2].texture;
    eq("cortar bloom 5→3 mips economiza 4 draws",
      trimBloomMips(passeFalso,3),4);
    t("composite reaponta pro nível mantido e libera o resto",
      passeFalso.nMips===3&&
      passeFalso.renderTargetsVertical.length===3&&
      passeFalso.compositeMaterial.uniforms
        .blurTexture4.value===nivel3&&
      passeFalso.compositeMaterial.uniforms
        .blurTexture5.value===nivel3);
    eq("cortar de novo não economiza nem quebra",
      trimBloomMips(passeFalso,3),0);
    eq("passe sem estrutura fica intacto",
      trimBloomMips({nMips:5,renderTargetsVertical:[]},3),0);
    eq("passe ausente não quebra o composer",
      trimBloomMips(null,3),0);
    /* fatia 3 dos draws (v1.4.9): emissivo por vértice,
       papel vivo do escopo e razão de cor do papel de skin */
    var emiVert=batchEmissiveOf({
      emissive:{r:1,g:0.5,b:0.25},emissiveIntensity:2});
    t("emissivo sem textura vira valor por vértice",
      emiVert[0]===2&&emiVert[1]===1&&emiVert[2]===0.5);
    t("emissivo com textura não viaja por vértice",
      batchEmissiveOf({emissive:{r:1,g:1,b:1},
        emissiveIntensity:1,emissiveMap:{}})[0]===0&&
      batchEmissiveOf(null)[0]===0);
    var escopo=enemyScopeInstanceValues({
      body:{color:{r:0.1,g:0.2,b:0.3},
        emissive:{r:1,g:0.4,b:0.25},emissiveIntensity:1.6,
        opacity:0.5},
      shell:{color:{r:0.01,g:0.02,b:0.03},opacity:0.5},
      accent:{color:{r:2,g:0.1,b:0.2},opacity:0.5},
      eye:{color:{r:3,g:0.2,b:0.4},opacity:0.5}});
    t("escopo lê corpo/carapaça/acento/olho e flash",
      escopo.body[3]===0.5&&escopo.shell[0]===0.01&&
      escopo.accent[0]===2&&escopo.eye[0]===3&&
      escopo.flash[0]===1.6&&
      Math.abs(escopo.flash[1]-0.64)<1e-9);
    t("escopo sem manto usa alfa neutro",
      escopo.cloak[3]===1&&
      enemyScopeInstanceValues(null).body[3]===1);
    var razao=weaponRoleVertexColor(
      {r:0.4,g:0.1,b:0.05},{r:0.2,g:0.2,b:0.1});
    t("razão do papel preserva variação relativa",
      razao[0]===2&&razao[1]===0.5&&razao[2]===0.5);
    t("razão com referência escura não divide por zero",
      weaponRoleVertexColor({r:0.4,g:0,b:0},
        {r:0,g:0,b:0})[0]===0.4);
    /* política adaptativa: pós, sombra, resolução, preset */
    var opts={ceilingRank:2,badMs:20,goodMs:18,minScale:0.6,
      step:0.1,badSustainSeconds:2,goodSustainScaleSeconds:6,
      goodSustainLevelSeconds:12,cooldownSeconds:0,
      levelDownScale:0.8,levelUpScale:0.85,
      hasPost:true,hasShadow:true};
    var st={rank:2,scale:1,bad:0,good:0,cooldown:0,
      bloom:true,shadow:true};
    eq("frame lento desliga o pós primeiro",
      adaptiveQualityStep(st,30,2.5,opts),"post-off");
    eq("depois desliga a sombra",
      adaptiveQualityStep(st,30,2.5,opts),"shadow-off");
    eq("só então baixa a resolução",
      adaptiveQualityStep(st,30,2.5,opts),"scale-down");
    t("resolução baixou sem trocar preset",
      st.scale===0.9&&st.rank===2);
    st.scale=0.6;
    eq("preset é o último recurso",
      adaptiveQualityStep(st,30,2.5,opts),"level-down");
    t("troca de preset restaura pós/sombra do novo nível",
      st.rank===1&&st.bloom&&st.shadow);
    var st2={rank:1,scale:0.9,bad:0,good:0,cooldown:0,
      bloom:false,shadow:false};
    eq("recuperação sobe resolução primeiro",
      adaptiveQualityStep(st2,10,7,opts),"scale-up");
    eq("depois volta a sombra",
      adaptiveQualityStep(st2,10,7,opts),"shadow-on");
    eq("depois volta o pós",
      adaptiveQualityStep(st2,10,7,opts),"post-on");
    var st3={rank:0,scale:1,bad:0,good:0,cooldown:0,
      bloom:true,shadow:true};
    eq("sem pós/sombra no perfil, vai pra resolução",
      adaptiveQualityStep(st3,30,2.5,
        Object.assign({},opts,{hasPost:false,hasShadow:false})),
      "scale-down");
    /* save: bloom desligado persiste, antigo liga por padrão */
    eq("save antigo nasce com bloom ligado",
      migrateSettings({best:10}).bloom,true);
    eq("bloom desligado sobrevive à migração",
      migrateSettings({bloom:false}).bloom,false);
    eq("bloom lixo cai no padrão",
      migrateSettings({bloom:"sim"}).bloom,true);
  });

  run("item 54 fatia 1: apresentação e mod JSON",function(){
    var def=defaultModConfig();
    t("mod padrão nasce inativo em 1x",
      def.active===false&&def.multipliers.enemyHp===1&&
      modConfigSummary(def).indexOf("nenhum mod")>=0);
    var parsed=parseModConfig(modTemplateText());
    t("modelo do menu valida e ativa",
      parsed.ok&&parsed.config.active&&
      parsed.config.name==="Arena pesada");
    near("modelo: vida dos inimigos 1,5x",
      parsed.config.multipliers.enemyHp,1.5);
    t("resumo declara os multiplicadores",
      modConfigSummary(parsed.config).indexOf("vida dos inimigos 1,5x")>=0);
    var clamped=parseModConfig(JSON.stringify({
      format:"bug-hunter-mod",version:1,name:"  Teste   pesado  ",
      multipliers:{weaponDamage:99,enemyHp:0.01,
        enemySpeed:2,enemyDamage:-1,score:3,voo:9},
      extra:true}));
    t("fora da faixa limita e avisa, desconhecido ignora",
      clamped.ok&&clamped.config.multipliers.weaponDamage===3&&
      clamped.config.multipliers.enemyHp===0.25&&
      clamped.config.multipliers.enemySpeed===1.75&&
      clamped.config.multipliers.enemyDamage===0&&
      clamped.warnings.length>=5);
    eq("nome do mod é saneado",clamped.config.name,"Teste pesado");
    t("JSON quebrado recusa inteiro",
      parseModConfig("{quebrado").ok===false);
    t("formato errado recusa",
      parseModConfig('{"format":"outro","version":1,'+
        '"multipliers":{}}').ok===false);
    t("versão futura recusa",
      parseModConfig('{"format":"bug-hunter-mod","version":99,'+
        '"multipliers":{}}').ok===false);
    t("multiplicador texto recusa",
      parseModConfig('{"format":"bug-hunter-mod","version":1,'+
        '"multipliers":{"enemyHp":"muito"}}').ok===false);
    t("sem multipliers recusa",
      parseModConfig('{"format":"bug-hunter-mod","version":1}')
        .ok===false);
    t("mod gigante recusa antes do parse",
      parseModConfig(" ".repeat(
        CONFIG.item54.modding.maxBytes+1)).ok===false);
    var neutral=parseModConfig(JSON.stringify({
      format:"bug-hunter-mod",version:1,name:"Neutro",
      multipliers:{enemyHp:1}}));
    t("tudo 1x é válido mas inativo",
      neutral.ok&&neutral.config.active===false);
    var clone=cloneModConfig(parsed.config);
    clone.multipliers.enemyHp=4;
    t("clone não altera a origem",
      parsed.config.multipliers.enemyHp===1.5);
    t("apresentação jogando esconde HUD/toque e mostra chrome",
      presentationLayerState(true,"playing").hideHud&&
      presentationLayerState(true,"playing").hideTouch&&
      presentationLayerState(true,"playing").showChrome);
    t("apresentação na pausa não esconde o painel",
      !presentationLayerState(true,"paused").hideHud&&
      !presentationLayerState(true,"paused").showChrome);
    t("apresentação desligada é neutra",
      !presentationLayerState(false,"playing").hideHud);
    eq("tecla da apresentação é F8",
      CONFIG.item54.presentation.key,"f8");
  });


  run("item 54 fatia 2: procedural semeado e worker",function(){
    eq("seed do layout é a seed da partida",
      layoutSeedForRun("normal",123456,"",false),123456);
    eq("seed do layout no dia sai da data",
      layoutSeedForRun("daily",999,"2026-12-18",false),
      dailySeed("layout-daily:2026-12-18"));
    t("tutorial fica no layout original",
      layoutSeedForRun("normal",123456,"",true)===null);
    eq("código do layout é determinístico",
      layoutVariantCode(123456,0),layoutVariantCode(123456,0));
    t("código muda com o mapa",
      layoutVariantCode(123456,0)!==layoutVariantCode(123456,1));
    eq("sem seed o código é ORIGINAL",
      layoutVariantCode(null,0),"ORIGINAL");
    var items=[];
    for(var i=0;i<8;i++)items.push({kind:"barrel",
      x:-18+i*5,z:(i%2?9:-9),hw:0.475,hd:0.475,movable:true});
    items.push({kind:"glass",x:0,z:18,hw:0.12,hd:2.3,
      movable:false});
    var zones=[{x:0,z:-28.6,r:3.2},{x:0,z:0,r:3.4}];
    var obstacles=[{x:-8,z:-9,hw:2,hd:2},{x:12,z:9,hw:2,hd:2}];
    var a=proceduralLayout(424242,0,0,items,obstacles,zones);
    var b=proceduralLayout(424242,0,0,items,obstacles,zones);
    eq("mesma seed, mesmo layout",
      JSON.stringify(a),JSON.stringify(b));
    var c=proceduralLayout(777,0,0,items,obstacles,zones);
    t("seed diferente, layout diferente",
      JSON.stringify(a)!==JSON.stringify(c));
    t("item fixo (fachada) não sai do lugar",
      a[a.length-1].dx===0&&a[a.length-1].dz===0);
    var cfg=CONFIG.item54.procedural;
    var ringOk=a.every(function(o,idx){
      var r=Math.sqrt(o.dx*o.dx+o.dz*o.dz);
      return r===0||(r>=cfg.barrelOffset[0]-1e-9&&
        r<=cfg.barrelOffset[1]+1e-9)||idx===a.length-1;
    });
    t("offset dentro do anel configurado ou zero",ringOk);
    var moved=a.filter(function(o){
      return o.dx!==0||o.dz!==0;}).length;
    t("variação visível: maioria dos barris anda",moved>=5);
    var safe=a.every(function(o,idx){
      var x=items[idx].x+o.dx,z=items[idx].z+o.dz;
      if(Math.abs(x)>cfg.bounds-items[idx].hw||
         Math.abs(z)>cfg.bounds-items[idx].hd)return false;
      return zones.every(function(zn){
        var dx=x-zn.x,dz=z-zn.z;
        return dx*dx+dz*dz>=zn.r*zn.r;})&&
        obstacles.every(function(ob){
          return !layoutAabbOverlap(x,z,items[idx].hw,
            items[idx].hd,ob.x,ob.z,ob.hw,ob.hd,
            cfg.obstaclePad);});
    });
    t("layout respeita arena, zonas e obstáculos",safe);
    var boxed=proceduralLayout(1,0,0,
      [{kind:"barrel",x:0,z:0,hw:0.475,hd:0.475,movable:true}],
      [{x:0,z:0,hw:30,hd:30}],[]);
    t("sem candidato válido, item fica onde nasceu",
      boxed[0].dx===0&&boxed[0].dz===0);
    var plan=buildWavePlan(7,runSeedWaveRng(99,7),
      seededPrevEventId(99,7));
    t("plano real passa na validação do worker",
      validWavePlanResult(plan,7));
    t("plano de outra onda é recusado",
      !validWavePlanResult(plan,8));
    t("fila adulterada é recusada",
      !validWavePlanResult({wave:7,queue:["bug",42],
        total:2,cap:5,eventId:null},7));
    t("evento desconhecido é recusado",
      !validWavePlanResult({wave:7,queue:["bug"],
        total:1,cap:5,eventId:"voo"},7));
    t("layout válido passa na validação",
      validLayoutResult(a,items.length));
    t("layout com contagem errada é recusado",
      !validLayoutResult(a,items.length+1));
    t("layout com NaN é recusado",
      !validLayoutResult([{dx:NaN,dz:0}],1));
    t("layout com salto gigante é recusado",
      !validLayoutResult([{dx:99,dz:0}],1));
    t("worker tem timeout e prefetch declarados",
      CONFIG.item54.worker.timeoutMs>=500&&
      CONFIG.item54.worker.prefetchWaves>=1);
  });

  run("item 54 fatia 3: coop local",function(){
    var cfg=CONFIG.item54.coop;
    near("inimigo coop nasce com +35% de vida",
      coopEnemyHpMul(true),1.35);
    eq("solo não muda a vida do inimigo",coopEnemyHpMul(false),1);
    eq("fração declarada mira o P2",
      coopTargetFor(0.1,true,false),2);
    eq("resto continua no P1",coopTargetFor(0.9,true,false),1);
    eq("chefão fica no P1",coopTargetFor(0,true,true),1);
    eq("sem coop ninguém mira o P2",
      coopTargetFor(0,false,false),1);
    var kb=coopKeysInput(
      {arrowup:true,arrowright:true,".":true,"/":true,
       enter:true},defaultKeyBindings());
    t("setas movem na diagonal normalizada",
      kb.ix>0.7&&kb.iz<-0.7&&Math.abs(kb.len-1)<1e-9);
    t("teclas do P2 atiram, dash e pulam",
      kb.fire&&kb.dash&&kb.jump);
    var bound=defaultKeyBindings();bound.reload=".";
    t("tecla remapeada do P1 vence a do P2",
      coopKeysInput({".":true},bound).fire===false);
    t("sem tecla, P2 parado e sem tiro",
      coopKeysInput({},defaultKeyBindings()).len===0&&
      !coopKeysInput({},defaultKeyBindings()).fire);
    var list=[{x:0,z:-10,alive:true},{x:3,z:-6,alive:true},
      {x:0,z:8,alive:true},{x:0,z:-40,alive:true},
      {x:0,z:-4,alive:false}];
    eq("tiro trava no mais próximo do cone",
      coopAimIndex(0,0,0,-1,list),1);
    eq("atrás e fora de alcance não entram",
      coopAimIndex(0,0,0,-1,
        [{x:0,z:8,alive:true},{x:0,z:-40,alive:true}]),-1);
    eq("encostado acerta mesmo fora do cone",
      coopAimIndex(0,0,0,-1,[{x:2,z:1,alive:true}]),0);
    eq("mira zerada não trava em ninguém",
      coopAimIndex(0,0,0,0,list),-1);
    near("queda desce no ritmo normal longe do P1",
      coopDownTick(8,1,20),7);
    near("P1 perto revive 3x mais rápido",
      coopDownTick(8,1,2),5);
    eq("contagem da queda não fica negativa",
      coopDownTick(0.5,1,1),0);
    eq("retorno com 60% da vida",coopRespawnHp(100),60);
    eq("retorno respeita teto maior (loja)",
      coopRespawnHp(140),84);
    near("sem dano recente, regenera",
      coopRegenHp(50,100,10,2),55);
    eq("dano recente segura a regeneração",
      coopRegenHp(50,100,2,2),50);
    eq("regeneração não passa do teto",
      coopRegenHp(99,100,10,10),100);
    eq("caído não regenera",coopRegenHp(0,100,99,10),0);
    t("balanceamento declarado e contido",
      cfg.targetShare>0&&cfg.targetShare<0.5&&
      cfg.enemyHpMul>1&&cfg.enemyHpMul<=1.5&&
      cfg.downSeconds>=4&&cfg.fireRange>=20);
  });

  return{ok:failures.length===0,total:total,passed:passed,
    failed:failures.length,failures:failures,groups:groups,
    version:CONFIG.version,durationMs:Date.now()-started};
}
/* SMOKE-END */
var smokeResult=null;
function showSmokeResults(result){
  smokeResult=result;
  var lines=["BUG HUNTER "+result.version+" — autoteste: "+
    result.passed+"/"+result.total+" asserções em "+
    result.durationMs+" ms"+(result.ok?" ✓":" ✗")];
  Object.keys(result.groups).forEach(function(name){
    var g=result.groups[name];
    lines.push((g.passed===g.total?"✓ ":"✗ ")+name+": "+
      g.passed+"/"+g.total);
  });
  result.failures.forEach(function(f){
    lines.push("✗ FALHOU ["+f.group+"] "+f.name);
  });
  if(window.console){
    console.log("[BUG HUNTER smoke] "+lines[0]);
    if(result.failures.length&&console.warn)
      console.warn("[BUG HUNTER smoke] falhas:\n"+
        lines.slice(1+Object.keys(result.groups).length).join("\n"));
    if(console.table)console.table(result.groups);
  }
  showTestOverlay(lines);
  return result;
}
/* painel compartilhado do ?smoke e do probe ?test (v1.3.5):
   mesmo lugar, botão fechar óbvio, texto puro (sem innerHTML) */
function showTestOverlay(lines){
  var ov=document.getElementById("smokeOv");
  if(!ov){
    ov=document.createElement("div");
    ov.id="smokeOv";
    ov.setAttribute("role","status");
    ov.style.cssText="position:fixed;right:12px;top:12px;z-index:9999;"+
      "max-width:min(360px,calc(100vw - 24px));max-height:70vh;"+
      "overflow:auto;background:rgba(4,18,32,.94);color:#cffafe;"+
      "border:1px solid rgba(34,211,238,.55);border-radius:12px;"+
      "padding:12px 14px;font:12px/1.55 ui-monospace,Menlo,Consolas,"+
      "monospace;white-space:pre-wrap;box-shadow:0 12px 40px "+
      "rgba(0,0,0,.55)";
    var close=document.createElement("button");
    close.type="button";close.textContent="✕ fechar";
    close.style.cssText="display:block;margin:0 0 8px auto;"+
      "background:rgba(34,211,238,.16);color:#a5f3fc;border:1px "+
      "solid rgba(34,211,238,.5);border-radius:8px;padding:4px 10px;"+
      "font:inherit;cursor:pointer";
    close.addEventListener("click",function(){ov.remove();});
    var body=document.createElement("div");
    body.id="smokeOvBody";
    ov.appendChild(close);ov.appendChild(body);
    document.body.appendChild(ov);
  }
  ov.querySelector("#smokeOvBody").textContent=lines.join("\n");
}

