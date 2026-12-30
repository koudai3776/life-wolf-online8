/* =====================================================================
 * 📱 スマホ用のゲーム画面の土台（人狼ONLINE・LIFE WOLF 共通）
 *   ・スマホの大きさか、縦か横か、キーボードが出ているかを見て、<html> に印（sp・sp-port・sp-land・sp-kb・sp-tight）を付ける
 *   ・タブ、メニュー、名前の1文字目のまる、振動 もここ。見た目は spWW.css
 *   SpCore.create({ active(), tabs, header, bar, typing, count(), toggleMenu(), sync(), onTab(t), onOff() })
 * ===================================================================== */
(function () {
  const H = document.documentElement, $id = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const el = (tag, id, parent, before) => { const e = document.createElement(tag); e.id = id; parent.insertBefore(e, before || null); return e; };
  const put = (e, h) => { if (e._h !== h) { e._h = h; e.innerHTML = h; } };
  const wanted = () => !(window.MyPage && MyPage.prefs && MyPage.prefs().spUI === false);

  /* スマホかどうか・向き：文字を打つ時のキーボードで高さが変わっても、向きを取り違えないよう、幅を先に見る */
  function shape() {
    const w = innerWidth, h = innerHeight;
    if (w < 560) return 'port';
    if (h <= 500) return 'land';
    return w <= 600 ? 'port' : '';
  }

  function create(o) {
    const oldCss = document.querySelector('link[href="sp/phoneUI.css"]');   // 前のスマホ画面の見た目。新しい画面の間は止める
    const tabs = el('nav', 'sp-tabs', $id('s-game'));
    tabs.innerHTML = o.tabs.map(([k, ic, t]) => `<button type="button" data-t="${k}"><span>${ic}</span>${t}<em></em></button>`).join('');
    const maxH = {};
    const c = { on: false, tab: 'act', kind: '', tabs, fit, setTab, menu, shape,
      badge(k, t) { const e = tabs.querySelector(`[data-t=${k}] em`); if (e.textContent !== t) e.textContent = t; },
      ask() { if (c.on && !raf) raf = requestAnimationFrame(() => { raf = 0; if (c.on) o.sync(); }); } };
    let raf = 0;

    function fit() {
      const kind = wanted() && o.active() ? shape() : '';
      if (!!kind !== c.on) {
        c.on = !!kind;
        H.classList.toggle('sp', c.on);
        if (oldCss) oldCss.disabled = c.on;
        try { if (window.LwAudio && LwAudio.setUiVisible) LwAudio.setUiVisible(!c.on); } catch (e) { /* 無視 */ }   // 🔊⛶はメニューの中に入れる
        if (!c.on) { H.classList.remove('sp-kb', 'sp-tight', 'sp-nar'); o.onOff(); const p = $id('gm-panel'); if (p) p.classList.remove('open'); }
        if (window.LogMax) LogMax.collapse();
      }
      c.kind = kind;
      H.classList.toggle('sp-port', kind === 'port'); H.classList.toggle('sp-land', kind === 'land');
      if (!c.on) return;
      // キーボードが出ている間は、見えている高さに合わせる（iPhone はページの高さが変わらないため、外側の画面で測る）
      let vv = window.visualViewport;
      try { if (window.parent !== window && window.parent.visualViewport) vv = window.parent.visualViewport; } catch (e) { /* 無視 */ }
      const z = +getComputedStyle(H).getPropertyValue('--z') || 1, zoomed = vv && vv.scale > 1.05;
      const h = vv && !zoomed ? Math.min(vv.height, innerHeight) : innerHeight, top = vv && !zoomed ? vv.offsetTop : 0;
      maxH[kind] = Math.max(maxH[kind] || 0, innerHeight, h);
      H.style.setProperty('--sph', (h / z).toFixed(1) + 'px'); H.style.setProperty('--spt', (top / z).toFixed(1) + 'px');
      H.classList.toggle('sp-tight', kind === 'port' && h / z < (o.count() > 10 ? 700 : 580));
      H.classList.toggle('sp-nar', innerWidth / z < (kind === 'port' ? 345 : 640));   // 幅がせまい（小さいスマホ・文字「大」）
      const a = document.activeElement, typing = !!a && o.typing.includes(a.id);
      H.classList.toggle('sp-kb', typing && maxH[kind] - h > 110);
      o.sync();
    }

    function setTab(t) {
      c.tab = t; H.dataset.tab = t;
      tabs.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.t === t));
      o.onTab(t);
      if (c.on) o.sync();
    }
    tabs.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.t === 'menu') menu(); else setTab(b.dataset.t);
    });

    /* ---------- メニュー（一時停止・中断・抜ける は今までのボタンをそのまま使う） ---------- */
    function menu() {
      const p = $id('gm-panel'); if (!p) return;
      let box = p.querySelector('.sp-only');
      if (!box) {
        box = document.createElement('div'); box.className = 'sp-only';
        box.innerHTML = `<div class="sp-ttl">☰ メニュー<button type="button" class="sp-x" aria-label="閉じる">✕</button></div>
          <button type="button" data-a="roles">📜 役職の構成</button>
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
          if (a === 'roles' && window.RoleList) RoleList.open();
          if (a === 'memo') { const m = document.querySelector('.lw-memo-btn'); if (m) m.click(); }
          if (a === 'fs') { const f = fsBtn(); if (f) f.click(); }
          if (a === 'old') { MyPage.setPref('spUI', false); fit(); if (window.LwDialog) LwDialog.toast('📱 前の画面にもどしました。マイページの「スマホの画面」で、また変えられます', 4200); }
        });
      }
      vols(box);
      if (!p.classList.contains('open')) o.toggleMenu(); else p.classList.remove('open');
    }
    const fsBtn = () => { for (const w of [window, window.parent]) { try { const f = w.document.getElementById('lw-fs-btn'); if (f && f.style.display !== 'none') return f; } catch (e) { /* 無視 */ } } return null; };
    function vols(box) {
      if (!window.LwAudio) return;
      const s = LwAudio.settings, q = x => box.querySelector(x);
      q('[data-v=bgm]').value = Math.round(s.bgm * 100); q('[data-v=sfx]').value = Math.round(s.sfx * 100);
      q('[data-a=mute]').textContent = s.muted ? '🔇 ミュート中' : '🔊 音あり';
      const v = !(window.MyPage && MyPage.prefs().spVib === false), can = window.SpBuzz && SpBuzz.can;
      q('[data-a=vib]').textContent = can ? `📳 振動：${v ? 'あり' : 'なし'}` : ''; q('[data-a=vib]').style.display = can ? '' : 'none';   // 振動できない iPhone では出さない
      q('[data-a=fs]').style.display = fsBtn() ? '' : 'none';
    }
    document.addEventListener('click', e => {   // メニューの外を押したら閉じる
      if (!c.on) return;
      const p = $id('gm-panel');
      if (!p || !p.classList.contains('open')) return;
      if (p.contains(e.target)) { const b = e.target.closest('button'); if (b && !b.closest('.sp-only')) setTimeout(() => p.classList.remove('open'), 0); return; }   // 抜ける・中断・一時停止：確認の窓だけを残す
      if (tabs.contains(e.target) || !$id('s-game').contains(e.target) && e.target.closest('#lwd-ov, button, a, input')) return;   // 上に出ている確認の窓などのボタンは、そのまま押せるように（1回目が消えないように）
      p.classList.remove('open'); e.preventDefault(); e.stopPropagation();
    }, true);

    addEventListener('resize', fit); addEventListener('orientationchange', () => setTimeout(fit, 250));
    document.addEventListener('focusin', () => setTimeout(fit, 60)); document.addEventListener('focusout', () => setTimeout(fit, 60));
    const vvs = [window.visualViewport]; try { if (window.parent !== window) vvs.push(window.parent.visualViewport); } catch (e) { /* 無視 */ }
    vvs.forEach(v => { if (v) { v.addEventListener('resize', fit); v.addEventListener('scroll', fit); } });
    addEventListener('pagehide', () => { try { if (c.on) LwAudio.setUiVisible(true); } catch (e) { /* 無視 */ } });
    return c;
  }

  /** 残り時間の文字（83秒・58s）を 1:23 の形に。秒の数も返す */
  function clock(from, to) {
    const m = /^(\d+)(秒|s)$/.exec(from.textContent), t = m ? `${Math.floor(m[1] / 60)}:${String(m[1] % 60).padStart(2, '0')}` : from.textContent;
    if (to.textContent !== t) to.textContent = t;
    return m ? +m[1] : 0;
  }
  /** 📳 振動（スマホの大きさの時だけ。前の画面でも使う）。quiet：光だけ */
  const buzz = (k, quiet) => { if (!shape() || !window.SpBuzz) return; if (quiet) SpBuzz.flash(k); else SpBuzz.hit(k); };
  const ini = (name, color) => `<span class="sp-ini" style="--ic:${color}">${esc(Array.from(name || '？')[0])}</span>`;

  /* 押している間に、ほかの人の行動などで画面が描き直されると、ボタンが新しい物に入れ替わって「押したのに反応しない」ことがある。
     その時は、同じ場所に新しくできた同じボタンを代わりに押す */
  const hot = t => t && t.closest && t.closest('button, [onclick]'), sig = b => b.tagName + '|' + b.id + '|' + (b.getAttribute('onclick') || '') + '|' + (b.dataset.a || b.dataset.t || '') + '|' + b.textContent.trim();
  let press = null, lastClick = 0;
  addEventListener('pointerdown', e => { const b = e.pointerType === 'touch' && shape() ? hot(e.target) : null; press = b ? { b, s: sig(b), x: e.clientX, y: e.clientY, t: Date.now() } : null; }, true);
  addEventListener('click', () => { lastClick = Date.now(); }, true);
  const lift = e => {
    const p = press, pt = e.changedTouches ? e.changedTouches[0] : e; if (!p) return; press = null;
    if (p.b.isConnected || Date.now() - p.t > 900 || Math.hypot(pt.clientX - p.x, pt.clientY - p.y) > 14) return;
    const at = Date.now();
    setTimeout(() => { if (lastClick >= at) return; const n = hot(document.elementFromPoint(p.x, p.y)); if (n && !n.disabled && sig(n) === p.s) n.click(); }, 60);
  };
  addEventListener('pointerup', lift, true); addEventListener('touchend', lift, true);
  addEventListener('pointercancel', () => { press = null; }, true);

  window.SpCore = { create, shape, clock, buzz, ini, esc, el, put };
})();
