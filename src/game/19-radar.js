/* ============ 19 · RADAR ============ */
var radarCtx=$("radar").getContext("2d"),radarSweep=0;
function drawRadar(dt){
  var g=radarCtx,S=236,C=S/2,R=C-8;
  var pal=accessibilityPalette(settings.colorblind);
  radarSweep+=dt*1.7;
  g.clearRect(0,0,S,S);
  g.strokeStyle=pal.radarRing;g.lineWidth=2;
  for(var ri=0;ri<3;ri++){
    var rr=ri===0?R:(ri===1?R*0.66:R*0.33);
    g.beginPath();g.arc(C,C,rr,0,Math.PI*2);g.stroke();}
  g.strokeStyle=pal.radarCross;
  g.beginPath();g.moveTo(C-R,C);g.lineTo(C+R,C);g.moveTo(C,C-R);g.lineTo(C,C+R);g.stroke();
  var grad=g.createConicGradient?g.createConicGradient(radarSweep,C,C):null;
  if(grad){
    grad.addColorStop(0,pal.radarSweep0);
    grad.addColorStop(0.14,pal.radarSweep1);
    grad.addColorStop(1,pal.radarSweep1);
    g.fillStyle=grad;g.beginPath();g.arc(C,C,R,0,Math.PI*2);g.fill();
  }
  /* seno/cosseno uma vez por desenho, não por ponto (v1.1.0) */
  var sin=Math.sin(player.yaw),cos=Math.cos(player.yaw);
  /* forma além da cor (v1.2.4): no preset, inimigo é triângulo
     laranja, pamonha losango amarelo, café círculo azul e peça
     quadrado roxo — dá pra distinguir mesmo sem enxergar a cor.
     No modo normal tudo continua círculo, como sempre. */
  function plot(wx,wz,color,size,shape,stroke){
    var dx=wx-player.pos.x,dz=wz-player.pos.z;
    var rx=dx*cos-dz*sin,rz=dx*sin+dz*cos;
    var scale=R/34;
    var px=C+rx*scale,py=C+rz*scale;
    var d=Math.sqrt((px-C)*(px-C)+(py-C)*(py-C));
    if(d>R-5){px=C+(px-C)/d*(R-5);py=C+(py-C)/d*(R-5);}
    g.fillStyle=color;g.beginPath();
    if(shape==="triangle"){
      g.moveTo(px,py-size-1);g.lineTo(px-size,py+size);
      g.lineTo(px+size,py+size);g.closePath();
    }else if(shape==="diamond"){
      g.moveTo(px,py-size-1);g.lineTo(px+size,py);
      g.lineTo(px,py+size+1);g.lineTo(px-size,py);g.closePath();
    }else if(shape==="square"){
      g.rect(px-size*0.85,py-size*0.85,size*1.7,size*1.7);
    }else{
      g.arc(px,py,size,0,Math.PI*2);
    }
    g.fill();
    if(stroke){
      g.strokeStyle=stroke;g.lineWidth=2.2;g.stroke();
    }
  }
  for(var pi=0;pi<pickups.length;pi++){
    var pk=pickups[pi];
    plot(pk.x,pk.z,pal.pickupCss[pk.type]||pal.pickupCss.coffee,
      pk.type==="piece"?5:4.5,
      settings.colorblind
        ?(pk.type==="pamonha"?"diamond"
          :(pk.type==="piece"?"square":"circle"))
        :"circle");
  }
  for(var ei=0;ei<enemies.length;ei++){
    var en=enemies[ei];
    if(en.state==="dying")continue;
    /* invisível camuflado não aparece no radar (v1.2.8) */
    if(en.cloaked)continue;
    var big=en.boss||en.type==="brute"||en.type==="brutesupreme";
    plot(en.pos.x,en.pos.z,
      settings.colorblind&&big?pal.radarBrute
        :radarEnemyColor(en.type,settings.colorblind),
      (settings.colorblind
        ?(big?7:(en.type==="virusMini"?4:5))
        :(en.type==="brute"?7:(en.type==="virusMini"?4:5)))+
        (en.elite?1.5:0),
      settings.colorblind?"triangle":"circle",
      en.elite?(settings.colorblind?"#cc79a7":"#ffd34d")
        :(settings.colorblind&&en.marked?"#cc79a7"
          :(settings.colorblind&&big?"#ffffff":null)));
  }
  /* coop local (v1.5.2): P2 no radar como quadrado violeta
     (azul no daltônico), forma distinta de inimigo/pickup */
  if(typeof runCoopActive==="function"&&runCoopActive())
    plot(coopP2.pos.x,coopP2.pos.z,
      settings.colorblind?"#56b4e9":"#a78bfa",6,"square",
      coopP2.downed?"#ef4444":"#ffffff");
  /* jogador no centro, apontando pra cima */
  g.fillStyle=pal.radarPlayer;
  g.beginPath();g.moveTo(C,C-10);g.lineTo(C-6.5,C+7);g.lineTo(C+6.5,C+7);g.closePath();g.fill();
  if(settings.colorblind){
    g.strokeStyle="#0072b2";g.lineWidth=2;g.stroke();
  }
}
/* Indicadores de borda (v1.3.9): ameaça fora de tela e pickup
   importante fora de tela, no mesmo ritmo do radar (~11 Hz).
   Pool fixo de 7 nós (5 ameaças + 2 pickups, CONFIG.hud.edge);
   seleção/posição são regras puras da seção 03. Invisível
   camuflado NÃO aparece (igual ao radar); pickup comum só entra
   quando importa agora. Fora de "playing" tudo some. */
var edgeMarkerTimer=0,edgeMarkersVisible=0;
function hideEdgeMarkers(){
  edgeMarkersVisible=0;
  for(var i=0;i<HUD_EL.edgeMarkers.length;i++){
    var el=HUD_EL.edgeMarkers[i];
    if(el)hudClass("edgeClass"+i,el,"edgeMarker");
  }
}
function updateEdgeMarkers(dt,force){
  edgeMarkerTimer+=dt||0;
  if(!force&&edgeMarkerTimer<CONFIG.hud.edge.updateSeconds)return;
  edgeMarkerTimer=0;
  if(mode!=="playing"||tutorialRun){
    hideEdgeMarkers();return;}
  var width=window.innerWidth||1280,height=window.innerHeight||720;
  var landscape=width>height;
  var viewport={width:width,height:height,
    insetX:isTouch?62:48,
    insetTop:landscape&&height<=430?112:(landscape?96:150),
    insetBottom:landscape&&height<=430?84:(isTouch?132:96)};
  var halfFov=halfHorizontalFov(camera.fov,width/Math.max(1,height));
  var candidates=[];
  for(var ei=0;ei<enemies.length;ei++){
    var e=enemies[ei];
    if(e.state==="dying"||e.cloaked||e.tutorialTarget)continue;
    var dx=e.pos.x-player.pos.x,dz=e.pos.z-player.pos.z;
    var dist=Math.sqrt(dx*dx+dz*dz);
    var priorityThreat=!!(e.boss||e.elite||e.marked);
    var range=priorityThreat?CONFIG.hud.edge.priorityRange
      :CONFIG.hud.edge.threatRange;
    var rel=relativeBearing(dx,dz,player.yaw);
    var layout=edgeMarkerLayout(rel,dist,halfFov,viewport,range);
    if(!layout.visible)continue;
    var cand={kind:"threat",type:e.type,dist:dist,rel:rel,
      boss:!!e.boss,elite:!!e.elite,marked:!!e.marked,
      layout:layout};
    cand.priority=threatMarkerPriority(cand);
    candidates.push(cand);
  }
  var w=curW();
  var pickupState={hp:player.hp,maxHp:player.maxHp,
    missionType:mission?mission.type:null,
    missionDone:!!(mission&&mission.done),
    ammoRatio:Math.min(w.ammo/Math.max(1,w.mag),
      w.reserve/90),
    abilityCharge:abilityCharge};
  for(var pi=0;pi<pickups.length;pi++){
    var p=pickups[pi];
    var importance=pickupMarkerImportance(p.type,pickupState);
    if(importance<=0)continue;
    var pdx=p.x-player.pos.x,pdz=p.z-player.pos.z;
    var pdist=Math.sqrt(pdx*pdx+pdz*pdz);
    var prel=relativeBearing(pdx,pdz,player.yaw);
    var playout=edgeMarkerLayout(prel,pdist,halfFov,viewport,
      CONFIG.hud.edge.pickupRange);
    if(!playout.visible)continue;
    candidates.push({kind:"pickup",type:p.type,dist:pdist,rel:prel,
      priority:importance+clamp(1-pdist/
        CONFIG.hud.edge.pickupRange,0,1)*12,
      layout:playout});
  }
  var chosen=selectEdgeMarkers(candidates);
  edgeMarkersVisible=chosen.length;
  for(var mi=0;mi<HUD_EL.edgeMarkers.length;mi++){
    var el=HUD_EL.edgeMarkers[mi];
    if(!el)continue;
    var c=chosen[mi];
    if(!c){hudClass("edgeClass"+mi,el,"edgeMarker");continue;}
    hudClass("edgeClass"+mi,el,"edgeMarker on"+
      (c.kind==="pickup"?" pickup":"")+(c.boss?" boss":""));
    el.style.transform="translate("+c.layout.x.toFixed(1)+"px,"+
      c.layout.y.toFixed(1)+"px)";
    el.style.opacity=c.layout.opacity.toFixed(2);
    var glyph=el.children[0],distEl=el.children[1];
    hudText("edgeGlyph"+mi,glyph,c.kind==="pickup"
      ?pickupMarkerGlyph(c.type):"▲");
    glyph.style.transform=c.kind==="pickup"?"none"
      :"rotate("+c.layout.angleDeg.toFixed(1)+"deg)";
    hudText("edgeDist"+mi,distEl,Math.max(1,Math.round(c.dist))+"m");
  }
}

