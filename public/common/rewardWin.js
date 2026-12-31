/* 🎁 ごほうびのウインドウ（TOPページ・マイページ）
   RewardWin.got(needs, data)  … 今回手に入れた分だけを、大きく見せる（needs：[20, 30] のような節目の数）
   RewardWin.king(data)        … 実績100個のごほうび（制作者の登場の演出のあと）
   RewardWin.list(data)        … ごほうび一覧（まだの物は 🔒 で、あと何個かを出す）
   data … { n 今の実績の数, avatars:[{id,name,rank,tier,need}], ww:[{need,icon,name,team,desc}], lw:[…], img(id,px), onAvatar(), onClose() }   myPage.js が必要な時だけ読み込む */
(() => {
  'use strict';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  // 100個の特別なごほうび（まだの人には「？？？」としか出さない）
  const SPECIAL = [
    { icon: '<span class="rk-cr"></span>', name: '制作者', desc: 'とても強い役職。両方のゲームの「役職設定」から入れられます' },
    { icon: '👹', name: '鬼', desc: 'いちばん強いCPU。「CPU追加」の強さから選べます' },
    { icon: '🎬', name: 'スタッフロール', desc: 'マイページの「実績」から見られます' },
    { icon: '✨', name: '実績が105個に', desc: '100個のその先に、新しい5つが現れました' },
  ];
  const CSS = `#rw-win{position:fixed;inset:0;z-index:9850;display:flex;align-items:center;justify-content:center;background:rgba(3,4,14,.8);backdrop-filter:blur(3px);-webkit-backdrop-filter:blur(3px);opacity:0;transition:opacity .3s;color:#dde2fa;font-family:"Yu Gothic UI","Hiragino Sans","Noto Sans JP",sans-serif}
#rw-win.on{opacity:1}#rw-win .w{position:relative;width:min(620px,94vw);max-height:94vh;overflow:auto;box-sizing:border-box;padding:22px 24px 18px;border-radius:22px;background:linear-gradient(180deg,#1c2150,#0f1232);border:2px solid #ffd66b;box-shadow:0 0 46px rgba(255,200,90,.35),0 20px 60px rgba(0,0,0,.6);transform:scale(.88);transition:transform .45s cubic-bezier(.2,1.5,.4,1)}#rw-win.on .w{transform:none}
#rw-win .w.sp{border-color:transparent;background:linear-gradient(180deg,#221c5a,#0f0d30) padding-box,linear-gradient(110deg,#ff8f8f,#ffd76a,#a4ff8f,#7ad8ff,#c79bff) border-box}#rw-win .w.li{width:min(760px,94vw)}
#rw-win h2{margin:0;text-align:center;font-size:clamp(19px,2.4vmin + 11px,26px);color:#fff;text-shadow:0 0 16px rgba(255,210,100,.6)}#rw-win .ld{text-align:center;margin:3px 0 14px;font-size:13px;color:#ffd98a}
#rw-win h3{margin:14px 0 8px;font-size:14px;color:#ffd98a;letter-spacing:.06em;display:flex;align-items:center;gap:8px}#rw-win h3::after{content:'';flex:1;height:1px;background:linear-gradient(90deg,rgba(255,217,138,.5),transparent)}
#rw-win .av1{display:flex;align-items:center;justify-content:center;gap:20px;padding:8px 0 4px;flex-wrap:wrap}#rw-win .av1>div{text-align:center;animation:rwIn .55s cubic-bezier(.2,1.5,.4,1) both}#rw-win .av1 b{display:block;margin-top:6px;font-size:19px;color:#fff}#rw-win .av1 small{color:#ffd98a;font-size:13px}
#rw-win .g2{display:grid;grid-template-columns:1fr 1fr;gap:10px}#rw-win .rl{display:flex;gap:11px;align-items:center;padding:11px 12px;border-radius:13px;background:rgba(255,255,255,.05);border:1px solid rgba(160,170,240,.25);border-left:4px solid #8f9bff;animation:rwIn .5s cubic-bezier(.2,1.4,.4,1) both}
#rw-win .rl.village{border-left-color:#4adf8a}#rw-win .rl.wolf{border-left-color:#ff5a5a}#rw-win .rl.third{border-left-color:#ffc23a}#rw-win .rl.x{border-left-color:#d8a6ff}#rw-win .rl .ic{font-size:29px;width:38px;text-align:center;flex:none;line-height:1.1}#rw-win .rl b{display:block;font-size:15px;color:#fff}#rw-win .rl i{font-style:normal;font-size:11px;color:#9aa6e0}#rw-win .rl span.d{display:block;font-size:12px;color:#bcc4ec;line-height:1.45;margin-top:1px}
#rw-win .rk-cr{display:inline-block;width:36px;height:36px;border-radius:9px;border:1.5px solid #ffd76a;box-sizing:border-box;background:#2a1a3a url(image/creator_icon.webp) center/cover}
#rw-win .ht{margin:8px 0 0;text-align:center;font-size:12px;color:#9aa3d8}#rw-win .nx{margin:14px 0 0;padding:9px 12px;border-radius:11px;background:rgba(255,215,106,.08);border:1px dashed rgba(255,215,106,.4);text-align:center;font-size:13px;color:#ffe3a0}#rw-win .nx b{color:#fff;font-size:16px;margin:0 3px}
#rw-win .bt{position:sticky;bottom:-14px;margin-bottom:-6px;padding:8px 0;background:linear-gradient(transparent,#11133a 30%);display:flex;gap:10px;justify-content:center;margin-top:16px;flex-wrap:wrap}#rw-win .bt button{min-height:46px;padding:0 30px;border-radius:14px;font-weight:900;font-size:15px;font-family:inherit;cursor:pointer;border:1px solid #6a78e0;background:#262c6a;color:#fff}#rw-win .bt .ok{border:none;color:#2a1800;background:linear-gradient(90deg,#ffe48a,#ffb347);box-shadow:0 0 16px rgba(255,200,90,.45)}#rw-win button:focus-visible{outline:3px solid #fff}
#rw-win .rows{display:grid;gap:8px}#rw-win .ro{display:flex;align-items:center;gap:12px;padding:8px 12px;border-radius:12px;background:rgba(255,255,255,.05);border:1px solid rgba(160,170,240,.22);min-height:50px}#rw-win .ro .n{flex:none;width:56px;text-align:center;font-weight:900;font-size:19px;color:#ffd76a}#rw-win .ro .n small{font-size:11px}#rw-win .ro .v{flex:1;min-width:0;display:flex;flex-wrap:wrap;gap:3px 16px;align-items:center;font-size:14px;color:#fff;font-weight:700}#rw-win .ro .v img{vertical-align:middle}#rw-win .ro .s{flex:none;font-size:12px;color:#7dffb4;font-weight:800}#rw-win .ro.no{background:rgba(0,0,0,.18);border-style:dashed}#rw-win .ro.no .n{color:#7a83b8}#rw-win .ro.no .v{color:#7f88ba}#rw-win .ro.no .s{color:#9aa3d8}#rw-win .ro.nex{border:1px solid #ffd76a}#rw-win .ro.nex .s{color:#ffe08a}#rw-win .ro.no .av0{filter:brightness(0) invert(.42)}
#rw-win .w.kw{width:min(700px,95vw)}#rw-win .kg{display:flex;gap:16px;align-items:center;padding:10px 14px;border-radius:15px;border:2px solid transparent;background:linear-gradient(100deg,#4a2f14,#1a0f30 55%) padding-box,linear-gradient(110deg,#ff8f8f,#ffd76a,#a4ff8f,#7ad8ff,#c79bff) border-box}#rw-win .kg>img{height:min(24vh,158px);filter:drop-shadow(0 0 12px rgba(255,205,90,.75));flex:none}#rw-win .kg>div{flex:1;min-width:0}#rw-win .kg b{font-size:21px;color:#fff;display:block}#rw-win .kg small{font-size:12px;color:#ddd3f2}
#rw-win .pw{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:8px}#rw-win .pw span{padding:5px 9px;border-radius:8px;background:rgba(255,255,255,.07);border:1px solid rgba(255,215,106,.28);font-size:11.5px;line-height:1.4;color:#d9d4ee}#rw-win .pw i{display:block;font-style:normal;font-weight:800;color:#ffdf8e;font-size:12.5px}
#rw-win .g3{display:grid;grid-template-columns:repeat(3,1fr);gap:9px;margin-top:10px}#rw-win .g3 .rl{padding:8px 10px;gap:8px}#rw-win .g3 .rl b{font-size:14px}#rw-win .g3 .rl .ic{font-size:25px;width:32px}
#rw-win .ex{margin-top:11px;padding:10px 12px 8px;border-radius:13px;border:1px dashed #8d84ff;background:rgba(60,45,150,.25);text-align:center}#rw-win .ex p{margin:0;font-weight:800;font-size:15px;color:#fff}#rw-win .ex .fr{margin:0 5px;color:#9f9bcc}#rw-win .ex em{font-style:normal;color:#ffd76a}#rw-win .ex .ct{display:inline-block;margin:0 3px 0 7px;font-size:25px;color:#ffe27a;text-shadow:0 0 12px rgba(255,190,60,.8)}#rw-win .ex .ct.pp{animation:rwPp .28s}
#rw-win .ex .br{position:relative;height:10px;border-radius:6px;margin:7px 4px 8px;background:#2a2560;overflow:hidden}#rw-win .ex .br u{position:absolute;inset:0;background:linear-gradient(90deg,#ffb347,#ff6fae,#9a6bff);animation:rwBr 1.7s 1.45s cubic-bezier(.4,0,.2,1) both}#rw-win .ex .br s{position:absolute;right:0;top:0;bottom:0;width:4.76%;background:repeating-linear-gradient(90deg,rgba(255,255,255,.4) 0 2px,transparent 2px 5px)}#rw-win .ex .br s{animation:rwFd .4s 2.4s both}
#rw-win .ex .cl{display:flex;gap:8px;justify-content:center;margin-bottom:5px}#rw-win .ex .cl i{width:34px;height:34px;border-radius:9px;display:flex;align-items:center;justify-content:center;font-style:normal;font-weight:900;background:#120d38;border:1.5px solid #8d84ff;color:#cfc8ff;animation:rwCl .5s cubic-bezier(.2,1.8,.4,1) both}#rw-win .ex .cl i:last-child{border-color:#ffd76a;box-shadow:0 0 12px rgba(255,215,106,.55)}#rw-win .ex small{font-size:11.5px;color:#aaa6da}
@media(max-width:560px){#rw-win .kg{gap:10px;padding:9px}#rw-win .kg>img{height:118px}#rw-win .pw{gap:5px}#rw-win .pw span{font-size:10.5px;padding:4px 7px}#rw-win .g3{gap:6px}#rw-win .g3 .rl{flex-direction:column;text-align:center;padding:7px 4px;gap:3px;border-left-width:1px;border-top:3px solid #d8a6ff}#rw-win .g3 .rl b{font-size:12.5px}#rw-win .g3 .rl span.d{font-size:10.5px}}
@media(max-height:460px) and (min-width:640px){#rw-win .w.kw{width:min(840px,97vw);display:grid;grid-template-columns:1fr 262px;gap:7px 10px;padding:9px 16px 8px}#rw-win .kw>*{grid-column:1/-1;margin:0}#rw-win .kw h2{font-size:19px}#rw-win .kw .kg{grid-column:1;grid-row:3;padding:7px 10px;gap:10px}#rw-win .kw .kg>img{height:112px}#rw-win .kw .pw span{font-size:10.5px;padding:3px 7px}#rw-win .kw .ex{grid-column:2;grid-row:3;padding:8px;margin:0;display:flex;flex-direction:column;justify-content:center}#rw-win .kw .ex p{font-size:13px}#rw-win .kw .cl{gap:6px}#rw-win .kw .g3{grid-row:4;margin:0}#rw-win .kw .bt{grid-row:5;position:static;padding:0;margin:0}}
@keyframes rwPp{0%{transform:scale(1.55)}}@keyframes rwBr{from{right:0}to{right:4.76%}}@keyframes rwFd{from{opacity:0}}@keyframes rwCl{from{transform:scale(0) rotate(-40deg);opacity:0}}
@keyframes rwIn{from{opacity:0;transform:translateY(12px) scale(.88)}}
@media(max-width:560px){#rw-win .g2{grid-template-columns:1fr}#rw-win .w{padding:18px 14px 14px}#rw-win .ro{gap:8px;padding:7px 9px}#rw-win .ro .n{width:44px;font-size:16px}#rw-win .ro .v{font-size:13px}}@media(max-height:460px){#rw-win .w{width:min(760px,94vw);padding:12px 18px 10px}#rw-win .av1{gap:16px;padding:0}#rw-win .av1>div{display:flex;align-items:center;gap:14px}#rw-win .av1 b{margin:0}#rw-win .av1 img{width:56px!important;height:56px!important}#rw-win h3{margin:7px 0 5px}#rw-win .ld{margin-bottom:6px}#rw-win .bt{margin-top:10px}#rw-win .nx{margin-top:8px}}
@media(prefers-reduced-motion:reduce){#rw-win *{animation:none!important;transition:none!important}}`;
  function open(html, cls, d) {
    const old = document.getElementById('rw-win'); if (old) old.remove();
    if (!document.getElementById('rw-css')) { const s = document.createElement('style'); s.id = 'rw-css'; s.textContent = CSS; document.head.appendChild(s); }
    const el = document.createElement('div'); el.id = 'rw-win'; el.innerHTML = `<div class="w ${cls}" role="dialog" aria-modal="true" aria-label="ごほうび">${html}</div>`;
    const close = go => { removeEventListener('keydown', key, true); el.classList.remove('on'); setTimeout(() => el.remove(), 320); if (go && d.onAvatar) d.onAvatar(); else if (d.onClose) d.onClose(); };
    const key = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
    el.addEventListener('click', e => { const b = e.target.closest('button'); if (b) return close(b.dataset.go === 'av'); if (e.target === el) close(); }); addEventListener('keydown', key, true);
    document.body.appendChild(el); requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('on'))); const ok = el.querySelector('.ok'); if (ok) ok.focus({ preventScroll: true });
  }
  const marks = d => [...new Set([...d.avatars, ...d.ww, ...d.lw].map(x => x.need))].sort((a, b) => a - b);
  const what = (d, m) => { const a = d.avatars.filter(x => x.need === m).map(() => 'ごほうびアバター'), w = d.ww.concat(d.lw).filter(x => x.need === m).map(x => `${x.icon} ${x.name}`); return m === 100 ? '特別なごほうび' : a.concat(w.length ? [`新しい役職 ${w.join('・')}`] : []).join('、'); };
  const next = d => { const m = marks(d).find(x => x > d.n); return m ? `<div class="nx">次のごほうびまで、あと<b>${m - d.n}</b>個<br>${esc(what(d, m))}</div>` : ''; };
  function got(needs, d) {
    const on = x => needs.includes(x.need), av = d.avatars.filter(on), ww = d.ww.filter(on), lw = d.lw.filter(on), sp = needs.includes(100), top = Math.max(...needs);
    const role = (r, g, i) => `<div class="rl ${r.team}" style="animation-delay:${.25 + i * .1}s"><div class="ic">${r.icon}</div><div><i>${g}</i><b>${esc(r.name)}</b><span class="d">${esc(r.desc)}</span></div></div>`;
    open(`<h2>🎁 ごほうびを手に入れた！</h2><div class="ld">実績 ${top}個 達成</div>
      ${av.length ? `${ww.length || sp ? '<h3>🖼️ アバター</h3>' : ''}<div class="av1">${av.map((a, i) => `<div style="animation-delay:${.1 + i * .1}s">${d.img(a.id, av.length > 2 ? 64 : 96)}<b>${esc(a.name)}</b><small>${esc(a.rank)}</small></div>`).join('')}</div>` : ''}
      ${ww.length || lw.length ? `<h3>🔓 新しい役職</h3><div class="g2">${Array.from({ length: Math.max(ww.length, lw.length) }, (_, i) => (ww[i] ? role(ww[i], '🐺 人狼ONLINE', i * 2) : '') + (lw[i] ? role(lw[i], '🎲 LIFE WOLF', i * 2 + 1) : '')).join('')}</div><p class="ht">部屋のホストになった時、「役職設定」から使えます</p>` : ''}
      ${sp ? `<h3>👑 特別なごほうび</h3><div class="g2">${SPECIAL.map((r, i) => `<div class="rl x" style="animation-delay:${.35 + i * .12}s"><div class="ic">${r.icon}</div><div><b>${r.name}</b><span class="d">${r.desc}</span></div></div>`).join('')}</div>` : ''}
      ${next(d)}<div class="bt">${av.length ? '<button type="button" data-go="av">アバターを選ぶ</button>' : ''}<button type="button" class="ok">OK</button></div>`, sp ? 'sp' : '', d);
    try { if (window.LwAudio) LwAudio.sfx(sp ? 'villageWin' : 'reveal'); } catch (e) { /* 無視 */ }
  }
  /** 👑 実績100個：制作者・鬼・スタッフロールと、実績が105個に広がる動き */
  const POWER = [['投票権の継承', '票をためて、まとめて使える'], ['輪廻転生', '襲われても、一度だけ復活'], ['千里眼', '正確な役職を見破る'], ['創造主の加護', '自分への票を、一度だけ消す']];
  function king(d) {
    const z = d.avatars.find(x => x.need === 100);
    open(`<h2>👑 実績100個 コンプリート！</h2><div class="ld">すべてを集めたあなたへの、ごほうびです</div>
      <div class="kg"><img alt="" src="image/creator.webp"><div><b>制作者</b><small>とても強い役職。人狼ONLINE と LIFE WOLF の両方で使えます</small><div class="pw">${POWER.map(p => `<span><i>${p[0]}</i>${p[1]}</span>`).join('')}</div></div></div>
      <div class="g3">${z ? `<div class="rl x"><div class="ic">${d.img(z.id, 32)}</div><div><b>${esc(z.name)}</b><span class="d">いちばん光るアバター</span></div></div>` : ''}<div class="rl x"><div class="ic">👹</div><div><b>CPU「鬼」</b><span class="d">CPU追加から選べます</span></div></div><div class="rl x"><div class="ic">🎬</div><div><b>スタッフロール</b><span class="d">マイページの「実績」から</span></div></div></div>
      <div class="ex"><p>🏆 実績が<span class="fr">100個</span><em>→</em><b class="ct">100</b>個 に広がりました</p><div class="br"><u></u><s></s></div><div class="cl">${Array.from({ length: 5 }, (_, i) => `<i style="animation-delay:${(1.5 + i * .32).toFixed(2)}s">${i === 4 ? '🏆' : '？'}</i>`).join('')}</div><small>残りの5つは、自分の力で見つけてください</small></div>
      <div class="bt"><button type="button" class="ok">OK</button></div>`, 'sp kw', d);
    const ct = document.querySelector('#rw-win .ct'), t0 = Date.now(), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;   // 100 → 105 と数える（下のマスが1つ現れるごとに）
    const iv = setInterval(() => { if (!ct.isConnected) return clearInterval(iv); const n = calm ? 105 : Math.min(105, 100 + Math.max(0, Math.floor((Date.now() - t0 - 1500) / 320) + 1)); if (+ct.textContent !== n) { ct.textContent = n; ct.classList.remove('pp'); void ct.offsetWidth; ct.classList.add('pp'); } if (n >= 105) clearInterval(iv); }, 40);
  }
  function list(d) {
    const nx = marks(d).find(x => x > d.n);
    open(`<h2>🎁 ごほうび一覧</h2><div class="ld">今の実績：${d.n}個</div><div class="rows">${marks(d).map(m => {
      const ok = d.n >= m, av = d.avatars.filter(x => x.need === m), ro = d.ww.concat(d.lw).filter(x => x.need === m);
      const v = av.map(a => `<span><span class="${ok ? '' : 'av0'}">${d.img(a.id, 32)}</span> ${ok ? esc(a.name) : 'アバター'}</span>`).concat(ro.map(r => `<span>${r.icon} ${esc(r.name)}</span>`)).concat(m === 100 ? (ok ? SPECIAL.map(r => `<span>${r.name === '制作者' ? '👑' : r.icon} ${r.name}</span>`) : ['<span>？？？</span>']) : []).join('');
      return `<div class="ro ${ok ? '' : 'no'} ${m === nx ? 'nex' : ''}"><div class="n">${m}<small>個</small></div><div class="v">${v}</div><div class="s">${ok ? '✓ 入手' : `🔒 あと${m - d.n}個`}</div></div>`; }).join('')}</div><div class="bt"><button type="button" class="ok">閉じる</button></div>`, 'li', d);
  }
  window.RewardWin = { got, king, list };
})();
