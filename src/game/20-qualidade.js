/* ============ 20 · QUALIDADE ============ */
/* Item 12 do checklist (v1.1.5): o modo auto ganhou resolução
   dinâmica. Antes ele só subia/descia de preset (baixo/médio/alto)
   com o pixelRatio fixo do nível; agora a primeira resposta a frame
   lento é baixar a escala de resolução (1,0 → 0,6 do teto do
   aparelho) em passos espaçados, e só com a escala no piso é que o
   preset desce. A volta é mais lenta que a descida (histerese:
   faixa morta entre goodMs e badMs, sustentação maior pra subir e
   cooldown após cada mudança), então não fica oscilando. Bloom no
   auto só com folga: desliga com a escala baixa e só volta perto
   do teto. Modos manuais ignoram tudo isso e usam o teto do nível.
   O teto de inimigos não mora mais aqui (CONFIG.caps.enemies). */
var autoLevel=null;
var qualityCeiling=(softwareGL||(navigator.hardwareConcurrency&&navigator.hardwareConcurrency<=2))?"low":(isTouch?"med":"high");
var qualityRank={low:0,med:1,high:2};
var qualityNames=["low","med","high"];
var adaptiveState={rank:qualityRank[qualityCeiling],scale:1,
  bad:0,good:0,cooldown:0,bloom:true,shadow:true};
/* perfil gráfico resolvido (v1.4.6): baixo/médio/alto do preset
   e ultra só no alto em desktop sem toque/software */
var graphicsProfile="high";
var adaptiveEmaMs=0,adaptiveEvalAccum=0;
function resolveQuality(){
  if(qualitySetting!=="auto")return qualitySetting;
  if(autoLevel)return autoLevel;
  if(softwareGL||(navigator.hardwareConcurrency&&navigator.hardwareConcurrency<=2))return "low";
  return isTouch?"med":"high";
}
function resetAdaptiveQuality(){
  adaptiveState.rank=qualityRank[qualityCeiling];
  adaptiveState.scale=1;adaptiveState.bad=0;adaptiveState.good=0;
  adaptiveState.cooldown=0;adaptiveState.bloom=true;
  adaptiveState.shadow=true;
  adaptiveEmaMs=0;adaptiveEvalAccum=0;
}
/* limiares a partir do alvo de frame: com trava de FPS o alvo é a
   trava (frame de 33ms a 30 FPS não é lentidão); sem trava, 60 FPS */
function adaptiveThresholds(fpsCap){
  var targetMs=fpsCap>0?1000/fpsCap:1000/60;
  return{badMs:Math.max(20,targetMs*1.25),goodMs:targetMs*1.08};
}
/* Passo do adaptativo (puro, testável fora do jogo): recebe a média
   móvel do frame e o tempo da janela, muta o estado e devolve a
   ação. Política v1.4.6: frame lento desliga primeiro o pós
   (post-off), depois a sombra real (shadow-off), só então baixa
   a resolução (scale-down) e por último o preset (level-down);
   a recuperação anda na ordem inversa. Quem chama aplica
   (applyQuality) e avisa o jogador quando o preset muda. */
function adaptiveQualityStep(st,avgMs,windowSec,opts){
  var action="none";
  if(!(windowSec>0)||!(avgMs>0))return action;
  if(st.cooldown>0){
    st.cooldown=Math.max(0,st.cooldown-windowSec);
    st.bad=0;st.good=0;return action;
  }
  if(avgMs>opts.badMs){
    st.bad+=windowSec;st.good=0;
    if(st.bad>=opts.badSustainSeconds){
      if(opts.hasPost&&st.bloom){
        st.bloom=false;action="post-off";
      }else if(opts.hasShadow&&st.shadow){
        st.shadow=false;action="shadow-off";
      }else if(st.scale>opts.minScale+1e-9){
        st.scale=Math.max(opts.minScale,
          Math.round((st.scale-opts.step)*100)/100);
        action="scale-down";
      }else if(st.rank>0){
        st.rank--;st.scale=opts.levelDownScale;
        st.bloom=true;st.shadow=true;action="level-down";
      }
      st.bad=0;
      if(action!=="none")st.cooldown=opts.cooldownSeconds;
    }
  }else if(avgMs<=opts.goodMs){
    st.good+=windowSec;st.bad=0;
    if(st.scale<1-1e-9&&st.good>=opts.goodSustainScaleSeconds){
      st.scale=Math.min(1,Math.round((st.scale+opts.step)*100)/100);
      action="scale-up";
    }else if(st.scale>=1-1e-9&&opts.hasShadow&&!st.shadow&&
        st.good>=opts.goodSustainScaleSeconds){
      st.shadow=true;action="shadow-on";
    }else if(st.scale>=1-1e-9&&opts.hasPost&&!st.bloom&&
        st.good>=opts.goodSustainScaleSeconds){
      st.bloom=true;action="post-on";
    }else if(st.scale>=1-1e-9&&st.rank<opts.ceilingRank&&
        st.good>=opts.goodSustainLevelSeconds){
      st.rank++;st.scale=opts.levelUpScale;
      st.bloom=true;st.shadow=true;action="level-up";
    }
    if(action!=="none"){st.good=0;st.cooldown=opts.cooldownSeconds;}
  }else{st.bad=0;st.good=0;} /* faixa morta: nem sobe nem desce */
  return action;
}
function effectivePixelRatio(){
  var dpr=window.devicePixelRatio||1;
  var ceiling=qualityLevel==="low"?CONFIG.render.pixelRatioCap.low
    :Math.min(dpr,CONFIG.render.pixelRatioCap[qualityLevel]);
  var scale=qualitySetting==="auto"?adaptiveState.scale:1;
  return ceiling*scale;
}
/* contadores pro diagnóstico/teste: casters na cena e luzes
   pontuais acesas (pool do mapa + clarão da arma) */
function renderStats(){
  var casters=0,pointActive=0;
  /* traverseVisible: inimigo escondido no pool (item 14, v1.1.8)
     não projeta sombra nem conta como caster */
  scene.traverseVisible(function(o){if(o.isMesh&&o.castShadow)casters++;});
  for(var i=0;i<mapLightPool.length;i++)
    if(mapLightPool[i].intensity>0.01)pointActive++;
  if(muzzleLight.intensity>0.01)pointActive++;
  return{casters:casters,batch:batchStats,pointLightsActive:pointActive,
    pointLightsTotal:mapLightPool.length+1,
    pixelRatio:Math.round(renderer.getPixelRatio()*100)/100,
    scale:qualitySetting==="auto"?adaptiveState.scale:1,
    bloom:useBloom,shadow:renderer.shadowMap.enabled,
    profile:graphicsProfile,
    fxaa:!!(fxaaPass&&fxaaPass.enabled&&useBloom)};
}
function applyQuality(){
  var prevShadowEnabled=renderer.shadowMap.enabled;
  var prevShadowType=renderer.shadowMap.type;
  qualityLevel=resolveQuality();
  if(qualitySetting==="auto")
    adaptiveState.rank=qualityRank[qualityLevel];
  /* perfil gráfico do aparelho (v1.4.6): manda em bloom/FXAA,
     tamanho/tipo da sombra, anisotropia, feixes e partículas */
  graphicsProfile=graphicsProfileFor(qualityLevel,isTouch,softwareGL);
  var prof=graphicsProfileDef(graphicsProfile);
  var pr=effectivePixelRatio();
  renderer.setPixelRatio(pr);
  var autoPost=qualitySetting!=="auto"||adaptiveState.bloom;
  var autoShadow=qualitySetting!=="auto"||adaptiveState.shadow;
  if(qualityLevel==="low"){
    renderer.shadowMap.enabled=false;
    moon.castShadow=false;useBloom=false;
    if(rain)rain.visible=false;
  }else{
    renderer.shadowMap.enabled=true;
    /* sombra inteligente: resolução e suavidade por perfil;
       adaptativo pode desligar a projeção sem recompilar
       (moon.castShadow, shadowMap continua ligado) */
    moon.castShadow=autoShadow;
    renderer.shadowMap.type=prof.shadowSoft
      ?THREE.PCFSoftShadowMap:THREE.PCFShadowMap;
    if(moon.shadow.mapSize.x!==prof.shadowMap){
      moon.shadow.mapSize.set(prof.shadowMap,prof.shadowMap);
      if(moon.shadow.map){moon.shadow.map.dispose();
        moon.shadow.map=null;}}
    if(qualityLevel==="med"){
      useBloom=false;
      if(rain)rain.geometry.setDrawRange(0,
        CONFIG.render.rainDraw.med);
    }else{
      ensureComposer();
      /* bloom seletivo: perfil com pós + opção do jogador +
         folga do adaptativo (política pós-antes-da-resolução) */
      useBloom=!!composer&&bloomAllowedFor(graphicsProfile,
        settings.bloom,autoPost);
      if(rain)rain.geometry.setDrawRange(0,
        CONFIG.render.rainDraw.high);
    }
  }
  if(fxaaPass)fxaaPass.enabled=useBloom&&prof.fxaa;
  if(composer&&composer.setPixelRatio)composer.setPixelRatio(pr);
  applyAnisotropy(prof.anisotropy);
  if(typeof syncBeamVisibility==="function")
    syncBeamVisibility(graphicsProfile);
  /* item 11 (v1.1.5): shadowMap manual em todos os níveis — o loop
     atualiza a cada 2 frames; aqui só força a próxima atualização
     (sair do baixo precisa da sombra de volta já no 1º frame) */
  renderer.shadowMap.autoUpdate=false;
  shadowForceUpdate=true;
  /* merge: ligar/desligar shadowMap em runtime exige recompilar os
     materiais, senão a sombra pode não voltar ao sair do "low"
     (regressão da v17 — não remover). Trocar o tipo (PCF/soft)
     idem. */
  if(renderer.shadowMap.enabled!==prevShadowEnabled||
     renderer.shadowMap.type!==prevShadowType){
    var seenMats=new Set();
    scene.traverse(function(o){
      if(!o.material)return;
      (Array.isArray(o.material)?o.material:[o.material]).forEach(function(m){
        if(m&&!seenMats.has(m)){seenMats.add(m);m.needsUpdate=true;}
      });
    });
  }
  applyMapVisibility();
  syncAtmosphereVisibility();
  /* item 6 (v1.0.9): qualidade nova pode mudar sombra/bloom, então
     os programas da Rua Neon compilados na qualidade antiga podem
     não servir; reagenda (a tentativa espera fora do combate). A
     contagem de luzes não muda mais (pool fixo, item 11). */
  if((streetPrewarmed||roofPrewarmed)&&
     streetWarmedQuality!==qualityLevel)
    scheduleStreetPrewarm();
  onResize();
  document.querySelectorAll("#qualitySeg button,#qualitySegP button").forEach(function(b){
    b.classList.toggle("active",b.getAttribute("data-q")===qualitySetting);
  });
}
function onResize(){
  var w=window.innerWidth,h=window.innerHeight;
  camera.aspect=w/h;camera.updateProjectionMatrix();
  renderer.setSize(w,h);
  if(composer)composer.setSize(w,h);
  syncFxaaResolution();
  syncRotateHint(); /* retrato estreito demais: aviso (v1.2.4) */
}
window.addEventListener("resize",onResize);
window.addEventListener("orientationchange",function(){setTimeout(onResize,120);});

