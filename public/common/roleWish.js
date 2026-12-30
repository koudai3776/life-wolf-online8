/* ════════════════════════════════════════════════════════════════
   🎯 役職の決め方（人狼ONLINE・LIFE WOLF 共通の画面）
   ・「ゲーム開始」の直後に出る、役職を選ぶ画面（希望を出す・自分で決める の時だけ）。全員が決めたら、オープニング → ゲームへ
   ・そのあとの、裏向きのカードを引く演出（希望を出す の時だけ）
     どの役職になるかは、始まった時にサーバーが決めている。どのカードを引いても同じ
   使い方: RoleWish.setup({ game, roomId(), roles(pool) })
             pool = { 役職id: 人数 }（構成を隠している部屋では null）／ roles() = [{ id, name, icon, cls, n }]
           RoleWish.draw(info, { icon, name, team, cls }) → Promise（引き終わったら解決）／ RoleWish.stop()
════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const sfx = n => { try { if (window.LwAudio) LwAudio.sfx(n); } catch (e) { /* 無視 */ } };
  const snd = (c, v) => { try { if (window.LwAudio && LwAudio.wish) LwAudio.wish(c, v); } catch (e) { /* 音が鳴らなくても、ゲームは止めない */ } };   // 🎵 この画面専用の音
  const calm = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
  let api = null, g = null, last = 0, cur = null;   // g：開いている「選ぶ画面」の様子（サーバーから2秒ごとに届く）
  const pre = () => api.game === 'lw' ? 'lw:' : '';

  const HINT = {
    random: '役職は、いつも通りランダムに配られます',
    wish: 'ゲーム開始を押すと、全員がやりたい役職を1つ選べます。希望した役職に、なりやすくなります（必ずではありません）',
    self: 'ゲーム開始を押したあと、選んだ役職に必ずなれます。人間が1人の部屋だけで使えます（役職の実績は数えません）',
  };
  const LABEL = { random: '🎲 役職：ランダム', wish: '🎯 役職：希望を出す', self: '✋ 役職：自分で決める' };

  /* ── 🎯 選ぶ画面（ゲーム開始の直後） ── */
  function setup(a) { api = a; }
  function show(d) {
    if (!api || !d || d.roomId !== api.roomId()) return;
    const first = !g; css(); g = d; last = Date.now();
    let el = document.getElementById('role-wish');
    if (!el) {
      el = document.createElement('div'); el.id = 'role-wish'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '役職を選ぶ');
      el.innerHTML = '<div class="rw-box"><div class="rw-h"></div><div class="rw-g"></div><div class="rw-f"><div class="rw-n" aria-live="polite"></div><div class="rw-btns"></div><div class="rw-w"></div></div></div>';
      el.addEventListener('click', onClick); document.body.appendChild(el);
    }
    if (first) { const w = d.lead > 400 ? d.lead : 0; snd('start', w + 900);   // 🎵 曲は、選ぶ画面が全部出そろってから（浮かび上がるのに0.5秒 → ひと呼吸おいて始める）
      if (w) lead(el, w); const o = document.getElementById('rw-note'); if (o) o.remove(); }
    paint();
  }
  /** 選ぶ画面が出る前の「間」：部屋が暗くなって、ひと呼吸おいてから、選ぶ画面が浮かび上がる */
  function lead(el, ms) {
    el.classList.add('lead');
    const c = document.createElement('div'); c.className = 'rw-lead'; c.innerHTML = '<i>🔮</i><b>役職を選ぶ時間です</b>'; el.appendChild(c);
    setTimeout(() => c.classList.add('out'), Math.max(0, ms - 450));
    setTimeout(() => { el.classList.remove('lead'); c.remove(); }, ms);
  }
  function paint() {
    const el = document.getElementById('role-wish'); if (!el || !g) return;
    if (g.seat) return seat(el);
    const self = g.mode === 'self', roles = api.roles(g.roles), on = roles.find(r => r.id === g.wish), put = (q, h) => { const e = el.querySelector(q); if (e._h !== h) { e._h = h; e.innerHTML = h; } };
    const any = self ? '🎲 ランダム' : '🎲 なんでもいい';
    const btn = (r, sel) => `<button type="button" class="rw-o ${r.cls || ''}${sel ? ' on' : ''}" data-r="${esc(r.id)}" aria-pressed="${sel}"${g.ok ? ' disabled' : ''}><i>${esc(r.icon)}</i>${esc(r.name)}${r.n > 1 ? `<small>×${r.n}</small>` : ''}</button>`;
    el.classList.toggle('ok', !!g.ok);
    put('.rw-h', `<h2>${self ? '✋ なりたい役職を選んでください' : '🎯 やりたい役職は？'}</h2><p>${self ? '選んだ役職で始まります（役職の実績は数えません）' : '希望した役職に、なりやすくなります<span style="display:inline-block">（必ずではありません）</span><br> 🔒 何を選んだかは、ほかの人には見えません'}</p>`);
    put('.rw-g', btn({ id: '', icon: '🎲', name: self ? 'ランダム' : 'なんでもいい' }, !on) + roles.map(r => btn(r, r === on)).join(''));
    put('.rw-n', (g.ok ? '✅ ' : '') + (on ? `${esc(on.icon)} ${esc(on.name)}` : any) + (g.ok ? ' に決めました' : ''));
    put('.rw-btns', (g.host ? '<button type="button" class="rw-x" data-a="cancel">やめる</button>' : '') + (g.ok ? '<button type="button" class="rw-x" data-a="undo">選び直す</button>' : '<button type="button" class="rw-go" data-a="ok">これにする</button>'));
    tick();
  }
  /** 👑 制作者になる人：選ばずに、みんなが決めるのを待つ */
  function seat(el) {
    const put = (q, h) => { const e = el.querySelector(q); if (e._h !== h) { e._h = h; e.innerHTML = h; } };
    el.classList.add('ok');
    put('.rw-h', '<h2>👑 あなたは「制作者」になります</h2><p>ほかの人が、やりたい役職を選んでいます。<span style="display:inline-block">少し待ってください</span></p>'); put('.rw-g', ''); put('.rw-n', '');
    put('.rw-btns', g.host ? '<button type="button" class="rw-x" data-a="cancel">やめる</button>' : ''); tick();
  }
  function tick() {
    const el = document.getElementById('role-wish'); if (!el || !g) return;
    if (Date.now() - last > 8000) return hide(true);   // 部屋がなくなった・通信が切れたまま
    const left = g.left === null ? null : Math.max(0, g.left - Math.floor((Date.now() - last) / 1000));
    if (left !== null && left <= 10 && left > 0) snd('tail', 10 - left);
    el.querySelector('.rw-w').innerHTML = [g.total > 1 ? `<b>${g.done} / ${g.total}人</b>が決めました` : '', left === null ? '' : `あと <b class="${left <= 10 ? 'hot' : ''}">${left}</b>秒`].filter(Boolean).join('<span>・</span>');
  }
  setInterval(tick, 500);
  /** back：始まらなかった時（部屋の曲に戻す） */
  function hide(back) { if (g) snd('stop', back === true); g = null; const el = document.getElementById('role-wish'); if (el) el.remove(); }
  function onClick(e) {
    const b = e.target.closest('button'); if (!b || !g) return;
    const send = (ev, d) => socket.emit(pre() + ev, Object.assign({ roomId: g.roomId }, d));
    if (b.dataset.a === 'cancel') return send('wishCancel');
    if (b.dataset.a) { g.ok = b.dataset.a === 'ok'; if (g.ok) snd('done'); else sfx('pop'); send('wishDone', { on: g.ok }); return paint(); }
    if (g.ok || b.dataset.r === undefined || b.dataset.r === g.wish) return;
    g.wish = b.dataset.r; snd('pick'); send('setWish', { role: g.wish }); paint();
  }
  function note(t) {
    css(); const o = document.getElementById('rw-note'); if (o) o.remove();
    const el = document.createElement('div'); el.id = 'rw-note'; el.setAttribute('role', 'status'); el.textContent = t; document.body.appendChild(el); setTimeout(() => el.remove(), 4000);
  }
  if (typeof socket !== 'undefined') bind();
  function bind() {
    ['', 'lw:'].forEach(p => {
      socket.on(p + 'wishGate', show);
      socket.on(p + 'wishCancel', d => { if (!g) return; const host = g.host; hide(true); note(d && d.why === 'members' ? '⚠️ 部屋の人数が変わったため、開始を取りやめました' : host ? '開始を取りやめました' : '⏳ ホストが開始を取りやめました'); });
      ['gameStarted', 'resync'].forEach(ev => socket.on(p + ev, () => hide()));
      socket.on(p + 'kicked', () => hide(true));
    });
  }

  addEventListener('pagehide', () => hide(true));   // TOPページの中で開いている時：画面を閉じたら、音も止める

  /* ── 🃏 カードを引く ── */
  /** 役職の確認の窓は、カードの下でもう開き終わっている → 出てくる動きを最初からやり直す（ランダムの時と同じ見た目） */
  function popRole() { ['rr-card', 'role-modal-card'].forEach(id => { const e = document.getElementById(id); if (e) { e.style.animation = 'none'; void e.offsetWidth; e.style.animation = ''; e.scrollTop = 0; } }); }
  function stop() { if (cur) { const c = cur; cur = null; c.timers.forEach(clearTimeout); clearInterval(c.iv); c.el.remove(); c.done(); } }
  function draw(info, role) {
    css(); stop();
    return new Promise(done => {
      const el = document.createElement('div'); el.id = 'role-draw'; el.className = calm() ? 'calm' : ''; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '役職のカードを引く');
      const n = Math.max(3, Math.min(8, info.cards || 8)), back = window.location.pathname.includes('lifeWolf') ? '🎲' : '🌙', c = cur = { el, done, timers: [], iv: 0, picked: false };
      let left = info.sec || 10;
      const at = (ms, f) => c.timers.push(setTimeout(() => { if (cur === c) f(); }, ms));
      el.innerHTML = `<h2>カードを1枚、引いてください</h2><div class="rd-cs" style="--c:${n};--m:${Math.ceil(n / 2)}">${Array.from({ length: n }, (_, i) => `<button type="button" class="rd-c" style="animation-delay:${i * 60}ms" aria-label="${i + 1}枚目のカード"><span>${back}</span></button>`).join('')}</div><p>あと <b>${left}</b>秒（選ばなければ、自動で引きます）</p>`;
      document.body.appendChild(el);
      c.iv = setInterval(() => { if (cur !== c) return; left--; const b = el.querySelector('p b'); if (b) b.textContent = Math.max(0, left); if (left <= 0) pick(el.querySelectorAll('.rd-c')[Math.floor(Math.random() * n)]); }, 1000);
      el.querySelectorAll('.rd-c').forEach(b => b.addEventListener('click', () => pick(b)));
      function pick(b) {
        if (c.picked || cur !== c) return; c.picked = true; clearInterval(c.iv); sfx('pop');
        el.querySelectorAll('.rd-c').forEach(x => { x.disabled = true; x.classList.add(x === b ? 'up' : 'off'); });
        el.querySelector('p').textContent = ' ';
        at(750, () => {
          const top = info.hit ? '<div class="rd-hit">🎯 希望どおり！</div>' : info.wish ? '<div class="rd-mis">今回は、こちらの役職です</div>' : '<div class="rd-mis">あなたの役職は…</div>';
          el.innerHTML = `${top}<div class="rd-big ${esc(role.cls || '')}"><i>${esc(role.icon)}</i><b>${esc(role.name)}</b><em>${esc(role.team)}</em></div>`;
          // 少し見せたら、そのまま役職の確認画面へ（確認のボタンは次の画面の1回だけ。発表の音も、次の画面が出た時に鳴らす）
          const next = () => { stop(); popRole(); sfx('reveal'); };
          at(2600, next);
          at(500, () => el.addEventListener('click', next, { once: true }));   // 待てない人は、画面を押せばすぐ進む
        });
      }
    });
  }

  function css() {
    if (document.getElementById('rw-css')) return;
    const st = document.createElement('style'); st.id = 'rw-css';
    st.textContent = `
#role-wish{position:fixed;inset:0;z-index:99980;display:flex;align-items:center;justify-content:center;padding:16px;box-sizing:border-box;background:radial-gradient(ellipse at 50% 30%,#2b2470,#0b0a24 62%,#05050f);color:#fff;font-family:"Noto Sans JP","Hiragino Sans","Yu Gothic UI",sans-serif;animation:rwIn .35s ease-out}
.rw-lead{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;transition:opacity .45s}.rw-lead.out{opacity:0}
.rw-lead i{font-style:normal;font-size:clamp(54px,9vh,84px);line-height:1;filter:drop-shadow(0 0 26px rgba(170,140,255,.9));animation:rwOrb 1.6s .35s both ease-out}.rw-lead b{font-size:clamp(20px,3vw,30px);letter-spacing:.12em;text-shadow:0 0 18px rgba(150,130,255,.8);animation:rwUp .8s .75s both ease-out}
#role-wish .rw-box{transition:opacity .5s,transform .5s}#role-wish.lead .rw-box{opacity:0;transform:translateY(14px);visibility:hidden}
@keyframes rwOrb{from{opacity:0;transform:scale(.6)}}@keyframes rwUp{from{opacity:0;transform:translateY(12px)}}
.rw-box{width:min(720px,100%);max-height:100%;display:flex;flex-direction:column;text-align:center}
.rw-h h2{margin:0;font-size:clamp(21px,3vw,31px);letter-spacing:.03em;text-shadow:0 0 18px rgba(150,130,255,.8);text-wrap:balance}.rw-h p{margin:8px 0 0;font-size:14px;line-height:1.7;color:#c5ccf4;text-wrap:balance}
.rw-g{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;margin:4px -16px 0;padding:18px 16px;overflow:auto;min-height:60px}
.rw-o{display:flex;align-items:center;gap:8px;min-height:54px;padding:6px 12px;border-radius:14px;background:#11132f;border:2px solid #3a4180;color:#e2e6ff;font-family:inherit;font-weight:700;font-size:15px;line-height:1.25;text-align:left;cursor:pointer}
.rw-o i{font-style:normal;font-size:24px;line-height:1}.rw-o small{font-size:12px;opacity:.85;margin-left:auto}.rw-o:hover:not(:disabled),.rw-o:focus-visible{border-color:#8d7dff;outline:none}
.rw-o.w{border-color:#7a3048;color:#ffaab7}.rw-o.t{border-color:#7a6430;color:#ffd994}.rw-o.on{background:linear-gradient(135deg,#ffd76a,#ffb03a);border-color:#fff0c0;color:#2a1700;box-shadow:0 0 18px rgba(255,200,90,.55)}
#role-wish.ok .rw-o{cursor:default}#role-wish.ok .rw-o:not(.on){opacity:.35}
.rw-f{flex:none;padding-top:2px}.rw-n{font-size:17px;font-weight:800;color:#ffe9b0}
.rw-btns{display:flex;justify-content:center;gap:12px;margin:12px 0 10px}.rw-btns button{min-height:52px;border-radius:14px;font-family:inherit;font-weight:900;font-size:17px;cursor:pointer}
.rw-go{padding:0 44px;border:0;background:linear-gradient(90deg,#ffe48a,#ffb347);color:#2a1800}.rw-x{padding:0 22px;border:1.5px solid #5a62a8;background:#15183a;color:#d5dbf8}
.rw-w{min-height:1.6em;font-size:15px;color:#c5ccf4}.rw-w b{color:#fff;font-size:17px}.rw-w b.hot{color:#ff8a8a}.rw-w span{margin:0 8px;opacity:.6}
#rw-note{position:fixed;left:50%;top:18%;transform:translateX(-50%);z-index:99995;width:max-content;max-width:86vw;box-sizing:border-box;padding:14px 22px;border-radius:14px;background:#1c1a48;border:1.5px solid #7b6cff;color:#fff;font-weight:700;font-size:15px;box-shadow:0 10px 30px rgba(0,0,0,.6)}
@media(max-width:640px){.rw-g{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.rw-o{padding:6px 10px}}
@media(max-height:480px){#role-wish{padding:8px 16px}.rw-h p br{display:none}.rw-h p{margin-top:2px;font-size:12.5px}.rw-h h2{font-size:19px}.rw-g{margin-top:0;padding:10px 16px;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:7px}.rw-o{min-height:44px;font-size:14px;padding:4px 10px}.rw-f{display:flex;align-items:center;justify-content:center;gap:16px;padding-top:6px}.rw-btns{margin:0}.rw-btns button{min-height:44px}}
@media(prefers-reduced-motion:reduce){#role-wish,.rw-lead i,.rw-lead b{animation:none}}@keyframes rwIn{from{opacity:0}}
#role-draw{text-wrap:balance;position:fixed;inset:0;z-index:99990;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:24px;padding:20px;box-sizing:border-box;overflow:auto;background:radial-gradient(ellipse at 50% 42%,#2b2470,#0b0a24 62%,#05050f);color:#fff;font-family:"Noto Sans JP","Hiragino Sans","Yu Gothic UI",sans-serif;text-align:center}
#role-draw h2{margin:0;font-size:clamp(20px,3.2vw,34px);letter-spacing:.05em;text-shadow:0 0 18px rgba(150,130,255,.8)}#role-draw p{margin:0;min-height:1.6em;color:#c5ccf4;font-size:15px}
.rd-cs{display:grid;grid-template-columns:repeat(var(--c),minmax(0,112px));gap:clamp(8px,1.5vw,18px);padding:18px 4px 8px}
.rd-c{position:relative;width:100%;aspect-ratio:.7;padding:0;border-radius:12px;border:2.5px solid #d9b65a;background:repeating-linear-gradient(45deg,#2a2168 0 8px,#231b58 8px 16px);display:flex;align-items:center;justify-content:center;box-shadow:0 8px 20px rgba(0,0,0,.5);cursor:pointer;transition:transform .3s,opacity .4s,box-shadow .3s,filter .4s;animation:rdIn .5s cubic-bezier(.2,1.3,.4,1) backwards}
.rd-c::after{content:'';position:absolute;inset:7px;border:1.5px solid rgba(217,182,90,.55);border-radius:7px}.rd-c span{font-size:clamp(28px,4vw,46px);filter:drop-shadow(0 0 8px rgba(255,220,120,.7))}
.rd-c:hover,.rd-c:focus-visible{transform:translateY(-8px);box-shadow:0 0 26px rgba(255,215,110,.7);outline:none}.rd-c.up{transform:translateY(-16px) scale(1.08);border-color:#fff2c0;box-shadow:0 0 36px rgba(255,215,110,1)}.rd-c.off{opacity:.25;filter:saturate(.4);transform:none;box-shadow:none}
.rd-big{width:min(250px,58vw,38vh);aspect-ratio:.7;border-radius:20px;border:4px solid #ffe08a;background:linear-gradient(170deg,#3b3390,#191544);box-shadow:0 0 60px rgba(255,210,100,.6);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;animation:rdFlip .6s cubic-bezier(.2,1,.4,1)}
.rd-big i{font-style:normal;font-size:min(86px,13vh);line-height:1.1}.rd-big b{font-size:clamp(22px,4vh,32px)}.rd-big em{font-style:normal;font-size:13px;color:#8df0b4;border:1px solid #3f9f6a;border-radius:20px;padding:3px 14px}.rd-big.w{background:linear-gradient(170deg,#7a2040,#2a0c1c)}.rd-big.w em{color:#ff9fae;border-color:#a04058}.rd-big.t{background:linear-gradient(170deg,#7a5a18,#2a1c08)}.rd-big.t em{color:#ffd98a;border-color:#a08040}
.rd-hit{font-size:clamp(23px,3.4vw,34px);font-weight:900;color:#ffe27a;text-shadow:0 0 22px #ffb52e;animation:rdPop .6s cubic-bezier(.2,1.6,.4,1)}.rd-mis{font-size:20px;font-weight:800;color:#c5ccf4}
@media(max-width:640px) and (orientation:portrait){.rd-cs{grid-template-columns:repeat(var(--m),minmax(0,84px))}}
@media(max-height:480px){#role-draw{gap:10px;padding:10px}.rd-cs{grid-template-columns:repeat(var(--c),minmax(0,78px));padding:12px 4px 4px}.rd-big{width:min(170px,40vh);gap:4px}}
#role-draw.calm *{animation:none!important;transition:none!important}
@keyframes rdIn{from{opacity:0;transform:translateY(40px) rotate(-6deg)}}@keyframes rdFlip{from{transform:rotateY(90deg) scale(.8)}}@keyframes rdPop{from{transform:scale(.4);opacity:0}}`;
    document.head.appendChild(st);
  }

  window.RoleWish = { setup, preload: () => snd('load'), draw, stop, HINT, LABEL, bind };
})();
