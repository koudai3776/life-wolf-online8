/* ============================================================
 *  🎰 人狼パチンコ（合言葉「パチンコ」で開く隠し要素）
 *   ・ハンドルの強さで玉を打つ（弱い＝左、強い＝上を越えて右）
 *   ・命釘の間を抜けて START に入ると抽選 → 保留（最大4・色で期待度）
 *   ・予告（遠吠え・ガラス割れ・鼓動）→ リーチ（ノーマル・妖狐・聖女・人狼・全回転）
 *   ・大当たり：右下のアタッカーが開く（右打ち）。🐺 でそろうと確変「ブラッドムーンモード」
 *  お金は使わない（ゲームの中の玉だけ）。記録は残さない。
 *  使い方： Pachinko.open()
 * ============================================================ */
(function () {
  'use strict';

  /* ───────── 盤面と玉の物理（画面に関係しない部分。テストからも使う） ───────── */
  const BW = 560, BH = 640, CX = 280, CY = 290, ARC = 266;   // 盤面の大きさと、上の丸い枠
  const BR = 6, PR = 2.6;                                     // 玉と釘の半径
  const LANE_X = 44;                                          // 打ち出しレーンの内側の壁
  const LCD = { x: 92, y: 118, w: 376, h: 226 };              // 液晶
  const START = { x: CX, y: 404, w: 16 };                     // START 入賞口（電チュー開放中は広がる）
  const POCKETS = [{ x: 196, y: 508, w: 15 }, { x: 410, y: 486, w: 15 }];   // 普通の入賞口（+2）
  const ATT = { x: 352, y: 588, w: 160 };                     // アタッカー（右下・大当たり中だけ開く）
  const G = 0.22;
  const FIRE_EVERY = 20;   // 何コマごとに1発打つか（60コマ＝1秒 → 1秒に3発）

  const RAMP_X0 = 50;
  const rampY = x => 352 + (x - RAMP_X0) * 0.16;
  function makePins() {
    const pins = [];
    const add = (x, y) => pins.push({ x, y });
    for (let r = 0; r < 26; r++) {
      const y = 46 + r * 22;
      for (let c = 0; c < 26; c++) {
        const x = 58 + c * 22 + (r % 2 ? 11 : 0);
        if (x > BW - 26 || x < 66) continue;   // 左の壁ぞいは玉の通り道
        if (y < CY && Math.hypot(x - CX, y - CY) > ARC - 22) continue;     // 枠の外
        if (x > LCD.x - 16 && x < LCD.x + LCD.w + 16 && y > LCD.y - 16 && y < LCD.y + LCD.h + 14) continue;   // 液晶
        if (Math.abs(x - CX) < 40 && y > LCD.y + LCD.h && y < START.y + 16) continue;   // START の上
        if (POCKETS.some(p => Math.abs(x - p.x) < 26 && Math.abs(y - p.y) < 22)) continue;
        if (x > ATT.x - 16 && x < ATT.x + ATT.w + 16 && y > ATT.y - 34) continue;   // アタッカーのまわり
        if (x > 494 && y > 420) continue;   // 右打ちの道
        if (y > 600) continue;
        if (x < CX - 36 && Math.abs(y - rampY(x)) < 16) continue;   // 道釘（ころがる道）のまわりは空ける
        // ところどころ抜いて「道」を作る（決まった形にして、毎回同じ盤面）
        if (((r * 7 + c * 3) % 11) === 0) continue;
        add(x, y);
      }
    }
    // 命釘（START のすぐ上の2本）
    add(CX - 13, START.y - 20); add(CX + 13, START.y - 20); add(CX - 26, START.y - 34); add(CX + 30, START.y - 30); add(CX + 40, START.y - 40);
    // 入賞口のまわり
    POCKETS.forEach(p => { add(p.x - 14, p.y - 12); add(p.x + 14, p.y - 12); });
    // 右打ちの道：右の壁ぞいに落ちてきた玉をアタッカーへ寄せる
    return pins;
  }
  const PINS = makePins();
  // 道（ころがるレール）：左からころがって、START（ヘソ）の手前で落ちる
  const SEGS = [[RAMP_X0 - 6, 176]].map(([a, b]) => [a, rampY(a), b, rampY(b)]);
  // 右打ちの道：右の壁ぞいに落ちてきた玉をアタッカーへ寄せるレール
  SEGS.push([541, 430, 508, 582], [338, 528, 350, 584]);
  // 釘を行ごとにまとめて、当たり判定を速くする
  const PIN_ROWS = {}; PINS.forEach(p => { const k = Math.floor(p.y / 20); (PIN_ROWS[k] = PIN_ROWS[k] || []).push(p); });

  /** 玉を1つ打つ（強さ 0〜1） */
  function launch(world, power) {
    world.balls.push({ x: 30 + Math.random() * 2, y: 612, vx: 0, vy: -(11.2 + power * 11.5) * (0.985 + Math.random() * 0.03), lane: true, slow: 0, age: 0, id: ++world.seq });
  }
  /** 1コマ進める。入ったもの（start/pocket/att/out）を返す */
  function stepWorld(world, events) {
    const startW = world.chu ? 40 : START.w;
    for (const b of world.balls) {
      b.vy += G; b.vx *= 0.999;
      b.x += b.vx; b.y += b.vy;
      // 打ち出しレーン
      if (b.lane) {
        b.x = Math.max(20 + BR, Math.min(LANE_X - BR, b.x));
        if (b.y < CY) b.lane = false;
        else if (b.y > 618 && b.vy > 0) { b.dead = 'out'; events.push(['out', b]); continue; }
        else continue;
      }
      // 上の丸い枠：枠に沿ってすべる
      if (b.y < CY) {
        const dx = b.x - CX, dy = b.y - CY, d = Math.hypot(dx, dy), lim = ARC - BR;
        if (d > lim) {
          const nx = dx / d, ny = dy / d;
          b.x = CX + nx * lim; b.y = CY + ny * lim;
          const vn = b.vx * nx + b.vy * ny; if (vn > 0) { b.vx -= vn * nx * 1.0; b.vy -= vn * ny * 1.0; }
          b.vx *= 0.996; b.vy *= 0.996;
        }
      }
      // 左右の壁（左は打ち出しレーンの壁）
      if (b.x < LANE_X + BR && b.y > CY - 30) { b.x = LANE_X + BR; if (b.vx < 0) b.vx *= -0.4; }
      if (b.x > BW - 20 - BR) { b.x = BW - 20 - BR; if (b.vx > 0) b.vx *= -0.4; }
      // 液晶（四角い障害物）
      const qx = Math.max(LCD.x, Math.min(LCD.x + LCD.w, b.x)), qy = Math.max(LCD.y, Math.min(LCD.y + LCD.h, b.y));
      const lx = b.x - qx, ly = b.y - qy, ld = lx * lx + ly * ly;
      if (ld < BR * BR) {
        const d = Math.sqrt(ld) || 0.01, nx = d > 0.01 ? lx / d : 0, ny = d > 0.01 ? ly / d : -1;
        b.x = qx + nx * BR; b.y = qy + ny * BR;
        const vn = b.vx * nx + b.vy * ny; if (vn < 0) { b.vx -= 1.35 * vn * nx; b.vy -= 1.35 * vn * ny; }
        if (ny < -0.5) b.vx += (b.x < LCD.x + LCD.w / 2 ? -0.05 : 0.05);   // 液晶の上（ステージ）から左右へこぼれる
      }
      // レール
      for (const [x1, y1, x2, y2] of SEGS) {
        const ex = x2 - x1, ey = y2 - y1, L2 = ex * ex + ey * ey;
        const tt = Math.max(0, Math.min(1, ((b.x - x1) * ex + (b.y - y1) * ey) / L2));
        const qx2 = x1 + ex * tt, qy2 = y1 + ey * tt, dx = b.x - qx2, dy = b.y - qy2, d2 = dx * dx + dy * dy, rr = BR + 1.5;
        if (d2 < rr * rr) {
          const d = Math.sqrt(d2) || 0.01, nx = dx / d, ny = dy / d;
          b.x = qx2 + nx * rr; b.y = qy2 + ny * rr;
          const vn = b.vx * nx + b.vy * ny; if (vn < 0) { b.vx -= 1.25 * vn * nx; b.vy -= 1.25 * vn * ny; if (-vn > 1.5) events.push(['pin', b]); }
        }
      }
      // 釘
      const k = Math.floor(b.y / 20);
      for (let rk = k - 1; rk <= k + 1; rk++) {
        const row = PIN_ROWS[rk]; if (!row) continue;
        for (const p of row) {
          const dx = b.x - p.x, dy = b.y - p.y, d2 = dx * dx + dy * dy, rr = BR + PR;
          if (d2 >= rr * rr) continue;
          const d = Math.sqrt(d2) || 0.01, nx = dx / d, ny = dy / d;
          b.x = p.x + nx * rr; b.y = p.y + ny * rr;
          const vn = b.vx * nx + b.vy * ny;
          if (vn < 0) { b.vx -= 1.42 * vn * nx; b.vy -= 1.42 * vn * ny; b.vx += (Math.random() - 0.5) * 0.35; if (-vn > 1.2) events.push(['pin', b]); }
        }
      }
      // 入賞口
      if (b.vy > 0 && Math.abs(b.y - START.y) < 6 && Math.abs(b.x - START.x) < startW / 2) { b.dead = 'start'; events.push(['start', b]); continue; }
      for (const p of POCKETS) if (b.vy > 0 && Math.abs(b.y - p.y) < 6 && Math.abs(b.x - p.x) < p.w / 2) { b.dead = 'pocket'; events.push(['pocket', b]); break; }
      if (b.dead) continue;
      if (world.att && b.vy > 0 && Math.abs(b.y - ATT.y) < 7 && b.x > ATT.x && b.x < ATT.x + ATT.w) { b.dead = 'att'; events.push(['att', b]); continue; }
      if (b.y > BH - 10 || ++b.age > 2400) { b.dead = 'out'; events.push(['out', b]); continue; }
      // 釘の間に引っかかって止まった玉は、少しゆらして落とす
      if (Math.abs(b.vx) + Math.abs(b.vy) < 0.4) { if (++b.slow > 90) { b.vx += (Math.random() - 0.5) * 2.4; b.vy -= 0.8; b.slow = 0; } } else b.slow = 0;
    }
    // 玉どうし（かるく押し合う）
    const bs = world.balls;
    for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) {
      const a = bs[i], c = bs[j]; if (a.dead || c.dead || a.lane || c.lane) continue;
      const dx = c.x - a.x, dy = c.y - a.y, d2 = dx * dx + dy * dy; if (d2 >= 4 * BR * BR || d2 === 0) continue;
      const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, o = (2 * BR - d) / 2;
      a.x -= nx * o; a.y -= ny * o; c.x += nx * o; c.y += ny * o;
      const rv = (c.vx - a.vx) * nx + (c.vy - a.vy) * ny; if (rv < 0) { a.vx += rv * nx * 0.5; a.vy += rv * ny * 0.5; c.vx -= rv * nx * 0.5; c.vy -= rv * ny * 0.5; }
    }
    world.balls = bs.filter(b => !b.dead);
  }

  /* ───────── 抽選（START に入った時に決まる） ───────── */
  const SYM = [['村人', '🏘️'], ['占い師', '🔮'], ['騎士', '⚔️'], ['猫又', '🐱'], ['妖狐', '🦊'], ['聖女', '👸'], ['人狼', '🐺']];
  const WOLF = 6;
  const P_HIT = 1 / 120, P_HIT_KAKU = 1 / 12;
  const pickW = list => { let r = Math.random() * list.reduce((a, q) => a + q[1], 0); for (const [v, w] of list) { r -= w; if (r <= 0) return v; } return list[0][0]; };
  function draw(kaku) {
    const f = window.Pachinko && Pachinko._force;   // テスト用：次の結果を決める
    if (f) { Pachinko._force = null; return Object.assign({ hit: false, sym: 0, reach: null, hold: 'white', yokoku: [] }, f); }
    const hit = Math.random() < (kaku ? P_HIT_KAKU : P_HIT);
    let sym = Math.floor(Math.random() * SYM.length), reach = null;
    if (hit) {
      sym = Math.random() < (kaku ? 0.55 : 0.5) ? WOLF : Math.floor(Math.random() * 6);
      reach = pickW([['wolf', 46], ['saint', 20], ['fox', 16], ['normal', 12], ['all', 6]]);
    } else if (Math.random() < 0.13) {
      reach = pickW([['normal', 62], ['fox', 21], ['saint', 11], ['wolf', 6]]);
    }
    const hold = hit ? pickW([['white', 8], ['blue', 14], ['green', 20], ['red', 30], ['gold', 28]])
      : reach ? pickW([['white', 52], ['blue', 25], ['green', 14], ['red', 8], ['gold', 1]])
        : pickW([['white', 93], ['blue', 5], ['green', 2]]);
    const yk = hit ? { howl: 0.5, glass: 0.4, heart: 0.45 } : reach ? { howl: 0.12, glass: 0.07, heart: 0.12 } : { howl: 0.02, glass: 0.01, heart: 0.02 };
    const yokoku = Object.keys(yk).filter(k => Math.random() < yk[k]);
    return { hit, sym, reach, hold, yokoku };
  }

  /* ───────── 効果音（その場で作る。音量は設定に合わせる） ───────── */
  let ac = null, master = null;
  function vol() {
    try {
      const s = window.LwAudio ? LwAudio.settings : null; if (!s) return 0.5;
      if (s.muted || sessionStorage.getItem('lwSfxOff') === '1') return 0; return s.sfx;
    } catch (e) { return 0.5; }
  }
  function audio() {
    if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.connect(ac.destination); } catch (e) { return null; } }
    if (ac.state === 'suspended') ac.resume();
    master.gain.value = vol() * 0.9;
    return ac;
  }
  function tone(o) {
    const a = audio(); if (!a || master.gain.value <= 0) return;
    const t = a.currentTime + (o.start || 0), dur = o.dur || 0.2;
    const os = a.createOscillator(), g = a.createGain();
    os.type = o.type || 'sine'; os.frequency.setValueAtTime(o.freq, t);
    if (o.to) os.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(o.vol || 0.2, t + (o.attack || 0.005));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    os.connect(g); g.connect(master); os.start(t); os.stop(t + dur + 0.05);
  }
  let noiseBuf = null;
  function noise(o) {
    const a = audio(); if (!a || master.gain.value <= 0) return;
    if (!noiseBuf) { noiseBuf = a.createBuffer(1, a.sampleRate, a.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const t = a.currentTime + (o.start || 0), dur = o.dur || 0.2;
    const s = a.createBufferSource(); s.buffer = noiseBuf;
    const f = a.createBiquadFilter(); f.type = o.filter || 'bandpass'; f.frequency.setValueAtTime(o.freq || 2000, t); if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + dur); f.Q.value = o.q || 1;
    const g = a.createGain(); g.gain.setValueAtTime(o.vol || 0.2, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + dur + 0.05);
  }
  const N = n => 440 * Math.pow(2, (n - 69) / 12);   // MIDI 番号 → 周波数
  const SND = {
    shoot() { noise({ dur: 0.04, vol: 0.12, filter: 'highpass', freq: 3500 }); tone({ freq: 900, to: 500, type: 'square', dur: 0.03, vol: 0.03 }); },
    pin() { tone({ freq: 3200 + Math.random() * 1600, type: 'sine', dur: 0.05, vol: 0.035 }); },
    start() { tone({ freq: 600, to: 2400, type: 'sawtooth', dur: 0.22, vol: 0.12 }); tone({ freq: 1200, to: 3600, type: 'square', start: 0.05, dur: 0.18, vol: 0.05 }); },
    pocket() { [N(84), N(88)].forEach((f, i) => tone({ freq: f, type: 'square', start: i * 0.06, dur: 0.1, vol: 0.06 })); },
    tick() { tone({ freq: 1800, type: 'square', dur: 0.015, vol: 0.025 }); },
    stop() { tone({ freq: 180, to: 70, type: 'square', dur: 0.09, vol: 0.13 }); noise({ dur: 0.06, vol: 0.18, filter: 'lowpass', freq: 1200 }); },
    reach() { tone({ freq: 200, to: 1600, type: 'sawtooth', dur: 0.7, vol: 0.13 }); tone({ freq: 300, to: 2400, type: 'square', start: 0.05, dur: 0.65, vol: 0.05 }); noise({ dur: 0.7, vol: 0.12, filter: 'bandpass', freq: 800, to: 6000, q: 2 }); },
    reachVoice() { [N(76), N(79), N(83), N(88)].forEach((f, i) => tone({ freq: f, type: 'sawtooth', start: i * 0.07, dur: 0.25, vol: 0.08 })); },
    sp() { tone({ freq: 60, to: 30, type: 'sine', dur: 1.6, vol: 0.5 }); noise({ dur: 1.2, vol: 0.25, filter: 'lowpass', freq: 600, to: 60 }); tone({ freq: 110, to: 440, type: 'sawtooth', start: 0.2, dur: 1.2, vol: 0.07 }); },
    glass() { noise({ dur: 0.5, vol: 0.45, filter: 'highpass', freq: 2500 }); for (let i = 0; i < 16; i++) tone({ freq: 3000 + Math.random() * 5000, type: 'sine', start: 0.02 + Math.random() * 0.4, dur: 0.12, vol: 0.05 }); tone({ freq: 90, to: 40, type: 'sine', dur: 0.4, vol: 0.4 }); },
    push() { tone({ freq: 800, to: 3000, type: 'square', dur: 0.25, vol: 0.1 }); [N(84), N(91), N(96)].forEach((f, i) => tone({ freq: f, type: 'triangle', start: 0.1 + i * 0.05, dur: 0.3, vol: 0.12 })); },
    pushed() { noise({ dur: 0.3, vol: 0.4, filter: 'lowpass', freq: 3000, to: 200 }); tone({ freq: 70, to: 35, type: 'sine', dur: 0.8, vol: 0.6 }); },
    lose() { tone({ freq: 300, to: 120, type: 'triangle', dur: 0.5, vol: 0.12 }); },
    hit() {   // 大当たりのファンファーレ
      const seq = [[72, 0, 0.12], [72, 0.13, 0.12], [72, 0.26, 0.12], [77, 0.4, 0.5], [76, 0.95, 0.14], [77, 1.1, 0.14], [79, 1.25, 0.14], [84, 1.4, 0.9]];
      seq.forEach(([n, st, d]) => { tone({ freq: N(n), type: 'sawtooth', start: st, dur: d, vol: 0.11, attack: 0.02 }); tone({ freq: N(n - 12), type: 'square', start: st, dur: d, vol: 0.05 }); tone({ freq: N(n + 7), type: 'triangle', start: st, dur: d, vol: 0.05 }); });
      for (let i = 0; i < 24; i++) tone({ freq: 2000 + Math.random() * 4000, type: 'sine', start: 1.4 + Math.random() * 1.0, dur: 0.1, vol: 0.04 });
      noise({ start: 1.4, dur: 1.2, vol: 0.12, filter: 'highpass', freq: 6000 });
    },
    jara(n) { for (let i = 0; i < (n || 10); i++) { noise({ start: i * 0.035, dur: 0.03, vol: 0.12, filter: 'bandpass', freq: 4000 + Math.random() * 3000, q: 6 }); tone({ freq: 2600 + Math.random() * 2400, type: 'sine', start: i * 0.035, dur: 0.04, vol: 0.03 }); } },
    attIn() { tone({ freq: N(88), type: 'square', dur: 0.07, vol: 0.06 }); tone({ freq: N(95), type: 'square', start: 0.05, dur: 0.09, vol: 0.06 }); },
    round() { [N(79), N(84), N(88), N(91)].forEach((f, i) => tone({ freq: f, type: 'square', start: i * 0.06, dur: 0.12, vol: 0.07 })); },
    kaku() { [N(60), N(67), N(72), N(75), N(79), N(84)].forEach((f, i) => tone({ freq: f, type: 'sawtooth', start: i * 0.08, dur: 0.5, vol: 0.08 })); tone({ freq: 55, to: 40, type: 'sine', dur: 1.5, vol: 0.4 }); },
    hold(c) { const f = { white: 1200, blue: 1500, green: 1800, red: 2200, gold: 2800 }[c] || 1200; tone({ freq: f, to: f * 1.5, type: 'triangle', dur: 0.12, vol: c === 'white' ? 0.05 : 0.12 }); if (c === 'gold') setTimeout(() => { try { LwAudio.sfx('howl'); } catch (e) { /* 無視 */ } }, 100); },
  };
  const LW = n => { try { window.LwAudio && LwAudio.sfx(n); } catch (e) { /* 無視 */ } };

  /* 確変・大当たり中の曲（16分音符のくり返し） */
  let musicT = 0, musicStep = 0, musicKind = null;
  const SONGS = {
    kaku: { bpm: 150, bass: [45, 45, 57, 45, 43, 43, 55, 43, 41, 41, 53, 41, 43, 43, 55, 47], lead: [69, 0, 72, 0, 76, 0, 72, 74, 0, 72, 0, 69, 67, 0, 69, 0] },
    bonus: { bpm: 170, bass: [48, 48, 60, 48, 53, 53, 65, 53, 55, 55, 67, 55, 53, 55, 57, 59], lead: [72, 76, 79, 84, 79, 76, 81, 0, 79, 83, 86, 0, 84, 83, 81, 79] },
  };
  function music(kind) {
    if (musicKind === kind) return; musicKind = kind; clearInterval(musicT); musicT = 0; musicStep = 0;
    if (!kind) return;
    const s = SONGS[kind], ms = 60000 / s.bpm / 4;
    musicT = setInterval(() => {
      const i = musicStep++ % 16, b = s.bass[i], l = s.lead[i];
      if (b && i % 2 === 0) tone({ freq: N(b), type: 'triangle', dur: ms / 1000 * 1.8, vol: 0.07 });
      if (l) tone({ freq: N(l), type: 'square', dur: ms / 1000 * 0.9, vol: 0.025 });
      if (i % 4 === 0) noise({ dur: 0.05, vol: 0.05, filter: 'highpass', freq: 7000 });
      if (i % 8 === 4) noise({ dur: 0.12, vol: 0.06, filter: 'bandpass', freq: 1800, q: 0.8 });
    }, ms);
  }

  /* ───────── 画面 ───────── */
  const CSS = `
#pc-ov{position:fixed;inset:0;z-index:9600;background:radial-gradient(ellipse at 50% 0%,#1b1f4a,#06071a 70%);color:#eef;display:flex;align-items:center;justify-content:center;opacity:0;transition:opacity .25s;user-select:none}
#pc-ov.on{opacity:1}
#pc-ov .x{position:absolute;top:14px;right:16px;width:40px;height:40px;border-radius:50%;border:1px solid #3a3f7a;background:#14173a;color:#cfd3ff;font-size:18px;cursor:pointer;z-index:5}
#pc-ov .ttl{position:absolute;top:14px;left:0;right:0;text-align:center;font-size:22px;font-weight:900;letter-spacing:.12em;color:#ffd56a;text-shadow:0 0 12px rgba(255,200,90,.5);pointer-events:none}
#pc-ov .wrap{display:flex;gap:22px;align-items:center;margin-top:24px}
#pc-ov canvas{height:min(84vh,680px);aspect-ratio:${BW}/${BH};display:block;touch-action:none}
#pc-ov .side{width:240px;display:flex;flex-direction:column;gap:12px}
#pc-ov .card{background:linear-gradient(180deg,#1a1e48,#11132e);border:1px solid #343a7c;border-radius:14px;padding:12px 14px}
#pc-ov .card small{color:#9aa3d8;font-size:12px}
#pc-ov .big{font-size:32px;font-weight:900;line-height:1.15}
#pc-ov .kaku{display:none;text-align:center;font-weight:900;background:linear-gradient(90deg,#5a0a18,#b8283a);border-color:#ff5a6a;box-shadow:0 0 22px rgba(255,60,80,.55);animation:pcPulse 1.2s infinite alternate}
#pc-ov .kaku.on{display:block}
@keyframes pcPulse{from{box-shadow:0 0 10px rgba(255,60,80,.4)}to{box-shadow:0 0 30px rgba(255,60,80,.9)}}
#pc-ov input[type=range]{width:100%;accent-color:#ffd56a}
#pc-ov .fire{padding:14px;border-radius:999px;border:0;background:linear-gradient(90deg,#5b6cff,#a35bff);color:#fff;font:inherit;font-weight:900;font-size:16px;cursor:pointer;box-shadow:0 4px 0 #3a2a8a}
#pc-ov .fire.on{transform:translateY(2px);box-shadow:0 2px 0 #3a2a8a;filter:brightness(1.2)}
#pc-ov .help{font-size:11.5px;color:#8a92c8;line-height:1.6}
#pc-ov .res{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(5,6,20,.8);z-index:4}
#pc-ov .res .bx{background:linear-gradient(180deg,#1a1e48,#11132e);border:1px solid #4a51a0;border-radius:18px;padding:26px 34px;text-align:center}
#pc-ov .res button{margin:14px 6px 0;padding:11px 22px;border-radius:999px;border:1px solid #4a51a0;background:#1c2052;color:#eef;font:inherit;font-weight:800;cursor:pointer}
#pc-ov .res button.pri{background:linear-gradient(90deg,#5b6cff,#a35bff);border-color:transparent}
@media (max-width:820px){#pc-ov .wrap{flex-direction:column;gap:8px;margin-top:40px}#pc-ov canvas{height:min(62vh,560px)}#pc-ov .side{width:min(92vw,560px);flex-direction:row;flex-wrap:wrap}#pc-ov .side>*{flex:1 1 40%}#pc-ov .help{display:none}}
`;
  let ov = null, S = null;   // S：遊んでいる間の状態
  const calm = () => document.documentElement.classList.contains('lw-calm');

  function open() {
    if (ov) return;
    if (!document.getElementById('pc-css')) { const s = document.createElement('style'); s.id = 'pc-css'; s.textContent = CSS; document.head.appendChild(s); }
    ov = document.createElement('div'); ov.id = 'pc-ov';
    ov.innerHTML = `<button class="x" aria-label="閉じる">✕</button><div class="ttl">🎰 人狼パチンコ</div>
      <div class="wrap"><canvas></canvas><div class="side">
        <div class="card"><small>持ち玉</small><div class="big"><span id="pc-balls">1,000</span><span style="font-size:15px"> 発</span></div><small id="pc-sub">大当たり 0回 ／ 0回転</small></div>
        <div class="card kaku" id="pc-kaku">🌕 確変・ブラッドムーンモード<br><span style="font-size:11.5px;font-weight:600">当たりやすい！ START も広い</span></div>
        <div class="card"><small>ハンドル（打ち出しの強さ）</small><div style="display:flex;align-items:center;gap:8px;margin-top:4px"><input type="range" id="pc-pow" min="0" max="100" value="38"><b id="pc-powv" style="min-width:42px;text-align:right">38%</b></div>
          <small id="pc-hint">弱め＝左（START）・100%＝右打ち</small></div>
        <button class="fire" id="pc-fire">押している間 打つ</button>
        <div class="help">スペース・エンター長押しで打つ ／ ↑↓ でハンドル<br>真ん中の START に入ると抽選<br>保留の色：白→青→緑→赤→金<br>🐺 がそろうと確変！ 大当たり中は右打ち<br>Esc または ✕ で閉じる</div>
      </div></div>`;
    document.body.appendChild(ov); requestAnimationFrame(() => ov && ov.classList.add('on'));
    ov.querySelector('.x').onclick = close;
    audio();
    start();
  }
  function close() {
    if (!ov) return;
    if (S) S.stop();
    S = null; music(null);
    const o = ov; ov = null; o.classList.remove('on'); setTimeout(() => o.remove(), 260);
  }

  function start() {
    if (S) S.stop();
    const cv = ov.querySelector('canvas'), dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = BW * dpr; cv.height = BH * dpr; const c = cv.getContext('2d'); c.scale(dpr, dpr);
    const $ = id => ov.querySelector('#' + id);
    const st = {
      world: { balls: [], seq: 0, chu: false, att: false },
      balls: 1000, best: 1000, hits: 0, spins: 0, kaku: false,
      holds: [], spin: null, bonus: null, last: [0, 3, 5], firing: false, fireT: 0, pow: 0.38,
      t: 0, raf: 0, lastT: performance.now(), acc: 0, over: false, pinSnd: 0, flash: 0, shake: 0, fx: [], confetti: [],
    };
    S = st;
    const fmt = n => n.toLocaleString('ja-JP');
    const ui = () => { $('pc-balls').textContent = fmt(st.balls); $('pc-sub').textContent = `大当たり ${st.hits}回 ／ ${st.spins}回転`; $('pc-kaku').classList.toggle('on', st.kaku); };
    const setPow = v => { st.pow = Math.max(0, Math.min(1, v)); $('pc-pow').value = Math.round(st.pow * 100); $('pc-powv').textContent = Math.round(st.pow * 100) + '%'; };
    $('pc-pow').oninput = e => setPow(e.target.value / 100);
    const fireBtn = $('pc-fire');
    const fireOn = () => { if (!st.firing) st.tapShot = true; st.firing = true; fireBtn.classList.add('on'); audio(); };
    const fireOff = () => { st.firing = false; fireBtn.classList.remove('on'); };
    fireBtn.onpointerdown = e => { e.preventDefault(); fireOn(); };
    const onUp = () => fireOff();
    window.addEventListener('pointerup', onUp); window.addEventListener('pointercancel', onUp);
    const kd = e => {
      if (!ov) return;
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); return; }
      if (e.code === 'Space' || e.key === 'Enter') { e.preventDefault(); if (st.spin && st.spin.pushWait) { if (!e.repeat) pressPush(); return; } fireOn(); }
      else if (e.key === 'ArrowUp' || e.key === 'ArrowRight') { e.preventDefault(); setPow(st.pow + 0.02); }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') { e.preventDefault(); setPow(st.pow - 0.02); }
    };
    const ku = e => { if (e.code === 'Space' || e.key === 'Enter') fireOff(); };
    document.addEventListener('keydown', kd, true); document.addEventListener('keyup', ku, true);
    // 液晶の PUSH ボタンをクリック
    const cvDown = e => {
      if (!(st.spin && st.spin.pushWait)) return;
      const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) * BW / r.width, y = (e.clientY - r.top) * BH / r.height;
      if (Math.hypot(x - CX, y - (LCD.y + LCD.h - 52)) < 60) pressPush();
    };
    cv.addEventListener('pointerdown', cvDown);
    const onVis = () => { if (document.hidden) fireOff(); };
    document.addEventListener('visibilitychange', onVis);

    st.stop = () => {
      cancelAnimationFrame(st.raf); fireOff();
      window.removeEventListener('pointerup', onUp); window.removeEventListener('pointercancel', onUp);
      document.removeEventListener('keydown', kd, true); document.removeEventListener('keyup', ku, true);
      document.removeEventListener('visibilitychange', onVis);
      clearTimeout(st.pushTimer); music(null);
    };

    /* ── 抽選まわり ── */
    function addHold() {
      if (st.holds.length >= 4) return;
      const r = draw(st.kaku); st.holds.push(r); SND.hold(r.hold);
      if (r.hold === 'gold' || r.hold === 'red') addFx(CX, START.y - 30, r.hold === 'gold' ? '金保留!!' : '赤保留!', r.hold === 'gold' ? '#ffd56a' : '#ff5a6a', true);
    }
    function startSpin() {
      const r = st.holds.shift(); st.spins++; ui();
      const quick = !r.reach && st.holds.length >= 2 ? 0.55 : 1;
      const sp = { r, t0: performance.now(), stops: [null, null, null], quick, pushWait: false, pushed: false, phase: 'spin' };
      // 止まる絵柄
      if (r.hit) sp.final = [r.sym, r.sym, r.sym];
      else if (r.reach) { const s = Math.floor(Math.random() * SYM.length); sp.final = [s, (s + (Math.random() < 0.5 ? 1 : SYM.length - 1)) % SYM.length, s]; sp.final[1] = (s + 1 + Math.floor(Math.random() * (SYM.length - 1))) % SYM.length; }
      else { const a = Math.floor(Math.random() * SYM.length); let b = Math.floor(Math.random() * SYM.length); if (b === a) b = (b + 1) % SYM.length; sp.final = [a, Math.floor(Math.random() * SYM.length), b]; }
      // 時間割（ミリ秒）
      const tl = [];
      let t = 0;
      if (r.yokoku.length) { r.yokoku.forEach((y, i) => tl.push([200 + i * 900, 'yk_' + y])); t = 200 + r.yokoku.length * 900; }
      if (r.reach === 'all') { tl.push([t + 200, 'allStart']); tl.push([t + 4200, 'stopAll']); tl.push([t + 4300, 'result']); }
      else {
        tl.push([t + 1400 * quick, 'stop0']); tl.push([t + 2000 * quick, 'stop2']);
        if (!r.reach) { tl.push([t + 2600 * quick, 'stop1']); tl.push([t + 2700 * quick, 'result']); }
        else {
          tl.push([t + 2050, 'reach']);
          if (r.reach === 'normal') { tl.push([t + 5600, 'stop1']); tl.push([t + 5700, 'result']); }
          else {
            tl.push([t + 3200, 'sp']);
            if (r.reach === 'wolf') { tl.push([t + 6600, 'push']); }   // ボタンを押すまで待つ
            else { tl.push([t + 8200, 'stop1']); tl.push([t + 8300, 'result']); }
          }
        }
      }
      sp.tl = tl.sort((a, b) => a[0] - b[0]); sp.base = 0;
      st.spin = sp;
    }
    function pressPush() {
      const sp = st.spin; if (!sp || !sp.pushWait) return;
      sp.pushWait = false; sp.pushed = true; clearTimeout(st.pushTimer); SND.pushed(); st.flash = 1; st.shake = 14;
      const now = performance.now() - sp.t0;
      sp.tl.push([now + 700, 'stop1'], [now + 800, 'result']); sp.tl.sort((a, b) => a[0] - b[0]);
    }
    function runTimeline(now) {
      const sp = st.spin; if (!sp) return;
      const el = now - sp.t0;
      while (sp.tl.length && sp.tl[0][0] <= el) {
        const [, ev] = sp.tl.shift();
        if (ev === 'yk_howl') { LW('howl'); sp.ykShow = 'howl'; sp.ykT = now; }
        else if (ev === 'yk_glass') { SND.glass(); sp.ykShow = 'glass'; sp.ykT = now; st.shake = 10; st.flash = 0.6; }
        else if (ev === 'yk_heart') { LW('heartbeat'); setTimeout(() => LW('heartbeat'), 600); sp.ykShow = 'heart'; sp.ykT = now; }
        else if (ev === 'stop0') { sp.stops[0] = sp.final[0]; SND.stop(); }
        else if (ev === 'stop2') { sp.stops[2] = sp.final[2]; SND.stop(); }
        else if (ev === 'stop1') { sp.stops[1] = sp.final[1]; SND.stop(); if (sp.r.reach) { st.shake = 6; } }
        else if (ev === 'reach') { sp.phase = 'reach'; SND.reach(); setTimeout(() => SND.reachVoice(), 500); }
        else if (ev === 'sp') { sp.phase = 'sp'; SND.sp(); st.flash = 0.5; if (sp.r.reach === 'wolf') LW('howl'); }
        else if (ev === 'push') { sp.pushWait = true; sp.pushT = now; SND.push(); st.pushTimer = setTimeout(() => { if (st.spin === sp && sp.pushWait) pressPush(); }, 4000); }
        else if (ev === 'allStart') { sp.phase = 'all'; SND.sp(); SND.reach(); st.flash = 0.8; }
        else if (ev === 'stopAll') { sp.stops = sp.final.slice(); SND.stop(); }
        else if (ev === 'result') {
          st.last = sp.final.slice();
          if (sp.r.hit) { st.spin = null; startBonus(sp.r.sym === WOLF); }
          else { if (sp.r.reach) SND.lose(); sp.phase = 'done'; sp.doneT = now; }
        }
      }
      if (sp.phase === 'done' && now - sp.doneT > (sp.r.reach ? 600 : 250)) st.spin = null;
    }
    /* ── 大当たり ── */
    function startBonus(wolf) {
      st.hits++; ui();
      st.bonus = { wolf, rounds: wolf ? 8 : 4, round: 0, inRound: 0, gained: 0, phase: 'open', t0: performance.now() };
      st.kaku = false; ui();
      SND.hit(); st.flash = 1.2; st.shake = 22; burst(90);
      music('bonus');
      st.powBefore = st.pow; setPow(1); $('pc-hint').textContent = '大当たり中：自動で右打ち（100%）';
      setTimeout(() => nextRound(), 2600);
    }
    function nextRound() {
      const b = st.bonus; if (!b) return;
      b.round++; b.inRound = 0; b.roundT = performance.now();
      if (b.round > b.rounds) return endBonus();
      st.world.att = true; b.phase = 'round'; SND.round();
    }
    function endBonus() {
      const b = st.bonus; st.world.att = false;
      b.phase = 'end'; b.endT = performance.now();
      if (typeof st.powBefore === 'number') { setPow(st.powBefore); st.powBefore = null; } $('pc-hint').textContent = '弱め＝左（START）・100%＝右打ち';
      if (b.wolf) { st.kaku = true; SND.kaku(); music('kaku'); st.flash = 0.8; } else music(null);
      ui();
      setTimeout(() => { if (st.bonus === b) st.bonus = null; }, 3000);
    }
    function attIn() {
      const b = st.bonus; if (!b || b.phase !== 'round') return;
      st.balls += 15; b.gained += 15; b.inRound++; SND.attIn(); SND.jara(6); ui();
      if (b.inRound >= 8) { st.world.att = false; b.phase = 'gap'; setTimeout(nextRound, 900); }
    }

    /* ── 演出用 ── */
    function addFx(x, y, txt, col, big) { st.fx.push({ x, y, txt, col, big, life: big ? 80 : 45 }); }
    function burst(n) { for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, v = 2 + Math.random() * 7; st.confetti.push({ x: CX, y: LCD.y + LCD.h / 2, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 3, life: 90 + Math.random() * 60, ball: Math.random() < 0.6, hue: Math.random() * 360 }); } }

    /* ── 1コマ ── */
    function step() {
      st.t++;
      // 打つ（1秒に約3発）
      if ((st.firing || st.tapShot) && st.balls > 0 && ++st.fireT >= FIRE_EVERY) { st.fireT = 0; st.tapShot = false; st.balls--; launch(st.world, st.pow); SND.shoot(); ui(); }
      if (!st.firing) st.fireT = FIRE_EVERY - 1;   // 押した瞬間に1発目が出る
      st.world.chu = st.kaku;
      const ev = [];
      stepWorld(st.world, ev);
      for (const [k, b] of ev) {
        if (k === 'pin') { if (st.t - st.pinSnd > 3) { st.pinSnd = st.t; SND.pin(); } }
        else if (k === 'start') { st.balls += 3; ui(); SND.start(); addFx(b.x, START.y - 14, '+3', '#ffd56a'); addHold(); }
        else if (k === 'pocket') { st.balls += 2; ui(); SND.pocket(); addFx(b.x, b.y - 14, '+2', '#9fe8ff'); }
        else if (k === 'att') attIn();
      }
      if (!st.spin && !st.bonus && st.holds.length) startSpin();
      if (st.balls > st.best) st.best = st.balls;
      // ラウンドの時間切れ（25秒）
      const bn = st.bonus;
      if (bn && bn.phase === 'round' && performance.now() - bn.roundT > 25000) { st.world.att = false; bn.phase = 'gap'; setTimeout(nextRound, 600); }
      st.fx.forEach(f => { f.life--; f.y -= 0.5; }); st.fx = st.fx.filter(f => f.life > 0);
      st.confetti.forEach(p => { p.vy += 0.15; p.x += p.vx; p.y += p.vy; p.life--; }); st.confetti = st.confetti.filter(p => p.life > 0 && p.y < BH + 20);
      if (st.flash > 0) st.flash = Math.max(0, st.flash - 0.03);
      if (st.shake > 0) st.shake *= 0.88;
      // 玉がなくなって、全部止まったら終わり
      if (st.balls <= 0 && !st.world.balls.length && !st.holds.length && !st.spin && !st.bonus && !st.over) gameOver();
    }
    function gameOver() {
      st.over = true; fireOff(); music(null); SND.lose();
      const el = document.createElement('div'); el.className = 'res';
      el.innerHTML = `<div class="bx"><div style="font-size:15px;color:#aab1e6">🎰 人狼パチンコ</div><div style="font-size:30px;font-weight:900;margin:8px 0">持ち玉がなくなった…</div>
        <div style="color:#ffd56a">最高持ち玉 ${fmt(st.best)}発 ／ 大当たり ${st.hits}回 ／ ${st.spins}回転</div>
        <div><button class="pri" data-a="again">もう一度（1,000発から）</button><button data-a="close">やめる</button></div></div>`;
      ov.appendChild(el);
      el.querySelector('[data-a=again]').onclick = () => { el.remove(); start(); };
      el.querySelector('[data-a=close]').onclick = () => close();
    }

    /* ── 描画 ── */
    const EMO = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
    function emoji(ch, x, y, size, alpha) { c.globalAlpha = alpha == null ? 1 : alpha; c.font = `${size}px ${EMO}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(ch, x, y); c.globalAlpha = 1; }
    function txt(s, x, y, size, col, stroke, glow) {
      c.font = `900 ${size}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
      if (glow) { c.shadowColor = glow; c.shadowBlur = calm() ? 6 : 18; }
      if (stroke) { c.lineWidth = Math.max(3, size / 8); c.strokeStyle = stroke; c.strokeText(s, x, y); }
      c.fillStyle = col; c.fillText(s, x, y); c.shadowBlur = 0;
    }
    function drawBoard(now) {
      // 背景
      const bg = c.createRadialGradient(CX, 260, 40, CX, 300, 420);
      bg.addColorStop(0, st.kaku ? '#4a1030' : '#2a2460'); bg.addColorStop(1, st.kaku ? '#1a0610' : '#100d2c');
      c.fillStyle = '#05060f'; c.fillRect(-20, -20, BW + 40, BH + 40);
      c.save(); c.beginPath(); c.arc(CX, CY, ARC + 2, Math.PI, 0); c.lineTo(BW - 14, BH - 4); c.lineTo(14, BH - 4); c.closePath(); c.fillStyle = bg; c.fill();
      // 枠（金）
      c.lineWidth = 10; c.strokeStyle = '#a07a2a'; c.shadowColor = st.kaku ? '#ff3a4a' : '#ffbe5a'; c.shadowBlur = calm() ? 4 : 16; c.stroke(); c.shadowBlur = 0; c.restore();
      // 打ち出しレーン
      c.strokeStyle = '#6a5220'; c.lineWidth = 3; c.beginPath(); c.moveTo(LANE_X, CY - 30); c.lineTo(LANE_X, BH - 6); c.stroke();
      // レール
      c.strokeStyle = '#d8b450'; c.lineWidth = 3; c.lineCap = 'round';
      SEGS.forEach(([x1, y1, x2, y2]) => { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); });
      // 釘
      c.fillStyle = '#d8c48a';
      for (const p of PINS) { c.beginPath(); c.arc(p.x, p.y, PR, 0, 7); c.fill(); }
      // 入賞口
      const sw = st.world.chu ? 40 : START.w;
      c.fillStyle = st.world.chu ? '#ff5a6a' : '#ffd56a'; c.shadowColor = c.fillStyle; c.shadowBlur = 10;
      c.fillRect(START.x - sw / 2 - 4, START.y - 2, sw + 8, 5); c.fillRect(START.x - sw / 2 - 4, START.y - 2, 4, 14); c.fillRect(START.x + sw / 2, START.y - 2, 4, 14); c.shadowBlur = 0;
      txt(st.world.chu ? '電チュー開放' : 'START', START.x, START.y + 20, 10, st.world.chu ? '#ffb0b8' : '#ffd56a');
      POCKETS.forEach(p => { c.fillStyle = '#7ad0ff'; c.fillRect(p.x - p.w / 2 - 3, p.y - 2, p.w + 6, 4); });
      // 保留ランプ
      const HC = { white: '#ffffff', blue: '#3a8cff', green: '#3adc7a', red: '#ff3a4a', gold: '#ffc400' };
      for (let i = 0; i < 4; i++) {
        const h = st.holds[i], x = CX - 36 + i * 24, y = LCD.y + LCD.h + 14;
        c.beginPath(); c.arc(x, y, 7, 0, 7);
        if (h) { c.fillStyle = HC[h.hold]; c.shadowColor = HC[h.hold]; c.shadowBlur = h.hold === 'white' ? 2 : 12 + (h.hold === 'gold' ? Math.sin(now / 90) * 6 : 0); c.fill(); c.shadowBlur = 0; }
        else { c.strokeStyle = 'rgba(255,255,255,.25)'; c.lineWidth = 1.5; c.stroke(); }
      }
      // アタッカー
      const open = st.world.att;
      c.fillStyle = open ? '#ffd56a' : '#5a1020'; c.shadowColor = '#ffd56a'; c.shadowBlur = open ? 18 + Math.sin(now / 80) * 8 : 0;
      c.fillRect(ATT.x, ATT.y - (open ? 10 : 2), ATT.w, open ? 14 : 8); c.shadowBlur = 0;
      txt(open ? 'OPEN!' : 'ATTACKER', ATT.x + ATT.w / 2, ATT.y + 16, 10, open ? '#ffd56a' : '#b88a8a');
      if (st.bonus && (st.bonus.phase === 'round' || st.bonus.phase === 'gap') && Math.floor(now / 350) % 2) txt('右打ち →→', CX + 120, 92, 24, '#ffd56a', '#5a2000', '#ffb800');
      // 玉
      for (const b of st.world.balls) {
        const g = c.createRadialGradient(b.x - 2, b.y - 2, 0.5, b.x, b.y, BR);
        g.addColorStop(0, '#ffffff'); g.addColorStop(0.45, '#c9ccd8'); g.addColorStop(1, '#5a5e6e');
        c.fillStyle = g; c.beginPath(); c.arc(b.x, b.y, BR, 0, 7); c.fill();
      }
    }
    function reelSym(i, now) {   // 回っているリールの今の絵柄
      return Math.floor(now / 55 + i * 2.3) % SYM.length;
    }
    function drawLCD(now) {
      const L = LCD, sp = st.spin, bn = st.bonus;
      c.save(); c.beginPath(); c.roundRect ? c.roundRect(L.x, L.y, L.w, L.h, 12) : c.rect(L.x, L.y, L.w, L.h); c.clip();
      // 背景
      let mode = st.kaku ? 'blood' : 'night';
      if (sp && sp.phase === 'sp') mode = sp.r.reach;
      if (sp && sp.phase === 'all') mode = 'all';
      if (bn) mode = 'bonus';
      const cx = L.x + L.w / 2, cy = L.y + L.h / 2;
      if (mode === 'night') { const g = c.createLinearGradient(0, L.y, 0, L.y + L.h); g.addColorStop(0, '#141a4a'); g.addColorStop(1, '#2a1a4a'); c.fillStyle = g; c.fillRect(L.x, L.y, L.w, L.h); moon(L.x + L.w - 50, L.y + 46, 26, '#fff3c4', '#ffe9a0'); }
      else if (mode === 'blood' || mode === 'wolf') { const g = c.createRadialGradient(cx, L.y + 30, 10, cx, cy, L.w * 0.7); g.addColorStop(0, '#ff8a7a'); g.addColorStop(0.3, '#c8283a'); g.addColorStop(1, '#22040a'); c.fillStyle = g; c.fillRect(L.x, L.y, L.w, L.h); moon(mode === 'wolf' ? cx : L.x + L.w - 50, mode === 'wolf' ? L.y + 70 : L.y + 46, mode === 'wolf' ? 70 : 26, '#ffb3a0', '#d2303a'); }
      else if (mode === 'fox') { c.fillStyle = '#1a0a04'; c.fillRect(L.x, L.y, L.w, L.h); for (let i = 0; i < 9; i++) { const a = now / 600 + i * 0.7, x = cx + Math.cos(a) * (120 + i * 6), y = cy + Math.sin(a * 1.3) * 70; const g = c.createRadialGradient(x, y, 1, x, y, 26); g.addColorStop(0, 'rgba(160,230,255,.95)'); g.addColorStop(0.4, 'rgba(60,140,255,.5)'); g.addColorStop(1, 'rgba(60,140,255,0)'); c.fillStyle = g; c.fillRect(x - 30, y - 30, 60, 60); } }
      else if (mode === 'saint') { const g = c.createLinearGradient(0, L.y, 0, L.y + L.h); g.addColorStop(0, '#fff6d0'); g.addColorStop(1, '#d8a84a'); c.fillStyle = g; c.fillRect(L.x, L.y, L.w, L.h); c.save(); c.translate(cx, L.y - 20); for (let i = 0; i < 12; i++) { c.rotate(Math.PI / 12 + Math.sin(now / 900) * 0.01); c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(-8, 0, 16, 400); } c.restore(); for (let i = 0; i < 10; i++) { const x = L.x + ((i * 53 + now / 12) % L.w), y = L.y + ((i * 37 + now / 20) % L.h); emoji('🪶', x, y, 16, 0.7); } }
      else if (mode === 'all') { const g = c.createConicGradient ? c.createConicGradient(now / 400, cx, cy) : null; if (g) { ['#ff3a3a', '#ffb800', '#fff23a', '#3aff6a', '#3ad0ff', '#8a3aff', '#ff3ad0', '#ff3a3a'].forEach((col, i) => g.addColorStop(i / 7, col)); c.fillStyle = g; } else c.fillStyle = '#ff3ad0'; c.fillRect(L.x, L.y, L.w, L.h); }
      else if (mode === 'bonus') { const g = c.createConicGradient ? c.createConicGradient(now / 300, cx, cy) : null; if (g) { ['#ff3a3a', '#ffb800', '#fff23a', '#3aff6a', '#3ad0ff', '#8a3aff', '#ff3ad0', '#ff3a3a'].forEach((col, i) => g.addColorStop(i / 7, col)); c.fillStyle = g; } else c.fillStyle = '#ffb800'; c.fillRect(L.x, L.y, L.w, L.h); const w = c.createRadialGradient(cx, cy, 0, cx, cy, 200); w.addColorStop(0, 'rgba(255,255,255,.9)'); w.addColorStop(0.5, 'rgba(255,255,255,.2)'); w.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = w; c.fillRect(L.x, L.y, L.w, L.h); }

      if (bn) {
        const sym = bn.wolf ? '🐺' : '🎉';
        emoji(`${sym}${sym}${sym}`, cx, L.y + 52, 54);
        txt(bn.wolf ? '人狼BONUS!!' : 'BONUS!!', cx, L.y + 118 + Math.sin(now / 120) * 3, 46, '#fff', '#b8000a', '#ffff00');
        if (bn.phase === 'open') txt(bn.wolf ? '確変 突入!!' : '大当たり!', cx, L.y + 178, 24, '#7a1000', 'rgba(255,255,255,.8)');
        else if (bn.phase === 'end') txt(`獲得 ${fmt(bn.gained)}発  ${bn.wolf ? '→ 確変へ!' : ''}`, cx, L.y + 178, 22, '#7a1000', 'rgba(255,255,255,.85)');
        else txt(`ROUND ${Math.min(bn.round, bn.rounds)} / ${bn.rounds}   +${fmt(bn.gained)}発`, cx, L.y + 178, 21, '#7a1000', 'rgba(255,255,255,.85)');
        c.restore(); return;
      }
      // 予告の絵
      if (sp && sp.ykShow && now - sp.ykT < 1400) {
        const a = 1 - (now - sp.ykT) / 1400;
        if (sp.ykShow === 'howl') { c.fillStyle = `rgba(0,0,10,${0.75 * a})`; c.fillRect(L.x, L.y, L.w, L.h); moon(cx, L.y + 80, 50, '#fff6d0', '#ffd56a'); c.save(); c.filter = 'brightness(0)'; emoji('🐺', cx, L.y + 92, 90, a); c.restore(); txt('アオーーン…', cx, L.y + 170, 30, `rgba(255,255,255,${a})`, null, '#69f'); }
        else if (sp.ykShow === 'glass') { c.fillStyle = `rgba(180,220,255,${0.25 * a})`; c.fillRect(L.x, L.y, L.w, L.h); c.shadowColor = '#9cf'; c.shadowBlur = 8; c.strokeStyle = `rgba(240,250,255,${a})`; c.lineWidth = 3.2; c.beginPath(); const ox = cx + 20, oy = cy - 10; for (let i = 0; i < 10; i++) { const ang = i * 0.63 + 0.2; c.moveTo(ox, oy); c.lineTo(ox + Math.cos(ang) * 260, oy + Math.sin(ang) * 260); } c.stroke(); c.lineWidth = 1.2; c.beginPath(); for (let i = 0; i < 10; i++) { const r1 = 40 + (i % 3) * 30, a1 = i * 0.63 + 0.2; c.moveTo(ox + Math.cos(a1) * r1, oy + Math.sin(a1) * r1); c.lineTo(ox + Math.cos(a1 + 0.63) * r1, oy + Math.sin(a1 + 0.63) * r1); } c.stroke(); c.shadowBlur = 0; txt('バリーン!!', cx, L.y + L.h - 34, 30, `rgba(255,255,255,${a})`, 'rgba(0,40,90,.8)', '#9cf'); }
        else if (sp.ykShow === 'heart') { const pulse = 1 + Math.max(0, Math.sin((now - sp.ykT) / 95)) * 0.25; c.fillStyle = `rgba(80,0,10,${0.5 * a})`; c.fillRect(L.x, L.y, L.w, L.h); emoji('❤️', cx, cy, 70 * pulse, a); txt('ドクン…', cx, L.y + L.h - 30, 22, `rgba(255,200,200,${a})`); }
      }
      // リール
      const big = sp && (sp.phase === 'sp');
      const syms = [0, 1, 2].map(i => {
        if (!sp) return st.last[i];
        if (sp.phase === 'all') return sp.stops[i] != null ? sp.stops[i] : reelSym(0, now);
        return sp.stops[i] != null ? sp.stops[i] : reelSym(i, now);
      });
      if (big && sp.r.reach === 'wolf') {
        // 人狼リーチ：大きな人狼が迫る
        const el = now - (sp.t0 + 3200), z = Math.min(1, el / 2500);
        emoji('🐺', cx, L.y + 120, 110 + z * 120, 0.95);
        txt('🐺 人狼リーチ!!', cx, L.y + 26, 28, '#fff', '#600', '#ff2a2a');
      } else if (big) {
        txt(sp.r.reach === 'fox' ? '🦊 妖狐リーチ!' : '👸 聖女リーチ!', cx, L.y + 26, 28, '#fff', sp.r.reach === 'fox' ? '#06305a' : '#7a4a00', sp.r.reach === 'fox' ? '#3ad0ff' : '#ffd56a');
      } else if (sp && sp.phase === 'reach') {
        txt('リーチ!', cx, L.y + 26 + Math.sin(now / 90) * 2, 30, '#fff', '#7a0010', '#ff3a4a');
      } else if (sp && sp.phase === 'all') {
        txt('全回転!!', cx, L.y + 28, 34, '#fff', '#7a0050', '#ffffff');
      }
      const boxes = big ? [[L.x + 46, L.y + L.h - 54, 64], [L.x + L.w - 46, L.y + L.h - 54, 64], [cx, cy + 6, 86]] : [[cx - 112, cy + 8, 96], [cx + 112, cy + 8, 96], [cx, cy + 8, 96]];
      const order = [0, 2, 1];
      order.forEach((ri, k) => {
        const [bx, by, sz] = boxes[k];
        const stopped = sp ? sp.stops[ri] != null : true;
        if (big && sp.r.reach === 'wolf' && ri === 1) return;   // 人狼リーチの真ん中は、大きな人狼が代わり
        c.fillStyle = 'rgba(0,0,0,.45)'; c.strokeStyle = 'rgba(255,220,150,.6)'; c.lineWidth = 2;
        c.beginPath(); c.roundRect ? c.roundRect(bx - sz / 2, by - sz / 2 - 6, sz, sz + 12, 10) : c.rect(bx - sz / 2, by - sz / 2 - 6, sz, sz + 12); c.fill(); c.stroke();
        if (!stopped) { c.save(); c.filter = 'blur(2px)'; emoji(SYM[syms[ri]][1], bx, by - 6 + ((now / 4) % 30) - 15, sz * 0.62, 0.85); c.restore(); }
        else emoji(SYM[syms[ri]][1], bx, by - 6, sz * 0.66);
        if (stopped && sz >= 80) txt(SYM[syms[ri]][0], bx, by + sz / 2 - 10, 12, '#fff', 'rgba(0,0,0,.7)');
      });
      // PUSH ボタン
      if (sp && sp.pushWait) {
        const pulse = 1 + Math.sin(now / 80) * 0.06, x = cx, y = L.y + L.h - 52;
        const g = c.createRadialGradient(x - 10, y - 12, 4, x, y, 44 * pulse); g.addColorStop(0, '#fff6c0'); g.addColorStop(0.45, '#ffb800'); g.addColorStop(1, '#b85a00');
        c.shadowColor = '#ffb800'; c.shadowBlur = calm() ? 8 : 30; c.fillStyle = g; c.beginPath(); c.arc(x, y, 40 * pulse, 0, 7); c.fill(); c.shadowBlur = 0;
        txt('PUSH', x, y, 18, '#5a2000');
        c.save(); c.translate(cx, L.y + 92); c.rotate(-0.1); txt('押せ!!', 0, 0, 44, '#fff', '#7a3a00', '#ff9a00'); c.restore();
      }
      if (sp && sp.phase === 'done' && sp.r.reach) txt('ハズレ…', cx, L.y + L.h - 22, 18, '#ccd', 'rgba(0,0,0,.7)');
      c.restore();
      // 液晶の枠
      c.lineWidth = 6; c.strokeStyle = '#b8962f'; c.shadowColor = mode === 'wolf' || mode === 'blood' ? '#ff3a3a' : '#ffbe5a'; c.shadowBlur = calm() ? 4 : 18;
      c.beginPath(); c.roundRect ? c.roundRect(L.x, L.y, L.w, L.h, 12) : c.rect(L.x, L.y, L.w, L.h); c.stroke(); c.shadowBlur = 0;
    }
    function moon(x, y, r, c1, c2) { const g = c.createRadialGradient(x - r * 0.25, y - r * 0.25, r * 0.1, x, y, r); g.addColorStop(0, c1); g.addColorStop(1, c2); c.shadowColor = c2; c.shadowBlur = calm() ? 6 : 30; c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.shadowBlur = 0; }
    function render(now) {
      c.save();
      const sh = calm() ? st.shake * 0.25 : st.shake;
      if (sh > 0.5) c.translate((Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh);
      drawBoard(now); drawLCD(now);
      // 紙吹雪と玉が飛び散る
      for (const p of st.confetti) {
        if (p.ball) { c.fillStyle = '#d8dbe6'; c.beginPath(); c.arc(p.x, p.y, 5, 0, 7); c.fill(); }
        else { c.fillStyle = `hsl(${p.hue},90%,60%)`; c.fillRect(p.x, p.y, 6, 9); }
      }
      st.fx.forEach(f => { c.globalAlpha = Math.min(1, f.life / 20); txt(f.txt, f.x, f.y, f.big ? 22 : 15, f.col, 'rgba(0,0,0,.7)'); c.globalAlpha = 1; });
      c.restore();
      const fl = calm() ? Math.min(0.25, st.flash) : st.flash;
      if (fl > 0) { c.fillStyle = `rgba(255,250,220,${Math.min(0.85, fl)})`; c.fillRect(0, 0, BW, BH); }
      // 人狼リーチ中は画面のふちを赤く
      if (st.spin && st.spin.phase === 'sp' && st.spin.r.reach === 'wolf') { const g = c.createRadialGradient(CX, BH / 2, 200, CX, BH / 2, 420); g.addColorStop(0, 'rgba(255,0,30,0)'); g.addColorStop(1, `rgba(255,0,30,${0.35 + Math.sin(now / 120) * 0.12})`); c.fillStyle = g; c.fillRect(0, 0, BW, BH); }
    }
    function frame(now) {
      if (S !== st || !ov) return;
      let dt = now - st.lastT; st.lastT = now; if (dt > 100) dt = 100; st.acc += dt;
      while (st.acc >= 1000 / 60) { step(); st.acc -= 1000 / 60; }
      runTimeline(now);
      render(now);
      st.raf = requestAnimationFrame(frame);
    }
    ui(); setPow(0.38);
    st.raf = requestAnimationFrame(frame);
  }

  window.Pachinko = { open, close, get isOpen() { return !!ov; }, _st: () => S, _test: { SEGS, PINS, LCD, START, POCKETS, ATT, makeWorld: () => ({ balls: [], seq: 0, chu: false, att: false }), launch, stepWorld, draw, P_HIT, P_HIT_KAKU } };
})();
