/* ═══════════════════════════════════════════════════════════════════
 * 👑 制作者（人狼ONLINE）の能力の画面：千里眼・投票権の継承・自分だけのお知らせ
 *   能力の中身とルールは server/gameEngine.js。ここは、本人に届いたものを出すだけ
 *   WwCreator.on()        … 自分が制作者か
 *   WwCreator.memo(cls)   … 千里眼メモの行（PC・スマホ・役職バッジ共通）
 *   WwCreator.voteBox()   … 投票の時に出す「投票権の継承」の箱（PC・スマホ共通）
 *   WwCreator.use()       … 今日使う票の数
 *   WwCreator.shows(l, k) … 全員の画面に出る演出（rise 輪廻転生／vanish 加護）を流す。本人だけ金色の姿
 *   WwCreator.ending(d)   … 専用のエンディング
 *   WwCreator.line()      … 結果のウィンドウに足す、自分だけの1行（一度出したら消える）
 * ═══════════════════════════════════════════════════════════════════ */
(() => {
  'use strict';
  const e = s => escHtml(String(s ?? '')), on = () => G.myRole === 'creator', live = () => on() && G.subphase === 'vote' && !G.transitioning && isAlive();
  const reset = () => { G.sight = {}; G.cr = { votes: 1, use: 1, lives: 1, bless: 1 }; note = []; mine = {}; used = saved = 0; };
  const COL = r => r.team === 'wolf' ? '#ff7a80' : r.team === 'village' ? '#70e890' : '#ffd76a';
  let note = [], mine = {}, used = 0, saved = 0, ut = null;
  reset();

  const label = r => `${r.roleIcon} ${e(r.roleName)}`;
  const memo = (cls = 'seer-row') => Object.values(G.sight).sort((a, b) => a.night - b.night).map(r => `<div class="${cls}">${r.night}夜目 ${e(r.name)}：<b style="color:${COL(r)}">${label(r)}</b></div>`).join('');
  const tag = id => { const r = G.sight[id]; return r ? `<span class="pc-tag" style="color:${COL(r)}">👁️ ${label(r)}</span>` : ''; };
  const use = () => Math.max(1, Math.min(G.cr.votes, G.cr.use || 1));
  function voteBox() {
    const n = G.cr.votes, u = use(), save = G.myVote === 'SAVE';
    const b = (i, t, o = {}) => `<button type="button" data-crn="${i}"${o.dis ? ' disabled' : ''}${o.lb ? ` aria-label="${o.lb}"` : ''} class="${o.on ? 'on' : ''}">${t}</button>`;
    // 5票までは数字のボタン。それより多いと画面からはみ出すので「－ ○票 ＋ 全部」
    const nums = n < 2 ? '' : (n <= 5 ? `<div class="n" role="group" aria-label="使う票の数">${Array.from({ length: n }, (_, i) => b(i + 1, `${i + 1}票`, { on: !save && u === i + 1 })).join('')}</div>`
      : `<div class="n st" role="group" aria-label="使う票の数">${b(u - 1, '－', { dis: u <= 1, lb: '1票へらす' })}<b class="${save ? '' : 'on'}">${u}票</b>${b(u + 1, '＋', { dis: u >= n, lb: '1票ふやす' })}${b(n, '全部', { on: !save && u === n })}</div>`)
      + '<small>使う票の数を選んで、相手に投票。残りは次の日へ</small>';
    return `<div class="crv"><div class="h">👑 <span class="hd">投票権の継承：</span>いま ${n}票 使えます</div>${nums}<button type="button" class="sv${save ? ' on' : ''}" data-crsave="1" aria-pressed="${save}">${save ? `✅ 今日はためます<span class="nb">（明日は${n + 1}票）</span>` : `💾 <span class="lg">今日は投票しないで、</span>ためる<span class="nb">（明日は${n + 1}票）</span>`}</button></div>`;
  }
  const redraw = () => { renderPlayers(); renderAction(); };
  document.addEventListener('click', ev => {
    const b = ev.target.closest && ev.target.closest('[data-crn],[data-crsave]'); if (!b || !live()) return;
    if (b.dataset.crsave) { socket.emit('vote', { roomId: G.roomId, targetId: null, save: true }); G.myVote = 'SAVE'; }
    else {
      G.cr.use = +b.dataset.crn;
      if (G.myVote === 'SAVE') G.myVote = null;   // ためるのをやめた：まだ相手を選んでいないので、サーバーの「ためる」はそのまま（時間切れでも、ためた時と同じ）
      else if (G.myVote && G.myVote !== 'SKIP') socket.emit('vote', { roomId: G.roomId, targetId: G.myVote, n: G.cr.use });   // もう投票していたら、票の数だけ変える
    }
    sfx('pop'); redraw();
    if (b.dataset.crsave && saved !== G.round) { saved = G.round; fx('save', { votes: G.cr.votes, tap: true }); }
    else if (!b.dataset.crsave && G.myVote && G.myVote !== 'SKIP') { clearTimeout(ut); const r = G.round; ut = setTimeout(() => { if (live() && G.round === r && G.myVote && G.myVote !== 'SAVE' && G.myVote !== 'SKIP') useFx(); }, 1300); }   // －＋ で選んでいる途中には出さない
  });

  /* ── 演出 ── */
  const busy = () => !G || G.subphase === undefined || G.transitioning || G.dawn || !$('s-game').classList.contains('active');
  // 自分だけに出る演出（千里眼・ためる・まとめて使う）。フェーズが変わったら、すぐ閉じる。残りの時間が足りない時は出さない
  const fx = (k, o) => window.CreatorShow && !(k !== 'sight' && _timerInterval && _timerEnd - Date.now() < 4000) ? CreatorShow.fx(k, Object.assign({ until: busy }, o)) : Promise.resolve();
  function useFx() { if (use() > 1 && used !== G.round) { used = G.round; fx('use', { votes: use(), tap: true }); } }   // 2票以上まとめて使う時、1日に1回だけ
  async function shows(list, k) {
    for (const s of (list || []).filter(x => x.k === k)) {
      const kind = k === 'rise' ? 'rebirth' : 'blessing', me = !!mine[kind]; delete mine[kind];
      if (window.CreatorShow) await CreatorShow.fx(kind, { mine: me, votes: s.n || 1, label: k === 'rise' ? 'だれかが、死の淵からよみがえった' : `${s.n}票が、どこかへ消えました` });
    }
  }
  const ending = d => { const c = d.creator || {}; return window.CreatorShow ? CreatorShow.ending('1', [['見破った役職', `${c.sights || 0}人`], ['消した票', `${c.erased || 0}票`], ['輪廻転生', c.reborn ? 'よみがえった' : '使わなかった']]) : Promise.resolve(true); };
  // 制作者（？？？）がいる部屋では、始まった時に演出を読み込んでおく
  socket.on('roleRevealStart', () => setTimeout(() => { if (window.CreatorShow && (on() || (window.CreatorUI && CreatorUI.has(G.rolePool)))) CreatorShow.preload('1'); }, 500));

  socket.on('gameStarted', () => { reset(); if (window.CreatorShow) CreatorShow.stop(); });
  socket.on('creatorInfo', d => { if (!d) return; G.cr = d; if (G.myRole === 'creator') redraw(); });
  socket.on('resync', d => { reset(); if (!d) return; if (d.cr) G.cr = d.cr; ((d.memo && d.memo.sight) || []).forEach(r => { G.sight[r.targetId] = r; }); redraw(); });
  socket.on('sightResult', d => {
    G.seerDivineUsed = true; G.sight[d.targetId] = d; if (wwReplaying()) sfx('ability');
    addLog(`👁️【千里眼】${d.name} の役職は ${d.roleIcon} ${d.roleName} です`, 'sys');
    redraw(); if (!wwReplaying()) fx('sight', { name: d.name, role: [d.roleIcon, d.roleName], tap: true });
  });
  // よみがえった・票を消した：すぐあとに届く結果のウィンドウに、自分だけの1行を足す
  socket.on('creatorFx', d => {
    const t = d.kind === 'rebirth' ? '輪廻転生！ あなたは、死の淵からよみがえりました' : `創造主の加護が発動！ あなたへの${d.n}票を消しました${d.voters && d.voters.length ? `（投票した人：${d.voters.join('、')}）` : ''}`;
    addLog('👑 ' + t, 'guard-ok'); if (!wwReplaying()) { note.push(t); mine[d.kind === 'rebirth' ? 'rebirth' : 'blessing'] = 1; }
  });
  const line = () => { const h = note.map(t => `<div class="res-me crn">👑 ${e(t)}</div>`).join(''); note = []; return h; };

  const st = document.createElement('style');
  st.textContent = `
.crv{box-sizing:border-box;margin-top:10px;padding:10px 12px;border:1.5px solid #d9a93a;border-radius:12px;background:linear-gradient(100deg,#2a2008,#12122a);text-align:left}
.crv .h{font-weight:800;color:#ffd76a;font-size:14px}.crv small{display:block;color:#c3c9ee;font-size:12px;margin-bottom:7px}
.crv .n{display:flex;gap:7px;margin:8px 0 6px;flex-wrap:wrap}
.crv button,#sp-foot .crv button{width:auto;min-height:40px;padding:7px 11px;border:1.5px solid #5a66a8;border-radius:10px;background:#11142e;color:#dfe4ff;font:800 14px "Noto Sans JP","Hiragino Sans","Yu Gothic UI",sans-serif;cursor:pointer}
.crv .n button,#sp-foot .crv .n button{min-width:50px}.crv .n button.on,#sp-foot .crv .n button.on{background:#ffcf4a;border-color:#fff;color:#2a1a00}
.crv .sv,#sp-foot .crv .sv{display:block;width:100%;margin-top:8px;border-color:#ffd76a;background:#2b2410;color:#ffe49a}.crv small+.sv{margin-top:0!important}.crv .sv.on,#sp-foot .crv .sv.on{background:#ffcf4a;border-color:#fff;color:#2a1a00}
#sp-foot .crv .n button{flex:1;min-width:0;padding:7px 4px}.crv .n.st{align-items:center}.crv .st b{min-width:62px;text-align:center;padding:8px 6px;border-radius:10px;background:#11142e;color:#dfe4ff;font-size:16px}.crv .st b.on{background:#ffcf4a;color:#2a1a00}
#sp-foot .crv .st b{flex:1.3;min-width:0;padding:10px 2px}.crv button:disabled,#sp-foot .crv button:disabled{opacity:.35;cursor:default}.crv .nb{white-space:nowrap}
html.sp-land .crv small,html.sp-tight .crv small,html.sp-land .crv .lg{display:none}@media(max-width:400px){.crv .lg{display:none}}html.sp-land .crv{padding:8px 9px}html.sp-land .crv .h{font-size:12.5px}html.sp-land .crv .n{gap:5px;margin:6px 0}html.sp-land .crv .sv{margin-top:6px}
.crv button:focus-visible{outline:3px solid #9fb4ff;outline-offset:2px}
.pb.cr-eye{background:#6a4a08;color:#ffe9a8}.pb.cr-eye.sel-seer{background:#ffcf4a;color:#2a1a00;--g:rgba(255,200,80,.85)}
.res-me.crn{background:#241c08;border-color:#d9a93a;color:#ffe49a}
.row-creator td{color:#ffd76a}html.spr[data-room=over] .row-creator{color:#ffd76a}
.cr-ic{display:inline-block;width:30px;height:30px;box-sizing:border-box;border-radius:8px;border:1.5px solid #ffd76a;background:#2a1a3a url(image/creator_icon.webp) center/cover no-repeat;vertical-align:middle;box-shadow:0 0 9px rgba(255,200,80,.7)}
.winner-banner.wcr{color:#ffe08a;text-shadow:0 0 22px rgba(255,190,60,.75)}
.cr-win .rt .row-creator td{color:#ffe49a;background:linear-gradient(90deg,#3a2608,#241804);border-color:#ffd76a;font-weight:800}html.spr[data-room=over] .cr-win .rt .row-creator{color:#ffe49a;background:linear-gradient(100deg,#4a300a,#1e1406);border-color:#ffd76a;box-shadow:0 0 18px rgba(255,200,80,.5)}html.spr .cr-win .rt .row-creator td{background:none}
.cr-face{display:block;width:118px;height:170px;margin:0 auto;background:url(image/creator.webp) center/contain no-repeat}@media(max-height:620px){.cr-face{width:76px;height:110px}}@media(max-height:430px){.cr-face{width:46px;height:66px}#ww-role-modal .t-creator .rr-desc{font-size:12.5px;line-height:1.5}}
#ww-role-modal .rr-card.t-creator{border-color:#ffd76a;box-shadow:0 0 80px rgba(255,190,60,.45)}.rr-card.t-creator :is(.rr-name,.rr-team){color:#ffd76a}
html.sp .pc .pb.cr-eye.sel-seer::after{content:'👁️ 千里眼'}
html.sp.sp-cr[data-ph=night] #players-list,html.sp.sp-cr[data-ph=night] #sp-foot{--a:#ffcf4a;--sel:#3a2c0c}html.sp.sp-cr #sp-last .rt{color:#ffd76a}
#sp-foot .crv{flex:1 0 100%;margin:0}html.sp-port #sp-foot:has(.crv){flex-wrap:wrap}#sp-foot .crv button{min-height:44px}
html.sp-land #sp-foot .crv{flex:none}html.sp-land #sp-foot .crv .n button,html.sp-land #sp-foot .crv .st b{white-space:nowrap;padding:7px 0;font-size:12.5px}html.sp-land .crv .hd{display:none}
html.sp #action-panel .crv{display:none}`;
  document.head.appendChild(st);
  window.WwCreator = { on, memo, tag, voteBox, use, line, shows, ending, useFx };
})();
