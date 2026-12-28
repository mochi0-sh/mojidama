'use strict';
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const CHAPTERS=['原初の大地','四季の郷','万里の境','群国の遺産','相克の領域','万象の根源'];
const GRADE_LABEL=['','小1','小2','小3','小4','小5','小6','中学','高校'];
const LINEAGES=['獣','竜','岩','鳥','草木','霊'];
const BASE_ID={'獣':1,'竜':16,'岩':31,'鳥':46,'草木':61,'霊':76};
const INIT_SKILL={'獣':'疾風','竜':'雷鳴','岩':'岩壁','鳥':'風花','草木':'花園','霊':'月影'};
const NUMERIC=/^[一二三四五六七八九十百千万億兆零〇々]+$/;
let CHARS=[],ENEMIES=[],KANJI=[],WORDS=[],WORD_BY_KEY={},KANJI_BY_CHAR={};
let screen='title',researchReady=false;

/* ---------- save ---------- */
const SAVE_KEY='mojidama-save-v1',SET_KEY='mojidama-settings-v1';
function defaultState(){return{
 started:false,tutorialDone:false,advLv:1,advExp:0,stamina:100,staminaAt:Date.now(),shards:100,
 owned:[1],party:[1],charState:{1:{lv:1,exp:0,skills:['疾風'],ult:''}},
 discovered:{'疾風':1,'風花':1,'花園':1,'雷鳴':1,'岩壁':1,'月影':1},trials:[],researcherExp:0,
 kanji:{'学':2,'校':2,'日':3,'月':3,'山':3,'川':3,'田':2,'力':2,'風':2,'花':2,'雨':2,'森':1,'海':1,'空':1,'星':1,'石':2,'鳥':1,'魚':1,'犬':1,'木':3,'火':2,'水':2,'土':2,'金':1,'光':1,'音':1,'心':1,'夢':1,'字':2,'語':1},
 cleared:{},event:{date:'',cave:0,exp:0},lastSave:0};}
let S=defaultState();
try{const raw=localStorage.getItem(SAVE_KEY);if(raw)S=Object.assign(defaultState(),JSON.parse(raw));}catch(e){}
let SET={bgm:0.6,se:0.8,bgmMute:false,seMute:false};
try{Object.assign(SET,JSON.parse(localStorage.getItem(SET_KEY)||'{}'));}catch(e){}
function save(){S.lastSave=Date.now();try{localStorage.setItem(SAVE_KEY,JSON.stringify(S));}catch(e){}}
function saveSet(){try{localStorage.setItem(SET_KEY,JSON.stringify(SET));}catch(e){}}
function hasSave(){return S.started;}
function advNeed(lv){return 60+(lv-1)*20;}
function gainAdvExp(n){S.advExp+=n;let up=false;while(S.advExp>=advNeed(S.advLv)){S.advExp-=advNeed(S.advLv);S.advLv++;S.stamina=100;up=true;}return up;}
function refreshStamina(){const now=Date.now();const gain=Math.floor((now-S.staminaAt)/300000);if(gain>0){S.stamina=Math.min(100,S.stamina+gain);S.staminaAt=now;}}
function todayStr(){const d=new Date();return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate();}
function refreshEvent(){if(S.event.date!==todayStr())S.event={date:todayStr(),cave:0,exp:0};}

/* ---------- audio ---------- */
const BGM_FILES={home:'01_home.mp3',research:'02_research.mp3',chapter:'03_chapter.mp3',stage:'04_stage.mp3',boss:'05_boss.mp3',cave:'06_cave.mp3',exp:'07_exp.mp3'};
let bgmAudio=null,bgmName='';
function playBGM(name){
 if(bgmName===name&&bgmAudio)return;bgmName=name;
 const old=bgmAudio;const a=new Audio('assets/audio/bgm/'+BGM_FILES[name]);a.loop=true;a.volume=0;
 bgmAudio=a;a.play().catch(()=>{});
 const target=SET.bgmMute?0:SET.bgm;let v=0;
 const iv=setInterval(()=>{v+=0.05;if(bgmAudio===a)a.volume=Math.min(target,v);if(old)old.volume=Math.max(0,old.volume-0.05);
  if(v>=1){clearInterval(iv);if(old){old.pause();}}},60);
}
function applyVolume(){if(bgmAudio)bgmAudio.volume=SET.bgmMute?0:SET.bgm;}
function playSE(name,rate=1){if(SET.seMute)return;const a=new Audio('assets/audio/se/'+name+'.mp3');a.volume=SET.se;a.playbackRate=rate;a.play().catch(()=>{});}
document.addEventListener('pointerdown',()=>{if(bgmAudio&&bgmAudio.paused)bgmAudio.play().catch(()=>{});},{once:false});

/* ---------- data load ---------- */
async function loadData(){
 CHARS=await(await fetch('data/chars.json')).json();
 ENEMIES=await(await fetch('data/enemies.json')).json();
 loadResearch();
}
async function loadResearch(){
 try{
  const res=await fetch('data/research.tsv.gz');let text;
  if('DecompressionStream' in window){
   const ds=new DecompressionStream('gzip');
   text=await new Response(res.body.pipeThrough(ds)).text();
  }else{text=await res.text();}
  for(const line of text.split('\n')){
   const p=line.split('\t');if(p.length<3)continue;
   if(p[0]==='K'){const k={k:p[1],g:+p[2],on:p[3],kun:p[4],m:p[5]};KANJI.push(k);KANJI_BY_CHAR[k.k]=k;}
   else if(p[0]==='W'){const w={w:p[1],r:p[2],m:p[3],g:+p[4]};if(NUMERIC.test(w.w))continue;if(w.w==='良行'||w.w==='末行')continue;
    WORDS.push(w);const key=[...w.w].sort().join('');(WORD_BY_KEY[key]=WORD_BY_KEY[key]||[]).push(w);}
  }
  researchReady=true;
  if(screen==='research'||screen==='zukan'||screen==='items')render();
 }catch(e){console.error(e);}
}
function charById(id){return CHARS.find(c=>c.id===id);}
function face(id){return 'assets/face/'+String(id).padStart(2,'0')+'.webp';}
function full(id){return 'assets/full/'+String(id).padStart(2,'0')+'.webp';}
function charState(id){if(!S.charState[id]){const c=charById(id);S.charState[id]={lv:1,exp:0,skills:[INIT_SKILL[c.lineage]],ult:''};}return S.charState[id];}
function stats(id){
 const c=charById(id),st=charState(id);
 const base={'獣':[200,62,40,38,36,58],'竜':[190,58,60,40,44,44],'岩':[260,46,34,66,52,26],'鳥':[170,52,50,34,40,72],'草木':[185,40,58,42,56,42],'霊':[175,38,68,36,58,50]}[c.lineage];
 const stageMult=c.stage==='基本'?1:c.stage==='第一進化'?1.18:c.stage==='第二進化'?1.38:1.45;
 const lvMult=1+(st.lv-1)*0.07;
 const v=base.map(x=>Math.round(x*stageMult*lvMult));
 return{hp:v[0],atk:v[1],mag:v[2],def:v[3],res:v[4],spd:v[5]};
}
function toast(msg){const t=$('#toast');t.textContent=msg;t.classList.add('show');clearTimeout(t._iv);t._iv=setTimeout(()=>t.classList.remove('show'),2400);}
function modal(html){$('#modal').innerHTML='<div class="overlay"><div class="sheet">'+html+'</div></div>';}
function closeModal(){$('#modal').innerHTML='';}
function topbar(){refreshStamina();return '<div class="topbar"><span>冒険者 Lv.'+S.advLv+'</span><span class="expbar"><i style="width:'+Math.min(100,S.advExp/advNeed(S.advLv)*100)+'%"></i></span><span class="sp"></span><span>スタミナ '+S.stamina+'/100</span><span>字片 '+S.shards+'</span></div>';}
function bottomNav(active){
 const items=[['list','字霊一覧','霊'],['zukan','図鑑','図'],['items','所持品','袋'],['settings','設定','設']];
 return '<div class="bottomnav">'+items.map(([k,l,ic])=>'<button class="'+(active===k?'on':'')+'" onclick="go(\''+k+'\')"><span class="kicon">'+ic+'</span><span>'+l+'</span></button>').join('')+'</div>';
}
function go(s){playSE('button');screen=s;render();}
function render(){
 const fn={title:renderTitle,home:renderHome,adventure:renderAdventure,stage:renderStage,battle:renderBattle,
  research:renderResearch,growth:renderGrowth,list:renderList,zukan:renderZukan,items:renderItems,settings:renderSettings}[screen];
 if(fn)fn();
}

/* ---------- title ---------- */
function renderTitle(){
 playBGM('home');
 const cont=hasSave();
 $('#app').innerHTML='<div class="screen"><div class="title-bg"></div><div class="title-wrap">'
 +'<img class="title-logo" src="assets/logo.webp" alt="字霊 もじだま">'
 +'<div class="tagline">漢字を集めて、字霊を育てよう</div>'
 +(cont?'<button class="menu-card" onclick="continueGame()"><span class="kicon verm">続</span><span class="mc-text"><span class="mc-title">つづきから</span><span class="mc-sub">冒険者Lv.'+S.advLv+'・発見した熟語 '+Object.keys(S.discovered).length+'語</span></span></button>'
       :'<button class="menu-card" disabled><span class="kicon grey">続</span><span class="mc-text"><span class="mc-title">つづきから</span><span class="mc-sub">記録はまだない</span></span></button>')
 +'<button class="menu-card" onclick="newGame()"><span class="kicon ink">始</span><span class="mc-text"><span class="mc-title">はじめから</span><span class="mc-sub">最初から冒険を始める</span></span></button>'
 +'<button class="menu-card" onclick="startTutorial()"><span class="kicon green">学</span><span class="mc-text"><span class="mc-title">チュートリアル</span><span class="mc-sub">ステージ1-1で遊び方を覚える</span></span></button>'
 +'<button class="ink-pill" onclick="installHelp()"><span class="kicon small ink">家</span>ホーム画面に追加</button>'
 +'</div></div>';
}
function continueGame(){playSE('button');screen='home';render();}
function newGame(){
 playSE('button');
 if(hasSave()){modal('<h2>はじめから</h2><p>今の記録を消して、最初から始めますか？</p>'
  +'<button class="btn primary" onclick="confirmNewGame()">消して始める</button>'
  +'<button class="btn" onclick="closeModal()">やめる</button>');return;}
 confirmNewGame();
}
function confirmNewGame(){closeModal();S=defaultState();S.started=true;save();startTutorial();}
function installHelp(){
 playSE('button');
 modal('<h2>ホーム画面に追加</h2><p style="text-align:left">追加すると、アプリのように全画面で開けます。更新した内容は開き直すと新しい版に切り替わります。</p>'
 +'<p style="text-align:left"><b>iPhone / iPad（Safari）</b><br>1. 画面下の共有ボタン（□に↑）をタップ<br>2.「ホーム画面に追加」を選ぶ<br>3. 右上の「追加」をタップ</p>'
 +'<p style="text-align:left"><b>Android（Chrome）</b><br>1. 右上のメニュー（⋮）をタップ<br>2.「アプリをインストール」または「ホーム画面に追加」を選ぶ</p>'
 +'<button class="btn" onclick="closeModal()">閉じる</button>');
}

/* ---------- home ---------- */
function renderHome(){
 playBGM('home');refreshStamina();refreshEvent();
 const main=S.party[0]||1,c=charById(main);
 $('#app').innerHTML='<div class="screen">'+topbar()+'<div class="home-bg"></div><div class="home-main">'
 +'<img class="home-chara" src="'+full(main)+'" alt="'+esc(c.name)+'">'
 +'<div class="tagline">'+esc(c.name)+' Lv.'+charState(main).lv+'</div>'
 +'<div class="home-btns">'
 +'<button class="menu-card home-main-btn" id="btn-adventure" onclick="go(\'adventure\')"><span class="kicon verm">冒</span><span class="mc-text"><span class="mc-title">冒険</span><span class="mc-sub">ステージで漢字と字片を集める</span></span></button>'
 +'<button class="menu-card home-sub-btn" id="btn-research" onclick="go(\'research\')"><span class="kicon teal">研</span><span class="mc-text"><span class="mc-title">研究</span><span class="mc-sub">熟語を発見</span></span></button>'
 +'<button class="menu-card home-sub-btn" id="btn-growth" onclick="go(\'growth\')"><span class="kicon green">育</span><span class="mc-text"><span class="mc-title">育成</span><span class="mc-sub">字霊を強く</span></span></button>'
 +'</div></div>'+bottomNav('')+'</div>';
}

/* ---------- adventure ---------- */
let selChapter=1;
function stageKey(ch,st){return ch+'-'+st;}
function stageUnlocked(ch,st){
 if(ch===1&&st===1)return true;
 if(st>1)return !!S.cleared[stageKey(ch,st-1)];
 return !!S.cleared[stageKey(ch-1,5)];
}
function chapterUnlocked(ch){return ch===1||!!S.cleared[stageKey(ch-1,5)];}
function enemyOf(ch,role){return ENEMIES.find(e=>e.ch===ch&&e.role===role)||ENEMIES.find(e=>e.ch===ch);}
function bossRole(ch){return ch===6?'ラスボス':'ボス';}
function renderAdventure(){
 playBGM('chapter');refreshEvent();
 let html='<div class="screen">'+topbar()+'<div class="scroll"><h2>冒険</h2>';
 // events
 const caveOpen=(new Date().getDate()%2===0);
 html+='<div class="card"><b>字片の洞窟</b> <span class="muted">'+(caveOpen?'本日開催・あと'+(2-S.event.cave)+'回':'隔日開催（明日）')+'</span>'
 +'<button class="btn small" '+(caveOpen&&S.event.cave<2?'':'disabled')+' onclick="enterEvent(\'cave\')">入る（スタミナ10）</button></div>';
 html+='<div class="card"><b>経験値ダンジョン</b> <span class="muted">毎日1回・'+(S.event.exp?'本日終了':'挑戦可能')+'</span>'
 +'<button class="btn small" '+(S.event.exp?'disabled':'')+' onclick="enterEvent(\'exp\')">入る（スタミナ15）</button></div>';
 for(let ch=1;ch<=6;ch++){
  const un=chapterUnlocked(ch),boss=enemyOf(ch,bossRole(ch));
  html+='<button class="stagecard '+(un?'':'locked')+'" onclick="selectChapter('+ch+')">'
   +'<img class="'+(un?'':'silhouette')+'" src="'+boss.img+'" alt="">'
   +'<span>第'+ch+'章 '+(un?CHAPTERS[ch-1]:'？？？')+'<br><small class="muted">'+(un?(S.cleared[stageKey(ch,5)]?'クリア済み':'挑戦中'):'第'+(ch-1)+'章クリアで解放')+'</small></span></button>';
 }
 html+='</div>'+bottomNav('')+'</div>';
 $('#app').innerHTML=html;
}
function selectChapter(ch){playSE('button');if(!chapterUnlocked(ch)){toast('第'+(ch-1)+'章クリアで解放');return;}selChapter=ch;screen='stage';render();}
function renderStage(){
 playBGM('chapter');const ch=selChapter;
 let html='<div class="screen">'+topbar()+'<div class="scroll"><h2>第'+ch+'章 '+CHAPTERS[ch-1]+'</h2>';
 for(let st=1;st<=5;st++){
  const un=stageUnlocked(ch,st),boss=enemyOf(ch,st===5?bossRole(ch):st===4?'強敵':'中ボス');
  html+='<button class="stagecard '+(un?'':'locked')+'" onclick="enterStage('+ch+','+st+')">'
   +'<img class="'+(un?'':'silhouette')+'" src="'+boss.img+'" alt="">'
   +'<span>'+ch+'-'+st+' '+(un?esc(boss.name):'？？？')+'<br><small class="muted">'
   +(un?('スタミナ '+(4+ch)+(S.cleared[stageKey(ch,st)]?'・クリア済み':'')):'前のステージクリアで解放')+'</small></span></button>';
 }
 html+='<button class="btn" onclick="go(\'adventure\')">章選択へ戻る</button></div>'+bottomNav('')+'</div>';
 $('#app').innerHTML=html;
}

/* ---------- battle ---------- */
let B=null;
function floorsFor(ch,st){
 const mobs=['雑魚A','雑魚B','雑魚C'];
 const rot=(st-1)%3;const seq=[mobs[rot],mobs[(rot+1)%3],mobs[(rot+2)%3]];
 if(st<=2)return[seq[0],seq[1],seq[2]];
 if(st===3)return[seq[0],seq[1],seq[2],'中ボス'];
 if(st===4)return[seq[0],seq[1],'中ボス','強敵'];
 return[seq[0],seq[1],'中ボス','強敵',bossRole(ch)];
}
function enemyStats(ch,role,st){
 const base={'雑魚A':[100,34],'雑魚B':[85,38],'雑魚C':[115,32],'中ボス':[340,52],'強敵':[460,60],'ボス':[620,68],'ラスボス':[780,76]}[role];
 const hpMult=(1+(ch-1)*0.24)*(1+(st-1)*0.05),atkMult=1+(ch-1)*0.09;
 // early game easing while party is small
 const ease=S.party.length<4?0.75:1;
 return{hp:Math.round(base[0]*hpMult*ease),atk:Math.round(base[1]*atkMult*ease),
  posture:role.startsWith('雑魚')?20:role==='中ボス'?50:role==='強敵'?70:110};
}
function enterStage(ch,st){
 playSE('button');
 if(!stageUnlocked(ch,st)){toast('まだ解放されていない');return;}
 const cost=4+ch;refreshStamina();
 if(S.stamina<cost){toast('スタミナが足りない');return;}
 modal('<h2>'+ch+'-'+st+'</h2><p>スタミナ '+cost+' を使って出発しますか？<br><span class="muted">ダンジョン内では戻れません（リタイアかクリアのみ）</span></p>'
 +'<button class="btn primary" onclick="startBattle('+ch+','+st+',null)">出発する</button>'
 +'<button class="btn" onclick="closeModal()">やめる</button>');
}
function enterEvent(kind){
 playSE('button');refreshEvent();refreshStamina();
 const cost=kind==='cave'?10:15;
 if(S.stamina<cost){toast('スタミナが足りない');return;}
 startBattle(1,kind==='cave'?3:4,kind);
}
function startBattle(ch,st,event){
 closeModal();refreshStamina();refreshEvent();
 const cost=event==='cave'?10:event==='exp'?15:4+ch;
 S.stamina-=cost;S.staminaAt=Date.now();
 if(event==='cave')S.event.cave++;if(event==='exp')S.event.exp=1;
 save();
 const floors=event?['雑魚A','雑魚C',event==='exp'?'強敵':'中ボス']:floorsFor(ch,st);
 B={ch,st,event,floors,floor:0,round:1,moji:6,chain:0,lastChar:'',log:'',busy:false,
  allies:S.party.map(id=>{const s=stats(id);return{id,hp:s.hp,maxHp:s.hp,gauge:30,defending:false};}),
  enemy:null,turnIdx:0};
 setupFloor();screen='battle';render();
}
function setupFloor(){
 const role=B.floors[B.floor],e=enemyOf(B.ch,role),s=enemyStats(B.ch,role,B.st);
 if(B.event==='exp')s.atk*=2;
 B.enemy={...e,role,hp:s.hp,maxHp:s.hp,atk:s.atk,posture:s.posture,maxPosture:s.posture,broken:0,firstTurn:true};
 B.turnIdx=0;B.chain=0;B.lastChar='';
 B.log=(B.floor+1)+'フロア目：'+e.name+' が現れた！';
 playBGM(B.event==='cave'?'cave':B.event==='exp'?'exp':(B.floor===B.floors.length-1&&B.st===5)?'boss':'stage');
}
function aliveAllies(){return B.allies.filter(a=>a.hp>0);}
function currentAlly(){while(B.turnIdx<B.allies.length&&B.allies[B.turnIdx].hp<=0)B.turnIdx++;return B.allies[B.turnIdx];}
function telegraph(){
 const e=B.enemy;if(!e||e.hp<=0)return'';
 const target=aliveAllies()[0];if(!target)return'';
 const isBoss=(e.role==='ボス'||e.role==='ラスボス'||e.role==='強敵');
 if(e.firstTurn&&isBoss)return'大技予告：全体に約'+Math.round(e.atk*1.6)+'ダメージ（防御で1/3）';
 return '予告：'+charById(target.id).name+' に約'+e.atk+'ダメージ';
}
function renderBattle(){
 if(!B){screen='home';render();return;}
 const e=B.enemy,cur=currentAlly();
 const bg='assets/bg/'+B.ch+'-'+Math.min(5,B.st)+'.webp';
 let html='<div class="screen"><div class="battle-bg" style="background-image:url('+bg+')"></div>';
 html+='<div class="topbar"><span>'+(B.event?(B.event==='cave'?'字片の洞窟':'経験値ダンジョン'):B.ch+'-'+B.st)+'</span><span>'+(B.floor+1)+'/'+B.floors.length+'フロア</span><span>ROUND '+B.round+'</span><span class="sp"></span><span class="mana-plate">文字力 '+B.moji+'/10</span><button class="chip" onclick="retire()">リタイア</button></div>';
 if(B.chain>=2)html+='<div class="chain-pill">'+B.chain+'連鎖！</div>';
 html+='<div class="enemy-zone"><div class="enemy-name">'+esc(e.name)+'</div>'
 +'<div class="hpbar"><i style="width:'+Math.max(0,e.hp/e.maxHp*100)+'%"></i></div>'
 +'<div class="posture"><i style="width:'+Math.max(0,e.posture/e.maxPosture*100)+'%"></i></div>'
 +'<img id="enemy-img" class="enemy-img" src="'+e.img+'" alt="'+esc(e.name)+'">'
 +'<div class="telegraph">'+esc(telegraph())+'</div></div>';
 html+='<div class="battle-log">'+esc(B.log)+'</div>';
 html+='<div class="ally-zone"><div class="allies">';
 for(const a of B.allies){
  const c=charById(a.id);
  html+='<div class="ally '+(cur===a?'active':'')+(a.hp<=0?' dead':'')+'"><img src="'+face(a.id)+'" alt="">'
  +'<div>'+esc(c.name)+'</div><div class="hpnum '+(a.hp/a.maxHp<0.3?'low':'')+'">'+Math.max(0,a.hp)+'</div>'
  +'<div class="gauge"><i style="width:'+a.gauge+'%"></i></div></div>';
 }
 html+='</div>';
 if(cur&&!B.busy){
  const c=charById(cur.id),st=charState(cur.id);
  html+='<div style="font-weight:800;margin-top:8px">'+esc(c.name)+' の番（文字力 '+B.moji+'）</div><div class="cmds">'
  +'<button class="btn" onclick="actNormal()">通常攻撃</button>'
  +'<button class="btn" onclick="showSkills()">熟語技</button>'
  +'<button class="btn" onclick="actDefend()">防御</button>'
  +'<button class="btn primary" '+(cur.gauge>=100?'':'disabled')+' onclick="actUlt()">奥義（ゲージ'+Math.floor(cur.gauge)+'）</button>'
  +'</div>';
  const ready=B.allies.filter(a=>a.hp>0&&a.gauge>=75).length;
  if(ready>=2)html+='<button class="btn primary" onclick="actCombined()">合体奥義（'+ready+'体・ゲージ75ずつ）</button>';
 }
 html+='</div></div>';
 $('#app').innerHTML=html;
}
function showDmg(n,color){
 const z=$('.enemy-zone');if(!z)return;
 const d=document.createElement('div');d.className='dmg';d.textContent=n;if(color)d.style.color=color;
 d.style.left=(42+Math.random()*16)+'%';d.style.top='38%';z.appendChild(d);setTimeout(()=>d.remove(),950);
 const img=$('#enemy-img');if(img){img.classList.add('hit');setTimeout(()=>img.classList.remove('hit'),160);}
}
function skillCost(w){return [...w].length;}
function skillPower(w){return [0,60,110,160,220][Math.min(4,[...w].length)];}
function showSkills(){
 const cur=currentAlly(),st=charState(cur.id);
 let html='<h2>'+esc(charById(cur.id).name)+' の熟語技</h2><p class="muted">文字力 '+B.moji+'／末字→頭字で連鎖ボーナス</p>';
 for(const w of st.skills){
  const cost=skillCost(w);
  const chainable=B.lastChar&&w[0]===B.lastChar;
  html+='<button class="btn skill-btn'+(chainable?' chainable':'')+'" '+(B.moji>=cost?'':'disabled')+' onclick="actSkill(\''+esc(w)+'\')"><span>'+esc(w)+'</span><span class="skill-cost">文字力 '+cost+'</span></button>';
 }
 html+='<button class="btn" onclick="closeModal()">戻る</button>';
 modal(html);
}
function dealDamage(base,opts={}){
 const e=B.enemy;let dmg=base;
 if(e.broken>0)dmg*=1.6;
 dmg=Math.max(1,Math.round(dmg));
 e.hp-=dmg;showDmg(dmg,opts.color);
 if(opts.posture){e.posture-=opts.posture;
  if(e.posture<=0&&e.broken<=0&&e.hp>0){
   e.broken=2;playSE('break');
   const pursuit=Math.round(e.maxHp*0.08)+10;e.hp-=pursuit;
   B.log='ブレイク！追撃 '+pursuit+' ダメージ！';showDmg(pursuit,'#f2c14e');
  }}
 return dmg;
}
function afterAction(){
 const e=B.enemy;
 if(e.hp<=0){floorClear();return;}
 B.turnIdx++;
 if(!currentAlly()){enemyPhase();return;}
 render();
}
function actNormal(){
 const cur=currentAlly(),s=stats(cur.id);playSE('attack');
 const dmg=dealDamage(s.atk*0.9,{posture:8});
 cur.gauge=Math.min(100,cur.gauge+5);
 B.log=charById(cur.id).name+' の攻撃！ '+dmg+' ダメージ';
 setTimeout(afterAction,420);renderBattleLog();
}
function actSkill(w){
 closeModal();const cur=currentAlly(),s=stats(cur.id),cost=skillCost(w);
 if(B.moji<cost)return;B.moji-=cost;playSE('attack');
 const isHeal=charById(cur.id).lineage==='草木'&&['花園','慈雨','快癒','蘇生'].includes(w);
 let chainBonus=0;
 if(B.lastChar&&w[0]===B.lastChar){B.chain=Math.min(4,B.chain+1);chainBonus=[0,0,10,25,50][B.chain];playSE('chain',1+B.chain*0.12);}
 else B.chain=1;
 B.lastChar=[...w].pop();
 if(isHeal){
  const amount=Math.round(s.mag*1.2);
  for(const a of aliveAllies())a.hp=Math.min(a.maxHp,a.hp+amount);
  B.log=charById(cur.id).name+' の「'+w+'」！ 味方全体が '+amount+' 回復'+(chainBonus?'（'+B.chain+'連鎖）':'');
  showDmg('+'+amount,'#7ed37e');
 }else{
  const dmg=dealDamage((s.atk+s.mag)/2*skillPower(w)/100+chainBonus,{posture:12+cost*4});
  B.log=charById(cur.id).name+' の「'+w+'」！ '+dmg+' ダメージ'+(chainBonus?'（'+B.chain+'連鎖 +'+chainBonus+'）':'');
 }
 cur.gauge=Math.min(100,cur.gauge+10);
 setTimeout(afterAction,480);renderBattleLog();
}
function actDefend(){
 const cur=currentAlly();playSE('button',0.7);
 cur.defending=true;cur.gauge=Math.min(100,cur.gauge+15);
 B.log=charById(cur.id).name+' は防御している';
 setTimeout(afterAction,360);renderBattleLog();
}
function actUlt(){
 const cur=currentAlly(),s=stats(cur.id),st=charState(cur.id);
 cur.gauge=0;playSE('ult');
 const name=st.ult||'奥義';
 const dmg=dealDamage((s.atk+s.mag)*1.5,{posture:40,color:'#f2c14e'});
 B.log=charById(cur.id).name+' の奥義「'+name+'」！ '+dmg+' ダメージ';
 setTimeout(afterAction,650);renderBattleLog();
}
function actCombined(){
 const ready=B.allies.filter(a=>a.hp>0&&a.gauge>=75);
 if(ready.length<2)return;
 ready.forEach(a=>a.gauge-=75);playSE('ult');
 const power=ready.reduce((sum,a)=>{const s=stats(a.id);return sum+s.atk+s.mag;},0);
 const dmg=dealDamage(power*1.1,{posture:60,color:'#f2c14e'});
 B.log='合体奥義！ '+ready.map(a=>charById(a.id).name).join('＋')+' の連携で '+dmg+' ダメージ';
 B.turnIdx=B.allies.length;
 setTimeout(()=>{if(B.enemy.hp<=0)floorClear();else enemyPhase();},700);renderBattleLog();
}
function renderBattleLog(){const el=$('.battle-log');if(el)el.textContent=B.log;
 const hp=$('.hpbar i');if(hp)hp.style.width=Math.max(0,B.enemy.hp/B.enemy.maxHp*100)+'%';
 const po=$('.posture i');if(po)po.style.width=Math.max(0,B.enemy.posture/B.enemy.maxPosture*100)+'%';}
function enemyPhase(){
 const e=B.enemy;B.busy=true;render();
 setTimeout(()=>{
  const targets=aliveAllies();if(!targets.length){battleLose();return;}
  const isBoss=(e.role==='ボス'||e.role==='ラスボス'||e.role==='強敵');
  if(e.firstTurn&&isBoss){
   playSE('hit',0.8);
   for(const a of targets){
    let dmg=e.atk*1.6;if(a.defending)dmg/=3;
    a.hp-=Math.round(dmg);
   }
   B.log=e.name+' の大技！ 味方全体に大ダメージ';
  }else{
   const t=targets[Math.floor(Math.random()*targets.length)];
   let dmg=e.atk*(0.9+Math.random()*0.2);if(t.defending)dmg/=2;
   dmg=Math.round(dmg);t.hp-=dmg;playSE('hit');
   B.log=e.name+' の攻撃！ '+charById(t.id).name+' に '+dmg+' ダメージ';
  }
  e.firstTurn=false;
  if(e.broken>0){e.broken--;if(e.broken===0)e.posture=e.maxPosture;}
  B.allies.forEach(a=>a.defending=false);
  B.round++;B.moji=Math.min(10,B.moji+3);B.turnIdx=0;B.busy=false;
  if(!aliveAllies().length){battleLose();return;}
  render();
 },650);
}
function floorClear(){
 playSE('clear',1.2);
 if(B.floor<B.floors.length-1){
  B.floor++;B.moji=Math.min(10,B.moji+2);setupFloor();render();return;
 }
 battleClear();
}
function battleClear(){
 const ch=B.ch,st=B.st,event=B.event;
 let shards,exp,advExp;
 if(event==='cave'){shards=75;exp=40;advExp=40;}
 else if(event==='exp'){shards=10;exp=120;advExp=300;}
 else{shards=20+ch*8+st*4;exp=30+ch*12+st*8;advExp=24+ch*10+st*6;}
 S.shards+=shards;
 const advUp=gainAdvExp(advExp);
 // char exp
 for(const a of B.allies){const cs=charState(a.id);cs.exp+=exp;
  while(cs.exp>=cs.lv*40&&cs.lv<S.advLv){cs.exp-=cs.lv*40;cs.lv++;}}
 // kanji drops
 const drops=[];
 if(researchReady){
  const pool=KANJI.filter(k=>k.g<=Math.min(8,ch+1));
  for(let i=0;i<3;i++){const k=pool[Math.floor(Math.random()*pool.length)];S.kanji[k.k]=(S.kanji[k.k]||0)+1;drops.push(k.k);}
 }
 let joined=null;
 if(!event){
  const first=!S.cleared[stageKey(ch,st)];
  S.cleared[stageKey(ch,st)]=1;
  if(first){
   if(ch===1&&st===3)joined=61;       // はなだま
   else if(ch===1&&st===5)joined=16;  // つのだま
   else if(ch===2&&st===5)joined=31;  // いしだま
   else if(ch===3&&st===5)joined=76;  // かげだま
  }
 }
 save();playSE('clear');
 const tut=TUT.active&&!event&&ch===1&&st===1;
 B=null;
 modal('<h2>クリア！</h2><p>字片 +'+shards+'<br>冒険者経験値 +'+advExp+(advUp?'<br><b>冒険者レベルアップ！ Lv.'+S.advLv+'</b>':'')
  +'<br>字霊経験値 +'+exp+(drops.length?'<br>漢字を手に入れた：'+drops.join(' '):'')+'</p>'
  +'<button class="btn primary" onclick="afterClear('+(joined||0)+','+(tut?1:0)+')">OK</button>');
 if(advUp)playSE('levelup');
}
function afterClear(joined,tut){
 closeModal();
 if(joined&&joinChar(joined)){if(tut)tutorialStep('research');return;}
 if(tut){tutorialStep('research');return;}
 screen='adventure';render();
}
function battleLose(){
 playSE('retire');B=null;
 modal('<h2>敗北…</h2><p>字霊たちは力尽きた。育成と研究で強くなって、また挑もう。</p>'
 +'<button class="btn primary" onclick="closeModal();screen=\'home\';render()">ホームへ</button>');
}
function retire(){
 modal('<h2>リタイア</h2><p>報酬なしで戻ります。スタミナは戻りません。</p>'
 +'<button class="btn primary" onclick="confirmRetire()">リタイアする</button>'
 +'<button class="btn" onclick="closeModal()">戦い続ける</button>');
}
function confirmRetire(){closeModal();playSE('retire');B=null;screen='adventure';render();}
function joinChar(id){
 if(S.owned.includes(id))return false;
 S.owned.push(id);charState(id);
 if(S.party.length<4)S.party.push(id);
 save();playSE('discovery');
 const c=charById(id);
 modal('<h2>新しい仲間！</h2><img class="big" src="'+full(id)+'" alt="">'
 +'<h2>'+esc(c.name)+'</h2><p>'+esc(c.origin)+' ― '+esc(c.desc)+'</p>'
 +'<button class="btn primary" onclick="closeModal();screen=\'home\';render()">よろしく！</button>');
 return true;
}

/* ---------- research ---------- */
let R={len:2,grade:1,slots:[],search:''};
function researcherLv(){return 1+Math.floor(Math.sqrt(S.researcherExp/50));}
function researchCost(slots){
 if(slots.length<R.len)return 0;
 const base=slots.reduce((s,k)=>s+3+(KANJI_BY_CHAR[k]?KANJI_BY_CHAR[k].g:1)*2,0);
 return Math.round(base*(R.len===2?1:R.len===3?1.5:2));
}
function renderResearch(){
 playBGM('research');
 let html='<div class="screen">'+topbar()+'<div class="scroll">'
 +'<div class="row"><h2 style="flex:1">研究</h2><span>研究者 Lv.'+researcherLv()+'</span>'
 +'<button class="chip" onclick="go(\'zukan\')">発見 '+Object.keys(S.discovered).length+'語</button></div>';
 if(!researchReady){html+='<p>研究データを読み込み中…</p></div>'+bottomNav('')+'</div>';$('#app').innerHTML=html;return;}
 html+='<div class="chips">'+[2,3,4].map(n=>'<button class="chip '+(R.len===n?'on':'')+'" onclick="R.len='+n+';R.slots=[];render()">'+['','','二字','三字','四字'][n]+'</button>').join('')+'</div>';
 html+='<div class="slots">';
 for(let i=0;i<R.len;i++)html+='<div class="slot '+(R.slots[i]?'filled':'')+'" onclick="R.slots.splice('+i+',1);render()">'+(R.slots[i]||'')+'</div>';
 html+='</div>';
 const cost=researchCost(R.slots);
 html+='<button class="btn primary" '+(R.slots.length===R.len&&S.shards>=cost?'':'disabled')+' onclick="doResearch()">研究する'+(cost?'（字片 '+cost+'）':'')+'</button>';
 html+='<div class="chips">'+[1,2,3,4,5,6,7,8].map(g=>'<button class="chip '+(R.grade===g?'on':'')+'" onclick="R.grade='+g+';render()">'+GRADE_LABEL[g]+'</button>').join('')+'</div>';
 const owned=KANJI.filter(k=>k.g===R.grade&&(S.kanji[k.k]||0)>0);
 if(!owned.length)html+='<p class="muted">この学年の漢字をまだ持っていない。冒険で集めよう。</p>';
 html+='<div class="grid kanjigrid">';
 for(const k of owned){
  const used=R.slots.filter(x=>x===k.k).length;
  html+='<button class="kanjicell '+(used?'sel':'')+'" '+(used>=(S.kanji[k.k]||0)?'disabled':'')+' onclick="pickKanji(\''+k.k+'\')">'+k.k+'<small>×'+S.kanji[k.k]+'</small></button>';
 }
 html+='</div><button class="btn" onclick="go(\'home\')">ホームへ戻る</button></div>'+bottomNav('')+'</div>';
 $('#app').innerHTML=html;
}
function pickKanji(k){playSE('button',1.2);if(R.slots.length<R.len){R.slots.push(k);render();}}
function doResearch(){
 const cost=researchCost(R.slots);
 if(S.shards<cost)return;
 S.shards-=cost;
 const key=[...R.slots].sort().join('');
 const found=(WORD_BY_KEY[key]||[]).filter(w=>[...w.w].length===R.len);
 S.trials.push(R.slots.join(''));
 if(found.length){
  const w=found[0],isNew=!S.discovered[w.w];
  S.discovered[w.w]=1;
  const expGain=[0,0,10,30,60][R.len];S.researcherExp+=expGain;
  const advGain=[0,0,2,5,10][R.len];gainAdvExp(advGain);
  save();playSE(isNew?'discovery':'research_ok');
  const tut=TUT.active&&w.w==='学校';
  modal('<h2>'+(isNew?'新しい熟語を発見！':'研究成功')+'</h2><div class="big-kanji">'+esc(w.w)+'</div>'
  +'<p>'+esc(w.r)+'（'+GRADE_LABEL[w.g]+'）<br>'+esc(w.m)+'</p>'
  +'<p class="muted">研究者経験値 +'+expGain+'／冒険者経験値 +'+advGain+'</p>'
  +'<button class="btn primary" onclick="closeModal();'+(tut?'tutorialStep(\'growth\')':'render()')+'">OK</button>');
 }else{
  save();playSE('button',0.5);
  toast('その組み合わせでは熟語にならなかった…');
  render();
 }
}

/* ---------- growth ---------- */
let G={id:1,tab:'status'};
function evoChildren(id){
 const c=charById(id);
 return CHARS.filter(x=>x.prev===c.name);
}
function evoCondition(c){return c.stage==='第一進化'?10:c.stage==='第二進化'?25:35;}
function renderGrowth(){
 playBGM('home');
 if(!S.owned.includes(G.id))G.id=S.party[0]||1;
 const c=charById(G.id),st=charState(G.id),s=stats(G.id);
 let html='<div class="screen">'+topbar()+'<div class="scroll"><h2>育成</h2>';
 html+='<div class="chips">'+S.owned.filter(id=>charById(id).stage!=='特殊形態'||S.party.includes(id)).slice(0,12).map(id=>
  '<button class="chip '+(G.id===id?'on':'')+'" onclick="G.id='+id+';render()">'+esc(charById(id).name)+'</button>').join('')+'</div>';
 html+='<div style="text-align:center;position:relative"><img src="'+full(G.id)+'" style="height:280px;max-width:90%;object-fit:contain" alt="">'
 +'<div class="tagline" style="display:inline-block">'+esc(c.name)+' Lv.'+st.lv+'／'+c.lineage+'・'+esc(c.type||c.stage)+'</div></div>';
 html+='<div class="chips">'+[['status','ステータス'],['evo','進化'],['skill','スキル']].map(([k,l])=>
  '<button class="chip '+(G.tab===k?'on':'')+'" onclick="G.tab=\''+k+'\';render()">'+l+'</button>').join('')+'</div>';
 if(G.tab==='status'){
  html+='<div class="card">HP '+s.hp+'／攻撃 '+s.atk+'／術力 '+s.mag+'<br>防御 '+s.def+'／抵抗 '+s.res+'／速度 '+s.spd
  +'<br><span class="muted">経験値 '+st.exp+'／レベル上限＝冒険者Lv.'+S.advLv+'</span></div>';
  const cost=20+st.lv*10;
  html+='<button class="btn primary" id="btn-enhance" '+(st.lv>=S.advLv||S.shards<cost?'disabled':'')+' onclick="enhance()">強化する（字片 '+cost+'）</button>';
  if(st.lv>=S.advLv)html+='<p class="muted">冒険者レベルが上限。冒険で冒険者レベルを上げよう。</p>';
 }else if(G.tab==='evo'){
  const kids=evoChildren(G.id);
  if(!kids.length)html+='<p class="muted">これ以上進化しない。</p>';
  html+='<div class="grid" style="grid-template-columns:repeat(3,1fr)">';
  for(const k of kids){
   const owned=S.owned.includes(k.id),cond=evoCondition(k),ok=st.lv>=cond;
   html+='<div class="charcell"><img class="'+(owned?'':'silhouette')+'" src="'+full(k.id)+'" alt="">'
   +'<div>'+(owned?esc(k.name):'？？？')+'</div><div class="muted">'+esc(k.type)+'<br>Lv.'+cond+'で進化</div>'
   +(owned?'<button class="btn small" onclick="G.id='+k.id+';render()">見る</button>'
          :'<button class="btn small primary" '+(ok?'':'disabled')+' onclick="evolve('+k.id+')">進化する</button>')
   +'</div>';
  }
  html+='</div>';
 }else{
  html+='<div class="card"><b>装備中の技</b><br>'+st.skills.map(w=>esc(w)).join('・')+(st.ult?'<br>奥義：'+esc(st.ult):'')+'</div>';
  html+='<p class="muted">発見した熟語をタップで装備（最大4つ）。三字・四字は奥義にも設定できる。</p>';
  const words=Object.keys(S.discovered).sort();
  html+='<div class="chips">'+words.slice(0,120).map(w=>
   '<button class="chip '+(st.skills.includes(w)?'on':'')+'" onclick="toggleSkill(\''+esc(w)+'\')">'+esc(w)+'</button>').join('')+'</div>';
  const ults=words.filter(w=>[...w].length>=3);
  if(ults.length)html+='<p class="muted">奥義に設定：</p><div class="chips">'+ults.slice(0,40).map(w=>
   '<button class="chip '+(st.ult===w?'on':'')+'" onclick="charState(G.id).ult=\''+esc(w)+'\';save();render()">'+esc(w)+'</button>').join('')+'</div>';
 }
 html+='<button class="btn" onclick="go(\'home\')">ホームへ戻る</button></div>'+bottomNav('')+'</div>';
 $('#app').innerHTML=html;
}
function enhance(){
 const st=charState(G.id),cost=20+st.lv*10;
 if(S.shards<cost||st.lv>=S.advLv)return;
 S.shards-=cost;st.lv++;save();playSE('chain',1.3);
 toast(charById(G.id).name+' が Lv.'+st.lv+' になった！');
 if(TUT.active)tutorialStep('done');else render();
}
function evolve(toId){
 const from=G.id,st=charState(from),to=charById(toId);
 modal('<h2>進化</h2><img class="big silhouette" src="'+full(toId)+'" alt="">'
 +'<p>'+esc(charById(from).name)+' が進化しますか？</p>'
 +'<button class="btn primary" onclick="confirmEvolve('+toId+')">進化する</button>'
 +'<button class="btn" onclick="closeModal()">やめる</button>');
}
function confirmEvolve(toId){
 const from=G.id,st=charState(from);
 if(!S.owned.includes(toId))S.owned.push(toId);
 S.charState[toId]={lv:st.lv,exp:st.exp,skills:[...st.skills],ult:st.ult};
 S.party=S.party.map(id=>id===from?toId:id);
 G.id=toId;save();playSE('evolution');
 const c=charById(toId);
 modal('<h2>進化した！</h2><img class="big" src="'+full(toId)+'" alt="">'
 +'<h2>'+esc(c.name)+'</h2><p>'+esc(c.origin)+' ― '+esc(c.desc)+'</p>'
 +'<button class="btn primary" onclick="closeModal();render()">すごい！</button>');
}
function toggleSkill(w){
 const st=charState(G.id);
 if(st.skills.includes(w)){if(st.skills.length>1)st.skills=st.skills.filter(x=>x!==w);}
 else if(st.skills.length<4)st.skills.push(w);
 else{toast('技は4つまで');return;}
 save();playSE('button');render();
}

/* ---------- list ---------- */
let L={lineage:'全'};
function renderList(){
 playBGM('home');
 let html='<div class="screen">'+topbar()+'<div class="scroll"><h2>字霊一覧</h2>';
 html+='<div class="card"><b>編成</b><div class="row">'
 +[0,1,2,3].map(i=>{const id=S.party[i];return '<div class="charcell" style="flex:1">'+(id?'<img src="'+face(id)+'" alt=""><div>'+esc(charById(id).name)+'</div>':'<div style="padding:22px 0" class="muted">未加入</div>')+'</div>';}).join('')
 +'</div></div>';
 html+='<div class="chips">'+['全',...LINEAGES].map(l=>'<button class="chip '+(L.lineage===l?'on':'')+'" onclick="L.lineage=\''+l+'\';render()">'+l+'</button>').join('')+'</div>';
 const list=CHARS.filter(c=>L.lineage==='全'||c.lineage===L.lineage);
 html+='<div class="grid chargrid">';
 for(const c of list){
  const owned=S.owned.includes(c.id);
  html+='<div class="charcell '+(S.party.includes(c.id)?'party':'')+'" '+(owned?'onclick="charDetail('+c.id+')"':'')+'>'
  +'<img class="'+(owned?'':'silhouette')+'" src="'+face(c.id)+'" alt="">'
  +'<div>'+(owned?esc(c.name):'？？？')+'</div><div class="muted">'+(owned?c.lineage+'・'+esc(c.type||c.stage):'未所持')+'</div></div>';
 }
 html+='</div></div>'+bottomNav('list')+'</div>';
 $('#app').innerHTML=html;
}
function charDetail(id){
 const c=charById(id),st=charState(id),s=stats(id),inParty=S.party.includes(id);
 playSE('button');
 modal('<img class="big" src="'+full(id)+'" alt=""><h2>'+esc(c.name)+'</h2>'
 +'<p>'+c.lineage+'・'+esc(c.type||c.stage)+'／Lv.'+st.lv+'<br>'+esc(c.origin)+' ― '+esc(c.desc)+'</p>'
 +'<p>HP '+s.hp+'／攻撃 '+s.atk+'／術力 '+s.mag+'／防御 '+s.def+'／抵抗 '+s.res+'／速度 '+s.spd+'</p>'
 +(inParty?'<button class="btn" onclick="partyRemove('+id+')">編成から外す</button>'
          :'<button class="btn primary" onclick="partyAdd('+id+')">編成に入れる</button>')
 +'<button class="btn" onclick="G.id='+id+';closeModal();go(\'growth\')">育成する</button>'
 +'<button class="btn" onclick="closeModal()">閉じる</button>');
}
function partyRemove(id){
 if(S.party.length<=1){toast('編成は最低1体必要');return;}
 S.party=S.party.filter(x=>x!==id);save();closeModal();render();
}
function partyAdd(id){
 if(S.party.length<4){S.party.push(id);save();closeModal();render();return;}
 modal('<h2>交代する相手を選ぶ</h2>'+S.party.map(pid=>
  '<button class="btn" onclick="partySwap('+pid+','+id+')">'+esc(charById(pid).name)+' と交代</button>').join('')
 +'<button class="btn" onclick="closeModal()">やめる</button>');
}
function partySwap(outId,inId){S.party=S.party.map(x=>x===outId?inId:x);save();playSE('button');closeModal();render();}

/* ---------- zukan / items / settings ---------- */
let Z={len:2,q:''};
function renderZukan(){
 playBGM('research');
 let html='<div class="screen">'+topbar()+'<div class="scroll"><h2>図鑑（発見 '+Object.keys(S.discovered).length+'語）</h2>';
 if(!researchReady){html+='<p>読み込み中…</p></div>'+bottomNav('zukan')+'</div>';$('#app').innerHTML=html;return;}
 html+='<div class="chips">'+[2,3,4].map(n=>'<button class="chip '+(Z.len===n?'on':'')+'" onclick="Z.len='+n+';render()">'+['','','二字','三字','四字'][n]+'</button>').join('')+'</div>';
 html+='<input type="search" placeholder="熟語・読み・意味で検索" value="'+esc(Z.q)+'" oninput="Z.q=this.value;renderZukanList()"><div id="zukan-list"></div>';
 html+='</div>'+bottomNav('zukan')+'</div>';
 $('#app').innerHTML=html;renderZukanList();
}
function renderZukanList(){
 const el=$('#zukan-list');if(!el)return;
 const q=Z.q.trim();
 const kata=q.replace(/[ぁ-ん]/g,c=>String.fromCharCode(c.charCodeAt(0)+0x60));
 const list=WORDS.filter(w=>S.discovered[w.w]&&[...w.w].length===Z.len&&(!q||w.w.includes(q)||w.r.includes(q)||w.r.includes(kata)||w.m.includes(q)))
  .sort((a,b)=>a.r.localeCompare(b.r,'ja'));
 el.innerHTML=list.length?list.slice(0,200).map(w=>'<div class="list-item"><span style="font-size:20px;font-weight:800">'+esc(w.w)+'</span><span>'+esc(w.r)+'（'+GRADE_LABEL[w.g]+'）<br><small class="muted">'+esc(w.m)+'</small></span></div>').join('')
  :'<p class="muted">まだ発見していない。研究で見つけよう。</p>';
}
let I={grade:1};
function renderItems(){
 playBGM('home');
 let html='<div class="screen">'+topbar()+'<div class="scroll"><h2>所持品（漢字）</h2>'
 +'<p>字片 '+S.shards+'／所持漢字 '+Object.keys(S.kanji).length+'種</p>';
 if(!researchReady){html+='<p>読み込み中…</p></div>'+bottomNav('items')+'</div>';$('#app').innerHTML=html;return;}
 html+='<div class="chips">'+[1,2,3,4,5,6,7,8].map(g=>'<button class="chip '+(I.grade===g?'on':'')+'" onclick="I.grade='+g+';render()">'+GRADE_LABEL[g]+'</button>').join('')+'</div>';
 const list=KANJI.filter(k=>k.g===I.grade);
 html+='<div class="grid kanjigrid">';
 for(const k of list){
  const n=S.kanji[k.k]||0;
  html+='<button class="kanjicell" '+(n?'':'disabled')+' onclick="kanjiDetail(\''+k.k+'\')">'+k.k+'<small>'+(n?'×'+n:'未所持')+'</small></button>';
 }
 html+='</div></div>'+bottomNav('items')+'</div>';
 $('#app').innerHTML=html;
}
function kanjiDetail(k){
 const info=KANJI_BY_CHAR[k],n=S.kanji[k]||0,val=2+info.g;
 playSE('button');
 modal('<div class="big-kanji">'+k+'</div><p>'+GRADE_LABEL[info.g]+'／所持 ×'+n
 +'<br>音：'+esc(info.on||'―')+'<br>訓：'+esc(info.kun||'―')+'<br>'+esc(info.m)+'</p>'
 +(n>1?'<button class="btn primary" onclick="convertKanji(\''+k+'\',1)">1つ字片に変換（+'+val+'）</button>'
      +'<button class="btn" onclick="convertKanji(\''+k+'\','+(n-1)+')">余りを全部変換（+'+val*(n-1)+'）</button>':'')
 +'<button class="btn" onclick="closeModal()">閉じる</button>');
}
function convertKanji(k,count){
 const val=2+KANJI_BY_CHAR[k].g;
 S.kanji[k]-=count;S.shards+=val*count;save();playSE('chain',1.4);
 toast('字片 +'+val*count);kanjiDetail(k);
}
function renderSettings(){
 playBGM('home');
 $('#app').innerHTML='<div class="screen">'+topbar()+'<div class="scroll"><h2>設定</h2>'
 +'<div class="card"><b>BGM音量</b> '+Math.round(SET.bgm*100)
 +'<input type="range" min="0" max="100" value="'+Math.round(SET.bgm*100)+'" oninput="SET.bgm=this.value/100;saveSet();applyVolume()">'
 +'<button class="btn small" onclick="SET.bgmMute=!SET.bgmMute;saveSet();applyVolume();render()">'+(SET.bgmMute?'BGMミュート中':'BGMをミュート')+'</button></div>'
 +'<div class="card"><b>効果音音量</b> '+Math.round(SET.se*100)
 +'<input type="range" min="0" max="100" value="'+Math.round(SET.se*100)+'" oninput="SET.se=this.value/100;saveSet()">'
 +'<button class="btn small" onclick="SET.seMute=!SET.seMute;saveSet();render()">'+(SET.seMute?'効果音ミュート中':'効果音をミュート')+'</button></div>'
 +'<div class="card">冒険者 Lv.'+S.advLv+'／発見 '+Object.keys(S.discovered).length+'語／字霊 '+S.owned.length+'体'
 +(S.lastSave?'<br><span class="muted">最終セーブ：'+new Date(S.lastSave).toLocaleString('ja-JP')+'</span>':'')+'</div>'
 +'<button class="btn" onclick="installHelp()">ホーム画面に追加</button>'
 +'<button class="btn" onclick="screen=\'title\';render()">タイトルへ戻る</button>'
 +'<button class="btn primary" onclick="resetData()">データを消す</button>'
 +'</div>'+bottomNav('settings')+'</div>';
}
function resetData(){
 modal('<h2>データを消す</h2><p>セーブデータを全部消しますか？</p>'
 +'<button class="btn primary" onclick="localStorage.removeItem(\''+SAVE_KEY+'\');S=defaultState();closeModal();screen=\'title\';render()">消す</button>'
 +'<button class="btn" onclick="closeModal()">やめる</button>');
}

/* ---------- tutorial ---------- */
let TUT={active:false,step:''};
function startTutorial(){
 playSE('button');
 if(!S.started){S.started=true;save();}
 TUT={active:true,step:'home'};screen='home';render();showTut();
}
function tutSheet(text,nextLabel,nextFn){
 $('#tutorial').innerHTML='<div class="tut-sheet"><p>'+text+'</p><div class="row">'
 +'<button class="btn primary" style="flex:2" onclick="'+nextFn+'">'+nextLabel+'</button>'
 +'<button class="btn" style="flex:1" onclick="skipTutorial()">スキップ</button></div></div>';
}
function showTut(){
 document.querySelectorAll('.highlight').forEach(e=>e.classList.remove('highlight'));
 if(TUT.step==='home'){
  const b=$('#btn-adventure');if(b)b.classList.add('highlight');
  tutSheet('字霊（もじだま）の世界へようこそ！ここがホーム。まずは<b>冒険</b>に出て、漢字と字片を集めよう。','冒険へ','tutorialStep(\'stage\')');
 }else if(TUT.step==='stage'){
  tutSheet('第1章のステージ1-1に挑戦しよう。ダンジョンでは、クリアかリタイアまで戻れないよ。','1-1へ出発','tutorialBattle()');
 }else if(TUT.step==='research'){
  tutSheet('クリアおめでとう！次は<b>研究</b>。漢字を組み合わせて熟語を発見しよう。「学」と「校」を選んでみて。','研究へ','tutorialResearch()');
 }else if(TUT.step==='growth'){
  tutSheet('熟語を発見したね！発見した熟語は字霊の技になる。最後に<b>育成</b>で字霊を強化しよう。','育成へ','tutorialGrowth()');
 }
}
function tutorialStep(step){
 TUT.step=step;
 if(step==='stage'){screen='stage';selChapter=1;render();}
 else if(step==='research'){screen='home';render();}
 else if(step==='growth'){screen='home';render();}
 else if(step==='done'){finishTutorial();return;}
 showTut();
}
function tutorialBattle(){$('#tutorial').innerHTML='';startBattle(1,1,null);
 toast('通常攻撃と熟語技で戦おう。防御も使えるよ');}
function tutorialResearch(){
 R={len:2,grade:1,slots:[],search:''};screen='research';render();
 $('#tutorial').innerHTML='<div class="tut-sheet"><p>「学」と「校」を選んで、研究してみよう。</p><div class="row"><button class="btn" onclick="skipTutorial()">スキップ</button></div></div>';
}
function tutorialGrowth(){
 G={id:S.party[0]||1,tab:'status'};screen='growth';render();
 const b=$('#btn-enhance');if(b)b.classList.add('highlight');
 $('#tutorial').innerHTML='<div class="tut-sheet"><p>「強化する」を押して、字霊を強くしよう。</p><div class="row"><button class="btn" onclick="skipTutorial()">スキップ</button></div></div>';
}
function skipTutorial(){finishTutorial();}
function finishTutorial(){
 TUT.active=false;$('#tutorial').innerHTML='';S.tutorialDone=true;save();
 screen='home';render();
 if(joinChar(46))return; // はねだま
 toast('チュートリアル完了！');
}

/* ---------- init ---------- */
if('serviceWorker' in navigator){navigator.serviceWorker.register('sw.js').catch(()=>{});}
loadData().then(()=>render());
render();
