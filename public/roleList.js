/* ═══════════════════════════════════════════════════════════════════
 * 📜 役職の構成（人狼ONLINE・LIFE WOLF 共通）
 *   ゲーム中の ☰メニュー「📜 役職の構成」で開く一覧。役職を押すと説明が開く
 *   中身はサーバーに聞く（server/roleList.js）。ホストの設定で隠している部屋では、見せてよい分しか届かない
 *   使い方: RoleList.setup({ pre: 'lw:' か '', roomId(), roles(extra) → [{ id, name, icon, team, desc, lock }]（lock：まだ解放されていない役職）, area() → 重ねてよい欄 })
 *           RoleList.open(役職id) ／ close() ／ fetch(cb) ／ block(d, 見出し)：チャットに出す「8人中↓」の表
 * ═══════════════════════════════════════════════════════════════════ */
(() => {
  'use strict';
  const TEAMS = [['village', '🏘️ 村人陣営', '#9fe8b0'], ['wolf', '🐺 人狼陣営', '#ff9aa8'], ['fox', '🦊 妖狐陣営', '#ffdc6a'], ['lover', '💕 恋人陣営', '#ffa9d0'], ['other', '✨ 第三陣営', '#dcbcff']];
  const known = t => TEAMS.some(x => x[0] === t) ? t : 'other';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let api = null, data = null, on = {}, asked = 0;

  function setup(a) { api = a; }
  function fetch(cb) { if (api && api.roomId()) socket.emit(api.pre + 'getCompo', { roomId: api.roomId() }, d => cb(d || null)); }

  function open(id) {
    const n = ++asked, menu = document.getElementById('gm-panel'); if (menu) menu.classList.remove('open');
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();   // Enterキーでもう一度開いたり、サイコロの邪魔になったりしないように
    fetch(d => { if (!d || n !== asked) return; data = d; on = id ? { [id]: true } : {}; draw(); });
  }
  function close() { asked++; ['rl-box', 'rl-dim'].forEach(i => { const e = document.getElementById(i); if (e) e.remove(); }); data = null; }

  function groups(d) {
    const all = api.roles(d.extra);
    return TEAMS.map(([t, label, color]) => ({ t, label, color, n: (d.factions || {})[t] || 0,
      rows: all.filter(r => known(r.team) === t && (d.roles ? d.roles[r.id] > 0 : !r.lock)).map(r => Object.assign({ n: d.roles ? d.roles[r.id] : 0 }, r)) }));
  }
  const row = r => `<button type="button" class="rl-r${on[r.id] ? ' on' : ''}" data-r="${esc(r.id)}" aria-expanded="${!!on[r.id]}"><span class="rl-l"><i>${esc(r.icon)}</i>${esc(r.name)}${r.n ? `<b>×${r.n}</b>` : '<b></b>'}<em>${on[r.id] ? '▲' : '▼'}</em></span>${on[r.id] ? `<span class="rl-d">${esc(r.desc)}</span>` : ''}</button>`;
  const list = (gs, count) => gs.filter(g => g.rows.length).map(g => `<div class="rl-g" style="color:${g.color}"><span>${g.label}</span>${count ? `<span>${g.n}人</span>` : ''}</div>${g.rows.map(row).join('')}`).join('');

  function draw() {
    css();
    const d = data, gs = groups(d), sp = document.documentElement.classList.contains('sp');
    let el = document.getElementById('rl-box');
    if (!el) {
      if (sp) { const dim = document.createElement('div'); dim.id = 'rl-dim'; document.body.appendChild(dim); }
      el = document.createElement('div'); el.id = 'rl-box'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '役職の構成');
      el.addEventListener('click', e => {
        e.stopPropagation();   // 押した行は描き直しで消えるので、「外を押した」と間違えないように
        if (e.target.closest('.rl-x')) return close();
        const b = e.target.closest('[data-r]'); if (b) { on[b.dataset.r] = !on[b.dataset.r]; b.blur(); draw(); }
      });
      document.body.appendChild(el);
    }
    const top = (el.querySelector('.rl-b') || {}).scrollTop || 0;
    const sub = d.mine ? (d.mode === 'hidden' ? '🙈 ほかの人には秘密です' : '🏳️ ほかの人には、陣営の人数だけ見えます') + '（ホストだけ全部見えます）' : '';
    const body = d.roles ? list(gs, true)
      : d.mode === 'faction' ? gs.filter(g => g.n).map(g => `<div class="rl-big" style="color:${g.color}"><span>${g.label}</span><span>${g.n}人</span></div>`).join('') + '<div class="rl-g rl-c">くわしい役職は秘密です</div>' + '<div class="rl-g rl-c rl-may">📖 出るかもしれない役職</div>' + list(gs)
      : '<div class="rl-sec">🙈 この部屋では秘密です<small>どの役職が何人いるかは分かりません</small></div><div class="rl-g rl-c rl-may">📖 出るかもしれない役職</div>' + list(gs);
    el.innerHTML = `<div class="rl-h"><span>📜 この部屋の役職</span><button type="button" class="rl-x" aria-label="閉じる">✕</button></div><div class="rl-s">全部で${d.total}人${d.mode === 'hidden' && !d.mine ? '' : '・始まった時の人数です'}${sub ? `<br>${sub}` : ''}</div><div class="rl-b">${body}</div>`;
    el.querySelector('.rl-b').scrollTop = top;
    place(el, sp);
  }
  /** PC：プレイヤー一覧などの欄に重ねて出す（マップは隠さない）。左下の ☰📝 はよける */
  function place(el, sp) {
    el.classList.toggle('sp', sp); if (sp) { el.removeAttribute('style'); return; }
    const a = api.area(); if (!a) return;
    const z = parseFloat(document.documentElement.style.zoom) || 1, r = a.getBoundingClientRect(), low = r.left < 120 ? 66 : 12;
    const w = Math.max(250, Math.min(560, r.width / z - 12)), left = Math.max(6, Math.min(r.left / z + 6, innerWidth / z - w - 6));
    Object.assign(el.style, { left: left + 'px', top: r.top / z + 6 + 'px', width: w + 'px', maxHeight: Math.max(180, innerHeight / z - r.top / z - 6 - low) + 'px' });
  }
  addEventListener('resize', () => { const el = document.getElementById('rl-box'); if (el && data) { if (el.classList.contains('sp') !== document.documentElement.classList.contains('sp')) close(); else place(el, el.classList.contains('sp')); } });
  document.addEventListener('click', () => { if (document.getElementById('rl-box')) close(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });

  /** チャットに出す表。隠している部屋（hidden）では null */
  function block(d, title) {
    if (!d || d.mode === 'hidden') return null;
    css();
    const el = document.createElement('div'); el.className = 'rl-blk';
    const gs = groups(d), rows = d.mode === 'full' ? gs.flatMap(g => g.rows.map(r => ({ c: g.color, h: `${esc(r.icon)} ${esc(r.name)} ${r.n}人`, id: r.id, n: r.n }))).sort((a, b) => b.n - a.n)
      : gs.filter(g => g.n).map(g => ({ c: g.color, h: `${g.label} ${g.n}人`, n: g.n })).sort((a, b) => b.n - a.n);
    el.innerHTML = `<div class="rl-bt">${esc(title)}</div><div class="rl-bn">${d.total}人中↓</div>` + rows.map(r => r.id ? `<button type="button" data-r="${esc(r.id)}" style="color:${r.c}"><span>${r.h}</span><small>ⓘ</small></button>` : `<div style="color:${r.c}">${r.h}</div>`).join('');
    el.addEventListener('click', e => { const b = e.target.closest('[data-r]'); if (b) { e.stopPropagation(); open(b.dataset.r); } });
    return el;
  }

  function css() {
    if (document.getElementById('rl-css')) return;
    const st = document.createElement('style'); st.id = 'rl-css';
    st.textContent = `
#rl-box{position:fixed;z-index:8820;display:flex;flex-direction:column;box-sizing:border-box;background:#0f1230;border:1px solid #4a55a0;border-radius:14px;box-shadow:0 10px 34px rgba(0,0,0,.7);color:#eef0ff;overflow:hidden;font-family:"Noto Sans JP","Hiragino Sans","Yu Gothic UI",sans-serif;animation:rlIn .16s ease-out}
.rl-h{flex:none;display:flex;align-items:center;justify-content:space-between;padding:10px 10px 2px 14px;font-weight:800;font-size:16px}
.rl-x{width:34px;height:34px;border-radius:50%;border:0;background:#262b5a;color:#fff;font-size:15px;cursor:pointer}.rl-x:hover{background:#39408a}
.rl-s{flex:none;padding:0 14px 10px;font-size:12.5px;line-height:1.6;color:#b9c1ec;border-bottom:1px solid #2a3170}
.rl-b{overflow:auto;padding:4px 14px 14px;overscroll-behavior:contain}
.rl-g{display:flex;justify-content:space-between;margin:12px 0 5px;font-size:13.5px;font-weight:800}.rl-c{justify-content:center;color:#b9c1ec}.rl-may{margin-top:20px;padding-top:14px;border-top:1px solid #2a3170}
.rl-r{display:block;width:100%;box-sizing:border-box;margin:5px 0;padding:8px 11px;border:1px solid transparent;border-radius:10px;background:#1a1e48;color:#eef0ff;font-family:inherit;text-align:left;cursor:pointer}.rl-r:hover,.rl-r:focus-visible{border-color:#6f7de0;outline:none}
.rl-l{display:flex;align-items:center;gap:9px;min-height:26px;font-weight:700;font-size:15px}.rl-l i{font-style:normal;font-size:20px;line-height:1}.rl-l b{margin-left:auto;color:#ffe08a}.rl-l em{font-style:normal;color:#9aa5e4;font-size:11px}
.rl-d{display:block;margin:6px 0 2px;font-size:13px;line-height:1.7;color:#d5daf8}
.rl-big{display:flex;justify-content:space-between;margin:10px 0;padding:15px 16px;border-radius:12px;background:#1a1e48;font-size:17px;font-weight:800}
.rl-sec{margin:14px 0 6px;padding:18px 8px;border-radius:12px;background:#1a1e48;text-align:center;font-weight:800;font-size:17px}.rl-sec small{display:block;margin-top:6px;font-weight:500;font-size:13px;color:#c5ccf4}
#rl-dim{position:fixed;inset:0;z-index:8890;background:rgba(0,0,0,.55)}
#rl-box.sp{z-index:8891;left:0;right:0;bottom:0;max-width:560px;margin:0 auto;max-height:80%;border-radius:20px 20px 0 0;animation:rlUp .2s ease-out}
#rl-box.sp .rl-h{padding:14px 14px 2px 18px;font-size:19px}#rl-box.sp .rl-x{width:44px;height:44px}#rl-box.sp .rl-s{padding:0 18px 12px;font-size:14px}#rl-box.sp .rl-b{padding:4px 18px calc(24px + env(safe-area-inset-bottom,0px))}
#rl-box.sp .rl-l{min-height:34px;font-size:17px}#rl-box.sp .rl-d{font-size:15px}
html.sp-land #rl-box.sp{max-height:92%}html.sp-land #rl-box.sp .rl-h{padding-top:6px}
.gm-panel .rl-menu{order:-1;border-color:#7b86dd;background:#2a3070}html.sp .gm-panel .rl-menu{display:none}
html.sp .gm-panel .sp-only [data-a=roles]{border-color:#7b86dd;background:#2a3070}html.sp-land .gm-panel .sp-only [data-a=roles]{grid-column:1/3}
.rl-blk{margin:10px 0;text-align:left}.rl-bt{font-weight:700;font-size:14px;color:#e8eaf0;margin-bottom:4px}.rl-bn{font-size:12px;color:#97a5cc;margin-bottom:6px}
.rl-blk>button,.rl-blk>div[style]{display:flex;justify-content:space-between;align-items:center;width:100%;box-sizing:border-box;padding:3px 4px;border:0;border-radius:6px;background:none;font-family:inherit;font-size:14px;font-weight:600;line-height:1.6;text-align:left}.rl-blk>button{cursor:pointer}.rl-blk>button:hover{background:rgba(255,255,255,.06)}.rl-blk small{opacity:.55;font-size:11px}
@keyframes rlIn{from{opacity:0;transform:translateY(6px)}}@keyframes rlUp{from{transform:translateY(40%);opacity:0}}
@media(prefers-reduced-motion:reduce){#rl-box,#rl-box.sp{animation:none}}`;
    document.head.appendChild(st);
  }
  document.addEventListener('DOMContentLoaded', css);
  window.RoleList = { setup, open, close, fetch, block };
})();
