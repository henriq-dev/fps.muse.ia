/* 03a · armazenamento + regras puras de save/desafio/
   dificuldade/estatisticas/acessibilidade (divisao da
   secao 03 na v1.3.7, sem mudar comportamento: a ordem de
   concatenacao no build.js e a mesma do arquivo unico). */
/* ============ 03 · CONFIGURAÇÕES E SAVE VERSIONADO ============ */
var memStore={};
var storageOK=(function(){
  try{var k="__bh_test__";window.localStorage.setItem(k,"1");
    window.localStorage.removeItem(k);return true;}catch(e){return false;}
})();
function storeGet(key){
  try{
    if(storageOK)return window.localStorage.getItem(key);
  }catch(e){}
  return Object.prototype.hasOwnProperty.call(memStore,key)?memStore[key]:null;
}
function storeSet(key,val){
  memStore[key]=val;
  try{if(storageOK)window.localStorage.setItem(key,val);}catch(e){}
}
/* Ranking da sobrevivência (v1.1.3): funções puras (testáveis fora
   do jogo). sanitize aceita qualquer lixo de save antigo/futuro e
   devolve só entradas válidas, ordenadas e cortadas no teto;
   insert devolve a posição (0-based) da entrada nova, ou -1 se ela
   não entrou no ranking. Ordem: pontos, onda, tempo, abates. */
function rankCompare(a,b){
  return (b.score-a.score)||(b.wave-a.wave)||(b.time-a.time)||(b.kills-a.kills);
}
function sanitizeSurvivalRank(list,maxEntries){
  var out=[];
  if(!Array.isArray(list))return out;
  var scan=Math.min(list.length,CONFIG.save.maxScanEntries);
  for(var i=0;i<scan;i++){
    var r=list[i];
    if(!r||typeof r!=="object")continue;
    var score=Math.floor(+r.score),wave=Math.floor(+r.wave),
      time=Math.floor(+r.time),kills=Math.floor(+r.kills);
    if(!isFinite(score)||score<0)continue;
    out.push({score:Math.min(score,1000000000),
      wave:isFinite(wave)?clamp(wave,1,9999):1,
      time:isFinite(time)?clamp(time,0,604800):0,
      kills:isFinite(kills)?clamp(kills,0,1000000):0,
      /* nome do jogador (v1.2.7, item 40): entrada antiga sem
         nome continua válida, com name vazio (exibe TÉCNICO) */
      name:sanitizePlayerName(r.name),
      difficulty:sanitizeDifficulty(r.difficulty)});
  }
  out.sort(rankCompare);
  return out.slice(0,maxEntries||5);
}
function insertSurvivalRank(rank,entry,maxEntries){
  var max=maxEntries||5;
  var clean=sanitizeSurvivalRank(rank,max);
  var e=sanitizeSurvivalRank([entry],1)[0];
  if(!e)return{rank:clean,position:-1};
  clean.push(e);
  clean.sort(rankCompare);
  var pos=clean.indexOf(e);
  return{rank:clean.slice(0,max),position:pos<max?pos:-1};
}
/* Desafio diário (v1.1.4): funções puras (testáveis fora do jogo).
   A chave é a data LOCAL (AAAA-MM-DD); a seed é FNV-1a com
   finalizador, então a mesma data dá a mesma regra em qualquer
   aparelho, sem rede, e datas vizinhas caem em regras variadas. */
function dailyDateKey(date){
  var m=date.getMonth()+1,d=date.getDate();
  return date.getFullYear()+"-"+(m<10?"0":"")+m+"-"+(d<10?"0":"")+d;
}
function fmtDateKey(key){
  var parts=String(key).split("-");
  return parts.length===3?parts[2]+"/"+parts[1]+"/"+parts[0]:String(key);
}
function dailySeed(key){
  var h=0x811c9dc5,str="bug-hunter:"+key;
  for(var i=0;i<str.length;i++){
    h^=str.charCodeAt(i);
    h=Math.imul(h,0x01000193);
  }
  h^=h>>>16;h=Math.imul(h,0x7feb352d);h^=h>>>15;
  return h>>>0;
}
function dailyRuleForKey(key){
  var rules=CONFIG.daily.rules;
  return rules[dailySeed(key)%rules.length];
}
/* Desafio determinístico (v1.2.5, item 36): funções puras.
   mulberry32 é um PRNG pequeno e rápido: mesma seed, mesma
   sequência de sorteios 0..1 em qualquer aparelho. A seed da onda
   deriva de data+onda (dailySeed com sufixo, então não colide com
   a seed da regra) e NÃO inclui a dificuldade: a fila é a mesma
   pra todo mundo no mesmo dia; a dificuldade continua só nos
   multiplicadores de vida/dano/cura, com recorde separado.
   Quem consome é buildWaveQueue (seção 17), só no modo daily. */
function mulberry32(seed){
  var a=seed>>>0;
  return function(){
    a=(a+0x6D2B79F5)>>>0;
    var t=a;
    t=Math.imul(t^(t>>>15),t|1);
    t^=t+Math.imul(t^(t>>>7),t|61);
    return ((t^(t>>>14))>>>0)/4294967296;
  };
}
function dailyWaveSeed(key,wave){
  var n=Math.max(1,Math.floor(+wave)||1);
  return dailySeed(key+":wave:"+n);
}
function dailyWaveRng(key,wave){
  return mulberry32(dailyWaveSeed(key,wave));
}
/* Desafio assíncrono + replay (v1.3.2, item 50): funções puras.
   Seed da partida: nos modos sem data, a seed é um uint32
   sorteado no startGame (ou vindo do código importado) e o
   plano de cada onda sai de mulberry32(seed+onda), igual ao
   desafio do dia faz com data+onda. O evento anterior é
   recalculado da seed, onda a onda, sem guardar estado. */
function runSeedWaveSeed(seed,wave){
  var n=Math.max(1,Math.floor(+wave)||1);
  return dailySeed("run:"+((+seed)>>>0)+":wave:"+n);
}
function runSeedWaveRng(seed,wave){
  return mulberry32(runSeedWaveSeed(seed,wave));
}
function seededPrevEventId(seed,n){
  var prev="";
  for(var w=CONFIG.waves.eventFromWave;w<n;w++){
    var ev=waveEventFor(w,runSeedWaveRng(seed,w),prev);
    prev=ev?ev.id:"";
  }
  return prev;
}
function challengeModeName(mode){
  return mode==="survival"?"Sobrevivência":
    (mode==="daily"?"Desafio do dia":
      (mode==="story"?"História":"Normal"));
}
/* codec do código de desafio: JSON compacto -> UTF-8 ->
   base64url, com checksum FNV de 6 caracteres. Sem btoa/Buffer:
   o mesmo código é gerado e lido no navegador e no Node do
   autoteste. Formato: BH2.<base64url>.<checksum> */
const CHALLENGE_B64="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
function challengeUtf8Encode(str){
  var bytes=[],i,c;
  for(i=0;i<str.length;i++){
    c=str.charCodeAt(i);
    if(c<0x80)bytes.push(c);
    else if(c<0x800){bytes.push(0xc0|(c>>6),0x80|(c&0x3f));}
    else if(c>=0xd800&&c<=0xdbff&&i+1<str.length){
      var c2=str.charCodeAt(++i);
      var cp=0x10000+((c-0xd800)<<10)+(c2-0xdc00);
      bytes.push(0xf0|(cp>>18),0x80|((cp>>12)&0x3f),
        0x80|((cp>>6)&0x3f),0x80|(cp&0x3f));
    }else bytes.push(0xe0|(c>>12),0x80|((c>>6)&0x3f),
      0x80|(c&0x3f));
  }
  return bytes;
}
function challengeUtf8Decode(bytes){
  var out="",i=0,b,cp;
  while(i<bytes.length){
    b=bytes[i++];
    if(b<0x80)cp=b;
    else if((b&0xe0)===0xc0){
      if(i>=bytes.length)return null;
      cp=((b&0x1f)<<6)|(bytes[i++]&0x3f);
    }else if((b&0xf0)===0xe0){
      if(i+1>=bytes.length)return null;
      cp=((b&0x0f)<<12)|((bytes[i++]&0x3f)<<6)|(bytes[i++]&0x3f);
    }else if((b&0xf8)===0xf0){
      if(i+2>=bytes.length)return null;
      cp=((b&0x07)<<18)|((bytes[i++]&0x3f)<<12)|
        ((bytes[i++]&0x3f)<<6)|(bytes[i++]&0x3f);
    }else return null;
    if(cp>0xffff){
      cp-=0x10000;
      out+=String.fromCharCode(0xd800+(cp>>10),0xdc00+(cp&0x3ff));
    }else out+=String.fromCharCode(cp);
  }
  return out;
}
function challengeB64Encode(bytes){
  var out="",i;
  for(i=0;i<bytes.length;i+=3){
    var a=bytes[i],hasB=i+1<bytes.length,hasC=i+2<bytes.length;
    var b=hasB?bytes[i+1]:0,c=hasC?bytes[i+2]:0;
    out+=CHALLENGE_B64[a>>2]+CHALLENGE_B64[((a&3)<<4)|(b>>4)];
    if(hasB)out+=CHALLENGE_B64[((b&15)<<2)|(c>>6)];
    if(hasC)out+=CHALLENGE_B64[c&63];
  }
  return out;
}
function challengeB64Decode(str){
  if(typeof str!=="string"||!str.length||str.length%4===1)
    return null;
  var bytes=[],acc=0,bits=0,i,v;
  for(i=0;i<str.length;i++){
    v=CHALLENGE_B64.indexOf(str[i]);
    if(v<0)return null;
    acc=(acc<<6)|v;bits+=6;
    if(bits>=8){bits-=8;bytes.push((acc>>bits)&0xff);}
  }
  return bytes;
}
function challengeChecksum(body){
  var h=dailySeed("challenge:"+body).toString(36);
  while(h.length<6)h="0"+h;
  return h.slice(-6);
}
const CHALLENGE_EVENT_KINDS={start:1,wave:1,boss:1,event:1,map:1,
  shop:1,clear:1,bosskill:1,death:1,mission:1,end:1};
function sanitizeChallengeEvents(raw,maxEvents){
  var out=[];
  if(!Array.isArray(raw))return out;
  var max=maxEvents||CONFIG.challenge.maxSummaryEvents;
  var scan=Math.min(raw.length,CONFIG.save.maxScanEntries);
  for(var i=0;i<scan&&out.length<max;i++){
    var e=raw[i];
    if(!Array.isArray(e)||e.length<3)continue;
    var t=+e[0];
    if(!isFinite(t)||t<0||t>86400)continue;
    var kind=String(e[1]||"");
    if(!CHALLENGE_EVENT_KINDS[kind])continue;
    var label=String(e[2]||"")
      .replace(/[\u0000-\u001f\u007f<>&"]/g,"").trim().slice(0,56);
    if(!label)continue;
    out.push([Math.round(t*10)/10,kind,label]);
  }
  out.sort(function(a,b){return a[0]-b[0];});
  return out;
}
/* resumo fiel dos eventos principais pro código: se passar do
   teto, chefão/morte/mapa ficam e o resto entra espaçado —
   nunca inventa evento, só corta os menos importantes */
function summarizeReplayEvents(events,maxEvents){
  var clean=sanitizeChallengeEvents(events,
    CONFIG.challenge.maxEvents);
  var max=maxEvents||CONFIG.challenge.maxSummaryEvents;
  if(clean.length<=max)return clean;
  var keep={},i;
  for(i=0;i<clean.length;i++){
    var k=clean[i][1];
    if(k==="start"||k==="boss"||k==="bosskill"||k==="death"||
       k==="map"||k==="end")keep[i]=true;
  }
  var room=Math.max(0,max-Object.keys(keep).length);
  var rest=[];
  for(i=0;i<clean.length;i++)if(!keep[i])rest.push(i);
  for(i=0;i<room&&rest.length;i++){
    var idx=rest[Math.floor(i*rest.length/Math.max(1,room))];
    keep[idx]=true;
  }
  var out=[];
  for(i=0;i<clean.length;i++)if(keep[i])out.push(clean[i]);
  return out.slice(0,max);
}
function validDateKey(key){
  if(typeof key!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(key))
    return false;
  var y=+key.slice(0,4),m=+key.slice(5,7),d=+key.slice(8,10);
  return y>=2020&&y<=2100&&m>=1&&m<=12&&d>=1&&d<=31;
}
/* normaliza um desafio (forma longa) ou devolve null com o
   motivo em challengeSanitizeError — importar nunca aceita
   modo/dificuldade/seed/meta fora do intervalo em silêncio */
var challengeSanitizeError="";
function sanitizeChallenge(raw){
  challengeSanitizeError="";
  function fail(msg){challengeSanitizeError=msg;return null;}
  if(!raw||typeof raw!=="object"||Array.isArray(raw))
    return fail("o código não traz um desafio reconhecível");
  if(CONFIG.challenge.modes.indexOf(raw.mode)<0)
    return fail("modo de jogo desconhecido neste código");
  if(!CONFIG.difficulty.defs[raw.difficulty])
    return fail("dificuldade desconhecida neste código");
  var out={v:CONFIG.challenge.codeVersion,mode:raw.mode,
    difficulty:raw.difficulty,seed:null,dateKey:"",chapter:0,
    target:{score:0,wave:1,kills:0,time:0},
    name:sanitizePlayerName(raw.name||""),
    events:sanitizeChallengeEvents(raw.events)};
  if(raw.mode==="daily"){
    if(!validDateKey(raw.dateKey))
      return fail("a data do desafio do dia está inválida");
    out.dateKey=raw.dateKey;
    out.seed=dailySeed(raw.dateKey);
  }else{
    var seed=+raw.seed;
    if(!isFinite(seed)||seed<0||seed>4294967295||
       Math.floor(seed)!==seed)
      return fail("a seed da partida está inválida");
    out.seed=seed>>>0;
  }
  if(raw.mode==="story"){
    var ch=Math.floor(+raw.chapter);
    if(!isFinite(ch)||ch<1||ch>STORY_CHAPTERS.length)
      return fail("o capítulo da história está inválido");
    out.chapter=ch;
  }
  var t=raw.target||{};
  var score=Math.floor(+t.score),wave=Math.floor(+t.wave),
    kills=Math.floor(+t.kills),time=Math.floor(+t.time);
  if(!isFinite(score)||score<0||score>1000000000)
    return fail("a meta de pontos está fora do intervalo");
  if(!isFinite(wave)||wave<1||wave>9999)
    return fail("a meta de onda está fora do intervalo");
  if(!isFinite(kills)||kills<0||kills>1000000)
    return fail("a meta de abates está fora do intervalo");
  if(!isFinite(time)||time<0||time>86400)
    return fail("o tempo da meta está fora do intervalo");
  out.target={score:score,wave:wave,kills:kills,time:time};
  return out;
}
function makeChallengeCode(challenge){
  var clean=sanitizeChallenge(challenge);
  if(!clean)return "";
  var payload={v:clean.v,m:clean.mode,d:clean.difficulty,
    t:[clean.target.score,clean.target.wave,clean.target.kills,
      clean.target.time],
    n:clean.name,e:clean.events};
  if(clean.mode==="daily")payload.k=clean.dateKey;
  else payload.s=clean.seed;
  if(clean.mode==="story")payload.c=clean.chapter;
  var body=challengeB64Encode(
    challengeUtf8Encode(JSON.stringify(payload)));
  return CONFIG.challenge.codePrefix+"."+body+"."+
    challengeChecksum(body);
}
function parseChallengeCode(text){
  function fail(error){return{ok:false,error:error};}
  if(typeof text!=="string"||!text.trim())
    return fail("Cole um código de desafio primeiro.");
  var compact=text.replace(/\s+/g,"");
  if(compact.length>CONFIG.challenge.maxCodeChars)
    return fail("Esse código é grande demais pra ser um "+
      "desafio do BUG HUNTER.");
  var parts=compact.split(".");
  if(parts.length!==3||parts[0]!==CONFIG.challenge.codePrefix)
    return fail("Isso não parece um código de desafio do "+
      "BUG HUNTER (ele começa com "+CONFIG.challenge.codePrefix+
      ".). Confira se copiou o código inteiro.");
  if(challengeChecksum(parts[1])!==parts[2].toLowerCase())
    return fail("O código está incompleto ou foi alterado no "+
      "caminho (checksum não bate). Copie de novo, inteiro.");
  var bytes=challengeB64Decode(parts[1]);
  var json=bytes?challengeUtf8Decode(bytes):null;
  if(!json)return fail("Não consegui ler o conteúdo desse código.");
  var payload;
  try{payload=JSON.parse(json);}
  catch(e){return fail("O conteúdo desse código está quebrado.");}
  if(!payload||typeof payload!=="object")
    return fail("O conteúdo desse código está quebrado.");
  if(payload.v!==CONFIG.challenge.codeVersion)
    return fail("Esse código é de uma versão "+
      (+payload.v>CONFIG.challenge.codeVersion?"mais nova":"antiga")+
      " do jogo e esta versão não sabe ler.");
  var t=Array.isArray(payload.t)?payload.t:[];
  var clean=sanitizeChallenge({mode:payload.m,
    difficulty:payload.d,seed:payload.s,dateKey:payload.k,
    chapter:payload.c,name:payload.n,events:payload.e,
    target:{score:t[0],wave:t[1],kills:t[2],time:t[3]}});
  if(!clean)
    return fail("Código recusado: "+challengeSanitizeError+".");
  return{ok:true,challenge:clean};
}
/* meta a bater: pontos mandam; onda/abates/tempo são o
   contexto da partida original */
function challengeTargetMet(challenge,result){
  var target=(challenge&&challenge.target)||
    {score:0,wave:1,kills:0,time:0};
  var score=Math.max(0,Math.floor(+result.score)||0);
  return{met:score>=target.score,score:score,
    targetScore:target.score,diff:score-target.score,
    wave:Math.max(1,Math.floor(+result.wave)||1),
    targetWave:target.wave,
    kills:Math.max(0,Math.floor(+result.kills)||0),
    targetKills:target.kills};
}
/* amostra do replay fantasma:
   [t,mapa,x,y,z,yaw,pitch,vida,arma,pontos,abates].
   Interpola posição/mira entre amostras (yaw pelo arco curto);
   mapa/vida/arma/pontos vêm da amostra mais recente. */
function replaySampleAt(samples,t){
  if(!Array.isArray(samples)||!samples.length)return null;
  var time=Math.max(0,+t||0);
  var lo=0,hi=samples.length-1;
  if(time<=samples[0][0])lo=hi=0;
  else if(time>=samples[hi][0])lo=hi;
  else{
    while(hi-lo>1){
      var mid=(lo+hi)>>1;
      if(samples[mid][0]<=time)lo=mid;else hi=mid;
    }
  }
  var a=samples[lo],b=samples[hi];
  var span=b[0]-a[0];
  var f=span>0?clamp((time-a[0])/span,0,1):0;
  var dyaw=b[5]-a[5];
  while(dyaw>Math.PI)dyaw-=Math.PI*2;
  while(dyaw<-Math.PI)dyaw+=Math.PI*2;
  return{t:time,map:a[1],
    x:a[2]+(b[2]-a[2])*f,y:a[3]+(b[3]-a[3])*f,
    z:a[4]+(b[4]-a[4])*f,yaw:a[5]+dyaw*f,
    pitch:a[6]+(b[6]-a[6])*f,hp:a[7],weapon:a[8],
    score:a[9],kills:a[10]};
}
/* recordes do desafio por data: saneia qualquer lixo de save,
   mantém só os keepDays dias mais recentes (chave ordena por data) */
function sanitizeDailyBest(map,keepDays){
  var out={};
  if(!map||typeof map!=="object"||Array.isArray(map))return out;
  var known={};
  CONFIG.daily.rules.forEach(function(r){known[r.id]=true;});
  Object.keys(map).sort()
    .slice(0,CONFIG.save.maxScanEntries).forEach(function(key){
    if(!/^\d{4}-\d{2}-\d{2}$/.test(key))return;
    var e=map[key];
    if(!e||typeof e!=="object")return;
    var score=Math.floor(+e.score);
    if(!isFinite(score)||score<0)return;
    var wave=Math.floor(+e.wave),kills=Math.floor(+e.kills);
    out[key]={score:Math.min(score,1000000000),
      wave:isFinite(wave)?clamp(wave,1,9999):1,
      kills:isFinite(kills)?clamp(kills,0,1000000):0,
      rule:known[e.rule]?e.rule:"",
      difficulty:sanitizeDifficulty(e.difficulty)};
  });
  var keys=Object.keys(out).sort();
  var keep=keepDays||CONFIG.daily.keepDays;
  while(keys.length>keep){delete out[keys.shift()];}
  return out;
}
/* grava o resultado do dia se for o melhor dele; devolve o mapa
   novo, se foi recorde e qual é o melhor do dia */
function recordDailyBest(map,key,entry,keepDays){
  var clean=sanitizeDailyBest(map,keepDays);
  var prev=clean[key];
  var isBest=!prev||entry.score>prev.score;
  if(isBest){
    var wrap={};wrap[key]=entry;
    clean[key]=sanitizeDailyBest(wrap,1)[key];
    clean=sanitizeDailyBest(clean,keepDays);
  }
  return{map:clean,isBest:isBest,best:clean[key]?clean[key].score:0};
}
/* Dificuldade (v1.2.2): funções puras (testáveis fora do jogo).
   sanitize aceita qualquer lixo de save e cai no padrão; os
   multiplicadores vêm do CONFIG e Normal devolve os valores
   históricos exatos (vida arredondada como sempre, dano integral,
   cura de waveHealBase). */
function sanitizeDifficulty(id){
  return CONFIG.difficulty.defs[id]?id:CONFIG.difficulty.default;
}
function difficultyDef(id){
  return CONFIG.difficulty.defs[sanitizeDifficulty(id)];
}
function scaledEnemyHp(baseHp,hpScale,diffId,pressureLevel){
  return Math.max(1,Math.round(
    baseHp*hpScale*difficultyDef(diffId).enemyHpMul*
    pressureMul(pressureLevel)));
}
function scaledDamageTaken(dmg,diffId,pressureLevel){
  return dmg*difficultyDef(diffId).damageTakenMul*
    pressureMul(pressureLevel);
}
/* Dificuldade por pressão (v1.4.1): regras puras. O nível vive
   em [-1,1] e vira multiplicador 1±CONFIG.pressure.maxMul —
   sem nível (undefined/lixo) o multiplicador é 1 e os valores
   históricos da dificuldade saem idênticos. pressureTarget lê
   só sinais recentes declarados (vida, dano na janela, abates
   por minuto na janela); pressureStep limita a velocidade da
   mudança e a zona morta evita oscilação a cada avaliação.
   Desafio do dia, código BH2 e tutorial nunca têm pressão:
   a fila/meta deles continua determinística e comparável. */
function pressureEnabledFor(mode,hasChallenge,isTutorial){
  if(hasChallenge||isTutorial)return false;
  return mode==="normal"||mode==="survival"||mode==="story";
}
function pressureMul(level){
  var x=isFinite(+level)?clamp(+level,-1,1):0;
  return 1+x*CONFIG.pressure.maxMul;
}
function pressurePercent(level){
  return Math.round((pressureMul(level)-1)*100);
}
function pressureLabel(level){
  var pct=pressurePercent(level);
  if(pct>0)return "pressão +"+pct+"%";
  if(pct<0)return "alívio "+pct+"%";
  return "pressão neutra";
}
function pressureTarget(sample){
  var s=sample||{};
  var runSeconds=isFinite(+s.runSeconds)?+s.runSeconds:0;
  var wave=Math.floor(+s.wave)||1;
  /* entra só depois da graça inicial e da onda 1: começo de
     partida é sempre a dificuldade escolhida, pura */
  if(runSeconds<CONFIG.pressure.graceSeconds||wave<2)return 0;
  var hp=isFinite(+s.hpFrac)?clamp(+s.hpFrac,0,1):1;
  var dmg=isFinite(+s.damageRecent)?Math.max(0,+s.damageRecent):0;
  var kpm=isFinite(+s.killsPerMin)?Math.max(0,+s.killsPerMin):0;
  var target=0;
  /* vida: abaixo da metade pede alívio (mais forte perto de
     zero); vida cheia empurra um pouco pra cima */
  if(hp<0.5)target-=(0.5-hp)/0.5*0.7;
  else if(hp>0.75)target+=(hp-0.75)/0.25*0.35;
  /* dano recente na janela: apanhando muito alivia; janela
     limpa (quase sem dano) autoriza apertar */
  if(dmg>18)target-=Math.min(0.5,(dmg-18)/44);
  else if(dmg<8)target+=0.15*(1-dmg/8);
  /* ritmo de abates só conta no sentido que a vida confirma:
     matando rápido e saudável aperta; matando devagar e
     machucado alivia. Sozinho, não decide nada */
  if(kpm>=14&&hp>0.6)
    target+=0.35*Math.min(1,(kpm-14)/10+0.4);
  else if(kpm<=5&&hp<0.6)target-=0.2;
  return clamp(target,-1,1);
}
function pressureStep(current,target){
  var cur=isFinite(+current)?clamp(+current,-1,1):0;
  var tgt=isFinite(+target)?clamp(+target,-1,1):0;
  var diff=tgt-cur;
  if(Math.abs(diff)<=CONFIG.pressure.deadband)return cur;
  var move=clamp(diff,-CONFIG.pressure.step,CONFIG.pressure.step);
  return clamp(cur+move,-1,1);
}
/* janela deslizante de eventos [tempo,quantidade]: poda o que
   saiu da janela e soma o que ficou (dano e abates usam o
   mesmo formato; abate entra com quantidade 1) */
function pressurePruneEvents(events,now,windowSeconds){
  var list=Array.isArray(events)?events:[];
  var win=isFinite(+windowSeconds)&&+windowSeconds>0
    ?+windowSeconds:CONFIG.pressure.windowSeconds;
  var cutoff=(isFinite(+now)?+now:0)-win;
  return list.filter(function(e){
    return Array.isArray(e)&&isFinite(+e[0])&&+e[0]>=cutoff;
  });
}
function pressureWindowSum(events,now,windowSeconds){
  var total=0;
  pressurePruneEvents(events,now,windowSeconds)
    .forEach(function(e){
      var amount=+e[1];
      if(isFinite(amount)&&amount>0)total+=amount;
    });
  return total;
}
function waveHealAmount(diffId){
  return Math.round(CONFIG.difficulty.waveHealBase*
    difficultyDef(diffId).waveHealMul);
}
/* Recordes separados por dificuldade (v1.2.2): os campos antigos
   (best, survivalRank, dailyBest) são o recorde do Normal e
   continuam sincronizados com ele — save de versão anterior
   carrega igual, e voltar pra uma versão antiga não perde o
   recorde do Normal. Na migração, o Normal é a fusão do mapa novo
   com o campo antigo (maior valor vence), então jogar numa versão
   antiga no meio do caminho também não apaga nada. */
function sanitizeBestByDifficulty(map,legacyBest){
  var out={easy:0,normal:0,hard:0};
  if(map&&typeof map==="object"&&!Array.isArray(map)){
    CONFIG.difficulty.order.forEach(function(id){
      var v=Math.floor(+map[id]);
      if(v===Infinity)out[id]=1000000000;
      else if(isFinite(v)&&v>0)out[id]=Math.min(v,1000000000);
    });
  }
  var legacy=Math.floor(+legacyBest);
  if(isFinite(legacy)&&legacy>out.normal)
    out.normal=Math.min(legacy,1000000000);
  return out;
}
function sanitizeRankByDifficulty(map,legacyRank){
  var out={easy:[],normal:[],hard:[]};
  var max=CONFIG.survival.rankMax;
  if(map&&typeof map==="object"&&!Array.isArray(map)){
    CONFIG.difficulty.order.forEach(function(id){
      out[id]=sanitizeSurvivalRank(map[id],max);
    });
  }
  /* fusão com o ranking antigo (Normal), sem duplicar entrada */
  var merged=sanitizeSurvivalRank(
    out.normal.concat(Array.isArray(legacyRank)?legacyRank:[]),max*2);
  var seen={},dedup=[];
  merged.forEach(function(r){
    var k=r.score+"/"+r.wave+"/"+r.time+"/"+r.kills+"/"+(r.name||"");
    if(seen[k])return;
    seen[k]=true;dedup.push(r);
  });
  out.normal=dedup.slice(0,max);
  return out;
}
function sanitizeDailyByDifficulty(map,legacyDaily){
  var out={easy:{},normal:{},hard:{}};
  var keep=CONFIG.daily.keepDays;
  if(map&&typeof map==="object"&&!Array.isArray(map)){
    CONFIG.difficulty.order.forEach(function(id){
      out[id]=sanitizeDailyBest(map[id],keep);
    });
  }
  var legacy=sanitizeDailyBest(legacyDaily,keep);
  Object.keys(legacy).forEach(function(key){
    if(!out.normal[key]||legacy[key].score>out.normal[key].score)
      out.normal[key]=legacy[key];
  });
  out.normal=sanitizeDailyBest(out.normal,keep);
  return out;
}
/* Feedback rápido + estatísticas (v1.2.3, itens 32 e 33): funções
   puras (testáveis fora do jogo).
   - hit-stop: duração por tipo de abate (0 com reduced-motion),
     extensão com teto e escala do dt enquanto ativo.
   - tom do tiro: fator 1±shotPitchVar a partir de um sorteio 0..1.
   - dica de morte: por último agressor conhecido, com genéricas
     úteis de reserva (escolha determinística por onda+abates).
   - vida inteira: saneamento tolerante (lixo vira 0, teto por
     campo, arma desconhecida ignorada), fusão da partida nos
     totais sem mutar as entradas, arma favorita (abates, depois
     tiros) e precisão com teto de 100% (escopeta acerta vários
     pellets por tiro). */
function hitStopMsFor(kind,reduced){
  if(reduced)return 0;
  if(kind==="boss")return CONFIG.hitstop.bossMs;
  if(kind==="brute")return CONFIG.hitstop.bruteMs;
  if(kind==="headshot")return CONFIG.hitstop.headshotMs;
  return 0;
}
function hitStopUntilAfter(until,now,ms,maxMs){
  if(!(ms>0))return until||0;
  var cap=now+(maxMs||CONFIG.hitstop.maxMs);
  return Math.min(Math.max(until||0,now+ms),cap);
}
function hitStopScale(now,until,scale){
  return now<(until||0)?(scale===undefined?CONFIG.hitstop.scale:scale):1;
}
function shotPitchFactor(r,varAmt){
  var v=varAmt===undefined?CONFIG.audio.shotPitchVar:varAmt;
  var x=isFinite(r)?clamp(r,0,1):0.5;
  return 1+(x*2-1)*v;
}
const DEATH_TIPS={
  bug:"Bug rastejante morde de perto: recue atirando e use o dash (tocar {sprint}) pra abrir distância.",
  bot:"Robô defeituoso aguenta tiro no corpo: mire na cabeça/núcleo, que o headshot dobra o dano.",
  drone:"Drone atira de longe: use cobertura pra quebrar a linha de visão e responda com rifle ou precisão.",
  brute:"BRUTO 404 de perto é morte certa: escopeta na cara, granada ({grenade}) e dash pra sair do alcance.",
  virus:"Vírus replicante se divide em dois ao morrer: mate de longe e já deixe a mira nos mini vírus.",
  virusMini:"Mini vírus é rápido e vem em dupla: metralhadora ou escopeta varrem os dois de uma vez.",
  sniper:"Atirador de cobertura mira com laser laranja antes de atirar: quebre a linha de visão ou avance entre os tiros e cole nele, que ele recua.",
  ghost:"Bug invisível aparece ao atacar, ao chegar perto ou ao tomar dano: ouça o aviso de proximidade, atire no vulto e não deixe ele colar.",
  bomber:"Bug explosivo detona ao morrer com bips de aviso: mate de longe ou saia do raio no dash antes da explosão.",
  megabug:"MEGA BUG RAINHA investe em linha reta: dash pro lado no telegrafo. Com o escudo da fase 2, mire na cabeça — é o ponto fraco.",
  ceobot:"ROBÔ CEO bate no chão e a onda de choque pega quem está no solo: pule ({jump}). Na fase 2 o escudo segura tiro no corpo — núcleo é o ponto fraco.",
  dronemother:"DRONE MÃE solta drones filhos sem parar: limpe os filhos e foque nela. Na fúria da fase 3 ela invoca mais — precisão na cabeça derruba rápido.",
  brutesupreme:"BRUTO SUPREMO: o impacto sísmico se pula, a investida se esquiva com dash. Escudo na fase 2? Cabeça é o ponto fraco. Não fique colado.",
  self:"Você se explodiu: granada e lança-pamonha machucam de perto. Atire de longe, técnico.",
  barrel:"Barril explosivo não perdoa quem fica colado: exploda de longe e use a explosão contra os bugs."
};
const GENERIC_DEATH_TIPS=[
  "Cafezinho ({ability}) em câmera lenta salva na hora do aperto: guarde a carga pra onda cheia.",
  "Pamonha cura 38 de vida: não espere a integridade zerar pra pegar.",
  "Headshot dobra o dano: mire na cabeça ou no núcleo brilhante.",
  "Dash (tocar {sprint}) atravessa o perigo: use pra sair do cerco, não só pra andar rápido.",
  "Recarregue ({reload}) entre os inimigos, não no meio deles: carregador vazio na frente do bug é o clássico."
];
function deathTipFor(attackerType,wave,kills,bindings){
  var tip;
  if(attackerType&&DEATH_TIPS[attackerType])
    tip=DEATH_TIPS[attackerType];
  else{
    var idx=Math.abs(Math.floor(+wave||0)+Math.floor(+kills||0))%
      GENERIC_DEATH_TIPS.length;
    tip=GENERIC_DEATH_TIPS[idx];
  }
  /* v1.3.0: a dica mostra a tecla ATUAL do jogador */
  return applyKeyTokens(tip,bindings);
}
/* Leitura de arena + causa predominante (v1.3.9): regras puras.
   - Dano recebido é somado por fonte durante a partida inteira
     (só o dano efetivo: overkill do golpe fatal não infla a
     fonte que derrubou). Granada/lança próprios viram "self",
     igual ao último agressor; fonte desconhecida vira "unknown"
     e nunca quebra o game over. Empate resolve pela ordem
     declarada, pra resultado determinístico.
   - O texto do objetivo sai daqui (onda/capítulo, evento, modo,
     dificuldade e restantes/intermissão) e o HUD só escreve.
   - Indicador de borda: só fora do campo de visão horizontal,
     teto baixo por tipo e prioridade por perigo/importância —
     forma e distância carregam o sinal, não só a cor. */
const DAMAGE_SOURCE_ORDER=["bug","bot","drone","brute","virus",
  "virusMini","sniper","ghost","bomber","megabug","ceobot",
  "dronemother","brutesupreme","self","barrel","unknown"];
const DAMAGE_SOURCE_LABELS={
  bug:"Bug rastejante",bot:"Robô defeituoso",
  drone:"Drone de vigilância",brute:"BRUTO 404",
  virus:"Vírus replicante",virusMini:"Mini vírus",
  sniper:"Atirador de cobertura",ghost:"Bug invisível",
  bomber:"Bug explosivo",megabug:"MEGA BUG RAINHA",
  ceobot:"ROBÔ CEO 500",dronemother:"DRONE MÃE",
  brutesupreme:"BRUTO 404 SUPREMO",self:"sua própria explosão",
  barrel:"barril explosivo",unknown:"fonte desconhecida"};
function normalizeDamageSource(type){
  if(type==="grenade"||type==="launcher")return "self";
  return DAMAGE_SOURCE_ORDER.indexOf(type)>=0?type:"unknown";
}
function damageSourceLabel(type){
  return DAMAGE_SOURCE_LABELS[normalizeDamageSource(type)];
}
function emptyDamageTakenStats(){
  var out={};
  DAMAGE_SOURCE_ORDER.forEach(function(type){out[type]=0;});
  return out;
}
function recordDamageTaken(stats,type,amount,hpBefore){
  var out=stats&&typeof stats==="object"&&!Array.isArray(stats)
    ?stats:emptyDamageTakenStats();
  var dmg=+amount;
  if(!isFinite(dmg)||dmg<=0)return out;
  var hp=+hpBefore;
  if(isFinite(hp))dmg=Math.min(dmg,Math.max(0,hp));
  if(dmg<=0)return out;
  var key=normalizeDamageSource(type);
  var prev=+out[key];
  out[key]=(isFinite(prev)&&prev>0?prev:0)+dmg;
  return out;
}
function dominantDamageSource(stats){
  var total=0,best=null,bestAmount=0;
  DAMAGE_SOURCE_ORDER.forEach(function(type){
    var amount=stats?+stats[type]:0;
    if(!isFinite(amount)||amount<=0)return;
    total+=amount;
    if(amount>bestAmount){bestAmount=amount;best=type;}
  });
  if(!best||total<=0)return null;
  return{type:best,label:damageSourceLabel(best),
    amount:bestAmount,total:total,share:bestAmount/total};
}
/* Comparação de duas execuções (v1.4.1): resumo comparável da
   partida encerrada, guardado no save (só os 2 mais recentes,
   settings.recentRuns) pra game over/replay mostrarem atual ×
   anterior lado a lado, sem servidor e sem inflar o save —
   amostras do fantasma continuam só em memória. Saneamento no
   mesmo padrão do resto do save: campo lixo cai em limite ou
   padrão, causa/modo/dificuldade só aceitam ids conhecidos e
   resumo vazio (sem tempo, pontos nem abates) não entra. A
   pressão final entra no resumo pra comparação ser honesta:
   partida com alívio/pressão aparece como tal. */
function sanitizeRunSummary(raw){
  if(!raw||typeof raw!=="object"||Array.isArray(raw))return null;
  function intIn(value,min,max){
    var n=Math.floor(+value);
    if(n===Infinity)return max;
    return isFinite(n)?clamp(n,min,max):min;
  }
  var modes=["normal","survival","daily","story"];
  var summary={
    score:intIn(raw.score,0,1000000000),
    wave:intIn(raw.wave,1,9999),
    kills:intIn(raw.kills,0,1000000),
    time:intIn(raw.time,0,604800),
    accuracy:intIn(raw.accuracy,0,100),
    cause:DAMAGE_SOURCE_ORDER.indexOf(raw.cause)>=0?raw.cause:"",
    causeShare:intIn(raw.causeShare,0,100),
    mode:modes.indexOf(raw.mode)>=0?raw.mode:"normal",
    difficulty:sanitizeDifficulty(raw.difficulty),
    died:raw.died===true,
    pressure:intIn(raw.pressure,
      -Math.round(CONFIG.pressure.maxMul*100),
      Math.round(CONFIG.pressure.maxMul*100))};
  if(summary.time<=0&&summary.score<=0&&summary.kills<=0)
    return null;
  if(!summary.cause)summary.causeShare=0;
  return summary;
}
function sanitizeRecentRuns(list){
  var out=[];
  if(!Array.isArray(list))return out;
  list.slice(0,CONFIG.save.maxScanEntries).forEach(function(raw){
    if(out.length>=CONFIG.runCompare.maxRuns)return;
    var summary=sanitizeRunSummary(raw);
    if(summary)out.push(summary);
  });
  return out;
}
function pushRecentRun(list,summary){
  var clean=sanitizeRunSummary(summary);
  var out=clean?[clean]:[];
  sanitizeRecentRuns(list).forEach(function(prev){
    if(out.length<CONFIG.runCompare.maxRuns)out.push(prev);
  });
  return out;
}
function buildRunSummary(input){
  var s=input||{};
  var fired=Math.max(0,Math.floor(+s.shotsFired)||0);
  var hit=Math.max(0,Math.floor(+s.shotsHit)||0);
  var dominant=s.dominant&&typeof s.dominant==="object"
    ?s.dominant:null;
  return sanitizeRunSummary({
    score:s.score,wave:s.wave,kills:s.kills,time:s.time,
    accuracy:fired?Math.min(100,Math.round(hit/fired*100)):0,
    cause:dominant?dominant.type:"",
    causeShare:dominant?Math.round(
      clamp(+dominant.share||0,0,1)*100):0,
    mode:s.mode,difficulty:s.difficulty,died:!!s.died,
    pressure:pressurePercent(s.pressureLevel)});
}
/* deltas puros da comparação: linhas numéricas com diferença
   assinada + causa predominante dos dois lados (rótulo sai de
   DAMAGE_SOURCE_LABELS, nunca de texto livre do save) */
function compareRunSummaries(current,previous){
  var cur=sanitizeRunSummary(current);
  var prev=sanitizeRunSummary(previous);
  if(!cur||!prev)return null;
  function row(key,label){
    return{key:key,label:label,current:cur[key],
      previous:prev[key],delta:cur[key]-prev[key]};
  }
  return{current:cur,previous:prev,
    rows:[row("score","Pontos"),row("wave","Onda"),
      row("time","Tempo"),row("accuracy","Precisão"),
      row("kills","Abates")],
    causeCurrent:cur.cause?damageSourceLabel(cur.cause):"",
    causePrevious:prev.cause?damageSourceLabel(prev.cause):""};
}
function objectiveHudLines(state){
  var s=state||{};
  var wave=Math.max(1,Math.floor(+s.wave)||1);
  var headline;
  if(s.runMode==="story"){
    var chapters=Math.max(1,Math.floor(+s.chapters)||1);
    var chapter=clamp(Math.floor(+s.chapter)||1,1,chapters);
    headline="CAPÍTULO "+chapter+"/"+chapters+" · ONDA "+wave+
      " · HISTÓRIA";
  }else{
    headline="ONDA "+wave;
    if(s.runMode==="survival")headline+=" · SOBREVIVÊNCIA";
    else if(s.runMode==="daily")headline+=" · DESAFIO DO DIA";
  }
  if(s.eventShort)
    headline+=" · "+(s.eventIcon?s.eventIcon+" ":"")+
      String(s.eventShort).toUpperCase();
  if(s.difficultyName)
    headline+=" · "+String(s.difficultyName).toUpperCase();
  var intermission=+s.intermission||0;
  var detail=intermission>0
    ?(s.runMode==="story"?"LOJA DO CAPÍTULO EM ":"PRÓXIMA ONDA EM ")+
      Math.ceil(intermission)+"s"
    :"INIMIGOS RESTANTES: "+Math.max(0,Math.floor(+s.left)||0);
  return{headline:headline,detail:detail};
}
/* rumo relativo: 0 = à frente, positivo = à direita do jogador
   (frente = (-sin,-cos), direita = (cos,-sin), seção 18) */
function relativeBearing(dx,dz,yaw){
  var sin=Math.sin(yaw||0),cos=Math.cos(yaw||0);
  var forward=-dx*sin-dz*cos;
  var right=dx*cos-dz*sin;
  return Math.atan2(right,forward);
}
function halfHorizontalFov(verticalDeg,aspect){
  var v=clamp(+verticalDeg||75,20,140)*Math.PI/180;
  var a=isFinite(+aspect)&&+aspect>0?+aspect:16/9;
  return Math.atan(Math.tan(v/2)*a);
}
function edgeMarkerLayout(rel,dist,halfFov,viewport,range){
  var vp=viewport||{};
  var width=Math.max(120,+vp.width||1280);
  var height=Math.max(120,+vp.height||720);
  var insetX=clamp(+vp.insetX||48,24,width/2-10);
  var insetTop=clamp(+vp.insetTop||96,24,height/2-10);
  var insetBottom=clamp(+vp.insetBottom||96,24,height/2-10);
  var angle=isFinite(+rel)?+rel:0;
  var limit=(isFinite(+halfFov)?+halfFov:0.9)-
    CONFIG.hud.edge.fovMarginRad;
  var maxRange=isFinite(+range)&&+range>0?+range:
    CONFIG.hud.edge.threatRange;
  var d=isFinite(+dist)?+dist:Infinity;
  var visible=Math.abs(angle)>limit&&d<=maxRange&&d>0.4;
  var dirX=Math.sin(angle),dirY=-Math.cos(angle);
  var cx=width/2,cy=height/2;
  var boundX=Math.max(10,cx-insetX);
  var boundTop=Math.max(10,cy-insetTop);
  var boundBottom=Math.max(10,height-insetBottom-cy);
  var scale=Infinity;
  if(Math.abs(dirX)>0.001)scale=Math.min(scale,boundX/Math.abs(dirX));
  if(dirY<-0.001)scale=Math.min(scale,boundTop/Math.abs(dirY));
  if(dirY>0.001)scale=Math.min(scale,boundBottom/dirY);
  if(!isFinite(scale))scale=Math.min(boundX,boundTop);
  var closeness=clamp(1-d/maxRange,0,1);
  return{visible:visible,x:cx+dirX*scale,y:cy+dirY*scale,
    angleDeg:angle*180/Math.PI,
    opacity:0.58+closeness*0.37,closeness:closeness};
}
function threatMarkerPriority(c){
  if(!c)return 0;
  var base=10;
  if(c.boss)base=100;
  else if(c.elite)base=72;
  else if(c.marked)base=66;
  else if(c.type==="sniper")base=58;
  else if(c.type==="bomber")base=54;
  else if(c.type==="ghost")base=50;
  else if(c.type==="brute"||c.type==="brutesupreme")base=46;
  else if(c.type==="drone"||c.type==="dronemother")base=34;
  var range=(c.boss||c.elite||c.marked)
    ?CONFIG.hud.edge.priorityRange:CONFIG.hud.edge.threatRange;
  var dist=isFinite(+c.dist)?+c.dist:range;
  return base+clamp(1-dist/range,0,1)*24;
}
function pickupMarkerImportance(type,state){
  var s=state||{};
  if(type==="rare")return 100;
  if(type==="piece")
    return s.missionType==="collect"&&!s.missionDone?88:0;
  if(type==="pamonha"){
    var maxHp=+s.maxHp>0?+s.maxHp:100;
    return (+s.hp||0)<=maxHp*CONFIG.hud.edge.lowHpRatio?76:0;
  }
  if(type==="coffee"){
    var lowAmmo=isFinite(+s.ammoRatio)&&
      +s.ammoRatio<=CONFIG.hud.edge.lowAmmoRatio;
    var lowAbility=(+s.abilityCharge||0)<
      CONFIG.hud.edge.lowAbility;
    return lowAmmo||lowAbility?62:0;
  }
  return 0;
}
function pickupMarkerGlyph(type){
  if(type==="rare")return "★";
  if(type==="piece")return "◆";
  if(type==="pamonha")return "✚";
  return "☕";
}
function selectEdgeMarkers(candidates,maxThreats,maxPickups){
  var list=(Array.isArray(candidates)?candidates:[]).filter(
    function(c){return c&&c.visible!==false&&
      isFinite(+c.priority)&&+c.priority>0;});
  list.sort(function(a,b){
    if(b.priority!==a.priority)return b.priority-a.priority;
    return (+a.dist||0)-(+b.dist||0);
  });
  var threats=0,pickups=0,out=[];
  var capT=maxThreats===undefined?CONFIG.hud.edge.maxThreats:maxThreats;
  var capP=maxPickups===undefined?CONFIG.hud.edge.maxPickups:maxPickups;
  for(var i=0;i<list.length;i++){
    if(list[i].kind==="pickup"){
      if(pickups>=capP)continue;
      pickups++;
    }else{
      if(threats>=capT)continue;
      threats++;
    }
    out.push(list[i]);
  }
  return out;
}
function emptyWeaponStats(){
  var out={};
  CONFIG.stats.weaponKinds.forEach(function(kind){
    out[kind]={shots:0,hits:0,kills:0};
  });
  return out;
}
function statCount(v,cap){
  var n=Math.floor(+v);
  return isFinite(n)&&n>0?Math.min(n,cap):0;
}
function sanitizeMapsVisited(raw){
  var out=[];
  if(Array.isArray(raw))raw.slice(0,CONFIG.save.maxScanEntries)
    .forEach(function(m){
    m=Math.floor(+m);
    if(m>=0&&m<=3&&out.indexOf(m)<0)out.push(m);
  });
  return out.sort(function(a,b){return a-b;});
}
function sanitizeLifetime(raw){
  var out={games:0,kills:0,headshots:0,playSeconds:0,bestWave:0,
    bestCombo:0,weapons:emptyWeaponStats(),
    /* contadores das conquistas (v1.2.7, item 40): save antigo
       sem os campos começa do zero — nada é inventado do passado;
       o que o save antigo prova vem de lifetime/recordes/ranking/
       desafio/skins na avaliação retroativa (seção 03) */
    bossKills:0,wavesCleared:0,dailyGames:0,survivalGames:0,
    hardBestWave:0,survivalBestWave:0,mapsVisited:[]};
  if(!raw||typeof raw!=="object"||Array.isArray(raw))return out;
  out.games=statCount(raw.games,1000000);
  out.kills=statCount(raw.kills,100000000);
  out.headshots=statCount(raw.headshots,100000000);
  out.playSeconds=statCount(raw.playSeconds,100000000);
  out.bestWave=statCount(raw.bestWave,9999);
  out.bestCombo=statCount(raw.bestCombo,99999);
  out.bossKills=statCount(raw.bossKills,1000000);
  out.wavesCleared=statCount(raw.wavesCleared,1000000);
  out.dailyGames=statCount(raw.dailyGames,1000000);
  out.survivalGames=statCount(raw.survivalGames,1000000);
  out.hardBestWave=statCount(raw.hardBestWave,9999);
  out.survivalBestWave=statCount(raw.survivalBestWave,9999);
  out.mapsVisited=sanitizeMapsVisited(raw.mapsVisited);
  if(raw.weapons&&typeof raw.weapons==="object"&&
     !Array.isArray(raw.weapons)){
    CONFIG.stats.weaponKinds.forEach(function(kind){
      var w=raw.weapons[kind];
      if(!w||typeof w!=="object")return;
      out.weapons[kind]={
        shots:statCount(w.shots,100000000),
        hits:statCount(w.hits,100000000),
        kills:statCount(w.kills,100000000)};
    });
  }
  return out;
}
/* funde o resultado de uma partida (mesmo formato, sem games:
   partida é contada no startGame) nos totais; devolve objeto novo */
function mergeLifetime(life,run){
  var base=sanitizeLifetime(life),add=sanitizeLifetime(run);
  var out={games:base.games+add.games,
    kills:base.kills+add.kills,
    headshots:base.headshots+add.headshots,
    playSeconds:base.playSeconds+add.playSeconds,
    bestWave:Math.max(base.bestWave,add.bestWave),
    bestCombo:Math.max(base.bestCombo,add.bestCombo),
    weapons:emptyWeaponStats(),
    bossKills:base.bossKills+add.bossKills,
    wavesCleared:base.wavesCleared+add.wavesCleared,
    dailyGames:base.dailyGames+add.dailyGames,
    survivalGames:base.survivalGames+add.survivalGames,
    hardBestWave:Math.max(base.hardBestWave,add.hardBestWave),
    survivalBestWave:Math.max(base.survivalBestWave,
      add.survivalBestWave),
    mapsVisited:sanitizeMapsVisited(
      base.mapsVisited.concat(add.mapsVisited))};
  CONFIG.stats.weaponKinds.forEach(function(kind){
    out.weapons[kind]={
      shots:base.weapons[kind].shots+add.weapons[kind].shots,
      hits:base.weapons[kind].hits+add.weapons[kind].hits,
      kills:base.weapons[kind].kills+add.weapons[kind].kills};
  });
  return sanitizeLifetime(out);
}
function favoriteWeapon(weapons){
  var best=null,bestKills=0,bestShots=0;
  if(!weapons||typeof weapons!=="object")return null;
  CONFIG.stats.weaponKinds.forEach(function(kind){
    var w=weapons[kind];
    if(!w)return;
    var k=statCount(w.kills,100000000),sh=statCount(w.shots,100000000);
    if(k>bestKills||(k===bestKills&&k>0&&sh>bestShots)){
      best=kind;bestKills=k;bestShots=sh;
    }
  });
  if(best)return best;
  /* sem abate ainda: favorita é a mais disparada, se houver tiro */
  CONFIG.stats.weaponKinds.forEach(function(kind){
    var w=weapons[kind];
    if(!w)return;
    var sh=statCount(w.shots,100000000);
    if(sh>bestShots){best=kind;bestShots=sh;}
  });
  return best;
}
function weaponAccuracy(shots,hits){
  shots=statCount(shots,100000000);hits=statCount(hits,100000000);
  if(shots<=0)return 0;
  return Math.min(100,Math.round(hits/shots*100));
}
/* combo (v1.2.3): estado {count,timer,best}; abate renova a
   janela e registra o maior combo da partida; o avanço zera a
   contagem quando a janela fecha (best fica). */
function comboRegisterKill(state,windowSeconds){
  state.count++;
  state.timer=windowSeconds===undefined
    ?CONFIG.combo.windowSeconds:windowSeconds;
  if(state.count>state.best)state.best=state.count;
  return state;
}
function comboAdvance(state,dt){
  if(state.timer>0){
    state.timer-=dt;
    if(state.timer<=0){state.timer=0;state.count=0;}
  }
  return state;
}
/* Acessibilidade de mira (v1.2.4, item 34): funções puras
   (testáveis fora do jogo).
   - sanitizeAdsSens: lixo de save cai no padrão 1,00x; valor
     válido é limitado à faixa do controle.
   - adsLookFactor: 1 fora do ADS (multiplicador não vaza pra
     mira livre), adsBaseFactor*multiplicador no ADS cheio e
     transição suave no meio — com 1,00x é o 1-0,45*adsAmount
     histórico.
   - paleta: um caminho só pros dois modos; a mira do preset só
     sobrepõe a exibição, nunca apaga settings.chColor. */
function sanitizeAdsSens(v){
  var n=+v;
  if(!isFinite(n)||n<=0)return CONFIG.accessibility.adsSensDefault;
  return clamp(n,CONFIG.accessibility.adsSensMin,
    CONFIG.accessibility.adsSensMax);
}
function adsLookFactor(adsAmount,adsSens){
  var a=clamp(isFinite(+adsAmount)?+adsAmount:0,0,1);
  var full=CONFIG.accessibility.adsBaseFactor*sanitizeAdsSens(adsSens);
  return 1-a*(1-full);
}
function accessibilityPalette(colorblind){
  return colorblind?CONFIG.accessibility.colorblind
    :CONFIG.accessibility.normal;
}
function crosshairColorFor(colorId,colorblind){
  var preset=accessibilityPalette(colorblind).crosshair;
  if(preset)return preset;
  return CONFIG.crosshair.colors[colorId]||
    CONFIG.crosshair.colors[CONFIG.crosshair.colorDefault];
}
function enemyBarColorHex(pct,marked,colorblind){
  var pal=accessibilityPalette(colorblind);
  if(marked)return pal.marked;
  var p=clamp(isFinite(+pct)?+pct:1,0,1);
  return p>0.55?pal.enemyHigh:(p>0.28?pal.enemyMid:pal.enemyLow);
}
function pickupMarkerColorHex(type,colorblind){
  var pal=accessibilityPalette(colorblind);
  return pal.pickupGlow[type]!==undefined?pal.pickupGlow[type]
    :pal.pickupGlow.coffee;
}
function radarEnemyColor(type,colorblind){
  var pal=accessibilityPalette(colorblind);
  if(type==="brute")return pal.radarBrute;
  if(type==="virus"||type==="virusMini")return pal.radarVirus;
  if(type==="sniper")return pal.radarSniper;
  if(type==="ghost")return pal.radarGhost;
  if(type==="bomber")return pal.radarBomber;
  return pal.radarEnemy;
}

