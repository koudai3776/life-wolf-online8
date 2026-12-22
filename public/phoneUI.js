/* 📱 スマホの縦画面：下の帯と、プレイヤー一覧の「▼ あと○人」（見た目は phoneUI.css） */
(function () {
  const bar = document.createElement('div'); bar.id = 'phone-bar'; document.body.appendChild(bar);

  /** 一覧の枠（スクロールする所）に、下に隠れている人数を出す。押すと下へ送る */
  function watch(panelId, listId, rowSel) {
    const panel = document.getElementById(panelId), list = document.getElementById(listId);
    if (!panel || !list) return;
    const more = document.createElement('button');
    more.type = 'button'; more.className = 'pl-more none';
    panel.appendChild(more);
    let raf = 0;
    const update = () => {
      raf = 0;
      if (!panel.clientHeight) return;
      const limit = panel.getBoundingClientRect().bottom - 18;
      // 行の半分より多く隠れている人を「あと○人」と数える
      const n = [...list.querySelectorAll(rowSel)].filter(r => { const b = r.getBoundingClientRect(); return b.top + b.height / 2 > limit; }).length;
      more.classList.toggle('none', !n);
      const t = n ? `▼ あと${n}人` : '';
      if (more.textContent !== t) more.textContent = t;
    };
    const ask = () => { if (!raf) raf = requestAnimationFrame(update); };
    more.addEventListener('click', () => panel.scrollBy({ top: panel.clientHeight * 0.7, behavior: 'smooth' }));
    panel.addEventListener('scroll', ask, { passive: true });
    window.addEventListener('resize', ask);
    new MutationObserver(ask).observe(list, { childList: true, subtree: true });
    if (window.ResizeObserver) new ResizeObserver(ask).observe(panel);
    ask();
  }
  /* LIFE WOLF の盤面：「確認して次へ」が下の帯にかくれたら、見える所まで自動でずらす */
  const act = document.getElementById('g-action');
  if (act) new MutationObserver(() => {
    if (!bar.offsetHeight) return;
    [60, 900].forEach(ms => setTimeout(() => {
      const b = document.getElementById('lw-ack-btn'); if (!b || !b.offsetHeight) return;
      const over = b.getBoundingClientRect().bottom + 10 - (innerHeight - bar.offsetHeight);
      if (over > 0) scrollBy({ top: over, behavior: 'smooth' });
    }, ms));
  }).observe(act, { childList: true });
  watch('players-panel', 'players-list', '.pc');       // 人狼ONLINE
  watch('lwp-players', 'lwp-player-list', '.lwp-pc');  // LIFE WOLF
})();
