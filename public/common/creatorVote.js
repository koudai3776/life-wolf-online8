/* ═══════════════════════════════════════════════════════════════════
 * 👑 制作者の「投票権の継承」の箱（人狼ONLINE・LIFE WOLF 共通の見た目）
 *   CreatorVote.box({ n 使える票, u 使う票, save ためるを選んだか, day 今日／今回, next 次の日／次のラウンド, tom 明日／次 })
 *   押した時の動きは、それぞれのゲームの creatorWW.js・creatorLW.js（data-crn 票の数／data-crsave ためる）
 * ═══════════════════════════════════════════════════════════════════ */
(() => {
  'use strict';
  function box({ n, u, save, day = '今日', next = '次の日', tom = '明日' }) {
    const b = (i, t, o = {}) => `<button type="button" data-crn="${i}"${o.dis ? ' disabled' : ''}${o.lb ? ` aria-label="${o.lb}"` : ''} class="${o.on ? 'on' : ''}">${t}</button>`;
    // 5票までは数字のボタン。それより多いと画面からはみ出すので「－ ○票 ＋ 全部」
    const nums = n < 2 ? '' : (n <= 5 ? `<div class="n" role="group" aria-label="使う票の数">${Array.from({ length: n }, (_, i) => b(i + 1, `${i + 1}票`, { on: !save && u === i + 1 })).join('')}</div>`
      : `<div class="n st" role="group" aria-label="使う票の数">${b(u - 1, '－', { dis: u <= 1, lb: '1票へらす' })}<b class="${save ? '' : 'on'}">${u}票</b>${b(u + 1, '＋', { dis: u >= n, lb: '1票ふやす' })}${b(n, '全部', { on: !save && u === n })}</div>`)
      + `<small>使う票の数を選んで、相手に投票。残りは${next}へ</small>`;
    return `<div class="crv"><div class="h">👑 <span class="hd">投票権の継承：</span>いま ${n}票 使えます</div>${nums}<button type="button" class="sv${save ? ' on' : ''}" data-crsave="1" aria-pressed="${save}">${save ? `✅ ${day}はためます<span class="nb">（${tom}は${n + 1}票）</span>` : `💾 <span class="lg">${day}は投票しないで、</span>ためる<span class="nb">（${tom}は${n + 1}票）</span>`}</button></div>`;
  }
  const st = document.createElement('style');
  st.textContent = `
.crv{box-sizing:border-box;margin-top:10px;padding:10px 12px;border:1.5px solid #d9a93a;border-radius:12px;background:linear-gradient(100deg,#2a2008,#12122a);text-align:left}
.crv .h{font-weight:800;color:#ffd76a;font-size:14px}.crv small{display:block;color:#c3c9ee;font-size:12px;margin-bottom:7px}
.crv .n{display:flex;gap:7px;margin:8px 0 6px;flex-wrap:wrap}
.crv button,#sp-foot .crv button{width:auto;min-height:40px;padding:7px 11px;border:1.5px solid #5a66a8;border-radius:10px;background:#11142e;color:#dfe4ff;font:800 14px "Noto Sans JP","Hiragino Sans","Yu Gothic UI",sans-serif;cursor:pointer}
.crv .n button,#sp-foot .crv .n button{min-width:50px}.crv .n button.on,#sp-foot .crv .n button.on{background:#ffcf4a;border-color:#fff;color:#2a1a00}
.crv .sv,#sp-foot .crv .sv{display:block;width:100%;margin-top:8px;border-color:#ffd76a;background:#2b2410;color:#ffe49a}.crv small+.sv{margin-top:0!important}.crv .sv.on,#sp-foot .crv .sv.on{background:#ffcf4a;border-color:#fff;color:#2a1a00}
#sp-foot .crv .n button{flex:1;min-width:0;padding:7px 4px}.crv .n.st{align-items:center}.crv .st b{min-width:62px;text-align:center;padding:8px 6px;border-radius:10px;background:#11142e;color:#dfe4ff;font-size:16px}.crv .st b.on{background:#ffcf4a;color:#2a1a00}
#sp-foot .crv .st b{flex:1.3;min-width:0;padding:10px 2px}.crv button:disabled,#sp-foot .crv button:disabled{opacity:.35;cursor:default}.crv .nb{white-space:nowrap}
html.sp-land .crv small,html.sp-tight .crv small,html.sp-land .crv .lg{display:none}@media(max-width:400px){.crv .lg{display:none}}html.sp-land .crv{padding:8px 9px}html.sp-land .crv .h{font-size:12.5px}html.sp-land .crv .n{gap:5px;margin:6px 0}html.sp-land .crv .sv{margin-top:6px}
.crv button:focus-visible{outline:3px solid #9fb4ff;outline-offset:2px}
#sp-foot .crv{flex:1 0 100%;margin:0}html.sp-port #sp-foot:has(.crv){flex-wrap:wrap}#sp-foot .crv button{min-height:44px}
html.sp-land #sp-foot .crv{flex:none}html.sp-land #sp-foot .crv .n button,html.sp-land #sp-foot .crv .st b{white-space:nowrap;padding:7px 0;font-size:12.5px}html.sp-land .crv .hd{display:none}`;
  document.head.appendChild(st);
  window.CreatorVote = { box };
})();
