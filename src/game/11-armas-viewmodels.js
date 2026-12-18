/* ============ 11 · ARMAS — VIEWMODELS ============ */
function buildRifle(){
  var g=new THREE.Group();
  var body=rbox(0.11,0.17,0.72,MAT.gunMetal,0,0,0,g);
  rbox(0.09,0.1,0.3,MAT.gunDark,0,0.1,-0.08,g);               /* trilho superior */
  for(var r=0;r<6;r++)box(0.1,0.035,0.045,MAT.plastic,0,0.165,-0.24+r*0.085,g);
  var guard=rbox(0.1,0.13,0.42,MAT.gunDark,0,-0.01,-0.55,g);  /* guarda-mão */
  for(var v=0;v<4;v++){
    box(0.115,0.045,0.06,MAT.cyanGlow,0,0.01,-0.7+v*0.11,g).castShadow=false;
    box(0.05,0.1,0.05,MAT.plastic,0,-0.1,-0.68+v*0.12,g);
  }
  var barrel=cyl(0.028,0.028,0.34,MAT.darkMetal,0,0.03,-0.9,g,14);
  barrel.rotation.x=Math.PI/2;
  var muzzle=cyl(0.05,0.045,0.14,MAT.gunDark,0,0.03,-1.08,g,14);
  muzzle.rotation.x=Math.PI/2;
  for(var ms=0;ms<3;ms++)box(0.11,0.03,0.035,MAT.plastic,0,0.03,-1.13+ms*0.05,g);
  /* mira red dot */
  box(0.045,0.09,0.045,MAT.plastic,0,0.19,-0.22,g);
  var sightRing=new THREE.Mesh(new THREE.TorusGeometry(0.038,0.011,8,24),MAT.plastic);
  sightRing.position.set(0,0.27,-0.22);g.add(sightRing);
  var dot=new THREE.Mesh(new THREE.SphereGeometry(0.009,8,8),MAT.redGlow);
  dot.position.set(0,0.27,-0.22);g.add(dot);
  /* célula de energia */
  var cellMat=new THREE.MeshStandardMaterial({color:0x0b3542,
    emissive:0x22d3ee,emissiveIntensity:1.35,roughness:0.2,metalness:0.1});
  var cell=cyl(0.045,0.045,0.3,cellMat,0.065,-0.02,0.08,g,14);
  cell.rotation.x=Math.PI/2;
  var cellL=cyl(0.045,0.045,0.3,cellMat,-0.065,-0.02,0.08,g,14);
  cellL.rotation.x=Math.PI/2;
  [-0.065,0.065].forEach(function(cx){
    [-0.04,0.08,0.2].forEach(function(cz){
      tor(0.052,0.012,VMAT.steelDark,cx,-0.02,cz,g);
    });
  });
  /* carregador curvo */
  var magG=new THREE.Group();magG.position.set(0,-0.24,-0.18);g.add(magG);
  var mag=rbox(0.085,0.34,0.15,MAT.gunDark,0,0,0,magG);mag.rotation.x=0.28;
  led(magG,MAT.cyanGlow,0.09,0.05,0.17,0,-0.16,-0.05);
  led(magG,VMAT.steel,0.09,0.03,0.16,0,0.1,0.02);
  sideVents(magG,0.048,-0.02,0.05,3,-0.06,MAT.cyanGlow);
  /* empunhadura + gatilho */
  var grip=rbox(0.09,0.26,0.11,MAT.plastic,0,-0.2,0.16,g);grip.rotation.x=0.42;
  var guardT=new THREE.Mesh(new THREE.TorusGeometry(0.075,0.014,8,20,Math.PI),MAT.plastic);
  guardT.position.set(0,-0.13,0.02);guardT.rotation.z=Math.PI;guardT.rotation.y=Math.PI/2;g.add(guardT);
  /* coronha */
  var stock=rbox(0.09,0.15,0.34,MAT.gunDark,0,-0.01,0.52,g);stock.rotation.x=0.06;
  rbox(0.1,0.22,0.07,MAT.plastic,0,-0.03,0.7,g);
  box(0.1,0.05,0.2,MAT.cyanGlow,0,0.06,0.5,g).castShadow=false;
  /* parafusos e detalhes laterais */
  [-0.28,-0.05,0.2].forEach(function(z){
    var screw=cyl(0.02,0.02,0.02,MAT.darkMetal,0.06,0.03,z,g,10);
    screw.rotation.z=Math.PI/2;
  });
  var cableCurve=new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(0.06,-0.05,0.22),new THREE.Vector3(0.1,-0.16,-0.1),
    new THREE.Vector3(0.05,-0.06,-0.45));
  g.add(new THREE.Mesh(new THREE.TubeGeometry(cableCurve,14,0.014,6),
    classStd(0x0e7490,"plastic")));
  /* mãos com luva */
  var glove=VMAT.glove;
  var handR=rbox(0.1,0.11,0.13,glove,0.01,-0.24,0.17,g);handR.rotation.x=0.42;
  var handL=rbox(0.1,0.1,0.16,glove,0,-0.1,-0.55,g);
  for(var f=0;f<4;f++)rbox(0.022,0.09,0.03,glove,-0.04+f*0.027,-0.13,-0.62,g);
  var sleeve=cyl(0.075,0.09,0.34,VMAT.sleeve,0.03,-0.34,0.3,g,12);
  sleeve.rotation.x=1.05;
  /* --- detalhe v1.0.3: paineis, tela, trilhos laterais, controles --- */
  var pulse=makePulse(0x38e0ff);
  [-1,1].forEach(function(side){
    var panel=rbox(0.02,0.13,0.52,VMAT.polymerBlue,side*0.06,0.0,0.02,g);
    led(g,pulse.mat,0.014,0.025,0.4,side*0.072,0.045,0.0);
    sideVents(g,side*0.072,-0.035,0.16,4,-0.09,VMAT.rubber);
    screwHeads(g,side*0.072,0.06,[0.24,-0.2]);
    for(var rt=0;rt<5;rt++)
      led(g,VMAT.steelDark,0.02,0.07,0.035,side*0.058,-0.01,-0.68+rt*0.1);
  });
  var eject=led(g,VMAT.rubber,0.016,0.06,0.14,0.062,0.045,-0.02);
  var casing=cyl(0.016,0.016,0.05,VMAT.brass,0.062,0.045,-0.02,g,8);
  casing.rotation.x=Math.PI/2;
  var selector=cyl(0.02,0.02,0.03,VMAT.steel,-0.065,-0.03,0.14,g,10);
  selector.rotation.z=Math.PI/2;
  var selLever=led(g,VMAT.steel,0.014,0.02,0.07,-0.075,-0.045,0.17);
  selLever.rotation.x=0.5;
  led(g,VMAT.steelDark,0.05,0.03,0.06,0,0.1,0.38); /* alavanca de manejo */
  var screenFrame=rbox(0.02,0.13,0.2,VMAT.rubber,-0.068,0.07,0.14,g);
  screenFrame.rotation.z=0.18;
  var screen=new THREE.Mesh(cachedGeo("wscr",function(){
    return new THREE.PlaneGeometry(0.17,0.105);}),VMAT.screen);
  screen.position.set(-0.08,0.07,0.14);screen.rotation.y=-Math.PI/2;
  screen.rotation.z=0;g.add(screen);
  var foreGrip=rbox(0.075,0.2,0.09,VMAT.polymer,0,-0.19,-0.62,g);
  foreGrip.rotation.x=0.32;
  gripGrooves(g,-0.14,0.245,3,0.42);
  var trigger=led(g,VMAT.steel,0.018,0.09,0.03,0,-0.13,0.03);
  trigger.rotation.x=0.35;
  [-0.8,-0.88].forEach(function(cz){tor(0.052,0.011,VMAT.steel,0,0.03,cz,g);});
  var cheek=rbox(0.1,0.07,0.3,VMAT.polymer,0,0.09,0.52,g);
  for(var bp=0;bp<3;bp++)led(g,VMAT.rubber,0.105,0.04,0.02,0,-0.09+bp*0.07,0.74);
  fingerSet(g,0.01,-0.27,0.2,0.42);
  fingerSet(g,0,-0.13,-0.58,0.1);
  var cuff=tor(0.085,0.02,pulse.mat,0.03,-0.34,0.3,g);cuff.rotation.x=1.05;
  weaponWearKit(g,pulse.mat,1,0.075,-0.01,0.05,0.34);
  glovePresence(g,pulse.mat,0,-0.1,-0.55,0.1,-1);
  var muzzleRef=new THREE.Object3D();muzzleRef.position.set(0,0.03,-1.18);g.add(muzzleRef);
  g.traverse(function(o){o.castShadow=false;o.receiveShadow=false;});
  return {group:g,muzzle:muzzleRef,sightY:0.27,adsZ:CONFIG.ads.z.rifle,
    anim:{pulse:pulse,cellMat:cellMat,mag:magG,magY:-0.24}};
}
function buildShotgun(){
  var g=new THREE.Group();
  rbox(0.13,0.19,0.62,MAT.gunMetal,0,0,0.02,g);
  var barrel=cyl(0.045,0.045,0.72,MAT.darkMetal,0,0.06,-0.62,g,16);
  barrel.rotation.x=Math.PI/2;
  var tube=cyl(0.038,0.038,0.62,MAT.gunDark,0,-0.05,-0.58,g,14);
  tube.rotation.x=Math.PI/2;
  var pumpG=new THREE.Group();pumpG.position.set(0,-0.05,-0.52);g.add(pumpG);
  var pump=rbox(0.115,0.12,0.30,VMAT.wood,0,0,0,pumpG);
  for(var p=0;p<5;p++)box(0.125,0.13,0.032,VMAT.woodDark,0,0,-0.115+p*0.06,pumpG);
  led(pumpG,VMAT.rubber,0.12,0.028,0.27,0,-0.065,0);
  var brake=cyl(0.065,0.058,0.17,MAT.gunDark,0,0.06,-1.03,g,16);
  brake.rotation.x=Math.PI/2;
  for(var bs=0;bs<4;bs++){
    var slot=box(0.14,0.035,0.04,MAT.plastic,0,0.06,-1.09+bs*0.045,g);}
  box(0.05,0.1,0.05,MAT.plastic,0,0.16,-0.9,g);
  var bead=new THREE.Mesh(new THREE.SphereGeometry(0.02,10,8),MAT.amberGlow);
  bead.position.set(0,0.23,-0.9);g.add(bead);
  box(0.06,0.06,0.4,MAT.plastic,0,0.13,-0.05,g);
  for(var r=0;r<5;r++)box(0.07,0.03,0.045,MAT.gunDark,0,0.175,-0.2+r*0.085,g);
  /* cartuchos no suporte lateral */
  for(var sh=0;sh<3;sh++){
    var shell=cyl(0.028,0.028,0.11,classStd(0xb91c1c,"plastic"),0.085,0.02,-0.12+sh*0.13,g,10);
    cyl(0.029,0.029,0.035,classStd(0xd4af37,"polished"),0.085,-0.05,-0.12+sh*0.13,g,10);
  }
  var grip=rbox(0.1,0.27,0.12,MAT.plastic,0,-0.22,0.2,g);grip.rotation.x=0.45;
  var stock=rbox(0.1,0.17,0.4,VMAT.wood,0,-0.02,0.52,g);stock.rotation.x=0.08;
  rbox(0.11,0.24,0.07,MAT.plastic,0,-0.04,0.74,g);
  box(0.135,0.06,0.3,MAT.amberGlow,0,0.1,0.3,g).castShadow=false;
  var glove=VMAT.glove;
  var handR=rbox(0.11,0.12,0.14,glove,0.01,-0.26,0.21,g);handR.rotation.x=0.45;
  var handL=rbox(0.11,0.11,0.18,glove,0,-0.13,-0.52,g);
  for(var f=0;f<4;f++)rbox(0.024,0.1,0.03,glove,-0.045+f*0.03,-0.17,-0.6,g);
  /* --- detalhe v1.0.3: escudo termico, trilho, controles, madeira --- */
  var pulse=makePulse(0xffb52e);
  var shield=rbox(0.11,0.035,0.62,VMAT.steelDark,0,0.115,-0.6,g);
  for(var hv=0;hv<6;hv++)
    led(g,VMAT.rubber,0.07,0.012,0.045,0,0.135,-0.84+hv*0.1);
  led(g,VMAT.steel,0.03,0.02,0.66,0,0.145,-0.6); /* faixa do cano */
  var magCap=cyl(0.05,0.05,0.06,VMAT.brass,0,-0.05,-0.92,g,14);
  magCap.rotation.x=Math.PI/2;
  [-1,1].forEach(function(side){
    var panelS=rbox(0.02,0.15,0.44,VMAT.polymer,side*0.07,0.0,0.05,g);
    led(g,pulse.mat,0.014,0.03,0.34,side*0.082,0.05,0.05);
    screwHeads(g,side*0.082,-0.05,[0.22,-0.12]);
    sideVents(g,side*0.082,-0.02,0.18,3,-0.1,VMAT.rubber);
  });
  var ghostRing=tor(0.026,0.008,VMAT.steelDark,0,0.23,0.02,g);
  led(g,VMAT.steelDark,0.035,0.06,0.035,0,0.18,0.02);
  var safety=cyl(0.018,0.018,0.1,VMAT.steel,0,0.02,0.26,g,10);
  safety.rotation.z=Math.PI/2;
  gripGrooves(g,-0.16,0.27,3,0.45);
  var triggerS=led(g,VMAT.steel,0.018,0.09,0.03,0,-0.14,0.08);
  triggerS.rotation.x=0.35;
  var cheekS=rbox(0.095,0.06,0.3,VMAT.woodDark,0,0.085,0.52,g);
  for(var bp2=0;bp2<3;bp2++)led(g,VMAT.rubber,0.115,0.045,0.02,0,-0.11+bp2*0.08,0.78);
  tor(0.035,0.01,VMAT.steel,0,-0.14,-0.85,g); /* argola da bandoleira */
  fingerSet(g,0.01,-0.29,0.24,0.45);
  fingerSet(g,0,-0.16,-0.55,0.05);
  weaponWearKit(g,pulse.mat,1,0.088,-0.02,0.08,0.3);
  glovePresence(g,pulse.mat,0,-0.13,-0.52,0.05,-1);
  var muzzleRef=new THREE.Object3D();muzzleRef.position.set(0,0.06,-1.15);g.add(muzzleRef);
  g.traverse(function(o){o.castShadow=false;o.receiveShadow=false;});
  return {group:g,muzzle:muzzleRef,sightY:0.23,adsZ:CONFIG.ads.z.shotgun,
    anim:{pulse:pulse,pump:pumpG,pumpZ:-0.52}};
}

function buildPistol(){
  var g=new THREE.Group();
  var pulse=makePulse(0xffd34d);
  var slideG=new THREE.Group();g.add(slideG);
  rbox(0.085,0.13,0.46,MAT.gunMetal,0,0.02,-0.08,slideG);     /* ferrolho */
  for(var i=0;i<5;i++)box(0.095,0.09,0.03,MAT.plastic,0,0.02,0.06-i*0.045,slideG);
  for(var i2=0;i2<4;i2++)box(0.095,0.09,0.03,MAT.plastic,0,0.02,-0.2-i2*0.04,slideG);
  led(slideG,pulse.mat,0.05,0.045,0.3,0,0.1,-0.16);
  led(slideG,VMAT.steel,0.09,0.03,0.1,0,-0.02,-0.3);
  var barrel=cyl(0.026,0.026,0.16,MAT.darkMetal,0,0.035,-0.38,g,12);
  barrel.rotation.x=Math.PI/2;
  box(0.03,0.07,0.03,MAT.plastic,0,0.13,-0.3,g);
  var dot=new THREE.Mesh(new THREE.SphereGeometry(0.012,8,8),MAT.amberGlow);
  dot.position.set(0,0.17,-0.3);g.add(dot);
  box(0.09,0.05,0.05,MAT.plastic,0,0.12,0.1,g);
  rbox(0.08,0.09,0.34,MAT.gunDark,0,-0.06,-0.06,g);            /* armação */
  var grip=rbox(0.085,0.3,0.13,MAT.plastic,0,-0.24,0.1,g);grip.rotation.x=0.32;
  box(0.09,0.05,0.15,MAT.cyanGlow,0,-0.4,0.15,g).castShadow=false;
  var guardT=new THREE.Mesh(new THREE.TorusGeometry(0.065,0.013,8,20,Math.PI),MAT.plastic);
  guardT.position.set(0,-0.13,-0.02);guardT.rotation.z=Math.PI;guardT.rotation.y=Math.PI/2;g.add(guardT);
  var glove=VMAT.glove;
  var hand=rbox(0.1,0.12,0.14,glove,0.01,-0.26,0.11,g);hand.rotation.x=0.32;
  var hand2=rbox(0.09,0.1,0.12,glove,-0.05,-0.3,0.14,g);hand2.rotation.x=0.32;
  /* --- detalhe v1.0.3: trilho, controles, empunhadura texturizada --- */
  slideG.add(dot);
  var muzzleRing=tor(0.038,0.012,VMAT.steel,0,0.035,-0.44,g);
  railTeeth(g,-0.115,-0.28,4,0.07,0.07);
  var tacLight=rbox(0.07,0.07,0.14,VMAT.polymerBlue,0,-0.13,-0.24,g);
  led(g,MAT.whiteGlow,0.05,0.05,0.015,0,-0.13,-0.315);
  [-1,1].forEach(function(side){
    var gripPanel=rbox(0.018,0.26,0.12,VMAT.polymer,side*0.048,-0.24,0.1,g);
    gripPanel.rotation.x=0.32;
    led(g,pulse.mat,0.012,0.2,0.025,side*0.058,-0.24,0.045);
  });
  gripGrooves(g,-0.16,0.045,3,0.32);
  var magRelease=cyl(0.02,0.02,0.03,VMAT.steel,-0.055,-0.1,0.02,g,10);
  magRelease.rotation.z=Math.PI/2;
  led(g,VMAT.steelDark,0.016,0.035,0.12,-0.05,-0.03,-0.02); /* trava do ferrolho */
  sph(0.014,MAT.redGlow,0,0.02,0.155,g).castShadow=false;   /* indicador */
  var beaver=rbox(0.08,0.05,0.12,VMAT.polymerBlue,0,-0.08,0.17,g);
  beaver.rotation.x=-0.4;
  var triggerP=led(g,VMAT.steel,0.016,0.08,0.028,0,-0.13,-0.01);
  triggerP.rotation.x=0.3;
  tor(0.03,0.009,VMAT.steel,0,-0.43,0.16,g);
  fingerSet(g,0.01,-0.29,0.14,0.32);
  weaponWearKit(g,pulse.mat,1,0.052,-0.05,-0.02,0.22);
  glovePresence(g,pulse.mat,0.01,-0.26,0.11,0.32,1);
  var muzzleRef=new THREE.Object3D();muzzleRef.position.set(0,0.035,-0.48);g.add(muzzleRef);
  g.traverse(function(o){o.castShadow=false;o.receiveShadow=false;});
  return {group:g,muzzle:muzzleRef,sightY:0.17,adsZ:CONFIG.ads.z.pistol,
    anim:{pulse:pulse,slide:slideG}};
}
function buildSMG(){
  var g=new THREE.Group();
  rbox(0.1,0.16,0.58,MAT.gunMetal,0,0,-0.05,g);
  rbox(0.09,0.11,0.34,MAT.gunDark,0,-0.01,-0.48,g);
  for(var v=0;v<4;v++)box(0.105,0.04,0.05,MAT.magentaGlow,0,0.02,-0.6+v*0.1,g).castShadow=false;
  var supp=cyl(0.045,0.045,0.3,MAT.plastic,0,0.03,-0.8,g,14);supp.rotation.x=Math.PI/2;
  for(var r=0;r<4;r++){var ring=cyl(0.052,0.052,0.03,MAT.darkMetal,0,0.03,-0.9+r*0.08,g,14);
    ring.rotation.x=Math.PI/2;}
  box(0.045,0.08,0.045,MAT.plastic,0,0.14,-0.18,g);
  var sightRing=new THREE.Mesh(new THREE.TorusGeometry(0.036,0.011,8,24),MAT.plastic);
  sightRing.position.set(0,0.21,-0.18);g.add(sightRing);
  var dot=new THREE.Mesh(new THREE.SphereGeometry(0.009,8,8),MAT.redGlow);
  dot.position.set(0,0.21,-0.18);g.add(dot);
  var magG=new THREE.Group();magG.position.set(0,-0.3,-0.22);g.add(magG);
  var mag=rbox(0.075,0.42,0.12,MAT.gunDark,0,0,0,magG);mag.rotation.x=0.12;
  led(magG,MAT.magentaGlow,0.08,0.05,0.13,0,-0.21,-0.03);
  led(magG,MAT.magentaGlow,0.02,0.3,0.03,-0.042,0,0);
  var grip=rbox(0.085,0.24,0.11,MAT.plastic,0,-0.2,0.14,g);grip.rotation.x=0.4;
  var fore=rbox(0.08,0.2,0.1,MAT.plastic,0,-0.16,-0.48,g);fore.rotation.x=0.15;
  var stock=rbox(0.07,0.1,0.34,MAT.gunDark,0,0.03,0.4,g);
  rbox(0.08,0.18,0.06,MAT.plastic,0,0,0.58,g);
  var cellMat=new THREE.MeshStandardMaterial({color:0x3b0a2e,
    emissive:0xe879f9,emissiveIntensity:1.3,roughness:0.2,metalness:0.1});
  var cell=cyl(0.04,0.04,0.24,cellMat,0.06,-0.02,0.05,g,12);
  cell.rotation.x=Math.PI/2;
  var cellL2=cyl(0.04,0.04,0.24,cellMat,-0.06,-0.02,0.05,g,12);
  cellL2.rotation.x=Math.PI/2;
  var glove=VMAT.glove;
  var handR=rbox(0.1,0.11,0.13,glove,0.01,-0.22,0.15,g);handR.rotation.x=0.4;
  rbox(0.1,0.1,0.14,glove,0,-0.18,-0.48,g);
  /* --- detalhe v1.0.3: RGB, supressor quente, controles --- */
  var pulse=makePulse(0xf04dff);
  var heatMat=new THREE.MeshStandardMaterial({color:0x2a0a20,
    emissive:0xff5533,emissiveIntensity:0.15,roughness:0.4,metalness:0.6});
  var heatRing=tor(0.052,0.014,heatMat,0,0.03,-0.93,g);
  [-1,1].forEach(function(side){
    var panelM=rbox(0.02,0.12,0.46,VMAT.polymer,side*0.056,0.0,-0.02,g);
    led(g,pulse.mat,0.014,0.025,0.36,side*0.068,0.04,-0.02);
    for(var rt2=0;rt2<4;rt2++)
      led(g,VMAT.steelDark,0.02,0.06,0.035,side*0.052,-0.01,-0.58+rt2*0.09);
    screwHeads(g,side*0.068,-0.04,[0.16,-0.2]);
  });
  var chargeG=new THREE.Group();chargeG.position.set(0,0.1,0.2);g.add(chargeG);
  led(chargeG,VMAT.steelDark,0.1,0.035,0.07,0,0,0);
  led(chargeG,pulse.mat,0.11,0.02,0.03,0,0.02,0.02);
  var selectorM=cyl(0.02,0.02,0.03,VMAT.steel,-0.06,-0.03,0.1,g,10);
  selectorM.rotation.z=Math.PI/2;
  gripGrooves(g,-0.13,0.205,3,0.4);
  var triggerM=led(g,VMAT.steel,0.018,0.085,0.03,0,-0.12,0.0);
  triggerM.rotation.x=0.35;
  var brace=rbox(0.075,0.16,0.05,VMAT.polymer,0,-0.05,0.56,g);
  led(g,pulse.mat,0.08,0.03,0.055,0,0.04,0.56);
  fingerSet(g,0.01,-0.25,0.18,0.4);
  fingerSet(g,0,-0.21,-0.48,0.15);
  weaponWearKit(g,pulse.mat,1,0.072,-0.02,0.0,0.3);
  glovePresence(g,pulse.mat,0,-0.18,-0.48,0.15,-1);
  var muzzleRef=new THREE.Object3D();muzzleRef.position.set(0,0.03,-0.98);g.add(muzzleRef);
  g.traverse(function(o){o.castShadow=false;o.receiveShadow=false;});
  return {group:g,muzzle:muzzleRef,sightY:0.21,adsZ:CONFIG.ads.z.smg,
    anim:{pulse:pulse,cellMat:cellMat,heatMat:heatMat,mag:magG,magY:-0.3,
      charge:chargeG,chargeZ:0.2}};
}
function buildSniper(){
  var g=new THREE.Group();
  rbox(0.1,0.15,0.85,MAT.gunDark,0,0,0.05,g);
  var barrel=cyl(0.03,0.036,0.95,MAT.darkMetal,0,0.045,-0.85,g,14);
  barrel.rotation.x=Math.PI/2;
  var brake=cyl(0.055,0.05,0.2,MAT.gunMetal,0,0.045,-1.38,g,14);
  brake.rotation.x=Math.PI/2;
  for(var bs=0;bs<3;bs++)box(0.12,0.03,0.04,MAT.plastic,0,0.045,-1.44+bs*0.06,g);
  rbox(0.09,0.12,0.5,VMAT.olive,0,-0.02,-0.45,g);  /* guarda-mão verde */
  /* luneta grande */
  box(0.05,0.1,0.05,MAT.plastic,0,0.13,-0.28,g);
  box(0.05,0.1,0.05,MAT.plastic,0,0.13,0.08,g);
  var scope=cyl(0.055,0.055,0.52,MAT.plastic,0,0.22,-0.1,g,18);scope.rotation.x=Math.PI/2;
  var scopeFront=cyl(0.075,0.06,0.14,MAT.gunMetal,0,0.22,-0.4,g,18);scopeFront.rotation.x=Math.PI/2;
  var lens=new THREE.Mesh(new THREE.CircleGeometry(0.062,20),
    new THREE.MeshBasicMaterial({color:0x38e0ff}));
  lens.position.set(0,0.22,-0.475);lens.rotation.y=Math.PI;g.add(lens);
  var turret=cyl(0.045,0.045,0.07,MAT.gunMetal,0,0.3,-0.1,g,14);
  var turret2=cyl(0.04,0.04,0.06,MAT.gunMetal,0.07,0.22,-0.1,g,14);
  turret2.rotation.z=Math.PI/2;
  /* ferrolho articulado (anima apos o tiro) */
  var boltG=new THREE.Group();boltG.position.set(0.05,0.02,0.18);g.add(boltG);
  var bolt=cyl(0.018,0.018,0.16,MAT.darkMetal,0.05,0,0,boltG,10);
  bolt.rotation.z=Math.PI/2.4;
  var boltKnob=sph(0.038,VMAT.polymerBlue,0.12,-0.05,0,boltG);
  var magG=new THREE.Group();magG.position.set(0,-0.19,-0.05);g.add(magG);
  var mag=rbox(0.08,0.26,0.14,MAT.gunMetal,0,0,0,magG);mag.rotation.x=0.15;
  led(magG,MAT.greenGlow,0.085,0.04,0.15,0,-0.13,-0.02);
  var grip=rbox(0.09,0.26,0.11,MAT.plastic,0,-0.2,0.3,g);grip.rotation.x=0.45;
  var stock=rbox(0.09,0.16,0.45,VMAT.olive,0,-0.02,0.65,g);stock.rotation.x=0.05;
  rbox(0.1,0.24,0.07,MAT.plastic,0,-0.05,0.9,g);
  box(0.1,0.06,0.24,MAT.greenGlow,0,0.07,0.55,g).castShadow=false;
  /* bipé */
  [-1,1].forEach(function(side){
    var leg=cyl(0.016,0.016,0.42,MAT.darkMetal,side*0.11,-0.26,-0.62,g,8);
    leg.rotation.z=side*0.5;leg.rotation.x=0.25;
  });
  var glove=VMAT.glove;
  var handR=rbox(0.1,0.11,0.13,glove,0.01,-0.22,0.31,g);handR.rotation.x=0.45;
  rbox(0.1,0.1,0.16,glove,0,-0.1,-0.45,g);
  /* --- detalhe v1.0.3: luneta completa, cano canelado, coronha --- */
  var pulse=makePulse(0x3dff8e);
  [-0.32,0.12].forEach(function(rz){tor(0.062,0.016,VMAT.steelDark,0,0.22,rz,g);});
  tor(0.068,0.02,VMAT.rubber,0,0.22,0.19,g);            /* ocular */
  tor(0.058,0.014,VMAT.steel,0,0.22,-0.24,g);           /* anel de foco */
  for(var kn=0;kn<8;kn++){
    var ka=kn/8*Math.PI*2;
    led(g,VMAT.steelDark,0.02,0.03,0.02,Math.cos(ka)*0.048,0.3+Math.sin(ka)*0.048,-0.1);
  }
  led(g,pulse.mat,0.02,0.02,0.02,0,0.345,-0.1);
  var glint=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,color:0x9fe8ff,
    transparent:true,opacity:0.5,depthWrite:false,blending:THREE.AdditiveBlending}));
  glint.scale.set(0.16,0.16,1);glint.position.set(0.02,0.24,-0.49);g.add(glint);
  [-1,0,1].forEach(function(fl){
    led(g,VMAT.rubber,0.016,0.016,0.8,fl*0.028,0.045+(fl===0?0.03:-0.012),-0.85);
  });
  [-1,1].forEach(function(side){
    var panelN=rbox(0.02,0.11,0.6,VMAT.oliveDark,side*0.056,-0.01,0.08,g);
    led(g,pulse.mat,0.014,0.022,0.44,side*0.068,0.03,0.08);
    screwHeads(g,side*0.068,-0.04,[0.3,-0.14]);
  });
  var rangeCard=new THREE.Mesh(cachedGeo("wscr",function(){
    return new THREE.PlaneGeometry(0.17,0.105);}),VMAT.screen);
  rangeCard.position.set(-0.07,0.02,0.3);rangeCard.rotation.y=-Math.PI/2;g.add(rangeCard);
  var cheekN=rbox(0.1,0.08,0.36,VMAT.oliveDark,0,0.1,0.62,g);
  [-0.08,0.08].forEach(function(pz){
    cyl(0.014,0.014,0.09,VMAT.steel,0,0.04,0.62+pz,g,8);});
  var monopod=cyl(0.016,0.016,0.24,VMAT.steelDark,0,-0.2,0.78,g,8);
  monopod.rotation.x=0.25;
  gripGrooves(g,-0.13,0.365,3,0.45);
  var triggerN=led(g,VMAT.steel,0.018,0.085,0.03,0,-0.12,0.16);
  triggerN.rotation.x=0.35;
  [-1,1].forEach(function(side){
    var footB=rbox(0.09,0.03,0.14,VMAT.rubber,side*0.21,-0.46,-0.56,g);
  });
  fingerSet(g,0.01,-0.25,0.34,0.45);
  fingerSet(g,0,-0.13,-0.45,0.05);
  weaponWearKit(g,pulse.mat,1,0.072,-0.03,0.12,0.36);
  glovePresence(g,pulse.mat,0,-0.1,-0.45,0.05,-1);
  var muzzleRef=new THREE.Object3D();muzzleRef.position.set(0,0.045,-1.5);g.add(muzzleRef);
  g.traverse(function(o){o.castShadow=false;o.receiveShadow=false;});
  return {group:g,muzzle:muzzleRef,sightY:0.22,adsZ:CONFIG.ads.z.sniper,
    anim:{pulse:pulse,mag:magG,magY:-0.19,bolt:boltG,boltZ:0.18}};
}
function buildLauncher(){
  var g=new THREE.Group();
  var tube=cyl(0.14,0.15,1.05,classStd(0x854d0e,"oxidized"),0,0.05,-0.25,g,22);
  tube.rotation.x=Math.PI/2;
  var mouth=cyl(0.165,0.15,0.16,MAT.darkMetal,0,0.05,-0.82,g,22);mouth.rotation.x=Math.PI/2;
  [-0.62,-0.25,0.12].forEach(function(z,i){
    var band=cyl(0.155,0.155,0.07,i===1?MAT.amberGlow:MAT.darkMetal,0,0.05,z,g,22);
    band.rotation.x=Math.PI/2;if(i===1)band.castShadow=false;
  });
  /* pamonha carregada na boca (grupo animado: balanca e some na recarga) */
  var pamG=new THREE.Group();pamG.position.set(0,0.05,-0.92);g.add(pamG);
  var pam=rbox(0.17,0.2,0.34,classStd(0xf5c542,"plastic",{emissive:0x92600a,emissiveIntensity:0.5}),
    0,0,0,pamG);
  led(pamG,classStd(0x1f7a33,"plastic"),0.185,0.06,0.1,0,0,0.05);
  for(var lf=0;lf<5;lf++){
    var leaf=box(0.05,0.22,0.03,classStd(0x2f9e44,"plastic"),
      Math.cos(lf/5*6.28)*0.09,Math.sin(lf/5*6.28)*0.09,-0.2,pamG);
    leaf.rotation.z=Math.cos(lf/5*6.28)*0.6;
    leaf.rotation.x=-Math.sin(lf/5*6.28)*0.5;
  }
  sph(0.035,MAT.amberGlow,0,0,-0.24,pamG).castShadow=false;
  box(0.06,0.16,0.06,MAT.plastic,0,0.26,-0.35,g);
  var sightRing=new THREE.Mesh(new THREE.TorusGeometry(0.042,0.012,8,24),MAT.plastic);
  sightRing.position.set(0,0.37,-0.35);g.add(sightRing);
  var dot=new THREE.Mesh(new THREE.SphereGeometry(0.011,8,8),MAT.amberGlow);
  dot.position.set(0,0.37,-0.35);g.add(dot);
  var grip=rbox(0.09,0.26,0.11,MAT.plastic,0,-0.2,0.18,g);grip.rotation.x=0.4;
  var fore=rbox(0.09,0.22,0.1,MAT.plastic,0,-0.18,-0.4,g);
  rbox(0.12,0.2,0.3,MAT.gunDark,0,-0.02,0.42,g);
  box(0.13,0.06,0.2,MAT.amberGlow,0,0.12,0.4,g).castShadow=false;
  var glove=VMAT.glove;
  var handR=rbox(0.1,0.11,0.13,glove,0.01,-0.22,0.19,g);handR.rotation.x=0.4;
  rbox(0.1,0.1,0.14,glove,0,-0.2,-0.4,g);
  /* --- detalhe v1.0.3: aneis, tanque, manometro, valvula, avisos --- */
  var pulse=makePulse(0xffb52e);
  [-0.72,-0.45,0.0,0.28].forEach(function(rz,i){
    tor(0.152,0.02,i%2?VMAT.brass:VMAT.steelDark,0,0.05,rz,g);});
  for(var hz2=0;hz2<6;hz2++){
    var ha=hz2/6*Math.PI*2;
    var warnB=led(g,VMAT.warn,0.07,0.05,0.03,
      Math.cos(ha)*0.16,0.05+Math.sin(ha)*0.16,-0.82);
    warnB.rotation.z=ha+0.6;
  }
  var tank=cyl(0.075,0.075,0.5,VMAT.steelDark,0,-0.17,-0.05,g,16);
  tank.rotation.x=Math.PI/2;
  [-0.22,0.12].forEach(function(tz){tor(0.08,0.014,VMAT.copper,0,-0.17,tz,g);});
  led(g,pulse.mat,0.03,0.03,0.4,0,-0.1,-0.05);
  var pipeCurve=new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(0.08,-0.14,0.16),new THREE.Vector3(0.17,-0.02,0.05),
    new THREE.Vector3(0.13,0.08,-0.2));
  g.add(new THREE.Mesh(new THREE.TubeGeometry(pipeCurve,12,0.02,6),VMAT.copper));
  var gauge=cyl(0.055,0.055,0.03,VMAT.brass,-0.15,0.16,-0.1,g,16);
  gauge.rotation.z=Math.PI/2;
  var gaugeFace=cyl(0.045,0.045,0.012,MAT.whiteGlow,-0.168,0.16,-0.1,g,16);
  gaugeFace.rotation.z=Math.PI/2;
  var needle=led(g,MAT.redGlow,0.008,0.04,0.01,-0.176,0.175,-0.1);
  needle.rotation.x=0.6;
  var valve=tor(0.06,0.014,MAT.redGlow,0,0.24,0.3,g);
  valve.rotation.x=Math.PI/2;
  led(g,VMAT.steelDark,0.03,0.08,0.03,0,0.19,0.3);
  var shoulderPad=rbox(0.16,0.24,0.08,VMAT.rubber,0,0.02,0.6,g);
  for(var sp3=0;sp3<3;sp3++)led(g,VMAT.polymerBlue,0.17,0.04,0.02,0,-0.06+sp3*0.08,0.645);
  var carry=rbox(0.05,0.05,0.34,VMAT.polymerBlue,0,0.24,-0.02,g);
  gripGrooves(g,-0.13,0.245,3,0.4);
  var triggerL=led(g,VMAT.steel,0.018,0.085,0.03,0,-0.12,0.04);
  triggerL.rotation.x=0.35;
  fingerSet(g,0.01,-0.25,0.22,0.4);
  fingerSet(g,0,-0.23,-0.4,0.05);
  weaponWearKit(g,pulse.mat,1,0.145,-0.02,-0.05,0.34);
  glovePresence(g,pulse.mat,0,-0.2,-0.4,0.05,-1);
  var muzzleRef=new THREE.Object3D();muzzleRef.position.set(0,0.05,-1.15);g.add(muzzleRef);
  g.traverse(function(o){o.castShadow=false;o.receiveShadow=false;});
  return {group:g,muzzle:muzzleRef,sightY:0.37,adsZ:CONFIG.ads.z.launcher,
    anim:{pulse:pulse,pam:pamG}};
}
var gunGroup=new THREE.Group();
camera.add(gunGroup);
var rifleModel=buildRifle(),shotgunModel=buildShotgun();
var pistolModel=buildPistol(),smgModel=buildSMG();
var sniperModel=buildSniper(),launcherModel=buildLauncher();
var weaponModels=[rifleModel,shotgunModel,pistolModel,smgModel,sniperModel,launcherModel];
weaponModels.forEach(function(m,i){
  gunGroup.add(m.group);m.group.visible=i===0;
});
gunGroup.visible=false;

/* Corpo a corpo (v1.1.1): chave de fenda em viewmodel próprio,
   fora do gunGroup pra não herdar ADS/recuo da arma; aparece só
   durante o golpe (animação em updateCameraAndGun). O cabo entra
   nas skins como papel "accent". */
var meleeHandleMat=classStd(0xb91c1c,"plastic");
var meleeGroup=(function buildScrewdriver(){
  var g=new THREE.Group();
  var handle=cyl(0.032,0.038,0.17,meleeHandleMat,0,0,0.1,g,12);
  handle.rotation.x=Math.PI/2;
  for(var i=0;i<3;i++){
    var ring=tor(0.037,0.006,VMAT.rubber,0,0,0.05+i*0.05,g);
    ring.castShadow=false;
  }
  var collar=cyl(0.02,0.024,0.035,VMAT.brass,0,0,0.0,g,12);
  collar.rotation.x=Math.PI/2;
  var shaft=cyl(0.008,0.008,0.24,VMAT.steel,0,0,-0.13,g,10);
  shaft.rotation.x=Math.PI/2;
  var tip=box(0.02,0.004,0.045,VMAT.steel,0,0,-0.27,g);
  tip.castShadow=false;
  /* mão com luva segurando o cabo */
  var hand=rbox(0.09,0.1,0.13,VMAT.glove,0.01,-0.045,0.12,g);
  hand.rotation.x=0.35;
  fingerSet(g,0.01,-0.02,0.07,0.5);
  g.traverse(function(o){o.castShadow=false;o.receiveShadow=false;});
  g.visible=false;
  camera.add(g);
  return g;
})();

/* Skins das armas (v1.1.1): os materiais dos viewmodels são
   compartilhados com cenário/inimigos (MAT.plastic etc.), então
   cada arma ganha clones próprios, classificados por papel
   (corpo/escuro/brilho/metal). applySkin recolore os clones;
   "padrao" restaura cor/emissivo/rugosidade originais guardados.
   Luva, manga e tela ficam de fora (mão continua mão). Os refs de
   animação (pulse/cellMat/heatMat) são reapontados pros clones. */
const SKIN_ROLES=[
  [MAT.gunMetal,"body"],[VMAT.polymer,"body"],
  [VMAT.polymerBlue,"body"],[VMAT.olive,"body"],
  [MAT.gunDark,"dark"],[MAT.plastic,"dark"],[MAT.darkMetal,"dark"],
  [VMAT.steelDark,"dark"],[VMAT.rubber,"dark"],
  [VMAT.oliveDark,"dark"],[VMAT.woodDark,"dark"],
  [VMAT.steel,"metal"],[VMAT.brass,"metal"],[VMAT.copper,"metal"],
  [VMAT.wood,"metal"],
  [MAT.cyanGlow,"accent"],[MAT.magentaGlow,"accent"],
  [MAT.amberGlow,"accent"],[MAT.redGlow,"accent"],
  [MAT.greenGlow,"accent"],[MAT.whiteGlow,"accent"],[VMAT.warn,"accent"]
];
function skinRoleOf(mat){
  if(mat===VMAT.glove||mat===VMAT.glovePad||mat===VMAT.sleeve||
     mat===VMAT.screen)return null;
  for(var i=0;i<SKIN_ROLES.length;i++)
    if(SKIN_ROLES[i][0]===mat)return SKIN_ROLES[i][1];
  if(mat.isMeshBasicMaterial)return "accent"; /* pulse de LED */
  if(mat.emissive&&mat.emissiveIntensity>=1)return "accent"; /* célula */
  return null; /* pamonha, cartucho, supressor quente: intactos */
}
var skinMatEntries=[],skinPulseBases=[];
weaponModels.forEach(function(m,modelIdx){
  var clones={};
  m.group.traverse(function(o){
    if(!o.isMesh||!o.material||Array.isArray(o.material))return;
    var role=skinRoleOf(o.material);
    if(!role)return;
    var key=o.material.uuid;
    if(!clones[key]){
      var c=o.material.clone();
      clones[key]=c;
      skinMatEntries.push({mat:c,role:role,model:modelIdx,
        base:o.material.color.getHex(),
        baseEmissive:o.material.emissive?o.material.emissive.getHex():null,
        baseRough:o.material.roughness,baseMetal:o.material.metalness});
    }
    o.material=clones[key];
  });
  var a=m.anim||{};
  if(a.pulse&&clones[a.pulse.mat.uuid]){
    a.pulse.mat=clones[a.pulse.mat.uuid];
    skinPulseBases.push({pulse:a.pulse,model:modelIdx,
      base:a.pulse.base.clone()});
  }
  if(a.cellMat&&clones[a.cellMat.uuid])a.cellMat=clones[a.cellMat.uuid];
  if(a.heatMat&&clones[a.heatMat.uuid])a.heatMat=clones[a.heatMat.uuid];
});
skinMatEntries.push({mat:meleeHandleMat,role:"accent",model:-1,
  base:meleeHandleMat.color.getHex(),baseEmissive:null,
  baseRough:meleeHandleMat.roughness,baseMetal:meleeHandleMat.metalness});
/* batching dinâmico do viewmodel (v1.3.0, item 47): depois dos
   clones de skin, funde por escopo animado (carregador/pump/
   slide/ferrolho/pamonha) com os materiais de skin/pulso/célula
   como "vivos" — skin e arma rara continuam recolorindo o
   batch inteiro porque ele usa o material original.
   Fatia 3 (v1.4.9): clones do mesmo papel de skin fundem num
   batch por escopo (mapa separa), com a cor original como
   razão por vértice sobre a referência do papel — padrão
   idêntico, skin/rara recolorem o papel inteiro de uma vez.
   Pulso, célula e supressor quente ficam vivos separados:
   animam cor/intensidade próprios. Cada batch de papel vira
   entrada de skin com a cor de referência guardada. */
weaponModels.forEach(function(m,modelIdx){
  var live=new Set();
  var a=m.anim||{};
  var roleGroups=new Map();
  skinMatEntries.forEach(function(e){
    if(e.model!==modelIdx)return;
    live.add(e.mat);
    if(a.pulse&&e.mat===a.pulse.mat)return;
    if(a.cellMat&&e.mat===a.cellMat)return;
    roleGroups.set(e.mat,e.role);
  });
  if(a.pulse)live.add(a.pulse.mat);
  if(a.cellMat)live.add(a.cellMat);
  if(a.heatMat)live.add(a.heatMat);
  var keepGroups=new Set();
  ["mag","pump","slide","bolt","charge","pam"].forEach(function(k){
    if(a[k]&&a[k].isGroup)keepGroups.add(a[k]);});
  var descriptors=[];
  dynamicBatchStats.weapons+=mergeDynamicGroup(m.group,{
    liveMats:live,keepGroups:keepGroups,
    liveRoleGroups:roleGroups,collect:descriptors});
  descriptors.forEach(function(d){
    if(!d.weaponRole)return;
    skinMatEntries.push({mat:d.mesh.material,
      role:d.weaponRole,model:modelIdx,
      base:d.mat.color.getHex(),
      baseColor:d.mat.color.clone(),
      baseEmissive:d.mat.emissive
        ?d.mat.emissive.getHex():null,
      baseRough:d.rough!==null&&d.rough!==undefined
        ?d.rough:d.mat.roughness,
      baseMetal:d.metal!==null&&d.metal!==undefined
        ?d.metal:d.mat.metalness});
  });
});
dynamicBatchStats.weapons+=mergeDynamicGroup(meleeGroup,{
  liveMats:new Set([meleeHandleMat])});
function applySkin(id){
  var def=CONFIG.skins.defs[id]||CONFIG.skins.defs.padrao;
  skinMatEntries.forEach(function(e){
    if(!def.colors){
      /* batch de papel guarda a cor de referência sem
         clamp de hex (acento reforçado passa de 1) */
      if(e.baseColor)e.mat.color.copy(e.baseColor);
      else e.mat.color.setHex(e.base);
      if(e.mat.emissive&&e.baseEmissive!==null)
        e.mat.emissive.setHex(e.baseEmissive);
      if(e.baseRough!==undefined)e.mat.roughness=e.baseRough;
      if(e.baseMetal!==undefined)e.mat.metalness=e.baseMetal;
    }else{
      e.mat.color.setHex(def.colors[e.role]);
      if(e.mat.emissive&&e.role==="accent")
        e.mat.emissive.setHex(def.colors.accent);
      if(e.mat.roughness!==undefined)e.mat.roughness=def.roughness;
      if(e.mat.metalness!==undefined)e.mat.metalness=def.metalness;
    }
  });
  skinPulseBases.forEach(function(pb){
    if(def.colors)pb.pulse.base.setHex(def.colors.accent);
    else pb.pulse.base.copy(pb.base);
  });
  /* arma rara (v1.2.9): trocar/comprar skin no meio do buff não
     apaga o dourado — o tint é reaplicado por cima da skin */
  applyRareTint();
  return def;
}
/* Visual da arma rara (v1.2.9, item 44): só a arma turbinada
   fica dourada (corpo/ouro, escuro/bronze, brilho/amarelo vivo),
   por cima de qualquer skin; ao expirar, refreshWeaponTints
   volta pra skin equipada. rareWeapon nasce na seção 12, então
   na carga inicial (applySkin acima) o guarda typeof segura. */
const RARE_TINT={body:0xd4af37,dark:0x8a6414,accent:0xffe066,
  metal:0xf5c542};
function applyRareTint(){
  if(typeof rareWeapon==="undefined"||!rareWeapon.kind)return false;
  if(typeof gameTime!=="undefined"&&gameTime>=rareWeapon.until)
    return false;
  var idx=CONFIG.stats.weaponKinds.indexOf(rareWeapon.kind);
  if(idx<0)return false;
  skinMatEntries.forEach(function(e){
    if(e.model!==idx)return;
    e.mat.color.setHex(RARE_TINT[e.role]||RARE_TINT.body);
    if(e.mat.emissive&&e.role==="accent")
      e.mat.emissive.setHex(RARE_TINT.accent);
    if(e.mat.roughness!==undefined)e.mat.roughness=0.25;
    if(e.mat.metalness!==undefined)e.mat.metalness=0.95;
  });
  skinPulseBases.forEach(function(pb){
    if(pb.model===idx)pb.pulse.base.setHex(RARE_TINT.accent);
  });
  return true;
}
function refreshWeaponTints(){
  return applySkin(settings.skinEquipped);
}
applySkin(settings.skinEquipped);
var muzzleFlash=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,color:0xffc46b,
  transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending}));
muzzleFlash.scale.set(0.55,0.55,1);muzzleFlash.visible=false;
camera.add(muzzleFlash);
var muzzleLight=new THREE.PointLight(0xffb45e,0,17,1.8);scene.add(muzzleLight);

