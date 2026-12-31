/* ═══════════════════════════════════════════════════════════════════
 * 👑 制作者（LIFE WOLF）の画面。カードと警告は common/creator.js、ルールはサーバー
 *   ・サーバーからは、だれにでも「？？？」（mystery）で届く。実績100個の人の画面でだけ、制作者（creator）に読みかえる
 *   LwCreator.on()         … 自分が制作者か
 *   LwCreator.view(pool)   … 届いた役職の数を、自分に見せてよい名前に読みかえる
 *   LwCreator.draw()       … 役職の設定のカードを描き直す
 *   LwCreator.desc(id)     … 役職の説明（creator・mystery だけ。ほかは null）
 *   LwCreator.voteBox()    … 投票の時に出す「投票権の継承」の箱（PC・スマホ共通）／use() … 使う票の数
 *   LwCreator.memo(r)      … 千里眼のメモの1行／mark(p) … プレイヤー欄の印
 *   LwCreator.notes(l)     … 結果のウィンドウに足す行：全員へのお知らせ＋自分だけの1行（一度出したら消える）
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
  /* ── 能力（中身とルールは server/creatorLw.js。ここは、本人に届いたものを出すだけ） ── */
  let note = [], mine = {}, used = 0, saved = 0, ut = null;
  const e = s => lwEsc(String(s ?? '')), COL = r => r.roleTeam === 'wolf' ? '#ff7a80' : r.roleTeam === 'village' ? '#70e890' : '#ffd76a';
  const reset = () => { G.cr = { votes: 1, use: 1, lives: 1, bless: 0 }; G.sight = {}; note = []; mine = {}; used = saved = 0; };
  reset();
  const use = () => Math.max(1, Math.min(G.cr.votes, G.cr.use || 1));
  const saving = () => G.myVoted && G.myVoteTargetId === 'SAVE';
  const live = () => on() && G.phase === 'voting' && amIActive();
  const voteBox = () => CreatorVote.box({ n: G.cr.votes, u: use(), save: saving(), day: '今回', next: '次のラウンド', tom: '次' });
  const memo = r => `${r.round ? `R${r.round} ` : ''}${e(r.targetName)}：<b style="color:${COL(r)}">${r.roleIcon} ${e(r.roleName)}</b>`;
  const mark = p => { const r = G.sight[p.id]; return r ? ` <span class="lw-res-mark" style="color:${COL(r)};border:1px solid ${COL(r)}66;background:${COL(r)}1a" title="千里眼の結果">👁️${r.roleIcon}${e(r.roleName)}</span>` : ''; };
  const notes = l => { const h = (l || []).map(t => `<div class="res-note">${e(t)}</div>`).join('') + note.map(t => `<div class="res-me${on() ? ' crn' : ''}">${e(t)}</div>`).join(''); note = []; return h; };
  /* ── 演出 ── */
  // 自分だけに出る演出（千里眼・ためる・まとめて使う）。フェーズが変わったら、すぐ閉じる。残りの時間が足りない時は出さない
  const fx = (k, o) => {
    if (!window.CreatorShow || (k !== 'sight' && G.timerInterval && G.timerRemain < 4)) return Promise.resolve();
    const ph = G.phase, r = G.round, tr = () => { const t = $('lw-transition'); return !!t && t.style.display !== 'none'; };
    return CreatorShow.fx(k, Object.assign({ tap: true, until: () => G.phase !== ph || G.round !== r || tr() }, o));
  };
  /** 2票以上まとめて使う時、1ラウンドに1回だけ */
  function useFx() { if (use() > 1 && used !== G.round) { used = G.round; fx('use', { votes: use() }); } }
  /** 全員の画面に出る演出（rise 輪廻転生／vanish 加護）を流す。本人だけ金色の姿。ok は前の演出の結果で、そのまま次へ渡す */
  async function shows(ok, list, k) {
    const l = (list || []).filter(x => x.k === k); if (!ok || !l.length) return ok;
    const s = lwResSeq, sv = G.elimination === 'survive';
    for (const x of l) {
      const kind = k === 'rise' ? 'rebirth' : 'blessing', me = !!mine[kind]; delete mine[kind];
      const text = kind === 'rebirth' && sv ? (me ? '奪われたお金が、あなたのもとへ帰ってきた' : '奪われたお金が、持ち主のもとへ帰っていった…') : undefined;
      if (window.CreatorShow) await CreatorShow.fx(kind, { mine: me, votes: x.n || 1, text, label: text || (k === 'rise' ? 'だれかが、死の淵からよみがえった' : `${x.n}票が、どこかへ消えました`) });
    }
    return s === lwResSeq ? ok : G.phase === 'gameover' ? false : 'late';   // 流している間に次へ進んでいた
  }
  const ending = d => {
    const c = d || {}, sv = G.elimination === 'survive', E = ['消した票', `${c.erased || 0}票`];
    return window.CreatorShow ? CreatorShow.ending(sv ? '3' : '2', sv ? [['前科', `${c.convictions || 0}犯`], ['資産', `${fmt(c.asset || 0)}円`], E] : [['見破った役職', `${c.sights || 0}人`], E, ['輪廻転生', c.reborn ? 'よみがえった' : '使わなかった']], on()) : Promise.resolve(true);
  };
  // 制作者（？？？）がいる部屋では、始まった時に演出を読み込んでおく
  socket.on('lw:roleReveal', () => setTimeout(() => { if (window.CreatorShow && (on() || has())) CreatorShow.preload(G.elimination === 'survive' ? '3' : '2'); }, 500));

  document.addEventListener('click', ev => {
    const b = ev.target.closest && ev.target.closest('[data-crn],[data-crsave]'); if (!b || !live()) return;
    if (b.dataset.crsave) { socket.emit('lw:vote', { roomId: G.roomId, targetId: null, save: true }); G.myVoted = true; G.myVoteTargetId = 'SAVE'; }
    else {
      G.cr.use = +b.dataset.crn;
      if (saving()) { G.myVoted = false; G.myVoteTargetId = null; }   // ためるのをやめた：まだ相手を選んでいないので、サーバーの「ためる」はそのまま（時間切れでも、ためた時と同じ）
      else if (G.myVoted && G.myVoteTargetId) socket.emit('lw:vote', { roomId: G.roomId, targetId: G.myVoteTargetId, n: G.cr.use });   // もう投票していたら、票の数だけ変える
    }
    renderVotePanel(); renderPhasePlayerList();
    if (b.dataset.crsave) { if (saved !== G.round) { saved = G.round; fx('save', { votes: G.cr.votes }); } }
    else if (G.myVoted && G.myVoteTargetId) { clearTimeout(ut); const r = G.round; ut = setTimeout(() => { if (live() && G.round === r && G.myVoted && G.myVoteTargetId && !saving()) useFx(); }, 1300); }   // －＋ で選んでいる途中には出さない
  });
  socket.on('lw:gameStarted', reset);
  socket.on('lw:resync', d => { reset(); if (!d) return; if (d.cr) G.cr = d.cr; ((d.memo && d.memo.sight) || []).forEach(r => { G.sight[r.targetId] = r; G.abilityMemo.push(memo(r)); }); if (on()) { renderPlayerList(); renderPhasePlayerList(); } });
  socket.on('lw:creatorInfo', d => { if (!d) return; G.cr = d; if (G.phase === 'voting' && on()) renderVotePanel(); });
  // 千里眼の結果
  socket.on('lw:abilityResult', r => {
    if (!r || r.error) return;
    if (r.sight) {
      const m = Object.assign({ round: G.round }, r); G.sight[r.targetId] = m; G.abilityMemo.push(memo(m));
      addLog(`👁️【千里眼】${r.targetName} の役職は ${r.roleIcon} ${r.roleName} です`, 'log-fate');
      renderPlayerList(); renderPhasePlayerList(); if (G.phase === 'ability') renderAbilityPanel();
      fx('sight', { name: r.targetName, role: [r.roleIcon, r.roleName] });
      const tip = $('lw-role-tooltip'); if (tip && tip.style.display === 'block') fillLwRoleTooltip();
    } else if (r.blocked && r.back > 0) { const t = `奪ったはずのお金が消え、あなたも ${fmt(r.back)}円 を失いました…`; addLog('💸 ' + t, 'log-happen'); note.push('💸 ' + t); }   // 奪った側：なぜ減ったのか分かるように（相手の役職は出さない）
  });
  // よみがえった・票を消した：すぐあとに届く結果のウィンドウに、自分だけの1行を足す
  socket.on('lw:creatorFx', d => {
    const t = d.kind !== 'rebirth' ? `創造主の加護が発動！ あなたへの${d.n}票を消しました${d.voters && d.voters.length ? `（投票した人：${d.voters.join('、')}）` : ''}`
      : G.elimination === 'survive' ? `輪廻転生！ 奪われたお金がもどり、さらに ${fmt(d.back)}円 を奪った相手から受け取りました` : '輪廻転生！ あなたは、死の淵からよみがえりました';
    addLog('👑 ' + t, 'log-fate'); note.push('👑 ' + t); mine[d.kind === 'rebirth' ? 'rebirth' : 'blessing'] = 1;
    if (typeof d.asset === 'number' && d.asset !== G.myAsset) G._pendingAsset = d.asset;
  });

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
  /** 🗑️ 実績をリセットした後の部屋：使えなくなった役職は市民に、鬼は「つよい」に戻った（サーバーと同じにする） */
  socket.on('lw:achDown', d => {
    if (!d) return; const p = G.rolePool || {};
    if (d.roles.length) { d.roles.forEach(r => (r === 'mystery' ? ['mystery', 'creator'] : [r]).forEach(k => { if (p[k] > 0) { p.villager = (p.villager || 0) + p[k]; p[k] = 0; } })); if (d.roles.includes('mystery')) { G.crWho = null; G.ctByMode.elim.creator = G.ctByMode.survive.creator = 0; } G.rolesCustom = true; if (window.Decks) Decks.changed('lw', true); renderRoleCounters(); draw(); }
    if (window.LwDialog) LwDialog.toast(CreatorUI.downText(d, '市民'), 4200);
  });
  socket.on('lw:creatorGone', () => {
    if (!has()) return;
    delete G.rolePool.creator; delete G.rolePool.mystery; G.rolePool.villager = (G.rolePool.villager || 0) + 1; G.crWho = null; CreatorUI.close();
    if (G.isHost) { renderRoleCounters(); if (window.LwDialog) LwDialog.toast(`👑 ${CreatorUI.knows() ? '制作者' : '？？？'}を入れた人が部屋を出たので、市民に変わりました`, 3600); }
  });
  /* 始める前の警告（サーバーから言われて出す。人数や役職の数が合わない時は、そちらの知らせが先に出て、この警告は出ない） */
  socket.on('lw:mysteryWarn', d => CreatorUI.warn(view({ mystery: 1 })).then(ok => { if (!ok || !G.isHost) return; if (d && d.again) socket.emit('lw:rematch', { roomId: G.roomId, crOk: true }); else lwSendStart(true); }));

  const st = document.createElement('style');
  st.textContent = `
#lw-cr-slot{display:contents}
html:not(.spr) #lw-cr-slot .cr-card{padding:12px;border-radius:10px}html:not(.spr) #lw-cr-slot .cr-pic{left:12px;top:12px}html:not(.spr) #lw-cr-slot .cr-d{font-size:12px;line-height:1.55;color:#a9b3da}html:not(.spr) #lw-cr-slot .cr-ab{font-size:11px}
html:not(.spr) .rs-role-card:has(+#lw-cr-slot){align-self:start}
.cr-ct{display:flex;align-items:center;gap:6px;margin-top:7px;font-size:12px;color:#c3c9ee}.cr-ct select{min-height:26px;padding:3px 6px;border:1px solid #5a66a8;border-radius:7px;background:#11142e;color:#dfe4ff;font-size:12px}html.spr .cr-ct select{min-height:38px;font-size:14px}
.res-note,.res-me.crn{text-wrap:balance}.res-note{margin:10px 0 12px;padding:7px 12px;border-radius:9px;background:#14122c;border:1px solid #3c3570;color:#cfc4f4;font-size:13px;font-weight:700}
.res-me.crn{background:#241c08;border-color:#d9a93a;color:#ffe49a}
html.sp #lwp-action .crv{display:none}
.gob-creator{background:linear-gradient(135deg,#2a1604,#6a4410 55%,#a87820);border-color:#ffd76a!important;color:#ffe08a;text-shadow:0 0 22px rgba(255,190,60,.75);box-shadow:0 0 26px rgba(255,200,80,.5)}.gameover-banner.gob-creator .gob-sub{color:#fff3d0;text-shadow:none;text-wrap:balance}
.gameover-row.cx-row{border:2px solid #ffd76a!important;background:linear-gradient(100deg,#4a300a,#1e1406)!important;box-shadow:0 0 24px rgba(255,200,80,.6)!important}.gameover-row.cx-row .gor-role{color:#ffe49a!important;font-weight:800}.gor-icon .cr-ic{width:28px;height:28px}
.rmc-team.creator,.gh-role-badge.b-creator{color:#ffd76a!important;border-color:#ffd76a!important}`;
  document.head.appendChild(st);
  window.LwCreator = { on, view, draw, desc, has, voteBox, use, saving, memo, mark, notes, shows, ending, useFx };
})();
