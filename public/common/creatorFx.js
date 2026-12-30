/* 👑 制作者の能力の演出の絵（人狼ONLINE・LIFE WOLF 共通）。出し方と音は creatorShow.js
   CreatorFx.play(入れ物, 種類, { mine, votes, name, role, calm, from }) → 終わると resolve
   種類 … rebirth 輪廻転生 / blessing 加護 / sight 千里眼 / save 票をためる / use 票を使う / unlock 実績100個 */
const CreatorFx = (() => {
  const C = 8, IM = {}, clamp = v => Math.max(0, Math.min(1, v)), seg = (t, a, b) => clamp((t - a) / (b - a)), eo = p => 1 - Math.pow(1 - p, 3), ei = p => p * p * p;
  const rnd = i => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const EYES = [[.4408, .2716, .0569, .0236], [.5798, .2716, .0520, .0236]];   // 目の場所（絵の大きさに対する割合）
  const LEN = { rebirth: 4400, blessing: 4400, sight: 3400, save: 1500, use: 2400, unlock: 11500 };   // 長さ（ミリ秒）
  let cells = null, W = 0, H = 0;
  async function load(src) {
    await Promise.all(Object.entries(src).map(([k, u]) => new Promise((ok, ng) => { const i = new Image(); i.onload = () => { IM[k] = i; ok(); }; i.onerror = ng; i.src = u; })));
    W = IM.open.width; H = IM.open.height;
    const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };
    const s = mk(), g = s.getContext('2d', { willReadFrequently: true }); g.drawImage(IM.open, 0, 0); const d = g.getImageData(0, 0, W, H).data;
    cells = []; let n = 0;
    for (let y = 0; y < H; y += C) for (let x = 0; x < W; x += C) {
      let a = 0; for (const [px, py] of [[2, 2], [6, 2], [4, 4], [2, 6], [6, 6]]) if (x + px < W && y + py < H && d[((y + py) * W + x + px) * 4 + 3] > 120) a++;
      if (!a) continue; n++;
      cells.push({ x, y, o: clamp((W - x) / W * .45 + (H - y) / H * .35 + rnd(n) * .2), dx: 60 + rnd(n + .3) * 170, dy: -40 - rnd(n + .7) * 190, s: rnd(n + .5) });
    }
    g.globalCompositeOperation = 'source-in'; g.fillStyle = '#07040f'; g.fillRect(0, 0, W, H); IM.shadow = s;
  }
  function play(host, kind, opt) {
    const { mine = true, votes = 5, name = 'CPU3', role = ['🐺', '大狼'] } = opt || {}, cv = document.createElement('canvas'), g = cv.getContext('2d'), dpr = Math.min(2, window.devicePixelRatio || 1);
    host.querySelectorAll('canvas').forEach(c => { c._stop = true; c.remove(); }); host.appendChild(cv);
    cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%'; const w = host.clientWidth, h = host.clientHeight; cv.width = w * dpr; cv.height = h * dpr; g.scale(dpr, dpr);
    const k = Math.min(h * .66 / H, w * .8 / W), ox = (w - W * k) / 2, oy = h * .06, cx = w / 2, base = mine ? IM.open : IM.shadow, TOTAL = LEN[kind], soft = opt && opt.calm ? .3 : 1, stp = Math.min(130, 1050 / votes), fs = Math.max(15, Math.min(34, w * .052));
    const eyes = (al, col) => { if (al <= 0) return; g.save(); g.globalAlpha = al; g.shadowColor = col; g.shadowBlur = 26 * k + 10; g.fillStyle = col; EYES.forEach(([x, y, a, b]) => { for (let i = 0; i < 2; i++) g.fillRect(ox + x * W * k, oy + y * H * k, a * W * k, b * H * k); }); g.restore(); };
    const halo = (al, rgb, r) => { if (al <= 0) return; const q = g.createRadialGradient(cx, oy + H * k * .45, 0, cx, oy + H * k * .45, r); q.addColorStop(0, `rgba(${rgb},${al})`); q.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = q; g.fillRect(0, 0, w, h); };
    const body = (im, al = 1) => { if (al <= 0) return; g.save(); g.globalAlpha = al; if (!mine) { g.shadowColor = 'rgba(160,95,255,.95)'; g.shadowBlur = 26; } g.drawImage(im, ox, oy, W * k, H * k); g.restore(); };
    // p：0＝元の姿 → 1＝全部ばらばら
    const dust = p => cells.forEach(c => { const q = clamp((p * 1.55 - c.o) / .55), e = q * q; if (q >= 1) return; g.globalAlpha = 1 - e; const s = C * k * (1 - .45 * e) + .6;
      const X = ox + (c.x + c.dx * e) * k, Y = oy + (c.y + c.dy * e + Math.sin(q * 5 + c.s * 9) * 8 * q) * k;
      if (!mine && q > .02) { g.fillStyle = c.s > .5 ? '#9a63ff' : '#2a1650'; g.fillRect(X, Y, s, s); } else g.drawImage(base, c.x, c.y, C, C, X, Y, s, s); g.globalAlpha = 1; });
    const text = (a, big, sub, col) => { if (a <= 0) return; g.save(); g.globalAlpha = a; g.textAlign = 'center'; g.textBaseline = 'middle'; const y = h * .81; let f = big ? fs * 1.35 : fs; g.font = `900 ${f}px "Yu Gothic UI","Hiragino Sans","Noto Sans CJK JP",sans-serif`;
      if (big) { g.shadowColor = col; g.shadowBlur = 22; g.fillStyle = '#fff'; g.fillText(big, cx, y); g.shadowBlur = 0; }
      if (sub) { f = big ? fs * .72 : fs * .95; g.font = `700 ${f}px "Yu Gothic UI","Hiragino Sans","Noto Sans CJK JP",sans-serif`; const m = g.measureText(sub).width; if (m > w * .92) g.font = `700 ${f * w * .92 / m}px "Yu Gothic UI","Hiragino Sans","Noto Sans CJK JP",sans-serif`; g.fillStyle = big ? '#ffe9b0' : '#e3d3ff'; if (!big) { g.shadowColor = '#7a3cff'; g.shadowBlur = 18; } g.fillText(sub, cx, big ? y + fs * 1.35 : y); } g.restore(); };
    const flash = (a, col) => { a *= soft; if (a > 0) { g.globalAlpha = a; g.fillStyle = col || '#fff'; g.fillRect(0, 0, w, h); g.globalAlpha = 1; } };
    const rebirth = t => {
      const down = seg(t, 650, 1900), up = 1 - seg(t, 2150, 3150), p = t < 2100 ? ei(down) * .35 + down * .65 : eo(up) * .2 + up * .8;
      halo(.5 * seg(t, 2100, 3100) * (1 - .5 * seg(t, 3500, 4300)), mine ? '255,190,60' : '140,80,255', Math.max(w, h) * .55);
      if (t < 650) { const sh = t > 350 ? (650 - t) / 300 * 9 : 0; g.save(); g.translate(Math.sin(t * .09) * sh * soft, 0); body(base, seg(t, 0, 250)); g.restore(); if (!mine) eyes(seg(t, 0, 250) * (1 - seg(t, 400, 600)), '#d9b3ff');
        const q = seg(t, 330, 520); if (q > 0) { g.save(); g.globalAlpha = 1 - seg(t, 470, 650); g.strokeStyle = '#ff3048'; g.lineWidth = 7; g.lineCap = 'round'; g.shadowColor = '#ff0030'; g.shadowBlur = 20; for (let i = -1; i < 2; i++) { g.beginPath(); g.moveTo(cx + 70 + i * 34, oy + H * k * .22); g.lineTo(cx + 70 + i * 34 - 130 * q, oy + H * k * (.22 + .5 * q)); g.stroke(); } g.restore(); } }
      else if (t < 3150) { dust(p); eyes(seg(t, 1950, 2150) * (1 - seg(t, 3000, 3150)) * (.75 + .25 * Math.sin(t * .03)), mine ? '#ffd45a' : '#d9b3ff'); }
      else { body(base); if (mine) { g.globalAlpha = 1 - seg(t, 3700, 4200); g.drawImage(IM.glow, ox, oy, W * k, H * k); g.globalAlpha = 1; } eyes((1 - seg(t, 3700, 4300) * (mine ? 1 : .2)), mine ? '#ffe68a' : '#d9b3ff'); }
      if (t > 3130) { const q = seg(t, 3130, 3750); g.save(); g.globalAlpha = (1 - q) * .9; g.strokeStyle = mine ? '#ffd86a' : '#a56bff'; g.lineWidth = 10 * (1 - q) + 1; g.beginPath(); g.arc(cx, oy + H * k * .45, eo(q) * Math.max(w, h) * .6, 0, 7); g.stroke(); g.restore(); }
      flash(.35 * (1 - seg(t, 330, 600)) * (t > 330), '#a00018'); flash(.85 * (1 - seg(t, 3130, 3450)) * (t > 3130), mine ? '#fff3cf' : '#d8c2ff');
      const a = seg(t, 3250, 3550); mine ? text(a, '輪廻転生', (opt.text || 'あなたは、死の淵からよみがえった'), '#ffb52e') : text(a, null, (opt.text || 'だれかが、死の淵からよみがえった…'));
    };
    const paper = (x, y, r, s, al) => { g.save(); g.translate(x, y); g.rotate(r); g.globalAlpha = al; g.fillStyle = '#f4ecd6'; g.fillRect(-s * .7, -s, s * 1.4, s * 2); g.strokeStyle = '#7b6a48'; g.lineWidth = 2; g.strokeRect(-s * .7, -s, s * 1.4, s * 2); g.fillStyle = '#b3272d'; g.fillRect(-s * .4, -s * .68, s * .8, s * .22); g.fillStyle = '#8a7c60'; for (let i = 0; i < 3; i++) g.fillRect(-s * .4, -s * .2 + i * s * .36, s * .8, s * .1); g.restore(); };
    const blessing = t => {
      const stop = t >= 1500, gone = seg(t, 1900, 2900), n = Math.min(12, votes), s = Math.max(15, 26 * Math.min(1, w / 620)), tt = Math.min(t, 1500);
      halo(.32 * seg(t, 0, 500) + .25 * seg(t, 1500, 1700), mine ? '255,190,60' : '140,80,255', Math.max(w, h) * .5);
      if (stop) { const q = seg(t, 1500, 2100); g.save(); g.globalAlpha = .55 * (1 - seg(t, 3300, 3900)); g.strokeStyle = '#cfcfe6'; g.translate(cx, oy + H * k * .45); const R = Math.min(w, h) * .47 * eo(q); g.lineWidth = 3; g.beginPath(); g.arc(0, 0, R, 0, 7); g.stroke(); for (let i = 0; i < 12; i++) { g.save(); g.rotate(i * Math.PI / 6); g.fillStyle = '#cfcfe6'; g.fillRect(-2, -R, 4, i % 3 ? 9 : 18); g.restore(); } g.lineWidth = 5; g.beginPath(); g.moveTo(0, 0); g.lineTo(R * .5, -R * .28); g.moveTo(0, 0); g.lineTo(-R * .1, -R * .75); g.stroke(); g.restore(); }
      body(mine ? (stop ? IM.open : IM.closed) : base, seg(t, 0, 300));
      if (stop) { if (mine) { g.globalAlpha = 1 - seg(t, 3300, 3900); g.drawImage(IM.glow, ox, oy, W * k, H * k); g.globalAlpha = 1; } eyes(mine ? 1 - seg(t, 3300, 3900) : 1, mine ? '#ffe68a' : '#d9b3ff'); }
      for (let i = 0; i < n; i++) { const side = i % 2 ? 1 : -1, row = Math.floor(i / 2), q = eo(seg(tt, 150 + i * 90, 1500 + i * 40)), ex = cx + side * (W * k * .5 + s * (.6 + (row % 2) * 1.5)), ey = oy + H * k * (.2 + row * .7 / Math.max(1, Math.ceil(n / 2) - .5)), sx = cx + side * w * .75, sy = ey - h * .35, x = sx + (Math.min(w - s, Math.max(s, ex)) - sx) * q, y = sy + (ey - sy) * q, r = side * (1 - q) * 3 + side * .15 * (1 + i % 3);
        const p = clamp(gone * 1.5 - i / n * .5); if (p <= 0) paper(x, y, r, s, seg(tt, 150 + i * 90, 350 + i * 90));
        else if (p < 1) { const m = 5, z = s * 2 / 7; for (let a = 0; a < m; a++) for (let b = 0; b < 7; b++) { const u = rnd(i * 50 + a * 7 + b), e = clamp(p * 1.4 - u * .4), X = x + (a - 2) * z + side * e * e * 90 * u, Y = y + (b - 3) * z - e * e * (50 + 90 * u); g.globalAlpha = 1 - e; g.fillStyle = e > .05 ? (mine ? '#ffd86a' : '#b98aff') : '#f4ecd6'; g.fillRect(X, Y, z * (1 - .4 * e), z * (1 - .4 * e)); } g.globalAlpha = 1; } }
      const grey = stop ? 1 - seg(t, 3000, 3600) : 0; cv.style.filter = grey > .01 ? `grayscale(${(grey * .85).toFixed(2)}) contrast(${(1 + grey * .15).toFixed(2)})` : '';
      flash(.9 * (1 - seg(t, 1500, 1800)) * stop);
      const a = seg(t, 2950, 3300); mine ? text(a, '創造主の加護', `あなたへの${votes}票を消しました`, '#ffb52e') : text(a, null, `${votes}票が、どこかへ消えました…`);
    };
    const FN = '"Yu Gothic UI","Hiragino Sans","Noto Sans CJK JP",sans-serif', midY = oy + H * k * .45;
    const say = (tx, x, y, f, col, al, glow, wt, mw = w * .94) => { if (al <= 0) return; g.save(); g.globalAlpha = al; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `${wt || 900} ${f}px ${FN}`; const m = g.measureText(tx).width; if (m > mw) g.font = `${wt || 900} ${f * mw / m}px ${FN}`; if (glow) { g.shadowColor = glow; g.shadowBlur = f * .7; } g.fillStyle = col; g.fillText(tx, x, y); g.restore(); };
    const glowBody = al => { if (al <= 0) return; g.save(); g.globalAlpha = al; g.drawImage(IM.glow, ox, oy, W * k, H * k); g.restore(); };
    /* ── 千里眼：目が金色に光り、相手のカードの表がはがれて、本当の役職が出る ── */
    const sight = t => {
      const op = t > 600, cw = Math.max(Math.min(w * .56, h * .42), Math.min(w * .56, 270)), ch = h * .2, X = cx - cw / 2, Y = h * .765, bm = seg(t, 750, 1150) * (1 - seg(t, 2300, 2700)), pe = seg(t, 1200, 2050);
      halo(.2 + .3 * seg(t, 600, 800), '255,190,60', Math.max(w, h) * .5); body(op ? IM.open : IM.closed, seg(t, 0, 200)); if (op) glowBody(1); eyes(op ? 1 : 0, '#ffe68a');
      if (bm > 0) { g.save(); g.globalCompositeOperation = 'lighter'; EYES.forEach(([x, y, a, b], i) => { const L = i ? cx : X, R = i ? X + cw : cx, ex = ox + (x + a / 2) * W * k, ey = oy + (y + b / 2) * H * k, q = g.createLinearGradient(0, ey, 0, Y + ch); q.addColorStop(0, `rgba(255,215,100,${.55 * bm})`); q.addColorStop(1, `rgba(255,190,60,${.1 * bm})`); g.fillStyle = q; const by = ey + (Y - ey) * bm; g.beginPath(); g.moveTo(ex - 3, ey); g.lineTo(ex + 3, ey); g.lineTo(ex + 3 + (R - ex - 3) * bm, by); g.lineTo(ex - 3 + (L - ex + 3) * bm, by); g.fill(); }); g.restore(); }
      const ca = seg(t, 100, 400); g.save(); g.globalAlpha = ca; g.fillStyle = '#2b1038'; g.strokeStyle = '#ffd86a'; g.lineWidth = 3; g.shadowColor = '#ffb52e'; g.shadowBlur = 24 * pe; g.fillRect(X, Y, cw, ch); g.shadowBlur = 0; g.strokeRect(X, Y, cw, ch); g.restore();
      const f = Math.min(ch * .36, cw * .15), sc = 1 + .18 * (1 - eo(seg(t, 1900, 2300)));
      if (pe > .3) { say(`${name} の正体は`, cx, Y + ch * .24, Math.max(12, f * .52), '#e8d6ff', seg(pe, .3, .8), null, 700, cw * .92); say(`${role[0]} ${role[1]}`, cx, Y + ch * .62, f * 1.25 * sc, '#fff', seg(pe, .35, .85), '#ffb52e', 900, cw * .92); }
      const n = 16, m = 6, z = cw / n, zz = ch / m; if (pe < 1) for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const u = rnd(i * 9 + j * 31), e = clamp(pe * 1.7 - (Math.abs(i - n / 2) / n + u * .3)); if (e >= 1) continue; g.globalAlpha = ca * (1 - e); g.fillStyle = e > .03 ? '#ffd86a' : (i + j) % 2 ? '#3a3168' : '#332a5e'; g.fillRect(X + i * z + (i - n / 2) * 9 * e, Y + j * zz - 70 * u * e * e, z * (1 - .5 * e) + .5, zz * (1 - .5 * e) + .5); } g.globalAlpha = 1;
      if (pe < .25) { say(name, cx, Y + ch * .36, f * .75, '#fff', ca * (1 - pe * 4), null, 900, cw * .92); say('？？？', cx, Y + ch * .72, f * .75, '#a99be0', ca * (1 - pe * 4)); }
      flash(.35 * (1 - seg(t, 600, 850)) * op, '#ffe9a8');
    };
    /* ── 投票権の継承 ── */
    const vote = (x, y, s, al, r) => { if (al <= 0) return; g.save(); g.shadowColor = '#ffcf5a'; g.shadowBlur = 22; g.globalAlpha = al; g.fillStyle = '#ffdf8a'; g.translate(x, y); g.rotate(r || 0); g.fillRect(-s * .72, -s, s * 1.44, s * 2); g.restore(); paper(x, y, r || 0, s * .92, al); };
    const orbit = (i, n, t, R) => { const a = i / n * 6.283 + t * .0011 - 1.2; return [cx + Math.cos(a) * W * k * .74 * R, midY + Math.sin(a) * H * k * .3 * R, Math.sin(a) > 0]; }, vs = Math.max(13, Math.min(22, w * .036));
    const ring = (n, t, R, front) => { for (let i = 0; i < n; i++) { const [x, y, fr] = orbit(i, n, t, R); if (fr === front) vote(x, y, vs * (fr ? 1.08 : .8), fr ? 1 : .65, Math.sin(t * .002 + i) * .2); } };
    const save = t => {
      const a = seg(t, 0, 200), q = eo(seg(t, 150, 800)), old = votes - 1; halo(.35 * a, '255,190,60', Math.max(w, h) * .5);
      const all = f => { for (let i = 0; i < votes; i++) { const [x, y, fr] = orbit(i, votes, t, 1); if (fr !== f && !(i === old && f && q < 1)) continue; if (i === old && q < 1 && !f) continue; const nx = i === old ? cx + (x - cx) * q : x, ny = i === old ? h * 1.05 + (y - h * 1.05) * q : y; vote(nx, ny, vs * (i === old ? 1.6 - .6 * q : fr ? 1.08 : .8), a * (fr || i === old ? 1 : .65), i === old ? (1 - q) * 4 : Math.sin(t * .002 + i) * .2); } };
      all(false); body(IM.open, a); all(true); const p = seg(t, 650, 850); say('投票権をためた', cx, h * .81, fs * .95, '#ffe9b0', p, '#ffb52e'); say(`たまっている票：${votes}`, cx, h * .81 + fs * 1.45, fs * (1 + .35 * (1 - eo(seg(t, 700, 1000)))), '#fff', p, '#ffb52e');
    };
    const use = t => {
      const a = seg(t, 0, 200), bw = Math.min(w * .3, 170), by = h * .84, last = 700 + votes * stp, hit = t > 1000 ? Math.max(0, 1 - ((t - 1000) % stp) / stp) * (t < last + 350) : 0; halo(.35 * a, '255,190,60', Math.max(w, h) * .5);
      const draw = f => { for (let i = 0; i < votes; i++) { const [x, y, fr] = orbit(i, votes, t * 2.2, 1); const q = ei(seg(t, 600 + i * stp, 1000 + i * stp)); if (q >= 1) continue; if (q === 0 ? fr !== f : !f) continue; vote(x + (cx - x) * q, y + (by - y) * q - Math.sin(q * 3.14) * 60, vs * (1 + .3 * Math.sin(q * 3.14)), a, q * 6); } };
      draw(false); body(IM.open, a); if (t > 450) glowBody(1 - seg(t, 1700, 2300)); draw(true);
      const y = by + hit * 5; g.save(); g.globalAlpha = a; g.fillStyle = '#5a3a1c'; g.strokeStyle = '#ffd86a'; g.lineWidth = 3; g.shadowColor = '#ffb52e'; g.shadowBlur = 40 * hit; g.fillRect(cx - bw / 2, y, bw, h * .12); g.shadowBlur = 0; g.strokeRect(cx - bw / 2, y, bw, h * .12); g.fillStyle = '#7a5228'; g.fillRect(cx - bw * .56, y - 9, bw * 1.12, 14); g.strokeRect(cx - bw * .56, y - 9, bw * 1.12, 14); g.fillStyle = '#140b04'; g.fillRect(cx - bw * .22, y - 5, bw * .44, 5); g.restore();
      const c = Math.min(votes, Math.max(0, Math.floor((t - 1000) / stp) + 1)); say(c ? `${c}票` : '投票', cx, y + h * .065, fs * (1 + .25 * hit), '#fff', a, '#ffb52e');
    };
    /* ── 🏆 実績100個：影が光って、初めて姿を見せる ── */
    const RB = ['#ff5a6e', '#ffb03a', '#ffe95a', '#6ee86a', '#5ac8ff', '#a77bff'];
    const unlock = t => {
      const T = 5600, on = t >= T, cr = seg(t, 3900, T);
      if (t < 1900) { const n = t < 300 ? 95 : Math.min(100, 95 + Math.floor((t - 300) / 170)), full = n === 100, o = seg(t, 0, 250) * (1 - seg(t, 1600, 1900)), q = seg(t, 1150, 1500); say('🏆 実績', cx, h * .36, fs, '#ffe9b0', o); say(`${n} / 100`, cx, h * .48, fs * 2.4 * (full ? 1 + .3 * (1 - eo(q)) : 1), full ? '#ffe27a' : '#fff', o, full ? '#ffb52e' : null); if (full) say('コンプリート！', cx, h * .6, fs * 1.1, '#fff', o * q, '#ffb52e'); flash(.6 * (1 - seg(t, 1150, 1400)) * (t > 1150), '#fff3cf'); return; }
      if (on) { const al = seg(t, T, T + 500); g.save(); g.translate(cx, midY); g.rotate(t * .00016); const R = Math.hypot(w, h); for (let i = 0; i < 18; i++) { g.rotate(6.283 / 18); g.globalAlpha = .2 * al; g.fillStyle = RB[i % 6]; g.beginPath(); g.moveTo(0, 0); g.lineTo(-R * .07, -R); g.lineTo(R * .07, -R); g.fill(); } g.restore(); halo(.6 * al, '255,205,90', Math.max(w, h) * .42); }
      else halo(.3 * seg(t, 1900, 2800) + .35 * cr, '140,80,255', Math.max(w, h) * .5);
      if (!on) {
        const sh = cr * cr * 5; g.save(); g.translate(Math.sin(t * .11) * sh, Math.cos(t * .13) * sh); g.save(); g.globalAlpha = seg(t, 1900, 2700); g.shadowColor = 'rgba(160,95,255,.95)'; g.shadowBlur = 26; g.drawImage(IM.shadow, ox, oy, W * k, H * k); g.restore(); eyes(seg(t, 3050, 3200), '#d9b3ff');
        if (cr > 0) { const ex = W * .508, ey = H * .28; cells.forEach(c => { const d = Math.hypot(c.x - ex, c.y - ey) / 500, q = clamp((cr * 1.25 - d * .9 - c.s * .22) / .16); if (q <= 0) return; g.globalAlpha = q; g.fillStyle = q < 1 ? '#fff' : '#ffe9a8'; const X = ox + c.x * k, Y = oy + c.y * k, z = C * k + .6; if (q < 1) g.fillRect(X, Y, z, z); else g.drawImage(IM.open, c.x, c.y, C, C, X, Y, z, z); }); g.globalAlpha = 1; } g.restore();
        say('？？？', cx, h * .82, fs * 1.5, '#cdbcff', seg(t, 2300, 2700) * (1 - seg(t, 4300, 4700)), '#7a3cff');
        flash(Math.pow(seg(t, 5000, T), 3), '#fff');
      } else {
        const z = 1 + .12 * (1 - eo(seg(t, T, T + 700))); g.save(); g.translate(cx, midY); g.scale(z, z); g.translate(-cx, -midY); g.save(); g.shadowColor = 'rgba(255,205,90,.9)'; g.shadowBlur = 30; g.drawImage(IM.open, ox, oy, W * k, H * k); g.restore(); glowBody(1 - seg(t, T + 900, T + 2000)); g.restore();
        for (let i = 0; i < 70; i++) { const q = (t - T) / 2600 - rnd(i + .1) * .8; if (q <= 0) continue; const v = q % 1.15, x = rnd(i) * w + Math.sin(v * 7 + i) * 14, y = -12 + v * (h + 30), z2 = 5 + rnd(i + .4) * 6; g.globalAlpha = .9; g.fillStyle = RB[i % 6]; g.fillRect(x, y, z2, z2); } g.globalAlpha = 1;
        const a = seg(t, T + 350, T + 700), L = [['⚡', 'アバター「ゼウス」'], ['👹', 'CPU「鬼」'], ['🎬', 'スタッフロール']], ls = Math.min(fs * .92, h * .046), lt = T + 2300, sw = seg(t, lt - 300, lt), big = Math.max(26, fs * 1.75);
        say('新たな役職が、姿を現した', cx, h * .765, fs * .72, '#ffe9b0', a * (1 - sw), null, 700); say('👑 制作者', cx, h * .85, big * (1 + .3 * (1 - eo(seg(t, T + 350, T + 800)))), '#fff', a * (1 - sw), '#ffb52e');
        if (sw > 0) { g.globalAlpha = .72 * sw; g.fillStyle = '#0b0620'; g.fillRect(0, h * .725, w, h * .275); g.globalAlpha = 1; say('いっしょに解放！', cx, h * .757, ls * .68, '#ffe9b0', sw, null, 700); L.forEach(([e, n], i) => { const q = seg(t, lt + i * 260, lt + 250 + i * 260); say(`${e} ${n}`, cx, h * .757 + (i + 1.05) * ls + (1 - eo(q)) * 14, ls * .76, '#fff', q, null, 800); });
          const q = seg(t, lt + 1100, lt + 1400), n = Math.min(105, 100 + Math.floor(seg(t, lt + 1300, lt + 2100) * 5.01)); say(`🏆 実績が ${n}個 に広がった！`, cx, h * .757 + 4.25 * ls, ls * .86, '#ffe27a', q, '#ffb52e'); }
        flash(1 - seg(t, T, T + 650), '#fff');
      }
    };
    return new Promise(done => { const t0 = performance.now() - ((opt && opt.from) || 0); const draw = t => { g.clearRect(0, 0, w, h); g.fillStyle = `rgba(9,5,24,${.94 * seg(t, 0, 250)})`; g.fillRect(0, 0, w, h); ({ rebirth, blessing, sight, save, use, unlock })[kind](t); };
      cv._draw = draw; if (opt && opt.at != null) { draw(opt.at); return done(); }
      const f = () => { if (cv._stop) return done(); const t = performance.now() - t0; draw(Math.min(t, TOTAL)); t < TOTAL ? requestAnimationFrame(f) : done(); }; f(); });
  }
  return { load, play, LEN };
})();
window.CreatorFx = CreatorFx;
