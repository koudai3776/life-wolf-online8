/* =====================================================================
 * 📱 スマホ用のゲーム画面（人狼ONLINE）  見た目は spWW.css
 *   ・スマホの大きさで、ゲーム中の時だけ動く。PC・待合室・結果画面では何もしない
 *   ・ルールや通信は script.js のまま。ここでは「今の画面の中身」を並べ直しているだけ
 *   ・マイページの「📱 スマホの画面」か、ゲーム中のメニューから、前の画面に戻せる（prefs の spUI）
 * ===================================================================== */
(function () {
  if (!window.SpCore) return;
  const H = document.documentElement, $id = id => document.getElementById(id);
  const main = $id('game-main'), list = $id('players-list'), act = $id('action-panel'), chat = $id('chat-messages');
  if (!main || !list || !act || !chat) return;
  const { esc, el, put, buzz } = SpCore;

  /* ---------- 部品を置く ---------- */
  const head = el('div', 'sp-head', main, main.firstChild), strip = el('div', 'sp-strip', main, head.nextSibling);
  const last = el('div', 'sp-last', main), foot = el('div', 'sp-foot', main);
  const phase = el('div', 'sp-phase', $id('game-header'), $id('timer-box')), time = el('div', 'sp-time', $id('timer-box'), $id('timer-box').firstChild);
  const rx = el('button', 'sp-rx', $id('chat-row'), $id('chat-input'));
  rx.type = 'button'; rx.textContent = '⚡'; rx.setAttribute('aria-label', '定型文とリアクション');
  let key = '', unread = 0, pend = null, acc = false, quick = null;
  const c = SpCore.create({
    tabs: [['act', '👥', 'みんな'], ['chat', '💬', 'チャット'], ['log', '📋', 'ログ'], ['menu', '☰', 'メニュー']],
    active: () => $id('s-game').classList.contains('active'), typing: ['chat-input', 'spec-input'], count: () => (G.players || []).length,
    toggleMenu: () => wwToggleMenu(), sync: () => sync(), onOff: () => H.classList.remove('sp-pick', 'sp-acc', 'sp-wait'),
    onTab(t) {
      if (t === 'chat') { unread = 0; badge('chat', ''); if (window.StickScroll) { StickScroll.down(chat); StickScroll.down($id('spec-messages')); } }
      if (t === 'log' && window.StickScroll) StickScroll.down($id('log-area'));
      if (t !== 'act') { acc = false; H.classList.remove('sp-acc'); }
      if (quick) quick.close();
    },
  });
  const { badge, setTab, fit, ask } = c;

  /* ---------- チャットの入力 ---------- */
  // 送信を押しても、キーボードが閉じないように（続けて話せる）
  ['btn-send', 'btn-spec'].forEach(id => $id(id).addEventListener('mousedown', e => { if (c.on) e.preventDefault(); }));

  /* ---------- ⚡ 定型文 ----------
     昼：全員への言葉／夜（と「仲間」の画面）：仲間への言葉。
     占い・霊媒の結果は、本物の占い師でなくても同じように選べる（画面をのぞかれても、役職がばれないように） */
  let pool = {};   // 役職構成（隠す設定の時は空で届く）
  socket.on('gameStarted', r => { pool = (r && r.rolePool) || {}; });
  socket.on('resync', d => { pool = (d && d.room && d.room.rolePool) || {}; });
  const CO = ['seer', 'medium', 'guard', 'knight', 'shared', 'apothecary', 'mayor', 'villager'];
  const RES = (who, n, wolf) => who === 'medium' ? `【霊媒師】処刑された ${n} は……${wolf ? '🐺 人狼でした！' : '🕊️ 人狼ではありませんでした'}` : `【占い師】${n} を占ったら……${wolf ? '🐺 人狼でした！' : '🕊️ 人狼ではありませんでした'}`;
  function phrases() {
    if (!isAlive() || $id('chat-input').disabled) return null;
    const ps = G.players || [], others = ps.filter(p => p.alive && p.name !== G.myName).map(p => p.name), gone = ps.filter(p => !p.alive).map(p => p.name), all = ps.filter(p => p.name !== G.myName).map(p => p.name);
    const mate = G.subphase === 'night' || (window.TeamChat && TeamChat.mode === 'team' && !!wwTeamInfo());
    if (mate) {
      const wolf = isWolfRole(G.myRole), vamp = isVampRole(G.myRole);
      return { team: true, names: others, cats: [
        { label: '👉 人について', items: (wolf ? ['{n}を狙おう', '{n}はやめよう', '{n}は占い師っぽい', '{n}は狩人っぽい'] : vamp ? ['{n}を噛もう', '{n}はやめよう', '{n}は人狼っぽい', '{n}は占い師っぽい'] : ['{n}は人狼っぽい', '{n}は信じられる']).concat(['{n}に投票しよう', '{n}に合わせよう']) },
        { label: '💬 ひとこと', items: ['賛成！', '反対！', 'まかせる！', 'どうする？', 'わたしが占い師を名乗る', 'わたしが霊媒師を名乗る', '目立たないようにしよう', '名乗らないでいよう', '了解！', 'ありがとう！'] },
      ] };
    }
    // 名乗る：役職構成が公開されている時は、その中の村人陣営の役職だけ
    const open = Object.keys(pool).some(k => pool[k] > 0);
    const co = CO.filter(r => ROLE_MAP[r] && (open ? pool[r] > 0 || r === 'villager' : !ROLE_MAP[r].unlock)).map(r => ({ t: `わたしは${ROLE_MAP[r].name}です`, label: `${ROLE_MAP[r].icon} ${ROLE_MAP[r].name}です` }));
    const mine = G.myRole === 'seer' ? Object.entries(G.seerResults || {}).map(([id, r]) => ({ n: nameOf(id), r })) : G.myRole === 'medium' ? Object.entries(G.mediumResults || {}).map(([id, r]) => ({ n: nameOf(id) || r.name, r })) : [];
    return { names: others, cats: [
      { label: '👉 人について', items: ['{n}があやしい', '{n}は信じられる', '{n}に投票しよう', '{n}はどう思う？', '{n}の話を聞きたい', '{n}を占ってほしい', '{n}に賛成！', '{n}はまだ残そう'] },
      { label: '🎭 名乗る・結果', items: mine.map(x => ({ t: RES(G.myRole, x.n, x.r.isWolf), label: `📓 ${x.n} → ${x.r.isWolf ? '🐺 人狼' : '🕊️ 人狼ではない'} と発表`, wide: true, mine: true })).concat(co, [
        { t: RES('seer', '{n}', true), label: '🔮 {n}は人狼だった', names: all }, { t: RES('seer', '{n}', false), label: '🔮 {n}は人狼ではなかった', names: all }],
        gone.length ? [{ t: RES('medium', '{n}', true), label: '👁️ {n}は人狼だった', names: gone }, { t: RES('medium', '{n}', false), label: '👁️ {n}は人狼ではなかった', names: gone }] : []) },
      { label: '💬 ひとこと', items: ['よろしく！', 'わたしは人狼じゃない！', '占い師は名乗り出て！', '霊媒師の結果は？', '賛成！', '反対！', 'まだ早くない？', 'ちょっと待って！', '情報が少ないね', '今日はスキップしよう', 'もっと話そう', 'そろそろ決めよう'] },
    ] };
  }
  const sayWW = t => {
    if (!isAlive() || (G.subphase === 'night' && !wwNightChat())) return false;
    if (!chatGuard($id('chat-input'))) return false;   // 続けて送りすぎた時は、少し待ってもらう（打つ時と同じ決まり）
    socket.emit('chat', { roomId: G.roomId, message: t, team: wwTeamFlag() });
  };
  if (window.PcQuick) PcQuick.create({ row: $id('chat-row'), input: $id('chat-input'), header: $id('game-header'), state: phrases, key: () => G.subphase + '|' + G.round, to: wwTeamInfo, send: sayWW });   // 💻 PCの画面
  quick = window.SpQuick && SpQuick.create({ btn: rx, before: $id('chat-row'), input: $id('chat-input'), reactions: REACTION_EMOJIS, state: phrases, react: r => sendReaction(r), send: sayWW });

  /* ---------- 📳 振動 ----------
     夜の始まりは全員が同じように震える（震えた人の役職がばれないように）。夜の選び忘れは、光だけで知らせる */
  socket.on('nightStart', () => { if (isAlive()) buzz('soft'); });
  socket.on('discussStart', () => { if (isAlive()) buzz('soft'); });
  socket.on('votePhaseStart', () => { if (isAlive()) buzz('turn'); });
  let warned = '';
  function remind(sec) {
    const k = G.subphase + '|' + G.round; if (sec !== 10 || warned === k || !isAlive() || G.transitioning) return;
    if (G.subphase === 'vote' && !G.myVote) { warned = k; buzz('warn'); }
    else if (G.subphase === 'night' && !G.myNightTarget && list.querySelector('button.pb:not(.acc)')) { warned = k; buzz('warn', true); }
  }

  /* ---------- 名前の1文字目のまる（アバターを選んでいない人） ---------- */
  const COL = ['#6b9bff', '#ff7a7a', '#ff9ed0', '#ffb84a', '#6fd6a0', '#8ad0ff', '#c79bff', '#ffd84a', '#7ae0d6', '#ff9a6a', '#f0a0ff', '#9ad05a', '#ffc0a0', '#a0b0ff', '#ff80a8'];
  const ini = name => { const i = (G.players || []).findIndex(p => p.name === name); return SpCore.ini(name, COL[(i < 0 ? 0 : i) % COL.length]); };
  function face(box, name) {
    if (!box || box.querySelector('.sp-ini, img') || box.textContent.trim() !== '😊') return;
    box.classList.add('sp-has-ini'); box.insertAdjacentHTML('beforeend', ini(name));
  }

  /* ---------- 画面の中身を作る ---------- */
  const me = () => (G.players || []).find(p => p.name === G.myName), nameOf = id => ((G.players || []).find(p => p.id === id) || {}).name;
  const idOf = b => ((b && b.getAttribute('onclick') || '').match(/\('([^']+)'\)/) || [])[1];

  function sync() {
    if (!c.on) return;
    const tab = c.tab;
    const sp = G.subphase, alive = isAlive(), players = G.players || [];
    H.dataset.ph = sp;
    // フェーズが変わったら、使うタブに切り替える（死亡した人はチャット）
    const k = [sp, G.round, alive].join('|');
    if (k !== key) { key = k; pend = null; acc = false; setTab(alive && sp !== 'discuss' ? 'act' : 'chat'); return; }
    // 上のバー
    const lb = G.transitioning ? (G._waitLabel ? G._waitLabel.replace(/^\S+\s/, '') : '準備中') : sp === 'night' ? (G.dawn ? '夜明け前' : '夜') : sp === 'discuss' ? '議論' : '投票';
    put(phase, `${esc(G.dawn ? '夜明け前' : lb)}<small>${sp === 'night' ? `第${G.round || 1}夜` : `${G.round || 1}日目`}</small>`);
    clock();
    const ex = $id('ww-extend-btn'); if (ex) { if (innerWidth < 350 && /^⏱ ?\+60秒$/.test(ex.textContent.trim())) ex.dataset.short = '1'; else delete ex.dataset.short; }
    // カード
    H.classList.toggle('sp-many', players.length > 10); H.classList.toggle('sp-vamp', isVampRole(G.myRole));
    list.querySelectorAll('.pc').forEach((c, i) => { const p = players[i]; if (p) face(c.querySelector('.pc-icon'), p.name); });
    const accs = list.querySelector('button.pb.acc'); if (!accs) acc = false;
    H.classList.toggle('sp-acc', acc); H.classList.toggle('sp-cr', G.myRole === 'creator');
    const picks = !!list.querySelector('button.pb:not(.acc)'), done = !!list.querySelector('span.pb.sel-seer'), cr = G.myRole === 'creator', seer = (G.myRole === 'seer' || cr) && sp === 'night';
    const pick = alive && !G.transitioning && (picks || acc || done);
    H.classList.toggle('sp-pick', pick); H.classList.toggle('sp-wait', !!G.transitioning || !alive);
    if (!seer || done) pend = null;
    if (pend && !(players.find(p => p.id === pend) || {}).alive) pend = null;
    list.querySelectorAll('.pc').forEach(c => { const b = c.querySelector('button.pb:not(.acc)'); c.classList.toggle('sp-pend', !!pend && idOf(b) === pend); });
    // 見出し
    const t = G.myNightTarget && nameOf(G.myNightTarget), chosen = (w, no) => t ? `<b>${esc(t)}</b> ${w}（変えられます）` : no;
    let h = '';
    if (acc) h = ['⚔️ 誰を断罪する？', '人狼なら倒せます。外れると、自分が死亡します'];
    else if (pick && sp === 'vote') h = ['誰を処刑する？', '名前を押すと投票。何度でも変えられます', `<b>${G.voteCast || 0}</b> / ${G.voteTotal || players.filter(p => p.alive).length}票`];
    else if (pick && seer && cr) h = done ? ['👁️ 見通しました', '結果は下に出ています。朝を待ちましょう'] : ['👁️ 誰の姿を見通す？', '正確な役職が分かります（ひと晩に1人）'];
    else if (pick && seer) h = done ? ['🔮 占いました', '結果は下に出ています。朝を待ちましょう'] : ['🔮 誰を占う？', '人狼かどうかが分かります（ひと晩に1人）'];
    else if (pick && G.myRole === 'guard') h = ['🛡️ 誰を守る？', chosen('を守っています', '名前を押すと、その人を守ります')];
    else if (pick && G.myRole === 'vampire') h = ['🦇 誰を噛む？', chosen('を噛みます', '噛んだ人は、眷属（仲間）になります')];
    else if (pick) h = ['🐺 誰を襲う？', chosen('を狙っています', '名前を押すと、その人を狙います')];
    put(head, h ? `<div><h2>${h[0]}</h2><p>${h[1]}</p></div>${h[2] ? `<span>${h[2]}</span>` : ''}` : '');
    // 仲間・占いの結果・最新の発言
    let b = '';
    if ((pick && !acc) || (sp === 'discuss' && alive)) {
      const team = act.querySelector('.team-reveal-box'); if (team) b += `<div class="tm">${team.innerHTML}</div>`;
      if (seer && cr) { const m = WwCreator.memo('rs'); if (m) b += `<div class="rt">📓 千里眼メモ</div>${m}`; }
      else if (seer) {
        const rs = Object.entries(G.seerResults || {}).map(([id, r]) => `<div class="rs">${r.night ? r.night + '夜目　' : ''}<b>${esc(nameOf(id))}</b> → <span class="${r.isWolf ? 'w' : 'v'}">${r.isWolf ? '🐺 人狼' : '🕊️ 人狼ではない'}</span></div>`);
        if (rs.length) b += `<div class="rt">📓 これまでの結果</div>${rs.join('')}`;
      }
    }
    if (alive && !G.transitioning && (sp === 'vote' || (sp === 'night' && wwNightChat()))) {
      const mate = sp === 'night', ls = [...chat.querySelectorAll('.cm.cm-av')].filter(c => c.classList.contains('tmc-m') === mate).slice(H.classList.contains('sp-land') ? -4 : -2);
      b += `<button type="button" class="cp" data-go="chat"><span>${mate ? '🤫 仲間のチャット' : '💬 最新の発言'}</span><span>開く ›</span></button>`
        + ls.map(c => { const n = c.querySelector('.cm-body > b'), nm = n ? n.textContent.replace(/：$/, '') : ''; return `<div class="ln"><b>${esc(nm)}</b>${esc(c.querySelector('.cm-body').textContent.slice(n ? n.textContent.length : 0))}</div>`; }).join('');
    }
    put(last, b);
    // 下の大きいボタン
    let f = '';
    if (acc) f = '<button type="button" data-a="acc0">やめる</button>';
    else {
      if (alive && !G.transitioning && accs) f += '<button type="button" class="ac" data-a="acc1">⚔️ 断罪する</button>';
      if (pick && sp === 'vote' && cr) f += WwCreator.voteBox();
      if (pick && sp === 'vote') f += `<button type="button" data-a="skip" class="${G.myVote === 'SKIP' ? 'on' : ''}">${G.myVote === 'SKIP' ? '✓ スキップ中' : '⏭ 投票をスキップ'}</button>`;
      if (pick && seer && !done) f += `<button type="button" class="go" data-a="seer"${pend ? '' : ' disabled'}>${pend ? `${cr ? '👁️' : '🔮'} ${esc(nameOf(pend))} ${cr ? 'に千里眼を使う' : 'を占う'}` : cr ? '見通す人を選んでください' : '占う人を選んでください'}</button>`;
    }
    put(foot, f);
    badge('act', tab === 'act' ? '' : accs ? '⚔' : alive && sp === 'vote' && !G.myVote && !G.transitioning ? '!' : '');   // 投票し忘れの印
    // 参加者の列
    put(strip, players.map(p => `<div class="${p.alive ? '' : 'd'}${p.name === G.myName ? ' m' : ''}"><span>${!p.alive ? '💀' : p.cpu ? '🤖' : p.avatar ? wwAv(p, 32, ini(p.name)) : ini(p.name)}</span><i>${p.offline ? '📴' : ''}${esc(p.name)}</i></div>`).join(''));
    rx.disabled = $id('chat-input').disabled; if (quick) quick.draw();
  }
  const clock = () => SpCore.clock($id('timer-text'), time);

  /* ---------- 押した時 ---------- */
  // 占いは、やり直せない → カードは「選ぶ」だけにして、下のボタンで決める
  list.addEventListener('click', e => {
    if (!c.on || !['seer', 'creator'].includes(G.myRole) || G.subphase !== 'night') return;
    const b = e.target.closest('button.pb:not(.acc)'); if (!b) return;
    e.stopPropagation(); e.preventDefault();
    const id = idOf(b); pend = pend === id ? null : id;
    if (window.LwAudio) LwAudio.sfx('pop');
    sync();
  }, true);
  last.addEventListener('click', e => { if (e.target.closest('[data-go]')) setTab('chat'); });
  strip.addEventListener('click', () => setTab('act'));
  foot.addEventListener('click', e => {
    const b = e.target.closest('button'), a = b && b.dataset.a; if (!a) return;
    if (a === 'skip') doVote(null);
    if (a === 'seer' && pend) { const id = pend; pend = null; doNight(id); }
    if (a === 'acc1') acc = true;
    if (a === 'acc0') acc = false;
    sync();
  });

  /* ---------- 変化を見張る ---------- */
  new MutationObserver(ask).observe(list, { childList: true });
  new MutationObserver(ask).observe(act, { childList: true, subtree: true, characterData: true });
  new MutationObserver(() => remind(clock())).observe($id('timer-text'), { childList: true, characterData: true, subtree: true });
  new MutationObserver(fit).observe($id('s-game'), { attributes: true, attributeFilter: ['class'] });
  function msg(n, spec) {
    if (n.nodeType !== 1 || !n.classList.contains('cm')) return;
    const b = n.querySelector('.cm-body > b'), nm = b ? b.textContent.replace(/：$/, '') : '';
    if (b) {
      const mine = nm === G.myName; n.classList.toggle('sp-me', mine);
      if (/：$/.test(b.textContent)) b.innerHTML = `${esc(nm)}<i class="sp-co" style="font-style:normal">：</i>`;
      face(n.querySelector('.cm-ic'), nm);
      if (!mine && c.tab !== 'chat' && (!spec || !isAlive())) { unread++; badge('chat', unread > 99 ? '99+' : String(unread)); }
    }
  }
  const seen = (box, spec) => box && new MutationObserver(ms => { ms.forEach(m => m.addedNodes.forEach(n => msg(n, spec))); ask(); }).observe(box, { childList: true });
  seen(chat); seen($id('spec-messages'), true);
  socket.on('gameStarted', () => { key = ''; unread = 0; pend = null; acc = false; badge('chat', ''); });

  fit();
  window.SpWW = c;
})();
