/* ============================================================
 *  🎰 人狼パチンコ（合言葉「パチンコ」で開く隠し要素）
 *   ・ハンドルの強さで玉を打つ（弱い＝左、強い＝上を越えて右）
 *   ・命釘の間を抜けて START に入ると抽選 → 保留（最大4・色で期待度）
 *   ・予告（遠吠え・ガラス割れ・鼓動）→ リーチ（ノーマル・妖狐・聖女・人狼・全回転）
 *   ・大当たり：右下のアタッカーが開く（右打ち）。🐺 でそろうと ST「ブラッドムーンラッシュ」（50回転・継続率約80%）
 *  お金は使わない（ゲームの中の玉だけ）。記録は残さない。
 *  使い方： Pachinko.open()
 * ============================================================ */
(function () {
  'use strict';

  /* ───────── 盤面と玉の物理（画面に関係しない部分。テストからも使う） ─────────
     本物の盤面の作り（考え方）に合わせた、オリジナルの盤面：
       外枠：左と上は丸く、右は縦の壁で右下が角ばる（右ルートとアタッカーが外枠ぞい）
       打ち出しレール（左下→左→上）／でこぼこした大きな役物と液晶／ステージとワープ
       釘は役割ごと：役物ぞいの列・風車・道釘（ヘソへ下る）・命釘と寄り釘・下のハカマ・右ルートの階段
       左ルート：風車・道釘・入賞口 → ヘソ（START）
       右ルート：ゲート（普図）→ 電チュー → アタッカー
       いちばん下の真ん中にアウト口 */
  const BW = 560, BH = 640, CX = 280, CY = 322, R = 272, R_IN = 256;   // 盤面と外枠（左と上の円）
  const BR = 6, PR = 2.6;                                               // 玉と釘の半径
  const RAIL_R = 264, RAIL_A0 = 128, RAIL_A1 = 208;                     // 打ち出しレール（角度。下が90°、左が180°、上が270°）
  // 外枠の右側（縦の壁 → 右下の角 → 下）
  const WALLS = [[552, 300, 552, 512], [552, 512, 500, 580], [500, 580, 312, 598]];
  // 役物（でこぼこした枠）。左は段々、右は波うつ
  const FRAME = [[160, 112], [210, 98], [280, 92], [350, 98], [400, 112], [424, 136], [432, 170], [424, 204], [436, 240], [428, 278], [418, 312],
    [142, 312], [130, 286], [142, 262], [126, 236], [140, 208], [126, 180], [138, 152], [136, 128]];
  const FRAME_SEGS = FRAME.map((p, i) => [...p, ...FRAME[(i + 1) % FRAME.length]]);
  const FR = { x: 126, y: 92, w: 310, h: 220 };
  function inFrame(x, y) {
    if (x < FR.x || x > FR.x + FR.w || y < FR.y || y > FR.y + FR.h) return false;
    let inside = false;
    for (let i = 0, j = FRAME.length - 1; i < FRAME.length; j = i++) {
      const [xi, yi] = FRAME[i], [xj, yj] = FRAME[j];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }
  function pushOutFrame(b) {
    let best = null, bd = 1e9;
    for (const [x1, y1, x2, y2] of FRAME_SEGS) {
      const ex = x2 - x1, ey = y2 - y1, t = Math.max(0, Math.min(1, ((b.x - x1) * ex + (b.y - y1) * ey) / (ex * ex + ey * ey)));
      const qx = x1 + ex * t, qy = y1 + ey * t, d = Math.hypot(b.x - qx, b.y - qy);
      if (d < bd) { bd = d; const L = Math.hypot(ex, ey); best = { qx, qy, nx: ey / L, ny: -ex / L }; }   // 時計回りなので (ey,-ex) が外向き
    }
    b.x = best.qx + best.nx * (BR + 1.6); b.y = best.qy + best.ny * (BR + 1.6);
    const vn = b.vx * best.nx + b.vy * best.ny; if (vn < 0) { b.vx -= 1.3 * vn * best.nx; b.vy -= 1.3 * vn * best.ny; }
  }                         // 役物の外まわり（四角で見たとき）
  const LCD = { x: 158, y: 120, w: 248, h: 168 };                       // 液晶
  const STAGE = [[136, 314], [170, 328], [226, 339], [262, 343], [298, 343], [334, 339], [390, 328], [424, 314]];   // ステージ
  const WARP = { x: 114, y: 236, r: 6 };                                // ワープ入口（左の枠の段）
  const START = { x: CX, y: 488, w: 12, post: 12 };                     // ヘソ（START）。両はしに柱（post）があり、柱の間に来た玉は必ず入る
  const MILL = { x: 82, y: 330, r: 9 };                                 // 風車
  // 普通の入賞口（+2）。左の2つは道の「こぼれ」（穴）の真下
  const POCKETS = [{ x: 124, y: 434, w: 10, hole: true }, { x: 182, y: 454, w: 10, hole: true }, { x: 204, y: 548, w: 13 }];
  const GATE = { x1: 440, x2: 548, y: 330 };                            // ゲート（通ると普図が回る）
  const TULIP = { x: 498, y: 462, r: 13 };                              // 電チュー（開いている時だけ入る）
  const ATT = { x: 392, y: 522, w: 80 };                                // アタッカー（大当たり中だけ開く）
  const OUT = { x: CX, y: 578, w: 64 };                                 // アウト口
  const WARP_P = 0.22;      // ワープの入口にさわった時に入る確率
  const STAGE_DROP = 0.12;   // ステージの真ん中で前へ落ちる確率
  const G = 0.22;
  const FIRE_EVERY = 20;   // 何コマごとに1発打つか（60コマ＝1秒 → 1秒に3発）
  const RAD = Math.PI / 180;
  const angOf = (x, y) => { let a = Math.atan2(y - CY, x - CX) / RAD; if (a < 0) a += 360; return a; };

  // 道釘（ヘソへ向かって下る道。玉がころがる線は見えないレールで、上に釘を並べて見せる）
  const ROAD = [[48, 352], [96, 374], [146, 394], [196, 409], [210, 412]];
  const RAIL_L = ROAD;
  // 道の「こぼれ」：この x の範囲は穴。ゆっくり転がってきた玉は落ち、勢いのある玉は飛び越える
  const HOLES = [[106.5, 122], [162.5, 178]];
  const inHole = x => HOLES.some(([a, b]) => x > a && x < b);
  const SEGS_BASE = [];
  for (let i = 0; i < ROAD.length - 1; i++) {
    const [x1, y1] = ROAD[i], [x2, y2] = ROAD[i + 1], yAt = x => y1 + (y2 - y1) * (x - x1) / (x2 - x1);
    const cuts = [x1]; HOLES.forEach(([a, b]) => { if (a > x1 && a < x2) cuts.push(a); if (b > x1 && b < x2) cuts.push(b); }); cuts.push(x2);
    for (let k = 0; k < cuts.length - 1; k++) { const xa = cuts[k], xb = cuts[k + 1]; if (inHole((xa + xb) / 2)) continue; SEGS_BASE.push([xa, yAt(xa), xb, yAt(xb)]); }
  }
  SEGS_BASE.push([552, 372, 506, 450], [512, 474, 474, 516]);   // 右ルートの道
  const STAGE_SEGS = []; for (let i = 0; i < STAGE.length - 1; i++) STAGE_SEGS.push([...STAGE[i], ...STAGE[i + 1]]);
  const ATT_LID = [392, 527, 472, 515];   // 閉じている時のふた（左へ下がっていて、玉は左へころがり落ちる）

  const segDist2 = (x, y, [x1, y1, x2, y2]) => { const ex = x2 - x1, ey = y2 - y1, t = Math.max(0, Math.min(1, ((x - x1) * ex + (y - y1) * ey) / (ex * ex + ey * ey))); return Math.hypot(x - (x1 + ex * t), y - (y1 + ey * t)); };
  function makePins() {
    const pins = [];
    const add = (x, y) => pins.push({ x, y });
    const line = (x1, y1, x2, y2, n, skip) => { for (let i = 0; i < n; i++) { if (skip && skip.includes(i)) continue; const t = n === 1 ? 0 : i / (n - 1); add(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t); } };
    // ① 役物の左ぞい：段々の枠にそって2列（玉が左の通り道を落ちながら、ワープや風車へ散る）
    line(100, 168, 94, 300, 7, [3]); line(80, 196, 72, 292, 5, [2]);
    // ③ 風車のまわり
    add(MILL.x - 20, MILL.y - 12); add(MILL.x + 20, MILL.y - 14); add(MILL.x + 4, MILL.y + 20);
    // ④ 道釘の上の見た目の釘（ROAD の上に並ぶ）
    // （ころがりは見えないレールなので、ここでは足さない）
    // ⑤ 道の下：こぼれた玉がハカマ（入賞口）へ
    line(56, 404, 150, 430, 6, [2]); line(70, 450, 170, 470, 6, [3]);
    // ⑥ ヘソまわり：命釘・寄り釘・ジャンプ釘
    add(CX - START.post, START.y); add(CX + START.post, START.y);   // ヘソの柱（ここに当たった玉ははじかれる）
    add(CX - 9.6, START.y - 20); add(CX + 9.6, START.y - 20);
    add(CX - 30, START.y - 30); add(CX + 30, START.y - 30); add(CX - 44, START.y - 40); add(CX + 44, START.y - 42);
    add(CX - 22, START.y - 52); add(CX + 22, START.y - 54);
    // ⑦ ステージの下：前に落ちた玉を少し散らす
    [[250, 370], [310, 372], [228, 388], [332, 390], [266, 392], [296, 394]].forEach(([x, y]) => add(x, y));
    // ⑧ 下のハカマ（ヘソより下、左右に広がる釘の列）
    for (let r = 0; r < 4; r++) {
      const y = START.y + 24 + r * 18, n = 9 - r;
      for (let i = 0; i < n; i++) {
        const x = 150 + r * 12 + i * ((260 - r * 24) / (n - 1));
        if (Math.abs(x - CX) < 16 && r < 2) continue;
        if (POCKETS.some(p => Math.abs(x - p.x) < 28 && Math.abs(y - p.y) < 22)) continue;
        if (x > ATT.x - 12) continue;
        add(x, y + (i % 2 ? 4 : 0));
      }
    }
    // ⑨ 役物の右下〜ヘソの右（右へ流れた玉の通り道）
    for (let r = 0; r < 4; r++) for (let i = 0; i < 4; i++) add(348 + i * 22 + (r % 2 ? 11 : 0), 356 + r * 22);
    // ⑩ 右ルート：役物の右ぞいを階段状に下る釘
    for (let r = 0; r < 7; r++) { const y = 150 + r * 24; const x0 = 458 + (r % 2 ? 10 : 0); add(x0, y); if (r % 3 !== 1) add(x0 + 24, y + 6); }
    // 入賞口のまわり
    // 穴の下は、落ちてきた玉の通り道を空けてから、入賞口の両わきに「肩釘」を置く
    for (let i = pins.length - 1; i >= 0; i--) { const q = pins[i]; if (POCKETS.some(pk => pk.hole && Math.abs(q.x - pk.x) < 30 && q.y > pk.y - 52 && q.y < pk.y + 14)) pins.splice(i, 1); }
    POCKETS.forEach(p => { add(p.x - 13, p.y - 11); add(p.x + 13, p.y - 11); if (p.hole) { add(p.x - 24, p.y - 2); add(p.x + 24, p.y - 2); } });
    // ⑪ 足し釘：空いている所に、まわりの釘から20以上はなして置く（すき間が玉より広いので詰まらない）
    const near = (x, y, r) => pins.some(q => Math.hypot(q.x - x, q.y - y) < r);
    const zones = [[60, 170, 492, 566], [312, 392, 432, 548], [186, 246, 356, 398], [236, 330, 548, 572], [150, 230, 440, 476]];
    zones.forEach(([x1, x2, y1, y2]) => {
      for (let y = y1, r = 0; y <= y2; y += 19, r++) for (let x = x1 + (r % 2 ? 11 : 0); x <= x2; x += 22) {
        if (near(x, y, 20)) continue;
        if (POCKETS.some(pk => Math.abs(x - pk.x) < 30 && y > pk.y - 52 && y < pk.y + 14)) continue;
        if (Math.abs(x - START.x) < 36 && y > START.y - 56 && y < START.y + 16) continue;
        if (SEGS_BASE.some(sg => segDist2(x, y, sg) < 16) || STAGE_SEGS.some(sg => segDist2(x, y, sg) < 16)) continue;
        if (x > ATT.x - 16 && y > ATT.y - 34) continue;
        pins.push({ x, y });
      }
    });
    // 外枠の外・外枠ぎりぎりの釘は置かない（玉の通り道をふさがない）
    return pins.filter(p => {
      const d = Math.hypot(p.x - CX, p.y - CY), a = angOf(p.x, p.y);
      if (a >= 90 && d > R - 20) return false;
      if (a > 108 && a < RAIL_A1 + 4 && d > R_IN - 24) return false;   // 打ち出しレールの内側のそば
      if (p.x > 532) return false;
      return true;
    });
  }
  const PINS = makePins();
  PINS.forEach(p => { const h = Math.sin(p.x * 12.9898 + p.y * 78.233) * 43758.5453; p.k = ((h - Math.floor(h)) - 0.5) * 0.3; });   // 釘のくせ（位置から決まる）
  const PIN_ROWS = {}; PINS.forEach(p => { const k = Math.floor(p.y / 20); (PIN_ROWS[k] = PIN_ROWS[k] || []).push(p); });
  // 見た目用：道釘（ROAD の上に並ぶ釘）
  const RAIL_PINS = [];
  for (let i = 0; i < ROAD.length - 1; i++) { const [x1, y1] = ROAD[i], [x2, y2] = ROAD[i + 1], n = Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 11); for (let k = 0; k < n; k++) if (!inHole(x1 + (x2 - x1) * k / n)) RAIL_PINS.push({ x: x1 + (x2 - x1) * k / n, y: y1 + (y2 - y1) * k / n - 3 }); }
  RAIL_PINS.push({ x: ROAD[ROAD.length - 1][0], y: ROAD[ROAD.length - 1][1] - 3 });

  /** 玉を1つ打つ（強さ 0〜1）。最初はレールの上を進む */
  function launch(world, power) {
    world.balls.push({ rail: true, a: RAIL_A0, v: (11.0 + power * 4.6) * (0.99 + Math.random() * 0.02), x: 0, y: 0, vx: 0, vy: 0, slow: 0, age: 0, stageT: 0, id: ++world.seq });
  }
  function collideSeg(b, seg, rest, events) {
    const [x1, y1, x2, y2] = seg, ex = x2 - x1, ey = y2 - y1, L2 = ex * ex + ey * ey;
    const t = Math.max(0, Math.min(1, ((b.x - x1) * ex + (b.y - y1) * ey) / L2));
    const qx = x1 + ex * t, qy = y1 + ey * t, dx = b.x - qx, dy = b.y - qy, d2 = dx * dx + dy * dy, rr = BR + 1.5;
    if (d2 >= rr * rr) return false;
    const d = Math.sqrt(d2) || 0.01, nx = dx / d, ny = dy / d;
    b.x = qx + nx * rr; b.y = qy + ny * rr;
    const vn = b.vx * nx + b.vy * ny; if (vn < 0) { b.vx -= rest * vn * nx; b.vy -= rest * vn * ny; if (-vn > 1.5 && events) events.push(['pin', b]); }
    return true;
  }
  /** 1コマ進める。起きたこと（start/tulip/pocket/att/gate/warp/out）を events に入れる */
  /** 1コマ進める。中では半コマずつ2回計算して、速い玉のすり抜けを減らし、動きをなめらかにする */
  function stepWorld(world, events) { stepSub(world, events, 0.5); stepSub(world, events, 0.5); }
  function stepSub(world, events, dt) {
    for (const b of world.balls) {
      // 打ち出しレールの上
      if (b.rail) {
        b.v += G * Math.cos(b.a * RAD) * dt;
        b.a += b.v * dt / RAIL_R / RAD;
        b.x = CX + Math.cos(b.a * RAD) * RAIL_R; b.y = CY + Math.sin(b.a * RAD) * RAIL_R;
        if (b.a < RAIL_A0 - 4) { b.dead = 'out'; events.push(['out', b]); continue; }   // 届かずに戻ってきた（ファウル）
        if (b.a >= RAIL_A1) { b.rail = false; b.vx = -Math.sin(b.a * RAD) * b.v; b.vy = Math.cos(b.a * RAD) * b.v; }
        continue;
      }
      // 重力と空気のていこう
      b.vy += G * dt; b.vx *= 1 - 0.001 * dt; b.vy *= 1 - 0.0004 * dt;
      const px = b.x, py = b.y;
      b.x += b.vx * dt; b.y += b.vy * dt;
      // 外枠（円）にそってすべる。打ち出しレールの所は内側のレールが壁
      {
        const dx = b.x - CX, dy = b.y - CY, d = Math.hypot(dx, dy), a = angOf(b.x, b.y);
        const lim = (a > 112 && a < RAIL_A1 - 1) ? R_IN - BR : R - BR;
        if (a >= 90 && d > lim) {
          const nx = dx / d, ny = dy / d; b.x = CX + nx * lim; b.y = CY + ny * lim;
          const vn = b.vx * nx + b.vy * ny; if (vn > 0) { b.vx -= vn * nx; b.vy -= vn * ny; }
          b.vx *= 0.997; b.vy *= 0.997;
        }
      }
      // 役物の枠（でこぼこの形）と外枠の右側の壁
      if (inFrame(b.x, b.y)) pushOutFrame(b);   // 速くて枠の中へ入りこんだ玉は外へ戻す
      for (const sg of FRAME_SEGS) collideSeg(b, sg, 1.3);
      if (b.y < FR.y + 30 && b.y > FR.y - 20 && b.x > FR.x + 20 && b.x < FR.x + FR.w - 20) b.vx += (b.x < CX ? -0.03 : 0.03);   // 役物の上から左右へこぼれる
      for (const w of WALLS) collideSeg(b, w, 1.0);
      if (b.x > 546) { b.x = 546; if (b.vx > 0) b.vx = 0; }
      // ワープ入口
      if (!b.warpTried && Math.hypot(b.x - WARP.x, b.y - WARP.y) < WARP.r && (b.warpTried = true) && Math.random() < WARP_P) { b.x = STAGE[1][0] + 4; b.y = STAGE[1][1] - 9; b.vx = 0.6 + Math.random() * 0.9; b.vy = 0; b.onStage = true; events.push(['warp', b]); continue; }
      // ステージ：ころがって真ん中へ。真ん中でゆっくりなら前へ落ちる（ヘソのチャンス）
      for (const s of STAGE_SEGS) collideSeg(b, s, 1.15);
      if (b.onStage || (b.y > 300 && b.y < 340 && b.x > STAGE[0][0] && b.x < STAGE[STAGE.length - 1][0])) {
        b.onStage = b.y < 340;
        // ステージに長くいる玉は、その場で前へこぼれる（つまらないように）
        if (b.onStage) { b.vx *= 1 - 0.007 * dt; if (++b.stageT > 480) { b.y += 12; b.vy = 1; b.vx = (b.x < CX ? -1 : 1) * 0.8; b.onStage = false; b.stageT = 0; } }
        const inMid = Math.abs(b.x - CX) < 14;
        if (inMid && !b.midPass) { b.midPass = true; if (Math.abs(b.vx) < 1.4 && Math.random() < STAGE_DROP) { b.y += 12; b.vy = 1.2; b.vx *= 0.25; b.onStage = false; events.push(['stageDrop', b]); } }
        if (!inMid) b.midPass = false;
      }
      // レール（道釘・右ルート・閉じたアタッカー）
      for (const s of SEGS_BASE) collideSeg(b, s, 1.25, events);
      if (!world.att) collideSeg(b, ATT_LID, 1.2, events);
      // 釘（長く引っかかっている玉は、釘をすり抜けて下へ落とす）
      const k = Math.floor(b.y / 20);
      for (let rk = k - 1; rk <= k + 1 && !b.ghost; rk++) {
        const row = PIN_ROWS[rk]; if (!row) continue;
        for (const p of row) {
          const dx = b.x - p.x, dy = b.y - p.y, d2 = dx * dx + dy * dy, rr = BR + PR;
          if (d2 >= rr * rr) continue;
          const d = Math.sqrt(d2) || 0.01, nx = dx / d, ny = dy / d;
          b.x = p.x + nx * rr; b.y = p.y + ny * rr;
          const vn = b.vx * nx + b.vy * ny;
          if (vn < 0) {
            // はね返り：ゆっくり当たるとよく跳ね、強く当たるほど勢いが吸われる（真ちゅうの釘らしく）
            const e = 0.48 - 0.16 * Math.min(1, -vn / 7);
            b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny;
            // こすれ：釘の表面にそった動きが少し弱まる
            const tx = -ny, ty = nx, vt = b.vx * tx + b.vy * ty; b.vx -= vt * 0.05 * tx; b.vy -= vt * 0.05 * ty;
            // 釘の「くせ」：1本ずつ、ほんの少し曲がっている（毎回同じ）＋小さなゆらぎ
            b.vx += p.k * Math.min(1, -vn / 3) + (Math.random() - 0.5) * 0.22;
            if (-vn > 1.2) events.push(['pin', b]);
          }
          if (ny < -0.6 && Math.abs(b.vx) < 0.5) b.vx += (nx >= 0 ? 0.35 : -0.35) + (Math.random() - 0.5) * 0.2;   // 釘の真上で止まらないよう、横へこぼす
        }
      }
      // 風車：まわっている羽根にはじかれる
      {
        const dx = b.x - MILL.x, dy = b.y - MILL.y, d = Math.hypot(dx, dy), rr = MILL.r + BR;
        if (d < rr) {
          const nx = dx / d, ny = dy / d; b.x = MILL.x + nx * rr; b.y = MILL.y + ny * rr;
          const vn = b.vx * nx + b.vy * ny; if (vn < 0) { b.vx -= 1.3 * vn * nx; b.vy -= 1.3 * vn * ny; }
          b.vx += -ny * 1.3 + (Math.random() - 0.5) * 0.8; b.vy += nx * 1.3; world.millKick = (world.millKick || 0) + 1; events.push(['mill', b]);
        }
      }
      // ゲート（上から下へ通ったら）
      if (py < GATE.y && b.y >= GATE.y && b.x > GATE.x1 && b.x < GATE.x2) events.push(['gate', b]);
      // 入賞口
      if (b.vy > 0 && py < START.y + 2 && b.y >= START.y - 4 && Math.abs(b.x - START.x) < START.post - PR - BR + 1.2) { b.dead = 'start'; events.push(['start', b]); continue; }
      if (world.tulip && Math.hypot(b.x - TULIP.x, b.y - TULIP.y) < TULIP.r) { b.dead = 'tulip'; events.push(['tulip', b]); continue; }
      for (const p of POCKETS) if (b.vy > 0 && Math.abs(b.y - p.y) < 6 && Math.abs(b.x - p.x) < p.w / 2) { b.dead = 'pocket'; events.push(['pocket', b]); break; }
      if (b.dead) continue;
      if (world.att && b.vy > 0 && Math.abs(b.y - ATT.y) < 8 && b.x > ATT.x && b.x < ATT.x + ATT.w) { b.dead = 'att'; events.push(['att', b]); continue; }
      // アウト口（いちばん下の真ん中）
      if ((b.y > OUT.y && Math.abs(b.x - OUT.x) < OUT.w / 2) || b.y > 586 || ++b.age > 4800) { b.dead = 'out'; events.push(['out', b]); continue; }
      // 釘の間に引っかかって止まった玉は、少しゆらして落とす
      if (Math.abs(b.vx) + Math.abs(b.vy) < 0.5) { if (b.age > 840) b.ghost = true; if (++b.slow > 60) { b.vx += (Math.random() - 0.5) * 2.4; b.vy -= 0.8; b.slow = 0; } } else b.slow = 0;
    }
    // 玉どうし（かるく押し合う）
    const bs = world.balls;
    for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) {
      const a = bs[i], c = bs[j]; if (a.dead || c.dead || a.rail || c.rail) continue;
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
  // ラッシュは「ST（回数切り確変）」：ST_SPINS 回転のあいだ P_HIT_KAKU で当たれば、もう一度 ST。
  // 継続率 ＝ 1 −（1 − P_HIT_KAKU）^ST_SPINS ＝ 約80%
  const ST_SPINS = 50;
  const P_HIT = 1 / 120, P_HIT_KAKU = 1 / 32;
  const P_TEXT = '1/120', P_TEXT_KAKU = '1/32';
  const ST_CONT = 1 - Math.pow(1 - P_HIT_KAKU, ST_SPINS);
  const JITAN_BACK = 1 - Math.pow(1 - 1 / 120, 50);   // 時短50回転での引き戻し率（ふだんの確率で）
  const TOTAL_CONT = ST_CONT + (1 - ST_CONT) * JITAN_BACK;   // ST＋時短のトータル継続率
  const pickW = list => { let r = Math.random() * list.reduce((a, q) => a + q[1], 0); for (const [v, w] of list) { r -= w; if (r <= 0) return v; } return list[0][0]; };
  // 抽選の表（説明書の数字もここから計算するので、変えると説明書も自動で変わる）
  const WOLF_RATE = 0.5, WOLF_RATE_KAKU = 0.5;     // 当たりのうち 🐺 の割合（普段：🐺ならSTへ／ST中：🐺なら8R、ほかは4R。ST中の当たりはどれもSTへ）
  const REACH_MISS_RATE = 0.13;                    // ハズレのときにリーチになる割合
  const REACH_HIT = [['wolf', 40], ['saint', 18], ['knight', 12], ['seer', 10], ['fox', 8], ['normal', 8], ['all', 4]];
  const REACH_MISS = [['normal', 50], ['fox', 18], ['seer', 14], ['knight', 10], ['saint', 6], ['wolf', 2]];
  const REACH_KEYS = ['normal', 'fox', 'seer', 'knight', 'saint', 'wolf', 'all'];
  // 保留の色：本物の感覚に近づけて「色が付くのは珍しく、付いたら熱い」。虹は当たり確定
  //   期待度のねらい（普段）：青 約3%／緑 約12%／赤 約40%／金 約75%／虹 100%
  const HOLD_HIT = [['white', 28], ['blue', 12], ['green', 15], ['red', 20], ['gold', 20], ['rainbow', 5]];
  const HOLD_REACH = [['white', 80565], ['blue', 12411], ['green', 4654], ['red', 1939], ['gold', 431]];
  const HOLD_MISS = [['white', 97740], ['blue', 1893], ['green', 367]];
  // 予告（1回の抽選で最大3つまで出る）
  const YK_HIT = { howl: 0.5, glass: 0.4, heart: 0.45, bats: 0.35, step: 0.45, serif: 0.5, cutin: 0.35 };
  const YK_REACH = { howl: 0.12, glass: 0.07, heart: 0.12, bats: 0.15, step: 0.2, serif: 0.25, cutin: 0.1 };
  const YK_MISS = { howl: 0.02, glass: 0.01, heart: 0.02, bats: 0.02, step: 0.03, serif: 0.03, cutin: 0.005 };
  // 予告の「色・段階」：当たりのときほど熱い色・高い段階が出やすい
  const YK_COL = {
    serif: { hit: [['white', 20], ['red', 40], ['gold', 40]], miss: [['white', 85], ['red', 14], ['gold', 1]] },
    cutin: { hit: [['green', 20], ['red', 40], ['gold', 40]], miss: [['green', 80], ['red', 18], ['gold', 2]] },
    step: { hit: [[2, 10], [3, 40], [4, 50]], miss: [[2, 70], [3, 27], [4, 3]] },
  };
  // 擬似連（NEXTで回り直す回数：1＝×2、2＝×3、3＝×4）
  const GIZI_HIT = [[0, 30], [1, 25], [2, 25], [3, 20]], GIZI_REACH = [[0, 70], [1, 20], [2, 8], [3, 2]], GIZI_MISS = [[0, 97], [1, 2.6], [2, 0.4]];
  // 人狼リーチのボタン：色で熱さ、種類（押す・長押し・連打）は演出
  const BTN_HIT = [['yellow', 25], ['red', 35], ['gold', 30], ['rainbow', 10]], BTN_MISS = [['yellow', 75], ['red', 21], ['gold', 4]];
  const BTN_TYPES = [['push', 50], ['long', 25], ['mash', 25]];
  // 先読み（何回転か前から背景がざわつく）と、保留変化（あとから色が変わる）
  const SAKI = { hit: 0.3, reach: 0.05, miss: 0.003 }, HOLD_CHANGE = 0.45;
  // 役物ギミック（枠の満月が落ちてくる）が SPリーチで動く割合
  const GIM = { hit: 0.6, miss: 0.12 };
  // 時短：STが終わったあと、電サポだけ続く。ここで当たれば「引き戻し」
  const JITAN_SPINS = 50;
  const SERIFS = { white: ['今夜は静かだな…', '誰か見てるのか…？'], red: ['今夜は…荒れるぞ', '月が…赤い…！'], gold: ['来るぞ…人狼が来るぞ！！', '満月だ…逃げろ！！'] };
  const RUSH_TITLES = [[20, '🐺 伝説の人狼'], [10, '🌕 満月の覇者'], [5, '⚔️ 騎士の守り'], [3, '🔮 占い師の予言'], [2, '🏘️ 村人の意地']];
  const rushTitle = n => { const t = RUSH_TITLES.find(q => n >= q[0]); return t ? `${t[1]}（${t[0]}連〜）` : ''; };
  const ROUNDS_WOLF = 8, ROUNDS_OTHER = 4, ATT_BALLS = 8, ATT_PAY = 15, START_PAY = 3, TULIP_PAY = 1, POCKET_PAY = 2;
  function draw(kaku) {
    const f = window.Pachinko && window.Pachinko._force;   // テスト用：次の結果を決める
    if (f) { window.Pachinko._force = null; const r = Object.assign({ hit: false, sym: 0, reach: null, hold: 'white', yokoku: [], yc: {}, gizi: 0, btn: null, saki: false, gimmick: false }, f); if (!r.shown) r.shown = r.hold; if (r.reach === 'wolf' && !r.btn) r.btn = { col: 'yellow', type: 'push' }; return r; }
    const hit = Math.random() < (kaku ? P_HIT_KAKU : P_HIT);
    let sym = Math.floor(Math.random() * SYM.length), reach = null;
    if (hit) {
      sym = Math.random() < (kaku ? WOLF_RATE_KAKU : WOLF_RATE) ? WOLF : Math.floor(Math.random() * 6);
      reach = pickW(REACH_HIT);
    } else if (Math.random() < REACH_MISS_RATE) {
      reach = pickW(REACH_MISS);
    }
    const hold = pickW(hit ? HOLD_HIT : reach ? HOLD_REACH : HOLD_MISS);
    const yk = hit ? YK_HIT : reach ? YK_REACH : YK_MISS;
    let yokoku = Object.keys(yk).filter(k => Math.random() < yk[k]);
    while (yokoku.length > 3) yokoku.splice(Math.floor(Math.random() * yokoku.length), 1);
    const yc = {}; yokoku.forEach(k => { if (YK_COL[k]) yc[k] = pickW(YK_COL[k][hit ? 'hit' : 'miss']); });
    const gizi = pickW(hit ? GIZI_HIT : reach ? GIZI_REACH : GIZI_MISS);
    const btn = reach === 'wolf' ? { col: pickW(hit ? BTN_HIT : BTN_MISS), type: pickW(BTN_TYPES) } : null;
    const saki = Math.random() < (hit ? SAKI.hit : reach ? SAKI.reach : SAKI.miss);
    const order = ['white', 'blue', 'green', 'red', 'gold', 'rainbow'], hi = order.indexOf(hold);
    const shown = hi > 0 && Math.random() < HOLD_CHANGE ? order[Math.floor(Math.random() * hi)] : hold;   // 最初は低い色で見せて、あとで変わる
    const gimmick = ['wolf', 'saint', 'knight', 'seer', 'fox'].includes(reach) && Math.random() < (hit ? GIM.hit : GIM.miss);
    return { hit, sym, reach, hold, yokoku, yc, gizi, btn, saki, shown, gimmick };
  }
  /** 説明書用：普段の状態で、それぞれの演出が出た時に大当たりする割合（期待度）と出やすさ */
  function odds() {
    const ph = P_HIT, pr = (1 - P_HIT) * REACH_MISS_RATE, pn = (1 - P_HIT) * (1 - REACH_MISS_RATE);
    const share = (list, key) => { const t = list.reduce((a, q) => a + q[1], 0), e = list.find(q => q[0] === key); return e ? e[1] / t : 0; };
    const reach = {}; REACH_KEYS.forEach(k => { const h = ph * share(REACH_HIT, k), m = pr * share(REACH_MISS, k); reach[k] = { exp: h / (h + m), freq: h + m }; });
    const hold = {}; ['white', 'blue', 'green', 'red', 'gold', 'rainbow'].forEach(k => { const h = ph * share(HOLD_HIT, k), m = pr * share(HOLD_REACH, k) + pn * share(HOLD_MISS, k); hold[k] = { exp: h / (h + m), freq: h + m }; });
    const yk = {}; Object.keys(YK_HIT).forEach(k => { const h = ph * YK_HIT[k], m = pr * YK_REACH[k] + pn * YK_MISS[k]; yk[k] = { exp: h / (h + m), freq: h + m };
      if (YK_COL[k]) { yk[k].col = {}; YK_COL[k].hit.forEach(([c2]) => { const hc = h * share(YK_COL[k].hit, c2), mc = m * share(YK_COL[k].miss, c2); yk[k].col[c2] = hc / (hc + mc); }); } });
    const gizi = {}; [1, 2, 3].forEach(k => { const h = ph * share(GIZI_HIT, k), m = pr * share(GIZI_REACH, k) + pn * share(GIZI_MISS, k); gizi[k] = { exp: h / (h + m), freq: h + m }; });
    const hW = ph * share(REACH_HIT, 'wolf'), mW = pr * share(REACH_MISS, 'wolf'), btn = {};
    ['yellow', 'red', 'gold', 'rainbow'].forEach(k => { const h = hW * share(BTN_HIT, k), m = mW * share(BTN_MISS, k); btn[k] = h / (h + m); });
    const saki = ph * SAKI.hit / (ph * SAKI.hit + pr * SAKI.reach + pn * SAKI.miss);
    return { reach, hold, yk, reachAll: ph + pr, gizi, btn, saki };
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
    gizi(n) { [N(76), N(81), N(86)].slice(0, Math.min(3, n)).forEach((f, i) => tone({ freq: f, type: 'square', start: i * 0.05, dur: 0.25, vol: 0.09 })); noise({ dur: 0.3, vol: 0.18, filter: 'bandpass', freq: 1200, to: 5000, q: 2 }); if (n >= 4) tone({ freq: 80, to: 40, type: 'sine', dur: 0.8, vol: 0.4 }); },
    holdChange() { [N(84), N(88), N(91), N(96)].forEach((f, i) => tone({ freq: f, type: 'triangle', start: i * 0.04, dur: 0.18, vol: 0.09 })); },
    btnAppear(col) { tone({ freq: col === 'gold' ? 1200 : 700, to: col === 'gold' ? 3200 : 2000, type: 'sawtooth', dur: 0.3, vol: 0.1 }); if (col === 'rainbow') SND.rainbow(); },
    gimmick() { tone({ freq: 140, to: 60, type: 'square', dur: 0.15, vol: 0.18 }); noise({ dur: 0.12, vol: 0.25, filter: 'lowpass', freq: 900 }); tone({ freq: 300, to: 1500, type: 'sawtooth', start: 0.18, dur: 0.6, vol: 0.08 }); },
    bats() { for (let i = 0; i < 14; i++) noise({ start: i * 0.06, dur: 0.05, vol: 0.12, filter: 'bandpass', freq: 900 + Math.random() * 900, q: 3 }); },
    step(i) { tone({ freq: N(72 + i * 4), type: 'square', dur: 0.14, vol: 0.09 }); tone({ freq: N(84 + i * 4), type: 'triangle', dur: 0.2, vol: 0.06 }); if (i >= 3) { tone({ freq: 90, to: 40, type: 'sine', dur: 0.6, vol: 0.4 }); } },
    serif(col) { const b = col === 'gold' ? 84 : col === 'red' ? 79 : 72; [b, b + 4, b + 7].forEach((n, i) => tone({ freq: N(n), type: 'sine', start: i * 0.07, dur: 0.35, vol: col === 'white' ? 0.05 : 0.1 })); },
    cutin(col) { noise({ dur: 0.25, vol: 0.3, filter: 'highpass', freq: 1500, to: 6000 }); tone({ freq: col === 'gold' ? 220 : 160, to: 60, type: 'sawtooth', start: 0.15, dur: 0.45, vol: col === 'green' ? 0.08 : 0.16 }); if (col === 'gold') setTimeout(() => LW('howl'), 250); },
    mystic() { [N(69), N(72), N(76), N(81), N(84), N(88)].forEach((f, i) => tone({ freq: f, type: 'sine', start: i * 0.12, dur: 0.8, vol: 0.06 })); },
    clash() { noise({ dur: 0.18, vol: 0.35, filter: 'highpass', freq: 3000 }); [2400, 3200, 4100].forEach(f => tone({ freq: f, to: f * 0.9, type: 'square', dur: 0.25, vol: 0.04 })); },
    firework() { tone({ freq: 400, to: 1200, type: 'sine', dur: 0.25, vol: 0.05 }); noise({ start: 0.25, dur: 0.35, vol: 0.22, filter: 'lowpass', freq: 1800, to: 200 }); for (let i = 0; i < 8; i++) noise({ start: 0.35 + Math.random() * 0.4, dur: 0.03, vol: 0.08, filter: 'highpass', freq: 5000 }); },
    tulip() { [N(84), N(88), N(91)].forEach((f, i) => tone({ freq: f, type: 'square', start: i * 0.05, dur: 0.1, vol: 0.06 })); },
    gate() { tone({ freq: 2400, type: 'triangle', dur: 0.05, vol: 0.05 }); },
    warp() { tone({ freq: 300, to: 1800, type: 'sine', dur: 0.35, vol: 0.12 }); tone({ freq: 600, to: 2600, type: 'triangle', start: 0.05, dur: 0.3, vol: 0.06 }); },
    drop() { tone({ freq: 1400, to: 700, type: 'triangle', dur: 0.18, vol: 0.08 }); },
    rainbow() { [N(72), N(76), N(79), N(84), N(88), N(91), N(96)].forEach((f, i) => { tone({ freq: f, type: 'triangle', start: i * 0.06, dur: 0.5, vol: 0.12 }); tone({ freq: f * 2, type: 'sine', start: i * 0.06, dur: 0.4, vol: 0.05 }); }); noise({ start: 0.4, dur: 0.8, vol: 0.12, filter: 'highpass', freq: 6000 }); },
    hold(c) { if (c === 'rainbow') { SND.rainbow(); setTimeout(() => { try { LwAudio.sfx('howl'); } catch (e) { /* 無視 */ } }, 300); return; } const f = { white: 1200, blue: 1500, green: 1800, red: 2200, gold: 2800 }[c] || 1200; tone({ freq: f, to: f * 1.5, type: 'triangle', dur: 0.12, vol: c === 'white' ? 0.05 : 0.12 }); if (c === 'gold') setTimeout(() => { try { LwAudio.sfx('howl'); } catch (e) { /* 無視 */ } }, 100); },
  };
  const LW = n => { try { window.LwAudio && LwAudio.sfx(n); } catch (e) { /* 無視 */ } };

  /* ST・大当たり中の曲（16分音符のくり返し） */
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
#pc-ov canvas{height:min(84vh,1200px,calc((100vw - 310px) * ${BH} / ${BW}));aspect-ratio:${BW}/${BH};display:block;touch-action:none}
#pc-ov .side{width:240px;display:flex;flex-direction:column;gap:12px;max-height:calc(calc(100vh / var(--z, 1)) - 70px);overflow-y:auto;overflow-x:hidden;scrollbar-width:thin;padding-right:2px}
#pc-ov .side>*{flex-shrink:0}
@media (max-height:860px){#pc-ov .side{gap:8px}#pc-ov .card{padding:8px 12px}#pc-ov .big{font-size:26px}#pc-ov .prob .pv b{font-size:22px}#pc-ov .fire{padding:10px}}
#pc-ov.rush .help{display:none}
#pc-ov .card{background:linear-gradient(180deg,#1a1e48,#11132e);border:1px solid #343a7c;border-radius:14px;padding:12px 14px}
#pc-ov .card small{color:#9aa3d8;font-size:12px}
#pc-ov .big{font-size:32px;font-weight:900;line-height:1.15}
#pc-ov .kaku{display:none;text-align:center;font-weight:900;background:linear-gradient(90deg,#5a0a18,#b8283a);border-color:#ff5a6a;box-shadow:0 0 22px rgba(255,60,80,.55);animation:pcPulse 1.2s infinite alternate}
#pc-ov .kaku.on{display:block}
@keyframes pcPulse{from{box-shadow:0 0 10px rgba(255,60,80,.4)}to{box-shadow:0 0 30px rgba(255,60,80,.9)}}
#pc-ov input[type=range]{width:100%;accent-color:#ffd56a}
#pc-ov .fire{padding:14px;border-radius:999px;border:0;background:linear-gradient(90deg,#5b6cff,#a35bff);color:#fff;font:inherit;font-weight:900;font-size:16px;cursor:pointer;box-shadow:0 4px 0 #3a2a8a}
#pc-ov .fire.on{transform:translateY(2px);box-shadow:0 2px 0 #3a2a8a;filter:brightness(1.2)}
#pc-ov .prob{text-align:center;padding:8px 14px}
#pc-ov .data{text-align:center;padding:8px 10px}#pc-ov .data small{color:#9aa3d8}#pc-ov .data div{font-size:13px}#pc-ov .data b{font-size:17px;color:#9fe8ff}
#pc-ov .data button{margin-left:6px;padding:3px 9px;border-radius:999px;border:1px solid #4a51a0;background:#14173a;color:#cfd3ff;font:inherit;font-size:11.5px;cursor:pointer}
#pc-ov .dc .big2{display:flex;gap:10px;justify-content:space-between;margin:8px 0 12px}#pc-ov .dc .big2 div{flex:1;background:#0c0f2a;border:1px solid #2c3170;border-radius:12px;padding:8px;text-align:center}
#pc-ov .dc .big2 b{display:block;font-size:24px;color:#ffd56a}#pc-ov .dc .big2 small{color:#9aa3d8;font-size:11.5px}
#pc-ov .dc .hist{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0 12px}#pc-ov .dc .hist span{padding:4px 8px;border-radius:8px;font-size:12px;font-weight:800;background:#1c2052}
#pc-ov .dc .hist span.w{background:linear-gradient(180deg,#8a1020,#4a0410)}#pc-ov .dc .hist span.s{outline:2px solid #ffd56a}
#pc-ov .rec{display:none;text-align:center;background:linear-gradient(180deg,#2a1e08,#120c02);border-color:#c8962f;box-shadow:0 0 14px rgba(255,190,80,.3)}
#pc-ov .rec.on{display:block}
#pc-ov .rec small{color:#e8c46a}#pc-ov .rec div{font-size:13px;margin-top:2px}#pc-ov .rec b{font-size:18px;color:#ffd56a}
#pc-ov .rres{position:absolute;inset:0;z-index:5;display:flex;align-items:center;justify-content:center;background:rgba(5,4,15,.5);cursor:pointer}
#pc-ov .rres .bx{position:relative;width:min(500px,90vw);padding:20px 24px 22px;border-radius:20px;background:linear-gradient(180deg,#2a0c18,#10040a);border:3px solid #d8b04a;box-shadow:0 0 40px rgba(255,190,80,.5);text-align:center;color:#fff;animation:pcPop .35s ease-out}
@keyframes pcPop{from{transform:scale(.6);opacity:0}to{transform:scale(1);opacity:1}}
#pc-ov .rres .rt{font-size:15px;letter-spacing:.35em;color:#e8c46a;font-weight:900}
#pc-ov .rres .rttl{font-size:21px;font-weight:900;color:#ffe48a;margin:2px 0 8px}
#pc-ov .rres .ren{font-size:86px;font-weight:900;line-height:1;color:#fff;-webkit-text-stroke:3px #a8000a;text-shadow:0 0 20px #ff4a00,0 5px 0 #4a0000}
#pc-ov .rres .ren span{font-size:40px}
#pc-ov .rres .tot{font-size:30px;font-weight:900;color:#ffd56a;margin:8px 0 6px}
#pc-ov .rres .br{display:flex;justify-content:center;gap:16px;flex-wrap:wrap;font-size:14px;color:#ffe0c0;margin-bottom:10px}
#pc-ov .rres .name{display:inline-block;padding:6px 18px;border-radius:999px;background:linear-gradient(90deg,#5a1a8a,#a83a5a);font-weight:900;font-size:16px}
#pc-ov .rres .best{position:absolute;right:-16px;top:-18px;transform:rotate(10deg);background:linear-gradient(135deg,#ff3a4a,#ffb800);font-weight:900;font-size:16px;padding:8px 14px;border-radius:12px;border:2px solid #fff;animation:pcBlink .6s infinite alternate}
@keyframes pcBlink{from{filter:brightness(.9)}to{filter:brightness(1.3)}}
#pc-ov .rres .hint{font-size:11px;color:#a89ab8;margin-top:10px}
#pc-ov .prob .pv b{font-size:28px;font-weight:900;color:#ffd56a;letter-spacing:.04em}
#pc-ov .prob .pv span{display:block;font-size:11.5px;color:#ffb0b8;font-weight:700}
#pc-ov .prob.k{background:linear-gradient(180deg,#5a0a18,#2a0410);border-color:#ff5a6a}
#pc-ov .man{padding:10px;border-radius:12px;border:1px solid #4a51a0;background:#14173a;color:#dfe3ff;font:inherit;font-weight:800;font-size:13px;cursor:pointer}
#pc-ov .man:hover{background:#1c2052}
#pc-ov .manual{position:absolute;inset:0;z-index:6;background:rgba(4,5,18,.88);display:flex;align-items:center;justify-content:center}
#pc-ov .manual .bx{width:min(760px,94vw);max-height:88vh;overflow:auto;background:linear-gradient(180deg,#171a42,#0e102a);border:1px solid #4a51a0;border-radius:18px;padding:22px 26px;color:#e6e8ff;line-height:1.7;font-size:14px}
#pc-ov .manual h3{margin:0 0 4px;font-size:22px;color:#ffd56a}
#pc-ov .manual h4{margin:18px 0 6px;font-size:16px;color:#ffd56a;border-bottom:1px solid #343a7c;padding-bottom:3px}
#pc-ov .manual table{width:100%;border-collapse:collapse;font-size:13.5px}
#pc-ov .manual td,#pc-ov .manual th{border-bottom:1px solid #262a5c;padding:5px 6px;text-align:left}
#pc-ov .manual th{color:#9aa3d8;font-weight:700}
#pc-ov .manual td.n,#pc-ov .manual th.n{text-align:right;white-space:nowrap}
#pc-ov .manual td.n{font-weight:800}
#pc-ov .manual .note{color:#9aa3d8;font-size:12px}
#pc-ov .manual .cl{position:sticky;top:0;float:right;width:36px;height:36px;border-radius:50%;border:1px solid #4a51a0;background:#14173a;color:#cfd3ff;font-size:16px;cursor:pointer}
#pc-ov .help{font-size:11.5px;color:#8a92c8;line-height:1.6}
#pc-ov .res{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(5,6,20,.8);z-index:4}
#pc-ov .res .bx{background:linear-gradient(180deg,#1a1e48,#11132e);border:1px solid #4a51a0;border-radius:18px;padding:26px 34px;text-align:center}
#pc-ov .res button{margin:14px 6px 0;padding:11px 22px;border-radius:999px;border:1px solid #4a51a0;background:#1c2052;color:#eef;font:inherit;font-weight:800;cursor:pointer}
#pc-ov .res button.pri{background:linear-gradient(90deg,#5b6cff,#a35bff);border-color:transparent}
@media (min-height:1000px) and (min-width:1500px){#pc-ov .side{zoom:1.22}}
@media (min-height:1300px) and (min-width:2000px){#pc-ov .side{zoom:1.5}}
@media (max-height:660px){#pc-ov .side{gap:6px}#pc-ov .card{padding:6px 10px}#pc-ov #pc-hint,#pc-ov #pc-sub,#pc-ov .prob small{display:none}#pc-ov .big{font-size:22px}#pc-ov .prob .pv b{font-size:19px}#pc-ov .fire{padding:8px;font-size:14px}#pc-ov .man{padding:6px}#pc-ov .kaku br+span+br+span{display:none}}
@media (max-width:820px){#pc-ov{align-items:flex-start;overflow-y:auto}#pc-ov .wrap{flex-direction:column;gap:8px;margin:60px 0 20px}#pc-ov .side{max-height:none;overflow:visible}#pc-ov canvas{height:min(62vh,560px)}#pc-ov .side{width:min(92vw,560px);flex-direction:row;flex-wrap:wrap}#pc-ov .side>*{flex:1 1 40%}#pc-ov .help{display:none}}

@media (orientation:landscape) and (max-height:500px){#pc-ov{align-items:center;overflow:hidden}#pc-ov .ttl{font-size:14px;top:6px}#pc-ov .wrap{flex-direction:row;gap:12px;margin:22px 0 0}#pc-ov canvas{height:min(calc(calc(100vh / var(--z, 1)) - 34px),calc((100vw - 250px) * ${BH} / ${BW}))}#pc-ov .side{width:220px;max-height:calc(calc(100vh / var(--z, 1)) - 34px);overflow-y:auto;flex-direction:column;flex-wrap:nowrap;gap:6px}#pc-ov .side>*{flex:0 0 auto}#pc-ov .help{display:none}}
`;
  let ov = null, S = null;   // S：遊んでいる間の状態
  const calm = () => document.documentElement.classList.contains('lw-calm');

  function open() {
    if (ov) return;
    if (!document.getElementById('pc-css')) { const s = document.createElement('style'); s.id = 'pc-css'; s.textContent = CSS; document.head.appendChild(s); }
    ov = document.createElement('div'); ov.id = 'pc-ov';
    ov.innerHTML = `<button class="x" aria-label="閉じる">✕</button><div class="ttl">🎰 人狼パチンコ</div>
      <div class="wrap"><canvas></canvas><div class="side">
        <div class="card prob" id="pc-prob"><small>大当たり確率</small><div class="pv"><b id="pc-pv">${P_TEXT}</b><span id="pc-pk"></span></div></div>
        <div class="card"><small>持ち玉</small><div class="big"><span id="pc-balls">1,000</span><span style="font-size:15px"> 発</span></div><small id="pc-sub">大当たり 0回 ／ 0回転</small></div>
        <div class="card kaku" id="pc-kaku"><span id="pc-kttl" style="font-size:13px">🌕 ブラッドムーンラッシュ</span><br><span style="font-size:20px;font-weight:900" id="pc-stleft"></span><br><span style="font-size:11px;font-weight:600">当たれば継続！ 右打ち</span></div>
        <div class="card data" id="pc-data"><small>📊 データ</small><div><b id="pc-dnow">0</b>回転 ／ 大当たり <b id="pc-dhit">0</b>回 <button id="pc-dbtn">くわしく</button></div></div>
        <div class="card rec" id="pc-rec"><small>🏆 この台での最高記録</small><div>最高 <b id="pc-bren">0</b>連 ／ 最高TOTAL <b id="pc-btot">+0</b>発</div></div>
        <div class="card"><small>ハンドル（打ち出しの強さ）</small><div style="display:flex;align-items:center;gap:8px;margin-top:4px"><input type="range" id="pc-pow" min="0" max="100" value="55"><b id="pc-powv" style="min-width:42px;text-align:right">55%</b></div>
          <small id="pc-hint">40～70%＝左（START）・90%〜＝右打ち</small></div>
        <button class="fire" id="pc-fire">押している間 打つ</button>
        <button class="man" id="pc-man">📖 説明書（スペック・期待度）</button>
        <div class="help">スペース・エンター長押しで打つ ／ ↑↓ でハンドル<br>真ん中の START・右の電チューで抽選<br>WARP に入るとステージへ<br>保留の色：白→青→緑→赤→金→虹（確定）<br>🐺 がそろうと ST！ 大当たり・ST中は右打ち<br>Esc または ✕ で閉じる</div>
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

  /** carry があれば「続きから」：記録（最高連チャン・最高TOTAL・大当たり回数・回転数）を引き継いで持ち玉1,000発から */
  function start(carry) {
    if (S) S.stop();
    const cv = ov.querySelector('canvas'), dpr = Math.min(3, Math.max(1, (window.devicePixelRatio || 1) * Math.max(1, (ov.querySelector('canvas').getBoundingClientRect().height || 0) / BH)));
    cv.width = BW * dpr; cv.height = BH * dpr; const c = cv.getContext('2d'); c.scale(dpr, dpr);
    const $ = id => ov.querySelector('#' + id);
    const st = {
      world: { balls: [], seq: 0, tulip: false, att: false },
      fz: { until: 0, queue: 0, lastHit: false }, stLeft: 0, jitan: 0, rush: null, bestRen: 0, bestTot: 0, gim: null, hist: [], slump: [], sinceHit: 0, tulipUntil: 0, tulipCount: 0, warpFx: 0, fzFx: 0, basePow: null,
      balls: 1000, best: 1000, hits: 0, spins: 0, kaku: false, refills: 0,
      holds: [], spin: null, bonus: null, last: [0, 3, 5], firing: false, fireT: 0, pow: 0.55,
      t: 0, raf: 0, lastT: performance.now(), acc: 0, over: false, pinSnd: 0, flash: 0, shake: 0, fx: [], confetti: [],
    };
    S = st;
    if (carry) Object.assign(st, carry);
    const fmt = n => n.toLocaleString('ja-JP');
    const ui = () => { $('pc-dnow').textContent = st.sinceHit; $('pc-dhit').textContent = st.hits;
      const jt = st.jitan > 0 && !st.kaku; $('pc-kaku').classList.toggle('on', st.kaku || jt); if (ov) ov.classList.toggle('rush', !!(st.kaku || jt));   // ブラッドムーン（ST・時短）中は下の説明文を隠す
      $('pc-kaku').firstChild.textContent = jt ? '⏱ 時短・引き戻しチャンス' : '🌕 ST・ブラッドムーンラッシュ';
      $('pc-pv').textContent = st.kaku ? P_TEXT_KAKU : P_TEXT; $('pc-pk').textContent = st.kaku ? 'ST中（ふだんは ' + P_TEXT + '）' : ''; $('pc-stleft').textContent = st.kaku ? `ST 残り ${st.stLeft} 回転` : (st.jitan > 0 ? `時短 残り ${st.jitan} 回転` : ''); $('pc-prob').classList.toggle('k', st.kaku); if (st.jitan > 0 && !st.kaku) $('pc-pk').textContent = '時短中（電サポで右打ち）'; $('pc-balls').textContent = fmt(st.balls); $('pc-sub').textContent = `大当たり ${st.hits}回 ／ ${st.spins}回転${st.refills ? ` ／ 補充${st.refills}回` : ''}`; };
    const setPow = v => { st.pow = Math.max(0, Math.min(1, v)); $('pc-pow').value = Math.round(st.pow * 100); $('pc-powv').textContent = Math.round(st.pow * 100) + '%'; };
    $('pc-pow').oninput = e => setPow(e.target.value / 100);
    $('pc-man').onclick = () => openManual();
    $('pc-dbtn').onclick = () => openData();
    const fireBtn = $('pc-fire');
    const fireOn = () => { if (!st.firing) st.tapShot = true; st.firing = true; fireBtn.classList.add('on'); audio(); };
    const fireOff = () => { st.firing = false; fireBtn.classList.remove('on'); };
    fireBtn.onpointerdown = e => { e.preventDefault(); fireOn(); };
    const onUp = () => fireOff();
    window.addEventListener('pointerup', onUp); window.addEventListener('pointercancel', onUp);
    const kd = e => {
      if (!ov) return;
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); const m = ov.querySelector('.manual'); if (m) m.remove(); else close(); return; }
      if (ov.querySelector('.manual')) return;   // 説明書を読んでいる間は打たない
      if (e.code === 'Space' || e.key === 'Enter') { e.preventDefault(); if (st.spin && st.spin.pushWait) { if (!e.repeat) btnDown(); return; } fireOn(); }
      else if (e.key === 'ArrowUp' || e.key === 'ArrowRight') { e.preventDefault(); setPow(st.pow + 0.02); }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') { e.preventDefault(); setPow(st.pow - 0.02); }
    };
    const ku = e => { if (e.code === 'Space' || e.key === 'Enter') { fireOff(); btnUp(); } };
    document.addEventListener('keydown', kd, true); document.addEventListener('keyup', ku, true);
    // 液晶の PUSH ボタンをクリック
    const cvDown = e => {
      if (!(st.spin && st.spin.pushWait)) return;
      const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) * BW / r.width, y = (e.clientY - r.top) * BH / r.height;
      if (Math.hypot(x - CX, y - (LCD.y + LCD.h - 52)) < 60) btnDown();
    };
    window.addEventListener('pointerup', () => btnUp());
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

    /* ── データカウンター ── */
    function openData() {
      fireOff();
      const el = document.createElement('div'); el.className = 'manual dc';
      const hist = st.hist.slice(0, 12).map(h => `<span class="${h.wolf ? 'w' : ''} ${h.st ? 's' : ''}">${h.back ? '⏱' : h.st ? '🔁' : '🎯'} ${h.n}回転 ${h.wolf ? '🐺' : '🎉'}</span>`).join('') || '<span>まだ大当たりはありません</span>';
      el.innerHTML = `<div class="bx"><button class="cl" aria-label="閉じる">✕</button><h3>📊 データカウンター</h3>
        <div class="big2"><div><b>${st.sinceHit}</b><small>今の回転数</small></div><div><b>${st.spins}</b><small>総回転数</small></div><div><b>${st.hits}</b><small>大当たり回数</small></div><div><b>${fmt(st.best)}</b><small>最高持ち玉</small></div></div>
        <h4>🕘 大当たり履歴（新しい順）</h4><div class="hist">${hist}</div><div class="note">🎯 普段の当たり ／ 🔁 ST中 ／ ⏱ 時短中（引き戻し）。🐺＝人狼BONUS、🎉＝BONUS。金のふちはラッシュ中の当たり。数字は当たるまでの回転数。</div>
        <h4>📈 スランプグラフ（持ち玉の増え減り）</h4><canvas width="680" height="220" style="width:100%;height:auto;aspect-ratio:680/220;background:#0a0c22;border-radius:10px;border:1px solid #2c3170"></canvas>
        <div class="note">横＝回転数、縦＝持ち玉。点線は最初の1,000発。</div></div>`;
      ov.appendChild(el);
      el.querySelector('.cl').onclick = () => el.remove();
      el.addEventListener('pointerdown', e => { if (e.target === el) el.remove(); });
      const g = el.querySelector('canvas').getContext('2d'), W2 = 680, H2 = 220, d = st.slump.concat([st.balls]);
      const mx = Math.max(1200, ...d), mn = Math.min(0, ...d), X = i => 30 + i / Math.max(1, d.length - 1) * (W2 - 40), Y = v => H2 - 20 - (v - mn) / (mx - mn) * (H2 - 40);
      g.strokeStyle = '#2c3170'; g.lineWidth = 1; for (let k = 0; k <= 4; k++) { const v = mn + (mx - mn) * k / 4; g.beginPath(); g.moveTo(30, Y(v)); g.lineTo(W2 - 10, Y(v)); g.stroke(); g.fillStyle = '#7d85bf'; g.font = '11px sans-serif'; g.fillText(Math.round(v), 2, Y(v) + 4); }
      g.setLineDash([5, 4]); g.strokeStyle = '#9aa3d8'; g.beginPath(); g.moveTo(30, Y(1000)); g.lineTo(W2 - 10, Y(1000)); g.stroke(); g.setLineDash([]);
      g.strokeStyle = '#ffd56a'; g.lineWidth = 2.5; g.beginPath(); d.forEach((v, i) => i ? g.lineTo(X(i), Y(v)) : g.moveTo(X(i), Y(v))); g.stroke();
    }

    /* ── 説明書 ── */
    function openManual() {
      fireOff();
      const o = odds(), pct = v => (v * 100 >= 10 ? Math.round(v * 100) : (v * 100).toFixed(1)) + '%';
      const per = v => '約1/' + Math.max(1, Math.round(1 / v));
      const HN = { white: '⚪ 白', blue: '🔵 青', green: '🟢 緑', red: '🔴 赤', gold: '🟡 金（遠吠え付き）', rainbow: '🌈 虹（当たり確定！）' };
      const RN = { normal: 'ノーマルリーチ', fox: '🦊 妖狐リーチ', seer: '🔮 占い師リーチ', knight: '⚔️ 騎士リーチ', saint: '👸 聖女リーチ', wolf: '🐺 人狼リーチ（PUSHボタン）', all: '🌈 全回転リーチ' };
      const YN = { howl: '🌕 遠吠え予告', glass: '💥 ガラス割れ予告', heart: '❤️ 心臓の鼓動予告', bats: '🦇 群予告（コウモリ）', step: '📶 ステップアップ予告', serif: '💬 セリフ予告', cutin: '⚡ カットイン予告' };
      const CN = { white: '白', red: '赤', gold: '金', green: '緑' };
      const colNote = k => o.yk[k].col ? '<br><span class="note">' + Object.entries(o.yk[k].col).map(([c2, v]) => (k === 'step' ? 'STEP' + c2 : CN[c2]) + ' ' + pct(v)).join('・') + '</span>' : '';
      const payWolf = ROUNDS_WOLF * ATT_BALLS * ATT_PAY, payOther = ROUNDS_OTHER * ATT_BALLS * ATT_PAY;
      const stPay = WOLF_RATE_KAKU * payWolf + (1 - WOLF_RATE_KAKU) * payOther, rushHits = 1 / (1 - TOTAL_CONT), rushPay = Math.round(TOTAL_CONT / (1 - TOTAL_CONT) * stPay);
      const row = (a, b, c) => `<tr><td>${a}</td><td class="n">${b}</td>${c != null ? `<td class="n">${c}</td>` : ''}</tr>`;
      const el = document.createElement('div'); el.className = 'manual';
      el.innerHTML = `<div class="bx"><button class="cl" aria-label="閉じる">✕</button>
        <h3>📖 人狼パチンコ 説明書</h3><div class="note">数字はゲームの中の抽選の表から計算した値です。期待度＝その演出が出たときに大当たりする割合（普段の状態の値）。</div>
        <h4>🎰 台のスペック</h4><table>
          ${row('大当たり確率（普段）', P_TEXT)}${row('大当たり確率（ST中）', P_TEXT_KAKU)}
          ${row('ST（ラッシュ）に入る率', pct(WOLF_RATE))}${row('ST回数', ST_SPINS + '回転')}${row('ST継続率（' + ST_SPINS + '回転のうちに当たる率）', '約' + pct(ST_CONT))}${row('時短（STのあと）', JITAN_SPINS + '回転・引き戻し率 約' + pct(JITAN_BACK))}${row('トータル継続率（ST＋時短）', '約' + pct(TOTAL_CONT))}
          ${row('🐺 人狼BONUS', `${ROUNDS_WOLF}ラウンド × ${ATT_BALLS}球 × ${ATT_PAY}発 ＝ 約${fmt(payWolf)}発`)}
          ${row('🎉 BONUS', `${ROUNDS_OTHER}ラウンド × ${ATT_BALLS}球 × ${ATT_PAY}発 ＝ 約${fmt(payOther)}発`)}
          ${row('ラッシュ1回の当たり回数（平均・ST＋時短・最初の当たりを入れて）', `約${rushHits.toFixed(1)}回`)}${row('ラッシュ中に増える玉（平均）', `約${fmt(rushPay)}発`)}
          ${row('最初の持ち玉', '1,000発')}</table>
        <h4>🕹️ 遊び方</h4>
        <div>・スペース／エンター長押し（またはボタン）で打つ（1秒に約3発）。↑↓ でハンドル。<br>
        ・<b>左打ち（ハンドル40〜70%）</b>：風車・道釘・WARP を通って真ん中の <b>START（ヘソ）</b>へ。入ると <b>+${START_PAY}発</b>・抽選1回。<br>
        ・<b>右打ち（90〜100%）</b>：GATE を通ると普図が回り、当たると <b>電チュー</b>が開く（入ると +${TULIP_PAY}発・抽選1回）。その下が <b>アタッカー</b>（大当たり中だけ開く。1球 +${ATT_PAY}発）。<br>
        ・青い入賞口は +${POCKET_PAY}発（抽選はなし）。WARP に入るとステージへ出て、真ん中から落ちるとヘソのチャンス。<br>
        ・抽選は入った瞬間に決まり、<b>保留</b>として最大4つまでたまる。<br>
        ・大当たり中とST中は自動で右打ち（100%）になる。ST中は電サポで電チューがよく開く。</div>
        <h4>🟡 保留の色</h4><table><tr><th>色</th><th class="n">期待度</th><th class="n">出やすさ</th></tr>
          ${['white', 'blue', 'green', 'red', 'gold', 'rainbow'].map(k => row(HN[k], k === 'rainbow' ? '100%' : pct(o.hold[k].exp), k === 'white' ? 'ほとんどの保留' : per(o.hold[k].freq) + '個')).join('')}</table>
        <h4>⚡ 予告演出</h4><table><tr><th>予告</th><th class="n">期待度</th><th class="n">出やすさ</th></tr>
          ${Object.keys(YK_HIT).map(k => row(YN[k] + colNote(k), pct(o.yk[k].exp), per(o.yk[k].freq) + '回転')).join('')}</table>
        <div class="note">予告は1回転で最大3つまで。いくつも重なると期待度はさらにアップ。セリフ・カットインは色、ステップアップは段階で熱さが変わる（下の小さい数字）。</div>
        <h4>🔁 擬似連（NEXTで回り直す）</h4><table><tr><th>回数</th><th class="n">期待度</th><th class="n">出やすさ</th></tr>
          ${[1, 2, 3].map(k => row('NEXT ×' + (k + 1), pct(o.gizi[k].exp), per(o.gizi[k].freq) + '回転')).join('')}</table>
        <h4>🟡 先読み・保留変化</h4><div>保留の色は、あとから本当の色へ変わることがある（保留変化）。液晶が紫にざわつく「先読み」は、保留の中に熱いものがあるサイン（期待度 約${pct(o.saki)}）。</div>
        <h4>🌕 役物ギミック</h4><div>枠の上の満月が光りながら落ちてくると、熱い合図。SPリーチで動けば期待度アップ（当たりなら約${Math.round(GIM.hit * 100)}%、ハズレは約${Math.round(GIM.miss * 100)}%で動く）。大当たり・虹保留では必ず動く。</div>
        <h4>🔘 人狼リーチのボタン</h4><table><tr><th>色</th><th class="n">人狼リーチでの期待度</th></tr>
          ${[['yellow', '🟡 黄'], ['red', '🔴 赤'], ['gold', '🥇 金'], ['rainbow', '🌈 虹（確定）']].map(([k, n2]) => row(n2, k === 'rainbow' ? '100%' : pct(o.btn[k]))).join('')}</table>
        <div class="note">ボタンの種類は「押せ」「長押し」「連打」の3つ（種類で熱さは変わらない）。</div>
        <h4>🔥 リーチ</h4><table><tr><th>リーチ</th><th class="n">期待度</th><th class="n">出やすさ</th></tr>
          ${REACH_KEYS.map(k => row(RN[k], k === 'all' ? '100%（出たら当たり）' : pct(o.reach[k].exp), per(o.reach[k].freq) + '回転')).join('')}</table>
        <div class="note">リーチはぜんぶで ${per(o.reachAll)}回転に1回くらい。ST中は大当たり確率が上がるので、どの演出も期待度がぐっと高くなります。</div>
        <h4>🌕 ST「ブラッドムーンラッシュ」</h4>
        <div>普段の大当たりのうち 🐺（${pct(WOLF_RATE)}）なら、${ROUNDS_WOLF}ラウンドのあと <b>ST ${ST_SPINS}回転</b>へ。ほかの役職なら ${ROUNDS_OTHER}ラウンドで普段にもどる。<br>
        ST中は ${P_TEXT_KAKU} で当たり、電サポで右打ち。リールも速く回る。残りの回転数は画面右に出る（ラスト10回転で合図）。<br>
        ${ST_SPINS}回転のうちに当たれば（約${pct(ST_CONT)}）、どの役職でも <b>もう一度 ST ${ST_SPINS}回転</b>。🐺なら${ROUNDS_WOLF}ラウンド、ほかは${ROUNDS_OTHER}ラウンド。当たらずに${ST_SPINS}回転が終わると、時短${JITAN_SPINS}回転へ（電サポで右打ち・${P_TEXT}）。時短中に当たれば「引き戻し」でラッシュ継続、当たらなければラッシュ終了。<br>ST中は液晶の上に「RUSH ○連目」と TOTAL（ラッシュで増えた玉）。終わると RUSH RESULT と称号：${RUSH_TITLES.slice().reverse().map(t => `${t[0]}連〜 ${t[1]}（約${pct(Math.pow(TOTAL_CONT, t[0] - 1))}）`).join('／')}。</div>
        <div class="note" style="margin-top:14px">お金は使いません（ゲームの中の玉だけ）。Esc または ✕ で閉じる。</div></div>`;
      ov.appendChild(el);
      el.querySelector('.cl').onclick = () => el.remove();
      el.addEventListener('pointerdown', e => { if (e.target === el) el.remove(); });
    }

    /* ── 抽選まわり ── */
    function addHold() {
      if (st.holds.length >= 4) return;
      const r = draw(st.kaku); st.holds.push(r); SND.hold(r.shown);
      holdFx(r.shown);
    }
    function holdFx(col) {
      if (col === 'rainbow') { addFx(CX, START.y - 34, '🌈 虹保留!!! 確定!!', '#ffffff', true); st.flash = 0.9; st.shake = 10; burst(40); startGim(); }
      else if (col === 'gold' || col === 'red') addFx(CX, START.y - 30, col === 'gold' ? '金保留!!' : '赤保留!', col === 'gold' ? '#ffd56a' : '#ff5a6a', true);
    }
    function startSpin() {
      const r = st.holds.shift(); st.spins++; st.sinceHit++;
      st.slump.push(st.balls); if (st.slump.length > 800) st.slump.splice(0, st.slump.length - 800);
      // 保留変化：残っている保留の色が、あとから本当の色へ変わる
      st.holds.forEach(h => { if (h.shown !== h.hold && Math.random() < 0.5) { h.shown = h.hold; SND.holdChange(); addFx(CX, FR.y + FR.h + 10, '保留変化!!', '#ffd56a', true); holdFx(h.hold); SND.hold(h.hold); } });
      if (st.jitan > 0 && !st.kaku) { st.jitan--; if (st.rush) st.rush.spins++; }
      ui();
      if (st.kaku) { if (st.rush) st.rush.spins++; st.stLeft = Math.max(0, st.stLeft - 1); if (st.stLeft === 10) { addFx(CX, LCD.y + LCD.h + 30, 'ラスト10回転!!', '#ff5a6a', true); LW('heartbeat'); } }
      const quick = (st.kaku || st.jitan > 0) && !r.reach ? 0.32 : (!r.reach && st.holds.length >= 2 ? 0.55 : 1);   // ST中は速く回る
      const sp = { r, t0: performance.now(), stops: [null, null, null], quick, pushWait: false, pushed: false, phase: 'spin' };
      // 止まる絵柄
      if (r.hit) sp.final = [r.sym, r.sym, r.sym];
      else if (r.reach) { const s = Math.floor(Math.random() * SYM.length); sp.final = [s, (s + (Math.random() < 0.5 ? 1 : SYM.length - 1)) % SYM.length, s]; sp.final[1] = (s + 1 + Math.floor(Math.random() * (SYM.length - 1))) % SYM.length; }
      else { const a = Math.floor(Math.random() * SYM.length); let b = Math.floor(Math.random() * SYM.length); if (b === a) b = (b + 1) % SYM.length; sp.final = [a, Math.floor(Math.random() * SYM.length), b]; }
      // 時間割（ミリ秒）
      const tl = [];
      let t = 0;
      if (r.yokoku.length) { let tt = 200; r.yokoku.forEach(y => { tl.push([tt, 'yk_' + y]); tt += y === 'step' ? 1500 : 950; }); t = tt; }
      // 擬似連：止まりかけて「NEXT」→ また回る（×2・×3・×4）
      for (let k = 1; k <= (r.gizi || 0); k++) { tl.push([t + 1100, 'giziStop']); tl.push([t + 1350, 'gizi' + k]); t += 1500; }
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
    function btnDown() {
      const sp = st.spin; if (!sp || !sp.pushWait) return;
      const ty = sp.r.btn ? sp.r.btn.type : 'push';
      if (ty === 'long') { sp.holding = true; SND.tick(); }
      else if (ty === 'mash') { sp.mash++; SND.pocket(); st.shake = 4; if (sp.mash >= 6) pressPush(); }
      else pressPush();
    }
    function btnUp() { const sp = st.spin; if (sp) sp.holding = false; }
    function pressPush() {
      const sp = st.spin; if (!sp || !sp.pushWait) return;
      sp.pushWait = false; sp.pushed = true; sp.holding = false; clearTimeout(st.pushTimer); SND.pushed(); st.flash = 1; st.shake = 14;
      if (sp.r.btn && sp.r.btn.col === 'rainbow') { burst(80); SND.rainbow(); st.flash = 1.3; }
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
        else if (ev === 'yk_bats') { SND.bats(); sp.ykShow = 'bats'; sp.ykT = now; }
        else if (ev === 'yk_step') { sp.ykShow = 'step'; sp.ykT = now; const lv = (sp.r.yc && sp.r.yc.step) || 2; for (let i = 0; i < lv; i++) setTimeout(() => SND.step(i), i * 320); }
        else if (ev === 'yk_serif') { sp.ykShow = 'serif'; sp.ykT = now; const col = (sp.r.yc && sp.r.yc.serif) || 'white'; sp.serifText = SERIFS[col][Math.floor(Math.random() * SERIFS[col].length)]; SND.serif(col); }
        else if (ev === 'yk_cutin') { sp.ykShow = 'cutin'; sp.ykT = now; SND.cutin((sp.r.yc && sp.r.yc.cutin) || 'green'); st.shake = 8; }
        else if (ev === 'giziStop') { sp.giziStop = [Math.floor(Math.random() * SYM.length), Math.floor(Math.random() * SYM.length)]; SND.stop(); }
        else if (ev.startsWith('gizi')) { sp.giziN = +ev.slice(4) + 1; sp.giziT = now; sp.giziStop = null; SND.gizi(sp.giziN); st.flash = 0.35 + sp.giziN * 0.1; if (sp.giziN >= 4) st.shake = 10; }
        else if (ev === 'stop0') { sp.stops[0] = sp.final[0]; SND.stop(); }
        else if (ev === 'stop2') { sp.stops[2] = sp.final[2]; SND.stop(); }
        else if (ev === 'stop1') { sp.stops[1] = sp.final[1]; SND.stop(); if (sp.r.reach) { st.shake = 6; } }
        else if (ev === 'reach') { sp.phase = 'reach'; SND.reach(); setTimeout(() => SND.reachVoice(), 500); }
        else if (ev === 'sp') { sp.phase = 'sp'; if (sp.r.gimmick) startGim(); SND.sp(); st.flash = 0.5; if (sp.r.reach === 'wolf') LW('howl'); if (sp.r.reach === 'seer') SND.mystic(); if (sp.r.reach === 'knight') { SND.clash(); setTimeout(() => SND.clash(), 1400); setTimeout(() => SND.clash(), 2800); } }
        else if (ev === 'push') { sp.pushWait = true; sp.pushT = now; sp.longP = 0; sp.mash = 0; SND.push(); if (sp.r.btn && sp.r.btn.col !== 'yellow') SND.btnAppear(sp.r.btn.col); st.pushTimer = setTimeout(() => { if (st.spin === sp && sp.pushWait) pressPush(); }, sp.r.btn && sp.r.btn.type !== 'push' ? 5500 : 4000); }
        else if (ev === 'allStart') { sp.phase = 'all'; SND.sp(); SND.reach(); st.flash = 0.8; }
        else if (ev === 'stopAll') { sp.stops = sp.final.slice(); SND.stop(); }
        else if (ev === 'result') {
          st.last = sp.final.slice();
          if (sp.r.hit) { st.spin = null; startBonus(sp.r.sym === WOLF); }
          else { if (sp.r.reach) SND.lose(); sp.phase = 'done'; sp.doneT = now; if (st.kaku && st.stLeft <= 0) endST(); else if (!st.kaku && st.rush && st.jitan <= 0 && st.jitanOn) endRush(); }
        }
      }
      if (sp.phase === 'done' && now - sp.doneT > (sp.r.reach ? 600 : 250)) st.spin = null;
    }
    /* ── 大当たり ── */
    function startBonus(wolf) {
      st.hits++; ui();
      const back = st.jitan > 0 && !st.kaku;   // 時短中の当たり＝引き戻し
      st.bonus = { wolf, back, fromST: st.kaku || back, rounds: wolf ? ROUNDS_WOLF : ROUNDS_OTHER, round: 0, inRound: 0, gained: 0, phase: 'open', t0: performance.now() };
      st.bonus.toST = wolf || st.kaku || back;   // 普段は🐺だけ、ST中・時短中はどの当たりでもSTへ
      st.jitan = 0; st.jitanOn = false; startGim();
      st.hist.unshift({ n: st.sinceHit, wolf, st: st.bonus.fromST, back }); if (st.hist.length > 20) st.hist.pop(); st.sinceHit = 0;
      // ラッシュの記録：普段の🐺で始まり、ST中の当たりで「○連目」が増える
      if (!st.bonus.fromST && wolf) st.rush = { count: 1, total: 0, wolf: 1, other: 0, spins: 0 };
      else if (st.bonus.fromST && st.rush) { st.rush.count++; st.rush[wolf ? 'wolf' : 'other']++; rushBurst(st.rush.count); }
      st.kaku = false; ui();
      SND.hit(); st.flash = 1.2; st.shake = 22; burst(90);
      music('bonus');
      if (st.basePow == null) st.basePow = st.pow;
      setPow(1); $('pc-hint').textContent = '大当たり中：自動で右打ち（100%）';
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
      if (b.toST) { $('pc-hint').textContent = 'ST中：電サポで右打ち（100%）'; st.kaku = true; st.stLeft = ST_SPINS; SND.kaku(); music('kaku'); st.flash = 0.8; }
      else { if (st.basePow != null) setPow(st.basePow); st.basePow = null; $('pc-hint').textContent = '40～70%＝左（START）・90%〜＝右打ち'; music(null); }
      ui();
      setTimeout(() => { if (st.bonus === b) st.bonus = null; }, 3000);
    }
    function startGim() { st.gim = { t0: performance.now() }; SND.gimmick(); }
    function rushBurst(n) {
      // 連チャン数で豪華さが変わる：〜4連 金／5連〜 炎＋遠吠え／10連〜 虹＋紙吹雪
      if (n >= 10) { burst(120); setTimeout(() => LW('howl'), 400); st.flash = 1.2; }
      else if (n >= 5) { setTimeout(() => LW('howl'), 400); st.flash = 0.9; burst(40); }
      st.shake = 14 + Math.min(16, n);
    }
    function showRushResult(r) {
      const isBest = r.count > st.bestRen || (r.count === st.bestRen && r.total > st.bestTot);
      st.bestRen = Math.max(st.bestRen, r.count); st.bestTot = Math.max(st.bestTot, r.total);
      $('pc-bren').textContent = st.bestRen; $('pc-btot').textContent = '+' + fmt(st.bestTot); $('pc-rec').classList.add('on');
      const el = document.createElement('div'); el.className = 'rres';
      el.innerHTML = `<div class="bx">${isBest && r.count >= 2 ? '<div class="best">最高記録 更新!!</div>' : ''}
        <div class="rt">RUSH RESULT</div><div class="rttl">🌕 ブラッドムーンラッシュ 終了</div>
        <div class="ren">${r.count}<span>連</span></div><div class="tot">TOTAL +${fmt(r.total)}発</div>
        <div class="br"><span>🐺 人狼BONUS × ${r.wolf}</span><span>🎉 BONUS × ${r.other}</span><span>⏱ ST ${r.spins}回転</span></div>
        ${rushTitle(r.count) ? `<div class="name">称号：${rushTitle(r.count)}</div>` : ''}
        <div class="hint">クリックで閉じる</div></div>`;
      ov.appendChild(el);
      if (isBest && r.count >= 2) { burst(80); SND.rainbow(); } else SND.round();
      const t = setTimeout(() => el.remove(), 7000);
      el.addEventListener('pointerdown', () => { clearTimeout(t); el.remove(); });
    }
    function endST() {
      // STが終わったら時短へ（ここで当たれば引き戻し）。ラッシュの記録は時短が終わるまで続く
      st.kaku = false; st.jitan = JITAN_SPINS; st.jitanOn = true; SND.lose();
      addFx(CX, LCD.y + LCD.h + 30, `ST終了… 時短${JITAN_SPINS}回転へ`, '#9fe8ff', true);
      $('pc-hint').textContent = '時短中：電サポで右打ち（100%）'; music('kaku');
      ui();
    }
    function endRush() {
      st.jitanOn = false; st.jitan = 0;
      if (st.rush) { const r = st.rush; st.rush = null; setTimeout(() => showRushResult(r), 900); }
      music(null); addFx(CX, LCD.y + LCD.h + 30, '時短終了…', '#ccd', true);
      if (st.basePow != null) setPow(st.basePow); st.basePow = null; $('pc-hint').textContent = '40～70%＝左（START）・90%〜＝右打ち';
      ui();
    }
    function attIn() {
      const b = st.bonus; if (!b || b.phase !== 'round') return;
      st.balls += ATT_PAY; b.gained += ATT_PAY; b.inRound++; if (st.rush) st.rush.total += ATT_PAY; SND.attIn(); SND.jara(6); ui();
      if (b.inRound >= ATT_BALLS) { st.world.att = false; b.phase = 'gap'; setTimeout(nextRound, 900); }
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
      // 普図（ゲートを通ると回る）→ 当たると電チューが開く。ST中は電サポで当たりやすく、長く開く
      const fz = st.fz;
      if (fz.until && st.t >= fz.until) {
        fz.until = 0; fz.lastHit = Math.random() < (st.kaku || st.jitan > 0 ? 0.92 : 0.1);
        if (fz.lastHit) { st.world.tulip = true; st.tulipUntil = st.t + (st.kaku || st.jitan > 0 ? 200 : 30); st.tulipCount = 0; SND.tulip(); }
      }
      if (!fz.until && fz.queue > 0 && !st.world.tulip) { fz.queue--; fz.until = st.t + (st.kaku || st.jitan > 0 ? 30 : 120); }
      if (st.world.tulip && (st.t >= st.tulipUntil || st.tulipCount >= (st.kaku || st.jitan > 0 ? 6 : 4))) st.world.tulip = false;
      if (st.warpFx > 0) st.warpFx--; if (st.fzFx > 0) st.fzFx--; if (st.startFx > 0) st.startFx--;
      const ev = [];
      stepWorld(st.world, ev);
      for (const [k, b] of ev) {
        if (k === 'pin') { if (st.t - st.pinSnd > 3) { st.pinSnd = st.t; SND.pin(); } }
        else if (k === 'start') { st.balls += 3; st.startFx = 20; ui(); SND.start(); addFx(b.x, START.y - 14, '+3', '#ffd56a'); addHold(); }
        else if (k === 'pocket') { st.balls += 2; ui(); SND.pocket(); addFx(b.x, b.y - 14, '+2', '#9fe8ff'); }
        else if (k === 'att') attIn();
        else if (k === 'tulip') { st.balls += 1; st.tulipCount++; ui(); SND.start(); addFx(b.x, b.y - 14, '+1', '#ffb0c8'); addHold(); }
        else if (k === 'gate') { if (st.fz.queue < 4) st.fz.queue++; st.fzFx = 12; SND.gate(); }
        else if (k === 'warp') { st.warpFx = 20; SND.warp(); }
        else if (k === 'stageDrop') SND.drop();
        else if (k === 'mill') { if (st.t - st.pinSnd > 3) { st.pinSnd = st.t; SND.pin(); } }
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
        ${st.bestRen ? `<div style="color:#e8c46a;margin-top:4px">🏆 最高 ${st.bestRen}連 ／ 最高TOTAL +${fmt(st.bestTot)}発</div>` : ''}
        <div><button class="pri" data-a="cont">続きから（記録はそのまま・1,000発補充）</button><button data-a="again">最初から</button><button data-a="close">やめる</button></div></div>`;
      ov.appendChild(el);
      el.querySelector('[data-a=again]').onclick = () => { el.remove(); start(); };
      el.querySelector('[data-a=cont]').onclick = () => { el.remove(); start({ hits: st.hits, spins: st.spins, best: st.best, bestRen: st.bestRen, bestTot: st.bestTot, refills: st.refills + 1 }); };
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
      const K = st.kaku;
      c.fillStyle = '#05060f'; c.fillRect(-20, -20, BW + 40, BH + 40);
      // 盤面（丸）
      const bg = c.createRadialGradient(CX, CY - 40, 40, CX, CY, R + 10);
      bg.addColorStop(0, K ? '#4a1030' : '#2a2460'); bg.addColorStop(1, K ? '#1a0610' : '#0e0c28');
      const outline = (pad) => { c.beginPath(); c.arc(CX, CY, R + pad, 90 * RAD, 360 * RAD); c.lineTo(WALLS[0][0] + pad, WALLS[0][1]); c.lineTo(WALLS[1][0] + pad, WALLS[1][1] + pad * 0.4); c.lineTo(WALLS[2][0] + pad * 0.5, WALLS[2][1] + pad); c.lineTo(WALLS[2][2], WALLS[2][3] + pad); c.closePath(); };
      outline(2); c.fillStyle = bg; c.fill();
      // 外レール（金）と内レール
      c.lineWidth = 9; c.strokeStyle = '#a07a2a'; c.shadowColor = K ? '#ff3a4a' : '#ffbe5a'; c.shadowBlur = calm() ? 4 : 16;
      outline(4); c.stroke(); c.shadowBlur = 0;
      c.lineWidth = 3; c.strokeStyle = '#c9a24a'; c.beginPath(); c.arc(CX, CY, R_IN, 112 * RAD, RAIL_A1 * RAD); c.stroke();
      // アウト口
      c.fillStyle = '#05060f'; c.beginPath(); c.ellipse(OUT.x, OUT.y + 14, OUT.w / 2, 12, 0, 0, 7); c.fill();
      c.strokeStyle = '#6a5220'; c.lineWidth = 2; c.stroke(); txt('OUT', OUT.x, OUT.y + 15, 9, '#6a5a3a');
      // 道（レール）とステージ
      c.lineCap = 'round';
      c.strokeStyle = '#d8b450'; c.lineWidth = 3;
      SEGS_BASE.forEach(([x1, y1, x2, y2]) => { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); });
      c.fillStyle = '#e8d08a'; RAIL_PINS.forEach(p => { c.beginPath(); c.arc(p.x, p.y, PR, 0, 7); c.fill(); });
      // ステージ（ガラスの板）
      c.beginPath(); c.moveTo(STAGE[0][0], STAGE[0][1]); STAGE.forEach(([x, y]) => c.lineTo(x, y)); c.lineTo(STAGE[STAGE.length - 1][0], STAGE[STAGE.length - 1][1] + 12);
      for (let i = STAGE.length - 1; i >= 0; i--) c.lineTo(STAGE[i][0], STAGE[i][1] + 12); c.closePath();
      const sg = c.createLinearGradient(0, 312, 0, 346); sg.addColorStop(0, 'rgba(150,200,255,.55)'); sg.addColorStop(1, 'rgba(60,80,160,.35)');
      c.fillStyle = sg; c.fill(); c.strokeStyle = 'rgba(200,230,255,.8)'; c.lineWidth = 1.5; c.stroke();
      // 釘
      c.fillStyle = '#d8c48a';
      for (const p of PINS) { c.beginPath(); c.arc(p.x, p.y, PR, 0, 7); c.fill(); }
      // 風車
      c.save(); c.translate(MILL.x, MILL.y); c.rotate(now / 160 + (st.world.millKick || 0) * 0.4);
      for (let i = 0; i < 4; i++) { c.rotate(Math.PI / 2); c.fillStyle = i % 2 ? '#ff6a8a' : '#6ad0ff'; c.beginPath(); c.moveTo(0, 0); c.lineTo(MILL.r + 3, -4); c.lineTo(MILL.r + 3, 4); c.closePath(); c.fill(); }
      c.fillStyle = '#ffd56a'; c.beginPath(); c.arc(0, 0, 3, 0, 7); c.fill(); c.restore();
      // 役物の枠（オオカミの耳と月の飾り）
      c.save();
      const fg = c.createLinearGradient(0, FR.y, 0, FR.y + FR.h); fg.addColorStop(0, '#e8c46a'); fg.addColorStop(0.5, '#a07a2a'); fg.addColorStop(1, '#6a4a1a');
      c.fillStyle = fg; c.shadowColor = K ? '#ff3a4a' : '#ffbe5a'; c.shadowBlur = calm() ? 4 : 14;
      c.beginPath(); FRAME.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); c.fill(); c.shadowBlur = 0;
      c.strokeStyle = 'rgba(255,240,190,.6)'; c.lineWidth = 1.5; c.stroke();
      [[FRAME[0][0] + 26, 1, FRAME[0][1] - 4], [FRAME[4][0] - 26, -1, FRAME[4][1] - 4]].forEach(([x, d, y]) => { c.fillStyle = fg; c.beginPath(); c.moveTo(x - 20 * d, y + 4); c.lineTo(x + 4 * d, y - 14); c.lineTo(x + 16 * d, y + 2); c.closePath(); c.fill(); c.fillStyle = '#5a1020'; c.beginPath(); c.moveTo(x - 9 * d, y + 2); c.lineTo(x + 3 * d, y - 7); c.lineTo(x + 9 * d, y + 2); c.closePath(); c.fill(); });
      // 上の真ん中のエンブレム
      // 役物ギミック：満月のエンブレムが光りながら落ちてきて、もどる
      { let gy = 0, glow = 0; if (st.gim) { const e2 = now - st.gim.t0; if (e2 > 2200) st.gim = null; else { const down = Math.min(1, e2 / 260), up = Math.max(0, (e2 - 1600) / 600); const bounce = e2 < 260 ? down * down : 1 - Math.abs(Math.sin((e2 - 260) / 90)) * Math.max(0, 1 - (e2 - 260) / 500) * 0.12; gy = 120 * bounce * (1 - up); glow = 1 - up; } }
        if (glow > 0) { c.save(); c.translate(CX, FR.y + 2 + gy); for (let i = 0; i < 12; i++) { c.rotate(Math.PI / 6 + now / 2000); c.fillStyle = `rgba(255,230,140,${0.35 * glow})`; c.beginPath(); c.moveTo(0, 0); c.lineTo(-10, 140); c.lineTo(10, 140); c.closePath(); c.fill(); } c.restore(); }
        const er = 15 + glow * 13;
        c.fillStyle = '#2a0a14'; c.beginPath(); c.arc(CX, FR.y + 2 + gy, er, 0, 7); c.fill(); c.strokeStyle = '#ffd56a'; c.lineWidth = 2 + glow * 2; c.shadowColor = '#ffd56a'; c.shadowBlur = glow * 30; c.stroke(); c.shadowBlur = 0;
        emoji(K ? '🔴' : '🌕', CX, FR.y + 2 + gy, 16 + glow * 14); }
      c.restore();
      // ワープ入口
      const wg = c.createRadialGradient(WARP.x, WARP.y, 1, WARP.x, WARP.y, 12); wg.addColorStop(0, '#fff'); wg.addColorStop(0.4, st.warpFx > 0 ? '#ff5aff' : '#9a6aff'); wg.addColorStop(1, 'rgba(120,80,255,0)');
      c.fillStyle = wg; c.beginPath(); c.arc(WARP.x, WARP.y, 12 + (st.warpFx > 0 ? 6 : 0), 0, 7); c.fill();
      txt('WARP', WARP.x - 2, WARP.y - 16, 8, '#c9b0ff');
      // 保留ランプ（枠の下）
      const HC = { white: '#ffffff', blue: '#3a8cff', green: '#3adc7a', red: '#ff3a4a', gold: '#ffc400' };
      for (let i = 0; i < 4; i++) {
        const h0 = st.holds[i], h = h0 ? { hold: h0.shown || h0.hold } : null, x = CX - 30 + i * 20, y = FR.y + FR.h - 8;
        c.beginPath(); c.arc(x, y, 5.5, 0, 7);
        if (h && h.hold === 'rainbow') { const g = c.createLinearGradient(x - 6, y - 6, x + 6, y + 6); ['#ff3a3a', '#ffb800', '#fff23a', '#3aff6a', '#3ad0ff', '#8a3aff'].forEach((col, k) => g.addColorStop(((k / 5) + now / 900) % 1, col)); c.fillStyle = g; c.shadowColor = `hsl(${(now / 4) % 360},100%,60%)`; c.shadowBlur = 16; c.fill(); c.shadowBlur = 0; }
        else if (h) { c.fillStyle = HC[h.hold]; c.shadowColor = HC[h.hold]; c.shadowBlur = h.hold === 'white' ? 2 : 12 + (h.hold === 'gold' ? Math.sin(now / 90) * 6 : 0); c.fill(); c.shadowBlur = 0; }
        else { c.fillStyle = 'rgba(0,0,0,.45)'; c.fill(); }
      }
      // ヘソ（START）：柱の間がそのまま入口
      { const P = START.post; c.fillStyle = '#ffd56a'; c.shadowColor = '#ffd56a'; c.shadowBlur = 10;
        c.beginPath(); c.moveTo(START.x - P - 3, START.y - 1); c.lineTo(START.x - P - 3, START.y + 6); c.quadraticCurveTo(START.x, START.y + 20, START.x + P + 3, START.y + 6); c.lineTo(START.x + P + 3, START.y - 1);
        c.lineTo(START.x + P - 1, START.y - 1); c.lineTo(START.x + P - 1, START.y + 4); c.quadraticCurveTo(START.x, START.y + 14, START.x - P + 1, START.y + 4); c.lineTo(START.x - P + 1, START.y - 1); c.closePath(); c.fill();
        c.fillStyle = 'rgba(0,0,0,.55)'; c.beginPath(); c.ellipse(START.x, START.y + 3, P - 2, 4, 0, 0, 7); c.fill(); c.shadowBlur = 0;
        if (st.startFx > 0) { c.strokeStyle = `rgba(255,240,160,${st.startFx / 20})`; c.lineWidth = 3; c.beginPath(); c.arc(START.x, START.y + 2, P + 8 - st.startFx * 0.3, 0, 7); c.stroke(); } }
      txt('START', START.x, START.y + 20, 9, '#ffd56a');
      // 入賞口
      POCKETS.forEach(p => { c.fillStyle = '#7ad0ff'; c.beginPath(); c.moveTo(p.x - p.w / 2 - 4, p.y - 3); c.quadraticCurveTo(p.x, p.y + 10, p.x + p.w / 2 + 4, p.y - 3); c.lineTo(p.x + p.w / 2, p.y - 3); c.quadraticCurveTo(p.x, p.y + 5, p.x - p.w / 2, p.y - 3); c.closePath(); c.fill(); });
      // ゲートと普図
      c.strokeStyle = st.fzFx > 0 ? '#fff' : '#3adc7a'; c.lineWidth = 3; c.beginPath(); c.moveTo(GATE.x1, GATE.y - 6); c.lineTo(GATE.x1, GATE.y + 6); c.moveTo(GATE.x2 - 4, GATE.y - 6); c.lineTo(GATE.x2 - 4, GATE.y + 6); c.stroke();
      txt('GATE', (GATE.x1 + GATE.x2) / 2 - 2, GATE.y - 12, 8, '#7ae8a0');
      const fzOn = st.fz && st.fz.until > st.t ? (Math.floor(st.t / 4) % 2) : (st.fz && st.fz.lastHit ? 1 : 0);
      c.fillStyle = fzOn ? '#3adc7a' : '#1a3a22'; c.beginPath(); c.arc(472, 300, 4, 0, 7); c.fill(); txt('普図', 472, 288, 8, '#7ae8a0');
      // 電チュー（チューリップ）
      const op = st.world.tulip;
      c.save(); c.translate(TULIP.x, TULIP.y);
      c.fillStyle = op ? '#ff5a8a' : '#c8406a'; c.shadowColor = '#ff5a8a'; c.shadowBlur = op ? 14 : 0;
      [-1, 1].forEach(d => { c.save(); c.rotate(d * (op ? 0.9 : 0.15)); c.beginPath(); c.ellipse(d * 7, -8, 5, 11, 0, 0, 7); c.fill(); c.restore(); });
      c.fillStyle = '#ffd56a'; c.fillRect(-7, 2, 14, 4); c.shadowBlur = 0; c.restore();
      txt(op ? '開放!' : '電チュー', TULIP.x - 4, TULIP.y + 18, 8, op ? '#ffb0c8' : '#c88aa0');
      // アタッカー
      const open = st.world.att;
      c.fillStyle = open ? '#ffd56a' : '#5a1020'; c.shadowColor = '#ffd56a'; c.shadowBlur = open ? 18 + Math.sin(now / 80) * 8 : 0;
      if (open) c.fillRect(ATT.x, ATT.y - 8, ATT.w, 12); else { c.beginPath(); c.moveTo(ATT_LID[0], ATT_LID[1] - 2); c.lineTo(ATT_LID[2], ATT_LID[3] - 2); c.lineTo(ATT_LID[2], ATT_LID[3] + 5); c.lineTo(ATT_LID[0], ATT_LID[1] + 5); c.closePath(); c.fill(); }
      c.shadowBlur = 0;
      txt(open ? 'OPEN!' : 'ATTACKER', ATT.x + ATT.w / 2, ATT.y + 18, 9, open ? '#ffd56a' : '#b88a8a');
      const rightTime = (st.bonus && (st.bonus.phase === 'round' || st.bonus.phase === 'gap')) || ((st.kaku || st.jitan > 0) && !st.bonus);
      if (rightTime && Math.floor(now / 350) % 2) txt('右打ち →', 470, 86, 20, '#ffd56a', '#5a2000', '#ffb800');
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
      const hud = !!(st.rush || st.kaku || st.jitan > 0) && !bn, TY = L.y + (hud ? 40 : 26);
      if (mode === 'night' && st.holds.some(h => h.saki)) mode = 'saki';
      if (mode === 'saki') { const g = c.createLinearGradient(0, L.y, 0, L.y + L.h); g.addColorStop(0, '#2a0a3a'); g.addColorStop(1, '#4a0a1a'); c.fillStyle = g; c.fillRect(L.x, L.y, L.w, L.h); for (let i = 0; i < 6; i++) { c.fillStyle = `rgba(160,60,200,${0.12 + 0.08 * Math.sin(now / 300 + i)})`; c.beginPath(); c.ellipse(L.x + ((i * 70 + now / 20) % (L.w + 80)) - 40, L.y + L.h - 20 - (i % 3) * 18, 60, 16, 0, 0, 7); c.fill(); } txt('…何かが近づいている', cx, L.y + L.h - 14, 13, 'rgba(230,200,255,.9)', 'rgba(0,0,0,.6)'); moon(L.x + L.w - 50, L.y + 46, 26, '#ffb3a0', '#a02040'); }
      else if (mode === 'night') { const g = c.createLinearGradient(0, L.y, 0, L.y + L.h); g.addColorStop(0, '#141a4a'); g.addColorStop(1, '#2a1a4a'); c.fillStyle = g; c.fillRect(L.x, L.y, L.w, L.h); moon(L.x + L.w - 50, L.y + 46, 26, '#fff3c4', '#ffe9a0'); }
      else if (mode === 'blood' || mode === 'wolf') { const g = c.createRadialGradient(cx, L.y + 30, 10, cx, cy, L.w * 0.7); g.addColorStop(0, '#ff8a7a'); g.addColorStop(0.3, '#c8283a'); g.addColorStop(1, '#22040a'); c.fillStyle = g; c.fillRect(L.x, L.y, L.w, L.h); moon(mode === 'wolf' ? cx : L.x + L.w - 50, mode === 'wolf' ? L.y + 70 : L.y + 46, mode === 'wolf' ? 70 : 26, '#ffb3a0', '#d2303a'); }
      else if (mode === 'fox') { c.fillStyle = '#1a0a04'; c.fillRect(L.x, L.y, L.w, L.h); for (let i = 0; i < 9; i++) { const a = now / 600 + i * 0.7, x = cx + Math.cos(a) * (120 + i * 6), y = cy + Math.sin(a * 1.3) * 70; const g = c.createRadialGradient(x, y, 1, x, y, 26); g.addColorStop(0, 'rgba(160,230,255,.95)'); g.addColorStop(0.4, 'rgba(60,140,255,.5)'); g.addColorStop(1, 'rgba(60,140,255,0)'); c.fillStyle = g; c.fillRect(x - 30, y - 30, 60, 60); } }
      else if (mode === 'seer') { const g = c.createRadialGradient(cx, cy, 10, cx, cy, L.w * 0.7); g.addColorStop(0, '#6a3aff'); g.addColorStop(1, '#0a0420'); c.fillStyle = g; c.fillRect(L.x, L.y, L.w, L.h);
        for (let i = 0; i < 24; i++) { const a2 = now / 900 + i * 0.26, rr = 60 + (i % 4) * 22; c.fillStyle = `rgba(200,170,255,${0.4 + 0.3 * Math.sin(now / 200 + i)})`; c.beginPath(); c.arc(cx + Math.cos(a2) * rr, cy + Math.sin(a2) * rr * 0.6, 2, 0, 7); c.fill(); }
        const gl = c.createRadialGradient(cx, cy + 6, 4, cx, cy + 6, 52); gl.addColorStop(0, 'rgba(230,210,255,.9)'); gl.addColorStop(1, 'rgba(120,60,255,0)'); c.fillStyle = gl; c.fillRect(cx - 60, cy - 54, 120, 120); }
      else if (mode === 'knight') { const g = c.createLinearGradient(0, L.y, 0, L.y + L.h); g.addColorStop(0, '#3a4a5a'); g.addColorStop(1, '#10161e'); c.fillStyle = g; c.fillRect(L.x, L.y, L.w, L.h);
        const ph = ((now - (sp ? sp.t0 : 0)) % 1400) / 1400, hit = ph > 0.42 && ph < 0.6; c.save(); c.translate(cx, cy); [-1, 1].forEach(d => { c.save(); c.rotate(d * (0.9 - Math.min(ph, 0.5) * 1.4)); emoji('🗡️', d * 30, -10, 64); c.restore(); }); c.restore();
        if (hit) { for (let i = 0; i < 14; i++) { const a2 = i / 14 * Math.PI * 2, rr = 10 + (ph - 0.42) * 300; c.strokeStyle = 'rgba(255,230,150,.9)'; c.lineWidth = 2; c.beginPath(); c.moveTo(cx + Math.cos(a2) * rr * 0.4, cy - 10 + Math.sin(a2) * rr * 0.4); c.lineTo(cx + Math.cos(a2) * rr, cy - 10 + Math.sin(a2) * rr); c.stroke(); } } }
      else if (mode === 'saint') { const g = c.createLinearGradient(0, L.y, 0, L.y + L.h); g.addColorStop(0, '#fff6d0'); g.addColorStop(1, '#d8a84a'); c.fillStyle = g; c.fillRect(L.x, L.y, L.w, L.h); c.save(); c.translate(cx, L.y - 20); for (let i = 0; i < 12; i++) { c.rotate(Math.PI / 12 + Math.sin(now / 900) * 0.01); c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(-8, 0, 16, 400); } c.restore(); for (let i = 0; i < 10; i++) { const x = L.x + ((i * 53 + now / 12) % L.w), y = L.y + ((i * 37 + now / 20) % L.h); emoji('🪶', x, y, 16, 0.7); } }
      else if (mode === 'all') { const g = c.createConicGradient ? c.createConicGradient(now / 400, cx, cy) : null; if (g) { ['#ff3a3a', '#ffb800', '#fff23a', '#3aff6a', '#3ad0ff', '#8a3aff', '#ff3ad0', '#ff3a3a'].forEach((col, i) => g.addColorStop(i / 7, col)); c.fillStyle = g; } else c.fillStyle = '#ff3ad0'; c.fillRect(L.x, L.y, L.w, L.h); }
      else if (mode === 'bonus') { const g = c.createConicGradient ? c.createConicGradient(now / 300, cx, cy) : null; if (g) { ['#ff3a3a', '#ffb800', '#fff23a', '#3aff6a', '#3ad0ff', '#8a3aff', '#ff3ad0', '#ff3a3a'].forEach((col, i) => g.addColorStop(i / 7, col)); c.fillStyle = g; } else c.fillStyle = '#ffb800'; c.fillRect(L.x, L.y, L.w, L.h); const w = c.createRadialGradient(cx, cy, 0, cx, cy, 200); w.addColorStop(0, 'rgba(255,255,255,.9)'); w.addColorStop(0.5, 'rgba(255,255,255,.2)'); w.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = w; c.fillRect(L.x, L.y, L.w, L.h); }

      if (bn && bn.fromST && bn.phase === 'open' && st.rush) {
        // ST継続の瞬間：「○連!!」
        const n = st.rush.count, tier = n >= 10 ? 2 : n >= 5 ? 1 : 0, el = now - bn.t0;
        if (tier === 2) { const g = c.createConicGradient ? c.createConicGradient(now / 250, cx, cy) : null; if (g) { ['#ff3a3a', '#ffb800', '#fff23a', '#3aff6a', '#3ad0ff', '#8a3aff', '#ff3ad0', '#ff3a3a'].forEach((col, i) => g.addColorStop(i / 7, col)); c.fillStyle = g; } else c.fillStyle = '#ff3ad0'; c.fillRect(L.x, L.y, L.w, L.h); }
        else if (tier === 1) { const g = c.createRadialGradient(cx, L.y + L.h + 20, 10, cx, cy, L.w * 0.8); g.addColorStop(0, '#fff3a0'); g.addColorStop(0.25, '#ff9a1a'); g.addColorStop(0.55, '#e0281a'); g.addColorStop(1, '#2a0004'); c.fillStyle = g; c.fillRect(L.x, L.y, L.w, L.h);
          for (let i = 0; i < 7; i++) { const x = L.x + 20 + i * 36, h = 70 + Math.sin(now / 90 + i * 1.7) * 30; const f = c.createRadialGradient(x, L.y + L.h, 2, x, L.y + L.h - h * 0.4, h); f.addColorStop(0, 'rgba(255,240,150,.85)'); f.addColorStop(0.5, 'rgba(255,120,20,.45)'); f.addColorStop(1, 'rgba(255,40,0,0)'); c.fillStyle = f; c.fillRect(x - 40, L.y, 80, L.h); } }
        else { const g = c.createRadialGradient(cx, cy, 10, cx, cy, L.w * 0.7); g.addColorStop(0, '#fff6d0'); g.addColorStop(0.4, '#ffc84a'); g.addColorStop(1, '#7a4a08'); c.fillStyle = g; c.fillRect(L.x, L.y, L.w, L.h); }
        txt(`${bn.back ? '⏱ 引き戻し!! ' : '🐺 ST継続!! '}${bn.wolf ? '人狼BONUS' : 'BONUS'}`, cx, L.y + 20, 15, '#fff', 'rgba(80,0,0,.8)');
        const sc = Math.min(1, el / 220) * (1 + Math.max(0, 1 - el / 500) * 0.4);
        c.save(); c.translate(cx, cy + 6); c.rotate(-0.07); c.scale(sc, sc);
        txt(`${n}連!!`, 0, 0, 72, tier === 2 ? '#fff' : '#fff', tier === 0 ? '#8a4a00' : '#a00000', tier === 0 ? '#ffe48a' : '#ffcc00');
        c.restore();
        txt(`TOTAL +${fmt(st.rush.total)}発`, cx, L.y + L.h - 16, 17, '#fff', 'rgba(0,0,0,.7)');
        c.restore(); return;
      }
      if (bn && (bn.phase === 'round' || bn.phase === 'gap')) {
        // ラウンドごとに場面が変わる：満月の丘／燃える村／流れ星の夜／夜の森。最終ラウンドは花火
        const rn = Math.min(bn.round, bn.rounds), final = rn === bn.rounds, scene = final ? 4 : (rn - 1) % 4, el = now - bn.roundT;
        if (scene === 0) { const g = c.createLinearGradient(0, L.y, 0, L.y + L.h); g.addColorStop(0, '#0b1240'); g.addColorStop(1, '#3a2a6a'); c.fillStyle = g; c.fillRect(L.x, L.y, L.w, L.h); moon(L.x + L.w - 60, L.y + 60, 40, '#fff6d0', '#ffd56a'); c.fillStyle = '#120a20'; c.beginPath(); c.ellipse(cx, L.y + L.h + 40, L.w * 0.7, 80, 0, Math.PI, 0); c.fill(); emoji('🐺', L.x + ((el / 6) % (L.w + 80)) - 40, L.y + L.h - 40, 40); }
        else if (scene === 1) { const g = c.createLinearGradient(0, L.y, 0, L.y + L.h); g.addColorStop(0, '#3a0a04'); g.addColorStop(1, '#ff7a1a'); c.fillStyle = g; c.fillRect(L.x, L.y, L.w, L.h); for (let i = 0; i < 6; i++) { emoji('🏠', L.x + 24 + i * 42, L.y + L.h - 30, 30); emoji('🔥', L.x + 24 + i * 42, L.y + L.h - 56 - Math.abs(Math.sin(now / 120 + i)) * 8, 22 + Math.sin(now / 90 + i * 2) * 4); } }
        else if (scene === 2) { c.fillStyle = '#060a24'; c.fillRect(L.x, L.y, L.w, L.h); for (let i = 0; i < 40; i++) { c.fillStyle = `rgba(255,255,255,${0.4 + 0.5 * Math.abs(Math.sin(now / 400 + i))})`; c.fillRect(L.x + (i * 61) % L.w, L.y + (i * 37) % L.h, 2, 2); } for (let i = 0; i < 3; i++) { const t2 = ((el / 900) + i / 3) % 1, x = L.x + L.w * (1 - t2), y = L.y + 20 + t2 * 90 + i * 20; const gs = c.createLinearGradient(x, y, x + 60, y - 30); gs.addColorStop(0, 'rgba(255,255,220,.95)'); gs.addColorStop(1, 'rgba(255,255,220,0)'); c.strokeStyle = gs; c.lineWidth = 3; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 60, y - 30); c.stroke(); } }
        else if (scene === 3) { const g = c.createLinearGradient(0, L.y, 0, L.y + L.h); g.addColorStop(0, '#04140c'); g.addColorStop(1, '#0e3a20'); c.fillStyle = g; c.fillRect(L.x, L.y, L.w, L.h); for (let i = 0; i < 9; i++) emoji('🌲', L.x + ((i * 40 - el / 12) % (L.w + 40) + L.w + 40) % (L.w + 40) - 20, L.y + L.h - 34 - (i % 2) * 10, 40 + (i % 3) * 8); for (let i = 0; i < 4; i++) emoji('🦇', L.x + ((el / 5 + i * 70) % (L.w + 40)) - 20, L.y + 40 + Math.sin(now / 150 + i) * 14 + i * 8, 20); }
        else { c.fillStyle = '#05051a'; c.fillRect(L.x, L.y, L.w, L.h); for (let i = 0; i < 5; i++) { const t2 = ((el / 1300) + i * 0.21) % 1, bx = L.x + 30 + ((i * 53) % (L.w - 60)), by = L.y + 40 + ((i * 29) % 70), rr = t2 * 60, hue = (i * 70) % 360; for (let k = 0; k < 14; k++) { const a2 = k / 14 * Math.PI * 2; c.fillStyle = `hsla(${hue},100%,65%,${1 - t2})`; c.beginPath(); c.arc(bx + Math.cos(a2) * rr, by + Math.sin(a2) * rr + t2 * t2 * 20, 2.4, 0, 7); c.fill(); } }
          if (!bn.fwT || now - bn.fwT > 650) { bn.fwT = now; SND.firework(); } }
        // ラウンドの始まり：「ROUND n」がすべりこむ
        if (el < 1100) { const k2 = Math.min(1, el / 260), out = Math.max(0, (el - 800) / 300), x = cx + (1 - k2) * L.w - out * L.w; c.fillStyle = `rgba(0,0,0,${0.45 * (1 - out)})`; c.fillRect(L.x, cy - 28, L.w, 56); txt(final ? 'FINAL ROUND!!' : `ROUND ${rn}`, x, cy, final ? 34 : 38, '#fff', '#7a1000', final ? '#ff3a3a' : '#ffd56a'); }
        txt(bn.wolf ? '🐺 人狼BONUS' : '🎉 BONUS', L.x + 70, L.y + (st.rush ? 40 : 16), 14, '#ffd56a', 'rgba(0,0,0,.7)');
        txt(`ROUND ${rn} / ${bn.rounds}   +${fmt(bn.gained)}発`, cx, L.y + L.h - 14, 16, '#fff', 'rgba(0,0,0,.8)');
        c.restore(); return;
      }
      if (bn) {
        const sym = bn.wolf ? '🐺' : '🎉';
        emoji(`${sym}${sym}${sym}`, cx, L.y + 46, 44);
        txt(bn.wolf ? '人狼BONUS!!' : 'BONUS!!', cx, L.y + 106 + Math.sin(now / 120) * 3, 33, '#fff', '#b8000a', '#ffff00');
        if (bn.phase === 'open') txt(bn.back ? '引き戻し!!' : bn.fromST ? 'ST継続!!' : (bn.wolf ? 'ST 突入!!' : '大当たり!'), cx, L.y + 148, 22, '#7a1000', 'rgba(255,255,255,.8)');
        else if (bn.phase === 'end') txt(`獲得 ${fmt(bn.gained)}発  ${bn.toST ? `→ ST ${ST_SPINS}回転へ!` : ''}`, cx, L.y + 148, 19, '#7a1000', 'rgba(255,255,255,.85)');
        else txt(`ROUND ${Math.min(bn.round, bn.rounds)} / ${bn.rounds}   +${fmt(bn.gained)}発`, cx, L.y + 148, 18, '#7a1000', 'rgba(255,255,255,.85)');
        c.restore(); return;
      }
      // リール
      const big = sp && (sp.phase === 'sp');
      const syms = [0, 1, 2].map(i => {
        if (!sp) return st.last[i];
        if (sp.phase === 'all') return sp.stops[i] != null ? sp.stops[i] : reelSym(0, now);
        if (sp.giziStop && i !== 1) return sp.giziStop[i ? 1 : 0];
        return sp.stops[i] != null ? sp.stops[i] : reelSym(i, now);
      });
      const title = (t, y, sz, f, sk, gl) => { c.font = `900 ${sz}px sans-serif`; const w = c.measureText(t).width, mw = L.w - 86; if (w > mw) sz *= mw / w; txt(t, cx, y, hud ? Math.min(sz, 22) : sz, f, sk, gl); };
      if (big && sp.r.reach === 'wolf') {
        // 人狼リーチ：大きな人狼が迫る
        const el = now - (sp.t0 + 3200), z = Math.min(1, el / 2500);
        emoji('🐺', cx, L.y + 120, 110 + z * 120, 0.95);
        title('🐺 人狼リーチ!!', TY, 28, '#fff', '#600', '#ff2a2a');
      } else if (big) {
        const RT = { fox: ['🦊 妖狐リーチ!', '#06305a', '#3ad0ff'], saint: ['👸 聖女リーチ!', '#7a4a00', '#ffd56a'], seer: ['🔮 占い師リーチ!', '#2a0a5a', '#b48aff'], knight: ['⚔️ 騎士リーチ!', '#1a2a3a', '#cfe4ff'] }[sp.r.reach] || ['リーチ!', '#600', '#f33'];
        title(RT[0], TY, 28, '#fff', RT[1], RT[2]);
        if (sp.r.reach === 'seer') txt(Math.floor(now / 500) % 2 ? '…見える…' : '…運命が…', cx, L.y + L.h - 18, 15, '#e8dcff', 'rgba(0,0,0,.6)');
      } else if (sp && sp.phase === 'reach') {
        title('リーチ!', TY + Math.sin(now / 90) * 2, 30, '#fff', '#7a0010', '#ff3a4a');
      } else if (sp && sp.phase === 'all') {
        title('全回転!!', TY + 2, 34, '#fff', '#7a0050', '#ffffff');
      }
      const boxes = big ? [[L.x + 32, L.y + L.h - 38, 48], [L.x + L.w - 32, L.y + L.h - 38, 48], [cx, cy + 6, 72]] : [[cx - 80, cy + 8, 70], [cx + 80, cy + 8, 70], [cx, cy + 8, 70]];
      const order = [0, 2, 1];
      order.forEach((ri, k) => {
        const [bx, by, sz] = boxes[k];
        const stopped = sp ? (sp.stops[ri] != null || (sp.giziStop && ri !== 1)) : true;
        if (big && sp.r.reach === 'wolf' && ri === 1) return;   // 人狼リーチの真ん中は、大きな人狼が代わり
        c.fillStyle = 'rgba(0,0,0,.45)'; c.strokeStyle = 'rgba(255,220,150,.6)'; c.lineWidth = 2;
        c.beginPath(); c.roundRect ? c.roundRect(bx - sz / 2, by - sz / 2 - 6, sz, sz + 12, 10) : c.rect(bx - sz / 2, by - sz / 2 - 6, sz, sz + 12); c.fill(); c.stroke();
        if (!stopped) { c.save(); c.filter = 'blur(2px)'; emoji(SYM[syms[ri]][1], bx, by - 6 + ((now / 4) % 30) - 15, sz * 0.62, 0.85); c.restore(); }
        else emoji(SYM[syms[ri]][1], bx, by - 6, sz * 0.66);
        if (stopped && sz >= 66) txt(SYM[syms[ri]][0], bx, by + sz / 2 - 10, 12, '#fff', 'rgba(0,0,0,.7)');
      });
      // 擬似連の表示
      if (sp && sp.giziN && now - sp.giziT < 900) { const e2 = now - sp.giziT, sc = 1 + Math.max(0, 1 - e2 / 250) * 0.6, col = ['#fff', '#fff', '#3ad0ff', '#ff5a6a', '#ffd56a'][sp.giziN];
        c.fillStyle = `rgba(0,0,0,${0.35 * (1 - e2 / 900)})`; c.fillRect(L.x, L.y, L.w, L.h); c.save(); c.translate(cx, cy); c.scale(sc, sc); txt(`NEXT ×${sp.giziN}`, 0, 0, 44, col, 'rgba(0,0,0,.8)', col); c.restore(); }
      else if (sp && sp.giziN) txt(`×${sp.giziN}`, L.x + L.w - 22, TY, 18, ['#fff', '#fff', '#3ad0ff', '#ff5a6a', '#ffd56a'][sp.giziN], 'rgba(0,0,0,.7)');
      // 予告の絵
      if (sp && sp.ykShow && now - sp.ykT < (sp.ykShow === 'step' ? 1500 : 1400)) {
        const ykEl = now - sp.ykT, a = ykEl < 900 ? 1 : Math.max(0, 1 - (ykEl - 900) / 500);   // しっかり見せてから消える
        if (sp.ykShow === 'howl') { c.fillStyle = `rgba(0,0,10,${0.75 * a})`; c.fillRect(L.x, L.y, L.w, L.h); moon(cx, L.y + 66, 44, '#fff6d0', '#ffd56a'); c.save(); c.filter = 'brightness(0)'; emoji('🐺', cx, L.y + 76, 78, a); c.restore(); c.globalAlpha = a; txt('アオーーン…', cx, L.y + L.h - 26, 30, '#ffffff', 'rgba(0,20,70,.85)', '#69f'); c.globalAlpha = 1; }
        else if (sp.ykShow === 'glass') { c.fillStyle = `rgba(180,220,255,${0.25 * a})`; c.fillRect(L.x, L.y, L.w, L.h); c.shadowColor = '#9cf'; c.shadowBlur = 8; c.strokeStyle = `rgba(240,250,255,${a})`; c.lineWidth = 3.2; c.beginPath(); const ox = cx + 20, oy = cy - 10; for (let i = 0; i < 10; i++) { const ang = i * 0.63 + 0.2; c.moveTo(ox, oy); c.lineTo(ox + Math.cos(ang) * 260, oy + Math.sin(ang) * 260); } c.stroke(); c.lineWidth = 1.2; c.beginPath(); for (let i = 0; i < 10; i++) { const r1 = 40 + (i % 3) * 30, a1 = i * 0.63 + 0.2; c.moveTo(ox + Math.cos(a1) * r1, oy + Math.sin(a1) * r1); c.lineTo(ox + Math.cos(a1 + 0.63) * r1, oy + Math.sin(a1 + 0.63) * r1); } c.stroke(); c.shadowBlur = 0; txt('バリーン!!', cx, L.y + L.h - 34, 30, `rgba(255,255,255,${a})`, 'rgba(0,40,90,.8)', '#9cf'); }
        else if (sp.ykShow === 'bats') { const el = now - sp.ykT; c.fillStyle = `rgba(10,0,20,${0.55 * a})`; c.fillRect(L.x, L.y, L.w, L.h); for (let i = 0; i < 16; i++) { const x = L.x + L.w + 40 - (el / 1400) * (L.w + 120) - (i % 5) * 26 + Math.sin(i * 7) * 20, y = L.y + 30 + (i * 37) % (L.h - 50) + Math.sin(el / 80 + i) * 6; emoji('🦇', x, y, 22 + (i % 3) * 6, a); } txt('ザワ…ザワ…', cx, L.y + L.h - 22, 18, `rgba(220,200,255,${a})`); }
        else if (sp.ykShow === 'step') { const lv = (sp.r.yc && sp.r.yc.step) || 2, el = now - sp.ykT, shown = Math.min(lv, 1 + Math.floor(el / 320)); c.fillStyle = 'rgba(0,0,0,.55)'; c.fillRect(L.x, L.y, L.w, L.h);
          const cols = ['#3a8cff', '#3adc7a', '#ff3a4a', '#ffc400']; for (let i = 0; i < 4; i++) { const x = L.x + 34 + i * 60, on = i < shown; c.fillStyle = on ? cols[i] : 'rgba(255,255,255,.08)'; c.shadowColor = cols[i]; c.shadowBlur = on ? 14 : 0; c.fillRect(x - 24, cy - 26, 48, 52); c.shadowBlur = 0; txt(`${i + 1}`, x, cy, 26, on ? '#fff' : 'rgba(255,255,255,.3)', on ? 'rgba(0,0,0,.5)' : null); }
          txt(`STEP ${shown}${shown >= 4 ? '  激アツ!!' : ''}`, cx, TY, hud ? 18 : 22, shown >= 4 ? '#ffd56a' : '#fff', 'rgba(0,0,0,.7)', shown >= 4 ? '#ffb800' : null); }
        else if (sp.ykShow === 'serif') { const col = (sp.r.yc && sp.r.yc.serif) || 'white', cc = { white: '#ffffff', red: '#ff5a6a', gold: '#ffd56a' }[col]; c.fillStyle = `rgba(0,0,0,${0.5 * a})`; c.fillRect(L.x, L.y, L.w, L.h); emoji('🧑‍🌾', L.x + 40, L.y + L.h - 40, 56, a);
          c.globalAlpha = a; c.fillStyle = 'rgba(255,255,255,.95)'; c.beginPath(); c.roundRect ? c.roundRect(L.x + 76, L.y + 40, L.w - 92, 70, 14) : c.rect(L.x + 76, L.y + 40, L.w - 92, 70); c.fill(); c.strokeStyle = cc; c.lineWidth = 4; c.stroke(); c.globalAlpha = 1;
          txt(sp.serifText || '…', L.x + 76 + (L.w - 92) / 2, L.y + 75, 15, col === 'white' ? '#222' : cc, col === 'white' ? null : 'rgba(0,0,0,.6)', col === 'gold' ? '#ffb800' : null); }
        else if (sp.ykShow === 'cutin') { const col = (sp.r.yc && sp.r.yc.cutin) || 'green', cc = { green: '#3adc7a', red: '#ff3a4a', gold: '#ffc400' }[col], el = now - sp.ykT, x = L.x + L.w - Math.min(1, el / 180) * (L.w * 0.75);
          c.save(); c.translate(x, cy); c.transform(1, 0, -0.35, 1, 0, 0); const g = c.createLinearGradient(-20, 0, L.w, 0); g.addColorStop(0, cc); g.addColorStop(1, 'rgba(0,0,0,.85)'); c.fillStyle = g; c.fillRect(-20, -46, L.w, 92); c.restore();
          emoji('🐺', x + 36, cy, 76); txt(col === 'gold' ? '人狼が…目覚めた!!' : col === 'red' ? '狼の気配…!' : '気のせいか…', Math.min(x + 140, L.x + L.w - 70), cy + 30, 15, '#fff', 'rgba(0,0,0,.8)', col === 'gold' ? '#ffb800' : null); }
        else if (sp.ykShow === 'heart') { const pulse = 1 + Math.max(0, Math.sin((now - sp.ykT) / 95)) * 0.25; c.fillStyle = `rgba(80,0,10,${0.5 * a})`; c.fillRect(L.x, L.y, L.w, L.h); emoji('❤️', cx, cy, 70 * pulse, a); txt('ドクン…', cx, L.y + L.h - 30, 22, `rgba(255,200,200,${a})`); }
      }
      // PUSH ボタン
      if (sp && sp.pushWait) {
        const b2 = sp.r.btn || { col: 'yellow', type: 'push' }, pulse = 1 + Math.sin(now / 80) * 0.06, x = cx, y = L.y + L.h - 52;
        const CC = { yellow: ['#fff6c0', '#ffb800', '#b85a00'], red: ['#ffd0d0', '#ff3a4a', '#7a0010'], gold: ['#fffbe0', '#ffd700', '#a07000'] }[b2.col];
        let g; if (b2.col === 'rainbow') { g = c.createConicGradient ? c.createConicGradient(now / 200, x, y) : null; if (g) ['#ff3a3a', '#ffb800', '#fff23a', '#3aff6a', '#3ad0ff', '#8a3aff', '#ff3a3a'].forEach((cc2, i) => g.addColorStop(i / 6, cc2)); else g = '#ff3ad0'; }
        else { g = c.createRadialGradient(x - 10, y - 12, 4, x, y, 44 * pulse); g.addColorStop(0, CC[0]); g.addColorStop(0.45, CC[1]); g.addColorStop(1, CC[2]); }
        c.shadowColor = b2.col === 'rainbow' ? `hsl(${(now / 3) % 360},100%,60%)` : CC[1]; c.shadowBlur = calm() ? 8 : 30; c.fillStyle = g; c.beginPath(); c.arc(x, y, 40 * pulse, 0, 7); c.fill(); c.shadowBlur = 0;
        if (b2.type === 'long') { c.strokeStyle = '#fff'; c.lineWidth = 6; c.beginPath(); c.arc(x, y, 46, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, (sp.longP || 0) / 1.2)); c.stroke(); txt('長押し', x, y, 15, '#3a1000'); }
        else if (b2.type === 'mash') { txt(`連打 ${sp.mash || 0}/6`, x, y, 14, '#3a1000'); for (let i = 0; i < 6; i++) { c.fillStyle = i < (sp.mash || 0) ? '#fff' : 'rgba(255,255,255,.25)'; c.fillRect(x - 33 + i * 11, y + 26, 9, 6); } }
        else txt('PUSH', x, y, 18, b2.col === 'red' ? '#fff' : '#5a2000');
        c.save(); c.translate(cx, L.y + 92); c.rotate(-0.1); txt(b2.type === 'long' ? '長押しせよ!!' : b2.type === 'mash' ? '連打せよ!!' : '押せ!!', 0, 0, 40, '#fff', '#7a3a00', b2.col === 'red' ? '#ff3a4a' : b2.col === 'gold' ? '#ffd700' : b2.col === 'rainbow' ? '#fff' : '#ff9a00'); c.restore();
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
      const showBar = st.rush ? !(st.bonus && st.bonus.phase === 'open' && st.bonus.fromST) : ((st.kaku || st.jitan > 0) && !st.bonus);
      if (showBar) {
        const L = LCD; c.save(); c.beginPath(); c.roundRect ? c.roundRect(L.x, L.y, L.w, 24, [12, 12, 0, 0]) : c.rect(L.x, L.y, L.w, 24); c.clip();
        const g = c.createLinearGradient(L.x, 0, L.x + L.w, 0); g.addColorStop(0, 'rgba(80,0,10,.92)'); g.addColorStop(1, 'rgba(150,10,30,.92)'); c.fillStyle = g; c.fillRect(L.x, L.y, L.w, 24); c.restore();
        c.textBaseline = 'middle'; const yy = L.y + 12;
        let lx = L.x + 7;
        if (st.rush) {
          const n = st.rush.count, col = n >= 10 ? `hsl(${(now / 5) % 360},100%,65%)` : n >= 5 ? '#ff9a3a' : '#ffd56a';
          c.textAlign = 'left'; c.fillStyle = '#fff'; c.font = '900 11px sans-serif'; c.fillText('🔥RUSH', lx, yy); lx += c.measureText('🔥RUSH').width + 3;
          c.fillStyle = col; c.font = '900 14px sans-serif'; c.fillText(`${n}`, lx, yy); lx += c.measureText(`${n}`).width + 1;
          c.fillStyle = '#fff'; c.font = '900 10px sans-serif'; c.fillText('連目', lx, yy); lx += c.measureText('連目').width;
          c.textAlign = 'right'; c.fillStyle = '#ffd56a'; c.font = '900 11px sans-serif'; c.fillText(`TOTAL +${fmt(st.rush.total)}発`, L.x + L.w - 7, yy);
        }
        if (!st.bonus && (st.kaku || st.jitan > 0)) {
          const rx = st.rush ? L.x + L.w - 7 - (c.font = '900 11px sans-serif', c.measureText(`TOTAL +${fmt(st.rush.total)}発`).width) : L.x + L.w;
          const last = st.kaku && st.stLeft <= 10, label = st.kaku ? `ST 残り ${st.stLeft}` : `時短 残り ${st.jitan}`;
          c.font = '900 12px sans-serif'; const lw = c.measureText(label).width, av = rx - lx - 10; c.font = `900 ${Math.max(8, Math.min(12, 12 * av / lw))}px sans-serif`; c.textAlign = 'center';
          c.fillStyle = last ? (Math.floor(now / 250) % 2 ? '#ff6a7a' : '#fff') : st.kaku ? '#ffe9a0' : '#9fe8ff';
          c.fillText(label, (lx + rx) / 2, yy);
        }
      }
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
      if (st.spin && st.spin.phase === 'sp' && st.spin.r.reach === 'wolf') { const g = c.createRadialGradient(CX, CY, 150, CX, CY, R + 10); g.addColorStop(0, 'rgba(255,0,30,0)'); g.addColorStop(1, `rgba(255,0,30,${0.35 + Math.sin(now / 120) * 0.12})`); c.save(); c.beginPath(); c.arc(CX, CY, R + 8, 0, 7); c.clip(); c.fillStyle = g; c.fillRect(0, 0, BW, BH); c.restore(); }
    }
    function frame(now) {
      if (S !== st || !ov) return;
      let dt = now - st.lastT; st.lastT = now; if (dt > 100) dt = 100; st.acc += dt;
      while (st.acc >= 1000 / 60) { step(); st.acc -= 1000 / 60; }
      runTimeline(now);
      { const sp = st.spin; if (sp && sp.pushWait && sp.holding) { sp.longP += dt / 1000; if (sp.longP >= 1.2) pressPush(); } }
      render(now);
      st.raf = requestAnimationFrame(frame);
    }
    if (st.bestRen) { $('pc-bren').textContent = st.bestRen; $('pc-btot').textContent = '+' + fmt(st.bestTot); $('pc-rec').classList.add('on'); } else $('pc-rec').classList.remove('on');
    ui(); setPow(0.55);
    st.raf = requestAnimationFrame(frame);
  }

  window.Pachinko = { open, close, get isOpen() { return !!ov; }, _st: () => S, _test: { odds, WALLS, FRAME, SEGS_BASE, STAGE_SEGS, ATT_LID, PINS, RAIL_PINS, FR, LCD, START, POCKETS, ATT, WARP, MILL, GATE, TULIP, OUT, CX, CY, R, R_IN, RAIL_R, RAIL_A0, RAIL_A1, makeWorld: () => ({ balls: [], seq: 0, tulip: false, att: false }), launch, stepWorld, draw, P_HIT, P_HIT_KAKU } };
})();
