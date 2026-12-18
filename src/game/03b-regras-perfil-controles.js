/* 03b · regras puras de conquistas/perfil, gamepad,
   upgrades, controles personalizaveis, audio espacial e
   historia (divisao da secao 03 na v1.3.7). */
/* Conquistas, perfil e ranking com nome (v1.2.7, item 40):
   funções puras (testáveis fora do jogo).
   - sanitizePlayerName: nome/iniciais do ranking, até nameMax
     caracteres, sem HTML/controle; vazio é válido (entrada antiga
     e quem nunca definiu nome exibem TÉCNICO).
   - ACHIEVEMENT_DEFS: cada conquista lê UMA métrica de
     achievementMetrics(ctx) e desbloqueia ao atingir o alvo.
   - ctx é a PROVA disponível: {lifetime, bestByDifficulty,
     survivalRankByDifficulty, dailyBestByDifficulty, skinOwned,
     run} — run é a partida em curso (ou null na migração).
   - Retroativo só com prova: a migração avalia o save antigo e
     concede o que lifetime/recordes/ranking/desafio/skins provam
     (ex.: bestWave>=2 prova a onda 1 limpa; ranking de
     sobrevivência prova o modo e a onda). O que o save antigo NÃO
     prova não é concedido: chefão morto (bestWave>=5 só prova que
     chegou lá), mapas visitados além do datacenter, onda limpa no
     Difícil sem ranking/desafio no Difícil com onda>=2. Esses
     contadores nascem na v1.2.7 e destravam jogando.
   - evaluateAchievements não muta a entrada e devolve só as
     novas em newly (pro toast); now=0 marca concessão retroativa
     (sem data conhecida, o perfil não inventa uma). */
function sanitizePlayerName(raw){
  if(typeof raw!=="string")return "";
  var clean=raw.slice(0,1024)
    .replace(/[\u0000-\u001f\u007f<>&"'`\\]/g,"")
    .replace(/\s+/g," ").trim();
  return clean.slice(0,CONFIG.achievements.nameMax).trim();
}
const ACHIEVEMENT_DEFS=[
  {id:"primeira-onda",icon:"🌊",name:"Primeira onda limpa",
   desc:"Limpe a onda 1.",metric:"wavesCleared",target:1},
  {id:"cacador-100",icon:"🎯",name:"Caçador de bugs",
   desc:"100 abates no total.",metric:"kills",target:100},
  {id:"exterminador-500",icon:"🧹",name:"Exterminador",
   desc:"500 abates no total.",metric:"kills",target:500},
  {id:"headshots-25",icon:"💥",name:"Mira de técnico",
   desc:"25 headshots no total.",metric:"headshots",target:25},
  {id:"headshots-100",icon:"🔭",name:"Olho de águia",
   desc:"100 headshots no total.",metric:"headshots",target:100},
  {id:"combo-5",icon:"🔥",name:"Combo x5",
   desc:"5 abates em sequência sem deixar a janela fechar.",
   metric:"bestCombo",target:5},
  {id:"combo-10",icon:"🌋",name:"Combo x10",
   desc:"10 abates em sequência. O datacenter treme.",
   metric:"bestCombo",target:10},
  {id:"chefao-1",icon:"👾",name:"Chefão no chão",
   desc:"Destrua o primeiro chefão.",metric:"bossKills",target:1},
  {id:"chefao-5",icon:"🏅",name:"Caçador de chefões",
   desc:"Destrua 5 chefões no total.",metric:"bossKills",target:5},
  {id:"onda-5",icon:"⚠",name:"Chegou o chefão",
   desc:"Alcance a onda 5.",metric:"bestWave",target:5},
  {id:"onda-10",icon:"🌀",name:"Plantão longo",
   desc:"Alcance a onda 10.",metric:"bestWave",target:10},
  {id:"rua-neon",icon:"🌆",name:"Ar fresco",
   desc:"Jogue na Rua Neon.",metric:"mapStreet",target:1},
  {id:"telhado",icon:"📡",name:"No topo do datacenter",
   desc:"Jogue no telhado.",metric:"mapRoof",target:1},
  {id:"tres-mapas",icon:"🗺",name:"Tour completo",
   desc:"Jogue em três mapas.",metric:"mapsCount",target:3},
  {id:"dificil-onda",icon:"🔥",name:"Sem moleza",
   desc:"Limpe uma onda no Difícil.",metric:"hardWave",target:1},
  {id:"desafio-dia",icon:"📅",name:"Desafio aceito",
   desc:"Jogue o desafio do dia.",metric:"daily",target:1},
  {id:"sobrevivente-5",icon:"🏆",name:"Sobrevivente",
   desc:"Alcance a onda 5 na sobrevivência (sem loja).",
   metric:"survivalWave",target:5},
  {id:"skin-1",icon:"🎨",name:"Armas com estilo",
   desc:"Compre uma skin na loja.",metric:"skins",target:1},
  {id:"veterano-10",icon:"🛠",name:"Técnico veterano",
   desc:"Jogue 10 partidas.",metric:"games",target:10},
  {id:"plantao-30",icon:"☕",name:"Plantão de respeito",
   desc:"30 minutos de plantão no total.",
   metric:"playMinutes",target:30}
];
function sanitizeAchievements(raw){
  var out={};
  if(!raw||typeof raw!=="object"||Array.isArray(raw))return out;
  ACHIEVEMENT_DEFS.forEach(function(def){
    if(!Object.prototype.hasOwnProperty.call(raw,def.id))return;
    var v=raw[def.id];
    if(v===true){out[def.id]=0;return;}
    var ts=Math.floor(+v);
    if(isFinite(ts)&&ts>=0)out[def.id]=Math.min(ts,4102444800000);
  });
  return out;
}
function achievementMetrics(ctx){
  ctx=ctx||{};
  var life=sanitizeLifetime(ctx.lifetime);
  var run=(ctx.run&&typeof ctx.run==="object")?ctx.run:{};
  var runKills=statCount(run.kills,100000000);
  var runHead=statCount(run.headshots,100000000);
  var bestWave=Math.max(life.bestWave,statCount(run.wave,9999));
  var survivalWave=Math.max(life.survivalBestWave,
    run.mode==="survival"?statCount(run.wave,9999):0);
  var hardWave=(life.hardBestWave>=2||
    (run.difficulty==="hard"&&statCount(run.wavesCleared,9999)>0))?1:0;
  var daily=(life.dailyGames>0||run.mode==="daily")?1:0;
  /* ranking/desafio salvos também são prova (save antigo):
     onda alcançada, sobrevivência, desafio e Difícil com onda>=2 */
  var rankBy=ctx.survivalRankByDifficulty||{};
  CONFIG.difficulty.order.forEach(function(diff){
    var rank=sanitizeSurvivalRank(rankBy[diff],
      CONFIG.survival.rankMax);
    rank.forEach(function(r){
      if(r.wave>bestWave)bestWave=r.wave;
      if(r.wave>survivalWave)survivalWave=r.wave;
      if(diff==="hard"&&r.wave>=2)hardWave=1;
    });
  });
  var dailyBy=ctx.dailyBestByDifficulty||{};
  CONFIG.difficulty.order.forEach(function(diff){
    var map=sanitizeDailyBest(dailyBy[diff],CONFIG.daily.keepDays);
    Object.keys(map).forEach(function(key){
      daily=1;
      if(map[key].wave>bestWave)bestWave=map[key].wave;
      if(diff==="hard"&&map[key].wave>=2)hardWave=1;
    });
  });
  var maps=sanitizeMapsVisited(life.mapsVisited.concat(
    Array.isArray(run.maps)?run.maps:[]));
  /* toda partida começa no datacenter: games>0 prova o mapa 0 */
  if(life.games>0&&maps.indexOf(0)<0)maps=[0].concat(maps);
  var skins=0;
  if(Array.isArray(ctx.skinOwned))
    skins=Math.max(0,ctx.skinOwned.filter(function(id){
      return CONFIG.skins.defs[id]&&id!=="padrao";}).length);
  var wavesCleared=life.wavesCleared+
    statCount(run.wavesCleared,1000000);
  if(bestWave>=2&&wavesCleared<1)wavesCleared=1;
  return{
    games:life.games,
    kills:life.kills+runKills,
    headshots:life.headshots+runHead,
    bestCombo:Math.max(life.bestCombo,statCount(run.bestCombo,99999)),
    bestWave:bestWave,
    wavesCleared:wavesCleared,
    bossKills:life.bossKills+statCount(run.bossKills,1000000),
    mapStreet:maps.indexOf(1)>=0?1:0,
    mapRoof:maps.indexOf(2)>=0?1:0,
    mapLab:maps.indexOf(3)>=0?1:0,
    mapsCount:maps.length,
    hardWave:hardWave,
    daily:daily,
    survivalWave:survivalWave,
    skins:skins,
    playMinutes:Math.floor((life.playSeconds+
      statCount(run.playSeconds,100000000))/60)
  };
}
function earnedAchievementIds(ctx){
  var metrics=achievementMetrics(ctx),out=[];
  ACHIEVEMENT_DEFS.forEach(function(def){
    if((metrics[def.metric]||0)>=def.target)out.push(def.id);
  });
  return out;
}
function evaluateAchievements(unlocked,ctx,now){
  var clean=sanitizeAchievements(unlocked);
  var metrics=achievementMetrics(ctx),newly=[];
  var ts=(isFinite(+now)&&+now>0)?Math.floor(+now):0;
  ACHIEVEMENT_DEFS.forEach(function(def){
    if((metrics[def.metric]||0)>=def.target&&
       !Object.prototype.hasOwnProperty.call(clean,def.id)){
      clean[def.id]=ts;
      newly.push(def);
    }
  });
  return{unlocked:clean,newly:newly,metrics:metrics};
}
function achievementProofFromSave(s){
  s=s||{};
  return{lifetime:s.lifetime,
    bestByDifficulty:s.bestByDifficulty,
    survivalRankByDifficulty:s.survivalRankByDifficulty,
    dailyBestByDifficulty:s.dailyBestByDifficulty,
    skinOwned:s.skinOwned,run:null};
}
/* Controle / Gamepad (v1.2.7, item 41): funções puras.
   Mapeamento padrão (standard mapping) traduzido pros MESMOS
   comandos da entrada unificada (seção 23): quem executa continua
   sendo runCommand. Analógico esquerdo move, direito mira (com
   deadzone radial e curva), RT atira, LT mira (ADS), A pula/
   confirma, B dash/volta, X recarrega, Y elevador, LB granada,
   RB troca de arma, L3 corre, R3 chave, D-pad cafezinho/granada/
   troca de arma e navegação nos menus, Start pausa/continua. */
const GAMEPAD_BUTTONS={jump:0,dash:1,reload:2,interact:3,grenade:4,
  swap:5,ads:6,fire:7,ability:8,pause:9,sprint:10,melee:11,
  dpadUp:12,dpadDown:13,dpadLeft:14,dpadRight:15};
function sanitizePadSens(v){
  var n=+v;
  if(!isFinite(n)||n<=0)return CONFIG.gamepad.sensDefault;
  return clamp(n,CONFIG.gamepad.sensMin,CONFIG.gamepad.sensMax);
}
function padDeadzoneAxis(v,deadzone){
  var dz=isFinite(+deadzone)?clamp(+deadzone,0,0.9)
    :CONFIG.gamepad.deadzone;
  var x=isFinite(+v)?clamp(+v,-1,1):0;
  var mag=Math.abs(x);
  if(mag<=dz)return 0;
  return (x<0?-1:1)*clamp((mag-dz)/(1-dz),0,1);
}
/* deadzone RADIAL: o vetor inteiro some dentro do raio morto e a
   magnitude é reescalada de [dz,1] pra [0,1] (analógico analógico
   de verdade, sem salto ao sair da zona morta) */
function padStick(x,y,deadzone){
  var dz=isFinite(+deadzone)?clamp(+deadzone,0,0.9)
    :CONFIG.gamepad.deadzone;
  var ax=isFinite(+x)?clamp(+x,-1,1):0;
  var ay=isFinite(+y)?clamp(+y,-1,1):0;
  var mag=Math.sqrt(ax*ax+ay*ay);
  if(mag<=dz||mag===0)return{x:0,y:0,mag:0};
  var scaled=clamp((mag-dz)/(1-dz),0,1);
  var k=scaled/mag;
  return{x:ax*k,y:ay*k,mag:scaled};
}
function padButtonValue(btn){
  if(typeof btn==="number")return isFinite(btn)?clamp(btn,0,1):0;
  if(btn===true)return 1;
  if(btn&&typeof btn==="object"){
    if(isFinite(+btn.value))return clamp(+btn.value,0,1);
    return btn.pressed?1:0;
  }
  return 0;
}
function padButtonDown(btn,threshold){
  var th=isFinite(+threshold)?+threshold
    :CONFIG.gamepad.triggerThreshold;
  if(btn&&typeof btn==="object"&&btn.pressed&&
     !isFinite(+btn.value))return true;
  return padButtonValue(btn)>=th;
}
/* foto pura do controle (aceita objeto falso nos testes):
   eixos/botões ausentes ou lixo viram neutro, nunca exceção */
function padSnapshot(pad){
  var axes=(pad&&Array.isArray(pad.axes))?pad.axes:[];
  var buttons=(pad&&Array.isArray(pad.buttons))?pad.buttons:[];
  var down=[];
  var count=Math.max(16,buttons.length);
  for(var i=0;i<count;i++)
    down.push(padButtonDown(buttons[i],
      (i===GAMEPAD_BUTTONS.fire||i===GAMEPAD_BUTTONS.ads)
        ?CONFIG.gamepad.triggerThreshold:0.5));
  return{
    move:padStick(axes[0],axes[1],CONFIG.gamepad.deadzone),
    look:padStick(axes[2],axes[3],CONFIG.gamepad.lookDeadzone),
    fire:down[GAMEPAD_BUTTONS.fire],
    ads:down[GAMEPAD_BUTTONS.ads],
    sprint:down[GAMEPAD_BUTTONS.sprint],
    buttons:down};
}
function padCommandForButton(index,state,ctx){
  ctx=ctx||{};
  var B=GAMEPAD_BUTTONS;
  if(state==="playing"){
    if(index===B.jump)return{cmd:"jump"};
    if(index===B.dash)return{cmd:"dash"};
    if(index===B.reload)return{cmd:"reload"};
    if(index===B.interact)return{cmd:"interact"};
    if(index===B.grenade||index===B.dpadDown)return{cmd:"grenade"};
    if(index===B.swap||index===B.dpadRight)
      return{cmd:"weaponCycle",arg:1};
    if(index===B.dpadLeft)return{cmd:"weaponCycle",arg:-1};
    if(index===B.melee)return{cmd:"melee"};
    if(index===B.ability||index===B.dpadUp)return{cmd:"ability"};
    if(index===B.pause)return{cmd:"pause"};
    return null;
  }
  /* menus (menu/pausa/loja/game over): D-pad navega, A confirma
     (quem decide o alvo focado é a camada impura), B volta */
  if(index===B.dpadUp)return{cmd:"menuNav",arg:"up"};
  if(index===B.dpadDown)return{cmd:"menuNav",arg:"down"};
  if(index===B.dpadLeft)return{cmd:"menuNav",arg:"left"};
  if(index===B.dpadRight)return{cmd:"menuNav",arg:"right"};
  if(index===B.jump)return{cmd:"confirm"};
  if(state==="paused"){
    if(index===B.dash||index===B.pause)return{cmd:"resume"};
  }else if(state==="shop"){
    if(index===B.dash||index===B.pause)return{cmd:"closeShop"};
    if(index===B.interact)return{cmd:"elevator"};
  }else if(state==="menu"){
    if(index===B.pause)return{cmd:"start"};
  }else if(state==="over"){
    if(index===B.pause)return{cmd:"startKeep"};
    if(index===B.dash)return{cmd:"menu"};
  }
  return null;
}
/* bordas de botão entre duas fotos: gatilhos viram fire/ads
   down/up (segurados), o resto dispara só no apertar */
function padEdgeCommands(prev,curr,state,ctx){
  var out=[],B=GAMEPAD_BUTTONS;
  prev=Array.isArray(prev)?prev:[];
  curr=Array.isArray(curr)?curr:[];
  var count=Math.max(prev.length,curr.length);
  for(var i=0;i<count;i++){
    var was=!!prev[i],is=!!curr[i];
    if(was===is)continue;
    if(i===B.fire)out.push({cmd:is?"fireDown":"fireUp"});
    else if(i===B.ads)out.push({cmd:is?"adsDown":"adsUp"});
    else if(i===B.sprint){/* segurado: lido na foto, sem comando */}
    else if(is){
      var c=padCommandForButton(i,state,ctx);
      if(c)out.push(c);
    }
  }
  return out;
}
/* mira do analógico direito: velocidade angular com curva
   (magnitude^1.6 pra ajuste fino perto do centro), sensibilidade
   própria e a mesma redução de ADS do mouse/toque */
function padLookAngles(yaw,pitch,look,dt,sens,adsAmount,adsSens,
    weaponSens){
  var out={yaw:yaw,pitch:pitch};
  if(!look||!(dt>0)||!(look.mag>0))return out;
  var curve=Math.pow(clamp(look.mag,0,1),0.6);
  var speed=CONFIG.gamepad.lookSpeed*sanitizePadSens(sens)*
    adsLookFactor(adsAmount,adsSens)*
    sanitizeWeaponSensValue(weaponSens)*curve;
  out.yaw=yaw-look.x*speed*dt;
  var p=pitch-look.y*speed*dt;
  out.pitch=p<-1.45?-1.45:(p>1.45?1.45:p);
  return out;
}
function padMenuStickDirection(x,y){
  var ax=isFinite(+x)?+x:0,ay=isFinite(+y)?+y:0;
  if(Math.abs(ay)>=Math.abs(ax)){
    if(ay<-0.6)return "up";
    if(ay>0.6)return "down";
  }else{
    if(ax<-0.6)return "left";
    if(ax>0.6)return "right";
  }
  return "";
}
/* padrão de vibração (ms, como navigator.vibrate) -> parâmetros
   do vibrationActuator do controle */
function padRumbleParams(pattern){
  var parts=Array.isArray(pattern)?pattern:[pattern];
  var total=0,maxPart=0;
  parts.forEach(function(v){
    var n=isFinite(+v)?Math.max(0,+v):0;
    total+=n;if(n>maxPart)maxPart=n;
  });
  return{duration:clamp(Math.round(total),0,1000),
    strongMagnitude:maxPart>=50?0.85:0.45,
    weakMagnitude:0.5};
}
/* estado impuro do controle ativo (seção 24 lê/escreve) */
var padState={index:-1,id:"",connected:false,
  move:{x:0,y:0,mag:0},look:{x:0,y:0,mag:0},
  fireHeld:false,adsHeld:false,sprintHeld:false,
  prevButtons:[],usedInRun:false,menuNextAt:0};

/* Upgrades de arma, arma rara e fases do chefão (v1.2.9, itens
   44 e 45): funções puras (testáveis fora do jogo).
   - Níveis são estado da partida (weaponUpgrades, seção 12),
     nunca do save: emptyWeaponUpgrades nasce zerado a cada
     partida e sanitize só limita lixo a 0..maxLevel.
   - effectiveWeaponStats recebe a definição base (WEAPON_DEFS)
     e os níveis daquela arma e devolve os números efetivos; o
     jogo aplica o resultado no objeto da arma, então tiro,
     recarga, HUD e coleta leem os campos de sempre.
   - Arma rara é {kind,until} em gameTime: ativa só pra arma
     coletada e só até o prazo; fora disso multiplicador 1.
   - Fase do chefão depende só da fração de vida; transição só
     sobe (dano grande pode pular da 1 pra 3) e nunca repete. */
function weaponUpgradeTrackDef(trackId){
  return CONFIG.weaponUpgrades.defs[trackId]||null;
}
function emptyWeaponUpgradeLevels(){
  var out={};
  CONFIG.weaponUpgrades.order.forEach(function(id){out[id]=0;});
  return out;
}
function emptyWeaponUpgrades(){
  var out={};
  CONFIG.stats.weaponKinds.forEach(function(kind){
    out[kind]=emptyWeaponUpgradeLevels();
  });
  return out;
}
function sanitizeWeaponUpgradeLevels(raw){
  var out=emptyWeaponUpgradeLevels();
  if(!raw||typeof raw!=="object")return out;
  CONFIG.weaponUpgrades.order.forEach(function(id){
    var n=Math.floor(+raw[id]);
    out[id]=isFinite(n)?clamp(n,0,CONFIG.weaponUpgrades.maxLevel):0;
  });
  return out;
}
function weaponUpgradeCost(kind,trackId,level){
  var def=weaponUpgradeTrackDef(trackId);
  var factor=CONFIG.weaponUpgrades.weaponFactor[kind];
  var lvl=Math.floor(+level);
  if(!def||!factor||!isFinite(lvl)||lvl<0||
     lvl>=CONFIG.weaponUpgrades.maxLevel)return null;
  return Math.round(def.base*factor*
    (1+lvl*CONFIG.weaponUpgrades.costGrowth)/10)*10;
}
function effectiveWeaponStats(def,levels){
  var lv=sanitizeWeaponUpgradeLevels(levels);
  var d=CONFIG.weaponUpgrades.defs;
  return{
    damage:def.damage*(1+lv.damage*d.damage.perLevel),
    interval:def.interval*
      Math.pow(1-d.rate.intervalPerLevel,lv.rate),
    reloadTime:def.reloadTime*
      Math.pow(1-d.rate.reloadPerLevel,lv.rate),
    mag:Math.max(def.mag+lv.mag,
      Math.round(def.mag*(1+lv.mag*d.mag.perLevel))),
    ammoPickup:Math.max(def.ammoPickup,
      Math.round(def.ammoPickup*(1+lv.reserve*d.reserve.perLevel)))
  };
}
/* Função clara por arma (v1.4.0): papel declarado no
   WEAPON_DEFS (role/roleShort, seção 12) + números comparáveis
   derivados dos dados reais da arma (dano por tiro já com os
   pellets, cadência = 1/intervalo, alcance, pente e recarga),
   com os upgrades da partida aplicados via
   effectiveWeaponStats. Sem rebalancear nada: é só leitura.
   Temporários (arma rara, turbo, dano geral da loja) ficam
   fora de propósito — o comparável entre armas é a base
   efetiva; rara/turbo já têm aviso próprio no HUD. */
function weaponNumText(n){
  var v=Math.round((+n||0)*10)/10;
  return String(v).replace(".",",");
}
function weaponRoleSummary(def,levels){
  if(!def)return{role:"",short:"",damage:0,rate:0,range:0,
    mag:0,reloadTime:0,damageText:"0",rateText:"0",
    compact:"",full:""};
  var st=effectiveWeaponStats(def,levels);
  var pellets=Math.max(1,Math.floor(def.pellets)||1);
  var damage=st.damage*pellets;
  var rate=st.interval>0?1/st.interval:0;
  var damageText=pellets>1
    ?weaponNumText(st.damage)+"×"+pellets+
      " (até "+weaponNumText(damage)+")"
    :weaponNumText(damage)+(def.explosive?" em área":"");
  var rateText=weaponNumText(rate);
  var short=def.roleShort||"";
  var compact=(short?short+" · ":"")+damageText+" dano · "+
    rateText+"/s · "+def.range+"m";
  var full=(def.role||short)+" — dano "+damageText+
    " por tiro · cadência "+rateText+"/s · alcance "+
    def.range+"m · pente "+st.mag+" · recarga "+
    weaponNumText(st.reloadTime)+"s"+
    (def.explosive&&def.blastRadius
      ?" · raio de explosão "+weaponNumText(def.blastRadius)+"m":"")+
    (def.pierce?" · perfura até 3 inimigos":"")+
    (def.auto?" · automática":" · semiautomática");
  return{role:def.role||"",short:short,damage:damage,
    rate:rate,range:def.range,mag:st.mag,
    reloadTime:st.reloadTime,damageText:damageText,
    rateText:rateText,compact:compact,full:full};
}
function weaponUpgradeTotal(levels){
  var lv=sanitizeWeaponUpgradeLevels(levels),total=0;
  CONFIG.weaponUpgrades.order.forEach(function(id){total+=lv[id];});
  return total;
}
function rareWeaponActive(state,now,kind){
  return !!(state&&state.kind&&now<state.until&&
    (kind===undefined||state.kind===kind));
}
function rareDamageMulFor(state,now,kind){
  return rareWeaponActive(state,now,kind)
    ?CONFIG.rareWeapon.damageMul:1;
}
function rareIntervalMulFor(state,now,kind){
  return rareWeaponActive(state,now,kind)
    ?CONFIG.rareWeapon.intervalMul:1;
}
function bossPhaseFor(hp,maxHp){
  if(!(maxHp>0))return 1;
  var pct=hp/maxHp;
  if(pct<=CONFIG.bossPhases.thresholds[1])return 3;
  if(pct<=CONFIG.bossPhases.thresholds[0])return 2;
  return 1;
}
function bossPhaseParams(phase){
  return CONFIG.bossPhases.params[phase]||
    CONFIG.bossPhases.params[1];
}
/* devolve a fase nova se ela subiu, senão 0 (sem repetir anúncio) */
function bossPhaseTransition(prevPhase,hp,maxHp){
  var next=bossPhaseFor(hp,maxHp);
  return next>(prevPhase||1)?next:0;
}
/* escudo da fase 2: corpo rende menos, ponto fraco rende mais;
   nunca zero — sem invulnerabilidade injusta */
function bossDamageMul(phase,part){
  var p=bossPhaseParams(phase);
  return part==="head"?p.weakMul:p.bodyMul;
}
function bossAbilityCooldown(phase,mapIndex,base){
  var mul=bossPhaseParams(phase).abilityCdMul;
  if(mapIndex===2&&phase===3)mul*=CONFIG.bossPhases.roofAbilityCdMul;
  return base*mul;
}

/* Controles personalizáveis (v1.3.0, item 46): funções puras.
   - normalizeKeyName: nome canônico da tecla (ev.key minúsculo;
     espaço é " ", modificadores viram shift/control/alt).
   - sanitizeKeyBindings: só ações/teclas conhecidas; tecla
     reservada, duplicada ou lixo cai pro padrão da ação, e o
     resultado nunca tem duas ações na mesma tecla (a primeira
     na ordem do CONFIG fica com ela).
   - rebindKey: captura com conflito = TROCA entre as duas
     ações; reservada/desconhecida = recusa sem tocar em nada.
   - keyLabel/applyKeyTokens: nome legível e substituição dos
     {acao} nos textos de ajuda/dicas/desafio.
   - touch layout e sensibilidade por arma saneados campo a
     campo; posição em % limitada pra botão nunca sair da tela. */
function normalizeKeyName(k){
  if(typeof k!=="string")return "";
  var key=k.toLowerCase();
  if(key==="spacebar")key=" ";
  if(key==="esc")key="escape";
  if(key==="ctrl")key="control";
  return key;
}
function keyIsBindable(k){
  var key=normalizeKeyName(k);
  if(!key||key.length>16)return false;
  if(CONFIG.controls.reserved.indexOf(key)>=0)return false;
  if(/^[a-z0-9]$/.test(key))return true;
  return [" ","shift","control","alt","capslock","backspace",
    "delete","insert","home","end","pageup","pagedown",
    "f1","f2","f3","f4","f5","f6","f7","f8","f9","f10",
    "f11","f12",",",".","/",";","[","]","-","=","`","\\","'"]
    .indexOf(key)>=0;
}
function defaultKeyBindings(){
  var out={};
  CONFIG.controls.order.forEach(function(a){
    out[a]=CONFIG.controls.defaults[a];});
  return out;
}
function sanitizeKeyBindings(raw){
  var out=defaultKeyBindings(),used={};
  if(raw&&typeof raw==="object"&&!Array.isArray(raw)){
    CONFIG.controls.order.forEach(function(a){
      var key=normalizeKeyName(raw[a]);
      if(keyIsBindable(key))out[a]=key;
    });
  }
  /* sem duplicar: quem repete a tecla de outra ação volta ao
     padrão; se o padrão também estiver ocupado, fica com a
     primeira tecla livre da lista de padrões */
  CONFIG.controls.order.forEach(function(a){
    if(used[out[a]]){
      var def=CONFIG.controls.defaults[a];
      if(!used[def])out[a]=def;
      else{
        for(var i=0;i<CONFIG.controls.order.length;i++){
          var cand=CONFIG.controls.defaults[
            CONFIG.controls.order[i]];
          if(!used[cand]){out[a]=cand;break;}
        }
      }
    }
    used[out[a]]=a;
  });
  return out;
}
function rebindKey(bindings,action,key){
  var clean=sanitizeKeyBindings(bindings);
  var k=normalizeKeyName(key);
  if(CONFIG.controls.order.indexOf(action)<0)
    return{ok:false,reason:"unknown-action",bindings:clean};
  if(!keyIsBindable(k))
    return{ok:false,reason:"reserved",bindings:clean};
  if(clean[action]===k)
    return{ok:true,swapped:null,bindings:clean};
  var other=null;
  CONFIG.controls.order.forEach(function(a){
    if(a!==action&&clean[a]===k)other=a;});
  if(other)clean[other]=clean[action]; /* troca, ninguém fica sem */
  clean[action]=k;
  return{ok:true,swapped:other,bindings:clean};
}
const KEY_LABELS={" ":"Espaço",shift:"Shift",control:"Ctrl",
  alt:"Alt",escape:"Esc",enter:"Enter",tab:"Tab",
  capslock:"Caps Lock",backspace:"Backspace",delete:"Delete",
  insert:"Insert",home:"Home",end:"End",pageup:"Page Up",
  pagedown:"Page Down",arrowup:"↑",arrowdown:"↓",
  arrowleft:"←",arrowright:"→"};
function keyLabel(k){
  var key=normalizeKeyName(k);
  if(KEY_LABELS[key])return KEY_LABELS[key];
  if(/^f\d+$/.test(key))return key.toUpperCase();
  return key.length===1?key.toUpperCase():key;
}
function applyKeyTokens(text,bindings){
  var b=sanitizeKeyBindings(bindings);
  return String(text).replace(/\{(\w+)\}/g,function(m,a){
    return b[a]?keyLabel(b[a]):m;});
}
function sanitizeWeaponSensValue(v){
  var n=+v;
  if(!isFinite(n)||n<=0)return CONFIG.weaponSens.default;
  return clamp(n,CONFIG.weaponSens.min,CONFIG.weaponSens.max);
}
function sanitizeWeaponSens(raw){
  var out={};
  CONFIG.stats.weaponKinds.forEach(function(kind){
    out[kind]=sanitizeWeaponSensValue(
      raw&&typeof raw==="object"?raw[kind]:undefined);});
  return out;
}
function weaponSensFactor(map,kind){
  return sanitizeWeaponSensValue(
    map&&typeof map==="object"?map[kind]:undefined);
}
function sanitizeTouchLayout(raw){
  var out={scale:CONFIG.touch.scaleDefault,
    opacity:CONFIG.touch.opacityDefault,positions:{}};
  if(!raw||typeof raw!=="object"||Array.isArray(raw))return out;
  var sc=+raw.scale;
  if(isFinite(sc)&&sc>0)out.scale=clamp(sc,
    CONFIG.touch.scaleMin,CONFIG.touch.scaleMax);
  var op=+raw.opacity;
  if(isFinite(op)&&op>0)out.opacity=clamp(op,
    CONFIG.touch.opacityMin,CONFIG.touch.opacityMax);
  if(raw.positions&&typeof raw.positions==="object"&&
     !Array.isArray(raw.positions)){
    CONFIG.touch.buttonIds.forEach(function(id){
      var pos=raw.positions[id];
      if(!pos||typeof pos!=="object")return;
      var x=+pos.x,y=+pos.y;
      if(!isFinite(x)||!isFinite(y))return;
      out.positions[id]={x:clamp(x,0,92),y:clamp(y,0,92)};
    });
  }
  return out;
}

/* Áudio espacial e trilha dinâmica (v1.3.1, item 48): funções
   puras. Convenção da câmera: yaw 0 olha pra -Z; frente =
   (-sin,-cos) e direita = (cos,-sin), a mesma do movimento.
   O panorama é a componente lateral normalizada; o ganho é 1
   até refDistance e cai em potência suave até o piso, com
   desconto atrás da cabeça. Altura entra amortecida: drone
   acima continua audível sem virar fonte distante. */
function sanitizeVolume(v,fallback){
  var n=+v;
  if(!isFinite(n))return clamp(isFinite(+fallback)?+fallback:1,0,1);
  return clamp(n,0,1);
}
function spatialAudioMix(source,listener,yaw){
  var cfg=CONFIG.audio.spatial;
  var sx=source&&isFinite(+source.x)?+source.x:0;
  var sz=source&&isFinite(+source.z)?+source.z:0;
  var sy=source&&isFinite(+source.y)?+source.y:0;
  var lx=listener&&isFinite(+listener.x)?+listener.x:0;
  var lz=listener&&isFinite(+listener.z)?+listener.z:0;
  var ly=listener&&isFinite(+listener.y)?+listener.y:0;
  var dx=sx-lx,dz=sz-lz,dy=(sy-ly)*0.45;
  var dist=Math.sqrt(dx*dx+dz*dz+dy*dy);
  if(dist<0.001)return{pan:0,gain:1,distance:0,behind:false};
  var sin=Math.sin(isFinite(+yaw)?+yaw:0);
  var cos=Math.cos(isFinite(+yaw)?+yaw:0);
  var right=(dx*cos-dz*sin)/dist;
  var forward=(-dx*sin-dz*cos)/dist;
  var gain=dist<=cfg.refDistance?1:
    (dist>=cfg.maxDistance?cfg.minGain:
      Math.pow(cfg.refDistance/dist,cfg.falloffPower));
  gain*=0.88+0.12*forward;
  return{pan:clamp(right*cfg.panStrength,-1,1),
    gain:clamp(gain,cfg.minGain,1),
    distance:Math.min(dist,cfg.maxDistance),
    behind:forward<-0.25};
}
/* intensidade-alvo da trilha por contexto. Pausa devolve a
   intensidade atual: o contexto de áudio está suspenso e a
   trilha não pode "esfriar" enquanto o jogador está no menu
   de pausa. Vida baixa manda mais que chefão. */
function musicIntensityFor(ctx,current){
  var m=CONFIG.audio.music;
  ctx=ctx||{};
  if(ctx.mode==="paused")
    return clamp(isFinite(+current)?+current:m.calm,0,1);
  if(ctx.mode==="menu")return m.calm;
  if(ctx.mode==="shop")return m.shop;
  if(ctx.mode==="over")return m.over;
  if(ctx.mode!=="playing")return m.calm;
  var hp=isFinite(+ctx.hp)?+ctx.hp:100;
  var maxHp=isFinite(+ctx.maxHp)&&+ctx.maxHp>0?+ctx.maxHp:100;
  if(hp<=30||hp/maxHp<=0.3)return m.lowHp;
  if(ctx.boss)return m.boss;
  if(hp<=45||hp/maxHp<=0.45)return 0.72;
  var threats=(+ctx.enemies||0)+(+ctx.queue||0);
  if(ctx.intermission||threats<=0)return m.shop;
  return m.combat;
}
function approachMusicIntensity(current,target,dt,seconds){
  var cur=clamp(isFinite(+current)?+current:0,0,1);
  var goal=clamp(isFinite(+target)?+target:cur,0,1);
  var step=isFinite(+dt)&&+dt>0?+dt:0;
  var span=isFinite(+seconds)&&+seconds>0?+seconds:
    CONFIG.audio.music.transitionSeconds;
  if(step<=0)return cur;
  var k=1-Math.exp(-step/(span/3));
  return clamp(cur+(goal-cur)*k,0,1);
}
/* camadas do agendador por intensidade: menu mantém baixo e
   acorde esparsos; combate liga arp/hat/caixa; chefão e vida
   baixa engrossam sem passar do teto de vozes (prioridade 0). */
function musicLayerState(intensity){
  var i=clamp(isFinite(+intensity)?+intensity:0,0,1);
  return{intensity:i,
    bass:0.55+0.65*i,
    arp:i<0.28?0.35:0.55+0.75*i,
    chord:0.9-0.35*i,
    kick:i>=0.22,
    snare:i>=0.42,
    hat:i>=0.34,
    heartbeat:i>=0.92,
    stepMul:1.12-0.24*i};
}

/* Modo história (v1.3.1, item 49): tabela literal + máquina de
   capítulos/progresso pura. Cada capítulo é uma onda conhecida
   (1..5) num mapa fixo, com objetivo da missão existente.
   Objetivo falhado repete o capítulo depois da loja; cumprido
   desbloqueia o próximo. O placar da história é próprio e
   separado por dificuldade, sem tocar nos outros modos. */
const STORY_CHAPTERS=[
  {chapter:1,wave:1,map:0,objective:"collect",target:3,
   title:"O plantão começa",
   objectiveText:"Colete 3 peças de reposição no datacenter",
   intro:"Cheguei e o núcleo já estava gritando. Antes de formatar qualquer coisa, preciso das peças de reposição — sem elas, o backup não sobe.",
   outro:"Peças na mão. O núcleo estabilizou por enquanto, mas o sinal da rua caiu junto. Vou descer antes que o bairro inteiro vire erro 404."},
  {chapter:2,wave:2,map:1,objective:"marked",target:3,
   title:"Rua sem sinal",
   objectiveText:"Elimine os 3 alvos marcados na Rua Neon",
   intro:"A Rua Neon está piscando igual monitor com cabo frouxo. Três bugs estão marcados na rede: derrubo eles e o sinal volta.",
   outro:"Sinal de volta. Do telhado veio um alerta do gerador — se ele cair, o datacenter apaga comigo dentro."},
  {chapter:3,wave:3,map:2,objective:"protect",target:1,
   title:"Gerador no telhado",
   objectiveText:"Proteja o gerador do telhado até limpar a onda",
   intro:"Vento, chuva e bug querendo morder o gerador. Clássico plantão de sexta. Ninguém encosta na minha energia.",
   outro:"Gerador inteiro. No painel apareceu um andar que não estava no mapa: laboratório de backup. Alguém escondeu uma cópia do sistema lá embaixo."},
  {chapter:4,wave:4,map:3,objective:"collect",target:4,
   title:"Laboratório de backup",
   objectiveText:"Colete 4 núcleos de backup no laboratório",
   intro:"Então era aqui que guardavam o backup. Quatro núcleos, cheiro de café velho e bug em todo canto. Recolho tudo antes do chefão acordar.",
   outro:"Backup completo na mochila. A porta do fundo abriu sozinha — e o que saiu de lá definitivamente não é um técnico."},
  {chapter:5,wave:5,map:3,objective:"boss",target:1,
   title:"O último backup",
   objectiveText:"Destrua o chefão no laboratório de backup",
   intro:"Ele quer o backup pra reescrever o datacenter do jeito dele. Não hoje. Chave na mão, pamonha no bolso e mira no núcleo.",
   outro:"Backup restaurado, datacenter respirando e pamonha ainda quente. Plantão encerrado — até o próximo bug, técnico."}
];
function storyChapterDef(chapter){
  var n=Math.floor(+chapter);
  if(!isFinite(n))n=1;
  n=clamp(n,1,STORY_CHAPTERS.length);
  return STORY_CHAPTERS[n-1];
}
function storyChapterForWave(wave){
  var n=Math.floor(+wave);
  for(var i=0;i<STORY_CHAPTERS.length;i++)
    if(STORY_CHAPTERS[i].wave===n)return STORY_CHAPTERS[i];
  return null;
}
function sanitizeStoryProgress(raw){
  var out={unlocked:1,selected:1,completed:false,completions:0,
    bestByDifficulty:{easy:0,normal:0,hard:0}};
  if(!raw||typeof raw!=="object"||Array.isArray(raw))return out;
  var unlocked=Math.floor(+raw.unlocked);
  if(isFinite(unlocked))
    out.unlocked=clamp(unlocked,1,STORY_CHAPTERS.length);
  out.completed=raw.completed===true;
  if(out.completed)out.unlocked=STORY_CHAPTERS.length;
  var selected=Math.floor(+raw.selected);
  out.selected=isFinite(selected)
    ?clamp(selected,1,out.unlocked):out.unlocked;
  out.completions=statCount(raw.completions,1000000);
  out.bestByDifficulty=sanitizeBestByDifficulty(
    raw.bestByDifficulty,0);
  return out;
}
function storyObjectiveMet(chapter,mission,waveCleared){
  var def=storyChapterDef(chapter);
  if(!waveCleared)return false;
  if(def.objective==="survive")return true;
  if(!mission||mission.failed)return false;
  if(def.objective==="boss")return !!mission.done;
  if(def.objective==="protect")
    return mission.coreHp>0&&!mission.failed;
  return !!mission.done||(+mission.progress||0)>=def.target;
}
function storyProgressAfterChapter(progress,chapter,score,
    difficulty,objectiveMet){
  var clean=sanitizeStoryProgress(progress);
  var def=storyChapterDef(chapter);
  var result={progress:clean,advanced:false,completedNow:false,
    nextChapter:def.chapter,unlockedNow:false};
  if(!objectiveMet)return result;
  result.advanced=true;
  if(def.chapter>=STORY_CHAPTERS.length){
    result.completedNow=!clean.completed;
    clean.completed=true;
    clean.unlocked=STORY_CHAPTERS.length;
    clean.selected=STORY_CHAPTERS.length;
    clean.completions=statCount(clean.completions+1,1000000);
    var diff=sanitizeDifficulty(difficulty);
    var pts=Math.floor(+score);
    if(isFinite(pts)&&pts>clean.bestByDifficulty[diff])
      clean.bestByDifficulty[diff]=Math.min(pts,1000000000);
    result.nextChapter=1; /* rejogar/menu; selected fica no 5 */
  }else{
    result.nextChapter=def.chapter+1;
    if(clean.unlocked<result.nextChapter){
      clean.unlocked=result.nextChapter;
      result.unlockedNow=true;
    }
    clean.selected=result.nextChapter;
  }
  result.progress=sanitizeStoryProgress(clean);
  return result;
}
function storyStartLoadout(chapter){
  var def=storyChapterDef(chapter);
  var before=def.chapter-1;
  return{score:before*CONFIG.story.startingScorePerChapter,
    grenades:3+Math.floor(before/2)*
      CONFIG.story.startingGrenadesPerTwoChapters,
    ability:clamp(35+before*
      CONFIG.story.startingAbilityPerChapter,0,100),
    reserveMul:1+before*CONFIG.story.reserveMulPerChapter};
}
