/* ログ欄の拡大（↗）ボタン：LIFE WOLF のフェーズ画面・人狼ONLINE の両方で使う
 *  ・押すとログがチャット欄＋ログ欄の全体に広がる（上の能力・投票パネルはそのまま）
 *  ・広げている間はチャット欄が隠れるので、新しい発言が来たらボタンの横に「💬 新着」を出す
 *  ・↙ボタン か Esc キーで元に戻る。フェーズが変わった時は各ゲームの側から LogMax.collapse() を呼んで戻す
 *  使い方：LogMax.init({ panel, wrap, log, chats }) …すべて要素のid
 *    panel：広げた時に class "log-max" を付ける親（チャット欄とログ欄を含む）
 *    wrap ：ボタンを置くログの外枠（position:relative にする）
 *    log  ：スクロールするログ本体（広げた時に一番下まで移動）
 *    chats：新着を見張るチャット欄のid一覧 */
(function () {
  // スマホの横画面では、右下の⛶🔊に重ならないようにボタンを左へずらす
  const css = `
.logmax-wrap{position:relative;flex-shrink:0;display:flex;flex-direction:column}
.logmax-btn{position:absolute;top:6px;right:18px;z-index:5;height:24px;min-width:26px;padding:0 7px;border-radius:7px;
  border:1px solid #2c3366;background:rgba(14,17,38,.92);color:#9fb0e8;font-size:13px;cursor:pointer;display:flex;align-items:center;gap:6px;
  box-shadow:0 2px 6px rgba(0,0,0,.4);transition:background .15s,color .15s}
.logmax-btn:hover{background:#1c2250;color:#fff}
@media (orientation:landscape) and (max-height:500px){.logmax-btn{right:112px}}
.logmax-new{display:none;font-size:11px;font-weight:700;color:#ffd36a;white-space:nowrap}
.logmax-btn.has-new .logmax-new{display:inline;animation:logmaxPulse 1.2s ease-in-out infinite}
@keyframes logmaxPulse{50%{opacity:.45}}
.log-max .logmax-hide{display:none !important}
.log-max .logmax-wrap{flex:1 1 0;min-height:0}
.log-max .logmax-wrap > .logmax-log{height:auto !important;flex:1 1 0;min-height:0}
.log-max .logmax-log{padding-bottom:52px !important}
.log-max .logmax-log .le{font-size:14.5px;padding:4px 0}
`;
  let cfg = null, btn = null, isMax = false;
  const $ = id => document.getElementById(id);

  function render() {
    if (!btn) return;
    btn.firstChild.textContent = isMax ? '↙' : '↗';
    btn.title = isMax ? 'ログを元の大きさに戻す（Esc）' : 'ログを広げる';
    if (!isMax) btn.classList.remove('has-new');
  }
  function set(on) {
    const panel = cfg && $(cfg.panel);
    if (!panel) return;
    isMax = !!on;
    panel.classList.toggle('log-max', isMax);
    render();
    // 広げても戻しても、最新のログ（一番下）が見えるようにする（大きさが変わった後に合わせる）
    const lg = $(cfg.log);
    if (lg) { const go = () => { lg.scrollTop = lg.scrollHeight; }; requestAnimationFrame(() => requestAnimationFrame(go)); setTimeout(go, 80); }
  }

  window.LogMax = {
    init(o) {
      if (cfg) return;
      cfg = o;
      const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
      const wrap = $(o.wrap), log = $(o.log);
      if (!wrap || !log) return;
      wrap.classList.add('logmax-wrap'); log.classList.add('logmax-log');
      btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'logmax-btn';
      btn.innerHTML = '<span>↗</span><span class="logmax-new">💬 新着</span>';
      btn.onclick = () => set(!isMax);
      wrap.appendChild(btn);
      render();
      // 広げている間に来たチャットの新着を知らせる
      const obs = new MutationObserver(muts => {
        if (isMax && muts.some(m => m.addedNodes.length)) btn.classList.add('has-new');
      });
      (o.chats || []).forEach(id => { const c = $(id); if (c) obs.observe(c, { childList: true }); });
      document.addEventListener('keydown', e => { if (e.key === 'Escape' && isMax) set(false); });
    },
    collapse() { if (isMax) set(false); },
    get expanded() { return isMax; },
  };
})();
