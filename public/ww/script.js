/* ══════════════════════════════════
   役職データ
══════════════════════════════════ */
const ROLES=[
  {id:"villager",name:"村人",    team:"village",icon:"🏘️",desc:"特殊能力なし。昼の議論で人狼を見つけよう。"},
  {id:"seer",    name:"占い師",  team:"village",icon:"🔮",desc:"毎夜1人を占い、人狼かどうかだけを知る（大狼・狂人・狂信者・妖狐は「人狼ではない」と出る）。妖狐を占うと、その妖狐は死亡する。"},
  {id:"medium",  name:"霊媒師",  team:"village",icon:"👁️",desc:"処刑された人が人狼だったかどうかが夜明けにわかる。"},
  {id:"guard",   name:"狩人",    team:"village",icon:"🛡️",desc:"毎夜1人を人狼の襲撃から守る。"},
  {id:"knight",  name:"騎士",    team:"village",icon:"⚔️",desc:"昼に1度だけ断罪できる。人狼なら討伐、外れなら自分が死亡。"},
  {id:"cat",     name:"猫又",    team:"village",icon:"🐱",desc:"投票で処刑されると投票者1人を道連れにする。"},
  {id:"shared",  name:"共有者",  team:"village",icon:"🤝",desc:"お互いが共有者だと知っている、村人陣営の仲間。2人以上選択。"},
  {id:"cursed",  name:"呪い師",  team:"village",icon:"🧿",desc:"人狼に噛まれると死なず人狼に変身する。"},
  {id:"wolf",    name:"人狼",    team:"wolf",   icon:"🐺",desc:"毎夜1人を襲撃。人狼同士はお互いを知っている。"},
  {id:"madman",  name:"狂人",    team:"wolf",   icon:"🤪",desc:"人狼陣営。仲間の人狼は知らない。占いでは「人狼ではない」と出る。"},
  {id:"fanatic", name:"狂信者",  team:"wolf",   icon:"😤",desc:"人狼が誰かを知っている。占いでは「人狼ではない」と出る。夜の行動なし。"},
  {id:"alpha",   name:"大狼",    team:"wolf",   icon:"🦁",desc:"占いでは「人狼ではない」と出る強力な人狼。毎夜1人を襲撃できる。"},
  {id:"pup",     name:"子狼",    team:"wolf",   icon:"🐶",desc:"通常の人狼。死亡した翌夜は、追加で1人が自動的に襲われる（相手はランダム）。"},
  {id:"tatari",  name:"祟り狼",team:"wolf",   icon:"☠️",unlock:60,desc:"人狼の1人。占い師に占われると、その占い師は祟りで死ぬ（占いでは「人狼」と出る）。"},
  {id:"fox",     name:"妖狐",    team:"fox",    icon:"🦊",desc:"人狼の襲撃無効。占いでは「人狼ではない」と出るが、占われると死亡する。村人陣営か人狼陣営が勝った時に生きていれば、代わりに妖狐陣営の勝利になる。"},
  {id:"heretic", name:"背徳者",  team:"fox",    icon:"🎭",desc:"妖狐を守る協力者。妖狐が誰かを知っているが、妖狐からは分からない。妖狐陣営が勝てば勝利。妖狐が全員死ぬと、後を追って死亡。妖狐がいる時だけ選べる。"},
  {id:"joker",   name:"ジョーカー",team:"other",icon:"🃏",desc:"人狼に殺されると単独勝利。処刑されると負け。"},
  {id:"angel",   name:"てるてる坊主",team:"other",icon:"⛩️",desc:"1日目の投票で処刑されると単独勝利。それ以外は負け。"},
  {id:"lover",   name:"恋人",    team:"lover",icon:"💕",desc:"2人1組。2人とも最後まで生き残れば、どの陣営が勝っていても恋人陣営の勝利。片方が死ぬと、もう1人も死亡。2人ずつ選択。"},
  {id:"avenger", name:"復讐者",  team:"village",icon:"💀",desc:"投票で処刑されると他プレイヤー1人をランダムに道連れにする。"},
  {id:"saint",   name:"聖女",    team:"village",icon:"👸",desc:"投票で処刑されると人狼陣営が即勝利する。"},
  {id:"apothecary",name:"薬師", team:"village",icon:"🧪",unlock:20,desc:"1回だけ、夜明け前に人狼に襲われた人を薬で助けられる（自分には使えない）。"},
  {id:"mayor",   name:"村長",  team:"village",icon:"🏛️",unlock:40,desc:"投票で1票が2票分になる（誰が村長かは秘密）。"},
  {id:"vampire", name:"吸血鬼",team:"vampire",icon:"🦇",unlock:80,desc:"2夜に1回、1人を噛んで眷属（仲間）にする。2人以上いる時は、お互いを知っている。生き残りが吸血鬼陣営だけになれば勝利。占いでは「人狼ではない」と出る。"},
  {id:"thrall",  name:"眷属",  team:"vampire",icon:"🩸",hidden:true,desc:"吸血鬼に噛まれ、仲間になった（元の役職の力は失われた）。生き残りが吸血鬼陣営だけになれば勝利。先に人狼が全滅すると村人陣営の勝ちになるので、気をつけよう。"},
  {id:"creator", name:"制作者",  team:"other",icon:"👑",unlock:100,desc:"毎晩1人の正確な役職を見破り、投票しない日の票をためてまとめて使える。襲われたり道連れになっても一度だけよみがえり、自分への票も一度だけ消せる。村人陣営か人狼陣営が勝った時に生きていれば、代わりに1人だけの勝ち。"},
  {id:"mystery", name:"？？？",  team:"other",icon:"❔",hidden:true,desc:"正体不明。実績100個で明らかになる。"},   // 👑 実績100個でない人には、制作者がこの名前で届く（creator.js）
];
const ROLE_MAP=Object.fromEntries(ROLES.map(r=>[r.id,r]));
/* 🔓 実績で解放される役職のうち、まだ作っていないもの（役職設定に🔒で並べるだけ） */
const WW_FUTURE_ROLES=[];   // 🚧 まだ作っていない役職（今はなし）
const wwDeckId=id=>id==="creator"&&!(window.CreatorUI&&CreatorUI.knows())?"mystery":id;   // 👑 100個になる前（リセットした後も）は、保存したデッキでも「？？？」
const wwRoleLocked=r=>r.id==="creator"?!(window.CreatorUI&&CreatorUI.knows()):!!r.unlock&&((G.room&&G.room.hostAch)||0)<r.unlock;   // 👑 制作者だけは、部屋ではなく自分の実績で決まる
const TEAM_COLORS={village:"b-village",wolf:"b-wolf",fox:"b-fox",other:"b-other",lover:"b-lover",vampire:"b-vampire"};

/* ══════════════════════════════════
   状態
══════════════════════════════════ */
const G={
  myName:"",myRole:"",myRoleName:"",myRoleIcon:"",myTeam:"",myRoleDesc:"",
  roomId:"",isHost:false,leaderId:null,
  subphase:"night",  // "night" | "discuss" | "vote"
  phase:"night",
  round:1,
  players:[],knightUsed:false,
  allies:{},
  myVote:null,myNightTarget:null,seerDivineUsed:false,
  seerResults:{},mediumPending:null,mediumResults:{},
  voteCast:0, voteTotal:0,  // 投票合計（誰が誰に投票したかは非公開）
  vampTally:{},             // 吸血鬼陣営専用：仲間が今夜噛もうとしている人
  wolfTally:{},             // 人狼陣営専用：襲撃先ごとの票数（仲間内では公開）
  rolePool:{},
  timeConfig:{night:60,discuss:90,vote:30},
  infoMode:"full",  // "full" | "faction" | "hidden"
  cpuTalk:"normal", // 💬 CPUのおしゃべり："off" | "normal" | "many"
  teamChat:"night", // 仲間だけのチャット："night"（夜だけ）| "always"（昼もいつでも）
  voteMode:"open",  // 投票の公開："open"（記名）| "count"（票数のみ）
  ending:true       // OP・ED（オープニング・エンディングのムービー）あり／なし。OPはルームの最初のゲームだけ、EDは毎回
};

const socket=io(); if(window.RoleWish) RoleWish.bind();
const $=id=>document.getElementById(id);

/* ══════════════════════════════════
   タイマー
══════════════════════════════════ */
let _timerInterval=null, _timerEnd=0, _timerDur=0;

/* 効果音（lwAudio.js。無ければ何もしない） */
function sfx(n){ try{ if(window.LwAudio) LwAudio.sfx(n); }catch(e){} }
/* フェーズごとのBGM（夜＝night / 昼の議論＝werewolf / 投票＝vote）。場面が変わった時だけ曲を最初から流す */
function wwScene(name){ wwFirstNightSound(false); try{ if(window.LwAudio && LwAudio.sceneName!==name) LwAudio.scene(name,true); }catch(e){} }
/* 第1夜（曲なし）の環境音：虫の声・ひぐらし・風など。夜が明けたら止める */
let _wwNightAmb=false;
function wwFirstNightSound(on){
  if(!window.LwAudio||!LwAudio.ambience) return;
  if(on){ if(!_wwNightAmb){ _wwNightAmb=true; try{ LwAudio.ambience("night"); }catch(e){} } }
  else if(_wwNightAmb){ _wwNightAmb=false; try{ LwAudio.ambience(null); }catch(e){} }
}
let _lastTickSec=-1;
function startCountdown(duration, ts){
  stopCountdown();
  if(!duration||duration<=0){
    $("timer-box").style.display="none";
    return;
  }
  _timerDur=duration;
  _timerEnd=ts+duration*1000;
  $("timer-box").style.display="flex";
  wwResetExtendBtn();
  _tick();
  _timerInterval=setInterval(_tick, 250);
  if(window.Pause) Pause.newPhase();
}
/* ⏸ 一時停止（pause.js）：画面のタイマーを止める・続きから動かす */
function wwTimerFreeze(){ if(_timerInterval){ clearInterval(_timerInterval); _timerInterval=null; } }
function wwTimerUnfreeze(ms){ wwTimerFreeze(); _timerEnd=Date.now()+ms; $("timer-box").style.display="flex"; _tick(); _timerInterval=setInterval(_tick,250); }
window.PauseApi={ pre:"", leader:()=>wwIsLeader(), inGame:()=>$("s-game").classList.contains("active")&&!G._over,
  phase:()=>["night","discuss","vote"].includes(G.subphase)&&!G.transitioning, timed:()=>!!_timerInterval, freeze:wwTimerFreeze, unfreeze:wwTimerUnfreeze, log:t=>addLog(t,"sys") };
/* 選んだ瞬間に演出が出る能力（占い・騎士の断罪）は、残り5秒で受付終了（演出がカウントダウンと重ならないように） */
const WW_FX_CUTOFF_SEC=5;
let _fxClosedPrev=false;
function wwFxClosed(){ return !!_timerInterval && Math.ceil((_timerEnd-Date.now())/1000)<=WW_FX_CUTOFF_SEC; }
function _tick(){
  const rem=Math.max(0,Math.ceil((_timerEnd-Date.now())/1000));
  const fxc=rem<=WW_FX_CUTOFF_SEC;
  if(fxc!==_fxClosedPrev){ _fxClosedPrev=fxc; if(["seer","knight","creator"].includes(G.myRole)&&$("s-game").classList.contains("active")){ setTimeout(()=>{ try{ renderPlayers(); renderAction(); }catch(e){} },0); } }
  $("timer-text").textContent=rem+"秒";
  const pct=_timerDur>0?rem/_timerDur:0;
  $("timer-bar-fill").style.width=(pct*100)+"%";
  $("timer-bar-fill").style.background=pct>0.5?"#27ae60":pct>0.25?"#f39c12":"#e74c3c";
  // 残り5秒からカウントダウン音（自分の操作が必要な時だけ）
  if(rem>0&&rem<=5&&rem!==_lastTickSec&&G.subphase&&isAlive()){ _lastTickSec=rem; sfx("tick"); wwEdgeFlash("rgba(255,40,60,.28)"); }
  $("timer-box").classList.toggle("urgent", rem>0&&rem<=5);
  if(rem<=0) stopCountdown();
}
function stopCountdown(){
  if(_timerInterval){clearInterval(_timerInterval);_timerInterval=null;}
  _fxClosedPrev=false;
  $("timer-box").classList.remove("urgent");
  $("timer-box").style.display="none";
}

/* ══════════════════════════════════
   画面切替
══════════════════════════════════ */
function showScreen(id){
  document.querySelectorAll(".screen").forEach(s=>s.classList.remove("active"));
  $(id).classList.add("active");
  try{ wwUpdateMenu(); }catch(e){}
  // BGM: ログイン／ロビーはロビー曲、ゲーム開始後はゲーム曲（頭から）、終了画面では止める
  if (id !== "s-game") wwFirstNightSound(false);   // ゲーム画面を離れたら第1夜の環境音も止める
  if (window.LwAudio) {
    if (id === "s-login" || id === "s-lobby") LwAudio.scene("lobby");
    else if (id === "s-game") { if (LwAudio.sceneName === "lobby") LwAudio.scene(null); } // 曲は各フェーズの開始で切り替える
    else LwAudio.scene(null);
  }
}
function showErr(id,msg){const e=$(id);if(e){e.textContent=msg;setTimeout(()=>e.textContent="",4000);}}

/* ══════════════════════════════════
   ログイン
══════════════════════════════════ */
function createRoom(){
  const n=$("inp-name").value.trim();
  if(!n){showErr("login-err","名前を入力してください");return;}
  G.myName=n; socket.emit("createRoom",{achN:(window.MyPage&&MyPage.achN?MyPage.achN():0),name:n,unlimited:!!(window.MyPage&&MyPage.prefs&&MyPage.prefs().unlimited),avatar:(window.MyPage&&MyPage.myAvatar?MyPage.myAvatar():'')});
}
const wwMyAch=()=>window.MyPage&&MyPage.achN?MyPage.achN():0;
function joinRoom(){
  const n=$("inp-name").value.trim(),r=$("inp-room").value.trim().toUpperCase();
  if(!n||!r){showErr("login-err","名前とルームIDを入力してください");return;}
  G.myName=n; socket.emit("joinRoom",{achN:wwMyAch(),playerName:n,roomId:r,avatar:(window.MyPage&&MyPage.myAvatar?MyPage.myAvatar():'')});
}

/* ══════════════════════════════════
   ロビー
══════════════════════════════════ */
function copyRoomId(){LwDialog.copy(G.roomId).then(ok=>LwDialog.toast(ok?"📋 ルームID「"+G.roomId+"」をコピーしました":"⚠️ コピーできませんでした。ルームIDは「"+G.roomId+"」です"));}
/* CPU追加：強さを選んでから追加する（かんたん／ふつう／つよい） */
const WW_CPU_LEVELS={
  easy:  {label:"かんたん",icon:"🌱",desc:"あまり考えずに行動します。投票はみんなに合わせるかランダム。初めての人向け"},
  normal:{label:"ふつう",  icon:"🤖",desc:"占い・霊媒の結果を発表して推理します。ときどき見落としもあります"},
  hard:  {label:"つよい",  icon:"🧠",desc:"発表と結果の食い違いまで全部使って推理します。人狼ならなりすましや仲間かばいも"},
  oni:   {label:"鬼",      icon:"👹",desc:"人狼の組み合わせを全部考えて、だれの嘘かを見抜きます。人狼なら、計画的にだましてきます。覚悟してください",need:100},
  ...(window.EnmaUI?{enma:EnmaUI.LEVEL}:{}),
};
const wwCpuOpen=v=>!v.need||((G.room&&G.room.hostAch)||0)>=v.need;   // 👹 実績100個のホストだけ
const WW_MAX_PLAYERS=15;
const wwMaxPlayers=()=>(G.room&&G.room.maxPlayers)||WW_MAX_PLAYERS;
function addCPU(){
  if((G.players||[]).length>=wwMaxPlayers()){if(window.LwDialog) LwDialog.alert(`これ以上は追加できません\n最大${wwMaxPlayers()}人までです`); else alert(`これ以上は追加できません（最大${wwMaxPlayers()}人）`);return;}
  let ov=document.getElementById("ww-cpu-level");
  const oni=wwCpuOpen(WW_CPU_LEVELS.oni); if(ov&&ov._oni!==oni){ ov.remove(); ov=null; }   // 実績が100個になったら作り直す
  if(!ov){
    ov=document.createElement("div"); ov._oni=oni;
    ov.id="ww-cpu-level";
    ov.innerHTML=`<div class="cl-card">
      <div class="cl-title">🤖 CPUの強さを選んでください</div>
      ${Object.entries(WW_CPU_LEVELS).filter(x=>!x[1].hide).map(([k,v])=>!wwCpuOpen(v)?`<button class="cl-btn cl-lock" disabled><span class="cl-ic">🔒</span><span class="cl-txt"><b>？？？</b><small>実績100個で解放</small></span></button>`:`<button class="cl-btn cl-${k}" onclick="wwAddCpuWithLevel('${k}')">
        <span class="cl-ic">${v.icon}</span><span class="cl-txt"><b>${v.label}</b><small>${v.desc}</small></span></button>`).join("")}
      <button class="cl-cancel" onclick="wwCloseCpuLevel()">キャンセル</button>
    </div>`;
    if(window.EnmaUI) EnmaUI.mount(ov,wwAddCpuWithLevel);
    ov.addEventListener("click",e=>{if(e.target===ov)wwCloseCpuLevel();});
    document.body.appendChild(ov);
  }
  ov.classList.add("on");
}
function wwCloseCpuLevel(){const ov=document.getElementById("ww-cpu-level");if(ov)ov.classList.remove("on");}
function wwAddCpuWithLevel(level){wwCloseCpuLevel();socket.emit("addCPU",{roomId:G.roomId,level});}
function removeCPU(){socket.emit("removeCPU",G.roomId);}
/* 🧑 アバター（マイページで選んだもの。なしなら fb を出す） */
function wwAv(p,px,fb){return (p&&p.avatar&&window.MyPage&&MyPage.avatarImg)?MyPage.avatarImg(p.avatar,px,{fallback:fb}):fb;}
/* ♾️ 合言葉「人数制限解除」で作った部屋の印（待合室） */
function wwUnlBadge(room){
  let el=$("ww-unl-badge");
  if(!room.unlimited){ if(el) el.remove(); return; }
  if(!el){ el=document.createElement("div"); el.id="ww-unl-badge"; el.className="ww-unl-badge"; const b=$("lobby-room-banner"); if(b) b.insertAdjacentElement("afterend",el); }
  el.innerHTML=`<span class="ww-unl-pill">♾️ 制限解除ルーム <small>（上限 ${room.maxPlayers||200}人）</small></span><div class="ww-unl-n">👥 ${room.players.length}人</div>`;
}
function startGame(){ if(G.isHost) socket.emit("startGame",G.roomId); }
/** 👑 制作者（？？？）が入っている時は、始める前に必ず警告を出す。人数や役職の数が合わない時は、サーバーがそちらを先に知らせる（この警告は出ない） */
socket.on("mysteryWarn",d=>{ const ev=d&&d.again?"rematch":"startGame"; (window.CreatorUI?CreatorUI.warn(G.rolePool):Promise.resolve(true)).then(ok=>{ if(ok&&G.isHost) socket.emit(ev,G.roomId,true); }); });

function renderLobby(room){
  $("lobby-rid").textContent=G.roomId;
  G.room={unlimited:!!room.unlimited,maxPlayers:room.maxPlayers||WW_MAX_PLAYERS,hostAch:room.hostAch||0,n:room.players.length};
  wwUnlBadge(room);
  let h="";
  room.players.forEach(p=>{
    const lv=p.cpu?(WW_CPU_LEVELS[p.cpuLevel||"normal"]||WW_CPU_LEVELS.normal):null;
    h+=`<div class="lobby-player">${p.cpu?"🤖":wwAv(p,32,"😊")} <b>${escHtml(p.name)}</b>${lv?HostTools.cpuBadge(lv,p.cpuLevel||"normal"):""}${p.id===room.hostId?HostTools.badge:""}${HostTools.btns("ww",p)}</div>`;});
  $("lobby-players").innerHTML=h;
  $("lobby-players").classList.toggle("many",room.players.length>WW_MAX_PLAYERS);
  $("lobby-host-area").style.display=G.isHost?"block":"none";
  $("rc-players").textContent=room.players.length;
  const took=G.isHost&&G._rolesRoom!==G.roomId;   // 今ホストになった（部屋を作った・引き継いだ・渡された）
  if(G._achSent!==G.roomId+wwMyAch()){ G._achSent=G.roomId+wwMyAch(); socket.emit("myAch",{roomId:G.roomId,achN:wwMyAch()}); }   // 👑 制作者を「？？？」で見せるかどうか
  if(G.isHost){ wwInitRoles(room); wwCreatorSync(room); updateRoleSummary(); } else { G._rolesRoom=null; G._sentLabel=null; }
  wwSetupMount(room);
  if(took) wwTookHost(room);
  // 🃏 人数が変わった：デッキのまま（手で変えていない）なら、新しい人数に合わせて入れ直す
  if(G.isHost){ const byDeck=window.Decks&&Decks.playersChanged("ww"); if(!byDeck&&!G.rolesCustom) wwAutoRoles(room.players.length); }
}
/* 📋 役職を手で変えていない（デッキでもない）間は、人数に合ったデフォルト（スタンダードと同じ）を自動で入れておく。ライフウルフと同じ動き */
const wwSamePool=(a,b)=>[...new Set([...Object.keys(a),...Object.keys(b)])].every(k=>(a[k]||0)===(b[k]||0));
/** その部屋でホストとして最初に待合室を開いた時（再読み込み・ホスト交代もここ）：部屋の役職を引きつぐ。デフォルトのままかどうかは中身で見分ける */
function wwInitRoles(room){
  if(G._rolesRoom===G.roomId) return;
  G._rolesRoom=G.roomId;
  const p=room.rolePool||{}, sum=Object.values(p).reduce((a,b)=>a+(b||0),0);
  G.rolePool={...p};
  G.rolesCustom=sum>0&&!wwSamePool(p,wwDefaultPool(sum));
  if(!sum&&window.Decks) Decks.changed("ww",true);
}
/* ── 👑 制作者（creator.js）：設定のカードと、だれがなるか ── */
function wwCreatorSync(room){
  const who=(room.crMine||{}).who||null, sv=room.rolePool||{}, p=G.rolePool; let ch=who!==(G.crWho||null); G.crWho=who;
  // 実績が100個になった・元に戻した：同じ1人分の呼び名（creator／mystery）が変わる
  [["creator","mystery"],["mystery","creator"]].forEach(([a,b])=>{ if(sv[a]>0&&p[b]>0){ p[a]=1; delete p[b]; ch=true; } });
  if(ch&&$("role-config-body").classList.contains("open")) renderRoleGrid();
}
function wwCreatorCard(){ return CreatorUI.card({on:CreatorUI.has(G.rolePool),who:G.crWho}); }
if(window.CreatorUI) CreatorUI.onCard=a=>{
  if(!G.isHost) return;
  if(a==="me"||a==="rand"){ G.crWho=a; socket.emit("setCreatorWho",{roomId:G.roomId,who:a}); renderRoleGrid(); return; }
  if(a==="add"){
    if(!CreatorUI.knows()||CreatorUI.has(G.rolePool)) return;
    if(Object.values(G.rolePool).reduce((s,n)=>s+n,0)>=wwMaxPlayers()){ if(window.LwDialog) LwDialog.toast(`役職は最大人数の${wwMaxPlayers()}人までしか選べません`); return; }
    G.rolePool.creator=1; G.crWho="me";
  }else{ delete G.rolePool.creator; delete G.rolePool.mystery; G.crWho=null; }
  G.rolesCustom=true; renderRoleGrid(); if(window.Decks) Decks.changed("ww");
  socket.emit("setRoles",{roomId:G.roomId,rolePool:G.rolePool});
};
/** 制作者を入れた人が部屋を出た：村人に変わった（サーバーと同じにする） */
socket.on("creatorGone",()=>{ if(!CreatorUI.has(G.rolePool)) return; delete G.rolePool.creator; delete G.rolePool.mystery; G.rolePool.villager=(G.rolePool.villager||0)+1; G.crWho=null; CreatorUI.close();
  if(G.isHost){ renderRoleGrid(); if(window.LwDialog) LwDialog.toast(`👑 ${CreatorUI.knows()?"制作者":"？？？"}を入れた人が部屋を出たので、村人に変わりました`,3600); } });
/** 🗑️ 実績をリセットした後の部屋：使えなくなった役職は村人に、鬼は「つよい」に戻った（サーバーと同じにする） */
socket.on("cpuNote",d=>{ if(d&&window.LwDialog) LwDialog.toast(d.text,2800); });
socket.on("achDown",d=>{ if(!d) return; const p=G.rolePool; if(d.roles.length){ d.roles.forEach(r=>{ (r==="mystery"?["mystery","creator"]:[r]).forEach(k=>{ if(p[k]>0){ p.villager=(p.villager||0)+p[k]; delete p[k]; } }); }); if(d.roles.includes("mystery")) G.crWho=null; G.rolesCustom=true; if(window.Decks) Decks.changed("ww",true); renderRoleGrid(); updateRoleSummary(); }
  if(window.LwDialog) LwDialog.toast(CreatorUI.downText(d,"村人"),4200); });
/** ホストになった時：前のホストの設定（役職・デッキ・役職情報）を、画面のボタンにもそのまま引き継ぐ */
function wwTookHost(room){
  if(!Object.values(G.rolePool).some(x=>x>0)) return;
  renderRoleGrid(); setInfoMode(room.infoMode||"full",true);
  if(window.Decks) Decks.adopt("ww",room.deckLabel||"");
  if(window.Decks&&Decks.active("ww")) G.rolesCustom=true;   // 人数が変わったら、デッキの方で入れ直す
}
function wwAutoRoles(n){
  const p=wwDefaultPool(n);
  if(wwSamePool(p,G.rolePool)) return;
  G.rolePool=p;
  socket.emit("setRoles",{roomId:G.roomId,rolePool:G.rolePool});
  renderRoleGrid();
  if(window.Decks) Decks.changed("ww");
}

/* ── 役職設定 ── */
/* 🔓 新しく解放された役職の「NEW」：解放されてから初めて役職設定を開いたときだけ光らせる（次に開いたら消える）。
   見たかどうかはブラウザに覚えておく。また🔒に戻った役職は忘れて、もう一度解放されたらまた光る */
const lwRoleSeen = { get() { try { return JSON.parse(localStorage.getItem('lwRoleSeen') || '{}'); } catch (e) { return {}; } },
  set(o) { try { localStorage.setItem('lwRoleSeen', JSON.stringify(o)); } catch (e) {} } };
/** 役職設定を開いた：今回光らせる役職を決めて、「見た」として覚える */
function lwNewRolesOnOpen(unlockedIds, lockedIds) {
  const seen = lwRoleSeen.get(); const fresh = new Set();
  unlockedIds.forEach(id => { if (!seen[id]) { fresh.add(id); seen[id] = 1; } });
  lockedIds.forEach(id => { delete seen[id]; });
  lwRoleSeen.set(seen); return fresh;
}
/* 🃏 デッキ（役職構成のセット）：decks.js に、人狼ONLINEの役職の情報と、役職を入れる方法を渡す */
function wwDecksMount(){
  if(!window.Decks||!$("ww-decks")) return;
  Decks.mount("ww",$("ww-decks"),{
    players:()=>(G.room&&G.room.n)||G.players.length,
    pool:()=>G.rolePool,
    setPool:p=>{ G.rolesCustom=true; G.rolePool=p; socket.emit("setRoles",{roomId:G.roomId,rolePool:G.rolePool}); renderRoleGrid(); },
    need:id=>{ const r=ROLE_MAP[id]; return r&&wwRoleLocked(r)?r.unlock:0; },
    ach:()=>(G.room&&G.room.hostAch)||0,
    big:()=>!!(G.room&&G.room.unlimited),   // ♾️ 人数制限解除の部屋だけ、大人数専用デッキを出す
    roleName:id=>(ROLE_MAP[wwDeckId(id)]||{}).name||id, roleIcon:id=>(ROLE_MAP[wwDeckId(id)]||{}).icon||"❔",
    roleTeam:id=>{ const t=(ROLE_MAP[id]||{}).team; return t==="village"?"village":t==="wolf"?"wolf":"other"; },
  });
}
/* 📋 いまの設定カード（setupUI.js）：ホスト以外の人にも出す。「役職情報」の設定が 陣営ごと／非表示 の時は、ホスト以外にはその分だけ見せる */
const WW_WOLFISH=t=>t==="village"?"":t==="wolf"?"w":"t";
/* 📋 いまの設定カードの並び：人狼陣営 → 村人陣営の役職 → そのほかの陣営 → ふつうの村人（ライフウルフと同じで、人狼が先頭） */
function wwChipOrder(r){ return r.id==="villager"?3:r.team==="wolf"?0:r.team==="village"?1:2; }
const wwDealNow=()=>G.dealMode==="self"&&wwHumans()>1?"random":G.dealMode||"random";
function wwSetupState(){
  const n=(G.room&&G.room.n)||G.players.length, sec=s=>s?s+"秒":"無制限", tc=G.timeConfig, im=G.infoMode||"full";
  const masked=!G.isHost&&im!=="full";   // 役職の構成は届いていない（陣営ごとの人数か、選ばれているかどうかだけ）
  const empty=masked?!(G.roleTotal>0):!Object.values(G.rolePool||{}).some(x=>x>0);
  const pool=empty?{}:G.rolePool;   // 何も選んでいない間は、ゲームを始められない
  let title=empty?`役職はまだ選ばれていません（${n}人）`:`${G.deckLabel||"✏️ カスタム"}（${n}人）`, chips=[];
  if(empty){ /* 未選択：役職の札は出さない */ }
  else if(!G.isHost&&im==="hidden"){ title=`🙈 役職は秘密（${n}人）`; }
  else if(!G.isHost&&im==="faction"){
    title=`🏳️ 陣営だけ公開（${n}人）`;
    const F={village:"🏘️ 村人陣営",wolf:"🐺 人狼陣営",fox:"🦊 妖狐陣営",lover:"💕 恋人陣営",other:"✨ 第三陣営"}, c=G.factions||{};
    chips=Object.keys(F).filter(t=>c[t]).map(t=>({t:`${F[t]} ${c[t]}人`,cls:WW_WOLFISH(t)}));
  }else chips=ROLES.filter(r=>pool[r.id]>0).sort((a,b)=>wwChipOrder(a)-wwChipOrder(b)).map(r=>({t:`${r.icon} ${r.name}${pool[r.id]>1?"×"+pool[r.id]:""}`,cls:WW_WOLFISH(r.team),d:r.desc}));
  const warn=!empty?"":G.isHost?"👇 デッキか役職を選ぶと、ゲームを始められます":"⏳ ホストが役職を選んでいます…";
  return { title, chips, warn, rules:[
    {t:RoleWish.LABEL[wwDealNow()],d:RoleWish.HINT[wwDealNow()]},
    {t:`⏱ 夜 ${sec(tc.night)}・議論 ${sec(tc.discuss)}・投票 ${sec(tc.vote)}`,d:"それぞれのフェーズの制限時間です"},
    {t:{full:"🔍 役職構成を表示",faction:"🏳️ 陣営ごとに表示",hidden:"🙈 役職構成は非表示"}[im],d:INFO_MODE_HINTS[im]},
    {t:G.voteMode==="count"?"🔢 票数のみ":"📝 記名投票",d:VOTE_MODE_HINTS[G.voteMode==="count"?"count":"open"]},
    {t:G.teamChat==="always"?"🤫 仲間のチャット：いつでも":"🌙 仲間のチャット：夜だけ",d:TEAM_CHAT_HINTS[G.teamChat==="always"?"always":"night"]},
    {t:CPU_TALK_LABEL[G.cpuTalk]||CPU_TALK_LABEL.normal,d:CPU_TALK_HINTS[G.cpuTalk]||CPU_TALK_HINTS.normal},
    {t:G.ending!==false?"🎬 OP・ED あり":"⏭ OP・ED なし",d:G.ending!==false?"オープニングはルームの最初のゲームだけ、エンディングは毎回流れます":"オープニングもエンディングも流しません"},
  ]};
}
function wwSetupMount(room){
  if(!window.SetupUI) return;
  const card=$("ww-setup-card");
  if(!G.isHost){   // ホスト以外：サーバーから届いた設定をそのまま表示する
    G.rolePool=room.rolePool||{}; G.roleTotal=room.roleTotal||0; G.factions=room.factions||null; G.deckLabel=room.deckLabel||""; if(room.infoMode) G.infoMode=room.infoMode;
    if(card.previousElementSibling!==$("lobby-players")) $("lobby-players").after(card);
  }else{
    if(card.nextElementSibling!==$("role-config")) $("role-config").before(card);
    if(!G._decksOn){ G._decksOn=true; wwDecksMount(); renderRoleGrid(); setInfoMode(G.infoMode||"full",true); }
  }
  SetupUI.mount("ww",{ card:()=>$("ww-setup-card"), state:wwSetupState, send(){
    if(!G.isHost||!window.Decks) return;
    G.deckLabel=Decks.label("ww")||(G.rolesCustom?"":"📋 デフォルト");
    if(G.deckLabel!==G._sentLabel){ G._sentLabel=G.deckLabel; socket.emit("setDeckLabel",{roomId:G.roomId,label:G.deckLabel}); }
  }});
  setDealMode(room.dealMode||G.dealMode,true);
  SetupUI.refresh("ww");
}
function toggleRoleConfig(){
  const b=$("role-config-body"),open=b.classList.toggle("open");
  if(open){ const ul=ROLES.filter(r=>r.unlock&&r.id!=="creator"); G._newRoles=lwNewRolesOnOpen(ul.filter(r=>!wwRoleLocked(r)).map(r=>r.id),ul.filter(r=>wwRoleLocked(r)).map(r=>r.id)); }
  $("role-config-arrow").textContent=open?"▲":"▼";
  if(open) renderRoleGrid();
}
function renderRoleGrid(){
  const teams=[
    {key:"village",label:"🏘️ 村人陣営",cls:"team-village"},
    {key:"wolf",   label:"🐺 人狼陣営",cls:"team-wolf"},
    {key:"fox",    label:"🦊 妖狐陣営",cls:"team-fox"},
    {key:"lover",  label:"💕 恋人陣営",cls:"team-lover"},
    {key:"other",  label:"✨ 第三陣営",cls:"team-other"}
  ];
  let h="";
  teams.forEach(({key,label,cls})=>{
    const list=ROLES.filter(r=>(r.team===key||(key==="other"&&r.team==="vampire"))&&!r.hidden);   // 🦇 吸血鬼も第三陣営の欄に並べる
    const future=WW_FUTURE_ROLES.filter(r=>r.team===key);
    if(!list.length&&!future.length) return;
    h+=`<div class="team-section"><div class="team-title ${cls}">${label}</div><div class="role-cards">`;
    list.forEach(r=>{
      if(r.id==="creator"){ h+=window.CreatorUI?wwCreatorCard():""; return; }
      const cnt=G.rolePool[r.id]||0;
      if(wwRoleLocked(r)){ h+=wwLockedCard(r,`🔒 実績${r.unlock}個で解放`); return; }
      const isNew=!!r.unlock&&!!(G._newRoles&&G._newRoles.has(r.id));
      h+=`<div class="role-card${isNew?" role-card-new":""}">${isNew?`<span class="role-card-unl">🎉 実績${r.unlock}個で解放</span>`:""}
        <div class="role-card-top"><span class="role-card-icon">${r.icon}</span>
          <span class="role-card-name">${r.name}</span></div>
        <div class="role-card-desc">${r.desc}</div>
        <div class="role-card-ctrl">
          <button onclick="chRole('${r.id}',-1)">－</button>
          <span class="role-card-count" id="rc-${r.id}">${cnt}</span>
          <button onclick="chRole('${r.id}',1)">＋</button>
        </div></div>`;
    });
    future.forEach(r=>{ h+=wwLockedCard(r,wwRoleLocked(r)?`🔒 実績${r.unlock}個で解放`:"🚧 近日追加"); });
    h+="</div></div>";
  });
  $("role-grid").innerHTML=h;
  updateRoleSummary();
}
function wwLockedCard(r,label){
  return `<div class="role-card role-card-lock"><div class="role-card-top"><span class="role-card-icon">${r.icon}</span><span class="role-card-name">${r.name}</span></div>
    <div class="role-card-desc">${r.desc}</div><div class="role-card-lockbar">${label}</div></div>`;
}
function chRole(id,delta){
  if(ROLE_MAP[id]&&wwRoleLocked(ROLE_MAP[id])) return;
  const cur=G.rolePool[id]||0, next=Math.max(0,cur+delta);
  // 役職の合計は、部屋の最大人数（ふつう15人・人数制限解除は200人）まで
  const total=Object.values(G.rolePool).reduce((s,n)=>s+n,0), cap=wwMaxPlayers();
  if(delta>0&&total>=cap){ if(window.LwDialog) LwDialog.toast(`役職は最大人数の${cap}人までしか選べません`); return; }
  G.rolesCustom=true;   // 手で変えたら、人数が変わっても自動では上書きしない
  if(next===0) delete G.rolePool[id]; else G.rolePool[id]=next;
  const el=$("rc-"+id); if(el) el.textContent=next;
  updateRoleSummary();
  if(window.Decks) Decks.changed("ww");   // デッキから変えたら「変更中」と出す
  socket.emit("setRoles",{roomId:G.roomId,rolePool:G.rolePool});
}
/** 💡 村人陣営がかなり不利か（村人陣営の数 ＜ 人狼側＋第三陣営の数。呪い師は人狼になりうるので半分、大狼は占いに映らないので1人分おまけ） */
function wwChaosHint(){
  let v=0, s=0;
  Object.entries(G.rolePool).forEach(([id,n])=>{
    const r=ROLE_MAP[id]; if(!r||!n) return;
    if(id==="cursed") v+=n/2;
    else if(r.team==="village") v+=n;
    else if(id!=="lover") s+=n;   // 恋人は別のヒントで扱う
    if(id==="alpha") s+=n;
  });
  return v<s;
}
/* ⚖️ 勝率を測って決めた構成（スタンダード・手で変えていないデッキ）なら、「不利です」のヒントは出さない。なんでもアリ・全役職大集合・マイデッキは出す */
function wwTunedPool(){
  const std=wwDefaultPool(G.players.length),ids=new Set([...Object.keys(std),...Object.keys(G.rolePool)]);
  return [...ids].every(k=>(std[k]||0)===(G.rolePool[k]||0))||!!(window.Decks&&Decks.tuned&&Decks.tuned("ww"));
}
function updateRoleSummary(){
  const total=Object.values(G.rolePool).reduce((s,n)=>s+n,0);
  const players=G.players.length;
  $("rc-total").textContent=total;
  const warn=$("rc-warn");
  const hasWolf=["wolf","alpha","pup","tatari"].some(id=>G.rolePool[id]>0);
  const loverOdd=(G.rolePool.lover>0)&&(G.rolePool.lover%2!==0);
  const sharedOne=G.rolePool.shared===1;
  const hereticAlone=G.rolePool.heretic>0&&!(G.rolePool.fox>0);
  if(total===0){warn.textContent="";warn.className="ok";}
  else if(players<3){warn.textContent=" 👥 3人から遊べます";warn.className="hint";}
  else if(total!==players){warn.textContent=` ⚠️ プレイヤー数と合っていません`;warn.className="ng";}
  else if(!hasWolf){warn.textContent=" ⚠️ 人狼系の役職が必要です";warn.className="ng";}
  else if(loverOdd){warn.textContent=` ⚠️ 恋人は2人1組で選択してください（現在${G.rolePool.lover}人）`;warn.className="ng";}
  else if(sharedOne){warn.textContent=" ⚠️ 共有者は2人以上で選択してください（現在1人）";warn.className="ng";}
  else if(hereticAlone){warn.textContent=" ⚠️ 背徳者は、妖狐がいる時だけ選べます。妖狐も選んでください";warn.className="ng";}
  // 💡 バランスのヒント（エラーではないので、そのまま始められる）：少人数で薬師と村長を両方入れると村人陣営がかなり有利（CPU対戦で人狼の勝率34%）
  else if(players<=9&&G.rolePool.apothecary>0&&G.rolePool.mayor>0&&!(G.rolePool.tatari>0)){warn.textContent=" ✅ OK　💡 少人数で薬師と村長を両方入れると、村人陣営がかなり有利になります（祟り狼を入れるとちょうどよくなります）";warn.className="hint";}
  // 💡 村人陣営がかなり不利な構成（CPU対戦で、特殊役職てんこ盛りの13人だと村人の勝ちは4%）。村人陣営（呪い師は半分）より、人狼側＋第三陣営（大狼は1人分おまけ）が多い時に出す
  else if(!wwTunedPool()&&wwChaosHint()){warn.textContent=" ✅ OK　💡 村人陣営がかなり不利な構成です（第三陣営が多い・人狼側が強い）。カオスに遊びたい時はこのままでどうぞ";warn.className="hint";}
  // 💡 少人数で恋人を入れると、恋人陣営がかなり勝ちやすい（CPU対戦で6〜9人だと恋人が6〜7割勝つ）
  else if(players<=9&&G.rolePool.lover>0){warn.textContent=" ✅ OK　💡 少人数で恋人を入れると、恋人陣営がかなり勝ちやすくなります（10人以上がおすすめ）";warn.className="hint";}
  else{warn.textContent=" ✅ OK";warn.className="ok";}
  if(window.SetupUI) SetupUI.refresh("ww");
}
/* 人数ごとの初期の役職（中身は balance.js。サーバーと同じ） */
function wwDefaultPool(n){ const p=Balance.ww(n); p.villager=p.villager||0; return p; }
function setDefaultRoles(){
  G.rolesCustom=false;
  G.rolePool=wwDefaultPool(G.players.length);
  socket.emit("setRoles",{roomId:G.roomId,rolePool:G.rolePool});
  renderRoleGrid();
  if(window.Decks) Decks.changed("ww",true);   // デフォルトに戻したら、デッキはやめる
}
function clearRoles(){ G.rolesCustom=true; G.rolePool={}; socket.emit("setRoles",{roomId:G.roomId,rolePool:G.rolePool}); renderRoleGrid(); if(window.Decks) Decks.changed("ww",true); }

/* ── タイマー設定 ── */
function setTimer(phase, seconds){
  G.timeConfig[phase]=seconds;
  socket.emit("setTimers",{roomId:G.roomId,timeConfig:G.timeConfig});
  renderTimerButtons();
  if(window.SetupUI) SetupUI.refresh("ww");
}
const INFO_MODE_HINTS={
  full:    "初心者向け：役職と人数が全員に見えます",
  faction: "経験者向け：陣営ごとの人数だけが見えます",
  hidden:  "上級者向け：何も見えません（ホストも、見えるのは部屋で選ぶ時だけ）"
};
function setInfoMode(mode,noEmit){
  G.infoMode=mode;
  if(!noEmit) socket.emit("setInfoMode",{roomId:G.roomId, infoMode:mode});
  if(window.SetupUI) SetupUI.refresh("ww");
  const c=$("tcb-infomode"); if(!c) return;
  c.querySelectorAll(".tc-btn").forEach(btn=>{
    btn.classList.toggle("sel", btn.dataset.val===G.infoMode);
  });
  const hint=$("im-hint"); if(hint) hint.textContent=INFO_MODE_HINTS[mode]||"";
}
const VOTE_MODE_HINTS={
  open:  "誰が誰に投票したかが、ログと投票結果で全員に見えます",
  count: "上級者向け：票数だけが見えて、誰が誰に入れたかは分かりません（人狼側が有利になりやすい）"
};
function setVoteMode(mode,noEmit){
  G.voteMode=mode==="count"?"count":"open";
  if(!noEmit) socket.emit("setVoteMode",{roomId:G.roomId, voteMode:G.voteMode});
  const c=$("tcb-votemode");
  if(c) c.querySelectorAll(".tc-btn").forEach(btn=>btn.classList.toggle("sel", btn.dataset.val===G.voteMode));
  const hint=$("vm-hint"); if(hint) hint.textContent=VOTE_MODE_HINTS[G.voteMode];
  if(window.SetupUI) SetupUI.refresh("ww");
}
/* 🤫 仲間のチャット（ホストの設定）：夜だけ／いつでも */
const TEAM_CHAT_HINTS={
  night: "人狼・吸血鬼・妖狐・恋人・共有者が仲間だけで話せるのは、夜の間だけです",
  always:"昼の議論・投票中も、仲間だけでこっそり話せます（人狼側が有利になりやすい）"
};
function setTeamChat(mode,noEmit){
  G.teamChat=mode==="always"?"always":"night";
  if(!noEmit) socket.emit("setTeamChat",{roomId:G.roomId, teamChat:G.teamChat});
  const c=$("tcb-teamchat");
  if(c) c.querySelectorAll(".tc-btn").forEach(btn=>btn.classList.toggle("sel", btn.dataset.val===G.teamChat));
  const hint=$("tm-hint"); if(hint) hint.textContent=TEAM_CHAT_HINTS[G.teamChat];
  if(window.SetupUI) SetupUI.refresh("ww");
}
/* 🎯 役職の決め方（ホストの設定）：ランダム／希望を出す／自分で決める（人間が1人の時だけ） */
const wwHumans=()=>(G.players||[]).filter(p=>!p.cpu).length;
function setDealMode(mode,noEmit){
  if(mode==="self"&&!noEmit&&wwHumans()>1) return;
  G.dealMode=["random","wish","self"].includes(mode)?mode:"random";
  if(!noEmit) socket.emit("setDealMode",{roomId:G.roomId, dealMode:G.dealMode});
  if(G.dealMode!=="random"&&window.RoleWish) RoleWish.preload();   // 🎵 選ぶ画面の音を先に読み込む
  const c=$("tcb-deal"), many=wwHumans()>1, eff=G.dealMode==="self"&&many?"random":G.dealMode;
  if(c) c.querySelectorAll(".tc-btn").forEach(btn=>{ btn.classList.toggle("sel", btn.dataset.val===eff); if(btn.dataset.val==="self") btn.disabled=many; });
  const hint=$("dl-hint"); if(hint&&window.RoleWish) hint.textContent=RoleWish.HINT[eff]+(many?"。「自分で決める」は、人間が1人の部屋だけで使えます":"");
  if(window.SetupUI) SetupUI.refresh("ww");
}
/** 役職を選ぶ画面に並べる役職。構成を隠している部屋（pool が届かない）では、全部の役職を並べる（一覧から構成が分からないように） */
if(window.RoleWish) RoleWish.setup({ game:"ww", roomId:()=>G.roomId, roles:pool=>
  ROLES.filter(r=>!r.hidden&&r.id!=="creator"&&(pool?pool[r.id]>0:!(r.unlock>((G.room&&G.room.hostAch)||0)))).sort((a,b)=>wwChipOrder(a)-wwChipOrder(b)).map(r=>({id:r.id,name:r.name,icon:r.icon,cls:WW_WOLFISH(r.team),n:pool?pool[r.id]:undefined})) });
/* 📜 役職の構成（☰メニュー）。眷属は、始まった時にはいない役職なので出さない */
if(window.RoleList) RoleList.setup({ pre:"", roomId:()=>G.roomId, area:()=>$("players-panel"),
  roles:()=>ROLES.filter(r=>!r.hidden||r.id==="mystery").sort((a,b)=>wwChipOrder(a)-wwChipOrder(b)).map(r=>({...r,lock:r.id==="mystery"||wwRoleLocked(r)})) });
/* 💬 CPUのおしゃべり（ホストの設定）：なし／ふつう／多め */
const CPU_TALK_HINTS={
  off:   "CPUは、占い師・霊媒師の結果だけを話します",
  normal:"議論中にCPUが意見を言い、話しかけると返事をします。仲間だけのチャットでも返事をします",
  many:  "CPUがたくさん話します。1人や少ない人数で遊ぶ時におすすめです"
};
const CPU_TALK_LABEL={off:"🤐 CPUのおしゃべり：なし",normal:"💬 CPUのおしゃべり：ふつう",many:"🗣️ CPUのおしゃべり：多め"};
function setCpuTalk(mode,noEmit){
  G.cpuTalk=CPU_TALK_HINTS[mode]?mode:"normal";
  if(!noEmit) socket.emit("setCpuTalk",{roomId:G.roomId, cpuTalk:G.cpuTalk});
  const c=$("tcb-cputalk");
  if(c) c.querySelectorAll(".tc-btn").forEach(btn=>btn.classList.toggle("sel", btn.dataset.val===G.cpuTalk));
  const hint=$("ct-hint"); if(hint) hint.textContent=CPU_TALK_HINTS[G.cpuTalk];
  if(window.SetupUI) SetupUI.refresh("ww");
}
/* OP・ED（ホストの設定）：あり／なし。「あり」なら、OPはルームの最初のゲームだけ、EDは毎回流れる */
function setEnding(on,noEmit){
  G.ending=on!==false;
  if(!noEmit) socket.emit("setEnding",{roomId:G.roomId, ending:G.ending});
  const c=$("tcb-ending");
  if(c) c.querySelectorAll(".tc-btn").forEach(btn=>btn.classList.toggle("sel", btn.dataset.val===(G.ending?"on":"off")));
  const hint=$("en-hint"); if(hint) hint.textContent=G.ending?"オープニング（約26秒）はルームの最初のゲームだけ、エンディング（約9秒）は毎回、勝敗のあとに流れます":"オープニングもエンディングも流しません";
  if(window.SetupUI) SetupUI.refresh("ww");
}
/* 勝敗が決まった：勝った陣営のエンディングムービー（OP・ED が「あり」なら毎回。サーバーが movies で知らせる）。
 * 全員の画面で同じムービーが流れる */
function wwPlayEnding(d){
  if(d&&d.winner==="creator") return WwCreator.ending(d);   // 👑 専用のエンディング（OP・ED が「なし」でも流れる）
  if(!d||!d.movies||!window.EndingFx) return Promise.resolve(true);
  const ps=(d&&d.players)||[], w=d&&d.winner, day=`${G.round||1}日目`;
  const alive=f=>ps.filter(p=>p.alive&&f(p));
  const names=arr=>arr.map(p=>p.name).join("・");
  let scene=null, stats=[];
  if(w==="village"){ scene="ww_village"; stats=[{label:"生き残った村人",value:`${alive(p=>p.team==="village").length}人`},{label:"決着",value:day}]; }
  else if(w==="wolf"&&d.cause==="saint"){ scene="ww_saint"; stats=[{label:"処刑された聖女",value:d.specialName||"？"},{label:"決着",value:day}]; }
  else if(w==="wolf"){ scene="ww_wolf"; stats=[{label:"生き残った人狼",value:`${alive(p=>["wolf","alpha","pup","tatari"].includes(p.role)).length}人`},{label:"決着",value:day}]; }
  else if(w==="fox"){ scene="ww_fox"; const f=alive(p=>p.role==="fox"); stats=[{label:"最後まで化かしきった妖狐",value:names(f)||"？"}]; }
  else if(w==="vampire"){ scene="ww_vampire"; stats=[{label:"生き残った吸血鬼陣営",value:`${alive(p=>["vampire","thrall"].includes(p.role)).length}人`},{label:"決着",value:day}]; }
  else if(w==="lover"){ scene="ww_lover"; stats=[{label:"最後まで生き残った二人",value:d.specialName||"？"}]; }
  else if(w==="joker"){ scene="ww_joker"; stats=[{label:"ジョーカー",value:d.specialName||"？"},{label:"決着",value:day}]; }
  else if(w==="angel"){ scene="ww_angel"; stats=[{label:"てるてる坊主",value:d.specialName||"？"},{label:"決着",value:day}]; }
  if(!scene) return Promise.resolve(true);
  return EndingFx.play({scene,stats});
}
function renderTimerButtons(){
  ["night","discuss","vote"].forEach(phase=>{
    const c=$("tcb-"+phase); if(!c) return;
    c.querySelectorAll(".tc-btn").forEach(btn=>{
      btn.classList.toggle("sel", parseInt(btn.dataset.val)===G.timeConfig[phase]);
    });
  });
}

/* ══════════════════════════════════
   ゲーム画面
══════════════════════════════════ */
function myPlayer(){ return G.players.find(p=>p.name===G.myName); }
function isAlive()  { const m=myPlayer(); return m?m.alive:false; }
function isWolfRole(r){ return["wolf","alpha","pup","tatari"].includes(r); }
const isVampRole=r=>["vampire","thrall"].includes(r);
/* 🦇 吸血鬼陣営チャットが使えるか：自分が吸血鬼陣営で、お互いを知っている仲間がいる */
/* 🦊 妖狐チャット：生きている妖狐が2人以上いる間、妖狐同士だけ（背徳者は使えない） */
const wwFoxChat=()=>G.myRole==="fox"&&!!G.allies&&G.allies.type==="fox"&&(G.allies.members||[]).filter(m=>(G.players.find(p=>p.id===m.id)||{}).alive).length>=2;
/* 💕 恋人チャット（相手と2人だけ）・🤝 共有者チャット（共有者だけ）：知っている仲間が2人以上生きている間だけ */
const wwMateChat=t=>G.myRole===t&&!!G.allies&&G.allies.type===t&&(G.allies.members||[]).filter(m=>(G.players.find(p=>p.id===m.id)||{}).alive).length>=2;
const wwNightChat=()=>isWolfRole(G.myRole)||wwVampChat()||wwFoxChat()||wwMateChat("lover")||wwMateChat("shared");   // 夜に仲間と話せるか
const wwVampChat=()=>isVampRole(G.myRole)&&G.allies&&G.allies.type==="vampire"&&(G.allies.members||[]).length>=2;
const wwCanBite=()=>G.myRole==="vampire"&&G.round>=2&&G.round-(G.lastBiteRound??-9)>=2;

function updateGameScreen(){
  const sp=G.subphase; // "night" | "discuss" | "vote"
  const hdr=$("game-header");
  hdr.className=sp==="night"?"night":sp==="discuss"?"discuss":"vote";

  // 役職バッジ
  const badge=$("role-badge");
  badge.textContent=(G.myRoleIcon||"❓")+" "+(G.myRoleName||"？");
  badge.className="badge "+(TEAM_COLORS[G.myTeam]||"b-village");

  // フェーズ表示
  const pl=$("phase-label");
  if(sp==="night")   { pl.textContent=G.dawn?"🌅 夜明け前…":`🌙 第${G.round}夜`; pl.className="night"; }
  if(sp==="discuss") { pl.textContent=`💬 第${G.round}日目 議論中`; pl.className="discuss"; }
  if(sp==="vote")    { pl.textContent=`🗳️ 第${G.round}日目 投票中`; pl.className="vote"; }
  // 🔌 フェーズの切り替え中・結果確認中に再読み込みして戻ってきた時の表示（次のフェーズが始まれば消える）
  if(!G.transitioning) G._waitLabel=null; else if(G._waitLabel) pl.textContent=G._waitLabel;

  // 👑 次へ進むボタン：進行役（ふだんはホスト。死亡したら、託された人）だけに出す
  {
    const tr=!!G.transitioning||!wwIsLeader();
    $("btn-fn").style.display=(sp==="night"&&!tr)   ?"inline-block":"none";
    $("btn-fd").style.display=(sp==="discuss"&&!tr) ?"inline-block":"none";
    $("btn-fv").style.display=(sp==="vote"&&!tr)    ?"inline-block":"none";
  }

  // チャット
  const canChat=isAlive()&&(sp!=="night"||wwNightChat());
  // 人狼チャット：夜の間、人狼の画面だけ赤い密談の雰囲気にする（第1夜は役職確認と待機が中心なので通常の見た目）
  $("chat-area").classList.toggle("wolf-den",sp==="night"&&G.round>1&&isAlive()&&isWolfRole(G.myRole));
  $("chat-area").classList.toggle("vamp-den",sp==="night"&&isAlive()&&wwVampChat());
  $("chat-area").classList.toggle("fox-den",sp==="night"&&isAlive()&&wwFoxChat());
  $("chat-area").classList.toggle("love-den",sp==="night"&&isAlive()&&wwMateChat("lover"));
  $("chat-area").classList.toggle("share-den",sp==="night"&&isAlive()&&wwMateChat("shared"));
  $("chat-input").disabled=!canChat;
  $("btn-send").disabled=!canChat;
  document.querySelectorAll(".rxn-btn").forEach(b=>b.disabled=!canChat);
  $("chat-input").placeholder=
    sp==="night"   ? (isWolfRole(G.myRole)?"🐺 狼チャット（仲間のみ）":wwVampChat()?"🦇 吸血鬼陣営チャット（仲間のみ）":wwFoxChat()?"🦊 妖狐チャット（妖狐同士のみ）":wwMateChat("lover")?"💕 恋人チャット（2人だけ）":wwMateChat("shared")?"🤝 共有者チャット（共有者のみ）":"💤 夜は眠っています…")
    :sp==="discuss"? (isAlive()?"💬 自由に話し合ってください":"💀 発言できません")
    :                (isAlive()?"🗳️ 投票フェーズです（チャット可）":"💀 発言できません");

  if(window.TeamChat) TeamChat.refresh();

  // 観戦チャット：死亡者のみ表示
  const dead=!isAlive();
  $("spec-bar").style.display=dead?"flex":"none";
  // リアクションバーと通常チャット行は死亡者には不要なので非表示（画面スペースを節約）
  $("reaction-bar").style.display=dead?"none":"flex";
  $("chat-row").style.display=dead?"none":"flex";

  renderPlayers();
  renderAction();
}

/** 中身が変わった時だけ書き直す。同じ内容で書き直すと、押している途中のボタンが消えて、押したことにならないため */
function putHtml(el,h){ if(el._h===h&&el._f===el.firstChild) return; el.innerHTML=h; el._h=h; el._f=el.firstChild; }
function renderPlayers(){
  const sp=G.subphase;
  const alive=isAlive();
  let h="";
  // 襲撃先の印（人狼の画面にだけ）：仲間や自分が狙っている人のカードを赤く光らせる。新しく狙われた瞬間は爪で切り裂く
  const markOn=sp==="night"&&alive&&isWolfRole(G.myRole)&&G.round>1;
  const prevMarked=G._wolfMarked||new Set(), nowMarked=new Set();
  G.players.forEach(p=>{
    const isMe=p.name===G.myName, dead=!p.alive;
    const isWolfAlly=isWolfRole(G.myRole)&&isWolfRole(p.role)&&!isMe;
    const isAllyMember=G.allies.members&&G.allies.members.find(m=>m.id===p.id)&&!isMe;

    let btn="";
    if(alive&&!isMe&&!dead&&!G.transitioning){
      if(sp==="night"){
        if(isWolfRole(G.myRole)&&!isWolfAlly&&G.round>1){
          const s=p.id===G.myNightTarget;
          const wc=G.wolfTally[p.id]||0;
          const wb=wc>0?`<span class="vbadge">${wc}</span>`:"";
          btn=`<button class="pb ${s?"sel-wolf":G.wolfSuggest&&G.wolfSuggest.id===p.id?"wolf-sug":""}" onclick="doNight('${p.id}')">${s?"🎯狙中":"🗡️狙う"}${wb}</button>`;
        }else if(G.myRole==="seer"){
          if(G.seerDivineUsed){
            // 使用済み：対象だけ表示、他はボタンなし
            if(p.id===G.myNightTarget)
              btn=`<span class="pb sel-seer" style="opacity:.7;cursor:default">🔮占済</span>`;
          }else if(!wwFxClosed()){
            const s=p.id===G.myNightTarget;
            btn=`<button class="pb ${s?"sel-seer":""}" onclick="doNight('${p.id}')">${s?"🔮選択中":"🔮占う"}</button>`;
          }
        }else if(G.myRole==="creator"){   // 👑 千里眼
          if(G.seerDivineUsed){
            if(p.id===G.myNightTarget) btn=`<span class="pb sel-seer cr-eye" style="cursor:default">👁️見た</span>`;
          }else if(!wwFxClosed()) btn=`<button class="pb cr-eye" onclick="doNight('${p.id}')">👁️ 千里眼</button>`;
        }else if(G.myRole==="guard"&&G.round>1){
          const s=p.id===G.myNightTarget;
          btn=`<button class="pb ${s?"sel-guard":""}" onclick="doNight('${p.id}')">${s?"🛡️護中":"🛡️守る"}</button>`;
        }else if(wwCanBite()&&!isAllyMember){
          const s=p.id===G.myNightTarget;
          btn=`<button class="pb ${s?"sel-wolf":""}" onclick="doNight('${p.id}')">${s?"🦇噛む中":"🦇噛む"}${(G.vampTally[p.id]||0)>0?`<span class="vbadge">${G.vampTally[p.id]}</span>`:""}</button>`;
        }else if(isVampRole(G.myRole)&&(G.vampTally[p.id]||0)>0){
          btn=`<span class="pb sel-wolf" style="cursor:default">🦇狙い<span class="vbadge">${G.vampTally[p.id]}</span></span>`;   // 噛めない夜・眷属：仲間の狙いだけ見せる
        }
      }else if(sp==="vote"){
        // 誰が何票か非公開：自分の投票先のみハイライト
        const vs=p.id===G.myVote;
        btn=`<button class="pb ${vs?"sel-vote":""}" onclick="doVote('${p.id}')">${vs?"✅ 投票済":"🗳️ 投票"}</button>`;
        if(G.myRole==="knight"&&!G.knightUsed&&!wwFxClosed())
          btn+=` <button class="pb acc" onclick="knightAccuse('${p.id}')">⚔️断罪</button>`;
      }else if(sp==="discuss"){
        // 議論中：騎士の断罪のみ（票数非表示）
        if(G.myRole==="knight"&&!G.knightUsed&&!wwFxClosed())
          btn=`<button class="pb acc" onclick="knightAccuse('${p.id}')">⚔️断罪</button>`;
      }
    }

    // タグ
    let tags="";
    if(isWolfAlly) tags+=`<span class="pc-tag" style="color:#ff8888">🐺仲間</span>`;
    else if(isAllyMember){
      const t=G.allies.type;
      const label=t==="vampire"?((G.allies.members.find(m=>m.id===p.id)||{}).role==="thrall"?"🩸眷属":"🦇吸血鬼"):{wolf:"🐺仲間",fox:"🦊妖狐",shared:"🤝共有",lover:"💕恋人"}[t]||"仲間";
      tags+=`<span class="pc-tag" style="color:${t==="vampire"?"#ff8aa0":"#88ccff"}">${label}</span>`;
    }
    if(G.myRole==="medium"&&G.mediumResults[p.id]){
      const r=G.mediumResults[p.id];
      tags+=`<span class="pc-tag" style="color:${r.isWolf?"#ff7070":"#70e890"}">👁️ ${r.isWolf?"人狼だった":"人狼ではなかった"}</span>`;
    }
    if(WwCreator.on()) tags+=WwCreator.tag(p.id);
    if(G.myRole==="seer"&&G.seerResults[p.id]){
      const r=G.seerResults[p.id];
      const col=r.isWolf?"#ff7070":"#70e890";
      const lbl=r.isWolf?"🐺人狼":"🕊️人狼でない";
      tags+=`<span class="pc-tag" style="color:${col}">${lbl}</span>`;
    }

    if(sp==="night"&&!dead&&G.wolfSuggest&&G.wolfSuggest.id===p.id&&p.id!==G.myNightTarget&&isWolfRole(G.myRole)) tags+=`<span class="pc-tag wolf-sug-t">💡 ${escHtml(G.wolfSuggest.by)}のおすすめ</span>`;
    let mk="";
    if(markOn&&!dead&&!isWolfAlly&&!isMe&&((G.wolfTally[p.id]||0)>0||p.id===G.myNightTarget)){
      nowMarked.add(p.id);
      mk=" wolf-marked"+(prevMarked.has(p.id)?"":" wolf-slash");
    }
    const hasRes=dead&&G.myRole==="medium"&&G.mediumResults[p.id]?" res":"";   // 霊媒の印が付いた死者は見やすく
    h+=`<div class="pc ${dead?"dead":""} ${isMe?"me":""}${mk}${hasRes}">
      <span class="pc-icon">${p.cpu?(dead?"💀":"🤖"):(p.avatar?`<span class="pc-av${dead?" dead":""}">${wwAv(p,32,dead?"💀":"😊")}${dead?'<i class="pc-av-skull">💀</i>':""}</span>`:(dead?"💀":"😊"))}</span>
      <div style="flex:1;min-width:0">
        <div class="pc-name ${dead?"dn":""}">${p.offline?'<span title="切断中">📴</span> ':""}${escHtml(p.name)}${isMe?` <small style="color:#5577ee">(自分)</small>`:""}</div>
        ${tags}
      </div>
      ${btn}</div>`;
  });
  putHtml($("players-list"),h);
  { const many=G.players.length>WW_MAX_PLAYERS, h3=document.querySelector("#players-panel h3"); $("players-list").classList.toggle("many",many);
    if(h3) h3.innerHTML=many?`👥 プレイヤー <span class="ww-unl-cnt">♾️ ${G.players.length}人（生存 ${G.players.filter(p=>p.alive).length}）</span>`:"👥 プレイヤー"; }
  G._wolfMarked=nowMarked;
}

function renderAction(){
  const sp=G.subphase, r=G.myRole, panel=$("action-panel");
  if(!r){panel.innerHTML="";return;}
  if(G.transitioning){ panel.innerHTML=`<div class="ap-title">⏳ まもなく次のフェーズです…</div>`; return; }

  // チーム情報ボックス
  let teamBox="";
  if(G.allies&&G.allies.members&&G.allies.members.length){
    const t=G.allies.type;
    const icons={wolf:"🐺",fox:"🦊",shared:"🤝",fanatic_wolf_reveal:"😤",heretic_fox_reveal:"🎭",lover:"💕",vampire:"🦇"};
    const labels={vampire:"吸血鬼陣営の仲間",wolf:"仲間の人狼",fox:r==="heretic"?"守る妖狐":"仲間の妖狐",shared:"共有者",
                  fanatic_wolf_reveal:"人狼（狂信者として把握）",heretic_fox_reveal:"妖狐（背徳者として把握）",lover:"恋人"};
    const members=G.allies.members.filter(m=>m.name!==G.myName).map(m=>m.name).join("、");
    if(members&&t==="vampire"){   // 🦇 吸血鬼と眷属を分けて出す
      const of=th=>G.allies.members.filter(m=>m.name!==G.myName&&(m.role==="thrall")===th).map(m=>escHtml(m.name)).join("、"), v=of(false), k=of(true);
      teamBox=`<div class="team-reveal-box">${[v&&`🦇 ${r==="vampire"?"仲間の吸血鬼":"吸血鬼"}：<b>${v}</b>`,k&&`🩸 ${r==="thrall"?"仲間の眷属":"眷属"}：<b>${k}</b>`].filter(Boolean).join("<br>")}</div>`;
    }
    else if(members) teamBox=`<div class="team-reveal-box">${icons[t]||"👥"} ${labels[t]||"仲間"}：<b>${members}</b></div>`;
  }

  let h="";

  if(sp==="night"){
    const tgt=G.myNightTarget?G.players.find(p=>p.id===G.myNightTarget):null;
    if(G.dawn){
      h=`<div class="ap-title ap-other">🌅 夜明け前…</div><div class="ap-info">まもなく朝が来ます</div>`;
    }else if(!isAlive()){
      h=`<div class="ap-title ap-other">💀 あなたはすでに死亡しています</div>`;
    }else if(isWolfRole(r)&&G.round>1){
      h=`<div class="ap-title ap-wolf">🐺 夜の行動 — 誰を襲いますか？</div>
         ${teamBox}
         <div class="ap-status">${tgt?`🎯 <b>${tgt.name}</b> を狙っています`:'<span class="dir-pc">← 左</span><span class="dir-sp">↑ 上</span>のプレイヤーを選んでください'}</div>
         <div class="ap-info">💬 チャット欄で仲間の人狼と話せます</div>`;
    }else if(r==="seer"){
      const res=Object.entries(G.seerResults).map(([id,sr])=>{
        const p=G.players.find(p=>p.id===id);if(!p)return"";
        const cls=sr.isWolf?"seer-wolf":"seer-vill";
        const lbl=sr.isWolf?"🐺 人狼でした":"🕊️ 人狼ではありませんでした";
        return `<div class="seer-row ${cls}">${sr.night?`${sr.night}夜目 `:""}${escHtml(p.name)}：${lbl}</div>`;
      }).join("");
      const tgt2=G.myNightTarget?G.players.find(p=>p.id===G.myNightTarget):null;
      h=`<div class="ap-title ap-seer">🔮 占い — 誰を占いますか？</div>
         <div class="ap-status">${tgt2?`🔮 <b>${tgt2.name}</b> を占いました`:G.seerDivineUsed?"🔮 今夜はもう占いました":'<span class="dir-pc">← 左</span><span class="dir-sp">↑ 上</span>のプレイヤーを選んでください'}</div>
         ${res?`<div style="margin-top:6px"><b style="font-size:11px;color:#5060a0">占い結果メモ</b>${res}</div>`:""}`;
    }else if(r==="creator"){
      const m=WwCreator.memo();
      h=`<div class="ap-title" style="color:#ffd76a">👁️ 千里眼 — 誰の姿を見通しますか？</div>
         <div class="ap-status">${G.seerDivineUsed?(tgt?`👁️ <b>${escHtml(tgt.name)}</b> の姿を見通しました`:"👁️ 今夜はもう使いました"):'<span class="dir-pc">← 左</span><span class="dir-sp">↑ 上</span>のプレイヤーを選んでください'}</div>
         ${m?`<div style="margin-top:6px"><b style="font-size:11px;color:#ffd76a">千里眼メモ</b>${m}</div>`:""}`;
    }else if(r==="guard"&&G.round>1){
      h=`<div class="ap-title ap-guard">🛡️ 護衛 — 誰を守りますか？</div>
         <div class="ap-status">${tgt?`🛡️ <b>${tgt.name}</b> を守っています`:'<span class="dir-pc">← 左</span><span class="dir-sp">↑ 上</span>のプレイヤーを選んでください'}</div>`;
    }else if(r==="fanatic"){
      h=`<div class="ap-title ap-wolf">😤 狂信者</div>${teamBox}
         <div class="ap-info">人狼陣営の一員です。夜の行動はできません。</div>`;
    }else if(r==="fox"){
      h=`<div class="ap-title ap-fox" style="color:#ffc050">🦊 妖狐</div>${teamBox}
         <div class="ap-info">人狼に襲われても死にませんが、占われると死亡します。村人陣営か人狼陣営が勝った時に生きていれば、代わりに妖狐陣営の勝利になります。${wwFoxChat()?"夜は下のチャットで妖狐同士で話せます。":""}</div>`;
    }else if(r==="heretic"){
      h=`<div class="ap-title ap-fox" style="color:#ffc050">🎭 背徳者</div>${teamBox}
         <div class="ap-info">1人で妖狐を守りましょう。占い師を名乗る、身代わりになる、疑いをそらすなど。妖狐が生き残れば、あなたが死亡していても勝利です。妖狐が全員死亡すると、あなたも後を追って死亡します。</div>`;
    }else if(r==="vampire"){
      const can=wwCanBite();
      h=`<div class="ap-title" style="color:#ff6a85">🦇 吸血鬼</div>${teamBox}
         <div class="ap-status">${can?(tgt?`🦇 <b>${tgt.name}</b> を噛みます`:'<span class="dir-pc">← 左</span><span class="dir-sp">↑ 上</span>のプレイヤーを選んで噛んでください'):(G.round<2?"今夜は噛めません（2夜目から）":"今夜は噛めません（2夜に1回）")}</div>
         <div class="ap-info">噛んだ人は眷属（仲間）になります。生き残った全員が吸血鬼陣営になれば勝利です。${wwVampChat()?"下のチャットで仲間と相談できます。":""}</div>`;
    }else if(r==="thrall"){
      h=`<div class="ap-title" style="color:#ff6a85">🩸 眷属</div>${teamBox}
         <div class="ap-info">吸血鬼陣営の一員です。夜の行動はできませんが、下のチャットで仲間と相談できます。人狼を残しつつ、最後に吸血鬼陣営だけが残るように立ち回ろう。</div>`;
    }else if(r==="apothecary"){
      h=`<div class="ap-title" style="color:#5fe0a0">🧪 薬師</div>
         <div class="ap-info">夜明け前、人狼に襲われた人がわかったときに、薬で助けられます（自分には使えません）。</div>
         <div class="ap-status">${G.potionUsed?"🧪 薬はもう使いました":"🧪 薬：のこり <b>1</b> 回"}</div>`;
    }else if(r==="medium"){
      h=`<div class="ap-title ap-medium">👁️ 霊媒師</div>
         <div class="ap-info">処刑された者が人狼だったかどうかが、夜明けにわかります。</div>
         <div class="ap-info" style="margin-top:4px">😴 夜明けをお待ちください…</div>`;
    }else{
      h=`<div class="ap-title ap-other">😴 夜が明けるのをお待ちください</div>
         ${teamBox}
         <div class="ap-info">${G.myRoleIcon||""} あなたの役職：<b>${G.myRoleName}</b></div>
         <div class="ap-info">${G.myRoleDesc||""}</div>
         ${wwMateChat("lover")?'<div class="ap-info" style="color:#ffc4dc">💬 下のチャットで、恋人と2人だけで話せます</div>':wwMateChat("shared")?'<div class="ap-info" style="color:#8fe6de">💬 下のチャットで、共有者だけで話せます</div>':""}`;
    }

  }else if(sp==="discuss"){
    h=`<div class="ap-title ap-discuss">💬 議論フェーズ — 自由に話し合ってください！</div>
       ${teamBox}
       <div class="ap-info">投票は次の投票フェーズで行います</div>`;
    if(r==="knight"&&!G.knightUsed)
      h+=`<div class="ap-info" style="color:#ffcc55">⚔️ 断罪（1回限り）：プレイヤー横のボタンで使用可</div>`;

  }else{
    // vote
    const tvt=G.myVote?G.players.find(p=>p.id===G.myVote):null;
    const al=G.players.filter(p=>p.alive).length;
    const cast=G.voteCast||0;
    const vtotal=G.voteTotal||al;
    const remain=vtotal-cast;
    h=`<div class="ap-title ap-day">🗳️ 投票フェーズ — 誰を処刑しますか？</div>
       ${teamBox}
       <div class="ap-status">あなたの投票：${tvt?`<b>${escHtml(tvt.name)}</b>${WwCreator.on()?`（${WwCreator.use()}票）`:""}`:G.myVote==="SAVE"?"<b>💾 ためる</b>":G.myVote==="SKIP"?"<b>⏭ スキップ</b>":"（未投票）"}</div>
       <div class="ap-status" style="font-size:18px;font-weight:700;margin-top:6px">
         <span id="vc-cast" style="color:#f5a020">${cast}</span>
         <span id="vc-total" style="color:#7080a0"> / ${vtotal}票</span>
         <span id="vc-left" style="color:#a0b0c0;font-size:13px;margin-left:8px">あと${remain}人</span>
       </div>`;
    if(isAlive()&&WwCreator.on()) h+=WwCreator.voteBox();
    if(isAlive()) h+=`<button class="ww-skip-vote${G.myVote==="SKIP"?" on":""}" onclick="doVote(null)">${G.myVote==="SKIP"?"✅ スキップ済み":"⏭ 投票をスキップ"}</button>
       <div class="ap-info" style="font-size:11px">スキップが一番多い票数と同じか多いと、本日の処刑は見送りになります（投票しなかった人は数えません）</div>`;
    if(r==="knight"&&!G.knightUsed)
      h+=`<div class="ap-info" style="color:#ffcc55">⚔️ 断罪（1回限り）も使用可能です</div>`;
    if(r==="knight"&&G.knightUsed)
      h+=`<div class="ap-info" style="color:#5060a0">⚔️ 断罪：使用済み</div>`;
  }

  // 残り5秒で受付終了した能力があれば知らせる
  if(wwFxClosed()&&isAlive()&&(((G.myRole==="seer"||WwCreator.on())&&sp==="night"&&!G.seerDivineUsed)||(G.myRole==="knight"&&!G.knightUsed&&(sp==="discuss"||sp==="vote"))))
    h+=`<div class="ap-info" style="margin-top:8px;color:#ff9aa6">⏳ 残り5秒を切ったため、${G.myRole==="seer"?"占い":WwCreator.on()?"千里眼":"断罪"}の受付は終了しました</div>`;
  putHtml(panel,h);
}

/* ══════════════════════════════════
   ゲームアクション
══════════════════════════════════ */
/* 🐺 仲間の人狼を狙う時だけ、確認を出す（わざと襲うこともできるルール。押しまちがいを防ぐため）。夜が終わったら、確認は自動で閉じる */
async function wwConfirmAlly(targetId){
  const m=isWolfRole(G.myRole)&&targetId!==G.myNightTarget&&G.allies&&G.allies.type==="wolf"&&(G.allies.members||[]).find(x=>x.id===targetId);
  if(!m) return true;
  const round=G.round, live=()=>G.subphase==="night"&&!G.transitioning&&G.round===round&&isAlive();
  const cpu=G.players.some(p=>p.cpu&&p.alive&&p.id!==targetId&&G.allies.members.some(x=>x.id===p.id));
  const msg=`${m.name} は、仲間の人狼です。本当に狙いますか？\n仲間が死亡すると、人狼の数が減ります。${cpu?"\nCPUの仲間も、同じ相手に合わせます。":""}`;
  const t=setInterval(()=>{ if(!live()){ const b=document.querySelector("#lwd-ov .lwd-no"); if(b) b.click(); } },250);
  const ok=await (window.LwDialog?LwDialog.confirm(msg,{danger:true,ok:"狙う",cancel:"やめる",icon:"🐺"}):Promise.resolve(confirm(msg)));
  clearInterval(t);
  return ok&&live();
}
async function doNight(targetId){
  if(G.subphase!=="night"||!isAlive()||G.transitioning)return;
  if(!(await wwConfirmAlly(targetId))) return;
  const once=G.myRole==="seer"||G.myRole==="creator";
  if(once&&G.seerDivineUsed)return; // 占い済み・千里眼を使った
  if(once&&wwFxClosed())return;     // 残り5秒：受付終了
  socket.emit("nightAction",{roomId:G.roomId,targetId});
  G.myNightTarget=targetId; sfx("pop"); renderPlayers(); renderAction();
}
/* targetId が null ＝ 投票をスキップ（スキップも1つの選択肢として数える） */
function doVote(targetId){
  if(G.subphase!=="vote"||!isAlive()||G.transitioning)return;
  socket.emit("vote",{roomId:G.roomId,targetId:targetId||null,n:WwCreator.on()?WwCreator.use():undefined});
  G.myVote=targetId||"SKIP"; sfx("pop"); renderPlayers(); renderAction();
  if(targetId&&WwCreator.on()) WwCreator.useFx();
}
async function knightAccuse(targetId){
  if(!isAlive()||G.knightUsed)return;
  const t=G.players.find(p=>p.id===targetId);
  if(wwFxClosed())return; // 残り5秒：受付終了
  if(!(await (window.LwDialog ? LwDialog.confirm(`本当に ${t?.name} を断罪しますか？\n人狼なら討伐成功。外れると自分が死亡します。`,{ danger: true, ok: '断罪する', cancel: 'やめる', icon: '⚔️' }) : Promise.resolve(confirm(`本当に ${t?.name} を断罪しますか？\n人狼なら討伐成功。外れると自分が死亡します。`)))))return;
  if(wwFxClosed()){ addLog("⏳ 残り5秒を切ったため、断罪の受付は終了しました","sys"); return; }
  socket.emit("knightAccuse",{roomId:G.roomId,targetId});
}

/* ✏️ チャットの決まり（サーバーと同じ）：100文字まで・1秒に1回・5秒に5回まで。残り20文字を切ったら残りの文字数を出す */
const CHAT_MAX=100, _chatTimes={};
function chatGuard(inp){
  const now=Date.now(), t=(_chatTimes[inp.id]||[]).filter(x=>now-x<5000);
  if((t.length&&now-t[t.length-1]<1000)||t.length>=5){ _chatTimes[inp.id]=t; chatHint(inp,"⏳ 少し待ってから送ってください"); return false; }
  t.push(now); _chatTimes[inp.id]=t; return true;
}
function chatHint(inp,text){
  let h=inp.parentNode&&inp.parentNode.querySelector(".chat-left[data-for='"+inp.id+"']");
  if(!h&&inp.parentNode){ h=document.createElement("span"); h.className="chat-left"; h.dataset.for=inp.id; h.style.cssText="flex-shrink:0;align-self:center;margin:0 6px;font-size:11px;font-weight:700;color:#f5c06a;white-space:nowrap"; inp.insertAdjacentElement("afterend",h); }
  if(!h) return;
  h.textContent=text||""; h.style.display=text?"":"none";
  clearTimeout(h._t); if(text&&text.startsWith("⏳")) h._t=setTimeout(()=>chatCount(inp),1800);
}
function chatCount(inp){ const left=CHAT_MAX-Array.from(inp.value||"").length; chatHint(inp, left<=20?`残り${Math.max(0,left)}文字`:""); }
document.addEventListener("input",e=>{ const t=e.target; if(t&&t.maxLength===CHAT_MAX&&/chat|spec/.test(t.id)) chatCount(t); });
function sendChat(){
  const inp=$("chat-input"),msg=inp.value.trim();
  if(!msg||!isAlive())return;
  if(G.subphase==="night"&&!wwNightChat())return;   // 夜は人狼・🦇吸血鬼陣営・🦊妖狐陣営のチャットだけ
  if(!chatGuard(inp))return;
  socket.emit("chat",{roomId:G.roomId,message:msg,team:wwTeamFlag()}); inp.value=""; chatCount(inp);
}

/* 観戦チャット（死亡者のみ送信可。生存者には届かない） */
function sendSpecChat(){
  const inp=$("spec-input"),msg=inp.value.trim();
  if(!msg||isAlive())return;
  if(!chatGuard(inp))return;
  socket.emit("specChat",{roomId:G.roomId,message:msg}); inp.value=""; chatCount(inp);
}

/* 簡易リアクション（😀👍❗🤔😂など）。sendChatと同じ発言制限を流用 */
let _reactionCooldown=false;
function sendReaction(emoji){
  if(_reactionCooldown||!isAlive())return;
  if(G.subphase==="night"&&!wwNightChat())return;
  socket.emit("chat",{roomId:G.roomId,message:emoji,team:wwTeamFlag()});
  _reactionCooldown=true;
  setTimeout(()=>{_reactionCooldown=false;},800); // 連打防止
}



/* ══════════════════════════════════
   役職確認ウィンドウ（ゲーム開始時）
══════════════════════════════════ */
const WW_TEAM_LABEL={village:"🏘️ 村人陣営",wolf:"🐺 人狼陣営",fox:"🦊 妖狐陣営",lover:"💕 恋人陣営",other:"🎭 第三陣営",vampire:"🦇 吸血鬼陣営"};
const WW_ALLY_LABEL={wolf:"🐺 仲間の人狼",fox:"🦊 仲間の妖狐",shared:"🤝 共有者の仲間",lover:"💕 あなたの恋人",vampire:"🦇 仲間の吸血鬼"};
let _rrTimer=null,_rrEnd=0;
function wwRoleModalHtml(){
  const a=G.allies&&G.allies.members?G.allies.members.filter(m=>m.name!==G.myName):[];
  const allies=a.length?`<div class="rr-allies"><div class="rr-allies-t">${WW_ALLY_LABEL[G.allies.type]||"仲間"}</div>${a.map(m=>`<span>${escHtml(m.name)}</span>`).join("")}</div>`:"";
  return `<div class="rr-sub">あなたの役職</div>
    <div class="rr-icon">${WwCreator.on()?'<span class="cr-face"></span>':G.myRoleIcon||"❓"}</div>
    <div class="rr-name t-${G.myTeam||"village"}">${escHtml(G.myRoleName||"？")}</div>
    <div class="rr-team t-${G.myTeam||"village"}">${WW_TEAM_LABEL[G.myTeam]||""}</div>
    <div class="rr-desc">${escHtml(G.myRoleDesc||"")}</div>
    ${allies}
    <div class="rr-warn">⚠️ この画面は自分だけに見えています</div>
    <button class="rr-btn" id="rr-btn" onclick="wwRoleAck()">✅ 役職を確認しました</button>
    <div class="rr-prog" id="rr-prog"></div>
    <div class="rr-timer">自動開始まで <b id="rr-sec"></b> 秒</div>`;
}
function escHtml(t){ return String(t).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
function wwShowRoleModal(seconds,total){
  let m=$("ww-role-modal");
  if(!m){ m=document.createElement("div"); m.id="ww-role-modal"; m.innerHTML='<div class="rr-card" id="rr-card"></div>'; document.body.appendChild(m); }
  $("rr-card").className="rr-card t-"+(WwCreator.on()?"creator":G.myTeam||"village");
  $("rr-card").innerHTML=wwRoleModalHtml();
  m.style.display="flex";
  $("rr-prog").textContent=total>1?`0 / ${total} 人が確認しました`:"";
  _rrEnd=Date.now()+seconds*1000;
  const tick=()=>{ const e=$("rr-sec"); if(e) e.textContent=Math.max(0,Math.ceil((_rrEnd-Date.now())/1000)); };
  tick(); if(_rrTimer) clearInterval(_rrTimer); _rrTimer=setInterval(tick,250);
}
function wwHideRoleModal(){ if(window.RoleWish) RoleWish.stop(); if(_rrTimer){clearInterval(_rrTimer);_rrTimer=null;} const m=$("ww-role-modal"); if(m) m.style.display="none"; }
function wwRoleAck(){
  const b=$("rr-btn"); if(!b||b.disabled) return;
  b.disabled=true; b.textContent="✅ 確認済み"; sfx("pop");
  const p=$("rr-prog"); if(p&&!p.textContent) p.textContent="まもなく第1夜が始まります…";
  socket.emit("roleAck",G.roomId);
}
socket.on("roleRevealStart",({seconds,total})=>{
  if(window.EndingFx&&EndingFx.isPlaying()&&!G._over) EndingFx.stop();   // 念のため：オープニングが残っていたら閉じる
  if(G._revealSfx){ G._revealSfx=false; sfx("reveal"); }                 // オープニング中に届いた役職の効果音は、ここで鳴らす
  // yourRole / teamReveal と同時に届くので、少し待ってから描画する
  setTimeout(()=>{ wwShowRoleModal(seconds,total);
    const dl=G.deal; G.deal=null;   // 🃏 希望を出す：先にカードを引く（役職の説明は、その下で待っている）
    if(dl&&dl.mode==="wish"&&window.RoleWish) RoleWish.draw(dl,{icon:G.myRoleIcon||"❓",name:G.myRoleName||"？",team:WW_TEAM_LABEL[G.myTeam]||"",cls:WW_WOLFISH(G.myTeam||"village")});
  },60);
});
socket.on("roleAckProgress",({done,total})=>{ const p=$("rr-prog"); if(p&&total>1) p.textContent=`${done} / ${total} 人が確認しました`; });


/* ══════════════════════════════════
   結果ウィンドウ・演出（処刑・襲撃・夜明け・勝敗）
══════════════════════════════════ */
const wwReduceMotion=(()=>{ try{ return matchMedia("(prefers-reduced-motion: reduce)").matches; }catch(e){ return false; } })();
const wwWait=ms=>new Promise(r=>setTimeout(r,ms*(window.MyPage?MyPage.fxScale():1)));   // マイページ「演出を短めに」で短くなる
let wwDramaToken=0, _resTimer=null, _ackInfo=null;
function wwLayer(){ let el=$("ww-drama"); if(!el){ el=document.createElement("div"); el.id="ww-drama"; document.body.appendChild(el); } return el; }
function wwDramaClear(){ const el=$("ww-drama"); if(el){ el.innerHTML=""; el.className=""; } }
function wwShake(d){
  if(wwReduceMotion) return;
  const root=$("s-game"); if(!root) return; d=d||10;
  root.animate([{transform:"translate(0,0)"},{transform:`translate(${-d}px,${d/2}px)`},{transform:`translate(${d}px,${-d/2}px)`},
    {transform:`translate(${-d/2}px,${-d/3}px)`},{transform:`translate(${d/3}px,${d/3}px)`},{transform:"translate(0,0)"}],{duration:450,easing:"ease-out"});
}
/* 処刑：暗転 →「投票の結果……」→ 名前を1文字ずつ → 揺れと重い音 */
async function wwDramaExecute(name){
  const tk=++wwDramaToken, L=wwLayer();
  L.className="on exec";
  L.innerHTML='<div class="ld-center"><div class="ld-pre">投票の結果……</div><div class="ld-name" id="ld-name"></div><div class="ld-verdict" id="ld-verdict"></div></div>';
  sfx("phase");
  await wwWait(900); if(tk!==wwDramaToken) return false;
  const nm=$("ld-name"); nm.style.setProperty("--nl",Math.max(4,[...String(name||"処刑者なし")].reduce((a,c)=>a+(/[WMwm@]/.test(c)?1:c.charCodeAt(0)<256?.66:c.length>1?1.3:1),0)));   // 名前の長さ（スマホで1行に入る大きさにする）
  for(const ch of [...(name||"処刑者なし")]){ nm.textContent+=ch; sfx("tick"); await wwWait(110); if(tk!==wwDramaToken) return false; }
  await wwWait(250); if(tk!==wwDramaToken) return false;
  const v=$("ld-verdict");
  if(name){ v.textContent="処刑"; v.className="ld-verdict bad"; L.classList.add("flash"); wwShake(12); sfx("execute"); }
  else { v.textContent="本日の処刑なし"; v.className="ld-verdict"; sfx("neutral"); }
  await wwWait(1100); if(tk!==wwDramaToken) return false;
  wwDramaClear(); return true;
}
/* 死に方ごとの演出（呪殺・猫又・復讐者の道連れなど）と、自分が死んだ時の演出 */
function wwDeathFx(died){
  if(!window.RoleFx||wwReplaying()) return Promise.resolve();
  return RoleFx.deaths((died||[]).map(x=>({name:x.name,cause:x.cause,me:x.name===G.myName})));
}
/* 演出のあとに死者の演出を流す。その間に次のフェーズへ進んでいたら（他の人が全員確認済みなど）、古い結果ウィンドウは出さない */
let _resSeq=0;
/* 夜明けの結果と一緒に届く「本人だけの演出」（狩人の護衛成功・人狼側の襲撃失敗・妖狐の無傷・呪い師の変身）。
 * 結果ウィンドウの上で流すと、他の人が確認を押して次へ進んだ時に途中で切れてしまうので、
 * 夜明けと死に方の演出のあと、結果ウィンドウの前に流す（本人が確認するまでサーバーは待つ） */
let wwResFx=[];
function wwQueueResFx(fn){ wwResFx.push(fn); }
/* 順番待ちの演出を1つずつ流す（2か所から同時に呼ばれても、2つ同時には流さない） */
let _resPlay=null;
function wwPlayResFx(){ return _resPlay||(_resPlay=(async()=>{ while(wwResFx.length){ const f=wwResFx.shift(); try{ await f(); }catch(e){} } _resPlay=null; })()); }
function wwAfterDeaths(ok,died){
  if(!ok) return false;
  const s=_resSeq;
  // 演出の間に次のフェーズへ進んでいたら「遅れて表示」（数秒で自動で閉じる）。ゲーム終了なら出さない
  return wwDeathFx(died).then(()=>WwCreator.shows(G._crShows,"rise")).then(()=>wwPlayResFx()).then(()=>s===_resSeq?true:(G._over||document.querySelector("#s-gameover.active")?false:"late"));
}
/* 死因の短い言い方（結果ウィンドウで名前の横に出す。ログで全員に公開されている範囲だけ） */
const WW_CAUSE={curse:"占いの力",tatari:"祟り",cat:"猫又の道連れ",avenger:"復讐者の道連れ",lover:"恋人の後追い",heretic:"妖狐の後追い"};
const wwDiedName=x=>`<b>${escHtml(x.name)}</b>${WW_CAUSE[x.cause]?`<span class="res-why">${WW_CAUSE[x.cause]}</span>`:""}`;
/* 襲撃の爪あと（人狼に襲われた人がいる時だけ） → 夜明け。victim：犠牲者がいるか、claw：人狼の襲撃があったか */
async function wwDramaDawn(victim,claw){
  const tk=++wwDramaToken, L=wwLayer();
  if(claw){
    L.className="on night"; L.innerHTML='<div class="ld-claw"><i></i><i></i><i></i></div>';
    sfx("attack"); wwShake(14);
    await wwWait(1000); if(tk!==wwDramaToken) return false;
  }
  L.className="on dawn "+(victim?"blood":"calm");
  L.innerHTML='<div class="ld-sun"></div><div class="ld-center"><div class="ld-pre">夜が明けました……</div></div>';
  if(!victim) sfx("phase");
  await wwWait(1700); if(tk!==wwDramaToken) return false;
  wwDramaClear(); return true;
}
/* 勝敗の発表 */
/* 🃏 ジョーカーの単独勝利：トランプが舞い散り、1枚が裏返ってジョーカーが現れる */
async function wwDramaJoker(tk,L,name){
  L.className="on win-joker";
  const suits=[["♠",0],["♥",1],["♦",1],["♣",0]];
  const cards=Array.from({length:26},(_,i)=>{const [s,r]=suits[i%4];return `<div class="jk-card${r?" red":""}">${s}</div>`;}).join("");
  L.innerHTML=`${cards}<div class="jk-main"><div class="jk-in"><div class="jk-face"><b>🃏</b><span>JOKER</span></div><div class="jk-back"></div></div></div>
    <div class="ld-center"><div class="ld-title joker" style="opacity:0;animation:none" id="jk-t">🃏 ジョーカーの勝利</div><div class="ld-sub" style="opacity:0;animation:none" id="jk-s">${name?escHtml(name)+" ― ":""}すべてを欺いた者の勝利</div></div>`;
  sfx("shuffle");
  L.querySelectorAll(".jk-card").forEach((c,i)=>{
    const a=Math.random()*Math.PI*2, d=30+Math.random()*45;
    c.animate([{transform:"translate(0,0) rotate(0) scale(.4)",opacity:0},{opacity:1,offset:.15},
      {transform:`translate(${Math.cos(a)*d}vw,${Math.sin(a)*d}vh) rotate(${Math.random()*900-450}deg) scale(1)`,opacity:.9,offset:.75},
      {transform:`translate(${Math.cos(a)*d*1.2}vw,${Math.sin(a)*d*1.2+30}vh) rotate(${Math.random()*900-450}deg) scale(.9)`,opacity:0}],
      {duration:2400+Math.random()*900,delay:i*25,easing:"cubic-bezier(.2,.7,.3,1)",fill:"both"});
  });
  await wwWait(1100); if(tk!==wwDramaToken) return false;
  const m=L.querySelector(".jk-main"); if(m) m.classList.add("flip"); sfx("cardFlip");
  await wwWait(500); if(tk!==wwDramaToken) return false;
  sfx("cackle"); wwShake(6);
  ["jk-t","jk-s"].forEach((id,i)=>{const e=$(id); if(e){ e.style.opacity=""; e.style.animation=`ldFadeIn .7s ${i*.35}s ease both`; }});
  await wwWait(2800); if(tk!==wwDramaToken) return false;
  wwDramaClear(); return true;
}
/* ⛩️ てるてる坊主の単独勝利：雨の中で揺れる → 雲が晴れて日が差す */
async function wwDramaAngel(tk,L,name){
  L.className="on win-angel";
  const drops=Array.from({length:70},()=>`<i style="left:${Math.random()*100}%;animation-duration:${(.45+Math.random()*.35).toFixed(2)}s;animation-delay:${(-Math.random()).toFixed(2)}s"></i>`).join("");
  const doll=`<svg class="an-doll" viewBox="0 0 120 230"><line x1="60" y1="0" x2="60" y2="86" stroke="#ddd" stroke-width="2"/>
    <path d="M60 128 L22 200 Q60 214 98 200 Z" fill="#f4f4f8" stroke="#c8ccd8" stroke-width="2"/>
    <circle cx="60" cy="112" r="28" fill="#fbfbff" stroke="#c8ccd8" stroke-width="2"/>
    <path d="M42 130 Q60 138 78 130" stroke="#d04060" stroke-width="4" fill="none"/>
    <circle cx="50" cy="108" r="3" fill="#222"/><circle cx="70" cy="108" r="3" fill="#222"/>
    <path d="M51 119 Q60 125 69 119" stroke="#222" stroke-width="2" fill="none"/></svg>`;
  L.innerHTML=`<div class="an-sun"></div><div class="an-rain">${drops}</div><div class="an-cloud"></div>${doll}
    <div class="ld-center"><div class="ld-title angel" style="opacity:0;animation:none" id="an-t">⛩️ てるてる坊主の勝利</div><div class="ld-sub" style="opacity:0;animation:none" id="an-s">${name?escHtml(name)+" ― ":""}処刑こそが、私の望みでした</div></div>`;
  sfx("rain");
  await wwWait(2000); if(tk!==wwDramaToken) return false;
  L.classList.add("sunny"); sfx("sunny");
  await wwWait(700); if(tk!==wwDramaToken) return false;
  ["an-t","an-s"].forEach((id,i)=>{const e=$(id); if(e){ e.style.opacity=""; e.style.animation=`ldFadeIn .8s ${i*.4}s ease both`; }});
  await wwWait(2600); if(tk!==wwDramaToken) return false;
  wwDramaClear(); return true;
}
/* 🦇 吸血鬼陣営の勝利：闇の中で鼓動 → 赤い満月がのぼる → 月からコウモリの群れが一斉に飛び出す → 血がしたたり、タイトルが明滅して浮かぶ */
async function wwDramaVampire(tk,L,name){
  L.className="on win-vampire";
  const burst=Array.from({length:46},(_,i)=>{ const a=(i/46)*Math.PI*2+Math.random()*.3, d=45+Math.random()*55;
    return `<i style="--dx:${(Math.cos(a)*d).toFixed(1)}vw;--dy:${(Math.sin(a)*d*0.8).toFixed(1)}vh;--r:${(Math.random()*60-30)|0}deg;animation-delay:${(Math.random()*.5).toFixed(2)}s;font-size:${18+Math.random()*40|0}px">🦇</i>`; }).join("");
  const fly=Array.from({length:18},()=>`<b style="top:${Math.random()*85}%;animation-delay:${(1.6+Math.random()*2).toFixed(2)}s;animation-duration:${(2.2+Math.random()*1.6).toFixed(2)}s;font-size:${14+Math.random()*24|0}px">🦇</b>`).join("");
  const drips=Array.from({length:22},(_,i)=>`<s style="left:${(i/22*100+Math.random()*3).toFixed(1)}%;--h:${(8+Math.random()*26).toFixed(0)}vh;width:${(6+Math.random()*12)|0}px;animation-delay:${(Math.random()*.8).toFixed(2)}s"></s>`).join("");
  L.innerHTML=`<div class="vp-fog"></div><div class="vp-moon"></div><div class="vp-burst">${burst}</div><div class="vp-bats">${fly}</div><div class="vp-drips">${drips}</div><div class="vp-flash"></div>
    <div class="ld-center"><div class="ld-title vampire" style="opacity:0;animation:none" id="vp-t">🦇 吸血鬼陣営の勝利</div><div class="ld-sub" style="opacity:0;animation:none" id="vp-s">${name?escHtml(name)+" ― ":""}夜はもう、明けない</div></div>`;
  sfx("heartbeat"); setTimeout(()=>sfx("heartbeat"),650);
  await wwWait(1300); if(tk!==wwDramaToken) return false;
  L.classList.add("vp-rise"); sfx("impact"); wwShake(7);          // 月が大きく輝き、コウモリが一斉に飛び出す
  setTimeout(()=>sfx("cackle"),350);
  await wwWait(1000); if(tk!==wwDramaToken) return false;
  L.classList.add("vp-blood"); sfx("impact");                       // 血がしたたり、画面が赤く光る
  ["vp-t","vp-s"].forEach((id,i)=>{const e=$(id); if(e){ e.style.opacity=""; e.style.animation=i?`ldFadeIn .8s .5s ease both`:`vpTitle 1.1s ease both`; }});
  await wwWait(3400); if(tk!==wwDramaToken) return false;
  wwDramaClear(); return true;
}
async function wwDramaVictory(winner,d){
  const tk=++wwDramaToken, L=wwLayer();
  if(winner==="creator"&&window.CreatorShow) return CreatorShow.title();
  if(winner==="joker") return wwDramaJoker(tk,L,d&&d.specialName);
  if(winner==="angel") return wwDramaAngel(tk,L,d&&d.specialName);
  if(winner==="vampire") return wwDramaVampire(tk,L,d&&d.specialName);
  const T={village:["🏘️ 村人陣営の勝利","village"],wolf:["🐺 人狼陣営の勝利","wolf"],fox:["🦊 妖狐陣営の勝利","fox"],
           lover:["💕 恋人陣営の勝利","lover"],creator:["👑 制作者の勝利","gold"],joker:["🃏 ジョーカーの勝利","gold"],angel:["⛩️ てるてる坊主の勝利","gold"]};
  const [title,kind]=T[winner]||["ゲーム終了","gold"];
  if(kind==="wolf"||kind==="fox"){
    L.className="on win-"+kind;
    L.innerHTML=`<div class="ld-moon"></div><div class="ld-center"><div class="ld-title ${kind}">${title}</div></div>`;
    if(kind==="wolf"){ sfx("howl"); setTimeout(()=>sfx("howl"),900); }
    else sfx("foxWin");   // 🦊 神楽鈴と和風の音
  }else{
    L.className="on win-"+(kind==="village"?"village":kind==="lover"?"lover":"gold");
    const cols=kind==="lover"?["#ff7ab8","#ffb0d8","#ff4f8f","#ffd0e8"]:["#ffd75e","#ff7a7a","#7ad0ff","#9dff8a","#e0a0ff"];
    const conf=Array.from({length:70},()=>`<i style="left:${Math.random()*100}%;background:${cols[Math.floor(Math.random()*cols.length)]};animation-delay:${(Math.random()*1.2).toFixed(2)}s;animation-duration:${(2+Math.random()*1.5).toFixed(2)}s"></i>`).join("");
    L.innerHTML=`<div class="ld-rays"></div><div class="ld-confetti">${conf}</div><div class="ld-center"><div class="ld-title ${kind}">${title}</div></div>`;
    if(kind==="village") sfx("villageWin");      // 🏘 ファンファーレと鐘
    else if(kind==="lover") sfx("loverWin");     // 💕 ハープと祝福の鐘
  }
  await wwWait(3000); if(tk!==wwDramaToken) return false;
  wwDramaClear(); return true;
}
/* 結果ウィンドウ */
/** 🔌 結果ウィンドウの中身を覚えておく（再読み込みで戻ってきた時に、もう一度出すため） */
function wwSaveResult(kind,header,html){ try{ sessionStorage.setItem("wwLastResult",JSON.stringify({roomId:G.roomId,round:G.round,kind,header,html})); }catch(e){} }
function wwShowResultModal(kind,header,html,late){
  if(!late&&!G._resRestoring) wwSaveResult(kind,header,html);
  let m=$("ww-result-modal");
  if(!m){ m=document.createElement("div"); m.id="ww-result-modal";
    m.innerHTML='<div class="res-card" id="res-card"><div class="res-header" id="res-header"></div><div id="res-body"></div><button class="rr-btn" id="res-btn" onclick="wwResultAck()">✅ 確認しました</button><div class="rr-prog" id="res-prog"></div><div class="rr-timer">自動で進むまで <b id="res-sec"></b> 秒</div></div>';
    document.body.appendChild(m); }
  $("res-card").className="res-card "+kind;
  $("res-header").textContent=header;
  $("res-body").innerHTML=html;
  const b=$("res-btn"); b.style.display=(isAlive()||G._ackMe)&&!late?"":"none"; b.disabled=false; b.textContent="✅ 確認しました";
  // 遅れて表示：もう次のフェーズに進んでいるので、5秒で自動で閉じる（クリックでもすぐ閉じる）
  const lateEnd=late?Date.now()+5000:0;
  m.onclick=late?(()=>wwHideResultModal()):null;
  $("res-prog").textContent=!late&&_ackInfo&&_ackInfo.total>1?`${_ackInfo.done||0} / ${_ackInfo.total} 人が確認しました`:"";
  m.style.display="flex";
  const tick=()=>{
    const left=lateEnd?Math.ceil((lateEnd-Date.now())/1000):_ackInfo?Math.ceil((_ackInfo.end-Date.now())/1000):10;
    $("res-sec").textContent=Math.max(0,left);
    if(lateEnd&&left<=0){ wwHideResultModal(); return; }
    if(left<=-3) wwHideResultModal(); // 念のため：締め切りを過ぎても残っていたら閉じる（画面が止まったままにならないように）
  };
  tick(); if(_resTimer) clearInterval(_resTimer); _resTimer=setInterval(tick,250);
}
function wwHideResultModal(){
  _resSeq++; wwDramaToken++; wwDramaClear();
  if(_resTimer){clearInterval(_resTimer);_resTimer=null;}
  const m=$("ww-result-modal"); if(m) m.style.display="none";
}
function wwResultAck(){ const b=$("res-btn"); if(!b||b.disabled) return; b.disabled=true; b.textContent="✅ 確認済み"; socket.emit("resultAck",G.roomId); }
socket.on("resultAckStart",({seconds,total})=>{ _ackInfo={end:Date.now()+seconds*1000,total,done:0}; G.transitioning=true; stopCountdown(); updateGameScreen(); });
socket.on("resultAckProgress",({done,total})=>{ if(_ackInfo) _ackInfo.done=done; const p=$("res-prog"); if(p&&total>1) p.textContent=`${done} / ${total} 人が確認しました`; });


/* ══════════════════════════════════
   時間延長ボタン（生きている人の過半数で +60秒・各フェーズ1回）
══════════════════════════════════ */
let _extVoted=false,_extDone=false;
function wwResetExtendBtn(done){
  const b=$("ww-extend-btn"); if(!b) return;
  _extVoted=false; _extDone=!!done;
  const ok=isAlive()&&["night","discuss","vote"].includes(G.subphase)&&!G.transitioning&&!(G.subphase==="night"&&G.round===1);   // 第1夜は延長なし
  b.style.display=ok?"":"none"; b.disabled=_extDone; b.classList.toggle("voted",_extDone);
  b.textContent=_extDone?"⏱ 延長済み":"⏱ +60秒";
}
function wwPressExtend(){
  if(_extVoted||_extDone) return;
  _extVoted=true; const b=$("ww-extend-btn"); b.disabled=true; b.classList.add("voted"); b.textContent="⏱ 賛成済み…";
  sfx("extendVote"); socket.emit("extendTime",G.roomId);
}
socket.on("extendProgress",({count,need})=>{
  const b=$("ww-extend-btn"); if(!b||_extDone) return;
  b.textContent=_extVoted?`⏱ 賛成済み ${count}/${need}`:`⏱ +60秒 ${count}/${need}`;
  if(!_extVoted) sfx("extendVote");
});
socket.on("timeExtended",({seconds,remainMs})=>{
  _extDone=true; setTimeout(()=>{ try{ renderPlayers(); renderAction(); }catch(e){} },300); // 延長で受付が再開する場合がある
  _timerEnd=Date.now()+remainMs; _timerDur+=seconds;
  const b=$("ww-extend-btn"); if(b){ b.disabled=true; b.classList.add("voted"); b.textContent="⏱ 延長済み"; }
  sfx("extend"); addLog(`⏱ 過半数の賛成で時間が${seconds}秒延長されました`,"sys");
});

/* ══════════════════════════════════
   切断からの復帰
   部屋に入るとサーバーから合言葉(token)が届く。タブを閉じるまで保存し、再読み込みや
   通信の切断のあと接続し直したら、自動で合言葉を送って同じ席に戻る。
══════════════════════════════════ */
function wwSaveSession(d){
  if(d.myId) G.myId=d.myId; if(d.myName) G.myName=d.myName;
  try{ if(d.roomId&&d.myToken) sessionStorage.setItem("wwSession",JSON.stringify({roomId:d.roomId,token:d.myToken})); }catch(e){}
}
function wwLoadSession(){ try{ return JSON.parse(sessionStorage.getItem("wwSession")||"null"); }catch(e){ return null; } }
function wwClearSession(){ try{ sessionStorage.removeItem("wwSession"); }catch(e){} }
function wwLeaveLobby(){ wwClearSession(); socket.emit("leaveRoom",G.roomId); location.reload(); }
socket.on("connect",()=>{
  const ss=wwLoadSession();
  if(ss&&ss.roomId&&ss.token) socket.emit("rejoin",{roomId:ss.roomId,token:ss.token});
  else if(!G.roomId) G.myId=socket.id;
});
socket.on("rejoinFailed",()=>{ wwClearSession(); if(G.roomId){ location.reload(); return; } G.myId=socket.id; });
socket.on('serverShutdown', () => { const m = 'ホストのサーバーが終了しました\nまた遊ぶときは、ホストにサーバーを起動してもらってね'; window.LwDialog ? LwDialog.alert(m, { icon: '⏻' }) : alert(m); });
socket.on("disconnect",()=>{ if(G.roomId&&$("s-game").classList.contains("active")) addLog("📴 サーバーとの接続が切れました。再接続しています…","sys"); });
socket.on("presence",({name,connected,room})=>{
  if(room) G.players=room.players;
  addLog(connected?`🔌 ${name} が復帰しました`:`📴 ${name} の接続が切れました（復帰を待っています）`,"sys");
  if($("s-game").classList.contains("active")) renderPlayers();
});
/* 復帰：今のゲームの状態を受け取って画面を作り直す（このあと占い結果などが続けて届く） */
/* 復帰時に送り直された占い結果などでは、演出を再生しない */
let _wwReplayUntil=0;
function wwReplaying(){ return Date.now()<_wwReplayUntil; }
socket.on("resync",d=>{
  _wwReplayUntil=Date.now()+1500;
  const same=G.roomId===d.roomId&&$("s-game").classList.contains("active");
  wwSaveSession(d);
  G.roomId=d.roomId; G.isHost=d.isHost; G.leaderId=d.room.leaderId||null; G.ownerId=d.room.ownerId||null; G.players=d.room.players; G.round=d.room.round; G.lastBiteRound=d.lastBiteRound??null;
  if(typeof d.room.ending==="boolean") G.ending=d.room.ending;
  if(d.room.teamChat) G.teamChat=d.room.teamChat;
  const r=d.role||{}; G.myRole=r.role; G.myRoleName=r.roleName; G.myRoleIcon=r.roleIcon; G.myTeam=r.team; G.myRoleDesc=r.desc||"";
  G.allies=d.allies||{};
  if(!same){ ["game-logs","chat-messages","spec-messages"].forEach(id=>{ const e=$(id); if(e) e.innerHTML=""; }); }
  // 占い・霊媒の結果メモ（サーバーに残っている分）を戻す：プレイヤー欄の印と、役職バッジの結果メモ
  G.seerResults={}; G.mediumResults={};
  ((d.memo&&d.memo.seer)||[]).forEach(r=>{ G.seerResults[r.targetId]=r; });
  ((d.memo&&d.memo.medium)||[]).forEach(r=>{ G.mediumResults[r.targetId]=r; });
  const sp=d.subphase;
  const fr=d.from==="night-wait"?"vote":d.from==="dawn"?"night":d.from;   // 結果の確認中・切り替え中：その前のフェーズの表示にする（夜の表示にしない）
  G.subphase=["night","discuss","vote"].includes(sp)?sp:sp==="night-wait"?"vote":["resultAck","transition"].includes(sp)&&["night","discuss","vote"].includes(fr)?fr:(G.subphase||"night");
  G.transitioning=!["night","discuss","vote"].includes(sp);
  G.dawn=sp==="dawn";
  G._waitLabel=sp==="resultAck"?"📋 結果確認中":sp==="dawn"?null:G.transitioning?"⏳ まもなく次のフェーズ":null;
  G.myVote=d.myVote; G.myNightTarget=d.myNightTarget; G.knightUsed=d.knightUsed;
  wwHideRoleModal(); wwHideResultModal(); wwHideTransition();
  showScreen("s-game");
  // フェーズのBGM・夜の雰囲気（第1夜は出さない）
  if(sp==="night"){ if(G.round>1){ wwScene("night"); wwNight(true); } else { if(window.LwAudio) LwAudio.scene(null); wwFirstNightSound(true); } }
  else if(sp==="vote"||(["resultAck","transition","night-wait"].includes(sp)&&fr==="vote")||sp==="night-wait") { wwNight(false); wwScene("vote"); }   // 投票の結果を見ている間も、投票の曲のまま
  else { wwNight(false); if(G.round>1||sp==="discuss") wwScene("werewolf"); }
  if(d.remain>0) startCountdown(d.total,Date.now()-(d.total-d.remain)*1000); else stopCountdown();
  wwResetExtendBtn(d.extended);
  updateGameScreen();
  addLog(same?"🔌 再接続しました":"🔌 ゲームに復帰しました","sys");
  // 占い結果は届いた後に今夜の使用状況を反映する
  setTimeout(()=>{ G.seerDivineUsed=d.seerUsed; G.potionUsed=!!d.potionUsed; renderAction(); renderPlayers(); },50);
  // 🔌 結果ウィンドウ（投票・夜明けの結果）の途中で戻ってきた：覚えておいた結果を、演出なしでもう一度出す
  if(sp==="resultAck"&&d.ack){
    _ackInfo={end:Date.now()+d.ack.left*1000,total:d.ack.total,done:d.ack.done};
    let saved=null; try{ saved=JSON.parse(sessionStorage.getItem("wwLastResult")||"null"); }catch(e){}
    if(saved&&saved.roomId===d.roomId&&saved.round===G.round){
      G._ackMe=!!d.ack.canAck; G._resRestoring=true; wwShowResultModal(saved.kind,saved.header,saved.html,false); G._resRestoring=false;
      if(!d.ack.canAck) $("res-btn").style.display="none";
      if(d.ack.mine){ const b=$("res-btn"); b.disabled=true; b.textContent="✅ 確認済み"; }
    }
  }
});


/* ══════════════════════════════════
   ゲーム中メニュー：抜ける（全員）／中断してルームへ（ホスト）
══════════════════════════════════ */
function wwMenuEl(){
  let m=$("gm-menu");
  if(!m){ m=document.createElement("div"); m.id="gm-menu"; m.className="gm-menu";
    m.innerHTML='<button class="gm-toggle" title="メニュー" onclick="wwToggleMenu()">☰</button><div class="gm-panel" id="gm-panel"><button class="rl-menu" onclick="event.stopPropagation();RoleList.open()">📜 役職の構成</button><button class="gm-abort" id="gm-abort" onclick="wwAbortGame()">⏹ ゲームを中断してルームへ</button><button onclick="wwQuitGame()">🚪 ゲームを抜ける</button></div>';
    document.body.appendChild(m); }
  return m;
}
function wwUpdateMenu(){
  const inGame=$("s-game").classList.contains("active");
  const m=wwMenuEl(); m.classList.toggle("show",inGame);
  if(window.LwMemo) LwMemo.show(inGame);   // 推理メモはゲーム中だけ
  if(!inGame){ $("gm-panel").classList.remove("open"); if(window.RoleList) RoleList.close(); }
  $("gm-abort").style.display=G.isHost?"":"none";
}
function wwToggleMenu(){ $("gm-panel").classList.toggle("open"); if(window.Pause) Pause.menu(); }
async function wwQuitGame(){
  if(!(await (window.LwDialog ? LwDialog.confirm("ゲームを抜けますか？\nあなたは脱落（死亡）扱いになり、このゲームには戻れません。",{ danger: true, ok: '抜ける', cancel: 'やめる', icon: '🚪' }) : Promise.resolve(confirm("ゲームを抜けますか？\nあなたは脱落（死亡）扱いになり、このゲームには戻れません。"))))) return;
  socket.emit("quitGame",G.roomId);
  wwClearSession(); $("gm-panel").classList.remove("open");
  if(window.parent!==window) window.parent.postMessage({lwClose:true},"*"); else location.href="/";
}
async function wwAbortGame(){
  if(!G.isHost) return;
  if(!(await (window.LwDialog ? LwDialog.confirm("ゲームを中断して、全員をルームに戻しますか？\n（メンバーと設定はそのまま残ります）",{ danger: true, ok: '中断する', cancel: 'やめる', icon: '⏹️' }) : Promise.resolve(confirm("ゲームを中断して、全員をルームに戻しますか？\n（メンバーと設定はそのまま残ります）"))))) return;
  socket.emit("abortGame",G.roomId); $("gm-panel").classList.remove("open");
}
socket.on("playerQuit",({name,room})=>{
  G.players=room.players;
  if(room.hostId){ G.isHost=room.hostId===G.myId; }
  if(room.leaderId) G.leaderId=room.leaderId;
  addLog(`🚪 ${name} がゲームを抜けました（脱落扱い）`,"kill"); sfx("neutral");
  if($("s-game").classList.contains("active")){ updateGameScreen(); wwUpdateMenu(); }
});
socket.on("gameAborted",({room})=>{
  if(window.EndingFx) EndingFx.stop(); wwFirstNightSound(false);
  $("role-tooltip").style.display="none";
  wwResFx.length=0; if(window.RoleFx) RoleFx.stop();   // 途中の演出がルーム画面に残らないように
  stopCountdown(); wwHideRoleModal(); wwHideResultModal(); wwHideTransition(); wwNight(false);
  G.transitioning=false; G.players=room.players; G.isHost=room.hostId===G.myId;
  if(window.LwAudio) LwAudio.scene("lobby",true);
  showScreen("s-lobby"); renderLobby(room);
  showErr("lobby-err","ホストがゲームを中断しました。ルームに戻りました");
});

/* ══════════════════════════════════
   ゲーム終了後の3ボタン
══════════════════════════════════ */
function wwRenderGameOverBtns(){
  $("go-btn-rematch").style.display=G.isHost?"":"none";
  $("go-wait-host").style.display=G.isHost?"none":"";
  $("go-err").style.display="none";
}
function wwRematch(){ if(G.isHost) socket.emit("rematch",G.roomId); }
function wwBackToRoom(){ socket.emit("backToRoom",G.roomId); }
function wwBackToTitle(){
  wwClearSession();
  socket.emit("leaveRoom",G.roomId);
  if(window.parent!==window) window.parent.postMessage({lwClose:true},"*");
  else location.href="/";
}
socket.on("rematchError",msg=>{ const e=$("go-err"); e.textContent=msg; e.style.display=""; });

/* ══════════════════════════════════
   演出（フェーズ切替・夜の雰囲気・日数バナー）
══════════════════════════════════ */
/* ログやチャットに1行足す。読み返すためにスクロールしている間は、最下部へ戻さない */
["log-area","chat-messages"].forEach(id=>StickScroll.watch($(id)));   // 📜 高さが変わっても最新の行についていく
function wwAppend(scroller, box, el){
  const atBottom=StickScroll.atBottom(scroller);
  box.appendChild(el);
  if(atBottom) scroller.scrollTop=scroller.scrollHeight;
}
/* 画面の縁を一瞬だけ色づかせる */
function wwEdgeFlash(color){
  const d=document.createElement("div");
  d.className="ww-edge-flash"; d.style.boxShadow=`inset 0 0 120px 30px ${color}`;
  document.body.appendChild(d);
  d.animate([{opacity:0},{opacity:1,offset:.25},{opacity:0}],{duration:900}).onfinish=()=>d.remove();
}
/* フェーズ切り替えの「3・2・1」 */
const WW_TRANS_LABELS={night:"🌙 夜が来ます",day:"☀️ 朝が来ます",vote:"🗳️ 投票フェーズへ"};
let _wwTransTimer=null;
function wwShowTransition(next,seconds){
  let ov=$("ww-transition");
  if(!ov){
    ov=document.createElement("div"); ov.id="ww-transition";
    ov.innerHTML='<div class="wt-box"><div class="wt-label" id="wt-label"></div><div class="wt-num" id="wt-num"></div></div>';
    document.body.appendChild(ov);
  }
  ov.className=next==="night"?"wt-night":next==="day"?"wt-morning":"wt-vote";
  $("wt-label").textContent=WW_TRANS_LABELS[next]||"次のフェーズへ";
  ov.style.display="flex";
  let n=seconds||3;
  const show=()=>{ const el=$("wt-num"); el.textContent=n; el.getAnimations().forEach(a=>a.cancel());
    el.animate([{transform:"scale(1.8)",opacity:0},{transform:"scale(1)",opacity:1,offset:.3},{transform:"scale(.9)",opacity:.85}],{duration:900,easing:"ease-out"});
    sfx("tick"); };
  show();
  if(_wwTransTimer) clearInterval(_wwTransTimer);
  _wwTransTimer=setInterval(()=>{ n--; if(n<=0){ wwHideTransition(); return; } show(); },1000);
}
function wwHideTransition(){
  if(_wwTransTimer){clearInterval(_wwTransTimer);_wwTransTimer=null;}
  const ov=$("ww-transition"); if(ov) ov.style.display="none";
}
/* 夜の雰囲気：画面の縁を赤黒く・霧・8秒おきの遠吠え */
let _wwHowl=null;
function wwNight(on,howl){
  let el=$("ww-night-fx");
  if(!el){ el=document.createElement("div"); el.id="ww-night-fx"; el.innerHTML='<div class="nf-fog a"></div><div class="nf-fog b"></div>'; document.body.appendChild(el); }
  el.classList.toggle("on",!!on);
  if(_wwHowl){clearTimeout(_wwHowl);_wwHowl=null;}
  if(on&&howl!==false){
    const next=ms=>{ _wwHowl=setTimeout(()=>{ if(G.subphase!=="night"){_wwHowl=null;return;} sfx("howl"); next(8000); },ms); };
    next(1800);
  }
}
/* 「第N夜」「N日目」を画面中央に大きく表示（操作はふさがない） */
function wwBanner(text,night){
  let ov=$("ww-banner");
  if(!ov){ ov=document.createElement("div"); ov.id="ww-banner"; ov.innerHTML='<div id="wb-text"></div>'; document.body.appendChild(ov); }
  ov.className=night?"night":"day";
  $("wb-text").textContent=text;
  ov.getAnimations().forEach(a=>a.cancel());
  ov.animate([{opacity:0,transform:"scale(1.4)"},{opacity:1,transform:"scale(1)",offset:.18},{opacity:1,transform:"scale(1)",offset:.78},{opacity:0,transform:"scale(.96)"}],{duration:1900,easing:"ease-out"});
}
socket.on("phaseTransition",({next,seconds})=>{
  G.dawn=false; if(window.RoleFx) RoleFx.cutDeaths();
  if(window.LogMax) LogMax.collapse();  // フェーズが変わったらログの拡大を戻す
  G.transitioning=true; wwHideResultModal(); const eb=$("ww-extend-btn"); if(eb) eb.style.display="none";
  stopCountdown();
  if(next!=="night") wwNight(false);
  wwShowTransition(next,seconds);
  updateGameScreen();
});

/* ══════════════════════════════════
   ログ / チャット
══════════════════════════════════ */
function addLog(text,cls=""){
  const el=document.createElement("div");
  el.className="le "+cls; el.textContent=text;
  wwAppend($("log-area"),$("game-logs"),el);
}
const REACTION_EMOJIS=["😀","👍","❗","🤔","😂"];
/* チャットの左に出すアイコン：アバター／CPUは🤖／アバターなしは😊 */
function wwChatIcon(name){
  const p=(G.players||[]).find(q=>q.name===name), e=s=>`<span class="cm-ic-e">${s}</span>`;
  if(p&&p.cpu) return e("🤖");
  return p&&p.avatar?wwAv(p,24,e("😊")):e("😊");
}
function addChat(name,msg,isWolf,isVamp,teamCls){
  const el=document.createElement("div");
  el.className="cm cm-av "+(isWolf?"wolf-chat":isVamp?"vamp-chat":(teamCls||""))+(isWolf||isVamp||teamCls?" tmc-m":"");
  const ic=document.createElement("span"); ic.className="cm-ic"; ic.innerHTML=wwChatIcon(name); el.appendChild(ic);
  const body=document.createElement("span"); body.className="cm-body"; el.appendChild(body);
  const nm=document.createElement("b"); nm.textContent=(name||"")+"："; body.appendChild(nm);
  if(REACTION_EMOJIS.includes((msg||"").trim())){
    // リアクション絵文字のみの場合は少し大きく・ポップアニメーション付きで表示
    const span=document.createElement("span");
    span.className="rxn-pop";
    span.style.fontSize="19px";
    span.textContent=msg;
    body.appendChild(span);
  }else{
    body.appendChild(document.createTextNode(msg||""));
  }
  wwAppend($("chat-messages"),$("chat-messages"),el);
  if(name===G.myName) StickScroll.down($("chat-messages"));   // 自分の発言は必ず見せる
}
function addSysChat(text){
  const el=document.createElement("div");
  el.className="cm sys tmc-sep"; el.textContent=text;
  wwAppend($("chat-messages"),$("chat-messages"),el);
}

/* ══════════════════════════════════
   ゲームオーバー
══════════════════════════════════ */
/* 役職説明ツールチップの表示/非表示 */
/* 役職ツールチップの中身を埋める（共通化）。showSeerHistory=trueなら占い結果メモも表示 */
function fillRoleTooltip(roleId, showSeerHistory){
  const role = ROLE_MAP[roleId];
  if(!role) return false;
  const teamLabels={village:"🏘️ 村人陣営",wolf:"🐺 人狼陣営",fox:"🦊 妖狐陣営",lover:"💕 恋人陣営",other:"✨ 第三陣営"};
  $("rt-icon").textContent = role.icon||"❓";
  $("rt-name").textContent = role.name||"不明";
  $("rt-team").textContent = teamLabels[role.team]||"";
  $("rt-desc").textContent = role.desc||"説明なし";

  const hist=$("rt-seer-history"), list=$("rt-seer-list"), title=$("rt-seer-title");
  if(showSeerHistory && roleId==="medium" && Object.keys(G.mediumResults).length>0){
    if(title) title.textContent="👁️ 霊媒結果メモ";
    list.innerHTML=Object.values(G.mediumResults).sort((a,b)=>(a.day||0)-(b.day||0)).map(r=>{
      const col=r.isWolf?"#ff7070":"#70e890";
      return `<div style="font-size:12px;color:${col};margin:3px 0">${r.day?`${r.day}日目 `:""}${escHtml(r.name)}：${r.isWolf?"🐺 人狼でした":"🕊️ 人狼ではありませんでした"}</div>`;
    }).join("");
    hist.style.display="block";
  } else if(showSeerHistory && roleId==="creator" && WwCreator.memo()){
    if(title) title.textContent="👁️ 千里眼メモ";
    list.innerHTML=WwCreator.memo(); hist.style.display="block";
  } else if(showSeerHistory && roleId==="seer" && Object.keys(G.seerResults).length>0){
    if(title) title.textContent="占い結果メモ";
    let h="";
    Object.entries(G.seerResults).forEach(([id,r])=>{
      const p=G.players.find(p=>p.id===id); if(!p) return;
      const col=r.isWolf?"#ff7070":"#70e890";
      const lbl=r.isWolf?"🐺 人狼でした":"🕊️ 人狼ではありませんでした";
      h+=`<div style="font-size:12px;color:${col};margin:3px 0">${r.night?`${r.night}夜目 `:""}${escHtml(p.name)}：${lbl}</div>`;
    });
    list.innerHTML=h; hist.style.display="block";
  } else {
    hist.style.display="none";
  }
  return true;
}

/* 左上の役職バッジ用：自分の役職＋（占い師なら）占い結果メモも表示 */
function toggleRoleTooltip(){
  const tip=$("role-tooltip");
  if(tip.style.display==="block"){ tip.style.display="none"; return; }
  if(!fillRoleTooltip(G.myRole, true)) return;
  tip.style.display="block";
}

/* 配役一覧などにホバー／タップしたとき：その役職の一般的な説明だけを表示 */
function peekRoleInfo(roleId){
  if(!fillRoleTooltip(roleId, false)) return;
  $("role-tooltip").style.display="block";
}
function hideRolePeek(){
  $("role-tooltip").style.display="none";
}

/* クリック外でツールチップを閉じる */
document.addEventListener("click", e=>{
  const tip=$("role-tooltip"), badge=$("role-badge");
  if(tip && badge && !tip.contains(e.target) && !badge.contains(e.target)){
    tip.style.display="none";
  }
});

const WW_RES_TEAM={village:"村人陣営",wolf:"人狼陣営",fox:"妖狐陣営",lover:"恋人陣営",vampire:"吸血鬼陣営",other:"第三陣営"};
function showGameOver(data){
  const {winner,specialName,cause,players,stolenFrom}=data;
  const titles={village:"🏘️ 村人陣営の勝利！",wolf:"🐺 人狼陣営の勝利！",
                fox:"🦊 妖狐陣営の勝利！",joker:"🃏 ジョーカーの勝利！",angel:"⛩️ てるてる坊主の勝利！",
                lover:"💕 恋人陣営の勝利！",vampire:"🦇 吸血鬼陣営の勝利！",creator:"👑 制作者の勝利！"};
  const subs={village:"村人たちが人狼を全て退けました！",
              wolf: cause==="saint" ? `${specialName} が処刑されてしまった！聖女の力が失われ、人狼陣営が即勝利しました…` : "闇が村を飲み込みました…",
              fox: stolenFrom==="wolf" ? "人狼が村を支配した…と思いきや、妖狐が生きていた！勝利を横取りしました" : stolenFrom==="village" ? "人狼は全滅した…と思いきや、妖狐が生きていた！勝利を横取りしました" : "狡猾な妖狐が生き延びました！",
              joker:`${specialName} が人狼に殺され、単独勝利しました！`,
              angel:`${specialName} が1日目に処刑され、単独勝利しました！`,
              lover:`${specialName} が最後まで生き残り、愛を成就させました！`,
              creator:`${({village:"村人陣営",wolf:"人狼陣営",fox:"妖狐陣営",lover:"恋人陣営",vampire:"吸血鬼陣営"})[stolenFrom]||"だれか"}が勝った…と思いきや、玉座の主が生きていた！勝利は、すべて王のものになりました`,
              vampire:"村はすべて闇に染まった…吸血鬼と眷属の勝利！"};
  const cls={village:"wv",wolf:"ww",fox:"wf",joker:"wo",angel:"wo",lover:"wlv",vampire:"wo",creator:"wcr"};
  const wb=$("winner-banner");
  wb.textContent=titles[winner]||"ゲーム終了"; wb.className="winner-banner "+(cls[winner]||""); $("s-gameover").classList.toggle("cr-win",winner==="creator");
  $("winner-sub").textContent=subs[winner]||"";
  let h=`<table class="rt"><tr><th>名前</th><th>役職</th><th>陣営</th><th>結果</th></tr>`;
  (winner==="creator"?[...players].sort((a,b)=>(b.role==="creator")-(a.role==="creator")):players).forEach(p=>{   // 👑 勝った制作者は、いちばん上に
    const row=p.role==="creator"?"row-creator":p.role==="lover"?"row-lover":
              isWolfRole(p.role)||p.team==="wolf"?"row-wolf":["fox","heretic"].includes(p.role)?"row-fox":
              ["joker","angel","vampire","thrall"].includes(p.role)?"row-other":"row-village";
    h+=`<tr class="${row}"><td>${p.cpu?"🤖 ":(p.avatar?`<span class="res-av">${wwAv(p,32,"")}</span>`:"")}${escHtml(p.name)}</td>
        <td>${p.role==="creator"?'<span class="cr-ic"></span>':p.roleIcon||""} ${p.roleName}</td><td>${WW_RES_TEAM[p.team]||WW_RES_TEAM.other}</td>
        <td>${p.alive?"✅ 生存":"💀 死亡"}</td></tr>`;
  });
  h+="</table>";
  $("final-roles").innerHTML=h;
  stopCountdown();
  // 自分が勝ったか（役職・陣営が勝者と一致すれば勝ち）
  const me=players.find(p=>p.name===G.myName);
  const won=!!me&&(data.winnerIds?data.winnerIds.includes(me.id):winner===me.role||winner===me.team||(winner==="fox"&&["fox","heretic"].includes(me.role)));
  if(winner!=="creator"||data.replay) sfx(won?"win":"lose");   // 👑 制作者の勝利は、文字の音がそのまま続く
  try{ if(window.LwAudio&&LwAudio.duck) LwAudio.duck(1); }catch(e){}   // 🔉 エンディング中に小さくした曲の音量を戻す
  wwRenderGameOverBtns();
  showScreen("s-gameover");
}

/* ══════════════════════════════════
   Socket.IO イベント
══════════════════════════════════ */
socket.on("roomCreated",d=>{
  if(d.back&&window.LwAudio) LwAudio.scene("lobby",true);   // ゲーム後にルームへ戻ったら、ロビー曲を最初から
  wwSaveSession(d); G.roomId=d.roomId; G.isHost=true; G.players=d.room.players;
  // 🔌 待合室で再読み込みしたホスト：サーバーに残っている役職の設定を、画面にも戻す
  if(!Object.keys(G.rolePool).length&&d.room.rolePool) G.rolePool=d.room.rolePool;
  if(d.room.infoMode) G.infoMode=d.room.infoMode;
  if(d.room.timeConfig) G.timeConfig=d.room.timeConfig;
  showScreen("s-lobby"); renderLobby(d.room);
});
socket.on("joinedRoom",d=>{
  if(d.back&&window.LwAudio) LwAudio.scene("lobby",true);
  wwSaveSession(d); G.roomId=d.roomId; G.isHost=false; G.players=d.room.players;
  if(d.room.timeConfig) G.timeConfig=d.room.timeConfig;
  showScreen("s-lobby"); renderLobby(d.room);
});
socket.on("updateRoom",d=>{
  G.players=d.room.players;
  // ホストが抜けた場合は、残った人の中から新しいホストに引き継ぐ
  if(d.room.hostId){ const was=G.isHost; G.isHost=d.room.hostId===G.myId;
    if(was!==G.isHost&&$("s-gameover").classList.contains("active")) wwRenderGameOverBtns(); }
  if(d.room.timeConfig){ G.timeConfig=d.room.timeConfig; renderTimerButtons(); }
  if(d.room.voteMode) setVoteMode(d.room.voteMode,true);
  if(d.room.teamChat) setTeamChat(d.room.teamChat,true);
  if(d.room.cpuTalk) setCpuTalk(d.room.cpuTalk,true);
  if(typeof d.room.ending==="boolean") setEnding(d.room.ending,true);
  if($("s-lobby").classList.contains("active")) renderLobby(d.room);
});
socket.on("rolesUpdated",d=>{ if(!G.isHost){ G.rolePool=d.rolePool; if(window.SetupUI) SetupUI.refresh("ww"); } });
socket.on("errorMessage",msg=>{ ["login-err","lobby-err"].forEach(id=>{const e=$(id);if(e){e.textContent=msg;setTimeout(()=>e.textContent="",4000);}}); });

socket.on("yourRole",d=>{
  G.allies={};   // 前のゲームの仲間情報を消す（この直後に teamReveal が届く）
  // 役職はゲーム開始の知らせより先に届く。オープニングが始まったら効果音は役職確認の時まで待たせる
  G.deal=d.deal||null;
  G._revealSfx=!(d.deal&&d.deal.mode==="wish");   // 🃏 カードを引く時は、引き終わって役職の確認画面が出た時に鳴らす（roleWish.js）
  setTimeout(()=>{ if(G._revealSfx&&!(window.EndingFx&&EndingFx.isPlaying())){ G._revealSfx=false; sfx("reveal"); } },80);
  G.myRole=d.role; G.myRoleName=d.roleName; G.myRoleIcon=d.roleIcon; G.myTeam=d.team; G.myRoleDesc=d.desc||"";
  if((d.cursed||d.bitten)&&$("s-game").classList.contains("active")) updateGameScreen();   // 呪い師→人狼：役職表示・行動を切り替える
});
/* 呪い師の変身（本人と人狼仲間にだけ届く） */
socket.on("cursedNotice",({text,self,kind,pair})=>{ addLog(text,"kill");
  if(kind==="vampire_lover"){ if(self&&!wwReplaying()) wwQueueResFx(()=>wwLoverBiteFx(pair)); else sfx("cackle"); }
  else if(kind==="vampire"){ if(self&&!wwReplaying()) wwQueueResFx(()=>wwBiteFx()); else sfx("cackle"); }
  else if(self&&window.RoleFx&&!wwReplaying()) wwQueueResFx(()=>RoleFx.cursed()); else sfx("howl"); if($("s-game").classList.contains("active")) updateGameScreen(); });
/* 残り5秒を切っていてサーバーに受付を断られた（占い・断罪） */
socket.on("abilityClosed",({role})=>{
  if(role==="seer"||role==="creator"){ G.myNightTarget=null; }
  addLog(`⏳ 残り5秒を切ったため、${role==="seer"?"占い":role==="creator"?"千里眼":"断罪"}の受付は終了しました`,"sys");
  try{ renderPlayers(); renderAction(); }catch(e){}
});
socket.on("teamReveal",d=>{ G.allies=d; if($("s-game").classList.contains("active")){ renderPlayers(); renderAction(); } });

/* 陣営ごとの表示色（初期配役サマリー用） */
const TEAM_TEXT_COLORS={ village:"#70e890", wolf:"#ff7070", lover:"#ff8fc0", fox:"#ffd23f", other:"#cc99ff",vampire:"#ff8aa0"};

/* 初期配役サマリーをチャット欄に表示（ゲーム開始時のみ・誰が何かは含めない） */
function addRoleSummaryBlock(roleSummary, total, infoMode){
  // hidden モード：何も表示しない
  if(infoMode==="hidden") return;

  const wrap=document.createElement("div");
  wrap.className="cm";
  wrap.style.margin="10px 0";

  const title=document.createElement("div");
  title.style.cssText="font-weight:700;font-size:14px;color:#e8eaf0;margin-bottom:4px";
  title.textContent="🎮 ゲーム開始！！";
  wrap.appendChild(title);

  const sub=document.createElement("div");
  sub.style.cssText="font-size:12px;color:#7080a0;margin-bottom:6px";
  sub.textContent=`${total}人中↓`;
  wrap.appendChild(sub);

  if(infoMode==="faction"){
    // 陣営ごとに集計して表示（役職名は出さない）
    const FACTION_LABELS={
      village:{label:"村人陣営", icon:"🏘️", color:TEAM_TEXT_COLORS.village},
      wolf:   {label:"人狼陣営", icon:"🐺", color:TEAM_TEXT_COLORS.wolf},
      fox:    {label:"妖狐陣営", icon:"🦊", color:TEAM_TEXT_COLORS.fox},
      lover:  {label:"恋人陣営", icon:"💕", color:TEAM_TEXT_COLORS.lover},
      other:  {label:"第三陣営", icon:"✨", color:TEAM_TEXT_COLORS.other},
    };
    const counts={};
    roleSummary.forEach(r=>{ const t=FACTION_LABELS[r.team]?r.team:"other"; counts[t]=(counts[t]||0)+r.count; });   // 吸血鬼は第三陣営に数える（待合室のカードと同じ）
    // 人数の多い順に並べて表示
    Object.entries(counts)
      .sort((a,b)=>b[1]-a[1])
      .forEach(([team,count])=>{
        const f=FACTION_LABELS[team]; if(!f) return;
        const row=document.createElement("div");
        row.style.cssText=`font-size:14px;font-weight:600;color:${f.color};line-height:1.6`;
        row.textContent=`${f.icon} ${f.label} ${count}人`;
        wrap.appendChild(row);
      });
  } else {
    // full モード（デフォルト）：役職ごとに表示 + ホバーで説明
    roleSummary.forEach(r=>{
      const row=document.createElement("div");
      row.className="rsb-row";
      row.style.color=TEAM_TEXT_COLORS[r.team]||"#a0b0c0";
      row.innerHTML=`<span>${r.icon} ${r.name} ${r.count}人</span><span class="rsb-info">ⓘ</span>`;
      row.addEventListener("mouseenter",()=>peekRoleInfo(r.id));
      row.addEventListener("mouseleave",hideRolePeek);
      row.addEventListener("click",e=>{ e.stopPropagation(); peekRoleInfo(r.id); });
      wrap.appendChild(row);
    });
  }

  $("chat-messages").appendChild(wrap);
  $("chat-messages").scrollTop=$("chat-messages").scrollHeight;
}

/* 👑 進行役（右上の「次へ進むボタン」を押せる人）が変わった */
const wwIsLeader=()=>G.leaderId?G.leaderId===G.myId:G.isHost;
const wwLeadPop=()=>({
  button:()=>["btn-fn","btn-fd","btn-fv"].map($).find(b=>b&&b.style.display!=="none")||null,
  sample:{text:"💬 投票へ",color:"#00627f"}, note:"次のフェーズになったら、右上に出ます", sound:()=>sfx("pop") });
const WW_PASS_WHY={gave:"あなたを選んだ",dead:"死亡した",quit:"ゲームを抜けた",left:"部屋を出た",offline:"切断した"};
const wwOn=id=>$(id).classList.contains("active");
socket.on("leaderChange",d=>{
  G.leaderId=d.id;
  if(!d.withHost) addLog(d.back?`👑 進行役が ${d.name} に戻りました`:`👑 進行役が ${d.name} に移りました`,"sys");
  if(window.HostPass) HostPass.hide();
  if(wwOn("s-game")) updateGameScreen();
  if(d.id!==G.myId||d.back||d.withHost||!window.HostPass) return;
  HostPass.show({ ...wwLeadPop(), who:`${d.prevHost?"ホスト":"進行役"}の${d.prevName}さん`, reason:WW_PASS_WHY[d.why]||"交代した",
    alive:()=>!G._over&&wwIsLeader()&&wwOn("s-game") });
});
/* 👑 ホストそのものが移った（ホストが抜けた・切断したまま終わった）。再戦や部屋の設定もできるようになる */
socket.on("hostPassed",d=>{
  G.isHost=d.id===G.myId;
  addLog(`👑 ホストが ${d.name} に移りました`,"sys");
  if(!G.isHost&&d.why==="gave"&&window.LwDialog) LwDialog.toast(`👑 ホストが ${d.name}さんに変わりました`,2800);
  if(G.isHost) socket.emit("hostAch",{roomId:G.roomId,achN:window.MyPage&&MyPage.achN?MyPage.achN():0});   // 🔓 自分が解放した役職も使えるように
  if(!G.isHost||!window.HostPass) return;
  HostPass.show({ ...wwLeadPop(), who:`ホストの${d.prevName}さん`, reason:WW_PASS_WHY[d.why]||"交代した", alive:()=>G.isHost,
    ready:()=>!(window.EndingFx&&EndingFx.isPlaying())&&(wwOn("s-lobby")||wwOn("s-gameover")||(wwOn("s-game")&&!G._over)),
    host:()=>wwOn("s-lobby")?"lobby":wwOn("s-gameover")?"over":wwIsLeader()?"lead":"game" });
});
socket.on("gameStarted",room=>{ G._over=false; G.leaderId=room.leaderId||null; G.ownerId=room.ownerId||null; if(window.HostPass) HostPass.hide(); if(window.EndingFx) EndingFx.stop();
  if(typeof room.ending==="boolean") G.ending=room.ending;
  // オープニング（OP・ED あり、かつルームの最初のゲーム）：見終わったらサーバーに知らせ、全員がそろうと役職確認へ
  if(room.opening&&window.EndingFx){
    EndingFx.opening({scene:"ww"}).then(()=>socket.emit("opDone",G.roomId)); }
  G.phase=room.phase; G.subphase=room.subphase||"night"; G.round=room.round; G.players=room.players; G.transitioning=true;  // 役職確認が終わるまで行動不可
  G.lastBiteRound=null;   // 🦇 前のゲームで噛んだ夜を持ち越さない（持ち越すと「今夜は噛めません」になる）
  G.myVote=null; G.myNightTarget=null; G.seerDivineUsed=false; G.seerResults={}; G.mediumResults={};
  G.mediumPending=null; G.voteCast=0; G.voteTotal=0; G.knightUsed=false; G.wolfSuggest=null; G.wolfTally={}; G.vampTally={};
  const specBox=$("spec-messages"); if(specBox) specBox.innerHTML="";
  // 再戦時に前のゲームのログ・チャット・状態を残さない
  ["game-logs","chat-messages"].forEach(id=>{ const e=$(id); if(e) e.innerHTML=""; });
  G.knightUsed=false; G.potionUsed=false; wwHideResultModal(); wwDramaClear();
  if(window.LwMemo) LwMemo.reset();   // 新しいゲーム：推理メモを空にする   // ※仲間情報(teamReveal)はこのイベントより先に届くので、ここでは消さない
  showScreen("s-game"); updateGameScreen();
  // 第1夜の表示は直後に発火するnightStartに任せる（重複防止）
  addLog("🎮 ゲーム開始！役職を確認してください","sys");
  if(room.roleSummary) addRoleSummaryBlock(room.roleSummary, room.totalPlayers||room.players.length, room.infoMode||"full");
  addLog(room.voteMode==="count"?"🗳️ 投票：票数のみ（誰が誰に入れたかは公開されません）":"🗳️ 投票：記名投票（誰が誰に入れたかが公開されます）","sys");
  G.teamChat=room.teamChat||"night"; if(window.TeamChat) TeamChat.reset();
  if(G.teamChat==="always") addLog("🤫 仲間のチャット：いつでも（昼も仲間だけで話せます）","sys");
  addLog("📜 役職の構成は、☰メニューでいつでも見られます","sys");
});

/* 🦇 噛みつきの結果（噛んだ吸血鬼だけ） */
socket.on("biteResult",({ok,name,mate,dup,round})=>{ G.lastBiteRound=round;
  if(dup){ addLog(`🦇 ${name} は、仲間の吸血鬼が先に噛んでいました（次の夜も噛めます）`,"kill"); try{ renderPlayers(); renderAction(); }catch(e){} return; }
  addLog(ok?`🦇 ${name} を噛み、眷属にしました${mate?`（恋人の ${mate} も一緒に眷属になりました）`:""}`:`🦇 ${name} を噛めませんでした（守られていたか、噛めない相手でした）`,"kill"); if(!wwReplaying()) wwQueueResFx(()=>!ok?RoleFx.biteFail({name}):mate?wwLoverBiteFx([name,mate]):wwBiteFx(name)); try{ renderPlayers(); renderAction(); }catch(e){} });
/* 💕🦇 恋人の2人が一緒に眷属になった：ハートが2つ寄りそって浮かび、牙が刺さると赤黒く染まってひび割れ、コウモリに包まれて闇に落ちる */
function wwLoverBiteFx(pair){
  return new Promise(res=>{
    const names=(pair||[]).filter(Boolean).map(escHtml);
    sfx("loverWin");
    const d=document.createElement("div"); d.id="ww-lbite-fx";
    const petals=Array.from({length:26},()=>`<em style="left:${Math.random()*100}%;animation-delay:${(Math.random()*1.4).toFixed(2)}s;animation-duration:${(2.4+Math.random()*1.4).toFixed(2)}s">${Math.random()<.5?"💕":"♥"}</em>`).join("");
    const bats=Array.from({length:30},()=>{ const a=Math.random()*Math.PI*2, r=38+Math.random()*30; return `<i style="--sx:${(Math.cos(a)*r).toFixed(1)}vw;--sy:${(Math.sin(a)*r*0.8).toFixed(1)}vh;animation-delay:${(Math.random()*.4).toFixed(2)}s;font-size:${16+Math.random()*26|0}px">🦇</i>`; }).join("");
    d.innerHTML=`<div class="lb-petals">${petals}</div><div class="lb-hearts"><span class="h1">❤</span><span class="h2">❤</span></div><div class="lb-crack"></div><div class="lb-bats">${bats}</div>
      <div class="lb-text"><h2>愛で結ばれた2人は、一緒に闇に落ちる</h2>${names.length?`<p>${names.join(" ＆ ")}</p>`:""}</div>`;
    document.body.appendChild(d);
    setTimeout(()=>{ d.classList.add("bite"); sfx("impact"); sfx("heartbeat"); },1300);   // 牙が刺さる：ハートが赤黒く染まり、ひび割れる
    setTimeout(()=>{ d.classList.add("fall"); sfx("cackle"); },2100);                   // コウモリが2人を包み込む
    setTimeout(()=>{ d.classList.add("text"); },2600);
    setTimeout(()=>{ d.classList.add("out"); setTimeout(()=>{ d.remove(); res(); },600); },5200);
  });
}
/* 🦇 噛みつきの演出：コウモリの群れが横切って、赤い牙 */
function wwBiteFx(name){
  return new Promise(res=>{
    sfx("cackle");
    const d=document.createElement("div"); d.id="ww-bite-fx";
    const bats=Array.from({length:22},(_,i)=>`<span style="top:${8+Math.random()*80}%;animation-delay:${(Math.random()*.7).toFixed(2)}s;animation-duration:${(1.4+Math.random()*.9).toFixed(2)}s;font-size:${18+Math.random()*26|0}px">🦇</span>`).join("");
    d.innerHTML=`${bats}<div class="wbf-fang">🩸</div><h2>${name?escHtml(name)+" が眷属になった":"吸血鬼に噛まれ、眷属になった"}</h2>`;
    document.body.appendChild(d);
    setTimeout(()=>{ d.classList.add("out"); setTimeout(()=>{ d.remove(); res(); },500); },2400);
  });
}
/* 🌅 夜明け前（薬師がいるゲームの2夜目から・毎晩同じ長さ） */
socket.on("dawnStart",()=>{
  G.dawn=true; G.transitioning=true; const eb=$("ww-extend-btn"); if(eb) eb.style.display="none";
  updateGameScreen(); renderAction();
});
/* 🧪 薬師：夜明け前に、襲われた人を薬で助けるか選ぶ（本人だけ） */
let _potionTimer=null;
function wwPotionClose(){ if(_potionTimer){clearInterval(_potionTimer);_potionTimer=null;} const m=$("ww-potion"); if(m) m.remove(); }
socket.on("potionOffer",({name,seconds})=>{
  wwPotionClose(); sfx("ability");
  const m=document.createElement("div"); m.id="ww-potion";
  m.innerHTML=`<div class="wp-card"><div class="wp-ic">🧪</div><h3>夜明け前…</h3>
    <p>今夜、<b>${escHtml(name)}</b> さんが人狼に襲われました。</p><p>薬を使って助けますか？<br><small>（薬はゲーム中に1回だけ）</small></p>
    <div class="wp-btns"><button class="wp-no" onclick="wwPotionClose()">使わない</button><button class="wp-use" onclick="socket.emit('usePotion',G.roomId);this.disabled=true">🧪 薬を使う</button></div>
    <div class="wp-t">あと <b id="wp-sec">${seconds}</b> 秒</div></div>`;
  document.body.appendChild(m);
  const end=Date.now()+seconds*1000;
  _potionTimer=setInterval(()=>{ const s=Math.max(0,Math.ceil((end-Date.now())/1000)); const e=$("wp-sec"); if(e) e.textContent=s; if(s<=0) wwPotionClose(); },250);
});
socket.on("potionClosed",()=>wwPotionClose());
socket.on("potionUsed",({name})=>{
  wwPotionClose(); G.potionUsed=true; renderAction();
  addLog(`🧪 薬を使って、${name} を助けました`,"sys");
  const fx=document.createElement("div"); fx.id="ww-potion-fx";
  let sp=""; for(let i=0;i<18;i++){ const a=i/18*6.283, r=120+(i%3)*45; sp+=`<span style="left:calc(50% + ${Math.round(Math.cos(a)*r)}px);top:calc(45% + ${Math.round(Math.sin(a)*r)}px);animation-delay:${(i%6)*0.08}s">${i%2?"✦":"·"}</span>`; }
  fx.innerHTML=`<div class="wpf-ring2"></div><div class="wpf-ring"></div>${sp}<div class="wpf-bottle">🧪</div><h2>薬が命をつないだ</h2><p>${escHtml(name)} さんを助けました（あなたの画面だけ）</p>`;
  document.body.appendChild(fx); sfx("extend");
  setTimeout(()=>{ fx.classList.add("out"); setTimeout(()=>fx.remove(),500); },2600);
});
socket.on("timerStart",({duration,ts})=>{
  startCountdown(duration,ts);
});

socket.on("nightStart",room=>{
  G.dawn=false; G.transitioning=false; wwHideTransition(); wwHideRoleModal();
  G.phase=room.phase; G.subphase="night"; G.round=room.round; G.players=room.players;
  G.myVote=null; G.myNightTarget=null; G.seerDivineUsed=false; G.voteCast=0; G.voteTotal=0; G.wolfSuggest=null; G.wolfTally={}; G.vampTally={};
  // 第1夜は役職の確認が中心なので、BGM・遠吠え・赤黒い縁と霧は出さない（2夜目から）
  const firstNight=room.round<=1;
  sfx("night");
  if(firstNight){ if(window.LwAudio) LwAudio.scene(null); wwFirstNightSound(true); } else wwScene("night");
  wwNight(!firstNight); wwBanner(`🌙 第${room.round}夜`,true);
  updateGameScreen();
  addLog(`🌙 第${G.round}夜が始まりました`,"sys");
  addSysChat(`━━━━ 🌙 第${G.round}夜 ━━━━`);
});

/* 人狼陣営専用：襲撃先タリーの更新（仲間の人狼にのみ届く） */
socket.on("wolfTargetUpdate",d=>{
  G.wolfTally=d.tally||{};
  renderPlayers();
});

/* 人狼陣営専用：誰が誰を狙ったかのログ（仲間の人狼にのみ届く） */
/* 🦇 吸血鬼陣営専用：仲間が誰を噛もうとしているか（仲間にだけ届く） */
socket.on("vampTargetUpdate",d=>{ G.vampTally=d.tally||{}; renderPlayers(); });
socket.on("vampTargetLog",d=>addLog(d.text,"kill"));
/* 🐺 仲間チャットの「〇〇を狙おう」：言った本人の狙いが変わる／人間の仲間には「おすすめ」の印だけ出る */
socket.on("aimSet",d=>{ if(G.subphase!=="night"||!d) return; G.myNightTarget=d.targetId; sfx("pop"); renderPlayers(); renderAction(); });
socket.on("wolfSuggest",d=>{ if(G.subphase!=="night"||!d) return; G.wolfSuggest={id:d.targetId,by:d.by}; if(d.targetId!==G.myNightTarget) sfx("pop"); renderPlayers(); });
socket.on("wolfTargetLog",d=>{
  if(d.blocked&&window.RoleFx){ if(!wwReplaying()) wwQueueResFx(()=>RoleFx.blocked({name:d.name})); }else{ sfx("pop"); }
  addLog(d.text,"kill");
});

socket.on("dayStart",d=>{ G._crShows=d.shows; wwFirstNightSound(false); G.dawn=false; wwPotionClose(); G._ackMe=(d.died||[]).some(x=>x.name===G.myName);
  G.phase=d.room.phase; G.round=d.room.round; G.players=d.room.players;
  G.myVote=null; G.voteCast=0; G.voteTotal=0; G.subphase="discuss";
  G.transitioning=false; wwHideTransition(); wwNight(false); wwBanner(`☀️ ${d.room.round}日目`,false);
  wwScene("werewolf");
  updateGameScreen();
  if(d.firstNightSafe){
    addLog("🌙 初夜は平和でした。誰も死亡しませんでした。","sys");
  }else{
    (d.logs||[]).forEach(l=>addLog(l,l.includes("襲撃")?"kill":"sys"));
    if(!d.killedIds||!d.killedIds.length)
      addLog("🌅 夜が明けました。昨夜の犠牲者はいませんでした。","sys");
  }
  // 夜明けの演出 → 夜明けのウィンドウ（第1夜で誰も死んでいない時は出さない）
  const died=d.died||[];
  if(d.firstNightSafe&&!died.length) return;
  const meDied=died.some(x=>x.name===G.myName);
  const attacked=died.some(x=>x.cause==="attack");   // 占い・祟り・後追いだけの夜は、人狼の爪あとと🐺を出さない
  const notes=(d.notes||[]).map(t=>`<div class="res-note">${escHtml(t)}</div>`).join("")+WwCreator.line();
  let html=died.length
    ? `<div class="res-icon">${attacked?"🐺":"🥀"}</div><div class="res-main">昨夜の犠牲者<br>${died.map(wwDiedName).join("、")}</div><div class="res-sub">夜が明けました…</div>`
      +(meDied?`<div class="res-me">☠️ あなたは死亡しました</div>`:"")
    : `<div class="res-icon">🌅</div><div class="res-main">${notes?"夜が明けました":"平和な朝でした"}</div><div class="res-sub">昨夜の犠牲者はいませんでした</div>`;
  // 呪い師の変身があった朝は、名前を伏せて全員に知らせる
  let cursedHtml="";
  if(d.cursed&&!died.length) html=`<div class="res-icon">🧿</div><div class="res-main">昨夜、誰かが<br>人狼に変身しました</div><div class="res-sub">犠牲者はいませんでした</div>`;
  else if(d.cursed) cursedHtml=`<div class="res-me" style="background:#1a0a20;border-color:#7a3a90;color:#e0b0ff">🧿 昨夜、誰かが人狼に変身しました</div>`;
  wwSaveResult("night","🌙 夜が明けました",html+cursedHtml+notes);   // 演出の途中で再読み込みしても、結果を出し直せるように先に覚えておく
  wwDramaDawn(died.length>0,attacked)
    .then(ok=>wwAfterDeaths(ok,died))
    .then(ok=>{ if(ok) wwShowResultModal("night","🌙 夜が明けました",html+cursedHtml+notes,ok==="late"); });
  // subphase は discussStart / timerStart で更新されるが事前にセット済み
});

socket.on("discussStart",room=>{
  if(window.RoleFx) RoleFx.cutDeaths();
  if(wwResFx.length) wwPlayResFx();
  G.subphase="discuss"; G.transitioning=false; wwHideResultModal();
  if(room){ G.players=room.players; }
  updateGameScreen();
  addSysChat(`━━━━ ☀️ 第${G.round}日目 議論フェーズ ━━━━`);
  addLog(`💬 第${G.round}日目の議論フェーズが始まりました`,"sys");
  // 霊媒師への結果通知：処刑→夜→朝（議論開始）のタイミングで表示
  if(G.mediumPending){
    const r=G.mediumPending;
    addLog(`👁️【霊媒結果】${r.name} は ${r.isWolf?"🐺 人狼でした":"🕊️ 人狼ではありませんでした"}`,"sys");
    if(r.targetId) G.mediumResults[r.targetId]=r;   // プレイヤー欄の印・役職バッジの結果メモに残す
    renderPlayers();
    if(window.RoleFx&&!wwReplaying()) RoleFx.medium(r);
    G.mediumPending=null;
  }
});

socket.on("votePhaseStart",room=>{
  G.subphase="vote"; sfx("vote"); wwScene("vote"); G.transitioning=false; wwHideTransition();
  if(room){ G.players=room.players; }
  updateGameScreen();
  addSysChat("━━ 🗳️ 投票フェーズ開始 ━━");
  addLog("🗳️ 投票フェーズが始まりました！誰を処刑しますか？","sys");
});

// 🌙 夜に選んでいた相手が抜けた：選び直してもらう
socket.on("nightVoided",d=>{
  if(G.subphase!=="night") return;
  G.myNightTarget=null; const t=`${(d.names||[]).join("・")}さんがいなくなったので、選び直してください`;
  addLog("🌙 "+t,"sys"); sfx("neutral"); if(window.LwDialog) LwDialog.toast("🌙 "+t,4500);
  renderPlayers(); renderAction();
});
// 🗳️ 投票していた相手が抜けた・死亡した：票が取り消されたので、選び直してもらう
socket.on("voteVoided",d=>{
  if(G.subphase!=="vote") return;
  G.myVote=null; const t=`${(d.names||[]).join("・")}さんがいなくなったので、投票し直してください`;
  addLog("🗳️ "+t,"sys"); sfx("neutral"); if(window.LwDialog) LwDialog.toast("🗳️ "+t,4500);
  renderPlayers(); renderAction();
});
socket.on("voteUpdate",d=>{
  G.voteCast=d.cast||0; G.voteTotal=d.total||0;
  const c=$("vc-cast");   // 票数の数字だけ書き換える（ボタンを作り直すと、押している途中の「投票」が効かなくなる）
  if(c&&G.subphase==="vote"&&!G.transitioning&&G.voteTotal){ c.textContent=G.voteCast; $("vc-total").textContent=` / ${G.voteTotal}票`; $("vc-left").textContent=`あと${G.voteTotal-G.voteCast}人`; $("action-panel")._h=null; }
  else renderAction();
});

socket.on("voteResult",d=>{ G._crShows=d.shows; G._ackMe=(d.died||[]).some(x=>x.name===G.myName);
  G.players=d.room.players;
  // 投票内訳表示
  // 票数のみ（anon）の時は、誰が入れたかは届かないので票数だけを出す
  if(d.breakdown&&d.breakdown.length>0){
    addLog(d.anon?"━━ 得票数 ━━":"━━ 投票内訳 ━━","sys");
    d.breakdown.forEach(({targetName,voters,count})=>{
      addLog(d.anon?`  🗳️ ${targetName}：${count}票`:`  🗳️ ${targetName}：${voters.join("、")}  (${count}票)`,"exec");
    });
  }
  const skipN=d.anon?(d.skipCount||0):(d.skipped||[]).length;
  const skipped={length:skipN};
  if(skipN) addLog(d.anon?`  ⏭ スキップ：${skipN}票`:`  ⏭ スキップ：${d.skipped.join("、")}  (${skipN}票)`,"exec");
  if(!(d.breakdown&&d.breakdown.length)&&!skipN) addLog("  票なし","sys");
  (d.logs||[]).forEach(l=>addLog(l,"exec"));
  renderPlayers();
  // 処刑の演出 → 投票結果ウィンドウ
  const ex=d.executed, others=(d.died||[]).filter(x=>!ex||x.id!==ex.id);
  let rows="";
  const topVotes=(d.breakdown&&d.breakdown.length)?d.breakdown[0].count:0;
  const skipWon=!ex&&skipped.length>0&&skipped.length>=topVotes;
  if((d.breakdown&&d.breakdown.length)||skipped.length){
    const max=Math.max(topVotes,skipped.length)||1;
    const list=(d.breakdown||[]).map(b=>({nm:escHtml(b.targetName),ct:b.count,top:!skipWon&&b.count===max,vs:b.voters||[]}));
    if(skipped.length) list.push({nm:"⏭ スキップ",ct:skipped.length,top:skipWon,skip:true,vs:d.skipped||[]});
    list.sort((a,b)=>b.ct-a.ct);
    // 記名投票：投票した人の名前も出す（票数のみの時は名前が届かないので出ない）
    const named=!d.anon&&list.some(b=>b.vs.length);
    rows=`<div class="res-tally${named?" has-voters":""}"><div class="res-tally-title">🗳️ 得票数${named?"（投票した人）":""}</div>${list.map(b=>`
      <div class="res-row${b.top?" top":""}"${b.skip?' style="opacity:.85"':""}><span class="nm">${b.nm}</span>
      <span class="bar"><i style="width:${Math.round(b.ct/max*100)}%${b.skip?";background:linear-gradient(90deg,#3a4a80,#6a80c8)":""}"></i></span><span class="ct">${b.ct}票</span></div>
      ${named&&b.vs.length?`<div class="res-voters"><b>←</b>${b.vs.slice(0,10).map(n=>`<span>${escHtml(n)}</span>`).join("、")}${b.vs.length>10?`　<span class="more">ほか${b.vs.length-10}人</span>`:""}</div>`:""}`).join("")}</div>`;   // 名前は10人まで（全員分はログに残る）
  }
  const meDied=(d.died||[]).some(x=>x.name===G.myName);
  const notes=(d.notes||[]).map(t=>`<div class="res-note">${escHtml(t)}</div>`).join("")+WwCreator.line();   // 👑 票が消えた・だれかがよみがえった
  const html=ex
    ? `<div class="res-icon">⚖️</div><div class="res-main"><b>${escHtml(ex.name)}</b> が処刑されました</div>`
      +(others.length?`<div class="res-sub">さらに ${others.map(wwDiedName).join("、")} も命を落としました</div>`:`<div class="res-sub">　</div>`)
    : `<div class="res-icon">🤝</div><div class="res-main">本日の処刑はありません</div><div class="res-sub">${skipWon?"スキップが最多票だったため、処刑を見送りました":"　"}</div>`;
  const me=notes+(meDied?`<div class="res-me">☠️ あなたは死亡しました</div>`:"");
  wwSaveResult("vote","🗳️ 投票結果",html+me+rows);   // 演出の途中で再読み込みしても、結果を出し直せるように先に覚えておく
  WwCreator.shows(d.shows,"vanish").then(()=>wwDramaExecute(ex?ex.name:null))   // 👑 票が消える演出は、名前の発表の前に
    .then(ok=>wwAfterDeaths(ok,d.died||[]))
    .then(ok=>{ if(ok) wwShowResultModal("vote","🗳️ 投票結果",html+me+rows,ok==="late"); });
});

socket.on("seerResult",d=>{
  G.seerDivineUsed=true;  // 今夜の占いを使用済みにする
  G.seerResults[d.targetId]=d; sfx("ability");
  addLog(`🔮【占い結果】${d.name} は ${d.isWolf?"🐺 人狼でした":"🕊️ 人狼ではありませんでした"}`,"sys");
  if(window.RoleFx&&!wwReplaying()) RoleFx.seer({name:d.name,isWolf:d.isWolf});
  renderAction();
});

/* 妖狐専用：襲撃を受けたが無傷だったことを個別通知（他には届かない） */
socket.on("foxImmuneResult",d=>{
  if(window.RoleFx&&!wwReplaying()) wwQueueResFx(()=>RoleFx.foxImmune()); else sfx("guard");
  addLog(d.message,"sys");
});

socket.on("mediumResult",d=>{ G.mediumPending=d; });

/* 観戦チャット受信（死亡者のみ届く） */
socket.on("specChatMsg",d=>{
  const box=$("spec-messages"); if(!box) return;
  const el=document.createElement("div");
  el.className="spec-msg";
  // 名前・発言はHTMLとして解釈させない（<script>等を書き込まれても文字として表示）
  const nm=document.createElement("span"); nm.className="spec-name"; nm.textContent="👻 "+(d.name||"");
  el.appendChild(nm); el.appendChild(document.createTextNode("："+(d.message||"")));
  wwAppend(box,box,el);
});

/* 狩人専用：護衛の結果（村側には届かない） */
socket.on("guardResult",d=>{
  if(d.success&&!wwReplaying()){ if(window.RoleFx) wwQueueResFx(()=>RoleFx.guard({name:d.targetName||"",bite:!!d.bite})); else sfx("guard"); }
  addLog(d.message, d.success?"guard-ok":"sys");
});

socket.on("knightResult",d=>{
  G.players=d.room.players;
  if(d.dead) d.dead.forEach(id=>{ const p=G.players.find(p=>p.id===id); if(p) p.alive=false; });
  // 自分自身が断罪した場合のみ、自分のUI状態を「使用済み」にする（他の騎士には影響させない）
  if(d.accuserId===G.myId) G.knightUsed=true;
  (d.logs||[]).forEach(l=>addLog(l,"exec"));
  renderPlayers(); renderAction();
  // 騎士の断罪の演出（全員）→ 道連れ・自分の死亡
  if(window.RoleFx&&!wwReplaying()&&d.targetName){
    RoleFx.knight({targetName:d.targetName,success:d.result==="wolf_died",knightName:d.knightName})
      .then(()=>wwDeathFx(d.died||[]));
  }else sfx("execute");
});

/** 仲間だけに送るつもりか（夜はいつも true。昼は切り替えボタンしだい） */
const wwTeamFlag=()=>window.TeamChat?TeamChat.flag():G.subphase==="night";
/** 🤫 設定が「いつでも」で、仲間が生きている間だけ、その仲間の色・絵文字・呼び名 */
function wwTeamInfo(){
  if(G.teamChat!=="always"||!isAlive()||!$("s-game").classList.contains("active")) return null;
  const mates=(G.allies&&G.allies.members||[]).filter(m=>m.name!==G.myName&&(G.players.find(p=>p.id===m.id)||{}).alive);
  if(!mates.length) return null;
  if(isWolfRole(G.myRole)&&G.allies.type==="wolf") return {cls:"wolf",ic:"🐺",who:"仲間の人狼"};
  if(wwVampChat()) return {cls:"vamp",ic:"🦇",who:"吸血鬼陣営"};
  if(wwFoxChat()) return {cls:"fox",ic:"🦊",who:"仲間の妖狐"};
  if(wwMateChat("lover")) return {cls:"love",ic:"💕",who:"恋人"};
  if(wwMateChat("shared")) return {cls:"share",ic:"🤝",who:"共有者"};
  return null;
}
if(window.TeamChat) TeamChat.init({ row:$("chat-row"), input:$("chat-input"), send:$("btn-send"), area:$("chat-area"), box:$("chat-messages"), header:$("game-header"),
  info:wwTeamInfo, night:()=>G.subphase==="night", key:()=>G.subphase+"|"+G.round, me:()=>G.myName,
  busy:()=>!!document.querySelector("#rfx,#ww-drama.on,#ww-lbite-fx")||G.transitioning||(($("ww-result-modal")||{style:{display:"none"}}).style.display!=="none") });
socket.on("teamChatClosed",d=>{ if(window.TeamChat) TeamChat.closed(REACTION_EMOJIS.includes(d&&d.message)?"":d&&d.message); });
socket.on("chat",d=>{ if(window.TeamChat&&(d.isWolfChat||d.isVampChat||d.isFoxChat||d.isLoverChat||d.isSharedChat)) TeamChat.incoming(d.name,d.message); else if(window.TeamChat) TeamChat.incomingAll(d.name); });
socket.on("chat",d=>addChat(d.name,d.message,d.isWolfChat,d.isVampChat,d.isFoxChat?"fox-chat":d.isLoverChat?"love-chat":d.isSharedChat?"share-chat":""));
socket.on("gameOver",d=>{ G._over=true; $("role-tooltip").style.display="none"; wwFirstNightSound(false); wwHideRoleModal(); wwHideResultModal(); wwResFx.length=0; if(window.RoleFx){ RoleFx.cutDeaths(); RoleFx.skip(); } G.transitioning=false; wwHideTransition(); wwNight(false);
  // エンディングムービー（設定で「あり」の時）→ 勝利演出 → 結果画面
  // 🔌 結果画面で再読み込みして戻ってきた時（replay）：エンディング・勝利演出は流し直さず、結果画面だけ出す
  if(d.replay){ showGameOver(d); return; }
  wwPlayEnding(d).then(go=>{ if(!go||!G._over) return; wwDramaVictory(d.winner,d).then(ok=>{ if(ok) showGameOver(d); }); }); });

/* ボタンを押した時のクリック音（🔊の音量操作そのものでは鳴らさない） */
document.addEventListener("click",e=>{
  if(e.target.closest&&e.target.closest("#lw-sound-ui")) return;
  if(e.target.closest&&e.target.closest("button")) sfx("click");
});

/* 人狼勝利の演出で使う赤い月の画像を先に読み込んでおく */
try{ (new Image()).src='image/moon_red.webp'; }catch(e){}

/* ログ欄の拡大（↗）ボタン */
if(window.LogMax) LogMax.init({ panel:'right-panel', wrap:'log-wrap', log:'log-area', chats:['chat-messages','spec-messages'] });
