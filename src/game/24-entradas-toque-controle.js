/* ============ 24 · ENTRADAS — TOQUE ============ */
joyVector.mag=0;
(function setupTouch(){
  var joyBase=$("joyBase"),joyKnob=$("joyKnob"),joyId=null;
  function joyMove(ev){
    var rect=joyBase.getBoundingClientRect();
    var cx=rect.left+rect.width/2,cy=rect.top+rect.height/2;
    var dx=ev.clientX-cx,dy=ev.clientY-cy;
    var d=Math.sqrt(dx*dx+dy*dy),max=46;
    if(d>max){dx*=max/d;dy*=max/d;d=max;}
    joyKnob.style.transform="translate("+dx+"px,"+dy+"px)";
    joyVector.x=dx/max;joyVector.y=dy/max;joyVector.mag=d/max;
  }
  function joyEnd(){
    joyId=null;joyVector.x=0;joyVector.y=0;joyVector.mag=0;
    joyKnob.style.transform="translate(0px,0px)";
  }
  joyBase.addEventListener("pointerdown",function(ev){
    ev.preventDefault();joyId=ev.pointerId;
    joyBase.setPointerCapture(ev.pointerId);joyMove(ev);
  });
  joyBase.addEventListener("pointermove",function(ev){
    if(ev.pointerId===joyId)joyMove(ev);});
  joyBase.addEventListener("pointerup",joyEnd);
  joyBase.addEventListener("pointercancel",joyEnd);
  /* arrastar na tela pra mirar */
  var lookId=null,lookLast=null;
  renderer.domElement.addEventListener("pointerdown",function(ev){
    if(ev.pointerType!=="touch"||mode!=="playing")return;
    AudioSys.init();
    lookId=ev.pointerId;lookLast={x:ev.clientX,y:ev.clientY};
  });
  renderer.domElement.addEventListener("pointermove",function(ev){
    if(ev.pointerId!==lookId||mode!=="playing")return;
    var dx=ev.clientX-lookLast.x,dy=ev.clientY-lookLast.y;
    lookLast={x:ev.clientX,y:ev.clientY};
    applyLook(dx,dy,0.0044,0.0003,0.00025);
  });
  function lookEnd(ev){if(ev.pointerId===lookId)lookId=null;}
  renderer.domElement.addEventListener("pointerup",lookEnd);
  renderer.domElement.addEventListener("pointercancel",lookEnd);
  function bindBtn(id,onDown,onUp){
    var el=$(id);
    el.addEventListener("pointerdown",function(ev){
      ev.preventDefault();ev.stopPropagation();
      el.classList.add("pressed");AudioSys.init();onDown();
    });
    function release(ev){
      if(id!=="btnAim")el.classList.remove("pressed");
      if(onUp)onUp();
    }
    el.addEventListener("pointerup",release);
    el.addEventListener("pointercancel",release);
    el.addEventListener("pointerleave",release);
  }
  /* botões de toque disparam os mesmos comandos do teclado/mouse
     (v1.1.6); dash com botão próprio, pois duplo toque no joystick
     conflitaria com correr empurrando até a borda */
  function cmd(name,arg){
    return function(){runCommand({cmd:name,arg:arg});};
  }
  bindBtn("btnFire",cmd("fireDown"),cmd("fireUp"));
  bindBtn("btnJump",cmd("jump"));
  bindBtn("btnDash",cmd("dash"));
  bindBtn("btnMelee",cmd("melee"));
  bindBtn("btnReload",cmd("reload"));
  bindBtn("btnSwap",cmd("weaponCycle",1));
  bindBtn("btnGrenade",cmd("grenade"));
  bindBtn("btnAbility",cmd("ability"));
  bindBtn("btnInteract",cmd("elevator"));
  bindBtn("btnAim",function(){
    runCommand({cmd:"adsToggle"});
    $("btnAim").classList.toggle("pressed",adsHeld);
  });
  bindBtn("btnPauseT",cmd("pause"));
})();


/* ----- 24.1 · Controle (Gamepad API) — terceira fonte ----- */
/* Item 41 do roadmap (v1.2.7): o controle alimenta os MESMOS
   comandos do teclado/mouse/toque (runCommand, seção 23) e o
   mesmo vetor de movimento (moveVectorFrom, seção 18). As decisões
   puras (deadzone, mapeamento, bordas, mira, rumble) ficam na
   seção 03; aqui só o polling por frame, os eventos de
   conexão/desconexão, o indicador menu/pausa e a navegação de
   menu. Teclado, mouse e toque não mudam: sem controle conectado
   o poll é um getGamepads vazio e nada acontece. */
function syncPadIndicator(){
  var text=padState.connected
    ?"🎮 Controle conectado: "+(padState.id||"gamepad")+
      " — RT atira · LT mira · A pula/confirma · Start pausa"
    :"🎮 Controle: nenhum detectado — conecte e aperte um botão.";
  ["padStatusMenu","padStatusPause"].forEach(function(id){
    var el=$(id);
    if(!el)return;
    el.textContent=text;
    el.classList.toggle("on",padState.connected);
  });
}
function gamepadRumble(pattern){
  var pad=padState.padRef;
  if(!pad||!settings.vibrate)return false;
  var params=padRumbleParams(pattern);
  if(params.duration<=0)return false;
  try{
    if(pad.vibrationActuator&&pad.vibrationActuator.playEffect){
      var res=pad.vibrationActuator.playEffect("dual-rumble",params);
      if(res&&res.catch)res.catch(function(){});
      return true;
    }
    if(pad.hapticActuators&&pad.hapticActuators[0]&&
       pad.hapticActuators[0].pulse){
      pad.hapticActuators[0].pulse(params.strongMagnitude,
        params.duration);
      return true;
    }
  }catch(e){}
  return false;
}
function currentGamepad(){
  var pads=null;
  try{
    if(navigator.getGamepads)pads=navigator.getGamepads();
  }catch(e){return null;}
  if(!pads)return null;
  if(padState.index>=0&&pads[padState.index]&&
     pads[padState.index].connected!==false)
    return pads[padState.index];
  for(var i=0;i<pads.length;i++)
    if(pads[i]&&pads[i].connected!==false)return pads[i];
  return null;
}
function handlePadDisconnect(){
  var wasUsed=padState.usedInRun;
  /* solta o que o controle segurava: nada fica atirando/mirando
     sozinho depois que ele some */
  if(padState.fireHeld)runCommand({cmd:"fireUp"});
  if(padState.adsHeld)runCommand({cmd:"adsUp"});
  padState.connected=false;padState.index=-1;padState.id="";
  padState.padRef=null;padState.prevButtons=[];
  padState.fireHeld=false;padState.adsHeld=false;
  padState.sprintHeld=false;
  padState.move={x:0,y:0,mag:0};padState.look={x:0,y:0,mag:0};
  padState.usedInRun=false;
  syncPadIndicator();
  if(mode==="playing"){
    feed("🎮 <b>Controle desconectado</b>");
    /* se era o controle em uso nesta partida, pausa pra não
       morrer indefeso; controle reserva caindo não pausa nada */
    if(wasUsed)pauseGame();
  }
}
function padMenuElements(){
  var els=document.querySelectorAll(
    ".overlay:not(.hidden) button,"+
    ".overlay:not(.hidden) input,"+
    ".overlay:not(.hidden) summary,"+
    "#saveConfirmOv:not(.hidden) button");
  var out=[];
  els.forEach(function(el){
    if(el.disabled||el.type==="hidden")return;
    if(el.offsetParent===null&&el!==document.activeElement)return;
    out.push(el);
  });
  return out;
}
function padMenuNavigate(dir){
  if(mode==="playing")return false;
  var els=padMenuElements();
  if(!els.length)return false;
  var idx=els.indexOf(document.activeElement);
  var step=(dir==="down"||dir==="right")?1:-1;
  var next=idx<0?(step>0?0:els.length-1)
    :(idx+step+els.length)%els.length;
  els[next].focus();
  AudioSys.init();
  return true;
}
function padConfirm(){
  if(mode==="playing")return false;
  var els=padMenuElements();
  var active=document.activeElement;
  if(active&&els.indexOf(active)>=0){
    if(active.tagName==="INPUT"&&active.type==="text"){
      active.blur();return true;
    }
    active.click();
    return true;
  }
  /* sem foco: ação principal da tela */
  if(mode==="menu")startGame(false);
  else if(mode==="paused")resumeGame();
  else if(mode==="shop")closeShop();
  else if(mode==="over")startGame(true);
  return true;
}
function pollGamepad(dt){
  if(fatalState.shown||rotateHintState.visible){
    padState.move={x:0,y:0,mag:0};
    return;
  }
  var pad=currentGamepad();
  if(!pad){
    if(padState.connected)handlePadDisconnect();
    return;
  }
  var snap=padSnapshot(pad);
  if(!padState.connected||padState.index!==pad.index){
    padState.connected=true;
    padState.index=pad.index;
    padState.id=String(pad.id||"gamepad").slice(0,60);
    /* o botão que acordou o controle não dispara comando: as
       bordas começam da foto atual */
    padState.prevButtons=snap.buttons.slice();
    syncPadIndicator();
    if(mode==="playing")feed("🎮 <b>Controle conectado</b>");
  }
  padState.padRef=pad;
  var edges=padEdgeCommands(padState.prevButtons,snap.buttons,
    mode,{intermission:intermission>0});
  padState.prevButtons=snap.buttons.slice();
  if(mode==="playing"){
    padState.move=snap.move;
    padState.look=snap.look;
    padState.sprintHeld=snap.sprint;
    if(snap.move.mag>0||snap.look.mag>0||edges.length){
      padState.usedInRun=true;
      AudioSys.init();
    }
    if(snap.look.mag>0&&dt>0){
      var r=padLookAngles(player.yaw,player.pitch,snap.look,dt,
        settings.padSens,adsAmount,settings.adsSens,
        weaponSensFactor(settings.weaponSens,curW().kind));
      tutorialNoteLook(Math.abs(r.yaw-player.yaw)+
        Math.abs(r.pitch-player.pitch));
      player.yaw=r.yaw;player.pitch=r.pitch;
      lookSwayX=clamp(lookSwayX-snap.look.x*0.004,-0.03,0.03);
      lookSwayY=clamp(lookSwayY+snap.look.y*0.003,-0.025,0.025);
    }
  }else{
    padState.move={x:0,y:0,mag:0};
    padState.look={x:0,y:0,mag:0};
    padState.sprintHeld=false;
    /* analógico esquerdo navega nos menus com repetição */
    var dir=padMenuStickDirection(snap.move.x,snap.move.y);
    var now=performance.now();
    if(dir&&now>=padState.menuNextAt){
      padMenuNavigate(dir);
      padState.menuNextAt=now+CONFIG.gamepad.menuRepeatMs;
    }else if(!dir)padState.menuNextAt=0;
  }
  edges.forEach(function(c){
    if(c.cmd==="fireDown"||c.cmd==="fireUp"){
      if(mode!=="playing")return;
      padState.fireHeld=c.cmd==="fireDown";
    }
    if(c.cmd==="adsDown"||c.cmd==="adsUp"){
      if(mode!=="playing")return;
      padState.adsHeld=c.cmd==="adsDown";
    }
    runCommand(c);
  });
}
window.addEventListener("gamepadconnected",function(ev){
  var pad=ev.gamepad;
  if(!pad)return;
  padState.connected=true;
  padState.index=pad.index;
  padState.id=String(pad.id||"gamepad").slice(0,60);
  padState.padRef=pad;
  padState.prevButtons=padSnapshot(pad).buttons.slice();
  syncPadIndicator();
  if(mode==="playing")feed("🎮 <b>Controle conectado</b>");
});
window.addEventListener("gamepaddisconnected",function(ev){
  if(ev.gamepad&&ev.gamepad.index===padState.index)
    handlePadDisconnect();
});

