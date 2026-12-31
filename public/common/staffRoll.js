/* 🎬 スタッフロール：夜の村が、少しずつ朝になる。押している間は早送り
   StaffRoll.play({ king:'image/creator.webp', onEnd })   先に staffRollText.js（文字）を読み込んでおく
   マイページの「実績」のボタン（myPage.js の playRoll・実績100個から）で流す。※ 中身（名前・メッセージ・曲）はまだ仮 */
(() => {
  'use strict';
  const clamp = v => Math.max(0, Math.min(1, v)), seg = (t, a, b) => clamp((t - a) / (b - a)), mix = (a, b, p) => a.map((v, i) => Math.round(v + (b[i] - v) * p)), rgb = a => `rgb(${a})`;
  const rnd = i => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  // 空の色：夜 → 夜明け → 朝
  const SKY = [[[8, 10, 34], [30, 24, 74]], [[34, 26, 84], [214, 104, 110]], [[92, 160, 226], [255, 214, 160]]];
  const sky = p => { const i = p < .5 ? 0 : 1, q = p < .5 ? p * 2 : p * 2 - 1; return [mix(SKY[i][0], SKY[i + 1][0], q), mix(SKY[i][1], SKY[i + 1][1], q)]; };
  const WALK = ['🐺', '🔮', '🛡️', '👁️', '🦊', '🃏', '⚔️', '🐱', '💕', '🎲', '🕵️', '⚖️', '🎰', '🏥', '🚓', '💰', '🦇', '👑'];
  function css() {
    if (document.getElementById('sr-css')) return; const s = document.createElement('style'); s.id = 'sr-css';
    s.textContent = `#staff-roll{position:fixed;inset:0;z-index:2147483000;overflow:hidden;background:#080a22;color:#fff;font-family:"Yu Gothic UI","Hiragino Sans","Noto Sans JP",sans-serif;user-select:none;-webkit-user-select:none;touch-action:none;opacity:0;transition:opacity .8s}
#staff-roll.on{opacity:1}#staff-roll canvas{position:absolute;inset:0;width:100%;height:100%}
.sr-win{position:absolute;inset:0;-webkit-mask:linear-gradient(transparent 1%,#000 11%,#000 60%,transparent 73%);mask:linear-gradient(transparent 1%,#000 11%,#000 60%,transparent 73%)}
.sr-tx{position:absolute;left:0;right:0;top:0;text-align:center;will-change:transform;text-shadow:0 2px 10px rgba(6,6,30,.95),0 0 3px rgba(6,6,30,.9)}
.sr-tx section{margin:0 16px clamp(54px,11vh,104px)}.sr-tx h3{margin:0 0 12px;color:#ffd76a;font-size:clamp(14px,2.1vmin + 5px,21px);font-weight:700;letter-spacing:.18em}
.sr-tx p{margin:8px 0;color:#fff;line-height:1.5;font-size:clamp(20px,3.2vmin + 8px,34px);font-weight:800;letter-spacing:.05em}.sr-tx .big{white-space:pre-line;font-size:clamp(32px,7vmin + 6px,72px);line-height:1.3;font-weight:900;letter-spacing:.04em}
.sr-tx .kr{display:inline-block;margin-left:8px;padding:1px 7px;border:1px solid #ffd76a;border-radius:6px;font-size:11px;letter-spacing:0;color:#ffd76a;vertical-align:middle}
.sr-end{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2vh;opacity:0;pointer-events:none;text-align:center;text-shadow:0 2px 12px rgba(30,16,50,.95),0 0 4px rgba(30,16,50,.95);padding-bottom:12vh;box-sizing:border-box}
.sr-end img{height:min(54vh,470px);max-width:80vw;object-fit:contain;filter:drop-shadow(0 8px 26px rgba(60,20,40,.55))}.sr-end b{padding:0 14px;font-size:clamp(24px,4.6vmin + 8px,50px);font-weight:900}.sr-end .kr{border-color:#fff;border-style:solid;border-width:1px;border-radius:6px;padding:1px 7px;font-size:12px;margin-left:8px}
.sr-bt{position:absolute;right:max(14px,env(safe-area-inset-right));bottom:max(14px,env(safe-area-inset-bottom));display:flex;gap:10px;align-items:center}.sr-bt span{font-size:12px;padding:7px 12px;border-radius:16px;background:rgba(10,12,40,.72);transition:opacity .8s}.sr-bt button{min-height:44px;padding:0 18px;border:1px solid rgba(255,255,255,.6);border-radius:22px;background:rgba(10,12,40,.62);color:#fff;font-weight:700;font-size:14px;font-family:inherit;cursor:pointer}
.sr-bt button:focus-visible{outline:3px solid #ffd76a}`;
    document.head.appendChild(s);
  }
  let cur = null;
  function play({ king, onEnd, at = 0, speed = 1 } = {}) {
    if (cur) cur(); css(); const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const el = document.createElement('div'); el.id = 'staff-roll'; const L = window.STAFF_ROLL_LAST, kr = k => k ? '<span class="kr">仮</span>' : '';
    el.innerHTML = `<canvas></canvas><div class="sr-win"><div class="sr-tx">${window.STAFF_ROLL.map(s => `<section>${s.big ? `<div class="big">${esc(s.big)}</div>` : ''}${s.h ? `<h3>${esc(s.h)}</h3>` : ''}${(s.t || []).map(x => `<p>${esc(x)}${kr(s.kari)}</p>`).join('')}</section>`).join('')}</div></div><div class="sr-end"><img alt="" src="${king}"><b>${esc(L.t)}${kr(L.kari)}</b></div><div class="sr-bt"><span>押している間は早送り</span><button type="button">スキップ ▶</button></div>`;
    document.body.appendChild(el); requestAnimationFrame(() => el.classList.add('on'));
    const cv = el.querySelector('canvas'), g = cv.getContext('2d'), tx = el.querySelector('.sr-tx'), end = el.querySelector('.sr-end'), hint = el.querySelector('.sr-bt span'), bt = el.querySelector('button');
    let w, h, y = 0, len = 1, held = false, last = 0, live = true, t = 0, endT = 0, start = at;
    const size = () => { const p = len > 1 ? y / len : 0; w = el.clientWidth; h = el.clientHeight; const d = Math.min(2, devicePixelRatio || 1); cv.width = w * d; cv.height = h * d; g.setTransform(d, 0, 0, d, 0, 0); len = h * .7 + tx.offsetHeight; y = p * len; };
    const hill = (base, amp, k, col, off) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w + 8; x += 8) g.lineTo(x, base + Math.sin((x + off) * k) * amp + Math.sin((x + off) * k * 2.3 + 1) * amp * .4); g.lineTo(w, h); g.fill(); };
    function draw(p) {
      const [a, b] = sky(p), u = Math.min(w, h * 1.5) / 900, gr = g.createLinearGradient(0, 0, 0, h * .9); gr.addColorStop(0, rgb(a)); gr.addColorStop(1, rgb(b)); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      const night = 1 - seg(p, .25, .6);
      if (night > 0) for (let i = 0; i < 130; i++) { g.globalAlpha = night * (.35 + .6 * Math.abs(Math.sin(t / 900 + i * 2.1))); g.fillStyle = '#fff'; const s = rnd(i + .3) * 1.7 + .5; g.fillRect(rnd(i) * w, rnd(i + 900) * h * .62, s, s); }
      g.globalAlpha = 1;
      const orb = (px, py, r, c, glow) => { const q = g.createRadialGradient(px, py, r * .5, px, py, r * 4); q.addColorStop(0, glow); q.addColorStop(1, glow.replace(/[\d.]+\)$/, '0)')); g.fillStyle = q; g.fillRect(px - r * 4, py - r * 4, r * 8, r * 8); g.fillStyle = c; g.beginPath(); g.arc(px, py, r, 0, 7); g.fill(); };
      const m = seg(p, 0, .6); orb(w * (.8 - .12 * m), h * (.16 + .75 * m), 44 * u + 10, '#fff2c4', 'rgba(255,236,170,.32)');
      const s = seg(p, .5, 1); if (s > 0) orb(w * .24, h * (.92 - .66 * s), 52 * u + 12, '#fff0b8', 'rgba(255,200,110,.55)');
      const dk = (c1, c2) => rgb(mix(c1, c2, seg(p, .35, 1)));
      hill(h * .74, 26 * u, .0052, dk([20, 20, 58], [120, 160, 170]), t * .004); hill(h * .82, 18 * u, .0085, dk([14, 14, 42], [84, 138, 116]), t * .009 + 300);
      const gy = h * .885; for (let i = 0; i < 9; i++) {   // 家
        const sp = 190 * u + 60, W2 = sp * 9, x = ((i * sp - t * .016) % W2 + W2) % W2 - sp, bw = (62 + rnd(i) * 34) * u + 14, bh = (40 + rnd(i + 5) * 30) * u + 12;
        g.fillStyle = dk([24, 20, 46], [186, 132, 96]); g.fillRect(x, gy - bh, bw, bh + 6); g.fillStyle = dk([44, 22, 46], [170, 74, 62]); g.beginPath(); g.moveTo(x - 7 * u, gy - bh); g.lineTo(x + bw / 2, gy - bh * 1.75); g.lineTo(x + bw + 7 * u, gy - bh); g.fill();
        g.fillStyle = night > .3 ? '#ffd36a' : '#fff3d8'; const z = bw * .2; g.fillRect(x + bw * .18, gy - bh * .68, z, z); g.fillRect(x + bw * .6, gy - bh * .68, z, z);
      }
      g.fillStyle = dk([10, 10, 30], [66, 112, 74]); g.fillRect(0, gy, w, h - gy);
      const fs = Math.max(24, 40 * u); g.font = `${fs}px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = '#fff';
      const gap = fs * 2.1, span = Math.max(w + gap * 2, gap * WALK.length); WALK.forEach((e, i) => { const x = ((i * gap + t * .032) % span + span) % span - gap, hop = calm ? 0 : Math.abs(Math.sin(t / 210 + i * 1.3)) * fs * .16; g.save(); g.translate(x, gy + fs * .78 - hop); g.rotate(calm ? 0 : Math.sin(t / 210 + i * 1.3) * .06); g.fillText(e, 0, 0); g.restore(); });   // みんなで行進
    }
    const close = done => { if (!live) return; live = false; cur = null; removeEventListener('resize', size); removeEventListener('keydown', key, true); el.classList.remove('on'); setTimeout(() => el.remove(), 800); if (onEnd) onEnd(done || y >= len); };   // done … 最後まで見た（早送りでもよい）
    const key = e => { if (e.key === 'Escape') { e.stopPropagation(); close(false); } };
    cur = () => close(false); bt.onclick = e => { e.stopPropagation(); close(false); };
    const hold = v => e => { if (e.target !== bt) held = v; }; el.addEventListener('pointerdown', hold(true)); ['pointerup', 'pointercancel', 'pointerleave'].forEach(k => el.addEventListener(k, () => { held = false; }));
    addEventListener('resize', size); addEventListener('keydown', key, true); size(); if (start) { y = len * Math.min(1, start); if (start > 1) endT = (start - 1) * 1000; }
    const V = () => h * .072 + 8;   // 1秒に進む量
    (function loop(now) {
      if (!live) return; const dt = last && now ? Math.min(60, now - last) : 0; last = now || 0; t += dt * (held ? 2 : 1); y = Math.min(len, y + V() * dt / 1000 * speed * (held ? 7 : 1));
      const p = y / len; draw(p); tx.style.transform = `translateY(${h * .7 - y}px)`; tx.style.opacity = 1 - seg(p, .97, 1);
      if (p >= 1) { endT += dt; end.style.opacity = seg(endT, 200, 1500); bt.textContent = '閉じる'; hint.style.display = 'none'; }
      requestAnimationFrame(loop);
    })();
    setTimeout(() => { hint.style.opacity = 0; }, 5000);
    bt.focus({ preventScroll: true });
    return { seconds: () => len / V() };
  }
  window.StaffRoll = { play, stop: () => cur && cur() };
})();
