/* LIFE WOLF：移動フェーズのマップの演出（見た目だけ。順番・お金・時間には関係しない）
 *  A 今の番の人だけ、足元が光って名前の札が出る（コマの大きさや絵は変えない）  LwBoardFx.mark(box)
 *  B コマが1マスずつ跳ねて進み、止まる時に着地する                            LwBoardFx.hop / land
 *  C 自分の番のできごとは、マップの真ん中に大きいカードで出す（PC。スマホはこれまでの場所のまま） LwBoardFx.card */
(function () {
  const reduce = (() => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } })();
  const st = document.createElement('style');
  st.textContent = `
.lwt-g{position:absolute;z-index:-1;pointer-events:none;border-radius:50%;background:radial-gradient(ellipse closest-side,#fff8d0 0%,#ffdc6a 50%,#ffb830 100%);box-shadow:0 0 16px 8px rgba(255,205,80,.8);animation:lwtG 1.1s infinite alternate ease-in-out}
@keyframes lwtG{from{opacity:.7}to{opacity:1}}
.lwt-n{position:absolute;z-index:40;pointer-events:none;white-space:nowrap;max-width:none;padding:1px 8px;border-radius:8px;background:rgba(8,8,26,.88);border:1px solid #ffd76a;color:#fff;font-size:12px;font-weight:800;line-height:1.55;text-shadow:none}
html.sp .lwt-n{font-size:10px;padding:0 6px}
.sq:has(> .sq-pieces .piece.current-turn){z-index:23}
.sq-pieces .piece.current-turn{order:-1}
.sq-pieces.in-down .piece.current-turn,.sq-pieces.in-right .piece.current-turn,.sq-pieces.in-left .piece.current-turn{order:9}
.piece.hop{animation:none}
.lwt-r{position:absolute;width:5%;aspect-ratio:1;border-radius:50%;transform:translate(-50%,-50%);border:4px solid #ffe08a;pointer-events:none;z-index:12;box-sizing:border-box}
.lwc{position:absolute;inset:0;z-index:90;display:flex;align-items:center;justify-content:center;border-radius:14px;background:radial-gradient(circle,rgba(4,4,20,.35),rgba(4,4,20,.72))}
.lwc-in{width:270px;flex:none}
.lwc .evx{margin-top:0;transition:opacity .25s}
.lwc.big .evx{opacity:0}
.lwc .lw-action-btn{width:100%}
.lwc:has(.evx-flip[style*="opacity: 0"]) .lw-action-btn{opacity:0}
`;
  document.head.appendChild(st);
  const $id = id => document.getElementById(id);
  const phone = () => document.documentElement.classList.contains('sp') || innerWidth <= 768;
  /** 画面の px → マップの中の px（文字の大きさの設定で画面全体を拡大している時の分を割る） */
  const ratio = () => { const b = $id('lw-board'); return (b && b.offsetWidth && b.getBoundingClientRect().width / b.offsetWidth) || 1; };

  /* ---------- A 足元の光と名前の札 ---------- */
  function mark(box) {
    box.querySelectorAll('.lwt-g,.lwt-n').forEach(e => e.remove());
    const p = box.querySelector('.piece.current-turn');
    if (!p || p.classList.contains('stk-pop') || !p.offsetWidth) return;   // 9人以上が重なっている時は、前からある「◯◯ の番」の札を使う
    const w = p.offsetWidth, h = p.offsetHeight, up = h * (p.classList.contains('av') ? .06 : .125);   // 今の番のコマは少し大きく見せている分
    const cx = p.offsetLeft + w / 2, foot = p.offsetTop + h + up;
    const gw = Math.max(26, w * 1.25), gh = gw * .34;
    const g = document.createElement('div'); g.className = 'lwt-g';
    g.style.cssText = `width:${gw}px;height:${gh}px;left:${cx - gw / 2}px;top:${foot - gh * .62}px`;
    const n = document.createElement('div'); n.className = 'lwt-n'; n.textContent = p.title;
    box.append(g, n);
    // 札は、ほかの人のコマにかぶらない所（下のマスは上、上のマスは下、左右のマスは輪の内側）
    const nw = n.offsetWidth, nh = n.offsetHeight, k = ratio(), sq = box.parentElement.getBoundingClientRect(), b = box.getBoundingClientRect(), bd = $id('lw-board').getBoundingClientRect();
    const cy = p.offsetTop + h / 2, side = Math.max(up, 4) + 5;
    let x = cx - nw / 2, y = Math.min(0, p.offsetTop - up) - nh - 4;
    if (box.classList.contains('in-down')) y = Math.max(box.offsetHeight, foot + gh * .4) + 5;
    else if (box.classList.contains('in-right')) { x = Math.max(b.width, sq.right - b.left) / k + side; y = cy - nh / 2; }
    else if (box.classList.contains('in-left')) { x = Math.min(0, (sq.left - b.left) / k) - side - nw; y = cy - nh / 2; }
    x = Math.max((bd.left - b.left) / k + 2, Math.min((bd.right - b.left) / k - nw - 2, x));   // マップの端で切れないように
    n.style.left = x + 'px'; n.style.top = y + 'px';
  }
  function markAll() { document.querySelectorAll('.piece.current-turn').forEach(p => p.parentElement && mark(p.parentElement)); }

  /* ---------- B 跳ねて進む ---------- */
  const mid = e => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
  /** 今いるマスでの場所を覚える（コマを次のマスへ移す直前に呼ぶ） */
  function spot(box) {
    const o = {}; if (!box) return o;
    for (const [k, s] of [['p', '.piece.current-turn'], ['g', '.lwt-g'], ['n', '.lwt-n']]) { const e = box.querySelector(s); if (e) o[k] = mid(e); }
    return o;
  }
  /** 前の場所から今の場所まで、山なりに動かす */
  function arc(e, from, ms, high) {
    if (!e || !from) return;
    const to = mid(e), k = ratio(), dx = (from.x - to.x) / k, dy = (from.y - to.y) / k, f = [];
    for (let i = 0; i <= 8; i++) { const t = i / 8; f.push({ translate: `${dx * (1 - t)}px ${dy * (1 - t) - high * 4 * t * (1 - t)}px` }); }
    e.animate(f, { duration: ms });
  }
  const can = () => !reduce && 'translate' in document.documentElement.style;
  function hop(box, from, ms, last) {
    const p = box.querySelector('.piece.current-turn'); if (!p) return;
    p.classList.add('hop');
    const high = Math.max(14, p.offsetHeight * .8) * (last ? 1.4 : 1);
    arc(p, from.p, ms, high); arc(box.querySelector('.lwt-n'), from.n || from.p, ms, high); arc(box.querySelector('.lwt-g'), from.g || from.p, ms, 0);
    p.animate([{ scale: '1.14 .84' }, { scale: '.93 1.09', offset: .45 }, { scale: '1 1' }], { duration: ms });
  }
  function ring(sq, big) {
    const r = document.createElement('div'); r.className = 'lwt-r'; r.style.left = sq.style.left; r.style.top = sq.style.top;
    sq.parentElement.appendChild(r);
    r.animate([{ transform: 'translate(-50%,-50%) scale(.9)', opacity: big ? 1 : .6 }, { transform: `translate(-50%,-50%) scale(${big ? 2.6 : 1.35})`, opacity: 0 }], { duration: big ? 650 : 300, easing: 'ease-out', fill: 'both' }).onfinish = () => r.remove();
  }
  /** マスに足がついた時（big：止まるマス） */
  function land(box, big) {
    const sq = box.parentElement, ic = sq.querySelector('.sq-icon'); ring(sq, big);
    if (ic) ic.animate([{ filter: 'brightness(2.2)' }, { filter: 'none' }], { duration: 350 });
    if (!big) return;
    const p = box.querySelector('.piece.current-turn'); if (!p) return;
    const h = p.offsetHeight, y = s => `0 ${h * (1 - s) / 2}px`;
    p.animate([{ scale: '1.32 .64', translate: y(.64) }, { scale: '.9 1.13', translate: y(1.13), offset: .45 }, { scale: '1 1', translate: '0 0' }], { duration: 240, easing: 'ease-out' });
  }

  /* ---------- C 自分のできごと：真ん中の大きいカード ---------- */
  let ov = null;
  function closeCard(now) {
    const o = ov; if (!o) return; ov = null;
    const b = o.querySelector('#lw-ack-btn'); if (b) b.removeAttribute('id');
    if (now || reduce || !o.offsetWidth) { o.remove(); return; }
    o.style.pointerEvents = 'none';
    o.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'both' }).onfinish = () => o.remove();
  }
  /** true を返したら、真ん中に出した */
  function card(panel, ev, o) {
    closeCard(true);
    const bd = $id('lw-board');
    if (!o.isMe || phone() || !bd || !bd.offsetWidth || !window.LwEventFx) return false;
    panel.innerHTML = '<div class="action-idle" data-lwc>👈 マップの真ん中のカードを見てください</div>';
    const me = ov = document.createElement('div'); me.className = 'lwc'; me.innerHTML = '<div class="lwc-in"></div>'; bd.appendChild(me);
    const box = me.firstChild;
    LwEventFx.card(box, ev, Object.assign({}, o, { onBig: ms => { me.classList.add('big'); setTimeout(() => me.classList.remove('big'), ms); } })).catch(e => console.error(e));
    // マップに入る大きさにする
    const fit = () => { box.style.zoom = 1; box.style.zoom = Math.max(.7, Math.min(1.7, bd.offsetWidth / 560, (bd.offsetHeight - 24) / (box.scrollHeight || 1))); };
    fit(); me._fit = fit;
    if (!reduce) me.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220 });
    return true;
  }
  const act = $id('g-action');
  if (act) new MutationObserver(() => { if (ov && !act.querySelector('[data-lwc]')) closeCard(); }).observe(act, { childList: true });   // 右の欄が次の表示に変わったら、カードも消す
  if (window.ResizeObserver && $id('lw-board')) new ResizeObserver(() => { markAll(); if (ov && ov._fit) ov._fit(); }).observe($id('lw-board'));

  window.LwBoardFx = { mark, markAll, spot, hop, land, can, card, closeCard };
})();
