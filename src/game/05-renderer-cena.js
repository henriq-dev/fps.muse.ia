/* ============ 05 · RENDERER E CENA ============ */
const ARENA=CONFIG.world.arenaHalf; /* metade do lado jogável */
const STREET_X=CONFIG.world.streetCenterX; /* centro do mapa 2 (rua neon) */
const ROOF_X=CONFIG.world.roofCenterX; /* centro do mapa 3 (telhado, v1.1.9) */
const LAB_X=CONFIG.world.labCenterX; /* centro do mapa 4 (laboratório, v1.3.1) */
var currentMap=0; /* 0 datacenter · 1 rua · 2 telhado · 3 laboratório */
const MAP_NAMES=["DATACENTER NEON","RUA NEON","TELHADO DO DATACENTER",
  "LABORATÓRIO DE BACKUP"];
/* Pacote visual 1 (v1.4.3): regras puras (autoteste extrai daqui).
   Classe física, assinatura do mapa e perfil de impacto moram no
   CONFIG; estas funções só resolvem nome/índice com fallback
   seguro, sem tocar cena nem estado. */
function materialClassDef(name){
  return CONFIG.visual.materialClasses[name]||null;
}
function mapVisualDef(map){
  var list=CONFIG.visual.maps;
  var i=Math.floor(+map);
  if(!isFinite(i))i=0;
  return list[clamp(i,0,list.length-1)];
}
function impactProfileFor(kind){
  return CONFIG.visual.impact[kind]||CONFIG.visual.impact.metal;
}
function decalWithinCap(count){
  return count>=0&&count<=CONFIG.visual.decalCapPerMap;
}
/* Pacote visual 2 (v1.4.4): regras puras de leitura de combate.
   Estágio de dano, visual de fase do chefão, perfil de efeito
   por arma e silhueta moram no CONFIG.visual2; aqui só resolução
   com fallback seguro (autoteste extrai daqui, sem cena). */
function enemyDamageStage(hp,maxHp){
  if(!(maxHp>0)||!isFinite(+hp))return 0;
  var pct=clamp(+hp/maxHp,0,1),th=CONFIG.visual2.damage.thresholds;
  if(pct<=th[2])return 3;
  if(pct<=th[1])return 2;
  if(pct<=th[0])return 1;
  return 0;
}
function enemyDamageVisualFor(stage){
  var d=CONFIG.visual2.damage;
  var s=clamp(Math.floor(+stage)||0,0,3);
  return{stage:s,darken:d.darken[s],
    crackEmissive:d.crackEmissive[s],
    crackIntensity:d.crackIntensity[s],
    sparkRate:d.sparkRate[s],
    smoke:s>=d.smokeFromStage,
    flicker:s>=d.flickerFromStage};
}
/* fumaça/faísca cortam primeiro na qualidade baixa: o estágio
   continua legível pelo escurecimento e pelo ritmo das luzes */
function enemyDamageFxScale(quality){
  return quality==="low"?0.35:(quality==="med"?0.7:1);
}
function bossPhaseVisualFor(phase,colorblind){
  var table=colorblind?CONFIG.visual2.bossPhaseVisualColorblind
    :CONFIG.visual2.bossPhaseVisual;
  return table[phase]||null;
}
function weaponFxProfileFor(kind){
  return CONFIG.visual2.weaponFx[kind]||
    CONFIG.visual2.weaponFx.rifle;
}
function weaponFxCountFor(base,quality){
  var n=Math.max(0,Math.floor(+base)||0);
  if(quality==="low")return Math.ceil(n/3);
  if(quality==="med")return Math.ceil(n*0.65);
  return n;
}
function silhouetteFor(type){
  return CONFIG.visual2.silhouette[type]||null;
}
function lowAmmoVisual(ammo,mag){
  if(!(mag>0)||!isFinite(+ammo))return false;
  return +ammo<=Math.max(1,Math.floor(mag*CONFIG.visual2.lowAmmoRatio));
}
/* Pacote visual 3 (v1.4.5): regras puras de atmosfera/cenário.
   Perfil por mapa, tetos por qualidade, pose lenta do menu e
   especificação determinística das torres moram aqui/CONFIG; a
   construção da cena só consome estes valores. Seed fixa evita
   skyline mudando a cada abertura e permite testar variação sem
   navegador. */
function atmosphereProfileFor(map,colorblind){
  var list=colorblind?CONFIG.visual3.mapsColorblind:
    CONFIG.visual3.maps;
  var i=Math.floor(+map);
  if(!isFinite(i))i=0;
  return list[clamp(i,0,list.length-1)];
}
function atmosphereQualityFor(quality){
  var q=quality==="low"||quality==="med"?quality:"high";
  return{quality:q,
    dynamicCap:CONFIG.visual3.dynamicCapPerMap[q],
    clouds:CONFIG.visual3.cloudCap[q],
    vapor:CONFIG.visual3.vaporCap[q],
    drones:CONFIG.visual3.droneCap[q],
    ripples:CONFIG.visual3.rippleCap[q],
    rain:q!=="low",puddleShimmer:q!=="low"};
}
function atmosphereDynamicDraws(map,quality){
  var q=atmosphereQualityFor(quality);
  if(q.quality==="low")return q.clouds+2; /* nuvem+neblina+lua */
  var n=q.clouds+1+q.vapor+1+1+1+1; /* +neblina/lua/tela/sirene/cabo */
  n+=q.quality==="high"?2:1; /* ventiladores */
  if(q.drones>0)n+=2; /* corpo instanciado + luzes */
  if(map===1||map===2)n+=q.quality==="high"?2:1; /* poça */
  return n;
}
function seededRandom(seed){
  /* splitmix32: seeds vizinhas (torre i/i+1, papel i/i+1)
     divergem já no primeiro sorteio; sem isso fachada, altura
     e posição repetem em bloco */
  var state=(Math.floor(Math.abs(+seed)||1)*0x9e3779b9)>>>0;
  return function(){
    state=(state+0x9e3779b9)>>>0;
    var z=state;
    z=Math.imul(z^(z>>>16),0x21f0aaad);
    z=Math.imul(z^(z>>>15),0x735a2d97);
    return ((z^(z>>>15))>>>0)/4294967296;
  };
}
function backdropTowerSpec(map,index){
  var rnd=seededRandom(1405+(map+1)*1009+(index+1)*97);
  var layer=index%3;
  return{layer:layer,variant:Math.floor(rnd()*3),
    angle:(index/Math.max(1,CONFIG.visual3.backdropTowerCapPerMap))*
      Math.PI*2+(rnd()-0.5)*0.16,
    distance:68+layer*17+rnd()*13,
    width:8+rnd()*11,depth:8+rnd()*10,
    height:13+layer*7+rnd()*24,
    rotation:(rnd()-0.5)*0.7,antenna:rnd()<0.42,
    panel:rnd()<0.3,beacon:rnd()<0.55,
    chimney:rnd()<0.24};
}
function atmosphereWithinCaps(map,towers,nearDetails,dynamic,quality){
  var q=atmosphereQualityFor(quality);
  return map>=0&&map<4&&
    towers<=CONFIG.visual3.backdropTowerCapPerMap&&
    nearDetails<=CONFIG.visual3.nearDetailCapPerMap&&
    dynamic<=q.dynamicCap;
}
function menuCameraPose(t,reduced){
  var cfg=CONFIG.visual3.menu;
  var speed=reduced?cfg.reducedSpeed:cfg.cameraSpeed;
  var ang=(+t||0)*speed;
  return{angle:ang,x:Math.cos(ang)*cfg.cameraRadius,
    y:cfg.cameraHeight+(reduced?0:Math.sin((+t||0)*0.23)*1.6),
    z:Math.sin(ang)*cfg.cameraRadius,lookY:2.1,fov:66};
}
function puddleRipplePhase(t,seed){
  var v=((+t||0)*0.55+(+seed||0))%1;
  return v<0?v+1:v;
}
/* Pacote visual 4 (v1.4.6): regras puras de otimização/perfis.
   Perfil gráfico, bloom seletivo, distância de sombra, partícula
   por função e vinheta contextual moram no CONFIG.visual4; aqui
   só resolução com fallback seguro (autoteste extrai daqui). */
function graphicsProfileFor(quality,touch,software){
  if(quality==="low"||quality==="med")return quality;
  /* ultra é o alto em desktop de verdade: toque ou WebGL por
     software ficam no alto comum, sem sombra 2048 nem feixe
     extra pesando onde não há GPU pra isso */
  return(!touch&&!software)?"ultra":"high";
}
function graphicsProfileDef(name){
  return CONFIG.visual4.profiles[name]||
    CONFIG.visual4.profiles.high;
}
/* bloom só com perfil que tem pós, opção do jogador ligada e
   folga do adaptativo; qualquer um desligando, desliga */
function bloomAllowedFor(profileName,userBloom,adaptiveBloom){
  return graphicsProfileDef(profileName).bloom&&
    userBloom!==false&&adaptiveBloom!==false;
}
function shadowDistanceFor(profileName,boss){
  if(boss)return Infinity; /* chefão mantém sombra real */
  var d=CONFIG.visual4.shadowDist[profileName];
  return d===undefined?CONFIG.visual4.shadowDist.high:d;
}
function particleKindFor(kind){
  return CONFIG.visual4.particleKinds[kind]||
    CONFIG.visual4.particleKinds.spark;
}
function fxVignetteFor(event,reduced){
  var v=CONFIG.visual4.vignette[event];
  if(!v)return null;
  return{opacity:reduced?v.opacity*0.6:v.opacity,
    ms:reduced?Math.round(v.ms*0.55):v.ms,
    aberration:reduced?0:v.aberration};
}
/* vinheta contextual (v1.4.6): pulso curto de CSS, sem passe
   de pós; reduced-motion encurta e tira a aberração (a classe
   sem sombra colorida) via fxVignetteFor */
var fxVinTimer=null;
function triggerFxVignette(event){
  var v=fxVignetteFor(event,reducedMotion);
  var el=document.getElementById("fxVin");
  if(!v||!el)return false;
  el.style.boxShadow=v.aberration>0?"":"inset 0 0 90px rgba(2,6,18,.8)";
  el.style.opacity=String(v.opacity);
  if(fxVinTimer)clearTimeout(fxVinTimer);
  fxVinTimer=setTimeout(function(){
    el.style.opacity="0";fxVinTimer=null;},v.ms);
  return true;
}
/* teto de draws dos pools de FX instanciados: 1 por pool vivo,
   independente de quantas peças estão na tela */
function fxInstanceDrawCap(){
  var caps=CONFIG.visual4.fxInstances;
  return Object.keys(caps).length;
}
/* os quatro mapas vivem lado a lado no eixo X (0/120/240/360),
   cada um com ARENA de meia-largura: mapOfX classifica qualquer
   posição pelo vão entre eles e nextMapIndex é o ciclo do
   elevador (datacenter → Rua Neon → telhado → laboratório →
   datacenter). Funções puras. */
function mapCenterX(m){
  return m===3?LAB_X:(m===2?ROOF_X:(m===1?STREET_X:0));
}
function mapOfX(x){
  return x>CONFIG.world.mapSplitX3?3:
    (x>CONFIG.world.mapSplitX2?2:(x>CONFIG.world.mapSplitX?1:0));
}
function nextMapIndex(m){return (m+1)%4;}
var renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:"high-performance"});
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=THREE.PCFShadowMap;
/* item 11 (v1.1.5): atualização manual a cada 2 frames no loop;
   applyQuality mantém autoUpdate=false em todos os níveis */
renderer.shadowMap.autoUpdate=false;
renderer.shadowMap.needsUpdate=true;
renderer.toneMapping=THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure=CONFIG.render.exposure;
renderer.outputColorSpace=THREE.SRGBColorSpace;
/* diagnóstico (v1.0.8): reset manual no loop, antes de renderizar,
   pra renderer.info somar o frame inteiro (cena, passe de sombra e
   passes do bloom) em vez de só o último passe do composer */
renderer.info.autoReset=false;
/* Item 39 do roadmap (v1.2.6): draw calls por passe.
   Medição real, sem mudar o render: envolvemos (wrap) o render
   do shadowMap e o de cada passe do composer só pra ler o delta
   de renderer.info.render.calls antes/depois. São 1 + até 3
   chamadas por frame e nenhuma alocação — custo irrelevante, e
   com o diagnóstico desligado ninguém lê os contadores.
   - shadow: draws do passe de sombra (0 nos frames sem update,
     que são metade deles pelo item 11);
   - scene: RenderPass inteiro (mapa + sombra + arma + inimigos);
   - post: bloom + OutputPass (0 sem bloom, render direto).
   A separação arma/inimigos/efeitos e o resíduo "cena" são
   contagem equivalente na seção 26 (drawPassSnapshot), só
   quando o diagnóstico está ligado. Nada aqui otimiza: é a
   régua pra atacar o maior passe primeiro no item 47. */
var framePassCalls={scene:0,shadow:0,post:0};
var lastPassCalls={scene:0,shadow:0,post:0,total:0,shadowUpdated:false};
(function wrapShadowPass(){
  var sm=renderer.shadowMap;
  if(!sm||typeof sm.render!=="function"||sm.__bhWrapped)return;
  var origRender=sm.render;
  sm.render=function(){
    var before=renderer.info.render.calls;
    var out=origRender.apply(this,arguments);
    framePassCalls.shadow+=renderer.info.render.calls-before;
    return out;
  };
  sm.__bhWrapped=true;
})();
$("game").appendChild(renderer.domElement);
/* robustez (v1.2.4, item 35): contexto WebGL perdido/restorado.
   preventDefault no lost é o que permite o navegador restaurar;
   a tela fatal pausa a partida e oferece recarregar nos dois
   casos, sem deixar a arena congelada em silêncio. */
renderer.domElement.addEventListener("webglcontextlost",function(ev){
  ev.preventDefault();
  showFatalError("contextLost","Contexto WebGL perdido.");
});
renderer.domElement.addEventListener("webglcontextrestored",function(){
  showFatalError("contextRestored","Contexto WebGL restaurado.");
});

var scene=new THREE.Scene();
scene.background=new THREE.Color(0x060a18);
scene.fog=new THREE.FogExp2(0x0a1024,CONFIG.weather.baseFogDensity);
var camera=new THREE.PerspectiveCamera(CONFIG.settings.fovDefault,1,
  CONFIG.render.cameraNear,CONFIG.render.cameraFar);
camera.rotation.order="YXZ";
scene.add(camera);
var softwareGL=false;
try{
  var dbg=renderer.getContext().getExtension("WEBGL_debug_renderer_info");
  var rname=dbg?String(renderer.getContext().getParameter(dbg.UNMASKED_RENDERER_WEBGL)):"";
  softwareGL=/swiftshader|software|llvmpipe/i.test(rname);
}catch(e){}
setTimeout(function(){ /* reflexos depois do primeiro frame, sem travar a abertura */
  try{
    var pmrem=new THREE.PMREMGenerator(renderer);
    scene.environment=pmrem.fromScene(new THREE.RoomEnvironment(),0.04).texture;
    pmrem.dispose(); /* item 6: gerador liberado; a textura fica em uso */
  }catch(e){/* reflexos são opcionais */}
  /* item 6 (v1.0.9): só depois do environment, senão os materiais da
     Rua Neon compilariam sem reflexo e recompilariam na troca de mapa */
  scheduleStreetPrewarm();
},700);

var composer=null,bloomPass=null,fxaaPass=null,useBloom=false;
/* FXAA (v1.4.6): o composer renderiza pra textura sem o MSAA
   do canvas, então alto/ultra ganham FXAA depois do OutputPass
   (já em sRGB/LDR, onde o algoritmo espera trabalhar). Sem
   composer o render direto usa o antialias nativo — FXAA nunca
   é custo extra em cima de MSAA. Shader clássico de detecção
   de borda por luminância, sem textura nem passe extra além
   deste. applyQuality liga/desliga por perfil. */
var FXAA_SHADER={
  uniforms:{tDiffuse:{value:null},
    resolution:{value:new THREE.Vector2(1,1)}},
  vertexShader:"varying vec2 vUv;void main(){vUv=uv;"+
    "gl_Position=projectionMatrix*modelViewMatrix*"+
    "vec4(position,1.0);}",
  fragmentShader:[
    "uniform sampler2D tDiffuse;",
    "uniform vec2 resolution;",
    "varying vec2 vUv;",
    "float luma(vec3 c){return dot(c,vec3(0.299,0.587,0.114));}",
    "void main(){",
    " vec2 px=1.0/resolution;",
    " vec3 rgbNW=texture2D(tDiffuse,vUv+vec2(-px.x,-px.y)).rgb;",
    " vec3 rgbNE=texture2D(tDiffuse,vUv+vec2(px.x,-px.y)).rgb;",
    " vec3 rgbSW=texture2D(tDiffuse,vUv+vec2(-px.x,px.y)).rgb;",
    " vec3 rgbSE=texture2D(tDiffuse,vUv+vec2(px.x,px.y)).rgb;",
    " vec3 rgbM=texture2D(tDiffuse,vUv).rgb;",
    " float lNW=luma(rgbNW),lNE=luma(rgbNE);",
    " float lSW=luma(rgbSW),lSE=luma(rgbSE),lM=luma(rgbM);",
    " float lMin=min(lM,min(min(lNW,lNE),min(lSW,lSE)));",
    " float lMax=max(lM,max(max(lNW,lNE),max(lSW,lSE)));",
    " vec2 dir=vec2(-((lNW+lNE)-(lSW+lSE)),",
    "   ((lNW+lSW)-(lNE+lSE)));",
    " float dirReduce=max((lNW+lNE+lSW+lSE)*0.03125,0.0078125);",
    " float rcpDirMin=1.0/(min(abs(dir.x),abs(dir.y))+dirReduce);",
    " dir=min(vec2(8.0),max(vec2(-8.0),dir*rcpDirMin))*px;",
    " vec3 rgbA=0.5*(texture2D(tDiffuse,vUv+dir*(-1.0/3.0+0.5)).rgb",
    "   +texture2D(tDiffuse,vUv+dir*(1.0/3.0-0.5)).rgb);",
    " vec3 rgbB=rgbA*0.5+0.25*(",
    "   texture2D(tDiffuse,vUv+dir*-0.5).rgb+",
    "   texture2D(tDiffuse,vUv+dir*0.5).rgb);",
    " float lB=luma(rgbB);",
    " gl_FragColor=vec4((lB<lMin||lB>lMax)?rgbA:rgbB,1.0);",
    "}"].join("\n")
};
/* Meta de draws, fatia 2 (v1.4.8): corta os níveis largos do
   blur do bloom. O UnrealBloomPass do vendor nasce com
   nMips=5 e render/setSize iteram this.nMips, então basta
   baixar o contador, reapontar as texturas do composite dos
   níveis cortados pro último nível mantido (o shader continua
   com 5 samplers, os de cima leem o blur do nível 3) e liberar
   os render targets/materiais excedentes. Cada nível cortado
   economiza 2 draws (blur horizontal + vertical) por frame
   com pós ligado: 5→3 níveis = pós 15→11. Guardas: passe sem
   a estrutura esperada (vendor diferente) fica como está e
   devolve 0 — otimização nunca quebra o render. Pura o
   bastante pro autoteste conferir com passe falso. */
function trimBloomMips(pass,keep){
  if(!pass||typeof pass.nMips!=="number")return 0;
  keep=Math.max(1,Math.min(keep|0||pass.nMips,pass.nMips));
  if(keep>=pass.nMips)return 0;
  var vert=pass.renderTargetsVertical||[],
    horiz=pass.renderTargetsHorizontal||[],
    mats=pass.separableBlurMaterials||[];
  if(vert.length<pass.nMips||!vert[keep-1]||
     !vert[keep-1].texture)return 0;
  var saved=(pass.nMips-keep)*2;
  var comp=pass.compositeMaterial&&
    pass.compositeMaterial.uniforms;
  if(comp)for(var i=keep;i<pass.nMips;i++){
    var u=comp["blurTexture"+(i+1)];
    if(u)u.value=vert[keep-1].texture;
  }
  [horiz,vert].forEach(function(list){
    list.slice(keep).forEach(function(rt){
      if(rt&&rt.dispose)rt.dispose();});
    list.length=keep;
  });
  mats.slice(keep).forEach(function(m){
    if(m&&m.dispose)m.dispose();});
  if(mats.length)mats.length=keep;
  pass.nMips=keep;
  return saved;
}
function ensureComposer(){
  if(composer||typeof THREE.EffectComposer==="undefined")return;
  try{
    composer=new THREE.EffectComposer(renderer);
    composer.addPass(new THREE.RenderPass(scene,camera));
    bloomPass=new THREE.UnrealBloomPass(new THREE.Vector2(innerWidth,innerHeight),
      CONFIG.render.bloom.strength,CONFIG.render.bloom.radius,
      CONFIG.render.bloom.threshold);
    trimBloomMips(bloomPass,CONFIG.render.bloom.mips);
    composer.addPass(bloomPass);
    composer.addPass(new THREE.OutputPass());
    if(typeof THREE.ShaderPass!=="undefined"){
      fxaaPass=new THREE.ShaderPass(FXAA_SHADER);
      fxaaPass.enabled=false; /* applyQuality decide por perfil */
      composer.addPass(fxaaPass);
    }
    /* item 39 (v1.2.6): delta de draws por passe — o primeiro
       passe é o RenderPass da cena, os demais são pós (bloom +
       saída). Só leitura de renderer.info, ordem e buffers do
       composer intocados. */
    composer.passes.forEach(function(pass,idx){
      if(pass.__bhWrapped)return;
      var origRender=pass.render;
      pass.render=function(){
        var before=renderer.info.render.calls;
        var out=origRender.apply(this,arguments);
        if(idx===0)framePassCalls.scene+=
          renderer.info.render.calls-before;
        else framePassCalls.post+=
          renderer.info.render.calls-before;
        return out;
      };
      pass.__bhWrapped=true;
    });
  }catch(e){composer=null;}
}

/* ----- 05.1 · Texturas procedurais (canvas) ----- */
function canvasTex(w,h,draw,repeatX,repeatY){
  var c=document.createElement("canvas");c.width=w;c.height=h;
  draw(c.getContext("2d"),w,h);
  var t=new THREE.CanvasTexture(c);
  t.colorSpace=THREE.SRGBColorSpace;
  t.anisotropy=2;
  if(repeatX){t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(repeatX,repeatY||repeatX);}
  return t;
}
function speckle(g,w,h,n,alpha,light){
  for(var i=0;i<n;i++){
    g.fillStyle=light?("rgba(255,255,255,"+(Math.random()*alpha)+")"):("rgba(0,0,0,"+(Math.random()*alpha)+")");
    g.fillRect(Math.random()*w,Math.random()*h,rand(1,3),rand(1,3));
  }
}
/* Pacote visual 1 (v1.4.3): texturas procedurais pequenas em
   escala de cinza clara (64–256), tingidas pela cor do material.
   A mesma textura serve superfícies de cores diferentes sem asset
   externo e sem programa novo: o que muda é o mapa, não o shader.
   Base clara de propósito — map multiplica a cor, então cinza
   médio escureceria todo material que usa a textura. */
var noiseTex=canvasTex(128,128,function(g,w,h){
  g.fillStyle="#d9dde2";g.fillRect(0,0,w,h);
  for(var i=0;i<70;i++){g.strokeStyle="rgba(70,76,86,"+rand(0.05,0.16)+")";
    var y=Math.random()*h;g.beginPath();g.moveTo(0,y);
    g.lineTo(w,y+rand(-3,3));g.stroke();}
  speckle(g,w,h,700,0.2,false);speckle(g,w,h,260,0.14,true);
},2,2);
var rustTex=canvasTex(128,128,function(g,w,h){
  g.fillStyle="#c9ccd1";g.fillRect(0,0,w,h);
  for(var i=0;i<26;i++){ /* manchas de oxidação (cinza escuro) */
    g.fillStyle="rgba(52,48,44,"+rand(0.14,0.4)+")";
    g.beginPath();g.ellipse(rand(0,w),rand(0,h),rand(6,26),
      rand(4,16),rand(0,3),0,7);g.fill();}
  for(var s=0;s<34;s++){ /* arranhões e escorridos */
    g.strokeStyle=s%3?"rgba(40,42,48,"+rand(0.2,0.45)+")":
      "rgba(255,255,255,"+rand(0.25,0.5)+")";
    g.lineWidth=rand(0.6,1.8);
    var x=Math.random()*w,y=Math.random()*h;
    g.beginPath();g.moveTo(x,y);
    g.lineTo(x+rand(-26,26),y+rand(4,42));g.stroke();}
  speckle(g,w,h,520,0.22,false);speckle(g,w,h,140,0.1,true);
},2,2);
var grateTex=canvasTex(128,128,function(g,w,h){
  g.fillStyle="#b9bec7";g.fillRect(0,0,w,h);
  var cell=32;
  for(var y=0;y<h;y+=cell)for(var x=0;x<w;x+=cell){
    g.fillStyle="#262a31";g.fillRect(x+5,y+5,cell-10,cell-10);
    g.fillStyle="rgba(255,255,255,0.35)";
    g.fillRect(x+5,y+5,cell-10,3);g.fillRect(x+5,y+5,3,cell-10);
    g.fillStyle="rgba(0,0,0,0.4)";
    g.fillRect(x+5,y+cell-8,cell-10,3);
  }
  speckle(g,w,h,260,0.18,false);
},2,2);
var circuitTex=canvasTex(128,128,function(g,w,h){
  g.fillStyle="#ccd1d8";g.fillRect(0,0,w,h);
  g.strokeStyle="rgba(58,64,74,0.75)";g.lineWidth=3;
  for(var i=0;i<14;i++){ /* trilhas em L com pad na ponta */
    var x=rand(8,w-8),y=rand(8,h-8),dx=rand(-44,44),dy=rand(-44,44);
    g.beginPath();g.moveTo(x,y);g.lineTo(x+dx,y);
    g.lineTo(x+dx,y+dy);g.stroke();
    g.fillStyle="rgba(40,44,52,0.9)";
    g.beginPath();g.arc(x+dx,y+dy,4,0,7);g.fill();
    g.fillStyle="rgba(255,255,255,0.65)";
    g.beginPath();g.arc(x,y,3,0,7);g.fill();}
  speckle(g,w,h,180,0.12,false);
},2,2);
var concreteTex=canvasTex(256,256,function(g,w,h){
  g.fillStyle="#c4c8ce";g.fillRect(0,0,w,h);
  for(var i=0;i<12;i++){ /* manchas e umidade */
    g.fillStyle="rgba(52,56,62,"+rand(0.08,0.24)+")";
    g.beginPath();g.ellipse(rand(0,w),rand(0,h),rand(18,64),
      rand(10,36),rand(0,3),0,7);g.fill();}
  g.strokeStyle="rgba(40,44,50,0.55)";g.lineWidth=1.6;
  for(var c=0;c<7;c++){ /* trincas quebradas */
    var x=Math.random()*w,y=Math.random()*h;
    g.beginPath();g.moveTo(x,y);
    for(var seg=0;seg<5;seg++){x+=rand(-30,30);y+=rand(-8,30);
      g.lineTo(x,y);}
    g.stroke();}
  g.strokeStyle="rgba(40,44,50,0.4)";g.lineWidth=3;
  g.strokeRect(2,2,w-4,h-4); /* junta da placa */
  speckle(g,w,h,1500,0.2,false);speckle(g,w,h,500,0.12,true);
},4,4);
/* Decals (v1.4.3): atlas único 256×256, 4 células de 128 —
   0 logo da corporação, 1 setas de direção, 2 perigo,
   3 número de setor/aviso. Desenho branco sobre transparente:
   a cor vem do material (vertex color depois da fusão), então
   um material só funde todos os decals de um mapa num batch
   transparente (teto declarado em CONFIG.visual). */
var decalAtlasTex=canvasTex(256,256,function(g,w,h){
  g.clearRect(0,0,w,h);
  function cell(col,row,draw){
    g.save();g.translate(col*128,row*128);draw();g.restore();}
  cell(0,0,function(){ /* logo: anel + bug */
    g.strokeStyle="#ffffff";g.lineWidth=7;
    g.beginPath();g.arc(64,58,40,0,7);g.stroke();
    g.fillStyle="#ffffff";
    g.beginPath();g.ellipse(64,66,17,22,0,0,7);g.fill();
    g.beginPath();g.arc(64,38,11,0,7);g.fill();
    g.strokeStyle="#ffffff";g.lineWidth=6;g.lineCap="round";
    [[48,52,30,40],[47,68,28,68],[49,84,32,96],
     [80,52,98,40],[81,68,100,68],[79,84,96,96]].forEach(function(l){
      g.beginPath();g.moveTo(l[0],l[1]);g.lineTo(l[2],l[3]);g.stroke();});
    g.fillStyle="#10141f";
    g.beginPath();g.arc(59,37,3.4,0,7);g.fill();
    g.beginPath();g.arc(69,37,3.4,0,7);g.fill();
    g.fillStyle="#ffffff";g.font="900 19px Arial";
    g.textAlign="center";g.fillText("BUG HUNTER",64,120);
  });
  cell(1,0,function(){ /* setas de direção */
    g.fillStyle="#ffffff";
    [18,52,86].forEach(function(y){
      g.beginPath();g.moveTo(24,y+26);g.lineTo(64,y);
      g.lineTo(104,y+26);g.lineTo(104,y+42);g.lineTo(64,y+16);
      g.lineTo(24,y+42);g.closePath();g.fill();});
  });
  cell(0,1,function(){ /* perigo */
    g.strokeStyle="#ffffff";g.lineWidth=9;g.lineJoin="round";
    g.beginPath();g.moveTo(64,14);g.lineTo(112,96);
    g.lineTo(16,96);g.closePath();g.stroke();
    g.fillStyle="#ffffff";g.font="900 52px Arial";
    g.textAlign="center";g.fillText("!",64,88);
    for(var x=-16;x<128;x+=32){g.save();g.translate(x,108);
      g.rotate(-0.6);g.fillRect(0,0,17,22);g.restore();}
  });
  cell(1,1,function(){ /* setor / aviso de quarentena */
    g.strokeStyle="#ffffff";g.lineWidth=6;
    g.strokeRect(12,12,104,104);
    g.fillStyle="#ffffff";g.textAlign="center";
    g.font="900 56px Arial";g.fillText("07",64,74);
    g.font="700 17px Arial";g.fillText("SETOR",64,36);
    g.fillRect(24,88,80,6);g.fillRect(36,100,56,6);
  });
});
var decalCounts=[0,0,0,0];
var decalMatByColor={};
var decalGeoCache={};
function decalMaterial(colorHex){
  if(!decalMatByColor[colorHex])
    decalMatByColor[colorHex]=new THREE.MeshBasicMaterial({
      map:decalAtlasTex,color:colorHex,transparent:true,
      opacity:0.88,depthWrite:false,
      polygonOffset:true,polygonOffsetFactor:-2});
  return decalMatByColor[colorHex];
}
function decalGeometry(cell,w,h){
  var key=cell+"|"+w+"|"+h;
  if(decalGeoCache[key])return decalGeoCache[key];
  var geo=new THREE.PlaneGeometry(w,h);
  var col=cell%2,row=Math.floor(cell/2);
  var u0=col/2+0.012,u1=(col+1)/2-0.012;
  var v1=1-row/2-0.012,v0=1-(row+1)/2+0.012;
  var uv=geo.attributes.uv;
  for(var i=0;i<uv.count;i++)
    uv.setXY(i,uv.getX(i)<0.5?u0:u1,uv.getY(i)<0.5?v0:v1);
  decalGeoCache[key]=geo;
  return geo;
}
/* decal estático: entra na cena antes do batch e funde com os
   outros do mesmo mapa (mesmo material/atlas, cast/receive
   desligados). Teto por mapa aplicado aqui, não no chamador. */
function addDecal(map,cell,x,y,z,w,h,ry,colorHex,flat,spin){
  if(!decalWithinCap(decalCounts[map]+1))return null;
  decalCounts[map]++;
  var m=new THREE.Mesh(decalGeometry(cell,w,h),
    decalMaterial(colorHex));
  m.position.set(x,y,z);
  if(flat)m.rotation.set(-Math.PI/2,0,spin||0);
  else m.rotation.y=ry||0;
  m.castShadow=false;m.receiveShadow=false;
  scene.add(m);
  return m;
}
/* chão datacenter (v1.4.3): 256 no lugar de 512, com variação
   de setor no xadrez, linha de manutenção e mancha de óleo */
var floorTex=canvasTex(256,256,function(g,w,h){
  g.fillStyle="#141a2c";g.fillRect(0,0,w,h);
  var tile=64;
  for(var y=0;y<h/tile;y++)for(var x=0;x<w/tile;x++){
    var v=rand(-7,9),sector=(x+y)%2;
    g.fillStyle="rgb("+(22+v+(sector?3:0))+","+(29+v)+","+
      (47+v+(sector?7:-2))+")";
    g.fillRect(x*tile+2,y*tile+2,tile-4,tile-4);
    var grad=g.createLinearGradient(x*tile,y*tile,x*tile+tile,y*tile+tile);
    grad.addColorStop(0,"rgba(255,255,255,0.07)");grad.addColorStop(0.5,"rgba(255,255,255,0)");
    grad.addColorStop(1,"rgba(0,0,0,0.16)");
    g.fillStyle=grad;g.fillRect(x*tile+2,y*tile+2,tile-4,tile-4);
    g.strokeStyle="rgba(148,197,255,0.13)";g.lineWidth=1;
    g.strokeRect(x*tile+9,y*tile+9,tile-18,tile-18);
  }
  g.strokeStyle="rgba(56,224,255,0.20)";g.lineWidth=2;
  for(var i=0;i<=w/tile;i++){g.beginPath();g.moveTo(i*tile,0);g.lineTo(i*tile,h);g.stroke();
    g.beginPath();g.moveTo(0,i*tile);g.lineTo(w,i*tile);g.stroke();}
  g.fillStyle="rgba(148,197,255,0.5)";
  for(var j=0;j<w/tile;j++)for(var k=0;k<h/tile;k++){
    [[6,6],[tile-6,6],[6,tile-6],[tile-6,tile-6]].forEach(function(p){
      g.beginPath();g.arc(j*tile+p[0],k*tile+p[1],1.7,0,7);g.fill();});
  }
  g.fillStyle="rgba(5,8,14,0.4)"; /* mancha de óleo */
  g.beginPath();g.ellipse(178,84,34,17,0.5,0,7);g.fill();
  g.strokeStyle="rgba(251,191,36,0.4)";g.lineWidth=3;
  g.beginPath();g.moveTo(0,190);g.lineTo(w,190);g.stroke();
  speckle(g,w,h,520,0.16,false);speckle(g,w,h,200,0.10,true);
},16,16);
/* parede (v1.4.3): 256×128, painel + vent + barras de status +
   faixa de perigo na base, mesma leitura com metade do peso */
var wallTex=canvasTex(256,128,function(g,w,h){
  var grad=g.createLinearGradient(0,0,0,h);
  grad.addColorStop(0,"#1c2745");grad.addColorStop(0.72,"#141d36");grad.addColorStop(1,"#0b1122");
  g.fillStyle=grad;g.fillRect(0,0,w,h);
  for(var x=0;x<w;x+=64){
    g.strokeStyle="rgba(0,0,0,0.55)";g.lineWidth=2;g.strokeRect(x+2,4,60,h-8);
    g.strokeStyle="rgba(125,211,252,0.14)";g.lineWidth=1;g.strokeRect(x+5,7,54,h-14);
    g.fillStyle="rgba(0,0,0,0.35)";g.fillRect(x+8,12,48,26);
    g.fillStyle="rgba(56,224,255,0.10)";g.fillRect(x+8,12,48,6);
    for(var v=0;v<4;v++){g.fillStyle="rgba(0,0,0,0.45)";
      g.fillRect(x+10,44+v*7,44,3);} /* vent */
    for(var s=0;s<3;s++){g.fillStyle="rgba(125,211,252,"+rand(0.1,0.32)+")";
      g.fillRect(x+10,76+s*8,rand(16,44),3);}
    g.fillStyle="rgba(251,191,36,0.75)";
    g.fillRect(x+8,100,10,4);g.fillRect(x+22,100,6,4);
  }
  for(var hx=-16;hx<w;hx+=32){ /* faixa de perigo na base */
    g.save();g.translate(hx,h-12);g.rotate(-0.6);
    g.fillStyle="rgba(251,191,36,0.55)";g.fillRect(0,0,15,16);
    g.restore();}
  g.fillStyle="rgba(232,121,249,0.5)";g.fillRect(0,h-14,w,2);
  speckle(g,w,h,300,0.14,false);
},6,1);
/* metal escovado em cinza (v1.4.3): tingido pela cor do material */
var metalTex=canvasTex(256,256,function(g,w,h){
  g.fillStyle="#c7ccd4";g.fillRect(0,0,w,h);
  for(var i=0;i<260;i++){g.strokeStyle="rgba(255,255,255,"+rand(0.04,0.14)+")";
    var y=Math.random()*h;g.beginPath();g.moveTo(0,y);g.lineTo(w,y+rand(-2,2));g.stroke();}
  for(var s=0;s<26;s++){g.strokeStyle="rgba(52,56,64,"+rand(0.18,0.4)+")";
    g.lineWidth=rand(0.6,1.6);
    var x=Math.random()*w,y2=Math.random()*h;
    g.beginPath();g.moveTo(x,y2);g.lineTo(x+rand(-40,40),y2+rand(-8,8));g.stroke();}
  g.strokeStyle="rgba(30,34,42,0.55)";g.lineWidth=4;g.strokeRect(4,4,w-8,h-8);
  g.fillStyle="rgba(240,244,250,0.9)";
  [[18,18],[w-18,18],[18,h-18],[w-18,h-18]].forEach(function(p){
    g.beginPath();g.arc(p[0],p[1],5,0,7);g.fill();
    g.strokeStyle="rgba(30,34,42,0.7)";g.lineWidth=2;
    g.beginPath();g.moveTo(p[0]-4,p[1]);g.lineTo(p[0]+4,p[1]);g.stroke();});
  speckle(g,w,h,260,0.14,false);
});
var crateTex=canvasTex(256,256,function(g,w,h){
  g.fillStyle="#233149";g.fillRect(0,0,w,h);
  g.strokeStyle="#0d1526";g.lineWidth=16;g.strokeRect(8,8,w-16,h-16);
  g.strokeStyle="rgba(125,211,252,0.35)";g.lineWidth=3;g.strokeRect(26,26,w-52,h-52);
  g.beginPath();g.moveTo(26,26);g.lineTo(w-26,h-26);g.moveTo(w-26,26);g.lineTo(26,h-26);
  g.strokeStyle="rgba(13,21,38,0.65)";g.lineWidth=12;g.stroke();
  g.fillStyle="#fbbf24";g.font="900 34px Arial";g.textAlign="center";
  g.fillText("16GB",w/2,h/2+12);
  g.fillStyle="rgba(251,191,36,0.85)";
  for(var x=-40;x<w;x+=44){g.save();g.translate(x,h-24);g.rotate(-0.6);g.fillRect(0,0,22,14);g.restore();}
  speckle(g,w,h,320,0.15,false);
});
var serverTex=canvasTex(256,512,function(g,w,h){
  g.fillStyle="#101827";g.fillRect(0,0,w,h);
  for(var y=10;y<h-40;y+=44){
    g.fillStyle="#1b2740";g.fillRect(12,y,w-24,36);
    g.strokeStyle="rgba(0,0,0,0.6)";g.strokeRect(12,y,w-24,36);
    g.fillStyle="rgba(0,0,0,0.5)";
    for(var v=0;v<7;v++)g.fillRect(22+v*17,y+8,10,20);
    g.fillStyle="rgba(56,224,255,0.16)";g.fillRect(w-72,y+9,52,7);
    g.fillStyle="rgba(148,197,255,0.28)";g.fillRect(w-72,y+22,rand(24,52),5);
  }
  speckle(g,w,h,200,0.12,false);
});
function signTex(main,sub,color){
  var tex=canvasTex(1024,256,function(g,w,h){
    g.fillStyle="rgba(4,8,20,0.92)";g.fillRect(0,0,w,h);
    g.strokeStyle=color;g.lineWidth=6;g.shadowColor=color;g.shadowBlur=26;
    g.strokeRect(16,16,w-32,h-32);
    g.textAlign="center";g.fillStyle="#ffffff";
    g.font="900 104px Arial";g.shadowBlur=34;
    g.fillText(main,w/2,sub?128:158);
    if(sub){g.font="700 44px Arial";g.fillStyle=color;g.shadowBlur=22;g.fillText(sub,w/2,202);}
  });
  tex.userData.isSign=true; /* item 15 (v1.2.0): vai pro atlas */
  return tex;
}
var glowTex=canvasTex(128,128,function(g,w,h){
  var gr=g.createRadialGradient(64,64,2,64,64,62);
  gr.addColorStop(0,"rgba(255,255,255,1)");gr.addColorStop(0.28,"rgba(255,255,255,0.55)");
  gr.addColorStop(1,"rgba(255,255,255,0)");
  g.fillStyle=gr;g.fillRect(0,0,w,h);
});
/* Fachadas (v1.4.5): três variantes procedurais com grade,
   densidade e temperatura próprias. São os únicos batches novos
   de fundo por mapa; torre, antena, painel e detalhe reaproveitam
   materiais/batches existentes. Seed fixa = mesma cidade sempre. */
function makeBuildingTex(variant){
  var rnd=seededRandom(7331+variant*911);
  var cols=[10,7,13][variant],rows=[19,14,24][variant];
  var lit=[0.48,0.34,0.62][variant];
  var palette=[
    ["rgba(251,191,36,0.88)","rgba(165,243,252,0.82)",
     "rgba(240,171,252,0.72)","rgba(255,255,255,0.72)"],
    ["rgba(125,211,252,0.78)","rgba(224,242,254,0.66)",
     "rgba(251,191,36,0.58)","rgba(148,163,184,0.62)"],
    ["rgba(240,171,252,0.82)","rgba(255,138,42,0.78)",
     "rgba(56,224,255,0.8)","rgba(255,255,255,0.76)"]
  ][variant];
  return canvasTex(256,512,function(g,w,h){
    g.fillStyle=["#070d1d","#0a1220","#120b24"][variant];
    g.fillRect(0,0,w,h);
    g.fillStyle="rgba(255,255,255,0.045)";
    for(var band=0;band<5;band++)
      g.fillRect(0,band*104+18,w,2);
    var cw=w/cols,ch=h/rows;
    for(var y=0;y<rows;y++)for(var x=0;x<cols;x++){
      var px=x*cw+cw*0.22,py=y*ch+ch*0.2;
      var pw=cw*(variant===1?0.62:0.52);
      var ph=ch*(variant===2?0.46:0.58);
      if(rnd()<lit){
        g.fillStyle=palette[Math.floor(rnd()*palette.length)];
        g.globalAlpha=0.45+rnd()*0.55;
      }else{
        g.fillStyle="rgba(30,45,75,0.82)";g.globalAlpha=1;
      }
      g.fillRect(px,py,pw,ph);
      if(variant===1&&rnd()<0.24){
        g.globalAlpha=0.75;g.fillStyle=palette[0];
        g.fillRect(px,py+ph+2,pw,2);
      }
    }
    g.globalAlpha=1;
    speckle(g,w,h,260,0.12,false);
  },1,1);
}
var buildingTex=makeBuildingTex(0);
var buildingTexB=makeBuildingTex(1);
var buildingTexC=makeBuildingTex(2);
var buildingTexVariants=[buildingTex,buildingTexB,buildingTexC];
/* nuvem macia e lua/holograma: sprites únicos por mapa, sem
   asset externo; o anel e as marcas dão forma além da cor */
var cloudTex=canvasTex(256,128,function(g,w,h){
  g.clearRect(0,0,w,h);
  var rnd=seededRandom(4517);
  for(var i=0;i<34;i++){
    var x=24+rnd()*(w-48),y=38+rnd()*52,r=18+rnd()*38;
    var gr=g.createRadialGradient(x,y,1,x,y,r);
    gr.addColorStop(0,"rgba(255,255,255,0.34)");
    gr.addColorStop(0.55,"rgba(255,255,255,0.13)");
    gr.addColorStop(1,"rgba(255,255,255,0)");
    g.fillStyle=gr;g.beginPath();
    g.ellipse(x,y,r*1.7,r*0.48,0,0,7);g.fill();
  }
});
var moonHoloTex=canvasTex(256,256,function(g,w,h){
  g.clearRect(0,0,w,h);
  var gr=g.createRadialGradient(128,128,8,128,128,112);
  gr.addColorStop(0,"rgba(255,255,255,0.95)");
  gr.addColorStop(0.42,"rgba(255,255,255,0.38)");
  gr.addColorStop(1,"rgba(255,255,255,0)");
  g.fillStyle=gr;g.beginPath();g.arc(128,128,112,0,7);g.fill();
  g.globalCompositeOperation="destination-out";
  g.beginPath();g.arc(164,104,58,0,7);g.fill();
  g.globalCompositeOperation="source-over";
  g.strokeStyle="rgba(255,255,255,0.9)";g.lineWidth=5;
  g.beginPath();g.arc(128,128,96,0,7);g.stroke();
  g.lineWidth=3;g.beginPath();g.arc(128,128,78,0.3,2.5);g.stroke();
  for(var i=0;i<12;i++){
    var a=i/12*Math.PI*2;
    g.beginPath();
    g.moveTo(128+Math.cos(a)*88,128+Math.sin(a)*88);
    g.lineTo(128+Math.cos(a)*104,128+Math.sin(a)*104);
    g.stroke();
  }
});
/* detalhe próximo (v1.4.5): papel com linhas e rachadura fina,
   texturas pequenas compartilhadas por todos os mapas */
var paperTex=canvasTex(128,128,function(g,w,h){
  g.fillStyle="#dbe7f5";g.fillRect(0,0,w,h);
  g.fillStyle="#0e7490";g.fillRect(10,10,62,12);
  g.fillStyle="rgba(30,41,59,0.72)";
  for(var y=36;y<h-12;y+=11)g.fillRect(12,y,72+((y*7)%32),3);
  g.strokeStyle="rgba(15,23,42,0.35)";g.strokeRect(4,4,w-8,h-8);
});
var crackTex=canvasTex(128,128,function(g,w,h){
  g.clearRect(0,0,w,h);
  g.strokeStyle="rgba(2,6,18,0.88)";g.lineCap="round";
  var rnd=seededRandom(991);
  for(var branch=0;branch<7;branch++){
    var x=64,y=64,a=branch/7*Math.PI*2+rnd()*0.4;
    g.lineWidth=branch?1.6:2.6;g.beginPath();g.moveTo(x,y);
    for(var seg=0;seg<5;seg++){
      x+=Math.cos(a)*(9+rnd()*9);y+=Math.sin(a)*(9+rnd()*9);
      a+=(rnd()-0.5)*0.65;g.lineTo(x,y);
    }
    g.stroke();
  }
});
var puddleTex=canvasTex(128,128,function(g,w,h){
  var gr=g.createRadialGradient(64,64,2,64,64,62);
  gr.addColorStop(0,"rgba(255,255,255,0.92)");
  gr.addColorStop(0.48,"rgba(180,225,255,0.42)");
  gr.addColorStop(0.82,"rgba(80,140,220,0.16)");
  gr.addColorStop(1,"rgba(40,90,180,0)");
  g.fillStyle=gr;g.fillRect(0,0,w,h);
});
/* oclusão de ambiente falsa (v1.4.6): gradiente radial escuro
   compartilhado pela sombra de contato instanciada (vivos e
   pickups, seção 07) e pelos planos de base fundidos no batch
   estático (parede/caixa/pilar, seção 06). Um material só pros
   dois caminhos. */
var aoTex=canvasTex(128,128,function(g,w,h){
  var gr=g.createRadialGradient(64,64,4,64,64,62);
  gr.addColorStop(0,"rgba(0,0,0,0.85)");
  gr.addColorStop(0.55,"rgba(0,0,0,0.45)");
  gr.addColorStop(1,"rgba(0,0,0,0)");
  g.fillStyle=gr;g.fillRect(0,0,w,h);
});
var aoMat=new THREE.MeshBasicMaterial({map:aoTex,
  transparent:true,opacity:CONFIG.visual4.contact.opacity,
  depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
/* anisotropia por perfil (v1.4.6): chão e parede vistos de
   raspão são quem mais serrilha; applyQuality reaplica o teto
   do perfil limitado ao máximo do aparelho */
var groundTextures=[];
function applyAnisotropy(level){
  var max=renderer.capabilities.getMaxAnisotropy?
    renderer.capabilities.getMaxAnisotropy():1;
  var n=Math.max(1,Math.min(level||1,max));
  groundTextures.forEach(function(t){
    if(t.anisotropy!==n){t.anisotropy=n;t.needsUpdate=true;}
  });
  return n;
}
function syncFxaaResolution(){
  if(!fxaaPass||!fxaaPass.uniforms.resolution)return;
  var size=renderer.getDrawingBufferSize(
    new THREE.Vector2());
  fxaaPass.uniforms.resolution.value.copy(size);
}

/* telas de monitor animadas (3 canvases reutilizados) */
var monitorScreens=[];
/* item 15 (v1.2.0): monitores da mesma cor dividem a mesma tela
   (canvas/textura/material) — 12 telas viram 3 e fundem no batch;
   o conteúdo continua animando, só sincronizado por cor */
var monitorScreenByHue={};
function makeMonitorScreen(hue){
  if(monitorScreenByHue[hue])return monitorScreenByHue[hue];
  var c=document.createElement("canvas");c.width=256;c.height=160;
  var tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;
  var scr={canvas:c,tex:tex,hue:hue,lines:[],t:Math.random()*10};
  for(var i=0;i<9;i++)scr.lines.push(rand(0.25,0.95));
  monitorScreens.push(scr);drawMonitor(scr);
  monitorScreenByHue[hue]=tex;
  return tex;
}
function drawMonitor(scr){
  var g=scr.canvas.getContext("2d"),w=256,h=160;
  g.fillStyle="#04101f";g.fillRect(0,0,w,h);
  g.fillStyle=scr.hue;g.fillRect(0,0,w,20);
  g.fillStyle="rgba(0,0,0,0.75)";g.font="700 12px monospace";g.textAlign="left";
  g.fillText("SUPORTE_TI // monitor.exe",8,14);
  for(var i=0;i<scr.lines.length;i++){
    g.fillStyle=i%3===0?"rgba(240,171,252,0.85)":"rgba(125,211,252,0.8)";
    if(Math.random()<0.3)scr.lines[i]=rand(0.2,0.95);
    g.fillRect(10+(i%2)*16,32+i*13,scr.lines[i]*190,6);
  }
  g.strokeStyle="rgba(74,222,128,0.9)";g.lineWidth=2;g.beginPath();
  for(var x=0;x<=70;x+=7){
    var y=142-Math.abs(Math.sin(x*0.22+scr.t))*26-Math.random()*5;
    if(x===0)g.moveTo(176+x,y);else g.lineTo(176+x,y);
  }
  g.stroke();
  if(Math.random()<0.06){g.fillStyle="rgba(239,68,68,0.9)";g.font="900 17px monospace";
    g.fillText("BUG!",rand(150,205),rand(40,70));}
  scr.tex.needsUpdate=true;
}

/* ----- 05.2 · Materiais ----- */
function std(color,rough,metal,extra){
  var m=new THREE.MeshStandardMaterial(Object.assign(
    {color:color,roughness:rough,metalness:metal},extra||{}));
  m.envMapIntensity=0.55;return m;
}
/* item 15 (v1.2.0): materiais repetidos da cena estática
   (cabos, pinturas, toldos, portas...) dividem a mesma instância
   em vez de uma por peça; quem muda de estado não usa daqui */
var sharedStdCache={};
function sharedStd(color,rough,metal,extra,extraKey){
  var key=color+"|"+rough+"|"+metal+"|"+(extraKey||"");
  if(!sharedStdCache[key])
    sharedStdCache[key]=std(color,rough,metal,extra);
  return sharedStdCache[key];
}
/* Pacote visual 1 (v1.4.3): material por classe física.
   classStd resolve roughness/metalness/env da classe declarada
   no CONFIG; sharedClassStd compartilha a instância como o
   sharedStd. Classe desconhecida cai em plástico (fosco e
   seguro) em vez de quebrar a construção do mapa. */
function classStd(color,className,extra){
  var c=materialClassDef(className)||
    CONFIG.visual.materialClasses.plastic;
  var m=std(color,c.roughness,c.metalness,extra);
  m.envMapIntensity=c.env;
  return m;
}
var sharedClassCache={};
function sharedClassStd(color,className,extra,extraKey){
  var key=color+"|"+className+"|"+(extraKey||"");
  if(!sharedClassCache[key])
    sharedClassCache[key]=classStd(color,className,extra);
  return sharedClassCache[key];
}
var MAT={
  /* piso do datacenter é placa metálica polida; parede é painel
     fosco; estrutura tecnológica polida, contêiner/duto oxidado,
     mesa/cadeira/cabo plástico — leitura por classe (v1.4.3) */
  floor:classStd(0xdfe9f5,"polished",{map:floorTex}),
  wall:classStd(0xffffff,"plastic",{map:wallTex}),
  metal:classStd(0x8fa3bd,"polished",{map:metalTex}),
  oxidized:classStd(0x7a6a58,"oxidized",{map:rustTex}),
  grate:classStd(0x5b6b82,"oxidized",{map:grateTex}),
  concrete:classStd(0x8b95a5,"concrete",{map:concreteTex}),
  darkMetal:classStd(0x232c40,"polished"),
  gunMetal:classStd(0x2b3448,"polished"),
  gunDark:classStd(0x151b29,"plastic",{map:noiseTex}),
  crate:classStd(0xffffff,"oxidized",{map:crateTex}),
  server:classStd(0xffffff,"polished",{map:serverTex}),
  desk:classStd(0x33415e,"plastic",{map:noiseTex}),
  chair:classStd(0x1d2740,"plastic"),
  plastic:classStd(0x111827,"plastic"),
  cyanGlow:new THREE.MeshBasicMaterial({color:0x38e0ff}),
  magentaGlow:new THREE.MeshBasicMaterial({color:0xf04dff}),
  amberGlow:new THREE.MeshBasicMaterial({color:0xffb52e}),
  redGlow:new THREE.MeshBasicMaterial({color:0xff3355}),
  greenGlow:new THREE.MeshBasicMaterial({color:0x3dff8e}),
  whiteGlow:new THREE.MeshBasicMaterial({color:0xeaf7ff}),
  blueGlow:new THREE.MeshBasicMaterial({color:0x2e7bff}),
  /* tinta de chão (v1.4.3): básico sem mapa funde no batch
     basicVC que as faixas neon já usam — detalhe sem draw novo */
  grayPaint:new THREE.MeshBasicMaterial({color:0x64748b}),
  darkPaint:new THREE.MeshBasicMaterial({color:0x111827}),
  whitePaint:new THREE.MeshBasicMaterial({color:0xdbe7f5}),
  /* detalhe próximo/fundo (v1.4.5): um material por textura,
     compartilhado nos 4 mapas e fundido pelo batch estático */
  paper:new THREE.MeshBasicMaterial({map:paperTex}),
  crack:new THREE.MeshBasicMaterial({map:crackTex,
    transparent:true,opacity:0.82,depthWrite:false}),
  puddleGlow:new THREE.MeshBasicMaterial({map:puddleTex,
    transparent:true,opacity:0.34,depthWrite:false,
    blending:THREE.AdditiveBlending})
};
/* três fachadas compartilhadas (v1.4.5): emissivo na mesma
   textura mantém janela acesa sem luz nova; a cor do material
   continua branca pra vertex color variar a torre no batch */
var buildingMats=buildingTexVariants.map(function(tex){
  return std(0xffffff,0.88,0.12,{map:tex,emissive:0xffffff,
    emissiveMap:tex,emissiveIntensity:0.52});
});
var buildingMat=buildingMats[0];
/* texturas de chão/parede/fachada sob anisotropia por perfil */
groundTextures=[floorTex,wallTex,concreteTex,metalTex,
  buildingTex,buildingTexB,buildingTexC];
/* bloom seletivo (v1.4.6): os materiais de brilho são a lista
   branca do cenário (placas/faixas neon, objetivo, portal,
   anel de pickup) — cor reforçada acima de 1 pra cruzar o
   limiar do bloom; o resto da cena fica abaixo e não lava.
   batchMaterialKey/vertex color carregam o reforço junto. */
[MAT.cyanGlow,MAT.magentaGlow,MAT.amberGlow,MAT.redGlow,
 MAT.greenGlow,MAT.whiteGlow,MAT.blueGlow].forEach(function(m){
  m.color.multiplyScalar(CONFIG.visual4.bloomBoost);
});
/* faixa pintada no chão (manutenção/perigo/faixa de pedestre):
   caixa fina com material básico compartilhado, funde no batch
   existente; sem colisor nem alvo de tiro */
function floorStrip(x,z,w,d,mat,ry,y){
  var s=box(w,0.03,d,mat,x,y==null?0.035:y,z,scene);
  if(ry)s.rotation.y=ry;
  s.castShadow=false;
  return s;
}
/* borda de perigo alternada ao longo de um segmento reto */
function hazardStrip(x,z,len,ry){
  var n=Math.max(2,Math.round(len/0.9));
  var seg=len/n,cos=Math.cos(ry||0),sin=Math.sin(ry||0);
  for(var i=0;i<n;i++){
    var off=-len/2+seg*(i+0.5);
    floorStrip(x+off*cos,z-off*sin,seg*0.96,0.42,
      i%2?MAT.darkPaint:MAT.amberGlow,ry||0);
  }
}
/* grade de drenagem/ventilação no chão: um plano com grateTex;
   todas as grades de um mapa fundem num batch só (mesmo
   material, cast desligado, receive ligado) */
function floorGrate(x,z,w,d,ry,y){
  var m=new THREE.Mesh(new THREE.PlaneGeometry(w,d),MAT.grate);
  m.rotation.x=-Math.PI/2;
  if(ry)m.rotation.z=ry;
  m.position.set(x,y==null?0.04:y,z);
  m.castShadow=false;m.receiveShadow=true;
  scene.add(m);
  return m;
}
/* ----- 05.3 · Geometria compartilhada e colisores ----- */
var geoCache={};
function cachedGeo(key,make){
  if(!geoCache[key])geoCache[key]=make();
  return geoCache[key];
}
/* Item 11 do checklist (v1.1.5): peça pequena não projeta sombra.
   O critério é o tamanho da peça, não quem a criou: caixa precisa
   da segunda maior dimensão e do volume mínimos (perna de mesa,
   tecla, parafuso e faixa fina ficam de fora; tampo, parede,
   monitor e caixa de cobertura continuam projetando). Quem chama
   pode forçar castShadow depois (silhueta dos inimigos) ou desligar
   (LEDs e faixas luminosas, como já era). Funções puras. */
function shadowCasterForBox(w,h,d){
  var a=w,b=h,c=d,t;
  if(a<b){t=a;a=b;b=t;} if(b<c){t=b;b=c;c=t;} if(a<b){t=a;a=b;b=t;}
  return b>=CONFIG.render.shadow.smallSecondDim&&
    w*h*d>=CONFIG.render.shadow.smallVolume;
}
function shadowCasterForCyl(rt,rb,h){
  return Math.max(rt,rb)*2>=CONFIG.render.shadow.cylMinDiameter&&
    h>=CONFIG.render.shadow.cylMinHeight;
}
function box(w,h,d,mat,x,y,z,parent){
  var m=new THREE.Mesh(cachedGeo("b"+w+","+h+","+d,function(){
    return new THREE.BoxGeometry(w,h,d);}),mat);
  m.position.set(x||0,y||0,z||0);
  m.castShadow=shadowCasterForBox(w,h,d);m.receiveShadow=true;
  if(parent)parent.add(m);
  return m;
}
function rbox(w,h,d,mat,x,y,z,parent){
  var geo=cachedGeo("r"+w+","+h+","+d,function(){
    return THREE.RoundedBoxGeometry?new THREE.RoundedBoxGeometry(w,h,d,2,Math.min(w,h,d)*0.16)
      :new THREE.BoxGeometry(w,h,d);});
  var m=new THREE.Mesh(geo,mat);
  m.position.set(x||0,y||0,z||0);
  m.castShadow=shadowCasterForBox(w,h,d);m.receiveShadow=true;
  if(parent)parent.add(m);
  return m;
}
function cyl(rt,rb,h,mat,x,y,z,parent,seg){
  var m=new THREE.Mesh(cachedGeo("c"+rt+","+rb+","+h+","+(seg||18),function(){
    return new THREE.CylinderGeometry(rt,rb,h,seg||18);}),mat);
  m.position.set(x||0,y||0,z||0);
  m.castShadow=shadowCasterForCyl(rt,rb,h);m.receiveShadow=true;
  if(parent)parent.add(m);
  return m;
}

var colliders=[];   /* {x,z,hw,hd,h} */
var shootTargets=[];/* meshes do cenário */
function addCollider(x,z,w,d,h){
  var c={x:x,z:z,hw:w/2,hd:d/2,h:h,map:mapOfX(x),disabled:false};
  colliders.push(c);return c;
}
function solidBox(w,h,d,mat,x,z,baseY){
  var m=box(w,h,d,mat,x,(baseY||0)+h/2,z,scene);
  addCollider(x,z,w,d,(baseY||0)+h);
  shootTargets.push(m);
  return m;
}
function groundHeightAt(x,z,feetY){
  var g=0,m=mapOfX(x);
  for(var i=0;i<colliders.length;i++){var c=colliders[i];
    if(c.disabled||c.map!==m)continue;
    if(Math.abs(x-c.x)<=c.hw+0.05&&Math.abs(z-c.z)<=c.hd+0.05&&c.h<=feetY+0.45&&c.h>g)g=c.h;}
  return g;
}
function collideCircle(pos,radius,feetY){
  var m=mapOfX(pos.x),cx=mapCenterX(m);
  pos.x=clamp(pos.x,cx-ARENA+radius,cx+ARENA-radius);
  pos.z=clamp(pos.z,-ARENA+radius,ARENA-radius);
  for(var i=0;i<colliders.length;i++){var c=colliders[i];
    if(c.disabled||c.map!==m)continue;
    if(feetY>=c.h-0.25)continue;
    var dx=pos.x-c.x,dz=pos.z-c.z;
    var px=c.hw+radius-Math.abs(dx),pz=c.hd+radius-Math.abs(dz);
    if(px>0&&pz>0){
      if(px<pz)pos.x=c.x+(dx>=0?1:-1)*(c.hw+radius);
      else pos.z=c.z+(dz>=0?1:-1)*(c.hd+radius);
    }
  }
}

/* ----- 05.4 · Luzes ----- */
var hemiLight=new THREE.HemisphereLight(0x8ec9ff,0x141024,
  CONFIG.weather.baseHemi);
scene.add(hemiLight);
var moon=new THREE.DirectionalLight(0xbfe0ff,CONFIG.weather.baseMoon);
moon.position.set(26,42,14);
moon.castShadow=true;
moon.shadow.mapSize.set(CONFIG.render.shadow.mapSizeInitial,
  CONFIG.render.shadow.mapSizeInitial);
moon.shadow.camera.left=-40;moon.shadow.camera.right=40;
moon.shadow.camera.top=40;moon.shadow.camera.bottom=-40;
moon.shadow.camera.near=5;moon.shadow.camera.far=110;
moon.shadow.bias=-0.0006;
scene.add(moon);scene.add(moon.target);
/* Item 11 do checklist (v1.1.5): pool fixo de luzes pontuais.
   Antes cada mapa tinha as suas (núcleo + 4 cantos + elevador no
   datacenter; 3 postes + gerador + elevador na rua, mais o clarão
   da arma) e applyMapVisibility ligava/desligava com visible —
   cada troca mudava a contagem de luzes do shader e recompilava
   os programas. Agora são sempre os mesmos 4 slots (+ clarão da
   arma, intensity=0 em repouso): trocar de mapa ou de qualidade
   só reaponta posição/cor/intensidade, e slot apagado fica em
   intensity=0, nunca visible=false. O que não coube nos 4 slots
   (dois cantos do datacenter, lâmpada do elevador da rua) vira
   sprite aditivo, que dá o brilho sem custo de luz real.
   O slot 0 é a luz "viva" de cada mapa (núcleo/gerador), cuja
   intensidade o updateAmbient anima. */
/* cores por mapa = assinatura do pacote visual 1 (v1.4.3):
   datacenter azul/ciano/violeta, rua magenta/laranja/azul
   elétrico, telhado azul escuro/vermelho de emergência,
   laboratório verde tóxico/branco clínico/amarelo. O slot 0 é
   a luz viva do objetivo; os demais fazem recorte/preenchimento
   colorido separando inimigo do fundo, sem luz nova no pool. */
var MAP_LIGHT_DEFS=[
  [ /* datacenter: núcleo ciano, cantos violeta/azul, elevador */
    {color:0x22d3ee,intensity:165,x:0,y:5.2,z:0,dist:42,decay:1.7,animated:"core"},
    {color:0x8b5cf6,intensity:95,x:-24,y:6,z:-24,dist:38,decay:1.7},
    {color:0x2563eb,intensity:82,x:24,y:6,z:24,dist:38,decay:1.7},
    {color:0x7dd3fc,intensity:42,x:-24,y:3.4,z:28,dist:13,decay:1.8}
  ],
  [ /* rua neon: servidor magenta + postes azul elétrico,
       laranja e magenta (os outros 3 postes são só sprite) */
    {color:0xf04dff,intensity:98,x:STREET_X,y:4.6,z:-17.5,dist:34,decay:1.8,animated:"gen"},
    {color:0x2e7bff,intensity:72,x:STREET_X-7.05,y:5.42,z:-20,dist:30,decay:1.8},
    {color:0xff8a2a,intensity:72,x:STREET_X-7.05,y:5.42,z:-4,dist:30,decay:1.8},
    {color:0xf04dff,intensity:68,x:STREET_X-7.05,y:5.42,z:12,dist:30,decay:1.8}
  ],
  [ /* telhado: gerador em vermelho de emergência, antena e
       letreiro em azul escuro, ar-condicionado em laranja */
    {color:0xff4530,intensity:104,x:ROOF_X,y:4.4,z:-16.5,dist:36,decay:1.8,animated:"gen"},
    {color:0x2e5bff,intensity:66,x:ROOF_X-24,y:7,z:-24,dist:32,decay:1.8},
    {color:0x38b6ff,intensity:62,x:ROOF_X+24,y:6,z:-24,dist:32,decay:1.8},
    {color:0xff8a2a,intensity:58,x:ROOF_X+17,y:4.5,z:10,dist:30,decay:1.8}
  ],
  [ /* laboratório: núcleo verde tóxico, branco clínico,
       amarelo de alerta e verde de arquivo */
    {color:0x2fe673,intensity:146,x:LAB_X,y:4.8,z:-16,dist:40,decay:1.7,animated:"gen"},
    {color:0xeaf7ff,intensity:80,x:LAB_X-23,y:6,z:-23,dist:34,decay:1.7},
    {color:0xffc21f,intensity:70,x:LAB_X+23,y:6,z:18,dist:34,decay:1.7},
    {color:0x3dff8e,intensity:62,x:LAB_X+20,y:5,z:-20,dist:32,decay:1.7}
  ]
];
var mapLightPool=[];
for(var mli=0;mli<CONFIG.render.lights.mapPointLights;mli++){
  var ml=new THREE.PointLight(0xffffff,0,34,1.7);
  ml.visible=true;scene.add(ml);mapLightPool.push(ml);
}
/* brilho aditivo dos dois cantos sem luz real no datacenter */
var cornerGlowSprites=[[0x2563eb,24,-24],[0x8b5cf6,-24,24]].map(function(cg){
  var spr=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,
    color:cg[0],transparent:true,opacity:0.17,depthWrite:false,
    blending:THREE.AdditiveBlending}));
  spr.scale.set(17,11,1);spr.position.set(cg[1],5.4,cg[2]);
  scene.add(spr);return spr;
});
/* Item 23 do roadmap (v1.1.7): lanterna do jogador pro apagão.
   SpotLight presa à câmera, sempre na cena com intensity=0 fora do
   apagão (visible nunca muda: contagem de luzes constante, sem
   recompilar shader nem invalidar o pré-aquecimento — mesmo
   contrato do pool de pontuais). Sem sombra própria: custo é só o
   cone de luz, e o clarão da arma continua sendo o PointLight. */
var flashlight=new THREE.SpotLight(0xfff2d9,0,44,0.62,0.55,1.6);
flashlight.position.set(0.25,-0.18,0.1);
flashlight.target.position.set(0,-0.06,-7);
camera.add(flashlight);camera.add(flashlight.target);
var shadowForceUpdate=true; /* força o próximo shadowMap (troca de
  mapa/qualidade move a lua; o loop consome a flag) */
function applyMapLights(){
  /* exposição ACES da assinatura do mapa (v1.4.3): troca barata,
     sem recompilar nada e sem lavar o neon */
  renderer.toneMappingExposure=mapVisualDef(currentMap).exposure;
  var defs=MAP_LIGHT_DEFS[currentMap];
  var low=typeof qualityLevel!=="undefined"&&qualityLevel==="low";
  for(var i=0;i<mapLightPool.length;i++){
    var L=mapLightPool[i],d=defs[i];
    L.color.setHex(d.color);
    L.position.set(d.x,d.y,d.z);
    L.distance=d.dist;L.decay=d.decay;
    L.userData.baseIntensity=d.intensity;
    /* clima (v1.1.7): liveBase é a intensidade "sem apagão" do
       slot; o slot 0 é animado no updateAmbient e grava aqui, os
       demais usam a base do mapa. applyWeatherVisuals multiplica. */
    L.userData.liveBase=d.intensity;
    L.userData.animated=d.animated||null;
    /* gráfico baixo acende só os primeiros slots; o resto fica em
       intensity=0 com visible=true, sem recompilar shader */
    L.intensity=(low&&i>=CONFIG.render.lights.lowActive)?0:d.intensity;
    L.visible=true;
  }
  for(var gi=0;gi<cornerGlowSprites.length;gi++)
    cornerGlowSprites[gi].visible=currentMap===0;
  shadowForceUpdate=true;
  /* reapontar os slots apaga o multiplicador do apagão: reaplica o
     clima por cima (guard: na construção do mapa o estado do clima
     da seção 22 ainda não existe) */
  if(typeof weather!=="undefined"&&weather)applyWeatherVisuals();
}

/* ---------- céu e estrelas ----------
   A cidade ao fundo virou camada por mapa no pacote visual 3
   (seção 06): skyline determinístico em três profundidades,
   nuvens/neblina, lua-holograma, drones e fumaça industrial.
   Aqui ficam só as estrelas do datacenter/menu; os outros mapas
   ganham céu próprio sem carregar o anel genérico da origem. */
var skyStars=null;
(function buildSky(){
  var n=900,pos=new Float32Array(n*3);
  var rnd=seededRandom(20261217);
  for(var i=0;i<n;i++){
    var a=rnd()*Math.PI*2,e=0.12+rnd()*1.23,r=190;
    pos[i*3]=Math.cos(a)*Math.cos(e)*r;
    pos[i*3+1]=Math.sin(e)*r;
    pos[i*3+2]=Math.sin(a)*Math.cos(e)*r;
  }
  var geo=new THREE.BufferGeometry();
  geo.setAttribute("position",new THREE.BufferAttribute(pos,3));
  skyStars=new THREE.Points(geo,new THREE.PointsMaterial({
    color:0xcfe9ff,size:1.5,sizeAttenuation:false,map:glowTex,
    transparent:true,opacity:0.9,depthWrite:false}));
  skyStars.frustumCulled=false;
  scene.add(skyStars);
})();

/* ---------- arena ---------- */
var blinkMats=[];
var coreRings=[],holoCore=null,signFlicker=null;
/* ----- 05.5 · Mapa 1 — datacenter (arena, props, atmosfera) ----- */
function buildArena(){
  var floor=new THREE.Mesh(new THREE.PlaneGeometry(ARENA*2+16,ARENA*2+16),MAT.floor);
  floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
  shootTargets.push(floor);
  /* anéis e faixas neon no piso */
  [[7.5,0x22d3ee],[13,0xe879f9],[20,0x22d3ee]].forEach(function(r){
    var ring=new THREE.Mesh(new THREE.RingGeometry(r[0]-0.09,r[0]+0.09,72),
      new THREE.MeshBasicMaterial({color:r[1],transparent:true,opacity:0.75,side:THREE.DoubleSide}));
    ring.rotation.x=-Math.PI/2;ring.position.y=0.02;scene.add(ring);
  });
  for(var s=-1;s<=1;s+=2){
    var strip=box(0.16,0.03,ARENA*2,MAT.cyanGlow,s*15.5,0.02,0,scene);strip.castShadow=false;
    var strip2=box(ARENA*2,0.03,0.16,MAT.magentaGlow,0,0.02,s*15.5,scene);strip2.castShadow=false;
  }
  /* paredes + letreiros */
  var wallH=7.5,W=ARENA+1.2;
  var walls=[
    {x:0,z:-W,ry:0},{x:0,z:W,ry:Math.PI},{x:-W,z:0,ry:Math.PI/2},{x:W,z:0,ry:-Math.PI/2}
  ];
  walls.forEach(function(wd){
    var wall=box(ARENA*2+4,wallH,1.2,MAT.wall,wd.x,wallH/2,wd.z,scene);
    wall.rotation.y=wd.ry;shootTargets.push(wall);
    var trimT=box(ARENA*2+4,0.14,0.14,MAT.cyanGlow,wd.x,wallH-0.35,wd.z,scene);
    trimT.rotation.y=wd.ry;trimT.castShadow=false;
    var inward=new THREE.Vector3(0,0,1).applyEuler(new THREE.Euler(0,wd.ry,0));
    trimT.position.add(inward.clone().multiplyScalar(0.68));
    var trimB=box(ARENA*2+4,0.12,0.12,MAT.magentaGlow,wd.x,0.32,wd.z,scene);
    trimB.rotation.y=wd.ry;trimB.castShadow=false;
    trimB.position.add(inward.clone().multiplyScalar(0.68));
  });
  var signs=[
    {tex:signTex("PAMONHA","QUENTINHA · 24H","#fbbf24"),x:0,z:-ARENA+0.15,ry:0,w:17},
    {tex:signTex("CAFÉ 16GB","TURBO NA VEIA","#38e0ff"),x:0,z:ARENA-0.15,ry:Math.PI,w:17},
    {tex:signTex("SUPORTE TI","FORMATAMOS SEU PC","#f04dff"),x:-ARENA+0.15,z:0,ry:Math.PI/2,w:19},
    {tex:signTex("ERRO 404","BUG NÃO ENCONTRADO","#ff3355"),x:ARENA-0.15,z:0,ry:-Math.PI/2,w:19}
  ];
  signs.forEach(function(sg,i){
    var mat=new THREE.MeshBasicMaterial({map:sg.tex,transparent:false,
      color:new THREE.Color(0xffffff)
        .multiplyScalar(CONFIG.visual4.bloomBoost)});
    var sign=new THREE.Mesh(new THREE.PlaneGeometry(sg.w,sg.w/4),mat);
    sign.position.set(sg.x,5.1,sg.z);sign.rotation.y=sg.ry;scene.add(sign);
    var frame=box(sg.w+0.35,sg.w/4+0.35,0.18,MAT.darkMetal,sg.x,5.1,sg.z,scene);
    frame.rotation.y=sg.ry;
    var inward=new THREE.Vector3(0,0,-1).applyEuler(new THREE.Euler(0,sg.ry,0));
    frame.position.add(inward.multiplyScalar(0.14));
    if(i===3)signFlicker=mat;
  });
  /* pilares com faixas de luz */
  [[-15.5,-15.5],[15.5,-15.5],[-15.5,15.5],[15.5,15.5],[0,-22],[0,22],[-22,0],[22,0]].forEach(function(p){
    var pil=cyl(0.85,1.0,wallH,MAT.metal,p[0],wallH/2,p[1],scene,10);
    shootTargets.push(pil);addCollider(p[0],p[1],1.9,1.9,wallH);
    [1.1,3.6,6.1].forEach(function(y,idx){
      var band=cyl(0.92,0.92,0.16,idx%2?MAT.magentaGlow:MAT.cyanGlow,p[0],y,p[1],scene,10);
      band.castShadow=false;
    });
    cyl(1.25,1.4,0.5,MAT.darkMetal,p[0],0.25,p[1],scene,10);
  });
  /* vigas e luminárias suspensas + cabos */
  for(var bx=-22;bx<=22;bx+=11){
    box(0.5,0.5,ARENA*2+2,MAT.darkMetal,bx,8.6,0,scene).castShadow=false;
    for(var bz=-22;bz<=22;bz+=11){
      var lamp=box(3.4,0.12,0.5,MAT.whiteGlow,bx,8.25,bz,scene);lamp.castShadow=false;
    }
  }
  var cableMat=classStd(0x0c1220,"plastic"); /* cabo = borracha (v1.4.3) */
  [[-15.5,-15.5,15.5,-15.5],[15.5,-15.5,15.5,15.5],[15.5,15.5,-15.5,15.5],[-15.5,15.5,-15.5,-15.5],
   [-15.5,0,15.5,0],[0,-15.5,0,15.5]].forEach(function(c){
    var mid=new THREE.Vector3((c[0]+c[2])/2,5.6,(c[1]+c[3])/2);
    var curve=new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(c[0],7.3,c[1]),mid,new THREE.Vector3(c[2],7.3,c[3]));
    var tube=new THREE.Mesh(new THREE.TubeGeometry(curve,20,0.05,6),cableMat);
    scene.add(tube);
  });
  /* núcleo central holográfico */
  var base=cyl(2.5,3.0,1.05,MAT.metal,0,0.52,0,scene,8);
  shootTargets.push(base);addCollider(0,0,5.2,5.2,1.05);
  cyl(2.1,2.1,0.16,MAT.cyanGlow,0,1.12,0,scene,8).castShadow=false;
  holoCore=new THREE.Mesh(new THREE.IcosahedronGeometry(1.05,1),
    new THREE.MeshStandardMaterial({color:0x164e63,emissive:0x1899bb,emissiveIntensity:1.05,
      roughness:0.15,metalness:0.1,transparent:true,opacity:0.92,flatShading:true}));
  holoCore.position.set(0,3.1,0);scene.add(holoCore);
  var coreWire=new THREE.Mesh(new THREE.IcosahedronGeometry(1.28,1),
    new THREE.MeshBasicMaterial({color:0xa5f3fc,wireframe:true,transparent:true,opacity:0.5}));
  coreWire.position.copy(holoCore.position);scene.add(coreWire);coreRings.push(coreWire);
  [1.75,2.15].forEach(function(r,i){
    var ring=new THREE.Mesh(new THREE.TorusGeometry(r,0.045,8,64),
      i?MAT.magentaGlow:MAT.cyanGlow);
    ring.position.set(0,3.1,0);ring.rotation.x=Math.PI/2.4+i*0.5;
    scene.add(ring);coreRings.push(ring);
  });
  var beam=cyl(0.32,0.85,3.4,new THREE.MeshBasicMaterial({color:0x38e0ff,transparent:true,
    opacity:0.16,depthWrite:false}),0,2.6,0,scene,16);
  beam.castShadow=false;
  /* pacote visual 1 (v1.4.3): chão/parede mais ricos sem draw
     novo nas faixas (basicVC) e 1 batch de decals no mapa */
  floorStrip(0,-9,44,0.14,MAT.grayPaint); /* manutenção */
  floorStrip(0,9,44,0.14,MAT.grayPaint);
  floorStrip(-9,0,0.14,44,MAT.grayPaint);
  floorStrip(9,0,0.14,44,MAT.grayPaint);
  hazardStrip(0,-3.7,7.4,0); /* perímetro do núcleo */
  hazardStrip(0,3.7,7.4,0);
  hazardStrip(-3.7,0,7.4,Math.PI/2);
  hazardStrip(3.7,0,7.4,Math.PI/2);
  floorGrate(-15.5,-12,2.6,1.3);floorGrate(15.5,12,2.6,1.3);
  floorGrate(15.5,-12,2.6,1.3);floorGrate(-15.5,12,2.6,1.3);
  addDecal(0,2,-14,2.3,-31.55,2.2,2.2,0,0xffb52e); /* perigo N */
  addDecal(0,3,14,2.3,31.55,2.2,2.2,Math.PI,0x38e0ff); /* setor S */
  addDecal(0,0,-31.55,2.6,-14,2.8,2.8,Math.PI/2,0x38e0ff); /* logo O */
  addDecal(0,2,31.55,2.3,14,2.2,2.2,-Math.PI/2,0xffb52e); /* perigo L */
  addDecal(0,1,-24,0.045,23,2.4,2.4,0,0x38e0ff,true,Math.PI);
  addDecal(0,1,0,0.045,20,2.4,2.4,0,0x8b5cf6,true,0);
  addDecal(0,0,8,0.045,24,3,3,0,0x8b5cf6,true,Math.PI);
}

var pcGlassMat=new THREE.MeshPhysicalMaterial({color:0x9fd8ff,
  roughness:0.08,metalness:0,transparent:true,opacity:0.28});
var monitorMatByHue={};
function monitorMaterial(hue){
  if(!monitorMatByHue[hue])
    monitorMatByHue[hue]=new THREE.MeshBasicMaterial(
      {map:makeMonitorScreen(hue)});
  return monitorMatByHue[hue];
}
var ledColors=[0x3dff8e,0x38e0ff,0xffb52e,0xff3355];
function makeServerRack(x,z,ry){
  var g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=ry;scene.add(g);
  var body=box(1.7,3.3,1.0,MAT.server,0,1.65,0,g);
  box(1.85,0.16,1.15,MAT.darkMetal,0,3.38,0,g);
  box(1.85,0.22,1.15,MAT.darkMetal,0,0.11,0,g);
  var strip=box(0.07,3.0,0.05,MAT.cyanGlow,-0.78,1.65,0.53,g);strip.castShadow=false;
  for(var r=0;r<7;r++)for(var c=0;c<4;c++){
    if(Math.random()<0.82)continue;
    var ledMat=new THREE.MeshBasicMaterial({color:choice(ledColors)});
    var led=box(0.075,0.075,0.03,ledMat,-0.55+c*0.34,0.55+r*0.42,0.52,g);
    led.castShadow=false;
    blinkMats.push({mat:ledMat,phase:rand(0,9),speed:rand(1.5,5),base:ledMat.color.clone()});
  }
  /* cabos saindo do topo */
  for(var k=0;k<3;k++){
    var curve=new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(rand(-0.5,0.5),3.4,0),
      new THREE.Vector3(rand(-0.9,0.9),4.3,rand(-0.5,0.5)),
      new THREE.Vector3(rand(-1.3,1.3),3.1,rand(-0.8,0.8)));
    g.add(new THREE.Mesh(new THREE.TubeGeometry(curve,12,0.035,5),
      sharedClassStd(choice([0x0e7490,0x9d174d,0xb45309,0x1e293b]),"plastic")));
  }
  shootTargets.push(body);
  var horiz=Math.abs(Math.sin(ry))>0.5;
  addCollider(x,z,horiz?1.1:1.8,horiz?1.8:1.1,3.3);
  return g;
}
function makeDesk(x,z,ry,hue){
  var g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=ry;scene.add(g);
  var top=box(3.4,0.14,1.5,MAT.desk,0,1.02,0,g);
  shootTargets.push(top);
  [[-1.55,-0.6],[1.55,-0.6],[-1.55,0.6],[1.55,0.6]].forEach(function(p){
    box(0.12,1.0,0.12,MAT.darkMetal,p[0],0.5,p[1],g);});
  var glowStrip=box(3.4,0.05,0.05,MAT.magentaGlow,0,0.93,0.76,g);glowStrip.castShadow=false;
  /* dois monitores */
  [-0.85,0.85].forEach(function(mx,i){
    var mg=new THREE.Group();mg.position.set(mx,1.09,-0.28);mg.rotation.y=(i? -1:1)*0.22;g.add(mg);
    box(0.5,0.05,0.34,MAT.plastic,0,0.03,0,mg);
    box(0.09,0.42,0.07,MAT.plastic,0,0.24,-0.05,mg);
    var frame=box(1.24,0.78,0.06,MAT.plastic,0,0.72,0,mg);
    var screen=new THREE.Mesh(new THREE.PlaneGeometry(1.13,0.67),
      monitorMaterial(hue));
    screen.position.set(0,0.72,0.036);mg.add(screen);
    shootTargets.push(frame);
  });
  /* teclado com teclas acesas + mouse */
  var kb=box(1.15,0.05,0.42,MAT.plastic,0,1.12,0.34,g);
  for(var r=0;r<3;r++)for(var c=0;c<11;c++){
    if(Math.random()<0.72)continue;
    var key=box(0.08,0.025,0.09,choice([MAT.cyanGlow,MAT.magentaGlow,MAT.whiteGlow]),
      -0.48+c*0.096,1.155,0.24+r*0.11,g);
    key.castShadow=false;
  }
  var mouse=rbox(0.17,0.09,0.27,MAT.plastic,0.85,1.14,0.36,g);
  box(0.03,0.02,0.1,MAT.cyanGlow,0.85,1.19,0.3,g).castShadow=false;
  /* gabinete PC com lateral de vidro e fans RGB */
  var pc=new THREE.Group();pc.position.set(1.32,0,0.1);g.add(pc);
  var caseBox=box(0.52,1.0,1.05,MAT.gunDark,0,0.52,0,pc);
  shootTargets.push(caseBox);
  var glass=new THREE.Mesh(new THREE.PlaneGeometry(0.92,0.84),
    pcGlassMat);
  glass.position.set(-0.27,0.52,0);glass.rotation.y=-Math.PI/2;pc.add(glass);
  [-0.26,0.26].forEach(function(fz,i){
    var fan=new THREE.Mesh(new THREE.TorusGeometry(0.17,0.035,8,28),
      i?MAT.magentaGlow:MAT.cyanGlow);
    fan.position.set(-0.24,0.55,fz);fan.rotation.y=Math.PI/2;pc.add(fan);
    blinkMats.push({mat:fan.material,phase:i*2,speed:2.2,base:fan.material.color.clone(),shared:true});
  });
  box(0.06,0.3,0.7,MAT.greenGlow,-0.1,0.72,0,pc).castShadow=false; /* placa de vídeo */
  /* cadeira gamer */
  var chair=new THREE.Group();chair.position.set(rand(-0.4,0.4),0,1.35);
  chair.rotation.y=Math.PI+rand(-0.5,0.5);g.add(chair);
  rbox(0.85,0.16,0.8,MAT.chair,0,0.72,0,chair);
  var back=rbox(0.82,1.25,0.16,MAT.chair,0,1.45,-0.36,chair);back.rotation.x=-0.1;
  box(0.5,0.24,0.1,sharedClassStd(0x9d174d,"plastic"),0,1.95,-0.44,chair);
  box(0.08,0.5,0.08,MAT.magentaGlow,-0.3,1.45,-0.46,chair).castShadow=false;
  box(0.08,0.5,0.08,MAT.magentaGlow,0.3,1.45,-0.46,chair).castShadow=false;
  cyl(0.07,0.07,0.6,MAT.darkMetal,0,0.36,0,chair,10);
  for(var leg=0;leg<5;leg++){
    var a=leg/5*Math.PI*2;
    var spoke=box(0.55,0.06,0.09,MAT.darkMetal,Math.cos(a)*0.3,0.1,Math.sin(a)*0.3,chair);
    spoke.rotation.y=-a;
    var wheel=new THREE.Mesh(new THREE.SphereGeometry(0.075,10,8),MAT.plastic);
    wheel.position.set(Math.cos(a)*0.56,0.075,Math.sin(a)*0.56);chair.add(wheel);
  }
  var horiz=Math.abs(Math.sin(ry))>0.5;
  addCollider(x,z,horiz?1.9:3.6,horiz?3.6:1.9,1.1);
  return g;
}
function makeCrateStack(x,z,ry,levels){
  var g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=ry;scene.add(g);
  var sizes=[[2.2,1.5,2.2],[1.7,1.3,1.7],[1.25,1.1,1.25]];
  var y=0;
  for(var i=0;i<levels;i++){
    var s=sizes[Math.min(i,2)];
    var c=box(s[0],s[1],s[2],i===1?MAT.metal:MAT.crate,rand(-0.12,0.12),y+s[1]/2,rand(-0.12,0.12),g);
    c.rotation.y=rand(-0.14,0.14);
    shootTargets.push(c);
    y+=s[1];
  }
  addCollider(x,z,2.35,2.35,y);
  return g;
}
function makeBarrier(x,z,ry){
  var g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=ry;scene.add(g);
  /* cobertura é metal oxidado com grade (v1.4.3), diferente da
     estrutura polida dos pilares/servidores */
  var panel=box(3.6,1.25,0.32,MAT.oxidized,0,0.72,0,g);
  shootTargets.push(panel);
  var grate=new THREE.Mesh(new THREE.PlaneGeometry(3.2,0.72),MAT.grate);
  grate.position.set(0,0.72,0.17);
  grate.castShadow=false;grate.receiveShadow=true;g.add(grate);
  var stripe=box(3.6,0.14,0.36,MAT.amberGlow,0,1.22,0,g);stripe.castShadow=false;
  var stripe2=box(3.6,0.08,0.36,MAT.cyanGlow,0,0.3,0,g);stripe2.castShadow=false;
  [-1.5,1.5].forEach(function(px){
    box(0.34,0.5,0.9,MAT.darkMetal,px,0.25,0,g);});
  var horiz=Math.abs(Math.sin(ry))>0.5;
  addCollider(x,z,horiz?0.6:3.7,horiz?3.7:0.6,1.35);
  return g;
}
var portals=[];
function makePortal(x,z,ry){
  var g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=ry;scene.add(g);
  var ring=new THREE.Mesh(new THREE.TorusGeometry(1.65,0.11,10,44),MAT.redGlow);
  ring.position.y=2.0;g.add(ring);
  var disc=new THREE.Mesh(new THREE.CircleGeometry(1.55,36),
    new THREE.MeshBasicMaterial({color:0xff2255,transparent:true,opacity:0.22,
      side:THREE.DoubleSide,depthWrite:false}));
  disc.position.y=2.0;g.add(disc);
  [-1.65,1.65].forEach(function(px){
    box(0.34,0.5,0.7,MAT.darkMetal,px,0.25,0,g);
    box(0.1,0.5,0.1,MAT.redGlow,px,0.72,0,g).castShadow=false;
  });
  portals.push({group:g,ring:ring,disc:disc,x:x,z:z,flash:0});
  return g;
}
function buildProps(){
  /* fileiras de servidores */
  var racks=[[-24,-18,0],[-21.6,-18,0],[-24,18,Math.PI],[-21.6,18,Math.PI],
             [24,-18,0],[21.6,-18,0],[24,18,Math.PI],[21.6,18,Math.PI],
             [-27,-6,Math.PI/2],[-27,6,Math.PI/2],[27,-6,-Math.PI/2],[27,6,-Math.PI/2],
             [-9,-26.5,0],[9,-26.5,0],[-9,26.5,Math.PI],[9,26.5,Math.PI]];
  racks.forEach(function(r){makeServerRack(r[0],r[1],r[2]);});
  /* mesas de trabalho */
  makeDesk(-12,-11,0.35,"#0e7490");makeDesk(12,-11,-0.35,"#9d174d");
  makeDesk(-12,11,Math.PI-0.35,"#9d174d");makeDesk(12,11,Math.PI+0.35,"#0e7490");
  makeDesk(0,-17.5,0,"#b45309");makeDesk(0,17.5,Math.PI,"#0e7490");
  /* caixas e barreiras de cobertura */
  makeCrateStack(-19,0,0.4,3);makeCrateStack(19,0,-0.3,3);
  makeCrateStack(-6.5,-6.5,0.2,2);makeCrateStack(6.5,6.5,-0.2,2);
  makeCrateStack(6.5,-6.5,0.5,1);makeCrateStack(-6.5,6.5,-0.5,1);
  makeCrateStack(-24,-24,0.3,2);makeCrateStack(24,24,-0.3,2);
  makeBarrier(-4.8,-10.5,0);makeBarrier(4.8,10.5,0);
  makeBarrier(-10.5,0,Math.PI/2);makeBarrier(10.5,0,Math.PI/2);
  makeBarrier(-19,-19,Math.PI/4);makeBarrier(19,19,Math.PI/4);
  makeBarrier(19,-19,-Math.PI/4);makeBarrier(-19,19,-Math.PI/4);
  /* portais de spawn */
  makePortal(0,-28.6,0);makePortal(0,28.6,Math.PI);
  makePortal(-28.6,0,Math.PI/2);makePortal(28.6,0,-Math.PI/2);
  /* enfeites: canecas e pamonhas decorativas nas mesas já bastam; placas de chão */
  [[-15.5,0],[15.5,0],[0,-15.5],[0,15.5]].forEach(function(p){
    var pad=cyl(1.15,1.3,0.12,MAT.darkMetal,p[0],0.06,p[1],scene,24);
    var ringPad=new THREE.Mesh(new THREE.TorusGeometry(1.05,0.045,8,40),MAT.amberGlow);
    ringPad.rotation.x=Math.PI/2;ringPad.position.set(p[0],0.14,p[1]);scene.add(ringPad);
  });
}
/* poeira flutuante + névoa baixa */
var dust=null,dustData=null,fogSprites=[];
function buildAtmosphere(){
  var n=520,pos=new Float32Array(n*3);dustData=[];
  for(var i=0;i<n;i++){
    pos[i*3]=rand(-30,30);pos[i*3+1]=rand(0.3,7.5);pos[i*3+2]=rand(-30,30);
    dustData.push({s:rand(0.05,0.3),p:rand(0,9)});
  }
  var geo=new THREE.BufferGeometry();
  geo.setAttribute("position",new THREE.BufferAttribute(pos,3));
  dust=new THREE.Points(geo,new THREE.PointsMaterial({color:0x9fd8ff,size:0.09,map:glowTex,
    transparent:true,opacity:0.5,depthWrite:false,blending:THREE.AdditiveBlending}));
  scene.add(dust);
  for(var f=0;f<12;f++){
    var spr=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,
      color:f%3?0x35507e:0x5e2a63,transparent:true,opacity:rand(0.05,0.12),depthWrite:false}));
    spr.position.set(rand(-28,28),rand(0.4,1.6),rand(-28,28));
    var sc=rand(8,14);spr.scale.set(sc,sc*0.32,1);
    spr.userData.vx=rand(-0.25,0.25);spr.userData.vz=rand(-0.18,0.18);
    scene.add(spr);fogSprites.push(spr);
  }
}
buildArena();buildProps();buildAtmosphere();
