/* ============ 08 · PICKUPS (modelos, pool e spawn) ============ */
/* Item 13 do checklist (v1.1.7): pool de pickups. Antes cada spawn
   criava malhas, materiais e até a textura do cafezinho (canvas
   256x256!) e a coleta só tirava da cena, sem dispose — vazamento
   de GPU a cada drop. Agora materiais/textura/geometria do anel
   são cacheados uma vez e as entidades por tipo são reutilizadas:
   spawn pega do pool (cria só se todos estiverem em uso), coleta/
   expiração devolve escondendo a malha. Nada aqui é descartado,
   então material compartilhado nunca é liberado por engano. */
var pickups=[];
var pickupPools={pamonha:[],coffee:[],piece:[],rare:[]};
var pickupShared=null;
function pickupAssets(){
  if(pickupShared)return pickupShared;
  var coffeeTex=canvasTex(256,256,function(gr,w,h){
    gr.fillStyle="#f3ead9";gr.fillRect(0,0,w,h);
    gr.fillStyle="#7c4a21";gr.fillRect(0,86,w,92);
    gr.fillStyle="#fff7e6";gr.font="900 52px Arial";gr.textAlign="center";
    gr.fillText("16GB",w/2,150);
    gr.fillStyle="#0e7490";gr.font="700 25px Arial";gr.fillText("CAFÉ TURBO",w/2,58);
    gr.fillStyle="#b45309";gr.fillRect(0,196,w,10);
  });
  function glowMat(color){return new THREE.SpriteMaterial({map:glowTex,
    color:color,transparent:true,opacity:0.55,depthWrite:false,
    blending:THREE.AdditiveBlending});}
  pickupShared={
    ringGeo:new THREE.TorusGeometry(0.62,0.04,8,36),
    pamonhaBody:classStd(0xf5c542,"plastic",{emissive:0x92600a,emissiveIntensity:0.35}),
    pamonhaLeaf:classStd(0x2f9e44,"plastic"),
    pamonhaBand:classStd(0x1f7a33,"plastic"),
    pamonhaGlow:glowMat(0xffd34d),
    coffeeCup:classStd(0xffffff,"plastic",{map:coffeeTex}),
    coffeeLid:classStd(0xe8e0cf,"plastic"),
    coffeeStraw:classStd(0xe11d63,"plastic"),
    coffeeGlow:glowMat(0x38e0ff),
    pieceChip:classStd(0x14532d,"plastic",{emissive:0x166534,emissiveIntensity:0.7}),
    pieceGlow:glowMat(0x3dff8e),
    /* núcleo raro do chefão (v1.2.9): ouro emissivo + brilho forte */
    rareCore:classStd(0xd4af37,"polished",{emissive:0x92600a,emissiveIntensity:0.9}),
    rareDark:classStd(0x8a6414,"polished",{emissive:0x5c4306,emissiveIntensity:0.5}),
    rareGlow:glowMat(0xffe066)
  };
  pickupShared.coffeeGlow.opacity=0.5;
  /* pickup raro na lista branca do bloom seletivo (v1.4.6) */
  pickupShared.rareGlow.color
    .multiplyScalar(CONFIG.visual4.bloomBoost);
  /* marcadores por modo (v1.2.4, item 34): anel+brilho trocam de
     material compartilhado conforme o preset — pamonha amarela,
     café azul-céu e peça roxo-rosada no modo daltônico, sem tocar
     nos materiais globais do cenário (MAT) */
  var cb=CONFIG.accessibility.colorblind;
  pickupShared.normalGlow={pamonha:pickupShared.pamonhaGlow,
    coffee:pickupShared.coffeeGlow,piece:pickupShared.pieceGlow};
  pickupShared.cbGlow={
    pamonha:glowMat(cb.pickupGlow.pamonha),
    coffee:glowMat(cb.pickupGlow.coffee),
    piece:glowMat(cb.pickupGlow.piece),
    rare:glowMat(cb.pickupGlow.rare)};
  pickupShared.normalGlow.rare=pickupShared.rareGlow;
  pickupShared.normalRing={pamonha:MAT.amberGlow,
    coffee:MAT.cyanGlow,piece:MAT.greenGlow};
  pickupShared.cbRing={
    pamonha:new THREE.MeshBasicMaterial({color:cb.pickupRing.pamonha}),
    coffee:new THREE.MeshBasicMaterial({color:cb.pickupRing.coffee}),
    piece:new THREE.MeshBasicMaterial({color:cb.pickupRing.piece}),
    rare:new THREE.MeshBasicMaterial({color:cb.pickupRing.rare})};
  pickupShared.normalRing.rare=MAT.amberGlow;
  return pickupShared;
}
function makePamonhaMesh(){
  var A=pickupAssets();
  var g=new THREE.Group();
  var body=rbox(0.52,0.62,0.52,A.pamonhaBody,0,0,0,g);
  body.rotation.z=0.12;
  for(var i=0;i<5;i++){
    var leaf=box(0.16,0.55,0.04,A.pamonhaLeaf,Math.cos(i/5*6.28)*0.24,0.42,Math.sin(i/5*6.28)*0.24,g);
    leaf.rotation.z=Math.cos(i/5*6.28)*0.55;leaf.rotation.x=-Math.sin(i/5*6.28)*0.55;
  }
  var band=box(0.56,0.14,0.56,A.pamonhaBand,0,-0.05,0,g);band.rotation.z=0.12;
  var glow=new THREE.Sprite(A.pamonhaGlow);
  glow.scale.set(1.9,1.9,1);g.add(glow);
  return g;
}
function makeCoffeeMesh(){
  var A=pickupAssets();
  var g=new THREE.Group();
  cyl(0.30,0.23,0.72,A.coffeeCup,0,0,0,g,22);
  cyl(0.325,0.325,0.09,A.coffeeLid,0,0.4,0,g,22);
  var straw=cyl(0.035,0.035,0.55,A.coffeeStraw,0.13,0.62,0,g,8);
  straw.rotation.z=-0.28;
  var glow=new THREE.Sprite(A.coffeeGlow);
  glow.scale.set(1.9,1.9,1);g.add(glow);
  return g;
}
function makePieceMesh(){
  var A=pickupAssets();
  var g=new THREE.Group();
  rbox(0.62,0.16,0.62,A.pieceChip,0,0,0,g);
  box(0.34,0.1,0.34,MAT.greenGlow,0,0.12,0,g).castShadow=false;
  for(var i=0;i<4;i++){
    var a=i*Math.PI/2;
    for(var j=-1;j<=1;j++)
      box(0.07,0.05,0.2,MAT.amberGlow,Math.cos(a)*0.4-Math.sin(a)*j*0.18,-0.02,
        Math.sin(a)*0.4+Math.cos(a)*j*0.18,g).castShadow=false;
  }
  var glow=new THREE.Sprite(A.pieceGlow);
  glow.scale.set(1.8,1.8,1);g.add(glow);
  return g;
}
/* núcleo raro (v1.2.9): octaedro dourado girando dentro de um
   anel — leitura de "item especial" de longe, sem parecer
   pamonha/café/peça */
function makeRareMesh(){
  var A=pickupAssets();
  var g=new THREE.Group();
  var core=new THREE.Mesh(new THREE.OctahedronGeometry(0.42,0),
    A.rareCore);
  core.scale.y=1.35;g.add(core);
  var band=tor(0.55,0.045,A.rareDark,0,0,0,g);
  band.rotation.x=Math.PI/2.4;band.castShadow=false;
  var band2=tor(0.55,0.045,A.rareCore,0,0,0,g);
  band2.rotation.z=Math.PI/2.4;band2.castShadow=false;
  var glow=new THREE.Sprite(A.rareGlow);
  glow.scale.set(2.6,2.6,1);g.add(glow);
  return g;
}
function createPickupEntity(type){
  var A=pickupAssets();
  var mesh=type==="pamonha"?makePamonhaMesh()
    :(type==="piece"?makePieceMesh()
    :(type==="rare"?makeRareMesh():makeCoffeeMesh()));
  /* item 15 (v1.2.0): peças internas fundidas (pinos do chip
     13→1, folhas da pamonha 5→1); o grupo continua girando/
     flutuando e o pool esconde/mostra como antes */
  batchStats.pickupMerged+=batchMergeGroup(mesh,[]);
  mesh.visible=false;scene.add(mesh);
  var ring=new THREE.Mesh(A.ringGeo,
    type==="coffee"?MAT.cyanGlow
    :(type==="piece"?MAT.greenGlow:MAT.amberGlow));
  ring.rotation.x=Math.PI/2;ring.visible=false;scene.add(ring);
  var glow=null;
  mesh.traverse(function(o){if(o.isSprite)glow=o;});
  var ent={type:type,mesh:mesh,ring:ring,glow:glow,
    x:0,z:0,t:0,life:0,active:false};
  applyPickupAccessibility(ent);
  pickupPools[type].push(ent);
  return ent;
}
/* preset daltônico nos marcadores de pickup (v1.2.4): só troca
   material compartilhado do anel/brilho; modelo, pool e coleta
   não mudam. Chamado na criação, no spawn (entidade reciclada
   pode ter nascido no outro modo) e ao alternar a configuração. */
function applyPickupAccessibility(p){
  if(!p||!p.ring)return;
  var A=pickupAssets();
  p.ring.material=settings.colorblind?A.cbRing[p.type]:A.normalRing[p.type];
  if(p.glow)
    p.glow.material=settings.colorblind?A.cbGlow[p.type]:A.normalGlow[p.type];
}
function spawnPickup(type,x,z){
  var p=poolAcquire(pickupPools[type]);
  if(!p){p=createPickupEntity(type);p.active=true;}
  p.x=x;p.z=z;p.t=rand(0,9);
  p.life=type==="piece"?9999:(type==="rare"
    ?CONFIG.rareWeapon.dropLifeSeconds:42);
  p.mesh.scale.setScalar(1);p.mesh.rotation.set(0,0,0);
  p.mesh.position.set(x,0.95,z);p.mesh.visible=true;
  p.ring.scale.set(1,1,1);
  p.ring.position.set(x,0.12,z);p.ring.visible=true;
  applyPickupAccessibility(p);
  pickups.push(p);
  return p;
}
/* devolve ao pool escondendo malha e anel; devolver duas vezes é
   no-op (poolRelease), então coleta+expiração no mesmo passo não
   duplica a entidade */
function releasePickup(p){
  if(!poolRelease(p))return false;
  p.mesh.visible=false;p.ring.visible=false;p.life=0;
  return true;
}
function clearPickups(){
  for(var i=0;i<pickups.length;i++)releasePickup(pickups[i]);
  pickups=[];
}
pickupPads=pickupPads.concat([{x:-15.5,z:0},{x:15.5,z:0},{x:0,z:-15.5},{x:0,z:15.5}]);
var padTimer=6;


