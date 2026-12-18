/* 03d · regras puras de PWA, IA em equipe, LOD e oclusao
   (divisao da secao 03 na v1.3.7). */
/* ===== v1.3.3 (itens 52–53): funções puras de PWA, IA em
   equipe, LOD e oclusão por zonas. Sem DOM/THREE: o autoteste
   (?smoke) e o tests/smoke.js exercitam as mesmas regras que o
   jogo usa ao vivo. ===== */
/* PWA só hospedado e no topo: file:// não tem service worker e
   iframe (jogo embutido) não deve buscar manifest — nesses dois
   casos o HTML solto segue jogável e zero-rede. */
function pwaShouldActivate(protocol,isTop){
  return !!isTop&&(protocol==="http:"||protocol==="https:");
}
function pwaCacheName(version){
  return CONFIG.pwa.cachePrefix+
    String(version||CONFIG.version).replace(/[^0-9A-Za-z.-]/g,"");
}
/* cenário de PWA (v1.3.6): regras puras compartilhadas pelo
   jogo, pelo autoteste e pela validação estática dos
   scripts em tests/. O service worker gerado carrega a
   mesma lista (src/pwa/sw.template.js) porque ele roda fora
   da página e não lê o CONFIG. */
function pwaPrecacheUrls(){
  return CONFIG.pwa.precache.slice();
}
function pwaPrecacheIsCritical(url){
  return CONFIG.pwa.precacheCritical.indexOf(url)>=0;
}
/* troca de versão: apaga só caches antigos do próprio jogo;
   cache de outro app na mesma origem nunca entra na lista */
function pwaCacheCleanupPlan(names,currentName,prefix){
  var plan={keep:[],remove:[]};
  var list=Array.isArray(names)?names:[];
  var pre=String(prefix||CONFIG.pwa.cachePrefix);
  for(var i=0;i<list.length;i++){
    var name=String(list[i]||"");
    if(name&&name!==currentName&&name.indexOf(pre)===0)
      plan.remove.push(name);
    else if(name)plan.keep.push(name);
  }
  return plan;
}
/* diagnóstico de precache/registro: texto curto e saneado,
   sem URL absoluta nem stack — é pra console/painel de
   desenvolvimento, não pra tela do jogador */
function pwaDiagnosticRecord(event,url,error){
  var msg=error&&error.message?error.message:
    (error?String(error):"");
  return{event:String(event||"pwa").slice(0,48),
    url:String(url||"").replace(/^https?:\/\/[^/]+/i,"")
      .slice(0,120),
    error:msg.replace(/\s+/g," ").slice(0,180),
    critical:pwaPrecacheIsCritical(url)};
}
/* itens esperados x presentes no cache (URLs absolutas do
   CacheStorage viram caminho relativo antes de comparar) */
function pwaCacheCoverage(entryUrls,expected){
  var have=(Array.isArray(entryUrls)?entryUrls:[]).map(
    function(u){
      var s=String(u||"").replace(/^https?:\/\/[^/]+/i,"");
      var q=s.indexOf("?");
      if(q>=0)s=s.slice(0,q);
      return s.charAt(0)==="/"?"./"+s.slice(1):s;
    });
  var want=Array.isArray(expected)?expected:pwaPrecacheUrls();
  var present=[],missing=[];
  want.forEach(function(url){
    var rel=url.replace(/^\.\//,"");
    var found=have.some(function(h){
      return h===url||h===rel||
        h.slice(-(rel.length+1))==="/"+rel;});
    (found?present:missing).push(url);
  });
  return{present:present,missing:missing,
    complete:missing.length===0};
}
/* papel de equipe: entre os papéis que o tipo pode exercer,
   escolhe o menos preenchido em relação ao teto — a onda nasce
   com pressão, flanco e cobertura em vez de 8 do mesmo papel.
   Empate resolve na ordem pressão > flanco > cobertura. */
function assignTeamRole(counts,eligible){
  var caps=CONFIG.enemies.team.caps;
  var order=["rusher","flanker","cover","shooter"];
  var best=null,bestRatio=Infinity;
  for(var i=0;i<order.length;i++){
    var role=order[i];
    if(eligible&&eligible.indexOf(role)<0)continue;
    var cap=caps[role]||1;
    var ratio=((counts&&counts[role])||0)/cap;
    if(ratio<bestRatio-1e-9){bestRatio=ratio;best=role;}
  }
  return best||"rusher";
}
function teamRoleLabel(role){
  if(role==="flanker")return "flank";
  if(role==="cover"||role==="shooter"||role==="sniper")
    return "cover";
  return "press";
}
/* flanco dividido: o próximo flanqueador vai pro lado com menos
   gente orbitando; empate mantém o sorteio de quem chama. */
function flankSideFor(leftCount,rightCount,fallback){
  if(leftCount<rightCount)return -1;
  if(rightCount<leftCount)return 1;
  return fallback<0?-1:1;
}
/* ponto do cerco espalhado por ângulo de ouro: quem pressiona
   não empilha no mesmo slot ao redor do jogador. */
function teamSlotAngle(index){
  var i=Math.max(0,Math.floor(+index)||0);
  return i*2.399963229728653;
}
/* cobertura avança quando a pressão já colou no jogador (ou ele
   está recarregando); senão segura o ponto e atira de lá. */
function coverShouldAdvance(pressNear,playerReloading){
  return !!playerReloading||
    (+pressNear||0)>=CONFIG.enemies.team.coverAdvancePressNear;
}
/* teto de mordidas simultâneas: justiça do cerco. */
function meleeTokenAvailable(activeAttackers){
  return (+activeAttackers||0)<
    CONFIG.enemies.team.meleeAttackersMax;
}
/* LOD por distância: 0 cheio, 1 sem detalhe miúdo, 2 longe
   (pose simples, sem sombra própria, animação a meia taxa).
   Qualidade baixa antecipa; chefão e distância inválida = 0. */
function lodLevelForDistance(dist,quality,isBoss){
  if(isBoss||!isFinite(+dist))return 0;
  var cfg=CONFIG.enemies.lod;
  var detail=quality==="low"?cfg.lowDetailDist:cfg.detailDist;
  var far=quality==="low"?cfg.lowFarDist:cfg.farDist;
  if(dist>=far)return 2;
  if(dist>=detail)return 1;
  return 0;
}
/* zona = mapa + quadrante em relação ao centro do mapa; serve
   pra oclusão e pro diagnóstico, sem depender de geometria. */
function zoneIdFor(map,x,z,centerX){
  var m=Math.max(0,Math.min(3,Math.floor(+map)||0));
  var east=(+x||0)>=(+centerX||0)?1:0;
  var south=(+z||0)>=0?1:0;
  return m*4+east*2+south;
}
/* decisão de oclusão: "skip" outro mapa (nem render nem
   update), "hidden" atrás de parede grossa longe (sem render,
   update reduzido), "full" o resto. Quem o jogador precisa ver
   — chefão, marcado, pavio, mira de atirador — nunca some. */
function occlusionDecision(opts){
  opts=opts||{};
  if(!opts.sameMap)return "skip";
  if(opts.boss||opts.marked||opts.fuse||opts.aiming)return "full";
  var cfg=CONFIG.enemies.occlusion;
  var dist=+opts.dist;
  if(!isFinite(dist))return "full";
  if(opts.wasHidden)
    return (!opts.hasLOS&&dist>cfg.showDist)?"hidden":"full";
  return (!opts.hasLOS&&dist>cfg.hideDist)?"hidden":"full";
}

/* Item 54, fatia 1 (v1.5.0): modding JSON declarativo.
   O arquivo do jogador nunca vira código nem entra no save:
   só nome curto + cinco multiplicadores numéricos, com
   formato/versão próprios, teto de bytes e clamp por campo.
   Campo desconhecido é ignorado e declarado; tipo errado,
   NaN/Infinity, formato/versão errados e JSON quebrado
   recusam o mod inteiro (nada aplica pela metade). */
function modMultiplierKeys(){
  return ["weaponDamage","enemyHp","enemySpeed",
    "enemyDamage","score"];
}
function defaultModConfig(){
  return {format:CONFIG.item54.modding.format,
    version:CONFIG.item54.modding.version,name:"",
    multipliers:{weaponDamage:1,enemyHp:1,enemySpeed:1,
      enemyDamage:1,score:1},active:false};
}
function sanitizeModName(value){
  var name=String(value==null?"":value)
    .replace(/[\u0000-\u001f\u007f]/g," ")
    .replace(/\s+/g," ").trim();
  return name.slice(0,CONFIG.item54.modding.nameMax);
}
function modConfigIsActive(config){
  if(!config||!config.multipliers)return false;
  return modMultiplierKeys().some(function(key){
    return +config.multipliers[key]!==1;
  });
}
function cloneModConfig(config){
  var clean=sanitizeModConfig(config);
  return clean.ok?clean.config:defaultModConfig();
}
function sanitizeModConfig(raw){
  var cfg=CONFIG.item54.modding;
  if(!raw||typeof raw!=="object"||Array.isArray(raw))
    return {ok:false,error:"Mod inválido: a raiz precisa ser um objeto JSON."};
  if(raw.format!==cfg.format)
    return {ok:false,error:"Formato não reconhecido. Use \"format\": \""+cfg.format+"\"."};
  if(raw.version!==cfg.version)
    return {ok:false,error:"Versão de mod não suportada: use \"version\": "+cfg.version+"."};
  if(!raw.multipliers||typeof raw.multipliers!=="object"||
     Array.isArray(raw.multipliers))
    return {ok:false,error:"Mod inválido: falta o objeto \"multipliers\"."};
  var warnings=[],out=defaultModConfig();
  out.name=sanitizeModName(raw.name)||"Mod sem nome";
  Object.keys(raw).forEach(function(key){
    if(["format","version","name","multipliers"].indexOf(key)<0)
      warnings.push("campo ignorado: "+key);
  });
  var keys=modMultiplierKeys();
  Object.keys(raw.multipliers).forEach(function(key){
    if(keys.indexOf(key)<0)
      warnings.push("multiplicador ignorado: "+key);
  });
  for(var i=0;i<keys.length;i++){
    var key=keys[i],value=raw.multipliers[key];
    if(value===undefined)continue;
    if(typeof value!=="number"||!isFinite(value))
      return {ok:false,error:"Multiplicador \""+key+"\" precisa ser um número finito."};
    var lim=cfg.limits[key];
    var clamped=Math.max(lim[0],Math.min(lim[1],value));
    if(clamped!==value)
      warnings.push(key+" limitado a "+clamped+"x (faixa "+lim[0]+"–"+lim[1]+"x)");
    out.multipliers[key]=clamped;
  }
  out.active=modConfigIsActive(out);
  return {ok:true,config:out,warnings:warnings};
}
function parseModConfig(text){
  var rawText=String(text==null?"":text);
  if(!rawText.trim())
    return {ok:false,error:"Cole um JSON de mod ou preencha o modelo primeiro."};
  if(rawText.length>CONFIG.item54.modding.maxBytes)
    return {ok:false,error:"Mod grande demais: limite de "+CONFIG.item54.modding.maxBytes+" caracteres."};
  var parsed=null;
  try{parsed=JSON.parse(rawText);}
  catch(e){return {ok:false,error:"JSON inválido: confira vírgulas, aspas e chaves."};}
  return sanitizeModConfig(parsed);
}
function modMultiplierLabel(key){
  return {weaponDamage:"dano das armas",enemyHp:"vida dos inimigos",
    enemySpeed:"velocidade dos inimigos",
    enemyDamage:"dano dos inimigos",score:"pontos"}[key]||key;
}
function modConfigSummary(config){
  var clean=cloneModConfig(config);
  if(!clean.active)return "nenhum mod ativo (multiplicadores em 1x)";
  var parts=[];
  modMultiplierKeys().forEach(function(key){
    var value=clean.multipliers[key];
    if(value!==1)parts.push(modMultiplierLabel(key)+" "+
      String(value).replace(".",",")+"x");
  });
  return clean.name+": "+parts.join(" · ");
}
function modTemplateText(){
  return JSON.stringify(CONFIG.item54.modding.template,null,2);
}
/* apresentação pura: só decide a camada visual; estado do
   jogo, Pointer Lock, entrada e renderização não participam */
function presentationLayerState(enabled,state){
  var on=!!enabled;
  return {enabled:on,showChrome:on&&state==="playing",
    hideHud:on&&state==="playing",
    hideTouch:on&&state==="playing"};
}

/* Item 54, fatia 2 (v1.5.1): procedural semeado, regras
   puras. A seed do layout é a seed da partida (runSeed) —
   código BH2 carrega a seed, então quem aceita o desafio
   joga no MESMO layout; no desafio do dia a seed sai da
   data (igual pra todo mundo naquele dia, como a fila);
   tutorial devolve null = layout original, sem variação.
   O layout só reposiciona barris/vidros que já existem
   (instanciados na v1.4.8): nenhum objeto, colisor ou draw
   novo nasce aqui. */
function layoutSeedForRun(mode,seed,dateKey,tutorial){
  if(tutorial)return null;
  if(mode==="daily")
    return dailySeed("layout-daily:"+String(dateKey||""));
  return (+seed)>>>0;
}
/* código curto do layout (feed/pausa/diagnóstico): mesma
   seed+mapa, mesmo código em qualquer aparelho */
function layoutVariantCode(seed,map){
  if(seed===null||seed===undefined)return "ORIGINAL";
  var h=dailySeed("layout:"+((+seed)>>>0)+":"+
    (Math.floor(+map)||0));
  var code=h.toString(36).toUpperCase();
  while(code.length<5)code="0"+code;
  return "L-"+code.slice(-5);
}
function layoutAabbOverlap(ax,az,ahw,ahd,bx,bz,bhw,bhd,pad){
  return Math.abs(ax-bx)<ahw+bhw+pad&&
    Math.abs(az-bz)<ahd+bhd+pad;
}
/* layout de um mapa: items = [{kind,x,z,hw,hd,movable}] na
   ordem fixa de construção, obstacles = colisores estáticos
   do mapa [{x,z,hw,hd}], zones = [{x,z,r}] (portal, objetivo,
   elevador, pad). Devolve [{dx,dz}] alinhado com items.
   Candidato sorteado em anel (raio mínimo pra variação ser
   visível) e validado: dentro da arena, longe das zonas,
   sem encostar em obstáculo nem em item já colocado. Sem
   candidato válido em `attempts` tentativas, o item fica
   onde nasceu (dx=dz=0) — posição original é sempre segura.
   Vidro de fachada (Rua Neon) entra com movable=false: ele
   pertence ao prédio, não à arena. */
function proceduralLayout(seed,map,centerX,items,obstacles,zones){
  var cfg=CONFIG.item54.procedural;
  var rng=mulberry32(dailySeed("layout:"+((+seed)>>>0)+":"+
    (Math.floor(+map)||0)));
  var cx=+centerX||0;
  var placed=[];
  return (items||[]).map(function(item){
    var hw=Math.abs(+item.hw)||0.5,hd=Math.abs(+item.hd)||0.5;
    if(!item.movable){
      placed.push({x:item.x,z:item.z,hw:hw,hd:hd});
      return {dx:0,dz:0};
    }
    var range=item.kind==="glass"?cfg.glassOffset
      :cfg.barrelOffset;
    for(var attempt=0;attempt<cfg.attempts;attempt++){
      var angle=rng()*Math.PI*2;
      var radius=range[0]+(range[1]-range[0])*rng();
      var x=item.x+Math.cos(angle)*radius;
      var z=item.z+Math.sin(angle)*radius;
      if(Math.abs(x-cx)>cfg.bounds-hw||
         Math.abs(z)>cfg.bounds-hd)continue;
      var ok=true,i;
      for(i=0;i<(zones||[]).length&&ok;i++){
        var zn=zones[i],zdx=x-zn.x,zdz=z-zn.z;
        if(zdx*zdx+zdz*zdz<zn.r*zn.r)ok=false;
      }
      for(i=0;i<(obstacles||[]).length&&ok;i++){
        var ob=obstacles[i];
        if(layoutAabbOverlap(x,z,hw,hd,ob.x,ob.z,
          Math.abs(+ob.hw)||0,Math.abs(+ob.hd)||0,
          cfg.obstaclePad))ok=false;
      }
      for(i=0;i<placed.length&&ok;i++){
        var pl=placed[i];
        if(layoutAabbOverlap(x,z,hw,hd,pl.x,pl.z,
          pl.hw,pl.hd,cfg.placedPad))ok=false;
      }
      if(!ok)continue;
      placed.push({x:x,z:z,hw:hw,hd:hd});
      return {dx:x-item.x,dz:z-item.z};
    }
    placed.push({x:item.x,z:item.z,hw:hw,hd:hd});
    return {dx:0,dz:0};
  });
}
/* validação do resultado que volta do worker (fatia 2):
   thread é otimização, não fonte de verdade — resposta
   fora do formato esperado é descartada e o cálculo
   síncrono idêntico assume. Plano: onda certa, fila de
   tipos curtos, total coerente, teto dentro do cap.
   Layout: um offset finito por item, dentro do raio
   máximo configurado (+folga de arredondamento). */
function validWavePlanResult(plan,wave){
  if(!plan||typeof plan!=="object")return false;
  if(plan.wave!==Math.max(1,Math.floor(+wave)||1))return false;
  if(!Array.isArray(plan.queue)||!plan.queue.length||
     plan.queue.length>240)return false;
  if(plan.total!==plan.queue.length)return false;
  if(!(plan.cap>=1&&plan.cap<=CONFIG.caps.enemies))return false;
  for(var i=0;i<plan.queue.length;i++){
    var type=plan.queue[i];
    if(typeof type!=="string"||!type||type.length>16)
      return false;
  }
  if(plan.eventId!==null&&plan.eventId!==undefined&&
     !CONFIG.waves.events[plan.eventId])return false;
  return true;
}
function validLayoutResult(offsets,count){
  if(!Array.isArray(offsets)||offsets.length!==count)
    return false;
  var cfg=CONFIG.item54.procedural;
  var maxR=Math.max(cfg.barrelOffset[1],cfg.glassOffset[1])+0.01;
  for(var i=0;i<offsets.length;i++){
    var o=offsets[i];
    if(!o||!isFinite(+o.dx)||!isFinite(+o.dz))return false;
    if(Math.sqrt(o.dx*o.dx+o.dz*o.dz)>maxR)return false;
  }
  return true;
}

/* Item 54, fatia 3 (v1.5.2): coop local, regras puras.
   Tela compartilhada: a câmera continua sendo a do P1 e o
   P2 é um avatar no mundo — tela dividida dobraria os
   passes de render e quebraria a meta de draws da v1.4.9.
   O P2 move relativo à câmera do P1 (setas ou analógico do
   segundo controle), mira na direção do movimento/analógico
   direito e o tiro trava no inimigo mais próximo dentro do
   alcance e do cone — assistência declarada, porque sem
   câmera própria não há mira fina. Balanceamento: inimigo
   com +35% de vida e uma fração deles mirando o P2; a fila
   da onda (seed) não muda, então procedural/BH2/dia seguem
   determinísticos — coop só não entra em código BH2. */
function coopEnemyHpMul(coopOn){
  return coopOn?CONFIG.item54.coop.enemyHpMul:1;
}
/* quem o inimigo persegue: sorteio no nascimento (fração
   declarada mira o P2); sem coop ou com P2 caído, P1 sempre.
   Chefão fica no P1: a luta dele é desenhada pra câmera. */
function coopTargetFor(roll,coopOn,isBoss){
  if(!coopOn||isBoss)return 1;
  var r=isFinite(+roll)?+roll:1;
  return r<CONFIG.item54.coop.targetShare?2:1;
}
/* entrada do P2 no teclado: setas movem (relativo à câmera),
   teclas declaradas atiram/dash/pulam; se o P1 remapeou
   alguma ação pra uma delas, a ação do P1 vence e a tecla
   do P2 desliga (mesma regra do T do tutorial). */
function coopKeysInput(keyState,bindings){
  var ks=keyState||{};
  var taken={};
  if(bindings)Object.keys(bindings).forEach(function(a){
    taken[bindings[a]]=true;});
  var keys=CONFIG.item54.coop.keys;
  var ix=(ks["arrowright"]?1:0)-(ks["arrowleft"]?1:0);
  var iz=(ks["arrowdown"]?1:0)-(ks["arrowup"]?1:0);
  var len=Math.sqrt(ix*ix+iz*iz);
  if(len>1){ix/=len;iz/=len;len=1;}
  return{ix:ix,iz:iz,len:len,
    fire:!!ks[keys.fire]&&!taken[keys.fire],
    dash:!!ks[keys.dash]&&!taken[keys.dash],
    jump:!!ks[keys.jump]&&!taken[keys.jump]};
}
/* alvo do tiro do P2: inimigo vivo mais próximo dentro do
   alcance e do cone da mira; encostado (<=2,5 m) acerta
   mesmo fora do cone. list = [{x,z,alive}] já filtrado de
   mapa; devolve o índice ou -1. Linha de visão é conferida
   por quem chama (colisores moram fora da regra pura). */
function coopAimIndex(px,pz,aimX,aimZ,list){
  var cfg=CONFIG.item54.coop;
  var al=Math.sqrt(aimX*aimX+aimZ*aimZ);
  if(al<0.001)return -1;
  aimX/=al;aimZ/=al;
  var best=-1,bestD=Infinity;
  for(var i=0;i<(list||[]).length;i++){
    var e=list[i];
    if(!e||!e.alive)continue;
    var dx=e.x-px,dz=e.z-pz;
    var d=Math.sqrt(dx*dx+dz*dz);
    if(d>cfg.fireRange||d>=bestD)continue;
    if(d>2.5&&(dx*aimX+dz*aimZ)/d<0.35)continue;
    best=i;bestD=d;
  }
  return best;
}
/* queda e retorno do P2: contagem desce mais rápido com o
   P1 por perto (reviver por proximidade); devolve o tempo
   restante depois de dt segundos. */
function coopDownTick(remaining,dt,p1Dist){
  var cfg=CONFIG.item54.coop;
  var mul=(isFinite(+p1Dist)&&p1Dist<=cfg.reviveRadius)
    ?cfg.reviveSpeedMul:1;
  return Math.max(0,(+remaining||0)-Math.max(0,+dt||0)*mul);
}
function coopRespawnHp(maxHp){
  var m=isFinite(+maxHp)&&+maxHp>0?+maxHp
    :CONFIG.item54.coop.maxHp;
  return Math.max(1,Math.round(
    m*CONFIG.item54.coop.respawnHpFrac));
}
/* regeneração fora de combate: só depois do atraso sem
   dano e nunca acima do teto nem com o P2 caído. */
function coopRegenHp(hp,maxHp,secondsSinceDamage,dt){
  var cfg=CONFIG.item54.coop;
  var cur=isFinite(+hp)?+hp:0;
  if(cur<=0||secondsSinceDamage<cfg.regenDelay)return cur;
  return Math.min(maxHp,cur+cfg.regenPerSecond*
    Math.max(0,+dt||0));
}
