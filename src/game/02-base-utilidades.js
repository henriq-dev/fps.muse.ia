/* ============ 02 · BASE E UTILIDADES ============ */
var $=function(id){return document.getElementById(id)};
/* Robustez de tela (v1.2.4, item 35): decisões puras + overlays.
   - Erro fatal (exceção no loop, erro não tratado, motor 3D que
     não carregou ou contexto WebGL perdido): tela amigável com
     botão de recarregar, uma vez só — o loop para de agendar
     frames (animate confere fatalState) em vez de congelar em
     silêncio ou repetir a exceção a cada frame. Se o contexto
     voltar (webglcontextrestored), a mesma tela avisa e continua
     pedindo o recarregamento, que é o caminho seguro pros
     recursos de GPU. Recorde/configurações já estão salvos.
   - Aviso de rotação: só em toque + retrato estreito onde o HUD
     não cabe (abaixo do menor tamanho já ajustado, 360×640);
     retrato que cabe (390×844, 360×640) nunca é bloqueado.
     "Continuar em retrato" dispensa pelo resto da sessão naquele
     tamanho ou maior; girar pra paisagem limpa a dispensa.
   - Pausa automática: perder foco/visibilidade ou pagehide só
     pausa a partir de "playing" — menu, loja, pausa e game over
     não sofrem transição, e eventos repetidos (blur+hidden+
     pagehide em sequência) pausam uma vez só. */
var fatalState={shown:false,kind:"",detail:""};
function fatalScreenDecision(state,kind){
  if(state&&state.shown)
    return{show:false,
      update:state.kind==="contextLost"&&kind==="contextRestored"};
  if(kind==="contextRestored")return{show:false,update:false};
  return{show:true,update:false};
}
function showFatalError(kind,detail){
  var decision=fatalScreenDecision(fatalState,kind);
  var ov=$("fatalOv"),text=$("fatalText"),
    detailEl=$("fatalDetail"),btn=$("fatalReloadBtn");
  if(decision.update){
    if(text)text.textContent="O contexto gráfico voltou, mas os "+
      "recursos da arena podem ter se perdido. Recarregue a página "+
      "para voltar com segurança — seu recorde e suas "+
      "configurações ficam salvos neste aparelho.";
    return false;
  }
  if(!decision.show)return false;
  fatalState.shown=true;
  fatalState.kind=kind||"error";
  fatalState.detail=detail?String(detail):"";
  try{
    if(typeof mode!=="undefined"&&mode==="playing"&&
       typeof pauseGame==="function")pauseGame();
  }catch(e){}
  try{
    if(typeof AudioSys!=="undefined"&&AudioSys.suspendAudio)
      AudioSys.suspendAudio();
  }catch(e){}
  try{if(document.exitPointerLock)document.exitPointerLock();}catch(e){}
  if(text)text.textContent=
    kind==="contextLost"
      ?"O navegador perdeu o contexto gráfico (WebGL) — acontece "+
       "quando o celular fica sem memória de vídeo. Recarregue a "+
       "página para voltar; seu recorde e suas configurações "+
       "ficam salvos neste aparelho."
      :(kind==="engine"
        ?"Não foi possível carregar o motor 3D. Recarregue a "+
         "página para tentar de novo."
        :"O jogo travou. Recarregue a página para tentar de novo — "+
         "seu recorde e suas configurações ficam salvos neste "+
         "aparelho.");
  if(detailEl)detailEl.textContent=fatalState.detail;
  var err=$("errBox");
  if(err)err.style.display="none";
  if(ov)ov.classList.remove("hidden");
  else if(err){
    err.style.display="block";
    err.textContent="Ops, deu um erro no jogo: "+
      (fatalState.detail||"erro desconhecido")+
      " — recarregue a página para tentar de novo.";
  }
  if(btn&&!btn.dataset.bound){
    btn.dataset.bound="1";
    btn.addEventListener("click",function(){window.location.reload();});
  }
  if(btn&&btn.focus)try{btn.focus();}catch(e){}
  return true;
}
var rotateHintState={visible:false,dismissed:null,autoPaused:false};
function rotateHintDecision(width,height,touch,dismissed){
  width=+width||0;height=+height||0;
  var portrait=height>width;
  var tooNarrow=portrait&&(width<352||height<612);
  var dismissedCovers=!!dismissed&&
    width+1>=dismissed.width&&height+1>=dismissed.height;
  return{show:!!touch&&tooNarrow&&!dismissedCovers,
    portrait:portrait,tooNarrow:tooNarrow};
}
function syncRotateHint(){
  var ov=$("rotateOv");
  if(!ov)return false;
  var d=rotateHintDecision(window.innerWidth,window.innerHeight,
    typeof isTouch!=="undefined"&&isTouch,rotateHintState.dismissed);
  if(!d.tooNarrow)rotateHintState.dismissed=null;
  if(d.show&&!rotateHintState.visible){
    rotateHintState.visible=true;
    rotateHintState.autoPaused=false;
    ov.classList.remove("hidden");
    try{
      if(typeof mode!=="undefined"&&mode==="playing"&&
         typeof pauseGame==="function"){
        pauseGame();
        rotateHintState.autoPaused=mode==="paused";
      }
    }catch(e){}
    var btn=$("rotateContinueBtn");
    if(btn&&btn.focus)try{btn.focus();}catch(e){}
  }else if(!d.show&&rotateHintState.visible){
    /* girou pra paisagem (ou a tela cresceu): some sem retomar
       sozinho — se pausou por causa do aviso, o painel de pausa
       fica esperando o CONTINUAR */
    rotateHintState.visible=false;
    rotateHintState.autoPaused=false;
    ov.classList.add("hidden");
  }
  return rotateHintState.visible;
}
function dismissRotateHint(){
  rotateHintState.dismissed={width:window.innerWidth,
    height:window.innerHeight};
  rotateHintState.visible=false;
  var ov=$("rotateOv");
  if(ov)ov.classList.add("hidden");
  var resume=rotateHintState.autoPaused;
  rotateHintState.autoPaused=false;
  if(resume&&typeof mode!=="undefined"&&mode==="paused"&&
     typeof resumeGame==="function")resumeGame();
}
function autoPauseDecision(currentMode,source,hidden){
  if(currentMode!=="playing")return false;
  if(source==="visibility")return !!hidden;
  return source==="blur"||source==="pagehide";
}
function autoPauseForFocusLoss(source){
  if(!autoPauseDecision(typeof mode==="undefined"?"":mode,source,
       document.hidden))return false;
  try{keys={};}catch(e){}
  try{
    if(typeof clearActionInputs==="function")clearActionInputs();
  }catch(e){}
  pauseGame();
  return mode==="paused";
}
window.addEventListener("error",function(e){
  showFatalError("error",
    e&&e.message?e.message:"erro desconhecido");
});
if(typeof THREE==="undefined"){
  showFatalError("engine","Motor 3D não carregou.");return;}

var reducedMotion=window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches;
var isTouch=(window.matchMedia&&window.matchMedia("(pointer: coarse)").matches)||"ontouchstart" in window;
if(isTouch)document.body.classList.add("touch");
window.addEventListener("touchstart",function(){
  if(!isTouch){isTouch=true;document.body.classList.add("touch");
    syncRotateHint();}
},{passive:true});

function clamp(v,a,b){return v<a?a:(v>b?b:v)}
/* Revisao de innerHTML (v1.3.8): dado do jogador/save/codigo
   importado NUNCA entra cru em innerHTML — ou vai por
   textContent, ou passa por escapeHTML aqui. innerHTML fica
   so pra template interno controlado (texto do jogo, numeros
   ja saneados/formatados e limpar container com ""). O
   inventario e a regra estao no src/README.md e o
   tests/smoke.js confere a contagem de usos. */
function escapeHTML(value){
  return String(value===null||value===undefined?"":value)
    .replace(/&/g,"&amp;").replace(/</g,"&lt;")
    .replace(/>/g,"&gt;").replace(/"/g,"&quot;")
    .replace(/'/g,"&#39;");
}
function lerp(a,b,t){return a+(b-a)*t}
function rand(a,b){return a+Math.random()*(b-a)}
function randi(a,b){return Math.floor(rand(a,b+1))}
function choice(arr){return arr[Math.floor(Math.random()*arr.length)]}
function dist2D(ax,az,bx,bz){var dx=ax-bx,dz=az-bz;return Math.sqrt(dx*dx+dz*dz)}
/* Item 3 do checklist (v1.0.7) — tempo, não frame:
   - chancePerFrame(p,dt): p era a chance por frame a 60 FPS; a forma
     1-(1-p)^(dt*60) mantém a mesma taxa de eventos por segundo em
     qualquer FPS e devolve exatamente p quando dt=1/60.
   - chanceRate(rate,dt): taxa de eventos por segundo (Poisson),
     1-exp(-rate*dt), para o que já era escrito como dt*rate.
   - dampFactor(rate,dt): substitui o fator linear rate*dt dos lerps
     por 1-exp(-k*dt), com k=-60*ln(1-rate/60) escolhido para o fator
     a 60 FPS ser idêntico ao antigo (rate/60); subdividir o passo
     (30 FPS = 2 passos de 60) dá o mesmo resultado total. */
function chancePerFrame(p,dt){
  if(p<=0||dt<=0)return 0;
  if(p>=1)return 1;
  return 1-Math.pow(1-p,dt*CONFIG.timing.referenceFps);
}
function rollPerFrame(p,dt){return Math.random()<chancePerFrame(p,dt);}
function chanceRate(rate,dt){
  return rate<=0||dt<=0?0:1-Math.exp(-rate*dt);
}
function dampFactor(rate,dt){
  if(rate<=0||dt<=0)return 0;
  var ref=CONFIG.timing.referenceFps;
  var legacy=clamp(rate/ref,0,0.999999);
  var k=-ref*Math.log(1-legacy);
  return 1-Math.exp(-k*dt);
}
function damp(a,b,rate,dt){return lerp(a,b,dampFactor(rate,dt));}
/* fator de decaimento multiplicativo equivalente (arrasto, knockback) */
function decayFactor(rate,dt){return 1-dampFactor(rate,dt);}
/* Item 13 do checklist (v1.1.7): pool genérico de entidades.
   Contrato único pra orbes, granadas, pamonhas do lança e pickups:
   item.active diz se está em uso; poolAcquire marca e devolve o
   primeiro livre (ou null se todos ocupados — nunca devolve item
   já ativo, então duplicar entidade na lista é impossível);
   poolRelease desmarca uma vez só (devolver duas vezes é no-op e
   retorna false). Quem chama sincroniza a visibilidade da malha. */
function poolAcquire(pool){
  for(var i=0;i<pool.length;i++)
    if(!pool[i].active){pool[i].active=true;return pool[i];}
  return null;
}
function poolRelease(item){
  if(!item||!item.active)return false;
  item.active=false;return true;
}
function poolActiveCount(pool){
  var n=0;
  for(var i=0;i<pool.length;i++)if(pool[i].active)n++;
  return n;
}

