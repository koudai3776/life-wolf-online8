/* 📜 チャットとログを、いつも最新の行に合わせておく部品（人狼ONLINE・LIFE WOLF 共通）
 *   画面の高さが変わる時（スマホで文字を打つ・ボタンの段が増える など）も、いちばん下を見ていたなら、いちばん下のままにする。
 *   読み返すために上へスクロールしている間は動かさない。
 *     StickScroll.watch(要素)    … 見張りを始める
 *     StickScroll.down(要素)     … いちばん下へ移す
 *     StickScroll.atBottom(要素) … いちばん下を見ているか */
(function () {
  const stick = new WeakMap();
  const near = el => el.scrollHeight - el.scrollTop - el.clientHeight < 40;
  const down = el => { el.scrollTop = el.scrollHeight; };
  window.StickScroll = {
    watch(el) {
      if (!el || stick.has(el)) return;
      stick.set(el, { on: true, h: el.clientHeight });
      el.addEventListener('scroll', () => {
        const s = stick.get(el);
        if (el.clientHeight && el.clientHeight === s.h) s.on = near(el);   // 高さが変わった直後の「ずれ」は、自分で動かしたとは見なさない
      }, { passive: true });
      if (window.ResizeObserver) new ResizeObserver(() => { const s = stick.get(el); s.h = el.clientHeight; if (s.on && s.h) down(el); }).observe(el);
    },
    /** いちばん下へ移す（画面の切り替え・自分の発言） */
    down(el) { if (!el) return; const s = stick.get(el); if (s) s.on = true; down(el); },
    atBottom(el) { const s = stick.get(el); return s ? s.on || near(el) : near(el); },
  };
})();
