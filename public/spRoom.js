/* =====================================================================
 * 📱 スマホ用の画面：ゲームの前とあと（最初の画面・待合室・設定・結果・TOP）
 *   ・人狼ONLINE・LIFE WOLF・TOPページ 共通。見た目は spRoom.css
 *   ・スマホの大きさの時だけ <html> に spr（縦 spr-port・横 spr-land）と data-room（top・login・lobby・over）を付ける
 *   ・待合室は 👥参加者・🃏役職・⏱時間・⚙️ルール を下のタブで切り替え、「ゲーム開始」はいつも見える所に出す
 *   ・ボタンは、今までのボタンを代わりに押すだけ（待合室の仕組みは変えていない）
 *   ・PCでは何もしない。前の画面にも戻せる（prefs の spUI）
 * ===================================================================== */
(function () {
  if (!window.SpCore) return;
  const H = document.documentElement, $id = id => document.getElementById(id), { el, put, esc, shape } = SpCore;
  const LW = !!$id('s-room'), TOP = !$id('s-game');
  const wanted = () => !(window.MyPage && MyPage.prefs && MyPage.prefs().spUI === false);
  const shown = e => !!e && getComputedStyle(e).display !== 'none';

  /* いまどの画面か（ゲーム中は spWW.js / spLW.js の担当なので '' を返す） */
  function where() {
    if (TOP) return 'top';
    if (LW) return shown($id('gameover-modal')) ? 'over' : shown($id('s-lobby')) ? 'login' : shown($id('s-room')) ? 'lobby' : '';
    return shown($id('s-gameover')) ? 'over' : shown($id('s-login')) ? 'login' : shown($id('s-lobby')) ? 'lobby' : '';
  }

  /* 今までの部品 */
  const P = LW ? { rid: () => $id('room-code-display'), copy: '.rs-copy-btn', back: '#s-room .lb-back', start: () => $id('btn-start'), root: '#rs-role-section', err: $id('room-err'),
                   host: () => $id('rs-role-section').style.display !== 'none', nums: () => [...document.querySelectorAll('#rs-role-count b')].map(b => +b.textContent),
                   warn: () => { const w = $id('rs-role-warn'); return shown(w) || w.style.display !== 'none' ? w.textContent.trim() : ''; }, list: '#room-players', row: '.rs-player-row', adj: '#rs-accord-body', open: b => b.style.display !== 'none', tog: () => toggleRoleSettings() }
    : TOP ? null : { rid: () => $id('lobby-rid'), copy: '#lobby-room-banner button', back: '#lobby-host-area .top-back-link', start: () => document.querySelector('#lobby-host-area > .btn-green'), root: '#role-config', err: $id('lobby-err'),
                   host: () => $id('lobby-host-area').style.display !== 'none', nums: () => [+$id('rc-total').textContent, +$id('rc-players').textContent],
                   warn: () => { const t = $id('rc-warn').textContent.trim(); return /OK/.test(t) ? '' : t; }, list: '#lobby-players', row: '.lobby-player', adj: '#role-config-body', open: b => b.classList.contains('open'), tog: () => toggleRoleConfig() };

  let on = false, room = '', tab = 'mem', head, bar, nav, seg;

  function build() {
    const scr = $id(LW ? 's-room' : 's-lobby');
    head = el('header', 'spr-head', scr, scr.firstChild);
    head.innerHTML = `<button type="button" data-a="back" aria-label="部屋を出る">‹</button><div class="id"><small>ルームID</small><b></b></div>
      <button type="button" data-a="copy">📋<i>コピー</i></button><button type="button" data-a="inv" class="inv">📡<i>招待</i></button><button type="button" data-a="menu" aria-label="音・画面">🔊</button>`;
    bar = el('div', 'spr-bar', scr); bar.innerHTML = '<p></p><div class="n"></div><button type="button" class="go"></button>';
    nav = el('nav', 'spr-tabs', scr);
    nav.innerHTML = [['mem', '👥', '参加者'], ['deck', '🃏', '役職'], ['time', '⏱', '時間'], ['rule', '⚙️', 'ルール']].map(([k, i, t]) => `<button type="button" data-t="${k}"><span>${i}</span>${t}</button>`).join('');
    const deck = document.querySelector(P.root + ' .su-pane[data-tab=deck]');
    seg = el('div', 'spr-seg', deck, deck.firstChild);
    seg.innerHTML = '<button type="button" data-d="deck">🃏 デッキから選ぶ</button><button type="button" data-d="adj">🎭 1つずつ決める</button>';
    seg.onclick = e => { const b = e.target.closest('button'); if (b) setDeck(b.dataset.d); };
    nav.onclick = e => { const b = e.target.closest('button'); if (b) setTab(b.dataset.t); };
    head.onclick = e => {
      const b = e.target.closest('button'); if (!b) return; const a = b.dataset.a;
      if (a === 'menu') return menu();
      const t = a === 'back' ? document.querySelector(P.back) : a === 'copy' ? document.querySelector(P.copy) : inv(); if (t) t.click();
    };
    bar.querySelector('.go').onclick = () => { const s = P.start(); if (s && !s.disabled) s.click(); };
    bar.querySelector('.n').onclick = () => { if (P.host()) setTab('deck'); };
    const snd = el('button', 'spr-snd', document.body); snd.type = 'button'; snd.textContent = '🔊'; snd.setAttribute('aria-label', '音・画面'); snd.onclick = menu;   // 最初の画面・結果画面の右上
    setTab('mem'); setDeck('deck');
    const w = (e, o) => e && new MutationObserver(ask).observe(e, o), all = { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['style', 'class', 'disabled'] };
    (LW ? ['s-lobby', 's-room', 'gameover-modal', 's-game'] : ['s-login', 's-lobby', 's-gameover']).forEach(i => w($id(i), { attributes: true, attributeFilter: ['style', 'class'] }));
    w(document.querySelector(P.list), { childList: true }); w(P.rid(), all); w(P.start(), all); w(P.err, all); w($id(LW ? 'rs-role-count' : 'rc-total'), all); w($id(LW ? 'rs-role-warn' : 'rc-warn'), all); w($id(LW ? 'rs-role-section' : 'lobby-host-area'), { attributes: true, attributeFilter: ['style'] });
    if (!LW) { w($id('rc-players'), all); w($id('final-roles'), { childList: true }); }
  }
  const inv = () => { const c = document.querySelector(P.copy); return c && c.parentElement.querySelector('.lan-inv-btn'); };

  function setTab(t) {
    tab = t; H.dataset.rt = t;
    nav.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.t === t));
    if (t !== 'mem') { const b = document.querySelector(`${P.root} .su-tabs button:nth-child(${{ deck: 1, time: 2, rule: 3 }[t]})`); if (b) b.click(); }
    if (on) scrollTo(0, 0);
  }
  function setDeck(d) {
    H.dataset.rd = d; seg.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.d === d));
    if (d === 'adj') { const b = document.querySelector(P.adj); if (b && !P.open(b)) P.tog(); }
    if (on) scrollTo(0, 0);
  }

  const ridIn = $id(LW ? 'lw-room-id' : 'inp-room'), ridPh = ridIn && ridIn.placeholder;
  let raf = 0; const ask = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; fit(); }); };
  const oldCss = document.querySelector('link[href="phoneUI.css"]');

  function fit() {
    const kind = wanted() ? shape() : '', r = kind ? where() : '', was = on;
    on = !!r;
    H.classList.toggle('spr', on); H.classList.toggle('spr-port', on && kind === 'port'); H.classList.toggle('spr-land', on && kind === 'land');
    const z = +getComputedStyle(H).getPropertyValue('--z') || 1; H.classList.toggle('spr-nar', on && innerWidth / z < (kind === 'port' ? 350 : 680));   // せまい（小さいスマホ・文字「大」）
    if (r !== room) { if (r) H.dataset.room = r; else delete H.dataset.room; if (r === 'lobby' && nav) setTab('mem'); if (on) scrollTo(0, 0); room = r; }
    if (oldCss && !H.classList.contains('sp')) oldCss.disabled = on;
    if (!TOP && window.LwAudio && LwAudio.setUiVisible) { try { if (on) LwAudio.setUiVisible(false); else if (was || on) { if (!H.classList.contains('sp')) LwAudio.setUiVisible(true); } } catch (e) { /* 無視 */ } }
    if (ridIn) { const t = on ? 'ルームID' : ridPh; if (ridIn.placeholder !== t) ridIn.placeholder = t; }
    if (on && room === 'lobby') lobby();
    if (on && room === 'over' && !LW) teams();
  }

  /* 待合室：上のID・下の「ゲーム開始」 */
  function lobby() {
    put(head.querySelector('b'), esc(P.rid().textContent.trim()));
    head.querySelector('.inv').style.display = inv() ? '' : 'none';
    const host = P.host(), n = document.querySelectorAll(`${P.list} ${P.row}`).length;
    H.classList.toggle('spr-host', host);
    if (!host && tab !== 'mem') setTab('mem');
    const s = P.start(), go = bar.querySelector('.go'), [a, b] = P.nums(), w = P.warn();
    put(bar.querySelector('.n'), host ? `<span>👥 ${n}人</span><span class="${a === b ? 'ok' : 'ng'}">🎭 役職 ${a}/${b} ${a === b ? '✅' : '⚠️'}</span>${w ? `<em>${esc(w)}</em>` : ''}` : `<span>👥 ${n}人</span><span>⏳ ホストの開始を待っています</span>`);
    go.style.display = host ? '' : 'none'; put(go, esc(s.textContent.trim())); go.disabled = !!s.disabled;
    put(bar.querySelector('p'), esc(P.err.textContent.trim()));
  }

  /* 結果（人狼ONLINE）：陣営の名前を日本語で出す */
  const TEAM = { village: '村人陣営', wolf: '人狼陣営', fox: '妖狐陣営', lover: '恋人陣営', vampire: '吸血鬼陣営', other: '第三陣営' };
  function teams() { document.querySelectorAll('#final-roles td:nth-child(3)').forEach(td => { const t = TEAM[td.textContent.trim()] || td.textContent.trim(); if (td.dataset.j !== t) { td.dataset.j = t; td.parentElement.dataset.tm = td.textContent.trim(); } }); }

  /* 🔊 音と画面のメニュー */
  function menu() {
    let m = $id('spr-menu');
    if (!m) {
      m = el('div', 'spr-menu', document.body);
      m.innerHTML = `<div class="bx"><h3>🔊 音・画面<button type="button" data-a="x" aria-label="閉じる">✕</button></h3>
        <label><span>🎵 BGM</span><input type="range" min="0" max="100" data-v="bgm"></label><label><span>🔔 効果音</span><input type="range" min="0" max="100" data-v="sfx"></label><label><span>🌙 環境音</span><input type="range" min="0" max="100" data-v="amb"></label>
        <button type="button" data-a="mute"></button><button type="button" data-a="fs">⛶ 全画面</button><button type="button" data-a="old">📱 前の画面にもどす</button></div>`;
      m.addEventListener('input', e => { const v = e.target.dataset.v; if (v) LwAudio.setVolume(v, e.target.value / 100); });
      m.addEventListener('change', e => { if (e.target.dataset.v === 'sfx') LwAudio.sfx('coin'); });
      m.addEventListener('click', e => {
        const b = e.target.closest('button'), a = b && b.dataset.a;
        if (a === 'mute') { LwAudio.setMuted(!LwAudio.settings.muted); vals(m); return; }
        if (a === 'fs') { const f = fsBtn(); if (f) f.click(); }
        if (a === 'old') { MyPage.setPref('spUI', false); fit(); if (window.LwDialog) LwDialog.toast('📱 前の画面にもどしました。マイページの「スマホの画面」で、また変えられます', 4200); }
        if (a || e.target === m) m.classList.remove('on');
      });
    }
    vals(m); m.classList.add('on');
  }
  const fsBtn = () => { for (const w of [window, window.parent]) { try { const f = w.document.getElementById('lw-fs-btn'); if (f && f.style.display !== 'none') return f; } catch (e) { /* 無視 */ } } return null; };
  function vals(m) {
    const s = LwAudio.settings; ['bgm', 'sfx', 'amb'].forEach(k => { m.querySelector(`[data-v=${k}]`).value = Math.round((s[k] == null ? 0.6 : s[k]) * 100); });
    m.querySelector('[data-a=mute]').textContent = s.muted ? '🔇 ミュート中（押すと音が出ます）' : '🔊 音あり（押すとミュート）'; m.querySelector('[data-a=fs]').style.display = fsBtn() ? '' : 'none';
  }

  addEventListener('resize', fit); addEventListener('orientationchange', () => setTimeout(fit, 250));
  addEventListener('pagehide', () => { try { if (on && !TOP) LwAudio.setUiVisible(true); } catch (e) { /* 無視 */ } });
  document.addEventListener('click', e => { if (TOP && e.target.closest && e.target.closest('[data-pref=spUI]')) setTimeout(fit, 0); });
  addEventListener('load', () => { fit(); setTimeout(fit, 400); });   // 🔊⛶ はページを読み終わってから作られるので、もう一度かくす
  if (!TOP) build();
  window.SpRoom = { fit, setTab, get on() { return on; } };
  fit();
})();
