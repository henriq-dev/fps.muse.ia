/* ============ 06 · MAPAS 2–4 — RUA, TELHADO E LABORATÓRIO ============
   Os objetos de cada mapa externo são coletados na construção
   (streetObjects/roofObjects/labObjects) e só o atual fica visível; o
   datacenter (mapa 0) nunca é escondido, como sempre foi — longe
   dos outros dois, sai do frustum sozinho. Barris/vidros têm
   visibilidade própria (explodido/quebrado) por cima disso. */
var pickupPads=[];
var barrels=[],glassPanes=[],elevators=[],rain=null,rainData=null;
var streetObjects=[],roofObjects=[],labObjects=[];
var datacenterObjects=[]; /* batches do mapa 0 (v1.3.3) */
function applyMapVisibility(){
  /* oclusão por zonas (v1.3.3, item 53): o datacenter também
     some fora dele (antes só saía do frustum), e portais,
     elevadores e o núcleo só existem no próprio mapa */
  datacenterObjects.forEach(function(o){
    o.visible=currentMap===0&&!(o.userData&&o.userData.keepHidden);});
  portals.forEach(function(p){
    if(p.group)p.group.visible=mapOfX(p.x)===currentMap;});
  elevators.forEach(function(el){
    if(el.group)el.group.visible=el.map===currentMap;});
  if(holoCore)holoCore.visible=currentMap===0;
  coreRings.forEach(function(o){o.visible=currentMap===0;});
  streetObjects.forEach(function(o){
    o.visible=currentMap===1&&!(o.userData&&o.userData.keepHidden);});
  roofObjects.forEach(function(o){
    o.visible=currentMap===2&&!(o.userData&&o.userData.keepHidden);});
  labObjects.forEach(function(o){
    o.visible=currentMap===3&&!(o.userData&&o.userData.keepHidden);});
  barrels.forEach(function(b){b.group.visible=b.map===currentMap&&!b.exploded;});
  glassPanes.forEach(function(g){g.group.visible=g.map===currentMap&&!g.broken;});
  /* luz principal com direção própria por mapa (v1.4.3): a lua
     continua sendo a única direcional com sombra, só muda de
     onde ela vem e a cor/intensidade vêm do clima sobre a
     assinatura (applyWeatherVisuals) */
  var moonDir=mapVisualDef(currentMap).moonDir;
  moon.position.set(mapCenterX(currentMap)+moonDir[0],
    moonDir[1],moonDir[2]);
  moon.target.position.set(mapCenterX(currentMap),0,0);
  /* item 11 (v1.1.5): luzes do mapa vêm do pool fixo — reapontar
     os slots não muda a contagem de luzes nem recompila shader,
     e o pré-aquecimento da Rua Neon continua válido */
  applyMapLights();
  if(dust)dust.visible=currentMap===0&&
    (typeof qualityLevel==="undefined"||qualityLevel!=="low");
  fogSprites.forEach(function(sp){sp.visible=currentMap===0&&
    (typeof qualityLevel==="undefined"||qualityLevel!=="low");});
  if(rain&&currentMap!==1&&currentMap!==2)rain.visible=false;
  if(typeof syncAtmosphereVisibility==="function")
    syncAtmosphereVisibility();
  /* instâncias de vidro/barril (v1.4.8): o visible por mapa
     vem das listas acima; a escala zero de quebrado/
     explodido sincroniza aqui também */
  syncInteractableInstances();
}
var coreFlash=0,genFlash=0;
var protectPos=[{x:0,z:0},{x:STREET_X,z:-20},{x:ROOF_X,z:-18},
  {x:LAB_X,z:-16}];
var coverPoints=[
  [{x:-4.8,z:-9.2},{x:4.8,z:9.2},{x:-9.2,z:0},{x:9.2,z:0},{x:-17.5,z:1.8},{x:17.5,z:-1.8},
   {x:-6.5,z:-4.6},{x:6.5,z:4.6},{x:0,z:-15.6},{x:0,z:15.6}],
  [{x:STREET_X-5,z:-8},{x:STREET_X+5,z:8},{x:STREET_X-9,z:2},{x:STREET_X+9,z:-2},
   {x:STREET_X-13,z:-14},{x:STREET_X+13,z:14},{x:STREET_X,z:-13},{x:STREET_X-16,z:6},
   {x:STREET_X+16,z:-6},{x:STREET_X,z:12}],
  [{x:ROOF_X,z:-6.5},{x:ROOF_X-11,z:1.6},{x:ROOF_X+11,z:16.6},
   {x:ROOF_X-15,z:-11},{x:ROOF_X+15,z:-11},{x:ROOF_X-15,z:10},
   {x:ROOF_X+15,z:10},{x:ROOF_X-4.5,z:-4.5},{x:ROOF_X+4.5,z:8.5},
   {x:ROOF_X,z:22}],
  [{x:LAB_X,z:-9.5},{x:LAB_X-11,z:-4},{x:LAB_X+11,z:-4},
   {x:LAB_X-17,z:4.5},{x:LAB_X+17,z:4.5},{x:LAB_X-6,z:8},
   {x:LAB_X+6,z:8},{x:LAB_X-20,z:-14},{x:LAB_X+20,z:-14},
   {x:LAB_X,z:16}]
];
/* asfalto molhado (v1.4.3): 256, remendos, trinca, mancha de
   óleo e desgaste de faixa — o brilho continua no material */
var asphaltTex=canvasTex(256,256,function(g,w,h){
  g.fillStyle="#10141f";g.fillRect(0,0,w,h);
  g.fillStyle="rgba(38,46,64,0.8)";g.fillRect(18,30,86,58);
  g.fillStyle="rgba(24,30,44,0.9)";g.fillRect(150,150,78,64);
  g.strokeStyle="rgba(0,0,0,0.55)";g.lineWidth=2;
  g.strokeRect(18,30,86,58);g.strokeRect(150,150,78,64);
  g.beginPath();g.moveTo(0,64);g.lineTo(w,72);
  g.moveTo(0,192);g.lineTo(w,184);g.stroke();
  g.strokeStyle="rgba(0,0,0,0.6)";g.lineWidth=1.6;
  var x=30,y=210;g.beginPath();g.moveTo(x,y);
  for(var seg=0;seg<6;seg++){x+=rand(14,34);y+=rand(-16,10);
    g.lineTo(x,y);}
  g.stroke();
  g.fillStyle="rgba(4,6,10,0.5)";
  g.beginPath();g.ellipse(196,66,36,16,0.4,0,7);g.fill();
  g.beginPath();g.ellipse(70,168,26,12,-0.3,0,7);g.fill();
  speckle(g,w,h,1300,0.22,false);speckle(g,w,h,450,0.13,true);
},10,10);
function makeBarrel(x,z){
  var g=new THREE.Group();g.position.set(x,0,z);scene.add(g);
  var body=cyl(0.46,0.46,1.25,sharedClassStd(0xb91c1c,"oxidized",
    {emissive:0x450a0a,emissiveIntensity:0.5},"barrel"),0,0.63,0,g,18);
  cyl(0.48,0.48,0.14,MAT.amberGlow,0,0.92,0,g,18).castShadow=false;
  cyl(0.48,0.48,0.1,MAT.darkMetal,0,0.28,0,g,18);
  cyl(0.4,0.4,0.07,MAT.darkMetal,0,1.29,0,g,18);
  var warn=box(0.5,0.34,0.03,MAT.amberGlow,0,0.62,0.46,g);warn.castShadow=false;
  var b={group:g,mesh:body,x:x,z:z,baseX:x,baseZ:z,
    hp:26,maxHp:26,exploded:false,map:mapOfX(x),
    collider:addCollider(x,z,0.95,0.95,1.3)};
  b.collider.interactable=true; /* fora dos obstáculos do layout */
  body.userData.barrelRef=b;
  shootTargets.push(body);
  barrels.push(b);
  return b;
}
var glassPaneMat=new THREE.MeshPhysicalMaterial({color:0xa8dcff,
  roughness:0.06,metalness:0,transparent:true,opacity:0.3,
  side:THREE.DoubleSide});
var glassShineMat=new THREE.MeshBasicMaterial({color:0xffffff,
  transparent:true,opacity:0.1,side:THREE.DoubleSide,depthWrite:false});
function makeGlassPane(x,z,ry,w,h,yBase){
  var g=new THREE.Group();g.position.set(x,yBase||0,z);g.rotation.y=ry;scene.add(g);
  var pane=new THREE.Mesh(new THREE.PlaneGeometry(w,h),glassPaneMat);
  pane.position.y=h/2;g.add(pane);
  var shine=new THREE.Mesh(new THREE.PlaneGeometry(w*0.32,h*0.9),
    glassShineMat);
  shine.position.set(-w*0.2,h/2,0.012);shine.rotation.z=0.35;g.add(shine);
  box(w+0.12,0.1,0.1,MAT.darkMetal,0,h+0.03,0,g);
  box(w+0.12,0.1,0.1,MAT.darkMetal,0,0.03,0,g);
  box(0.1,h,0.1,MAT.darkMetal,-w/2, h/2,0,g);
  box(0.1,h,0.1,MAT.darkMetal,w/2,h/2,0,g);
  var horiz=Math.abs(Math.sin(ry))>0.5;
  var gp={group:g,mesh:pane,x:x,z:z,baseX:x,baseZ:z,
    w:w,h:h,hp:14,broken:false,map:mapOfX(x),
    collider:addCollider(x,z,horiz?0.24:w,horiz?w:0.24,(yBase||0)+h)};
  gp.collider.interactable=true;
  pane.userData.glassRef=gp;
  shootTargets.push(pane);
  glassPanes.push(gp);
  return gp;
}
function makeElevator(x,z,ry,map){
  var g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=ry;scene.add(g);
  box(4.6,4.6,0.5,MAT.metal,0,2.3,-0.55,g);
  box(0.45,4.6,1.1,MAT.darkMetal,-2.15,2.3,0,g);
  box(0.45,4.6,1.1,MAT.darkMetal,2.15,2.3,0,g);
  box(4.8,0.55,1.2,MAT.darkMetal,0,4.75,0,g);
  var sign=new THREE.Mesh(new THREE.PlaneGeometry(3.6,0.62),
    new THREE.MeshBasicMaterial({map:signTex("ELEVADOR","⇅ TROCA DE MAPA","#38e0ff")}));
  sign.position.set(0,4.15,0.62);g.add(sign);
  var doorMat=sharedClassStd(0x3d4c68,"polished");
  var dl=box(1.55,3.5,0.14,doorMat,-0.79,1.75,0.18,g);
  var dr=box(1.55,3.5,0.14,doorMat,0.79,1.75,0.18,g);
  box(0.07,3.1,0.05,MAT.cyanGlow,-0.12,1.75,0.27,g).castShadow=false;
  box(0.07,3.1,0.05,MAT.cyanGlow,0.12,1.75,0.27,g).castShadow=false;
  var inside=box(3.1,3.5,0.1,new THREE.MeshBasicMaterial({color:0x9fe8ff}),0,1.75,-0.28,g);
  inside.castShadow=false;
  /* item 11 (v1.1.5): a lâmpada do elevador do datacenter é o
     slot 3 do pool de luzes; na rua e no telhado os 4 slots já
     têm dono, então aqui fica só o brilho aditivo */
  if(map!==0){
    var lampGlow=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,
      color:0x7dd3fc,transparent:true,opacity:0.42,depthWrite:false,
      blending:THREE.AdditiveBlending}));
    lampGlow.scale.set(5.5,5.5,1);lampGlow.position.set(0,3.4,1.4);
    g.add(lampGlow);
  }
  addCollider(x,z,4.8,1.4,4.6);
  var el={group:g,x:x,z:z,map:map,doorL:dl,doorR:dr,open:0,wasOpen:false};
  elevators.push(el);
  return el;
}
function makeCar(x,z,ry,colorHex){
  var g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=ry;scene.add(g);
  var paint=sharedClassStd(colorHex,"polished");
  var body=rbox(2.0,0.62,4.5,paint,0,0.62,0,g);
  shootTargets.push(body);
  var cabin=rbox(1.75,0.6,2.2,sharedClassStd(0x0d1626,"polished"),0,1.18,-0.15,g);
  box(1.8,0.08,0.5,MAT.cyanGlow,0,0.72,2.26,g).castShadow=false;
  box(1.8,0.08,0.5,MAT.redGlow,0,0.72,-2.26,g).castShadow=false;
  /* pacote visual 3: para-choques, capô, teto, espelhos e
     arcos arredondados; peças fundem no batch da rua */
  rbox(2.04,0.2,0.34,MAT.darkMetal,0,0.34,2.28,g);
  rbox(2.04,0.2,0.34,MAT.darkMetal,0,0.34,-2.28,g);
  var hood=rbox(1.82,0.16,1.15,paint,0,0.94,1.55,g);
  hood.rotation.x=0.08;
  rbox(1.62,0.1,1.85,sharedClassStd(0x111827,"plastic"),
    0,1.52,-0.15,g);
  [-1,1].forEach(function(side){
    var mirror=rbox(0.16,0.22,0.34,MAT.darkMetal,
      side*1.02,1.22,0.82,g);
    mirror.rotation.y=side*0.18;
    box(0.05,0.08,0.72,MAT.cyanGlow,side*1.01,0.78,0,g)
      .castShadow=false;
    [1.45,-1.45].forEach(function(wz){
      var arch=new THREE.Mesh(new THREE.TorusGeometry(
        0.47,0.055,7,18,Math.PI),MAT.darkMetal);
      arch.position.set(side*1.0,0.42,wz);
      arch.rotation.y=Math.PI/2;
      g.add(arch);
    });
  });
  [[-0.92,1.45],[0.92,1.45],[-0.92,-1.45],[0.92,-1.45]].forEach(function(p){
    var wheel=cyl(0.4,0.4,0.3,MAT.plastic,p[0],0.4,p[1],g,18);
    wheel.rotation.z=Math.PI/2;
    var hub=cyl(0.17,0.17,0.32,MAT.cyanGlow,p[0],0.4,p[1],g,14);
    hub.rotation.z=Math.PI/2;hub.castShadow=false;
  });
  var horiz=Math.abs(Math.sin(ry))>0.5;
  addCollider(x,z,horiz?4.6:2.15,horiz?2.15:4.6,1.25);
  return g;
}
function buildStreet(){
  var beforeCount=scene.children.length;
  var CX=STREET_X;
  var wetAsphalt=std(0xbfc9d9,0.16,0.62,{map:asphaltTex});
  wetAsphalt.envMapIntensity=1.35;
  var floor=new THREE.Mesh(new THREE.PlaneGeometry(ARENA*2+18,ARENA*2+18),wetAsphalt);
  floor.rotation.x=-Math.PI/2;floor.position.set(CX,0,0);
  floor.receiveShadow=true;scene.add(floor);shootTargets.push(floor);
  /* rua central + calçadas */
  var road=box(15,0.04,ARENA*2+8,std(0x151a28,0.12,0.7),CX,0.02,0,scene);
  road.castShadow=false;road.receiveShadow=true;
  [-11.5,11.5].forEach(function(off){
    var walk=box(8,0.16,ARENA*2+8,classStd(0x46536b,"concrete",{map:concreteTex}),CX+off,0.08,0,scene);
    walk.castShadow=false;
    var curb=box(0.28,0.2,ARENA*2+8,MAT.cyanGlow,CX+off+(off<0?4.1:-4.1),0.1,0,scene);
    curb.castShadow=false;
  });
  for(var mz=-28;mz<=28;mz+=4){
    var dash=box(0.32,0.03,2.1,MAT.amberGlow,CX,0.055,mz,scene);dash.castShadow=false;
  }
  [-5.4,5.4].forEach(function(off){
    var line=box(0.16,0.03,ARENA*2,MAT.whiteGlow,CX+off,0.055,0,scene);line.castShadow=false;
  });
  /* poças (v1.4.5): base metálica, gradiente, reflexo vertical
     falso do letreiro e dados pra ondulação instanciada; nada
     de reflexo real nem segunda renderização */
  var puddleMat=std(0x8fc7e8,0.05,0.95);
  puddleMat.envMapIntensity=1.8;
  var puddleRnd=seededRandom(4517);
  puddleDataByMap[1]=[];
  for(var pi2=0;pi2<16;pi2++){
    var localX=-14+puddleRnd()*28,pz=-28+puddleRnd()*56;
    var pr=1.1+puddleRnd()*1.5,px=CX+localX;
    var squash=0.45+puddleRnd()*0.3;
    var pud=new THREE.Mesh(new THREE.CircleGeometry(pr,26),puddleMat);
    pud.rotation.x=-Math.PI/2;pud.position.set(px,0.045,pz);
    pud.scale.y=squash;pud.receiveShadow=true;scene.add(pud);
    var glow=new THREE.Mesh(new THREE.PlaneGeometry(pr*2.25,pr*2.25),
      MAT.puddleGlow);
    glow.rotation.x=-Math.PI/2;glow.position.set(px,0.052,pz);
    glow.scale.y=squash;scene.add(glow);
    var reflColor=[0xf04dff,0x38e0ff,0xffb52e,0xff3355][pi2%4];
    var refl=new THREE.Mesh(new THREE.PlaneGeometry(
      pr*0.34,pr*2.7),new THREE.MeshBasicMaterial({
        color:reflColor,transparent:true,opacity:0.2,
        blending:THREE.AdditiveBlending,depthWrite:false}));
    refl.rotation.x=-Math.PI/2;
    refl.position.set(px+(localX<0?pr*0.28:-pr*0.28),0.058,pz);
    scene.add(refl);
    puddleDataByMap[1].push({x:localX,z:pz,r:pr,squash:squash,
      color:reflColor,seed:puddleRnd()});
  }
  [[-13.5,-16,0xf04dff],[13.5,-8,0x38e0ff],[-13.5,6,0xffb52e],[13.5,16,0xf04dff],
   [-13.5,20,0x38e0ff],[13.5,-22,0xff3355]].forEach(function(st){
    var streak=new THREE.Mesh(new THREE.PlaneGeometry(2.6,9),
      new THREE.MeshBasicMaterial({color:st[2],transparent:true,opacity:0.16,
        blending:THREE.AdditiveBlending,depthWrite:false}));
    streak.rotation.x=-Math.PI/2;streak.position.set(CX+st[0],0.06,st[1]);
    scene.add(streak);
  });
  /* prédios + lojas com vidro quebrável: três fachadas, tintas,
     cornijas, colunas e toldos variados (v1.4.5) */
  var bMat=buildingMats[0];
  var facadeRnd=seededRandom(6619);
  var shopSigns=[["PAMONHA","QUENTINHA 24H","#fbbf24"],["CAFÉ 16GB","TURBO","#38e0ff"],
    ["SUPORTE TI","FORMATAMOS","#f04dff"],["LAN HOUSE","ABERTO","#3dff8e"],
    ["ERRO 404","BAR","#ff3355"],["PEÇAS PC","PROMOÇÃO","#38e0ff"]];
  var signIdx=0;
  [-1,1].forEach(function(side){
    for(var bz=-24;bz<=24;bz+=16){
      var bh=13+facadeRnd()*10;
      var variant=signIdx%3;
      var tower=box(13,bh,14.5,
        buildingTintMats[variant][signIdx%4],
        CX+side*24,bh/2,bz,scene);
      tower.castShadow=false;shootTargets.push(tower);
      addCollider(CX+side*24,bz,13,14.5,bh);
      var cornice=rbox(13.7,0.55,15.2,MAT.darkMetal,
        CX+side*24,bh+0.24,bz,scene);
      cornice.castShadow=false;
      [-6.7,6.7].forEach(function(off){
        var column=cyl(0.34,0.42,bh,MAT.darkMetal,
          CX+side*17.55,bh/2,bz+off,scene,9);
        column.castShadow=false;
      });
      for(var fin=0;fin<3;fin++){
        var finMesh=box(0.18,bh*0.62,0.42,
          fin%2?MAT.magentaGlow:MAT.cyanGlow,
          CX+side*17.42,bh*0.58,bz-4.6+fin*4.6,scene);
        finMesh.castShadow=false;
      }
      var shop=shopSigns[signIdx%shopSigns.length];signIdx++;
      var signW=7.4+facadeRnd()*2.6;
      var sign=new THREE.Mesh(new THREE.PlaneGeometry(
        signW,signW/4),
        new THREE.MeshBasicMaterial({map:signTex(shop[0],shop[1],shop[2])}));
      sign.position.set(CX+side*17.35,5.1+facadeRnd()*0.8,bz);
      sign.rotation.y=side<0?Math.PI/2:-Math.PI/2;scene.add(sign);
      var awning=rbox(1.9,0.14,7.6+facadeRnd()*2.4,
        sharedClassStd([0x9d174d,0x0e7490,0xb45309,0x365314]
          [signIdx%4],"plastic"),
        CX+side*16.7,3.55,bz,scene);
      awning.rotation.z=side*(0.2+facadeRnd()*0.16);
      makeGlassPane(CX+side*17.4,bz-2.4,Math.PI/2,4.2,3.1,0.15);
      makeGlassPane(CX+side*17.4,bz+2.4,Math.PI/2,4.2,3.1,0.15);
    }
  });
  /* parede do fundo (norte) + letreiro grande */
  var backWall=box(ARENA*2+6,10,1.4,bMat,CX,5,-ARENA-1.4,scene);
  backWall.castShadow=false;shootTargets.push(backWall);
  var bigSign=new THREE.Mesh(new THREE.PlaneGeometry(20,5),
    new THREE.MeshBasicMaterial({map:signTex("RUA NEON","DATACENTER · SAÍDA 404","#f04dff")}));
  bigSign.position.set(CX,6.4,-ARENA-0.6);scene.add(bigSign);
  var southWall=box(ARENA*2+6,10,1.4,bMat,CX,5,ARENA+1.4,scene);
  southWall.castShadow=false;shootTargets.push(southWall);
  /* postes de luz */
  [[-8.6,-20],[8.6,-12],[-8.6,-4],[8.6,4],[-8.6,12],[8.6,20]].forEach(function(lp,i){
    cyl(0.09,0.13,5.6,MAT.darkMetal,CX+lp[0],2.8,lp[1],scene,10);
    var arm=box(1.7,0.1,0.1,MAT.darkMetal,CX+lp[0]+(lp[0]<0?0.8:-0.8),5.55,lp[1],scene);
    /* assinatura da rua (v1.4.3): azul elétrico, magenta e
       laranja em ciclo; os pares casam com os slots 1–3 */
    var bulb=new THREE.Mesh(new THREE.SphereGeometry(0.2,14,10),
      [MAT.blueGlow,MAT.magentaGlow,MAT.amberGlow][i%3]);
    bulb.position.set(CX+lp[0]+(lp[0]<0?1.55:-1.55),5.42,lp[1]);scene.add(bulb);
    var halo=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,
      color:[0x2e7bff,0xf04dff,0xff8a2a][i%3],transparent:true,opacity:0.5,depthWrite:false,
      blending:THREE.AdditiveBlending}));
    halo.scale.set(3.4,3.4,1);halo.position.copy(bulb.position);scene.add(halo);
    /* item 11 (v1.1.5): os postes pares têm luz real pelos slots
       1–3 do pool (MAP_LIGHT_DEFS); aqui ficam bulbo + halo */
    addCollider(CX+lp[0],lp[1],0.4,0.4,5.6);
  });
  /* carros, caixas, barreiras, servidores de rua */
  makeCar(CX-4.6,-14,0.06,0x155e75);makeCar(CX+4.6,-2,Math.PI-0.05,0x9d174d);
  makeCar(CX-4.6,10,-0.04,0xb45309);makeCar(CX+4.6,19,Math.PI+0.08,0x1e3a5f);
  makeCar(CX+13,-18,Math.PI/2,0x334155);
  makeCrateStack(CX-13,-8,0.3,2);makeCrateStack(CX+13,6,-0.3,3);
  makeCrateStack(CX-13,16,-0.2,1);makeCrateStack(CX+13,-24,0.4,2);
  makeBarrier(CX-5,-8,0);makeBarrier(CX+5,8,0);
  makeBarrier(CX-9,2,Math.PI/2);makeBarrier(CX+9,-2,Math.PI/2);
  makeBarrier(CX,12,0);makeBarrier(CX,-13,0);
  makeServerRack(CX-15.5,-20,Math.PI/2);makeServerRack(CX+15.5,12,-Math.PI/2);
  /* servidor móvel (alvo de proteção da rua) */
  var truck=new THREE.Group();truck.position.set(CX,0,-20);scene.add(truck);
  var truckBody=rbox(4.6,2.7,2.4,MAT.metal,0,1.75,0,truck);
  shootTargets.push(truckBody);
  box(4.7,0.18,2.5,MAT.cyanGlow,0,3.2,0,truck).castShadow=false;
  var truckSign=new THREE.Mesh(new THREE.PlaneGeometry(3.9,0.95),
    new THREE.MeshBasicMaterial({map:signTex("SERVIDOR","MÓVEL 16GB","#38e0ff")}));
  truckSign.position.set(0,2.1,1.23);truck.add(truckSign);
  [-1.6,1.6].forEach(function(wx){
    var wheel=cyl(0.52,0.52,0.36,MAT.plastic,wx,0.52,1.05,truck,18);
    wheel.rotation.x=Math.PI/2;
    var wheel2=cyl(0.52,0.52,0.36,MAT.plastic,wx,0.52,-1.05,truck,18);
    wheel2.rotation.x=Math.PI/2;
  });
  var antenna=cyl(0.04,0.04,2.6,MAT.darkMetal,1.8,4.4,0,truck,8);
  var antTip=new THREE.Mesh(new THREE.SphereGeometry(0.14,12,10),MAT.redGlow);
  antTip.position.set(1.8,5.75,0);truck.add(antTip);
  blinkMats.push({mat:MAT.redGlow,phase:0,speed:3,base:new THREE.Color(0xff3355),shared:true});
  addCollider(CX,-20,4.8,2.6,3.2);
  /* item 11 (v1.1.5): a luz do gerador é o slot 0 do pool na rua
     (MAP_LIGHT_DEFS[1][0]), animada no updateAmbient */
  /* portais de spawn (becos) */
  makePortal(CX,-28.6,0);makePortal(CX-15.5,-26,0.5);
  makePortal(CX+15.5,26,Math.PI-0.5);makePortal(CX-15.5,24,Math.PI+0.4);
  makePortal(CX+15.5,-24,-0.4);
  /* plataformas de pickup */
  [[-11.5,0],[11.5,0],[0,22],[-11.5,-18]].forEach(function(p){
    cyl(1.15,1.3,0.12,MAT.darkMetal,CX+p[0],0.06,p[1],scene,24);
    var ringPad=new THREE.Mesh(new THREE.TorusGeometry(1.05,0.045,8,40),MAT.amberGlow);
    ringPad.rotation.x=Math.PI/2;ringPad.position.set(CX+p[0],0.14,p[1]);scene.add(ringPad);
    pickupPads.push({x:CX+p[0],z:p[1]});
  });
  /* pacote visual 1 (v1.4.3): faixa de pedestre, manutenção na
     calçada, drenagem na sarjeta, perigo no servidor móvel e
     decals nas fachadas — faixas fundem no basicVC existente */
  [-10,6].forEach(function(cz){
    for(var cwx=-6;cwx<=6;cwx+=2)
      floorStrip(CX+cwx,cz,1.1,3.2,MAT.whitePaint,0,0.06);});
  floorStrip(CX-11.5,0,0.14,56,MAT.grayPaint,0,0.175);
  floorStrip(CX+11.5,0,0.14,56,MAT.grayPaint,0,0.175);
  [-16,0,16].forEach(function(gz){
    floorGrate(CX-7.8,gz,1.6,2.6,0,0.065);
    floorGrate(CX+7.8,gz+8,1.6,2.6,0,0.065);});
  hazardStrip(CX,-17.1,6.4,0);hazardStrip(CX,-22.9,6.4,0);
  hazardStrip(CX-3.2,-20,5.8,Math.PI/2);
  hazardStrip(CX+3.2,-20,5.8,Math.PI/2);
  addDecal(1,2,CX-17.45,2.4,-16,2.2,2.2,Math.PI/2,0xff8a2a);
  addDecal(1,3,CX+17.45,2.4,8,2.2,2.2,-Math.PI/2,0xf04dff);
  addDecal(1,0,CX-17.45,2.7,16,2.8,2.8,Math.PI/2,0xf04dff);
  addDecal(1,1,CX,0.07,14,2.6,2.6,0,0xf04dff,true,0);
  addDecal(1,0,CX+4,0.07,-6,3,3,0,0xff8a2a,true,Math.PI);
  /* chuva (linhas caindo, só na rua) */
  var rn=650,rPos=new Float32Array(rn*6);rainData=[];
  for(var ri=0;ri<rn;ri++){
    rainData.push({x:rand(-30,30),y:rand(0,16),z:rand(-30,30),v:rand(13,20)});
  }
  var rGeo=new THREE.BufferGeometry();
  rGeo.setAttribute("position",new THREE.BufferAttribute(rPos,3));
  rain=new THREE.LineSegments(rGeo,new THREE.LineBasicMaterial({color:0x9fd8ff,
    transparent:true,opacity:0.42}));
  rain.frustumCulled=false;rain.visible=false;scene.add(rain);
  for(var ci=beforeCount;ci<scene.children.length;ci++)
    streetObjects.push(scene.children[ci]);
}
/* ----- Mapa 3 — telhado do datacenter (item 26, v1.1.9) -----
   Mesma planta jogável dos outros mapas (ARENA de meia-largura,
   centro em ROOF_X): parapeito no perímetro, caixas de
   ar-condicionado e geradores como cobertura, antenas com luz de
   obstáculo, caixa d'água, painéis solares, dutos, portais de
   spawn, plataformas de pickup e a cidade neon em volta (anel
   próprio: o da origem fica a 240m, fora do alcance útil).
   Tudo reutiliza helpers/materiais existentes e entra em
   roofObjects pelo delta de filhos da cena, igual à Rua Neon —
   colisores, alvos de tiro, portais e pads são classificados
   depois por mapOfX, sem caso especial. O gerador do norte é o
   alvo de proteção do mapa (protectPos[2]). */
/* telhado (v1.4.3): 256, junta de laje, ralo, faixa de
   manutenção e mancha de umidade sobre o concreto */
var roofTex=canvasTex(256,256,function(g,w,h){
  g.fillStyle="#232936";g.fillRect(0,0,w,h);
  speckle(g,w,h,1200,0.2,false);speckle(g,w,h,350,0.1,true);
  g.strokeStyle="rgba(0,0,0,0.55)";g.lineWidth=3;
  for(var i=0;i<=4;i++){
    g.beginPath();g.moveTo(i*64,0);g.lineTo(i*64,h);g.stroke();
    g.beginPath();g.moveTo(0,i*64);g.lineTo(w,i*64);g.stroke();}
  g.strokeStyle="rgba(251,191,36,0.35)";g.lineWidth=4;
  g.strokeRect(12,12,w-24,h-24);
  g.strokeStyle="rgba(148,197,255,0.3)";g.lineWidth=3;
  g.beginPath();g.arc(192,64,17,0,7);g.stroke(); /* ralo */
  g.beginPath();g.arc(192,64,8,0,7);g.stroke();
  g.fillStyle="rgba(148,197,255,0.35)";
  g.fillRect(24,120,64,5);g.fillRect(24,132,40,5);
  for(var s2=0;s2<7;s2++){
    g.fillStyle="rgba(10,14,24,"+rand(0.12,0.3)+")";
    g.beginPath();g.ellipse(rand(0,w),rand(0,h),rand(16,46),rand(9,24),
      rand(0,3),0,7);g.fill();}
},9,9);
function makeACUnit(x,z,ry){
  var g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=ry;scene.add(g);
  var body=rbox(3.8,1.9,2.5,MAT.oxidized,0,1.12,0,g);
  shootTargets.push(body);
  box(4.0,0.22,2.7,MAT.darkMetal,0,0.11,0,g);
  /* ventilador no topo: aro, disco e cubo */
  var fanRing=new THREE.Mesh(new THREE.TorusGeometry(0.82,0.07,8,28),
    MAT.darkMetal);
  fanRing.rotation.x=Math.PI/2;fanRing.position.y=2.1;g.add(fanRing);
  cyl(0.78,0.78,0.08,MAT.plastic,0,2.08,0,g,22).castShadow=false;
  cyl(0.2,0.2,0.16,MAT.cyanGlow,0,2.12,0,g,12).castShadow=false;
  /* grelhas laterais + faixa de status */
  [-0.45,0,0.45].forEach(function(off){
    box(3.2,0.14,0.05,MAT.plastic,0,1.15+off,1.27,g).castShadow=false;});
  box(3.8,0.1,0.05,MAT.greenGlow,0,1.95,1.27,g).castShadow=false;
  var acGrate=new THREE.Mesh(new THREE.PlaneGeometry(3.2,1.15),MAT.grate);
  acGrate.position.set(0,1.12,1.27);
  acGrate.castShadow=false;acGrate.receiveShadow=true;g.add(acGrate);
  var horiz=Math.abs(Math.sin(ry))>0.5;
  addCollider(x,z,horiz?2.7:4.0,horiz?4.0:2.7,2.15);
  return g;
}
function makeGenerator(x,z,ry,big,signMain){
  var g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=ry;scene.add(g);
  var W=big?5.4:3.9,H=big?2.7:2.1,D=big?3.1:2.4;
  var body=rbox(W,H,D,MAT.oxidized,0,H/2+0.22,0,g);
  shootTargets.push(body);
  box(W+0.3,0.24,D+0.3,MAT.darkMetal,0,0.12,0,g);
  box(W+0.16,0.14,D+0.16,MAT.amberGlow,0,H+0.3,0,g).castShadow=false;
  /* escapamentos com ponta quente */
  [-W/4,W/4].forEach(function(off){
    cyl(0.17,0.2,1.1,MAT.darkMetal,off,H+0.85,-D/4,g,12);
    cyl(0.19,0.19,0.12,MAT.amberGlow,off,H+1.42,-D/4,g,12).castShadow=false;});
  /* grelhas + letreiro na frente */
  for(var v=0;v<3;v++)
    box(W*0.62,0.16,0.05,MAT.plastic,-W*0.12,0.75+v*0.5,D/2+0.02,g)
      .castShadow=false;
  var sign=new THREE.Mesh(new THREE.PlaneGeometry(W*0.72,W*0.18),
    new THREE.MeshBasicMaterial({map:signTex(signMain,
      big?"16GB · TELHADO":"RESERVA · 16GB","#ffb52e")}));
  sign.position.set(0,H-0.28,D/2+0.04);g.add(sign);
  var horiz=Math.abs(Math.sin(ry))>0.5;
  addCollider(x,z,horiz?D+0.3:W+0.3,horiz?W+0.3:D+0.3,H+0.35);
  return g;
}
function makeAntenna(x,z,h,withDish){
  var g=new THREE.Group();g.position.set(x,0,z);scene.add(g);
  box(1.5,0.7,1.5,MAT.darkMetal,0,0.35,0,g);
  cyl(0.08,0.17,h,MAT.metal,0,h/2+0.6,0,g,10);
  [0.55,0.78].forEach(function(f,i){
    var bar=box(2.6-i*0.7,0.09,0.09,MAT.darkMetal,0,0.6+h*f,0,g);
    bar.rotation.y=i*0.9;bar.castShadow=false;});
  if(withDish){
    var dish=new THREE.Mesh(new THREE.SphereGeometry(1.25,18,10,0,
      Math.PI*2,0,0.85),sharedClassStd(0xcbd5e1,"polished",
        {side:THREE.DoubleSide},"dish"));
    dish.position.set(0.75,h*0.62,0);dish.rotation.z=-1.15;g.add(dish);
    cyl(0.035,0.035,1.1,MAT.darkMetal,1.25,h*0.62+0.42,0,g,6)
      .rotation.z=1.1;
  }
  /* luz de obstáculo piscando (material próprio, entra no blink) */
  var tipMat=new THREE.MeshBasicMaterial({color:0xff3355});
  var tip=new THREE.Mesh(new THREE.SphereGeometry(0.17,12,10),tipMat);
  tip.position.y=h+0.78;g.add(tip);
  blinkMats.push({mat:tipMat,phase:rand(0,9),speed:2.6,
    base:new THREE.Color(0xff3355)});
  var halo=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,
    color:0xff3355,transparent:true,opacity:0.5,depthWrite:false,
    blending:THREE.AdditiveBlending}));
  halo.scale.set(2.6,2.6,1);halo.position.y=h+0.78;g.add(halo);
  addCollider(x,z,1.6,1.6,h+0.6);
  return g;
}
function buildRoof(){
  var beforeCount=scene.children.length;
  var CX=ROOF_X;
  var roofMat=classStd(0xd7dee9,"concrete",{map:roofTex});
  var floor=new THREE.Mesh(new THREE.PlaneGeometry(ARENA*2+18,ARENA*2+18),
    roofMat);
  floor.rotation.x=-Math.PI/2;floor.position.set(CX,0,0);
  floor.receiveShadow=true;scene.add(floor);shootTargets.push(floor);
  /* laje: a borda do prédio aparece por baixo do parapeito */
  var slab=box(ARENA*2+3.4,1.6,ARENA*2+3.4,MAT.darkMetal,CX,-0.82,0,scene);
  slab.castShadow=false;
  /* parapeito com faixa neon (o limite jogável continua sendo o
     clamp da arena; o parapeito é a leitura visual dele) */
  var parMat=classStd(0x4a576e,"concrete",{map:concreteTex});
  [[0,-31.7,0],[0,31.7,0],[-31.7,0,1],[31.7,0,1]].forEach(function(p,i){
    var horiz=p[2]===1;
    var wall=box(horiz?0.7:64.4,1.15,horiz?64.4:0.7,parMat,
      CX+p[0],0.58,p[1],scene);
    shootTargets.push(wall);
    var trim=box(horiz?0.78:64.4,0.1,horiz?64.4:0.78,
      i%2?MAT.magentaGlow:MAT.cyanGlow,CX+p[0],1.2,p[1],scene);
    trim.castShadow=false;
  });
  /* heliporto pintado no canto sudeste */
  var heli=new THREE.Mesh(new THREE.RingGeometry(4.6,5.05,48),
    new THREE.MeshBasicMaterial({color:0xffb52e,transparent:true,
      opacity:0.8,side:THREE.DoubleSide}));
  heli.rotation.x=-Math.PI/2;heli.position.set(CX+17,0.03,17);scene.add(heli);
  [[-1.1,0],[1.1,0]].forEach(function(p){
    box(0.55,0.03,3.4,MAT.amberGlow,CX+17+p[0],0.03,17,scene)
      .castShadow=false;});
  box(1.7,0.03,0.55,MAT.amberGlow,CX+17,0.03,17,scene).castShadow=false;
  /* geradores: o do norte é o alvo de proteção; o outro, cobertura */
  makeGenerator(CX,-18,0,true,"GERADOR");
  makeGenerator(CX-20,13,Math.PI/2,false,"GERADOR");
  /* caixas de ar-condicionado como cobertura */
  makeACUnit(CX-17,-13,0);makeACUnit(CX+17,-13,0);
  makeACUnit(CX-17,7,Math.PI/2);makeACUnit(CX+17,7,-Math.PI/2);
  makeACUnit(CX-10,24,0);
  /* antenas nos cantos + caixa d'água */
  makeAntenna(CX-26,-26,10.5,true);
  makeAntenna(CX+26,-26,8.5,false);
  makeAntenna(CX+26,25,9.5,false);
  var tank=new THREE.Group();tank.position.set(CX-25,0,23);scene.add(tank);
  [[-1.5,-1.5],[1.5,-1.5],[-1.5,1.5],[1.5,1.5]].forEach(function(p){
    cyl(0.14,0.14,3.2,MAT.darkMetal,p[0],1.6,p[1],tank,8);});
  var tankBody=cyl(2.25,2.25,3.0,sharedClassStd(0x155e75,"oxidized"),0,4.7,0,tank,20);
  shootTargets.push(tankBody);
  var tankRoof=new THREE.Mesh(new THREE.ConeGeometry(2.5,1.1,20),
    MAT.darkMetal);
  tankRoof.position.y=6.75;tank.add(tankRoof);
  cyl(2.3,2.3,0.22,MAT.cyanGlow,0,3.6,0,tank,20).castShadow=false;
  addCollider(CX-25,23,4.7,4.7,6.2);
  /* fileiras de painéis solares (cobertura baixa) */
  [[-9,15],[10,-4]].forEach(function(p){
    var g=new THREE.Group();g.position.set(CX+p[0],0,p[1]);scene.add(g);
    var panel=box(7.2,0.12,3.1,sharedClassStd(0x12294d,"polished"),0,1.18,0,g);
    panel.rotation.x=-0.4;shootTargets.push(panel);
    box(7.2,0.05,0.08,MAT.cyanGlow,0,1.78,-1.42,g).castShadow=false;
    [[-3.3,-1.2],[3.3,-1.2],[-3.3,1.2],[3.3,1.2]].forEach(function(l){
      box(0.12,1.0,0.12,MAT.darkMetal,l[0],0.5,l[1],g);});
    addCollider(CX+p[0],p[1],7.4,3.3,1.55);
  });
  /* dutos de ventilação cruzando o telhado */
  var duct=cyl(0.42,0.42,34,MAT.oxidized,CX,0.55,-7.5,scene,14);
  duct.rotation.z=Math.PI/2;shootTargets.push(duct);
  var duct2=cyl(0.42,0.42,26,MAT.oxidized,CX+22.5,0.55,2,scene,14);
  duct2.rotation.x=Math.PI/2;shootTargets.push(duct2);
  for(var ds=-15;ds<=15;ds+=7.5)
    box(0.3,0.5,0.9,MAT.darkMetal,CX+ds,0.25,-7.5,scene);
  addCollider(CX,-7.5,34,1.0,1.0);
  addCollider(CX+22.5,2,1.0,26,1.0);
  /* cobertura reaproveitada dos outros mapas */
  makeCrateStack(CX-6,-5,0.3,2);makeCrateStack(CX+6,11,-0.3,3);
  makeCrateStack(CX-22,-2,0.2,1);makeCrateStack(CX+13,22,-0.4,2);
  makeBarrier(CX,-10.5,0);makeBarrier(CX-11,1,Math.PI/2);
  makeBarrier(CX+11,18,0);makeBarrier(CX,5,Math.PI/2);
  makeServerRack(CX-24.5,-12,Math.PI/2);
  /* letreiro do mapa no parapeito norte */
  var bigSign=new THREE.Mesh(new THREE.PlaneGeometry(19,4.75),
    new THREE.MeshBasicMaterial({map:signTex("TELHADO",
      "DATACENTER · SAÍDA 404","#38e0ff")}));
  bigSign.position.set(CX,3.4,-30.9);scene.add(bigSign);
  [-8.5,8.5].forEach(function(off){
    cyl(0.09,0.09,3.4,MAT.darkMetal,CX+off,1.7,-31.1,scene,8);});
  /* portais de spawn nos cantos e laterais */
  makePortal(CX,-28.6,0);
  makePortal(CX-28.6,-10,Math.PI/2);makePortal(CX+28.6,-10,-Math.PI/2);
  makePortal(CX-28.6,18,Math.PI/2);makePortal(CX+28.6,18,-Math.PI/2);
  /* plataformas de pickup */
  [[-11.5,-19],[11.5,-19],[-11.5,19],[11.5,19]].forEach(function(p){
    cyl(1.15,1.3,0.12,MAT.darkMetal,CX+p[0],0.06,p[1],scene,24);
    var ringPad=new THREE.Mesh(new THREE.TorusGeometry(1.05,0.045,8,40),
      MAT.amberGlow);
    ringPad.rotation.x=Math.PI/2;ringPad.position.set(CX+p[0],0.14,p[1]);
    scene.add(ringPad);
    pickupPads.push({x:CX+p[0],z:p[1]});
  });
  /* pacote visual 1 (v1.4.3): borda de perigo no parapeito,
     passarela de manutenção até o gerador, grades e decals de
     emergência — faixas fundem no basicVC existente */
  hazardStrip(CX,-29.6,58,0);hazardStrip(CX,29.6,58,0);
  hazardStrip(CX-29.6,0,58,Math.PI/2);
  hazardStrip(CX+29.6,0,58,Math.PI/2);
  floorStrip(CX-2.2,-2,0.14,30,MAT.grayPaint);
  floorStrip(CX+2.2,-2,0.14,30,MAT.grayPaint);
  floorStrip(CX,12,30,0.14,MAT.grayPaint);
  floorGrate(CX-17,-9.5,2.6,1.3);floorGrate(CX+17,-9.5,2.6,1.3);
  floorGrate(CX-13,20,2.6,1.3);floorGrate(CX+13,-20,2.6,1.3);
  addDecal(2,2,CX-14,0.62,-31.3,1.05,1.05,0,0xff4530);
  addDecal(2,3,CX+14,0.62,31.3,1.05,1.05,Math.PI,0x38b6ff);
  addDecal(2,1,CX,0.045,23,2.6,2.6,0,0xff4530,true,Math.PI);
  addDecal(2,0,CX-8,0.045,8,3,3,0,0x38b6ff,true,Math.PI);
  addDecal(2,2,CX+5.5,0.045,-14,2.2,2.2,0,0xff4530,true,0);
  /* poças do telhado (v1.4.5): gradiente + reflexo falso dos
     letreiros de emergência; a cidade em camadas entra na
     camada de atmosfera, sem duplicar o anel antigo */
  var roofPuddleMat=std(0x7fb6d9,0.06,0.92);
  roofPuddleMat.envMapIntensity=1.65;
  var roofRnd=seededRandom(7717);
  puddleDataByMap[2]=[];
  for(var rp=0;rp<10;rp++){
    var rx=-25+roofRnd()*50,rz=-25+roofRnd()*50;
    var rr=1+roofRnd()*1.7,squash2=0.48+roofRnd()*0.28;
    var pud2=new THREE.Mesh(new THREE.CircleGeometry(rr,24),
      roofPuddleMat);
    pud2.rotation.x=-Math.PI/2;
    pud2.position.set(CX+rx,0.04,rz);pud2.scale.y=squash2;
    pud2.receiveShadow=true;scene.add(pud2);
    var glow2=new THREE.Mesh(new THREE.PlaneGeometry(
      rr*2.2,rr*2.2),MAT.puddleGlow);
    glow2.rotation.x=-Math.PI/2;
    glow2.position.set(CX+rx,0.047,rz);glow2.scale.y=squash2;
    scene.add(glow2);
    var refl2=new THREE.Mesh(new THREE.PlaneGeometry(
      rr*0.3,rr*2.5),new THREE.MeshBasicMaterial({
        color:rp%2?0x38b6ff:0xff4530,transparent:true,
        opacity:0.18,blending:THREE.AdditiveBlending,
        depthWrite:false}));
    refl2.rotation.x=-Math.PI/2;
    refl2.position.set(CX+rx+rr*0.24,0.053,rz);
    scene.add(refl2);
    puddleDataByMap[2].push({x:rx,z:rz,r:rr,squash:squash2,
      color:rp%2?0x38b6ff:0xff4530,seed:roofRnd()});
  }
  for(var ci=beforeCount;ci<scene.children.length;ci++)
    roofObjects.push(scene.children[ci]);
}

/* ----- Mapa 4 — laboratório de backup (v1.3.1, item 49) -----
   Mesma planta jogável (ARENA, centro em LAB_X), leitura própria:
   sala limpa teal/violeta, núcleo de backup ao norte (alvo de
   proteção), tanques criogênicos, braços robóticos, esteiras de
   fitas e arquivo de servidores. Reutiliza helpers/materiais e
   entra em labObjects pelo delta de filhos da cena, então
   batching, colisores, alvos, portais, pads, luzes do pool e
   pré-aquecimento seguem o mesmo caminho dos outros mapas.
   Sem chuva (ambiente interno) e sem cidade ao fundo: paredes
   fechadas como o datacenter. */
/* laboratório (v1.4.3): 256, placa clínica com circuito,
   ponto de setor e faixa amarela de alerta na junta */
var labTex=canvasTex(256,256,function(g,w,h){
  g.fillStyle="#0d1b26";g.fillRect(0,0,w,h);
  var tile=64;
  for(var y=0;y<h/tile;y++)for(var x=0;x<w/tile;x++){
    var v=rand(-5,8),sector=(x+y)%2;
    g.fillStyle="rgb("+(15+v)+","+(34+v+(sector?5:0))+","+(44+v)+")";
    g.fillRect(x*tile+1,y*tile+1,tile-2,tile-2);
    g.strokeStyle="rgba(45,212,191,0.22)";g.lineWidth=1.5;
    g.strokeRect(x*tile+6,y*tile+6,tile-12,tile-12);
    g.strokeStyle="rgba(61,255,142,0.28)";g.lineWidth=2;
    g.beginPath();g.moveTo(x*tile+10,y*tile+tile-12);
    g.lineTo(x*tile+tile/2,y*tile+tile-12);
    g.lineTo(x*tile+tile/2,y*tile+tile/2);g.stroke();
    g.fillStyle="rgba(255,194,31,0.55)";
    g.beginPath();g.arc(x*tile+tile/2,y*tile+tile/2,2.6,0,7);g.fill();
  }
  g.strokeStyle="rgba(45,212,191,0.35)";g.lineWidth=2;
  for(var i=0;i<=w/tile;i++){
    g.beginPath();g.moveTo(i*tile,0);g.lineTo(i*tile,h);g.stroke();
    g.beginPath();g.moveTo(0,i*tile);g.lineTo(w,i*tile);g.stroke();}
  g.fillStyle="rgba(255,194,31,0.4)";g.fillRect(0,126,w,4);
  speckle(g,w,h,380,0.12,false);speckle(g,w,h,150,0.08,true);
},14,14);
function makeBackupTank(x,z){
  var g=new THREE.Group();g.position.set(x,0,z);scene.add(g);
  var body=cyl(1.45,1.6,4.6,sharedClassStd(0x155e75,"polished"),
    0,2.55,0,g,20);
  shootTargets.push(body);
  cyl(1.68,1.82,0.42,MAT.darkMetal,0,0.21,0,g,20);
  cyl(1.52,1.52,0.2,MAT.cyanGlow,0,3.55,0,g,20).castShadow=false;
  cyl(1.52,1.52,0.14,MAT.magentaGlow,0,1.35,0,g,20).castShadow=false;
  var cap=new THREE.Mesh(new THREE.SphereGeometry(1.42,20,10,0,
    Math.PI*2,0,Math.PI/2),sharedClassStd(0x1e7490,"polished"));
  cap.position.y=4.85;g.add(cap);
  var windowPane=box(0.72,1.7,0.06,pcGlassMat,0,2.55,1.48,g);
  windowPane.castShadow=false;
  box(0.5,1.25,0.04,MAT.greenGlow,0,2.42,1.52,g).castShadow=false;
  addCollider(x,z,3.4,3.4,5.4);
  return g;
}
function makeRobotArm(x,z,ry){
  var g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=ry;
  scene.add(g);
  cyl(1.05,1.3,0.65,MAT.darkMetal,0,0.33,0,g,14);
  var shoulder=cyl(0.62,0.72,1.15,MAT.metal,0,1.2,0,g,14);
  shootTargets.push(shoulder);
  var upper=box(0.48,2.7,0.48,sharedClassStd(0xb45309,"oxidized"),
    0.72,2.65,0,g);
  upper.rotation.z=-0.62;shootTargets.push(upper);
  var elbow=new THREE.Mesh(new THREE.SphereGeometry(0.46,14,10),
    MAT.darkMetal);
  elbow.position.set(1.48,3.78,0);g.add(elbow);
  var fore=box(0.38,2.25,0.38,sharedClassStd(0xd97706,"oxidized"),
    2.05,2.95,0,g);
  fore.rotation.z=0.72;shootTargets.push(fore);
  box(0.16,0.72,0.16,MAT.darkMetal,2.72,2.05,-0.24,g)
    .rotation.z=0.35;
  box(0.16,0.72,0.16,MAT.darkMetal,2.72,2.05,0.24,g)
    .rotation.z=0.35;
  box(0.72,0.12,0.72,MAT.cyanGlow,0,1.82,0,g).castShadow=false;
  addCollider(x,z,3.4,2.2,4.2);
  return g;
}
function makeTapeConveyor(x,z,ry){
  var g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=ry;
  scene.add(g);
  var belt=box(7.4,0.32,1.7,MAT.darkMetal,0,0.92,0,g);
  shootTargets.push(belt);
  box(7.4,0.08,1.25,sharedClassStd(0x111827,"plastic"),0,1.12,0,g)
    .castShadow=false;
  for(var i=-3;i<=3;i++){
    var roller=cyl(0.16,0.16,1.45,MAT.metal,i*1.05,1.16,0,g,10);
    roller.rotation.x=Math.PI/2;roller.castShadow=false;
    if(i%2===0)
      box(0.72,0.42,0.72,i?MAT.crate:MAT.server,i*1.05,1.42,0,g);
  }
  [-3.35,3.35].forEach(function(off){
    box(0.18,0.85,1.45,MAT.metal,off,0.43,0,g);});
  box(7.4,0.09,0.09,MAT.cyanGlow,0,1.2,0.88,g).castShadow=false;
  var horiz=Math.abs(Math.sin(ry))>0.5;
  addCollider(x,z,horiz?2.0:7.6,horiz?7.6:2.0,1.35);
  return g;
}
function buildLab(){
  var beforeCount=scene.children.length;
  var CX=LAB_X;
  var floor=new THREE.Mesh(new THREE.PlaneGeometry(ARENA*2+16,ARENA*2+16),
    classStd(0xc7f0e8,"polished",{map:labTex}));
  floor.rotation.x=-Math.PI/2;floor.position.set(CX,0,0);
  floor.receiveShadow=true;scene.add(floor);shootTargets.push(floor);
  [[6.5,0x2dd4bf],[12,0xa78bfa],[19,0x2dd4bf]].forEach(function(r){
    var ring=new THREE.Mesh(new THREE.RingGeometry(r[0]-0.09,r[0]+0.09,72),
      new THREE.MeshBasicMaterial({color:r[1],transparent:true,
        opacity:0.72,side:THREE.DoubleSide}));
    ring.rotation.x=-Math.PI/2;ring.position.set(CX,0.02,-4);
    scene.add(ring);
  });
  for(var s=-1;s<=1;s+=2){
    var strip=box(0.16,0.03,ARENA*2,MAT.cyanGlow,CX+s*15.5,0.02,0,scene);
    strip.castShadow=false;
    var strip2=box(ARENA*2,0.03,0.16,MAT.magentaGlow,CX,0.02,s*15.5,scene);
    strip2.castShadow=false;
  }
  /* paredes fechadas + letreiros do laboratório */
  var wallH=7.5,W=ARENA+1.2;
  var labWallMat=classStd(0xb9d8e8,"plastic",{map:wallTex});
  [{x:CX,z:-W,ry:0},{x:CX,z:W,ry:Math.PI},
   {x:CX-W,z:0,ry:Math.PI/2},{x:CX+W,z:0,ry:-Math.PI/2}]
  .forEach(function(wd){
    var wall=box(ARENA*2+4,wallH,1.2,labWallMat,wd.x,wallH/2,wd.z,scene);
    wall.rotation.y=wd.ry;shootTargets.push(wall);
    var trim=box(ARENA*2+4,0.14,0.14,MAT.cyanGlow,wd.x,wallH-0.35,wd.z,scene);
    trim.rotation.y=wd.ry;trim.castShadow=false;
    var inward=new THREE.Vector3(0,0,1)
      .applyEuler(new THREE.Euler(0,wd.ry,0));
    trim.position.add(inward.clone().multiplyScalar(0.68));
    var trimB=box(ARENA*2+4,0.12,0.12,MAT.magentaGlow,wd.x,0.32,wd.z,scene);
    trimB.rotation.y=wd.ry;trimB.castShadow=false;
    trimB.position.add(inward.clone().multiplyScalar(0.68));
  });
  [{tex:signTex("BACKUP","NÃO FORMATAR","#2dd4bf"),x:CX,z:-ARENA+0.15,ry:0,w:18},
   {tex:signTex("LAB 404","ACESSO TÉCNICO","#a78bfa"),x:CX,z:ARENA-0.15,ry:Math.PI,w:17},
   {tex:signTex("PAMONHA","CRIOGÊNICA · 24H","#fbbf24"),x:CX-ARENA+0.15,z:0,ry:Math.PI/2,w:19},
   {tex:signTex("CAFÉ 16GB","ARQUIVO MORTO","#38e0ff"),x:CX+ARENA-0.15,z:0,ry:-Math.PI/2,w:19}]
  .forEach(function(sg){
    var sign=new THREE.Mesh(new THREE.PlaneGeometry(sg.w,sg.w/4),
      new THREE.MeshBasicMaterial({map:sg.tex}));
    sign.position.set(sg.x,5.1,sg.z);sign.rotation.y=sg.ry;scene.add(sign);
    var frame=box(sg.w+0.35,sg.w/4+0.35,0.18,MAT.darkMetal,sg.x,5.1,sg.z,scene);
    frame.rotation.y=sg.ry;
    var inward=new THREE.Vector3(0,0,-1)
      .applyEuler(new THREE.Euler(0,sg.ry,0));
    frame.position.add(inward.multiplyScalar(0.14));
  });
  /* pilares, vigas e luminárias */
  [[-15.5,-15.5],[15.5,-15.5],[-15.5,15.5],[15.5,15.5],
   [0,-24],[0,24],[-24,0],[24,0]].forEach(function(p){
    var pil=cyl(0.8,0.95,wallH,MAT.metal,CX+p[0],wallH/2,p[1],scene,10);
    shootTargets.push(pil);addCollider(CX+p[0],p[1],1.8,1.8,wallH);
    [1.1,3.6,6.1].forEach(function(y,idx){
      cyl(0.88,0.88,0.15,idx%2?MAT.magentaGlow:MAT.cyanGlow,
        CX+p[0],y,p[1],scene,10).castShadow=false;});
    cyl(1.18,1.32,0.5,MAT.darkMetal,CX+p[0],0.25,p[1],scene,10);
  });
  for(var bx=-22;bx<=22;bx+=11){
    box(0.5,0.5,ARENA*2+2,MAT.darkMetal,CX+bx,8.6,0,scene)
      .castShadow=false;
    for(var bz=-22;bz<=22;bz+=11)
      box(3.4,0.12,0.5,MAT.whiteGlow,CX+bx,8.25,bz,scene)
        .castShadow=false;
  }
  /* núcleo de backup: alvo de proteção do mapa */
  var coreBase=cyl(2.45,3.0,1.05,MAT.metal,CX,0.52,-16,scene,8);
  shootTargets.push(coreBase);addCollider(CX,-16,5.2,5.2,1.05);
  cyl(2.05,2.05,0.16,MAT.cyanGlow,CX,1.12,-16,scene,8)
    .castShadow=false;
  var backupCore=new THREE.Mesh(new THREE.IcosahedronGeometry(1.12,1),
    std(0x134e4a,0.18,0.25,{emissive:0x14b8a6,
      emissiveIntensity:1.15,flatShading:true}));
  backupCore.position.set(CX,3.05,-16);scene.add(backupCore);
  var coreWire=new THREE.Mesh(new THREE.IcosahedronGeometry(1.36,1),
    new THREE.MeshBasicMaterial({color:0x99f6e4,wireframe:true,
      transparent:true,opacity:0.42}));
  coreWire.position.copy(backupCore.position);scene.add(coreWire);
  [1.8,2.2].forEach(function(r,i){
    var ring=new THREE.Mesh(new THREE.TorusGeometry(r,0.045,8,56),
      i?MAT.magentaGlow:MAT.cyanGlow);
    ring.position.set(CX,3.05,-16);
    ring.rotation.x=Math.PI/2.4+i*0.5;scene.add(ring);
  });
  var beam=cyl(0.3,0.82,3.3,new THREE.MeshBasicMaterial({
    color:0x2dd4bf,transparent:true,opacity:0.15,depthWrite:false}),
    CX,2.55,-16,scene,16);
  beam.castShadow=false;
  /* arquivo, bancadas e cobertura */
  [[-24,-18,0],[-21.6,-18,0],[24,-18,0],[21.6,-18,0],
   [-24,18,Math.PI],[-21.6,18,Math.PI],[24,18,Math.PI],
   [21.6,18,Math.PI],[-27,-6,Math.PI/2],[-27,6,Math.PI/2],
   [27,-6,-Math.PI/2],[27,6,-Math.PI/2]].forEach(function(r){
    makeServerRack(CX+r[0],r[1],r[2]);});
  makeDesk(CX-12,-11,0.3,"#0f766e");makeDesk(CX+12,-11,-0.3,"#6d28d9");
  makeDesk(CX-12,11,Math.PI-0.3,"#6d28d9");
  makeDesk(CX+12,11,Math.PI+0.3,"#0f766e");
  makeCrateStack(CX-19,0,0.35,3);makeCrateStack(CX+19,0,-0.3,3);
  makeCrateStack(CX-6.5,-5.5,0.2,2);makeCrateStack(CX+6.5,5.5,-0.2,2);
  makeBarrier(CX,-10.5,0);makeBarrier(CX-11,-4,Math.PI/2);
  makeBarrier(CX+11,-4,Math.PI/2);makeBarrier(CX-6,8,0);
  makeBarrier(CX+6,8,0);
  makeBackupTank(CX-24,-24);makeBackupTank(CX+24,-24);
  makeBackupTank(CX-24,24);makeBackupTank(CX+24,24);
  makeRobotArm(CX-17,-2,0.5);makeRobotArm(CX+17,-2,Math.PI-0.5);
  makeTapeConveyor(CX-13,14,0);makeTapeConveyor(CX+13,14,0);
  /* portais e plataformas de pickup */
  makePortal(CX,-28.6,0);makePortal(CX,28.6,Math.PI);
  makePortal(CX-28.6,0,Math.PI/2);makePortal(CX+28.6,0,-Math.PI/2);
  [[-11.5,-19],[11.5,-19],[-11.5,19],[11.5,19]].forEach(function(p){
    cyl(1.15,1.3,0.12,MAT.darkMetal,CX+p[0],0.06,p[1],scene,24);
    var ringPad=new THREE.Mesh(new THREE.TorusGeometry(1.05,0.045,8,40),
      MAT.amberGlow);
    ringPad.rotation.x=Math.PI/2;
    ringPad.position.set(CX+p[0],0.14,p[1]);scene.add(ringPad);
    pickupPads.push({x:CX+p[0],z:p[1]});
  });
  /* pacote visual 1 (v1.4.3): perigo no núcleo de backup,
     manutenção, grades de ventilação e decals clínicos */
  hazardStrip(CX,-12.3,7.4,0);hazardStrip(CX,-19.7,7.4,0);
  hazardStrip(CX-3.7,-16,7.4,Math.PI/2);
  hazardStrip(CX+3.7,-16,7.4,Math.PI/2);
  floorStrip(CX,-4,44,0.14,MAT.grayPaint);
  floorStrip(CX,10,44,0.14,MAT.grayPaint);
  floorStrip(CX-9,3,0.14,36,MAT.grayPaint);
  floorStrip(CX+9,3,0.14,36,MAT.grayPaint);
  floorGrate(CX-15.5,-12,2.6,1.3);floorGrate(CX+15.5,12,2.6,1.3);
  floorGrate(CX+15.5,-12,2.6,1.3);floorGrate(CX-15.5,12,2.6,1.3);
  addDecal(3,2,CX-14,2.3,-31.55,2.2,2.2,0,0xffc21f);
  addDecal(3,3,CX+14,2.3,31.55,2.2,2.2,Math.PI,0x3dff8e);
  addDecal(3,0,CX-31.55,2.6,14,2.8,2.8,Math.PI/2,0x3dff8e);
  addDecal(3,1,CX,0.045,20,2.4,2.4,0,0x3dff8e,true,0);
  addDecal(3,1,CX-20,0.045,24,2.4,2.4,0,0xffc21f,true,Math.PI);
  for(var ci=beforeCount;ci<scene.children.length;ci++)
    labObjects.push(scene.children[ci]);
}
function buildInteractables(){
  var beforeCount=scene.children.length;
  /* datacenter: vidros divisórios + barris + elevador */
  makeGlassPane(-8,-8,Math.PI/4,4.6,2.9,0);
  makeGlassPane(8,8,Math.PI/4,4.6,2.9,0);
  makeGlassPane(8,-8,-Math.PI/4,4.6,2.9,0);
  makeGlassPane(-8,8,-Math.PI/4,4.6,2.9,0);
  makeBarrel(-19,4.2);makeBarrel(19,-4.2);makeBarrel(-6.5,10.5);
  makeBarrel(10.5,-19);makeBarrel(-24,-12);makeBarrel(24,12);
  makeElevator(-24,29.4,Math.PI,0);
  /* rua: barris + elevador */
  makeBarrel(STREET_X-7,-17);makeBarrel(STREET_X+7,5);
  makeBarrel(STREET_X-13,22);makeBarrel(STREET_X+13,-13);
  makeBarrel(STREET_X+3,-24.5);
  makeElevator(STREET_X,29.4,Math.PI,1);
  /* telhado: barris, vidros quebra-vento e elevador (v1.1.9) */
  makeBarrel(ROOF_X-13,-20);makeBarrel(ROOF_X+13,-20);
  makeBarrel(ROOF_X-20,2);makeBarrel(ROOF_X+20,12);
  makeBarrel(ROOF_X+4,-11);
  makeGlassPane(ROOF_X-6,20,0,4.6,2.6,0);
  makeGlassPane(ROOF_X+6,20,0,4.6,2.6,0);
  makeGlassPane(ROOF_X-22,-8,Math.PI/2,4.6,2.6,0);
  makeElevator(ROOF_X,29.4,Math.PI,2);
  /* laboratório: vidros da sala limpa, barris e elevador */
  makeGlassPane(LAB_X-8,-8,Math.PI/4,4.6,2.9,0);
  makeGlassPane(LAB_X+8,8,Math.PI/4,4.6,2.9,0);
  makeGlassPane(LAB_X+8,-8,-Math.PI/4,4.6,2.9,0);
  makeGlassPane(LAB_X-8,8,-Math.PI/4,4.6,2.9,0);
  makeBarrel(LAB_X-19,4.2);makeBarrel(LAB_X+19,-4.2);
  makeBarrel(LAB_X-6.5,10.5);makeBarrel(LAB_X+10.5,-19);
  makeBarrel(LAB_X-24,-12);makeBarrel(LAB_X+24,12);
  makeElevator(LAB_X,29.4,Math.PI,3);
  for(var ci=beforeCount;ci<scene.children.length;ci++){
    var obj=scene.children[ci];
    if(!obj.position)continue;
    var om=mapOfX(obj.position.x);
    if(om===1)streetObjects.push(obj);
    else if(om===2)roofObjects.push(obj);
    else if(om===3)labObjects.push(obj);
  }
}
/* ----- Procedural semeado (v1.5.1, item 54 fatia 2) -----
   O layout reposiciona barris/vidros EXISTENTES por seed
   (regras puras na seção 03d): grupo, x/z lógico e colisor
   andam juntos, a grade de colisão é remontada e as
   instâncias sincronizam pela matriz local — nenhum objeto
   ou draw novo. Seed da partida = mesmo layout no código
   BH2; data = mesmo layout no desafio do dia; null (menu/
   tutorial) = posições originais de construção. */
function layoutItemsForMap(map){
  var items=[];
  barrels.forEach(function(b){
    if(b.map!==map)return;
    items.push({ent:b,kind:"barrel",x:b.baseX,z:b.baseZ,
      hw:b.collider.hw,hd:b.collider.hd,movable:true});
  });
  glassPanes.forEach(function(g){
    if(g.map!==map)return;
    /* vidro da Rua Neon é fachada de prédio: não sai do lugar */
    items.push({ent:g,kind:"glass",x:g.baseX,z:g.baseZ,
      hw:g.collider.hw,hd:g.collider.hd,movable:map!==1});
  });
  return items;
}
function layoutObstaclesForMap(map){
  var list=(typeof collidersByMap!=="undefined"&&
    collidersByMap[map])||[];
  return list.filter(function(c){
    return !c.interactable&&c.h>0.3;
  }).map(function(c){
    return {x:c.x,z:c.z,hw:c.hw,hd:c.hd};
  });
}
function layoutZonesForMap(map){
  var cfg=CONFIG.item54.procedural,zones=[];
  portals.forEach(function(p){
    if(mapOfX(p.x)===map)
      zones.push({x:p.x,z:p.z,r:cfg.portalClear});
  });
  var obj=protectPos[map];
  if(obj)zones.push({x:obj.x,z:obj.z,r:cfg.objectiveClear});
  elevators.forEach(function(el){
    if(el.map===map)
      zones.push({x:el.x,z:el.z,r:cfg.elevatorClear});
  });
  pickupPads.forEach(function(pd){
    if((pd.map||0)===map)
      zones.push({x:pd.x,z:pd.z,r:cfg.padClear});
  });
  /* nascimento do jogador (resetGame/switchMap) */
  zones.push({x:mapCenterX(map),z:map===0?13.8:20,r:2.6});
  return zones;
}
/* dados serializáveis do layout: é o que vai pro worker e
   o que o fallback síncrono consome — mesma entrada, mesmo
   resultado nos dois caminhos */
function layoutJobData(seed,map){
  var items=layoutItemsForMap(map);
  return {seed:seed,map:map,centerX:mapCenterX(map),
    items:items.map(function(it){
      return {kind:it.kind,x:it.x,z:it.z,hw:it.hw,
        hd:it.hd,movable:it.movable};
    }),
    obstacles:layoutObstaclesForMap(map),
    zones:layoutZonesForMap(map)};
}
function currentLayoutSeed(){
  if(typeof runMode==="undefined")return null;
  return layoutSeedForRun(runMode,runSeed,runDailyKey,
    typeof tutorialRun!=="undefined"&&tutorialRun);
}
function applyLayoutOffsets(map,offsets){
  var items=layoutItemsForMap(map);
  items.forEach(function(it,i){
    var o=offsets&&offsets[i]?offsets[i]:{dx:0,dz:0};
    var ent=it.ent;
    ent.x=it.x+o.dx;ent.z=it.z+o.dz;
    ent.group.position.x=ent.x;
    ent.group.position.z=ent.z;
    ent.group.updateMatrix();
    ent.group.updateMatrixWorld(true);
    ent.collider.x=ent.x;ent.collider.z=ent.z;
  });
  rebuildColliderGrid();
  invalidateShootTargets(map);
}
/* aplica o layout da seed atual no mapa (cache do worker
   quando houver; senão cálculo síncrono idêntico). Só
   reposiciona: hp/quebrado/explodido continuam com o
   resetInteractables de sempre. */
function applyCurrentLayout(map){
  map=map===undefined?currentMap:map;
  var seed=currentLayoutSeed();
  if(layoutAppliedSeeds[map]===seed)return seed;
  var offsets=null;
  if(seed!==null){
    var key="layout:"+seed+":"+map;
    offsets=layoutCache[key]||null;
    if(!offsets){
      var data=layoutJobData(seed,map);
      offsets=proceduralLayout(data.seed,data.map,
        data.centerX,data.items,data.obstacles,data.zones);
      layoutCache[key]=offsets;
      computeStats.fallback++;
    }
  }
  applyLayoutOffsets(map,offsets);
  layoutAppliedSeeds[map]=seed;
  syncInteractableInstances();
  return seed;
}
function restoreOriginalLayout(){
  for(var map=0;map<4;map++){
    if(layoutAppliedSeeds[map]===null)continue;
    applyLayoutOffsets(map,null);
    layoutAppliedSeeds[map]=null;
  }
  syncInteractableInstances();
}
function resetInteractables(){
  applyCurrentLayout(currentMap);
  barrels.forEach(function(b){
    b.hp=b.maxHp;b.exploded=false;b.group.userData.keepHidden=false;
    b.group.visible=b.map===currentMap;
    if(b.collider)b.collider.disabled=false;
  });
  glassPanes.forEach(function(g){
    g.hp=14;g.broken=false;g.group.userData.keepHidden=false;
    g.group.visible=g.map===currentMap;
    if(g.collider)g.collider.disabled=false;
  });
  /* instâncias voltam a aparecer junto do estado (v1.4.8) */
  syncInteractableInstances();
  /* item 9 (v1.1.2): barris/vidros restaurados voltam a ser alvo */
  invalidateShootTargets();
}
function updateRain(dt){
  if(!rain)return;
  /* chuva nos mapas a céu aberto: Rua Neon e telhado (v1.1.9);
     o mesmo sistema de gotas só muda de centro com o mapa */
  var show=(currentMap===1||currentMap===2)&&qualityLevel!=="low";
  rain.visible=show;
  if(!show)return;
  /* clima (v1.1.7): intensidade escala gotas desenhadas (dentro do
     teto da qualidade), opacidade, velocidade de queda e respingos.
     Só as gotas desenhadas são atualizadas: chuva fraca também é
     mais barata. weatherRainDrawCount é pura (testável). */
  var intensity=(typeof weather!=="undefined"&&weather)
    ?weather.rain:CONFIG.weather.rain.startIntensity;
  var capVerts=CONFIG.render.rainDraw[qualityLevel]
    ||CONFIG.render.rainDraw.high;
  var drawVerts=weatherRainDrawCount(capVerts,intensity);
  rain.geometry.setDrawRange(0,drawVerts);
  rain.material.opacity=0.24+0.3*intensity;
  var fallMul=0.85+0.35*intensity;
  /* chuva refinada (v1.4.5): vento e comprimento do risco
     acompanham a intensidade; continua um LineSegments só */
  var wind=1.4+2.4*intensity;
  var streakLen=0.48+0.34*intensity;
  var slant=0.04+0.11*intensity;
  var drops=Math.min(rainData.length,drawVerts/2);
  var arr=rain.geometry.attributes.position.array;
  var cx=mapCenterX(currentMap);
  for(var i=0;i<drops;i++){
    var d=rainData[i];
    d.y-=d.v*fallMul*dt;d.x+=dt*wind*fallMul;
    if(d.y<0){d.y=rand(13,17);d.x=rand(-30,30);d.z=rand(-30,30);}
    if(d.x>31)d.x=-31;
    arr[i*6]=cx+d.x;arr[i*6+1]=d.y;arr[i*6+2]=d.z;
    arr[i*6+3]=cx+d.x-slant;arr[i*6+4]=d.y+streakLen;
    arr[i*6+5]=d.z+slant*0.35;
  }
  rain.geometry.attributes.position.needsUpdate=true;
  if(rollPerFrame(CONFIG.timing.chance.rainSplash*intensity,dt))spawnParticles(cx+rand(-16,16),0.1,rand(-26,26),2,0x9fd8ff,0.7,0.35,3,0.8);
}
/* item 8 (v1.1.2): resultado em objeto reutilizável — quem chama
   lê el/dist na hora, ninguém guarda a referência */
var nearestElevatorScratch={el:null,dist:1e9};
function nearestElevator(){
  var best=null,bd=1e9;
  for(var i=0;i<elevators.length;i++){
    var el=elevators[i];
    if(el.map!==currentMap)continue;
    var d=dist2D(el.x,el.z,player.pos.x,player.pos.z);
    if(d<bd){bd=d;best=el;}
  }
  nearestElevatorScratch.el=best;nearestElevatorScratch.dist=bd;
  return nearestElevatorScratch;
}
function updateElevators(dt){
  for(var i=0;i<elevators.length;i++){
    var el=elevators[i];
    var near=el.map===currentMap&&typeof player!=="undefined"&&
      dist2D(el.x,el.z,player.pos.x,player.pos.z)<5.2;
    var target=near?1:0;
    if(near&&!el.wasOpen&&mode==="playing")AudioSys.door(el);
    el.wasOpen=near;
    el.open=damp(el.open,target,CONFIG.timing.smooth.elevator,dt);
    el.doorL.position.x=-0.79-el.open*1.28;
    el.doorR.position.x=0.79+el.open*1.28;
  }
}

/* ----- Pacote visual 3 (v1.4.5): atmosfera e cenário -----
   Fundo em três profundidades, céu/neblina por mapa, detalhe
   próximo sem colisor, fachadas variadas, movimento discreto,
   poças com reflexo falso e tela de mensagens. A construção é
   determinística (seed por mapa/índice) e separada em duas
   classes de custo:
   - estático: torre, antena, painel, cabo suspenso, papel,
     rachadura, entulho, ferramenta e equipamento entram no
     batchStaticScene com materiais compartilhados;
   - dinâmico: nuvem, neblina, vapor, drone, ventilador, sirene,
     cabo balançando, tela, lua e ondulação ficam fora do batch,
     num grupo por mapa, com teto por qualidade e update só do
     mapa atual. Qualidade baixa esconde o movimento caro antes
     de mexer na silhueta/fachada fundida. */
var visual3Layers=[];
var visual3DynamicObjects=[];
var visual3Stats={perMap:[0,1,2,3].map(function(){
  return{towers:0,nearDetails:0,dynamicObjects:0,
    dynamicDraws:{low:0,med:0,high:0}};})};
var puddleDataByMap=[[],[],[],[]];
var buildingTintMats=buildingTexVariants.map(function(tex){
  return[0xffffff,0xb9c8e8,0x91a7cc,0xd9c8ec].map(function(tint){
    return std(tint,0.88,0.12,{map:tex,emissive:0xffffff,
      emissiveMap:tex,emissiveIntensity:0.52});
  });
});
function visual3MapObjects(map){
  return map===1?streetObjects:(map===2?roofObjects:
    (map===3?labObjects:datacenterObjects));
}
function visual3Static(mesh){
  mesh.castShadow=false;mesh.receiveShadow=true;
  mesh.userData.visual3Static=true;
  return mesh;
}
function visual3Dynamic(layer,obj,kind,index){
  obj.userData.visual3Kind=kind;
  obj.userData.visual3Index=index||0;
  obj.userData.visual3Map=layer.map;
  layer.group.add(obj);
  layer.dynamics.push(obj);
  visual3DynamicObjects.push(obj);
  return obj;
}
function visual3ScreenTexture(map){
  var c=document.createElement("canvas");c.width=512;c.height=160;
  var tex=new THREE.CanvasTexture(c);
  tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=2;
  var scr={canvas:c,tex:tex,map:map,index:map,timer:0};
  drawVisual3Screen(scr);
  return scr;
}
function drawVisual3Screen(scr){
  var profile=atmosphereProfileFor(scr.map,
    typeof settings!=="undefined"&&settings.colorblind);
  var accent="#"+("000000"+profile.accent.toString(16)).slice(-6);
  var accent2="#"+("000000"+profile.accent2.toString(16)).slice(-6);
  var g=scr.canvas.getContext("2d"),w=512,h=160;
  g.fillStyle="rgba(3,8,20,0.96)";g.fillRect(0,0,w,h);
  g.strokeStyle=accent;g.lineWidth=6;g.strokeRect(8,8,w-16,h-16);
  g.fillStyle=accent2;g.fillRect(24,24,86,10);
  g.fillStyle="#ffffff";g.textAlign="center";
  g.font="900 43px Arial";
  var msgs=CONFIG.visual3.screenMessages;
  g.fillText(msgs[scr.index%msgs.length],w/2,96);
  g.fillStyle=accent;g.font="700 24px Arial";
  g.fillText(MAP_NAMES[scr.map],w/2,132);
  scr.tex.needsUpdate=true;
}
function visual3NearPose(map,i,rnd){
  var side=i%4,along=-25+rnd()*50;
  if(Math.abs(along)<5)along+=along<0?-7:7;
  var inset=28.7+rnd()*1.4,x=0,z=0,ry=0,y=0.035;
  if(map===1){
    /* rua: calçada e borda da pista, onde o jogador realmente
       passa; nada atrás das fachadas nem no meio da cobertura */
    var lane=i%3;
    x=lane===0?-13.7:(lane===1?13.7:(i%2?-6.7:6.7));
    z=along;ry=(rnd()-0.5)*0.8;y=lane===2?0.065:0.175;
  }else if(side===0){x=along;z=-inset;ry=0;}
  else if(side===1){x=along;z=inset;ry=Math.PI;}
  else if(side===2){x=-inset;z=along;ry=Math.PI/2;}
  else{x=inset;z=along;ry=-Math.PI/2;}
  return{x:x,z:z,ry:ry,y:y};
}
function buildVisual3NearDetails(layer){
  var map=layer.map,group=layer.group;
  var rnd=seededRandom(8141+map*131);
  var cableMats=[sharedClassStd(0x0c1220,"plastic"),
    sharedClassStd(0x0e7490,"plastic"),
    sharedClassStd(0x9d174d,"plastic"),
    sharedClassStd(0xb45309,"plastic")];
  var debrisMats=[MAT.concrete,MAT.oxidized,MAT.darkMetal,
    sharedClassStd(0x475569,"concrete")];
  function count(mesh){visual3Stats.perMap[map].nearDetails++;
    return visual3Static(mesh);}
  for(var i=0;i<30;i++){
    var pose=visual3NearPose(map,i,rnd);
    var kind=i%6;
    var cx=pose.x,cz=pose.z,cy=pose.y;
    if(kind===0){
      /* bobina e cabo raso encostado na parede/calçada */
      var coil=new THREE.Mesh(new THREE.TorusGeometry(
        0.34+rnd()*0.16,0.045,7,24),cableMats[i%4]);
      coil.rotation.x=Math.PI/2;coil.rotation.z=rnd()*3;
      coil.position.set(cx,cy+0.055,cz);group.add(count(coil));
      var run=box(1.5+rnd(),0.045,0.09,cableMats[(i+1)%4],
        cx,cy+0.035,cz,group);
      run.rotation.y=pose.ry+(rnd()-0.5)*0.5;count(run);
      var plug=rbox(0.24,0.12,0.16,MAT.plastic,
        cx+0.55,cy+0.07,cz+0.18,group);
      plug.rotation.y=rnd()*3;count(plug);
    }else if(kind===1){
      /* papéis e manual técnico no chão */
      for(var p=0;p<3;p++){
        var paper=new THREE.Mesh(new THREE.PlaneGeometry(
          0.52,0.68),MAT.paper);
        paper.rotation.set(-Math.PI/2,0,rnd()*Math.PI);
        paper.position.set(cx+(rnd()-0.5)*0.8,cy+0.018+p*0.004,
          cz+(rnd()-0.5)*0.8);
        group.add(count(paper));
      }
    }else if(kind===2){
      /* rachadura, entulho e parafuso/peça solta */
      var crack=new THREE.Mesh(new THREE.PlaneGeometry(
        1.5+rnd(),1.5+rnd()),MAT.crack);
      crack.rotation.set(-Math.PI/2,0,rnd()*Math.PI);
      crack.position.set(cx,cy+0.016,cz);group.add(count(crack));
      for(var d=0;d<3;d++){
        var debris=rbox(0.22+rnd()*0.3,0.1+rnd()*0.14,
          0.18+rnd()*0.28,debrisMats[(i+d)%4],
          cx+(rnd()-0.5)*0.9,cy+0.08,cz+(rnd()-0.5)*0.9,group);
        debris.rotation.y=rnd()*3;count(debris);
      }
    }else if(kind===3){
      /* ferramenta: cabo, cabeça e caixa baixa */
      var handle=cyl(0.035,0.045,0.62,
        sharedClassStd(0xb91c1c,"plastic"),cx,cy+0.06,cz,group,9);
      handle.rotation.z=Math.PI/2;handle.rotation.y=rnd()*3;
      count(handle);
      var head=box(0.28,0.07,0.12,MAT.metal,
        cx+0.36,cy+0.06,cz+0.08,group);
      head.rotation.y=rnd()*3;count(head);
      var toolbox=rbox(0.72,0.28,0.38,
        sharedClassStd(0x9a3412,"oxidized"),
        cx-0.35,cy+0.15,cz-0.25,group);
      toolbox.rotation.y=pose.ry+(rnd()-0.5)*0.4;count(toolbox);
      var latch=box(0.5,0.05,0.04,MAT.amberGlow,
        cx-0.35,cy+0.31,cz-0.05,group);
      latch.rotation.y=toolbox.rotation.y;count(latch);
    }else if(kind===4){
      /* pequeno equipamento encostado, com tela e cabo */
      var equip=rbox(0.82,0.62,0.46,MAT.darkMetal,
        cx,cy+0.32,cz,group);
      equip.rotation.y=pose.ry;count(equip);
      var screen=box(0.58,0.34,0.035,
        i%2?MAT.cyanGlow:MAT.greenGlow,cx,cy+0.38,cz,group);
      screen.rotation.y=pose.ry;
      screen.position.x+=Math.sin(pose.ry)*0.25;
      screen.position.z+=Math.cos(pose.ry)*0.25;count(screen);
      var foot=box(0.94,0.08,0.58,MAT.plastic,
        cx,cy+0.045,cz,group);
      foot.rotation.y=pose.ry;count(foot);
    }else{
      /* latas/garrafas e cone baixo de manutenção */
      for(var b=0;b<3;b++){
        var can=cyl(0.09,0.09,0.3,
          sharedClassStd([0x155e75,0x9d174d,0xb45309][b],
            "polished"),
          cx+(b-1)*0.28,cy+0.16,cz+(rnd()-0.5)*0.3,group,12);
        count(can);
      }
      var cone=new THREE.Mesh(new THREE.ConeGeometry(0.24,0.52,14),
        sharedClassStd(0xea580c,"plastic"));
      cone.position.set(cx+0.62,cy+0.27,cz+0.2);
      group.add(count(cone));
      var band=cyl(0.17,0.2,0.09,MAT.whiteGlow,
        cx+0.62,cy+0.3,cz+0.2,group,14);
      count(band);
    }
  }
}
function buildVisual3Layer(map){
  var profile=atmosphereProfileFor(map,false);
  var group=new THREE.Group();
  group.position.set(mapCenterX(map),0,0);
  group.userData.visual3Map=map;
  scene.add(group);
  visual3MapObjects(map).push(group);
  var layer={map:map,group:group,dynamics:[],clouds:[],
    fogLayers:[],vapor:[],fans:[],sirens:[],cables:null,
    cableBase:[],drones:null,droneLights:null,screen:null,
    screenMesh:null,moon:null,ripples:null,shimmer:null,
    puddles:puddleDataByMap[map]||[]};
  visual3Layers[map]=layer;
  var rnd=seededRandom(1405+map*1009);
  var towerCount=[26,30,34,26][map];
  var baseY=[-3,-9,-11,-3][map];
  var tops=[];
  var panelTexts=[
    [["PAMONHA","24H","#fbbf24"],["CAFÉ 16GB","TURBO","#38e0ff"],
     ["SUPORTE TI","ONLINE","#f04dff"],["ERRO 404","SAÍDA","#ff3355"]],
    [["RUA NEON","SAÍDA 404","#f04dff"],["LAN HOUSE","ABERTO","#3dff8e"],
     ["PEÇAS PC","PROMO","#38e0ff"],["PAMONHA","QUENTINHA","#fbbf24"]],
    [["TELHADO","DATACENTER","#38e0ff"],["ANTENA 404","SINAL OK","#ff4530"],
     ["CAFÉ 16GB","TURBO","#38e0ff"],["PAMONHA","24H","#fbbf24"]],
    [["BACKUP","NÃO FORMATAR","#2dd4bf"],["LAB 404","TÉCNICO","#a78bfa"],
     ["ARQUIVO","16GB","#38e0ff"],["PAMONHA","CRIO","#fbbf24"]]
  ][map];
  for(var i=0;i<towerCount;i++){
    var spec=backdropTowerSpec(map,i);
    var angle=i/towerCount*Math.PI*2+spec.rotation*0.18;
    var dist=spec.distance+(map===1?10:0);
    var x=Math.cos(angle)*dist,z=Math.sin(angle)*dist;
    var tower=new THREE.Group();
    tower.position.set(x,baseY,z);
    tower.rotation.y=Math.PI/2-angle+spec.rotation*0.35;
    group.add(tower);
    var body=box(spec.width,spec.height,spec.depth,
      buildingTintMats[spec.variant][i%4],
      0,spec.height/2,0,tower);
    visual3Static(body);
    /* borda arredondada barata: cornija + colunas de canto,
       sem trocar a torre inteira por RoundedBox gigante */
    var cap=rbox(spec.width+0.7,0.55,spec.depth+0.7,
      MAT.darkMetal,0,spec.height+0.24,0,tower);
    visual3Static(cap);
    [-1,1].forEach(function(side){
      var column=cyl(0.32,0.38,spec.height,MAT.darkMetal,
        side*(spec.width/2-0.18),spec.height/2,
        -spec.depth/2+0.18,tower,9);
      visual3Static(column);
    });
    var roofBox=rbox(spec.width*0.34,1.1,spec.depth*0.3,
      MAT.oxidized,(rnd()-0.5)*spec.width*0.35,
      spec.height+0.95,(rnd()-0.5)*spec.depth*0.3,tower);
    visual3Static(roofBox);
    if(spec.antenna){
      var mast=cyl(0.07,0.14,5+rnd()*5,MAT.metal,
        0,spec.height+3.2,0,tower,7);
      visual3Static(mast);
      var cross=box(2.4,0.09,0.09,MAT.darkMetal,
        0,spec.height+4.6,0,tower);
      cross.rotation.y=rnd()*3;visual3Static(cross);
    }
    if(spec.beacon){
      var beaconMat=new THREE.MeshBasicMaterial({
        color:i%3?0xff3355:profile.accent2});
      var beacon=new THREE.Mesh(new THREE.SphereGeometry(
        0.24,10,8),beaconMat);
      beacon.position.set(0,spec.height+1.05,0);
      tower.add(visual3Static(beacon));
      blinkMats.push({mat:beaconMat,phase:rnd()*9,
        speed:1.4+rnd()*2.2,base:beaconMat.color.clone()});
    }
    if(spec.panel&&i%5===2){
      var panelDef=panelTexts[Math.floor(i/5)%panelTexts.length];
      var panel=new THREE.Mesh(new THREE.PlaneGeometry(
        Math.min(13,spec.width*0.92),3.1),
        new THREE.MeshBasicMaterial({map:signTex(
          panelDef[0],panelDef[1],panelDef[2])}));
      panel.position.set(0,spec.height*0.68,
        -spec.depth/2-0.09);
      panel.rotation.y=Math.PI;
      tower.add(visual3Static(panel));
    }
    if(spec.chimney){
      var chimney=cyl(0.55,0.75,4.6,MAT.oxidized,
        spec.width*0.28,spec.height+2.4,spec.depth*0.18,
        tower,12);
      visual3Static(chimney);
      layer.vapor.push({x:x+Math.cos(angle)*2,
        y:baseY+spec.height+5,z:z+Math.sin(angle)*2,
        phase:rnd(),industrial:true});
    }
    tops.push({x:x,y:baseY+spec.height+1.2,z:z,angle:angle});
    visual3Stats.perMap[map].towers++;
  }
  /* cabos suspensos estáticos entre torres vizinhas */
  var cableMat=sharedClassStd(0x0c1220,"plastic");
  for(var c=0;c<tops.length;c+=3){
    var a=tops[c],b=tops[(c+2)%tops.length];
    var mid=new THREE.Vector3((a.x+b.x)/2,
      Math.min(a.y,b.y)-3.2,(a.z+b.z)/2);
    var curve=new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(a.x,a.y,a.z),mid,
      new THREE.Vector3(b.x,b.y,b.z));
    var cable=new THREE.Mesh(new THREE.TubeGeometry(
      curve,14,0.055,5),cableMat);
    group.add(visual3Static(cable));
  }
  /* lua/holograma com anel e marcas: forma legível sem cor */
  var moonAngle=[-0.85,-0.55,-1.05,-0.7][map];
  var moon=new THREE.Sprite(new THREE.SpriteMaterial({
    map:moonHoloTex,color:profile.moon,transparent:true,
    opacity:0.92,depthWrite:false}));
  moon.position.set(Math.cos(moonAngle)*92,58,
    Math.sin(moonAngle)*92);
  moon.scale.set(25,25,1);
  visual3Dynamic(layer,moon,"moon",0);layer.moon=moon;
  /* nuvens e neblina em camadas, tingidas pela assinatura */
  for(var cl=0;cl<CONFIG.visual3.cloudCap.high;cl++){
    var ca=rnd()*Math.PI*2,cd=62+rnd()*42;
    var cloud=new THREE.Sprite(new THREE.SpriteMaterial({
      map:cloudTex,color:profile.cloud,transparent:true,
      opacity:profile.cloudOpacity*(0.75+rnd()*0.5),
      depthWrite:false}));
    cloud.position.set(Math.cos(ca)*cd,42+rnd()*22,
      Math.sin(ca)*cd);
    cloud.scale.set(58+rnd()*34,17+rnd()*10,1);
    cloud.userData.baseX=cloud.position.x;
    cloud.userData.baseZ=cloud.position.z;
    cloud.userData.phase=rnd()*9;
    visual3Dynamic(layer,cloud,"cloud",cl);
    layer.clouds.push(cloud);
  }
  for(var fg=0;fg<2;fg++){
    var fog=new THREE.Sprite(new THREE.SpriteMaterial({
      map:cloudTex,color:profile.fogLayer,transparent:true,
      opacity:fg?0.1:0.15,depthWrite:false}));
    var fa=fg*Math.PI+0.6+map*0.35;
    fog.position.set(Math.cos(fa)*58,10+fg*7,Math.sin(fa)*58);
    fog.scale.set(86,20,1);
    fog.userData.baseX=fog.position.x;
    fog.userData.baseZ=fog.position.z;
    fog.userData.phase=rnd()*9;
    visual3Dynamic(layer,fog,"fog",fg);
    layer.fogLayers.push(fog);
  }
  /* vapor de ventos/chaminés: sprites reaproveitados em ciclo */
  var vaporSeeds=layer.vapor.slice(0,2);
  while(vaporSeeds.length<CONFIG.visual3.vaporCap.high){
    vaporSeeds.push({x:(rnd()-0.5)*52,y:5.5+rnd()*3,
      z:(rnd()-0.5)*52,phase:rnd(),industrial:false});
  }
  layer.vapor=[];
  vaporSeeds.forEach(function(seed,idx){
    var spr=new THREE.Sprite(new THREE.SpriteMaterial({
      map:cloudTex,color:seed.industrial?0x94a3b8:profile.cloud,
      transparent:true,opacity:0.16,depthWrite:false}));
    spr.position.set(seed.x,seed.y,seed.z);
    spr.scale.set(5,3,1);
    spr.userData.seed=seed;
    visual3Dynamic(layer,spr,"vapor",idx);
    layer.vapor.push(spr);
  });
  /* drones distantes: corpos instanciados + luzes em Points */
  var droneCount=CONFIG.visual3.droneCap.high;
  var droneMesh=new THREE.InstancedMesh(
    new THREE.BoxGeometry(1.7,0.34,1.7),MAT.darkMetal,droneCount);
  droneMesh.frustumCulled=false;
  visual3Dynamic(layer,droneMesh,"droneBody",0);
  var dronePos=new Float32Array(droneCount*3);
  var droneGeo=new THREE.BufferGeometry();
  droneGeo.setAttribute("position",
    new THREE.BufferAttribute(dronePos,3));
  var droneLights=new THREE.Points(droneGeo,
    new THREE.PointsMaterial({color:profile.accent,size:0.55,
      map:glowTex,transparent:true,opacity:0.95,
      depthWrite:false,blending:THREE.AdditiveBlending}));
  droneLights.frustumCulled=false;
  visual3Dynamic(layer,droneLights,"droneLights",0);
  layer.drones=droneMesh;layer.droneLights=droneLights;
  /* tela gigante com mensagens, uma por mapa */
  var screen=visual3ScreenTexture(map);
  var screenMesh=new THREE.Mesh(new THREE.PlaneGeometry(15,4.7),
    new THREE.MeshBasicMaterial({map:screen.tex}));
  screenMesh.position.set(0,map===2?15:13.5,-49);
  visual3Dynamic(layer,screenMesh,"screen",0);
  layer.screen=screen;layer.screenMesh=screenMesh;
  var screenFrame=box(15.6,5.3,0.35,MAT.darkMetal,
    0,screenMesh.position.y,-49.35,group);
  visual3Static(screenFrame);
  [-6.5,6.5].forEach(function(off){
    var post=cyl(0.14,0.18,11,MAT.darkMetal,off,5.5,-49.4,
      group,8);
    visual3Static(post);
  });
  /* ventiladores: aro estático fundido, rotor dinâmico único */
  var fanPos=[
    [[-27,5.7,-31.35,0],[27,5.7,-31.35,0]],
    [[-17.15,4.9,-12,Math.PI/2],[17.15,4.9,12,-Math.PI/2]],
    [[-24,3.2,-31.2,0],[24,3.2,31.2,Math.PI]],
    [[-27,5.7,31.35,Math.PI],[27,5.7,-31.35,0]]
  ][map];
  fanPos.forEach(function(fp,idx){
    var fanGroup=new THREE.Group();
    fanGroup.position.set(fp[0],fp[1],fp[2]);
    fanGroup.rotation.y=fp[3];
    group.add(fanGroup);
    var ring=new THREE.Mesh(new THREE.TorusGeometry(
      0.92,0.09,8,28),MAT.darkMetal);
    fanGroup.add(visual3Static(ring));
    var bladeItems=[];
    for(var bl=0;bl<3;bl++){
      var blade=new THREE.Mesh(new THREE.BoxGeometry(
        0.24,0.78,0.05),MAT.metal);
      blade.position.y=0.42;
      var holder=new THREE.Group();
      holder.rotation.z=bl/3*Math.PI*2;
      holder.add(blade);holder.updateMatrixWorld(true);
      blade.updateMatrixWorld(true);
      bladeItems.push({mesh:blade,matrix:blade.matrixWorld,
        color:new THREE.Color(0x8fa3bd)});
    }
    var rotor=new THREE.Mesh(mergeStaticGeometry(bladeItems),
      new THREE.MeshStandardMaterial({vertexColors:true,
        roughness:0.32,metalness:0.85}));
    rotor.castShadow=false;rotor.receiveShadow=false;
    fanGroup.add(rotor);
    rotor.userData.visual3Kind="fan";
    rotor.userData.visual3Index=idx;
    rotor.userData.visual3Map=map;
    layer.dynamics.push(rotor);
    visual3DynamicObjects.push(rotor);
    layer.fans.push(rotor);
    var hub=cyl(0.18,0.18,0.16,MAT.cyanGlow,0,0,0.04,
      fanGroup,12);
    hub.rotation.x=Math.PI/2;visual3Static(hub);
  });
  /* sirene rotativa perto do objetivo, cone translúcido */
  var sirenGroup=new THREE.Group();
  var sirenPos=[[5.8,3.7],[5.8,-16.8],[5.8,-14.2],[5.8,-12.2]][map];
  sirenGroup.position.set(sirenPos[0],1.25,sirenPos[1]);
  var sirenBase=cyl(0.22,0.3,1.25,MAT.darkMetal,
    sirenPos[0],0.62,sirenPos[1],group,12);
  visual3Static(sirenBase);
  var cone=new THREE.Mesh(new THREE.ConeGeometry(1.55,5.2,20,1,true),
    new THREE.MeshBasicMaterial({color:profile.accent2,
      transparent:true,opacity:0.13,depthWrite:false,
      blending:THREE.AdditiveBlending,side:THREE.DoubleSide}));
  cone.rotation.z=Math.PI/2;cone.position.x=2.6;
  sirenGroup.add(cone);
  var sirenBulb=new THREE.Mesh(new THREE.SphereGeometry(
    0.2,12,10),new THREE.MeshBasicMaterial({
      color:profile.accent2}));
  sirenGroup.add(sirenBulb);
  visual3Dynamic(layer,sirenGroup,"siren",0);
  layer.sirens.push(sirenGroup);
  /* dois cabos vivos num LineSegments só */
  var cableSegs=12,cableVerts=new Float32Array(2*cableSegs*2*3);
  var cableGeo=new THREE.BufferGeometry();
  cableGeo.setAttribute("position",
    new THREE.BufferAttribute(cableVerts,3));
  var liveCables=new THREE.LineSegments(cableGeo,
    new THREE.LineBasicMaterial({color:profile.accent,
      transparent:true,opacity:0.62}));
  liveCables.frustumCulled=false;
  layer.cableBase=[
    {ax:-24,ay:8.6,az:-18,bx:24,by:8.6,bz:-18,sag:2.1},
    {ax:-18,ay:8.2,az:24,bx:18,by:8.2,bz:24,sag:1.7}
  ];
  if(map===1)layer.cableBase=[
    {ax:-16.8,ay:7.8,az:-22,bx:16.8,by:7.8,bz:-22,sag:1.8},
    {ax:-16.8,ay:7.4,az:18,bx:16.8,by:7.4,bz:18,sag:1.5}];
  if(map===2)layer.cableBase=[
    {ax:-26,ay:9.5,az:-24,bx:26,by:9.5,bz:-24,sag:2.3},
    {ax:-24,ay:8.8,az:25,bx:24,by:8.8,bz:25,sag:1.9}];
  visual3Dynamic(layer,liveCables,"cable",0);
  layer.cables=liveCables;
  buildVisual3NearDetails(layer);
  /* poças: gradiente estático + brilho/ondulação instanciados */
  if((map===1||map===2)&&layer.puddles.length){
    var rippleCount=Math.min(CONFIG.visual3.rippleCap.high,
      layer.puddles.length);
    var ripples=new THREE.InstancedMesh(
      new THREE.RingGeometry(0.84,1,30),
      new THREE.MeshBasicMaterial({color:0xa5f3fc,
        transparent:true,opacity:0.34,depthWrite:false,
        side:THREE.DoubleSide}),rippleCount);
    ripples.frustumCulled=false;
    visual3Dynamic(layer,ripples,"ripple",0);
    layer.ripples=ripples;
    var shimmer=new THREE.InstancedMesh(
      new THREE.PlaneGeometry(1,1),
      new THREE.MeshBasicMaterial({map:puddleTex,
        color:profile.accent,transparent:true,opacity:0.24,
        depthWrite:false,blending:THREE.AdditiveBlending}),
      layer.puddles.length);
    shimmer.frustumCulled=false;
    visual3Dynamic(layer,shimmer,"shimmer",0);
    layer.shimmer=shimmer;
  }
  if(profile.indoor){
    /* reflexo falso de piso polido perto do núcleo/paredes */
    [[-10,-10],[10,10],[-18,14],[18,-14],[0,22],[0,-24]]
    .forEach(function(pos,idx){
      var spill=new THREE.Mesh(new THREE.PlaneGeometry(
        5.5,3.2),MAT.puddleGlow);
      spill.rotation.x=-Math.PI/2;spill.rotation.z=idx*0.7;
      spill.position.set(pos[0],0.04,pos[1]);
      group.add(visual3Static(spill));
    });
  }
  visual3Stats.perMap[map].dynamicObjects=layer.dynamics.length;
  ["low","med","high"].forEach(function(q){
    visual3Stats.perMap[map].dynamicDraws[q]=
      atmosphereDynamicDraws(map,q);
  });
  return layer;
}
function buildVisual3Atmosphere(){
  for(var map=0;map<4;map++)buildVisual3Layer(map);
  if(skyStars)datacenterObjects.push(skyStars);
  syncAtmosphereVisibility();
}
function syncAtmosphereVisibility(){
  var quality=typeof qualityLevel!=="undefined"?qualityLevel:"high";
  var q=atmosphereQualityFor(quality);
  visual3Layers.forEach(function(layer){
    if(!layer)return;
    layer.group.visible=layer.map===currentMap;
    layer.dynamics.forEach(function(obj){
      var kind=obj.userData.visual3Kind;
      var idx=obj.userData.visual3Index||0;
      if(kind==="cloud")obj.visible=idx<q.clouds;
      else if(kind==="fog")obj.visible=idx<(q.quality==="low"?1:2);
      else if(kind==="vapor")obj.visible=idx<q.vapor;
      else if(kind==="droneBody"||kind==="droneLights")
        obj.visible=q.drones>0;
      else if(kind==="fan")
        obj.visible=q.quality==="high"||(q.quality==="med"&&idx===0);
      else if(kind==="screen"||kind==="siren"||kind==="cable")
        obj.visible=q.quality!=="low";
      else if(kind==="ripple")obj.visible=q.ripples>0;
      else if(kind==="shimmer")obj.visible=q.quality==="high";
      else obj.visible=true;
    });
    if(layer.drones)layer.drones.count=Math.max(0,q.drones);
  });
  if(skyStars)skyStars.visible=currentMap===0;
}

/* ----- 06.2 · Batching e instancing da cena estática -----
   Item 15 do checklist (v1.2.0, último do roadmap): os três mapas
   nascem como centenas de malhas pequenas (racks, mesas, postes,
   antenas, letreiros, LEDs...) e cada uma custava um draw call —
   no diagnóstico do Henrique o DRAW passava de 1.100. Depois de
   construir os mapas, esta passada funde a cena estática:
   - malhas opacas que nunca mudam são unidas por mapa + material
     + cast/receiveShadow numa malha só. A cor de cada peça vai
     como vertex color (o material fundido fica branco), então
     peças de cores diferentes com os mesmos parâmetros físicos
     (rugosidade/metal/textura/emissivo) dividem o mesmo batch
     sem mudar um pixel: vertex color multiplica o difuso igual
     à cor do material fazia.
   - letreiros (textura própria cada um) vão pra um atlas por
     mapa, com UV remapeado e margem entre células contra
     vazamento de mipmap; o letreiro que pisca (ERRO 404) fica
     fora, com o material dele.
   - LEDs de rack e luzes de obstáculo das antenas, que piscam
     cada um no seu ritmo, viram InstancedMesh com instanceColor:
     um draw por mapa/geometria e o piscar continua individual
     (updateAmbient escreve a cor da instância, não do material).
   - barris e vidros NÃO entram no batch do mapa: explodem/
     quebram e somem por grupo. Só as peças internas de cada um
     são fundidas entre si (moldura do vidro 4→1, enfeites do
     barril 4→2), dentro do próprio grupo — corpo do barril e
     vidro em si continuam malhas próprias, como alvos de tiro.
   - alvo de tiro fundido vira proxy invisível: a malha original
     fica no lugar, na layer 1 (a câmera só enxerga a 0, o
     raycaster enxerga as duas), sem projetar/receber sombra.
     Raycast continua testando a peça exata (barato, com rejeição
     por esfera) em vez da geometria fundida inteira, e
     colisores/LOS/radar/spawns nem percebem a troca.
   - o que muda de estado fica fora: núcleo holográfico e anéis,
     portais (anel/disco), portas do elevador, vidro do gabinete,
     sprites, poeira, névoa e chuva. Transparência estática
     simples (anéis do piso, reflexo no asfalto) funde também.
   - pools de efeito ociosos não desenham: traçantes e marcas de
     impacto ganharam visible=false fora de uso (36+56 draws
     invisíveis a menos, mesmo padrão das cápsulas), e as peças
     internas dos pickups fundem como as do barril/vidro.
   - batches da rua/telhado entram em streetObjects/roofObjects,
     então applyMapVisibility, pré-aquecimento, pool de luzes e
     clima funcionam como antes; os do datacenter ficam sempre
     visíveis, como o mapa sempre foi.
   - por fim, matrixAutoUpdate=false em tudo que é estático
     (menos câmera, luzes e peças vivas): a cena para de
     recalcular matriz de centenas de objetos por frame. */
var batchStats={merged:0,batches:0,instanced:0,instances:0,
  proxies:0,interactableMerged:0,pickupMerged:0,perMap:[
  {before:0,after:0,merged:0,batches:0,instanced:0,instances:0,proxies:0},
  {before:0,after:0,merged:0,batches:0,instanced:0,instances:0,proxies:0},
  {before:0,after:0,merged:0,batches:0,instanced:0,instances:0,proxies:0},
  {before:0,after:0,merged:0,batches:0,instanced:0,instances:0,proxies:0}]};
/* chave de agrupamento de um material estático, ou null se ele
   não pode fundir (transparente, físico, desconhecido). A cor
   NÃO entra na chave: ela viaja como vertex color. */
function batchMaterialKey(mat){
  if(!mat||Array.isArray(mat))return null;
  if(mat.isMeshBasicMaterial){
    if(mat.map)return (mat.map.userData&&mat.map.userData.isSign)
      ?"sign":"basicMap:"+mat.uuid;
    /* transparência estática simples (anéis do piso, reflexo
       neon no asfalto) funde com vertex color se opacidade,
       blending, depthWrite e lado forem os mesmos */
    if(mat.transparent)return ["basicTrans",mat.opacity,
      mat.blending,mat.depthWrite?1:0,mat.side].join("|");
    return "basicVC";
  }
  if(mat.transparent||mat.opacity<1)return null;
  if(mat.isMeshStandardMaterial&&!mat.isMeshPhysicalMaterial){
    /* v1.4.7: rugosidade/metal/env viram média do batch (como
       o batch dinâmico já fazia desde a v1.3.0) em vez de
       separar grupos. v1.4.9 (fatia 3): emissivo sem textura
       viaja por vértice (aVertexEmissive), então não separa
       mais; com emissiveMap a textura continua separando e o
       emissivo uniforme fica na chave (fachada acesa). */
    return ["std",mat.map?mat.map.uuid:"-",
      mat.emissiveMap&&mat.emissive
        ?mat.emissive.getHexString():"-",
      mat.emissiveMap?mat.emissiveIntensity:0,
      mat.emissiveMap?mat.emissiveMap.uuid:"-",
      mat.flatShading?1:0,mat.side].join("|");
  }
  return null;
}
function batchGeometrySignature(geo){
  return geo.type+"|"+JSON.stringify(geo.parameters||{});
}
/* emissivo absoluto de um material padrão sem emissiveMap,
   pra viajar por vértice no batch (v1.4.9). Com emissiveMap
   devolve zero: lá quem manda é a textura + uniforme, e a
   chave do batch continua separando esses materiais. */
function batchEmissiveOf(mat){
  if(!mat||!mat.emissive||mat.emissiveMap)return[0,0,0];
  var ei=typeof mat.emissiveIntensity==="number"
    ?mat.emissiveIntensity:1;
  return[mat.emissive.r*ei,mat.emissive.g*ei,
    mat.emissive.b*ei];
}
/* material fundido padrão lê o emissivo do vértice: o
   uniforme zera e o shader soma aVertexEmissive. Só entra em
   geometria de mergeStaticGeometry (que sempre escreve o
   atributo); material com emissiveMap não passa por aqui. */
function patchVertexEmissiveMaterial(m){
  if(!m||!m.isMeshStandardMaterial||m.emissiveMap)return m;
  if(m.emissive)m.emissive.setRGB(0,0,0);
  m.emissiveIntensity=1;
  m.onBeforeCompile=function(shader){
    shader.vertexShader=
      "attribute vec3 aVertexEmissive;\n"+
      "varying vec3 vBhVertexEmissive;\n"+
      shader.vertexShader.replace("#include <begin_vertex>",
        "#include <begin_vertex>\n"+
        "vBhVertexEmissive=aVertexEmissive;");
    shader.fragmentShader=
      "varying vec3 vBhVertexEmissive;\n"+
      shader.fragmentShader.replace(
        "#include <emissivemap_fragment>",
        "#include <emissivemap_fragment>\n"+
        "totalEmissiveRadiance+=vBhVertexEmissive;");
  };
  m.customProgramCacheKey=function(){
    return "bh-vertex-emissive";};
  return m;
}
/* funde itens {mesh,matrix,color,uvRect?} numa geometria só, já
   em coordenadas do pai do batch (mundo pros mapas, local pro
   grupo do barril/vidro). Indexada quando todas as peças são. */
function mergeStaticGeometry(items){
  var allIndexed=true,totalVerts=0,totalIndex=0,i,it,geo;
  for(i=0;i<items.length;i++){
    geo=items[i].mesh.geometry;
    totalVerts+=geo.attributes.position.count;
    if(geo.index)totalIndex+=geo.index.count;else allIndexed=false;
  }
  var outVerts=allIndexed?totalVerts:0;
  if(!allIndexed){
    for(i=0;i<items.length;i++){
      geo=items[i].mesh.geometry;
      outVerts+=geo.index?geo.index.count:geo.attributes.position.count;
    }
  }
  var pos=new Float32Array(outVerts*3),nor=new Float32Array(outVerts*3),
    uv=new Float32Array(outVerts*2),col=new Float32Array(outVerts*3),
    emi=new Float32Array(outVerts*3),role=new Float32Array(outVerts);
  var idx=allIndexed?new Uint32Array(totalIndex):null;
  var vOff=0,iOff=0;
  var v=new THREE.Vector3(),n=new THREE.Vector3(),
    nm=new THREE.Matrix3();
  for(i=0;i<items.length;i++){
    it=items[i];geo=it.mesh.geometry;
    var pa=geo.attributes.position,na=geo.attributes.normal,
      ua=geo.attributes.uv;
    nm.getNormalMatrix(it.matrix);
    var count=pa.count;
    var writeVert=function(src,dst){
      v.fromBufferAttribute(pa,src).applyMatrix4(it.matrix);
      pos[dst*3]=v.x;pos[dst*3+1]=v.y;pos[dst*3+2]=v.z;
      if(na){n.fromBufferAttribute(na,src).applyMatrix3(nm).normalize();}
      else n.set(0,1,0);
      nor[dst*3]=n.x;nor[dst*3+1]=n.y;nor[dst*3+2]=n.z;
      var u=ua?ua.getX(src):0,w=ua?ua.getY(src):0;
      if(it.uvRect){
        u=it.uvRect[0]+u*(it.uvRect[2]-it.uvRect[0]);
        w=it.uvRect[1]+w*(it.uvRect[3]-it.uvRect[1]);
      }
      uv[dst*2]=u;uv[dst*2+1]=w;
      col[dst*3]=it.color.r;col[dst*3+1]=it.color.g;
      col[dst*3+2]=it.color.b;
      var e=it.emissive||[0,0,0];
      emi[dst*3]=e[0];emi[dst*3+1]=e[1];emi[dst*3+2]=e[2];
      role[dst]=it.liveRole||0;
    };
    if(allIndexed){
      for(var vi=0;vi<count;vi++)writeVert(vi,vOff+vi);
      var ia=geo.index;
      for(var ii=0;ii<ia.count;ii++)idx[iOff+ii]=vOff+ia.getX(ii);
      iOff+=ia.count;vOff+=count;
    }else if(geo.index){
      for(var ij=0;ij<geo.index.count;ij++)
        writeVert(geo.index.getX(ij),vOff+ij);
      vOff+=geo.index.count;
    }else{
      for(var vk=0;vk<count;vk++)writeVert(vk,vOff+vk);
      vOff+=count;
    }
  }
  var merged=new THREE.BufferGeometry();
  merged.setAttribute("position",new THREE.BufferAttribute(pos,3));
  merged.setAttribute("normal",new THREE.BufferAttribute(nor,3));
  merged.setAttribute("uv",new THREE.BufferAttribute(uv,2));
  merged.setAttribute("color",new THREE.BufferAttribute(col,3));
  merged.setAttribute("aVertexEmissive",
    new THREE.BufferAttribute(emi,3));
  merged.setAttribute("aLiveRole",
    new THREE.BufferAttribute(role,1));
  if(idx)merged.setIndex(new THREE.BufferAttribute(idx,1));
  merged.computeBoundingSphere();
  return merged;
}
function batchMergedMaterial(matKey,firstMat){
  if(matKey==="basicVC")
    return new THREE.MeshBasicMaterial({vertexColors:true});
  var m=firstMat.clone();
  m.color.setRGB(1,1,1);m.vertexColors=true;
  return patchVertexEmissiveMaterial(m);
}
/* atlas de letreiros de um mapa: células de 1056x288 (letreiro
   1024x256 + 16px de margem), UV remapeado por item */
function buildSignAtlas(items){
  var cellW=1056,cellH=288,cols=2,
    rows=Math.ceil(items.length/cols);
  var c=document.createElement("canvas");
  c.width=cellW*cols;c.height=cellH*rows;
  var g=c.getContext("2d");
  g.fillStyle="#040814";g.fillRect(0,0,c.width,c.height);
  items.forEach(function(it,i){
    var cx=(i%cols)*cellW+16,cy=Math.floor(i/cols)*cellH+16;
    g.drawImage(it.mesh.material.map.image,cx,cy,1024,256);
    /* flipY da textura: v=1 é o topo do canvas */
    it.uvRect=[cx/c.width,1-(cy+256)/c.height,
      (cx+1024)/c.width,1-cy/c.height];
  });
  var tex=new THREE.CanvasTexture(c);
  tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=2;
  /* placas na lista branca do bloom seletivo (v1.4.6) */
  return new THREE.MeshBasicMaterial({map:tex,
    color:new THREE.Color(0xffffff)
      .multiplyScalar(CONFIG.visual4.bloomBoost)});
}
/* funde as peças internas de um grupo que se move/muda de estado
   como um todo (barril, vidro, pickup): o grupo continua dono da
   visibilidade/posição, só as peças filhas viram menos malhas.
   Devolve quantas peças foram fundidas. */
function batchMergeGroup(group,keep){
  var local=new Map(),merged=0;
  group.children.slice().forEach(function(o){
    if(!o.isMesh||keep.indexOf(o)>=0)return;
    var matKey=batchMaterialKey(o.material);
    if(!matKey)return;
    var key=matKey;
    if(!local.has(key))local.set(key,[]);
    o.updateMatrix();
    local.get(key).push({mesh:o,matKey:matKey});
  });
  local.forEach(function(items){
    if(items.length<2)return;
    var mergeItems=items.map(function(it){
      return{mesh:it.mesh,matrix:it.mesh.matrix,
        color:it.mesh.material.color,
        emissive:batchEmissiveOf(it.mesh.material)};
    });
    var mergedMat=batchMergedMaterial(items[0].matKey,
      items[0].mesh.material);
    if(mergedMat.isMeshStandardMaterial){
      var rough=0,metal=0,env=0;
      items.forEach(function(it){
        rough+=it.mesh.material.roughness||0;
        metal+=it.mesh.material.metalness||0;
        env+=it.mesh.material.envMapIntensity||0;});
      mergedMat.roughness=rough/items.length;
      mergedMat.metalness=metal/items.length;
      mergedMat.envMapIntensity=env/items.length;
    }
    var batch=new THREE.Mesh(mergeStaticGeometry(mergeItems),
      mergedMat);
    batch.castShadow=items.some(function(it){
      return it.mesh.castShadow;});
    batch.receiveShadow=items.some(function(it){
      return it.mesh.receiveShadow;});
    batch.matrixAutoUpdate=false;
    group.add(batch);
    items.forEach(function(it){group.remove(it.mesh);});
    merged+=items.length;
  });
  return merged;
}

/* ----- 06.3 · Batching dinâmico (v1.3.0, item 47) -----
   Inimigos e viewmodel nasciam com 50–120 malhas cada: com a
   onda cheia (11 vivos) o passe INIM/FX passava de 380 draws e
   a arma de 90. A fusão aqui é por ESCOPO animado: cada grupo
   que se move sozinho (cabeça, perna, braço, detalhe LOD,
   barra, carregador, pump...) funde as próprias peças, então
   animação, LOD e pose não mudam. Dentro do escopo:
   - material "vivo" (flash/elite/camuflagem do inimigo, skin/
     rara/pulso da arma, cor da barra) funde só com ele mesmo e
     o batch USA o material original: recolor, opacidade e
     emissivo continuam valendo na hora;
   - v1.4.9 (fatia 3): no inimigo, corpo/carapaça/acento/olho/
     manto e o estático opaco do escopo fundem num batch só —
     papel por vértice (aLiveRole), emissivo estático por
     vértice e cor/flash/alfa vivos por instância no sync;
   - v1.4.9: na arma, materiais vivos do mesmo papel de skin
     (corpo/escuro/metal/acento, separados por mapa) fundem
     num batch por escopo, com a cor original como razão por
     vértice sobre a referência do papel;
   - material estático funde pela mesma chave do batch do mapa
     (batchMaterialKey) com vertex color — mesmos parâmetros
     físicos, mesmo pixel;
   - peça de hitbox (tagHit) vira proxy invisível na layer de
     tiro, igual ao cenário fundido: raycast e headshot exatos;
   - olho/luz que pulsa de escala, núcleo, anel, halo, ferrão,
     sprite e linha ficam fora (são poucos e animam sozinhos).
   Sombra: o batch projeta se as peças projetavam (chave inclui
   cast/receive), então a silhueta da sombra não muda. */
var dynamicBatchStats={merged:0,batches:0,enemies:0,weapons:0,
  other:0,enemyScopeBatches:0,weaponRoleBatches:0};
/* razão de cor por vértice do papel de skin (v1.4.9): a cor
   original dividida pela referência do papel, componente a
   componente. No padrão (material = referência) o pixel é o
   original; na skin, a variação relativa entre peças do
   mesmo papel sobrevive ao recolor. Puro pro autoteste. */
function weaponRoleVertexColor(color,ref){
  function ratio(c,r){return r>0.001?c/r:c;}
  return[ratio(color.r,ref.r),ratio(color.g,ref.g),
    ratio(color.b,ref.b)];
}
function mergeDynamicGroup(root,opts){
  opts=opts||{};
  var collect=opts.collect||null;
  var liveMats=opts.liveMats||new Set();
  var keepMeshes=opts.keepMeshes||new Set();
  var keepGroups=opts.keepGroups||new Set();
  var enemyRoles=opts.enemyRoles||null;
  var liveRoleGroups=opts.liveRoleGroups||null;
  /* v1.4.7: inimigo funde até peça única do escopo — peça
     solta não vira descritor e escapava do instancing entre
     entidades (era o resto dos ~26 draws por inimigo) */
  var mergeSingles=!!opts.mergeSingles;
  var mergedTotal=0;
  function processScope(scope,depth){
    depth=depth||0;
    var items=[];
    (function collect(node,parentMatrix,isScope){
      node.updateMatrix();
      var matrix=isScope?new THREE.Matrix4()
        :new THREE.Matrix4().multiplyMatrices(parentMatrix,
          node.matrix);
      if(!isScope&&node.isMesh&&!keepMeshes.has(node)&&
         node.material&&!Array.isArray(node.material)){
        var mat=node.material,matKey=null,live=false,
          enemyRole=0,weaponRole=null;
        var plainStd=mat.isMeshStandardMaterial&&
          !mat.isMeshPhysicalMaterial&&!mat.map&&
          !mat.emissiveMap&&!mat.flatShading&&
          mat.side===THREE.FrontSide;
        var plainBasic=mat.isMeshBasicMaterial&&!mat.map&&
          mat.side===THREE.FrontSide;
        if(enemyRoles&&enemyRoles.has(mat)&&
            (plainStd||plainBasic)){
          /* papel vivo do inimigo entra no batch do escopo;
             transparente só aqui (camuflagem do fantasma) */
          live=true;enemyRole=enemyRoles.get(mat);
          matKey="enemyScope";
        }else if(enemyRoles&&
            ((plainStd&&!mat.transparent&&mat.opacity>=1)||
             (plainBasic&&!mat.transparent&&mat.opacity>=1))){
          /* estático opaco do escopo funde junto: difuso por
             vértice, básico vira emissivo por vértice */
          matKey="enemyScope";
        }else if(liveRoleGroups&&liveRoleGroups.has(mat)){
          /* papel de skin da arma; mapa continua separando
             pra textura de painel/ruído não vazar pra peça
             lisa do mesmo papel */
          live=true;weaponRole=liveRoleGroups.get(mat);
          matKey="liveRole|"+weaponRole+"|"+
            (mat.map?mat.map.uuid:"-");
        }
        else if(liveMats.has(mat)){live=true;matKey="live|"+mat.uuid;}
        else if(mat.isMeshStandardMaterial&&
            !mat.isMeshPhysicalMaterial&&!mat.transparent&&
            mat.opacity>=1){
          /* estático opaco: rugosidade/metal viram média do
             batch (peças escuras/metálicas do mesmo escopo);
             mapa/lado continuam separando, emissivo viaja
             por vértice (v1.4.9) */
          matKey=["dynStd",mat.map?mat.map.uuid:"-",
            mat.emissiveMap&&mat.emissive
              ?mat.emissive.getHexString():"-",
            mat.emissiveMap?mat.emissiveIntensity:0,
            mat.emissiveMap?mat.emissiveMap.uuid:"-",
            mat.flatShading?1:0,mat.side].join("|");
        }
        else matKey=batchMaterialKey(mat);
        if(matKey)items.push({mesh:node,matrix:matrix,mat:mat,
          matKey:matKey,live:live,enemyRole:enemyRole,
          weaponRole:weaponRole});
      }
      var kids=node.children.slice();
      for(var i=0;i<kids.length;i++){
        var kid=kids[i];
        if(kid.isGroup&&keepGroups.has(kid)){
          processScope(kid,depth+1);
        }else if(kid.isMesh||kid.isGroup||kid.isObject3D){
          collect(kid,matrix,false);
        }
      }
    })(scope,null,true);
    var groups=new Map();
    items.forEach(function(it){
      /* cast/receive/renderOrder não separam: o batch herda o
         maior (silhueta de sombra preservada, LED passa a
         receber sombra junto do corpo — imperceptível) */
      if(!groups.has(it.matKey))groups.set(it.matKey,[]);
      groups.get(it.matKey).push(it);
    });
    groups.forEach(function(list){
      if(list.length<2&&!mergeSingles)return;
      var first=list[0];
      var isEnemyScope=first.matKey==="enemyScope";
      var isWeaponRole=!!first.weaponRole;
      var refColor=first.mat.color||BATCH_WHITE;
      var mergeItems=list.map(function(it){
        var color,emissive=[0,0,0];
        if(isEnemyScope){
          if(it.enemyRole)color=BATCH_WHITE;
          else if(it.mat.isMeshBasicMaterial){
            /* básico estático: difuso preto, cor no emissivo
               do vértice — mesmo pixel sem luz, um draw só */
            color=BATCH_BLACK;
            emissive=[it.mat.color.r,it.mat.color.g,
              it.mat.color.b];
          }else{
            color=it.mat.color||BATCH_WHITE;
            emissive=batchEmissiveOf(it.mat);
          }
        }else if(isWeaponRole){
          var ratio=weaponRoleVertexColor(
            it.mat.color||BATCH_WHITE,refColor);
          color={r:ratio[0],g:ratio[1],b:ratio[2]};
          emissive=batchEmissiveOf(it.mat);
        }else if(it.live)color=BATCH_WHITE;
        else{
          color=it.mesh.material.color||BATCH_WHITE;
          emissive=batchEmissiveOf(it.mat);
        }
        return{mesh:it.mesh,matrix:it.matrix,color:color,
          emissive:emissive,liveRole:it.enemyRole||0};
      });
      var material;
      if(isEnemyScope){
        material=enemyScopeMaterial(list);
      }else if(isWeaponRole){
        material=first.mat.clone();
        material.vertexColors=true;
        patchVertexEmissiveMaterial(material);
      }else material=first.live?first.mat
        :batchMergedMaterial(first.matKey,first.mat);
      var roughAvg=null,metalAvg=null;
      if(material.isMeshStandardMaterial&&
          (!first.live||isEnemyScope||isWeaponRole)){
        var rough=0,metal=0,stdCount=0;
        list.forEach(function(it){
          if(!it.mat.isMeshStandardMaterial)return;
          rough+=it.mat.roughness||0;
          metal+=it.mat.metalness||0;stdCount++;});
        if(stdCount){
          roughAvg=rough/stdCount;metalAvg=metal/stdCount;
          material.roughness=roughAvg;
          material.metalness=metalAvg;
        }
      }
      var batch=new THREE.Mesh(
        mergeStaticGeometry(mergeItems),material);
      /* sombra só dos escopos principais (tronco/cabeça/
         quadril/ombro): antebraço/canela/detalhe não projetam
         — a silhueta no chão continua a do corpo */
      batch.castShadow=depth<=1&&list.some(function(it){
        return it.mesh.castShadow;});
      batch.receiveShadow=list.some(function(it){
        return it.mesh.receiveShadow;});
      batch.renderOrder=Math.max.apply(null,list.map(function(it){
        return it.mesh.renderOrder||0;}));
      batch.matrixAutoUpdate=false;
      scope.add(batch);
      if(isEnemyScope)dynamicBatchStats.enemyScopeBatches++;
      if(isWeaponRole)dynamicBatchStats.weaponRoleBatches++;
      if(collect)collect.push({mesh:batch,scope:scope,
        live:first.live,matKey:first.matKey,mat:first.mat,
        enemyScope:isEnemyScope,weaponRole:first.weaponRole,
        rough:roughAvg,metal:metalAvg});
      list.forEach(function(it){
        if(it.mesh.userData&&it.mesh.userData.enemyRef){
          /* hitbox exata como proxy invisível de tiro */
          it.mesh.layers.set(CONFIG.batch.proxyLayer);
          it.mesh.castShadow=false;it.mesh.receiveShadow=false;
        }else if(it.mesh.parent){
          it.mesh.parent.remove(it.mesh);
        }
      });
      mergedTotal+=list.length;
      dynamicBatchStats.merged+=list.length;
      dynamicBatchStats.batches++;
    });
  }
  processScope(root);
  return mergedTotal;
}

/* Instancing dinâmico entre inimigos (v1.3.0, item 47): os
   batches de inimigos do mesmo tipo viram um InstancedMesh
   por batch (geometria/material do primeiro da espécie; os
   demais descartam a cópia). Por frame, a matriz da instância
   é a matriz mundial do escopo animado daquela entidade —
   perna/braço/cabeça continuam animando igual. Barra de vida
   também instancia (4 draws no total): cor e escala vão por
   instância, lidas dos refs que o jogo já mantém
   (barFg/barFrame/barGhost).
   v1.4.7 (meta de draws): os batches "vivos" (flash/elite/
   camuflagem/dano) entraram no mesmo instancing. A cor vai
   por instanceColor, o emissivo do flash e a opacidade da
   camuflagem vão em atributos instanciados (aEmissive/
   aAlpha) lidos do material individual de cada entidade —
   o jogo continua escrevendo em e.mats como sempre, e o
   sync traduz pra instância. O material compartilhado do
   conjunto é um clone neutro (branco, sem emissivo, opaco)
   com patch de shader mínimo; transparent/depthWrite vêm
   do material original (fantasma continua translúcido).
   Peça única de escopo também funde (mergeSingles) pra
   virar descritor em vez de draw solto por entidade. */
/* valores por instância de um material vivo:
   [r,g,b, emissivoR,emissivoG,emissivoB, alfa] — material
   básico (acento/olho) não tem emissivo, opacidade ausente
   vale 1. Puro de propósito: o autoteste confere sem GPU. */
function enemyLiveInstanceValues(mat){
  var c=(mat&&mat.color)||{r:1,g:1,b:1};
  var em=mat&&mat.emissive?mat.emissive:null;
  var ei=em?(mat.emissiveIntensity||0):0;
  return[c.r,c.g,c.b,
    em?em.r*ei:0,em?em.g*ei:0,em?em.b*ei:0,
    mat&&typeof mat.opacity==="number"?mat.opacity:1];
}
function enemyLiveSharedMaterial(srcMat){
  var m=srcMat.clone();
  m.color.setRGB(1,1,1);
  if(m.emissive)m.emissive.setRGB(0,0,0);
  if(typeof m.emissiveIntensity==="number")
    m.emissiveIntensity=1;
  m.opacity=1;m.vertexColors=false;
  m.onBeforeCompile=function(shader){
    shader.vertexShader=
      "attribute vec3 aEmissive;\n"+
      "attribute float aAlpha;\n"+
      "varying vec3 vBhEmissive;\n"+
      "varying float vBhAlpha;\n"+
      shader.vertexShader.replace("#include <begin_vertex>",
        "#include <begin_vertex>\n"+
        "vBhEmissive=aEmissive;\nvBhAlpha=aAlpha;");
    shader.fragmentShader=
      "varying vec3 vBhEmissive;\n"+
      "varying float vBhAlpha;\n"+
      shader.fragmentShader
        .replace("#include <color_fragment>",
          "#include <color_fragment>\n"+
          "diffuseColor.a*=vBhAlpha;")
        .replace("#include <emissivemap_fragment>",
          "#include <emissivemap_fragment>\n"+
          "totalEmissiveRadiance+=vBhEmissive;");
  };
  m.customProgramCacheKey=function(){
    return "bh-live-instance";};
  return m;
}
/* Batch de escopo do inimigo (v1.4.9, fatia 3): um draw por
   escopo animado em vez de um por material. O vértice carrega
   o papel (0 estático, 1 corpo, 2 carapaça, 3 acento, 4 olho,
   5 manto) e o emissivo estático; a instância carrega cor+
   alfa de cada papel vivo e o emissivo do flash (corpo e
   carapaça piscam juntos, como sempre). Acento/olho eram
   MeshBasicMaterial: viram difuso preto + emissivo da cor
   viva, mesmo pixel sem luz. Estático mantém alfa 1 mesmo
   no fantasma — só papel vivo camufla, como antes. */
function enemyScopeInstanceValues(mats){
  mats=mats||{};
  function rgba(mat){
    var v=enemyLiveInstanceValues(mat);
    return[v[0],v[1],v[2],v[6]];
  }
  var flash=enemyLiveInstanceValues(mats.body);
  return{body:rgba(mats.body),shell:rgba(mats.shell),
    accent:rgba(mats.accent),eye:rgba(mats.eye),
    cloak:rgba(mats.cloakDark),
    flash:[flash[3],flash[4],flash[5]]};
}
function enemyScopeMaterial(list){
  var transparent=list.some(function(it){
    return it.enemyRole&&it.mat.transparent;});
  var m=new THREE.MeshStandardMaterial({
    color:0xffffff,vertexColors:true,
    roughness:0.5,metalness:0.3,
    transparent:transparent,opacity:1});
  m.envMapIntensity=0.55;
  m.onBeforeCompile=function(shader){
    shader.vertexShader=
      "attribute vec3 aVertexEmissive;\n"+
      "attribute float aLiveRole;\n"+
      "attribute vec4 aBody;\n"+
      "attribute vec4 aShell;\n"+
      "attribute vec4 aAccent;\n"+
      "attribute vec4 aEye;\n"+
      "attribute vec4 aCloak;\n"+
      "attribute vec3 aFlash;\n"+
      "varying vec3 vBhVertexEmissive;\n"+
      "varying float vBhLiveRole;\n"+
      "varying vec4 vBhBody;\n"+
      "varying vec4 vBhShell;\n"+
      "varying vec4 vBhAccent;\n"+
      "varying vec4 vBhEye;\n"+
      "varying vec4 vBhCloak;\n"+
      "varying vec3 vBhFlash;\n"+
      shader.vertexShader.replace("#include <begin_vertex>",
        "#include <begin_vertex>\n"+
        "vBhVertexEmissive=aVertexEmissive;\n"+
        "vBhLiveRole=aLiveRole;\n"+
        "vBhBody=aBody;vBhShell=aShell;\n"+
        "vBhAccent=aAccent;vBhEye=aEye;\n"+
        "vBhCloak=aCloak;vBhFlash=aFlash;");
    shader.fragmentShader=
      "varying vec3 vBhVertexEmissive;\n"+
      "varying float vBhLiveRole;\n"+
      "varying vec4 vBhBody;\n"+
      "varying vec4 vBhShell;\n"+
      "varying vec4 vBhAccent;\n"+
      "varying vec4 vBhEye;\n"+
      "varying vec4 vBhCloak;\n"+
      "varying vec3 vBhFlash;\n"+
      shader.fragmentShader
        .replace("#include <color_fragment>",
          "#include <color_fragment>\n"+
          "vec3 bhEmissive=vBhVertexEmissive;\n"+
          "if(vBhLiveRole>0.5&&vBhLiveRole<1.5){"+
          "diffuseColor.rgb=vBhBody.rgb;"+
          "diffuseColor.a*=vBhBody.a;bhEmissive=vBhFlash;}\n"+
          "else if(vBhLiveRole>1.5&&vBhLiveRole<2.5){"+
          "diffuseColor.rgb=vBhShell.rgb;"+
          "diffuseColor.a*=vBhShell.a;bhEmissive=vBhFlash;}\n"+
          "else if(vBhLiveRole>2.5&&vBhLiveRole<3.5){"+
          "diffuseColor.rgb=vec3(0.0);"+
          "diffuseColor.a*=vBhAccent.a;"+
          "bhEmissive=vBhAccent.rgb;}\n"+
          "else if(vBhLiveRole>3.5&&vBhLiveRole<4.5){"+
          "diffuseColor.rgb=vec3(0.0);"+
          "diffuseColor.a*=vBhEye.a;bhEmissive=vBhEye.rgb;}\n"+
          "else if(vBhLiveRole>4.5){"+
          "diffuseColor.rgb=vBhCloak.rgb;"+
          "diffuseColor.a*=vBhCloak.a;bhEmissive=vec3(0.0);}")
        .replace("#include <emissivemap_fragment>",
          "#include <emissivemap_fragment>\n"+
          "totalEmissiveRadiance=bhEmissive;");
  };
  m.customProgramCacheKey=function(){
    return "bh-enemy-scope";};
  return m;
}
var enemyInstanceSets=new Map();
var allEnemyEntities=[];
const ENEMY_INSTANCE_CAP=32;
function registerEnemyInstances(e,descriptors){
  var idx=0;
  descriptors.forEach(function(d){
    if(d.scope===e.barGroup)return;
    var key=e.type+"|"+(idx++);
    var set=enemyInstanceSets.get(key);
    if(!set){
      var material=d.enemyScope?d.mesh.material
        :d.live?enemyLiveSharedMaterial(d.mat)
        :d.mesh.material;
      var inst=new THREE.InstancedMesh(d.mesh.geometry,
        material,ENEMY_INSTANCE_CAP);
      inst.castShadow=d.mesh.castShadow;
      inst.receiveShadow=d.mesh.receiveShadow;
      inst.renderOrder=d.mesh.renderOrder||0;
      inst.frustumCulled=false;
      inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      inst.count=0;inst.visible=false;
      if(d.enemyScope){
        /* cor+alfa por papel e flash do corpo, por instância */
        ["aBody","aShell","aAccent","aEye","aCloak"]
          .forEach(function(name){
            var attr=new THREE.InstancedBufferAttribute(
              new Float32Array(ENEMY_INSTANCE_CAP*4),4);
            attr.setUsage(THREE.DynamicDrawUsage);
            d.mesh.geometry.setAttribute(name,attr);
          });
        var flashAttr=new THREE.InstancedBufferAttribute(
          new Float32Array(ENEMY_INSTANCE_CAP*3),3);
        flashAttr.setUsage(THREE.DynamicDrawUsage);
        d.mesh.geometry.setAttribute("aFlash",flashAttr);
      }else if(d.live){
        /* buffers por instância nascem com o conjunto pra
           USE_INSTANCING_COLOR existir desde o 1º render */
        inst.instanceColor=new THREE.InstancedBufferAttribute(
          new Float32Array(ENEMY_INSTANCE_CAP*3),3);
        inst.instanceColor.setUsage(THREE.DynamicDrawUsage);
        var emAttr=new THREE.InstancedBufferAttribute(
          new Float32Array(ENEMY_INSTANCE_CAP*3),3);
        emAttr.setUsage(THREE.DynamicDrawUsage);
        d.mesh.geometry.setAttribute("aEmissive",emAttr);
        var alAttr=new THREE.InstancedBufferAttribute(
          new Float32Array(ENEMY_INSTANCE_CAP).fill(1),1);
        alAttr.setUsage(THREE.DynamicDrawUsage);
        d.mesh.geometry.setAttribute("aAlpha",alAttr);
      }
      scene.add(inst);
      set={mesh:inst,entries:[],live:!!d.live,
        enemyScope:!!d.enemyScope};
      enemyInstanceSets.set(key,set);
      dynamicBatchStats.instancedSets=
        (dynamicBatchStats.instancedSets||0)+1;
      if(d.live)dynamicBatchStats.liveInstancedSets=
        (dynamicBatchStats.liveInstancedSets||0)+1;
      if(d.enemyScope)dynamicBatchStats.enemyScopeSets=
        (dynamicBatchStats.enemyScopeSets||0)+1;
    }
    if(d.scope&&d.mesh.parent===d.scope)d.scope.remove(d.mesh);
    set.entries.push({entity:e,scope:d.scope,
      mat:d.live?d.mat:null});
  });
}
/* Peças "keep" (olho que pulsa, LED, núcleo, anel, halo,
   ferrão, faísca do pavio) animam pela própria matriz, então
   instanciam pela matriz mundial da malha — que fica no grupo
   como proxy invisível (layer de tiro), preservando LOD,
   detalhe e animação. Material vivo segue o mesmo caminho
   cor/emissivo/alfa por instância dos batches. */
function registerEnemyKeepInstances(e,keepList,liveMats){
  var seen=new Set(),idx=0;
  keepList.forEach(function(mesh){
    if(!mesh||seen.has(mesh))return;
    seen.add(mesh);
    var key=e.type+"|keep|"+(idx++);
    var live=liveMats.has(mesh.material);
    var set=enemyInstanceSets.get(key);
    if(!set){
      /* geometria viva é clonada: a original pode vir do
         cache compartilhado e não pode ganhar atributo
         instanciado de um conjunto só */
      var geo=live?mesh.geometry.clone():mesh.geometry;
      var material=live
        ?enemyLiveSharedMaterial(mesh.material)
        :mesh.material;
      var inst=new THREE.InstancedMesh(geo,material,
        ENEMY_INSTANCE_CAP);
      inst.castShadow=mesh.castShadow;
      inst.receiveShadow=mesh.receiveShadow;
      inst.renderOrder=mesh.renderOrder||0;
      inst.frustumCulled=false;
      inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      inst.count=0;inst.visible=false;
      if(live){
        inst.instanceColor=new THREE.InstancedBufferAttribute(
          new Float32Array(ENEMY_INSTANCE_CAP*3),3);
        inst.instanceColor.setUsage(THREE.DynamicDrawUsage);
        var emAttr=new THREE.InstancedBufferAttribute(
          new Float32Array(ENEMY_INSTANCE_CAP*3),3);
        emAttr.setUsage(THREE.DynamicDrawUsage);
        geo.setAttribute("aEmissive",emAttr);
        var alAttr=new THREE.InstancedBufferAttribute(
          new Float32Array(ENEMY_INSTANCE_CAP).fill(1),1);
        alAttr.setUsage(THREE.DynamicDrawUsage);
        geo.setAttribute("aAlpha",alAttr);
      }
      scene.add(inst);
      set={mesh:inst,entries:[],live:live};
      enemyInstanceSets.set(key,set);
      dynamicBatchStats.instancedSets=
        (dynamicBatchStats.instancedSets||0)+1;
      if(live)dynamicBatchStats.liveInstancedSets=
        (dynamicBatchStats.liveInstancedSets||0)+1;
    }
    mesh.layers.set(CONFIG.batch.proxyLayer);
    set.entries.push({entity:e,scope:null,mesh:mesh,
      mat:live?mesh.material:null});
  });
}
function enemyEntryVisible(en){
  if(!en.entity.group.visible)return false;
  if(!en.mesh)return true;
  for(var o=en.mesh;o;o=o.parent)
    if(o.visible===false)return false;
  return true;
}
var barInstanceMeshes=null;
function ensureBarInstances(){
  if(barInstanceMeshes)return barInstanceMeshes;
  function plane(w,h,x,y,z,color){
    var geo=new THREE.PlaneGeometry(w,h);
    return{mesh:{geometry:geo},
      matrix:new THREE.Matrix4().makeTranslation(x,y,z),
      color:new THREE.Color(color)};
  }
  var bgTicksGeo=mergeStaticGeometry([
    plane(1.19,0.17,0,0,0,0x0a0f1e),
    plane(0.018,0.12,-0.275,0,0.024,0x0a0f1e),
    plane(0.018,0.12,0,0,0.024,0x0a0f1e),
    plane(0.018,0.12,0.275,0,0.024,0x0a0f1e)]);
  var ghostGeo=new THREE.PlaneGeometry(1.1,0.1);
  ghostGeo.translate(0.55,0,0);
  var fgGeo=new THREE.PlaneGeometry(1.1,0.1);
  fgGeo.translate(0.55,0,0);
  function makeInst(geo,mat,order){
    var inst=new THREE.InstancedMesh(geo,mat,ENEMY_INSTANCE_CAP);
    inst.renderOrder=order;inst.frustumCulled=false;
    inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    inst.count=0;inst.visible=false;scene.add(inst);
    return inst;
  }
  barInstanceMeshes={
    frame:makeInst(new THREE.PlaneGeometry(1.27,0.23),
      new THREE.MeshBasicMaterial({color:0xffffff,
        transparent:true,opacity:0.4,depthWrite:false}),8),
    bg:makeInst(bgTicksGeo,
      new THREE.MeshBasicMaterial({vertexColors:true,
        transparent:true,opacity:0.82,depthWrite:false}),8),
    ghost:makeInst(ghostGeo,
      new THREE.MeshBasicMaterial({color:0xffffff,
        transparent:true,opacity:0.55,depthWrite:false}),9),
    fg:makeInst(fgGeo,
      new THREE.MeshBasicMaterial({color:0xffffff,
        depthWrite:false}),10)
  };
  return barInstanceMeshes;
}
var instanceMatrixScratch=new THREE.Matrix4();
var instanceLocalScratch=new THREE.Matrix4();
function syncEnemyInstances(){
  enemyInstanceSets.forEach(function(set){
    var n=0;
    var emAttr=set.live&&!set.enemyScope
      ?set.mesh.geometry.getAttribute("aEmissive"):null;
    var alAttr=set.live&&!set.enemyScope
      ?set.mesh.geometry.getAttribute("aAlpha"):null;
    var scopeAttrs=set.enemyScope?{
      body:set.mesh.geometry.getAttribute("aBody"),
      shell:set.mesh.geometry.getAttribute("aShell"),
      accent:set.mesh.geometry.getAttribute("aAccent"),
      eye:set.mesh.geometry.getAttribute("aEye"),
      cloak:set.mesh.geometry.getAttribute("aCloak"),
      flash:set.mesh.geometry.getAttribute("aFlash")}:null;
    for(var i=0;i<set.entries.length&&n<ENEMY_INSTANCE_CAP;i++){
      var en=set.entries[i];
      if(!enemyEntryVisible(en))continue;
      var src=en.mesh||en.scope;
      src.updateWorldMatrix(true,false);
      set.mesh.setMatrixAt(n,src.matrixWorld);
      if(set.enemyScope){
        /* papel vivo por instância, lido dos materiais que
           o jogo já atualiza (flash, elite, dano, fase,
           camuflagem, morte) — e.mats continua a verdade */
        var sv=enemyScopeInstanceValues(en.entity.mats);
        scopeAttrs.body.setXYZW(n,sv.body[0],sv.body[1],
          sv.body[2],sv.body[3]);
        scopeAttrs.shell.setXYZW(n,sv.shell[0],sv.shell[1],
          sv.shell[2],sv.shell[3]);
        scopeAttrs.accent.setXYZW(n,sv.accent[0],
          sv.accent[1],sv.accent[2],sv.accent[3]);
        scopeAttrs.eye.setXYZW(n,sv.eye[0],sv.eye[1],
          sv.eye[2],sv.eye[3]);
        scopeAttrs.cloak.setXYZW(n,sv.cloak[0],sv.cloak[1],
          sv.cloak[2],sv.cloak[3]);
        scopeAttrs.flash.setXYZ(n,sv.flash[0],sv.flash[1],
          sv.flash[2]);
      }else if(set.live){
        /* cor/emissivo/alfa da entidade, lidos do material
           individual que o jogo já atualiza (flash, elite,
           dano, camuflagem, morte) */
        var v=enemyLiveInstanceValues(en.mat);
        set.mesh.instanceColor.setXYZ(n,v[0],v[1],v[2]);
        if(emAttr)emAttr.setXYZ(n,v[3],v[4],v[5]);
        if(alAttr)alAttr.setX(n,v[6]);
      }
      n++;
    }
    set.mesh.count=n;
    set.mesh.visible=n>0;
    if(n>0){
      set.mesh.instanceMatrix.needsUpdate=true;
      if(set.enemyScope){
        scopeAttrs.body.needsUpdate=true;
        scopeAttrs.shell.needsUpdate=true;
        scopeAttrs.accent.needsUpdate=true;
        scopeAttrs.eye.needsUpdate=true;
        scopeAttrs.cloak.needsUpdate=true;
        scopeAttrs.flash.needsUpdate=true;
      }else if(set.live){
        set.mesh.instanceColor.needsUpdate=true;
        if(emAttr)emAttr.needsUpdate=true;
        if(alAttr)alAttr.needsUpdate=true;
      }
    }
  });
  var bars=ensureBarInstances();
  var bn=0;
  for(var i=0;i<allEnemyEntities.length&&
      bn<ENEMY_INSTANCE_CAP;i++){
    var e=allEnemyEntities[i];
    if(!e.group.visible||!e.barGroup.visible)continue;
    e.barGroup.updateWorldMatrix(true,false);
    var bw=e.barGroup.matrixWorld;
    instanceLocalScratch.makeTranslation(0,0,-0.012);
    instanceMatrixScratch.multiplyMatrices(bw,
      instanceLocalScratch);
    bars.frame.setMatrixAt(bn,instanceMatrixScratch);
    bars.frame.setColorAt(bn,e.barFrame.material.color);
    bars.bg.setMatrixAt(bn,bw);
    instanceLocalScratch.makeScale(
      Math.max(0.001,e.barGhost.scale.x),1,1);
    instanceLocalScratch.setPosition(-0.55,0,0.008);
    instanceMatrixScratch.multiplyMatrices(bw,
      instanceLocalScratch);
    bars.ghost.setMatrixAt(bn,instanceMatrixScratch);
    instanceLocalScratch.makeScale(
      Math.max(0.001,e.barFg.scale.x),1,1);
    instanceLocalScratch.setPosition(-0.55,0,0.016);
    instanceMatrixScratch.multiplyMatrices(bw,
      instanceLocalScratch);
    bars.fg.setMatrixAt(bn,instanceMatrixScratch);
    bars.fg.setColorAt(bn,e.barFg.material.color);
    bn++;
  }
  [bars.frame,bars.bg,bars.ghost,bars.fg].forEach(function(inst){
    inst.count=bn;inst.visible=bn>0;
    if(bn>0){
      inst.instanceMatrix.needsUpdate=true;
      if(inst.instanceColor)inst.instanceColor.needsUpdate=true;
    }
  });
}
var blinkColorScratch=new THREE.Color();
var BATCH_WHITE=new THREE.Color(1,1,1);
var BATCH_BLACK=new THREE.Color(0,0,0);
function batchStaticScene(){
  scene.updateMatrixWorld(true);
  var streetSet=new Set(streetObjects),roofSet=new Set(roofObjects),
    labSet=new Set(labObjects);
  var cameraSet=new Set([camera]);
  var shootSet=new Set(shootTargets);
  var dynamicSet=new Set();
  if(holoCore)dynamicSet.add(holoCore);
  coreRings.forEach(function(o){dynamicSet.add(o);});
  portals.forEach(function(p){
    dynamicSet.add(p.ring);dynamicSet.add(p.disc);});
  elevators.forEach(function(el){
    dynamicSet.add(el.doorL);dynamicSet.add(el.doorR);});
  if(dust)dynamicSet.add(dust);
  if(rain)dynamicSet.add(rain);
  fogSprites.forEach(function(o){dynamicSet.add(o);});
  visual3DynamicObjects.forEach(function(o){dynamicSet.add(o);});
  visual4DynamicObjects.forEach(function(o){dynamicSet.add(o);});
  var interactableSet=new Set();
  barrels.forEach(function(b){interactableSet.add(b.group);});
  glassPanes.forEach(function(gp){interactableSet.add(gp.group);});
  var blinkByMat=new Map();
  blinkMats.forEach(function(b){if(!b.shared)blinkByMat.set(b.mat,b);});
  function mapOfObject(o){
    for(var a=o;a;a=a.parent){
      if(streetSet.has(a))return 1;
      if(roofSet.has(a))return 2;
      if(labSet.has(a))return 3;
    }
    return 0;
  }
  function hasAncestor(o,set){
    for(var a=o;a;a=a.parent)if(set.has(a))return true;
    return false;
  }
  /* contagem antes: malhas estáticas desenháveis por mapa */
  scene.traverse(function(o){
    if(!o.isMesh||hasAncestor(o,cameraSet))return;
    batchStats.perMap[mapOfObject(o)].before++;
  });
  var groups=new Map(),blinkGroups=new Map();
  scene.traverse(function(o){
    if(!o.isMesh)return;
    if(hasAncestor(o,cameraSet))return;
    if(hasAncestor(o,dynamicSet))return;
    if(hasAncestor(o,interactableSet))return;
    if(signFlicker&&o.material===signFlicker)return;
    var map=mapOfObject(o);
    var blink=blinkByMat.get(o.material);
    if(blink){
      var bk=map+"|"+batchGeometrySignature(o.geometry);
      if(!blinkGroups.has(bk))blinkGroups.set(bk,[]);
      blinkGroups.get(bk).push({mesh:o,map:map,blink:blink});
      return;
    }
    var matKey=batchMaterialKey(o.material);
    if(!matKey)return;
    /* v1.4.7: cast/receive não separam grupo (batch projeta/
       recebe se alguma peça projetava/recebia, como no batch
       dinâmico): pares cast/não-cast do mesmo material viram
       um draw de cena e um de sombra; peça miúda que não
       projetava passa a projetar junto — sombra um pouco mais
       cheia, draw a menos nos dois passes */
    var key=map+"|"+matKey;
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push({mesh:o,map:map,matKey:matKey});
  });
  function retireMesh(mesh,map){
    if(shootSet.has(mesh)){
      /* proxy invisível: continua alvo de tiro na layer 1 */
      mesh.layers.set(CONFIG.batch.proxyLayer);
      mesh.castShadow=false;mesh.receiveShadow=false;
      batchStats.proxies++;batchStats.perMap[map].proxies++;
    }else if(mesh.parent)mesh.parent.remove(mesh);
  }
  groups.forEach(function(items){
    if(items.length<2)return; /* peça única fica como está */
    var map=items[0].map,matKey=items[0].matKey;
    var mergeItems=items.map(function(it){
      return{mesh:it.mesh,matrix:it.mesh.matrixWorld,
        color:it.mesh.material.color||BATCH_WHITE,
        emissive:batchEmissiveOf(it.mesh.material)};
    });
    var material=matKey==="sign"?buildSignAtlas(mergeItems)
      :batchMergedMaterial(matKey,items[0].mesh.material);
    if(material.isMeshStandardMaterial){
      /* média de rugosidade/metal/env do grupo (v1.4.7):
         a chave não separa mais por esses parâmetros */
      var rough=0,metal=0,env=0;
      items.forEach(function(it){
        rough+=it.mesh.material.roughness||0;
        metal+=it.mesh.material.metalness||0;
        env+=it.mesh.material.envMapIntensity||0;});
      material.roughness=rough/items.length;
      material.metalness=metal/items.length;
      material.envMapIntensity=env/items.length;
    }
    var batch=new THREE.Mesh(mergeStaticGeometry(mergeItems),material);
    batch.castShadow=items.some(function(it){
      return it.mesh.castShadow;});
    batch.receiveShadow=items.some(function(it){
      return it.mesh.receiveShadow;});
    batch.matrixAutoUpdate=false;
    batch.userData.batchMap=map;
    scene.add(batch);
    if(map===0)datacenterObjects.push(batch);
    else if(map===1)streetObjects.push(batch);
    else if(map===2)roofObjects.push(batch);
    else if(map===3)labObjects.push(batch);
    items.forEach(function(it){
      if(matKey==="sign"&&it.mesh.material.map)
        it.mesh.material.map.dispose();
      retireMesh(it.mesh,map);
    });
    batchStats.merged+=items.length;batchStats.batches++;
    batchStats.perMap[map].merged+=items.length;
    batchStats.perMap[map].batches++;
  });
  blinkGroups.forEach(function(items){
    if(items.length<2)return;
    var map=items[0].map;
    var inst=new THREE.InstancedMesh(items[0].mesh.geometry,
      new THREE.MeshBasicMaterial({color:0xffffff}),items.length);
    inst.castShadow=items.some(function(it){
      return it.mesh.castShadow;});
    inst.receiveShadow=items.some(function(it){
      return it.mesh.receiveShadow;});
    inst.matrixAutoUpdate=false;
    inst.userData.batchMap=map;
    items.forEach(function(it,i){
      inst.setMatrixAt(i,it.mesh.matrixWorld);
      inst.setColorAt(i,it.blink.base);
      it.blink.inst=inst;it.blink.index=i;
      if(it.mesh.parent)it.mesh.parent.remove(it.mesh);
    });
    inst.instanceMatrix.needsUpdate=true;
    if(inst.instanceColor)inst.instanceColor.needsUpdate=true;
    if(inst.computeBoundingSphere)inst.computeBoundingSphere();
    scene.add(inst);
    if(map===0)datacenterObjects.push(inst);
    else if(map===1)streetObjects.push(inst);
    else if(map===2)roofObjects.push(inst);
    else if(map===3)labObjects.push(inst);
    batchStats.instanced++;batchStats.instances+=items.length;
    batchStats.merged+=items.length;
    batchStats.perMap[map].instanced++;
    batchStats.perMap[map].instances+=items.length;
    batchStats.perMap[map].merged+=items.length;
  });
  /* barris/vidros: funde só as peças internas de cada grupo,
     corpo/vidro/shine ficam (alvo e estado próprios) */
  barrels.forEach(function(b){
    batchStats.interactableMerged+=batchMergeGroup(b.group,[b.mesh]);});
  glassPanes.forEach(function(gp){
    batchStats.interactableMerged+=batchMergeGroup(gp.group,
      gp.group.children.filter(function(o){
        return o.isMesh&&batchMaterialKey(o.material)===null;}));
  });
  /* congela matriz do que é estático (câmera, luzes, alvo da lua
     e peças vivas continuam atualizando) */
  scene.traverse(function(o){
    if(o===scene||o.isLight||o===moon.target)return;
    if(hasAncestor(o,cameraSet))return;
    if(dynamicSet.has(o))return;
    o.matrixAutoUpdate=false;
  });
  scene.updateMatrixWorld(true);
  /* contagem depois: malhas desenháveis (layer 0) por mapa */
  scene.traverse(function(o){
    if(!o.isMesh||hasAncestor(o,cameraSet))return;
    if(!o.layers.test(camera.layers))return; /* proxy não desenha */
    var map=o.userData.batchMap!=null?o.userData.batchMap
      :mapOfObject(o);
    batchStats.perMap[map].after++;
  });
}
/* ----- 06.4 · Instancing de interativos (v1.4.8) -----
   Meta de draws, fatia 2: vidros e barris ficavam fora do
   batch estático porque quebram/explodem por grupo — cada
   vidro custava 3 draws (painel físico, brilho e moldura
   fundida) e cada barril 1 + peças internas fundidas. Na Rua
   Neon são 16 vidros: ~38 draws de cena só neles no frustum
   do perfil onda-cheia, o maior resíduo da cena estática.
   Agora o visual de todos os vidros/barris de um mapa vira
   InstancedMesh por tipo de peça (painel, brilho, moldura
   como caixa unitária escalada, corpo do barril e cada tipo
   de peça interna): 3 draws de vidro + ~3 de barril por mapa,
   independente da contagem. O estado continua onde sempre
   esteve (gp.broken/b.exploded, colisor, hp): quebrar/
   explodir/restaurar só sincroniza a escala da instância
   (zero = some), e painel/corpo originais ficam como proxy
   invisível na layer de tiro, igual ao cenário fundido —
   raycast, dano e LOS não percebem a troca. A matriz de
   cada instância é local (grupo × local no sync): desde a
   v1.5.1 o layout procedural move o grupo por seed e a
   instância acompanha; quebrar/explodir continua escala
   zero no sync. */
var interactableInstanceSets=[];
var interactableStats={glass:0,barrels:0,sets:0,
  drawsBefore:0,drawsAfter:0,perMap:[
  {glass:0,barrels:0,before:0,after:0},
  {glass:0,barrels:0,before:0,after:0},
  {glass:0,barrels:0,before:0,after:0},
  {glass:0,barrels:0,before:0,after:0}]};
var INTERACTABLE_ZERO_MATRIX=null;
/* plano de draws puro (autoteste): vidro 3 peças/painel,
   barril corpo + tipos internos; depois, 1 draw por tipo
   de peça do mapa que tem o interativo */
function interactableDrawPlan(panes,barrelCount,internalTypes){
  return{before:panes*3+barrelCount*(1+internalTypes),
    after:(panes?3:0)+(barrelCount?1+internalTypes:0)};
}
var INTERACTABLE_TMP_MATRIX=null;
function syncInteractableInstances(){
  if(typeof interactableInstanceSets==="undefined"||
     !interactableInstanceSets)return;
  if(!INTERACTABLE_ZERO_MATRIX)
    INTERACTABLE_ZERO_MATRIX=
      new THREE.Matrix4().makeScale(0,0,0);
  if(!INTERACTABLE_TMP_MATRIX)
    INTERACTABLE_TMP_MATRIX=new THREE.Matrix4();
  interactableInstanceSets.forEach(function(set){
    set.entries.forEach(function(en,i){
      var off=en.ent.broken||en.ent.exploded||
        en.ent.map!==currentMap;
      /* matriz local × grupo: o layout procedural (v1.5.1)
         move o grupo e a instância acompanha no sync */
      set.mesh.setMatrixAt(i,off?INTERACTABLE_ZERO_MATRIX:
        INTERACTABLE_TMP_MATRIX.multiplyMatrices(
          en.ent.group.matrixWorld,en.local));
    });
    set.mesh.instanceMatrix.needsUpdate=true;
  });
}
function buildInteractableInstances(){
  scene.updateMatrixWorld(true);
  /* peças internas do barril: geometria/material fundidos do
     primeiro barril servem de molde pra todos (construção
     idêntica, só a posição do grupo muda) */
  var template=barrels.length
    ?barrels[0].group.children.filter(function(o){
       return o.isMesh&&o!==barrels[0].mesh;})
    :[];
  var mapLists=[datacenterObjects,streetObjects,
    roofObjects,labObjects];
  function addSet(map,geo,mat,entries,cast,receive){
    if(!entries.length)return;
    var inst=new THREE.InstancedMesh(geo,mat,entries.length);
    inst.castShadow=!!cast;inst.receiveShadow=!!receive;
    inst.frustumCulled=false;inst.matrixAutoUpdate=false;
    inst.userData.batchMap=map;
    inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(inst);
    mapLists[map].push(inst);
    interactableInstanceSets.push({mesh:inst,entries:entries});
    interactableStats.sets++;
  }
  /* matriz LOCAL da peça (v1.5.1): o sync compõe grupo ×
     local, então o layout procedural move o grupo e a
     instância acompanha sem reconstruir conjunto nenhum */
  function localMatrix(x,y,z,sx,sy,sz,rz){
    return new THREE.Matrix4().compose(
      new THREE.Vector3(x,y,z),
      new THREE.Quaternion().setFromEuler(
        new THREE.Euler(0,0,rz||0)),
      new THREE.Vector3(sx,sy,sz));
  }
  for(var map=0;map<4;map++){
    var panes=glassPanes.filter(function(g){
      return g.map===map;});
    var brls=barrels.filter(function(b){
      return b.map===map;});
    var plan=interactableDrawPlan(panes.length,brls.length,
      template.length);
    interactableStats.glass+=panes.length;
    interactableStats.barrels+=brls.length;
    interactableStats.drawsBefore+=plan.before;
    interactableStats.drawsAfter+=plan.after;
    interactableStats.perMap[map]={glass:panes.length,
      barrels:brls.length,before:plan.before,
      after:plan.after};
    if(panes.length){
      var paneEntries=[],shineEntries=[],frameEntries=[];
      panes.forEach(function(gp){
        paneEntries.push({ent:gp,local:localMatrix(0,gp.h/2,0,gp.w,gp.h,1)});
        shineEntries.push({ent:gp,local:localMatrix(-gp.w*0.2,gp.h/2,0.012,
          gp.w*0.32,gp.h*0.9,1,0.35)});
        frameEntries.push({ent:gp,local:localMatrix(0,gp.h+0.03,0,gp.w+0.12,0.1,0.1)});
        frameEntries.push({ent:gp,local:localMatrix(0,0.03,0,gp.w+0.12,0.1,0.1)});
        frameEntries.push({ent:gp,local:localMatrix(-gp.w/2,gp.h/2,0,0.1,gp.h,0.1)});
        frameEntries.push({ent:gp,local:localMatrix(gp.w/2,gp.h/2,0,0.1,gp.h,0.1)});
      });
      addSet(map,new THREE.PlaneGeometry(1,1),
        glassPaneMat,paneEntries,false,false);
      addSet(map,new THREE.PlaneGeometry(1,1),
        glassShineMat,shineEntries,false,false);
      addSet(map,new THREE.BoxGeometry(1,1,1),
        MAT.darkMetal,frameEntries,false,true);
    }
    if(brls.length){
      addSet(map,brls[0].mesh.geometry,brls[0].mesh.material,
        brls.map(function(b){b.mesh.updateMatrix();
          return{ent:b,local:b.mesh.matrix.clone()};}),
        true,true);
      template.forEach(function(tpl){
        /* a geometria do molde já nasce em coordenadas
           locais do grupo (batchMergeGroup funde com a
           matriz local de cada peça: anéis/tampa/aviso nas
           alturas certas dentro da geometria, bounding box
           y 0,23–1,33) e a malha do molde fica na origem do
           grupo; a instância compõe grupo × local do molde
           pra deixar a transformação explícita */
        tpl.updateMatrix();
        addSet(map,tpl.geometry,tpl.material,
          brls.map(function(b){return{ent:b,
            local:tpl.matrix.clone()};}),
          tpl.castShadow,tpl.receiveShadow);
      });
    }
  }
  /* originais saem de cena: painel/corpo viram proxy de tiro
     (layer 1, sem sombra), o resto é removido do grupo — o
     visual agora é a instância */
  glassPanes.forEach(function(gp){
    gp.mesh.layers.set(CONFIG.batch.proxyLayer);
    gp.mesh.castShadow=false;gp.mesh.receiveShadow=false;
    gp.group.children.slice().forEach(function(o){
      if(o.isMesh&&o!==gp.mesh)gp.group.remove(o);});
  });
  barrels.forEach(function(b){
    b.mesh.layers.set(CONFIG.batch.proxyLayer);
    b.mesh.castShadow=false;b.mesh.receiveShadow=false;
    b.group.children.slice().forEach(function(o){
      if(o.isMesh&&o!==b.mesh)b.group.remove(o);});
  });
  syncInteractableInstances();
}
/* Pacote visual 4 (v1.4.6): oclusão falsa estática + feixes.
   - AO de base: plano com gradiente escuro sob os maiores
     colisores de cada mapa (parede, caixa, pilar, equipamento),
     teto staticCapPerMap; mesmo material em todos, então o
     batch estático funde num batch transparente por mapa.
     Sem colisor nem alvo de tiro, raso no chão.
   - Feixes volumétricos baratos: cone aditivo instanciado
     (1 draw/mapa) no objetivo, nos pontos de luz do pool e
     nos portais; a contagem visível segue o perfil gráfico
     (baixo = 0). Fora do batch: count muda com a qualidade. */
var visual4DynamicObjects=[];
var beamMeshes=[null,null,null,null];
var visual4Stats={aoPerMap:[0,0,0,0],beamsPerMap:[0,0,0,0]};
function buildVisual4Static(){
  var aoGeo=new THREE.PlaneGeometry(1,1);
  var byMap=[[],[],[],[]];
  colliders.forEach(function(c){
    if(c.h<0.45)return;
    byMap[mapOfX(c.x)].push(c);
  });
  byMap.forEach(function(list,map){
    list.sort(function(a,b){
      return (b.hw*b.hd)-(a.hw*a.hd);});
    var cap=CONFIG.visual4.contact.staticCapPerMap;
    list.slice(0,cap).forEach(function(c){
      var m=new THREE.Mesh(aoGeo,aoMat);
      m.rotation.x=-Math.PI/2;
      m.scale.set(c.hw*2+1.1,c.hd*2+1.1,1);
      m.position.set(c.x,0.014,c.z);
      m.castShadow=false;m.receiveShadow=false;
      m.renderOrder=1;
      scene.add(m);
      (map===1?streetObjects:map===2?roofObjects:
        map===3?labObjects:datacenterObjects).push(m);
      visual4Stats.aoPerMap[map]++;
    });
  });
  var beamGeo=new THREE.CylinderGeometry(0.22,1.7,1,12,1,true);
  var beamMat=new THREE.MeshBasicMaterial({color:0xffffff,
    transparent:true,opacity:CONFIG.visual4.beams.opacity,
    depthWrite:false,side:THREE.DoubleSide,
    blending:THREE.AdditiveBlending});
  var mtx=new THREE.Matrix4(),quat=new THREE.Quaternion(),
    pos=new THREE.Vector3(),scl=new THREE.Vector3(),
    col=new THREE.Color();
  for(var map=0;map<4;map++){
    var spots=[];
    var obj=protectPos[map];
    spots.push({x:obj.x,y:6.5,z:obj.z,
      color:atmosphereProfileFor(map,false).accent});
    MAP_LIGHT_DEFS[map].forEach(function(d){
      spots.push({x:d.x,y:d.y,z:d.z,color:d.color});});
    portals.forEach(function(p){
      if(mapOfX(p.x)===map)
        spots.push({x:p.x,y:4.2,z:p.z,color:0x38e0ff});});
    spots=spots.slice(0,CONFIG.visual4.beams.capPerMap);
    var inst=new THREE.InstancedMesh(beamGeo,beamMat,
      Math.max(1,spots.length));
    spots.forEach(function(s,i){
      pos.set(s.x,s.y/2,s.z);scl.set(1,s.y,1);
      mtx.compose(pos,quat,scl);
      inst.setMatrixAt(i,mtx);
      inst.setColorAt(i,col.setHex(s.color)
        .multiplyScalar(CONFIG.visual4.bloomBoost));
    });
    inst.count=spots.length;
    inst.castShadow=false;inst.receiveShadow=false;
    inst.frustumCulled=false;inst.renderOrder=3;
    inst.instanceMatrix.needsUpdate=true;
    if(inst.instanceColor)inst.instanceColor.needsUpdate=true;
    scene.add(inst);
    beamMeshes[map]=inst;
    visual4Stats.beamsPerMap[map]=spots.length;
    visual4DynamicObjects.push(inst);
    (map===1?streetObjects:map===2?roofObjects:
      map===3?labObjects:datacenterObjects).push(inst);
  }
}
/* contagem de feixes por perfil: objetivo primeiro, então
   baixar o perfil corta portal/poste antes do objetivo */
function syncBeamVisibility(profileName){
  var want=graphicsProfileDef(profileName).beams;
  beamMeshes.forEach(function(inst,map){
    if(!inst)return;
    inst.count=Math.min(want,visual4Stats.beamsPerMap[map]);
  });
}
buildStreet();buildRoof();buildLab();buildInteractables();
buildVisual3Atmosphere();
buildVisual4Static();
batchStaticScene();buildInteractableInstances();
applyMapVisibility();
/* marca mapa de cada colisor/alvo/portal pela posição */
colliders.forEach(function(c){c.map=mapOfX(c.x);});
/* ----- 06.1 · Grade espacial de colisão e alvos de tiro -----
   Item 8 (v1.1.2): chave de célula numérica (antes era string
   "gx,gz" montada a cada consulta) e varredura por iterador com
   estado global reutilizável, sem closure nem array por chamada.
   gx dos quatro mapas fica entre -16 e 98 e gz entre -16 e 16,
   então o deslocamento +64 com multiplicador 128 nunca colide
   (gz+64 fica sempre abaixo de 128). A varredura NÃO é
   reentrante: nenhum corpo de laço inicia outra varredura. */
const ENEMY_GRID_CELL=CONFIG.caps.enemyGridCell;
var colliderGrid=[new Map(),new Map(),new Map(),new Map()],colliderGridStamp=0;
function gridCellKey(gx,gz){return (gx+64)*128+(gz+64);}
var collidersByMap=[[],[],[],[]];
colliders.forEach(function(c){
  collidersByMap[c.map||0].push(c);
});
/* grade remontável (v1.5.1): o layout procedural move
   colisores de barril/vidro entre partidas, então a grade
   espacial precisa ser refeita a partir das posições
   atuais — mesmo conjunto e mesma ordem de inserção da
   construção original, só as células mudam */
function rebuildColliderGrid(){
  colliderGrid=[new Map(),new Map(),new Map(),new Map()];
  colliders.forEach(function(c){
    var grid=colliderGrid[c.map||0],x0=Math.floor((c.x-c.hw)/ENEMY_GRID_CELL),x1=Math.floor((c.x+c.hw)/ENEMY_GRID_CELL);
    var z0=Math.floor((c.z-c.hd)/ENEMY_GRID_CELL),z1=Math.floor((c.z+c.hd)/ENEMY_GRID_CELL);
    for(var gx=x0;gx<=x1;gx++)for(var gz=z0;gz<=z1;gz++){
      var key=gridCellKey(gx,gz),cell=grid.get(key);
      if(!cell){cell=[];grid.set(key,cell);}cell.push(c);
    }
  });
}
rebuildColliderGrid();
var colliderScan={grid:null,cx:0,cz:0,gx:0,gz:0,cell:null,i:0,stamp:0};
function colliderScanStart(x,z,map){
  var sc=colliderScan;
  sc.grid=colliderGrid[map||0];sc.stamp=++colliderGridStamp;
  sc.cx=Math.floor(x/ENEMY_GRID_CELL);sc.cz=Math.floor(z/ENEMY_GRID_CELL);
  sc.gx=sc.cx-1;sc.gz=sc.cz-1;sc.cell=null;sc.i=0;
}
/* próximo colisor das 9 células vizinhas (sem repetir quem ocupa
   várias células), ou null no fim — mesmo conjunto e mesma ordem
   do antigo forNearbyColliders */
function colliderScanNext(){
  var sc=colliderScan;
  while(sc.gx<=sc.cx+1){
    if(!sc.cell){
      sc.cell=sc.grid.get(gridCellKey(sc.gx,sc.gz))||null;sc.i=0;
      if(!sc.cell){sc.gz++;if(sc.gz>sc.cz+1){sc.gz=sc.cz-1;sc.gx++;}continue;}
    }
    while(sc.i<sc.cell.length){
      var c=sc.cell[sc.i++];
      if(c._gridStamp===sc.stamp)continue;
      c._gridStamp=sc.stamp;
      return c;
    }
    sc.cell=null;sc.gz++;
    if(sc.gz>sc.cz+1){sc.gz=sc.cz-1;sc.gx++;}
  }
  return null;
}
shootTargets.forEach(function(m){
  var wp=new THREE.Vector3();m.getWorldPosition(wp);
  m.userData.map=mapOfX(wp.x);
});
portals.forEach(function(p){p.map=mapOfX(p.x);});
pickupPads.forEach(function(p){p.map=mapOfX(p.x);});
var shootTargetsByMap=[[],[],[],[]];
shootTargets.forEach(function(m){
  var map=(m.userData.map||0);
  if(!shootTargetsByMap[map])shootTargetsByMap[map]=[];
  shootTargetsByMap[map].push(m);
});
function shootTargetActive(m,map){
  if(!m.visible||(m.userData.map||0)!==map)return false;
  if(m.userData.barrelRef&&m.userData.barrelRef.exploded)return false;
  if(m.userData.glassRef&&m.userData.glassRef.broken)return false;
  return true;
}
/* Item 9 do checklist (v1.1.2) — cache de alvos de tiro: a lista
   ativa de cada mapa é montada uma vez e reutilizada (o array é o
   mesmo, só o conteúdo muda), sem filter por disparo/pellet. Ela
   só é remontada quando algo muda de verdade: troca de mapa
   (switchMap), barril explodido, vidro quebrado ou restauração
   dos interativos (resetInteractables, a cada onda/reinício).
   Quem usa NÃO pode mexer no array devolvido — tryShoot copia os
   alvos pra um rascunho próprio antes de juntar os inimigos. */
var shootTargetCache=[[],[],[],[]],
  shootTargetCacheDirty=[true,true,true,true];
function invalidateShootTargets(map){
  if(map===undefined)
    for(var mi=0;mi<4;mi++)shootTargetCacheDirty[mi]=true;
  else shootTargetCacheDirty[map]=true;
}
function activeShootTargets(map){
  map=map===undefined?currentMap:map;
  if(shootTargetCacheDirty[map]){
    var list=shootTargetCache[map],all=shootTargetsByMap[map];
    list.length=0;
    for(var i=0;i<all.length;i++)
      if(shootTargetActive(all[i],map))list.push(all[i]);
    shootTargetCacheDirty[map]=false;
  }
  return shootTargetCache[map];
}
/* Item 9 (v1.1.2) — segmento x AABB pelo método das lajes (slab):
   o segmento A->B entra na caixa em tEnter e sai em tExit
   (parâmetro 0..1). Só bloqueia se a entrada é depois da origem
   (tEnter>0: origem dentro da caixa não bloqueia, igual ao
   raycast em malha de face única de antes) e antes de tMax
   (o desconto junto do alvo). Função pura, testável fora do jogo. */
function segmentHitsAABB(ax,ay,az,bx,by,bz,minX,minY,minZ,maxX,maxY,maxZ,tMax){
  var dx=bx-ax,dy=by-ay,dz=bz-az;
  var tEnter=-Infinity,tExit=Infinity,t1,t2,tmp;
  if(Math.abs(dx)<1e-9){if(ax<minX||ax>maxX)return false;}
  else{
    t1=(minX-ax)/dx;t2=(maxX-ax)/dx;
    if(t1>t2){tmp=t1;t1=t2;t2=tmp;}
    if(t1>tEnter)tEnter=t1;if(t2<tExit)tExit=t2;
    if(tEnter>tExit)return false;
  }
  if(Math.abs(dy)<1e-9){if(ay<minY||ay>maxY)return false;}
  else{
    t1=(minY-ay)/dy;t2=(maxY-ay)/dy;
    if(t1>t2){tmp=t1;t1=t2;t2=tmp;}
    if(t1>tEnter)tEnter=t1;if(t2<tExit)tExit=t2;
    if(tEnter>tExit)return false;
  }
  if(Math.abs(dz)<1e-9){if(az<minZ||az>maxZ)return false;}
  else{
    t1=(minZ-az)/dz;t2=(maxZ-az)/dz;
    if(t1>t2){tmp=t1;t1=t2;t2=tmp;}
    if(t1>tEnter)tEnter=t1;if(t2<tExit)tExit=t2;
    if(tEnter>tExit)return false;
  }
  return tEnter>0&&tEnter<tMax&&tExit>0;
}
/* Item 10 do checklist (v1.1.4) — varredura de projéteis: em vez de
   testar só o ponto final do passo, o segmento inteiro (posição
   anterior -> nova) é testado e devolve o t de entrada (0..1), ou
   -1 se não entra. Assim orbe/pamonha/granada não atravessam
   jogador, parede fina nem barril entre um passo e outro, e quem
   está na frente (menor t) é quem recebe o impacto. Funções puras. */
function segmentAABBEntryT(ax,ay,az,bx,by,bz,minX,minY,minZ,maxX,maxY,maxZ){
  var dx=bx-ax,dy=by-ay,dz=bz-az;
  var tEnter=-Infinity,tExit=Infinity,t1,t2,tmp;
  if(Math.abs(dx)<1e-9){if(ax<minX||ax>maxX)return -1;}
  else{
    t1=(minX-ax)/dx;t2=(maxX-ax)/dx;
    if(t1>t2){tmp=t1;t1=t2;t2=tmp;}
    if(t1>tEnter)tEnter=t1;if(t2<tExit)tExit=t2;
    if(tEnter>tExit)return -1;
  }
  if(Math.abs(dy)<1e-9){if(ay<minY||ay>maxY)return -1;}
  else{
    t1=(minY-ay)/dy;t2=(maxY-ay)/dy;
    if(t1>t2){tmp=t1;t1=t2;t2=tmp;}
    if(t1>tEnter)tEnter=t1;if(t2<tExit)tExit=t2;
    if(tEnter>tExit)return -1;
  }
  if(Math.abs(dz)<1e-9){if(az<minZ||az>maxZ)return -1;}
  else{
    t1=(minZ-az)/dz;t2=(maxZ-az)/dz;
    if(t1>t2){tmp=t1;t1=t2;t2=tmp;}
    if(t1>tEnter)tEnter=t1;if(t2<tExit)tExit=t2;
    if(tEnter>tExit)return -1;
  }
  if(tExit<0||tEnter>1)return -1;
  return Math.max(tEnter,0); /* origem dentro da caixa: t=0 */
}
/* segmento x círculo no plano XZ (jogador, núcleo, inimigo, barril) */
function segmentCircleT(ax,az,bx,bz,cx,cz,r){
  var dx=bx-ax,dz=bz-az,fx=ax-cx,fz=az-cz;
  var c=fx*fx+fz*fz-r*r;
  if(c<=0)return 0; /* já nasceu dentro */
  var a=dx*dx+dz*dz;
  if(a<1e-12)return -1;
  var b=2*(fx*dx+fz*dz);
  var disc=b*b-4*a*c;
  if(disc<0)return -1;
  var t=(-b-Math.sqrt(disc))/(2*a);
  return t>=0&&t<=1?t:-1;
}
/* saída do perímetro da arena: t em que o segmento cruza
   |x-cx|=half ou |z|=half; 0 se já nasceu fora, -1 se fica dentro */
function boundsEntryT(ax,az,bx,bz,cx,half){
  if(Math.abs(ax-cx)>half||Math.abs(az)>half)return 0;
  var t=Infinity;
  if(Math.abs(bx-cx)>half){
    var planeX=cx+(bx>=cx?half:-half);
    t=Math.min(t,(planeX-ax)/(bx-ax));
  }
  if(Math.abs(bz)>half){
    var planeZ=bz>=0?half:-half;
    t=Math.min(t,(planeZ-az)/(bz-az));
  }
  return t===Infinity?-1:clamp(t,0,1);
}

/* ----- Item 6 do checklist (v1.0.9): pré-aquecimento dos mapas ---
   Rua Neon desde a v1.0.9; o telhado entrou no mesmo esquema na
   v1.1.9 (compila os dois, um de cada vez, na mesma tentativa).
   renderer.compile() cria os programas de shader (e sobe a geometria
   dos objetos que projetam sombra) antes da primeira troca de mapa,
   tirando o engasgo do elevador/onda. Detalhes que importam:
   - compile() atravessa TODAS as malhas, mas só conta as LUZES
     visíveis: compilar com as luzes do datacenter geraria programas
     com a configuração errada. Por isso a visibilidade é virada pra
     configuração de cada mapa externo (currentMap=1/2 +
     applyMapVisibility, a mesma função da troca real) durante a
     compilação de cada um. Como o pool de luzes é fixo (item 11),
     os programas compilados valem pros três mapas.
   - Tudo é síncrono e restaurado no finally, antes de qualquer
     render: o mapa errado nunca aparece na tela e luzes/visibilidade
     voltam exatamente ao estado anterior (applyMapVisibility é a
     fonte canônica; a chuva é restaurada à mão porque essa função só
     a esconde, quem a mostra é o updateRain).
   - Nunca durante o combate: a tentativa espera menu/pausa/loja/
     fim de partida, reagendando até conseguir. Se o jogador já está
     num mapa externo, ele já renderizou e está quente por definição.
   - compileAsync (quando existe) cria os programas na hora e deixa a
     compilação de GPU em paralelo onde o driver suporta; restaurar a
     visibilidade logo em seguida é seguro. */
var streetPrewarmed=false,roofPrewarmed=false,labPrewarmed=false;
var streetWarmedQuality=null,streetPrewarmMs=0;
var streetPrewarmTries=0,streetPrewarmTimer=0;
function prewarmStreet(force){
  if(streetPrewarmed&&roofPrewarmed&&labPrewarmed&&
     streetWarmedQuality===qualityLevel)return true;
  if(!force&&mode==="playing")return false;
  var prevMap=currentMap,prevRainVisible=rain?rain.visible:false;
  var t0=performance.now();
  try{
    /* um mapa externo de cada vez, na configuração real dele;
       quem já está em cena (prevMap) está quente por definição */
    [1,2,3].forEach(function(m){
      if(m===prevMap){
        if(m===1)streetPrewarmed=true;
        else if(m===2)roofPrewarmed=true;
        else labPrewarmed=true;
        return;
      }
      currentMap=m;applyMapVisibility();
      if(rain)rain.visible=(m===1||m===2)&&qualityLevel!=="low";
      if(renderer.compileAsync){
        var pending=renderer.compileAsync(scene,camera);
        if(pending&&pending.catch)pending.catch(function(){});
      }else renderer.compile(scene,camera);
      if(m===1)streetPrewarmed=true;
      else if(m===2)roofPrewarmed=true;
      else labPrewarmed=true;
    });
    streetWarmedQuality=qualityLevel;
    streetPrewarmMs=performance.now()-t0;
  }catch(e){/* otimização opcional: falhar aqui não pode quebrar o jogo */}
  finally{
    currentMap=prevMap;applyMapVisibility();
    if(rain)rain.visible=prevRainVisible;
  }
  return streetPrewarmed&&roofPrewarmed&&labPrewarmed;
}
function scheduleStreetPrewarm(){
  if(streetPrewarmed&&roofPrewarmed&&labPrewarmed&&
     streetWarmedQuality===qualityLevel)return;
  if(streetPrewarmTimer)return;
  streetPrewarmTries=0;
  var attempt=function(){
    streetPrewarmTimer=0;
    if(prewarmStreet(false))return;
    if(++streetPrewarmTries<CONFIG.warmup.maxTries)
      streetPrewarmTimer=setTimeout(attempt,CONFIG.warmup.retryMs);
  };
  /* tempo ocioso se houver, pra não travar a entrada no menu */
  if(window.requestIdleCallback)
    streetPrewarmTimer=requestIdleCallback(attempt,{timeout:1200});
  else streetPrewarmTimer=setTimeout(attempt,50);
}

