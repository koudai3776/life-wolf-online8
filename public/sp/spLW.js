/* =====================================================================
 * 📱 スマホ用のゲーム画面（LIFE WOLF）  土台は spCore.js、見た目は spWW.css と spLW.css
 *   ・ルールや通信は lifeWolf.js のまま。ここでは「今の画面の中身」を並べ直しているだけ
 *   ・PC・待合室・結果画面では何もしない。前の画面にも戻せる（prefs の spUI）
 * ===================================================================== */
(function () {
  if (!window.SpCore) return;
  const H = document.documentElement, $id = id => document.getElementById(id);
  const game = $id('s-game'), list = $id('lwp-player-list'), act = $id('lwp-action'), chat = $id('lwp-chat-messages'), board = $id('g-action');
  if (!game || !list || !act || !chat || !board) return;
  const { esc, el, put, buzz } = SpCore;
  document.querySelector('.lwp-chat-send').id = 'lwp-chat-send';

  /* ---------- 部品を置く ---------- */
  const head = el('div', 'sp-head', game), strip = el('div', 'sp-strip', game), last = el('div', 'sp-last', game), foot = el('div', 'sp-foot', game);
  const hdr = $id('lw-game-header'), phase = el('div', 'sp-phase', hdr, $id('gh-timer-box')), time = el('div', 'sp-time', $id('gh-timer-box'), $id('gh-timer-box').firstChild);
  el('div', 'sp-br', hdr);
  const rx = el('button', 'sp-rx', $id('lwp-chat-row'), $id('lwp-chat-input'));
  rx.type = 'button'; rx.textContent = '⚡'; rx.setAttribute('aria-label', '定型文とリアクション');
  let key = '', unread = 0, pend = null, grd = false, quick = null, ph = 'board';
  const c = SpCore.create({
    tabs: [['act', '🎲', 'ゲーム'], ['chat', '💬', 'チャット'], ['log', '📋', 'ログ'], ['menu', '☰', 'メニュー']],
    active: () => game.style.display !== 'none' && G.phase !== 'lobby' && G.phase !== 'gameover', typing: ['lwp-chat-input'], count: () => (G.players || []).length,
    toggleMenu: () => lwToggleMenu(), sync: () => sync(), onOff: () => H.classList.remove('sp-pick', 'sp-grd', 'sp-ev'),
    onTab(t) {
      if (t === 'chat') { unread = 0; badge('chat', ''); if (window.StickScroll) StickScroll.down(chat); }
      if (t === 'log' && window.StickScroll) StickScroll.down($id('lwp-log'));
      if (quick) quick.close();
    },
  });
  const { badge, setTab, fit, ask } = c;
  $id('lwp-chat-send').addEventListener('mousedown', e => { if (c.on) e.preventDefault(); });   // 送信を押しても、キーボードが閉じないように

  const me = () => (G.players || []).find(p => p.id === G.myId), byId = id => (G.players || []).find(p => p.id === id), nameOf = id => (byId(id) || {}).name;
  const idOf = b => ((b && b.getAttribute('onclick') || '').match(/\('([^']+)'\)/) || [])[1];
  const living = () => { const m = me(); return !!m && m.alive && !m.quit; };
  const ini = p => SpCore.ini(p ? (p.cpu ? '🤖' : p.name) : '？', (p && p.color) || '#8ad0ff');
  const PH = { ability: 'ability', council: 'discuss', voting: 'vote', wolfAction: 'night', shop: 'shop', shopClosed: 'shop', rolling: 'board', moving: 'board', event: 'board', jailSkip: 'board', waiting: 'board' };
  const LB = { ability: '能力', council: '会議', voting: '投票', wolfAction: '人狼行動', shop: 'ショップ', shopClosed: '閉店', rolling: '移動', moving: '移動中', event: 'できごと', jailSkip: '一回休み', resultAck: '結果確認' };
  const info = () => G.phase === 'ability' ? G.abilityInfo : G.phase === 'wolfAction' ? G.wolfAbilityInfo : null;

  /* ---------- ⚡ 定型文 ----------
     占い・神父の結果は、本物でなくても同じように選べる（画面をのぞかれても、役職がばれないように） */
  const SEER = (n, w) => `【占い結果】${n} を占ったら……${w ? '🐺 人狼でした！' : '🕊️ 人狼ではありませんでした'}`, PRIEST = (n, w) => `【神父】${lwExecWord()}を受けた ${n} は……${w ? '🐺 人狼でした！' : '🕊️ 人狼ではありませんでした'}`;
  function phrases() {
    if (!living() || !PH[G.phase] || ['board', 'shop'].includes(PH[G.phase]) || (G.phase === 'wolfAction' && G.myRoleTeam !== 'wolf')) return null;
    const ps = (G.players || []).filter(p => p.id !== G.myId), names = ps.filter(p => p.alive && !p.quit).map(p => p.name), all = ps.map(p => p.name), elim = G.elimination === 'elim';
    const hurt = ps.filter(p => elim ? !p.alive : p.convictions).map(p => p.name);
    if (G.phase === 'wolfAction' || (window.TeamChat && TeamChat.mode === 'team' && !!lwTeamInfo())) return { team: true, names, cats: [
      { label: '👉 人について', items: ['{n}を狙おう', '{n}はやめよう', '{n}は占い師っぽい', '{n}は警備員っぽい', '{n}に投票しよう', elim ? '{n}に合わせよう' : '{n}はお金を持っていそう'] },
      { label: '💬 ひとこと', items: ['賛成！', '反対！', 'まかせる！', 'どうする？', 'わたしが占い師を名乗る', '目立たないようにしよう', '了解！', 'ありがとう！'] } ] };
    const mine = Object.entries(G.myRole === 'seer' ? G.seerMarks || {} : G.myRole === 'priest' ? G.priestMarks || {} : {}).map(([id, r]) => ({ n: nameOf(id), w: typeof r === 'boolean' ? r : r.isWolf })).filter(x => x.n);
    return { names, cats: [
      { label: '👉 人について', items: ['{n}があやしい', '{n}は信じられる', '{n}に投票しよう', '{n}はどう思う？', '{n}の話を聞きたい', '{n}を占ってほしい', '{n}がお金を増やしている気がする', '{n}はまだ残そう'] },
      { label: '🎭 名乗る・結果', items: mine.map(x => ({ t: (G.myRole === 'seer' ? SEER : PRIEST)(x.n, x.w), label: `📓 ${x.n} → ${x.w ? '🐺 人狼' : '🕊️ 人狼ではない'} と発表`, wide: true, mine: true })).concat(
        [['🔮', '占い師'], ['⛪', '神父'], ['🕵️', '探偵'], ['⚖️', '弁護士'], ['💂', '警備員'], ['👤', '市民']].map(([ic, r]) => ({ t: `わたしは${r}です`, label: `${ic} ${r}です` })),
        [{ t: SEER('{n}', true), label: '🔮 {n}は人狼だった', names: all }, { t: SEER('{n}', false), label: '🔮 {n}は人狼ではなかった', names: all }],
        hurt.length ? [{ t: PRIEST('{n}', true), label: '⛪ {n}は人狼だった', names: hurt }, { t: PRIEST('{n}', false), label: '⛪ {n}は人狼ではなかった', names: hurt }] : []) },
      { label: '💬 ひとこと', items: ['よろしく！', 'わたしは人狼じゃない！', '占い師は名乗り出て！', 'お金を取られた！', '賛成！', '反対！', 'まだ早くない？', 'ちょっと待って！', '情報が少ないね', '今回はスキップしよう', 'もっと話そう', 'そろそろ決めよう'] } ] };
  }
  function say(t) {
    if (!phrases() || !chatGuard($id('lwp-chat-input'))) return false;   // 続けて送りすぎた時は、少し待ってもらう（打つ時と同じ決まり）
    socket.emit('lw:phaseChat', { roomId: G.roomId, message: t, team: window.TeamChat ? TeamChat.flag() : G.phase === 'wolfAction' });
  }
  if (window.PcQuick) PcQuick.create({ row: $id('lwp-chat-row'), input: $id('lwp-chat-input'), header: $id('lw-game-header'), state: phrases, key: () => G.phase + '|' + G.round, to: lwTeamInfo, send: say });   // 💻 PCの画面
  quick = window.SpQuick && SpQuick.create({ btn: rx, before: $id('lwp-chat-row'), input: $id('lwp-chat-input'), reactions: ['😀', '👍', '❗', '🤔', '😂'], state: phrases, react: say, send: say });

  /* ---------- 📳 振動 ----------
     能力・人狼行動の始まりは、生きている全員が同じように震える（役職がばれないように）。選び忘れは光だけ */
  socket.on('lw:turnStart', d => { if (d && d.player && d.player.id === G.myId && !d.jailSkip) buzz('turn'); });
  socket.on('lw:voteStart', () => { if (living()) buzz('turn'); });
  ['lw:shopPhaseStart', 'lw:abilityPhaseStart', 'lw:councilStart', 'lw:wolfPhaseStart'].forEach(ev => socket.on(ev, () => { if (living()) buzz('soft'); }));
  let warned = '';
  function remind(sec) {
    const k = G.phase + '|' + G.round; if (sec !== 10 || warned === k || !living()) return;
    if (G.phase === 'voting' && !G.myVoted) { warned = k; buzz('warn'); return; }
    const picked = G.phase === 'ability' ? G.myAbilityTargetId || G.myAbilitySkipped : G.myWolfAbilityTargetId || G.myWolfSkipped;
    if (info() && info().ability && !picked && list.querySelector('.lwp-vote-btn')) { warned = k; buzz('warn', true); }
  }

  /* ---------- 画面の中身を作る ---------- */
  function sync() {
    if (!c.on) return;
    const tab = c.tab, ps = G.players || [], alive = living(), P = G.phase, cur = ps[G.currentTurn];
    const view = $id('lw-view-board').style.display !== 'none' ? 'board' : $id('lwp-right').classList.contains('shop-mode') ? 'shop' : 'phase';
    if (PH[P]) ph = PH[P]; else if (view !== 'phase') ph = view;
    H.dataset.ph = ph; H.dataset.view = view;
    // 場面が変わったら、使うタブに切り替える。自分の番が来た時も、盤面に戻す
    const mine = view === 'board' && !!cur && cur.id === G.myId, k = [view, ph, G.round, mine, alive].join('|');
    if (k !== key) { key = k; pend = null; grd = false; setTab(view === 'phase' && (ph === 'discuss' || !alive) ? 'chat' : 'act'); return; }
    // 上のバー
    put(phase, `${LB[P] || '準備中'}<small>ラウンド${G.round || 1}</small>`); clock();
    const ex = $id('gh-extend-btn'); if (H.classList.contains('sp-nar') && /^⏱ ?\+60秒$/.test(ex.textContent.trim())) ex.dataset.short = '1'; else delete ex.dataset.short;
    const inv = G.myInventory || [], bag = $id('gh-inventory-chip');
    if (inv.length) bag.dataset.n = inv.length; else delete bag.dataset.n;
    bag.classList.toggle('sp-use', alive && !lwAmIJailed() && inv.some(id => { const it = LW_SHOP_ITEMS.find(x => x.id === id); return it && !it.passive && (it.phases || []).includes(P); }));
    H.classList.toggle('sp-ev', view === 'board' && !!board.querySelector('.event-card, .evx-flip'));
    H.classList.toggle('sp-many', ps.length > 10);
    // 参加者の列
    put(strip, ps.map(p => `<div style="--pc:${p.color}" class="${p.alive ? '' : 'd'}${p.id === G.myId ? ' m' : ''}${view === 'board' && p === cur ? ' cur' : ''}"><span>${!p.alive ? '💀' : !p.cpu && p.avatar ? lwAv(p, 32, ini(p)) : ini(p)}</span><i>${p.offline ? '📴' : ''}${esc(p.name)}</i>${view === 'board' ? `<small>${esc(lwPosLabel(p.position))}</small>` : ''}</div>`).join(''));
    if (c.kind === 'port' && strip._cur !== G.currentTurn + view) { strip._cur = G.currentTurn + view; const e = strip.querySelector('.cur'); if (e) strip.scrollTo({ left: e.offsetLeft - strip.clientWidth / 2 + e.offsetWidth / 2, behavior: 'smooth' }); }
    if (c.kind === 'land' && view === 'board' && c.tab === 'act') {   // 横の盤面：入りきらない人数なら2列。それでも多い時は、手番の人が見える所まで動かす
      const h = strip.clientHeight, n = ps.length; if (h) { strip.classList.toggle('sm', n * 30 + 4 > h && n * 25 + 6 <= h); strip.classList.toggle('two', n * 25 + 6 > h); }
      const e = strip.querySelector('.cur'), k = G.currentTurn + '|' + h; if (e && strip._land !== k) { strip._land = k; strip.scrollTop = Math.max(0, e.offsetTop - strip.offsetTop - (h - e.offsetHeight) / 2); }
    } else strip.classList.remove('two', 'sm');
    if (view === 'board') {   // 盤面：最近のできごと
      const logs = [...$id('lwp-log').querySelectorAll('.le')].slice(-6).reverse();
      put(last, logs.length ? `<button type="button" class="cp" data-go="log"><span>📋 最近のできごと</span><span>開く ›</span></button>${logs.map(x => `<div class="ln">${esc(x.textContent)}</div>`).join('')}` : '');
      return;
    }
    if (view === 'shop') return;
    // カード
    list.querySelectorAll('.lwp-pc').forEach((e, i) => { const p = ps[i], d = e.querySelector('.lwp-pc-dot'); if (p && d && !e.querySelector('.sp-ini')) d.insertAdjacentHTML('afterend', p.alive ? ini(p) : SpCore.ini('💀', '#888')); });
    const I = info(), cfg = I && I.ability ? LW_ABILITY_UI[I.ability.id] || {} : {}, self = !!(I && I.selfTargetable), lock = P === 'ability' && !!(I && I.lockable);
    const btns = [...list.querySelectorAll('.lwp-vote-btn:not(.guard)')], law = P === 'voting' && !!list.querySelector('.lwp-vote-btn.guard');
    if (!law) grd = false;
    H.classList.toggle('sp-grd', grd);
    const pick = alive && btns.length > 0 && (P === 'voting' || !!(I && I.ability));   // 結果の確認中など、選べない時は説明のまま
    H.classList.toggle('sp-pick', pick);
    if (!pick || !lock || self) pend = null;
    if (pend && !btns.some(b => idOf(b) === pend)) pend = null;
    list.querySelectorAll('.lwp-pc').forEach(e => { const b = e.querySelector('.lwp-vote-btn:not(.guard)'); e.classList.toggle('sp-pend', !!pend && idOf(b) === pend); });
    // 見出し
    let h = '';
    if (pick && P === 'voting') {
      const v = G.voteProgress || {}, n = `<b>${v.voted || 0}</b> / ${v.total || ps.filter(p => p.alive).length}票`;
      h = grd ? ['⚖️ 誰を守る？', `${lwExecWord()}から1人を守れます。何度でも変えられます`] : [G.elimination === 'survive' ? '誰に罰則を与える？' : '誰を処刑する？', '名前を押すと投票。何度でも変えられます', n];
    } else if (pick) {
      const q = cfg.question || I.ability.name, t = nameOf(P === 'ability' ? G.myAbilityTargetId : G.myWolfAbilityTargetId), note = (q.match(/（(.+)）/) || [])[1];
      h = [`${cfg.icon || '🎯'} ${esc(q.replace(/（.+）/, ''))}`, self ? esc(lwModeText(I.ability.desc || G.myAbilityDesc || '')) : t ? `<b>${esc(t)}</b> ${cfg.actVerb || 'を選びました'}（変えられます）` : esc(note || (lock ? '選んだあと、下のボタンで決めます' : '名前を押して選びます。変えられます'))];
    }
    put(head, h ? `<div><h2>${h[0]}</h2><p>${h[1]}</p></div>${h[2] ? `<span>${h[2]}</span>` : ''}` : '');
    // 仲間・結果メモ・最新の発言
    let b = '';
    const mates = G.myRoleTeam === 'wolf' && G.allies && G.allies.members ? G.allies.members.filter(m => m.id !== G.myId).map(m => esc(m.name)) : [];
    if (alive && mates.length) b += `<div class="tm">🐺 仲間：<b>${mates.join('、')}</b></div>`;
    const memo = pick && P !== 'voting' ? [...act.querySelectorAll('.seer-row')] : [];
    if (memo.length) b += `<div class="rt">📓 これまでの結果</div>${memo.map(x => `<div class="rs">${esc(x.textContent)}</div>`).join('')}`;
    const night = P === 'wolfAction';
    if (alive && (P === 'ability' || P === 'voting' || (night && G.myRoleTeam === 'wolf'))) {
      const ls = [...chat.querySelectorAll('.lwp-cm-av')].filter(x => x.classList.contains('tmc-m') === night).slice(c.kind === 'land' ? -4 : -2);
      b += `<button type="button" class="cp" data-go="chat"><span>${night ? '🤫 仲間のチャット' : '💬 最新の発言'}</span><span>開く ›</span></button>`
        + ls.map(x => { const n = x.querySelector('.lwp-cm-name'), nm = n.textContent.replace(/：$/, ''), all = x.querySelector('.lwp-cm-body').textContent; return `<div class="ln"><b>${esc(nm)}</b>${esc(all.slice(all.indexOf(n.textContent) + n.textContent.length))}</div>`; }).join('');
    }
    put(last, b);
    // 下の大きいボタン
    let f = '';
    const skip = (on, a, no, yes) => `<button type="button" data-a="${a}" class="${on ? 'on' : ''}">${on ? yes : no}</button>`;
    if (pick && P === 'voting') {
      if (law) f += grd ? '<button type="button" data-a="vot">🗳️ 投票を選ぶ</button>' : '<button type="button" class="ac" data-a="grd">⚖️ 守る人を選ぶ</button>';
      f += grd ? skip(G.myGuardSkipped, 'gskip', '⏭ 守らない', '✓ 守らない') : skip(G.myVoted && !G.myVoteTargetId, 'skip', '⏭ 投票をスキップ', '✓ スキップ中');
      if (LwCreator.on()) f += LwCreator.voteBox();   // 👑
    } else if (pick) {
      if (self) f += `<button type="button" class="go" data-a="self">${cfg.icon || '🎯'} ${esc(I.ability.name)}を使う</button>`;
      else if (lock) f += `<button type="button" class="go" data-a="go"${pend ? '' : ' disabled'}>${pend ? `${esc(nameOf(pend))} に決める` : '選んでください'}</button>`;
      f += P === 'ability' ? skip(G.myAbilitySkipped, 'askip', '⏭ 使わない', '✓ 使わない') : skip(G.myWolfSkipped, 'wskip', '⏭ 使わない', '✓ 使わない');
    }
    put(foot, f);
    badge('act', tab !== 'act' && pick && !(P === 'voting' ? G.myVoted : P === 'ability' ? G.myAbilityTargetId || G.myAbilitySkipped : G.myWolfAbilityTargetId || G.myWolfSkipped) ? '!' : '');   // まだ選んでいない印
    rx.disabled = !phrases(); if (quick) quick.draw();
  }
  const clock = () => SpCore.clock($id('gh-timer-text'), time);

  /* ---------- 押した時 ---------- */
  // 占いなど、やり直せない能力は「選ぶ」だけにして、下のボタンで決める
  list.addEventListener('click', e => {
    if (!c.on || G.phase !== 'ability' || !(G.abilityInfo && G.abilityInfo.lockable)) return;
    const b = e.target.closest('.lwp-vote-btn'); if (!b) return;
    e.stopPropagation(); e.preventDefault();
    const id = idOf(b); pend = pend === id ? null : id;
    if (window.LwAudio) LwAudio.sfx('pop');
    sync();
  }, true);
  last.addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) setTab(b.dataset.go); });
  strip.addEventListener('click', () => setTab('act'));
  foot.addEventListener('click', e => {
    const b = e.target.closest('button'), a = b && b.dataset.a; if (!a) return;
    if (a === 'skip') castVote(null);
    if (a === 'gskip') skipVoteGuard();
    if (a === 'askip') { pend = null; skipAbility(); }
    if (a === 'wskip') skipWolfAbility();
    if (a === 'go' && pend) { const id = pend; pend = null; useAbility(id); }
    if (a === 'self') useAbility(G.myId);
    if (a === 'grd' || a === 'vot') grd = a === 'grd';
    sync();
  });
  document.addEventListener('click', e => {   // 持ち物の外を押したら閉じる
    const m = $id('lw-shop-modal'); if (!c.on || !m || m.style.display === 'none' || m.contains(e.target) || !e.target.isConnected || e.target.closest('#gh-inventory-chip') || !game.contains(e.target) && e.target.closest('#lwd-ov, button, a, input')) return;   // 上に出ている窓のボタンは、そのまま押せるように
    closeShopModal(); e.preventDefault(); e.stopPropagation();
  }, true);

  /* ---------- 変化を見張る ---------- */
  const watch = (e, o) => e && new MutationObserver(ask).observe(e, o);
  watch(list, { childList: true }); watch(act, { childList: true, subtree: true, characterData: true }); watch(board, { childList: true });
  watch($id('lwp-log'), { childList: true }); watch($id('g-player-list'), { childList: true }); watch($id('g-phase'), { childList: true, characterData: true, subtree: true });
  watch($id('lwp-right'), { attributes: true, attributeFilter: ['class'] }); watch($id('lw-view-board'), { attributes: true, attributeFilter: ['style'] });
  watch($id('g-my-asset'), { childList: true });
  new MutationObserver(() => remind(clock())).observe($id('gh-timer-text'), { childList: true, characterData: true, subtree: true });
  new MutationObserver(fit).observe(game, { attributes: true, attributeFilter: ['style'] });
  socket.on('lw:gameOver', () => setTimeout(fit, 0));   // 結果画面では今までの画面に戻す
  new MutationObserver(ms => { ms.forEach(m => m.addedNodes.forEach(n => {
    if (n.nodeType !== 1 || !n.classList.contains('lwp-cm-av')) return;
    const b = n.querySelector('.lwp-cm-name'), nm = b.textContent.replace(/：$/, ''), p = (G.players || []).find(q => q.name === nm), mine = nm === G.myName;
    n.classList.toggle('sp-me', mine);
    if (/：$/.test(b.textContent)) b.innerHTML = `${esc(nm)}<i class="sp-co" style="font-style:normal">：</i>`;
    const ic = n.querySelector('.lwp-cm-ic'); if (ic && ic.querySelector('.lwp-cm-dot') && !ic.querySelector('img')) ic.insertAdjacentHTML('beforeend', ini(p));
    if (!mine && p && c.tab !== 'chat') { unread++; badge('chat', unread > 99 ? '99+' : String(unread)); }
  })); ask(); }).observe(chat, { childList: true });
  socket.on('lw:gameStarted', () => { key = ''; unread = 0; pend = null; grd = false; badge('chat', ''); setTimeout(fit, 0); });
  socket.on('lw:resync', () => setTimeout(fit, 0));
  fit();
  window.SpLW = c;
})();
