/* ============ 09 · KIT VISUAL COMPARTILHADO (armas + inimigos, v1.0.3) ============
   Materiais e geometrias compartilhados: detalhe procedural sem vazar
   recurso por spawn. Materiais daqui entram em sharedMaterialSet e
   nunca sao descartados pelo disposeTransientObject. */
var panelTex=circuitTex; /* circuito cinza tingido (v1.4.3) */
var screenTex=canvasTex(128,80,function(g,w,h){
  g.fillStyle="#03141f";g.fillRect(0,0,w,h);
  g.strokeStyle="rgba(56,224,255,0.8)";g.lineWidth=3;g.strokeRect(3,3,w-6,h-6);
  g.fillStyle="#7dd3fc";g.font="900 21px Arial";g.textAlign="left";
  g.fillText("16GB",10,27);
  g.fillStyle="#ffb52e";g.fillRect(10,36,86,7);
  g.fillStyle="rgba(61,255,142,0.9)";g.fillRect(10,49,58,7);
  g.fillStyle="rgba(240,77,255,0.85)";g.fillRect(10,62,72,7);
  g.fillStyle="#eaf7ff";g.font="700 13px Arial";g.fillText("OK",104,27);
});
var plate404Tex=canvasTex(128,128,function(g,w,h){
  g.fillStyle="#450a0a";g.fillRect(0,0,w,h);
  for(var x=-32;x<w;x+=32){
    g.save();g.translate(x,0);g.rotate(0.6);
    g.fillStyle="#ffb52e";g.fillRect(0,-20,15,26);g.fillRect(0,h-6,15,26);
    g.restore();
  }
  g.fillStyle="#ffffff";g.font="900 56px Arial";g.textAlign="center";
  g.fillText("404",w/2,h/2+20);
  g.fillStyle="#ffb52e";g.font="700 17px Arial";g.fillText("ERRO FATAL",w/2,h-24);
  speckle(g,w,h,160,0.16,false);
});
var VMAT={
  polymer:classStd(0x3a4a63,"plastic",{map:panelTex}),
  polymerBlue:classStd(0x2e3d5c,"plastic"),
  steel:classStd(0x9fb4cc,"polished"),
  steelDark:classStd(0x3a465e,"polished"),
  rubber:classStd(0x0d1119,"plastic"),
  glove:classStd(0x232d3f,"plastic"),
  glovePad:classStd(0x111827,"plastic"),
  sleeve:classStd(0x134e4a,"plastic"),
  brass:classStd(0xd4af37,"polished"),
  copper:classStd(0xb87333,"polished"),
  wood:classStd(0x6e4520,"concrete"),
  woodDark:classStd(0x472b12,"concrete"),
  olive:classStd(0x3f6212,"plastic"),
  oliveDark:classStd(0x2a420c,"plastic"),
  enemyDark:classStd(0x161e30,"polished"),
  joint:classStd(0x0b0f18,"oxidized"),
  warn:new THREE.MeshBasicMaterial({color:0xffb52e}),
  screen:new THREE.MeshBasicMaterial({map:screenTex}),
  plate404:classStd(0xffffff,"oxidized",{map:plate404Tex}),
  lens:std(0x06202e,0.12,0.2,{emissive:0x0e7490,emissiveIntensity:1.7,
    transparent:true,opacity:0.94}),
  redLens:std(0x2a050c,0.15,0.2,{emissive:0xff2244,emissiveIntensity:1.5}),
  eggSac:std(0x92600a,0.45,0.1,{emissive:0xffb52e,emissiveIntensity:0.9}),
  tie:classStd(0xb91c1c,"plastic"),
  cape:classStd(0x1e1b3a,"plastic",{side:THREE.DoubleSide})
};
function sph(r,mat,x,y,z,parent){
  var m=new THREE.Mesh(cachedGeo("s"+r,function(){
    return new THREE.SphereGeometry(r,14,10);}),mat);
  m.position.set(x||0,y||0,z||0);if(parent)parent.add(m);return m;
}
function cone(r,h,mat,x,y,z,parent){
  var m=new THREE.Mesh(cachedGeo("k"+r+","+h,function(){
    return new THREE.ConeGeometry(r,h,10);}),mat);
  m.position.set(x||0,y||0,z||0);if(parent)parent.add(m);return m;
}
function tor(r,t,mat,x,y,z,parent){
  var m=new THREE.Mesh(cachedGeo("t"+r+","+t,function(){
    return new THREE.TorusGeometry(r,t,8,26);}),mat);
  m.position.set(x||0,y||0,z||0);if(parent)parent.add(m);return m;
}
function led(parent,mat,w,h,d,x,y,z){
  var m=box(w,h,d,mat,x,y,z,parent);
  m.castShadow=false;m.receiveShadow=false;return m;
}
function railTeeth(parent,y,z0,n,step,w){
  for(var i=0;i<n;i++)led(parent,VMAT.steelDark,w||0.09,0.028,0.04,0,y,z0+i*step);
}
function sideVents(parent,x,y,z0,n,step,mat){
  for(var i=0;i<n;i++)
    led(parent,mat||VMAT.rubber,0.014,0.038,0.055,x,y,z0+i*step);
}
function screwHeads(parent,x,y,zs){
  zs.forEach(function(z){
    var sc=cyl(0.015,0.015,0.014,VMAT.steel,x,y,z,parent,10);
    sc.rotation.z=Math.PI/2;sc.castShadow=false;
  });
}
function makePulse(hex){
  return {mat:new THREE.MeshBasicMaterial({color:hex}),
    base:new THREE.Color(hex)};
}
function fingerSet(parent,x,y,z,rotX){
  for(var f=0;f<4;f++){
    var fg=rbox(0.024,0.085,0.034,VMAT.glovePad,x-0.042+f*0.028,y,z,parent);
    fg.rotation.x=rotX||0;
    var kn=rbox(0.026,0.03,0.036,VMAT.glove,x-0.042+f*0.028,y+0.045,z+0.004,parent);
    kn.rotation.x=rotX||0;
  }
  var thumb=rbox(0.03,0.09,0.034,VMAT.glove,x+0.062,y+0.01,z+0.01,parent);
  thumb.rotation.z=-0.5;thumb.rotation.x=rotX||0;
}
function gripGrooves(parent,y0,z,n,rotX){
  for(var i=0;i<n;i++){
    var gr=led(parent,VMAT.rubber,0.098,0.016,0.02,0,y0-i*0.055,z+i*0.012);
    gr.rotation.x=rotX||0;
  }
}

/* Personalidade da arma (pacote visual 2, v1.4.4): desgaste nas
   quinas, placa de série com inscrição em traços, parafusos e
   indicador de munição em segmentos no corpo. Tudo com material
   que já funde no escopo da arma (estático ou pulso vivo), então
   não nasce draw novo; fica na lateral/embaixo pra nunca tapar
   a mira no ADS (lição da escopeta, v1.0.4). O indicador usa o
   material de pulso: quem avisa munição baixa é a cor/ritmo do
   pulso inteiro (animateWeaponVisual), sem material novo. */
function weaponWearKit(g,pulseMat,side,x,y,z,len){
  var sx=side*(Math.abs(x));
  /* placa de série: aço com três traços de inscrição */
  led(g,VMAT.steel,0.014,0.055,len,sx,y,z);
  for(var i=0;i<3;i++)
    led(g,VMAT.rubber,0.016,0.012,len*0.2,sx+side*0.002,
      y+0.016-i*0.016,z-len*0.22);
  /* desgaste: faixa escura raspada na quina inferior */
  var scuff=led(g,VMAT.rubber,0.016,0.03,len*1.15,sx,y-0.075,z);
  scuff.rotation.x=0.04;
  led(g,VMAT.steelDark,0.016,0.014,len*0.7,sx,y-0.052,z+len*0.1);
  screwHeads(g,sx+side*0.004,y+0.055,[z-len*0.42,z+len*0.42]);
  /* indicador de munição: 3 segmentos do pulso da arma */
  for(var s=0;s<3;s++)
    led(g,pulseMat,0.016,0.02,0.045,sx,y+0.055,
      z-len*0.3+s*0.065);
}
/* luva mais presente: dorso acolchoado, punho com anel do pulso
   e manga do antebraço descendo pra fora da mira */
function glovePresence(g,pulseMat,x,y,z,rotX,side){
  var pad=box(0.105,0.035,0.13,VMAT.glovePad,x,y+0.055,z,g);
  pad.rotation.x=rotX||0;pad.castShadow=false;
  led(g,VMAT.rubber,0.11,0.016,0.05,x,y+0.04,z+0.045);
  var cuff=cyl(0.078,0.078,0.035,pulseMat,x,y-0.03,z+0.1,g,10);
  cuff.rotation.x=1.15;cuff.castShadow=false;
  var sleeve=cyl(0.07,0.088,0.32,VMAT.sleeve,
    x+(side||1)*0.045,y-0.13,z+0.2,g,8);
  sleeve.rotation.x=1.12;sleeve.rotation.z=(side||1)*-0.22;
  sleeve.castShadow=false;
}
