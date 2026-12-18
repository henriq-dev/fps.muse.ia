/* ============ 25 · BOTÕES E OPÇÕES ============ */
/* Modo de jogo e ranking da sobrevivência (v1.1.3):
   settings.gameMode é a escolha do menu (fonte única, salva no
   perfil); runMode é o modo travado da partida em curso. O ranking
   só aparece com a sobrevivência selecionada no menu, e a linha de
   recorde mostra sempre o recorde do modo selecionado. */
function survivalBest(diffId){
  var rank=rankForDifficulty(
    diffId===undefined?settings.difficulty:diffId);
  return rank.length?rank[0].score:0;
}
/* Perfil do técnico + feedback do game over (v1.2.3, itens 32/33).
   Nomes de arma vêm do WEAPON_DEFS (fonte única); a dica usa o
   último agressor registrado, com genérica de reserva. */
function weaponNameForKind(kind){
  for(var i=0;i<WEAPON_DEFS.length;i++)
    if(WEAPON_DEFS[i].kind===kind)return WEAPON_DEFS[i].name;
  return kind;
}
function weaponRowsHTML(weapons){
  var html="";
  CONFIG.stats.weaponKinds.forEach(function(kind){
    var w=weapons[kind];
    if(!w||(w.shots<=0&&w.kills<=0))return;
    html+='<div class="rankRow"><span>'+weaponNameForKind(kind)+
      '</span><span>'+weaponAccuracy(w.shots,w.hits)+
      '% precisão · '+fmt(w.kills)+' abates · '+fmt(w.shots)+
      ' tiros</span></div>';
  });
  return html;
}
function renderProfile(){
  var el=$("profileStats");
  if(!el)return;
  var life=sanitizeLifetime(settings.lifetime);
  /* nome do ranking (v1.2.7): sincroniza sem atropelar a digitação */
  var nameInput=$("playerNameInput");
  if(nameInput&&document.activeElement!==nameInput)
    nameInput.value=settings.playerName||"";
  var storyProg=sanitizeStoryProgress(settings.story);
  if(life.games<=0&&life.kills<=0&&storyProg.unlocked<=1&&
     !storyProg.completed){
    el.innerHTML='<div class="rankEmpty">Nenhuma partida ainda. '+
      'O perfil do técnico nasce na primeira onda.</div>';
  }else{
    var fav=favoriteWeapon(life.weapons);
    var html='<div class="rankRow"><span>Partidas</span><span><b>'+
      fmt(life.games)+'</b></span></div>'+
      '<div class="rankRow"><span>Abates no total</span><span><b>'+
      fmt(life.kills)+'</b> · '+fmt(life.headshots)+' headshots</span></div>'+
      '<div class="rankRow"><span>Tempo de plantão</span><span><b>'+
      fmtTime(life.playSeconds)+'</b></span></div>'+
      '<div class="rankRow"><span>Melhor onda</span><span><b>'+
      life.bestWave+'</b> · maior combo <b>'+life.bestCombo+
      '</b></span></div>'+
      '<div class="rankRow"><span>Arma favorita</span><span><b>'+
      (fav?weaponNameForKind(fav):"—")+'</b></span></div>'+
      '<div class="rankRow"><span>História</span><span>capítulo <b>'+
      storyProg.unlocked+"/"+STORY_CHAPTERS.length+"</b>"+
      (storyProg.completed?" · concluída":"")+"</span></div>";
    html+=weaponRowsHTML(life.weapons);
    el.innerHTML=html;
  }
  /* conquistas (v1.2.7, item 40): bloqueadas visíveis com
     progresso, desbloqueadas com data quando conhecida
     (retroativa do save antigo não inventa data) */
  var unlocked=sanitizeAchievements(settings.achievements);
  var metrics=achievementMetrics(achievementRunContext());
  var count=Object.keys(unlocked).length;
  var summary=$("profileSummary");
  if(summary)summary.textContent="🏆 PERFIL DO TÉCNICO · "+
    count+"/"+ACHIEVEMENT_DEFS.length+" conquistas";
  var head=$("achHead");
  if(head)head.textContent="CONQUISTAS · "+count+"/"+
    ACHIEVEMENT_DEFS.length;
  var list=$("achList");
  if(!list)return;
  var out="";
  ACHIEVEMENT_DEFS.forEach(function(def){
    var has=Object.prototype.hasOwnProperty.call(unlocked,def.id);
    var prog=Math.min(metrics[def.metric]||0,def.target);
    var progText="";
    if(has){
      progText=unlocked[def.id]>0
        ?"✓ "+new Date(unlocked[def.id])
            .toLocaleDateString("pt-BR")
        :"✓ desbloqueada";
    }else if(def.target>1){
      progText=fmt(prog)+"/"+fmt(def.target);
    }
    out+='<div class="achItem '+(has?"unlocked":"locked")+'">'+
      '<div class="achIcon">'+def.icon+'</div><div>'+
      '<div class="achName">'+def.name+'</div>'+
      '<div class="achDesc">'+def.desc+'</div>'+
      (progText?'<div class="achProg">'+progText+'</div>':"")+
      '</div></div>';
  });
  list.innerHTML=out;
}
function renderOverFeedback(){
  var tip=deathTipFor(lastAttackerType,wave,kills,
    settings.keyBindings);
  var who="";
  if(lastAttackerType==="self")who="sua própria explosão";
  else if(lastAttackerType==="barrel")who="um barril explosivo";
  else if(lastAttackerType&&ENEMY_TYPES[lastAttackerType])
    who=ENEMY_TYPES[lastAttackerType].name;
  /* causa predominante (v1.3.9): quem mais machucou na partida
     inteira, além de quem deu o golpe final — com a dica da
     fonte dominante quando ela é outra */
  var dominant=dominantDamageSource(runDamageTaken);
  var dominantHTML="";
  if(dominant){
    var pct=Math.round(dominant.share*100);
    dominantHTML="<br>📊 <b>Causa predominante:</b> "+
      escapeHTML(dominant.label)+" — <b>"+pct+"%</b> do dano "+
      "recebido ("+fmt(Math.round(dominant.amount))+" de "+
      fmt(Math.round(dominant.total))+").";
    if(dominant.type!==normalizeDamageSource(lastAttackerType))
      dominantHTML+=" 💡 <b>Contra "+escapeHTML(dominant.label)+
        ":</b> "+escapeHTML(deathTipFor(dominant.type,wave,kills,
          settings.keyBindings));
    else
      dominantHTML+=" Foi também quem mais te machucou na partida.";
  }
  $("overTip").innerHTML=(who
    ?"Quem te derrubou: <b>"+escapeHTML(who)+"</b>. ":"")+
    "💡 <b>Dica:</b> "+escapeHTML(tip)+dominantHTML;
  var rows=weaponRowsHTML(runWeaponStats);
  $("overWeaponsBox").hidden=!rows;
  if(rows){
    $("overWeaponsHead").textContent=
      "🎯 PRECISÃO POR ARMA NESTA PARTIDA"+
      (comboState.best>=2?" · MAIOR COMBO "+comboState.best:"");
    $("overWeaponsList").innerHTML=rows;
  }
  renderRunComparison();
}
/* Comparação de execuções (v1.4.1): atual × anterior lado a
   lado no game over, só com textContent (resumo vem do save:
   nenhum texto livre entra na tela). Sem anterior, a caixa
   declara que esta vira a referência da próxima. */
function compareValueText(key,value){
  if(key==="score"||key==="kills")return fmt(value);
  if(key==="time")return fmtTime(value);
  if(key==="accuracy")return value+"%";
  return String(value);
}
function compareDeltaText(key,delta){
  if(!delta)return "＝ 0";
  var sign=delta>0?"▲ +":"▼ −";
  var abs=Math.abs(delta);
  if(key==="score"||key==="kills")return sign+fmt(abs);
  if(key==="time")return sign+fmtTime(abs);
  if(key==="accuracy")return sign+abs+" pp";
  return sign+abs;
}
function renderRunComparison(){
  var box=$("overCompareBox"),list=$("overCompareList"),
    note=$("overCompareNote");
  if(!box||!list||!note)return;
  var runs=sanitizeRecentRuns(settings.recentRuns);
  list.textContent="";
  if(!runs.length){box.hidden=true;return;}
  box.hidden=false;
  var cmp=runs.length>1
    ?compareRunSummaries(runs[0],runs[1]):null;
  if(!cmp){
    note.textContent="Primeira partida registrada neste "+
      "aparelho: ela vira a referência — a próxima compara "+
      "com esta, lado a lado.";
    return;
  }
  function addRow(label,prevText,nowText,delta,key){
    var rowEl=document.createElement("div");
    rowEl.className="compareRow";
    var labelEl=document.createElement("span");
    labelEl.textContent=label;
    var prevEl=document.createElement("span");
    prevEl.className="cmpPrev";prevEl.textContent=prevText;
    var nowEl=document.createElement("span");
    nowEl.className="cmpNow";nowEl.textContent=nowText;
    if(delta!==null&&delta!==undefined){
      var deltaEl=document.createElement("span");
      deltaEl.className="cmpDelta "+
        (delta>0?"up":(delta<0?"down":""));
      deltaEl.textContent=" ("+compareDeltaText(key,delta)+")";
      nowEl.appendChild(deltaEl);
    }
    rowEl.appendChild(labelEl);rowEl.appendChild(prevEl);
    rowEl.appendChild(nowEl);list.appendChild(rowEl);
  }
  addRow("","ANTERIOR","ESTA",null);
  cmp.rows.forEach(function(r){
    addRow(r.label,compareValueText(r.key,r.previous),
      compareValueText(r.key,r.current),r.delta,r.key);
  });
  addRow("Causa predominante",
    cmp.causePrevious
      ?cmp.causePrevious+" ("+cmp.previous.causeShare+"%)":"—",
    cmp.causeCurrent
      ?cmp.causeCurrent+" ("+cmp.current.causeShare+"%)":"—",
    null);
  function pressureText(pct){
    return pct>0?"+"+pct+"%":(pct<0?pct+"%":"neutra");
  }
  addRow("Pressão final da arena",
    pressureText(cmp.previous.pressure),
    pressureText(cmp.current.pressure),null);
  note.textContent="Anterior: "+
    challengeModeName(cmp.previous.mode)+" · "+
    difficultyDef(cmp.previous.difficulty).name+
    " — esta: "+challengeModeName(cmp.current.mode)+" · "+
    difficultyDef(cmp.current.difficulty).name+
    ". Comparação é só leitura neste aparelho; recordes "+
    "seguem separados por modo e dificuldade.";
}
/* linha enxuta da mesma comparação na barra do replay */
function replayComparisonText(){
  var runs=sanitizeRecentRuns(settings.recentRuns);
  if(runs.length<2)return "";
  var cmp=compareRunSummaries(runs[0],runs[1]);
  if(!cmp)return "";
  var score=cmp.rows[0],wave=cmp.rows[1],acc=cmp.rows[3];
  return "📊 × anterior: "+fmt(cmp.current.score)+" pts ("+
    compareDeltaText("score",score.delta)+") · onda "+
    cmp.current.wave+" ("+compareDeltaText("wave",wave.delta)+
    ") · precisão "+cmp.current.accuracy+"% ("+
    compareDeltaText("accuracy",acc.delta)+")";
}
function renderRankList(elId,highlight,diffId){
  var el=$(elId);
  var rank=rankForDifficulty(
    diffId===undefined?settings.difficulty:diffId);
  if(!rank.length){
    el.innerHTML='<div class="rankEmpty">Nenhuma partida de '+
      'sobrevivência ainda. Aguenta quantas ondas sem loja?</div>';
    return;
  }
  var html="";
  rank.forEach(function(r,i){
    html+='<div class="rankRow'+(i===highlight?" me":"")+'">'+
      '<span>#'+(i+1)+' · <span class="rankName">'+
      escapeHTML(r.name||"TÉCNICO")+'</span> · <b>'+fmt(r.score)+
      "</b> pts</span>"+
      "<span>onda "+r.wave+" · "+fmtTime(r.time)+" · "+
      r.kills+" abates</span></div>";
  });
  el.innerHTML=html;
}
var storyResetArmed=false,storyResetTimer=0;
function renderStoryMenu(){
  var box=$("storyBox");
  if(!box)return;
  var prog=sanitizeStoryProgress(settings.story);
  settings.story=prog;
  box.hidden=settings.gameMode!=="story";
  if(box.hidden)return;
  var selected=storyChapterDef(prog.selected);
  $("storyProgress").innerHTML=(prog.completed
    ?"Campanha concluída <b>"+prog.completions+"x</b>. "
    :"Progresso salvo neste aparelho. ")+
    "Capítulo selecionado: <b>"+selected.chapter+" · "+
    selected.title+"</b><br>"+selected.intro+
    "<br><b>Objetivo:</b> "+selected.objectiveText+
    " · "+MAP_NAMES[selected.map];
  var wrap=$("storyChapters");
  wrap.innerHTML="";
  STORY_CHAPTERS.forEach(function(def){
    var btn=document.createElement("button");
    var locked=def.chapter>prog.unlocked;
    btn.className="storyChapterBtn"+
      (def.chapter===prog.selected?" active":"");
    btn.disabled=locked;
    btn.innerHTML=(locked?"🔒 ":"")+"Cap. "+def.chapter+
      "<small>"+def.title+"</small>";
    btn.addEventListener("click",function(){
      if(mode!=="menu"||locked)return;
      btn.blur();
      settings.story.selected=def.chapter;
      saveSettings();
      syncModeUI();
      AudioSys.init();AudioSys.swap();
    });
    wrap.appendChild(btn);
  });
  var reset=$("storyResetBtn");
  if(reset)reset.textContent=storyResetArmed
    ?"⚠ Confirmar reinício do progresso"
    :"↺ Reiniciar progresso da história";
}
function syncModeUI(){
  var survival=settings.gameMode==="survival";
  var daily=settings.gameMode==="daily";
  var story=settings.gameMode==="story";
  /* nome do ranking (v1.2.7, item 40): perfil e game over editam o
   mesmo settings.playerName; no game over, a entrada recém-criada
   acompanha a edição. Entradas antigas nunca são renomeadas. */
function syncPlayerNameInputs(source){
  ["playerNameInput","overPlayerName"].forEach(function(id){
    var el=$(id);
    if(el&&el!==source&&document.activeElement!==el)
      el.value=settings.playerName||"";
  });
}
function bindPlayerNameInput(id,isOver){
  var el=$(id);
  if(!el)return;
  el.addEventListener("input",function(){
    settings.playerName=sanitizePlayerName(el.value);
    if(isOver&&lastRankEntry){
      lastRankEntry.name=settings.playerName;
      renderRankList("overRankList",lastRankPosition,runDifficulty);
    }
    saveSettings();
    syncPlayerNameInputs(el);
  });
  el.addEventListener("change",function(){
    el.value=settings.playerName||"";
    syncPlayerNameInputs(el);
    if(mode==="menu")syncModeUI();
  });
}
bindPlayerNameInput("playerNameInput",false);
bindPlayerNameInput("overPlayerName",true);
document.querySelectorAll("#modeSeg button").forEach(function(b){
    b.classList.toggle("active",
      b.getAttribute("data-game-mode")===settings.gameMode);
  });
  if(daily){
    /* desafio do dia (v1.1.4): regra e data de hoje + melhor do dia
       na dificuldade selecionada (v1.2.2) */
    var key=dailyDateKey(new Date()),rule=dailyRuleForKey(key);
    var best=dailyBestScore(key,settings.difficulty);
    $("modeDesc").innerHTML="📅 <b>Desafio de "+fmtDateKey(key)+
      " — "+rule.name+":</b> "+
      escapeHTML(applyKeyTokens(rule.desc,settings.keyBindings))+
      " A regra muda amanhã; o recorde do dia fica salvo neste aparelho."+
      " A fila de inimigos de hoje é a mesma pra todo mundo (mesma seed) — portal de nascimento e drops continuam variando."+
      (best>0?" Melhor de hoje: <b>"+fmt(best)+" pontos</b>.":"");
  }else if(story){
    $("modeDesc").innerHTML="<b>História:</b> campanha curta em "+
      STORY_CHAPTERS.length+" capítulos pelos quatro mapas, com "+
      "objetivo, loja entre capítulos e progresso salvo. "+
      "Recordes dos outros modos ficam intactos.";
  }else{
    $("modeDesc").innerHTML=survival
      ?"<b>Sobrevivência:</b> ondas infinitas, <b>sem loja</b> entre elas — só drops, elevador e coragem. Ranking local neste aparelho."
      :"Modo normal: loja entre ondas pra upgrades e skins. Recorde próprio, separado do ranking.";
  }
  $("menuRankBox").hidden=!survival;
  renderStoryMenu();
  if(survival){
    $("menuRankHead").textContent="🏆 RANKING · SOBREVIVÊNCIA · "+
      difficultyDef(settings.difficulty).name.toUpperCase()+
      " (neste aparelho)";
    renderRankList("menuRankList",-1,settings.difficulty);
  }
  $("playBtn").innerHTML=daily
    ?"▶&nbsp; DESAFIO DO DIA"
    :(survival?"▶&nbsp; SOBREVIVER (SEM LOJA)":
      (story?"▶&nbsp; CAPÍTULO "+settings.story.selected+
        ": "+storyChapterDef(settings.story.selected).title.toUpperCase()
        :"▶&nbsp; ENTRAR NA ARENA"));
  var diffName=difficultyDef(settings.difficulty).name;
  $("bestLineMenu").innerHTML=story
    ?(settings.story.completed
      ?"História concluída <b>"+settings.story.completions+
        "x</b> · melhor campanha ("+diffName+"): <b>"+
        fmt(settings.story.bestByDifficulty[settings.difficulty])+
        "</b> pontos"
      :"História: capítulo <b>"+settings.story.unlocked+"/"+
        STORY_CHAPTERS.length+"</b> desbloqueado · selecionado: <b>"+
        settings.story.selected+"</b>")
    :(daily
    ?(dailyBestScore(dailyDateKey(new Date()),settings.difficulty)>0
      ?"Melhor do desafio de hoje ("+diffName+"): <b>"+
        fmt(dailyBestScore(dailyDateKey(new Date()),
          settings.difficulty))+"</b> pontos"
      :"Desafio de hoje ("+diffName+"): <b>sem resultado ainda</b> — bora estrear")
    :(survival
      ?(survivalBest(settings.difficulty)>0
        ?"Recorde da sobrevivência ("+diffName+"): <b>"+
          fmt(survivalBest(settings.difficulty))+"</b> pontos"
        :"Sobrevivência ("+diffName+"): <b>sem recorde ainda</b> — o ranking tá vazio")
      :"Recorde ("+diffName+"): <b>"+
        fmt(bestForDifficulty(settings.difficulty))+"</b> pontos"));
  syncDifficultyUI();
  renderProfile(); /* perfil do técnico (v1.2.3) */
  syncPadIndicator(); /* controle (v1.2.7) */
}
document.querySelectorAll("#modeSeg button").forEach(function(b){
  b.addEventListener("click",function(){
    /* só no menu: clique fantasma do botão focado (Enter que inicia
       a partida) não pode trocar o modo com o jogo já rodando */
    if(mode!=="menu")return;
    b.blur();
    var chosen=b.getAttribute("data-game-mode");
    settings.gameMode=(chosen==="survival"||chosen==="daily"||
      chosen==="story")?chosen:"normal";
    cancelPendingChallenge("Desafio cancelado: você trocou o "+
      "modo. Aceite o código de novo pra travar a partida.");
    saveSettings();
    syncModeUI();
    AudioSys.init();AudioSys.swap();
  });
});
/* Dificuldade (v1.2.2): settings.difficulty é a escolha salva
   (menu e pausa mostram a mesma); runDifficulty é a da partida em
   curso. Na pausa a descrição avisa que a troca vale da próxima
   partida. syncModeUI é chamado junto porque recorde/ranking/
   desafio exibidos são os da dificuldade selecionada. */
function syncDifficultyUI(){
  document.querySelectorAll("[data-difficulty]").forEach(function(b){
    b.classList.toggle("active",
      b.getAttribute("data-difficulty")===settings.difficulty);
  });
  var desc=difficultyDef(settings.difficulty).desc+
    " Recordes separados por dificuldade."+
    /* pressão declarada onde a dificuldade é escolhida (v1.4.1) */
    " <b>Pressão da arena:</b> ajuste fino de até ±10% na vida "+
    "dos próximos inimigos e no dano recebido, conforme teu "+
    "desempenho recente — não muda pontos nem a dificuldade "+
    "escolhida, aparece na pausa e desliga no desafio do dia "+
    "e em código BH2.";
  $("diffDesc").innerHTML=desc;
  $("diffDescP").innerHTML=desc+
    (settings.difficulty!==runDifficulty
      ?" <b>Vale da próxima partida</b> — esta continua no "+
        difficultyDef(runDifficulty).name+"."
      :" Esta partida já está no "+
        difficultyDef(runDifficulty).name+".");
}
document.querySelectorAll("[data-difficulty]").forEach(function(b){
  b.addEventListener("click",function(){
    if(mode!=="menu"&&mode!=="paused")return;
    b.blur();
    settings.difficulty=sanitizeDifficulty(
      b.getAttribute("data-difficulty"));
    if(mode==="menu")cancelPendingChallenge(
      "Desafio cancelado: você trocou a dificuldade. Aceite "+
      "o código de novo pra travar a partida.");
    saveSettings();
    syncModeUI(); /* recorde exibido + seletores + descrição */
    AudioSys.init();if(mode!=="paused")AudioSys.swap();
  });
});
/* tutorial (v1.2.2 mini; v1.4.0 jogável): no menu o botão das
   configurações entra direto no tutorial jogável de 30-60s
   (sem recorde); na pausa de partida real ele agenda o mini
   pra próxima partida, como sempre. Quem já viu não é
   forçado: o botão do menu só ganha destaque se nunca fez. */
function syncTutorialButtons(){
  document.querySelectorAll('[data-action="tutorialReplay"]')
    .forEach(function(btn){
      btn.classList.toggle("on",!settings.tutorialDone);
      btn.textContent=mode==="menu"
        ?"▶ Tutorial jogável agora · 30–60s"
        :(tutorialRun?"Tutorial jogável em andamento ✓"
          :(settings.tutorialDone
            ?"Rever mini tutorial na próxima partida"
            :"Mini tutorial na próxima partida ✓"));
    });
  var menuBtn=$("tutorialBtn");
  if(menuBtn){
    menuBtn.classList.toggle("on",!settings.tutorialDone);
    menuBtn.textContent=!settings.tutorialDone
      ?"🎓 TUTORIAL JOGÁVEL · 30–60s · RECOMENDADO"
      :"🎓 TUTORIAL JOGÁVEL · 30–60s · SEM RECORDE";
  }
}
document.querySelectorAll('[data-action="tutorialReplay"]')
  .forEach(function(btn){
    btn.addEventListener("click",function(){
      if(mode!=="menu"&&mode!=="paused")return;
      btn.blur();
      if(mode==="menu"){startTutorialRun();return;}
      if(tutorialRun)return;
      settings.tutorialDone=false;
      saveSettings();
      syncTutorialButtons();
      AudioSys.init();
    });
  });
/* Backup do progresso (v1.2.5, item 37): botões só nas
   configurações do MENU — importar no meio da partida misturaria
   recorde/dificuldade com a partida em curso. Exportar baixa o
   JSON (Blob, sem rede); importar lê o arquivo, valida tudo
   (parseSaveBackup, seção 03) e só troca depois da confirmação
   no overlay próprio. Arquivo inválido ou cancelamento não tocam
   no save atual. */
var pendingSaveImport=null;
function backupStatus(msg,kind){
  var el=$("backupStatus");
  if(!el)return;
  el.textContent=msg||"";
  el.className="backupStatus"+(kind?" "+kind:"");
}
function exportSaveBackup(){
  if(mode!=="menu")return false;
  try{
    var backup=makeSaveBackup(settings,new Date().toISOString(),
      CONFIG.version);
    var blob=new Blob([JSON.stringify(backup,null,2)],
      {type:"application/json"});
    var url=URL.createObjectURL(blob);
    var a=document.createElement("a");
    a.href=url;
    a.download="bug-hunter-save-"+dailyDateKey(new Date())+".json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function(){URL.revokeObjectURL(url);},1000);
    backupStatus("Save exportado ("+a.download+"). Guarde esse arquivo — ele é o teu progresso fora do navegador.","ok");
    return true;
  }catch(e){
    backupStatus("Não consegui exportar neste navegador. Tente de novo ou em outro aparelho.","err");
    return false;
  }
}
function saveSummaryLine(label,value){
  var div=document.createElement("div");
  div.textContent=label+": ";
  var b=document.createElement("b");
  b.textContent=value;
  div.appendChild(b);
  return div;
}
function closeSaveConfirm(refocus){
  pendingSaveImport=null;
  $("saveConfirmOv").classList.add("hidden");
  if(refocus!==false){
    var btn=$("importSaveBtn");
    if(btn)btn.focus();
  }
}
function openSaveConfirm(parsed){
  pendingSaveImport=parsed;
  var st=parsed.settings,meta=parsed.meta||{};
  var box=$("saveConfirmSummary");
  box.innerHTML="";
  box.appendChild(saveSummaryLine("Exportado em",
    meta.exportedAt?meta.exportedAt.replace("T"," ").slice(0,16)
      :"data não informada"));
  box.appendChild(saveSummaryLine("Versão do jogo",
    meta.gameVersion||"não informada"));
  box.appendChild(saveSummaryLine("Recordes",
    "Normal "+fmt(st.bestByDifficulty.normal)+
    " · Fácil "+fmt(st.bestByDifficulty.easy)+
    " · Difícil "+fmt(st.bestByDifficulty.hard)+" pontos"));
  box.appendChild(saveSummaryLine("Skins",
    st.skinOwned.length+" possuída(s), equipada: "+
    (CONFIG.skins.defs[st.skinEquipped]
      ?CONFIG.skins.defs[st.skinEquipped].name:st.skinEquipped)));
  box.appendChild(saveSummaryLine("Perfil",
    fmt(st.lifetime.games)+" partida(s) · "+
    fmt(st.lifetime.kills)+" abates · melhor onda "+
    st.lifetime.bestWave));
  box.appendChild(saveSummaryLine("Conquistas",
    Object.keys(st.achievements).length+"/"+ACHIEVEMENT_DEFS.length+
    (st.playerName?" · nome no ranking: "+st.playerName:"")));
  box.appendChild(saveSummaryLine("Dificuldade selecionada",
    difficultyDef(st.difficulty).name));
  box.appendChild(saveSummaryLine("História",
    "capítulo "+st.story.unlocked+"/"+STORY_CHAPTERS.length+
    (st.story.completed?" · concluída":"")+
    " · volumes "+Math.round(st.audioVolume*100)+"%/"+
    Math.round(st.musicVolume*100)+"%"));
  $("saveConfirmOv").classList.remove("hidden");
  /* foco no Cancelar: Enter distraído não substitui o progresso */
  $("saveConfirmNo").focus();
}
function applyPendingSaveImport(){
  if(!pendingSaveImport||mode!=="menu")return false;
  applySettingsInPlace(settings,pendingSaveImport.settings);
  saveSettings();
  /* conquista importada não vira toast (v1.2.7) */
  achToastQueue.length=0;
  var toast=$("achToast");
  if(toast)toast.classList.remove("on");
  /* tudo que lê settings na tela acompanha a troca na hora */
  AudioSys.setMuted(!!settings.muted);
  AudioSys.setVolumes(settings.audioVolume,settings.musicVolume);
  syncSoundButtons();
  qualitySetting=settings.quality;
  applyQuality();
  applySkin(settings.skinEquipped);
  updateSettingsUI();
  syncModeUI();
  closeSaveConfirm();
  backupStatus("Save importado com sucesso — progresso substituído pelo do arquivo.","ok");
  AudioSys.init();AudioSys.swap();
  return true;
}
function handleImportSaveText(text){
  var parsed=parseSaveBackup(text);
  if(!parsed.ok){
    backupStatus(parsed.error+" Seu save atual não foi alterado.","err");
    return parsed;
  }
  backupStatus("","");
  openSaveConfirm(parsed);
  return parsed;
}
function readImportSaveFile(file){
  if(!file)return;
  if(file.size>CONFIG.save.maxImportBytes){
    backupStatus("Arquivo grande demais pra ser um save do BUG HUNTER. Seu save atual não foi alterado.","err");
    return;
  }
  var fail=function(){
    backupStatus("Não consegui ler esse arquivo. Seu save atual não foi alterado.","err");
  };
  if(file.text){
    file.text().then(function(text){
      handleImportSaveText(text);
    }).catch(fail);
  }else if(window.FileReader){
    var reader=new FileReader();
    reader.onload=function(){
      handleImportSaveText(String(reader.result||""));
    };
    reader.onerror=fail;
    reader.readAsText(file);
  }else fail();
}
$("exportSaveBtn").addEventListener("click",function(){
  this.blur();
  exportSaveBackup();
});
$("importSaveBtn").addEventListener("click",function(){
  if(mode!=="menu")return;
  this.blur();
  var input=$("importSaveFile");
  input.value=""; /* escolher o mesmo arquivo de novo dispara change */
  input.click();
});
$("importSaveFile").addEventListener("change",function(){
  readImportSaveFile(this.files&&this.files[0]);
});
$("saveConfirmYes").addEventListener("click",function(){
  this.blur();
  applyPendingSaveImport();
});
$("saveConfirmNo").addEventListener("click",function(){
  closeSaveConfirm();
  backupStatus("Importação cancelada — seu save atual continua como estava.","");
});
$("saveConfirmOv").addEventListener("click",function(ev){
  if(ev.target===this){
    closeSaveConfirm();
    backupStatus("Importação cancelada — seu save atual continua como estava.","");
  }
});
document.addEventListener("keydown",function(ev){
  if(ev.key==="Escape"&&pendingSaveImport){
    closeSaveConfirm();
    backupStatus("Importação cancelada — seu save atual continua como estava.","");
  }
});
/* Desafio assíncrono + replay fantasma (v1.3.2, item 50).
   Gravação: amostras de posição/mira/vida/arma a 5 Hz + eventos
   principais, só em memória (nada vai pro save). Código BH2:
   modo, dificuldade, seed/data, capítulo, meta, nome e resumo
   de eventos, com checksum — importar trava a próxima partida
   nisso e mostra a meta no HUD. O que reproduz, declarado na
   tela: evento/composição/ordem das ondas e a meta. Portal de
   nascimento, drops, clima e IA continuam fora da seed, como
   no desafio do dia desde a v1.2.5. Recordes não são tocados:
   desafio de outra data não grava recorde do dia e capítulo
   de desafio não avança o progresso salvo da história. */
function beginReplayRecording(){
  /* mod/coop isolados: sem replay nem código BH2 (v1.5.2) */
  if(runIsolated()){replayRec=null;return;}
  replayRec={meta:{mode:runMode,difficulty:runDifficulty,
      seed:runSeed,dateKey:runMode==="daily"?runDailyKey:"",
      chapter:runMode==="story"?runStoryChapter:0,
      name:settings.playerName||"",
      challenge:!!runChallenge},
    samples:[],events:[],nextSampleAt:0,truncated:false};
  recordReplayEvent("start",challengeModeName(runMode)+" · "+
    difficultyDef(runDifficulty).name+
    (runMode==="story"?" · capítulo "+runStoryChapter:"")+
    (runMode==="daily"&&runDaily?" · "+runDaily.name:""));
}
function recordReplayEvent(kind,label){
  if(!replayRec||tutorialRun)return;
  if(replayRec.events.length>=CONFIG.challenge.maxEvents)return;
  replayRec.events.push([Math.round(runTime*10)/10,kind,
    String(label||"").slice(0,56)]);
}
function sampleReplay(){
  if(!replayRec||mode!=="playing"||tutorialRun)return;
  if(runTime<replayRec.nextSampleAt)return;
  replayRec.nextSampleAt=runTime+CONFIG.challenge.sampleSeconds;
  if(replayRec.samples.length>=CONFIG.challenge.maxSamples){
    replayRec.truncated=true;return;
  }
  replayRec.samples.push([Math.round(runTime*100)/100,currentMap,
    Math.round(player.pos.x*100)/100,
    Math.round(player.pos.y*100)/100,
    Math.round(player.pos.z*100)/100,
    Math.round(player.yaw*1000)/1000,
    Math.round(player.pitch*1000)/1000,
    Math.max(0,Math.round(player.hp)),curWeapon,score,kills]);
}
function finalizeReplay(result){
  if(!replayRec)return null;
  var rec=replayRec;replayRec=null;
  if(rec.samples.length<3&&!result.died)return null;
  rec.result={score:Math.max(0,Math.floor(result.score)||0),
    wave:Math.max(1,Math.floor(result.wave)||1),
    kills:Math.max(0,Math.floor(result.kills)||0),
    time:Math.max(0,Math.floor(result.time)||0),
    died:!!result.died};
  lastReplay=rec;
  /* comparação de execuções (v1.4.1): este é o ponto único de
     fechamento (game over, voltar ao menu, reiniciar), então o
     resumo entra uma vez só, com precisão/causa/pressão final
     da partida que acabou de fechar — os globais ainda são
     dela aqui. Partida curtíssima abandonada (sem amostras e
     sem morrer) já retornou null acima e não vira referência.
     Só os 2 resumos mais recentes ficam no save. */
  var summary=buildRunSummary({score:rec.result.score,
    wave:rec.result.wave,kills:rec.result.kills,
    time:rec.result.time,shotsFired:shotsFired,
    shotsHit:shotsHit,
    dominant:dominantDamageSource(runDamageTaken),
    mode:rec.meta.mode,difficulty:rec.meta.difficulty,
    died:rec.result.died,
    pressureLevel:pressureEnabledFor(rec.meta.mode,
      rec.meta.challenge,false)?pressureState.level:0});
  if(summary){
    settings.recentRuns=pushRecentRun(
      settings.recentRuns,summary);
    saveSettings();
  }
  syncChallengeUI();
  return rec;
}
function lastReplayChallenge(){
  if(!lastReplay)return null;
  var m=lastReplay.meta,r=lastReplay.result;
  return sanitizeChallenge({mode:m.mode,difficulty:m.difficulty,
    seed:m.seed,dateKey:m.dateKey,chapter:m.chapter,name:m.name,
    target:{score:r.score,wave:r.wave,kills:r.kills,time:r.time},
    events:summarizeReplayEvents(lastReplay.events)});
}
function lastReplayCode(){
  var ch=lastReplayChallenge();
  return ch?makeChallengeCode(ch):"";
}
function challengeSummaryText(ch){
  var lines=[challengeModeName(ch.mode)+" · "+
    difficultyDef(ch.difficulty).name+
    (ch.mode==="story"?" · capítulo "+ch.chapter+
      " ("+storyChapterDef(ch.chapter).title+")":"")+
    (ch.mode==="daily"?" · "+fmtDateKey(ch.dateKey)+" · "+
      dailyRuleForKey(ch.dateKey).name:"")];
  lines.push("Meta a bater: "+fmt(ch.target.score)+" pontos"+
    " (onda "+ch.target.wave+" · "+ch.target.kills+" abates · "+
    fmtTime(ch.target.time)+")"+
    (ch.name?" — de "+ch.name:""));
  if(ch.events.length){
    lines.push("Eventos da partida original:");
    ch.events.forEach(function(e){
      lines.push("  "+fmtTime(e[0])+" — "+e[2]);
    });
  }
  return lines.join("\n");
}
function challengeStatus(msg,kind){
  var el=$("challengeStatus");
  if(!el)return;
  el.textContent=msg||"";
  el.className="backupStatus"+(kind?" "+kind:"");
}
var importedChallenge=null;
function syncChallengeUI(){
  var code=lastReplayCode();
  var menuCode=$("challengeMyCode");
  if(menuCode)menuCode.value=code;
  var overCode=$("overCode");
  if(overCode)overCode.value=code;
  var hasReplay=!!(lastReplay&&lastReplay.samples.length>2);
  ["challengeGhostBtn","overGhostBtn"].forEach(function(id){
    var b=$(id);
    if(b)b.disabled=!hasReplay;
  });
  var copyBtn=$("challengeCopyBtn");
  if(copyBtn)copyBtn.disabled=!code;
  var overCopy=$("overCopyBtn");
  if(overCopy)overCopy.disabled=!code;
  var note=$("challengeLastNote");
  if(note){
    note.textContent=lastReplay
      ?("Última partida: "+challengeModeName(lastReplay.meta.mode)+
        " · "+fmt(lastReplay.result.score)+" pontos · onda "+
        lastReplay.result.wave+" · "+
        fmtTime(lastReplay.result.time)+
        (lastReplay.truncated
          ?" · amostras cortadas no teto (partida longa)":"")+
        ". O código acima reproduz modo, dificuldade, "+
        (lastReplay.meta.mode==="daily"?"data/regra":"seed")+
        " e a meta; o fantasma refaz caminho, mira, vida e eventos.")
      :"Jogue uma partida: o código dela e o replay fantasma "+
        "aparecem aqui e na tela de game over.";
  }
  var pending=$("challengePending");
  if(pending){
    pending.hidden=!pendingChallenge;
    if(pendingChallenge)
      pending.textContent="🎯 Desafio aceito: "+
        challengeModeName(pendingChallenge.mode)+" · "+
        difficultyDef(pendingChallenge.difficulty).name+
        " · meta "+fmt(pendingChallenge.target.score)+
        " pontos. Aperte ENTRAR NA ARENA pra jogar — trocar "+
        "modo ou dificuldade cancela o desafio.";
  }
  var cancel=$("challengeCancelBtn");
  if(cancel)cancel.hidden=!pendingChallenge;
}
function acceptChallenge(ch){
  if(mode!=="menu")return false;
  pendingChallenge=ch;
  importedChallenge=null;
  settings.gameMode=ch.mode;
  settings.difficulty=ch.difficulty;
  if(ch.mode==="story"&&ch.chapter<=settings.story.unlocked)
    settings.story.selected=ch.chapter;
  saveSettings();
  syncModeUI();
  syncChallengeUI();
  challengeStatus("Desafio aceito! Modo e dificuldade já "+
    "ajustados — aperte ENTRAR NA ARENA. Meta: "+
    fmt(ch.target.score)+" pontos.","ok");
  AudioSys.init();AudioSys.swap();
  return true;
}
function cancelPendingChallenge(reason){
  if(!pendingChallenge)return false;
  pendingChallenge=null;
  syncChallengeUI();
  if(reason)challengeStatus(reason,"");
  return true;
}
function readChallengeFromMenu(){
  var input=$("challengeCodeInput");
  var parsed=parseChallengeCode(input?input.value:"");
  var summary=$("challengeSummary");
  var acceptBtn=$("challengeAcceptBtn");
  if(!parsed.ok){
    importedChallenge=null;
    if(summary)summary.textContent="";
    if(acceptBtn)acceptBtn.hidden=true;
    challengeStatus(parsed.error,"err");
    return parsed;
  }
  importedChallenge=parsed.challenge;
  if(summary)
    summary.textContent=challengeSummaryText(importedChallenge);
  if(acceptBtn)acceptBtn.hidden=false;
  challengeStatus("Código válido. Confira a meta e aceite "+
    "pra travar a próxima partida neste desafio.","ok");
  return parsed;
}
function copyChallengeCode(textareaId){
  var el=$(textareaId);
  if(!el||!el.value)return false;
  var done=function(){
    challengeStatus("Código copiado — manda pra quem for "+
      "tentar bater tua meta.","ok");
    var over=$("overChallengeStatus");
    if(over)over.textContent="Código copiado!";
  };
  el.focus();el.select();
  if(navigator.clipboard&&navigator.clipboard.writeText){
    navigator.clipboard.writeText(el.value).then(done,
      function(){try{document.execCommand("copy");done();}
        catch(e){challengeStatus(
          "Não consegui copiar — selecione o código e copie "+
          "na mão.","err");}});
  }else{
    try{document.execCommand("copy");done();}
    catch(e){challengeStatus(
      "Não consegui copiar — selecione o código e copie "+
      "na mão.","err");}
  }
  return true;
}
function updateChallengeHud(){
  var el=$("challengeLine");
  if(!el)return;
  if(!runChallenge||mode!=="playing"){
    if(el.textContent)el.textContent="";
    return;
  }
  var target=runChallenge.target.score;
  var text="🎯 META "+fmt(target)+
    (score>=target?" ✓ BATIDA!":
      " · faltam "+fmt(target-score))+
    (runChallenge.name?" · "+runChallenge.name:"");
  if(el.textContent!==text)el.textContent=text;
}
/* fantasma: técnico translúcido refazendo as amostras no mapa
   de verdade, câmera atrás dele. Só menu/game over; sair
   restaura a tela de onde veio e os atores do menu. */
var ghostMesh=null;
function ensureGhostMesh(){
  if(ghostMesh)return ghostMesh;
  var g=new THREE.Group();
  var bodyMat=new THREE.MeshBasicMaterial({color:0x22d3ee,
    transparent:true,opacity:0.4,depthWrite:false});
  var accentMat=new THREE.MeshBasicMaterial({color:0xf0abfc,
    transparent:true,opacity:0.65,depthWrite:false});
  var body=new THREE.Mesh(
    new THREE.CylinderGeometry(0.34,0.42,1.05,14),bodyMat);
  body.position.y=0.95;g.add(body);
  var head=new THREE.Mesh(
    new THREE.SphereGeometry(0.27,16,12),bodyMat);
  head.position.y=1.72;g.add(head);
  var visor=new THREE.Mesh(
    new THREE.BoxGeometry(0.4,0.11,0.1),accentMat);
  visor.position.set(0,1.74,-0.24);g.add(visor);
  var tool=new THREE.Mesh(
    new THREE.BoxGeometry(0.09,0.09,0.62),accentMat);
  tool.position.set(0.34,1.18,-0.34);g.add(tool);
  var ring=new THREE.Mesh(
    new THREE.RingGeometry(0.5,0.66,28),
    new THREE.MeshBasicMaterial({color:0x22d3ee,
      transparent:true,opacity:0.55,side:THREE.DoubleSide,
      depthWrite:false}));
  ring.rotation.x=-Math.PI/2;ring.position.y=0.04;g.add(ring);
  g.visible=false;
  scene.add(g);
  ghostMesh=g;
  return g;
}
function startGhostReplay(){
  if((mode!=="menu"&&mode!=="over")||ghostReplay)return false;
  if(!lastReplay||lastReplay.samples.length<3){
    challengeStatus("Ainda não há replay: jogue uma partida "+
      "primeiro.","err");
    return false;
  }
  var duration=lastReplay.samples[
    lastReplay.samples.length-1][0];
  ghostReplay={t:0,duration:Math.max(0.1,duration),playing:true,
    speed:1,from:mode,eventIdx:-1};
  clearEntities();
  ensureGhostMesh().visible=true;
  showOverlay(null);
  document.body.classList.remove("overlayOpen");
  $("replayBar").hidden=false;
  $("replayTitle").textContent="👻 REPLAY · "+
    challengeModeName(lastReplay.meta.mode)+" · "+
    difficultyDef(lastReplay.meta.difficulty).name+" · "+
    fmt(lastReplay.result.score)+" pts";
  /* comparação com a execução anterior (v1.4.1) */
  var compareEl=$("replayCompare");
  if(compareEl)compareEl.textContent=replayComparisonText();
  syncReplayBar(true);
  updateGhostReplay(0);
  return true;
}
function stopGhostReplay(){
  if(!ghostReplay)return false;
  var from=ghostReplay.from;
  ghostReplay=null;
  if(ghostMesh)ghostMesh.visible=false;
  $("replayBar").hidden=true;
  currentMap=0;mission=null;mapOverride=null;
  resetWeather();
  applyMapVisibility();
  makeMenuActors();
  document.body.classList.add("overlayOpen");
  showOverlay(from==="over"?"overOv":"menuOv");
  return true;
}
function syncReplayBar(force){
  if(!ghostReplay)return;
  var playBtn=$("replayPlayBtn");
  if(playBtn)playBtn.textContent=ghostReplay.playing?"❚❚":"▶";
  var speedBtn=$("replaySpeedBtn");
  if(speedBtn)speedBtn.textContent=ghostReplay.speed+"x";
  var seek=$("replaySeek");
  if(seek&&(force||document.activeElement!==seek))
    seek.value=String(Math.round(
      ghostReplay.t/ghostReplay.duration*1000));
  var time=$("replayTime");
  if(time)time.textContent=fmtTime(ghostReplay.t)+" / "+
    fmtTime(ghostReplay.duration);
}
function updateGhostReplay(dt){
  if(!ghostReplay||!lastReplay)return;
  if(ghostReplay.playing){
    ghostReplay.t=Math.min(ghostReplay.duration,
      ghostReplay.t+dt*ghostReplay.speed);
    if(ghostReplay.t>=ghostReplay.duration)
      ghostReplay.playing=false;
  }
  var s=replaySampleAt(lastReplay.samples,ghostReplay.t);
  if(!s)return;
  if(s.map!==currentMap){
    currentMap=s.map;
    applyMapVisibility();
  }
  var g=ensureGhostMesh();
  g.position.set(s.x,s.y,s.z);
  g.rotation.y=s.yaw;
  var fx=-Math.sin(s.yaw),fz=-Math.cos(s.yaw);
  camera.position.set(s.x-fx*6.4,s.y+3.4,s.z-fz*6.4);
  camera.lookAt(s.x+fx*3.2,s.y+1.35,s.z+fz*3.2);
  if(camera.fov!==66){camera.fov=66;camera.updateProjectionMatrix();}
  var caption="",idx=-1;
  for(var i=0;i<lastReplay.events.length;i++){
    if(lastReplay.events[i][0]<=ghostReplay.t){
      idx=i;caption=lastReplay.events[i][2];
    }else break;
  }
  if(idx!==ghostReplay.eventIdx){
    ghostReplay.eventIdx=idx;
    $("replayCaption").textContent=caption;
  }
  $("replayStats").textContent="❤ "+s.hp+" · "+
    fmt(s.score)+" pts · "+s.kills+" abates · "+
    MAP_NAMES[s.map];
  syncReplayBar(false);
}
$("challengeReadBtn").addEventListener("click",function(){
  this.blur();readChallengeFromMenu();
});
$("challengeAcceptBtn").addEventListener("click",function(){
  this.blur();
  if(importedChallenge)acceptChallenge(importedChallenge);
});
$("challengeCancelBtn").addEventListener("click",function(){
  this.blur();
  cancelPendingChallenge("Desafio cancelado — a próxima "+
    "partida volta ao modo/dificuldade dos seletores.");
});
$("challengeCopyBtn").addEventListener("click",function(){
  this.blur();copyChallengeCode("challengeMyCode");
});
$("challengeGhostBtn").addEventListener("click",function(){
  this.blur();startGhostReplay();
});
$("overCopyBtn").addEventListener("click",function(){
  this.blur();copyChallengeCode("overCode");
});
$("overGhostBtn").addEventListener("click",function(){
  this.blur();startGhostReplay();
});
$("replayPlayBtn").addEventListener("click",function(){
  this.blur();
  if(!ghostReplay)return;
  if(!ghostReplay.playing&&
     ghostReplay.t>=ghostReplay.duration)ghostReplay.t=0;
  ghostReplay.playing=!ghostReplay.playing;
  syncReplayBar(true);
});
$("replaySpeedBtn").addEventListener("click",function(){
  this.blur();
  if(!ghostReplay)return;
  ghostReplay.speed=ghostReplay.speed>=4?1:ghostReplay.speed*2;
  syncReplayBar(true);
});
$("replaySeek").addEventListener("input",function(){
  if(!ghostReplay)return;
  ghostReplay.t=+this.value/1000*ghostReplay.duration;
  ghostReplay.eventIdx=-1;
  updateGhostReplay(0);
});
$("replayCloseBtn").addEventListener("click",function(){
  this.blur();stopGhostReplay();
});
document.addEventListener("keydown",function(ev){
  if(ev.key==="Escape"&&ghostReplay)stopGhostReplay();
});
syncChallengeUI();
function syncSoundButtons(){
  var label=AudioSys.muted?"🔇 Som desligado":"🔊 Som ligado";
  $("soundBtnMenu").textContent=label;
  $("soundBtnPause").textContent=label;
}
function toggleSound(){
  AudioSys.init();
  AudioSys.setMuted(!AudioSys.muted);
  settings.muted=AudioSys.muted;saveSettings();
  syncSoundButtons();
}
var fullscreenMsgUntil=0;
function fullscreenMsg(text){
  fullscreenMsgUntil=Date.now()+1800;
  document.querySelectorAll('[data-action="fullscreen"]').forEach(function(btn){
    btn.textContent=text;});
  setTimeout(updateSettingsUI,1850);
}
function applyCrosshair(){
  /* preset daltônico sobrepõe a cor exibida sem apagar a cor
     configurada (settings.chColor fica guardado pra volta) */
  var c=crosshairColorFor(settings.chColor,settings.colorblind);
  var root=document.documentElement.style;
  root.setProperty("--ch-color",c.main);
  root.setProperty("--ch-glow",c.glow);
  root.setProperty("--ch-len",settings.chSize+"px");
  root.setProperty("--ch-gap",settings.chGap+"px");
}
/* Aplica o modo de cores inteiro (v1.2.4, item 34): classe no
   body (barras do jogador/chefão, hitmarker, vinhetas via CSS),
   mira/prévia, barras e marcadores de todos os inimigos do pool
   (vivos, morrendo e atores do menu), anéis/brilhos de todos os
   pickups do pool, radar redesenhado e texto da missão. É o
   único caminho ao alternar — menu e pausa leem o mesmo
   settings.colorblind, então nunca discordam. */
function applyAccessibilityPalette(){
  document.body.classList.toggle("colorblind",!!settings.colorblind);
  applyCrosshair();
  for(var type in enemyPools)
    enemyPools[type].forEach(applyEnemyAccessibility);
  ["pamonha","coffee","piece"].forEach(function(t){
    pickupPools[t].forEach(applyPickupAccessibility);
  });
  drawRadar(0);
  updateHUD();
}
/* settings.diag é a única fonte de verdade do diagnóstico: os dois
   botões (menu e pausa) e o overlay só refletem esse valor. Chamado
   ao alternar em qualquer botão e ao abrir menu/pausa, entrar na
   arena ou continuar — nenhuma dessas transições altera o valor. */
function syncDiagUI(){
  var on=!!settings.diag;
  document.querySelectorAll('[data-setting-toggle="diag"]').forEach(function(btn){
    btn.classList.toggle("on",on);
    btn.textContent="Diagnóstico: "+(on?"ligado":"desligado");
  });
  /* o overlay é do HUD de combate: só aparece jogando, nunca
     vazando atrás do painel de pausa/menu (v1.1.8) — o botão
     acima continua refletindo a configuração, sem mudar de valor */
  $("diagOv").classList.toggle("on",on&&mode==="playing");
}
/* Item 54, fatia 1 (v1.5.0): apresentação + mod JSON.
   Apresentação mexe só em classe do body (CSS esconde HUD/
   toque e mostra letterbox jogando); não pausa, não solta
   Pointer Lock e não toca na cena. Mod fica em memória,
   fora do save, e só troca pelo menu — a partida em curso
   usa runMod congelado no startGame. */
function syncPresentationUI(){
  document.body.classList.toggle("presentationMode",
    !!presentationMode);
  document.querySelectorAll('[data-action="presentation"]')
    .forEach(function(btn){
      btn.classList.toggle("on",!!presentationMode);
      btn.textContent="◉ Apresentação: "+
        (presentationMode?"ligada":"desligada");
      btn.setAttribute("aria-pressed",
        presentationMode?"true":"false");
    });
  var exit=$("presentationExit");
  if(exit)exit.setAttribute("aria-hidden",
    presentationMode&&mode==="playing"?"false":"true");
  return presentationMode;
}
function setPresentationMode(on){
  presentationMode=!!on;
  syncPresentationUI();
  return presentationMode;
}
function togglePresentationMode(){
  return setPresentationMode(!presentationMode);
}
function modStatus(msg,kind){
  var el=$("modStatus");
  if(!el)return;
  el.textContent=msg||"";
  el.className="backupStatus"+(kind?" "+kind:"");
}
function syncModUI(){
  var active=sessionModActive();
  var summary=$("modSummary");
  if(summary)summary.textContent=active
    ?"🧩 MOD JSON DA SESSÃO · "+sessionMod.name.toUpperCase()
    :"🧩 MOD JSON DA SESSÃO · NENHUM ATIVO";
  var line=$("modActiveLine");
  if(line){
    line.hidden=!active;
    line.textContent=active
      ?"Ativo na próxima partida: "+
        modConfigSummary(sessionMod)+
        ". Partida de laboratório: sem recorde, ranking, "+
        "história, conquistas ou código BH2."
      :"";
  }
  var remove=$("modRemoveBtn");
  if(remove)remove.disabled=!active;
  return active;
}
function applySessionModFromText(text){
  if(mode!=="menu"){
    modStatus("Mod só troca pelo menu; a partida em curso "+
      "mantém o mod congelado dela.","err");
    return {ok:false};
  }
  var parsed=parseModConfig(text);
  if(!parsed.ok){
    modStatus(parsed.error,"err");
    AudioSys.init();AudioSys.shopDeny();
    return parsed;
  }
  sessionMod=cloneModConfig(parsed.config);
  syncModUI();
  var warn=parsed.warnings&&parsed.warnings.length
    ?" Avisos: "+parsed.warnings.join("; ")+".":"";
  modStatus(sessionModActive()
    ?"Mod aplicado nesta sessão: "+
      modConfigSummary(sessionMod)+
      ". Vale da próxima partida e some ao fechar a aba."+warn
    :"JSON válido, mas todos os multiplicadores estão em "+
      "1x: nenhum mod ativo."+warn,"ok");
  AudioSys.init();AudioSys.swap();
  return parsed;
}
function removeSessionMod(){
  if(mode!=="menu")return false;
  sessionMod=defaultModConfig();
  syncModUI();
  modStatus("Mod removido. A próxima partida volta aos "+
    "números de sempre e volta a valer recorde.","ok");
  AudioSys.init();AudioSys.swap();
  return true;
}
/* Item 54, fatia 3 (v1.5.2): coop local de sessão. Só
   troca pelo menu, igual ao mod: a partida em curso usa o
   runCoop congelado no startGame. Nada vai pro save. */
function coopStatus(msg,kind){
  var el=$("coopStatus");
  if(!el)return;
  el.textContent=msg||"";
  el.className="backupStatus"+(kind?" "+kind:"");
}
function syncCoopUI(){
  var summary=$("coopSummary");
  if(summary)summary.textContent=sessionCoop
    ?"👥 COOP LOCAL · LIGADO NESTA SESSÃO"
    :"👥 COOP LOCAL · DESLIGADO";
  var btn=$("coopToggleBtn");
  if(btn){
    btn.classList.toggle("on",!!sessionCoop);
    btn.setAttribute("aria-pressed",
      sessionCoop?"true":"false");
    btn.textContent=sessionCoop
      ?"👥 Desligar coop":"👥 Ligar coop nesta sessão";
  }
  return sessionCoop;
}
function setSessionCoop(on){
  if(mode!=="menu"){
    coopStatus("Coop só troca pelo menu; a partida em "+
      "curso mantém o coop congelado dela.","err");
    return false;
  }
  sessionCoop=!!on;
  syncCoopUI();
  coopStatus(sessionCoop
    ?"Coop ligado: o P2 entra na próxima partida (setas + "+
      ". atira + / dash + Enter pula, ou o segundo "+
      "controle). Some ao fechar a aba e não toca recorde."
    :"Coop desligado. A próxima partida volta ao solo "+
      "valendo recorde.","ok");
  AudioSys.init();AudioSys.swap();
  return sessionCoop;
}
/* Item 54, fatia 2 (v1.5.1): status do procedural/worker
   na caixa do menu. Só leitura: layout e pré-cálculo são
   automáticos pela seed, sem botão pra quebrar. */
function syncProceduralUI(){
  var el=$("proceduralStatus");
  if(!el)return false;
  /* o rótulo lê o layout EFETIVAMENTE aplicado no mapa
     (menu/game over restauram o original mesmo com a seed
     da partida anterior ainda na memória) */
  var seed=layoutAppliedSeeds[currentMap];
  el.textContent=
    (seed===null
      ?"Layout atual: ORIGINAL (menu/tutorial). "
      :"Layout aplicado: "+
        layoutVariantCode(seed,currentMap)+" · ")+
    (computeStats.disabled
      ?"Worker desligado nesta sessão ("+
        computeStats.reason+"): plano de onda e layout "+
        "são calculados na hora, com o mesmo resultado."
      :"Worker de pré-cálculo: "+computeStats.done+"/"+
        computeStats.sent+" jobs prontos"+
        (computeStats.lastMs
          ?" · último em "+computeStats.lastMs+" ms":"")+
        " · fallback síncrono "+computeStats.fallback+"x.");
  return true;
}
function updateSettingsUI(){
  document.querySelectorAll("[data-setting]").forEach(function(inp){
    var key=inp.getAttribute("data-setting");
    if(key==="sens")inp.value=Math.round(settings.sens*100);
    else if(key==="adsSens")inp.value=Math.round(settings.adsSens*100);
    else if(key==="padSens")inp.value=Math.round(settings.padSens*100);
    else if(key==="audioVolume")
      inp.value=Math.round(settings.audioVolume*100);
    else if(key==="musicVolume")
      inp.value=Math.round(settings.musicVolume*100);
    else if(key==="fov")inp.value=settings.fov;
    else if(key==="chSize")inp.value=settings.chSize;
    else if(key==="chGap")inp.value=settings.chGap;
    else if(key==="touchScale")
      inp.value=Math.round(settings.touchLayout.scale*100);
    else if(key==="touchOpacity")
      inp.value=Math.round(settings.touchLayout.opacity*100);
    else if(key==="weaponSens")inp.value=Math.round(
      weaponSensFactor(settings.weaponSens,sensEditKind)*100);
  });
  document.querySelectorAll("[data-setting-val]").forEach(function(el){
    var key=el.getAttribute("data-setting-val");
    if(key==="sens")el.textContent=settings.sens.toFixed(2).replace(/0$/,"")+"x";
    else if(key==="adsSens")el.textContent=settings.adsSens.toFixed(2)+"x";
    else if(key==="padSens")el.textContent=settings.padSens.toFixed(2)+"x";
    else if(key==="audioVolume")el.textContent=
      Math.round(settings.audioVolume*100)+"%";
    else if(key==="musicVolume")el.textContent=
      Math.round(settings.musicVolume*100)+"%";
    else if(key==="fov")el.textContent=settings.fov+"°";
    else if(key==="chSize")el.textContent=settings.chSize+"px";
    else if(key==="chGap")el.textContent=settings.chGap+"px";
    else if(key==="touchScale")el.textContent=
      Math.round(settings.touchLayout.scale*100)+"%";
    else if(key==="touchOpacity")el.textContent=
      Math.round(settings.touchLayout.opacity*100)+"%";
    else if(key==="weaponSens")el.textContent=
      weaponSensFactor(settings.weaponSens,sensEditKind)
        .toFixed(2)+"x";
  });
  document.querySelectorAll("[data-setting-color]").forEach(function(b){
    b.classList.toggle("active",
      b.getAttribute("data-setting-color")===settings.chColor);
  });
  applyAccessibilityPalette();
  document.querySelectorAll("[data-setting-seg]").forEach(function(seg){
    var key=seg.getAttribute("data-setting-seg");
    seg.querySelectorAll("button").forEach(function(b){
      b.classList.toggle("active",+b.getAttribute("data-val")===settings[key]);
    });
  });
  document.querySelectorAll("[data-setting-toggle]").forEach(function(btn){
    var key=btn.getAttribute("data-setting-toggle");
    var on=!!settings[key];
    btn.classList.toggle("on",on);
    var labels={
      diag:["Diagnóstico: ","ligado","desligado"],
      bloom:["Bloom: ","ligado","desligado"],
      aimAssist:["Mira assistida: ","ligada","desligada"],
      chHideAds:["Esconder no ADS: ","ligada","desligada"],
      colorblind:["Modo daltônico: ","ligado","desligado"],
      vibrate:["Vibração: ","ligada","desligada"]};
    var label=labels[key]||labels.vibrate;
    btn.textContent=label[0]+(on?label[1]:label[2]);
  });
  syncDiagUI();
  syncPresentationUI();
  syncModUI();
  syncCoopUI();
  syncProceduralUI();
  syncTutorialButtons();
  /* controles personalizáveis (v1.3.0): ajuda/HUD, grade de
     teclas, layout dos botões e arma da sensibilidade */
  syncKeyLabels();
  renderKeyBindings();
  applyTouchLayout();
  document.querySelectorAll("[data-weapon-sens]").forEach(
    function(b){
      b.classList.toggle("active",
        b.getAttribute("data-weapon-sens")===sensEditKind);
    });
  if(Date.now()>=fullscreenMsgUntil)
  document.querySelectorAll('[data-action="fullscreen"]').forEach(function(btn){
    btn.textContent=document.fullscreenElement?"⛶ Sair da tela cheia":"⛶ Tela cheia";
    btn.classList.toggle("on",!!document.fullscreenElement);
  });
}
function toggleFullscreen(){
  try{
    if(document.fullscreenElement){
      var p=document.exitFullscreen&&document.exitFullscreen();
      if(p&&p.catch)p.catch(function(){});
    }else{
      var el=document.documentElement;
      var req=el.requestFullscreen||el.webkitRequestFullscreen;
      if(req){
        var p2=req.call(el);
        if(p2&&p2.catch)p2.catch(function(){
          fullscreenMsg("⛶ Não permitido aqui");
        });
      }else fullscreenMsg("⛶ Não suportado aqui");
    }
  }catch(e){fullscreenMsg("⛶ Não permitido aqui");}
  setTimeout(updateSettingsUI,350);
}
document.addEventListener("fullscreenchange",function(){
  updateSettingsUI();setTimeout(onResize,80);
});
document.querySelectorAll("[data-setting]").forEach(function(inp){
  inp.addEventListener("input",function(){
    var key=inp.getAttribute("data-setting");
    if(key==="sens")settings.sens=clamp(+inp.value/100,0.4,2.2);
    else if(key==="adsSens")settings.adsSens=sanitizeAdsSens(+inp.value/100);
    else if(key==="padSens")settings.padSens=sanitizePadSens(+inp.value/100);
    else if(key==="audioVolume"||key==="musicVolume"){
      settings[key]=sanitizeVolume(+inp.value/100,1);
      AudioSys.init();
      AudioSys.setVolumes(settings.audioVolume,
        settings.musicVolume);
    }
    else if(key==="chSize")settings.chSize=clamp(Math.round(+inp.value),
      CONFIG.crosshair.sizeMin,CONFIG.crosshair.sizeMax);
    else if(key==="chGap")settings.chGap=clamp(Math.round(+inp.value),
      CONFIG.crosshair.gapMin,CONFIG.crosshair.gapMax);
    else if(key==="touchScale"){
      settings.touchLayout.scale=clamp(+inp.value/100,
        CONFIG.touch.scaleMin,CONFIG.touch.scaleMax);
      applyTouchLayout();
    }
    else if(key==="touchOpacity"){
      settings.touchLayout.opacity=clamp(+inp.value/100,
        CONFIG.touch.opacityMin,CONFIG.touch.opacityMax);
      applyTouchLayout();
    }
    else if(key==="weaponSens"){
      settings.weaponSens[sensEditKind]=
        sanitizeWeaponSensValue(+inp.value/100);
    }
    else if(key==="fov"){
      settings.fov=clamp(+inp.value,62,102);
      if(mode==="playing"||mode==="paused"||mode==="shop"){
        camera.fov=settings.fov;camera.updateProjectionMatrix();
      }
    }
    saveSettings();updateSettingsUI();
  });
});
document.querySelectorAll("[data-setting-color]").forEach(function(b){
  b.addEventListener("click",function(){
    settings.chColor=b.getAttribute("data-setting-color");
    saveSettings();updateSettingsUI();
    AudioSys.init();if(mode!=="paused")AudioSys.swap();
  });
});
document.querySelectorAll("[data-setting-seg] button").forEach(function(b){
  b.addEventListener("click",function(){
    var seg=b.parentNode;
    var key=seg.getAttribute("data-setting-seg");
    settings[key]=+b.getAttribute("data-val");
    saveSettings();updateSettingsUI();
    AudioSys.init();if(mode!=="paused")AudioSys.swap();
  });
});
document.querySelectorAll("[data-setting-toggle]").forEach(function(btn){
  btn.addEventListener("click",function(){
    var key=btn.getAttribute("data-setting-toggle");
    if(key==="diag"||key==="colorblind"){
      /* click fantasma do botão focado (Enter/Espaço já em jogo)
         não pode desfazer a configuração */
      if(mode!=="menu"&&mode!=="paused")return;
      btn.blur();
    }
    settings[key]=!settings[key];
    saveSettings();updateSettingsUI();
    if(key==="bloom")applyQuality(); /* pós liga/desliga na hora */
    AudioSys.init();if(mode!=="paused")AudioSys.swap();
    if(key==="vibrate"&&settings.vibrate)vibrate(30,true);
  });
});
document.querySelectorAll('[data-action="fullscreen"]').forEach(function(btn){
  btn.addEventListener("click",toggleFullscreen);
});
document.querySelectorAll('[data-action="presentation"]')
  .forEach(function(btn){
    btn.addEventListener("click",function(){
      togglePresentationMode();btn.blur();
      AudioSys.init();if(mode!=="paused")AudioSys.swap();
    });
  });
$("presentationExit").addEventListener("click",function(){
  setPresentationMode(false);this.blur();
});
$("modTemplateBtn").addEventListener("click",function(){
  var input=$("modJsonInput");
  if(input){input.value=modTemplateText();input.focus();}
  modStatus("Modelo preenchido. Ajusta os multiplicadores "+
    "e aperta Aplicar nesta sessão.","");
  this.blur();
});
$("modApplyBtn").addEventListener("click",function(){
  var input=$("modJsonInput");
  applySessionModFromText(input?input.value:"");
  this.blur();
});
$("modRemoveBtn").addEventListener("click",function(){
  removeSessionMod();this.blur();
});
$("coopToggleBtn").addEventListener("click",function(){
  setSessionCoop(!sessionCoop);this.blur();
});
$("soundBtnMenu").addEventListener("click",toggleSound);
$("soundBtnPause").addEventListener("click",toggleSound);
document.querySelectorAll("#qualitySeg button,#qualitySegP button").forEach(function(b){
  b.addEventListener("click",function(){
    qualitySetting=b.getAttribute("data-q");
    settings.quality=qualitySetting;saveSettings();
    autoLevel=null;resetAdaptiveQuality();
    applyQuality();
    AudioSys.init();if(mode!=="paused")AudioSys.swap();
  });
});
$("rotateContinueBtn").addEventListener("click",dismissRotateHint);
/* PWA instalável opcional (v1.3.3, item 52; diagnóstico na
   v1.3.6): só hospedado em http(s) e fora de iframe o jogo
   liga o manifest e registra o service worker gerados pelo
   build.js ao lado do HTML. No arquivo solto (file://) e
   embutido, nada é buscado: zero rede e o botão de instalar
   nem aparece. Se os arquivos do PWA não estiverem
   hospedados, o jogo segue normal — mas a falha não é mais
   silenciosa em desenvolvimento: fica em pwaDiagnostics
   (gancho ?test) e, em modo de teste, vai pro console. O
   service worker avisa falha de precache por postMessage
   pelo mesmo caminho. */
var pwaInstallPrompt=null,pwaActive=false;
var pwaDiagnostics={active:false,registered:false,scope:"",
  controller:false,controllerChanges:0,updateFound:0,
  installPrompt:false,installed:false,errors:[],
  precacheFailures:[]};
function pwaRecordDiagnostic(rec){
  var list=rec.event==="precache-failure"
    ?pwaDiagnostics.precacheFailures:pwaDiagnostics.errors;
  list.push(rec);
  if(list.length>24)list.splice(0,list.length-24);
  if(bhTestMode&&window.console&&console.warn)
    console.warn("[BUG HUNTER PWA] "+rec.event+
      (rec.url?" "+rec.url:"")+
      (rec.error?": "+rec.error:""));
  return rec;
}
function initPwa(){
  var isTop=true;
  try{isTop=window.self===window.top;}catch(e){isTop=false;}
  if(!pwaShouldActivate(window.location.protocol,isTop))return;
  pwaActive=true;pwaDiagnostics.active=true;
  var link=document.createElement("link");
  link.rel="manifest";link.href=CONFIG.pwa.manifest;
  document.head.appendChild(link);
  if("serviceWorker" in navigator){
    pwaDiagnostics.controller=
      !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener(
      "controllerchange",function(){
        pwaDiagnostics.controller=true;
        pwaDiagnostics.controllerChanges++;
      });
    navigator.serviceWorker.addEventListener("message",
      function(ev){
        var d=ev&&ev.data;
        if(!d||d.type!=="bug-hunter-pwa")return;
        pwaRecordDiagnostic(pwaDiagnosticRecord(
          d.event,d.url,d.error));
      });
    try{
      navigator.serviceWorker.register(CONFIG.pwa.serviceWorker)
        .then(function(reg){
          pwaDiagnostics.registered=true;
          pwaDiagnostics.scope=reg.scope||"";
          reg.addEventListener("updatefound",function(){
            pwaDiagnostics.updateFound++;
          });
        })
        .catch(function(err){
          pwaRecordDiagnostic(pwaDiagnosticRecord(
            "register-failure",CONFIG.pwa.serviceWorker,err));
        });
    }catch(e){
      pwaRecordDiagnostic(pwaDiagnosticRecord(
        "register-failure",CONFIG.pwa.serviceWorker,e));
    }
  }
  window.addEventListener("beforeinstallprompt",function(ev){
    ev.preventDefault();
    pwaInstallPrompt=ev;
    pwaDiagnostics.installPrompt=true;
    var btn=$("installBtn");if(btn)btn.hidden=false;
  });
  window.addEventListener("appinstalled",function(){
    pwaInstallPrompt=null;
    pwaDiagnostics.installed=true;
    var btn=$("installBtn");if(btn)btn.hidden=true;
  });
  var installBtn=$("installBtn");
  if(installBtn)installBtn.addEventListener("click",function(){
    if(!pwaInstallPrompt)return;
    var installEvent=pwaInstallPrompt;
    pwaInstallPrompt=null;installBtn.hidden=true;
    try{
      /* metodo do evento beforeinstallprompt (nao e o dialogo
         do navegador); colchetes pra nao confundir leitores */
      installEvent["prompt"]();
      if(installEvent.userChoice)
        installEvent.userChoice.catch(function(){});
    }catch(e){}
  });
}
$("playBtn").addEventListener("click",function(){startGame(false);});
$("tutorialBtn").addEventListener("click",function(){
  this.blur();startTutorialRun();});
$("tutorialSkipBtn").addEventListener("click",function(){
  this.blur();skipTutorial();});
$("resumeBtn").addEventListener("click",resumeGame);
$("restartBtnP").addEventListener("click",function(){
  if(tutorialRun)startTutorialRun();
  else startGame(true);});
$("pauseTutorialSkipBtn").addEventListener("click",function(){
  this.blur();
  if(tutorialRun)skipTutorial();
  else if(skipTutorial())resumeGame();});
$("againBtn").addEventListener("click",function(){startGame(true);});
$("menuBtnP").addEventListener("click",toMenu);
$("menuBtnO").addEventListener("click",toMenu);
$("shopContinueBtn").addEventListener("click",closeShop);
$("shopElevatorBtn").addEventListener("click",function(){useElevator();});
$("storyPrimaryBtn").addEventListener("click",function(){
  this.blur();storyPrimaryAction();});
$("storySecondaryBtn").addEventListener("click",function(){
  this.blur();storySecondaryAction();});
$("storyResetBtn").addEventListener("click",function(){
  if(mode!=="menu")return;
  this.blur();
  if(!storyResetArmed){
    storyResetArmed=true;
    renderStoryMenu();
    clearTimeout(storyResetTimer);
    storyResetTimer=setTimeout(function(){
      storyResetArmed=false;renderStoryMenu();},4000);
    return;
  }
  clearTimeout(storyResetTimer);
  storyResetArmed=false;
  var keep=sanitizeStoryProgress(settings.story);
  settings.story={unlocked:1,selected:1,completed:false,
    completions:keep.completions,
    bestByDifficulty:keep.bestByDifficulty};
  saveSettings();
  syncModeUI();
  AudioSys.init();AudioSys.swap();
});


/* ----- Controles personalizáveis (v1.3.0, item 46) ----- */
var sensEditKind="rifle";
function syncKeyLabels(){
  document.querySelectorAll("[data-key-label]").forEach(function(el){
    var a=el.getAttribute("data-key-label");
    if(settings.keyBindings[a])
      el.textContent=keyLabel(settings.keyBindings[a]);
  });
}
function keyBindStatus(text){
  document.querySelectorAll(".keyBindStatus").forEach(function(el){
    el.textContent=text||"";
  });
}
function renderKeyBindings(){
  document.querySelectorAll(".keyBindGrid").forEach(function(grid){
    grid.innerHTML="";
    CONFIG.controls.order.forEach(function(action){
      var btn=document.createElement("button");
      btn.type="button";
      btn.className="toggleBtn keyBindBtn"+
        (keyCaptureAction===action?" capturing":"");
      btn.setAttribute("data-key-action",action);
      var lbl=document.createElement("span");
      lbl.textContent=CONFIG.controls.labels[action];
      var kbd=document.createElement("kbd");
      kbd.textContent=keyCaptureAction===action
        ?"aperte uma tecla…"
        :keyLabel(settings.keyBindings[action]);
      btn.appendChild(lbl);btn.appendChild(kbd);
      btn.addEventListener("click",function(){
        keyCaptureAction=action;
        keyBindStatus("Aperte a nova tecla pra "+
          CONFIG.controls.labels[action]+" (Esc cancela).");
        renderKeyBindings();
        btn.blur();
      });
      grid.appendChild(btn);
    });
  });
}
function finishKeyCapture(key){
  var action=keyCaptureAction;
  keyCaptureAction=null;
  if(!action)return;
  if(key==="escape"){
    keyBindStatus("Captura cancelada — tecla mantida.");
    renderKeyBindings();
    return;
  }
  var res=rebindKey(settings.keyBindings,action,key);
  if(!res.ok){
    keyBindStatus("Tecla "+keyLabel(key)+" é fixa do jogo "+
      "(setas, E, Esc, Enter e 1–6 não podem ser capturadas).");
    renderKeyBindings();
    return;
  }
  settings.keyBindings=res.bindings;
  keys={}; /* nada fica "segurado" com a tecla antiga */
  saveSettings();
  keyBindStatus(CONFIG.controls.labels[action]+" agora é "+
    keyLabel(key)+(res.swapped
      ?" — trocou com "+CONFIG.controls.labels[res.swapped]+"."
      :"."));
  updateSettingsUI();
  AudioSys.init();if(mode!=="paused")AudioSys.swap();
}
document.querySelectorAll('[data-action="keysReset"]').forEach(
  function(btn){
    btn.addEventListener("click",function(){
      settings.keyBindings=defaultKeyBindings();
      keyCaptureAction=null;keys={};
      saveSettings();
      keyBindStatus("Teclas restauradas pro padrão.");
      updateSettingsUI();btn.blur();
    });
  });
document.querySelectorAll("[data-weapon-sens]").forEach(function(b){
  b.addEventListener("click",function(){
    sensEditKind=b.getAttribute("data-weapon-sens");
    updateSettingsUI();b.blur();
  });
});
/* layout dos botões do celular: tamanho/opacidade por variável
   CSS e posição arrastada em % da tela (inline vence as media
   queries de retrato/paisagem; sem posição salva, o CSS manda) */
function applyTouchLayout(){
  var layout=settings.touchLayout;
  var ui=$("touchUI");
  ui.style.setProperty("--touch-scale",layout.scale);
  ui.style.setProperty("--touch-opacity",layout.opacity);
  CONFIG.touch.buttonIds.forEach(function(id){
    var el=$(id);if(!el)return;
    var pos=layout.positions[id];
    if(pos){
      el.style.left=pos.x+"%";el.style.top=pos.y+"%";
      el.style.right="auto";el.style.bottom="auto";
      el.style.marginLeft="0";
    }else{
      el.style.left="";el.style.top="";
      el.style.right="";el.style.bottom="";
      el.style.marginLeft="";
    }
  });
}
var touchEditMode=false;
function setTouchEditMode(on){
  touchEditMode=!!on;
  document.body.classList.toggle("touchEdit",touchEditMode);
  if(touchEditMode)applyTouchLayout();
}
document.querySelectorAll('[data-action="touchEdit"]').forEach(
  function(btn){
    btn.addEventListener("click",function(){
      setTouchEditMode(true);btn.blur();
    });
  });
document.querySelectorAll('[data-action="touchReset"]').forEach(
  function(btn){
    btn.addEventListener("click",function(){
      settings.touchLayout=sanitizeTouchLayout(null);
      saveSettings();updateSettingsUI();btn.blur();
    });
  });
$("touchEditDone").addEventListener("click",function(){
  setTouchEditMode(false);saveSettings();updateSettingsUI();
});
$("touchEditReset").addEventListener("click",function(){
  settings.touchLayout.positions={};
  saveSettings();applyTouchLayout();
});
/* arrastar na edição: captura no contêiner antes dos comandos
   dos botões; posição salva em % ao soltar (e ao vivo na tela) */
(function setupTouchDrag(){
  var ui=$("touchUI"),dragEl=null,dragId=null,offX=0,offY=0;
  ui.addEventListener("pointerdown",function(ev){
    if(!touchEditMode)return;
    var el=ev.target.closest
      ?ev.target.closest(".tbtn,#joyBase"):null;
    if(!el)return;
    ev.preventDefault();ev.stopPropagation();
    dragEl=el;dragId=ev.pointerId;
    var rect=el.getBoundingClientRect();
    offX=ev.clientX-rect.left;offY=ev.clientY-rect.top;
    try{el.setPointerCapture(ev.pointerId);}catch(e){}
  },true);
  ui.addEventListener("pointermove",function(ev){
    if(!dragEl||ev.pointerId!==dragId)return;
    ev.preventDefault();ev.stopPropagation();
    var x=(ev.clientX-offX)/window.innerWidth*100;
    var y=(ev.clientY-offY)/window.innerHeight*100;
    x=clamp(x,0,92);y=clamp(y,0,92);
    settings.touchLayout.positions[dragEl.id]={x:x,y:y};
    applyTouchLayout();
  },true);
  function dragEnd(ev){
    if(!dragEl||ev.pointerId!==dragId)return;
    ev.preventDefault();ev.stopPropagation();
    dragEl=null;dragId=null;
    saveSettings();
  }
  ui.addEventListener("pointerup",dragEnd,true);
  ui.addEventListener("pointercancel",dragEnd,true);
})();

