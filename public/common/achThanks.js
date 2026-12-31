/* 🌈 実績105個コンプリートのお祝い：虹色に光るトロフィーと「遊んでくれて、ありがとう！」
   AchThanks.show({ at: 解除した時刻, total: 105 })   myPage.js の showThanks が、必要な時だけ読み込む。言葉を変える時は、下の TEXT だけ */
(() => {
  'use strict';
  const TEXT = { head: '実績コンプリート', main: ['遊んでくれて、', 'ありがとう！'], sub: ['ここまで来てくれたあなたに、', 'いちばんのトロフィーを。'] };
  const line = l => l.map(t => `<span>${t}</span>`).join('');   // 狭い画面では、言葉の切れ目で折り返す
  const CSS = `#ach-thanks p span{display:inline-block}#ach-thanks{position:fixed;inset:0;z-index:2147482000;display:flex;align-items:center;justify-content:center;overflow:hidden;background:radial-gradient(circle at 50% 42%,#2b2160 0%,#0d0b2a 55%,#04040f 100%);color:#fff;text-align:center;font-family:"Yu Gothic UI","Hiragino Sans","Noto Sans JP",sans-serif;opacity:0;transition:opacity .6s}
#ach-thanks.on{opacity:1}#ach-thanks .ray{position:absolute;left:50%;top:42%;width:200vmax;height:200vmax;margin:-100vmax;background:repeating-conic-gradient(from 0deg,rgba(255,150,150,.13) 0 6deg,transparent 6deg 12deg,rgba(255,225,130,.13) 12deg 18deg,transparent 18deg 24deg,rgba(160,255,160,.12) 24deg 30deg,transparent 30deg 36deg,rgba(130,215,255,.13) 36deg 42deg,transparent 42deg 48deg,rgba(210,165,255,.14) 48deg 54deg,transparent 54deg 60deg);animation:atSp 60s linear infinite;-webkit-mask:radial-gradient(circle,#000 0,transparent 46%);mask:radial-gradient(circle,#000 0,transparent 46%)}
#ach-thanks .in{position:relative;padding:12px 18px;max-width:92vw}#ach-thanks svg{display:block;margin:0 auto;width:min(44vh,300px,64vw);height:auto;filter:drop-shadow(0 0 24px rgba(255,235,190,.45));animation:atPop .9s cubic-bezier(.2,1.5,.4,1) both,atFl 4s ease-in-out .9s infinite}
#ach-thanks svg .hue{animation:atHue 5s linear infinite}
#ach-thanks h2{margin:14px 0 2px;font-size:clamp(14px,2.4vmin + 5px,20px);letter-spacing:.2em;color:#ffe08a}#ach-thanks h2 b{letter-spacing:.04em;margin-left:.4em}
#ach-thanks p.m{margin:4px 0 8px;font-weight:900;font-size:clamp(25px,5vmin + 8px,52px);line-height:1.35;background:linear-gradient(90deg,#ffb0a0,#ffe08a,#b8ffa8,#9ae0ff,#dcb8ff,#ffb0a0);background-size:200% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:atMv 6s linear infinite}
#ach-thanks p.s{margin:0;color:#d5d2f2;font-size:clamp(13px,1.8vmin + 5px,17px);line-height:1.7}#ach-thanks p.d{margin:6px 0 0;color:#8f8cc0;font-size:12px}
#ach-thanks button{margin-top:16px;min-height:44px;padding:0 30px;border-radius:22px;border:1px solid rgba(255,255,255,.65);background:rgba(20,16,60,.65);color:#fff;font-weight:700;font-size:15px;font-family:inherit;cursor:pointer}#ach-thanks button:focus-visible{outline:3px solid #ffe08a}
#ach-thanks i{position:absolute;top:-24px;width:9px;height:15px;border-radius:2px;animation:atFall linear infinite}
@keyframes atSp{to{transform:rotate(360deg)}}@keyframes atHue{to{filter:hue-rotate(360deg)}}@keyframes atMv{to{background-position:200% 0}}@keyframes atPop{0%{transform:scale(.2) rotate(-12deg);opacity:0}100%{transform:none;opacity:1}}@keyframes atFl{50%{transform:translateY(-8px)}}@keyframes atFall{to{transform:translateY(112vh) rotate(760deg)}}
@media (max-height:460px){#ach-thanks .in{display:grid;grid-template-columns:auto 1fr;gap:0 30px;align-items:center;text-align:left}#ach-thanks svg{width:min(66vh,230px);grid-row:1/6}#ach-thanks button{justify-self:start;margin-top:10px}#ach-thanks h2{margin-top:0}}
@media (prefers-reduced-motion:reduce){#ach-thanks *{animation:none!important}#ach-thanks i{display:none}}`;
  const CUP = `<svg viewBox="0 0 200 210" role="img" aria-label="虹色のトロフィー"><defs><linearGradient id="atR" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff4f5e"/><stop offset=".22" stop-color="#ffb62e"/><stop offset=".44" stop-color="#5fe05a"/><stop offset=".66" stop-color="#2fb4ff"/><stop offset="1" stop-color="#a65cff"/></linearGradient><linearGradient id="atS" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity=".38"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#1b0f4a" stop-opacity=".35"/></linearGradient></defs>
<g class="hue"><path d="M48 40H20c-6 0-9 4-8 11 3 27 20 44 46 47M152 40h28c6 0 9 4 8 11-3 27-20 44-46 47" fill="none" stroke="url(#atR)" stroke-width="13" stroke-linecap="round"/><path d="M42 20h116c2 60-14 104-58 112C56 124 40 80 42 20z" fill="url(#atR)"/><path d="M89 128h22l5 34H84z" fill="url(#atR)"/></g>
<path d="M42 20h116c2 60-14 104-58 112C56 124 40 80 42 20z" fill="url(#atS)"/><ellipse cx="100" cy="20" rx="58" ry="8" fill="#fff" opacity=".75"/><path d="M56 34c0 36 7 62 22 80" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".8"/>
<path d="M100 44l8.800 18.600 20.400 2.600-15 14.200 3.800 20.200L100 89.800 82 99.600l3.800-20.200-15-14.200 20.400-2.600z" fill="#fff" opacity=".95"/>
<path d="M66 162h68l6 18H60z" fill="#4a3a92"/><rect x="50" y="180" width="100" height="20" rx="5" fill="#2c2168" stroke="#ffe08a" stroke-width="2"/><text x="100" y="195" text-anchor="middle" font-size="13" font-weight="800" fill="#ffe08a" font-family="sans-serif">THANK YOU</text></svg>`;
  function show({ at, total } = {}) {
    if (document.getElementById('ach-thanks')) return;
    if (!document.getElementById('at-css')) { const s = document.createElement('style'); s.id = 'at-css'; s.textContent = CSS; document.head.appendChild(s); }
    const C = ['#ff9a9a', '#ffd76a', '#a6ff94', '#7ad8ff', '#cf9bff'], el = document.createElement('div'), d = at ? new Date(at) : null; el.id = 'ach-thanks'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', TEXT.head);
    el.innerHTML = `<div class="ray"></div>${Array.from({ length: 46 }, (_, i) => `<i style="left:${Math.random() * 100}%;background:${C[i % 5]};animation-duration:${(4 + Math.random() * 4).toFixed(1)}s;animation-delay:${(-Math.random() * 8).toFixed(1)}s"></i>`).join('')}
      <div class="in">${CUP}<h2>${TEXT.head}<b>${total || 105} / ${total || 105}</b></h2><p class="m">${line(TEXT.main)}</p><p class="s">${line(TEXT.sub)}</p>${d ? `<p class="d">${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 達成</p>` : ''}<button type="button">閉じる</button></div>`;
    const close = () => { removeEventListener('keydown', key, true); el.classList.remove('on'); setTimeout(() => el.remove(), 600); }, key = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
    el.querySelector('button').onclick = close; addEventListener('keydown', key, true); document.body.appendChild(el);
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('on'))); el.querySelector('button').focus({ preventScroll: true });
    try { if (window.LwAudio) LwAudio.sfx('villageWin'); } catch (e) { /* 無視 */ }
  }
  window.AchThanks = { show };
})();
