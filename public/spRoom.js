/* =====================================================================
 * 📱 スマホ用の画面：ゲームの前とあと（最初の画面・待合室・設定・結果・TOP）
 *   ・人狼ONLINE・LIFE WOLF・TOPページ 共通。見た目は spRoom.css
 *   ・スマホの大きさの時だけ <html> に spr（縦 spr-port・横 spr-land）と data-room（top・login・lobby・over）を付ける
 *   ・並びは今までの画面とほぼ同じ。待合室の「ゲーム開始」だけ、いつも下に出す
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
  const P = LW ? { back: '#s-room .lb-back', start: () => $id('btn-start'), root: '#rs-role-section', err: $id('room-err'),
                   host: () => $id('rs-role-section').style.display !== 'none', nums: () => [...document.querySelectorAll('#rs-role-count b')].map(b => +b.textContent),
                   warn: () => { const w = $id('rs-role-warn'); return shown(w) || w.style.display !== 'none' ? w.textContent.trim() : ''; }, list: '#room-players', row: '.rs-player-row' }
    : TOP ? null : { back: '#lobby-host-area .top-back-link', start: () => document.querySelector('#lobby-host-area > .btn-green'), root: '#role-config', err: $id('lobby-err'),
                   host: () => $id('lobby-host-area').style.display !== 'none', nums: () => [+$id('rc-total').textContent, +$id('rc-players').textContent],
                   warn: () => { const t = $id('rc-warn').textContent.trim(); return /OK/.test(t) ? '' : t; }, list: '#lobby-players', row: '.lobby-player' };

  let on = false, room = '', bar;

  function build() {
    const scr = $id(LW ? 's-room' : 's-lobby');
    bar = el('div', 'spr-bar', scr); bar.innerHTML = '<p></p><div class="n"></div><button type="button" class="go"></button>';
    bar.querySelector('.go').onclick = () => { const s = P.start(); if (s && !s.disabled) s.click(); };
    bar.querySelector('.n').onclick = () => { const t = P.host() && document.querySelector(P.root + ' .su-tabs'); if (t) scrollTo({ top: t.getBoundingClientRect().top * zoom() + scrollY - 8, behavior: 'smooth' }); };   // 人数の所を押すと、設定の場所へ
    const snd = el('button', 'spr-snd', document.body); snd.type = 'button'; snd.textContent = '🔊'; snd.setAttribute('aria-label', '音・画面'); snd.onclick = menu;   // 右上
    if (!LW) { const lv = el('button', 'spr-leave', scr.querySelector('.card')); lv.type = 'button'; lv.textContent = '← ルーム作成画面へ戻る'; lv.onclick = () => document.querySelector(P.back).click(); }   // 人狼ONLINEは、ホスト以外の人に「戻る」がなかった
    const w = (e, o) => e && new MutationObserver(ask).observe(e, o), all = { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['style', 'class', 'disabled'] };
    (LW ? ['s-lobby', 's-room', 'gameover-modal', 's-game'] : ['s-login', 's-lobby', 's-gameover']).forEach(i => w($id(i), { attributes: true, attributeFilter: ['style', 'class'] }));
    w(document.querySelector(P.list), { childList: true }); w(P.start(), all); w(P.err, all); w($id(LW ? 'rs-role-count' : 'rc-total'), all); w($id(LW ? 'rs-role-warn' : 'rc-warn'), all); w($id(LW ? 'rs-role-section' : 'lobby-host-area'), { attributes: true, attributeFilter: ['style'] });
    if (!LW) { w($id('rc-players'), all); w($id('final-roles'), { childList: true }); }
  }
  const zoom = () => +getComputedStyle(H).getPropertyValue('--z') || 1;

  let raf = 0; const ask = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; fit(); }); };
  const oldCss = document.querySelector('link[href="phoneUI.css"]');

  function fit() {
    const kind = wanted() ? shape() : '', r = kind ? where() : '', was = on;
    on = !!r;
    H.classList.toggle('spr', on); H.classList.toggle('spr-port', on && kind === 'port'); H.classList.toggle('spr-land', on && kind === 'land');
    const z = zoom(); H.classList.toggle('spr-nar', on && innerWidth / z < (kind === 'port' ? 350 : 680));   // せまい（小さいスマホ・文字「大」）
    if (r !== room) { if (r) H.dataset.room = r; else delete H.dataset.room; if (on) scrollTo(0, 0); room = r; }
    if (oldCss && !H.classList.contains('sp')) oldCss.disabled = on;
    if (!TOP && window.LwAudio && LwAudio.setUiVisible) { try { if (on) LwAudio.setUiVisible(false); else if (was || on) { if (!H.classList.contains('sp')) LwAudio.setUiVisible(true); } } catch (e) { /* 無視 */ } }
    if (on && room === 'lobby') lobby();
    if (on && room === 'over' && !LW) teams();
  }

  /* 待合室：いつも下に出す、人数と「ゲーム開始」 */
  function lobby() {
    const host = P.host(), n = document.querySelectorAll(`${P.list} ${P.row}`).length;
    H.classList.toggle('spr-host', host);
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
  window.SpRoom = { fit, get on() { return on; } };
  fit();
})();
