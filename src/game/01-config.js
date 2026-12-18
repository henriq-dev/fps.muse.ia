/* ============ 01 · CONFIG CENTRAL ============ */
/* Constantes de ajuste que antes viviam espalhadas pelo arquivo.
   Só entra aqui valor fixo e seguro de centralizar: padrão/limite de
   configuração, tamanho do mundo, render/bloom, tetos por qualidade,
   tempos de input e distância de ADS por arma.
   Tabelas de gameplay (dano, vida, preço) continuam nas suas seções
   (WEAPON_DEFS na 12, ENEMY_TYPES na 10, SHOP_ITEMS na 16), onde são
   lidas junto do resto da definição. */
const CONFIG={
  version:"v1.5.2",
  /* backup do progresso (v1.2.5, item 37): o arquivo exportado
     tem formato/versão próprios, separados da versão do save —
     importar valida os dois antes de tocar no progresso atual.
     maxImportBytes corta arquivo absurdo antes de ler/parsear. */
  save:{key:"bughunter.settings.v1",version:14,
    backupFormat:"bug-hunter-save",backupVersion:1,
    /* robustez (v1.3.8): tetos declarados de importacao/carga.
       Arquivo >256 KiB e recusado antes de ler/parsear; save
       guardado acima do teto nao e parseado inteiro (so resgate
       de escalares); listas/mapas do save sao varridos ate
       maxScanEntries entradas — save legitimo tem no maximo
       5 ranks/dificuldade, 31 dias e 4 skins, muito abaixo. */
    maxImportBytes:262144,maxStoredChars:262144,
    maxScanEntries:512},
  settings:{
    sensDefault:1,sensMin:0.4,sensMax:2.2,
    fovDefault:75,fovMin:62,fovMax:102,
    fpsCapOptions:[0,30,60],fpsCapTouch:60,fpsCapDesktop:0,
    qualityOptions:["auto","low","med","high"],qualityDefault:"auto"
  },
  world:{arenaHalf:31,streetCenterX:120,roofCenterX:240,
    labCenterX:360,mapSplitX:60,mapSplitX2:180,mapSplitX3:300},
  render:{
    exposure:1.02,
    /* pacote visual 4 (v1.4.6): bloom SELETIVO de verdade — o
       limiar passa de 1,0 e só material da lista branca
       (CONFIG.visual4.bloomWhitelist: placas, olhos, tiros,
       núcleos, portais, pickup raro e objetivo) recebe o
       reforço de cor >1 que cruza o limiar. Superfície comum
       iluminada fica abaixo e não lava (lição da v1.0.4).
       Desligável nas configurações (settings.bloom) e o modo
       auto desliga o pós antes de baixar a resolução. */
    /* mips (v1.4.8, meta de draws fatia 2): o UnrealBloomPass
       nasce com 5 níveis de blur (2 draws cada: H+V); os dois
       mais largos são cortados na criação do composer
       (trimBloomMips reaponta as texturas do composite pro
       nível 3) — pós cai de 15 pra 11 draws e o halo fica um
       pouco mais fechado, sem tocar força/limiar seletivo. */
    bloom:{strength:0.42,radius:0.34,threshold:1.0,mips:3},
    pixelRatioCap:{low:1,med:1.25,high:1.5},
    /* Item 11 do checklist (v1.1.5): sombra só de peça com presença
       (segunda maior dimensão e volume mínimos; cilindro precisa de
       diâmetro e altura mínimos), shadowMap atualizado a cada 2
       frames e pool fixo de luzes pontuais por mapa — o resto vira
       sprite aditivo. lowActive = slots acesos no gráfico baixo;
       os demais ficam em intensity=0 (sem visible=false, que
       mudava a contagem de luzes e recompilava os shaders). */
    shadow:{mapSizeInitial:2048,mapSize:1024,updateEveryFrames:2,
      smallSecondDim:0.3,smallVolume:0.025,
      cylMinDiameter:0.3,cylMinHeight:0.18},
    lights:{mapPointLights:4,lowActive:2},
    rainDraw:{med:700,high:1300},
    cameraNear:0.08,cameraFar:260
  },
  /* Pacote visual 1 (v1.4.3, fase visual pós-bug dos chefões):
     ganho alto e baixo risco, sem item 54.
     - materialClasses: quatro classes físicas únicas (metal
       polido, metal oxidado, plástico/borracha, concreto).
       Material novo escolhe a classe em vez de inventar
       roughness/metalness: além da leitura coerente, peças da
       mesma classe sem mapa fundem no mesmo batch da cena
       estática (a chave do batch inclui roughness/metalness/
       envMapIntensity), então coerência também protege draws.
     - texturas procedurais novas são pequenas (64–256) e em
       escala de cinza clara, tingidas pela cor do material
       (vertex color no batch): ruído industrial, ferrugem/
       arranhões, grade e circuito, geradas por canvas na
       seção 05. Nada de asset externo; HTML único offline.
       Letreiros (texto) e prédios ao fundo seguem como eram.
     - decals: atlas único 256×256 (logo/seta/perigo/setor),
       um material só, teto de decalCapPerMap por mapa e no
       máximo 1 batch transparente por mapa depois da fusão.
       Faixas de chão (manutenção/perigo) usam materiais
       básicos já existentes e fundem no batch que já existe.
     - maps: assinatura de iluminação/fog por mapa (céu, fog,
       hemisfério de preenchimento, lua como luz principal
       com direção própria e exposição ACES por mapa). O
       clima (amanhecer/apagão) mistura a partir destas bases;
       os slots pontuais do pool seguem em MAP_LIGHT_DEFS.
     - impact: perfil por tipo de acerto (faísca na cor do
       material, flash no ponto, anel só em headshot/escudo),
       com pool e teto por qualidade na seção 07. */
  visual:{
    materialClasses:{
      polished:{roughness:0.28,metalness:0.92,env:0.75},
      oxidized:{roughness:0.78,metalness:0.55,env:0.35},
      plastic:{roughness:0.86,metalness:0.08,env:0.25},
      concrete:{roughness:0.94,metalness:0.02,env:0.15}
    },
    textureMax:256,
    decalCapPerMap:24,decalBatchCapPerMap:1,
    flashCap:{low:8,med:16,high:24},ringCap:8,
    maps:[
      /* datacenter: azul, ciano e violeta */
      {sky:0x060a18,fog:0x0a1430,fogDensity:0.0095,
        hemiSky:0x8ec9ff,hemiGround:0x1a1033,hemi:0.62,
        moon:0xbfe0ff,moonIntensity:1.65,moonDir:[26,42,14],
        exposure:1.0},
      /* rua neon: magenta, laranja e azul elétrico */
      {sky:0x0d0618,fog:0x1c0b2e,fogDensity:0.012,
        hemiSky:0xc4b5fd,hemiGround:0x2a1206,hemi:0.58,
        moon:0xffc4ec,moonIntensity:1.45,moonDir:[-30,40,18],
        exposure:1.03},
      /* telhado: azul escuro e vermelho de emergência */
      {sky:0x040814,fog:0x0a1226,fogDensity:0.011,
        hemiSky:0x7dd3fc,hemiGround:0x1c0a0a,hemi:0.52,
        moon:0xa5c8ff,moonIntensity:1.8,moonDir:[34,46,-20],
        exposure:0.98},
      /* laboratório: verde tóxico, branco clínico e amarelo */
      {sky:0x04120e,fog:0x0a2018,fogDensity:0.008,
        hemiSky:0xd9fbe8,hemiGround:0x24200f,hemi:0.72,
        moon:0xeafff2,moonIntensity:1.35,moonDir:[-18,44,-26],
        exposure:1.05}
    ],
    impact:{
      metal:{spark:0xffd9a0,spark2:0x9fd8ff,flash:0xffe2b0,
        count:7,count2:3,speed:2.8,life:0.4,flashScale:0.55,ring:0},
      concrete:{spark:0xcbd5e1,spark2:0x94a3b8,flash:0xe2e8f0,
        count:6,count2:2,speed:2.2,life:0.45,flashScale:0.5,ring:0},
      glass:{spark:0xa8dcff,spark2:0xffffff,flash:0xd9f4ff,
        count:10,count2:4,speed:2.8,life:0.5,flashScale:0.6,ring:0},
      barrel:{spark:0xffa53d,spark2:0xff5533,flash:0xffc46b,
        count:9,count2:4,speed:3,life:0.45,flashScale:0.7,ring:0},
      enemy:{spark:0xffa53d,spark2:0x38e0ff,flash:0xffc46b,
        count:8,count2:5,speed:3.2,life:0.45,flashScale:0.65,ring:0},
      headshot:{spark:0xffe066,spark2:0xffffff,flash:0xfff3c4,
        count:13,count2:6,speed:3.8,life:0.5,flashScale:1,ring:0xffe066},
      shield:{spark:0x7dd3fc,spark2:0xe0f2fe,flash:0xbae6fd,
        count:10,count2:6,speed:3.4,life:0.5,flashScale:0.9,ring:0x38e0ff}
    }
  },
  /* Pacote visual 2 (v1.4.4): personagens e armas, sem item 54.
     Regra de custo: peça nova de silhueta/detalhe entra em escopo
     animado que já tem batch do mesmo material (vivo ou estático),
     então funde sem draw novo por inimigo/arma; o que anima
     sozinho (fumaça, esfera de plasma) é pool com teto por
     qualidade e só desenha enquanto vive. Draws antes/depois por
     tipo e por arma medidos fora do navegador com os builders
     reais + mergeDynamicGroup (harness Node, sem render): a meta
     é depois <= antes em toda linha, declarada no relatório da
     versão; FPS/draws de aparelho real seguem nos perfis
     ?test=perf e no overlay de diagnóstico.
     - silhouette: dimensões-chave que os builders leem (perna do
       bug, ombro do bruto, rotor do drone, rifle do atirador,
       manto do invisível, faixa do explosivo): reconhecível pela
       forma antes da cor, sem tocar hitbox além do visual.
     - damage: estágios por fração de vida — escurece corpo/
       carapaça (queimado), emissivo de rachadura quente, luz de
       estado falhando, faísca e, no estágio final, fumaça. Não
       depende só da barra nem só de cor (forma/ritmo também).
     - bossPhaseVisual: fase 2 = escudo azul + partículas
       orbitais; fase 3 = material quente laranja, fumaça/brasas
       e animação mais rápida. Paleta daltônica Okabe–Ito própria.
     - weaponFx: flash com forma/vida por arma, faísca e fumaça
       de cano, traçante com vida própria, cápsula por arma e
       esfera de plasma do rifle; granada/lança ganham rastro.
       Qualidade baixa corta fumaça/faísca antes de qualquer
       outra coisa; reduced-motion encolhe flash e pulso. */
  visual2:{
    silhouette:{
      bug:{legSpread:1.22,bodyFlatten:0.62,wingSpan:1.15},
      bot:{shoulderPad:1.08,headScale:0.96},
      brute:{shoulderPad:1.42,headScale:0.86,armThick:1.25},
      drone:{rotorRadius:0.4,rotorSpread:0.82,bodyWidth:0.78},
      virus:{spikeLen:1.18},
      sniper:{rifleLen:1.3,dishScale:1.2},
      ghost:{cloakWidth:1.22,hoodHeight:1.25},
      bomber:{bandThick:1.5,fuseHeight:1.3},
      megabug:{wingSpan:1.3,crownScale:1.25},
      ceobot:{cannonLen:1.3,capeWidth:1.25},
      dronemother:{haloRadius:1.35,podDrop:1.25},
      brutesupreme:{hornLen:1.3,bannerWidth:1.2}
    },
    damage:{
      thresholds:[0.66,0.4,0.22],
      darken:[0,0.16,0.32,0.48],
      crackEmissive:[0,0x1a0d05,0x431407,0x7c2d12],
      crackIntensity:[0,0.35,0.6,0.85],
      sparkRate:[0,0.7,1.6,2.6],
      smokeFromStage:3,smokeEverySeconds:0.24,
      flickerFromStage:2
    },
    bossPhaseVisual:{
      2:{shield:0x38bdf8,accent:0x38bdf8,eye:0x7dd3fc,
        orbitColor:0x7dd3fc,orbitPerFrame:2,heat:0,
        animMul:1.15,smoke:false},
      3:{shield:0xff6b1a,accent:0xff6b1a,eye:0xffe066,
        orbitColor:0xffa53d,orbitPerFrame:1,heat:0xff4400,
        animMul:1.45,smoke:true}
    },
    bossPhaseVisualColorblind:{
      2:{shield:0x56b4e9,accent:0x56b4e9,eye:0xeaf7ff,
        orbitColor:0x56b4e9,orbitPerFrame:2,heat:0,
        animMul:1.15,smoke:false},
      3:{shield:0xd55e00,accent:0xd55e00,eye:0xf0e442,
        orbitColor:0xe69f00,orbitPerFrame:1,heat:0xd55e00,
        animMul:1.45,smoke:true}
    },
    smokeCap:{low:4,med:10,high:16},
    plasmaCap:{low:4,med:8,high:8},
    weaponFx:{
      rifle:{flash:0x67e8f9,flashW:0.95,flashH:0.5,
        flashLife:0.055,sparks:3,smoke:0,tracer:0x7deeff,
        tracerLife:0.07,casingScale:1,casingColor:0xd4af37,
        plasma:0x67e8f9,plasmaScale:0.34,plasmaSpeed:58},
      shotgun:{flash:0xffb45e,flashW:1.25,flashH:1.1,
        flashLife:0.09,sparks:12,smoke:2,tracer:0xffc46b,
        tracerLife:0.045,casingScale:1.9,casingColor:0xb91c1c,
        plasma:0,plasmaScale:0,plasmaSpeed:0},
      pistol:{flash:0xffd9a0,flashW:0.85,flashH:0.28,
        flashLife:0.045,sparks:2,smoke:0,tracer:0xffc46b,
        tracerLife:0.05,casingScale:0.9,casingColor:0xd4af37,
        plasma:0,plasmaScale:0,plasmaSpeed:0},
      smg:{flash:0xf0abfc,flashW:0.6,flashH:0.45,
        flashLife:0.04,sparks:2,smoke:0,tracer:0xf0abfc,
        tracerLife:0.055,casingScale:0.85,casingColor:0xd4af37,
        plasma:0,plasmaScale:0,plasmaSpeed:0},
      sniper:{flash:0xbbf7d0,flashW:1.35,flashH:0.4,
        flashLife:0.08,sparks:6,smoke:1,tracer:0xa7f3d0,
        tracerLife:0.14,casingScale:1.5,casingColor:0xd4af37,
        plasma:0,plasmaScale:0,plasmaSpeed:0},
      launcher:{flash:0xffd34d,flashW:1.3,flashH:1.05,
        flashLife:0.12,sparks:8,smoke:3,tracer:0xffd34d,
        tracerLife:0.07,casingScale:0,casingColor:0xd4af37,
        plasma:0,plasmaScale:0,plasmaSpeed:0}
    },
    lowAmmoRatio:0.25
  },
  /* Pacote visual 3 (v1.4.5): atmosfera e cenário, sem item 54.
     Regra de custo: fundo, fachada e detalhe próximo são estáticos
     e entram nos batches que já existem (basicVC, classes físicas,
     atlas de letreiros e no máximo três variantes de fachada por
     mapa); só nuvens, drones, vapor/fumaça, cabos vivos,
     ventiladores, sirenes, telas, poças animadas e o menu têm
     objetos dinâmicos, com teto por mapa/qualidade. Qualidade
     baixa esconde primeiro nuvem/vapor/drone/ondulação e mantém
     silhueta, fachada e detalhe fundidos. Conta declarada:
     antes eram 1 batch genérico de torres no datacenter/telhado
     e 1 fachada na rua; depois são 3 fachadas + papel/rachadura/
     gradiente de poça por mapa (líquido estático aproximado:
     +4 datacenter/telhado, +5 rua, +6 laboratório, porque o
     resto funde em batches existentes e os anéis antigos saem).
     Dinâmico visível por mapa: baixa 3, média 12–13, alta
     16–18 draws, sempre dentro de dynamicCapPerMap. Medição
     real de frame continua nos perfis ?test=perf/aparelho.
     Detalhe próximo não tem
     colisor nem alvo de tiro: fica encostado em parede/cobertura
     ou raso no chão, nunca como obstáculo escondido. */
  visual3:{
    backdropTowerCapPerMap:34,backdropBatchCapPerMap:6,
    nearDetailCapPerMap:96,dynamicCapPerMap:{low:6,med:13,high:18},
    cloudCap:{low:1,med:3,high:4},
    vaporCap:{low:0,med:1,high:3},
    droneCap:{low:0,med:2,high:3},
    puddleCap:18,rippleCap:{low:0,med:8,high:12},
    menu:{cameraRadius:24.5,cameraHeight:9.5,cameraSpeed:0.11,
      reducedSpeed:0.025,previewScale:0.72},
    maps:[
      {name:"datacenter",skyline:0x123a63,accent:0x22d3ee,
        accent2:0x8b5cf6,cloud:0x7dd3fc,cloudOpacity:0.16,
        fogLayer:0x1e3a5f,moon:0xd9ecff,indoor:true},
      {name:"rua",skyline:0x2a1745,accent:0xf04dff,
        accent2:0xff8a2a,cloud:0xc4b5fd,cloudOpacity:0.2,
        fogLayer:0x3b1d52,moon:0xffc4ec,indoor:false},
      {name:"telhado",skyline:0x0b1d38,accent:0xff4530,
        accent2:0x38b6ff,cloud:0x93c5fd,cloudOpacity:0.18,
        fogLayer:0x162a47,moon:0xa5c8ff,indoor:false},
      {name:"laboratorio",skyline:0x0d332c,accent:0x2dd4bf,
        accent2:0xffc21f,cloud:0xa7f3d0,cloudOpacity:0.13,
        fogLayer:0x123f35,moon:0xd9fbe8,indoor:true}
    ],
    mapsColorblind:[
      {name:"datacenter",skyline:0x123a63,accent:0x56b4e9,
        accent2:0xe69f00,cloud:0x9ecae1,cloudOpacity:0.16,
        fogLayer:0x1e3a5f,moon:0xeaf7ff,indoor:true},
      {name:"rua",skyline:0x2a1745,accent:0xcc79a7,
        accent2:0xe69f00,cloud:0xd8c7e8,cloudOpacity:0.2,
        fogLayer:0x3b1d52,moon:0xf0e442,indoor:false},
      {name:"telhado",skyline:0x0b1d38,accent:0xd55e00,
        accent2:0x56b4e9,cloud:0x9ecae1,cloudOpacity:0.18,
        fogLayer:0x162a47,moon:0xeaf7ff,indoor:false},
      {name:"laboratorio",skyline:0x0d332c,accent:0x009e73,
        accent2:0xf0e442,cloud:0xbfe3d0,cloudOpacity:0.13,
        fogLayer:0x123f35,moon:0xeafff2,indoor:true}
    ],
    screenMessages:["SUPORTE TI // ONLINE","BACKUP 16GB OK",
      "CAFÉ TURBO 24H","SAÍDA 404 →","PAMONHA QUENTINHA",
      "BUGS EM QUARENTENA"]
  },
  /* Pacote visual 4 (v1.4.6): otimização visual e perfis,
     fechando a fase visual sem item 54.
     - profiles: quatro perfis gráficos declarados por aparelho.
       Baixo/médio/alto são os presets de sempre; ultra é o alto
       em desktop sem toque e sem WebGL por software (sombra
       2048, anisotropia 8, mais feixes/partículas). Baixo não
       tem bloom nem shadowMap: a sombra falsa de contato fica
       (1 draw instanciado) pra ninguém flutuar. FXAA só existe
       dentro do composer (alto/ultra com bloom); sem composer
       o render direto usa o MSAA nativo do canvas.
     - bloomWhitelist/bloomBoost: só as categorias listadas
       ganham cor >1 e cruzam o limiar do bloom seletivo.
     - contact: oclusão de ambiente falsa — instanciada nos
       vivos/pickups (teto contact.cap, 1 draw) e fundida no
       batch estático nas bases de parede/caixa/pilar
       (staticCapPerMap por mapa, 1 batch transparente/mapa).
     - beams: feixes volumétricos baratos (cone aditivo
       instanciado, 1 draw/mapa) nos pontos de luz/objetivo,
       contagem por perfil; baixo não tem feixe.
     - particleKinds: partícula por função (faísca metálica,
       energia, destroço, poeira, cura) com gravidade/vida/
       velocidade próprias; teto por qualidade continua em
       particles.budgetPerFrame x particleMul do perfil.
     - fxInstances: pools de FX que viraram InstancedMesh
       (marca de impacto, anel, flash e plasma: teto de draws
       1 cada, antes 1 por peça viva).
     - shadowDist: sombra real só no próximo (chefão sempre);
       longe fica a sombra falsa circular. Partícula, feixe e
       contato nunca projetam.
     - vignette: vinheta/aberração só contextual (entrada do
       chefão, elevador); reduced-motion zera a aberração e
       encurta o efeito. Dano/cura/câmera lenta seguem os
       overlays que já existiam. */
  visual4:{
    profiles:{
      low:{label:"Baixo",bloom:false,fxaa:false,shadowMap:0,
        shadowSoft:false,anisotropy:1,beams:0,particleMul:0.5,
        contactShadows:true},
      med:{label:"Médio",bloom:false,fxaa:false,shadowMap:1024,
        shadowSoft:false,anisotropy:2,beams:4,particleMul:0.8,
        contactShadows:true},
      high:{label:"Alto",bloom:true,fxaa:true,shadowMap:1536,
        shadowSoft:true,anisotropy:4,beams:8,particleMul:1,
        contactShadows:true},
      ultra:{label:"Ultra (desktop)",bloom:true,fxaa:true,
        shadowMap:2048,shadowSoft:true,anisotropy:8,beams:12,
        particleMul:1.15,contactShadows:true}
    },
    bloomWhitelist:["placas","olhos","tiros","nucleos",
      "portais","pickups-raros","objetivo"],
    bloomBoost:1.45,
    contact:{cap:48,staticCapPerMap:72,opacity:0.42},
    beams:{capPerMap:12,opacity:0.15},
    shadowDist:{low:0,med:18,high:30,ultra:42},
    fxInstances:{scorch:56,ring:8,flash:24,plasma:8},
    particleKinds:{
      spark:{speedMul:1,lifeMul:0.8,grav:9,upBias:1.2},
      energy:{speedMul:0.55,lifeMul:1.25,grav:-1.6,upBias:1.6},
      debris:{speedMul:0.8,lifeMul:1.1,grav:11,upBias:2.4},
      dust:{speedMul:0.35,lifeMul:1.6,grav:0.7,upBias:0.35},
      heal:{speedMul:0.3,lifeMul:1.4,grav:-2.2,upBias:1.9}
    },
    vignette:{
      boss:{opacity:0.55,ms:900,aberration:1},
      elevator:{opacity:0.4,ms:650,aberration:0.7}
    }
  },
  /* Item 12 do checklist (v1.1.5) + política v1.4.6: qualidade
     adaptativa do modo auto com média móvel e histerese. Frame
     lento sustentado desliga primeiro o PÓS (bloom/FXAA),
     depois a SOMBRA real, só então baixa a resolução dinâmica
     (escala sobre o teto do aparelho) e por último o preset —
     em celular fraco, pós/sombra custam mais que pixel e a
     imagem continua nítida por mais tempo. A volta é na ordem
     inversa e mais lenta. Modos manuais não passam por aqui. */
  adaptive:{minScale:0.6,step:0.1,badSustainSeconds:2.2,
    goodSustainScaleSeconds:6,goodSustainLevelSeconds:12,
    cooldownSeconds:3,
    levelDownScale:0.8,levelUpScale:0.85,emaAlpha:0.04,evalSeconds:0.5},
  /* Item 5 do checklist (v1.0.9): índices ativos com swap-remove —
     o update só varre partículas vivas, não os 1.400 slots. Orçamento
     de spawn por frame/qualidade preservado (80/150/240). */
  particles:{max:1400,budgetPerFrame:{low:80,med:150,high:240}},
  caps:{
    /* teto de inimigos simultâneos desacoplado do preset gráfico
       (v1.1.5): trocar baixo/médio/alto não muda o gameplay; quem
       absorve o custo é a resolução dinâmica do modo auto */
    enemies:11,
    projectiles:{low:18,med:32,high:48},
    friendlyProjectiles:{low:2,med:4,high:6},
    enemyGridCell:4
  },
  input:{shotBufferSeconds:0.15,mouseDeltaClamp:150,vibrateCooldownMs:70},
  ads:{
    z:{rifle:-0.58,shotgun:-0.64,pistol:-0.55,smg:-0.58,sniper:-0.52,launcher:-0.70},
    zDefault:-0.58,portraitExtra:-0.1
  },
  /* mira configurável (v1.0.6): padrões = visual até a v1.0.5 */
  crosshair:{
    colors:{
      cyan:{main:"#a5f3fc",glow:"rgba(34,211,238,.95)"},
      green:{main:"#4ade80",glow:"rgba(74,222,128,.95)"},
      yellow:{main:"#fde047",glow:"rgba(253,224,71,.95)"},
      red:{main:"#f87171",glow:"rgba(248,113,113,.95)"},
      white:{main:"#ffffff",glow:"rgba(255,255,255,.9)"}
    },
    colorDefault:"cyan",
    sizeDefault:11,sizeMin:6,sizeMax:20,
    gapDefault:7,gapMin:2,gapMax:18
  },
  /* Item 34 do roadmap (v1.2.4): acessibilidade de mira.
     - Sensibilidade de ADS própria: multiplicador sobre a redução
       histórica de mirar (adsBaseFactor=0,55 no ADS cheio). O
       padrão 1,00x reproduz exatamente o comportamento anterior;
       fora do ADS o fator é sempre 1 (adsLookFactor, seção 03).
     - Modo daltônico: preset azul/laranja/amarelo/roxo (base
       Okabe–Ito) pra mira, barras de vida (jogador, inimigo e
       chefão via CSS), hitmarker, radar e marcadores de
       inimigo/pickup. É só exibição: settings.chColor continua
       guardado e desligar o preset restaura a mira configurada.
       A paleta "normal" reproduz as cores históricas, então um
       único caminho de código pinta os dois modos. */
  accessibility:{
    adsSensDefault:1,adsSensMin:0.4,adsSensMax:1.8,adsBaseFactor:0.55,
    normal:{
      crosshair:null, /* null = cor configurável do usuário */
      enemyFrame:0x38e0ff,enemyHigh:0x3dff8e,enemyMid:0xffb52e,
      enemyLow:0xff3355,marked:0xffd34d,
      radarRing:"rgba(56,224,255,0.35)",
      radarCross:"rgba(56,224,255,0.16)",
      radarSweep0:"rgba(56,224,255,0.34)",radarSweep1:"rgba(56,224,255,0)",
      radarEnemy:"#ff3355",radarBrute:"#ff5533",radarVirus:"#a3e635",
      radarSniper:"#ffb52e",radarGhost:"#c4b5fd",radarBomber:"#ff6b1a",
      radarPlayer:"#a5f3fc",
      pickupGlow:{pamonha:0xffd34d,coffee:0x38e0ff,piece:0x3dff8e,rare:0xffe066},
      pickupRing:{pamonha:0xffb52e,coffee:0x38e0ff,piece:0x3dff8e,rare:0xffd34d},
      pickupCss:{pamonha:"#fbbf24",coffee:"#38e0ff",piece:"#38e0ff",rare:"#ffe066"}
    },
    colorblind:{
      crosshair:{main:"#f0e442",glow:"rgba(240,228,66,.95)"},
      enemyFrame:0xeaf7ff,enemyHigh:0x56b4e9,enemyMid:0xf0e442,
      enemyLow:0xd55e00,marked:0xcc79a7,
      radarRing:"rgba(86,180,233,0.55)",
      radarCross:"rgba(86,180,233,0.25)",
      radarSweep0:"rgba(86,180,233,0.34)",radarSweep1:"rgba(86,180,233,0)",
      radarEnemy:"#e69f00",radarBrute:"#d55e00",radarVirus:"#f0e442",
      radarSniper:"#56b4e9",radarGhost:"#cc79a7",radarBomber:"#d55e00",
      radarPlayer:"#ffffff",
      pickupGlow:{pamonha:0xf0e442,coffee:0x56b4e9,piece:0xcc79a7,rare:0xffffff},
      pickupRing:{pamonha:0xf0e442,coffee:0x56b4e9,piece:0xcc79a7,rare:0xffffff},
      pickupCss:{pamonha:"#f0e442",coffee:"#56b4e9",piece:"#cc79a7",rare:"#ffffff"}
    }
  },
  /* feedback de tiro (v1.0.6): teto de números por qualidade e
     janela de agregação (escopeta/automático não poluem a tela) */
  feedback:{
    dmgNumMax:{low:6,med:10,high:14},
    dmgNumLife:0.85,dmgNumRise:46,
    dmgNumAggMs:160,dmgNumAggMaxMs:700
  },
  /* retrato do técnico no HUD (v1.0.7): mesmo limiar da barra/baixa vida */
  portrait:{lowHp:30,hurtMs:260},
  /* Item 3 do checklist (v1.0.7): probabilidades e suavizações
     independentes de FPS. chance = probabilidade por frame a 60 FPS
     (referenceFps); smooth = taxa linear antiga do lerp (fator k*dt),
     convertida em dampFactor() para 1-exp(-k'*dt) com o mesmo fator
     exato a 60 FPS. injuredSparkRate já era taxa por segundo. */
  timing:{
    referenceFps:60,
    chance:{rainSplash:0.5,dyingDroneFx:0.6,dyingSmokeFx:0.5,
      aimDodge:0.05,coffeeSteam:0.24,coreFlicker:0.45,signFlicker:0.045,
      injuredSparkRate:2.2},
    smooth:{elevator:4.5,droneHover:2,moveGround:14,moveAir:3.2,
      landDip:7,fov:9,ads:11,recoil:9,recoilPitch:7,lookSway:8,
      aimAssistAds:6.5,aimAssistHip:4.2,particleDrag:1.6,knockDecay:7}
  },
  /* Item 4 do checklist (v1.0.8): teto de vozes do Web Audio,
     cooldown entre explosões e agendador da música. Prioridades:
     0 baixa (música, passos, tiro inimigo), 1 normal, 2 alta
     (tiro do jogador, dano, headshot, compra) — alta nunca é
     cortada pelo teto; baixa excedente nem começa. */
  audio:{
    maxVoices:24,explosionCooldownMs:60,
    /* Áudio espacial + trilha dinâmica (v1.3.1, item 48):
       volume geral e da trilha são multiplicadores salvos
       (1,00 = comportamento histórico; mudo continua separado).
       O panorama usa a direita da câmera e o ganho cai com a
       distância a partir de refDistance, com piso audível pra
       explosão/chefão longe não sumir. A trilha persegue uma
       intensidade-alvo por contexto com transição exponencial;
       camadas entram/saem por intensidade sem novas fontes
       além das que o agendador já criava (prioridade 0). */
    volumeDefault:1,musicVolumeDefault:1,
    spatial:{refDistance:4,maxDistance:42,minGain:0.07,
      panStrength:0.92,falloffPower:0.72},
    music:{calm:0.18,shop:0.34,combat:0.58,boss:0.88,
      lowHp:1,over:0.12,transitionSeconds:2.8,baseGain:0.32},
    /* item 32 do roadmap (v1.2.3): variação aleatória de tom dos
       tiros do jogador (±3%) — mesmo número de vozes, só a
       frequência muda, então o teto de vozes não é afetado */
    shotPitchVar:0.03,
    musicStepSeconds:0.135,musicLookaheadSeconds:0.24,
    musicResumeDelaySeconds:0.06
  },
  /* overlay de diagnóstico (v1.0.8): atualização 4x/s, padrão off */
  diag:{updateMs:250},
  /* Itens 8 e 9 do checklist (v1.1.2): zero alocação nos caminhos
     quentes (temporários globais reutilizáveis) + cache de alvos de
     tiro e linha de visão por segmento x AABB dos colisores.
     losCacheSeconds é o cache de LOS por inimigo que já existia;
     losTargetTrim é o desconto junto do alvo que o raycast antigo
     fazia (far = distância - 0,6), preservado no teste AABB. */
  perf:{losCacheSeconds:0.12,losTargetTrim:0.6},
  /* Item 6 do checklist (v1.0.9): pré-aquecimento dos mapas fora
     de cena (Rua Neon e, desde a v1.1.9, o telhado) —
     tentativas espaçadas até um momento sem combate (menu/pausa/loja) */
  warmup:{retryMs:1500,maxTries:200},
  /* Item 7 do checklist (v1.1.0): HUD/radar orientados a mudanças.
     Os ritmos são os mesmos de antes (HUD ~8 Hz, radar ~11 Hz,
     dentro da faixa de 10–15 Hz); o ganho é cache de elementos +
     dirty flags: texto/estilo/classe só são escritos quando mudam.
     Informação crítica (vida, munição) continua imediata pelos
     updateHUD() de evento (dano, tiro, coleta, compra). */
  hud:{updateSeconds:0.12,radarSeconds:0.09,interactSeconds:0.12,
    /* leitura de arena (v1.3.9): indicadores de borda só pra
       ameaça/pickup importante FORA do campo de visão, com teto
       baixo pra não poluir (lição do bloom/mira: sinal pequeno,
       forma + distância, sem brilho exagerado). threatRange é o
       alcance comum; chefão/elite/marcado enxerga mais longe.
       Pickup só entra se for importante agora (rara, peça da
       missão, pamonha com vida baixa, café sem munição/carga). */
    edge:{updateSeconds:0.09,maxThreats:5,maxPickups:2,
      threatRange:23,priorityRange:36,pickupRange:34,
      fovMarginRad:0.07,lowHpRatio:0.55,lowAmmoRatio:0.25,
      lowAbility:40}},
  /* dash e pulo duplo (v1.1.0): velocidades de andar/correr, gravidade
     e pulo são os valores históricos, só centralizados. O dash é um
     impulso horizontal curto com cooldown; no PC, tocar Shift
     (soltar em até tapMaxMs) dispara e segurar continua sendo
     correr, sem conflito com o sprint existente. No celular há
     botão próprio, mais seguro que duplo toque no joystick (que já
     usa a borda pra correr). substepDistance limita o passo do dash
     pra colisão não atravessar parede fina em FPS baixo. */
  movement:{walkSpeed:5.6,sprintSpeed:8.6,gravity:24,
    jumpVelocity:8.6,doubleJumpVelocity:7.9},
  dash:{durationSeconds:0.18,cooldownSeconds:1.6,speed:17,
    fovKick:6,tapMaxMs:240,substepDistance:0.22},
  /* corpo a corpo (v1.1.1): golpe em arco à frente com a chave de
     fenda — dano alto (mata bug/bot/drone num golpe), sem munição,
     empurrão leve e cooldown curto. arcCos = cosseno do meio-ângulo
     do arco (~63° pra cada lado). */
  melee:{damage:85,range:2.35,arcCos:0.45,cooldownSeconds:0.55,
    swingSeconds:0.34,knockback:5.5,verticalReach:1.8},
  /* skins das armas (v1.1.1): compradas na loja com pontos e
     permanentes (ficam no save). Só visual: cores por papel do
     material (corpo/escuro/brilho/metal) aplicadas às 6 armas;
     dano, cadência e o resto não mudam. "padrao" restaura as cores
     originais de cada material. */
  skins:{order:["padrao","neon","carbono","pamonha"],defs:{
    padrao:{name:"🎨 Skin padrão",price:0,colors:null,
      desc:"O visual de fábrica das 6 armas. Grátis, pra sempre."},
    neon:{name:"🌆 Skin neon",price:900,roughness:0.35,metalness:0.6,
      colors:{body:0x27348f,dark:0x101736,accent:0xf04dff,metal:0x7dd3fc},
      desc:"Azul elétrico com brilho magenta nas 6 armas. Permanente."},
    carbono:{name:"🖤 Skin carbono",price:1400,roughness:0.55,metalness:0.45,
      colors:{body:0x23272f,dark:0x0a0c10,accent:0xffb52e,metal:0x6b7280},
      desc:"Preto fosco com detalhes âmbar nas 6 armas. Permanente."},
    pamonha:{name:"🌽 Pamonha dourada",price:2500,roughness:0.25,metalness:0.95,
      colors:{body:0xd4af37,dark:0x8a6414,accent:0xffe066,metal:0xf5c542},
      desc:"Ouro reluzente nas 6 armas. Ostentação de técnico. Permanente."}
  }},
  /* vírus replicante (v1.1.3): entra na composição a partir da
     onda fromWave e, ao morrer, se divide em dois mini vírus (uma
     geração só — mini não se divide). childOffset/childKnock são o
     afastamento e o empurrão de nascimento dos filhos; se o teto de
     inimigos da qualidade estiver cheio, o filho espera na fila
     pendingSplits em vez de estourar o teto. */
  virus:{fromWave:3,childOffset:0.85,childKnock:4.6},
  /* sobrevivência (v1.1.3): ondas infinitas sem loja entre elas.
     O ranking local guarda as rankMax melhores partidas do modo
     (pontos, onda, tempo, abates), separado do recorde normal. */
  survival:{rankMax:5},
  /* desafio diário offline (v1.1.4): a regra do dia sai de uma seed
     determinística da data local (sem rede, igual em qualquer
     aparelho no mesmo dia). Regras seguras: nenhuma quebra armas,
     loja ou os outros modos — só travam/ajustam um sistema por vez.
     keepDays = quantos dias de recorde ficam salvos no perfil.
     Item 36 (v1.2.5): a seed cobre também a FILA de inimigos de
     cada onda (composição e ordem — mulberry32 de data+onda, seção
     03/17), igual pra todo mundo no mesmo dia, em qualquer
     dificuldade (a dificuldade só multiplica vida/dano/cura e o
     recorde já é separado). Fora da seed, de propósito: portal e
     posição de nascimento (dependem do mapa/elevador e do teto de
     vivos), drops, clima e IA — semear isso amarraria o spawn ao
     ritmo de abates de cada jogador e quebraria o balanceamento.
     Desde a v1.3.2 (item 50) Normal/Sobrevivência/História
     também têm seed por partida (runSeed) pro código de
     desafio; a fila do dia continua idêntica à de antes. */
  daily:{keepDays:31,coffeeChargeMul:10,fastSpeedMul:1.35,
    fastScoreMul:1.5,meleeGrenades:6,rules:[
    {id:"shotgun",name:"Só escopeta",
     desc:"Só a Escopeta de Bits dispara. Chave de fenda e granada liberadas, loja entre ondas normal."},
    {id:"coffee",name:"Cafezinho infinito",
     desc:"A carga da câmera lenta enche 10x mais rápido. Cafezinho ({ability}) quase sem parar."},
    {id:"melee",name:"Chave e granada",
     desc:"Sem tiros hoje: só chave de fenda ({melee}) e granadas ({grenade}). Você começa com 6 granadas."},
    {id:"fast",name:"Bugs acelerados",
     desc:"Inimigos 35% mais rápidos, mas tudo vale 50% mais pontos."},
    {id:"nodash",name:"Sem dash",
     desc:"Dash desligado hoje. Correr e pulo duplo continuam valendo."}
  ]},
  /* Item 50 do roadmap (v1.3.2): replay + código de desafio
     assíncrono sem servidor. Toda partida tem uma seed
     (runSeed): o plano de cada onda (evento, composição e ordem
     da fila) sai de mulberry32(seed+onda) em TODOS os modos —
     no desafio do dia continua sendo a seed data+onda de sempre
     (v1.2.5, idêntica). Fora da seed, de propósito e declarado
     na tela: portal/posição de nascimento, drops, clima e IA.
     O código BH2 carrega modo, dificuldade, seed (ou a data, no
     desafio do dia), capítulo (história), meta a bater, nome e
     o resumo dos eventos principais, com checksum — colar o
     código reproduz a mesma fila de ondas e a mesma meta, sem
     rede e sem tocar recordes (desafio de outra data não grava
     recorde do dia; capítulo de desafio não avança o progresso
     salvo da história). O replay fantasma grava amostras de
     posição/mira/vida/arma a cada sampleSeconds (teto
     maxSamples; estourou, para de amostrar e avisa) + eventos
     principais (teto maxEvents): reproduz caminho, mira, vida
     e eventos — não é vídeo nem ressimulação dos inimigos. */
  challenge:{codePrefix:"BH2",codeVersion:1,maxCodeChars:8192,
    sampleSeconds:0.2,maxSamples:9000,maxEvents:240,
    maxSummaryEvents:28,modes:["normal","survival","daily","story"]},
  /* Item 10 do checklist (v1.1.4): passo de física fixo a 60 Hz com
     acumulador e teto de passos por frame (sem espiral da morte:
     tempo além do teto é descartado, igual ao antigo teto de dt).
     Câmera, mira e render continuam por frame. */
  physics:{stepSeconds:1/60,maxSteps:4},
  /* Item 13 do checklist (v1.1.7): pools de projéteis, granadas e
     pickups. enemyOrbs = tamanho do pool pré-criado de orbes (igual
     ao teto alto de projéteis); granada, pamonha do lança e pickups
     crescem sob demanda até o máximo simultâneo já visto e depois
     só reutilizam — tetos por qualidade continuam em caps.
     Item 14 do checklist (v1.1.8): inimigos e barras de vida no
     mesmo esquema, um pool por tipo criado sob demanda na seção
     13 (sem tamanho aqui: o teto de vivos continua caps.enemies). */
  pools:{enemyOrbs:48},
  /* Item 15 do checklist (v1.2.0): batching/instancing da cena
     estática (seção 06.2). proxyLayer é a layer dos alvos de
     tiro fundidos: invisível pra câmera (layer 0), visível pro
     raycaster. */
  batch:{proxyLayer:1},
  /* Item 30 do roadmap (v1.2.2): seletor de dificuldade. Só três
     multiplicadores — vida dos inimigos (chefões inclusos), dano
     recebido e cura ao limpar a onda (base waveHealBase, os +14
     históricos). Normal é 1/1/1: comportamento idêntico ao de
     sempre. A escolha fica salva (settings.difficulty) e é travada
     na partida (runDifficulty, seção 12): trocar na pausa vale da
     próxima partida (reiniciar incluso), então o recorde em curso nunca
     mistura dificuldades. Recordes, ranking e desafio são
     separados por dificuldade (seção 03). */
  difficulty:{default:"normal",order:["easy","normal","hard"],
    waveHealBase:14,defs:{
    easy:{name:"Fácil",enemyHpMul:0.75,damageTakenMul:0.65,
      waveHealMul:1.6,
      desc:"<b>Fácil:</b> inimigos com 25% menos vida, você recebe 35% menos dano e a cura por onda é maior. Pra aprender o plantão."},
    normal:{name:"Normal",enemyHpMul:1,damageTakenMul:1,
      waveHealMul:1,
      desc:"<b>Normal:</b> o plantão como sempre foi — vida, dano e cura nos valores clássicos."},
    hard:{name:"Difícil",enemyHpMul:1.35,damageTakenMul:1.4,
      waveHealMul:0.5,
      desc:"<b>Difícil:</b> inimigos com 35% mais vida, você recebe 40% mais dano e a cura por onda cai pela metade. Boa sorte, técnico."}
  }},
  /* Dificuldade por pressão (v1.4.1, auditoria): ajuste fino
     DENTRO da partida, por cima da dificuldade escolhida (que
     nunca troca). Sinais recentes (janela windowSeconds): fração
     de vida, dano recebido e ritmo de abates. O nível anda em
     passos de step a cada evalSeconds rumo ao alvo, com zona
     morta (deadband) pra não oscilar, e o multiplicador resultante
     é limitado a 1±maxMul (±10%): vale SÓ pra vida dos inimigos
     que nascem depois do ajuste e pro dano recebido enquanto
     ativo. Não muda pontos, composição/fila da onda, seed, drops,
     cura nem a dificuldade/recordes separados — e é declarado:
     descrição da dificuldade, aviso no feed ao cruzar ±5%
     (announceAt), linha na pausa e pressão final no resumo da
     partida. Começa neutro e só sai do zero após graceSeconds e
     da onda 2. DESLIGADA no desafio do dia, em partida de código
     BH2 e no tutorial: fila e meta continuam determinísticas e
     comparáveis (pressureEnabledFor, seção 03). */
  pressure:{maxMul:0.10,evalSeconds:2,windowSeconds:24,
    graceSeconds:40,step:0.10,deadband:0.04,announceAt:0.5},
  /* Comparação de duas execuções (v1.4.1, auditoria): o save
     guarda só os maxRuns resumos mais recentes (atual + anterior,
     ~150 bytes cada: pontos, onda, tempo, abates, precisão, causa
     predominante, modo, dificuldade, pressão final) pra tela de
     game over e pro replay mostrarem lado a lado. Nada de
     amostras no save: o fantasma continua só em memória. */
  runCompare:{maxRuns:2},
  /* Item 31 do roadmap (v1.2.2) + tutorial jogável (v1.4.0):
     o mini tutorial da primeira partida segue como dicas no HUD
     (mover, atirar, recarregar, dash/cafezinho, trocar de arma),
     cada uma some ao cumprir a ação (depois de minStepSeconds na
     tela) ou sozinha após stepSeconds, e dá pra pular (botão na
     dica, tecla T livre ou pausa). O tutorial JOGÁVEL é uma
     sequência guiada de 30-60s na arena (botão no menu), com
     alvos de treino que não atacam, sem onda, sem recorde,
     ranking, lifetime, conquistas nem replay: passo guiado NÃO
     expira sozinho (só avança cumprindo ou pulando o tutorial
     inteiro). tutorialDone fica no save; quem já tinha progresso
     antes não é forçado a nada (migração, seção 03) e pode fazer
     o jogável quando quiser pelo menu/configurações.
     targetHp: 2 tiros de rifle (ou 1 headshot) derrubam o alvo;
     lookRadians: mirar de verdade conta no passo mirar+atirar. */
  tutorial:{stepSeconds:7,minStepSeconds:0.9,moveSeconds:0.6,
    lookRadians:0.12,targetHp:34,
    targets:[{type:"bug",x:-4,z:2},{type:"bot",x:0,z:-2},
      {type:"bug",x:4,z:2}]},
  /* Item 32 do roadmap (v1.2.3): hit-stop curto ao matar chefão/
     inimigo grande ou com headshot — o dt do frame é escalado por
     2–4 frames (a 60 FPS), sem tocar no passo fixo de física nem
     no input (teclas/mouse continuam lidos; o tempo congelado é
     descartado, sem rajada de catch-up). Com reduced-motion não
     dispara. maxMs limita o encadeamento (escopeta matando vários
     de headshot não vira congelamento longo). */
  hitstop:{bossMs:66,bruteMs:50,headshotMs:33,scale:0.06,maxMs:80},
  /* Item 33 do roadmap (v1.2.3): combo de abates em sequência —
     janela de 4s entre abates (valor histórico, agora nomeado);
     o multiplicador de pontos continua o de sempre. */
  combo:{windowSeconds:4},
  /* Item 33: estatísticas de vida inteira no save (settings.
     lifetime) e precisão por arma. Só as 6 armas entram na
     precisão/favorita; chave de fenda, granada e barril contam
     nos totais de abates, não como "arma". */
  stats:{weaponKinds:["rifle","shotgun","pistol","smg","sniper","launcher"]},
  /* Item 40 do roadmap (v1.2.7): conquistas locais + nome do
     ranking. nameMax = teto do nome/iniciais (estilo arcade);
     toastMs = tempo do aviso discreto ao desbloquear. As
     definições (ACHIEVEMENT_DEFS) ficam na seção 03, junto das
     funções puras de avaliação. */
  achievements:{nameMax:12,toastMs:3400},
  /* Item 41 do roadmap (v1.2.7): controle (Gamepad API) como
     terceira fonte da entrada unificada. deadzone radial dos
     analógicos (mover/mirar), lookSpeed = rad/s no analógico
     direito cheio (antes da sensibilidade própria padSens e da
     redução de ADS), triggerThreshold = ponto em que o gatilho
     analógico conta como apertado, menuRepeatMs = repetição da
     navegação de menu pelo analógico esquerdo. */
  gamepad:{deadzone:0.18,lookDeadzone:0.16,lookSpeed:2.7,
    sensDefault:1,sensMin:0.4,sensMax:2.2,triggerThreshold:0.35,
    menuRepeatMs:230},
  /* Controles personalizáveis (v1.3.0, item 46):
     - keyBindings: tecla principal de cada ação (captura nas
       configurações; conflito TROCA as teclas das duas ações,
       nunca deixa ação sem tecla). Setas (mover), E (cafezinho),
       Esc (pausa) e 1–6 (armas/loja) são secundárias fixas e
       reservadas: não podem ser capturadas. Padrões = teclas
       históricas, então save antigo joga igual.
     - touchLayout: tamanho/opacidade dos botões e posições
       arrastadas em % da tela (layout salvo; retrato/paisagem
       leem o mesmo % e os botões nunca saem da tela).
     - weaponSens: multiplicador de sensibilidade por arma
       (1,00x = histórico), aplicado sobre a sensibilidade geral
       e a de ADS sem bagunçar nenhuma das duas. */
  controls:{
    order:["forward","back","left","right","jump","sprint",
      "reload","grenade","melee","ability","interact","shop",
      "pause","sound"],
    labels:{forward:"Mover pra frente",back:"Mover pra trás",
      left:"Mover pra esquerda",right:"Mover pra direita",
      jump:"Pular (2x = pulo duplo)",sprint:"Correr / dash (tocar)",
      reload:"Recarregar",grenade:"Granada",
      melee:"Chave de fenda",ability:"Cafezinho (câmera lenta)",
      interact:"Elevador",shop:"Loja",pause:"Pausa",sound:"Som"},
    defaults:{forward:"w",back:"s",left:"a",right:"d",jump:" ",
      sprint:"shift",reload:"r",grenade:"g",melee:"v",
      ability:"q",interact:"f",shop:"l",pause:"p",sound:"m"},
    reserved:["escape","enter","tab","arrowup","arrowdown",
      "arrowleft","arrowright","1","2","3","4","5","6","7","8",
      "9","0","e"]
  },
  touch:{scaleDefault:1,scaleMin:0.75,scaleMax:1.35,
    opacityDefault:1,opacityMin:0.35,opacityMax:1,
    buttonIds:["joyBase","btnFire","btnJump","btnDash","btnMelee",
      "btnReload","btnSwap","btnAim","btnPauseT","btnGrenade",
      "btnAbility","btnInteract"]},
  weaponSens:{default:1,min:0.5,max:1.6},
  /* Modo história (v1.3.1, item 49): campanha curta de 5
     capítulos (STORY_CHAPTERS, seção 03) pelos 4 mapas, com
     loja entre capítulos e progresso salvo. Começar num
     capítulo desbloqueado dá uma carga inicial proporcional
     (pontos/granadas/café/reserva), pra retomar sem depender
     do inventário da tentativa anterior. Recordes do Normal,
     ranking da sobrevivência e desafio do dia não são tocados:
     a história guarda progresso e melhor placar próprios,
     separados por dificuldade. */
  story:{chapterCount:5,startingScorePerChapter:650,
    startingGrenadesPerTwoChapters:1,
    startingAbilityPerChapter:10,reserveMulPerChapter:0.35},
  /* Itens 42 e 43 do roadmap (v1.2.8): curva de dificuldade,
     eventos de onda e os três inimigos novos. Balanceamento:
     - Total por onda cresce ~1,6/onda (antes 2/onda) com respiro
       na onda pós-chefão (x0,85, sem evento) e pico na pré-chefão
       (x1,1); chefão a cada 5 continua, com escolta própria.
     - Vida escala +14%/onda até a 8 e +7%/onda depois (teto
       3,1x): menos esponja que os +16% sem teto de antes. O
       perigo vem da composição (pesos abaixo), da velocidade
       (+1,2%/onda, teto +18%) e dos eventos.
     - Ritmo de spawn: abertura normal, pico no meio da fila
       (x0,72) e respiro na cauda (x1,25); o teto de simultâneos
       (caps.enemies) nunca é furado — evento só pode baixar.
     - Eventos a partir da onda 4 (42% das ondas elegíveis, nunca
       em chefão/respiro, nunca repetindo o anterior): enxame
       rápido, só drones, elite (mais vida, vale o dobro, visual
       dourado maior) e bônus de café/pamonha (drops reforçados
       e pickups na largada). No desafio do dia o evento sai da
       mesma seed data+onda da fila (seção 17).
     - Pesos de composição por faixa de onda (somam 100): drone
       da 2, vírus da 3, atirador e explosivo da 4, invisível
       da 6; as faixas tardias trocam bug/robô pelos novos. */
  waves:{
    eventFromWave:4,eventChance:0.42,
    totalBase:6,totalPerWave:1.6,
    bossEscortBase:6,bossEscortPerWave:0.85,
    breathingMul:0.85,peakMul:1.1,eliteScale:1.16,
    hpPerWave:0.14,hpSoftFromWave:8,hpPerWaveLate:0.07,
    hpScaleCap:3.1,bossHpPerWave:0.055,bossHpScaleCap:2.3,
    speedPerWave:0.012,speedScaleCap:1.18,
    spawnBase:1.65,spawnPerWave:0.07,spawnMin:0.62,
    spawnPeakMul:0.72,spawnTailMul:1.25,
    spawnPeakFrom:0.3,spawnPeakTo:0.75,
    weights:[
      {from:1,bug:55,bot:45},
      {from:2,bug:34,bot:46,drone:20},
      {from:3,bug:30,bot:34,drone:20,virus:16},
      {from:4,bug:26,bot:28,drone:18,virus:14,sniper:8,bomber:6},
      {from:6,bug:22,bot:24,drone:17,virus:13,sniper:9,
       bomber:8,ghost:7},
      {from:9,bug:18,bot:20,drone:17,virus:14,sniper:11,
       bomber:10,ghost:10},
      {from:13,bug:15,bot:17,drone:17,virus:15,sniper:13,
       bomber:11,ghost:12}
    ],
    eventOrder:["swarm","drones","elite","bonus"],
    events:{
      swarm:{id:"swarm",icon:"🐜",name:"ENXAME RÁPIDO",
        short:"ENXAME",
        desc:"Muitos bugs fracos e rápidos — metralhadora e escopeta!",
        totalMul:1.4,hpMul:0.8,scoreMul:0.85,speedMul:1.12,
        spawnMul:0.55,cap:11,dropMul:0.8,
        weights:{bug:58,virusMini:24,virus:18}},
      drones:{id:"drones",icon:"🛸",name:"CÉU DE DRONES",
        short:"DRONES",
        desc:"Só drones atirando de longe — cobertura e rifle!",
        totalMul:0.8,hpMul:1,scoreMul:1.15,speedMul:1.05,
        spawnMul:1.1,cap:9,dropMul:1,
        weights:{drone:100}},
      elite:{id:"elite",icon:"👑",name:"ONDA ELITE",
        short:"ELITE",
        desc:"Poucos, dourados, com muito mais vida — valem o dobro!",
        totalMul:0.65,hpMul:1.65,scoreMul:2,speedMul:0.96,
        spawnMul:1.3,cap:7,dropMul:1.4,weights:null},
      bonus:{id:"bonus",icon:"🌽",name:"BÔNUS DE CAFÉ E PAMONHA",
        short:"BÔNUS",
        desc:"Onda leve com drops reforçados: enche a vida e a munição!",
        totalMul:0.6,hpMul:0.85,scoreMul:1,speedMul:0.95,
        spawnMul:1.2,cap:8,dropMul:2.4,
        weights:{bug:45,bot:35,drone:20}}
    }
  },
  /* Inimigos novos (v1.2.8, item 43): parâmetros de comportamento.
     - Atirador de cobertura: para a 13–17m num ponto de cobertura,
       mira 0,75s com laser laranja e bip antes do tiro (orbe mais
       rápido e preciso), reposiciona depois de atirar, ao perder a
       linha de visão ou se o jogador colar nele.
     - Invisível temporário: some por 2,6s (fica um vulto a 13% de
       opacidade, sem barra nem radar), aparece ao atacar, ao chegar
       perto (6,5m) ou ao tomar dano; mira assistida não trava nele
       camuflado, mas o aviso sonoro de inimigo próximo continua.
     - Explosivo: acende o pavio a 2,7m (0,85s de bips e piscadas,
       parado) ou ao morrer (0,9s) e detona em área de 3,8m com
       dano no jogador caindo com a distância (máx. 26 colado, ~7
       no alcance da chave, zero fora do raio): matar no corpo a
       corpo dá tempo de sair andando ou no dash. */
  /* Itens 44 e 45 do roadmap (v1.2.9): upgrades de arma, arma
     rara de chefão e chefão com fases.
     - Upgrades são POR PARTIDA, como o resto da loja (dano geral,
       vida, velocidade): comprados com pontos entre ondas, zeram
       no resetGame e NÃO entram no save — poder permanente
       comprado com a mesma moeda do recorde inflaria placar e
       quebraria a comparação entre partidas/dificuldades. Skin
       continua sendo o item permanente (só visual). Sobrevivência
       não tem loja, então não tem upgrade: lá a fonte de poder é
       a arma rara do chefão. No desafio a loja é normal (upgrade
       vale), só as regras do dia travam o que já travavam.
     - Quatro trilhas por arma, 5 níveis: dano, cadência/recarga,
       pente e reserva/coleta. Preço cresce por nível e por arma
       (precisão/lança mais caros, pistola mais barata).
     - Arma rara: o chefão dropa um núcleo dourado; coletar
       turbina a arma EQUIPADA por 30s (dano +60%, cadência +20%),
       com visual dourado e anúncio. Não é uma 7ª arma: tiros,
       acertos e abates continuam creditados à arma base, então
       precisão por arma e estatísticas não mudam de formato.
     - Chefão com 3 fases por faixa de vida: fase 2 (<=66%) liga
       escudo (dano no corpo -35%) e expõe o ponto fraco
       (cabeça/núcleo +25% além do headshot); fase 3 (<=33%)
       quebra o escudo e entra em fúria (mais rápido, habilidade
       mais frequente, mais orbes/invocações, telegrafo mais
       curto). Sem invulnerabilidade: corpo sempre machuca, só
       rende menos com escudo. Fase depende só da vida — recuar
       não trava nem reseta nada. No telhado (mapa 2, onde o
       chefão da onda 5 estreia) a transição acende o gerador e
       a fúria usa a arena aberta: habilidade ainda mais
       frequente. */
  weaponUpgrades:{
    maxLevel:5,costGrowth:0.85,
    order:["damage","rate","mag","reserve"],
    weaponFactor:{rifle:1,shotgun:1.1,pistol:0.85,smg:1,
      sniper:1.35,launcher:1.3},
    defs:{
      damage:{name:"⚔ Dano",base:350,perLevel:0.10,
        desc:"+10% de dano por nível nesta arma."},
      rate:{name:"⏩ Cadência e recarga",base:320,
        intervalPerLevel:0.07,reloadPerLevel:0.08,
        desc:"Atira 7% mais rápido e recarrega 8% mais rápido por nível."},
      mag:{name:"🧰 Pente maior",base:300,perLevel:0.25,
        desc:"+25% de balas no pente por nível (mín. +1)."},
      reserve:{name:"🎒 Reserva e coleta",base:260,perLevel:0.5,
        desc:"+50% de munição por coleta/café nesta arma, e já enche a reserva na compra."}
    }
  },
  rareWeapon:{durationSeconds:30,damageMul:1.6,intervalMul:0.8,
    dropLifeSeconds:42},
  bossPhases:{
    thresholds:[0.66,0.33],roofAbilityCdMul:0.9,
    params:{
      1:{speedMul:1,abilityCdMul:1,orbBonus:0,summonBonus:0,
        shield:false,bodyMul:1,weakMul:1,telegraphMul:1},
      2:{speedMul:1.14,abilityCdMul:0.82,orbBonus:1,summonBonus:0,
        shield:true,bodyMul:0.65,weakMul:1.25,telegraphMul:0.9},
      3:{speedMul:1.3,abilityCdMul:0.64,orbBonus:2,summonBonus:1,
        shield:false,bodyMul:1,weakMul:1.25,telegraphMul:0.78}
    }
  },
  enemies:{
    sniper:{fromWave:4,desiredDist:14.5,minDist:9,maxShootDist:27,
      aimSeconds:0.75,cooldownMin:2.6,cooldownMax:3.6,
      orbSpeedMul:1.35,orbSpreadMul:0.55,orbDmgMul:1.15,
      repositionSeconds:5,noLosSeconds:1.6},
    ghost:{fromWave:6,cloakSeconds:2.6,visibleSeconds:2.2,
      revealDist:6.5,revealSeconds:1.6,cloakedOpacity:0.13,
      visibleOpacity:0.96,cloakedSpeedMul:1.15},
    bomber:{fromWave:4,fuseRange:2.7,fuseSeconds:0.85,
      deathFuseSeconds:0.9,radius:3.8,playerMaxDmg:26,enemyDmg:125},
    /* IA em equipe (v1.3.3, item 53): papéis coordenados em vez
       de sorteio isolado — tetos por papel na onda viva, flanco
       dividido entre os dois lados, cobertura perto do chefão e
       teto de atacantes corpo a corpo ao mesmo tempo (justiça:
       cerco continua, mas não são 8 mordidas no mesmo frame). */
    team:{caps:{rusher:5,flanker:4,cover:3,shooter:3},
      meleeAttackersMax:3,coverBossRadius:13,
      coverAdvancePressNear:2},
    /* LOD (v1.3.3, item 53): detalhe miúdo (LEDs/anéis) some no
       nível 1, pose simplifica e sombra desliga no nível 2;
       qualidade baixa antecipa os cortes. Chefão nunca entra. */
    lod:{detailDist:17,farDist:28,lowDetailDist:12,lowFarDist:20,
      shadowDist:30,barDist:40},
    /* Oclusão por zonas (v1.3.3, item 53): outro mapa ou atrás
       de parede grossa (sem linha de visão) longe o bastante
       desliga render e reduz o update a 1/3 com dt compensado;
       perto, com visão, marcado, chefão ou pavio aceso volta
       na hora. hideDist/showDist dão histerese anti-pisca. */
    occlusion:{hideDist:15,showDist:12,updateDivisor:3}
  },
  /* PWA opcional (v1.3.3, item 52; index.html de deploy na
     v1.3.4; cenário/diagnóstico na v1.3.6): só quando
     hospedado em http(s) e fora de iframe — o HTML solto
     (file://) e o embutido não buscam manifest nem service
     worker, então o arquivo único continua zero-rede. Os
     arquivos do PWA são gerados pelo build.js ao lado do
     HTML, com start_url em ./index.html (raiz do deploy);
     jogo-fps-3d.html é o mesmo conteúdo (ver src/README.md).
     precache é a lista esperada no cache da versão;
     precacheCritical é o mínimo sem o qual instalar seria
     mascarar pacote incompleto (o service worker falha a
     instalação e registra o diagnóstico); os demais itens
     ausentes também são registrados, mas não derrubam o
     jogo hospedado só com index/manifest/sw. */
  pwa:{manifest:"manifest.webmanifest",serviceWorker:"sw.js",
    cachePrefix:"bug-hunter-",
    precache:["./index.html","./jogo-fps-3d.html",
      "./manifest.webmanifest","./icon-192.png",
      "./icon-512.png"],
    precacheCritical:["./index.html",
      "./manifest.webmanifest"]},
  /* Validação da auditoria (v1.3.6): três cenários de
     performance reproduzíveis, executáveis com ?test=perf
     (e na sequência completa do ?test), sem gameplay novo.
     Cada perfil declara mapa, onda, composição com posição,
     qualidade, resolução/pixelRatio e câmera; o amostrador
     (seção 28) descarta warmupFrames, mede sampleFrames
     frames reais do loop e publica draws por passe,
     triângulos, frame time/FPS e geometrias em
     window.__bugHunterPerfResult. As metas são POR PERFIL:
     menu e chefão têm teto próprio e a onda cheia mantém a
     meta histórica de <250 draws — que segue NÃO fechada no
     pior caso medido (451–511 em Alta, v1.3.0); o resultado
     separa "medição completa" de "meta atingida" pra não
     maquiar esse número. frameTargetMs só é meta em
     aparelho real: em WebGL por software o frame time é
     registrado, mas não prova FPS de aparelho físico.
     Posições são dx em relação ao centro do mapa e z
     absoluto; inimigos/efeitos são repostos no palco a cada
     frame amostrado (velocidade/cooldown travados) pra
     composição não sair de vista durante a medição — é um
     palco de render/update, não uma partida simulada. */
  validation:{
    perf:{warmupFrames:6,sampleFrames:30,timeoutMs:90000,
      profiles:[
      {id:"menu-sem-combate",label:"Menu sem combate",
       map:0,wave:0,quality:"high",
       resolution:{width:1280,height:720,pixelRatio:1},
       camera:{mode:"menu-fixa",position:[24.5,9.5,0],
         lookAt:[0,2.1,0],fov:66},
       composition:[
         {type:"bot",dx:-8,z:-6},{type:"bug",dx:7,z:-9},
         {type:"drone",dx:-4,z:8},{type:"bot",dx:10,z:6},
         {type:"bug",dx:-12,z:3}],
       effects:{orbs:0,particles:0,tracers:0,friendly:0},
       targetDrawCalls:220,targetFrameMs:16.7,
       /* orçamento por subsistema: teto de REGRESSÃO por
          parcela (cena/sombra/pós/arma/inimigos+efeitos).
          v1.4.7 apertou os tetos pros números medidos no
          mesmo protocolo ?test=perf (WebGL por software,
          amostras parciais por timeout): menu 322,1→249,5,
          onda cheia 379→334,5, chefão 334,1→308,8. v1.4.8
          (fatia 2: vidros/barris instanciados + bloom 3 mips)
          mediu no mesmo protocolo, 30/30 amostras: menu
          249,5→219, onda cheia 335,5→269,5 (cena 126→66,
          pós 15→11), chefão 304,9→279,4 — e apertou cena/
          sombra/pós de novo. v1.4.9 (fatia 3: emissivo por
          vértice + batch de escopo do inimigo + papel de
          skin da arma) mediu no mesmo protocolo, 30/30
          amostras, 5/5 passos: menu 219→168, onda cheia
          269,5→199,7 (inim/fx 158→98, arma 20→13) e chefão
          279,4→206,7 — meta de <250 na onda cheia FECHADA,
          dominante segue inimigos/FX (98). Estourar qualquer
          parcela falha o cenário e nomeia o dominante; a
          meta global targetDrawCalls continua separada. */
       drawBudget:{scene:95,shadow:16,post:14,viewmodel:16,
         enemiesFx:60}},
      {id:"onda-cheia-rua-neon",
       label:"Onda cheia no mapa mais pesado (Rua Neon)",
       map:1,wave:12,quality:"high",
       resolution:{width:1280,height:720,pixelRatio:1},
       camera:{mode:"jogador",position:[120,1.62,20],
         yaw:0,pitch:-0.03,fov:75},
       composition:[
         {type:"bug",dx:-7,z:10},{type:"bot",dx:-3.5,z:9},
         {type:"drone",dx:0,z:8},{type:"virus",dx:3.5,z:9},
         {type:"bomber",dx:7,z:10},{type:"bot",dx:-9,z:4},
         {type:"sniper",dx:-5,z:3},{type:"ghost",dx:0,z:2},
         {type:"drone",dx:5,z:3},{type:"brute",dx:9,z:4},
         {type:"bug",dx:0,z:13}],
       effects:{orbs:0,particles:0,tracers:0,friendly:0},
       targetDrawCalls:249,targetFrameMs:16.7,
       /* tetos apertados na v1.4.9 (medido: cena 67,
          sombra 10,7, pós 11, arma 13, inim/fx 98,
          total 199,7); meta <250 FECHADA nesta fatia,
          dominante inimigos/FX */
       drawBudget:{scene:75,shadow:16,post:14,viewmodel:16,
         enemiesFx:110}},
      {id:"chefao-efeitos-projeteis",
       label:"Chefão com efeitos e projéteis",
       map:0,wave:10,quality:"high",
       resolution:{width:1280,height:720,pixelRatio:1},
       camera:{mode:"jogador",position:[0,1.62,13.8],
         yaw:0,pitch:-0.02,fov:75},
       composition:[
         {type:"ceobot",dx:0,z:-2,bossPhase:2},
         {type:"drone",dx:-7,z:2},{type:"drone",dx:7,z:2},
         {type:"bot",dx:-4.5,z:5},{type:"bug",dx:4.5,z:5},
         {type:"sniper",dx:0,z:-7}],
       effects:{orbs:18,particles:240,tracers:12,
         friendly:2},
       targetDrawCalls:320,targetFrameMs:16.7,
       /* tetos apertados na v1.4.9 (medido: cena 86,
          sombra 14, pós 11, arma 13, inim/fx 83;
          total 206,7 dentro da meta própria de 320) */
       drawBudget:{scene:95,shadow:20,post:14,viewmodel:16,
         enemiesFx:95}}
      ]}
  },
  /* Item 23 do roadmap (v1.1.7): clima e hora dinâmicos.
     - Chuva da Rua Neon: intensidade passeia entre min e max, com
       transição suave; o teto de gotas por qualidade continua em
       render.rainDraw (a intensidade só escala dentro dele).
     - Apagão breve a partir da onda fromWave: luzes do mapa caem
       pra lightMul, hemisfério/lua têm piso próprio (nunca preto
       total: mira, radar e letreiros neon continuam legíveis) e a
       lanterna do jogador acende junto. Sem piscar/estroboscópio;
       com reduced-motion as transições ficam mais lentas.
     - Amanhecer: dawn vai de 0 a 1 pelo tempo de partida OU pelas
       ondas (o que vier primeiro) e mistura cor/intensidade da
       lua, do hemisfério, do céu e da névoa a partir da assinatura
       do mapa atual (CONFIG.visual.maps, v1.4.3). Bloom não muda
       com o clima e a exposição é a do mapa: a recalibração da
       v1.0.4 fica intacta. base* abaixo é só o fallback histórico
       do datacenter. */
  /* Item 54, fatia 1 (v1.5.0): extras fora da caixa de menor
     risco. Apresentação é só camada DOM (HUD/toque somem,
     letterbox entra; cena, controles e draws não mudam).
     Modding JSON é declarativo e de sessão: cinco
     multiplicadores validados/clampados, sem código, sem
     save e sem recorde/ranking/história/conquista/replay.
     Fatia 2 (v1.5.1): procedural semeado + workers com
     fallback. O layout da arena (barris/vidros instanciados
     que já existem — zero draw novo) sai da MESMA seed da
     partida: código BH2 reproduz o mesmo layout e o desafio
     do dia usa a data, igual pra todo mundo naquele dia.
     Tutorial e menu ficam no layout original. Candidato que
     encosta em colisor estático, portal, objetivo, elevador
     ou pad de pickup é recusado e o item fica onde nasceu.
     O worker (Blob, single-file) só PRÉ-computa plano de
     onda e layout com as mesmas funções puras serializadas;
     sem worker, com erro ou timeout, o cálculo síncrono
     idêntico assume na hora — gameplay nunca espera rede
     nem thread. Fatia 3 (v1.5.2): coop local de tela
     compartilhada — o segundo técnico entra no mundo como
     avatar visível (setas + . atira + / dash + Enter pula,
     ou o SEGUNDO controle conectado: analógico esquerdo
     move, direito mira, RT atira, B dash, A pula), com
     vida própria, queda e retorno ao lado do P1. Tela
     dividida foi recusada de propósito: dobraria os passes
     de render (~200 draws viram ~400) e quebraria a meta
     fechada na v1.4.9; na tela compartilhada o custo é o
     avatar (11 malhas, só no coop — no solo o grupo fica
     invisível e custa zero). Coop é opt-in de sessão,
     congela no startGame, código BH2 e tutorial ignoram,
     e a partida fica isolada de recorde/ranking/dia/
     história/conquistas/lifetime/comparação/replay/BH2 e
     skin permanente, igual ao mod. Balanceamento declarado:
     inimigo nasce com +35% de vida, ~45% deles miram o P2
     (o resto continua no P1) e a pressão adaptativa desliga. */
  item54:{
    presentation:{key:"f8",letterboxVh:7},
    coop:{maxHp:100,walkSpeed:6.4,sprintSpeed:8.6,
      dashSpeed:16,dashSeconds:0.22,dashCooldown:2.2,
      jumpVelocity:8.2,gravity:22,radius:0.5,
      fireDamage:15,fireInterval:0.16,fireRange:30,
      enemyHpMul:1.35,targetShare:0.45,
      downSeconds:8,respawnHpFrac:0.6,reviveRadius:3.2,
      reviveSpeedMul:3,invulnSeconds:2,
      regenDelay:6,regenPerSecond:2.5,
      keys:{fire:".",dash:"/",jump:"enter"}},
    procedural:{barrelOffset:[1.2,3.4],glassOffset:[0.8,2.2],
      attempts:8,bounds:26.5,portalClear:3.2,
      objectiveClear:3.4,elevatorClear:3.0,padClear:2.2,
      obstaclePad:0.25,placedPad:0.3},
    worker:{timeoutMs:1500,prefetchWaves:2},
    modding:{format:"bug-hunter-mod",version:1,
      maxBytes:32768,nameMax:40,
      limits:{weaponDamage:[0.25,3],enemyHp:[0.25,4],
        enemySpeed:[0.5,1.75],enemyDamage:[0,3],
        score:[0,3]},
      template:{format:"bug-hunter-mod",version:1,
        name:"Arena pesada",
        multipliers:{weaponDamage:1.25,enemyHp:1.5,
          enemySpeed:0.9,enemyDamage:1.1,score:1.5}}}
  },
  weather:{
    baseHemi:0.62,baseMoon:1.65,baseFogDensity:0.0105,
    rain:{startIntensity:0.65,minIntensity:0.35,maxIntensity:1,
      firstChangeSeconds:16,changeMinSeconds:20,changeMaxSeconds:38,
      transitionSeconds:6,announceDelta:0.22},
    blackout:{fromWave:3,firstGapSeconds:50,minGapSeconds:55,
      maxGapSeconds:95,durationSeconds:7,fadeSeconds:1.2,
      lightMul:0.16,hemiMul:0.38,moonMul:0.32,
      flashlightIntensity:90},
    dawn:{seconds:300,waves:7,stage1:0.35,stage2:0.7,
      hemi:0.8,moon:2.05,fogDensity:0.0085}
  }
};

