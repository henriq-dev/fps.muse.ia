/* ============ 23 · ENTRADAS UNIFICADAS — TECLADO E MOUSE ============ */
/* Item 22 do roadmap (v1.1.6): teclado, mouse e toque (seção 24)
   viram os MESMOS comandos internos. Quem traduz evento em comando
   é keyCommand (teclas, puro/testável) e os handlers abaixo/botões
   de toque; quem executa é runCommand, num lugar só. Movimento e
   olhar também são únicos: moveVectorFrom/sprintHeld (seção 18) e
   applyLook aqui. Teclas, botões e sensibilidades não mudaram, e o
   buffer de tiro continua dentro de tryShoot, igual pros dois. */
function keyCommand(k,state,ctx,bindings){
  ctx=ctx||{};
  /* v1.3.0: comandos leem as teclas configuradas; secundárias
     fixas (E cafezinho, Esc pausa, dígitos) continuam valendo.
     Na loja, A/D/Z/X/C/V e dígitos seguem sendo da loja. */
  var b=sanitizeKeyBindings(bindings);
  if(k===b.jump)return{cmd:state==="shop"?"closeShop":"jump"};
  if(k===b.sprint)return state==="playing"?{cmd:"sprintArm"}:null;
  if(state==="playing"){
    /* pular tutorial (v1.4.0): T só quando livre — se o jogador
       remapeou alguma ação pra T, a ação dele vence */
    if(k==="t"&&ctx.tutorialActive&&
       !Object.keys(b).some(function(a){return b[a]==="t";}))
      return{cmd:"tutorialSkip"};
    if(k===b.reload)return{cmd:"reload"};
    if(k>="1"&&k<="6")return{cmd:"weapon",arg:parseInt(k,10)-1};
    if(k===b.grenade)return{cmd:"grenade"};
    if(k===b.melee)return{cmd:"melee"};
    if(k===b.ability||k==="e")return{cmd:"ability"};
    if(k===b.interact)return{cmd:"interact"};
    if(k===b.shop&&ctx.intermission)return{cmd:"shop"};
    if(k===b.pause)return{cmd:"pause"};
    if(k==="escape"&&!ctx.pointerLocked)return{cmd:"pause"};
  }else if(state==="shop"){
    if(k>="1"&&k<="6")return{cmd:"buyItem",arg:parseInt(k,10)-1};
    if(k>="7"&&k<="9")return{cmd:"buySkin",arg:parseInt(k,10)-7};
    if(k==="0")return{cmd:"buySkin",arg:3};
    /* upgrades de arma (v1.2.9): A/D trocam a arma do seletor,
       Z/X/C/V compram dano/cadência/pente/reserva dela */
    if(k==="a")return{cmd:"cycleUpgradeWeapon",arg:-1};
    if(k==="d")return{cmd:"cycleUpgradeWeapon",arg:1};
    if(k==="z")return{cmd:"buyUpgrade",arg:0};
    if(k==="x")return{cmd:"buyUpgrade",arg:1};
    if(k==="c")return{cmd:"buyUpgrade",arg:2};
    if(k==="v")return{cmd:"buyUpgrade",arg:3};
    if(k==="enter")return{cmd:"closeShop"};
    if(k===b.interact)return{cmd:"elevator"};
  }else if(state==="paused"){
    if(k===b.pause||k==="escape")return{cmd:"resume"};
  }else if(state==="menu"){
    /* Enter com o botão de diagnóstico focado só alterna o botão
       (click nativo); sem isto, o keydown iniciava a partida e o
       click seguinte desfazia o diagnóstico recém-ligado */
    if(k==="enter"&&!ctx.diagFocused)return{cmd:"start"};
  }else if(state==="over"){
    if(k==="enter")return{cmd:"startKeep"};
  }
  if(k===b.sound)return{cmd:"sound"};
  return null;
}
/* dash no PC (v1.1.0): Shift já era correr segurando, então o dash
   é o toque — soltar em até tapMaxMs dispara; segurar é só sprint */
function dashTapDecision(downAt,upAt,tapMaxMs){
  return upAt-downAt<=tapMaxMs;
}
/* olhar único: mouse e toque só mudam a sensibilidade base e a
   escala do balanço (sway); a rotação e os limites são os mesmos */
var lookScratch={yaw:0,pitch:0};
function lookRotation(yaw,pitch,dx,dy,sens,out){
  out=out||{yaw:0,pitch:0};
  out.yaw=yaw-dx*sens;
  var p=pitch-dy*sens;
  out.pitch=p<-1.45?-1.45:(p>1.45?1.45:p);
  return out;
}
function applyLook(dx,dy,baseSens,swayScaleX,swayScaleY){
  /* sensibilidade de ADS própria (v1.2.4): multiplicador só
     mirando; fora do ADS o fator é 1 e o padrão 1,00x mantém a
     redução histórica de 0,45 no ADS cheio */
  var sens=baseSens*settings.sens*
    adsLookFactor(adsAmount,settings.adsSens)*
    weaponSensFactor(settings.weaponSens,curW().kind);
  var r=lookRotation(player.yaw,player.pitch,dx,dy,sens,lookScratch);
  tutorialNoteLook(Math.abs(r.yaw-player.yaw)+
    Math.abs(r.pitch-player.pitch));
  player.yaw=r.yaw;player.pitch=r.pitch;
  lookSwayX=clamp(lookSwayX-dx*swayScaleX,-0.03,0.03);
  lookSwayY=clamp(lookSwayY+dy*swayScaleY,-0.025,0.025);
}
function runCommand(c){
  if(!c)return false;
  switch(c.cmd){
    case "jump":jump();break;
    case "dash":tryDash();break;
    case "sprintArm":
      shiftDownAt=performance.now();shiftDashArmed=true;break;
    case "fireDown":fireHeld=true;tryShoot();break;
    case "fireUp":fireHeld=false;break;
    case "adsDown":adsHeld=true;break;
    case "adsUp":adsHeld=false;break;
    case "adsToggle":adsHeld=!adsHeld;break;
    case "reload":startReload();break;
    case "weapon":swapWeapon(c.arg);break;
    case "weaponCycle":swapWeapon(curWeapon+c.arg);break;
    case "grenade":throwGrenade();break;
    case "melee":tryMelee();break;
    case "ability":activateAbility();break;
    case "interact":{
      var near=nearestElevator();
      if(near.el&&near.dist<6)useElevator();
      else feed("Chegue perto do <b>elevador</b> pra trocar de mapa");
      break;}
    case "elevator":useElevator();break;
    case "shop":
      if(runMode==="survival")
        feed("Sobrevivência <b>não tem loja</b> — segura a onda, técnico");
      else openShop();
      break;
    case "closeShop":closeShop();break;
    case "tutorialSkip":skipTutorial();break;
    case "pause":pauseGame();break;
    case "resume":resumeGame();break;
    case "buyItem":buyShopItem(SHOP_ITEMS[c.arg].id);break;
    case "buySkin":buySkin(CONFIG.skins.order[c.arg]);break;
    case "buyUpgrade":buyWeaponUpgrade(shopUpgradeKind,
      CONFIG.weaponUpgrades.order[c.arg]);break;
    case "cycleUpgradeWeapon":cycleUpgradeWeapon(c.arg);break;
    case "start":startGame(false);break;
    case "startKeep":startGame(true);break;
    /* controle (v1.2.7, item 41): navegação/confirmação de menu
       e volta ao menu pelo botão B no game over */
    case "menuNav":padMenuNavigate(c.arg);break;
    case "confirm":padConfirm();break;
    case "menu":toMenu();break;
    case "sound":toggleSound();break;
    default:return false;
  }
  return true;
}
var keyCaptureAction=null; /* captura de tecla (v1.3.0) */
window.addEventListener("keydown",function(ev){
  var k=normalizeKeyName(ev.key);
  var tgt=ev.target;
  /* captura de tecla (v1.3.0): a próxima tecla vira o binding
     (ou cancela com Esc); nenhum comando do jogo vaza */
  if(keyCaptureAction){
    ev.preventDefault();
    finishKeyCapture(k);
    return;
  }
  /* digitando o nome do ranking (v1.2.7): tecla é texto, não
     comando do jogo (Enter não inicia partida, R não recarrega) */
  if(tgt&&(tgt.tagName==="TEXTAREA"||tgt.tagName==="SELECT"||
     tgt.isContentEditable||
     (tgt.tagName==="INPUT"&&tgt.type==="text"))){
    if(k==="escape")tgt.blur();
    return;
  }
  /* apresentação (item 54, v1.5.0): F8 alterna a camada
     limpa em qualquer estado, sem virar comando de jogo */
  if(k===CONFIG.item54.presentation.key){
    ev.preventDefault();
    if(!ev.repeat)togglePresentationMode();
    return;
  }
  /* overlays de robustez (v1.2.4): Enter/Espaço no botão focado
     (recarregar/continuar) funciona pelo clique nativo, mas
     nenhum comando do jogo vaza por trás da tela */
  if(fatalState.shown||rotateHintState.visible){
    if(k===" "&&!(tgt&&tgt.tagName==="BUTTON"))ev.preventDefault();
    return;
  }
  if(k===" "||k===settings.keyBindings.jump)ev.preventDefault();
  /* coop local (v1.5.2): setas são do P2 — sem rolar a
     página nem ativar botão focado com Enter jogando */
  if(typeof runCoopActive==="function"&&runCoopActive()&&
     mode==="playing"&&
     (k.indexOf("arrow")===0||k==="enter"||
      k===CONFIG.item54.coop.keys.fire||
      k===CONFIG.item54.coop.keys.dash))
    ev.preventDefault();
  keys[k]=true; /* estado segurado do movimento (seção 18) */
  if(ev.repeat)return;
  runCommand(keyCommand(k,mode,{
    tutorialActive:tutorial.active,
    intermission:intermission>0,
    pointerLocked:pointerLocked,
    diagFocused:!!(tgt&&tgt.getAttribute&&
      tgt.getAttribute("data-setting-toggle")==="diag")
  },settings.keyBindings));
});
window.addEventListener("keyup",function(ev){
  var k=normalizeKeyName(ev.key);
  keys[k]=false;
  var tgt=ev.target;
  if(tgt&&tgt.tagName==="INPUT"&&tgt.type==="text")return;
  if(k===settings.keyBindings.sprint&&shiftDashArmed){
    shiftDashArmed=false;
    if(mode==="playing"&&dashTapDecision(shiftDownAt,
        performance.now(),CONFIG.dash.tapMaxMs))
      runCommand({cmd:"dash"});
  }
});
window.addEventListener("blur",function(){
  keys={};clearActionInputs();
  autoPauseForFocusLoss("blur"); /* só de "playing" (v1.2.4) */
});
document.addEventListener("visibilitychange",function(){
  if(document.hidden){
    autoPauseForFocusLoss("visibility"); /* já suspende o áudio */
    AudioSys.suspendAudio(); /* menu/loja/game over também silenciam */
  }else if(mode!=="paused"){
    AudioSys.resumeAudio(); /* na pausa, só o CONTINUAR retoma */
  }
});
/* pagehide cobre ligação/notificação e troca de app no celular,
   inclusive quando visibilitychange não dispara (v1.2.4); voltar
   do bfcache (pageshow) retoma só o áudio fora da pausa — a
   partida continua pausada esperando o CONTINUAR */
window.addEventListener("pagehide",function(){
  keys={};clearActionInputs();
  if(!autoPauseForFocusLoss("pagehide"))AudioSys.suspendAudio();
});
window.addEventListener("pageshow",function(){
  if(mode!=="paused"&&!document.hidden)AudioSys.resumeAudio();
  syncRotateHint();
});
document.addEventListener("contextmenu",function(ev){ev.preventDefault();});

var dragLook=null;
renderer.domElement.addEventListener("mousedown",function(ev){
  if(mode!=="playing")return;
  AudioSys.init();
  if(!pointerLocked&&!isTouch)requestLock();
  if(ev.button===0){
    runCommand({cmd:"fireDown"});
    if(!pointerLocked)dragLook={x:ev.clientX,y:ev.clientY};
  }else if(ev.button===2)runCommand({cmd:"adsDown"});
});
window.addEventListener("mouseup",function(ev){
  if(ev.button===0){runCommand({cmd:"fireUp"});dragLook=null;}
  if(ev.button===2)runCommand({cmd:"adsUp"});
});
window.addEventListener("mousemove",function(ev){
  if(mode!=="playing")return;
  var dx=0,dy=0;
  if(pointerLocked){
    if(ignoreNextLockMove){ignoreNextLockMove=false;return;}
    dx=clamp(ev.movementX||0,-CONFIG.input.mouseDeltaClamp,CONFIG.input.mouseDeltaClamp);
    dy=clamp(ev.movementY||0,-CONFIG.input.mouseDeltaClamp,CONFIG.input.mouseDeltaClamp);
  }
  else if(dragLook){
    dx=ev.clientX-dragLook.x;dy=ev.clientY-dragLook.y;
    dragLook.x=ev.clientX;dragLook.y=ev.clientY;
  }else return;
  applyLook(dx,dy,0.0021,0.00016,0.00013);
});
window.addEventListener("wheel",function(ev){
  if(mode==="playing")
    runCommand({cmd:"weaponCycle",arg:ev.deltaY>0?1:-1});
},{passive:true});

