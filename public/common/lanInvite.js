/* ════════════════════════════════════════════════════════════════
   📡 友達を招待（待合室のボタン）
   ・同じWi-Fiにいる友達に、このパソコンのアドレス（http://192.168.○.○:3000）を
     QRコードと文字で見せる。開くと TOPページ（オープニング → ゲームを選ぶ → ルームIDを入れる）
   ・ルームIDは画面に大きく出すだけ（ホストが口で伝える）
   ・QRコードはインターネットにつながっていなくても作れるように、ここで作る
   使い方：LanInvite.open({ game: '🐺 人狼ONLINE', roomId: 'AB12CD' })
════════════════════════════════════════════════════════════════ */
(function () {
  /* ───────── QRコード（バイトモード・誤り訂正M・バージョン1〜6） ───────── */
  const QR = (function () {
    // [全体のコード語数, 1ブロックの誤り訂正コード語数, ブロック数, 位置合わせパターンの位置]
    const VER = [null, [26, 10, 1, []], [44, 16, 1, [6, 18]], [70, 26, 1, [6, 22]], [100, 18, 2, [6, 26]], [134, 24, 2, [6, 30]], [172, 16, 4, [6, 34]]];
    const EXP = new Array(512), LOG = new Array(256);
    for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; }
    for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
    const mul = (a, b) => (a && b) ? EXP[LOG[a] + LOG[b]] : 0;
    function rsGen(n) { let g = [1]; for (let i = 0; i < n; i++) { const ng = new Array(g.length + 1).fill(0); g.forEach((c, j) => { ng[j] ^= c; ng[j + 1] ^= mul(c, EXP[i]); }); g = ng; } return g; }
    function rsRem(data, n) { const g = rsGen(n), r = data.concat(new Array(n).fill(0)); for (let i = 0; i < data.length; i++) { const f = r[i]; if (f) for (let j = 0; j < g.length; j++) r[i + j] ^= mul(g[j], f); } return r.slice(data.length); }
    function make(text) {
      const bytes = Array.from(new TextEncoder().encode(text));
      let v = 1; for (; v <= 6; v++) { const [tot, ec, nb] = VER[v]; if (bytes.length + 2 <= tot - ec * nb) break; }
      if (v > 6) throw new Error('too long');
      const [tot, ecn, nb, al] = VER[v], dataN = tot - ecn * nb, size = 17 + 4 * v;
      // ビット列
      const bits = []; const put = (val, len) => { for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1); };
      put(4, 4); put(bytes.length, 8); bytes.forEach(b => put(b, 8));
      for (let i = 0; i < 4 && bits.length < dataN * 8; i++) bits.push(0);
      while (bits.length % 8) bits.push(0);
      const data = []; for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2));
      for (let p = 0; data.length < dataN; p++) data.push(p % 2 ? 0x11 : 0xEC);
      // ブロックに分けて誤り訂正を付け、交互に並べる
      const per = dataN / nb, blocks = [], ecs = [];
      for (let b = 0; b < nb; b++) { const d = data.slice(b * per, (b + 1) * per); blocks.push(d); ecs.push(rsRem(d, ecn)); }
      const cw = []; for (let i = 0; i < per; i++) blocks.forEach(d => cw.push(d[i])); for (let i = 0; i < ecn; i++) ecs.forEach(e => cw.push(e[i]));
      // 模様
      const M = Array.from({ length: size }, () => new Array(size).fill(null)), F = Array.from({ length: size }, () => new Array(size).fill(false));
      const set = (r, c, on) => { if (r < 0 || c < 0 || r >= size || c >= size) return; M[r][c] = on; F[r][c] = true; };
      const finder = (r, c) => { for (let i = -1; i <= 7; i++) for (let j = -1; j <= 7; j++) set(r + i, c + j, i >= 0 && i <= 6 && j >= 0 && j <= 6 && (i === 0 || i === 6 || j === 0 || j === 6 || (i >= 2 && i <= 4 && j >= 2 && j <= 4))); };
      finder(0, 0); finder(0, size - 7); finder(size - 7, 0);
      for (let i = 8; i < size - 8; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
      if (al.length) { const c = al[1]; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) set(c + i, c + j, Math.max(Math.abs(i), Math.abs(j)) !== 1); }
      set(size - 8, 8, true);   // 暗いモジュール
      for (let i = 0; i < 9; i++) { if (!F[8][i]) { F[8][i] = true; M[8][i] = false; } if (!F[i][8]) { F[i][8] = true; M[i][8] = false; } }
      for (let i = 0; i < 8; i++) { F[8][size - 1 - i] = true; M[8][size - 1 - i] = false; F[size - 1 - i][8] = true; if (M[size - 1 - i][8] === null) M[size - 1 - i][8] = false; }
      // データを置く（右下からジグザグ）
      const all = []; cw.forEach(b => { for (let i = 7; i >= 0; i--) all.push((b >> i) & 1); });
      let k = 0, up = true;
      for (let c = size - 1; c > 0; c -= 2) { if (c === 6) c--; for (let t = 0; t < size; t++) { const r = up ? size - 1 - t : t; for (let d = 0; d < 2; d++) { const cc = c - d; if (!F[r][cc]) { M[r][cc] = k < all.length ? !!all[k] : false; k++; } } } up = !up; }
      // マスク：8種類から見やすいものを選ぶ
      const MASK = [(r, c) => (r + c) % 2 === 0, (r) => r % 2 === 0, (r, c) => c % 3 === 0, (r, c) => (r + c) % 3 === 0, (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0, (r, c) => (r * c) % 2 + (r * c) % 3 === 0, (r, c) => ((r * c) % 2 + (r * c) % 3) % 2 === 0, (r, c) => ((r + c) % 2 + (r * c) % 3) % 2 === 0];
      function format(m) { const d = (0 << 3) | m; let b = d << 10; for (let i = 14; i >= 10; i--) if ((b >> i) & 1) b ^= 0x537 << (i - 10); return ((d << 10) | b) ^ 0x5412; }   // 誤り訂正M＝00
      function build(m) {
        const G = M.map((row, r) => row.map((v, c) => F[r][c] ? v : (v !== MASK[m](r, c))));
        const f = format(m), bit = i => ((f >> i) & 1) === 1;
        for (let i = 0; i <= 5; i++) G[i][8] = bit(i);
        G[7][8] = bit(6); G[8][8] = bit(7); G[8][7] = bit(8);
        for (let i = 9; i <= 14; i++) G[8][14 - i] = bit(i);
        for (let i = 0; i <= 7; i++) G[8][size - 1 - i] = bit(i);
        for (let i = 8; i <= 14; i++) G[size - 15 + i][8] = bit(i);
        G[size - 8][8] = true;
        return G;
      }
      function penalty(G) {
        let p = 0;
        for (let pass = 0; pass < 2; pass++) for (let i = 0; i < size; i++) { let run = 1; for (let j = 1; j < size; j++) { const a = pass ? G[j][i] : G[i][j], b = pass ? G[j - 1][i] : G[i][j - 1]; if (a === b) { run++; if (run === 5) p += 3; else if (run > 5) p++; } else run = 1; } }
        for (let i = 0; i < size - 1; i++) for (let j = 0; j < size - 1; j++) { const v = G[i][j]; if (v === G[i + 1][j] && v === G[i][j + 1] && v === G[i + 1][j + 1]) p += 3; }
        let dark = 0; G.forEach(r => r.forEach(v => { if (v) dark++; })); p += Math.floor(Math.abs(dark * 100 / (size * size) - 50) / 5) * 10;
        return p;
      }
      let best = null, bp = Infinity; for (let m = 0; m < 8; m++) { const G = build(m), q = penalty(G); if (q < bp) { bp = q; best = G; } }
      return best;
    }
    function svg(text, px) {
      const G = make(text), n = G.length, q = 3, tot = n + q * 2; let d = '';
      G.forEach((row, r) => row.forEach((v, c) => { if (v) d += `M${c + q},${r + q}h1v1h-1z`; }));
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${tot} ${tot}" width="${px}" height="${px}" shape-rendering="crispEdges" role="img" aria-label="QRコード"><rect width="${tot}" height="${tot}" fill="#fff"/><path d="${d}" fill="#0e1130"/></svg>`;
    }
    return { make, svg };
  })();

  /* ───────── 画面 ───────── */
  const CSS = `
#lan-ov{position:fixed;inset:0;z-index:9800;background:rgba(4,5,20,.8);display:flex;align-items:center;justify-content:center;padding:12px;font-family:inherit;opacity:0;transition:opacity .2s}
#lan-ov.on{opacity:1}
#lan-ov .bx{width:min(600px,94vw);max-height:92vh;overflow:auto;box-sizing:border-box;background:linear-gradient(180deg,#1f2558,#12153a);border:1px solid #4a51a0;border-radius:18px;padding:22px 26px;color:#eef;box-shadow:0 0 40px rgba(120,100,255,.35);line-height:1.6;text-align:left}
#lan-ov h3{margin:0;font-size:21px;font-weight:900;color:#7af0b8}
#lan-ov .d{font-size:13px;color:#b8c0f0;margin:2px 0 14px}
#lan-ov .mn{display:flex;gap:18px;align-items:center}
#lan-ov .qr{background:#fff;border-radius:14px;padding:6px;flex:none;line-height:0}
#lan-ov .inf{flex:1;min-width:0}
#lan-ov small{color:#9aa3d8;display:block;font-size:12px}
#lan-ov .ad{font-size:22px;font-weight:900;color:#ffd56a;font-family:monospace;word-break:break-all;margin:0 0 8px}
#lan-ov .rid{background:#0c0f2a;border:1px solid #2c3170;border-radius:12px;padding:6px 12px;margin-bottom:10px}
#lan-ov .rid b{font-size:26px;letter-spacing:.12em;color:#fff;font-family:monospace}
#lan-ov .rid span{font-size:12.5px;color:#cfd3ff;margin-left:6px}
#lan-ov .cp{width:100%;padding:10px;border-radius:999px;border:0;background:linear-gradient(90deg,#1f8a6a,#2fbf8a);color:#fff;font:inherit;font-weight:900;cursor:pointer}
#lan-ov .alt{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}#lan-ov .alt button{padding:3px 10px;border-radius:999px;border:1px solid #4a51a0;background:#14173a;color:#cfd3ff;font:inherit;font-size:11.5px;cursor:pointer}#lan-ov .alt button.on{border-color:#ffd56a;color:#ffd56a}
#lan-ov .tip{margin-top:14px;background:#0c0f2a;border:1px solid #2c3170;border-radius:12px;padding:10px 14px;font-size:12.5px;color:#b8c0f0}#lan-ov .tip b{color:#fff}
#lan-ov .tip .h{font-weight:800;font-size:13.5px;color:#eef;margin-bottom:2px}
#lan-ov .cl{width:100%;margin-top:14px;padding:11px;border-radius:999px;border:1px solid #4a51a0;background:#14173a;color:#cfd3ff;font:inherit;font-weight:800;cursor:pointer}
#lan-ov .ng{background:#2a1020;border:1px solid #8a3a4a;border-radius:12px;padding:12px 14px;font-size:13.5px;color:#ffd0d8}
@media (max-width:520px){#lan-ov .mn{flex-direction:column}#lan-ov .bx{padding:18px}}
.lan-inv-btn{margin-left:8px;padding:6px 14px;border-radius:999px;border:1px solid #2f8a6a;background:linear-gradient(90deg,#1f8a6a,#2fbf8a);color:#fff;font:inherit;font-weight:800;font-size:13px;cursor:pointer;box-shadow:0 0 12px rgba(60,220,160,.35);white-space:nowrap}
.lan-inv-btn:hover{filter:brightness(1.12)}
.rs-id-bar{flex-wrap:wrap;row-gap:6px}#lobby-room-banner{flex-wrap:wrap;row-gap:6px}
@media (max-width:520px){.lan-inv-btn{padding:5px 10px;font-size:12px;margin-left:6px}}`;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const isLocal = h => /^(localhost|127\.|\[?::1\]?$|0\.0\.0\.0)/.test(h);
  let ov = null;
  function css() { if (document.getElementById('lan-css')) return; const s = document.createElement('style'); s.id = 'lan-css'; s.textContent = CSS; document.head.appendChild(s); }
  function close() { if (!ov) return; const o = ov; ov = null; document.removeEventListener('keydown', onKey); o.classList.remove('on'); setTimeout(() => o.remove(), 200); }
  function onKey(e) { if (e.key === 'Escape') close(); }
  async function getAddresses() {
    const port = location.port || (location.protocol === 'https:' ? '443' : '80');
    const fmt = ip => `http://${ip}${port === '80' ? '' : ':' + port}`;
    if (!isLocal(location.hostname)) return [{ url: `${location.protocol}//${location.host}`, name: '' }];   // すでに 192.168… などで開いている
    try { const r = await fetch('/api/lan', { cache: 'no-store' }); const j = await r.json(); return (j.ips || []).map(x => ({ url: fmt(x.address), name: x.name })); }
    catch (e) { return []; }
  }
  function draw(opts, list, idx) {
    const box = ov.querySelector('.bx'), tip = `<div class="tip"><div class="h">🙋 つながらないときは</div>・友達も <b>同じWi-Fi</b>（ゲスト用ではない方）につないでいるか<br>・スマホのモバイルデータ（4G・5G）になっていないか<br>・このパソコンのネットワークが「プライベート」になっているか</div>`;
    const ridHtml = opts.roomId ? `<div class="rid"><small>ルームID（友達に伝えてね）</small><b>${esc(opts.roomId)}</b><span>（${esc(opts.game || '')}）</span></div>` : '';
    if (!list.length) {
      box.innerHTML = `<h3>📡 友達を招待</h3><div class="d">同じWi-Fiにつないでいる友達を、この部屋に呼べます。</div>
        <div class="ng">⚠️ このパソコンのアドレスが見つかりませんでした。<br>Wi-Fi（またはLANケーブル）につながっているか確かめてください。</div>${ridHtml ? '<div style="margin-top:12px">' + ridHtml + '</div>' : ''}${tip}<button class="cl">閉じる</button>`;
      return;
    }
    const cur = list[idx], short = cur.url.replace(/^https?:\/\//, '');
    box.innerHTML = `<h3>📡 友達を招待</h3><div class="d">同じWi-Fiにつないでいる友達は、QRコードかアドレスでTOPページを開いて、<b style="color:#fff">${esc(opts.game || 'ゲーム')}</b> を選び、ルームIDを入れると参加できます。</div>
      <div class="mn"><div class="qr">${QR.svg(cur.url, 176)}</div>
        <div class="inf"><small>参加用アドレス</small><div class="ad">${esc(short)}</div>${ridHtml}
          <button class="cp">📋 アドレスをコピー</button>
          ${list.length > 1 ? `<div class="alt"><small style="width:100%">つながらないときは、ほかのアドレスも試してね</small>${list.map((x, i) => `<button data-i="${i}" class="${i === idx ? 'on' : ''}">${esc(x.url.replace(/^https?:\/\//, ''))}</button>`).join('')}</div>` : ''}</div></div>
      ${tip}<button class="cl">閉じる</button>`;
  }
  function copy(text, btn) {
    const done = ok => { btn.textContent = ok ? '✅ コピーしました！' : '⚠️ コピーできませんでした'; setTimeout(() => { if (btn.isConnected) btn.textContent = '📋 アドレスをコピー'; }, 2000); };
    const legacy = () => { try { const t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;left:-9999px'; document.body.appendChild(t); t.select(); const ok = document.execCommand('copy'); t.remove(); done(ok); } catch (e) { done(false); } };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(() => done(true), legacy); else legacy();
  }
  async function open(opts) {
    opts = opts || {}; css(); close();
    ov = document.createElement('div'); ov.id = 'lan-ov';
    ov.innerHTML = '<div class="bx"><h3>📡 友達を招待</h3><div class="d">アドレスを調べています…</div></div>';
    document.body.appendChild(ov); requestAnimationFrame(() => ov && ov.classList.add('on'));
    document.addEventListener('keydown', onKey);
    const list = await getAddresses(); if (!ov) return;
    let idx = 0; draw(opts, list, idx);
    ov.addEventListener('click', e => {
      if (e.target === ov) return close();
      const b = e.target.closest('button'); if (!b) return;
      if (b.classList.contains('cl')) return close();
      if (b.classList.contains('cp')) return copy(list[idx].url, b);
      if (b.dataset.i != null) { idx = +b.dataset.i; draw(opts, list, idx); }
    });
  }
  /** 待合室のルームIDの横にボタンを付ける（getRoomId：その時のルームIDを返す関数） */
  function attach(afterEl, game, getRoomId) {
    if (!afterEl || afterEl.parentNode.querySelector('.lan-inv-btn')) return; css();
    const b = document.createElement('button'); b.type = 'button'; b.className = 'lan-inv-btn'; b.textContent = '📡 友達を招待';
    b.onclick = () => open({ game, roomId: (getRoomId() || '').trim() });
    afterEl.insertAdjacentElement('afterend', b);
  }
  window.LanInvite = { open, close, attach, _qr: QR };
})();
