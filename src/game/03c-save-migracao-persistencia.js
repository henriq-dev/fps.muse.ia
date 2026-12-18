/* 03c · configuracoes padrao, migracao do save, backup/
   recuperacao e persistencia (settings/saveSettings) +
   vibracao (divisao da secao 03 na v1.3.7). */
function defaultSettings(){
  return {v:CONFIG.save.version,
    sens:CONFIG.settings.sensDefault,fov:CONFIG.settings.fovDefault,
    aimAssist:true,vibrate:true,
    fpsCap:isTouch?CONFIG.settings.fpsCapTouch:CONFIG.settings.fpsCapDesktop,
    quality:CONFIG.settings.qualityDefault,muted:false,best:0,
    audioVolume:CONFIG.audio.volumeDefault,
    musicVolume:CONFIG.audio.musicVolumeDefault,
    chColor:CONFIG.crosshair.colorDefault,
    chSize:CONFIG.crosshair.sizeDefault,chGap:CONFIG.crosshair.gapDefault,
    chHideAds:false,diag:false,bloom:true,
    adsSens:CONFIG.accessibility.adsSensDefault,colorblind:false,
    skinOwned:["padrao"],skinEquipped:"padrao",
    gameMode:"normal",survivalRank:[],dailyBest:{},
    difficulty:CONFIG.difficulty.default,tutorialDone:false,
    bestByDifficulty:{easy:0,normal:0,hard:0},
    survivalRankByDifficulty:{easy:[],normal:[],hard:[]},
    dailyBestByDifficulty:{easy:{},normal:{},hard:{}},
    lifetime:sanitizeLifetime(null),
    /* conquistas/perfil/controle (v1.2.7, itens 40 e 41) */
    playerName:"",achievements:{},
    padSens:CONFIG.gamepad.sensDefault,
    /* controles personalizáveis (v1.3.0, item 46) */
    keyBindings:defaultKeyBindings(),
    touchLayout:sanitizeTouchLayout(null),
    weaponSens:sanitizeWeaponSens(null),
    /* história (v1.3.1, item 49) */
    story:sanitizeStoryProgress(null),
    /* comparação de execuções (v1.4.1): só os 2 resumos mais
       recentes; save antigo começa sem anterior inventado */
    recentRuns:[]};
}
/* Migração do save de configurações/recorde.
   - Save antigo (sem campo "v", de antes da v1.0.5) carrega igual.
   - Save de versão futura ("v" maior) também: só campos conhecidos
     são aproveitados, o resto é ignorado.
   - Campo ausente ou inválido cai para o padrão; escolha válida do
     usuário é preservada. O resultado sempre sai na versão atual. */
function migrateSettings(saved){
  var s=defaultSettings();
  if(!saved||typeof saved!=="object"||Array.isArray(saved))return s;
  /* nao-finito (NaN/Infinity em texto ou 1e999) cai no
     padrao; finito fora da faixa e limitado (v1.3.8) */
  if(saved.sens!==undefined&&isFinite(+saved.sens)&&+saved.sens)
    s.sens=clamp(+saved.sens,
      CONFIG.settings.sensMin,CONFIG.settings.sensMax);
  if(saved.fov!==undefined&&isFinite(+saved.fov)&&+saved.fov)
    s.fov=clamp(+saved.fov,
      CONFIG.settings.fovMin,CONFIG.settings.fovMax);
  if(saved.fpsCap!==undefined)
    s.fpsCap=CONFIG.settings.fpsCapOptions.indexOf(+saved.fpsCap)>=0
      ?+saved.fpsCap:s.fpsCap;
  if(CONFIG.settings.qualityOptions.indexOf(saved.quality)>=0)
    s.quality=saved.quality;
  if(saved.best!==undefined){
    var bestNum=Math.floor(+saved.best);
    /* 1e999 no JSON vira Infinity: limita no teto, nao zera */
    s.best=bestNum===Infinity?1000000000
      :(isFinite(bestNum)&&bestNum>0
        ?Math.min(bestNum,1000000000):0);
  }
  if(CONFIG.crosshair.colors[saved.chColor])s.chColor=saved.chColor;
  if(saved.chSize!==undefined&&isFinite(+saved.chSize)&&
     Math.round(+saved.chSize))
    s.chSize=clamp(Math.round(+saved.chSize),
      CONFIG.crosshair.sizeMin,CONFIG.crosshair.sizeMax);
  if(saved.chGap!==undefined&&isFinite(+saved.chGap)&&
     Math.round(+saved.chGap))
    s.chGap=clamp(Math.round(+saved.chGap),
      CONFIG.crosshair.gapMin,CONFIG.crosshair.gapMax);
  ["aimAssist","vibrate","muted","chHideAds","diag","colorblind","bloom"]
    .forEach(function(k){
      if(typeof saved[k]==="boolean")s[k]=saved[k];
    });
  /* acessibilidade (v1.2.4): save antigo sem os campos cai no
     padrão (ADS 1,00x = comportamento histórico, preset desligado)
     e a cor de mira configurada é preservada com ou sem preset */
  if(saved.adsSens!==undefined)s.adsSens=sanitizeAdsSens(saved.adsSens);
  /* skins (v1.1.1): só ids conhecidos, sem duplicar, padrão sempre
     possuída; equipada precisa estar entre as possuídas */
  if(Array.isArray(saved.skinOwned)){
    var owned=["padrao"];
    saved.skinOwned.slice(0,CONFIG.save.maxScanEntries)
      .forEach(function(id){
      if(CONFIG.skins.defs[id]&&owned.indexOf(id)<0)owned.push(id);
    });
    s.skinOwned=owned;
  }
  if(s.skinOwned.indexOf(saved.skinEquipped)>=0)
    s.skinEquipped=saved.skinEquipped;
  /* sobrevivência (v1.1.3): modo escolhido no menu e ranking local;
     save antigo sem os campos cai no padrão (normal, ranking vazio)
     e ranking inválido é saneado entrada a entrada */
  if(saved.gameMode==="survival"||saved.gameMode==="normal"||
     saved.gameMode==="daily"||saved.gameMode==="story")
    s.gameMode=saved.gameMode;
  /* volumes (v1.3.1): save antigo joga em 100%/100%, igual ao
     histórico; zero é escolha válida e diferente do mudo */
  if(saved.audioVolume!==undefined)
    s.audioVolume=sanitizeVolume(saved.audioVolume,
      CONFIG.audio.volumeDefault);
  if(saved.musicVolume!==undefined)
    s.musicVolume=sanitizeVolume(saved.musicVolume,
      CONFIG.audio.musicVolumeDefault);
  s.survivalRank=sanitizeSurvivalRank(saved.survivalRank,
    CONFIG.survival.rankMax);
  /* desafio diário (v1.1.4): recordes por data, saneados; save
     antigo sem o campo cai no padrão (nenhum recorde ainda) */
  s.dailyBest=sanitizeDailyBest(saved.dailyBest,CONFIG.daily.keepDays);
  /* dificuldade + mini tutorial (v1.2.2): escolha inválida cai no
     Normal; recordes por dificuldade fundem com os campos antigos
     (que são o Normal) e os campos antigos voltam sincronizados.
     tutorialDone ausente em save com progresso (recorde, ranking,
     desafio ou skin comprada) significa veterano: não vê tutorial.
     Save novo/sem progresso vê na primeira partida. */
  s.difficulty=sanitizeDifficulty(saved.difficulty);
  s.bestByDifficulty=sanitizeBestByDifficulty(
    saved.bestByDifficulty,s.best);
  s.best=s.bestByDifficulty.normal;
  s.survivalRankByDifficulty=sanitizeRankByDifficulty(
    saved.survivalRankByDifficulty,s.survivalRank);
  s.survivalRank=s.survivalRankByDifficulty.normal;
  s.dailyBestByDifficulty=sanitizeDailyByDifficulty(
    saved.dailyBestByDifficulty,s.dailyBest);
  s.dailyBest=s.dailyBestByDifficulty.normal;
  /* estatísticas de vida inteira (v1.2.3): save antigo sem o campo
     começa do zero (sem inventar passado); campo presente é
     saneado campo a campo, então lixo parcial não apaga o resto */
  s.lifetime=sanitizeLifetime(saved.lifetime);
  /* conquistas + nome + controle (v1.2.7, itens 40 e 41):
     nome saneado, sensibilidade do controle limitada e
     conquistas só com id conhecido. A avaliação retroativa
     concede apenas o que este save PROVA (achievementMetrics);
     chefão/mapas/Difícil sem prova ficam pra jogar. Idempotente:
     migrar de novo não concede nada a mais nem apaga data. */
  s.playerName=sanitizePlayerName(saved.playerName);
  if(saved.padSens!==undefined)s.padSens=sanitizePadSens(saved.padSens);
  /* controles (v1.3.0): save antigo sem os campos joga com as
     teclas históricas, botões no lugar de sempre e sensibilidade
     por arma em 1,00x; campo presente é saneado sem duplicar
     tecla nem deixar botão fora da tela */
  s.keyBindings=sanitizeKeyBindings(saved.keyBindings);
  s.touchLayout=sanitizeTouchLayout(saved.touchLayout);
  s.weaponSens=sanitizeWeaponSens(saved.weaponSens);
  /* história (v1.3.1): progresso saneado capítulo a capítulo;
     save antigo começa no capítulo 1 sem tocar em recorde algum */
  s.story=sanitizeStoryProgress(saved.story);
  /* comparação de execuções (v1.4.1, save v14): resumos
     saneados e cortados nos 2 mais recentes; lixo vira lista
     vazia, nunca quebra a carga nem inventa partida anterior */
  s.recentRuns=sanitizeRecentRuns(saved.recentRuns);
  s.achievements=evaluateAchievements(saved.achievements,
    achievementProofFromSave(s),0).unlocked;
  if(typeof saved.tutorialDone==="boolean")
    s.tutorialDone=saved.tutorialDone;
  else s.tutorialDone=s.best>0||s.survivalRank.length>0||
    Object.keys(s.dailyBest).length>0||s.skinOwned.length>1||
    s.bestByDifficulty.easy>0||s.bestByDifficulty.hard>0||
    s.lifetime.games>0||s.story.unlocked>1||s.story.completed;
  s.v=CONFIG.save.version;
  return s;
}
/* Backup do progresso (v1.2.5, item 37): funções puras.
   - makeSaveBackup: envelope com formato/versão próprios e o save
     já saneado por migrateSettings (só campos conhecidos saem).
   - parseSaveBackup: validação rigorosa ANTES de qualquer troca —
     tamanho, JSON, formato, versão do backup, versão do save e
     presença de campos reconhecidos. Qualquer falha devolve erro
     amigável e o save atual fica intocado; campo conhecido com
     valor lixo é saneado pela migração, como sempre.
   - recoverSettingsFromRaw: save corrompido no localStorage não
     quebra o menu. JSON válido migra normal; JSON quebrado tenta
     resgatar os campos escalares legíveis (recorde, sensibilidade,
     dificuldade, skins...) e o resto cai no padrão. Estruturas
     aninhadas quebradas (ranking, estatísticas) não são chutadas.
   - applySettingsInPlace: troca o conteúdo sem trocar o objeto,
     então referências existentes (gancho de teste) seguem válidas. */
const SAVE_KNOWN_KEYS=["v","sens","fov","aimAssist","vibrate","fpsCap",
  "quality","muted","best","chColor","chSize","chGap","chHideAds",
  "diag","bloom","adsSens","colorblind","skinOwned","skinEquipped","gameMode",
  "survivalRank","dailyBest","difficulty","tutorialDone",
  "bestByDifficulty","survivalRankByDifficulty",
  "dailyBestByDifficulty","lifetime","playerName",
  "achievements","padSens","keyBindings","touchLayout",
  "weaponSens","audioVolume","musicVolume","story","recentRuns"];
function saveIsPlainObject(v){
  return !!v&&typeof v==="object"&&!Array.isArray(v);
}
function makeSaveBackup(current,exportedAt,gameVersion){
  return{format:CONFIG.save.backupFormat,
    backupVersion:CONFIG.save.backupVersion,
    game:"BUG HUNTER",
    gameVersion:typeof gameVersion==="string"&&gameVersion
      ?gameVersion:CONFIG.version,
    exportedAt:typeof exportedAt==="string"?exportedAt:"",
    save:migrateSettings(current)};
}
function saveBackupError(msg){return{ok:false,error:msg};}
function parseSaveBackup(text){
  if(typeof text!=="string"||!text.trim())
    return saveBackupError("Arquivo vazio — escolha o JSON exportado pelo jogo.");
  if(text.length>CONFIG.save.maxImportBytes)
    return saveBackupError("Arquivo grande demais pra ser um save do BUG HUNTER.");
  var data;
  try{data=JSON.parse(text);}
  catch(e){
    return saveBackupError("Esse arquivo não é um JSON válido — ele pode ter sido editado ou cortado no envio.");
  }
  if(!saveIsPlainObject(data)||
     data.format!==CONFIG.save.backupFormat)
    return saveBackupError("Esse arquivo não parece um backup do BUG HUNTER. Exporte pelo botão \"Exportar save (JSON)\" e importe esse arquivo.");
  var bv=data.backupVersion;
  if(typeof bv!=="number"||!isFinite(bv)||Math.floor(bv)!==bv||bv<1)
    return saveBackupError("Versão do backup inválida — o arquivo pode estar corrompido.");
  if(bv>CONFIG.save.backupVersion)
    return saveBackupError("Esse backup foi feito numa versão mais nova do jogo. Atualize o BUG HUNTER pra importar.");
  if(!saveIsPlainObject(data.save))
    return saveBackupError("Backup sem o progresso dentro — o arquivo pode estar corrompido.");
  if(data.save.v!==undefined){
    var sv=+data.save.v;
    if(!isFinite(sv)||sv<0)
      return saveBackupError("Versão do save inválida — o arquivo pode estar corrompido.");
    if(sv>CONFIG.save.version)
      return saveBackupError("Esse save é de uma versão mais nova do jogo. Atualize o BUG HUNTER pra importar.");
  }
  var known=0;
  SAVE_KNOWN_KEYS.forEach(function(k){
    if(Object.prototype.hasOwnProperty.call(data.save,k))known++;
  });
  if(known===0)
    return saveBackupError("Nenhum campo de progresso reconhecido nesse arquivo.");
  return{ok:true,settings:migrateSettings(data.save),
    meta:{backupVersion:bv,
      gameVersion:typeof data.gameVersion==="string"
        ?data.gameVersion.slice(0,20):"",
      exportedAt:typeof data.exportedAt==="string"
        ?data.exportedAt.slice(0,40):""}};
}
function salvageSettingsFields(text){
  var out={},found=false;
  ["v","sens","fov","fpsCap","best","chSize","chGap","adsSens",
   "padSens","audioVolume","musicVolume"]
    .forEach(function(k){
      var m=new RegExp('"'+k+'"\\s*:\\s*(-?\\d+(?:\\.\\d+)?)')
        .exec(text);
      if(m){out[k]=+m[1];found=true;}
    });
  ["aimAssist","vibrate","muted","chHideAds","diag","colorblind",
   "bloom","tutorialDone"].forEach(function(k){
      var m=new RegExp('"'+k+'"\\s*:\\s*(true|false)').exec(text);
      if(m){out[k]=m[1]==="true";found=true;}
    });
  ["chColor","skinEquipped","gameMode","difficulty","quality",
   "playerName"]
    .forEach(function(k){
      var m=new RegExp('"'+k+'"\\s*:\\s*"([A-Za-z0-9_-]{1,24})"')
        .exec(text);
      if(m){out[k]=m[1];found=true;}
    });
  var skins=/"skinOwned"\s*:\s*\[([^\]]*)\]/.exec(text);
  if(skins){
    var ids=skins[1].match(/"([A-Za-z0-9_-]{1,24})"/g);
    if(ids){
      out.skinOwned=ids.map(function(x){return x.slice(1,-1);});
      found=true;
    }
  }
  return found?out:null;
}
function recoverSettingsFromRaw(raw){
  if(raw===null||raw===undefined||raw==="")
    return{settings:migrateSettings(null),status:"empty"};
  var text=typeof raw==="string"?raw:String(raw);
  if(text.length>CONFIG.save.maxStoredChars){
    var bigSalvaged=salvageSettingsFields(
      text.slice(0,CONFIG.save.maxStoredChars));
    if(bigSalvaged)
      return{settings:migrateSettings(bigSalvaged),
        status:"salvaged"};
    return{settings:migrateSettings(null),status:"corrupt"};
  }
  try{
    var parsed=JSON.parse(text);
    if(saveIsPlainObject(parsed))
      return{settings:migrateSettings(parsed),status:"ok"};
    return{settings:migrateSettings(null),status:"invalid"};
  }catch(e){
    var salvaged=salvageSettingsFields(text);
    if(salvaged)
      return{settings:migrateSettings(salvaged),status:"salvaged"};
    return{settings:migrateSettings(null),status:"corrupt"};
  }
}
function applySettingsInPlace(target,source){
  var clean=migrateSettings(source);
  Object.keys(target).forEach(function(k){
    if(!Object.prototype.hasOwnProperty.call(clean,k))delete target[k];
  });
  Object.keys(clean).forEach(function(k){target[k]=clean[k];});
  return target;
}
var settings=migrateSettings(null);
var settingsLoadStatus="empty";
(function loadSettings(){
  /* corrompido/resgatado: o bruto NÃO é sobrescrito na carga (dá
     pra inspecionar/recuperar na mão); o próximo saveSettings —
     jogar, mudar opção, importar — grava a versão saneada */
  var recovered=recoverSettingsFromRaw(storeGet(CONFIG.save.key));
  settings=recovered.settings;
  settingsLoadStatus=recovered.status;
})();
function saveSettings(){
  settings.v=CONFIG.save.version;
  try{storeSet(CONFIG.save.key,JSON.stringify(settings));}catch(e){}
}
var lastVibrateAt=0;
function vibrate(pattern,force){
  if(!settings.vibrate)return;
  var now=performance.now();
  if(!force&&now-lastVibrateAt<CONFIG.input.vibrateCooldownMs)return;
  lastVibrateAt=now;
  try{if(navigator.vibrate)navigator.vibrate(pattern);}catch(e){}
  /* controle (v1.2.7, item 41): mesma configuração e cooldown;
     gamepadRumble (seção 24) ignora se não houver controle/atuador */
  try{if(typeof gamepadRumble==="function")gamepadRumble(pattern);}
  catch(e){}
}

