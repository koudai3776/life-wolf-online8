/* 📱 スマホ版：遊び方説明の「見出しボタン」（押すとその場所へ飛ぶ・今読んでいる所が青くなる）
 *   ページの見出し（h2）から自動で作るので、説明文を直してもここは直さなくてよい。PCでは表示しない（spGuide.css） */
(function () {
  'use strict';
  const menu = document.querySelector('.tab-menu'); if (!menu) return;
  const bar = document.createElement('div'); bar.id = 'g-bar';
  menu.before(bar); bar.appendChild(menu);
  const jump = document.createElement('div'); jump.id = 'g-jump'; bar.appendChild(jump);
  let list = [], lock = 0;
  const shown = () => getComputedStyle(jump).display !== 'none';
  function build() {
    jump.innerHTML = ''; list = [];
    document.querySelectorAll('.tab-content.active .section').forEach(sec => {
      const h = sec.querySelector('h2'); if (!h || !sec.getClientRects().length) return;
      const b = document.createElement('button'); b.type = 'button'; b.textContent = h.textContent.trim();
      b.onclick = () => { lock = Date.now() + 700; mark(b); document.documentElement.style.setProperty('--gbar', bar.offsetHeight + 8 + 'px'); sec.scrollIntoView({ block: 'start' }); };
      jump.appendChild(b); list.push([sec, b]);
    });
    spy();
  }
  function mark(b) {
    if (!b || b.classList.contains('on')) return;
    list.forEach(x => x[1].classList.toggle('on', x[1] === b));
    jump.scrollLeft = b.offsetLeft - jump.offsetLeft - (jump.clientWidth - b.offsetWidth) / 2;
  }
  function spy() {
    if (!list.length || Date.now() < lock || !shown()) return;
    const y = bar.offsetHeight + 40; let cur = list[0][1];
    for (const [s, b] of list) if (s.getBoundingClientRect().top <= y) cur = b;
    if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) cur = list[list.length - 1][1];
    mark(cur);
  }
  addEventListener('scroll', spy, { passive: true });
  addEventListener('resize', spy);
  // 人狼ONLINE／Life♥Wolf を切り替えたら、スマホでは上から読めるように先頭へ
  document.querySelectorAll('.tab').forEach(t => t.addEventListener('click', () => { if (shown()) scrollTo(0, 0); build(); }));
  document.querySelectorAll('.mode-btn').forEach(t => t.addEventListener('click', build));
  build();
})();
