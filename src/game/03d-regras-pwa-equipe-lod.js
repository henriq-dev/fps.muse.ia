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
