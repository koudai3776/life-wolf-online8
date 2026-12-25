/* =====================================================================
 * ⚡ 定型文（打たずに送れる言葉）と 📳 振動  ── スマホ用の画面の部品
 *   SpQuick.create({ btn, before, input, reactions, state(), send(文) })
 *     state() … いま出す言葉 { cats:[{ label, items:[...] }], names:[だれを選べるか] } を返す
 *       items の1つは、文字列か { t: 送る文, label: ボタンの文字, names: 選べる名前 }
 *       文の中に {n} があると、押したあとに「だれ？」を選んでから送る（押し間違いを防ぐ）
 *   SpBuzz.hit(種類) … スマホを振動させる。振動できない iPhone では、画面のふちを光らせる
 * ===================================================================== */
(function () {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const css = document.createElement('style');
  css.textContent = `
.spq{display:none}
html.sp .spq.on{display:block;flex:none;box-sizing:border-box;max-height:min(330px,62%);overflow-y:auto;padding:9px 10px 6px;background:var(--pn);border-top:1px solid var(--ln)}
.spq .rx{display:flex;gap:7px;margin-bottom:9px}.spq .rx button{flex:1;min-height:44px;border:none;border-radius:12px;background:#22274a;font-size:23px;padding:0;cursor:pointer}
.spq .ct{display:flex;gap:6px;margin-bottom:9px}.spq .ct button{flex:1;min-height:40px;border-radius:20px;border:1.5px solid #3c4585;background:none;color:#c9cff2;font:inherit;font-size:13.5px;font-weight:700;padding:0 6px;cursor:pointer;white-space:nowrap}
.spq .ct button.on{background:var(--a);border-color:var(--a);color:#0b0d18}
.spq .gr{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}.spq .gr.nm{grid-template-columns:repeat(3,minmax(0,1fr))}
.spq .gr button{min-height:46px;padding:5px 9px;border-radius:12px;border:1px solid var(--cb);background:var(--cd);color:#eef0ff;font:inherit;font-size:14.5px;font-weight:600;line-height:1.3;text-align:left;cursor:pointer;overflow-wrap:anywhere}
.spq .gr.nm button{text-align:center}.spq .gr button.wide{grid-column:1/-1}.spq .gr button.mine{border-color:var(--a)}
.spq .gr button em{font-style:normal;color:var(--a);font-weight:800}
.spq button:active{filter:brightness(1.35)}
.spq .hd{display:flex;align-items:center;gap:10px;margin-bottom:9px;font-size:15px;font-weight:800;color:#fff}.spq .hd button{flex:none;min-height:40px;padding:0 13px;border-radius:12px;border:1px solid #3c4585;background:none;color:#dfe3fb;font:inherit;font-size:13.5px;font-weight:700;cursor:pointer}
html.sp-land .spq .gr{grid-template-columns:repeat(3,minmax(0,1fr))}html.sp-land .spq .gr.nm{grid-template-columns:repeat(5,minmax(0,1fr))}
html.sp-land .spq.on{max-height:74%}html.sp-land .spq .gr button{min-height:42px}html.sp-land .spq .rx button,html.sp-land .spq .ct button{min-height:38px}`;
  document.head.appendChild(css);

  function create(o) {
    const el = document.createElement('div'); el.className = 'spq'; o.before.parentNode.insertBefore(el, o.before);
    let open = false, cat = 0, pick = null, last = '';
    const show = t => esc(t).replace('{n}', '<em>〇〇</em>');
    function draw() {
      if (!open) return;
      const s = o.state();
      if (!s) { close(); return; }
      cat = Math.min(cat, s.cats.length - 1);
      let h = '';
      if (pick) {
        const names = pick.names || s.names;
        h = `<div class="hd"><button type="button" data-b="1">‹ もどる</button><span>${show(pick.label || pick.t)}</span></div><div class="gr nm">${names.map(n => `<button type="button" data-n="${esc(n)}">${esc(n)}</button>`).join('') || '<span>選べる人がいません</span>'}</div>`;
      } else {
        h = `<div class="rx">${o.reactions.map(r => `<button type="button" data-r="${r}">${r}</button>`).join('')}</div>
          <div class="ct">${s.cats.map((c, i) => `<button type="button" data-c="${i}" class="${i === cat ? 'on' : ''}">${esc(c.label)}</button>`).join('')}</div>
          <div class="gr">${s.cats[cat].items.map((x, i) => { const it = typeof x === 'string' ? { t: x } : x; return `<button type="button" data-i="${i}" class="${it.wide ? 'wide' : ''}${it.mine ? ' mine' : ''}">${show(it.label || it.t)}</button>`; }).join('')}</div>`;
      }
      if (h !== last) { last = h; el.innerHTML = h; }
    }
    function set(v) {
      if (v === open) return;
      open = v; pick = null; last = ''; el.classList.toggle('on', v); o.btn.classList.toggle('on', v);
      if (v) { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); el.scrollTop = 0; draw(); }
    }
    const close = () => set(false);
    const say = t => { if (o.send(Array.from(t).slice(0, 100).join('')) !== false) close(); };
    el.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
      if (d.r) { o.react(d.r); close(); return; }
      if (d.c) { cat = +d.c; el.scrollTop = 0; draw(); return; }
      if (d.b) { pick = null; draw(); return; }
      if (d.n != null) { say(pick.t.replace('{n}', d.n)); return; }
      const s = o.state(), x = s && s.cats[cat].items[+d.i]; if (!x) return;
      const it = typeof x === 'string' ? { t: x } : x;
      if (it.t.includes('{n}')) { pick = it; el.scrollTop = 0; draw(); } else say(it.t);
    });
    o.btn.addEventListener('click', () => set(!open));
    o.input.addEventListener('focus', close);
    return { draw, close, get open() { return open; } };
  }
  window.SpQuick = { create };

  /* ---------- 📳 振動 ---------- */
  const PAT = { turn: [90, 70, 90], soft: [60], warn: [50, 50, 50, 50, 50] };
  const COL = { turn: 'rgba(255,190,80,.45)', soft: 'rgba(120,170,255,.35)', warn: 'rgba(255,60,80,.5)' };
  window.SpBuzz = {
    can: typeof navigator.vibrate === 'function',
    flash(kind) {
      const d = document.createElement('div'); d.style.cssText = `position:fixed;inset:0;z-index:9300;pointer-events:none;box-shadow:inset 0 0 70px 16px ${COL[kind]}`;
      document.body.appendChild(d); d.animate([{ opacity: 0 }, { opacity: 1, offset: .25 }, { opacity: 0 }], { duration: 900 }).onfinish = () => d.remove();
    },
    hit(kind) {
      let ok = false;
      if (!(window.MyPage && MyPage.prefs && MyPage.prefs().spVib === false)) { try { ok = !!this.can && navigator.vibrate(PAT[kind]); } catch (e) { /* 無視 */ } }
      if (!ok || kind === 'warn') this.flash(kind);
    },
  };
})();
