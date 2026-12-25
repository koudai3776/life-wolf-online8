/* =====================================================================
 * 📱 スマホ用のゲーム画面（人狼ONLINE）  見た目は spWW.css
 *   ・スマホの大きさで、ゲーム中の時だけ動く。PC・待合室・結果画面では何もしない
 *   ・ルールや通信は script.js のまま。ここでは「今の画面の中身」を並べ直しているだけ
 *   ・マイページの「📱 スマホの画面」か、ゲーム中のメニューから、前の画面に戻せる（prefs の spUI）
 * ===================================================================== */
(function () {
  const H = document.documentElement, $id = id => document.getElementById(id);
  const main = $id('game-main'), list = $id('players-list'), act = $id('action-panel'), chat = $id('chat-messages');
  if (!main || !list || !act || !chat) return;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const el = (tag, id, parent, before) => { const e = document.createElement(tag); e.id = id; parent.insertBefore(e, before || null); return e; };
  const wanted = () => !(window.MyPage && MyPage.prefs && MyPage.prefs().spUI === false);
  const oldCss = document.querySelector('link[href="phoneUI.css"]');   // 前のスマホ画面の見た目。新しい画面の間は止める

  /* ---------- 部品を置く ---------- */
  const head = el('div', 'sp-head', main, main.firstChild), strip = el('div', 'sp-strip', main, head.nextSibling);
  const last = el('div', 'sp-last', main), foot = el('div', 'sp-foot', main);
  const tabs = el('nav', 'sp-tabs', $id('s-game'));
  const phase = el('div', 'sp-phase', $id('game-header'), $id('timer-box')), time = el('div', 'sp-time', $id('timer-box'), $id('timer-box').firstChild);
  const rx = el('button', 'sp-rx', $id('chat-row'), $id('chat-input'));
  rx.type = 'button'; rx.textContent = '⚡'; rx.setAttribute('aria-label', '定型文とリアクション');
  tabs.innerHTML = [['act', '👥', 'みんな'], ['chat', '💬', 'チャット'], ['log', '📋', 'ログ'], ['menu', '☰', 'メニュー']]
    .map(([k, ic, t]) => `<button type="button" data-t="${k}"><span>${ic}</span>${t}<em></em></button>`).join('');

  let on = false, tab = 'act', key = '', unread = 0, pend = null, acc = false, maxH = {};
  const badge = (k, t) => { const e = tabs.querySelector(`[data-t=${k}] em`); if (e.textContent !== t) e.textContent = t; };
  const put = (e, h) => { if (e._h !== h) { e._h = h; e.innerHTML = h; } };

  /* ---------- スマホかどうか・向き ----------
     文字を打つ時のキーボードで高さが変わっても、向きを取り違えないよう、幅を先に見る */
  function shape() {
    const w = innerWidth, h = innerHeight;
    if (w < 560) return 'port';
    if (h <= 500) return 'land';
    return w <= 600 ? 'port' : '';
  }
  function fit() {
    const kind = wanted() && $id('s-game').classList.contains('active') ? shape() : '';
    if (!!kind !== on) {
      on = !!kind;
      H.classList.toggle('sp', on);
      if (oldCss) oldCss.disabled = on;
      try { if (window.LwAudio && LwAudio.setUiVisible) LwAudio.setUiVisible(!on); } catch (e) { /* 無視 */ }   // 🔊⛶はメニューの中に入れる
      if (!on) { H.classList.remove('sp-kb', 'sp-pick', 'sp-acc', 'sp-tight', 'sp-wait'); const p = $id('gm-panel'); if (p) p.classList.remove('open'); }
      if (window.LogMax) LogMax.collapse();
    }
    H.classList.toggle('sp-port', kind === 'port'); H.classList.toggle('sp-land', kind === 'land');
    if (!on) return;
    // キーボードが出ている間は、見えている高さに合わせる（iPhone はページの高さが変わらないため、外側の画面で測る）
    let vv = window.visualViewport;
    try { if (window.parent !== window && window.parent.visualViewport) vv = window.parent.visualViewport; } catch (e) { /* 無視 */ }
    const z = +getComputedStyle(H).getPropertyValue('--z') || 1, zoomed = vv && vv.scale > 1.05;
    const h = vv && !zoomed ? Math.min(vv.height, innerHeight) : innerHeight, top = vv && !zoomed ? vv.offsetTop : 0;
    maxH[kind] = Math.max(maxH[kind] || 0, innerHeight, h);
    H.style.setProperty('--sph', (h / z).toFixed(1) + 'px'); H.style.setProperty('--spt', (top / z).toFixed(1) + 'px');
    H.classList.toggle('sp-tight', kind === 'port' && h / z < ((G.players || []).length > 10 ? 700 : 580));
    const a = document.activeElement, typing = !!a && /^(chat-input|spec-input)$/.test(a.id);
    H.classList.toggle('sp-kb', typing && maxH[kind] - h > 110);
    sync();
  }

  /* ---------- タブ ---------- */
  function setTab(t) {
    tab = t; H.dataset.tab = t;
    tabs.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.t === t));
    if (t === 'chat') { unread = 0; badge('chat', ''); if (window.StickScroll) { StickScroll.down(chat); StickScroll.down($id('spec-messages')); } }
    if (t === 'log' && window.StickScroll) StickScroll.down($id('log-area'));
    if (t !== 'act') { acc = false; H.classList.remove('sp-acc'); }
    if (quick) quick.close();
    sync();
  }
  tabs.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.t === 'menu') { menu(); return; }
    setTab(b.dataset.t);
  });

  /* ---------- メニュー（一時停止・中断・抜ける は今までのボタンをそのまま使う） ---------- */
  function menu() {
    const p = $id('gm-panel'); if (!p) return;
    let box = p.querySelector('.sp-only');
    if (!box) {
      box = document.createElement('div'); box.className = 'sp-only';
      box.innerHTML = `<div class="sp-ttl">☰ メニュー<button type="button" class="sp-x" aria-label="閉じる">✕</button></div>
        <label class="sp-vol"><span>🎵 BGM</span><input type="range" min="0" max="100" data-v="bgm"></label>
        <label class="sp-vol"><span>🔔 効果音</span><input type="range" min="0" max="100" data-v="sfx"></label>
        <div class="sp-two"><button type="button" data-a="memo">📝 推理メモ</button><button type="button" data-a="mute"></button></div>
        <button type="button" data-a="vib"></button>
        <button type="button" data-a="fs">⛶ 全画面</button>
        <button type="button" data-a="old">📱 前の画面にもどす</button>`;
      p.prepend(box);
      box.addEventListener('input', e => { const v = e.target.dataset.v; if (v) LwAudio.setVolume(v, e.target.value / 100); });
      box.addEventListener('change', e => { if (e.target.dataset.v === 'sfx') LwAudio.sfx('coin'); });
      box.addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b) return;
        const a = b.dataset.a;
        if (a === 'mute') { LwAudio.setMuted(!LwAudio.settings.muted); vols(box); return; }
        if (a === 'vib') { MyPage.setPref('spVib', MyPage.prefs().spVib === false); vols(box); if (window.SpBuzz) SpBuzz.hit('turn'); return; }
        p.classList.remove('open');
        if (a === 'memo') { const m = document.querySelector('.lw-memo-btn'); if (m) m.click(); }
        if (a === 'fs') { const f = fsBtn(); if (f) f.click(); }
        if (a === 'old') { MyPage.setPref('spUI', false); fit(); if (window.LwDialog) LwDialog.toast('📱 前の画面にもどしました。マイページの「スマホの画面」で、また変えられます', 4200); }
      });
    }
    vols(box);
    if (!p.classList.contains('open')) wwToggleMenu(); else p.classList.remove('open');
  }
  const fsBtn = () => { for (const w of [window, window.parent]) { try { const f = w.document.getElementById('lw-fs-btn'); if (f && f.style.display !== 'none') return f; } catch (e) { /* 無視 */ } } return null; };
  function vols(box) {
    if (!window.LwAudio) return;
    const s = LwAudio.settings;
    box.querySelector('[data-v=bgm]').value = Math.round(s.bgm * 100); box.querySelector('[data-v=sfx]').value = Math.round(s.sfx * 100);
    box.querySelector('[data-a=mute]').textContent = s.muted ? '🔇 ミュート中' : '🔊 音あり';
    const v = !(window.MyPage && MyPage.prefs().spVib === false), can = window.SpBuzz && SpBuzz.can;
    box.querySelector('[data-a=vib]').textContent = can ? `📳 振動：${v ? 'あり' : 'なし'}` : '';
    box.querySelector('[data-a=vib]').style.display = can ? '' : 'none';   // 振動できない iPhone では出さない
    box.querySelector('[data-a=fs]').style.display = fsBtn() ? '' : 'none';
  }
  document.addEventListener('click', e => {   // メニューの外を押したら閉じる
    if (!on) return;
    const p = $id('gm-panel');
    if (p && p.classList.contains('open') && !p.contains(e.target) && !tabs.contains(e.target)) { p.classList.remove('open'); e.preventDefault(); e.stopPropagation(); }
  }, true);
  // 送信を押しても、キーボードが閉じないように（続けて話せる）
  ['btn-send', 'btn-spec'].forEach(id => $id(id).addEventListener('mousedown', e => { if (on) e.preventDefault(); }));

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
      return { names: others, cats: [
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
  const quick = window.SpQuick && SpQuick.create({ btn: rx, before: $id('chat-row'), input: $id('chat-input'), reactions: REACTION_EMOJIS, state: phrases, react: r => sendReaction(r),
    send(t) {
      if (!isAlive() || (G.subphase === 'night' && !wwNightChat())) return false;
      if (!chatGuard($id('chat-input'))) return false;   // 続けて送りすぎた時は、少し待ってもらう（打つ時と同じ決まり）
      socket.emit('chat', { roomId: G.roomId, message: t, team: wwTeamFlag() });
    } });

  /* ---------- 📳 振動（スマホの大きさの時だけ。前の画面でも使う） ----------
     夜の始まりは全員が同じように震える（震えた人の役職がばれないように）。夜の選び忘れは、光だけで知らせる */
  const buzz = (k, quiet) => { if (!shape() || !window.SpBuzz) return; if (quiet) SpBuzz.flash(k); else SpBuzz.hit(k); };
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
  const ini = name => { const i = (G.players || []).findIndex(p => p.name === name); return `<span class="sp-ini" style="--ic:${COL[(i < 0 ? 0 : i) % COL.length]}">${esc(Array.from(name || '？')[0])}</span>`; };
  function face(box, name) {
    if (!box || box.querySelector('.sp-ini, img') || box.textContent.trim() !== '😊') return;
    box.classList.add('sp-has-ini'); box.insertAdjacentHTML('beforeend', ini(name));
  }

  /* ---------- 画面の中身を作る ---------- */
  const me = () => (G.players || []).find(p => p.name === G.myName), nameOf = id => ((G.players || []).find(p => p.id === id) || {}).name;
  const idOf = b => ((b && b.getAttribute('onclick') || '').match(/\('([^']+)'\)/) || [])[1];
  let raf = 0;
  const ask = () => { if (on && !raf) raf = requestAnimationFrame(() => { raf = 0; sync(); }); };

  function sync() {
    if (!on) return;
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
    H.classList.toggle('sp-acc', acc);
    const picks = !!list.querySelector('button.pb:not(.acc)'), done = !!list.querySelector('span.pb.sel-seer'), seer = G.myRole === 'seer' && sp === 'night';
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
    else if (pick && seer) h = done ? ['🔮 占いました', '結果は下に出ています。朝を待ちましょう'] : ['🔮 誰を占う？', '人狼かどうかが分かります（ひと晩に1人）'];
    else if (pick && G.myRole === 'guard') h = ['🛡️ 誰を守る？', chosen('を守っています', '名前を押すと、その人を守ります')];
    else if (pick && G.myRole === 'vampire') h = ['🦇 誰を噛む？', chosen('を噛みます', '噛んだ人は、眷属（仲間）になります')];
    else if (pick) h = ['🐺 誰を襲う？', chosen('を狙っています', '名前を押すと、その人を狙います')];
    put(head, h ? `<div><h2>${h[0]}</h2><p>${h[1]}</p></div>${h[2] ? `<span>${h[2]}</span>` : ''}` : '');
    // 仲間・占いの結果・最新の発言
    let b = '';
    if ((pick && !acc) || (sp === 'discuss' && alive)) {
      const team = act.querySelector('.team-reveal-box'); if (team) b += `<div class="tm">${team.innerHTML}</div>`;
      if (seer) {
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
      if (pick && sp === 'vote') f += `<button type="button" data-a="skip" class="${G.myVote === 'SKIP' ? 'on' : ''}">${G.myVote === 'SKIP' ? '✓ スキップ中' : '⏭ 投票をスキップ'}</button>`;
      if (pick && seer && !done) f += `<button type="button" class="go" data-a="seer"${pend ? '' : ' disabled'}>${pend ? `🔮 ${esc(nameOf(pend))} を占う` : '占う人を選んでください'}</button>`;
    }
    put(foot, f);
    badge('act', tab === 'act' ? '' : accs ? '⚔' : alive && sp === 'vote' && !G.myVote && !G.transitioning ? '!' : '');   // 投票し忘れの印
    // 参加者の列
    put(strip, players.map(p => `<div class="${p.alive ? '' : 'd'}${p.name === G.myName ? ' m' : ''}"><span>${!p.alive ? '💀' : p.cpu ? '🤖' : p.avatar ? wwAv(p, 32, ini(p.name)) : ini(p.name)}</span><i>${p.offline ? '📴' : ''}${esc(p.name)}</i></div>`).join(''));
    rx.disabled = $id('chat-input').disabled; if (quick) quick.draw();
  }
  function clock() {
    const m = /^(\d+)秒$/.exec($id('timer-text').textContent), t = m ? `${Math.floor(m[1] / 60)}:${String(m[1] % 60).padStart(2, '0')}` : $id('timer-text').textContent;
    if (time.textContent !== t) time.textContent = t;
    return m ? +m[1] : 0;
  }

  /* ---------- 押した時 ---------- */
  // 占いは、やり直せない → カードは「選ぶ」だけにして、下のボタンで決める
  list.addEventListener('click', e => {
    if (!on || G.myRole !== 'seer' || G.subphase !== 'night') return;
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
      if (!mine && tab !== 'chat' && (!spec || !isAlive())) { unread++; badge('chat', unread > 99 ? '99+' : String(unread)); }
    }
  }
  const seen = (box, spec) => box && new MutationObserver(ms => { ms.forEach(m => m.addedNodes.forEach(n => msg(n, spec))); ask(); }).observe(box, { childList: true });
  seen(chat); seen($id('spec-messages'), true);
  socket.on('gameStarted', () => { key = ''; unread = 0; pend = null; acc = false; badge('chat', ''); });

  addEventListener('resize', fit); addEventListener('orientationchange', () => setTimeout(fit, 250));
  document.addEventListener('focusin', () => setTimeout(fit, 60)); document.addEventListener('focusout', () => setTimeout(fit, 60));
  const vvs = [window.visualViewport]; try { if (window.parent !== window) vvs.push(window.parent.visualViewport); } catch (e) { /* 無視 */ }
  vvs.forEach(v => { if (v) { v.addEventListener('resize', fit); v.addEventListener('scroll', fit); } });
  addEventListener('pagehide', () => { try { if (on) LwAudio.setUiVisible(true); } catch (e) { /* 無視 */ } });
  fit();
  window.SpWW = { fit, get on() { return on; }, get tab() { return tab; }, setTab };
})();
