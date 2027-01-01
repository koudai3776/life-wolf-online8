'use strict';
/* ===== マス定義（楕円配置 x/y は背景画像上の % 座標） ===== */
const SQUARES = [
  {idx:0,  type:'start',  label:'START',     icon:'🏠', x:50, y:87},
  {idx:1,  type:'work',   label:'仕事マス',  icon:'💰', x:43, y:86},
  {idx:2,  type:'happen', label:'ハプニングマス', icon:'❓', x:35, y:84},
  {idx:3,  type:'work',   label:'仕事マス',  icon:'💰', x:29, y:80},
  {idx:4,  type:'fate',   label:'ラッキーマス', icon:'🎲', x:23, y:74},
  {idx:5,  type:'social', label:'社会マス',  icon:'🌍', x:19, y:68},
  {idx:6,  type:'bond',   label:'縁マス',    icon:'🤝', x:16, y:61},
  {idx:7,  type:'work',   label:'仕事マス',  icon:'💰', x:14, y:53},
  {idx:8,  type:'happen', label:'ハプニングマス', icon:'❓', x:14, y:45},
  {idx:9,  type:'work',   label:'仕事マス',  icon:'💰', x:16, y:37},
  {idx:10, type:'fate',   label:'ラッキーマス', icon:'🎲', x:19, y:30},
  {idx:11, type:'work',   label:'仕事マス',  icon:'💰', x:23, y:24},
  {idx:12, type:'social', label:'社会マス',  icon:'🌍', x:29, y:18},
  {idx:13, type:'bond',   label:'縁マス',    icon:'🤝', x:35, y:14},
  {idx:14, type:'work',   label:'仕事マス',  icon:'💰', x:43, y:12},
  {idx:15, type:'happen', label:'ハプニングマス', icon:'❓', x:50, y:11},
  {idx:16, type:'work',   label:'仕事マス',  icon:'💰', x:58, y:12},
  {idx:17, type:'fate',   label:'ラッキーマス', icon:'🎲', x:65, y:14},
  {idx:18, type:'work',   label:'仕事マス',  icon:'💰', x:71, y:18},
  {idx:19, type:'social', label:'社会マス',  icon:'🌍', x:77, y:24},
  {idx:20, type:'bond',   label:'縁マス',    icon:'🤝', x:81, y:30},
  {idx:21, type:'work',   label:'仕事マス',  icon:'💰', x:84, y:37},
  {idx:22, type:'happen', label:'ハプニングマス', icon:'❓', x:86, y:45},
  {idx:23, type:'work',   label:'仕事マス',  icon:'💰', x:86, y:53},
  {idx:24, type:'fate',   label:'ラッキーマス', icon:'🎲', x:84, y:61},
  {idx:25, type:'social', label:'社会マス',  icon:'🌍', x:81, y:68},
  {idx:26, type:'bond',   label:'縁マス',    icon:'🤝', x:77, y:74},
  {idx:27, type:'work',   label:'仕事マス',  icon:'💰', x:71, y:80},
  {idx:28, type:'happen', label:'ハプニングマス', icon:'❓', x:65, y:84},
  {idx:29, type:'goal',   label:'GOAL',      icon:'🏆', x:58, y:86},
];

/* プレイヤー欄の現在地表示：0=START / 29=GOAL / それ以外は「Nマス目」 */
function lwPosLabel(pos) {
  if (pos === 0) return 'START';
  if (pos === SQUARES.length - 1) return 'GOAL';
  return `${pos}マス目`;
}

const DICE_FACES = ['⚀','⚁','⚂','⚃','⚄','⚅'];

/* ===== 状態 ===== */
const G = {
  myId      : null,
  myName    : '',
  myRole    : 'villager',
  myRoleName: '市民',
  myRoleIcon  : '👤',
  myRoleColor : '#55aaff',
  myRoleDesc  : '',
  myRoleTeam  : 'village',
  myAbilityName: null,
  myAbilityDesc: null,
  roomId    : null,
  isHost    : false,
  elimination : 'elim',  // 'elim' | 'survive'
  lwTimeConfig: { ability: 60, council: 90, vote: 60, wolf: 60 }, // 秒（0=無制限）
  lwMaxRounds : 10, // 3〜30
  cpuTalk     : 'normal', // 💬 CPUのおしゃべり：'off' | 'normal' | 'many'
  teamChat    : 'night', // 人狼陣営だけのチャット：'night'（人狼行動フェーズだけ）| 'always'（いつでも）
  voteMode    : 'open', // 投票の公開：'open'（記名）| 'count'（票数のみ）
  ending      : true,   // OP・ED（オープニング・エンディングのムービー）あり／なし。OPはルームの最初のゲームだけ、EDは毎回
  players   : [],
  phase     : 'lobby',
  round     : 0,
  currentTurn: 0,
  myAsset   : 1000000,
  rolling   : false,
  councilMsgs : [],
  myVoted     : false,
  myVoteTargetId: null,
  voteProgress  : null,
  myAbilityLocked   : false,
  myAbilityTargetId : null,
  abilityMemo       : [],
  binoMemo          : [],   // 🔭 双眼鏡の結果
  turnToken         : 0,
  abilityInfo : null,
  timerInterval: null,
};

/* ===== ボード画面 ⇄ フェーズ画面の切り替え ===== */
function showBoardView() {
  if (window.RoleList && $('lw-view-phase').style.display !== 'none') RoleList.close();   // 画面が変わると、重ねる欄も変わる
  lwSetShopMode(false);
  $('lw-view-board').style.display = '';
  $('lw-view-phase').style.display = 'none';
  $('lw-game-header').className = 'game-header';
  hideTimer();
  hideLwHostBtns();
  const den = document.querySelector('.lwp-chat-area.wolf-den'); if (den) den.classList.remove('wolf-den');
}
function showPhaseView(phaseClass) {
  if (window.RoleList && $('lw-view-phase').style.display === 'none') RoleList.close();
  lwSetShopMode(phaseClass === 'ph-shop');
  $('lw-view-board').style.display = 'none';
  $('lw-view-phase').style.display = '';
  $('lw-game-header').className = 'game-header ' + phaseClass;
  // 盤面の画面の間に増えたログは、この欄がかくれているためスクロールされない → 開いた時に一番新しいログまで送る
  requestAnimationFrame(() => { const lg = $('lwp-log'); if (lg) lg.scrollTop = lg.scrollHeight; });
}

/* ===== タイマー表示（フェーズ画面のカウントダウン） ===== */
/* 選んだ瞬間に演出が出る能力（占い・探偵・詐欺師・ギャンブラー）は、残り5秒で受付終了
 * （結果の演出が、次のフェーズへのカウントダウンと重ならないように） */
const LW_FX_CUTOFF_SEC = 5;
function lwFxClosed() { return !!G.timerInterval && G.timerRemain <= LW_FX_CUTOFF_SEC; }
/** 今の自分の能力が「選んだ瞬間に演出が出る」もので、受付終了しているか */
function lwMyFxAbilityClosed() {
  if (!lwFxClosed()) return false;
  if (G.phase === 'ability') return !!(G.abilityInfo && G.abilityInfo.lockable);
  if (G.phase === 'wolfAction') return G.elimination === 'survive' && !!(G.wolfAbilityInfo && G.wolfAbilityInfo.ability && G.wolfAbilityInfo.ability.id === 'gamble');
  return false;
}
function lwRefreshFxCutoff() {
  lwRefreshInventory();
  try {
    if (G.phase === 'ability') { renderAbilityPanel(); renderPhasePlayerList(); }
    else if (G.phase === 'wolfAction') { renderWolfAbilityPanel(); renderPhasePlayerList(); }
  } catch (e) { /* 無視 */ }
}
function startTimerUI(seconds, color) {
  hideTimer();
  $('gh-timer-box').style.display = '';
  G.timerRemain = seconds; G.timerTotal = seconds; G.timerColor = color || '#7744cc';
  const fill = $('gh-timer-bar-fill');
  fill.style.background = G.timerColor;
  fill.style.width = '100%';
  $('gh-timer-text').textContent = G.timerRemain + 's';
  resetExtendBtn();
  G.timerInterval = setInterval(lwTimerTick, 1000);
  if (window.Pause) Pause.newPhase();
}
function lwTimerTick() {
  const fill = $('gh-timer-bar-fill');
  G.timerRemain--;
  if (G.timerRemain < 0) { hideTimer(); return; }
  if (G.timerRemain === LW_FX_CUTOFF_SEC) lwRefreshFxCutoff(); // 残り5秒：演出が出る能力の受付終了
  if (G.timerRemain === 5 && G.phase === 'shop') lwShopClosingSoon();
  $('gh-timer-text').textContent = G.timerRemain + 's';
  fill.style.width = Math.min(100, G.timerRemain / G.timerTotal * 100) + '%';
  const box = $('gh-timer-box');
  if (G.timerRemain <= 5) {
    fill.style.background = '#ee4444';
    if (box) box.classList.add('urgent');
    if (G.timerRemain > 0) {
      if (window.LwAudio) LwAudio.sfx('tick');
      lwEdgeFlash('rgba(255,40,60,.28)');   // 残りわずか：画面の縁が脈打つ
    }
  } else if (box) box.classList.remove('urgent');
}
/* ⏸ 一時停止（pause.js）：画面のタイマーを止める・続きから動かす */
function lwTimerFreeze() { if (G.timerInterval) { clearInterval(G.timerInterval); G.timerInterval = null; } }
function lwTimerUnfreeze(ms) {
  lwTimerFreeze();
  G.timerRemain = Math.ceil(ms / 1000); $('gh-timer-text').textContent = G.timerRemain + 's'; $('gh-timer-box').style.display = '';
  G.timerInterval = setInterval(lwTimerTick, 1000);
}
window.PauseApi = { pre: 'lw:', leader: () => lwIsLeader(),
  inGame: () => $('s-game').style.display !== 'none' && G.phase !== 'gameover' && G.phase !== 'lobby',
  phase: () => ['shop', 'ability', 'council', 'voting', 'wolfAction'].includes(G.phase) && !lwTransTimer, timed: () => !!G.timerInterval,
  freeze: lwTimerFreeze, unfreeze: lwTimerUnfreeze, log: t => addLog(t) };

/* ===== 時間延長ボタン（過半数が押すと +60秒・各フェーズ1回） ===== */
function resetExtendBtn() {
  const btn = $('gh-extend-btn');
  if (!btn) return;
  G.extendVoted = false; G.extendDone = false;
  const me = G.players.find(p => p.id === G.myId);
  const canUse = G.phase !== 'rolling' && G.phase !== 'moving' && G.phase !== 'shop' && me && me.alive &&
    !(G.phase === 'wolfAction' && G.myRoleTeam !== 'wolf');
  btn.style.display = canUse ? '' : 'none';
  btn.disabled = false;
  btn.classList.remove('voted');
  btn.textContent = '⏱ +60秒';
}
function pressExtend() {
  if (G.extendVoted || G.extendDone) return;
  G.extendVoted = true;
  const btn = $('gh-extend-btn');
  btn.disabled = true; btn.classList.add('voted'); btn.textContent = '⏱ 賛成済み…';
  if (window.LwAudio) LwAudio.sfx('extendVote');
  socket.emit('lw:extendTime', { roomId: G.roomId });
}
function hideTimer() {
  if (G.timerInterval) { clearInterval(G.timerInterval); G.timerInterval = null; }
  const box = $('gh-timer-box');
  if (box) box.classList.remove('urgent');
  if (box) box.style.display = 'none';
}

/* ===== ホスト専用：時間切れ前に次フェーズへ進むボタン（人狼ONLINE風） ===== */
const lwIsLeader = () => G.leaderId ? G.leaderId === G.myId : G.isHost;
function hideLwHostBtns() {
  const wrap = $('lw-host-btns');
  if (wrap) wrap.style.display = 'none';
}
function renderLwHostBtns() {
  const wrap = $('lw-host-btns');
  if (!wrap) return;
  if (!lwIsLeader()) { wrap.style.display = 'none'; return; }   // 👑 進行役（ふだんはホスト。脱落したら、託された人）だけに出す
  wrap.style.display = 'flex';
  lwRefreshInventory();
  $('lw-btn-shop-done').style.display    = G.phase === 'shop' ? 'inline-block' : 'none';
  $('lw-btn-ability-done').style.display = G.phase === 'ability' ? 'inline-block' : 'none';
  $('lw-btn-council-done').style.display = G.phase === 'council' ? 'inline-block' : 'none';
  $('lw-btn-vote-done').style.display    = G.phase === 'voting'  ? 'inline-block' : 'none';
  $('lw-btn-wolf-done').style.display    = G.phase === 'wolfAction' ? 'inline-block' : 'none';
}
function lwHostFinishShop()       { socket.emit('lw:hostFinishShop',       { roomId: G.roomId }); }
function lwHostFinishAbility()    { socket.emit('lw:hostFinishAbility',    { roomId: G.roomId }); }
function lwHostFinishCouncil()    { socket.emit('lw:hostFinishCouncil',    { roomId: G.roomId }); }
function lwHostFinishVote()       { socket.emit('lw:hostFinishVote',       { roomId: G.roomId }); }
function lwHostFinishWolfAction() { socket.emit('lw:hostFinishWolfAction', { roomId: G.roomId }); }

const socket = io(); if (window.RoleWish) RoleWish.bind();
const $  = id => document.getElementById(id);
const fmt = n  => n.toLocaleString('ja-JP');

/* ===== CT設定（役職カードの人数の右側）・奪う割合 =====
 * CTは「能力を使う役職」だけ（0〜5）。脱落あり／なしで初期値が違い、モードごとに別々に覚えておく。 */
const LW_CT_ROLES = ['werewolf', 'seer', 'detective', 'lawyer', 'guard', 'scammer', 'gambler', 'doctor', 'police', 'parasite'];
const LW_CT_DEFAULTS = {
  elim   : { werewolf:0, seer:2, detective:1, lawyer:2, guard:0, scammer:2, gambler:2, doctor:0, police:2, parasite:2 },
  survive: { werewolf:2, seer:2, detective:0, lawyer:2, guard:2, scammer:2, gambler:2, doctor:2, police:2, parasite:2 },
};
G.ctByMode = { elim: { ...LW_CT_DEFAULTS.elim }, survive: { ...LW_CT_DEFAULTS.survive } };
G.stealPct = 10;   // 脱落なし：人狼の暗殺で奪う割合の初期値（CPU同士の検証で、20%だと人狼がほぼ必ず勝つため10%に）

/* ⚖️ 奪う割合と人狼のCTは、役職がスタンダードのままなら人数に合ったおすすめに自動で合わせる（中身は balance.js）。
   ほかのデッキを選んだままの時は、そのデッキのおすすめに合わせる（8人まで。中身は decks.js の tune）。
   それ以外（手で変えた役職・マイデッキ・大人数）の時は、元の初期値（10%・9人以上は5%、CT は LW_CT_DEFAULTS）。ホストが手で変えた項目は、そのまま残す */
G.stealManual = false;
G.wolfCtManual = { elim: false, survive: false };
function lwAutoBalance() {
  if (!G.isHost || !window.Balance) return;
  const mode = G.elimination === 'survive' ? 'survive' : 'elim', n = G._lwN || G.players.length;
  const b = Balance.lw(n, mode, G.lwMaxRounds), pool = G.rolePool || {};
  const std = [...new Set([...Object.keys(pool), ...Object.keys(b.pool)])].every(k => (pool[k] || 0) === (b.pool[k] || 0));
  const base = mode === 'survive' && n > 8 ? 5 : 10;   // 大人数の脱落なしは、10%だと人狼が勝ちすぎる
  const deck = !std && window.Decks && Decks.tune('lw', G.lwMaxRounds);
  if (!G.stealManual) G.stealPct = std ? b.steal : (deck && deck.steal) || base;
  if (!G.wolfCtManual[mode]) G.ctByMode[mode].werewolf = std ? b.ct : deck ? deck.ct : LW_CT_DEFAULTS[mode].werewolf;
  const note = $('rs-steal-auto');
  if (note) note.textContent = G.stealManual ? '✏️ 手で変えた割合' : std || (deck && deck.steal) ? `⚖️ ${n}人${n > 8 ? '' : `・${G.lwMaxRounds}ラウンド`}のおすすめに自動で合わせています` : n > 8 ? `⚖️ 大人数なので、${base}%にしています` : '⚖️ おすすめがない役職の組み合わせなので、いつもの10%です';
  renderStealPct();
}

function setRoleCt(role, value) {
  const mode = G.elimination === 'survive' ? 'survive' : 'elim';
  G.ctByMode[mode][role] = Math.max(0, Math.min(5, parseInt(value, 10) || 0));
  if (role === 'werewolf') { G.wolfCtManual[mode] = true; lwAutoBalance(); }
  if (window.SetupUI) SetupUI.refresh('lw');
}

function renderCtControls() {
  const mode = G.elimination === 'survive' ? 'survive' : 'elim';
  LW_CT_ROLES.forEach(role => {
    const counter = $('rc-' + role);
    const row = counter && counter.closest('.rs-counter-row');
    if (!row) return;
    let sel = row.querySelector('select.rs-ct-select');
    if (!sel) {
      const wrap = document.createElement('label');
      wrap.className = 'rs-ct-wrap';
      wrap.appendChild(document.createTextNode('CT '));
      sel = document.createElement('select');
      sel.className = 'rs-ct-select';
      for (let i = 0; i <= 5; i++) {
        const o = document.createElement('option');
        o.value = i; o.textContent = i === 0 ? 'なし' : i;
        sel.appendChild(o);
      }
      sel.addEventListener('change', () => setRoleCt(role, sel.value));
      wrap.appendChild(sel);
      row.appendChild(wrap);
    }
    sel.value = G.ctByMode[mode][role] ?? LW_CT_DEFAULTS[mode][role] ?? 0;
    // 🏥 医者の蘇生（脱落あり）はゲーム中に1回だけなので、CTは出さない
    sel.closest('.rs-ct-wrap').style.display = (role === 'doctor' && mode === 'elim') ? 'none' : '';
  });
}

function changeStealPct(delta) {
  G.stealPct = Math.min(40, Math.max(5, G.stealPct + delta));
  G.stealManual = true;
  lwAutoBalance();
}
function renderStealPct() {
  const el = $('rs-steal-val');
  if (el) el.textContent = G.stealPct;
  if (window.SetupUI) SetupUI.refresh('lw');
  renderRoleDescriptions();
}

/* ===== 役職説明：脱落あり／なしで能力が違う役職だけ出し分け ===== */
const LW_ROLE_DESC = {
  '探偵'  : { survive: '現在の資産を調査できる（CTなし）', elim: '相手の持ち物を調査できる（CT:1）' },
  '警備員': { survive: '誰かを人狼の暗殺から守れる（CT:2）', elim: '誰かを襲撃から守れる（CTなし・同じ人は連続不可）' },
  '人狼'  : { survive: '暗殺で資産の20%を奪う。人狼陣営は、お互いを知っている（CT:2）', elim: '1人を襲撃して脱落させる。人狼陣営は、お互いを知っている（CTなし）' },
  '詐欺師': { survive: '占いの結果を「人狼ではない」に偽装できる（CT:2）', elim: '占いの結果を偽装でき、襲撃にも参加する（CT:2）' },
  'ギャンブラー': { survive: '50%で資産30%を奪い、50%で自分が15%失う（CT:2）', elim: '50%で資産30%を奪い、50%で自分が15%失う。襲撃にも参加（CT:2）' },
  'スパイ': { survive: '占われても常に「人狼ではない」に見える（常時効果）', elim: '占われても常に「人狼ではない」に見える。襲撃にも参加（常時効果）' },
  '弁護士': { survive: '誰かを罰則（投票）から守れる（CT:2）', elim: '誰かを処刑（投票）から守れる（CT:2）' },
  '神父'  : { survive: '罰則を受けた人が人狼かどうかを、こっそり教えてもらえる', elim: '処刑された人が人狼かどうかを、こっそり教えてもらえる' },
  '医者'  : { survive: '1人を選び、罰則やマスのできごとで失ったお金の半分を取り戻してあげる（自分には使えない）（CT:2）', elim: '脱落した人を1人、復活させる（ゲーム中に1回だけ・自分には使えない）' },
  '警察官': { survive: '1人を張り込みして、その夜にその人が誰かのお金を奪おうとしたか（暗殺・スリ・賭け・寄生）を、こっそり知ることができる（CT:2）', elim: '1人を張り込みして、その夜にその人が人狼の襲撃に参加したか（寄生していたかも）を、こっそり知ることができる（CT:2）' },
  '寄生虫': { survive: '1人に取りつき、次の2ラウンドの間、その人がマスでもらうお金の10%を自分のものにする。占いでは人狼と出る（CT:2）', elim: '1人に取りつき、次の2ラウンドの間、その人がマスでもらうお金の10%を自分のものにする。襲撃には加わらない。占いでは人狼と出る（CT:2）' },
  '成金キツネ': { survive: 'ゲーム終了時に全員の中で資産1位（2位と10万円以上の差）なら単独勝利（陣営の勝ちを横取り）。能力なし', elim: '最後まで生き残って、生き残った人の中で資産1位（2位と10万円以上の差）なら単独勝利（陣営の勝ちを横取り）。能力なし' },
};
function renderRoleDescriptions() {
  const mode = G.elimination === 'survive' ? 'survive' : 'elim';
  document.querySelectorAll('.rs-role-card').forEach(card => {
    const nameEl = card.querySelector('.rs-role-name');
    const descEl = card.querySelector('.rs-role-desc');
    if (descEl && descEl.dataset.orig === undefined) descEl.dataset.orig = descEl.textContent; // 元の説明文を保持
    if (descEl) descEl.textContent = descEl.dataset.orig;
    const d = nameEl && LW_ROLE_DESC[nameEl.textContent.trim()];
    if (d && descEl) descEl.textContent = d[mode];
    if (descEl) {
      // CTは役職カードのCT欄で設定するので、説明文からはCT表記を外す（「CTなし・◯◯」は◯◯だけ残す）
      let t = descEl.textContent.replace(/（CTなし・([^）]*)）/, '（$1）').replace(/（CT[^）]*）/, '');
      if (nameEl && nameEl.textContent.trim() === '人狼' && mode === 'survive') t = t.replace('20%', G.stealPct + '%');
      descEl.textContent = t;
    }
  });
  renderCtControls();
}

/* ===== ロビー UI ===== */
function setElimination(e) {
  G.elimination = e;
  renderRoleDescriptions();
  renderRoleCounters();
  ['elim','survive'].forEach(id => {
    const el = $('rm-'+id);
    if (el) el.classList.toggle('active', id === e);
  });
  renderLwRoundsVisibility();
  if (G.isHost && window.Decks) Decks.playersChanged('lw');   // 🃏 脱落あり／なしで中身が変わるデッキは、入れ直す
  // デフォルトのまま（手で変えていない・デッキでもない）なら、脱落あり／なしに合わせてデフォルトを入れ直す
  if (G.isHost && !G.rolesCustom) { G.rolePool = defaultRolePool(G._lwN || G.players.length); renderRoleCounters(); }
  if (G.isHost && G.roomId) {
    socket.emit('lw:setElimination', { roomId: G.roomId, elimination: e });
  }
}

/* 投票の公開（ホストのみ変更できる）。noEmit：サーバーから届いた設定を画面に反映するだけの時 */
/* OP・ED（ホストの設定）：あり／なし。「あり」なら、OPはルームの最初のゲームだけ、EDは毎回流れる */
function setEnding(on, noEmit) {
  G.ending = on !== false;
  ['on', 'off'].forEach(id => { const el = $('ren-' + id); if (el) el.classList.toggle('active', id === (G.ending ? 'on' : 'off')); });
  if (window.SetupUI) SetupUI.refresh('lw');
  if (!noEmit && G.isHost && G.roomId) socket.emit('lw:setEnding', { roomId: G.roomId, ending: G.ending });
}
/* 勝敗が決まった：勝った陣営のエンディングムービー（OP・ED が「あり」なら毎回。サーバーが movies で知らせる）。
 * 全員の画面で同じムービーが流れる */
function lwPlayEnding(teamWinner, results, stats, movies, creator) {
  if (teamWinner === 'creator') return LwCreator.ending(creator);   // 👑 専用のエンディング（OP・ED が「なし」でも流れる）
  if (!movies || !window.EndingFx || !['wolf', 'village', 'fox'].includes(teamWinner)) return Promise.resolve(true);
  const st = stats || {};
  const survive = (st.mode || G.elimination) === 'survive';
  if (teamWinner === 'fox') {   // 💰 成金キツネの勝利：横取りしたキツネの名前と資産
    const f = (results || []).find(p => p.team === 'fox' && p.won) || {};
    return EndingFx.play({ scene: `lw_fox_${survive ? 'survive' : 'elim'}`, stats: [{ label: '成金キツネ', value: f.name || '？' }, { label: '資産', value: `${fmt(f.asset || 0)}円` }] });
  }
  const round = `ラウンド ${st.round || G.round || 1}`;
  const alive = team => (results || []).filter(p => p.alive && (team === 'wolf' ? p.team === 'wolf' : p.team !== 'wolf')).length;
  const yen = n => `${fmt(Math.round(n || 0))}円`;
  let s;
  if (survive) {
    const v = { label: '村人陣営の平均資産', value: yen(st.villageAvg) }, w = { label: '人狼陣営の平均資産', value: yen(st.wolfAvg) };
    s = teamWinner === 'village' ? [v, { vs: true }, w] : [w, { vs: true }, v];
  } else {
    s = [{ label: teamWinner === 'wolf' ? '生き残った人狼陣営' : '生き残った村人陣営', value: `${alive(teamWinner)}人` }, { label: '決着', value: round }];
  }
  return EndingFx.play({ scene: `lw_${teamWinner}_${survive ? 'survive' : 'elim'}`, stats: s });
}
function setVoteMode(m, noEmit) {
  G.voteMode = m === 'count' ? 'count' : 'open';
  ['open', 'count'].forEach(id => { const el = $('rv-' + id); if (el) el.classList.toggle('active', id === G.voteMode); });
  if (window.SetupUI) SetupUI.refresh('lw');
  if (!noEmit && G.isHost && G.roomId) socket.emit('lw:setVoteMode', { roomId: G.roomId, voteMode: G.voteMode });
}

/* 🤫 仲間（人狼陣営）のチャット：人狼行動フェーズだけ／いつでも */
function setTeamChat(m, noEmit) {
  G.teamChat = m === 'always' ? 'always' : 'night';
  ['night', 'always'].forEach(id => { const el = $('rtc-' + id); if (el) el.classList.toggle('active', id === G.teamChat); });
  if (window.SetupUI) SetupUI.refresh('lw');
  if (!noEmit && G.isHost && G.roomId) socket.emit('lw:setTeamChat', { roomId: G.roomId, teamChat: G.teamChat });
}

/* 🎯 役職の決め方：ランダム／希望を出す／自分で決める（人間が1人の時だけ） */
const lwHumans = () => (G.players || []).filter(p => !p.cpu).length;
const lwDealNow = () => G.dealMode === 'self' && lwHumans() > 1 ? 'random' : G.dealMode || 'random';
function setDealMode(m, noEmit) {
  const many = lwHumans() > 1;
  if (m === 'self' && !noEmit && many) return;
  G.dealMode = ['random', 'wish', 'self'].includes(m) ? m : 'random';
  if (G.dealMode !== 'random' && window.RoleWish) RoleWish.preload();   // 🎵 選ぶ画面の音を先に読み込む
  ['random', 'wish', 'self'].forEach(id => { const el = $('rdl-' + id); if (el) { el.classList.toggle('active', id === lwDealNow()); if (id === 'self') el.disabled = many; } });
  if (window.SetupUI) SetupUI.refresh('lw');
  if (!noEmit && G.isHost && G.roomId) socket.emit('lw:setDealMode', { roomId: G.roomId, dealMode: G.dealMode });
}
/* 📋 役職の見せ方：役職と人数／陣営ごとの人数だけ／非表示 */
const LW_INFO_RULE = {
  full:    { t: '🔍 役職構成を表示', d: '役職と人数が、全員に見えます' },
  faction: { t: '🏳️ 陣営ごとに表示', d: '陣営ごとの人数だけが見えます' },
  hidden:  { t: '🙈 役職構成は非表示', d: 'どの役職が何人いるかは、ゲーム中はだれにも見えません' },
};
function setInfoMode(m, noEmit) {
  G.infoMode = LW_INFO_RULE[m] ? m : 'full';
  Object.keys(LW_INFO_RULE).forEach(id => { const el = $('rim-' + id); if (el) el.classList.toggle('active', id === G.infoMode); });
  if (window.SetupUI) SetupUI.refresh('lw');
  if (!noEmit && G.isHost && G.roomId) socket.emit('lw:setInfoMode', { roomId: G.roomId, infoMode: G.infoMode });
}
/** 役職の説明文（ゲーム中）。CTと奪う割合は、このゲームの設定に合わせる */
function lwRoleText(id, x) {
  if (lwCrId(id)) return id === 'mystery' ? '正体不明。実績100個で明らかになる' : LwCreator.desc(id);
  const survive = G.elimination === 'survive', name = LW_DECK_META[id][0], d = LW_ROLE_DESC[name], el = $('rc-' + id), card = el && el.closest('.rs-role-card').querySelector('.rs-role-desc');
  let t = (d ? d[survive ? 'survive' : 'elim'] : card ? card.dataset.orig || card.textContent.trim() : '').replace(/（CTなし・([^）]*)）/, '（$1）').replace(/（CT[^）]*）/, '');
  if (id === 'werewolf' && survive) t = t.replace(/\d+%/, ((x && x.stealPct) || 10) + '%');
  const ct = ((x && x.ct) || {})[id];
  return t + (LW_CT_ROLES.includes(id) && ct !== undefined && !(id === 'doctor' && !survive) ? `（CT：${ct || 'なし'}）` : '');
}
/* 📜 役職の構成（☰メニュー） */
const lwRoleOpen = id => !(LW_DECK_UNLOCK[id] > (G.hostAch || 0));
if (window.RoleList) RoleList.setup({ pre: 'lw:', roomId: () => G.roomId, area: () => $('lw-view-phase').style.display !== 'none' ? $('lwp-players') : document.querySelector('.side-panel'),
  roles: x => Object.keys(LW_DECK_META).map(id => ({ id, lock: id === 'mystery' || (id === 'creator' && !CreatorUI.knows()) || !lwRoleOpen(id), name: LW_DECK_META[id][0], icon: LW_DECK_META[id][1], team: LW_DECK_META[id][2], desc: lwRoleText(id, x) })) });
/** 役職を選ぶ画面に並べる役職。構成を隠している部屋（pool が届かない）では、全部の役職を並べる */
if (window.RoleWish) RoleWish.setup({ game: 'lw', roomId: () => G.roomId, roles: pool =>
  Object.keys(LW_DECK_META).filter(id => !lwCrId(id)).filter(id => pool ? pool[id] > 0 : lwRoleOpen(id)).map(id => ({ id, name: LW_DECK_META[id][0], icon: LW_DECK_META[id][1], cls: { wolf: 'w', other: 't' }[LW_DECK_META[id][2]] || '', n: pool ? pool[id] : undefined })) });

/* 💬 CPUのおしゃべり：なし／ふつう／多め */
function setCpuTalk(m, noEmit) {
  G.cpuTalk = ['off', 'normal', 'many'].includes(m) ? m : 'normal';
  ['off', 'normal', 'many'].forEach(id => { const el = $('rct-' + id); if (el) el.classList.toggle('active', id === G.cpuTalk); });
  if (window.SetupUI) SetupUI.refresh('lw');
  if (!noEmit && G.isHost && G.roomId) socket.emit('lw:setCpuTalk', { roomId: G.roomId, cpuTalk: G.cpuTalk });
}

/* 最大ラウンド数・奪う割合は「脱落なし」のときだけ、ボタンのすぐ下に出す（脱落ありはラウンド制限なし・人数で決着） */
function renderLwRoundsVisibility() {
  const box = $('rs-survive-box');
  if (box) box.style.display = G.isHost && G.elimination === 'survive' ? '' : 'none';
}
/* 脱落あり／なしを押した時：上の「いまの設定」カードの行数が変わっても、押したボタンが画面の同じ場所に残るようにする */
function lwPickElimination(btn, e) {
  const y = btn.getBoundingClientRect().top;
  const keep = () => { const d = btn.getBoundingClientRect().top - y; if (Math.abs(d) > 1) window.scrollBy({ top: d, behavior: 'instant' }); };
  setElimination(e);
  if (e === 'survive') lwGlowSurviveBox();
  keep(); setTimeout(keep, 0);   // カードの描き直しは setTimeout で行われるので、そのすぐ後にもう一度
}
/* 「脱落なし」を押した時：専用の設定が下に出たことに気づくよう、ふわっと開いて一瞬だけ光らせる */
function lwGlowSurviveBox() {
  const box = $('rs-survive-box');
  if (!box) return;
  box.classList.remove('sv-glow'); void box.offsetWidth; box.classList.add('sv-glow');
}

/* ===== タイムリミット設定 ===== */
function setLwTimer(phase, seconds) {
  G.lwTimeConfig[phase] = seconds;
  if (window.SetupUI) SetupUI.refresh('lw');
  renderLwTimerButtons();
  if (G.isHost && G.roomId) {
    socket.emit('lw:setTimers', { roomId: G.roomId, timeConfig: G.lwTimeConfig });
  }
}

function renderLwTimerButtons() {
  ['ability','council','vote','wolf'].forEach(phase => {
    const wrap = $('tcb-lw-' + phase);
    if (!wrap) return;
    wrap.querySelectorAll('.lw-tc-btn').forEach(btn => {
      btn.classList.toggle('sel', parseInt(btn.dataset.val) === G.lwTimeConfig[phase]);
    });
  });
}

/* ===== 最大ラウンド数設定（3〜30） ===== */
function changeMaxRounds(delta) {
  const next = Math.min(30, Math.max(3, G.lwMaxRounds + delta));
  if (next === G.lwMaxRounds) return;
  G.lwMaxRounds = next;
  renderLwRoundsVal();
  if (G.isHost && G.roomId) {
    socket.emit('lw:setRounds', { roomId: G.roomId, maxRounds: G.lwMaxRounds });
  }
}

function renderLwRoundsVal() {
  const el = $('rs-rounds-val');
  if (el) el.textContent = G.lwMaxRounds;
  lwAutoBalance();   // 脱落なしの奪う割合は、ラウンド数でもおすすめが変わる
  if (window.SetupUI) SetupUI.refresh('lw');
}

function showErr(msg) {
  const e1 = $('lw-err');  if (e1) e1.textContent = msg;
  const e2 = $('room-err'); if (e2) e2.textContent = msg;
}

function createRoom() {
  const name = $('lw-name').value.trim();
  if (!name) { showErr('名前を入力してください'); return; }
  G.myName = name;
  socket.emit('lw:createRoom', { achN: (window.MyPage&&MyPage.achN?MyPage.achN():0), name, unlimited: !!(window.MyPage&&MyPage.prefs&&MyPage.prefs().unlimited), avatar: (window.MyPage&&MyPage.myAvatar?MyPage.myAvatar():'') });
}

function joinRoom() {
  const name   = $('lw-name').value.trim();
  const roomId = ($('lw-room-id').value || '').trim().toUpperCase();
  if (!name)   { showErr('名前を入力してください'); return; }
  if (!roomId) { showErr('ルームIDを入力してください'); return; }
  G.myName = name;
  socket.emit('lw:joinRoom', { achN: (window.MyPage&&MyPage.achN?MyPage.achN():0), name, roomId, avatar: (window.MyPage&&MyPage.myAvatar?MyPage.myAvatar():'') });
}

function copyRoomId() {
  LwDialog.copy(G.roomId).then(ok => {
    LwDialog.toast(ok ? `📋 ルームID「${G.roomId}」をコピーしました` : `⚠️ コピーできませんでした。ルームIDは「${G.roomId}」です`);
    const btn = document.querySelector('.rs-copy-btn');
    if (btn && ok) { btn.textContent = '✅ コピー完了'; setTimeout(() => btn.textContent = '📋 コピー', 1500); }
  });
}

/* ===== ルーム設定画面 ===== */

/* 役職プール */
const LW_ROLE_IDS = ['werewolf','seer','detective','lawyer','guard','priest','scammer','gambler','spy','villager','doctor','police','parasite','richfox'];
/* 🔓 実績で解放される役職：ホストの解除した実績の数で、使える・🔒・🚧（近日追加）を切り替える */
function lwRenderLocks() {
  const n = G.hostAch || 0;
  document.querySelectorAll('.rs-role-card[data-unlock]').forEach(card => {
    const need = +card.dataset.unlock, future = !!card.dataset.future, locked = future || n < need;
    card.classList.toggle('rs-lock', locked);
    const rid = ((card.querySelector('[id^="rc-"]') || {}).id || '').replace('rc-', '');
    const isNew = !locked && !!(G._newRoles && G._newRoles.has(rid));   // 初めて役職設定を開いたときだけ
    card.classList.toggle('rs-new', isNew);
    let bar = card.querySelector('.rs-lockbar');
    if (locked) { if (!bar) { bar = document.createElement('div'); bar.className = 'rs-lockbar'; card.appendChild(bar); } bar.textContent = n < need ? `🔒 実績${need}個で解放` : '🚧 近日追加'; }
    else if (bar) bar.remove();
    let tag = card.querySelector('.rs-unl');
    if (isNew && !tag) { tag = document.createElement('span'); tag.className = 'rs-unl'; tag.textContent = `🎉 実績${need}個で解放`; card.prepend(tag); }
    if (!isNew && tag) tag.remove();
  });
  // 解放されていない役職は人数を0に
  ['doctor', 'police', 'parasite', 'richfox'].forEach(r => { const c = document.querySelector(`#rc-${r}`); const card = c && c.closest('.rs-role-card'); if (card && card.classList.contains('rs-lock') && G.rolePool[r]) { G.rolePool[r] = 0; c.textContent = 0; } });
}
G.rolePool = { werewolf:1, seer:0, detective:0, lawyer:0, guard:0, priest:0, scammer:0, gambler:0, spy:0, villager:0 };

function renderRoleCounters() {
  lwAutoBalance();
  if (window.LwCreator) LwCreator.draw();   // 👑
  LW_ROLE_IDS.forEach(r => {
    const el = $('rc-'+r);
    if (el) el.textContent = G.rolePool[r] || 0;
  });
  if (window.SetupUI) SetupUI.refresh('lw');
  // 選択合計 vs プレイヤー数
  const selected = Object.values(G.rolePool).reduce((a,b) => a+b, 0);
  const total    = G.players.length;
  const el = $('rs-role-count');
  if (el) el.innerHTML = `選択：<b>${selected}</b> / <b>${total}</b> プレイヤー`;

  // 人狼陣営（人狼・詐欺師・ギャンブラー・スパイ）が多すぎる構成への警告（開始は止めない）
  const wolfN = ['werewolf','scammer','gambler','spy','parasite'].reduce((a, r) => a + (G.rolePool[r] || 0), 0);
  const warn  = $('rs-role-warn');
  if (warn) {
    let msg = '', level = '';
    if (total > 0 && wolfN * 2 >= total) {
      level = 'danger';
      msg = G.elimination === 'elim'
        ? `⚠️ 人狼陣営が ${wolfN} 人（参加 ${total} 人）。村人陣営と同数以上なので、開始直後に人狼陣営の勝利になります`
        : `⚠️ 人狼陣営が ${wolfN} 人（参加 ${total} 人）と多すぎて、村人陣営が圧倒的に不利になります`;
    } else if (total > 0 && wolfN * 3 > total) {
      level = 'caution';
      msg = `人狼陣営が ${wolfN} 人（参加 ${total} 人）とやや多めです。人狼側が有利になりやすい構成です`;
    }
    warn.textContent = msg;
    warn.className = 'rs-role-warn' + (level ? ' ' + level : '');
    warn.style.display = msg ? '' : 'none';
  }
}

function changeRole(role, delta) {
  { const c = document.getElementById('rc-' + role), card = c && c.closest('.rs-role-card'); if (card && card.classList.contains('rs-lock')) return; }   // 🔓 まだ解放されていない役職
  // 役職の合計は、部屋の最大人数（ふつう8人・人数制限解除は30人）まで
  const max = (G.lwUnl && G.lwUnl.maxPlayers) || 8;
  const total = Object.values(G.rolePool).reduce((a, b) => a + (b || 0), 0);
  if (delta > 0 && total >= max) { if (window.LwDialog) LwDialog.toast(`役職は最大人数の${max}人までしか選べません`); return; }
  G.rolePool[role] = Math.max(0, Math.min(max, (G.rolePool[role] || 0) + delta));
  if (role === 'werewolf' && G.rolePool[role] < 1) G.rolePool[role] = 1; // 人狼は最低1
  G.rolesCustom = true;   // 手動で変えたら、人数が変わっても自動では上書きしない
  renderRoleCounters();
  if (window.Decks) Decks.changed('lw');   // デッキから変えたら「変更中」と出す
}

/* 人数に合わせた役職のデフォルト構成（市民は必ず入り、合計は必ず人数ぴったり）
 *   3人: 人狼1 / 4人: +占い師 / 5人: +探偵 / 6人: 人狼2（脱落ありは8人から） / 7人: +警備員 / 8人: +弁護士。残りは市民 */
/** ♾️ 人数制限解除の部屋の印（待合室） */
function lwUnlBadge(players) {
  let el = $('lw-unl-badge'); const u = G.lwUnl;
  if (!u || !u.unlimited) { if (el) el.remove(); return; }
  if (!el) { el = document.createElement('div'); el.id = 'lw-unl-badge'; el.className = 'lw-unl-badge'; const b = document.querySelector('.rs-id-bar'); if (b) b.insertAdjacentElement('afterend', el); }
  el.innerHTML = `<span class="lw-unl-pill">♾️ 制限解除ルーム <small>（上限 ${u.maxPlayers}人）</small></span><span class="lw-unl-n">👥 ${players.length}人</span>`;
}
function defaultRolePool(n) {   // 中身は balance.js
  return Object.assign({ werewolf:1, seer:0, detective:0, lawyer:0, guard:0, priest:0, scammer:0, gambler:0, spy:0, villager:0 },
    Balance.lw(n, G.elimination === 'survive' ? 'survive' : 'elim').pool);
}

/** n人用のデフォルトを入れる。手動で調整した後（G.rolesCustom）は人数が変わっても上書きしない */
function setRoleDefault(n) {
  G.rolesCustom = false;
  G.rolePool = defaultRolePool(typeof n === 'number' ? n : G.players.length);
  renderRoleCounters();
  if (window.Decks) Decks.changed('lw', true);   // デフォルトに戻したら、デッキはやめる
}

/* 「📋 デフォルト」ボタン：人数に加えて、今のモード（脱落あり／なし）のCTも初期値に戻す
 * （入室時やホスト交代時の setRoleDefault() は人数だけを戻し、決めておいたCTはそのまま） */
function lwResetRoleDefaults() {
  const mode = G.elimination === 'survive' ? 'survive' : 'elim';
  G.ctByMode[mode] = { ...LW_CT_DEFAULTS[mode] };
  G.stealManual = false; G.wolfCtManual[mode] = false;   // 奪う割合と人狼のCTも、人数に合ったおすすめに戻す
  setRoleDefault();
  renderCtControls();  // CT欄の表示も初期値に戻す
}

function clearRoles() {
  G.rolePool = { werewolf:1, seer:0, detective:0, lawyer:0, guard:0, priest:0, scammer:0, gambler:0, spy:0, villager:0 };
  G.rolesCustom = true;
  renderRoleCounters();
  if (window.Decks) Decks.changed('lw', true);
}

/* 🔓 新しく解放された役職の「NEW」：解放されてから初めて役職設定を開いたときだけ光らせる（次に開いたら消える）。
   見たかどうかはブラウザに覚えておく。また🔒に戻った役職は忘れて、もう一度解放されたらまた光る */
const lwRoleSeenLW = { get() { try { return JSON.parse(localStorage.getItem('lwRoleSeen') || '{}'); } catch (e) { return {}; } },
  set(o) { try { localStorage.setItem('lwRoleSeen', JSON.stringify(o)); } catch (e) {} } };
/** 役職設定を開いた：今回光らせる役職を決めて、「見た」として覚える */
function lwNewRolesOnOpenLW(unlockedIds, lockedIds) {
  const seen = lwRoleSeenLW.get(); const fresh = new Set();
  unlockedIds.forEach(id => { if (!seen[id]) { fresh.add(id); seen[id] = 1; } });
  lockedIds.forEach(id => { delete seen[id]; });
  lwRoleSeenLW.set(seen); return fresh;
}
/* 🃏 デッキ（役職構成のセット）：decks.js に、ライフウルフの役職の情報と、役職を入れる方法を渡す */
const LW_DECK_META = {
  werewolf: ['人狼', '🐺', 'wolf'], scammer: ['詐欺師', '🎭', 'wolf'], gambler: ['ギャンブラー', '🎰', 'wolf'], spy: ['スパイ', '🕶️', 'wolf'], parasite: ['寄生虫', '🐀', 'wolf'],
  seer: ['占い師', '🔮', 'village'], detective: ['探偵', '🕵️', 'village'], lawyer: ['弁護士', '⚖️', 'village'], guard: ['警備員', '💂', 'village'], priest: ['神父', '⛪', 'village'],
  doctor: ['医者', '🏥', 'village'], police: ['警察官', '🚓', 'village'], villager: ['市民', '👤', 'village'], richfox: ['成金キツネ', '💰', 'other'],
  creator: ['制作者', '👑', 'other'], mystery: ['？？？', '❔', 'other'],   // 👑 creatorLW.js
};
const lwCrId = id => id === 'creator' || id === 'mystery';
const LW_DECK_UNLOCK = { doctor: 20, police: 40, parasite: 60, richfox: 80 };
const lwDeckId = id => id === 'creator' && !(window.CreatorUI && CreatorUI.knows()) ? 'mystery' : id;   // 👑 100個になる前（リセットした後も）は、保存したデッキでも「？？？」
function lwDecksMount() {
  if (!window.Decks || !$('lw-decks')) return;
  Decks.mount('lw', $('lw-decks'), {
    players: () => G._lwN || G.players.length,
    pool: () => G.rolePool,
    setPool: p => {
      G.rolePool = Object.assign(Object.fromEntries(LW_ROLE_IDS.map(r => [r, 0])), p);
      G.rolesCustom = true;   // 人数が変わったときは、デフォルトではなくデッキの方で入れ直す
      renderRoleCounters();
    },
    need: id => id === 'creator' ? (window.CreatorUI && CreatorUI.knows() ? 0 : 100) : (LW_DECK_UNLOCK[id] && (G.hostAch || 0) < LW_DECK_UNLOCK[id]) ? LW_DECK_UNLOCK[id] : 0,
    ach: () => G.hostAch || 0,
    mode: () => G.elimination === 'survive' ? 'survive' : 'elim',
    big: () => !!(G.lwUnl && G.lwUnl.unlimited),   // ♾️ 人数制限解除の部屋だけ、大人数専用デッキを出す
    reset: () => setRoleDefault(),
    stopped: () => { lwAutoBalance(); renderCtControls(); },   // デッキをやめた：割合とCTも、デッキのおすすめから戻す
    roleName: id => (LW_DECK_META[lwDeckId(id)] || [id])[0], roleIcon: id => (LW_DECK_META[lwDeckId(id)] || [0, '❔'])[1], roleTeam: id => (LW_DECK_META[id] || [0, 0, 'village'])[2],
  });
}
/* 📋 いまの設定カード（setupUI.js）：ホストの設定を、ホスト以外の人にも出す */
function lwSetupState() {
  const n = G._lwN || G.players.length, survive = G.elimination === 'survive', sec = s => s ? s + '秒' : '無制限', tc = G.lwTimeConfig;
  const lb = G.isHost ? lwLobbyInfo() : G.lobbyInfo;
  const pool = (lb && lb.rolePool) || {}, ct = (lb && lb.ct) || {};
  const descOf = id => {
    if (lwCrId(id)) return LwCreator.desc(id);
    const el = $('rc-' + id), d = el && el.closest('.rs-role-card').querySelector('.rs-role-desc');
    let t = d ? d.textContent.trim() : '';
    if (id === 'werewolf' && survive) t = t.replace(/\d+%/, ((lb && lb.stealPct) || 10) + '%');
    const hasCt = LW_CT_ROLES.includes(id) && ct[id] !== undefined && !(id === 'doctor' && !survive);
    return t + (hasCt ? `（CT：${ct[id] || 'なし'}）` : '');
  };
  const order = Object.keys(LW_DECK_META);
  const secret = !G.isHost && !!lb && !!lb.masked, im = LW_INFO_RULE[G.infoMode] ? G.infoMode : 'full';   // 役職の構成は届いていない
  const chips = secret ? [['village', '🏘️ 村人陣営', ''], ['wolf', '🐺 人狼陣営', 'w'], ['other', '✨ 第三陣営', 't']].filter(f => (lb.factions || {})[f[0]]).map(f => ({ t: `${f[1]} ${lb.factions[f[0]]}人`, cls: f[2] })) : order.filter(id => pool[id] > 0).map(id => ({
    t: `${LW_DECK_META[id][1]} ${LW_DECK_META[id][0]}${pool[id] > 1 ? '×' + pool[id] : ''}`, cls: { wolf: 'w', other: 't' }[LW_DECK_META[id][2]] || '', d: descOf(id) }));
  const rules = [survive ? { t: '🟡 脱落なし', d: '誰も脱落しません。投票では罰則（前科が増えるほど重くなる）。規定ラウンドが終わったら資産の平均で勝負' }
    : { t: '🔴 脱落あり', d: '処刑・襲撃で脱落。人数で決着がつきます（ラウンド制限なし）' }];
  if (survive) rules.push({ t: `🔁 ${G.lwMaxRounds}ラウンド`, d: 'このラウンド数が終わったら、ゲーム終了です' }, { t: `🐺 奪う割合 ${(lb && lb.stealPct) || 10}%`, d: '人狼の暗殺で奪う資産の割合です' });
  if (window.RoleWish) rules.push({ t: RoleWish.LABEL[lwDealNow()], d: RoleWish.HINT[lwDealNow()] });
  rules.push(LW_INFO_RULE[im]);
  rules.push(G.voteMode === 'count' ? { t: '🔢 票数のみ', d: '誰が誰に入れたかは公開されません' } : { t: '📝 記名投票', d: '誰が誰に投票したかが、全員に公開されます' });
  rules.push(G.teamChat === 'always' ? { t: '🤫 仲間のチャット：いつでも', d: '能力・会議・投票の間も、人狼陣営だけでこっそり話せます' } : { t: '🌙 仲間のチャット：人狼行動フェーズだけ', d: '人狼陣営が仲間だけで話せるのは、人狼行動フェーズの間だけです' });
  rules.push({ off: { t: '🤐 CPUのおしゃべり：なし', d: 'CPUは、占い師・神父・探偵などの結果だけを話します' }, many: { t: '🗣️ CPUのおしゃべり：多め', d: 'CPUがたくさん話します' } }[G.cpuTalk] || { t: '💬 CPUのおしゃべり：ふつう', d: '会議でCPUが意見を言い、話しかけると返事をします' });
  rules.push(G.ending !== false ? { t: '🎬 OP・ED あり', d: 'オープニングはルームの最初のゲームだけ、エンディングは毎回流れます' } : { t: '⏭ OP・ED なし', d: 'オープニングもエンディングも流しません' });
  rules.push({ t: `⏱ 能力 ${sec(tc.ability)}・会議 ${sec(tc.council)}・投票 ${sec(tc.vote)}・人狼 ${sec(tc.wolf)}`, d: 'それぞれのフェーズの制限時間です' });
  return { title: secret ? (im === 'faction' ? `🏳️ 陣営だけ公開（${n}人）` : `🙈 役職は秘密（${n}人）`) : `${(lb && lb.label) || 'デフォルト'}（${n}人）`, chips, rules };
}
/** ホストの役職・CT・奪う割合・デッキ名（開始するまではホストの画面にしかないので、変わるたびにサーバーへ送って全員に見せる） */
function lwLobbyInfo() {
  const p = {}; Object.entries(G.rolePool).forEach(([k, v]) => { if (v > 0) p[k] = v; });
  return { rolePool: p, label: (window.Decks && Decks.label('lw')) || (G.rolesCustom ? '✏️ カスタム' : ''), ct: G.ctByMode[G.elimination === 'survive' ? 'survive' : 'elim'], stealPct: G.stealPct };
}
function lwSetupMount(room) {
  if (!window.SetupUI) return;
  if (room && !G.isHost) { G.lobbyInfo = room.lobbyInfo || null; if (G.lobbyInfo) G.lobbyInfo.rolePool = LwCreator.view(G.lobbyInfo.rolePool); }
  setDealMode((room && room.dealMode) || G.dealMode, true);
  setInfoMode((room && room.infoMode) || G.infoMode, true);
  if (G.isHost && !G._decksOn) { G._decksOn = true; lwDecksMount(); }
  SetupUI.mount('lw', { card: () => $('lw-setup-card'), state: lwSetupState, send() {
    if (!G.isHost || !G.roomId || G._lbWait || $('s-room').style.display === 'none') return;
    const info = lwLobbyInfo(), key = G.roomId + JSON.stringify(info);
    if (key !== G._sentLobby) { G._sentLobby = key; socket.emit('lw:setLobbyInfo', { roomId: G.roomId, info }); }
  } });
}
function toggleRoleSettings() {
  const body  = $('rs-accord-body');
  const arrow = $('rs-accord-arrow');
  const open  = body.style.display === 'none';
  if (open) {
    const cards = [...document.querySelectorAll('.rs-role-card[data-unlock]:not([data-future])')];
    const idOf = c => (c.querySelector('[id^="rc-"]') || {}).id.replace('rc-', '');
    const n = G.hostAch || 0;
    G._newRoles = lwNewRolesOnOpenLW(cards.filter(c => n >= +c.dataset.unlock).map(idOf), cards.filter(c => n < +c.dataset.unlock).map(idOf));
    lwRenderLocks();
  }
  body.style.display  = open ? '' : 'none';
  arrow.textContent   = open ? '▲' : '▼';
}

/* CPU追加：強さを選んでから追加する（かんたん／ふつう／つよい） */
const LW_CPU_LEVELS = {
  easy:   { label: 'かんたん', icon: '🌱', desc: 'あまり考えずに行動します。投票はみんなに合わせるかランダム。初めての人向け' },
  normal: { label: 'ふつう',   icon: '🤖', desc: '占いなどの結果を発表して推理します。ときどき見落としもあります' },
  hard:   { label: 'つよい',   icon: '🧠', desc: '発表・双眼鏡・罰則の結果まで全部使って推理します。人狼ならなりすましや揺さぶりも' },
  oni:    { label: '鬼',       icon: '👹', desc: '人狼の組み合わせを全部考えて、だれの嘘かを見抜きます。人狼なら、計画的にだまし、お金の使い方もかしこい。覚悟してください', need: 100 },
  ...(window.EnmaUI ? { enma: EnmaUI.LEVEL } : {}),
};
const lwCpuOpen = v => !v.need || (G.hostAch || 0) >= v.need;   // 👹 実績100個のホストだけ
function addCpu() {
  let ov = document.getElementById('lw-cpu-level');
  const oni = lwCpuOpen(LW_CPU_LEVELS.oni); if (ov && ov._oni !== oni) { ov.remove(); ov = null; }   // 実績が100個になったら作り直す
  if (!ov) {
    ov = document.createElement('div'); ov._oni = oni;
    ov.id = 'lw-cpu-level';
    ov.innerHTML = `<div class="cl-card">
      <div class="cl-title">🤖 CPUの強さを選んでください</div>
      ${Object.entries(LW_CPU_LEVELS).filter(x => !x[1].hide).map(([k, v]) => !lwCpuOpen(v) ? `<button class="cl-btn cl-lock" disabled><span class="cl-ic">🔒</span><span class="cl-txt"><b>？？？</b><small>実績100個で解放</small></span></button>` : `<button class="cl-btn cl-${k}" onclick="lwAddCpuWithLevel('${k}')">
        <span class="cl-ic">${v.icon}</span><span class="cl-txt"><b>${v.label}</b><small>${v.desc}</small></span></button>`).join('')}
      <button class="cl-cancel" onclick="lwCloseCpuLevel()">キャンセル</button>
    </div>`;
    if (window.EnmaUI) EnmaUI.mount(ov, lwAddCpuWithLevel);
    ov.addEventListener('click', e => { if (e.target === ov) lwCloseCpuLevel(); });
    document.body.appendChild(ov);
  }
  ov.classList.add('on');
}
socket.on('cpuNote', d => { if (d && window.LwDialog) LwDialog.toast(d.text, 2800); });
function lwCloseCpuLevel() { const ov = document.getElementById('lw-cpu-level'); if (ov) ov.classList.remove('on'); }
function lwAddCpuWithLevel(level) {
  lwCloseCpuLevel();
  socket.emit('lw:addCpu', { roomId: G.roomId, level });
}
function removeCpu() {
  socket.emit('lw:removeCpu', { roomId: G.roomId });
}

function startGame() {
  if (G.players.length < 3) {
    showErr('3人以上必要です（CPUを追加するか、プレイヤーの参加を待ってください）');
    return;
  }
  lwSendStart();
}
function lwSendStart(crOk) {
  socket.emit('lw:startGame', { crOk, roomId: G.roomId, rolePool: G.rolePool, elimination: G.elimination, timeConfig: G.lwTimeConfig, maxRounds: G.lwMaxRounds, voteMode: G.voteMode,
    ctSettings: G.ctByMode[G.elimination === 'survive' ? 'survive' : 'elim'], stealPct: G.stealPct });
}

/* ===== 画面切替 ===== */
function showScreen(id) {
  ['s-lobby','s-room','s-game'].forEach(s => $(s).style.display = s === id ? '' : 'none');
  setTimeout(() => { try { lwUpdateMenu(); } catch (e) { /* 無視 */ } }, 0);
  if (id === 's-game') lwScene('day'); else if (window.LwAudio) LwAudio.scene('lobby');
}

/* ゲーム中のBGM切替。役職確認・ルール確認が終わって「ゲームスタート」を押すまでは無音にする */
let lwHoldBgm = false;
let lwBgmTag = null;   // 今どのフェーズのBGMか（フェーズが変わったら曲を最初から流し直す）
function lwScene(name, tag) {
  if (!window.LwAudio) return;
  if (lwHoldBgm) { LwAudio.scene(null); return; }
  const restart = !!tag && tag !== lwBgmTag;
  if (tag) lwBgmTag = tag;
  LwAudio.scene(name, restart);
}

/* ルール設定画面（s-room）から、ルーム作成／参加画面（s-lobby）へ戻る。
   サーバー側のルーム参加状態もきれいにリセットするためページを再読み込みする。 */
function backToRoomSetup() {
  lwClearSession();
  location.reload();
}

/* ===== ルームプレイヤーリスト描画 ===== */
function renderRoomPlayers(players, room) {
  if (room) G.lwUnl = { unlimited: !!room.unlimited, maxPlayers: room.maxPlayers || 8 };
  lwUnlBadge(players);
  // 人数が変わったら、手動調整前ならデフォルト構成を人数に合わせて入れ直す（ホストのみ）
  G._lwN = players.length;
  const mine = players.find(p => p.id === G.myId); if (mine) G.myName = mine.name;   // サーバーで整えた名前に合わせる
  // 🃏 デッキのまま（手で変えていない）なら、デッキの方で新しい人数に合わせて入れ直す
  const byDeck = G.isHost && window.Decks && Decks.playersChanged('lw');
  if (G.isHost && !G.rolesCustom && !byDeck) { G.rolePool = defaultRolePool(players.length); renderRoleCounters(); }
  $('room-players').classList.toggle('many', players.length > 8);
  $('room-players').innerHTML = players.map(p => `
    <div class="rs-player-row">
      ${!p.cpu && p.avatar ? `<div class="rs-player-avatar lw-has-av">${lwAv(p, 32, p.name.slice(0,1).toUpperCase())}</div>` : `<div class="rs-player-avatar" style="background:${p.color}">
        ${p.name.slice(0,1).toUpperCase()}
      </div>`}
      <span class="rs-player-name">${p.cpu ? '🤖 ' : ''}${p.name}</span>
      ${p.id === G.roomHostId ? HostTools.badge : ''}
      ${p.cpu ? HostTools.cpuBadge(LW_CPU_LEVELS[p.cpuLevel] || LW_CPU_LEVELS.normal, p.cpuLevel || 'normal') : ''}
      ${HostTools.btns('lw', p)}
    </div>`).join('');

  // ホストのみ：3人未満はボタンを無効化 & ラベルで人数不足を表示
  if (G.isHost) {
    const btn = $('btn-start');
    const enough = players.length >= 3;
    btn.disabled = !enough;
    btn.textContent = enough
      ? '▶ ゲーム開始'
      : `▶ ゲーム開始（あと${3 - players.length}人必要）`;
    btn.style.opacity = enough ? '' : '0.45';
    btn.style.cursor  = enough ? '' : 'not-allowed';
  }

  renderRoleCounters();
  lwSetupMount(room);
}

/* ===== ボード描画 ===== */
/** コマが何人も重なった時に、のばす向き（輪の内側＝隣のマスがない方）。下のマスは上へ、左は右へ、上は下へ、右は左へ */
function lwInward(idx) { return idx >= 5 && idx <= 10 ? 'right' : idx >= 11 && idx <= 19 ? 'down' : idx >= 20 && idx <= 25 ? 'left' : 'up'; }
function buildBoard() {
  const board = $('lw-board');
  board.innerHTML = '';

  SQUARES.forEach(sq => {
    const cell = document.createElement('div');
    cell.id        = `sq-${sq.idx}`;
    cell.className = `sq sq-${sq.type}`;
    cell.style.left = `${sq.x}%`;
    cell.style.top  = `${sq.y}%`;
    cell.innerHTML = `
      <span class="sq-icon">${sq.icon}</span>
      <span class="sq-num">${sq.idx}</span>
      <div class="sq-tooltip">
        <div class="sq-label">${sq.label}</div>
        ${sq.sub ? `<div class="sq-sub">${sq.sub}</div>` : ''}
      </div>
      <div class="sq-pieces in-${lwInward(sq.idx)}" id="pieces-${sq.idx}"></div>`;
    board.appendChild(cell);
  });
}

/* ===== コマ配置 ===== */
function renderPieces(players) {
  // 全コマをクリア
  SQUARES.forEach(sq => {
    const el = $(`pieces-${sq.idx}`);
    if (el) el.innerHTML = '';
  });

  players.forEach(p => {
    if (!p.alive && G.elimination === 'elim') return; // 脱落者のコマは表示しない
    const container = $(`pieces-${p.position}`);
    if (!container) return;
    const piece = document.createElement('div');
    piece.className = 'piece' + (p.id === G.players[G.currentTurn]?.id ? ' current-turn' : '');
    piece.id        = `piece-${p.id}`;
    piece.title     = p.name;
    lwPieceFace(piece, p);
    container.appendChild(piece);
  });
  SQUARES.forEach(sq => lwStackPieces($(`pieces-${sq.idx}`)));
}

/** 手番が変わった時に、光るコマを今の番の人に移す（全部は並べ直さない） */
function lwMarkTurn() {
  const cur = G.players[G.currentTurn], pc = cur && document.getElementById(`piece-${cur.id}`), boxes = new Set();
  document.querySelectorAll('.piece.current-turn').forEach(e => { if (e !== pc) { e.classList.remove('current-turn'); boxes.add(e.parentElement); } });
  if (pc) { pc.classList.add('current-turn'); boxes.add(pc.parentElement); }
  boxes.forEach(lwStackPieces);
}

/** ♾️ 同じマスに9人以上いる時：コマを重ねて「×人数」を出す（START だけは重ねない）。番の人と移動中の人は、マスから飛び出して大きく見せる */
const LW_STACK_FROM = 9;
function lwStackPieces(box) {
  if (!box) return;
  lwStackBox(box);
  if (window.LwBoardFx) LwBoardFx.mark(box);   // 今の番の人の、足元の光と名前の札
}
function lwStackBox(box) {
  const old = box.querySelector('.stk-n'); if (old) old.remove();
  const all = [...box.querySelectorAll('.piece')], many = all.length >= LW_STACK_FROM;
  const start = box.id === 'pieces-0', on = many && !start;   // START は最初に全員がいるので、重ねずに小さく並べる
  box.classList.toggle('stk', on);
  box.classList.toggle('spread', many && start);
  all.forEach(e => { e.classList.remove('stk-pop', 'stk-a', 'stk-b', 'stk-c', 'stk-hid'); e.removeAttribute('data-who'); });
  if (!many) return;
  const pop = all.filter(e => e.classList.contains('current-turn') || e.classList.contains('moving'));
  pop.forEach(e => { e.classList.add('stk-pop'); if (e.classList.contains('current-turn')) e.dataset.who = `${box.classList.contains('in-down') ? '▲' : '▼'} ${e.title} の番`; });
  if (start) return;
  const rest = all.filter(e => !pop.includes(e)).sort((a, b) => b.classList.contains('av') - a.classList.contains('av'));   // アバターの人を表に
  rest.forEach((e, i) => e.classList.add(['stk-a', 'stk-b', 'stk-c'][i] || 'stk-hid'));
  const n = document.createElement('div'); n.className = 'stk-n'; n.textContent = `×${rest.length}`;
  box.appendChild(n);
}

/* ===== コマ移動アニメーション（stepMs：1マスの時間。早送りの時は短い） ===== */
async function animateMove(playerId, oldPos, newPos, stepMs = 220) {
  if (document.hidden) return;   // 見ていないウィンドウでは1マスずつの移動を省く（最後にまとめて配置し直す）
  // 1マスずつ順番に移動するアニメーション
  const steps = ((newPos - oldPos + 30) % 30), gen = G.gameGen;
  const fx = window.LwBoardFx, hop = !!fx && stepMs > 100 && fx.can();   // 跳ねて進む（早送りの時は今までどおり）
  for (let i = 1; i <= steps; i++) {
    const pos = (oldPos + i) % 30;
    // 旧マスから削除
    const prevPos = (oldPos + i - 1) % 30;
    const prevContainer = $(`pieces-${prevPos}`), last = i === steps, ms = hop && last ? stepMs + 70 : stepMs;
    const from = hop ? fx.spot(prevContainer) : null;
    if (prevContainer) {
      const oldPiece = prevContainer.querySelector(`#piece-${playerId}`);
      if (oldPiece) { oldPiece.remove(); lwStackPieces(prevContainer); }
    }
    if (G.gameGen !== gen) return;   // 途中でルームに戻った
    if (window.LwAudio && (stepMs > 100 || i === steps)) LwAudio.sfx(hop ? 'hop' : 'step');   // 早送りの時は、止まった時だけ鳴らす
    // 新マスに追加
    const container = $(`pieces-${pos}`);
    if (container) {
      const piece = document.createElement('div');
      piece.className  = 'piece moving' + (playerId === G.players[G.currentTurn]?.id ? ' current-turn' : '');
      piece.id         = `piece-${playerId}`;
      const p = G.players.find(q => q.id === playerId);
      if (p) { piece.title = p.name; lwPieceFace(piece, p); }
      container.appendChild(piece);
      lwStackPieces(container);
      if (hop) fx.hop(container, from, ms, last);
    }
    await sleep(ms);
    if (hop && container && G.gameGen === gen) {
      fx.land(container, last);
      if (last) { if (window.LwAudio) LwAudio.sfx('land'); await sleep(240); }
    }
  }
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

/* 🧑 アバター（マイページで選んだもの。なし・CPU はこれまでどおり） */
function lwAv(p, px, fb) { return (p && p.avatar && window.MyPage && MyPage.avatarImg) ? MyPage.avatarImg(p.avatar, px, { fallback: fb }) : fb; }
/** コマの見た目：アバターがあればアバター（足もとにプレイヤーの色）、なければ色の丸に名前の1文字目（CPUは🤖） */
function lwPieceFace(piece, p) {
  if (!p.cpu && p.avatar && window.MyPage && MyPage.avatarImg) {
    piece.classList.add('av'); piece.style.setProperty('--pc', p.color); piece.style.background = 'transparent';
    piece.innerHTML = MyPage.avatarImg(p.avatar, 32, { fallback: '' });
    if (!piece.firstChild) { piece.classList.remove('av'); piece.style.background = p.color; piece.textContent = p.name.charAt(0); }
  } else { piece.style.background = p.color; piece.textContent = p.cpu ? '🤖' : p.name.charAt(0); }
}

/* ===== ゲーム画面レンダリング ===== */
const phaseLabels = {
  roleReveal : '🎭 役職確認中',
  rolling    : '🎲 移動フェーズ',
  moving     : '🏃 移動中…',
  event      : '📋 イベント処理中',
  shop       : '🛒 ショップフェーズ',
  ability    : '🧠 能力使用フェーズ',
  council    : '🐺 会議フェーズ',
  voting     : '🗳 投票フェーズ',
  wolfAction : '🐺 人狼行動フェーズ',
  gameover   : '🏆 ゲーム終了',
  resultAck  : '📋 結果確認中',
};

/* 能力の種類ごとの表示設定（人狼ONLINEの夜フェーズ表示に準拠） */
/* 脱落設定ごとのルール説明文（ロビーで確定した設定に応じて出し分け） */
const LW_RULES_TEXT = {
  elim: '処刑されるか、人狼陣営に襲撃されると脱落します。\n人狼陣営が全滅すれば村人陣営の勝利、人狼陣営が村人陣営以上の人数になれば人狼陣営の勝利です。ラウンド数の制限はなく、決着がつくまで続きます。',
  survive: '誰も脱落しません。投票で最多票の人は「罰則」を受け、前科が増えるほど重くなります。\n規定ラウンド終了時に、陣営メンバーの平均資産が多い方が勝利します。',
};

function lwElimLabel()   { return G.elimination === 'survive' ? '🟡 脱落なし' : '🔴 脱落あり'; }

/* ヘッダー右上のルールバッジ（常時表示・ホバーでルール説明） */
function renderLwRulesBadges() {
  const elimChip = $('gh-elim-chip');
  if (!elimChip) return;
  elimChip.textContent = lwElimLabel();
  elimChip.title       = LW_RULES_TEXT[G.elimination] || '';
}

const LW_ABILITY_UI = {
  divine: {
    icon: '🔮', question: '誰を占いますか？',
    actIcon: '🔮', actVerb: 'を占いました',
    btnLabel: '🔮 占う', doneLabel: '選択中',
    memo: '占い結果メモ',
  },
  inspectAsset: {
    icon: '🕵️', question: '誰を調べますか？',
    actIcon: '🕵️', actVerb: 'を調べました',
    btnLabel: '🕵️ 調べる', doneLabel: '選択中',
    memo: '調査結果メモ',
  },
  attack: {
    icon: '🐺', question: '誰を襲撃しますか？（人狼陣営の投票で決定）',
    actIcon: '🐺', actVerb: 'に襲撃票を入れました',
    btnLabel: '🐺 襲撃', doneLabel: '襲撃対象',
  },
  guardAttack: {
    icon: '💂', question: '誰を護衛しますか？（前回と同じ人は不可）',
    actIcon: '💂', actVerb: 'を護衛しています',
    btnLabel: '💂 護衛', doneLabel: '護衛中',
  },
  inspectItems: {
    icon: '🧳', question: '誰の持ち物を調べますか？',
    actIcon: '🧳', actVerb: 'の持ち物を調べました',
    btnLabel: '🧳 調べる', doneLabel: '選択中',
    memo: '持ち物調査メモ',
  },
  steal: {
    icon: '🐺', question: '誰を狙いますか？',
    actIcon: '🎯', actVerb: 'を狙っています',
    btnLabel: '🐺 狙う', doneLabel: '狙中',
  },
  guardExecution: {
    icon: '⚖️', question: '誰を弁護しますか？',
    actIcon: '⚖️', actVerb: 'を弁護しています',
    btnLabel: '⚖️ 弁護', doneLabel: '弁護中',
  },
  guardAssassination: {
    icon: '💂', question: '誰を護衛しますか？',
    actIcon: '💂', actVerb: 'を護衛しています',
    btnLabel: '💂 護衛', doneLabel: '護衛中',
  },
  gamble: {
    icon: '🎰', question: '誰に勝負を仕掛けますか？',
    actIcon: '🎰', actVerb: 'に勝負を仕掛けました',
    btnLabel: '🎰 賭ける', doneLabel: '賭け中',
  },
  sight: {
    icon: '👁️', question: '誰の姿を見通しますか？',
    actIcon: '👁️', actVerb: 'を見通しました',
    btnLabel: '👁️ 千里眼', doneLabel: '選択中',
    memo: '千里眼メモ',
  },
  disguise: {
    icon: '🎭', question: '',
    btnLabel: '🎭 偽装', doneLabel: '発動',
  },
  revive: {
    icon: '🏥', question: '誰を復活させますか？（ゲーム中に1回だけ）',
    actIcon: '🏥', actVerb: 'を復活させました',
    btnLabel: '🏥 蘇生', doneLabel: '選択中',
  },
  treat: {
    icon: '🏥', question: '誰を治療しますか？（失ったお金の半分を戻す）',
    actIcon: '🏥', actVerb: 'を治療しました',
    btnLabel: '🏥 治療', doneLabel: '選択中',
  },
  stakeout: {
    icon: '🚓', question: '誰を張り込みしますか？（結果は夜明けにわかります）',
    actIcon: '🚓', actVerb: 'を張り込みしています',
    btnLabel: '🚓 張り込み', doneLabel: '張り込み中',
    memo: '張り込みメモ',
  },
  parasite: {
    icon: '🐀', question: '誰に取りつきますか？（2ラウンドの間、収入の10%をもらう）',
    actIcon: '🐀', actVerb: 'に取りつきました',
    btnLabel: '🐀 寄生', doneLabel: '選択中',
  },
};

function renderGameHeader() {
  lwUpdateShopGlow();
  $('g-round').textContent     = G.round;
  $('g-my-asset').textContent  = fmt(typeof G.myAsset === 'number' ? G.myAsset : 1000000);
  const cur = G.players[G.currentTurn];
  if (cur) $('g-turn-name').textContent = cur.name;
  $('g-phase').textContent = phaseLabels[G.phase] || '⏳ まもなく次のフェーズ';
}

/* 仲間の人狼かどうか（G.allies は人狼本人にしか届かないため、村人陣営では常に false） */
function isWolfAlly(playerId) {
  return !!(G.allies && G.allies.members && G.allies.members.some(m => m.id === playerId));
}

/* 占い師・神父の結果を、プレイヤー欄に印で残す（本人の画面だけ） */
function lwResultMark(p) {
  if (LwCreator.on()) return LwCreator.mark(p);   // 👑 千里眼
  if (G.myRole === 'seer' && G.seerMarks && typeof G.seerMarks[p.id] === 'boolean') {
    const w = G.seerMarks[p.id];
    return ` <span class="lw-res-mark ${w ? 'wolf' : 'white'}" title="占い結果">🔮${w ? '人狼' : '人狼ではない'}</span>`;
  }
  if (G.myRole === 'priest' && G.priestMarks && G.priestMarks[p.id]) {
    const w = G.priestMarks[p.id].isWolf;
    return ` <span class="lw-res-mark ${w ? 'wolf' : 'white'}" title="懺悔の結果">⛪${w ? '人狼だった' : '人狼ではなかった'}</span>`;
  }
  return '';
}
function lwHasMark(p) { return !!lwResultMark(p); }
/** 占い・探偵の結果1件を、結果メモの1行にする（届いた時も、復帰した時も同じ書き方にする） */
function lwMemoText(result) {
  const r = result.round ? `R${result.round} ` : '';   // 何ラウンド目の結果か
  if (typeof result.isWolf === 'boolean') return `${r}${result.targetName}：${result.isWolf ? '🐺 人狼' : '🕊️ 人狼ではない'}`;
  if (Array.isArray(result.revealItems)) return `${r}${result.targetName}：${result.revealItems.map(i => `${i.icon}${i.name}`).join('、') || '何も持っていない'}`;
  if (typeof result.revealAsset === 'number') return `${r}${result.targetName}：${fmt(result.revealAsset)}円`;
  if (result.stakeoutResult) return `${r}${result.targetName}：${result.caught ? '🚨 ' + lwStakeoutWhat(result) : '怪しい動きなし（休みの夜かも）'}`;
  return null;
}
/** 🔭 双眼鏡で見た役職（役職に関係なく、使った人の結果メモに残る） */
function lwBinoMemoText(r) { return `${r.round ? `R${r.round} ` : ''}🔭 ${r.targetName}：${r.revealRoleIcon} ${r.revealRole}`; }
function lwPriestMemoText(r) { return `${r.round ? `R${r.round} ` : ''}${r.targetName}：${r.isWolf ? '🐺 人狼だった' : '🕊️ 人狼ではなかった'}`; }

/* ===== 脱落なし：罰則（前科）まわりの小道具 ===== */
function lwMe() { return (G.players || []).find(p => p.id === G.myId); }
function lwAmIJailed() { const m = lwMe(); return G.elimination === 'survive' && !!(m && m.jailed); }
/** 脱落なしでは「処刑」を「罰則」と呼ぶ */
function lwExecWord() { return G.elimination === 'survive' ? '罰則' : '処刑'; }
function lwModeText(s) { return G.elimination === 'survive' && typeof s === 'string' ? s.replace(/処刑/g, '罰則') : s; }
/** プレイヤー欄の印：前科の回数・収監中・減給中（全員に見える） */
function lwPenaltyBadges(p) {
  if (G.elimination !== 'survive' || !p) return '';
  let h = '';
  if (p.convictions) h += ` <span class="lw-conv" title="罰則を受けた回数">前科${p.convictions}</span>`;
  if (p.jailed) h += ' <span class="lw-conv jail" title="今夜と次のラウンドは、サイコロ・能力・アイテム・ショップが使えない">🚔収監中</span>';
  if (p.paycut) h += ' <span class="lw-conv cut" title="仕事マスの収入が半分・ハプニングマスで減る額が2倍">📉減給中</span>';
  return h;
}

function renderPlayerList() {
  $('g-player-list').classList.toggle('many', G.players.length > 8);   // ♾️ 大人数：一覧だけスクロールさせて、サイコロ・イベント・ログを押し出さない
  $('g-player-list').innerHTML = G.players.map((p, i) => {
    const isCur     = i === G.currentTurn;
    const isMe      = p.id === G.myId;
    const myAsset   = typeof G.myAsset === 'number' ? G.myAsset : 1000000;
    const isBankrupt = G.elimination === 'survive' && isMe && myAsset === 0;
    const isDead     = !p.alive;
    return `<div class="gp-row${isCur ? ' current' : ''}${isDead ? ' dead' : ''}${isBankrupt ? ' bankrupt' : ''}${isDead && lwHasMark(p) ? ' res' : ''}">
      ${!p.cpu && p.avatar ? `<span class="gp-av" style="--pc:${p.color}">${lwAv(p, 32, '')}</span>` : `<div class="gp-color" style="background:${p.color}"></div>`}
      <span class="gp-name${lwPenaltyBadges(p) ? ' wrap' : ''}">${p.quit ? '<span class="gp-offline" title="ゲームを抜けた">🚪</span>' : p.offline ? '<span class="gp-offline" title="切断中">📴</span>' : ''}${p.name}${isWolfAlly(p.id) ? ' <span class="gp-wolf-icon" title="仲間の人狼">🐺</span>' : ''}${isMe ? ' <span style="color:#6655aa;font-size:10px">(自分)</span>' : ''}${lwResultMark(p)}${lwPenaltyBadges(p)}</span>
      <span class="gp-pos">${lwPosLabel(p.position)}</span>
      ${isMe && isBankrupt ? `<span class="gp-asset bankrupt-text">💸 破産</span>` : ''}
    </div>`;
  }).join('');
  { const L = $('g-player-list'), cur = L.classList.contains('many') && L.querySelector('.gp-row.current'); if (cur) L.scrollTop = Math.max(0, cur.offsetTop - L.offsetTop - (L.clientHeight - cur.offsetHeight) / 2); }   // 手番の人が見えるように
}

function renderAction() {
  const panel  = $('g-action');
  const cur    = G.players[G.currentTurn];
  const isMyTurn = cur && cur.id === G.myId;

  if (G.phase === 'jailSkip' && cur) {
    panel.innerHTML = `<div class="action-idle lw-jail-skip">
      <div style="font-size:34px;margin-bottom:6px">🚔</div>
      <div><span style="color:${cur.color};font-weight:700">${cur.name}</span> は収監中のため</div>
      <div style="font-weight:700;color:#ffb36a;margin-top:2px">一回休みです</div>
    </div>`;
    return;
  }
  if (!isMyTurn || !cur?.alive) {
    panel.innerHTML = `<div class="action-idle">
      ${cur ? `<div style="margin-bottom:8px"><span style="color:${cur.color};font-weight:700">${cur.name}</span> の手番です</div>` : ''}
      ⏳ 他のプレイヤーの手番です…
    </div>`;
    return;
  }

  if (G.phase === 'event') {
    // イベントカードはsquareEventハンドラで表示済み。何もしない
    return;
  }

  if (G.phase === 'rolling') {
    panel.innerHTML = `
      <div class="dice-area">
        <div class="dice-hint">クリック または Enterキーでサイコロを振る</div>
        <div class="dice" id="dice-el" onclick="rollDice()">🎲</div>
      </div>
      <button class="lw-action-btn primary" onclick="rollDice()">🎲 サイコロを振る！</button>`;
  } else if (G.phase === 'moving') {
    panel.innerHTML = `<div class="moving-indicator">🏃 移動中…</div>`;
  } else if (G.phase === 'waiting') {
    panel.innerHTML = `<div class="action-idle">⏳ 結果を確認中…</div>`;
  }
}

/* ===== ログ追加 ===== */
/* ログに1行足す。読み返すためにスクロールしている最中は、勝手に最下部へ戻さない（最下部付近にいる時だけ追従） */
['lwp-chat-messages', 'lwp-log'].forEach(id => StickScroll.watch($(id)));   // 📜 高さが変わっても最新の行についていく
function lwAppendLog(box, el) {
  if (!box) return;
  const atBottom = StickScroll.atBottom(box);
  box.appendChild(el);
  if (atBottom) box.scrollTop = box.scrollHeight;
}
function addLog(text, cls = 'log-sys') {
  const el  = document.createElement('div');
  el.className    = `log-entry ${cls}`;
  el.textContent  = text;
  lwAppendLog($('g-log'), el);

  if ($('lwp-log')) {
    const el2 = document.createElement('div');
    el2.className   = 'le';
    el2.textContent = text;
    lwAppendLog($('lwp-log'), el2);
  }
}
function addLogSep(text) {
  const el  = document.createElement('div');
  el.className   = 'log-entry log-sep';
  el.textContent = `── ${text} ──`;
  lwAppendLog($('g-log'), el);

  if ($('lwp-log')) {
    const el2 = document.createElement('div');
    el2.className   = 'le';
    el2.textContent = `── ${text} ──`;
    lwAppendLog($('lwp-log'), el2);
  }
}

/* ===== フェーズ画面のプレイヤーリスト ===== */
function renderPhasePlayerList() {
  updatePhaseChatAccess();
  const el = $('lwp-player-list');
  if (!el) return;
  const voting    = G.phase === 'voting' && amIActive();
  const guarding  = G.phase === 'voting' && amIActive() && G.voteGuardInfo && G.voteGuardInfo.ability;
  const fxClosed  = lwMyFxAbilityClosed(); // 残り5秒：演出が出る能力は受付終了
  const acting    = G.phase === 'ability' && G.abilityInfo && G.abilityInfo.ability && !G.myAbilityLocked && !fxClosed;
  const wolfActing = G.phase === 'wolfAction' && G.wolfAbilityInfo && G.wolfAbilityInfo.ability && !G.myWolfAbilityLocked && !fxClosed;
  const aCfg   = acting ? (LW_ABILITY_UI[G.abilityInfo.ability.id] || {}) : null;
  const wCfg   = wolfActing ? (LW_ABILITY_UI[G.wolfAbilityInfo.ability.id] || {}) : null;
  // 襲撃先の印（人狼陣営の画面にだけ）：狙われている人のカードを赤く光らせ、新しく狙われた瞬間は爪で切り裂く
  const markOn = G.phase === 'wolfAction' && G.myRoleTeam === 'wolf' && amIActive();
  const prevMarked = G._wolfMarked || new Set(), nowMarked = new Set();
  const tally = G.wolfTally || {};

  el.classList.toggle('many', G.players.length > 8);   // ♾️ 大人数：2列にする
  el.innerHTML = G.players.map(p => {
    const isMe = p.id === G.myId;
    let actionBtn = '';

    if (voting && !isMe && p.alive && !p.quit) {   // 抜けた人には投票・護衛できない
      const selected = G.myVoted && G.myVoteTargetId === p.id;
      actionBtn += `<button class="lwp-vote-btn${selected ? ' voted' : ''}" onclick="castVote('${p.id}')">${selected ? '✅ 投票済' : '🗳️ 投票'}</button>`;
    }
    if (guarding && !isMe && p.alive && !p.quit) {
      const selected = G.myVoteGuardTargetId === p.id;
      actionBtn += `<button class="lwp-vote-btn guard${selected ? ' voted' : ''}" onclick="useVoteGuard('${p.id}')">${selected ? '✅ 護衛中' : '⚖️ 護衛'}</button>`;
    }
    if (acting) {
      const isValidTarget = !p.quit && G.abilityInfo.targets.some(t => t.id === p.id);
      const rowIsSelfSlot  = G.abilityInfo.selfTargetable && isMe;
      const rowIsOtherSlot = !G.abilityInfo.selfTargetable && !isMe;
      if (isValidTarget && (rowIsSelfSlot || rowIsOtherSlot)) {
        const selected = G.myAbilityTargetId === p.id;
        actionBtn += `<button class="lwp-vote-btn${selected ? ' voted' : ''}" onclick="useAbility('${p.id}')">${selected ? `✅ ${aCfg.doneLabel || '選択中'}` : (aCfg.btnLabel || '🎯 対象')}</button>`;
      }
    }
    if (wolfActing && !isMe) {
      const isValidTarget = !p.quit && G.wolfAbilityInfo.targets.some(t => t.id === p.id);
      if (isValidTarget) {
        const selected = G.myWolfAbilityTargetId === p.id;
        actionBtn += `<button class="lwp-vote-btn${selected ? ' voted' : ''}" onclick="useWolfAbility('${p.id}')">${selected ? `✅ ${wCfg.doneLabel || '選択中'}` : (wCfg.btnLabel || '🎯 対象')}</button>`;
      }
    }

    let mk = '', cnt = '';
    if (markOn && p.alive && !isMe && ((tally[p.id] || 0) > 0 || G.myWolfAbilityTargetId === p.id)) {
      nowMarked.add(p.id);
      mk = ' wolf-marked' + (prevMarked.has(p.id) ? '' : ' wolf-slash');
      // 誰が狙っているか（CPUの人狼も）を名前で出す
      const who = (G.wolfTallyBy || {})[p.id];
      if (tally[p.id]) cnt = `<span class="wolf-count" title="この人を狙っている仲間">🎯${who && who.length ? who.map(escapeHtml).join('・') : tally[p.id]}</span>`;
    }
    return `<div class="lwp-pc${!p.alive ? ' dead' : ''}${isMe ? ' me' : ''}${mk}${!p.alive && lwHasMark(p) ? ' res' : ''}">
      ${!p.cpu && p.avatar ? `<span class="gp-av lwp-av" style="--pc:${p.color}">${lwAv(p, 32, '')}</span>` : `<div class="lwp-pc-dot" style="background:${p.color}"></div>`}
      <div style="flex:1;min-width:0">
        <div class="lwp-pc-name">${p.quit ? '<span class="gp-offline" title="ゲームを抜けた">🚪</span>' : p.offline ? '<span class="gp-offline" title="切断中">📴</span>' : ''}${p.name}${isWolfAlly(p.id) ? ' <span class="gp-wolf-icon" title="仲間の人狼">🐺</span>' : ''}${isMe ? ' (自分)' : ''}${p.cpu ? '<span class="lwp-cpu-t"> 🤖</span>' : ''}${cnt}${lwResultMark(p)}${lwPenaltyBadges(p)}</div>
        <div class="lwp-pc-tag">${p.quit && p.alive ? '抜けた' : p.alive ? lwPosLabel(p.position) : '脱落'}</div>
      </div>
      ${actionBtn}
    </div>`;
  }).join('');
  G._wolfMarked = nowMarked;
}

/* ===== マスイベントカードを表示 ===== */
function showEventCard(playerName, ev, isMe, onReveal) {
  const panel = $('g-action');
  // 社会マス（全員に影響）か、自分自身のイベントの時だけ金額を見せる。
  // それ以外（他人の個人イベント）は、どこに止まって何が起きたかは見せつつ、
  // 金額は伏せて「増えた/減った」の方向だけ見せる。
  const showAmount = isMe || ev.isAll;
  const amtText = !showAmount ? '' : ev.amount === 0 ? '±0円'
    : ev.amount > 0 ? `+${fmt(ev.amount)}円` : `${fmt(ev.amount)}円`;
  const amtColor = ev.amount > 0 ? '#55ee88' : ev.amount < 0 ? '#ff6060' : '#8898cc';

  // 方向表示（他人の個人イベント用）：direction は 'up' / 'down' / 'flat'
  const dirText  = ev.direction === 'up' ? '📈 資産が増加'
    : ev.direction === 'down' ? '📉 資産が減少' : '➖ 変化なし';
  const dirColor = ev.direction === 'up' ? '#55ee88' : ev.direction === 'down' ? '#ff6060' : '#8898cc';

  const bgColor  = {
    work:'#0a1220', social:'#0a1a10', happen:'#18100a',
    fate:'#1a1000', start:'#0d1a0d', goal:'#1a0d1a'
  }[ev.squareType] || '#0a0d1e';

  let html = `
    <div class="event-card" style="background:${bgColor}">
      <div class="event-icon">${ev.icon || '❓'}</div>
      <div class="event-title">${ev.name}</div>
      <div class="event-desc">${ev.isAll ? '👥 全員に影響！' : `${playerName}に発生`}</div>
      ${(isMe && ev.boosted) ? `<div style="text-align:center;font-size:11px;color:#ffcc55;margin-top:2px">📈 積立プランで1.5倍になりました</div>` : ''}
      ${showAmount
        ? `<div style="font-size:20px;font-weight:800;color:${amtColor};text-align:center;margin:8px 0">${amtText}</div>`
        : `<div style="font-size:16px;font-weight:700;color:${dirColor};text-align:center;margin:8px 0">${dirText}</div>`}
      <div class="event-desc">${ev.desc}</div>
    </div>`;

  const after = isMe
    ? `<button class="lw-action-btn primary" id="lw-ack-btn" style="margin-top:10px" onclick="ackEvent()">
      ✅ 確認して次へ <span style="font-size:11px;opacity:.7">（Enter）</span>
    </button>`
    : `<div style="text-align:center;color:#4a5070;font-size:12px;margin-top:8px">
      手番プレイヤーの確認を待っています…
    </div>`;

  // 演出つきのカード（めくれて登場・マスごとの演出・金額のカウントアップ・大当たり／大損）
  if (window.LwEventFx) {
    const o = { who: playerName, isMe, showAmount, amtText, amtColor, dirText, dirColor,
      boosted: isMe && ev.boosted, paycut: isMe && ev.paycut, after, onReveal };
    if (window.LwBoardFx && LwBoardFx.card(panel, ev, o)) return;   // 自分の番：マップの真ん中に大きく出す
    LwEventFx.card(panel, ev, o).catch(e => console.error(e));
    return;
  }
  panel.innerHTML = html + after;
  if (onReveal) onReveal();
}

/* ===== イベント確認ボタン ===== */
function ackEvent() {
  const b = $('lw-ack-btn');
  if (b) { if (b.disabled) return; b.disabled = true; }   // 二度押し（Enter連打）を防ぐ
  if (window.LwBoardFx) LwBoardFx.closeCard();
  socket.emit('lw:eventAck', { roomId: G.roomId });
}

/* ===== STEP4 能力使用フェーズ UI（lwp-action に表示） ===== */
function renderAbilityPanel() {
  lwRenderAbilityPanelInner();
}

/* 買えるアイテムがある時だけ、右上の「闇市場」「アイテム」ボタンを光らせる */
function lwUpdateShopGlow() {
  const btns = document.querySelectorAll('.gh-shop-btn');
  if (!btns.length) return;
  const me = (G.players || []).find(p => p.id === G.myId);
  const canShop = G.phase === 'ability' && me && me.alive && !G.shopUsedThisRound && typeof G.myAsset === 'number';
  ['black', 'item'].forEach((cat, i) => {
    const ok = canShop && LW_SHOP_ITEMS.some(it => it.category === cat && (!it.elimOnly || G.elimination === 'elim') && G.myAsset >= it.price);
    if (btns[i]) btns[i].classList.toggle('glow', !!ok);
  });
}

function lwRenderAbilityPanelInner() {
  const panel = $('lwp-action');
  const info  = G.abilityInfo;
  // ショップタイム（能力を使える人がいない）：買い物専用
  if (G.shopOnly) {
    const done = G.shopDone;
    const prog = G.shopProgress ? `（${G.shopProgress.done}/${G.shopProgress.total}人 完了）` : '';
    panel.innerHTML = `<div class="ap-title lwp-title-ability">🛒 ショップタイム</div>
      <div class="ap-info">今回は能力を使えるプレイヤーがいないため、買い物の時間です。<br>右上の「闇市場」「アイテム」から購入できます。</div>
      ${done
        ? `<div class="ap-status">✅ 買い物を終えました。他のプレイヤーを待っています…${prog}</div>`
        : `<button class="lw-action-btn" id="btn-shop-done" style="margin-top:8px">✅ 買い物を終える ${prog}</button>`}`;
    const b = $('btn-shop-done');
    if (b) b.onclick = () => { G.shopDone = true; socket.emit('lw:shopDone', { roomId: G.roomId }); renderAbilityPanel(); };
    return;
  }
  if (lwAmIJailed()) {
    panel.innerHTML = `<div class="ap-title lwp-title-ability">🧠 能力使用フェーズ</div>
      <div class="ap-info">🚔 収監中のため、このラウンドは能力を使えません</div>`;
    return;
  }
  if (!info) {
    panel.innerHTML = `<div class="ap-title lwp-title-ability">🧠 能力使用フェーズ</div>
      <div class="ap-info">他のプレイヤーが能力を使用中…</div>`;
    return;
  }
  if (!info.ability) {
    panel.innerHTML = `<div class="ap-title lwp-title-ability">🧠 能力使用フェーズ</div>
      <div class="ap-info">使用可能な能力がありません（クールタイム中 or 役職なし）</div>`;
    return;
  }

  const cfg    = LW_ABILITY_UI[info.ability.id] || {};
  const target = G.myAbilityTargetId ? G.players.find(p => p.id === G.myAbilityTargetId) : null;

  let memoHtml = '';
  if (cfg.memo && G.abilityMemo && G.abilityMemo.length) {
    memoHtml = `<div style="margin-top:8px"><b style="font-size:11px;color:#5060a0">${cfg.memo}</b>
      ${G.abilityMemo.map(m => `<div class="seer-row">${m}</div>`).join('')}</div>`;
  }

  // 占い師・探偵・詐欺師：一度選択したら確定（以降は左のボタンも消える）
  if (G.myAbilityLocked) {
    const doneLine = target
      ? `${cfg.actIcon || '🎯'} <b>${target.name}</b> ${cfg.actVerb || 'を対象にしました'}`
      : (info.selfTargetable ? `${cfg.icon || '🎯'} 発動しました` : '能力を使いませんでした');
    panel.innerHTML = `
      <div class="ap-title lwp-title-ability">${cfg.icon || '🎯'} ${info.ability.name}</div>
      <div class="ap-status">✅ ${doneLine}</div>
      ${memoHtml}
      <div class="ap-info" style="margin-top:6px">他のプレイヤーの完了を待っています…</div>`;
    return;
  }

  // 残り5秒：選んだ瞬間に演出が出る能力は受付終了
  if (lwMyFxAbilityClosed()) {
    panel.innerHTML = `
      <div class="ap-title lwp-title-ability">${cfg.icon || '🎯'} ${info.ability.name}</div>
      <div class="ap-status" style="color:#ff9aa6">⏳ 残り5秒を切ったため、能力の受付は終了しました</div>
      ${memoHtml}`;
    return;
  }

  // 人狼・弁護士・警備員：制限時間内は何度でも選び直せる
  let statusLine;
  if (info.selfTargetable) {
    statusLine = G.myAbilityTargetId
      ? `${cfg.icon || '🎯'} 発動しました`
      : '← 下のボタンから発動してください';
  } else {
    statusLine = target
      ? `${cfg.actIcon || '🎯'} <b>${target.name}</b> ${cfg.actVerb || 'を対象にしました'}`
      : '<span class="dir-pc">← 左</span><span class="dir-sp">↑ 上</span>のプレイヤーを選んでください';
  }

  const changeHint = !info.lockable
    ? `<div class="ap-info" style="margin-top:6px">制限時間内なら対象を選び直せます</div>`
    : '';

  panel.innerHTML = `
    <div class="ap-title lwp-title-ability">${cfg.icon || '🎯'} ${info.ability.name}${cfg.question ? ` — ${cfg.question}` : ''}</div>
    <div class="ap-status">${statusLine}</div>
    ${memoHtml}
    ${changeHint}
    ${info.selfTargetable ? '<div class="ap-info"><span class="dir-pc">← 左</span><span class="dir-sp">↑ 上</span>のプレイヤー一覧、自分の行のボタンから発動できます</div>' : ''}
    <button class="lw-action-btn${G.myAbilitySkipped ? ' voted-skip' : ''}" style="margin-top:10px" onclick="skipAbility()">${G.myAbilitySkipped ? '✅ 能力を使わない（選択済）' : '⏭ 能力を使わない'}</button>`;
}

function useAbility(targetId) {
  if (G.myAbilityLocked || lwMyFxAbilityClosed()) return;
  G.myAbilityTargetId = targetId; G.myAbilitySkipped = false;
  if (G.abilityInfo && G.abilityInfo.lockable) G.myAbilityLocked = true;
  socket.emit('lw:useAbility', { roomId: G.roomId, targetId });
  renderAbilityPanel();
  renderPhasePlayerList();
}
function skipAbility() {
  if (G.myAbilityLocked) return;
  const wasLockable = G.abilityInfo && G.abilityInfo.lockable;
  G.myAbilityTargetId = null; G.myAbilitySkipped = true;
  if (wasLockable) G.myAbilityLocked = true;
  socket.emit('lw:skipAbility', { roomId: G.roomId });
  renderAbilityPanel();
  renderPhasePlayerList();
}

/* ===== 🐺 人狼行動フェーズ UI（投票フェーズの後。人狼/ギャンブラーの攻撃、警備員の護衛） ===== */
function renderWolfAbilityPanel() {
  const panel = $('lwp-action');
  const info  = G.wolfAbilityInfo;
  if (lwAmIJailed()) {
    panel.innerHTML = `<div class="ap-title lwp-title-wolf">🐺 人狼行動フェーズ</div>
      <div class="ap-info">🚔 収監中のため、今夜は行動できません</div>`;
    return;
  }
  if (!info) {
    panel.innerHTML = `<div class="ap-title lwp-title-wolf">🐺 人狼行動フェーズ</div>
      <div class="ap-info">他のプレイヤーが行動中…</div>`;
    return;
  }
  if (!info.ability) {
    panel.innerHTML = `<div class="ap-title lwp-title-wolf">🐺 人狼行動フェーズ</div>
      <div class="ap-info">あなたが行動できる能力はありません（クールタイム中 or 対象の役職ではありません）</div>`;
    return;
  }

  const cfg    = LW_ABILITY_UI[info.ability.id] || {};
  const target = G.myWolfAbilityTargetId ? G.players.find(p => p.id === G.myWolfAbilityTargetId) : null;

  if (G.myWolfAbilityLocked) {
    const doneLine = target
      ? `${cfg.actIcon || '🎯'} <b>${target.name}</b> ${cfg.actVerb || 'を対象にしました'}`
      : '能力を使いませんでした';
    panel.innerHTML = `
      <div class="ap-title lwp-title-wolf">${cfg.icon || '🐺'} ${info.ability.name}</div>
      <div class="ap-status">✅ ${doneLine}</div>
      <div class="ap-info" style="margin-top:6px">他のプレイヤーの完了を待っています…</div>`;
    return;
  }

  if (lwMyFxAbilityClosed()) {
    panel.innerHTML = `
      <div class="ap-title lwp-title-wolf">${cfg.icon || '🐺'} ${info.ability.name}</div>
      <div class="ap-status" style="color:#ff9aa6">⏳ 残り5秒を切ったため、能力の受付は終了しました</div>`;
    return;
  }

  const statusLine = target
    ? `${cfg.actIcon || '🎯'} <b>${target.name}</b> ${cfg.actVerb || 'を対象にしました'}`
    : '<span class="dir-pc">← 左</span><span class="dir-sp">↑ 上</span>のプレイヤーを選んでください';

  panel.innerHTML = `
    <div class="ap-title lwp-title-wolf">${cfg.icon || '🐺'} ${info.ability.name}${cfg.question ? ` — ${cfg.question}` : ''}</div>
    <div class="ap-status">${statusLine}</div>
    <div class="ap-info" style="margin-top:6px">制限時間内なら対象を選び直せます</div>
    <button class="lw-action-btn${G.myWolfSkipped ? ' voted-skip' : ''}" style="margin-top:10px" onclick="skipWolfAbility()">${G.myWolfSkipped ? '✅ 能力を使わない（選択済）' : '⏭ 能力を使わない'}</button>`;
}

/* 🐺 仲間の人狼を狙う時だけ、確認を出す（人狼ONLINEと同じ。押しまちがいを防ぐため）。時間が終わったら、確認は自動で閉じる */
async function lwConfirmAlly(targetId) {
  const ab = G.wolfAbilityInfo && G.wolfAbilityInfo.ability && G.wolfAbilityInfo.ability.id;
  const m = G.myRoleTeam === 'wolf' && targetId !== G.myWolfAbilityTargetId && G.allies && (G.allies.members || []).find(x => x.id === targetId);
  if (!m) return true;
  const round = G.round, elim = G.elimination === 'elim', ENDS = ['lw:attackResult', 'lw:dawnResult', 'lw:gameOver'];
  let over = false; const end = () => { over = true; };   // 進行役が早く進めた時も、結果が届いたら閉じる
  ENDS.forEach(e => socket.on(e, end));
  const live = () => !over && G.phase === 'wolfAction' && G.round === round && !G.myWolfAbilityLocked && !lwMyFxAbilityClosed();
  const cpu = elim && G.players.some(p => p.cpu && p.alive && p.id !== targetId && G.allies.members.some(x => x.id === p.id));
  const msg = elim ? `${m.name} は、仲間の人狼です。本当に狙いますか？\n仲間が脱落すると、人狼の数が減ります。${cpu ? '\nCPUの仲間も、同じ相手に合わせます。' : ''}`
    : ab === 'gamble' ? `${m.name} は、仲間の人狼です。本当に勝負しますか？\n勝つと、仲間のお金が減ります。`
    : `${m.name} は、仲間の人狼です。本当に狙いますか？\n仲間のお金が減ります。`;
  const t = setInterval(() => { if (!live()) { const b = document.querySelector('#lwd-ov .lwd-no'); if (b) b.click(); } }, 250);
  const ok = await (window.LwDialog ? LwDialog.confirm(msg, { danger: true, ok: ab === 'gamble' ? '勝負する' : '狙う', cancel: 'やめる', icon: '🐺' }) : Promise.resolve(confirm(msg)));
  clearInterval(t); ENDS.forEach(e => socket.off(e, end));
  return ok && live();
}
async function useWolfAbility(targetId) {
  if (G.myWolfAbilityLocked || lwMyFxAbilityClosed()) return;
  if (!(await lwConfirmAlly(targetId))) return;
  G.myWolfAbilityTargetId = targetId; G.myWolfSkipped = false;
  socket.emit('lw:useWolfAbility', { roomId: G.roomId, targetId });
  renderWolfAbilityPanel();
  renderPhasePlayerList();
}
function skipWolfAbility() {
  if (G.myWolfAbilityLocked) return;
  G.myWolfAbilityTargetId = null; G.myWolfSkipped = true;
  socket.emit('lw:skipWolfAbility', { roomId: G.roomId });
  renderWolfAbilityPanel();
  renderPhasePlayerList();
}

/* ===== 🛒 ショップ（能力フェーズ中に資産で購入→持ち物バッグへ。使うタイミングは自分で選べる） ===== */
const LW_ITEM_ANY = ['ability', 'council', 'voting', 'wolfAction'];   // スリ・双眼鏡：移動フェーズとショップフェーズ以外
/** アイテムの説明：モード（脱落あり／なし）で効果が違うものは、今のモードの説明だけを出す */
function lwItemDesc(it) {
  const m = G.elimination === 'survive' ? 'survive' : 'elim';
  return (it && it.descByMode && it.descByMode[m]) || (it && it.desc) || '';
}
const LW_SHOP_ITEMS = [
  { id: 'pickpocket',     name: 'スリ',           icon: '👛', price: 200000, desc: '指定した相手から資産の一部（15%）を盗む（相手が資産ロックを持っていると失敗する）', needsTarget: true, category: 'black', phases: LW_ITEM_ANY },
  { id: 'voteBoost',      name: '票買収',         icon: '🗳️', price: 250000, desc: 'この投票で、自分の1票を2票分としてカウントする', category: 'black', phases: ['voting'] },
  { id: 'voteShield',     name: '根回し',         icon: '🤝', price: 250000, desc: 'この投票で、自分への票を1票分減らす', category: 'black', phases: ['voting'] },
  { id: 'forgedPassport', name: '偽造パスポート', icon: '🛂', price: 350000, desc: '持っているだけで効果：占いや双眼鏡で調べられても「市民（人狼ではない）」に見える（ごまかした時に1個消える・ごまかせるのは1ゲーム1回まで）', category: 'black', passive: true },
  { id: 'binoculars',     name: '双眼鏡',         icon: '🔭', price: 500000, desc: '指定した相手の役職を知ることができる', needsTarget: true, category: 'item', phases: LW_ITEM_ANY },
  { id: 'assetLock',      name: '資産ロック',     icon: '🔒', price: 150000, desc: '持っているだけで効果：他人から受けるスリを1回無効化する（使うと消える）', category: 'item', passive: true },
  { id: 'charm',          name: 'お守り',         icon: '🍀', price: 400000, single: true, desc: '持っているだけで効果：処刑（罰則）か襲撃（暗殺）を1回だけ防ぐ', descByMode: { elim: '持っているだけで効果：処刑か人狼の襲撃を1回だけ防いで、生き残れる（持てるのは1個まで）', survive: '持っているだけで効果：罰則か暗殺を1回だけ防ぐ。罰則なら前科も付かず、暗殺なら資産を奪われない（持てるのは1個まで）' }, category: 'item', passive: true },
  { id: 'savingsPlan',    name: '積立プラン',     icon: '💰', price: 100000, desc: '次に仕事マスに止まった時の収入を1.5倍にする', category: 'item', phases: ['rolling', 'moving', 'waiting', 'event'] }  // 画面上の移動フェーズ（サーバーでは rolling / event）,
];
/** アイテムが使えるフェーズの表示名 */
function lwItemPhaseText(item) {
  if (item.passive) return '持っているだけで効果';
  const ph = item.phases || [];
  if (ph.includes('rolling')) return '移動フェーズ';
  if (ph.length === 1 && ph[0] === 'voting') return '投票フェーズ';
  return '能力・会議・投票・人狼行動フェーズ';
}
/** 持ち物の画面が開いていれば作り直す（フェーズが変わって使えるアイテムが変わった時など） */
function lwRefreshInventory() { try { if (G_shopCategory === 'inventory') renderShopModal(); } catch (e) { /* 無視 */ } }
const LW_SHOP_CATEGORY_LABEL = { black: '🕶️ 闇市場', item: '🎒 アイテム', inventory: '🧳 持ち物バッグ' };

let G_shopCategory = null; // 現在開いているショップモーダルのカテゴリ（null=閉じている）

function toggleShopModal(category) {
  if (G_shopCategory === category) { closeShopModal(); return; }
  G_shopCategory = category;
  renderShopModal();
}
function closeShopModal() {
  G_shopCategory = null;
  const modal = $('lw-shop-modal');
  if (modal) modal.style.display = 'none';
  document.querySelectorAll('.gh-shop-btn').forEach(b => b.classList.remove('active'));
  const invChip = $('gh-inventory-chip'); if (invChip) invChip.classList.remove('active');
}

function renderShopModal() {
  const modal = $('lw-shop-modal');
  if (!modal || !G_shopCategory) return;

  document.querySelectorAll('.gh-shop-btn').forEach(b => b.classList.remove('active'));
  const invChip = $('gh-inventory-chip'); if (invChip) invChip.classList.remove('active');
  if (G_shopCategory === 'inventory') {
    if (invChip) invChip.classList.add('active');
  } else {
    const btnIdx = { black: 0, item: 1 }[G_shopCategory];
    const btns = document.querySelectorAll('.gh-shop-btn');
    if (btns[btnIdx]) btns[btnIdx].classList.add('active');
  }

  if (!G.myId) return;
  const me = (G.players || []).find(p => p.id === G.myId);
  const isActive = me && me.alive; // 脱落済みなら購入・使用不可

  let bodyHtml;
  if (G_shopCategory === 'inventory') {
    bodyHtml = renderInventoryBody(isActive);
  } else {
    bodyHtml = renderShopBuyBody(isActive);
  }

  modal.innerHTML = `
    <div class="lw-shop-modal-head">
      <div class="lw-shop-modal-title">${LW_SHOP_CATEGORY_LABEL[G_shopCategory]}</div>
      <button class="lw-shop-modal-close" onclick="closeShopModal()">✕</button>
    </div>
    ${bodyHtml}
    <div id="lwp-shop-result"></div>`;
  modal.style.display = 'block';
}

/* 闇市場／アイテム：購入のみ（対象選択は使う時にする） */
function renderShopBuyBody(isActive) {
  const usedUp = !!G.shopUsedThisRound;
  const visibleItems = LW_SHOP_ITEMS.filter(item =>
    item.category === G_shopCategory && (!item.elimOnly || G.elimination === 'elim'));

  const itemsHtml = visibleItems.map(item => {
    const affordable = isActive && !usedUp && !lwHoldsMax(item) && typeof G.myAsset === 'number' && G.myAsset >= item.price;
    return `
      <div class="lwp-shop-item">
        <div class="lwp-shop-item-head">
          <div class="lwp-shop-item-name">${item.icon} ${item.name}</div>
          <div class="lwp-shop-item-price">${fmt(item.price)}円</div>
        </div>
        <div class="lwp-shop-item-desc">${lwItemDesc(item)}</div>
        <div class="lwp-shop-row">
          <button class="lwp-shop-buy-btn" ${affordable ? '' : 'disabled'} onclick="buyShopItem('${item.id}')">${lwHoldsMax(item) ? '所持中' : '購入'}</button>
        </div>
      </div>`;
  }).join('');

  return (usedUp ? '<div class="lw-shop-modal-note">今ラウンドはすでに購入済みです（1ラウンド1回まで）</div>' : '') + itemsHtml;
}

/* 持ち物バッグ：購入済み・未使用のアイテムを、好きなタイミングで使う */
function renderInventoryBody(isActive) {
  const inv = G.myInventory || [];
  if (inv.length === 0) {
    return '<div class="lw-shop-modal-note">持ち物はありません。闇市場・アイテムで購入すると、ここに追加されます。</div>';
  }
  const targets = (G.players || []).filter(p => p.id !== G.myId && p.alive);

  // 同じアイテムをまとめて「所持数」として表示
  const counts = {};
  inv.forEach(id => { counts[id] = (counts[id] || 0) + 1; });

  const itemsHtml = Object.keys(counts).map(itemId => {
    const item = LW_SHOP_ITEMS.find(i => i.id === itemId);
    if (!item) return '';
    const count = counts[itemId];
    // 使えるのは、そのアイテムのフェーズ中だけ（残り5秒を切ったら使えない）。お守り・資産ロックは持っているだけで効果
    const inPhase = !item.passive && (item.phases || []).includes(G.phase);
    const closing = inPhase && lwFxClosed();
    const jailed = !item.passive && lwAmIJailed();
    const canUse = isActive && inPhase && !closing && !jailed && (!item.needsTarget || targets.length > 0);
    const hint = item.passive ? '🛡️ 持っているだけで効果があります（使う必要はありません）'
      : jailed ? '🚔 収監中のため、使えません'
      : closing ? '⏳ 残り5秒を切ったため、使えません'
      : inPhase ? `✅ 今使えます（${lwItemPhaseText(item)}）` : `⏸ 使えるフェーズ：${lwItemPhaseText(item)}`;
    const optionsHtml = targets.map(t => `<option value="${t.id}">${t.name}</option>`).join('');
    return `
      <div class="lwp-shop-item">
        <div class="lwp-shop-item-head">
          <div class="lwp-shop-item-name">${item.icon} ${item.name}</div>
          <div class="lwp-shop-item-price">所持数：${count}</div>
        </div>
        <div class="lwp-shop-item-desc">${lwItemDesc(item)}</div>
        <div class="lwp-shop-item-desc" style="margin-top:4px;font-weight:700;color:${item.passive ? '#8fe8b0' : canUse ? '#ffd36a' : '#8a92b8'}">${hint}</div>
        ${item.passive ? '' : `<div class="lwp-shop-row">
          ${item.needsTarget ? `<select class="lwp-shop-select" id="lwp-inv-target-${item.id}" ${targets.length ? '' : 'disabled'}>
            ${targets.length ? optionsHtml : '<option>対象がいません</option>'}
          </select>` : ''}
          <button class="lwp-shop-buy-btn" ${canUse ? '' : 'disabled'} onclick="useShopItem('${item.id}')">使う</button>
        </div>`}
      </div>`;
  }).join('');

  return itemsHtml;
}

function buyShopItem(itemId) {
  const item = LW_SHOP_ITEMS.find(i => i.id === itemId);
  if (!item) return;
  // ショップフェーズ以外・買えない状態なら、カードを揺らして知らせる
  const why = lwShopCantBuy(item);
  if (why) { lwShopDeny(itemId, why); return; }
  G._lastBuyId = itemId;
  socket.emit('lw:buyItem', { roomId: G.roomId, itemId });
}

function useShopItem(itemId) {
  const item = LW_SHOP_ITEMS.find(i => i.id === itemId);
  if (!item) return;
  let targetId = null;
  if (item.needsTarget) {
    const sel = $('lwp-inv-target-' + itemId);
    if (!sel || !sel.value) return;
    targetId = sel.value;
  }
  socket.emit('lw:useItem', { roomId: G.roomId, itemId, targetId });
}

/* ===== ③ 会話（会議）フェーズ UI ===== */
function renderCouncilPanel() {
  $('lwp-action').innerHTML = `
    <div class="ap-title lwp-title-council">🐺 会議フェーズ</div>
    <div class="ap-info">これまでの行動を振り返り、誰が人狼か話し合いましょう。</div>`;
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
function sendPhaseChat() {
  const input = $('lwp-chat-input');
  if (!input || !input.value.trim()) return;
  if (!chatGuard(input)) return;
  socket.emit('lw:phaseChat', { roomId: G.roomId, message: input.value.trim(), team: window.TeamChat ? TeamChat.flag() : G.phase === 'wolfAction' });
  input.value = ''; chatCount(input);
}

/* 人狼行動フェーズは人狼陣営（人狼・ギャンブラー・詐欺師・スパイ）以外は発言できないため、
 * 入力欄を隠して代わりに注記を出す。それ以外のフェーズは通常通りチャット欄を表示する。 */
function updatePhaseChatAccess() {
  const row   = $('lwp-chat-row');
  const note  = $('lwp-chat-note');
  const input = $('lwp-chat-input');
  if (!row || !note) return;
  const me = G.players.find(p => p.id === G.myId);
  // 人狼チャット：人狼行動フェーズ中、人狼陣営の画面だけ赤い密談の雰囲気にする
  const area = row.closest('.lwp-chat-area');
  if (area) area.classList.toggle('wolf-den', G.phase === 'wolfAction' && G.myRoleTeam === 'wolf' && !!me && me.alive && !me.quit);
  if (me && !me.alive) {
    // 脱落したプレイヤーは「霊界チャット」：脱落者どうしだけで話せる（生きている人には見えない）
    row.style.display  = '';
    note.style.display = '';
    note.textContent   = '👻 霊界チャット：脱落したプレイヤーどうしだけで話せます（生きている人には見えません）';
    if (input) input.placeholder = '👻 霊界のみんなに話しかけよう';
    if (window.TeamChat) TeamChat.refresh();
    return;
  }
  if (G.phase === 'wolfAction' && G.myRoleTeam !== 'wolf') {
    row.style.display  = 'none';
    note.style.display = '';
    note.textContent   = '🐺 人狼行動フェーズは人狼陣営だけがこっそり話せます';
  } else {
    row.style.display  = '';
    note.style.display = 'none';
    if (input) {
      const placeholders = {
        ability   : '✨ 能力を使用する相手を考えよう',
        wolfAction: '🐺 人狼仲間と作戦を立てよう',
        council   : '💬 みんなで話し合おう',
        voting    : '🗳️ 投票について発言しよう',
      };
      input.placeholder = placeholders[G.phase] || 'メッセージ…';
    }
  }
  if (window.TeamChat) TeamChat.refresh();
}

/** 🤫 仲間のチャットを分けて見せる時だけ（設定が「いつでも」で、ほかの人狼陣営が生きている時） */
function lwTeamInfo() {
  if (G.teamChat !== 'always' || G.myRoleTeam !== 'wolf' || !['ability', 'council', 'voting', 'wolfAction'].includes(G.phase)) return null;
  const alive = id => { const p = G.players.find(q => q.id === id); return !!p && p.alive && !p.quit; };
  if (!alive(G.myId) || !((G.allies && G.allies.members) || []).some(m => m.id !== G.myId && alive(m.id))) return null;
  return { cls: 'wolf', ic: '🐺', who: '人狼陣営' };
}
if (window.TeamChat) TeamChat.init({ row: $('lwp-chat-row'), input: $('lwp-chat-input'), send: document.querySelector('.lwp-chat-send'), area: document.querySelector('.lwp-chat-area'), box: $('lwp-chat-messages'), header: $('lw-game-header'),
  info: lwTeamInfo, night: () => G.phase === 'wolfAction', key: () => G.phase + '|' + G.round, me: () => G.myName,
  busy: () => !!document.querySelector('#rfx,#lw-drama.on,body > .lw-police-fx,body > .lw-parasite-fx,body > .lw-doc-fx') || $('result-modal').style.display !== 'none' });
socket.on('lw:teamChatClosed', d => { if (window.TeamChat) TeamChat.closed(d && d.message); });

function addPhaseChatMsg(msg) {
  const box = $('lwp-chat-messages');
  if (!box) return;
  const el = document.createElement('div');
  el.className = 'lwp-cm lwp-cm-av' + (msg.isWolfChat ? ' lwp-cm-wolf tmc-m' : '') + (msg.ghost ? ' lwp-cm-ghost' : '');
  // 左のアイコン：アバター／CPUは🤖／アバターなしはその人の色の丸
  const p = (G.players || []).find(q => q.name === msg.name);
  const dot = `<span class="lwp-cm-dot" style="background:${(p && p.color) || msg.color || '#888'}"></span>`;
  const icon = p && p.cpu ? '<span class="lwp-cm-ic-e">🤖</span>' : (p && p.avatar ? lwAv(p, 24, dot) : dot);
  el.innerHTML = `<span class="lwp-cm-ic">${icon}</span><span class="lwp-cm-body">${msg.ghost ? '<span class="lwp-cm-tag">👻霊界</span>' : ''}<span class="lwp-cm-name" style="color:${msg.color}">${escapeHtml(msg.name)}：</span>${escapeHtml(msg.message)}</span>`;
  lwAppendLog(box, el);   // 読み返している最中は動かさない
  if (msg.name === G.myName) StickScroll.down(box);
}
/* チャット欄そのものに区切り線を書き込む（人狼ONLINEのaddSysChatと同一仕様）。
 * チャットは一切クリアされず、ゲーム開始からゲーム終了までずっと積み上がっていく。 */
function addPhaseChatSep(text) {
  const box = $('lwp-chat-messages');
  if (!box) return;
  const el = document.createElement('div');
  el.className = 'lwp-cm lwp-cm-sys tmc-sep';
  el.textContent = `── ${text} ──`;
  box.appendChild(el);
  box.scrollTop = box.scrollHeight;
}
function escapeHtml(s) {
  const d = document.createElement('div');
  d.textContent = s;
  return d.innerHTML;
}

/* ===== 自分が活動中（生存/資産あり）かどうか（モードにより判定基準が異なる） ===== */
function amIActive() {
  if (G.elimination === 'survive') return G.myAsset > 0;
  const me = G.players.find(p => p.id === G.myId);
  return me ? me.alive : true;
}

/* ===== ④ 投票フェーズ UI ===== */
/** 中身が変わった時だけ書き直す。同じ内容で書き直すと、押している途中のボタンが消えて、押したことにならないため */
function putHtml(el, h) { if (el._h === h && el._f === el.firstChild) return; el.innerHTML = h; el._h = h; el._f = el.firstChild; }
function renderVotePanel() {
  const panel = $('lwp-action');
  if (!amIActive()) {
    panel.innerHTML = `<div class="ap-title lwp-title-voting">🗳 投票フェーズ</div>
      <div class="ap-info">👻 あなたは脱落しているため投票できません。結果をお待ちください…</div>`;
    return;
  }
  const votedPlayer = G.myVoted && G.myVoteTargetId ? G.players.find(p => p.id === G.myVoteTargetId) : null;
  const skipped     = G.myVoted && !G.myVoteTargetId;   // スキップを選んだ状態
  const voteStatus  = votedPlayer ? `<b>${votedPlayer.name}</b>${LwCreator.on() ? `（${LwCreator.use()}票）` : ''}` : LwCreator.saving() ? '<b>💾 ためる</b>' : (G.myVoted ? '<b>スキップ</b>' : '（未投票）');

  const cast   = G.voteProgress ? G.voteProgress.voted : 0;
  const total  = G.voteProgress ? G.voteProgress.total : G.players.filter(p => p.alive).length;
  const remain = Math.max(0, total - cast);

  // 弁護士：投票フェーズ中に並行して護衛先を選べる（人狼ONLINE方式）
  let guardHtml = '';
  if (G.voteGuardInfo && G.voteGuardInfo.ability) {
    const guardTarget = G.myVoteGuardTargetId ? G.players.find(p => p.id === G.myVoteGuardTargetId) : null;
    guardHtml = `
      <div class="lw-vote-guard-box">
        <div class="ap-title lwp-title-ability" style="font-size:14px">⚖️ ${G.voteGuardInfo.ability.name}（並行して選べます）</div>
        <div class="ap-info">${G.voteGuardInfo.ability.desc}</div>
        <div class="ap-status">護衛先：${guardTarget ? `<b>${guardTarget.name}</b>` : '（未選択）'}</div>
        <button class="lw-action-btn${G.myGuardSkipped ? ' voted-skip' : ''}" style="margin-top:6px" onclick="skipVoteGuard()">${G.myGuardSkipped ? '✅ 護衛しない（選択済）' : '⏭ 護衛しない'}</button>
      </div>`;
  }

  putHtml(panel, `
    <div class="ap-title lwp-title-voting">🗳️ 投票フェーズ — ${G.elimination === 'survive' ? '誰に罰則を与えますか？' : '誰を処刑しますか？'}</div>
    <div class="ap-status">あなたの投票：${voteStatus}</div>
    <div class="ap-status" style="font-size:18px;font-weight:700;margin-top:6px">
      <span id="lvc-cast" style="color:#f5a020">${cast}</span>
      <span id="lvc-total" style="color:#7080a0"> / ${total}票</span>
      <span id="lvc-left" style="color:#a0b0c0;font-size:13px;margin-left:8px">あと${remain}人</span>
    </div>
    <div class="ap-info" style="margin-top:10px"><span class="dir-pc">左</span><span class="dir-sp">上</span>のプレイヤー一覧から投票してください</div>
    <button class="lw-action-btn${skipped ? ' voted-skip' : ''}" style="margin-top:10px" onclick="castVote(null)">${skipped ? '✅ スキップ済' : '⏭ 投票をスキップ'}</button>
    <div class="ap-info" style="font-size:11px">スキップが一番多い票数と同じか多いと、今回の${lwExecWord()}は見送りになります（投票しなかった人は数えません）</div>
    ${LwCreator.on() ? LwCreator.voteBox() : ''}
    ${guardHtml}`);
}

function castVote(targetId) {
  G.myVoted        = true;
  G.myVoteTargetId = targetId;
  socket.emit('lw:vote', { roomId: G.roomId, targetId, n: LwCreator.on() ? LwCreator.use() : undefined });
  if (targetId && LwCreator.on()) LwCreator.useFx();
  renderVotePanel();
  renderPhasePlayerList();
}

function useVoteGuard(targetId) {
  G.myVoteGuardTargetId = targetId; G.myGuardSkipped = false;
  socket.emit('lw:useVoteGuard', { roomId: G.roomId, targetId });
  renderVotePanel();
  renderPhasePlayerList();
}
function skipVoteGuard() {
  G.myVoteGuardTargetId = null; G.myGuardSkipped = true;
  socket.emit('lw:skipVoteGuard', { roomId: G.roomId });
  renderVotePanel();
  renderPhasePlayerList();
}

/* ===== ゲーム終了結果表示 ===== */
/* ===== ゲーム終了後の3ボタン：もう一度プレイ（ホストのみ）／ルームに戻る／タイトルに戻る ===== */

/* ===== ゲーム中メニュー：抜ける（全員）／中断してルームへ（ホスト） ===== */
function lwMenuEl() {
  let m = $('gm-menu');
  if (!m) {
    m = document.createElement('div'); m.id = 'gm-menu'; m.className = 'gm-menu';
    m.innerHTML = '<button class="gm-toggle" title="メニュー" onclick="lwToggleMenu()">☰</button><div class="gm-panel" id="gm-panel"><button class="rl-menu" onclick="event.stopPropagation();RoleList.open()">📜 役職の構成</button><button class="gm-abort" id="gm-abort" onclick="lwAbortGame()">⏹ ゲームを中断してルームへ</button><button onclick="lwQuitGame()">🚪 ゲームを抜ける</button></div>';
    document.body.appendChild(m);
  }
  return m;
}
function lwUpdateMenu() {
  const g = $('s-game'); const inGame = !!g && g.style.display !== 'none' && G.phase !== 'gameover' && G.phase !== 'lobby';
  const m = lwMenuEl(); m.classList.toggle('show', inGame);
  if (window.LwMemo) { LwMemo.setup({ left: 40, size: 30, bottom: 6 }); LwMemo.show(inGame); }   // 推理メモはゲーム中だけ
  if (!inGame) { $('gm-panel').classList.remove('open'); if (window.RoleList) RoleList.close(); }
  $('gm-abort').style.display = G.isHost ? '' : 'none';
}
function lwToggleMenu() { $('gm-panel').classList.toggle('open'); if (window.Pause) Pause.menu(); }
async function lwQuitGame() {
  const msg = G.elimination === 'survive'
    ? 'ゲームを抜けますか？\nこれ以降、あなたの手番や行動はなくなり、このゲームには戻れません。'
    : 'ゲームを抜けますか？\nあなたは脱落扱いになり、このゲームには戻れません。';
  if (!(await (window.LwDialog ? LwDialog.confirm(msg,{ danger: true, ok: '抜ける', cancel: 'やめる', icon: '🚪' }) : Promise.resolve(confirm(msg))))) return;
  socket.emit('lw:quitGame', { roomId: G.roomId });
  lwClearSession(); $('gm-panel').classList.remove('open');
  if (window.parent !== window) window.parent.postMessage({ lwClose: true }, '*'); else location.href = '/';
}
async function lwAbortGame() {
  if (!G.isHost) return;
  if (!(await (window.LwDialog ? LwDialog.confirm('ゲームを中断して、全員をルームに戻しますか？\n（メンバーと設定はそのまま残ります）',{ danger: true, ok: '中断する', cancel: 'やめる', icon: '⏹️' }) : Promise.resolve(confirm('ゲームを中断して、全員をルームに戻しますか？\n（メンバーと設定はそのまま残ります）'))))) return;
  socket.emit('lw:abortGame', { roomId: G.roomId }); $('gm-panel').classList.remove('open');
}
socket.on('lw:playerQuit', ({ name, room }) => {
  G.players = room.players;
  if (room.host && room.host !== G.roomHostId) lwApplyHostChange(room);
  addLog(`🚪 ${name} がゲームを抜けました`, 'log-happen');
  if (window.LwAudio) LwAudio.sfx('neutral');
  renderPlayerList();
  if ($('lw-view-phase') && $('lw-view-phase').style.display !== 'none') renderPhasePlayerList();
  lwUpdateMenu();
});

function lwRenderGameOverBtns() {
  const rb = $('go-btn-rematch'), wt = $('go-wait-host');
  if (rb) rb.style.display = G.isHost ? '' : 'none';
  if (wt) wt.style.display = G.isHost ? 'none' : '';
}
socket.on('lw:rematchError', ({ message }) => { const e = $('go-err'); if (e) { e.textContent = message; e.style.display = ''; } });
function lwRematch() {
  if (!G.isHost) return;
  socket.emit('lw:rematch', { roomId: G.roomId });
}
function lwBackToRoom() {
  socket.emit('lw:backToRoom', { roomId: G.roomId });
}
function lwBackToTitle() {
  lwClearSession();
  socket.emit('lw:leaveRoom', { roomId: G.roomId });
  if (window.parent !== window) window.parent.postMessage({ lwClose: true }, '*'); // TOPページ内のiframeで開いている場合
  else location.href = '/';
}

/* ゲーム中の演出（サイコロ・マスのイベント・能力など）を、途中でもすべて止めて消す。
 * ルームに戻った時に、演出がルーム画面の上に重なって残らないようにするため。 */
function lwStopGameFx() {
  G.gameGen = (G.gameGen || 0) + 1;       // 前のゲームのサイコロ・マスイベントの続きを無効にする
  G.turnToken = (G.turnToken || 0) + 1;
  lwDicePromise = Promise.resolve();
  if (lwTransTimer) { clearInterval(lwTransTimer); lwTransTimer = null; }
  lwResFx.length = 0;
  if (window.CreatorShow) CreatorShow.stop();
  if (window.RoleFx) RoleFx.stop();
  document.querySelectorAll('#lw-dice-overlay, body > .lw-police-fx, body > .lw-parasite-fx, body > .lw-parasite-toast, body > .lw-doc-fx, body > .lw-burst, body > [class^="evx-"]').forEach(e => e.remove());
  const mt = document.getElementById('lw-myturn'); if (mt) mt.getAnimations().forEach(a => a.cancel());
}
/* 新しいゲームを始める前に、前のゲームの画面・状態を片付ける（ページ再読み込みなしで再戦するため） */
function lwResetGameClient() {
  hideTimer();
  lwStopGameFx();
  { const tip = $('lw-role-tooltip'); if (tip) tip.style.display = 'none'; }
  ['g-log', 'lwp-log', 'lwp-chat-messages'].forEach(id => { const e = $(id); if (e) e.innerHTML = ''; });
  lwHideResultModal();
  lwNightAmbience(false);
  ['gameover-modal', 'rules-modal', 'lw-transition', 'lw-round-banner'].forEach(id => { const e = $(id); if (e) e.style.display = 'none'; });
  if (typeof closeShopModal === 'function') closeShopModal();
  Object.assign(G, {
    phase: 'lobby', round: 0, currentTurn: 0, myAsset: 1000000, rolling: false, councilMsgs: [],
    myVoted: false, myVoteTargetId: null, voteProgress: null, _gambledAmount: 0,
    myAbilityLocked: false, myAbilityTargetId: null, myAbilitySkipped: false, abilityMemo: [], binoMemo: [], abilityInfo: null,
    seerMarks: {}, priestMarks: {}, priestMemo: [],
    myWolfAbilityLocked: false, myWolfAbilityTargetId: null, myWolfSkipped: false, wolfAbilityInfo: null,
    voteGuardInfo: null, myVoteGuardTargetId: null, myGuardSkipped: false,
    _compoDone: false,
    myInventory: [], allies: null, bannerRound: null, shopOnly: false, shopDone: false, shopProgress: null,
    extendVoted: false, extendDone: false,
  });
}

/** ホストを引き継いだ時：前のホストの設定（役職・デッキ・CT・奪う割合）を、そのまま引き継ぐ */
function lwTakeSettings(room) {
  if (room.lobbyInfo && room.lobbyInfo.masked) {   // 📋 構成を隠している部屋：ホストだけがもらえる本物を、サーバーから受け取る（届くまでは送り返さない）
    G._hostReady = true; G._lbWait = true;
    socket.emit('lw:getLobbyInfo', { roomId: G.roomId || room.id }, lb => { G._lbWait = false; if (G.isHost) lwTakeSettings({ lobbyInfo: lb }); });
    return;
  }
  const lb = room.lobbyInfo, mode = G.elimination === 'survive' ? 'survive' : 'elim';
  G._sentLobby = null; G._hostReady = true;
  if (!lb || !Object.values(lb.rolePool || {}).some(v => v > 0)) return;
  if (!G._decksOn) { G._decksOn = true; lwDecksMount(); }
  G.rolePool = LwCreator.view(Object.assign(Object.fromEntries(LW_ROLE_IDS.map(r => [r, 0])), lb.rolePool));
  const def = defaultRolePool(Object.values(lb.rolePool).reduce((a, v) => a + v, 0));   // 前のホストが抜けて人数が減った直後でも、元の人数で比べる
  G.rolesCustom = Object.keys({ ...def, ...G.rolePool }).some(k => (def[k] || 0) !== (G.rolePool[k] || 0));
  if (window.Decks) { Decks.adopt('lw', lb.label || ''); if (Decks.active('lw')) G.rolesCustom = true; }
  // 奪う割合と人狼のCT：おすすめの値と違っていれば「手で変えた」として残す
  G.stealManual = false; G.wolfCtManual[mode] = false;
  G.ctByMode[mode] = { ...LW_CT_DEFAULTS[mode], ...lb.ct };
  const ct = G.ctByMode[mode].werewolf;
  lwAutoBalance();
  G.wolfCtManual[mode] = ct !== G.ctByMode[mode].werewolf; G.ctByMode[mode].werewolf = ct;
  G.stealManual = lb.stealPct !== G.stealPct; G.stealPct = lb.stealPct;
  renderRoleCounters(); renderCtControls(); lwAutoBalance();
}

/* ホストが交代した時（元ホストが抜けた、新ホストにホスト用の操作UIを出す */
function lwApplyHostChange(room) {
  const newHostId = room.host;
  const nowHost = newHostId === G.myId;
  const wasHost = G.isHost;
  G.roomHostId = newHostId;
  G.isHost = nowHost;
  if (nowHost && !wasHost) {
    $('rs-cpu-row').style.display       = '';
    $('rs-role-section').style.display  = '';
    $('rs-time-section').style.display  = '';
    $('btn-start').style.display        = '';
    $('waiting-msg').style.display      = 'none';
    setElimination(G.elimination);
    renderLwTimerButtons();
    renderLwRoundsVal();
    setRoleDefault();
    lwTakeSettings(room);
  }
  if (!nowHost && wasHost) {   // ホストを渡した：ホスト用のボタンをしまう
    ['rs-cpu-row', 'rs-role-section', 'rs-time-section', 'btn-start'].forEach(id => { $(id).style.display = 'none'; });
    $('waiting-msg').style.display = '';
  }
  if ($('gameover-modal').style.display !== 'none') lwRenderGameOverBtns();
}

/* 「ルームに戻る」：部屋・メンバー・設定はそのままルーム画面へ */
socket.on('lw:returnedToRoom', ({ room, aborted }) => {
  if (aborted) setTimeout(() => { const e = $('room-err') || $('lobby-err'); if (e) { e.textContent = 'ホストがゲームを中断しました。ルームに戻りました'; setTimeout(() => e.textContent = '', 5000); } }, 50);
  $('role-modal').style.display = 'none';   // 役職の確認中に中断した時、窓が待合室に残らないように
  lwResetGameClient();
  lwHoldBgm = false;
  G.players = room.players;
  G.elimination = room.elimination || G.elimination;
  if (room.timeConfig) G.lwTimeConfig = room.timeConfig;
  if (room.maxRounds) { G.lwMaxRounds = room.maxRounds; renderLwRoundsVal(); }
  if (room.voteMode) setVoteMode(room.voteMode, true);
  if (room.teamChat) setTeamChat(room.teamChat, true);
  if (room.cpuTalk) setCpuTalk(room.cpuTalk, true);
  if (typeof room.ending === 'boolean') setEnding(room.ending, true);
  if (window.EndingFx) EndingFx.stop();
  showScreen('s-room');
  if (window.LwAudio) LwAudio.scene('lobby', true);   // ゲーム後にルームへ戻ったら、ロビー曲を最初から
  if (!G._hostReady) G.isHost = false;   // ゲーム中に再読み込みしたホスト：設定の画面を作り直す
  lwApplyHostChange(room);
  if (window.SetupUI) SetupUI.refresh('lw');
  renderRoomPlayers(room.players, room);
});

function showGameOver(results, info = {}) {
  const { teamWinner, reasonText, foxNote, replay } = info;
  // 💰 成金キツネがいるゲームは、資産の順位も出す（脱落ありは生き残った人だけに順位をつける）
  const hasFox = results.some(p => p.team === 'fox');
  const rankOf = {};
  if (hasFox) {
    const pool = results.filter(p => G.elimination === 'elim' ? p.alive : true).sort((a, b) => b.asset - a.asset);
    pool.forEach((p, i) => { rankOf[p.id] = i > 0 && pool[i - 1].asset === p.asset ? rankOf[pool[i - 1].id] : i + 1; });
  }

  // 結果の効果音と曲は、結果画面が出た時に鳴らす（人狼ONLINEと同じ）
  if (window.LwAudio) {
    const myTeam = G.myRoleTeam === 'wolf' ? 'wolf' : G.myRoleTeam === 'fox' ? 'fox' : 'village';
    const meRow = results.find(p => p.id === G.myId);
    const iWon = meRow && typeof meRow.won === 'boolean' ? meRow.won : teamWinner === myTeam;   // 💰 成金キツネは1位の1人だけが勝ち
    if (teamWinner !== 'creator' || replay) LwAudio.sfx(teamWinner === null || teamWinner === undefined ? 'neutral' : iWon ? 'win' : 'lose');
    LwAudio.scene('result');
    if (LwAudio.duck) LwAudio.duck(1);   // 🔉 エンディング中に小さくした曲の音量を戻す
  }

  // teamWinner が null の場合は引き分け
  const bannerHtml = teamWinner
    ? `<div class="gameover-banner ${teamWinner === 'wolf' ? 'gob-wolf' : teamWinner === 'fox' ? 'gob-fox' : teamWinner === 'creator' ? 'gob-creator' : 'gob-village'}">
         ${teamWinner === 'wolf' ? '🐺 人狼陣営の勝利！' : teamWinner === 'fox' ? '💰 成金キツネの勝利！' : teamWinner === 'creator' ? '👑 制作者の勝利！' : '🏘 村人陣営の勝利！'}
         <div class="gob-sub">${reasonText || ''}</div>
       </div>`
    : `<div class="gameover-banner gob-individual">
         🤝 引き分け
         <div class="gob-sub">${reasonText || ''}</div>
       </div>`;

  const rowHtml = p => {
    const statusTag = p.active ? '' : (p.alive ? '（リタイア）' : `（脱落・${p.eliminatedSeq}人目）`);
    const isWinnerRow = typeof p.won === 'boolean' ? p.won : p.team === teamWinner;   // 💰 成金キツネは1位の1人だけが勝ち
    const rk = rankOf[p.id] ? `<span class="gor-rank${rankOf[p.id] === 1 ? ' r1' : ''}">${rankOf[p.id]}位</span>` : '';
    const wl = teamWinner ? `<span class="gor-wl ${isWinnerRow ? 'w' : 'l'}">${isWinnerRow ? '🏆 勝ち' : '負け'}</span>` : '';   // 引き分けの時は出さない
    return `
    <div class="gameover-row${isWinnerRow ? ' winner' : teamWinner ? ' lose' : ''}${G.elimination === 'elim' && !p.alive ? ' gone' : ''}${teamWinner === 'creator' && p.team === 'creator' ? ' cx-row' : ''} no-rank">
      <div class="gor-icon">${p.team === 'creator' ? '<span class="cr-ic"></span>' : p.roleIcon}</div>
      <div class="gor-name" style="color:${p.color}">${rk}${!p.cpu && p.avatar ? lwAv(p, 32, '').replace('class="lw-avatar"', 'class="lw-avatar gor-av"') : ''}${p.name}${statusTag}</div>
      <div class="gor-role">${p.roleName}</div>
      <div class="gor-asset">${G.elimination === 'elim' && !p.alive ? '<span class="gor-dead">💀 脱落</span>' : `${fmt(p.asset)}円`}${wl}</div>
    </div>`;
  };

  // 個人の資産順位はつけず、陣営ごとにグループ表示（勝った陣営を上に）
  const wolfList    = results.filter(p => p.team === 'wolf');
  const villageList = results.filter(p => p.team !== 'wolf' && p.team !== 'fox' && p.team !== 'creator');
  const foxList     = results.filter(p => p.team === 'fox');
  let groups = teamWinner === 'wolf'
    ? [['🐺 人狼陣営', wolfList], ['🏘 村人陣営', villageList]]
    : [['🏘 村人陣営', villageList], ['🐺 人狼陣営', wolfList]];
  if (foxList.length) groups = teamWinner === 'fox' ? [['💰 第三陣営', foxList], ...groups] : [...groups, ['💰 第三陣営', foxList]];
  const crList = results.filter(p => p.team === 'creator');   // 👑 制作者
  if (crList.length) groups = teamWinner === 'creator' ? [['👑 第三陣営', crList], ...groups] : [...groups, ['👑 第三陣営', crList]];
  groups = groups.filter(([, list]) => list.length);   // 0人の陣営は見出しごと出さない
  // 勝った人を陣営の中で上に（成金キツネが横取りした時、勝ったキツネがいちばん上に来るように）
  // 脱落ありは、陣営の中で生き残った人を上・脱落した人を下に
  groups.forEach(([, list]) => list.sort((a, b) => ((b.won === true) - (a.won === true)) || ((b.alive !== false) - (a.alive !== false))));
  const noteHtml = foxNote ? `<div class="gor-foxnote">${lwEsc(foxNote)}</div>` : '';
  const rowsHtml = noteHtml + groups.map(([label, list]) => `
    <div class="gor-team-label">${label}</div>
    ${list.map(p => rowHtml(p)).join('')}
  `).join('');

  $('gameover-list').innerHTML = bannerHtml + rowsHtml;
  lwRenderGameOverBtns();
  $('gameover-modal').style.display = '';
  lwUpdateMenu();
}

/* Enterキーでもサイコロを振れる（自分の手番のときだけ。入力欄・ボタン操作中・モーダル表示中は反応しない） */
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || e.repeat || e.isComposing || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
  const t = e.target;
  if (t && (/^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(t.tagName) || t.isContentEditable)) return;
  const game = $('s-game');
  if (!game || game.style.display === 'none') return;
  // 結果ウィンドウ（投票結果・夜明け）が出ていれば「確認しました」
  const rm = document.getElementById('result-modal'), rb = document.getElementById('res-btn');
  if (rm && getComputedStyle(rm).display !== 'none') {
    if (rb && !rb.disabled && rb.style.display !== 'none') { e.preventDefault(); rb.click(); }
    return;
  }
  // マスイベントのカードが出ていれば「確認して次へ」
  const ack = document.getElementById('lw-ack-btn');
  if (G.phase === 'event' && ack && ack.offsetParent !== null) { e.preventDefault(); ack.click(); return; }
  if (G.phase !== 'rolling' || G.rolling) return;
  // 役職確認・ルール確認・ゲーム終了のモーダル、フェーズ切替の演出が出ている間は振らない
  const blocked = ['role-modal', 'rules-modal', 'gameover-modal', 'lw-transition', 'result-modal'].some(id => {
    const el = document.getElementById(id);
    return el && getComputedStyle(el).display !== 'none';
  });
  if (blocked) return;
  e.preventDefault();
  rollDice();
});

/* ===== サイコロを振る ===== */
function rollDice() {
  if (G.rolling) return;
  const cur = G.players[G.currentTurn];
  if (!cur || cur.id !== G.myId) return;
  if (G.phase !== 'rolling') return;
  G.rolling = true;
  // 演出（画面中央に転がるサイコロ）はサーバーから出目が届いた時に、全員の画面で同じように再生する
  socket.emit('lw:rollDice', { roomId: G.roomId });
}

/* ===== サイコロの演出：面に目が描かれた立体のサイコロが、画面の中央へ転がってくる ===== */
const LW_DICE_PIPS = { 1:[5], 2:[1,9], 3:[1,5,9], 4:[1,3,7,9], 5:[1,3,5,7,9], 6:[1,3,4,6,7,9] };
// その目を正面に向けるためのサイコロの回転角（x, y）
const LW_DICE_FACE_ROT = { 1:[0,0], 6:[0,180], 3:[0,-90], 4:[0,90], 2:[-90,0], 5:[90,0] };
const lwSleep = (ms) => new Promise(r => setTimeout(r, ms));

async function lwShowDice(dice, fromRect) {
  if (document.hidden) return;   // 見ていないウィンドウでは演出を省く（アニメーションが止まって処理が詰まるのを防ぐ）
  const old = document.getElementById('lw-dice-overlay');
  if (old) old.remove();
  const ov = document.createElement('div');
  ov.id = 'lw-dice-overlay'; ov.className = 'lw-dice-overlay';
  let faces = '';
  for (let n = 1; n <= 6; n++) {
    const cells = Array.from({ length: 9 }, (_, i) => (LW_DICE_PIPS[n].includes(i + 1) ? '<i></i>' : '<span></span>')).join('');
    faces += `<div class="lw-dice-face f${n}">${cells}</div>`;
  }
  ov.innerHTML = `<div class="lw-dice-fly"><div class="lw-dice-shadow"></div>
    <div class="lw-dice-tilt"><div class="lw-dice-cube">${faces}</div></div></div>`;
  ov.insertAdjacentHTML('beforeend', `<div class="lw-dice-label" style="opacity:0">出目 <b>${dice}</b></div>`);
  document.body.appendChild(ov);

  const fly  = ov.querySelector('.lw-dice-fly');
  const tilt = ov.querySelector('.lw-dice-tilt');
  const label = ov.querySelector('.lw-dice-label');
  const cube = ov.querySelector('.lw-dice-cube');

  // 飛び出す位置：自分の手番ならパネルのサイコロの位置から、他の人の手番なら画面の上から
  let dx = 0, dy = -window.innerHeight * 0.6;
  if (fromRect) {
    dx = fromRect.left + fromRect.width / 2 - window.innerWidth / 2;
    dy = fromRect.top + fromRect.height / 2 - window.innerHeight / 2;
  }

  const FLY_MS = 1300, HOLD_MS = 900, OUT_MS = 300;
  const [rx, ry] = LW_DICE_FACE_ROT[dice] || [0, 0];
  const spinX = 720 + Math.floor(Math.random() * 3) * 90, spinY = 900 + Math.floor(Math.random() * 3) * 90;

  ov.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, fill: 'forwards' });
  fly.animate([
    { transform: `translate(${dx}px,${dy}px) scale(.35)`, opacity: 0, offset: 0,    easing: 'ease-in' },
    { transform: `translate(${dx * .6}px,${dy * .6}px) scale(.55)`, opacity: 1, offset: .08, easing: 'cubic-bezier(.5,0,.9,.6)' },
    { transform: 'translate(0,0) scale(1)',        opacity: 1, offset: .42, easing: 'ease-out' },   // 1回目に着地
    { transform: 'translate(0,-62px) scale(1.04)', opacity: 1, offset: .58, easing: 'ease-in' },    // 大きく弾む
    { transform: 'translate(0,0) scale(1)',        opacity: 1, offset: .72, easing: 'ease-out' },
    { transform: 'translate(0,-18px) scale(1.01)', opacity: 1, offset: .83, easing: 'ease-in' },    // 小さく弾む
    { transform: 'translate(0,0) scale(1)',        opacity: 1, offset: .92 },
    { transform: 'translate(0,0) scale(1)',        opacity: 1, offset: 1 },
  ], { duration: FLY_MS, fill: 'forwards' });
  cube.animate([
    { transform: `rotateX(${rx + spinX}deg) rotateY(${ry + spinY}deg) rotateZ(200deg)` },
    { transform: `rotateX(${rx}deg) rotateY(${ry}deg) rotateZ(0deg)` },
  ], { duration: FLY_MS, easing: 'cubic-bezier(.2,.6,.3,1)', fill: 'forwards' });

  // 止まる直前に斜めの角度をまっすぐに戻し、出た目の面だけが見えるようにする（上や横の面の数字と読み違えないため）
  tilt.animate([
    { transform: 'rotateX(-22deg) rotateY(-28deg)' },
    { transform: 'rotateX(0deg) rotateY(0deg)' },
  ], { duration: 380, delay: FLY_MS - 300, easing: 'ease-out', fill: 'forwards' });
  label.animate([
    { opacity: 0, transform: 'translate(-50%,10px)' },
    { opacity: 1, transform: 'translate(-50%,0)' },
  ], { duration: 300, delay: FLY_MS - 120, easing: 'ease-out', fill: 'forwards' });

  // 効果音：転がる音は出だしに、2回目の弾みに小さなコツッ
  if (window.LwAudio) { LwAudio.sfx('dice'); setTimeout(() => { if (ov.isConnected) LwAudio.sfx('click'); }, FLY_MS * 0.72); }

  await lwSleep(FLY_MS + HOLD_MS);
  if (!ov.isConnected) return;   // 途中でルームに戻った
  const out = ov.animate([{ opacity: 1 }, { opacity: 0 }], { duration: OUT_MS, fill: 'forwards' });
  await lwSleep(OUT_MS);
  ov.remove();
}

/* ===== Socket.IO イベント ===== */
/* ===== 切断からの復帰 =====
 * 部屋に入ると、サーバーから自分専用の合言葉(token)が届く。タブを閉じるまで保存しておき、
 * 再読み込み・通信の切断のあとに接続し直したら、自動でその合言葉を送って同じ席に戻る。 */
function lwSaveSession(roomId, token) {
  try { if (roomId && token) sessionStorage.setItem('lwSession', JSON.stringify({ roomId, token })); } catch (e) { /* 無視 */ }
}
function lwLoadSession() { try { return JSON.parse(sessionStorage.getItem('lwSession') || 'null'); } catch (e) { return null; } }
function lwClearSession() { try { sessionStorage.removeItem('lwSession'); } catch (e) { /* 無視 */ } }

socket.on('connect', () => {
  const sess = lwLoadSession();
  if (sess && sess.roomId && sess.token) {
    socket.emit('lw:rejoin', { roomId: sess.roomId, token: sess.token });   // 自分のidはサーバーから届く
  } else if (!G.roomId) {
    G.myId = socket.id;
  }
});
socket.on('lw:rejoinFailed', () => {
  lwClearSession();
  if (G.roomId) { location.reload(); return; }   // 部屋がもう無い → ロビーからやり直し
  G.myId = socket.id;
});
socket.on('serverShutdown', () => { const m = 'ホストのサーバーが終了しました\nまた遊ぶときは、ホストにサーバーを起動してもらってね'; window.LwDialog ? LwDialog.alert(m, { icon: '⏻' }) : alert(m); });
socket.on('disconnect', () => {
  if (G.roomId) addLog('📴 サーバーとの接続が切れました。再接続しています…', 'log-happen');
});

/* 他のプレイヤーの切断・復帰 */
socket.on('lw:presence', ({ id, name, connected }) => {
  const p = G.players.find(q => q.id === id);
  if (p) p.offline = !connected;
  addLog(connected ? `🔌 ${name} が復帰しました` : `📴 ${name} の接続が切れました（復帰を待っています）`, connected ? 'log-sys' : 'log-happen');
  renderPlayerList();
  if (document.getElementById('lw-view-phase').style.display !== 'none') renderPhasePlayerList();
});

/* 復帰：今のゲームの状態を受け取って画面を作り直す（このあとフェーズの通知が続けて届く） */
socket.on('lw:resync', (d) => {
  // 同じ画面のまま通信だけ切れて戻った場合は、ログやチャットを消さずに続ける
  const sameGame = G.roomId === d.roomId && G.phase !== 'lobby' && G.phase !== 'gameover';
  G.myId       = d.myId;
  G.myName     = d.myName;
  G.roomId     = d.roomId;
  G.isHost     = d.isHost;
  G.leaderId   = d.room.leaderId || null;
  G.ownerId    = d.room.ownerId || null;
  G.roomHostId = d.room.host;
  lwSaveSession(d.roomId, d.myToken);
  if (sameGame) { lwHideResultModal(); hideTimer(); } else lwResetGameClient();
  G.players     = d.room.players;
  G.round       = d.room.round;
  G.currentTurn = d.room.currentTurn;
  G.elimination = d.room.elimination || G.elimination;
  if (d.room.timeConfig) G.lwTimeConfig = d.room.timeConfig;
  if (d.room.maxRounds) G.lwMaxRounds = d.room.maxRounds;
  if (d.room.voteMode) setVoteMode(d.room.voteMode, true);
  if (d.room.teamChat) setTeamChat(d.room.teamChat, true);
  if (d.room.cpuTalk) setCpuTalk(d.room.cpuTalk, true);
  const info = d.info || {};
  Object.assign(G, {
    myRole: info.role, myRoleName: info.roleName, myRoleIcon: info.roleIcon, myRoleColor: info.roleColor,
    myRoleDesc: info.roleDesc, myRoleTeam: info.roleTeam, myAbilityName: info.abilityName, myAbilityDesc: info.abilityDesc,
    myAsset: info.asset, myInventory: d.inventory || [], allies: d.allies,
  });
  // 占い・探偵・神父の結果メモ（サーバーに残っている分）を戻す
  {
    const mm = d.memo || {};
    G.abilityMemo = (mm.abilities || []).map(lwMemoText).filter(Boolean);
    G.binoMemo = (mm.bino || []).map(lwBinoMemoText);
    G.seerMarks = {}; (mm.abilities || []).forEach(r => { if (typeof r.isWolf === 'boolean') G.seerMarks[r.targetId] = r.isWolf; });
    G.priestMarks = {}; G.priestMemo = [];
    (mm.priest || []).forEach(r => { G.priestMarks[r.targetId] = r; G.priestMemo.push(lwPriestMemoText(r)); });
  }
  $('role-modal').style.display = 'none';
  lwBgmTag  = null;
  lwHoldBgm = ['opening', 'roleReveal'].includes(d.phase);
  showScreen('s-game');
  // 🎵 戻ってきた場面の曲にする（結果の確認中・切り替え中は、その前のフェーズの曲）
  const bgm = { 'lw:voteStart': ['vote', 'vote'], 'lw:wolfPhaseStart': ['night', 'wolf'] }[d.last];
  if (bgm && ['resultAck', 'transition'].includes(d.phase)) lwScene(bgm[0], bgm[1]);
  buildBoard();
  renderPieces(G.players);
  renderGameHeader();
  renderLwRulesBadges();
  renderLwRoleBadge();
  renderPlayerList();
  showBoardView();
  addLog(sameGame ? '🔌 再接続しました' : '🔌 ゲームに復帰しました', 'log-sys');
  // フェーズの切り替え中・結果確認中に戻ってきた時も、上の表示が「lobby」にならないように
  if (d.phase && !['rolling', 'moving', 'event', 'advancing', 'shop', 'ability', 'council', 'voting', 'wolfAction'].includes(d.phase)) { G.phase = d.phase; renderGameHeader(); }
  // 🔌 結果ウィンドウ（投票・夜明けの結果）の途中で戻ってきた：覚えておいた結果を、演出なしでもう一度出す
  if (d.phase === 'resultAck' && d.ack) {
    lwAckInfo = { endAt: Date.now() + d.ack.left * 1000, total: d.ack.total, done: d.ack.done };
    let saved = null; try { saved = JSON.parse(sessionStorage.getItem('lwLastResult') || 'null'); } catch (e) { /* 無視 */ }
    if (saved && saved.roomId === d.roomId && saved.round === G.round) {
      G.ackMe = !!d.ack.canAck; G._resRestoring = true; lwShowResultModal(saved.kind, saved.header, saved.html, false); G._resRestoring = false;
      if (!d.ack.canAck) $('res-btn').style.display = 'none';
      if (d.ack.mine) { $('res-btn').disabled = true; $('res-btn').textContent = '✅ 確認済み'; }
    }
  }
});
socket.on('lw:resyncVote', ({ targetId }) => {
  G.myVoted = true;
  G.myVoteTargetId = targetId === '*save' ? 'SAVE' : targetId || null;   // 👑 ためる
  if (G.phase === 'voting') { renderVotePanel(); renderPhasePlayerList(); }
});

/* ルーム作成成功 */
socket.on('lw:roomCreated', ({ roomId, room, myToken, myId }) => {
  if (myId) G.myId = myId;
  G.hostAch = room.hostAch || 0; lwRenderLocks();
  lwSaveSession(roomId, myToken);
  renderRoleDescriptions();
  G.roomId      = roomId;
  G.roomHostId  = room.host;
  G.isHost      = true;
  G.players     = room.players;
  G.elimination = room.elimination || 'elim';
  if (room.maxRounds) { G.lwMaxRounds = room.maxRounds; renderLwRoundsVal(); }
  if (room.voteMode) setVoteMode(room.voteMode, true);
  if (room.teamChat) setTeamChat(room.teamChat, true);
  if (room.cpuTalk) setCpuTalk(room.cpuTalk, true);
  if (room.timeConfig) G.lwTimeConfig = room.timeConfig;
  if (typeof room.ending === 'boolean') setEnding(room.ending, true);

  $('room-code-display').textContent = roomId;

  // ホスト専用UI表示
  $('rs-cpu-row').style.display        = '';
  $('rs-role-section').style.display   = '';
  $('rs-time-section').style.display  = '';
  $('btn-start').style.display        = '';
  $('waiting-msg').style.display      = 'none';

  setElimination(G.elimination);
  renderLwTimerButtons();
  renderLwRoundsVal();
  setRoleDefault();
  lwTakeSettings(room);   // 🔌 待合室で再読み込みしたホスト：サーバーに残っている設定（役職・デッキ・CT・奪う割合）を画面に戻す
  renderRoomPlayers(room.players, room);
  showScreen('s-room');
});

/* ルーム参加成功 */
socket.on('lw:roomJoined', ({ roomId, room, myToken, myId }) => {
  if (myId) G.myId = myId;
  G.hostAch = room.hostAch || 0; lwRenderLocks();
  lwSaveSession(roomId, myToken);
  G.roomId     = roomId;
  G.roomHostId = room.host;
  G.isHost     = false;
  G.players    = room.players;
  G.elimination = room.elimination || 'elim';
  if (room.timeConfig) G.lwTimeConfig = room.timeConfig;
  if (room.maxRounds) { G.lwMaxRounds = room.maxRounds; renderLwRoundsVal(); }
  if (room.voteMode) setVoteMode(room.voteMode, true);
  if (room.teamChat) setTeamChat(room.teamChat, true);
  if (room.cpuTalk) setCpuTalk(room.cpuTalk, true);

  $('room-code-display').textContent = roomId;

  // 非ホスト: 操作UI非表示
  $('rs-cpu-row').style.display        = 'none';
  $('rs-role-section').style.display   = 'none';
  $('rs-time-section').style.display = 'none';

  renderRoomPlayers(room.players, room);
  showScreen('s-room');
});

/* プレイヤー更新（誰かが入退室・CPU増減） */
socket.on('lw:roomUpdate', ({ room }) => {
  if (room.timeConfig) G.lwTimeConfig = room.timeConfig;
  if (room.maxRounds) G.lwMaxRounds = room.maxRounds;
  if (G.roomHostId && room.host !== G.roomHostId) { G.players = room.players; G._lwN = room.players.length; G.elimination = room.elimination || G.elimination; lwApplyHostChange(room); }
  if (typeof room.hostAch === 'number' && room.hostAch !== G.hostAch) { G.hostAch = room.hostAch; lwRenderLocks(); }
  G.players     = room.players;
  G.elimination = room.elimination || G.elimination;
  renderRoleDescriptions();
  if (room.timeConfig) G.lwTimeConfig = room.timeConfig;
  if (room.maxRounds) { G.lwMaxRounds = room.maxRounds; renderLwRoundsVal(); }
  if (room.voteMode) setVoteMode(room.voteMode, true);
  if (room.teamChat) setTeamChat(room.teamChat, true);
  if (room.cpuTalk) setCpuTalk(room.cpuTalk, true);
  if (typeof room.ending === 'boolean') setEnding(room.ending, true);
  renderRoomPlayers(room.players, room);
});

/* エラー */
socket.on('lw:error', ({ message }) => { showErr(message); });

/* ゲーム開始 */
/* 👑 進行役（右上の「次へ進むボタン」を押せる人）が変わった */
const lwLeadPop = () => ({
  button: () => { const w = $('lw-host-btns'); return w && w.style.display !== 'none' && w.offsetParent ? [...w.querySelectorAll('.lw-hbtn')].find(b => b.style.display !== 'none') || null : null; },
  sample: { text: $('lw-btn-shop-done').textContent.trim(), color: '#a8781e' }, note: 'ショップなどのフェーズになったら、右上に出ます',
  sound: () => { if (window.LwAudio) LwAudio.sfx('pop'); } });
const LW_PASS_WHY = { gave: 'あなたを選んだ', dead: '脱落した', quit: 'ゲームを抜けた', left: '部屋を出た', offline: '切断した' };
socket.on('lw:leaderChange', d => {
  G.leaderId = d.id;
  if (!d.withHost) addLog(d.back ? `👑 進行役が ${d.name} に戻りました` : `👑 進行役が ${d.name} に移りました`, 'log-sys');
  if (window.HostPass) HostPass.hide();
  renderLwHostBtns();
  if (d.id !== G.myId || d.back || d.withHost || !window.HostPass) return;
  HostPass.show({ ...lwLeadPop(), who: `${d.prevHost ? 'ホスト' : '進行役'}の${d.prevName}さん`, reason: LW_PASS_WHY[d.why] || '交代した',
    alive: () => G.phase !== 'gameover' && G.phase !== 'lobby' && lwIsLeader() });
});
/* 👑 ホストそのものが移った（ホストが抜けた・切断したまま終わった）。再戦や部屋の設定もできるようになる */
socket.on('lw:hostPassed', d => {
  addLog(`👑 ホストが ${d.name} に移りました`, 'log-sys');
  if (d.id !== G.myId && d.why === 'gave' && window.LwDialog) LwDialog.toast(`👑 ホストが ${d.name}さんに変わりました`, 2800);
  if (d.id === G.myId) socket.emit('lw:hostAch', { roomId: G.roomId, achN: window.MyPage && MyPage.achN ? MyPage.achN() : 0 });   // 🔓 自分が解放した役職も使えるように
  if (d.id !== G.myId || !window.HostPass) return;
  const room = () => $('s-room').style.display !== 'none', over = () => $('gameover-modal').style.display !== 'none';
  HostPass.show({ ...lwLeadPop(), who: `ホストの${d.prevName}さん`, reason: LW_PASS_WHY[d.why] || '交代した', alive: () => G.isHost,
    ready: () => !(window.EndingFx && EndingFx.isPlaying()) && (over() || G.phase !== 'gameover'),
    host: () => over() ? 'over' : room() ? 'lobby' : lwIsLeader() ? 'lead' : 'game' });
});
socket.on('lw:gameStarted', ({ room, opening }) => {
  G.leaderId = room.leaderId || null; G.ownerId = room.ownerId || null; if (window.HostPass) HostPass.hide();
  lwResetGameClient();
  if (window.EndingFx) EndingFx.stop();
  if (typeof room.ending === 'boolean') G.ending = room.ending;
  if (window.TeamChat) TeamChat.reset();
  if (window.LwMemo) LwMemo.reset();   // 新しいゲーム：推理メモを空にする
  G.players    = room.players;
  G.round      = room.round;
  G.currentTurn= room.currentTurn;
  G.phase      = 'roleReveal';
  G.elimination = room.elimination || G.elimination;

  lwBgmTag = null;
  lwHoldBgm = true;   // 役職確認・ルール確認の間はBGMなし（ロビーBGMもここで止まる）
  showScreen('s-game');
  buildBoard();
  renderPieces(G.players);
  renderGameHeader();
  renderLwRulesBadges();
  renderPlayerList();
  // オープニング（OP・ED あり、かつルームの最初のゲーム）：見終わったらサーバーに知らせる。全員がそろうと役職が配られる
  if (opening && window.EndingFx) {
    $('role-modal').style.display = 'none';   // 役職の確認画面は、役職が届いた時に出る
    EndingFx.opening({ scene: (room.elimination || G.elimination) === 'survive' ? 'lw_survive' : 'lw_elim' })
      .then(() => socket.emit('lw:opDone', { roomId: G.roomId }));
    return;
  }
  // 役職モーダルを表示（lw:roleReveal で中身が入る）
  $('role-modal').style.display = '';
  // ルール確認モーダル・ゲームログは役職確認後に表示
});

/* 役職確認モーダルを開く */
socket.on('lw:roleReveal', (info) => {
  // オープニングのあと真っ暗で待っていたら、明るく戻して役職確認の画面を見せる
  if (window.EndingFx && EndingFx.isPlaying() && G.phase !== 'gameover') EndingFx.stop();
  // 🃏 希望を出す：先にカードを引く（役職の説明は、その下で待っている）
  if (info.deal && info.deal.mode === 'wish' && window.RoleWish) RoleWish.draw(info.deal, { icon: info.roleIcon, name: info.roleName, team: info.roleTeam === 'wolf' ? '🐺 人狼陣営' : ['fox', 'creator'].includes(info.roleTeam) ? '✨ 第三陣営' : '🏘 村人陣営', cls: info.roleTeam === 'wolf' ? 'w' : info.roleTeam === 'fox' ? 't' : '' });
  else if (window.LwAudio) LwAudio.sfx('reveal');
  G.myRole        = info.role;
  G.myRoleName    = info.roleName;
  G.myRoleIcon    = info.roleIcon;
  G.myRoleColor   = info.roleColor;
  G.myRoleDesc    = info.roleDesc;
  G.myRoleTeam    = info.roleTeam;
  G.myAbilityName = info.abilityName;
  G.myAbilityDesc = info.abilityDesc;
  G.myAsset       = info.asset;
  G.myInventory   = [];
  G.allies        = null;
  renderRoleModalAllies();
  renderLwRoleBadge();

  const modal = $('role-modal');
  modal.style.display = '';
  // 再戦時に前のゲームの「確認済み」状態が残らないよう、ボタンと進捗表示を初期状態に戻す
  $('rmc-btn').disabled = false;
  $('rmc-btn').textContent = '✅ 役職を確認しました';
  $('rmc-progress').textContent = '他のプレイヤーの確認を待っています…';

  // アイコン・名前
  $('rmc-icon').innerHTML  = info.role === 'creator' ? '<span class="cr-face"></span>' : lwEsc(info.roleIcon);
  $('rmc-name').textContent  = info.roleName;
  $('rmc-name').style.color  = info.roleColor;

  // 陣営バッジ
  const teamEl = $('rmc-team');
  teamEl.textContent  = info.roleTeam === 'wolf' ? '🐺 人狼陣営' : info.roleTeam === 'creator' ? '👑 第三陣営' : info.roleTeam === 'fox' ? '💰 第三陣営' : '🏘 村人陣営';
  teamEl.className    = `rmc-team ${['wolf', 'fox', 'creator'].includes(info.roleTeam) ? info.roleTeam : 'village'}`;

  // 説明
  $('rmc-desc').textContent = lwModeText(info.roleDesc);

  // 能力
  if (info.abilityName) {
    $('rmc-ability').style.display     = '';
    $('rmc-ability-name').textContent  = `${info.abilityName}`;
    $('rmc-ability-desc').textContent  = lwModeText(info.abilityDesc);
  } else {
    $('rmc-ability').style.display = 'none';
  }

  // モーダルカード枠の色を陣営で変える
  $('role-modal-card').style.borderColor = info.roleColor + '66';
  $('role-modal-card').style.boxShadow   = `0 0 60px ${info.roleColor}33`;

  // カウントダウン開始
  let sec = info.revealSec || 15;
  $('rmc-timer-count').textContent = sec;
  const timerInterval = setInterval(() => {
    sec--;
    if ($('rmc-timer-count')) $('rmc-timer-count').textContent = Math.max(0, sec);
    if (sec <= 0) clearInterval(timerInterval);
  }, 1000);
});

/* 仲間の人狼情報（複数人狼のときのみ・人狼ONLINEと同一仕様） */
socket.on('lw:teamReveal', (data) => {
  G.allies = data;
  renderRoleModalAllies();
});

function renderRoleModalAllies() {
  const box = $('rmc-allies');
  if (!box) return;
  const members = (G.allies && G.allies.members) ? G.allies.members.filter(m => m.name !== G.myName) : [];
  if (members.length) {
    $('rmc-allies-names').textContent = members.map(m => m.name).join('、');
    box.style.display = '';
  } else {
    box.style.display = 'none';
  }
}

/* ===== 左上の役職バッジ（タップで役職説明を表示・人狼ONLINEと同一仕様） ===== */
const LW_ROLE_TO_ABILITY = {
  seer: 'divine', detective: 'inspectAsset', werewolf: 'steal',
  lawyer: 'guardExecution', guard: 'guardAssassination',
  scammer: 'disguise', gambler: 'gamble', creator: 'sight',
};

function renderLwRoleBadge() {
  const badge = $('gh-role-badge');
  if (!badge) return;
  badge.textContent = `${G.myRoleIcon || '❓'} ${G.myRoleName || '？'}`;
  badge.className = 'gh-role-badge' + (G.myRoleTeam === 'wolf' ? ' b-wolf' : G.myRoleTeam === 'creator' ? ' b-creator' : '');
}

function toggleLwRoleTooltip() {
  const tip = $('lw-role-tooltip');
  if (!tip) return;
  if (tip.style.display === 'block') { tip.style.display = 'none'; return; }
  fillLwRoleTooltip();
  tip.style.display = 'block';
}

function fillLwRoleTooltip() {
  if (!G.myRoleName) return;
  $('lw-rt-icon').textContent = G.myRoleIcon || '❓';
  $('lw-rt-name').textContent = G.myRoleName || '不明';
  $('lw-rt-team').textContent = G.myRoleTeam === 'wolf' ? '🐺 人狼陣営' : G.myRoleTeam === 'creator' ? '👑 第三陣営' : G.myRoleTeam === 'fox' ? '💰 第三陣営' : '🏘 村人陣営';
  $('lw-rt-ability').textContent = G.myAbilityName ? `🎯 ${G.myAbilityName}` : '';
  $('lw-rt-desc').textContent = lwModeText([G.myAbilityDesc, G.myRoleDesc].filter(Boolean).join('\n\n'));

  const memo = $('lw-rt-memo'), list = $('lw-rt-memo-list');
  const abilityId = LW_ROLE_TO_ABILITY[G.myRole];
  const cfg = LW_ABILITY_UI[abilityId] || {};
  if (cfg.memo && G.abilityMemo && G.abilityMemo.length) {
    $('lw-rt-memo-label').textContent = cfg.memo;
    list.innerHTML = G.abilityMemo.map(m => `<div class="seer-row">${m}</div>`).join('');
    memo.style.display = 'block';
  } else if (G.myRole === 'priest' && G.priestMemo && G.priestMemo.length) {
    $('lw-rt-memo-label').textContent = '⛪ 懺悔メモ';
    list.innerHTML = G.priestMemo.map(m => `<div class="seer-row">${m}</div>`).join('');
    memo.style.display = 'block';
  } else {
    memo.style.display = 'none';
  }
  if (G.binoMemo.length) {   // 🔭 双眼鏡のメモは、どの役職でも下に足す
    const own = memo.style.display === 'block';
    if (!own) { $('lw-rt-memo-label').textContent = '🔭 双眼鏡メモ'; list.innerHTML = ''; memo.style.display = 'block'; }
    list.innerHTML += `${own ? '<div class="lw-rt-memo-label" style="margin-top:8px">🔭 双眼鏡メモ</div>' : ''}${G.binoMemo.map(m => `<div class="seer-row">${lwEsc(m)}</div>`).join('')}`;
  }
}

/* クリック外でツールチップを閉じる */
document.addEventListener('click', (e) => {
  const tip = $('lw-role-tooltip'), badge = $('gh-role-badge');
  if (tip && badge && tip.style.display === 'block' && !tip.contains(e.target) && !badge.contains(e.target)) {
    tip.style.display = 'none';
  }
});

/* 役職確認ボタン */
function confirmRole() {
  $('rmc-btn').disabled = true;
  $('rmc-btn').textContent = '✅ 確認済み';
  socket.emit('lw:roleConfirm', { roomId: G.roomId });
}

/* 確認人数の途中経過 */
socket.on('lw:roleRevealProgress', ({ confirmed, total }) => {
  $('rmc-progress').textContent = `${confirmed} / ${total} 人が確認しました`;
});

/* 全員確認 → ルール確認モーダルへ */
socket.on('lw:allRoleConfirmed', () => {
  if (window.RoleWish) RoleWish.stop();
  $('role-modal').style.display = 'none';
  fillRulesModal();
  $('rules-modal').style.display = '';
});

/* ルール確認モーダルの中身を今回の対戦形式・脱落設定に合わせて埋める */
function fillRulesModal() {
  $('rules-elim-title').textContent = `脱落設定：${lwElimLabel()}`;
  $('rules-elim-desc').textContent  = LW_RULES_TEXT[G.elimination] || '';
}

/* ルール確認モーダルを閉じてゲーム開始 */
function confirmRules() {
  $('rules-modal').style.display = 'none';
  lwHoldBgm = false;  // ここからゲーム中のBGMを流す
  lwShowRoundBanner(1);
  if (G.pendingMyTurnFx) setTimeout(lwMyTurnFx, 1900);
  lwScene('day', 'move');
  G.phase = 'rolling';
  renderAction();
  addLogSep('ゲーム開始');
  addLog(`全員に初期資産 1,000,000円 が配布されました`, 'log-sys');
  addLog(`あなたの役職：${G.myRoleName}`, 'log-sys');
  addLog(G.voteMode === 'count' ? '🗳️ 投票：票数のみ（誰が誰に入れたかは公開されません）' : '🗳️ 投票：記名投票（誰が誰に入れたかが公開されます）', 'log-sys');
  if (G.teamChat === 'always') addLog('🤫 仲間のチャット：いつでも（会議中も、人狼陣営だけで話せます）', 'log-sys');
  addLog('📜 役職の構成は、☰メニューでいつでも見られます', 'log-sys');
  addLog(`最初の手番: ${G.players[0]?.name}`, 'log-sys');
}

/* 手番更新 */
/* ===== ラウンド開始の演出：画面中央に「ラウンド N」を大きく表示（操作はふさがない） ===== */
function lwShowRoundBanner(round) {
  G.bannerRound = round;
  let ov = document.getElementById('lw-round-banner');
  if (!ov) {
    ov = document.createElement('div');
    ov.id = 'lw-round-banner';
    ov.style.cssText = 'position:fixed;inset:0;z-index:9400;display:flex;align-items:center;justify-content:center;pointer-events:none;opacity:0;';
    ov.innerHTML = '<div style="text-align:center;padding:22px 64px;background:linear-gradient(90deg,transparent,rgba(5,7,18,.82) 20%,rgba(5,7,18,.82) 80%,transparent);">'
      + '<div id="lw-rb-text" style="font-size:clamp(40px,8vw,96px);font-weight:900;letter-spacing:6px;color:#ffe6a0;text-shadow:0 0 36px rgba(255,170,60,.7)"></div></div>';
    document.body.appendChild(ov);
  }
  document.getElementById('lw-rb-text').textContent = `ラウンド ${round}`;
  if (window.LwAudio) LwAudio.sfx('phase');
  ov.getAnimations().forEach(a => a.cancel());
  ov.animate([
    { opacity: 0, transform: 'scale(1.4)' },
    { opacity: 1, transform: 'scale(1)', offset: 0.18 },
    { opacity: 1, transform: 'scale(1)', offset: 0.78 },
    { opacity: 0, transform: 'scale(0.96)' },
  ], { duration: 1900, easing: 'ease-out' });
}

/** 人狼行動フェーズで変わった自分の資産を、移動フェーズの始まりに反映する（増えた時は演出つき） */
function lwApplyPendingAsset() {
  if (typeof G._pendingAsset !== 'number') return;
  const from = G.myAsset, to = G._pendingAsset;
  G._pendingAsset = null;
  if (from === to) return;
  G.myAsset = to;
  renderGameHeader();
  if (typeof from !== 'number') return;
  const el = $('g-my-asset');
  if (el && window.LwEventFx) {
    el.textContent = fmt(from);
    setTimeout(() => {
      LwEventFx.asset(from, to, () => G.myAsset);
      if (to > from) {
        if (window.LwAudio) LwAudio.sfx('gain');
        lwBurst(el, ['🪙', '💴', '✨'], 16, { spread: 160, rise: 90, size: 20 });
        const box = el.closest('.gh-myasset') || el.parentElement;
        if (box) box.animate([{ transform: 'scale(1)', filter: 'brightness(1)' }, { transform: 'scale(1.18)', filter: 'brightness(1.6) drop-shadow(0 0 10px #ffd36a)' }, { transform: 'scale(1)', filter: 'brightness(1)' }], { duration: 900, easing: 'cubic-bezier(.2,1.4,.4,1)' });
      } else if (window.LwAudio) LwAudio.sfx('loss');
    }, 450);
  }
}

/* 新しいラウンドの始まり：収監中・減給中などの印を最新にする（この直後に届く lw:turnStart で描き直す） */
socket.on('lw:roundBegin', ({ players }) => { if (players) G.players = players; });
socket.on('lw:turnStart', ({ currentTurn, round, player, extraRoll, jailSkip }) => {
  if (window.RoleList && player && player.id === G.myId) RoleList.close();   // 自分の番：サイコロのボタンを隠さない
  setTimeout(lwApplyPendingAsset, 0);
  if (jailSkip) {
    // 脱落なし：収監中の人は一回休み
    G.turnToken = (G.turnToken || 0) + 1;
    G.currentTurn = currentTurn; G.round = round; G.phase = 'jailSkip'; G.rolling = false;
    showBoardView(); renderGameHeader(); renderPlayerList(); renderAction(); lwMarkTurn();
    if (round >= 2 && G.bannerRound !== round) { addLogSep(`ラウンド ${round}`); lwShowRoundBanner(round); }
    addLog(`🚔 ${player.name} は収監中のため、一回休み`, 'log-wolf');
    lwScene('day', 'move');
    if (window.RoleFx) RoleFx.jailSkip({ name: player.name, isMe: player.id === G.myId });
    return;
  }
  setTimeout(lwRefreshInventory, 0);
  setTimeout(() => { try { lwUpdateMenu(); } catch (e) { /* 無視 */ } }, 0);
  G.turnToken   = (G.turnToken || 0) + 1; // 古いdiceResult処理が後から状態を上書きしないようにする識別子
  G.currentTurn = currentTurn;
  G.round       = round;
  G.phase       = 'rolling';
  G.rolling     = false;
  showBoardView();
  renderGameHeader();
  renderPlayerList();
  renderAction();
  lwMarkTurn();
  if (round >= 2 && G.bannerRound !== round) { addLogSep(`ラウンド ${round}`); lwShowRoundBanner(round); }
  if (extraRoll) addLog(`🍀 ${player.name} がもう一度サイコロを振ります`, 'log-fate');
  else addLog(`${player.name} の手番（ラウンド ${round}）`, 'log-sys');
  lwScene('day', 'move');
  if (player.id === G.myId) { if (window.LwAudio) LwAudio.sfx('myTurn'); lwMyTurnFx(extraRoll ? '🍀 もう一度サイコロ！' : null); }
});

/* サイコロ結果
 * 「サイコロの演出 → コマの移動 → 止まったマスのイベント」の順に必ず進める。
 * マスイベント(lw:squareEvent)は、この処理(演出と移動)が終わるまで待ってから表示する。 */
let lwDicePromise = Promise.resolve();
socket.on('lw:diceResult', (d) => {
  // 万一演出が止まっても、8秒たったら次の処理（マスイベント）に進める
  lwDicePromise = Promise.race([lwHandleDiceResult(d), new Promise(r => setTimeout(r, 8000))]).catch(err => console.error(err));
});
async function lwHandleDiceResult({ playerId, dice, moveResult, fast }) {
  const myToken = G.turnToken; // この時点の手番を記録しておく
  const gen = G.gameGen;
  const p = G.players.find(q => q.id === playerId);
  addLog(`🎲 ${p?.name || '?'} → ${dice} の目`, 'log-sys');

  // ダイス表示更新
  const diceEl = $('dice-el');
  if (diceEl) diceEl.textContent = DICE_FACES[dice - 1];

  // バックグラウンドタブ等でこの処理が遅延している間に次の手番が始まっていたら、
  // 以降の画面更新（'moving'/'waiting'表示）は行わない（新しい状態を上書きしてしまうため）
  if (G.turnToken !== myToken) return;
  const srcEl = document.getElementById('dice-el');   // 自分の手番なら、パネルのサイコロの位置から飛び出させる
  const fromRect = (srcEl && srcEl.offsetParent !== null) ? srcEl.getBoundingClientRect() : null;
  G.phase = 'moving';
  renderAction();

  // 画面の中央に、立体のサイコロが転がる演出（全員の画面で同じ出目を見せる）
  // ♾️ 大人数の部屋のCPUの番は早送り：大きいサイコロは出さず、出目は右の欄とログに出す
  if (fast) { const ga = $('g-action'); if (ga) ga.innerHTML = `<div class="action-idle lw-fast">⏩ <b>${escapeHtml(p?.name || '?')}</b> ${DICE_FACES[dice - 1]} ${dice}</div>`; await sleep(150); }
  else await lwShowDice(dice, fromRect);
  if (G.turnToken !== myToken) return;

  // コマを1マスずつ動かすアニメーション
  if (moveResult) {
    await animateMove(playerId, moveResult.oldPos, moveResult.newPos, fast ? 50 : 220);
    if (G.gameGen !== gen) return;   // 途中でルームに戻った
    // ローカルのプレイヤー状態を更新
    const lp = G.players.find(q => q.id === playerId);
    if (lp) lp.position = moveResult.newPos;
    renderPieces(G.players);
    renderPlayerList();

    // マスイベントのログ表示
    const sq = SQUARES[moveResult.newPos];
    const logClass = {
      work:'log-work', fate:'log-fate', social:'log-social',
      bond:'log-bond', happen:'log-happen', start:'log-sys', goal:'log-sys'
    }[sq?.type] || 'log-sys';
    addLog(`${p?.name} が ${sq?.icon || ''} ${sq?.label || '?'} に止まりました`, logClass);
  }

  if (G.turnToken !== myToken) return; // アニメーション中に次の手番が始まっていないか再確認
  G.phase = 'waiting';
  renderAction();
}

/* ラウンド終了（全員の移動が完了） */
socket.on('lw:roundEnd', ({ round }) => {
  addLogSep(`ラウンド ${round} 終了 — 能力使用フェーズへ`);
});

/* マスイベント発生 */
socket.on('lw:squareEvent', (d) => {
  // サイコロの演出とコマの移動が終わってから、止まったマスのイベントを処理する
  const tk = G.turnToken;   // 届いた時点の手番。処理するまでに次の手番が始まっていたら、画面は上書きしない
  const gen = G.gameGen;    // 処理するまでにルームへ戻っていたら、何もしない
  lwDicePromise = lwDicePromise.then(() => { if (G.gameGen === gen) lwHandleSquareEvent(d, tk); }).catch(err => console.error(err));
  // 🐀 寄生虫に取りつかれていると、収入が少し減る（本人にだけ「体がだるい」とだけ知らせる）
  if (d && d.playerId === G.myId && d.event && d.event.drained) lwDicePromise = lwDicePromise.then(() => G.gameGen === gen && addLog('🤢 なんだか体がだるい…（いつもより稼ぎが少ない気がする）', 'log-happen'));
});
/* ================= ボード上の演出（お金・GOAL/START・自分の番） ================= */
function lwRectCenter(el) {
  if (el) { const r = el.getBoundingClientRect(); if (r.width) return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }
  const b = $('lw-view-board'); const r = b ? b.getBoundingClientRect() : { left: 0, top: 0, width: innerWidth, height: innerHeight };
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}
/** el の位置から絵文字を飛び散らせる */
function lwBurst(el, chars, count, opts) {
  const { spread = 140, rise = 90, size = 22, dur = 1100 } = opts || {};
  const c = lwRectCenter(el);
  const list = Array.isArray(chars) ? chars : [chars];
  for (let i = 0; i < count; i++) {
    const d = document.createElement('div');
    d.className = 'lw-burst';
    d.textContent = list[i % list.length];
    d.style.left = c.x + 'px'; d.style.top = c.y + 'px'; d.style.fontSize = (size * (0.7 + Math.random() * 0.6)) + 'px';
    document.body.appendChild(d);
    const ang = Math.random() * Math.PI * 2, r = spread * (0.4 + Math.random() * 0.6);
    const dx = Math.cos(ang) * r, dy = Math.sin(ang) * r * 0.6 - rise;
    d.animate([
      { transform: 'translate(-50%,-50%) scale(.3)', opacity: 0 },
      { transform: `translate(calc(-50% + ${dx * 0.6}px), calc(-50% + ${dy * 0.6}px)) scale(1.1)`, opacity: 1, offset: 0.35 },
      { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy + 70}px)) scale(.9) rotate(${Math.random() * 300 - 150}deg)`, opacity: 0 },
    ], { duration: dur + Math.random() * 400, easing: 'cubic-bezier(.2,.7,.4,1)' }).onfinish = () => d.remove();
  }
}
/** 画面の縁を一瞬だけ色づかせる */
function lwEdgeFlash(color) {
  const d = document.createElement('div');
  d.className = 'lw-edge-flash';
  d.style.boxShadow = `inset 0 0 120px 30px ${color}`;
  document.body.appendChild(d);
  d.animate([{ opacity: 0 }, { opacity: 1, offset: 0.25 }, { opacity: 0 }], { duration: 900 }).onfinish = () => d.remove();
}
/** ⑤⑥ マスイベントの演出（他人の個人イベントは金額が非公開なので、大きさで差をつけない） */
function lwSquareFx(playerId, ev) {
  const isMe = playerId === G.myId;
  const pieceEl = ev.isAll ? null : document.getElementById('piece-' + playerId);
  const known = isMe || ev.isAll;
  const big = known && Math.abs(ev.amount || 0) >= 200000;
  if (ev.squareType === 'fate') {
    lwBurst(pieceEl, ['🍀', '✨', '🍀'], 14, { spread: 150, rise: 100, size: 22 });
    return;
  }
  if (ev.squareType === 'goal' || ev.squareType === 'start') {
    if (pieceEl) { pieceEl.classList.remove('lw-shine'); void pieceEl.offsetWidth; pieceEl.classList.add('lw-shine'); setTimeout(() => pieceEl.classList.remove('lw-shine'), 1800); }
    lwBurst(pieceEl, ['⭐', '✨', '🌟'], 20, { spread: 170, rise: 110, size: 24 });
    return;
  }
  if (ev.direction === 'up') {
    lwBurst(pieceEl, ['🪙', '💰', '🪙'], big ? 24 : 10, { spread: big ? 200 : 120, size: big ? 26 : 20 });
    if (big) lwEdgeFlash('rgba(255,200,60,.45)');
  } else if (ev.direction === 'down') {
    if (known) {
      lwShake(big ? 12 : 5);
      if (big) lwEdgeFlash('rgba(255,40,60,.5)');
    }
    lwBurst(pieceEl, ['💸'], big ? 8 : 4, { spread: 80, rise: 30, size: 20 });
  }
}
/** ⑦ 自分の番：上からバナーが降りてきて、コマが跳ねる */
function lwMyTurnFx(text) {
  // ルール確認画面が出ている間は出さず、「ゲームを始める」を押した時に出す
  const rm = $('rules-modal'), ro = $('role-modal');
  if ((rm && rm.style.display !== 'none') || (ro && ro.style.display !== 'none')) { G.pendingMyTurnFx = true; return; }
  G.pendingMyTurnFx = false;
  let b = document.getElementById('lw-myturn');
  if (!b) { b = document.createElement('div'); b.id = 'lw-myturn'; document.body.appendChild(b); }
  b.textContent = text || '🎲 あなたの番です！';
  b.getAnimations().forEach(a => a.cancel());
  b.animate([
    { transform: 'translate(-50%,-120%)', opacity: 0 },
    { transform: 'translate(-50%,0)', opacity: 1, offset: 0.15 },
    { transform: 'translate(-50%,0)', opacity: 1, offset: 0.8 },
    { transform: 'translate(-50%,-120%)', opacity: 0 },
  ], { duration: 2200, easing: 'cubic-bezier(.3,1.4,.5,1)' });
  const pc = document.getElementById('piece-' + G.myId);
  if (pc && !lwReduceMotion) pc.animate([
    { transform: 'translateY(0) scale(1.25)' }, { transform: 'translateY(-14px) scale(1.35)' },
    { transform: 'translateY(0) scale(1.25)' }, { transform: 'translateY(-7px) scale(1.3)' }, { transform: 'translateY(0) scale(1.25)' },
  ], { duration: 900, easing: 'ease-out' });
  const tg = pc && !lwReduceMotion && pc.parentElement.querySelector('.lwt-n');   // 名前の札も一緒に跳ねる
  if (tg) tg.animate([0, -16, 0, -8, 0].map(y => ({ transform: `translateY(${y}px)` })), { duration: 900, easing: 'ease-out' });
}

function lwHandleSquareEvent({ playerId, playerName, event: ev, room, myAsset, playerAssets, inventory }, tk) {
  // プレイヤー状態を更新
  G.players = room.players;
  // 🤝 縁マスでアイテムをもらった（本人だけ持ち物が届く）
  if (Array.isArray(inventory)) { G.myInventory = inventory; lwRefreshInventory(); }
  // 別のウィンドウを見ている間などに処理が遅れ、もう次の手番が始まっている場合：
  // 資産とログだけ反映して、イベントカード表示で今の手番の画面（サイコロ）を上書きしない
  const stale = tk !== undefined && G.turnToken !== tk;
  if (!stale) G.phase = 'event';
  // 自分のイベント・社会イベントは金額が届き、direction は付いてこないので金額から補う
  if (!ev.direction && typeof ev.amount === 'number') ev.direction = ev.amount > 0 ? 'up' : ev.amount < 0 ? 'down' : 'flat';

  // 自分の資産を更新（playerAssets が来た場合は確実に自分のものを使う）
  const prevAsset = G.myAsset;
  if (playerAssets && G.myId in playerAssets) {
    G.myAsset = playerAssets[G.myId];
  } else if (playerId === G.myId && typeof myAsset === 'number') {
    G.myAsset = myAsset;
  }

  // ヘッダーとプレイヤー一覧を更新
  renderGameHeader();
  renderPlayerList();

  const isMe = playerId === G.myId;
  // 演出つきのカードでは、ヘッダーの資産はカードの金額が出るのに合わせて数字を動かす（それまでは前の値のまま）
  const fxCard = !!window.LwEventFx && !stale;
  const newAsset = G.myAsset;
  let onReveal = null;
  if (fxCard && typeof prevAsset === 'number' && typeof newAsset === 'number' && prevAsset !== newAsset) {
    const el = $('g-my-asset'); if (el) el.textContent = fmt(prevAsset);
    onReveal = () => LwEventFx.asset(prevAsset, newAsset, () => G.myAsset);
  }

  // 効果音（増減の方向は全員に見える情報なので、全員に鳴らす。他人のイベントは控えめに）
  // 演出つきのカードの時は、カードの方で、めくれて金額が出るタイミングに鳴らす
  if (window.LwAudio && !fxCard) {
    const sq = ev.squareType;
    const name = sq === 'social' ? 'social' : sq === 'fate' ? 'fate'
      : ev.direction === 'up' ? 'gain' : ev.direction === 'down' ? 'loss' : 'neutral';
    LwAudio.sfx(name);
  }

  if (!stale) {
    lwSquareFx(playerId, ev);
    // イベントカードを表示
    showEventCard(playerName, ev, isMe, onReveal);
  }

  // ログに記録（他人の個人イベントは金額を伏せて方向だけ表示。社会マス・自分のイベントは金額も表示）
  const showAmount = isMe || ev.isAll;
  const amtText = !showAmount ? '' : ev.amount === 0 ? '±0円'
    : ev.amount > 0 ? `+${fmt(ev.amount)}円` : `${fmt(ev.amount)}円`;
  const dirText = ev.direction === 'up' ? '↑資産増加' : ev.direction === 'down' ? '↓資産減少' : '→変化なし';
  const logCls = {
    work:'log-work', social:'log-social', happen:'log-happen',
    fate:'log-fate', bond:'log-bond', start:'log-sys', goal:'log-sys'
  }[ev.squareType] || 'log-sys';

  if (ev.gift) {
    addLog(ev.giftItem ? `🎁 ${playerName}：${ev.name}  ${ev.giftItem.icon} ${ev.giftItem.name} をもらった！（持ち物バッグに入りました）`
                       : `🎁 ${playerName}：${ev.name}  何かをもらったようだ…（中身は本人だけが知っています）`, logCls);
  } else if (ev.extraRoll || ev.luckyAgain) {
    addLog(`🍀 ${playerName}：${ev.name}  ${ev.extraRoll ? 'もう一度サイコロを振れる！' : '（もう一度振れるのは1手番に1回まで）'}`, logCls);
  } else if (ev.isAll) {
    addLog(`${ev.icon} 【社会イベント】${ev.name}  全員 ${amtText}`, logCls);
  } else {
    addLog(`${ev.icon} ${playerName}：${ev.name}  ${showAmount ? amtText : dirText}`, logCls);
  }
}

/* ===== フェーズ切替の演出：画面の中央に「◯◯フェーズに移動します」＋ 3・2・1 ===== */
const LW_TRANSITION_LABELS = {
  shop   : '🛒 ショップフェーズ',
  ability: '⚡ 能力使用フェーズ',
  council: '💬 会議フェーズ',
  vote   : '🗳️ 投票フェーズ',
  wolf   : '🐺 人狼行動フェーズ',
  move   : '🎲 移動フェーズ',
};
let lwTransTimer = null;
socket.on('lw:phaseTransition', ({ next, seconds }) => {
  hideTimer();   // 前のフェーズの残り時間を止める（残り5秒の音と「3・2・1」の音が重ならないように）
  if (window.LogMax) LogMax.collapse();  // フェーズが変わったらログの拡大を戻す
  if (lwResFx.length) lwPlayResFx();   // 結果の演出が途中で打ち切られた時など、残っていれば（切替の後に）流す
  lwNightAmbience(false);
  lwStopHowls();
  lwHideResultModal();
  closeShopModal && closeShopModal();
  let ov = document.getElementById('lw-transition');
  if (!ov) {
    ov = document.createElement('div');
    ov.id = 'lw-transition';
    ov.style.cssText = 'position:fixed;inset:0;z-index:9500;display:flex;flex-direction:column;align-items:center;justify-content:center;background:rgba(5,7,18,.78);backdrop-filter:blur(2px);color:#e8ecff;text-align:center;';
    ov.innerHTML = '<div id="lw-trans-label" style="font-size:clamp(22px,3.2vw,40px);font-weight:800;letter-spacing:2px"></div>'
      + '<div style="font-size:clamp(13px,1.6vw,18px);color:#a0b0e0;margin-top:6px">に移動します</div>'
      + '<div id="lw-trans-num" style="font-size:clamp(90px,16vw,200px);font-weight:900;line-height:1;margin-top:18px;color:#ddb0ff;text-shadow:0 0 40px rgba(150,80,255,.7)"></div>';
    document.body.appendChild(ov);
    const st = document.createElement('style');
    st.textContent = '@keyframes lwTransPop{0%{transform:scale(1.6);opacity:0}25%{opacity:1}100%{transform:scale(1);opacity:1}}';
    document.head.appendChild(st);
  }
  document.getElementById('lw-trans-label').textContent = LW_TRANSITION_LABELS[next] || 'つぎのフェーズ';
  // 昼→夜（人狼行動）は星空、夜→朝（移動）は朝焼けの背景にする
  ov.className = next === 'wolf' ? 'lw-trans-night' : next === 'move' ? 'lw-trans-morning' : '';
  ov.style.display = 'flex';
  if (lwTransTimer) clearInterval(lwTransTimer);
  let n = seconds || 3;
  const show = () => {
    const el = document.getElementById('lw-trans-num');
    el.textContent = n;
    el.style.animation = 'none'; void el.offsetWidth; el.style.animation = 'lwTransPop .8s ease-out';
    if (window.LwAudio) LwAudio.sfx('tick');
  };
  show();
  lwTransTimer = setInterval(() => {
    n--;
    if (n <= 0) { clearInterval(lwTransTimer); lwTransTimer = null; ov.style.display = 'none'; return; }
    show();
  }, 1000);
});

/* ===== STEP4 能力使用フェーズ（ラウンド全員同時・画面切替） ===== */
socket.on('lw:extendProgress', ({ count, need }) => {
  const btn = $('gh-extend-btn');
  if (!btn || G.extendDone) return;
  if (!G.extendVoted) { btn.textContent = `⏱ +60秒 ${count}/${need}`; }
  else btn.textContent = `⏱ 賛成済み ${count}/${need}`;
  if (window.LwAudio && !G.extendVoted) LwAudio.sfx('extendVote'); // 他の人が押した合図
});
socket.on('lw:timeExtended', ({ seconds }) => {
  if (!G.timerInterval) return;
  G.extendDone = true;
  G.timerRemain += seconds; G.timerTotal += seconds;
  $('gh-timer-text').textContent = G.timerRemain + 's';
  const fill = $('gh-timer-bar-fill');
  fill.style.width = Math.min(100, G.timerRemain / G.timerTotal * 100) + '%';
  if (G.timerRemain > 5) { fill.style.background = G.timerColor; $('gh-timer-box').classList.remove('urgent'); }
  lwRefreshFxCutoff(); // 延長で受付が再開する場合がある
  const btn = $('gh-extend-btn');
  if (btn) { btn.disabled = true; btn.classList.add('voted'); btn.textContent = '⏱ 延長済み'; }
  if (window.LwAudio) LwAudio.sfx('extend');
  addLog(`⏱ 過半数の賛成で時間が${seconds}秒延長されました`);
});

/* =====================================================================
 * 🛒 ショップフェーズ（移動フェーズの後・能力使用フェーズの前・30秒）
 *   右側（能力パネル・チャット欄の場所）を、まるごとショップの画面にする。
 *   左：🕶️ 闇市場（黒と紫・怪しい商人）／右：🎒 アイテム（明るい店・店員）
 *   演出：①開店（シャッター・ネオン）②店員のひと言 ③購入（金貨・SOLD・持ち物へ）④買えない時に揺れる ⑤閉店
 *   誰が何を買ったかは非公開なので、演出も音も自分の画面だけ。
 * ===================================================================== */
const LW_SHOP_LINES = {
  black: { open: ['……いい品が入ってるぜ', '見ていきな。……タダじゃないがな', 'ここで見たことは、忘れるんだな'],
           buy : ['毎度あり。……誰にも言うなよ', 'へへっ、いい目をしてる', '……使い道は、お前次第だ'],
           deny: ['……金が足りねえな', '冷やかしは帰んな'] },
  item:  { open: ['いらっしゃいませ！', '本日もお買い得ですよ！', 'ごゆっくりどうぞ！'],
           buy : ['ありがとうございました！', 'お買い上げありがとうございます！', 'またのお越しを！'],
           deny: ['申し訳ありません、お代が足りないようです…', 'ほかの品はいかがですか？'] },
};
const lwPick = a => a[Math.floor(Math.random() * a.length)];

function lwSetShopMode(on) {
  if (on && window.LogMax) LogMax.collapse();   // ショップの上にログを広げると買い物できないので戻す（ボタンも隠れる）
  const right = document.querySelector('.lwp-right');
  if (right) right.classList.toggle('shop-mode', !!on);
  const box = $('lwp-shop'); if (box) box.style.display = on ? '' : 'none';
  if (!on) G.shopOpen = false;
}
/** 持てるのは1個までのアイテム（お守り）を、もう持っているか */
const lwHoldsMax = item => !!item.single && (G.myInventory || []).includes(item.id);
/** 買えない理由（買えるなら空文字） */
function lwShopCantBuy(item) {
  const me = (G.players || []).find(p => p.id === G.myId);
  if (G.phase !== 'shop' || !G.shopOpen) return '今は買い物ができません';
  if (!me || !me.alive) return '脱落しているため買い物できません';
  if (lwAmIJailed()) return '収監中のため買い物できません';
  if (G.shopDone) return '買い物を終えています';
  if (G.shopUsedThisRound) return '今ラウンドはすでに購入済みです（1ラウンド1回まで）';
  if (lwHoldsMax(item)) return `${item.name}はもう持っています（持てるのは1個まで）`;
  if (typeof G.myAsset !== 'number' || G.myAsset < item.price) return '資産が足りません';
  return '';
}
function lwRenderShop() {
  const box = $('lwp-shop'); if (!box) return;
  const cols = ['black', 'item'].map(cat => {
    const items = LW_SHOP_ITEMS.filter(it => it.category === cat && (!it.elimOnly || G.elimination === 'elim'))
      .sort((a, b) => a.price - b.price);
    const cards = items.map(it => {
      const why = lwShopCantBuy(it);
      return `<div class="sh-card${why ? ' off' : ''}" id="sh-card-${it.id}">
        <div class="sh-ic">${it.icon}</div>
        <div class="sh-body"><div class="sh-nm">${it.name}</div><div class="sh-desc">${lwItemDesc(it)}</div></div>
        <div class="sh-side"><div class="sh-price">${fmt(it.price)}<small>円</small></div>
          <button class="sh-buy" onclick="buyShopItem('${it.id}')">${lwHoldsMax(it) ? '所持中' : '購入'}</button></div>
        <div class="sh-sold">SOLD</div>
      </div>`;
    }).join('');
    const clerk = cat === 'black'
      ? `<div class="sh-clerk"><span class="sh-face">🕶️</span><div class="sh-bubble" id="sh-bub-black"></div></div>`
      : `<div class="sh-clerk"><span class="sh-face">🧑‍💼</span><div class="sh-bubble" id="sh-bub-item"></div></div>`;
    return `<div class="sh-col sh-${cat}">
      <div class="sh-sign">${cat === 'black' ? '<span class="sh-neon">🕶️ 闇市場</span>' : '<span class="sh-lamp">🎒 アイテム</span>'}</div>
      ${clerk}<div class="sh-cards">${cards}</div></div>`;
  }).join('');
  box.innerHTML = `<div class="sh-scroll">
    <div class="sh-top"><div class="sh-title">🛒 買い物の時間です</div>
      <div class="sh-open" id="sh-open">OPEN</div>
      <div class="sh-note">購入は1ラウンド1回まで ・ 買ったアイテムは右上の「🧳 持ち物」から、アイテムごとに決まったフェーズで使えます</div></div>
    <div class="sh-cols">${cols}</div>
    <div class="sh-foot" id="sh-foot"></div></div>
    <div class="sh-shutter" id="sh-shutter"><div class="sh-shutter-txt" id="sh-shutter-txt"></div></div>`;
  lwRenderShopFoot();
}
function lwRenderShopRefresh() {
  // 状態（購入済み・お金）に合わせて、カードの灰色だけ更新する（作り直すと演出が消えるため）
  LW_SHOP_ITEMS.forEach(it => { const c = $('sh-card-' + it.id); if (c && !c.classList.contains('sold')) c.classList.toggle('off', !!lwShopCantBuy(it)); });
}
function lwRenderShopFoot() {
  const f = $('sh-foot'); if (!f) return;
  const me = (G.players || []).find(p => p.id === G.myId);
  const pr = G.shopProgress ? `（${G.shopProgress.done}/${G.shopProgress.total}人 完了）` : '';
  if (!me || !me.alive) { f.innerHTML = `<div class="sh-wait">💀 脱落しているため買い物はできません ${pr}</div>`; return; }
  if (lwAmIJailed()) { f.innerHTML = `<div class="sh-wait">🚔 収監中のため、このラウンドは買い物できません ${pr}</div>`; return; }
  f.innerHTML = G.shopDone
    ? `<div class="sh-wait">✅ 買い物を終えました。ほかの人を待っています… ${pr}</div>`
    : `<button class="sh-done" onclick="lwShopFinish()">✅ 買い物を終える ${pr}</button>`;
}
function lwShopFinish() {
  if (G.shopDone || G.phase !== 'shop') return;
  G.shopDone = true;
  socket.emit('lw:shopDone', { roomId: G.roomId });
  lwRenderShopFoot(); lwRenderShopRefresh();
}
function lwSay(cat, kind) {
  const b = $('sh-bub-' + cat); if (!b) return;
  b.textContent = lwPick(LW_SHOP_LINES[cat][kind]);
  b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
}
/* ① 開店：シャッターが上がり、闇市場のネオンが点き、アイテムの店に明かりが点く */
function lwShopOpenFx() {
  const sh = $('sh-shutter'); const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (window.LwAudio) LwAudio.sfx('shutterUp');
  if (sh) { sh.classList.add('up'); }
  setTimeout(() => {
    if (G.phase !== 'shop') return;
    lwScene('shop', 'shop');      // シャッターが開ききったら、ショップの曲（甘茶の音楽工房「おぼろ月」）
    G.shopOpen = true; lwRenderShopRefresh();
    const col = document.querySelector('.sh-black'); if (col) col.classList.add('lit');
    const col2 = document.querySelector('.sh-item'); if (col2) col2.classList.add('lit');
    if (window.LwAudio) LwAudio.sfx('neon');
    lwSay('black', 'open'); setTimeout(() => lwSay('item', 'open'), 450);
  }, reduce ? 0 : 1200);   // シャッターが上がりきる時間（0.1秒待ち＋1.1秒）に合わせる
}
/* ⑤ 閉店：残り5秒で看板が「まもなく閉店」→ 時間切れでシャッターが下りて CLOSED */
function lwShopClosingSoon() { const o = $('sh-open'); if (o) { o.textContent = 'まもなく閉店'; o.classList.add('soon'); } }
function lwShopCloseFx() {
  G.shopOpen = false; lwRenderShopRefresh();
  const o = $('sh-open'); if (o) { o.textContent = 'CLOSED'; o.classList.remove('soon'); o.classList.add('closed'); }
  const sh = $('sh-shutter'), tx = $('sh-shutter-txt');
  if (tx) tx.textContent = 'CLOSED';
  if (sh) { sh.classList.remove('up'); sh.classList.add('down'); }
  if (window.LwAudio) LwAudio.sfx('shutterDown');
}
/* ③ 購入：所持金から金貨がカードへ → SOLD → アイコンが「🧳 持ち物」へ飛んで＋1、所持金がパラパラ減る */
function lwShopPurchaseFx(itemId, fromAsset, toAsset) {
  const item = LW_SHOP_ITEMS.find(i => i.id === itemId); if (!item) return;
  const card = $('sh-card-' + itemId), money = $('g-my-asset'), bag = $('gh-inventory-chip');
  const fly = (from, to, html, ms, cls) => {
    if (!from || !to) return;
    const a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
    const el = document.createElement('div'); el.className = 'sh-fly ' + (cls || ''); el.innerHTML = html;
    el.style.left = (a.left + a.width / 2) + 'px'; el.style.top = (a.top + a.height / 2) + 'px';
    document.body.appendChild(el);
    const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
    el.animate([{ transform: 'translate(-50%,-50%) scale(1)', opacity: 1 },
                { transform: `translate(calc(-50% + ${dx * .5}px), calc(-50% + ${dy * .5 - 60}px)) scale(1.3)`, opacity: 1, offset: .5 },
                { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(.6)`, opacity: .2 }],
      { duration: ms, easing: 'cubic-bezier(.3,.1,.3,1)', fill: 'forwards' }).onfinish = () => el.remove();
  };
  for (let i = 0; i < 5; i++) setTimeout(() => fly(money, card, '🪙', 520, 'coin'), i * 70);
  if (window.LwAudio) { LwAudio.sfx('coin'); setTimeout(() => LwAudio.sfx(item.category === 'black' ? 'buyBlack' : 'buyLight'), 450); }
  setTimeout(() => {
    if (card) { card.classList.add('sold'); card.classList.add('off'); }
    lwSay(item.category, 'buy');
    fly(card, bag, item.icon, 750, 'icon');
  }, 520);
  setTimeout(() => {
    if (bag) { bag.classList.remove('sh-bump'); void bag.offsetWidth; bag.classList.add('sh-bump');
      const plus = document.createElement('span'); plus.className = 'sh-plus'; plus.textContent = '＋1'; bag.appendChild(plus); setTimeout(() => plus.remove(), 1200); }
    lwRenderShopRefresh();
  }, 1250);
  // 所持金がパラパラ減る
  if (money && typeof fromAsset === 'number' && typeof toAsset === 'number' && fromAsset !== toAsset) {
    const t0 = performance.now(), dur = 700;
    const step = now => { const k = Math.min(1, (now - t0) / dur); money.textContent = fmt(Math.round(fromAsset + (toAsset - fromAsset) * k)); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
}
/* ④ 買えない：カードが小さく揺れて「ブッ」 */
function lwShopDeny(itemId, why) {
  const card = $('sh-card-' + itemId); const item = LW_SHOP_ITEMS.find(i => i.id === itemId);
  if (card) card.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-7px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(-4px)' }, { transform: 'translateX(0)' }], { duration: 320 });
  if (window.LwAudio) LwAudio.sfx('deny');
  if (item && /資産/.test(why || '')) lwSay(item.category, 'deny');
  const f = $('sh-foot'); if (f && why) { const n = document.createElement('div'); n.className = 'sh-toast'; n.textContent = '❌ ' + why; f.prepend(n); setTimeout(() => n.remove(), 2200); }
}

socket.on('lw:shopPhaseStart', ({ round, duration }) => {
  if (window.LwAudio && !lwHoldBgm) LwAudio.scene(null);   // 移動フェーズの曲を止めて、シャッターが開ききってからショップの曲を流す
  G.phase = 'shop';
  G.shopDone = false; G.shopProgress = null; G.shopUsedThisRound = false; G.shopOpen = false;
  closeShopModal();
  hideTimer();
  showPhaseView('ph-shop');
  $('g-phase').textContent = phaseLabels.shop;
  lwSetShopMode(true);
  renderPhasePlayerList();
  lwRenderShop();
  renderLwHostBtns();
  const shopBtns = $('gh-shop-btns'); if (shopBtns) shopBtns.style.display = 'none';
  addLogSep(`🛒 ショップフェーズ（ラウンド${round}）`);
  if (duration) startTimerUI(duration, '#d9a441');
  lwShopOpenFx();
});
socket.on('lw:shopClosed', () => { if (G.phase === 'shop') { hideTimer(); lwShopCloseFx(); G.phase = 'shopClosed'; renderLwHostBtns(); } });

socket.on('lw:shopProgress', (pr) => { G.shopProgress = pr; if (G.phase === 'shop') lwRenderShopFoot(); });

socket.on('lw:abilityPhaseStart', ({ round, duration }) => {
  if (window.LwAudio) LwAudio.sfx('phase');
  lwScene('day', 'ability');
  G.phase = 'ability';
  lwSetShopMode(false);
  G.abilityInfo = null;
  G.shopOnly = false;
  G.myAbilityLocked = false;
  G.myAbilityTargetId = null; G.myAbilitySkipped = false;
  hideTimer();
  showPhaseView('ph-ability');
  $('g-phase').textContent = phaseLabels.ability;
  renderPhasePlayerList();
  renderAbilityPanel();
  renderLwHostBtns();
  updatePhaseChatAccess();
  addLogSep(`🧠 能力使用フェーズ（ラウンド${round}）`);
  addPhaseChatSep(`ラウンド${round} 能力使用フェーズ`);
  if (duration) startTimerUI(duration, '#9966dd');
});

/* 自分宛にだけ届く能力詳細 */
socket.on('lw:abilityPhase', (info) => {
  G.abilityInfo = info;
  if (G.phase === 'ability') {
    renderAbilityPanel();
    renderPhasePlayerList();
  }
});

/* 対象の選択・変更が確定した（本人のみ受信）。人狼ONLINEと同様に、押した瞬間ボタンの表示が変わる */
socket.on('lw:abilitySelected', ({ targetId, locked, closed }) => {
  if (closed) addLog('⏳ 残り5秒を切ったため、能力の受付は終了しました', 'log-sys');
  G.myAbilityTargetId = targetId;
  if (targetId) G.myAbilitySkipped = false;
  G.myAbilityLocked    = locked;
  if (G.phase === 'ability') {
    renderAbilityPanel();
    renderPhasePlayerList();
  }
});

/* ===== 🐺 人狼行動フェーズ（投票フェーズの後・毎ラウンド） ===== */
/* 人狼行動フェーズ中、8秒おきに遠くで狼が遠吠えする（左右の位置や高さはランダム） */
let lwHowlTimer = null;
function lwStartHowls() {
  lwStopHowls();
  const next = (ms) => { lwHowlTimer = setTimeout(() => {
    if (G.phase !== 'wolfAction') { lwHowlTimer = null; return; }
    if (window.LwAudio) LwAudio.sfx('howl');
    next(8000);
  }, ms); };
  next(1800);
}
function lwStopHowls() { if (lwHowlTimer) { clearTimeout(lwHowlTimer); lwHowlTimer = null; } }

socket.on('lw:wolfPhaseStart', ({ round, duration }) => {
  if (window.LwAudio) LwAudio.sfx('night');
  lwScene('night', 'wolf');
  lwNightAmbience(true);
  lwStartHowls();
  G.phase = 'wolfAction';
  G.wolfAbilityInfo = null;
  G.wolfTally = {}; G.wolfTallyBy = {}; G._wolfMarked = new Set();
  G.myWolfAbilityLocked = false;
  G.myWolfAbilityTargetId = null; G.myWolfSkipped = false;
  hideTimer();
  showPhaseView('ph-wolf');
  $('g-phase').textContent = phaseLabels.wolfAction;
  renderPhasePlayerList();
  renderWolfAbilityPanel();
  if (G_shopCategory === 'inventory') { renderShopModal(); } else { closeShopModal(); }
  const shopBtns = $('gh-shop-btns'); if (shopBtns) shopBtns.style.display = 'none';
  renderLwHostBtns();
  updatePhaseChatAccess();
  addLogSep(`🐺 人狼行動フェーズ（ラウンド${round}）`);
  addPhaseChatSep(`ラウンド${round} 人狼行動フェーズ`);
  if (duration) startTimerUI(duration, '#dd4444');
});

/* 自分宛にだけ届く人狼行動フェーズの詳細（対象の役職のみ受信） */
socket.on('lw:wolfPhase', (info) => {
  G.wolfAbilityInfo = info;
  if (G.phase === 'wolfAction') {
    renderWolfAbilityPanel();
    renderPhasePlayerList();
  }
});

/* 人狼陣営のみ受信：仲間の襲撃先の集計（襲撃先の印に使う） */
socket.on('lw:wolfTally', ({ tally, by }) => {
  G.wolfTally = tally || {}; G.wolfTallyBy = by || {};
  if (G.phase === 'wolfAction') renderPhasePlayerList();
});

socket.on('lw:wolfAbilitySelected', ({ targetId, locked, closed }) => {
  if (closed) addLog('⏳ 残り5秒を切ったため、能力の受付は終了しました', 'log-sys');
  G.myWolfAbilityTargetId = targetId;
  if (locked) G.myWolfAbilityLocked = true; // 賭けは選んだ瞬間に確定（選び直し不可）
  if (targetId) G.myWolfSkipped = false;
  if (G.phase === 'wolfAction') {
    renderWolfAbilityPanel();
    renderPhasePlayerList();
  }
});

/* ===== ⚖️ 弁護士：投票フェーズ中に並行して届く護衛先の詳細（本人のみ受信） ===== */
socket.on('lw:voteGuardPhase', (info) => {
  G.voteGuardInfo = info;
  G.myVoteGuardTargetId = null; G.myGuardSkipped = false;
  if (G.phase === 'voting') {
    renderVotePanel();
    renderPhasePlayerList();
  }
});
socket.on('lw:voteGuardSelected', ({ targetId }) => {
  G.myVoteGuardTargetId = targetId;
  if (targetId) G.myGuardSkipped = false;
  if (G.phase === 'voting') {
    renderVotePanel();
    renderPhasePlayerList();
  }
});

/* 能力使用結果（本人のみ受信） */
socket.on('lw:abilityResult', (result) => {
  if (window.LwAudio) LwAudio.sfx('ability');
  // 暗殺・賭けで自分の資産が変わった：次の移動フェーズが始まった時に、増える演出つきでヘッダーに反映する
  if (typeof result.myAsset === 'number' && result.myAsset !== G.myAsset) G._pendingAsset = result.myAsset;
  if (typeof result.isWolf === 'boolean') {
    const label = result.isWolf ? '🐺 人狼' : '🕊️ 人狼ではない';
    addLog(`🔮 占い結果：${result.targetName} は「${label}」でした`, 'log-fate');
    if (window.RoleFx) RoleFx.seer({ name: result.targetName, isWolf: result.isWolf });
    G.abilityMemo.push(lwMemoText(Object.assign({ round: G.round }, result)));
    G.seerMarks[result.targetId] = result.isWolf; renderPlayerList(); renderPhasePlayerList();
  } else if (Array.isArray(result.revealItems)) {
    const names = result.revealItems.map(i => `${i.icon}${i.name}`).join('、') || '何も持っていない';
    addLog(`🧳 持ち物調査：${result.targetName} の持ち物は ${names}`, 'log-fate');
    G.abilityMemo.push(lwMemoText(Object.assign({ round: G.round }, result)));
    if (window.RoleFx) RoleFx.detectiveItems({ name: result.targetName, items: result.revealItems });
  } else if (typeof result.revealAsset === 'number') {
    addLog(`🕵️ 調査結果：${result.targetName} の現在の資産は ${fmt(result.revealAsset)}円 でした`, 'log-fate');
    G.abilityMemo.push(lwMemoText(Object.assign({ round: G.round }, result)));
    if (window.RoleFx) RoleFx.detective({ name: result.targetName, amount: result.revealAsset });
  } else if (result.protected) {
    addLog(G.myRole === 'lawyer' ? `⚖️ ${result.targetName} を弁護しました` : `💂 ${result.targetName} を護衛しました`, 'log-sys');   // 実際に防いだ時は、別に「弁護成功」「護衛成功」が届く
  } else if (result.revived) {
    addLog(`🏥 ${result.targetName} を復活させました`, 'log-fate');
  } else if (result.treated) {
    addLog(result.refund > 0 ? `🏥 ${result.targetName} を治療して、${fmt(result.refund)}円 を取り戻してあげました` : `🏥 ${result.targetName} を治療しましたが、取り戻すお金はありませんでした`, 'log-fate');
    if (result.refund > 0) lwDoctorFx({ title: '✨ 治療成功！', sub: '失ったお金を取り戻した', who: `${result.targetName} さんに ${fmt(result.refund)}円` });
  } else if (result.stakeout) {
    addLog(`🚓 ${result.targetName} を張り込み中…（結果は夜明けにわかります）`, 'log-sys');
  } else if (result.parasite) {
    addLog(`🐀 ${result.targetName} に取りつきました（次の2ラウンド、収入の10%をもらいます）`, 'log-wolf');
    lwParasiteFx({ title: '🐀 寄生成功', sub: `${result.targetName} に取りついた…`, note: '次の2ラウンド、収入の10%をいただく' });
  } else if (result.disguised) {
    addLog(`🎭 次に占われた時、判定を「人狼ではない」と偽装します`, 'log-sys');
    if (window.RoleFx) RoleFx.disguise();
  } else if (result.win === true) {
    addLog(`🎰 賭けに成功：${result.targetName} から ${fmt(result.amount)}円 を奪いました`, 'log-wolf');
    if (window.RoleFx) RoleFx.gamble({ win: true, name: result.targetName, amount: result.amount });
  } else if (result.win === false) {
    addLog(`🎰 賭けに失敗：${fmt(result.loss)}円 を失いました`, 'log-happen');
    if (window.RoleFx) RoleFx.gamble({ win: false, loss: result.loss });
  } else if (result.blocked) {
    addLog(`🐺 暗殺失敗：${result.targetName} は何者かに守られていました`, 'log-wolf');
    lwQueueResFx(() => RoleFx.blocked({ name: result.targetName }));   // 夜明けの演出のあと、結果ウィンドウの前に流す
  } else if (typeof result.amount === 'number') {
    addLog(`🐺 暗殺成功：${result.targetName} から ${fmt(result.amount)}円 を奪いました`, 'log-wolf');
    (G._wolfSteals = G._wolfSteals || []).push({ by: null, target: result.targetName, amount: result.amount });   // 夜明けの結果ウィンドウ（人狼向け）用
    lwQueueResFx(() => RoleFx.assassinate({ name: result.targetName, amount: result.amount }));
  }
  if (G.phase === 'ability') renderAbilityPanel();
  const tip = $('lw-role-tooltip');
  if (tip && tip.style.display === 'block') fillLwRoleTooltip();
});

/* 🚓 警察官：張り込みで見つけたこと */
function lwStakeoutWhat(r) {
  const k = r.kinds || [];
  const parts = [];
  if (k.includes('attack')) parts.push('襲撃に参加していた');
  if (k.includes('rob')) parts.push('誰かのお金を奪おうとしていた');
  if (k.includes('pick')) parts.push('誰かのお金をすろうとしていた（スリは村人陣営も使えます）');
  if (k.includes('parasite')) parts.push('誰かに寄生していた');
  return parts.join('・') || '怪しい動きをしていた';
}
/* 🚓 張り込みの結果（警察官本人にだけ届く・夜明けの演出のあとに流す） */
socket.on('lw:stakeoutResult', (r) => {
  const text = r.caught ? `🚨 張り込み結果：${r.targetName} は ${lwStakeoutWhat(r)}！` : `🚓 張り込み結果：${r.targetName} に怪しい動きはなかった（${lwStakeoutRestNote(r)}）`;
  addLog(text, r.caught ? 'log-wolf' : 'log-fate');
  const memo = lwMemoText(Object.assign({ stakeoutResult: true }, r)); if (memo) G.abilityMemo.push(memo);
  lwQueueResFx(() => lwStakeoutFx(r));
});
/** 張り込みで何も出なかった時の注意（人狼でも、CTで動かない夜がある） */
function lwStakeoutRestNote(r) {
  return (r && r.mode === 'elim') ? '人狼でも、襲撃が休みの夜は動きません' : '人狼でも、能力が休み（CT中）の夜は動きません';
}
function lwStakeoutFx(r) {
  return new Promise(res => {
    if (window.LwAudio) LwAudio.sfx(r.caught ? 'reveal' : 'ability');
    const d = document.createElement('div'); d.className = 'lw-police-fx' + (r.caught ? ' caught' : '');
    d.innerHTML = `<div class="lpf-siren"><i class="r"></i><i class="b"></i></div><div class="lpf-badge">🚓</div>
      <h2>${r.caught ? '🚨 現場をおさえた！' : '張り込み終了'}</h2>
      <p>${escapeHtml(r.targetName)} は${r.caught ? escapeHtml(lwStakeoutWhat(r)) + '！' : '、怪しい動きをしなかった'}</p>${r.caught ? '' : `<p class="lpf-note">※${lwStakeoutRestNote(r)}</p>`}`;
    document.body.appendChild(d);
    setTimeout(() => { d.classList.add('out'); setTimeout(() => { d.remove(); res(); }, 500); }, 2900);
  });
}
/* 🐀 吸い取った時の小さな演出（すごろくの途中に何度も起きるので、画面をふさがない小窓） */
function lwParasiteToast(hostName, amount) {
  if (window.LwAudio) LwAudio.sfx('coin');
  const d = document.createElement('div'); d.className = 'lw-parasite-toast';
  d.innerHTML = `<span class="lpt-rat">🐀</span><span><b>+${fmt(amount)}円</b><small>${escapeHtml(hostName)} から吸い取った</small></span>`;
  document.body.appendChild(d);
  setTimeout(() => { d.classList.add('out'); setTimeout(() => d.remove(), 500); }, 2600);
}
/* 🐀 寄生虫の演出（緑の霧とネズミ） */
function lwParasiteFx({ title, sub, note }) {
  if (window.LwAudio) LwAudio.sfx('ability');
  const d = document.createElement('div'); d.className = 'lw-parasite-fx';
  const bits = Array.from({ length: 14 }, () => `<i style="left:${Math.random() * 100}%;animation-delay:${(Math.random() * .8).toFixed(2)}s">${Math.random() < .5 ? '🐀' : '🦠'}</i>`).join('');
  d.innerHTML = `<div class="lpx-fog"></div><div class="lpx-bits">${bits}</div><h2>${title}</h2><p>${sub}</p>${note ? `<div class="lpx-note">${note}</div>` : ''}`;
  document.body.appendChild(d);
  setTimeout(() => { d.classList.add('out'); setTimeout(() => d.remove(), 500); }, 2600);
}
/* 🐀 取りついた人の収入から吸い取った（寄生虫本人にだけ届く） */
socket.on('lw:parasiteGain', ({ hostName, amount, asset }) => {
  addLog(`🐀 ${hostName} の収入から ${fmt(amount)}円 を吸い取った`, 'log-wolf');
  if (typeof asset === 'number') { G.myAsset = asset; renderGameHeader(); }
  lwParasiteToast(hostName, amount);
});

/* 🏥 医者の演出（十字の光） */
function lwDoctorFx({ title, sub, who }) {
  if (window.LwAudio) LwAudio.sfx('reveal');
  const d = document.createElement('div'); d.className = 'lw-doc-fx';
  d.innerHTML = `<div class="ldf-beam"></div><div class="ldf-cross"><i></i><i></i></div><h2>${title}</h2><p>${sub}</p>${who ? `<div class="ldf-who">${who}</div>` : ''}`;
  document.body.appendChild(d);
  setTimeout(() => { d.classList.add('out'); setTimeout(() => d.remove(), 500); }, 2800);
}
/* 🏥 蘇生：全員の画面に演出（誰が医者かは伏せる） */
socket.on('lw:revived', ({ targetId, name }) => {
  const p = (G.players || []).find(q => q.id === targetId); if (p) p.alive = true;
  const me = targetId === G.myId;
  addLog(me ? '✨ 奇跡の生還！ あなたは復活しました。もう一度ゲームに参加できます' : `✨ 奇跡の生還！ ${name} が復活しました`, 'log-fate');
  if (me) lwDoctorFx({ title: '✨ あなたは復活した！', sub: '医者の治療で、霊界から戻ってきた', who: 'もう一度、ゲームに参加できます' });
  else lwDoctorFx({ title: '✨ 奇跡の生還！', sub: '医者の治療で、脱落した仲間が戻ってきた', who: `${name} さんが復活しました` });
  renderPlayerList(); renderPhasePlayerList();
});
/* 🏥 治療された本人にだけ届く */
socket.on('lw:treated', ({ amount, asset }) => {
  addLog(`🏥 誰かの治療で、失ったお金のうち ${fmt(amount)}円 が戻ってきた`, 'log-fate');
  if (typeof asset === 'number') G._pendingAsset = asset;
  lwDoctorFx({ title: '🏥 治療を受けた！', sub: '誰かが、失ったお金の一部を取り戻してくれた', who: `+${fmt(amount)}円` });
});
/* 神父：処刑された直後、その人が人狼かどうかをこっそり教えてもらえる（本人のみ受信） */
socket.on('lw:priestReveal', (pv) => {
  const { targetName, isWolf } = pv;
  G.priestMarks[pv.targetId] = pv; G.priestMemo.push(lwPriestMemoText(pv));   // プレイヤー欄の印・役職バッジの懺悔メモに残す
  renderPlayerList(); renderPhasePlayerList();
  addLog(`⛪ 懺悔：${lwExecWord()}を受けた ${targetName} は ${isWolf ? '🐺 人狼でした' : '🕊️ 人狼ではありませんでした'}`, 'log-fate');
  lwQueueResFx(() => RoleFx.priest({ name: targetName, isWolf, survive: G.elimination === 'survive' }));   // 夜明け・処刑の演出のあと、結果ウィンドウの前に流す
});

/* ショップ：アイテム購入結果（本人のみ受信。誰が何を買ったかは他人には非公開） */
socket.on('lw:itemResult', (result) => {
  if (result && result.error) {
    const msg = {
      insufficient_funds: '資産が足りません',
      invalid_target: '対象を選び直してください',
      invalid_actor: '今は行動できません',
      invalid_item: 'このルールでは利用できません',
      purchase_limit: '今ラウンドはすでに購入済みです（1ラウンド1回まで）',
      already_owned: 'もう持っています（持てるのは1個まで）',
      not_owned: 'そのアイテムは持っていません',
      wrong_phase: '今のフェーズでは使えません',
      passive_item: 'このアイテムは持っているだけで効果があります（使う必要はありません）',
      closing: '残り5秒を切ったため、使えません',
      jailed: '収監中のため、使えません',
    }[result.error] || '操作に失敗しました';
    const box = $('lwp-shop-result');
    if (box) box.innerHTML = `<div class="lwp-shop-result err">❌ ${msg}</div>`;
    if (G.phase === 'shop' && G._lastBuyId) lwShopDeny(G._lastBuyId, msg);
    return;
  }
  const prevAsset = G.myAsset;
  if (!(result && result.purchased && G.phase === 'shop') && window.LwAudio) LwAudio.sfx(result && result.purchased ? 'coin' : 'item');
  if (typeof result.asset === 'number') G.myAsset = result.asset;
  if (Array.isArray(result.inventory)) G.myInventory = result.inventory;
  renderGameHeader();

  const box = $('lwp-shop-result');
  let msgHtml = '';

  if (result.purchased) {
    // 購入のみ（持ち物バッグに追加された。効果はまだ発動していない）
    G.shopUsedThisRound = true;
    lwUpdateShopGlow();
    if (G.phase === 'shop') lwShopPurchaseFx(result.itemId, prevAsset, G.myAsset);
    addLog(`${result.itemIcon} ${result.itemName} を購入し、持ち物バッグに入れました`, 'log-sys');
    const bought = LW_SHOP_ITEMS.find(i => i.id === result.itemId) || {};
    msgHtml = `✅ ${result.itemName} を購入しました（${bought.passive ? '持っているだけで効果があります' : `持ち物バッグから使えます。使えるフェーズ：${lwItemPhaseText(bought)}`}）`;
  } else if (result.revealRole) {
    addLog(`${result.itemIcon} ${result.itemName}：${result.targetName} の役職は「${result.revealRoleIcon} ${result.revealRole}」でした`, 'log-fate');
    G.binoMemo.push(lwBinoMemoText(Object.assign({ round: G.round }, result)));
    { const t = $('lw-role-tooltip'); if (t && t.style.display === 'block') fillLwRoleTooltip(); }
    if (window.RoleFx) { closeShopModal(); RoleFx.binoculars({ name: result.targetName, roleIcon: result.revealRoleIcon, roleName: result.revealRole }); }
    msgHtml = `✅ ${result.targetName} の役職は「${result.revealRoleIcon} ${result.revealRole}」でした`;
  } else if (result.itemId === 'pickpocket') {
    if (window.RoleFx) { closeShopModal(); RoleFx.pickpocket({ name: result.targetName, amount: result.amount, blocked: !!result.blocked }); }
    if (result.blocked) {
      addLog(`${result.itemIcon} ${result.itemName}：${result.targetName} は資産ロックを持っていて失敗しました`, 'log-happen');
      msgHtml = `❌ ${result.targetName} は資産ロックを持っていて失敗しました`;
    } else {
      addLog(`${result.itemIcon} ${result.itemName}：${result.targetName} から ${fmt(result.amount)}円 盗みました`, 'log-wolf');
      msgHtml = `✅ ${result.targetName} から ${fmt(result.amount)}円 盗みました`;
    }
  } else if (result.selfEffect) {
    const eff = { savingsPlan: '次に仕事マスに止まった時の収入が1.5倍になります', voteBoost: 'この投票で、あなたの票は2票分になります',
                  voteShield: 'この投票で、あなたへの票が1票減ります', forgedPassport: '次に占われても「市民」と判定されます' }[result.itemId] || '効果が発動します';
    addLog(`${result.itemIcon} ${result.itemName} を使用しました：${eff}`, 'log-sys');
    msgHtml = `✅ ${result.itemName} を使用しました（${eff}）`;
    if (window.RoleFx) { closeShopModal(); RoleFx.itemUse({ itemId: result.itemId, icon: result.itemIcon, name: result.itemName, effect: eff }); }
  }
  if (box && msgHtml) box.innerHTML = `<div class="lwp-shop-result">${msgHtml}</div>`;
  if (G_shopCategory) renderShopModal();
});

/* 誰かが能力を使った（公開・詳細は秘匿） */
socket.on('lw:abilityUsed', ({ playerName }) => {
  addLog(`🧠 ${playerName} が能力を使用しました`, 'log-sys');
});

/* 脱落あり：夜の襲撃結果（全員に公開。誰が襲撃・護衛したかは伏せる） */
/* ===== 結果モーダル（投票結果・襲撃結果） ===== */
let lwResTimer = null;
/* ================= 演出（処刑・襲撃・夜明け・勝敗） ================= */
const lwReduceMotion = (() => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } })();
const lwWait = ms => new Promise(r => setTimeout(r, ms * (window.MyPage ? MyPage.fxScale() : 1)));   // マイページ「演出を短めに」で短くなる
function lwDramaLayer() {
  let el = document.getElementById('lw-drama');
  if (!el) { el = document.createElement('div'); el.id = 'lw-drama'; document.body.appendChild(el); }
  return el;
}
function lwDramaClear() { const el = document.getElementById('lw-drama'); if (el) { el.innerHTML = ''; el.className = ''; } }
/** 画面を揺らす（動きを減らす設定の人には揺らさない） */
function lwShake(strength) {
  if (lwReduceMotion) return;
  const root = $('s-game'); if (!root) return;
  const d = strength || 10;
  root.animate([
    { transform: 'translate(0,0)' }, { transform: `translate(${-d}px,${d / 2}px)` }, { transform: `translate(${d}px,${-d / 2}px)` },
    { transform: `translate(${-d / 2}px,${-d / 3}px)` }, { transform: `translate(${d / 3}px,${d / 3}px)` }, { transform: 'translate(0,0)' },
  ], { duration: 450, easing: 'ease-out' });
}

/** ① 処刑の瞬間：暗転 →「投票の結果…」→ 名前を1文字ずつ → 揺れと重い音 */
async function lwDramaExecute({ executed, blocked, lawyer, charm, name, survive, penalty }) {
  const tk = ++lwDramaToken;
  const L = lwDramaLayer();
  L.className = 'on exec';
  L.innerHTML = '<div class="ld-center"><div class="ld-pre">投票の結果……</div><div class="ld-name" id="ld-name"></div><div class="ld-verdict" id="ld-verdict"></div></div>';
  if (window.LwAudio) LwAudio.sfx('phase');
  await lwWait(900); if (tk !== lwDramaToken) return false;
  const nameEl = document.getElementById('ld-name');
  const text = name || (survive ? '罰則なし' : '処刑なし');
  nameEl.style.setProperty('--nl', Math.max(4,[...String(text)].reduce((a,c)=>a+(/[WMwm@]/.test(c)?1:c.charCodeAt(0)<256?.66:c.length>1?1.3:1),0)));   // 名前の長さ（スマホで1行に入る大きさにする）
  for (const ch of [...text]) {
    nameEl.textContent += ch;
    if (window.LwAudio) LwAudio.sfx('tick');
    await lwWait(110); if (tk !== lwDramaToken) return false;
  }
  await lwWait(250); if (tk !== lwDramaToken) return false;
  const v = document.getElementById('ld-verdict');
  if (executed) {
    v.textContent = survive ? `罰則 ── 前科${penalty ? penalty.level : ''}` : '処刑 ── 脱落';
    v.className = 'ld-verdict bad';
    L.classList.add('flash');
    lwShake(12);
    if (window.LwAudio) LwAudio.sfx('execute');
  } else if (blocked && lawyer && window.RoleFx) {
    // 弁護士の弁護で免れた：天秤が守る側へ傾く（弁護士が誰かは出さない）
    L.classList.add('lawyer');
    v.insertAdjacentHTML('beforebegin', RoleFx.scalesSvg());
    v.textContent = survive ? '……罰則を免れた！' : '……処刑を免れた！';
    v.className = 'ld-verdict good';
    v.insertAdjacentHTML('afterend', '<div class="ld-sub">弁護士の弁護が認められました</div>');
    if (window.LwAudio) LwAudio.sfx('guard');
    await lwWait(900); if (tk !== lwDramaToken) return false;   // 天秤がゆれ終わるまで少し長く見せる
  } else if (blocked && charm) {
    // お守りで免れた：四つ葉のお守りが光って砕ける
    L.classList.add('charm');
    v.insertAdjacentHTML('beforebegin', '<div class="ld-charm"><i>🍀</i>' + Array.from({ length: 10 }, (_, i) => `<b style="--a:${i * 36}deg"></b>`).join('') + '</div>');
    v.textContent = survive ? '……罰則を免れた！' : '……処刑を免れた！';
    v.className = 'ld-verdict good';
    v.insertAdjacentHTML('afterend', '<div class="ld-sub">お守りが身代わりになりました</div>');
    if (window.LwAudio) LwAudio.sfx('guard');
    await lwWait(900); if (tk !== lwDramaToken) return false;
  } else if (blocked) {
    v.textContent = survive ? '……罰則を免れた！' : '……処刑を免れた！';
    v.className = 'ld-verdict good';
    if (window.LwAudio) LwAudio.sfx('guard');
  } else {
    v.textContent = survive ? '今回は誰も罰則を受けなかった' : '今回は誰も処刑されなかった';
    v.className = 'ld-verdict';
    if (window.LwAudio) LwAudio.sfx('neutral');
  }
  await lwWait(1100); if (tk !== lwDramaToken) return false;
  lwDramaClear();
  return true;
}

/** ②③ 襲撃の爪あと → 夜明け */
async function lwDramaDawn({ victim, names, survive }) {
  const tk = ++lwDramaToken;
  const L = lwDramaLayer();
  if (victim) {
    L.className = 'on night';
    L.innerHTML = '<div class="ld-claw"><i></i><i></i><i></i></div>';
    if (window.LwAudio) LwAudio.sfx('attack');
    lwShake(14);
    await lwWait(1000); if (tk !== lwDramaToken) return false;
  }
  L.className = 'on dawn ' + (victim ? 'blood' : 'calm');
  if (survive) {
    // 脱落なし：襲われた人の名前と、こぼれ落ちる金貨／何もなければ小鳥と朝の光
    const coins = victim ? Array.from({ length: 22 }, () => `<i style="left:${(20 + Math.random() * 60).toFixed(1)}%;animation-delay:${(0.4 + Math.random() * 0.9).toFixed(2)}s;animation-duration:${(1.4 + Math.random() * 0.8).toFixed(2)}s">${Math.random() < .7 ? '🪙' : '💴'}</i>`).join('') : '';
    const birds = victim ? '' : Array.from({ length: 4 }, (_, i) => `<b style="top:${18 + i * 9}%;animation-delay:${(0.2 + i * 0.35).toFixed(2)}s">🐦</b>`).join('');
    L.innerHTML = `<div class="ld-sun"></div>${victim ? '' : '<div class="ld-rays"></div>'}<div class="ld-coins">${coins}</div><div class="ld-birds">${birds}</div>
      <div class="ld-center"><div class="ld-pre">夜が明けました……</div>${victim
        ? `<div class="ld-name" style="font-size:30px">${(names || []).map(lwEsc).join('・')}</div><div class="ld-verdict bad">人狼に襲われ、資産を奪われた</div>`
        : '<div class="ld-verdict good">昨夜は何も起きなかった</div>'}</div>`;
    if (window.LwAudio) LwAudio.sfx(victim ? 'steal' : 'guard');
    await lwWait(victim ? 2300 : 2100); if (tk !== lwDramaToken) return false;
    lwDramaClear();
    return true;
  }
  L.innerHTML = '<div class="ld-sun"></div><div class="ld-center"><div class="ld-pre">夜が明けました……</div></div>';
  if (window.LwAudio && !victim) LwAudio.sfx('guard');
  await lwWait(1700); if (tk !== lwDramaToken) return false;
  lwDramaClear();
  return true;
}

/** ② 夜の雰囲気（人狼行動フェーズ中ずっと：画面の縁を赤黒く・霧が流れる） */
function lwNightAmbience(on) {
  let el = document.getElementById('lw-night-fx');
  if (!el) { el = document.createElement('div'); el.id = 'lw-night-fx'; el.innerHTML = '<div class="nf-fog a"></div><div class="nf-fog b"></div>'; document.body.appendChild(el); }
  el.classList.toggle('on', !!on);
}

/** ④ 勝敗の発表：人狼陣営＝赤い月と遠吠え／村人陣営＝光と紙吹雪 */
async function lwDramaVictory(teamWinner, opt = {}) {
  const tk = ++lwDramaToken;
  const L = lwDramaLayer();
  if (teamWinner === 'fox') return lwDramaRichfox(tk, L, opt);
  if (teamWinner === 'creator') { lwDramaClear(); return CreatorShow.title(); }   // 👑
  if (teamWinner === 'wolf') {
    L.className = 'on win-wolf';
    L.innerHTML = '<div class="ld-moon"></div><div class="ld-center"><div class="ld-title wolf">🐺 人狼陣営の勝利</div></div>';
    if (window.LwAudio) { LwAudio.sfx('howl'); setTimeout(() => LwAudio.sfx('howl'), 900); }
  } else if (teamWinner === 'village') {
    L.className = 'on win-village';
    const conf = Array.from({ length: 70 }, () => {
      const c = ['#ffd75e', '#ff7a7a', '#7ad0ff', '#9dff8a', '#e0a0ff'][Math.floor(Math.random() * 5)];
      return `<i style="left:${Math.random() * 100}%;background:${c};animation-delay:${(Math.random() * 1.2).toFixed(2)}s;animation-duration:${(2 + Math.random() * 1.5).toFixed(2)}s;transform:rotate(${Math.floor(Math.random() * 360)}deg)"></i>`;
    }).join('');
    L.innerHTML = `<div class="ld-rays"></div><div class="ld-confetti">${conf}</div><div class="ld-center"><div class="ld-title village">🏘 村人陣営の勝利</div></div>`;
    if (window.LwAudio) LwAudio.sfx('villageWin');   // ファンファーレと鐘
  } else {
    L.className = 'on exec';
    L.innerHTML = '<div class="ld-center"><div class="ld-title">🤝 引き分け</div></div>';
  }
  await lwWait(3000); if (tk !== lwDramaToken) return false;
  lwDramaClear();
  return true;
}

/** 💰 成金キツネの勝利：本来の勝者の発表 → 金貨の雨が降ってきて、勝利を横取り */
async function lwDramaRichfox(tk, L, { stolenFrom, foxName }) {
  const was = stolenFrom === 'wolf' ? '🐺 人狼陣営の勝利' : stolenFrom === 'village' ? '🏘 村人陣営の勝利' : '🤝 引き分け';
  L.className = 'on win-fox';
  const coins = Array.from({ length: 60 }, () => `<i style="left:${Math.random() * 100}%;animation-delay:${(Math.random() * 1.6).toFixed(2)}s;animation-duration:${(1.6 + Math.random() * 1.4).toFixed(2)}s;font-size:${18 + Math.random() * 22 | 0}px">${Math.random() < .7 ? '🪙' : '💴'}</i>`).join('');
  L.innerHTML = `<div class="lf-was">${was}…？</div><div class="lf-coins">${coins}</div><div class="lf-glow"></div>
    <div class="ld-center"><div class="lf-fox">🦊</div><div class="ld-title fox">💰 成金キツネの勝利</div><div class="lf-sub">${foxName ? escapeHtml(foxName) + ' が' : ''}勝利を横取りした！</div></div>`;
  if (window.LwAudio) LwAudio.sfx('heartbeat');
  await lwWait(1300); if (tk !== lwDramaToken) return false;
  L.classList.add('steal');                       // 本来の勝者の文字にひびが入って吹き飛ぶ → 金貨の雨
  if (window.LwAudio) { LwAudio.sfx('coin'); setTimeout(() => LwAudio.sfx('coin'), 250); setTimeout(() => LwAudio.sfx('foxWin'), 500); }
  await lwWait(3400); if (tk !== lwDramaToken) return false;
  lwDramaClear();
  return true;
}

/** 🔌 結果ウィンドウの中身を覚えておく（再読み込みで戻ってきた時に、もう一度出すため） */
function lwSaveResult(kind, header, html) { try { sessionStorage.setItem('lwLastResult', JSON.stringify({ roomId: G.roomId, round: G.round, kind, header, html })); } catch (e) { /* 無視 */ } }
function lwShowResultModal(kind, header, html, late) {
  if (!late && !G._resRestoring) lwSaveResult(kind, header, html);
  const card = $('res-card');
  card.className = 'role-modal-card res-card ' + kind;
  card.style.animation = 'none'; void card.offsetWidth; card.style.animation = '';
  $('res-header').textContent = header;
  $('res-body').innerHTML = html;
  const me = G.players.find(p => p.id === G.myId);
  const canAck = (me && me.alive && !(G.elimination === 'survive' && G.myAsset === 0)) || !!G.ackMe;
  $('res-btn').style.display = canAck && !late ? '' : 'none';
  // 遅れて表示：もう次のフェーズに進んでいるので、5秒で自動で閉じる（クリックでもすぐ閉じる）
  const lateEnd = late ? Date.now() + 5000 : 0;
  $('result-modal').onclick = late ? (() => lwHideResultModal()) : null;
  $('res-btn').disabled = false;
  $('res-btn').textContent = '✅ 確認しました';
  $('res-progress').textContent = !late && lwAckInfo && lwAckInfo.total ? `${lwAckInfo.done || 0} / ${lwAckInfo.total} 人が確認しました` : '';
  $('result-modal').style.display = '';
  // 自動で進むまでの残り秒数（サーバーの締め切りから逆算。演出の分だけ短くなる）
  const tick = () => {
    const left = lateEnd ? Math.ceil((lateEnd - Date.now()) / 1000) : lwAckInfo ? Math.ceil((lwAckInfo.endAt - Date.now()) / 1000) : 10;
    $('res-timer').textContent = Math.max(0, left);
    if (lateEnd && left <= 0) { lwHideResultModal(); return; }
    if (left <= -3) lwHideResultModal(); // 念のため：締め切りを過ぎても残っていたら閉じる（画面が止まったままにならないように）
  };
  tick();
  if (lwResTimer) clearInterval(lwResTimer);
  lwResTimer = setInterval(tick, 250);
}
let lwAckInfo = null;
let lwDramaToken = 0;
let lwResSeq = 0;
/* 処刑・夜明けの結果と一緒に届く「本人だけの演出」（神父の懺悔〈処刑のみ〉・護衛成功・襲撃失敗・お守り・弁護成功）。
 * 結果ウィンドウの上で流すと、他の人が確認を押して次のフェーズへ進んだ時に途中で切れてしまうので、
 * 処刑・夜明けの演出のあと、結果ウィンドウの前に順番に流す（本人が確認するまでサーバーは待つ）。 */
let lwResFx = [];
function lwQueueResFx(fn) { if (window.RoleFx) lwResFx.push(fn); }
async function lwPlayResFx() {
  while (lwResFx.length) { const f = lwResFx.shift(); try { await f(); } catch (e) { /* 無視 */ } }
}
/* 結果に届いた本人だけの演出 → 自分が脱落した演出 → 結果ウィンドウ。その間に次のフェーズへ進んでいたら、古いウィンドウは出さない */
function lwAfterMyDeath(ok, died) {
  if (!ok || ok === 'late') return ok;   // late：前の演出の間に、次のフェーズへ進んでいた
  const s = lwResSeq;
  if (!died || !window.RoleFx) {
    if (!lwResFx.length) return true;
    return lwPlayResFx().then(() => s === lwResSeq ? true : (G.phase === 'gameover' ? false : 'late'));
  }
  // 演出の間に次のフェーズへ進んでいたら「遅れて表示」（数秒で自動で閉じる）。ゲーム終了なら出さない
  return lwPlayResFx().then(() => RoleFx.myDeath({ title: 'あなたは脱落しました' })).then(() => s === lwResSeq ? true : (G.phase === 'gameover' ? false : 'late'));
}
function lwHideResultModal() {
  lwResSeq++;
  lwDramaToken++;   // 再生中の演出の続き（ウィンドウ表示）を取り消す
  lwDramaClear();
  if (lwResTimer) { clearInterval(lwResTimer); lwResTimer = null; }
  const m = $('result-modal'); if (m) m.style.display = 'none';
}
function lwResultAck() {
  $('res-btn').disabled = true;
  $('res-btn').textContent = '✅ 確認済み';
  socket.emit('lw:resultAck', { roomId: G.roomId });
}
socket.on('lw:resultAckStart', ({ seconds, total }) => {
  lwAckInfo = { endAt: Date.now() + seconds * 1000, total, done: 0 };
  if ($('result-modal').style.display !== 'none')
    $('res-progress').textContent = total ? `0 / ${total} 人が確認しました` : '';
});
socket.on('lw:resultAckProgress', ({ done, total }) => {
  if (lwAckInfo) lwAckInfo.done = done;
  $('res-progress').textContent = `${done} / ${total} 人が確認しました`;
});
const lwEsc = t => String(t).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));

socket.on('lw:attackResult', ({ room, none, blocked, victimId, victimName, notes, shows }) => {
  G.ackMe = false;
  hideTimer();   // 人狼行動フェーズの残り時間は、もう数えない
  if (room) { G.players = room.players; renderPlayerList(); renderPhasePlayerList(); }
  if (none) {
    addLog('🌙 昨夜は襲撃がありませんでした', 'log-sys');
  } else if (blocked) {
    addLog('🌙 襲撃は防がれました。誰も脱落しませんでした', 'log-fate');
  } else {
    addLog(`🌙 襲撃の犠牲者：${victimName} が脱落しました`, 'log-wolf');
  }
  const msg = none ? '昨夜は襲撃がありませんでした' : blocked ? '襲撃は防がれました' : `${victimName} が襲撃され、脱落しました`;
  {
    const isMe = victimId === G.myId && !none && !blocked;
    G.ackMe = isMe; // 脱落したばかりの本人も結果ウィンドウで確認できる
    const html = (blocked   // 防いだのが護衛かお守りかは出さない（見た目も同じにする）
      ? `<div class="res-icon">🛡️</div><div class="res-main">襲撃は防がれました</div>
         <div class="res-sub">誰も脱落しませんでした。</div>`
      : none
      ? `<div class="res-icon">🌅</div><div class="res-main">平和な朝でした</div>
         <div class="res-sub">昨夜は襲撃がありませんでした。<br>誰も脱落しませんでした。</div>`
      : `<div class="res-icon">🐺</div><div class="res-main"><b>${lwEsc(victimName)}</b> が<br>人狼に襲撃され、脱落しました</div>
         <div class="res-sub">夜が明けました…</div>${isMe ? '<div class="res-me">☠️ あなたは脱落しました</div>' : ''}`) + LwCreator.notes(notes);   // 👑 だれかがよみがえった
    (notes || []).forEach(t => addLog('🌙 ' + t, 'log-fate'));
    lwSaveResult('night', '🌙 夜が明けました', html);   // 演出の途中で再読み込みしても、結果を出し直せるように先に覚えておく
    lwDramaDawn({ victim: !(none || blocked) })
      .then(ok => LwCreator.shows(ok, shows, 'rise'))
      .then(ok => lwAfterMyDeath(ok, isMe))
      .then(ok => { if (ok) lwShowResultModal('night', '🌙 夜が明けました', html, ok === 'late'); });
  }
  const panel = $('lwp-action');
  if (panel) panel.innerHTML = `<div class="ap-title lwp-title-wolf">🌙 襲撃結果</div>
    <div class="ap-info">${msg}</div><div class="ap-info" style="margin-top:6px">次のラウンドへ進みます…</div>`;
});

/* 人狼陣営のみ受信：襲撃が防がれた（護衛かお守りかは知らされない） */
socket.on('lw:attackBlocked', ({ targetName }) => {
  addLog(`🐺 襲撃失敗：${targetName} は何者かに守られていました`, 'log-wolf');
  lwQueueResFx(() => RoleFx.blocked({ name: targetName }));
});

/* 🐺 仲間の人狼の暗殺の結果（行動した本人以外の人狼陣営が受信） */
socket.on('lw:allySteal', ({ byName, targetName, amount, blocked }) => {
  if (blocked) {
    addLog(`🐺 仲間の ${byName} の暗殺は失敗：${targetName} は何者かに守られていました`, 'log-wolf');
    lwQueueResFx(() => RoleFx.blocked({ name: targetName }));
  } else {
    addLog(`🐺 仲間の ${byName} が ${targetName} から ${fmt(amount)}円 を奪いました`, 'log-wolf');
    (G._wolfSteals = G._wolfSteals || []).push({ by: byName, target: targetName, amount });   // 夜明けの結果ウィンドウ（人狼向け）用
    lwQueueResFx(() => RoleFx.assassinate({ name: targetName, amount, by: byName }));
  }
});

/* お守りが襲撃の身代わりになった（本人のみ受信） */
socket.on('lw:charmSaved', (d) => {
  if (d && Array.isArray(d.inventory)) { G.myInventory = d.inventory; lwRefreshInventory(); }
  if (d && d.mode === 'vote') {
    // 処刑・罰則の身代わり（投票の演出のあと、結果ウィンドウの前に流す）
    const survive = G.elimination === 'survive';
    lwQueueResFx(() => RoleFx.charm({ vote: true, survive }));
    addLog(`🍀 お守りが身代わりになり、${survive ? '罰則' : '処刑'}を免れました！（お守りを1個使いました）`, 'log-fate');
    return;
  }
  if (d && d.mode === 'survive') {
    // 脱落なし：暗殺の身代わり（夜明けの演出のあと、結果ウィンドウの前に流す）
    if (window.RoleFx) lwQueueResFx(() => RoleFx.charm({ survive: true })); else if (window.LwAudio) LwAudio.sfx('guard');
    addLog('🍀 お守りが身代わりになり、資産を奪われずにすみました！', 'log-fate');
    return;
  }
  lwQueueResFx(() => RoleFx.charm());
  addLog('🍀 お守りが身代わりになり、襲撃から生還しました！', 'log-fate');
});

/* 弁護士：処刑を阻止した（本人のみ受信） */
socket.on('lw:lawyerSuccess', ({ targetName }) => {
  addLog(`⚖️ 弁護成功：${targetName} の${lwExecWord()}を阻止しました！`, 'log-fate');
  lwQueueResFx(() => RoleFx.lawyer({ name: targetName, survive: G.elimination === 'survive' }));
});

/* 弁護士に守られて、処刑・罰則を免れた（守られた本人のみ受信。弁護士が誰かは届かない） */
socket.on('lw:lawyerSaved', () => {
  addLog(`⚖️ 弁護士の弁護で、あなたへの${lwExecWord()}が取り消されました！`, 'log-fate');
  lwQueueResFx(() => RoleFx.lawyerSaved({ survive: G.elimination === 'survive' }));
});

/* スリにあった（本人のみ受信） */
socket.on('lw:pickpocketed', ({ amount, asset }) => {
  if (typeof asset === 'number') { G.myAsset = asset; renderGameHeader(); renderPlayerList(); }
  addLog(`👛 何者かに財布をすられ、${fmt(amount)}円 を盗まれました…`, 'log-happen');
  if (window.RoleFx) RoleFx.pickpocketed({ amount });
});
/* 資産ロックがスリを防いだ（本人のみ受信） */
socket.on('lw:lockSaved', ({ inventory }) => {
  if (Array.isArray(inventory)) { G.myInventory = inventory; lwRefreshInventory(); }
  addLog('🔒 資産ロックが、何者かのスリを防ぎました！（資産ロックを1個使いました）', 'log-fate');
  if (window.RoleFx) RoleFx.lockSaved();
});
/* 偽装（詐欺師の能力・偽造パスポート）で、正体を見破られずに済んだ（本人のみ受信） */
socket.on('lw:disguiseUsed', (d) => {
  addLog(d && d.passport ? '🛂 偽造パスポートが役に立ちました：何者かに調べられましたが、「市民」に見せかけました（1個使いました・このゲームではもう効きません）'
                         : '🎭 偽装が役に立ちました：何者かに調べられましたが、「市民」に見せかけました', 'log-fate');
  if (window.RoleFx) RoleFx.disguiseUsed();
});
/* お守りなどで持ち物が減った（本人のみ受信） */
socket.on('lw:inventoryUpdate', ({ inventory }) => { if (Array.isArray(inventory)) { G.myInventory = inventory; lwRefreshInventory(); } });

/* 警備員：護衛が成功した（本人のみ受信） */
socket.on('lw:guardSuccess', ({ targetName }) => {
  // 夜明けの演出のあと、結果ウィンドウの前に流す（脱落あり・なし共通）
  lwQueueResFx(() => RoleFx.guard({ name: targetName, survive: G.elimination === 'survive' }));
  addLog(`💂 護衛成功：${targetName} への${G.elimination === 'survive' ? '暗殺' : '襲撃'}を防ぎました！`, 'log-fate');
});

/* 🎰 ギャンブラーの賭けで、お金を奪われた（やられた本人のみ受信） */
socket.on('lw:gambled', ({ amount, asset }) => {
  addLog(`🎰 ギャンブラーの賭けで ${fmt(amount)}円 を奪われました…`, 'log-happen');
  const show = () => { G.myAsset = asset; renderGameHeader(); renderPlayerList(); return RoleFx.gambled({ amount }); };
  if (G.phase === 'wolfAction') { G._gambledAmount = (G._gambledAmount || 0) + amount; lwQueueResFx(show); }   // 夜の間は、夜明けの演出のあとに流す
  else show();
});

/* 自分の資産が何者かに奪われた（暗殺の被害） */
socket.on('lw:assetStolen', ({ amount, asset }) => {
  G._stolenAmount = amount;
  addLog(`🌙 何者かに ${fmt(amount)}円 を奪われました…`, 'log-happen');
  // 夜明けの演出のあと、結果ウィンドウの前に「奪われた」演出を流し、そこで資産の表示も減らす
  lwQueueResFx(() => { G.myAsset = asset; renderGameHeader(); renderPlayerList(); return RoleFx.stolen({ amount }); });
});

/* 🌅 脱落なし：夜明けの結果（全員）。金額は奪われた本人にだけ出す */
socket.on('lw:dawnResult', ({ victims, pct, room, notes, shows }) => {
  G.ackMe = false;
  hideTimer();   // 人狼行動フェーズの残り時間は、もう数えない
  if (room) { G.players = room.players; renderPlayerList(); renderPhasePlayerList(); }
  lwStopHowls(); lwNightAmbience(false);
  const names = (victims || []).map(v => v.name);
  const meHit = (victims || []).some(v => v.id === G.myId);
  if (names.length) addLog(`🐺 昨夜、${names.join('・')} が人狼に襲われ、資産を奪われました`, 'log-wolf');
  else addLog('🌙 昨夜、人狼に資産を奪われた人はいませんでした', 'log-sys');
  const steals = G._wolfSteals || []; G._wolfSteals = null;
  const wolfHtml = G.myRoleTeam === 'wolf' && names.length && steals.length
    // 🐺 人狼陣営の画面：「襲われた」側の言い方ではなく、自分たちが奪った結果（仲間の分もまとめて）
    ? `<div class="res-icon">🐺</div><div class="res-main">暗殺成功</div>
       <div class="res-sub" style="line-height:1.9">${steals.map(s => `${s.by ? `<span style="opacity:.75">${lwEsc(s.by)}：</span>` : ''}<b>${lwEsc(s.target)}</b> から <b style="color:#ffd76a">${fmt(s.amount)}円</b> を奪った`).join('<br>')}</div>
       ${steals.length > 1 ? `<div class="res-me" style="color:#ffd76a">合計 ${fmt(steals.reduce((a, s) => a + (s.amount || 0), 0))}円</div>` : ''}`
    : null;
  (notes || []).forEach(t => addLog('🌙 ' + t, 'log-fate'));
  const html = (wolfHtml ? wolfHtml : names.length
    ? `<div class="res-icon">🐺</div><div class="res-main"><b>${names.map(lwEsc).join('</b> と <b>')}</b> が<br>人狼に襲われ、資産を奪われた</div>
       <div class="res-sub">奪われたのは資産の${pct || 10}%。夜が明けました…</div>
       ${meHit ? `<div class="res-me">💸 あなたは ${fmt(G._stolenAmount || 0)}円 を奪われました</div>` : ''}`
    : notes ? `<div class="res-icon">🌅</div><div class="res-main">ふしぎな夜でした</div>`
    : `<div class="res-icon">🌅</div><div class="res-main">平和な朝でした</div>
         <div class="res-sub">昨夜、人狼に資産を奪われた人はいませんでした。</div>`) + LwCreator.notes(notes);   // 脱落ありの「平和な朝」と同じ見た目
  G._stolenAmount = null;
  const gambleHtml = G._gambledAmount ? `<div class="res-me">🎰 あなたは賭けで ${fmt(G._gambledAmount)}円 を奪われました</div>` : '';   // 本人の画面だけ
  G._gambledAmount = 0;
  // 何も起きなかった時の演出は、脱落ありと同じ（朝日がのぼる）
  // 🐺 人狼陣営の画面：「人狼に襲われ、資産を奪われた」の夜明けは出さず、すぐに自分たちの「暗殺成功」（爪痕）の演出へ
  const wolfSide = G.myRoleTeam === 'wolf' && names.length > 0;
  lwSaveResult('night', '🌙 夜が明けました', html + gambleHtml);   // 演出の途中で再読み込みしても、結果を出し直せるように先に覚えておく
  (wolfSide ? Promise.resolve(true) : lwDramaDawn(names.length ? { victim: true, names, survive: true } : { victim: false }))
    .then(ok => LwCreator.shows(ok, shows, 'rise'))   // 👑 奪われたお金が、もどっていく
    .then(ok => lwAfterMyDeath(ok, false))
    .then(ok => { if (ok) lwShowResultModal('night', '🌙 夜が明けました', html + gambleHtml, ok === 'late'); });
  const panel = $('lwp-action');
  if (panel) panel.innerHTML = `<div class="ap-title lwp-title-wolf">🌅 夜明け</div>
    <div class="ap-info">${names.length ? `${names.join('・')} が人狼に襲われた` : '平和な朝でした'}</div><div class="ap-info" style="margin-top:6px">次のラウンドへ進みます…</div>`;
});

/** 📜 最初の会議の始めに、役職の構成をチャットへ1回だけ出す（人狼ONLINEのゲーム開始と同じ見た目） */
function lwCompoToChat() {
  if (G._compoDone || !window.RoleList) return;
  G._compoDone = true;
  const box = $('lwp-chat-messages'), slot = document.createElement('div'); box.appendChild(slot);   // 先に場所を取っておく（返事が届く前に、だれかが話し始めても順番が変わらない）
  RoleList.fetch(d => { const el = RoleList.block(d, '📜 この部屋の役職'); if (!el) return slot.remove(); slot.replaceWith(el); StickScroll.down(box); });
}
/* ===== ③ 会議フェーズ（画面切替・全員参加） ===== */
socket.on('lw:councilStart', ({ round, duration }) => {
  if (window.LwAudio) LwAudio.sfx('phase');
  lwScene('day', 'council');
  G.phase = 'council';
  hideTimer();
  showPhaseView('ph-council');
  $('g-phase').textContent = phaseLabels.council;
  renderPhasePlayerList();
  renderCouncilPanel();
  renderLwHostBtns();
  if (G_shopCategory === 'inventory') { renderShopModal(); } else { closeShopModal(); }
  const shopBtns = $('gh-shop-btns'); if (shopBtns) shopBtns.style.display = 'none';
  updatePhaseChatAccess();
  addLogSep(`🐺 会議フェーズ（ラウンド${round}）`);
  addPhaseChatSep(`ラウンド${round} 会議フェーズ`);
  lwCompoToChat();
  if (duration) startTimerUI(duration, '#dd4444');
});

socket.on('lw:phaseChatMsg', (msg) => {
  addPhaseChatMsg(msg);
  if (window.TeamChat && !msg.ghost) { if (msg.isWolfChat) TeamChat.incoming(msg.name, msg.message); else TeamChat.incomingAll(msg.name); }
});

/* ===== ④ 投票フェーズ（画面切替・全員参加） ===== */
socket.on('lw:voteStart', ({ players, duration, round }) => {
  if (window.LwAudio) LwAudio.sfx('phase');
  lwScene('vote', 'vote');
  G.phase          = 'voting';
  G.myVoted        = false;
  G.myVoteTargetId = null;
  G.voteProgress   = { voted: 0, total: players ? players.length : G.players.filter(p => p.alive).length };
  G.voteGuardInfo       = null;
  G.myVoteGuardTargetId = null; G.myGuardSkipped = false;
  hideTimer();
  showPhaseView('ph-voting');   // 再読み込みで戻ってきた時も、投票画面を出す（ふだんは会議の画面からそのまま）
  $('g-phase').textContent = phaseLabels.voting;
  $('lw-game-header').className = 'game-header ph-voting';
  renderVotePanel();
  renderPhasePlayerList();
  renderLwHostBtns();
  if (G_shopCategory === 'inventory') { renderShopModal(); } else { closeShopModal(); }
  const shopBtns = $('gh-shop-btns'); if (shopBtns) shopBtns.style.display = 'none';
  updatePhaseChatAccess();
  addLogSep('🗳 投票フェーズ開始');
  addPhaseChatSep(`ラウンド${round} 投票フェーズ`);
  if (duration) startTimerUI(duration, '#dd9933');
});

// 🌙 能力・襲撃・護衛で選んでいた相手が抜けた：選び直してもらう（選択の取り消しは、それぞれの通知で届く）
socket.on('lw:targetVoided', ({ names }) => {
  const t = `${(names || []).join('・')}さんがいなくなったので、選び直してください`;
  addLog('🌙 ' + t, 'log-sys');
  if (window.LwAudio) LwAudio.sfx('neutral');
  if (window.LwDialog) LwDialog.toast('🌙 ' + t, 4500);
});
// 🗳️ 投票していた相手が抜けた：票が取り消されたので、選び直してもらう
socket.on('lw:voteVoided', ({ names }) => {
  if (G.phase !== 'voting') return;
  G.myVoted = false; G.myVoteTargetId = null;
  const t = `${(names || []).join('・')}さんがいなくなったので、投票し直してください`;
  addLog('🗳️ ' + t, 'log-sys');
  if (window.LwAudio) LwAudio.sfx('neutral');
  if (window.LwDialog) LwDialog.toast('🗳️ ' + t, 4500);
  renderVotePanel(); renderPhasePlayerList();
});
socket.on('lw:voteProgress', ({ voted, total }) => {
  G.voteProgress = { voted, total };
  addLog(`🗳 投票状況：${voted} / ${total} 人`, 'log-sys');
  const c = $('lvc-cast');   // 票数の数字だけ書き換える（ボタンを作り直すと、押している途中のボタンが効かなくなる）
  if (c && G.phase === 'voting' && amIActive()) { c.textContent = voted; $('lvc-total').textContent = ` / ${total}票`; $('lvc-left').textContent = `あと${Math.max(0, total - voted)}人`; $('lwp-action')._h = null; }
  else renderVotePanel();
});

/* 処刑による資産半減（脱落なしモード）を即座に画面へ反映 */
socket.on('lw:myAssetUpdate', ({ asset, penaltyLost }) => {
  G._penaltyLost = typeof penaltyLost === 'number' ? penaltyLost : null;
  if (typeof asset === 'number') {
    G.myAsset = asset;
    renderGameHeader();
  }
});

socket.on('lw:voteResult', ({ executed, targetId, targetName, tally, elimination, blockedByLawyer, blockedByCharm, breakdown, skipped, skipCount, anon, skipWin, penalty, room, notes, shows }) => {
  const EW = elimination === 'survive' ? '罰則' : '処刑';   // 脱落なしでは「罰則」と呼ぶ
  G.ackMe = false;
  hideTimer();
  if (room) { G.players = room.players; renderPlayerList(); renderPhasePlayerList(); }

  // 投票内訳表示（誰が誰に投票したか・人狼ONLINEと同一仕様）
  // 票数のみ（anon）の時は、誰が入れたかは届かないので票数だけを出す
  if (breakdown && breakdown.length > 0) {
    addLog(anon ? '━━ 得票数 ━━' : '━━ 投票内訳 ━━', 'log-sys');
    breakdown.forEach(({ targetName: tName, voters, count }) => {
      addLog(anon ? `　🗳️ ${tName}：${count}票` : `　🗳️ ${tName}：${voters.join('、')}　(${count}票)`, 'log-wolf');
    });
  }
  const skipNames = skipped || [];
  const skipN = anon ? (skipCount || 0) : skipNames.length;
  skipped = { length: skipN };
  if (skipN) addLog(anon ? `　⏭ スキップ：${skipN}票` : `　⏭ スキップ：${skipNames.join('、')}　(${skipN}票)`, 'log-sys');

  (notes || []).forEach(t => addLog('🌙 ' + t, 'log-fate'));   // 👑 票が消えた
  if (executed && penalty) {
    addLog(`⚖️ ${targetName} が最多票で罰則 → 前科${penalty.level}：${penalty.title}（${penalty.text}）`, 'log-wolf');
    if (penalty.kind === 'seize' && penalty.items && penalty.items.length)
      addLog(`🔍 取り調べで見つかった持ち物：${penalty.items.map(it => it.icon + ' ' + it.name).join('、')}（すべて没収）`, 'log-wolf');
  } else if (executed) {
    addLog(`⚖️ ${targetName} が最多票で処刑され、脱落しました`, 'log-wolf');
  } else if (blockedByLawyer) {
    addLog(`⚖️ ${targetName} が最多票でしたが、弁護士に守られて${EW}を免れました！`, 'log-fate');
  } else if (blockedByCharm) {
    addLog(`🍀 ${targetName} が最多票でしたが、お守りの効果で${EW}を免れました！`, 'log-fate');
  } else if (skipWin) {
    addLog(`⚖️ スキップが最多票のため、今回は${EW}を見送りました`, 'log-sys');
  } else if (notes) {
    addLog(`⚖️ 今回は${EW}なし`, 'log-sys');
  } else {
    addLog(`⚖️ 誰も投票しなかったため、今回は${EW}なし`, 'log-sys');
  }
  {
    let rows = '';
    if ((breakdown && breakdown.length) || skipped.length) {
      const list = (breakdown || []).map(b => ({ nm: lwEsc(b.targetName), ct: b.count, vs: b.voters || [] }));
      if (skipped.length) list.push({ nm: '⏭ スキップ', ct: skipped.length, skip: true, vs: skipNames });
      list.sort((a, b) => b.ct - a.ct);
      const max = list[0].ct || 1;
      // 記名投票：投票した人の名前も出す（票数のみの時は名前が届かないので出ない）
      const named = !anon && list.some(b => b.vs.length);
      rows = `<div class="res-tally${named ? ' has-voters' : ''}"><div class="res-tally-title">🗳️ 得票数${named ? '（投票した人）' : ''}</div>${list.map(b => `
        <div class="res-row${b.ct === max && (b.skip ? skipWin : !skipWin) ? ' top' : ''}"><span class="nm">${b.nm}</span>
        <span class="bar"><i style="width:${Math.round(b.ct / max * 100)}%${b.skip ? ';background:linear-gradient(90deg,#3a4a80,#6a80c8)' : ''}"></i></span><span class="ct">${b.ct}票</span></div>
        ${named && b.vs.length ? `<div class="res-voters"><b>←</b>${b.vs.slice(0, 10).map(n => `<span>${lwEsc(n)}</span>`).join('、')}${b.vs.length > 10 ? `　<span class="more">ほか${b.vs.length - 10}人</span>` : ''}</div>` : ''}`).join('')}</div>`;   // 名前は10人まで（全員分はログに残る）
    }
    const isMe = executed && targetId === G.myId;
    G.ackMe = isMe && elimination === 'elim'; // 脱落したばかりの本人も結果ウィンドウで確認できる
    let main, sub, icon;
    if (executed && penalty) {
      icon = { jail: '🚔', paycut: '📉', seize: '🔍', halve: '💸', fine: '💸' }[penalty.kind] || '⚖️';
      main = `<b>${lwEsc(targetName)}</b> に罰則（前科${penalty.level}）`;
      sub  = `${lwEsc(penalty.title)}：${lwEsc(penalty.text)}`;
      if (penalty.kind === 'seize' && penalty.items && penalty.items.length)
        sub += `<div class="res-seize">${penalty.items.map(it => `<span>${lwEsc(it.icon)} ${lwEsc(it.name)}</span>`).join('')}</div>`;
    } else if (executed) {
      icon = '⚖️';
      main = `<b>${lwEsc(targetName)}</b> が処刑されました`;
      sub  = '脱落しました';
    } else if (blockedByLawyer || blockedByCharm) {
      icon = blockedByCharm ? '🍀' : '⚖️';
      main = `<b>${lwEsc(targetName)}</b> は${EW}を免れました`;
      sub  = blockedByCharm ? 'お守りの効果で守られました' : '弁護士の弁護によって守られました';
    } else {
      icon = '🤝'; main = `今回は${EW}なし`; sub = skipWin ? `スキップが最多票だったため、${EW}を見送りました` : notes ? `${EW}を受ける人は、いませんでした` : '誰も投票しませんでした';
    }
    const meText = !isMe ? '' : elimination !== 'survive' ? '☠️ あなたは脱落しました'
      : !penalty ? '' : penalty.kind === 'jail' ? '🚔 あなたは収監されました（今夜と次のラウンドは行動できません）'
      : penalty.kind === 'paycut' ? '📉 あなたは減給されました（次の3ラウンド）'
      : penalty.kind === 'seize' ? '🔍 あなたの持ち物はすべて没収されました'
      : `💸 あなたは ${fmt(G._penaltyLost || 0)}円 を失いました`;
    const meLine = meText ? `<div class="res-me">${meText}</div>` : '';
    // 脱落なし：罰則の演出（全員の画面。結果ウィンドウの前に流す）
    if (executed && penalty && window.RoleFx) lwQueueResFx(() => RoleFx.penalty(Object.assign({}, penalty, { name: targetName, isMe, lost: isMe ? G._penaltyLost : null })));
    const resHtml = `<div class="res-icon">${icon}</div><div class="res-main">${main}</div><div class="res-sub">${sub}</div>${LwCreator.notes(notes)}${meLine}${rows}`;
    lwSaveResult('vote', '🗳️ 投票結果', resHtml);   // 演出の途中で再読み込みしても、結果を出し直せるように先に覚えておく
    LwCreator.shows(true, shows, 'vanish').then(ok => ok !== true ? ok : lwDramaExecute({ executed, blocked: blockedByLawyer || blockedByCharm, lawyer: blockedByLawyer, charm: blockedByCharm, name: targetName, survive: elimination === 'survive', penalty }))   // 👑 票が消える演出は、名前の発表の前に
      .then(ok => lwAfterMyDeath(ok, isMe && elimination !== 'survive'))
      .then(ok => { if (ok) lwShowResultModal('vote', '🗳️ 投票結果', resHtml, ok === 'late'); });
  }
  const blockedMsg = blockedByLawyer ? `${targetName} は${EW}を免れました` : blockedByCharm ? `${targetName} はお守りで${EW}を免れました` : `今回は${EW}なし`;
  $('lwp-action').innerHTML = `<div class="ap-title lwp-title-voting">⚖️ 投票結果</div>
    <div class="ap-info">${executed ? (penalty ? `${targetName} に罰則：${penalty.title}` : `${targetName} が処刑されました`) : blockedMsg}</div>
    <div class="ap-info" style="margin-top:6px">次のラウンドへ進みます…</div>`;
});

/* ===== ⑥ ゲーム終了 ===== */
socket.on('lw:gameOver', ({ results, teamWinner, reason, reasonText, stats, movies, stolenFrom, foxName, foxNote, replay, creator }) => {
  G._wolfSteals = null;   // 夜明け前に決着した時の暗殺の記録を、次のゲームに持ち越さない
  lwStopHowls();
  lwHideResultModal();
  lwResFx.length = 0;   // 順番待ちの演出が、勝敗の画面に重ならないように
  if (window.CreatorShow) CreatorShow.stop();
  if (window.RoleFx) RoleFx.skip();
  $('lw-role-tooltip').style.display = 'none';
  G.phase = 'gameover';
  hideTimer();
  hideLwHostBtns();
  const emoji = teamWinner === 'creator' ? '👑' : teamWinner === 'wolf' ? '🐺' : teamWinner === 'village' ? '🏘' : teamWinner === 'fox' ? '💰' : '🏆';
  addLogSep(`${emoji} ゲーム終了！`);
  if (reasonText) addLog(reasonText, teamWinner === 'wolf' ? 'log-wolf' : 'log-sys');
  lwNightAmbience(false);
  // 🔌 結果画面で再読み込みして戻ってきた時（replay）：エンディング・勝利演出は流し直さず、結果画面だけ出す
  if (replay) { showGameOver(results, { teamWinner, reason, reasonText, foxNote, replay }); return; }
  // エンディングムービー（設定で「あり」の時）→ 勝利演出 → 結果画面
  lwPlayEnding(teamWinner, results, stats, movies, creator).then(go => {
    if (!go || G.phase !== 'gameover') return;
    lwDramaVictory(teamWinner, { stolenFrom, foxName }).then(ok => ok && showGameOver(results, { teamWinner, reason, reasonText, foxNote }));
  });
});

/* ===== 🔊 サウンド設定（画面右下のボタン） ===== */
document.addEventListener('click', (e) => {
  if (e.target.closest('#lw-sound-ui')) return; // 音量操作そのものでは鳴らさない
  if (e.target.closest('button') && window.LwAudio) LwAudio.sfx('click');
});

/* ===== 初期化 ===== */
showScreen('s-lobby');

/* 人狼勝利の演出で使う赤い月の画像を先に読み込んでおく */
try{ (new Image()).src='image/moon_red.webp'; }catch(e){}

/* ログ欄の拡大（↗）ボタン */
if (window.LogMax) LogMax.init({ panel: 'lwp-right', wrap: 'lwp-log-wrap', log: 'lwp-log', chats: ['lwp-chat-messages'] });

/* スマホ：ヘッダーの高さ（折り返して2段になることがある）を CSS に渡す → フェーズ画面を画面ぴったりに収めるため */
(function () {
  const hd = document.getElementById('lw-game-header'); if (!hd) return;
  const set = () => document.documentElement.style.setProperty('--lw-hh', (hd.offsetHeight || 64) + 'px');
  try { new ResizeObserver(set).observe(hd); } catch (e) { window.addEventListener('resize', set); }
  set();
})();
