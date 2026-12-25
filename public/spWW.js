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
  rx.type = 'button'; rx.textContent = '😀'; rx.setAttribute('aria-label', 'リアクション');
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
      if (!on) { H.classList.remove('sp-rxon', 'sp-kb', 'sp-pick', 'sp-acc', 'sp-tight', 'sp-wait'); const p = $id('gm-panel'); if (p) p.classList.remove('open'); }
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
    H.classList.remove('sp-rxon');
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
        <button type="button" data-a="fs">⛶ 全画面</button>
        <button type="button" data-a="old">📱 前の画面にもどす</button>`;
      p.prepend(box);
      box.addEventListener('input', e => { const v = e.target.dataset.v; if (v) LwAudio.setVolume(v, e.target.value / 100); });
      box.addEventListener('change', e => { if (e.target.dataset.v === 'sfx') LwAudio.sfx('coin'); });
      box.addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b) return;
        const a = b.dataset.a;
        if (a === 'mute') { LwAudio.setMuted(!LwAudio.settings.muted); vols(box); return; }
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
    box.querySelector('[data-a=fs]').style.display = fsBtn() ? '' : 'none';
  }
  document.addEventListener('click', e => {   // メニューの外を押したら閉じる
    if (!on) return;
    const p = $id('gm-panel');
    if (p && p.classList.contains('open') && !p.contains(e.target) && !tabs.contains(e.target)) { p.classList.remove('open'); e.preventDefault(); e.stopPropagation(); }
    if (H.classList.contains('sp-rxon') && !e.target.closest('#sp-rx')) H.classList.remove('sp-rxon');
  }, true);
  // 送信や😀を押しても、キーボードが閉じないように（続けて話せる）
  ['btn-send', 'btn-spec', 'sp-rx'].forEach(id => $id(id).addEventListener('mousedown', e => { if (on) e.preventDefault(); }));
  rx.addEventListener('click', () => H.classList.toggle('sp-rxon'));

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
    badge('act', accs && tab !== 'act' ? '⚔' : '');
    // 参加者の列
    put(strip, players.map(p => `<div class="${p.alive ? '' : 'd'}${p.name === G.myName ? ' m' : ''}"><span>${!p.alive ? '💀' : p.cpu ? '🤖' : p.avatar ? wwAv(p, 32, ini(p.name)) : ini(p.name)}</span><i>${p.offline ? '📴' : ''}${esc(p.name)}</i></div>`).join(''));
    rx.disabled = $id('chat-input').disabled;
  }
  function clock() {
    const m = /^(\d+)秒$/.exec($id('timer-text').textContent), t = m ? `${Math.floor(m[1] / 60)}:${String(m[1] % 60).padStart(2, '0')}` : $id('timer-text').textContent;
    if (time.textContent !== t) time.textContent = t;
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
  new MutationObserver(() => { if (on) clock(); }).observe($id('timer-text'), { childList: true, characterData: true, subtree: true });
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
