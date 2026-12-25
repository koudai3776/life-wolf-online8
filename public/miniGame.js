/* ============================================================
 *  🎮 ミニゲーム（合言葉「ミニゲーム」で開く隠し要素）
 *   ・🐺 人狼をさがせ！ … 窓から顔を出す人狼だけをタップ（30秒）
 *   ・🏃 人狼から逃げろ！ … 迫ってくる人狼をジャンプでよける（走った距離）
 *   ・🔮 役職がったい！ … 同じ役職どうしがくっつくと次の役職に（落ち物パズル）
 *  自己ベストは localStorage 'lwMini' に保存（マイページの戦績に表示）
 *  使い方： MiniGame.open()
 * ============================================================ */
(function () {
  'use strict';
  const K = 'lwMini';
  const load = () => { try { return JSON.parse(localStorage.getItem(K)) || {}; } catch (e) { return {}; } };
  const rec = g => { const d = load()[g] || {}; return { best: d.best || 0, plays: d.plays || 0 }; };
  function saveScore(g, score) {
    const d = load(); const r = d[g] || { best: 0, plays: 0 };
    r.plays = (r.plays || 0) + 1; const isNew = score > (r.best || 0); if (isNew) r.best = score;
    d[g] = r; try { localStorage.setItem(K, JSON.stringify(d)); } catch (e) { /* 無視 */ }
    try { if (window.MyPage) { MyPage.unlock('mini_play'); MyPage.collect('mini', g); } } catch (e) { /* 無視 */ }   // 🎮 実績
    return isNew;
  }
  const sfx = n => { try { window.LwAudio && LwAudio.sfx(n); } catch (e) { /* 無視 */ } };

  const CSS = `
#mg-ov{position:fixed;inset:0;z-index:9600;background:radial-gradient(ellipse at 50% 0%,#1b1f4a,#07081a 70%);color:#eef;display:flex;align-items:center;justify-content:center;font-family:inherit;opacity:0;transition:opacity .25s}
#mg-ov.on{opacity:1}
#mg-ov .mg-x{position:absolute;top:14px;right:16px;width:40px;height:40px;border-radius:50%;border:1px solid #3a3f7a;background:#14173a;color:#cfd3ff;font-size:18px;cursor:pointer;z-index:3}
#mg-ov .mg-menu{text-align:center;padding:20px;max-width:860px;width:100%}
#mg-ov h2{font-size:30px;margin:0 0 6px;letter-spacing:.06em}
#mg-ov .mg-sub{color:#9aa3d8;font-size:13px;margin-bottom:22px}
#mg-ov .mg-cards{display:flex;gap:16px;justify-content:center;flex-wrap:nowrap}
#mg-ov .mg-card{flex:1 1 0;min-width:0;max-width:260px;display:flex;flex-direction:column;align-items:center;padding:22px 18px;border-radius:18px;background:linear-gradient(180deg,#1a1e48,#11132e);border:1px solid #343a7c;cursor:pointer;transition:transform .15s,box-shadow .15s;color:inherit;font:inherit}
#mg-ov .mg-card:hover{transform:translateY(-3px);box-shadow:0 10px 30px rgba(120,130,255,.25)}
#mg-ov .mg-card .ic{font-size:52px;line-height:1.1}
#mg-ov .mg-card b{display:block;font-size:20px;margin:8px 0 6px}
#mg-ov .mg-card p{font-size:12.5px;color:#aab1e6;margin:0 0 12px;line-height:1.6}
#mg-ov .mg-card .best{font-size:13px;color:#ffd56a;margin-top:auto}
@media (max-width:640px){#mg-ov .mg-cards{gap:8px}#mg-ov .mg-card{padding:14px 6px;border-radius:14px}#mg-ov .mg-card .ic{font-size:30px}#mg-ov .mg-card b{font-size:14px;margin:6px 0 4px}#mg-ov .mg-card p{font-size:10.5px;line-height:1.5}#mg-ov .mg-card p br{display:none}#mg-ov .mg-card .best{font-size:11px}#mg-ov h2{font-size:24px}}
@media (max-width:420px){#mg-ov .mg-card b{font-size:12.5px;white-space:nowrap;letter-spacing:-.03em}}
#mg-ov .mg-hint{margin-top:18px;font-size:12px;color:#7d85bf}
#mg-ov .mg-stage{position:relative;width:min(92vw,820px);display:flex;flex-direction:column;align-items:center}
#mg-ov .mg-hud{width:100%;display:flex;justify-content:space-between;align-items:center;font-weight:800;font-size:18px;margin-bottom:10px;gap:12px}
#mg-ov .mg-hud .tb{flex:1;height:10px;border-radius:6px;background:#22264f;overflow:hidden}
#mg-ov .mg-hud .tb i{display:block;height:100%;background:linear-gradient(90deg,#ff6a6a,#ffd56a);width:100%}
#mg-ov .mg-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;width:min(92vw,560px)}
#mg-ov .mg-win{position:relative;aspect-ratio:1/0.9;border-radius:14px 14px 8px 8px;background:linear-gradient(180deg,#3a2a1e,#2a1d14);border:4px solid #5a3e28;overflow:hidden;cursor:pointer;box-shadow:inset 0 0 22px rgba(0,0,0,.7)}
#mg-ov .mg-win::before{content:'';position:absolute;inset:0;background:radial-gradient(ellipse at 50% 70%,rgba(255,200,110,.28),transparent 70%)}
#mg-ov .mg-win::after{content:'';position:absolute;left:50%;top:0;bottom:0;width:4px;margin-left:-2px;background:#5a3e28;opacity:.55}
#mg-ov .mg-face{position:absolute;left:0;right:0;bottom:-100%;text-align:center;font-size:clamp(40px,9vw,70px);transition:bottom .12s ease-out;user-select:none;z-index:1}
#mg-ov .mg-face.up{bottom:8%}
#mg-ov .mg-face.hit{transform:scale(.7) rotate(-15deg);opacity:.4;transition:all .15s}
#mg-ov .mg-pop{position:absolute;left:50%;top:30%;transform:translateX(-50%);font-weight:900;font-size:22px;pointer-events:none;z-index:2;animation:mgPop .6s ease-out forwards;text-shadow:0 2px 6px #000}
@keyframes mgPop{to{top:0%;opacity:0}}
#mg-ov canvas{width:100%;border-radius:14px;border:1px solid #2c3170;touch-action:none;cursor:pointer;background:#0a0c22}
#mg-ov .mg-res{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;background:rgba(5,6,20,.82);border-radius:14px;z-index:5;text-align:center;padding:20px}
#mg-ov .mg-res .sc{font-size:54px;font-weight:900;margin:6px 0}
#mg-ov .mg-res .nr{color:#ffd56a;font-weight:900;font-size:18px;animation:mgBlink .8s infinite alternate}
@keyframes mgBlink{from{opacity:.5}to{opacity:1}}
#mg-ov .mg-btns{display:flex;gap:10px;margin-top:16px}
#mg-ov .mg-btn{padding:11px 22px;border-radius:999px;border:1px solid #4a51a0;background:#1c2052;color:#eef;font:inherit;font-weight:800;cursor:pointer}
#mg-ov .mg-btn.pri{background:linear-gradient(90deg,#5b6cff,#a35bff);border-color:transparent}
#mg-ov .mg-cd{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:90px;font-weight:900;z-index:4;pointer-events:none;text-shadow:0 4px 20px #000}
#mg-ov .mg-help{margin-top:10px;font-size:12.5px;color:#9aa3d8;text-align:center}
`;
  let ov = null, stop = null;
  function ensureCss() { if (!document.getElementById('mg-css')) { const s = document.createElement('style'); s.id = 'mg-css'; s.textContent = CSS; document.head.appendChild(s); } }
  function onKey(e) {
    if (e.key !== 'Escape') return;
    e.preventDefault(); e.stopPropagation();
    if (stop) { stop(); stop = null; menu(); } else close();
  }
  function open() {
    ensureCss();
    if (!ov) {
      ov = document.createElement('div'); ov.id = 'mg-ov';
      document.body.appendChild(ov); requestAnimationFrame(() => ov && ov.classList.add('on'));
      document.addEventListener('keydown', onKey, true);
    }
    menu();
  }
  function close() {
    if (stop) { stop(); stop = null; }
    if (!ov) return; const o = ov; ov = null;
    document.removeEventListener('keydown', onKey, true);
    o.classList.remove('on'); setTimeout(() => o.remove(), 260);
  }
  function shell(html) { ov.innerHTML = '<button class="mg-x" aria-label="閉じる">✕</button>' + html; ov.querySelector('.mg-x').onclick = () => { if (stop) { stop(); stop = null; menu(); } else close(); }; }
  function menu() {
    if (!ov) return;
    const a = rec('whack'), b = rec('run'), m = rec('merge');
    shell(`<div class="mg-menu"><h2>🎮 ミニゲーム</h2><div class="mg-sub">合言葉を見つけたあなたへ。ちょっとひと休み</div>
      <div class="mg-cards">
        <button class="mg-card" data-g="whack"><div class="ic">🐺🏠</div><b>人狼をさがせ！</b><p>窓から出る人狼だけをタップ！<br>村人は減点。制限時間は30秒</p><div class="best">🏆 自己ベスト ${a.best}点</div></button>
        <button class="mg-card" data-g="run"><div class="ic">🏃🌕</div><b>人狼から逃げろ！</b><p>迫る人狼をジャンプでよけろ！<br>長押しで高く。どんどん速くなる</p><div class="best">🏆 自己ベスト ${b.best}m</div></button>
        <button class="mg-card" data-g="merge"><div class="ic">🔮🐺</div><b>役職がったい！</b><p>同じ役職がくっつくと進化！<br>人狼を目指せ。あふれたら終わり</p><div class="best">🏆 自己ベスト ${m.best}点</div></button>
      </div><div class="mg-hint">Esc または ✕ で閉じる</div></div>`);
    ov.querySelectorAll('.mg-card').forEach(c => c.onclick = () => { sfx('click'); ({ whack, run, merge })[c.dataset.g](); });
  }
  function countdown(stage, done) {
    const el = document.createElement('div'); el.className = 'mg-cd'; stage.appendChild(el);
    let n = 3; let tid = 0;
    const tick = () => {
      if (!el.isConnected) return;
      if (n === 0) { el.textContent = 'スタート！'; el.style.fontSize = '60px'; sfx('myTurn'); tid = setTimeout(() => { el.remove(); done(); }, 500); return; }
      el.textContent = n; sfx('tick'); n--; tid = setTimeout(tick, 650);
    };
    tick();
    return () => { clearTimeout(tid); el.remove(); };
  }
  function result(stage, g, score, unit, again) {
    const isNew = saveScore(g, score), best = rec(g).best;
    sfx(isNew && score > 0 ? 'gain' : 'neutral');
    const el = document.createElement('div'); el.className = 'mg-res';
    el.innerHTML = `<div style="font-size:16px;color:#aab1e6">${({ whack: '🐺 人狼をさがせ！', run: '🏃 人狼から逃げろ！', merge: '🔮 役職がったい！' })[g]}</div>
      <div class="sc">${score}<span style="font-size:24px">${unit}</span></div>
      ${isNew && score > 0 ? '<div class="nr">🎉 自己ベスト更新！</div>' : `<div style="color:#ffd56a">🏆 自己ベスト ${best}${unit}</div>`}
      <div class="mg-btns"><button class="mg-btn pri" data-a="again">もう一度</button><button class="mg-btn" data-a="menu">メニューへ</button></div>`;
    stage.appendChild(el);
    el.querySelector('[data-a=again]').onclick = () => { sfx('click'); again(); };
    el.querySelector('[data-a=menu]').onclick = () => { sfx('click'); stop = null; menu(); };
  }

  /* ───────── 🐺 人狼をさがせ！ ───────── */
  const VILLAGERS = ['🧑‍🌾', '👵', '👦', '👩', '👴', '👧', '🧔'];
  function whack() {
    const DUR = 30000;
    shell(`<div class="mg-stage"><div class="mg-hud"><span>🐺 <b id="mg-sc">0</b>点</span><div class="tb"><i id="mg-tb"></i></div><span id="mg-combo" style="min-width:90px;text-align:right;color:#ffd56a"></span></div>
      <div class="mg-grid">${Array.from({ length: 9 }, (_, i) => `<div class="mg-win" data-i="${i}"><div class="mg-face"></div></div>`).join('')}</div>
      <div class="mg-help">🐺 +10点（連続でボーナス）　村人 −5点</div></div>`);
    const stage = ov.querySelector('.mg-stage'), wins = [...ov.querySelectorAll('.mg-win')];
    const scEl = ov.querySelector('#mg-sc'), tb = ov.querySelector('#mg-tb'), cbEl = ov.querySelector('#mg-combo');
    const slots = wins.map(w => ({ el: w, face: w.querySelector('.mg-face'), kind: null, until: 0, hit: false }));
    let score = 0, combo = 0, t0 = 0, raf = 0, nextSpawn = 0, running = false, paused = 0, cdStop = null;
    const pop = (w, txt, col) => { const p = document.createElement('div'); p.className = 'mg-pop'; p.style.color = col; p.textContent = txt; w.appendChild(p); setTimeout(() => p.remove(), 650); };
    const hide = s => { s.kind = null; s.face.classList.remove('up', 'hit'); };
    function spawn(now, prog) {
      const free = slots.filter(s => !s.kind); if (!free.length) return;
      const s = free[Math.floor(Math.random() * free.length)];
      const wolf = Math.random() < 0.55;
      s.kind = wolf ? 'wolf' : 'vil'; s.hit = false;
      s.face.textContent = wolf ? '🐺' : VILLAGERS[Math.floor(Math.random() * VILLAGERS.length)];
      s.face.classList.remove('hit'); s.face.classList.add('up');
      s.until = now + (1100 - prog * 550) * (0.8 + Math.random() * 0.4);
    }
    function frame(now) {
      if (!running) return;
      const el = now - t0, prog = Math.min(1, el / DUR);
      tb.style.width = ((1 - prog) * 100) + '%';
      slots.forEach(s => { if (s.kind && now > s.until) { if (s.kind === 'wolf' && !s.hit) { combo = 0; cbEl.textContent = ''; } hide(s); } });
      if (now >= nextSpawn) { spawn(now, prog); if (prog > 0.5 && Math.random() < 0.35) spawn(now, prog); nextSpawn = now + (750 - prog * 420) * (0.7 + Math.random() * 0.6); }
      if (el >= DUR) { running = false; slots.forEach(hide); stop = null; result(stage, 'whack', score, '点', whack); return; }
      raf = requestAnimationFrame(frame);
    }
    function onHit(e) {
      if (!running) return;
      const w = e.target.closest('.mg-win'); if (!w) return;
      const s = slots[+w.dataset.i]; if (!s.kind || s.hit) return;
      s.hit = true; s.face.classList.add('hit'); s.until = performance.now() + 180;
      if (s.kind === 'wolf') { combo++; const add = 10 + Math.min(combo - 1, 5) * 2; score += add; pop(w, '+' + add, '#ffd56a'); sfx(combo >= 3 ? 'coin' : 'pop'); cbEl.textContent = combo >= 2 ? `${combo}コンボ！` : ''; }
      else { combo = 0; cbEl.textContent = ''; score = Math.max(0, score - 5); pop(w, '−5', '#ff7a7a'); sfx('deny'); }
      scEl.textContent = score;
    }
    stage.querySelector('.mg-grid').addEventListener('pointerdown', onHit);
    function onVis() {
      if (!running) return;
      if (document.hidden) { paused = performance.now(); cancelAnimationFrame(raf); }
      else if (paused) { const d = performance.now() - paused; paused = 0; t0 += d; nextSpawn += d; slots.forEach(s => { if (s.kind) s.until += d; }); raf = requestAnimationFrame(frame); }
    }
    document.addEventListener('visibilitychange', onVis);
    stop = () => { running = false; cancelAnimationFrame(raf); if (cdStop) cdStop(); document.removeEventListener('visibilitychange', onVis); };
    const baseStop = stop;
    cdStop = countdown(stage, () => { cdStop = null; running = true; t0 = performance.now(); nextSpawn = t0 + 200; raf = requestAnimationFrame(frame); });
    stop = () => { baseStop(); };
  }

  /* ───────── 🏃 人狼から逃げろ！ ───────── */
  function run() {
    shell(`<div class="mg-stage"><div class="mg-hud"><span>🏃 <b id="mg-sc">0</b>m</span><span style="color:#ffd56a">🏆 ${rec('run').best}m</span></div>
      <canvas width="820" height="360"></canvas>
      <div class="mg-help">スペース・↑・クリック・タップでジャンプ（長押しで高く）　🦇 はジャンプ中だけ当たる</div></div>`);
    const stage = ov.querySelector('.mg-stage'), cv = stage.querySelector('canvas'), scEl = ov.querySelector('#mg-sc');
    const W = 820, H = 360, GROUND = 300;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = W * dpr; cv.height = H * dpr; const c = cv.getContext('2d'); c.scale(dpr, dpr);
    const stars = Array.from({ length: 70 }, () => ({ x: Math.random() * W, y: Math.random() * 200, r: Math.random() * 1.4 + 0.3, tw: Math.random() * 6 }));
    const hills = Array.from({ length: 8 }, (_, i) => ({ x: i * 140, h: 40 + Math.random() * 50 }));
    const houses = Array.from({ length: 5 }, (_, i) => ({ x: i * 200 + Math.random() * 80, w: 46 + Math.random() * 20, h: 36 + Math.random() * 20, lit: Math.random() < 0.6 }));
    const P = { x: 120, y: GROUND, vy: 0, on: true, hold: false, holdT: 0 };
    let obs = [], speed = 6, dist = 0, nextObs = 60, running = false, over = false, raf = 0, last = 0, t = 0, cdStop = null, shake = 0;
    const GRAV = 0.9, JUMP = -12.5, HOLD_MAX = 14;
    function press() { if (!running) return; if (P.on) { P.vy = JUMP; P.on = false; P.hold = true; P.holdT = 0; sfx('step'); } }
    function release() { P.hold = false; }
    const kd = e => { if (e.repeat) return; if (e.code === 'Space' || e.key === 'ArrowUp' || e.key === 'w') { e.preventDefault(); press(); } };
    const ku = e => { if (e.code === 'Space' || e.key === 'ArrowUp' || e.key === 'w') release(); };
    const pd = e => { e.preventDefault(); press(); };
    cv.addEventListener('pointerdown', pd); window.addEventListener('pointerup', release); window.addEventListener('pointercancel', release);
    document.addEventListener('keydown', kd); document.addEventListener('keyup', ku);
    /* 難しさ：距離でだんだん上がる（障害物の種類が増え、間隔もつまる）
       〜150m 子オオカミ1匹 ／ 150m〜 大きい人狼・2匹 ／ 300m〜 🦇 ／ 500m〜 3匹の群れ
       700m〜 突進する人狼（速い）／ 900m〜 跳ねる人狼 ／ 1200m〜 人狼＋🦇の組み合わせ ／ 1600m〜 4匹の群れ */
    const STAGES = [[150, '⚠ 人狼が増えてきた！'], [300, '🦇 コウモリ出現！高くとびすぎ注意'], [500, '⚠ 群れが来る！長押しで高くとべ'],
      [700, '💨 突進する人狼に注意！'], [900, '🐾 跳ねる人狼が出た！'], [1200, '🌕 満月の夜…組み合わせに注意'], [1600, '🔥 4匹の群れ！'], [2000, '💀 ここからが本番']];
    let stageIx = 0, msg = '', msgT = 0;
    const wolfAt = (x, sz, extra) => obs.push(Object.assign({ k: 'wolf', x, y: GROUND, s: sz, v: 1, hop: 0, ph: 0 }, extra || {}));
    function addObs() {
      const d = dist, lv = Math.min(1, d / 2500), X = W + 30;
      const pick = [];   // [重み, 作る関数]
      pick.push([d < 150 ? 6 : 2.5, () => wolfAt(X, 42)]);
      if (d >= 150) pick.push([2.5, () => wolfAt(X, 56)], [2, () => { wolfAt(X, 42); wolfAt(X + 44, 42); }]);
      if (d >= 300) pick.push([1.6, () => obs.push({ k: 'bat', x: X, y: GROUND - 118 - Math.random() * 22, s: 34, v: 1.15, ph: Math.random() * 6 })]);
      if (d >= 500) pick.push([1.4 + lv, () => { wolfAt(X, 46); wolfAt(X + 42, 42); wolfAt(X + 84, 46); }]);
      if (d >= 700) pick.push([1.3 + lv, () => wolfAt(X + 60, 50, { v: 1.45, dash: true })]);
      if (d >= 900) pick.push([1.3 + lv, () => wolfAt(X, 46, { hop: 62, ph: Math.random() * 6 })]);
      if (d >= 1200) pick.push([1.2 + lv, () => { wolfAt(X, 48); obs.push({ k: 'bat', x: X + 150 + speed * 6, y: GROUND - 122, s: 34, v: 1, ph: 0 }); }]);
      if (d >= 1600) pick.push([0.9 + lv, () => { for (let n = 0; n < 4; n++) wolfAt(X + n * 40, n % 2 ? 42 : 46); }]);
      let r = Math.random() * pick.reduce((a, q) => a + q[0], 0);
      for (const [w, f] of pick) { r -= w; if (r <= 0) { f(); break; } }
      // 次までの間隔（フレーム）：だんだんつまる。ただし必ず着地できる長さは残す
      const gap = (68 - lv * 30) * (0.7 + Math.random() * 0.65);
      nextObs = Math.max(30 + (obs.length && obs[obs.length - 1].k === 'wolf' && obs.length > 2 ? 8 : 0), gap);
    }
    const wolfY = o => o.hop ? o.y - Math.abs(Math.sin(t * 0.09 + o.ph)) * o.hop : o.y;
    function emoji(ch, x, y, size, flip) {
      c.save(); c.translate(x, y); if (flip) c.scale(-1, 1);
      c.font = `${size}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`; c.textAlign = 'center'; c.textBaseline = 'bottom';
      c.fillText(ch, 0, 0); c.restore();
    }
    function draw() {
      c.save(); if (shake > 0) c.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0b0d2e'); g.addColorStop(1, '#2a1f4a'); c.fillStyle = g; c.fillRect(-10, -10, W + 20, H + 20);
      stars.forEach(s => { c.globalAlpha = 0.5 + 0.5 * Math.sin(t * 0.05 + s.tw); c.fillStyle = '#fff'; c.beginPath(); c.arc(s.x, s.y, s.r, 0, 7); c.fill(); }); c.globalAlpha = 1;
      const mg = c.createRadialGradient(680, 70, 10, 680, 70, 90); mg.addColorStop(0, 'rgba(255,240,190,.5)'); mg.addColorStop(1, 'rgba(255,240,190,0)'); c.fillStyle = mg; c.fillRect(560, -30, 240, 220);
      c.fillStyle = '#fff3c4'; c.beginPath(); c.arc(680, 70, 34, 0, 7); c.fill();
      c.fillStyle = '#1a1838'; hills.forEach(h => { c.beginPath(); c.ellipse(h.x, GROUND + 10, 110, h.h, 0, Math.PI, 0); c.fill(); });
      houses.forEach(o => { c.fillStyle = '#14122c'; c.fillRect(o.x, GROUND - o.h, o.w, o.h); c.beginPath(); c.moveTo(o.x - 6, GROUND - o.h); c.lineTo(o.x + o.w / 2, GROUND - o.h - 22); c.lineTo(o.x + o.w + 6, GROUND - o.h); c.fill();
        if (o.lit) { c.fillStyle = 'rgba(255,200,110,.85)'; c.fillRect(o.x + o.w / 2 - 6, GROUND - o.h + 10, 12, 10); } });
      c.fillStyle = '#16142b'; c.fillRect(0, GROUND, W, H - GROUND);
      c.strokeStyle = '#3b3566'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, GROUND + 1); c.lineTo(W, GROUND + 1); c.stroke();
      c.fillStyle = '#2b2650'; for (let i = 0; i < 14; i++) { const x = ((i * 70 - dist * 6) % W + W) % W; c.fillRect(x, GROUND + 18 + (i % 3) * 12, 18, 3); }
      obs.forEach(o => {
        if (o.k === 'wolf') {
          if (o.dash) { c.strokeStyle = 'rgba(255,120,120,.55)'; c.lineWidth = 2; for (let k = 0; k < 3; k++) { const yy = o.y - 12 - k * 11; c.beginPath(); c.moveTo(o.x + 22, yy); c.lineTo(o.x + 48 + k * 8, yy); c.stroke(); } }
          emoji('🐺', o.x, wolfY(o) + 4, o.s, false);
        } else emoji('🦇', o.x, o.y + Math.sin(t * 0.25 + o.ph) * 6, o.s, false);
      });
      if (msgT > 0) { c.globalAlpha = Math.min(1, msgT / 30); c.font = 'bold 22px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(W / 2 - 230, 36, 460, 40); c.fillStyle = '#ffd56a'; c.fillText(msg, W / 2, 57); c.globalAlpha = 1; }
      const bob = P.on ? Math.abs(Math.sin(t * 0.35)) * 3 : 0;
      emoji('🏃', P.x, P.y + 4 - bob, 46, true);
      c.restore();
    }
    function hitTest() {
      const px = P.x, py = P.y - 22, pr = 14;
      for (const o of obs) {
        const oy = o.k === 'wolf' ? wolfY(o) - o.s * 0.4 : o.y - o.s * 0.5 + Math.sin(t * 0.25 + o.ph) * 6;
        const orr = o.s * (o.k === 'wolf' ? 0.33 : 0.3);
        const dx = px - o.x, dy = py - oy;
        if (dx * dx + dy * dy < (pr + orr) * (pr + orr)) return true;
      }
      return false;
    }
    function step() {
      t++;
      speed = 6.5 + Math.min(11, dist / 170);   // 最初は6.5 → 約1900mで最高17.5
      if (stageIx < STAGES.length && dist >= STAGES[stageIx][0]) { msg = STAGES[stageIx][1]; msgT = 130; stageIx++; sfx('extendVote'); }
      if (msgT > 0) msgT--;
      dist += speed / 10;
      if (P.hold && !P.on && P.holdT < HOLD_MAX) { P.vy -= 0.55; P.holdT++; }
      P.vy += GRAV; P.y += P.vy;
      if (P.y >= GROUND) { P.y = GROUND; P.vy = 0; P.on = true; }
      obs.forEach(o => { o.x -= speed * (o.v || 1); }); obs = obs.filter(o => o.x > -60);
      hills.forEach(h => { h.x -= speed * 0.15; if (h.x < -120) h.x += 8 * 140; });
      houses.forEach(o => { o.x -= speed * 0.35; if (o.x < -80) { o.x += 1000; o.lit = Math.random() < 0.6; } });
      if (--nextObs <= 0) addObs();
      if (Math.floor(dist) % 100 === 0 && Math.floor(dist) > 0 && Math.floor(dist - speed / 10) % 100 !== 0) sfx('coin');
      if (shake > 0) shake *= 0.85;
    }
    function frame(now) {
      if (!running) return;
      let dt = now - last; last = now; if (dt > 100) dt = 100;
      acc += dt;
      while (acc >= 1000 / 60) { step(); acc -= 1000 / 60; if (hitTest()) { gameOver(); return; } }
      scEl.textContent = Math.floor(dist);
      draw(); raf = requestAnimationFrame(frame);
    }
    let acc = 0;
    function gameOver() {
      running = false; over = true; shake = 14; sfx('attack');
      let n = 0; const sh = () => { if (!ov || n++ > 14) { cleanupInput(); stop = null; if (ov) result(stage, 'run', Math.floor(dist), 'm', run); return; } step0(); raf = requestAnimationFrame(sh); };
      const step0 = () => { shake *= 0.85; draw(); };
      sh();
    }
    function cleanupInput() { cv.removeEventListener('pointerdown', pd); window.removeEventListener('pointerup', release); window.removeEventListener('pointercancel', release); document.removeEventListener('keydown', kd); document.removeEventListener('keyup', ku); document.removeEventListener('visibilitychange', onVis); }
    function onVis() { if (!running) return; if (document.hidden) cancelAnimationFrame(raf); else { last = performance.now(); raf = requestAnimationFrame(frame); } }
    document.addEventListener('visibilitychange', onVis);
    draw();
    stop = () => { running = false; cancelAnimationFrame(raf); if (cdStop) cdStop(); cleanupInput(); };
    cdStop = countdown(stage, () => { cdStop = null; running = true; last = performance.now(); raf = requestAnimationFrame(frame); });
    void over;
  }

  /* ───────── 🔮 役職がったい！（同じ役職どうしがくっつくと次の役職に） ───────── */
  const CHAIN = [
    ['村人', '🏘️', '#6b7a99'], ['占い師', '🔮', '#7b5cff'], ['霊媒師', '👁️', '#4f8fd6'], ['狩人', '🛡️', '#3aa87a'],
    ['騎士', '⚔️', '#c0a040'], ['猫又', '🐱', '#e08a3c'], ['呪い師', '🧿', '#2f6fd0'], ['妖狐', '🦊', '#e0662e'],
    ['恋人', '💕', '#e0508a'], ['聖女', '👸', '#d9b84a'], ['人狼', '🐺', '#b8303c'],
  ];
  const RAD = [15, 20, 26, 32, 38, 46, 54, 62, 71, 81, 92];
  const PTS = [1, 3, 6, 10, 15, 21, 28, 36, 45, 55, 66];
  function merge() {
    const W = 420, H = 620, L = 20, R = 400, FLOOR = 600, LINE = 118, DROPY = 70;
    shell(`<div class="mg-stage" style="width:min(94vw,700px)"><div class="mg-hud"><span>🔮 <b id="mg-sc">0</b>点</span><span style="color:#ffd56a">🏆 ${rec('merge').best}点</span></div>
      <div style="display:flex;gap:16px;align-items:flex-start;justify-content:center;width:100%">
        <canvas width="${W}" height="${H}" style="width:min(62vw,420px,calc((calc(100vh / var(--z, 1)) - 170px) * ${W / H}));"></canvas>
        <div style="min-width:120px;font-size:12.5px;color:#aab1e6">
          <div style="margin-bottom:4px">つぎ</div><div id="mg-next" style="font-size:40px;height:56px;display:flex;align-items:center"></div>
          <div style="margin:10px 0 4px">しんか</div>
          <div id="mg-chain" style="line-height:1.85"></div>
        </div>
      </div>
      <div class="mg-help">マウス・タップで左右に動かして離すと落ちる（←→ と スペース・エンターでもOK）　人狼どうしがくっつくと…？</div></div>`);
    const stage = ov.querySelector('.mg-stage'), cv = stage.querySelector('canvas'), scEl = ov.querySelector('#mg-sc');
    const nextEl = ov.querySelector('#mg-next');
    ov.querySelector('#mg-chain').innerHTML = CHAIN.map((c, i) => `<div><span style="display:inline-block;width:26px">${c[1]}</span>${c[0]}${i < CHAIN.length - 1 ? '' : ' 👑'}</div>`).join('');
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = W * dpr; cv.height = H * dpr; const c = cv.getContext('2d'); c.scale(dpr, dpr);
    let balls = [], score = 0, cur = rnd(), next = rnd(), aimX = W / 2, canDrop = true, running = true, raf = 0, last = 0, acc = 0, t = 0;
    let overT = 0, fx = [], idSeq = 0, overBall = null;
    function rnd() { return Math.floor(Math.random() * 5); }
    const showNext = () => { nextEl.textContent = CHAIN[next][1]; nextEl.title = CHAIN[next][0]; };
    showNext();
    const clampX = (x, tier) => Math.max(L + RAD[tier], Math.min(R - RAD[tier], x));
    function toLocal(e) { const r = cv.getBoundingClientRect(); return (e.clientX - r.left) * (W / r.width); }
    function drop() {
      if (!running || !canDrop) return;
      // ほんの少しだけ左右にずらす（真上に積んでも塔のように立たないように）
      const x = clampX(aimX + (Math.random() - 0.5) * 1.2, cur);
      balls.push({ id: ++idSeq, x, y: DROPY, vx: 0, vy: 0, tier: cur, born: t, dead: false });
      sfx('step'); canDrop = false; cur = next; next = rnd(); showNext();
      setTimeout(() => { canDrop = true; }, 450);
    }
    let down = false;
    const pm = e => { aimX = toLocal(e); };
    const pd = e => { e.preventDefault(); down = true; aimX = toLocal(e); };
    const pu = () => { if (down) { down = false; drop(); } };
    const kd = e => { if (e.key === 'ArrowLeft') { aimX -= 14; e.preventDefault(); } else if (e.key === 'ArrowRight') { aimX += 14; e.preventDefault(); } else if ((e.code === 'Space' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); drop(); } };
    cv.addEventListener('pointermove', pm); cv.addEventListener('pointerdown', pd); window.addEventListener('pointerup', pu);
    document.addEventListener('keydown', kd);
    function addFx(x, y, txt, col, big) { fx.push({ x, y, txt, col, life: big ? 70 : 40, big }); }
    function physics() {
      t++;
      const G = 0.32;
      for (const b of balls) { b.vy += G; b.vx *= 0.995; b.vy *= 0.995; b.x += b.vx; b.y += b.vy; }
      for (let it = 0; it < 4; it++) {
        for (let i = 0; i < balls.length; i++) {
          const a = balls[i]; if (a.dead) continue;
          for (let j = i + 1; j < balls.length; j++) {
            const b = balls[j]; if (b.dead) continue;
            const dx = b.x - a.x, dy = b.y - a.y, rr = RAD[a.tier] + RAD[b.tier], d2 = dx * dx + dy * dy;
            if (d2 >= rr * rr || d2 === 0) continue;
            if (a.tier === b.tier) { doMerge(a, b); break; }
            const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, ov2 = rr - d;
            const ma = RAD[a.tier] ** 2, mb = RAD[b.tier] ** 2, s = ma + mb;
            a.x -= nx * ov2 * (mb / s); a.y -= ny * ov2 * (mb / s); b.x += nx * ov2 * (ma / s); b.y += ny * ov2 * (ma / s);
            const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
            if (rv < 0) { const imp = -(1.15) * rv / (1 / ma + 1 / mb); a.vx -= imp / ma * nx; a.vy -= imp / ma * ny; b.vx += imp / mb * nx; b.vy += imp / mb * ny; }
            // 横すべりを少し抑える
            const tx = -ny, ty = nx, tv = (b.vx - a.vx) * tx + (b.vy - a.vy) * ty, f = tv * 0.04;
            a.vx += f * tx * (mb / s); a.vy += f * ty * (mb / s); b.vx -= f * tx * (ma / s); b.vy -= f * ty * (ma / s);
          }
        }
        for (const b of balls) {
          if (b.dead) continue; const r = RAD[b.tier];
          if (b.x < L + r) { b.x = L + r; if (b.vx < 0) b.vx *= -0.2; }
          if (b.x > R - r) { b.x = R - r; if (b.vx > 0) b.vx *= -0.2; }
          if (b.y > FLOOR - r) { b.y = FLOOR - r; if (b.vy > 0) b.vy *= -0.15; b.vx *= 0.96; }
        }
        balls = balls.filter(b => !b.dead);
      }
      // ゲームオーバー判定：赤い線を越えた時点で終わり
      //（落としたばかりの役職は線の上から落ちてくるので、0.6秒だけ見のがす）
      const over = balls.find(b => t - b.born > 36 && b.y - RAD[b.tier] < LINE);
      // 線に近づいたら警告（点滅）
      overT = balls.some(b => t - b.born > 36 && b.y - RAD[b.tier] < LINE + 24) ? overT + 1 : 0;
      fx.forEach(f => { f.life--; f.y -= 0.6; }); fx = fx.filter(f => f.life > 0);
      if (over) { overBall = over; gameOver(); }
    }
    function doMerge(a, b) {
      a.dead = b.dead = true;
      const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2, tier = a.tier;
      if (tier === CHAIN.length - 1) {
        score += 200; addFx(x, y, '🌕 人狼どうしが遠吠え！ +200', '#ffd56a', true); sfx('howl'); shakeT = 20;
      } else {
        const nt = tier + 1; score += PTS[nt];
        balls.push({ id: ++idSeq, x, y, vx: 0, vy: -1, tier: nt, born: t, dead: false, pop: 10 });
        addFx(x, y - RAD[nt], `${CHAIN[nt][0]}！ +${PTS[nt]}`, '#fff', nt >= 8);
        sfx(nt >= 9 ? 'extend' : nt >= 6 ? 'gain' : nt >= 3 ? 'coin' : 'pop');
      }
      scEl.textContent = score;
    }
    let shakeT = 0;
    function drawBall(x, y, tier, alpha, pop) {
      const r = RAD[tier] * (pop ? 1 + pop * 0.02 : 1), [name, ic, col] = CHAIN[tier];
      c.globalAlpha = alpha;
      const g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
      g.addColorStop(0, '#ffffff55'); g.addColorStop(0.25, col); g.addColorStop(1, shade(col));
      c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
      c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,.35)'; c.stroke();
      c.font = `${Math.round(r * (tier >= 4 ? 0.95 : 1.1))}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(ic, x, y - (tier >= 4 ? r * 0.12 : 0));
      if (tier >= 4) { c.font = `bold ${Math.round(r * 0.28)}px sans-serif`; c.fillStyle = '#fff'; c.strokeStyle = 'rgba(0,0,0,.55)'; c.lineWidth = 3; c.strokeText(name, x, y + r * 0.55); c.fillText(name, x, y + r * 0.55); }
      c.globalAlpha = 1;
    }
    function shade(hex) { const n = parseInt(hex.slice(1), 16); const f = v => Math.max(0, Math.round(v * 0.55)); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; }
    function draw() {
      c.save(); if (shakeT > 0) { c.translate((Math.random() - 0.5) * shakeT * 0.6, (Math.random() - 0.5) * shakeT * 0.6); shakeT--; }
      c.fillStyle = '#0c0e28'; c.fillRect(-10, -10, W + 20, H + 20);
      // 箱
      const bg = c.createLinearGradient(0, LINE, 0, FLOOR); bg.addColorStop(0, '#1a1d44'); bg.addColorStop(1, '#262050');
      c.fillStyle = bg; c.fillRect(L, 40, R - L, FLOOR - 40);
      c.strokeStyle = '#5a3e28'; c.lineWidth = 8; c.beginPath(); c.moveTo(L - 4, 40); c.lineTo(L - 4, FLOOR + 4); c.lineTo(R + 4, FLOOR + 4); c.lineTo(R + 4, 40); c.stroke();
      // 危険ライン
      const blink = overT > 0 ? (Math.sin(t * 0.4) > 0 ? 1 : 0.35) : 0.35;
      c.strokeStyle = `rgba(255,90,90,${blink})`; c.lineWidth = 2; c.setLineDash([8, 6]); c.beginPath(); c.moveTo(L, LINE); c.lineTo(R, LINE); c.stroke(); c.setLineDash([]);
      if (overT > 0 && running) { c.fillStyle = 'rgba(255,90,90,.9)'; c.font = 'bold 15px sans-serif'; c.textAlign = 'center'; c.fillText('あふれそう！', W / 2, LINE - 10); }
      if (overBall) { c.strokeStyle = '#ff4a4a'; c.lineWidth = 5; c.beginPath(); c.arc(overBall.x, overBall.y, RAD[overBall.tier] + 4, 0, 7); c.stroke();
        c.fillStyle = '#ff6a6a'; c.font = 'bold 20px sans-serif'; c.textAlign = 'center'; c.lineWidth = 4; c.strokeStyle = 'rgba(0,0,0,.7)'; c.strokeText('あふれた！', W / 2, LINE - 12); c.fillText('あふれた！', W / 2, LINE - 12); }
      // 落とす位置
      if (running) {
        const x = clampX(aimX, cur);
        c.strokeStyle = 'rgba(255,255,255,.18)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, DROPY); c.lineTo(x, FLOOR); c.stroke();
        drawBall(x, DROPY, cur, canDrop ? 1 : 0.35);
      }
      balls.forEach(b => { drawBall(b.x, b.y, b.tier, 1, b.pop); if (b.pop) b.pop--; });
      fx.forEach(f => { c.globalAlpha = Math.min(1, f.life / 20); c.font = `bold ${f.big ? 22 : 15}px sans-serif`; c.textAlign = 'center'; c.lineWidth = 4; c.strokeStyle = 'rgba(0,0,0,.6)'; c.strokeText(f.txt, f.x, f.y); c.fillStyle = f.col; c.fillText(f.txt, f.x, f.y); c.globalAlpha = 1; });
      c.restore();
    }
    function frame(now) {
      if (!running) return;
      let dt = now - last; last = now; if (dt > 100) dt = 100; acc += dt;
      while (acc >= 1000 / 60 && running) { physics(); acc -= 1000 / 60; }
      draw(); raf = requestAnimationFrame(frame);
    }
    function cleanup() { cv.removeEventListener('pointermove', pm); cv.removeEventListener('pointerdown', pd); window.removeEventListener('pointerup', pu); document.removeEventListener('keydown', kd); document.removeEventListener('visibilitychange', onVis); }
    function gameOver() {
      running = false; cancelAnimationFrame(raf); draw(); cleanup(); sfx('loss'); stop = null;
      setTimeout(() => { if (ov && stage.isConnected) result(stage, 'merge', score, '点', merge); }, 1100);
    }
    function onVis() { if (!running) return; if (document.hidden) cancelAnimationFrame(raf); else { last = performance.now(); raf = requestAnimationFrame(frame); } }
    document.addEventListener('visibilitychange', onVis);
    stop = () => { running = false; cancelAnimationFrame(raf); cleanup(); };
    last = performance.now(); raf = requestAnimationFrame(frame);
  }

  window.MiniGame = { open, close, get isOpen() { return !!ov; }, records: () => ({ whack: rec('whack'), run: rec('run'), merge: rec('merge') }) };
})();
