/* =====================================================================
 * ⚡ PC版の定型文（入力欄の左のボタンを押すと、一覧が開く）
 *   言葉の中身と送り方は、スマホ版と同じもの（spWW.js・spLW.js の phrases）を使う。ここは PC での見せ方だけ
 *   PcQuick.create({ row, input, header, state(), key(), send(文), to() })
 *     state() … スマホ版と同じ形。いま送れない時は null。仲間だけに届く時は team:true
 *     key()   … 場面が変わるたびに変わる文字。変わったら一覧を閉じる（送り先が変わった時の押し間違いを防ぐ）
 *     to()    … 仲間の種類 { ic, who }（分からない時は null）
 *   スマホ用の画面・画面のせまい時は、ボタンを出さない
 * ===================================================================== */
(function () {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const css = document.createElement('style');
  css.textContent = `
.pcq-b,.pcq{display:none}
@media (min-width:901px) and (min-height:501px){
html:not(.sp) .pcq-b{display:block;flex:none;padding:0 14px;min-height:34px;border-radius:7px;border:1px solid #3c4585;background:#1b2044;color:#ffd84a;font:inherit;font-size:13px;font-weight:700;white-space:nowrap;cursor:pointer}
.pcq-b:hover:not(:disabled){filter:brightness(1.25)}.pcq-b:disabled{opacity:.35;cursor:not-allowed}
html:not(.sp) .pcq-b.on{background:#6f8cff;border-color:#6f8cff;color:#0b0d18}html:not(.sp) .pcq-b.tm{background:var(--tcs,#5a4a9e);border-color:var(--tcc,#8a7ad8);color:#fff}
html:not(.sp) .pcq.on{display:block;position:fixed;z-index:900;box-sizing:border-box;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:#4a5596 transparent;padding:9px 12px 10px;color:#eef0ff;background:#141832;border:1px solid #3c4585;border-radius:12px;box-shadow:0 -10px 34px rgba(0,0,0,.6);font-weight:400}
.pcq .to{display:inline-block;margin-bottom:6px;padding:2px 11px;border-radius:12px;font-size:12px;font-weight:800;background:#2b3a78;color:#fff}
html:not(.sp) .pcq.tm{border-color:var(--tcc,#8a7ad8);background:color-mix(in srgb,var(--tcs,#5a4a9e) 16%,#12142a)}.pcq.tm .to{background:var(--tcs,#5a4a9e)}
.pcq .cs{display:grid;gap:10px 14px;grid-template-columns:repeat(auto-fit,minmax(250px,1fr))}.pcq.w3 .cs{grid-template-columns:1.1fr .95fr 1.3fr}
.pcq h4{margin:0 0 4px;font-size:12.5px;font-weight:700;color:#b4bcec}.pcq h4 small{font-size:11px;font-weight:500;color:#8c95c8;margin-left:6px}
.pcq .g{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px}
.pcq .g button,.pcq .nm button{padding:5px 7px;border-radius:8px;border:1px solid #2f376c;background:#1d2247;color:#eef0ff;font:inherit;font-size:12px;line-height:1.3;text-align:left;cursor:pointer;overflow-wrap:anywhere}
.pcq.tm .g button,.pcq.tm .nm button{background:color-mix(in srgb,var(--tcs,#5a4a9e) 28%,#14162c);border-color:color-mix(in srgb,var(--tcc,#8a7ad8) 45%,#14162c)}
.pcq .g button.w{grid-column:1/-1}.pcq .g button.mine{border-color:#6f8cff}
.pcq button em{font-style:normal;font-weight:800;color:#8fa6ff}.pcq.tm button em{color:var(--tct,#d4ccff)}
.pcq button:hover{filter:brightness(1.4)}.pcq button:focus-visible{outline:2px solid #ffd84a;outline-offset:1px}
.pcq .hd{display:flex;align-items:center;gap:12px;margin-bottom:8px;font-size:15px;font-weight:700;color:#fff}.pcq .hd button{padding:5px 13px;border-radius:8px;border:1px solid #3c4585;background:none;color:#dfe3fb;font:inherit;font-size:13px;cursor:pointer}
.pcq .hd em{font-style:normal;color:#8fa6ff}.pcq .nm{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:7px}.pcq .nm button{text-align:center;padding:10px 8px;font-size:14px}
}`;
  document.head.appendChild(css);

  function create(o) {
    const btn = document.createElement('button'), el = document.createElement('div');
    btn.type = 'button'; btn.className = 'pcq-b'; btn.textContent = '⚡ 定型文'; btn.title = '打たずに送れる言葉の一覧'; el.className = 'pcq';
    o.row.insertBefore(btn, o.input);
    document.body.appendChild(el);   // チャット欄の中に置くと、枠からはみ出した分が切れてしまうので、画面にじかに置く
    const probe = document.createElement('div'); probe.style.cssText = 'position:fixed;left:0;bottom:0;width:100px;height:0;visibility:hidden;pointer-events:none'; document.body.appendChild(probe);
    let open = false, pick = null, last = '', key = '', team = false;
    const show = t => esc(t).replace('{n}', '<em>〇〇</em>'), norm = x => typeof x === 'string' ? { t: x } : x;
    const visible = () => btn.offsetParent !== null;

    function draw() {
      const s = visible() ? o.state() : null;
      btn.disabled = !s; btn.classList.toggle('tm', !!(s && s.team));
      if (!open) return;
      if (!s || o.key() !== key) { set(false); return; }
      if (!!s.team !== team) { team = !!s.team; pick = null; }   // 全員⇔仲間を切り替えたら、言葉も入れ替える
      const v = team && o.to(), to = `<div class="to">${team ? (v ? `${v.ic} ${esc(v.who)}だけに送ります` : '🤫 仲間だけに送ります') : '👥 全員に送ります'}</div>`;
      let h;
      if (pick) {
        const ns = pick.names || s.names;
        h = `${to}<div class="hd"><button type="button" data-b="1">‹ もどる</button><span>${show(pick.label || pick.t)}</span></div><div class="nm">${ns.map(n => `<button type="button" data-n="${esc(n)}">${esc(n)}</button>`).join('') || '<span>選べる人がいません</span>'}</div>`;
      } else {
        h = `${to}<div class="cs">${s.cats.map((c, ci) => `<div><h4>${esc(c.label)}${ci === 0 ? '<small>次に名前を選ぶ</small>' : ci === s.cats.length - 1 ? '<small>押すとすぐ送る</small>' : ''}</h4><div class="g">${c.items.map((x, i) => {
          const it = norm(x), t = it.label || it.t, w = it.wide || it.t[0] === '【' || t.replace('{n}', '〇〇').length > 13;
          return `<button type="button" data-c="${ci}" data-i="${i}" class="${w ? 'w' : ''}${it.mine ? ' mine' : ''}">${show(t)}</button>`; }).join('')}</div></div>`).join('')}</div>`;
      }
      if (h !== last) { last = h; el.innerHTML = h; }
      el.classList.toggle('tm', team); el.classList.toggle('w3', s.cats.length === 3 && !pick && el.offsetWidth >= 720);
      place();
    }
    /** 入力欄のすぐ上に置く。上は、画面の上のバーのすぐ下まで（文字の大きさ「大・小」で画面が拡大されていても合うように、実際の大きさを測って決める） */
    function place() {
      const r = o.row.getBoundingClientRect(), h = o.header.getBoundingClientRect(), cs = getComputedStyle(o.row);
      ['--tcc', '--tcb', '--tct', '--tcg', '--tcs'].forEach(k => el.style.setProperty(k, cs.getPropertyValue(k)));
      const k = probe.getBoundingClientRect(), z = k.width / 100 || 1;   // probe：左下に置いた、幅100pxの見えない物さし
      // 右側がせまい時は、左（プレイヤー一覧の方）へ広げて、3列のまま全部見えるようにする
      const w = Math.min(1000, Math.max(r.width / z - 20, Math.min(750, r.right / z - 20)));
      el.style.left = Math.min(r.left / z + 10, r.right / z - 10 - w) + 'px'; el.style.width = w + 'px';
      el.style.bottom = ((k.bottom - r.top) / z + 6) + 'px'; el.style.maxHeight = Math.max(150, (r.top - h.bottom) / z - 12) + 'px';
    }
    function set(v) {
      if (v === open) return;
      open = v; pick = null; last = ''; key = o.key(); team = false;
      el.classList.toggle('on', v); btn.classList.toggle('on', v);
      if (v) { place(); el.scrollTop = 0; draw(); }
    }
    function say(t) { if (o.send(Array.from(t).slice(0, 100).join('')) !== false) { set(false); o.input.focus(); } }
    btn.addEventListener('click', () => set(!open));
    el.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return; const d = b.dataset, s = o.state();
      if (!s || o.key() !== key || !!s.team !== team) { draw(); return; }   // 押した瞬間に送り先が変わっていたら、送らない
      if (d.b) { pick = null; draw(); return; }
      if (d.n != null) { say(pick.t.replace('{n}', () => d.n)); return; }
      const c = s.cats[+d.c], it = c && c.items[+d.i] != null && norm(c.items[+d.i]);
      if (!it) return;
      if (it.t.includes('{n}')) { pick = it; el.scrollTop = 0; draw(); } else say(it.t);
    });
    document.addEventListener('pointerdown', e => { if (open && !el.contains(e.target) && !btn.contains(e.target) && !e.target.closest('.tmc-sw')) set(false); }, true);
    document.addEventListener('keydown', e => { if (open && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (pick) { pick = null; draw(); } else { set(false); o.input.focus(); } } }, true);
    o.input.addEventListener('input', () => set(false));   // 打ち始めたら閉じる
    o.row.addEventListener('click', e => { if (open && e.target.closest('.tmc-sw')) draw(); });
    addEventListener('resize', () => { if (open) draw(); });
    setInterval(draw, 400);
    return { draw, close: () => set(false) };
  }
  window.PcQuick = { create };
})();
