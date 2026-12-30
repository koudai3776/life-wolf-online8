/* ═══════════════════════════════════════════════════════════════════
 * 👑 制作者（LIFE WOLF）の画面。カードと警告は common/creator.js、ルールはサーバー
 *   ・サーバーからは、だれにでも「？？？」（mystery）で届く。実績100個の人の画面でだけ、制作者（creator）に読みかえる
 *   LwCreator.on()         … 自分が制作者か
 *   LwCreator.view(pool)   … 届いた役職の数を、自分に見せてよい名前に読みかえる
 *   LwCreator.draw()       … 役職の設定のカードを描き直す
 *   LwCreator.desc(id)     … 役職の説明（creator・mystery だけ。ほかは null）
 * ═══════════════════════════════════════════════════════════════════ */
(() => {
  'use strict';
  const mode = () => G.elimination === 'survive' ? 'survive' : 'elim', ach = () => window.MyPage && MyPage.achN ? MyPage.achN() : 0;
  const on = () => G.myRole === 'creator', has = () => CreatorUI.has(G.rolePool);
  G.crWho = null;
  const TXT = {
    elim: { d: '村人か人狼が勝った時に生きていれば、1人だけの勝ち。入れられるのは1人だけです。', a: ['票をためて、まとめて使う', '襲われても、一度だけ復活', '毎ラウンド、正確な役職を見破る', '一度だけ、自分への票を消す'] },
    survive: { d: '前科がいちばん少ないか、資産が1位なら、1人だけの勝ち。入れられるのは1人だけです。', a: ['票をためて、まとめて使う', '一度だけ、奪われたお金が全部もどる', '毎ラウンド、正確な役職を見破る', '5ラウンドごとに、自分への票を消す'] },
  };
  const desc = id => id === 'mystery' ? '正体不明' : id !== 'creator' ? null : TXT[mode()].d;

  function view(pool) {
    if (!pool) return pool;
    const [a, b] = CreatorUI.knows() ? ['mystery', 'creator'] : ['creator', 'mystery'];
    if (!(pool[a] > 0)) return pool;
    const o = Object.assign({}, pool); delete o[a]; o[b] = 1; return o;
  }
  function draw() {
    const s = $('lw-cr-slot'); if (!s || !window.CreatorUI) return;
    if (has()) G.rolePool = view(G.rolePool);
    const ct = (G.ctByMode[mode()] || {}).creator || 0, h = CreatorUI.card({ on: has(), who: G.isHost ? G.crWho : null, text: TXT[mode()], ct });
    if (s._h !== h) { s._h = h; s.innerHTML = h; }
  }
  /* 実績の数を知らせる（部屋に入った時・100個になった時・元に戻した時） */
  let sent = '';
  setInterval(() => { if (!G.roomId || $('s-room').style.display === 'none') { sent = ''; return; } const k = G.roomId + '|' + ach(); if (k === sent) return; sent = k; socket.emit('lw:myAch', { roomId: G.roomId, achN: ach() }); if (G.lobbyInfo) G.lobbyInfo.rolePool = view(G.lobbyInfo.rolePool); draw(); if (window.SetupUI) SetupUI.refresh('lw'); }, 500);

  CreatorUI.onCard = (a, v) => {
    if (!G.isHost) return;
    if (a === 'me' || a === 'rand') { G.crWho = a; socket.emit('lw:setCreatorWho', { roomId: G.roomId, who: a }); draw(); return; }
    if (a === 'ct') { G.ctByMode[mode()].creator = Math.max(0, Math.min(2, +v || 0)); draw(); if (window.SetupUI) SetupUI.refresh('lw'); return; }
    if (a === 'add') {
      if (!CreatorUI.knows() || has()) return;
      const max = (G.lwUnl && G.lwUnl.maxPlayers) || 8;
      if (Object.values(G.rolePool).reduce((s, n) => s + (n || 0), 0) >= max) { if (window.LwDialog) LwDialog.toast(`役職は最大人数の${max}人までしか選べません`); return; }
      G.rolePool.creator = 1; G.crWho = 'me';
    } else { delete G.rolePool.creator; delete G.rolePool.mystery; G.crWho = null; G.ctByMode.elim.creator = G.ctByMode.survive.creator = 0; }
    G.rolesCustom = true; renderRoleCounters(); if (window.Decks) Decks.changed('lw');
  };
  socket.on('lw:creatorMine', d => { G.crWho = d ? d.who : null; draw(); });
  socket.on('lw:creatorGone', () => {
    if (!has()) return;
    delete G.rolePool.creator; delete G.rolePool.mystery; G.rolePool.villager = (G.rolePool.villager || 0) + 1; G.crWho = null; CreatorUI.close();
    if (G.isHost) { renderRoleCounters(); if (window.LwDialog) LwDialog.toast(`👑 ${CreatorUI.knows() ? '制作者' : '？？？'}を入れた人が部屋を出たので、市民に変わりました`, 3600); }
  });
  /* 「もう一度プレイ」の前の警告（サーバーから言われて出す） */
  socket.on('lw:creatorWarn', () => CreatorUI.warn(view({ mystery: 1 })).then(ok => { if (ok && G.isHost) socket.emit('lw:rematch', { roomId: G.roomId, crOk: true }); }));

  const st = document.createElement('style');
  st.textContent = `
#lw-cr-slot{display:contents}
html:not(.spr) #lw-cr-slot .cr-card{padding:12px;border-radius:10px}html:not(.spr) #lw-cr-slot .cr-pic{left:12px;top:12px}html:not(.spr) #lw-cr-slot .cr-d{font-size:12px;line-height:1.55;color:#a9b3da}html:not(.spr) #lw-cr-slot .cr-ab{font-size:11px}
html:not(.spr) .rs-role-card:has(+#lw-cr-slot){align-self:start}
.cr-ct{display:flex;align-items:center;gap:6px;margin-top:7px;font-size:12px;color:#c3c9ee}.cr-ct select{min-height:26px;padding:3px 6px;border:1px solid #5a66a8;border-radius:7px;background:#11142e;color:#dfe4ff;font-size:12px}html.spr .cr-ct select{min-height:38px;font-size:14px}
.rmc-team.creator,.gh-role-badge.b-creator{color:#ffd76a!important;border-color:#ffd76a!important}`;
  document.head.appendChild(st);
  window.LwCreator = { on, view, draw, desc, has };
})();
