/* =====================================================================
 * 推理メモ（人狼ONLINE・LIFE WOLF 共通）
 *   ゲーム中、左下の「📝」ボタンで開く自分だけのメモ帳。
 *   ・書いた内容は自動でブラウザに保存（再読み込み・切断からの復帰でも消えない）
 *   ・新しいゲームが始まったら空にする（LwMemo.reset()）
 *   ・サーバーには送らないので、他のプレイヤーには見えない
 *   使い方：LwMemo.setup({ left: 66 }) → LwMemo.show(true/false) / LwMemo.reset()
 * ===================================================================== */
(function () {
  'use strict';
  const KEY = 'lwMemo:' + location.pathname;   // ゲームごとに別々に保存する
  let btn = null, panel = null, ta = null, opts = { left: 66, size: 42 };

  const load = () => { try { return localStorage.getItem(KEY) || ''; } catch (e) { return ''; } };
  const save = (v) => { try { localStorage.setItem(KEY, v); } catch (e) { /* 保存できなくても書けるようにする */ } };

  function css() {
    if (document.getElementById('lw-memo-style')) return;
    const st = document.createElement('style');
    st.id = 'lw-memo-style';
    st.textContent = `
.lw-memo-btn{position:fixed;z-index:8800;display:none;align-items:center;justify-content:center;border-radius:50%;
  background:#14172e;border:1px solid #2a3060;color:#e8ecff;cursor:pointer;box-shadow:0 2px 10px rgba(0,0,0,.45);padding:0}
.lw-memo-btn:hover{background:#1e2240}
.lw-memo-btn.has::after{content:'';position:absolute;top:3px;right:3px;width:7px;height:7px;border-radius:50%;background:#ffcc66}
.lw-memo-panel{position:fixed;z-index:8810;display:none;flex-direction:column;width:min(340px,calc(100vw - 24px));height:min(300px,60vh);
  background:#0a0d1e;border:1px solid #3a4480;border-radius:12px;box-shadow:0 6px 24px rgba(0,0,0,.6);overflow:hidden;font-family:inherit}
.lw-memo-panel.open{display:flex}
.lw-memo-head{display:flex;align-items:center;justify-content:space-between;padding:8px 12px;background:#12152c;border-bottom:1px solid #22284f;
  font-size:13px;font-weight:700;color:#c8d0f5}
.lw-memo-head small{font-weight:400;color:#6a78b0;font-size:11px;margin-left:6px}
.lw-memo-close{background:none;border:none;color:#8898cc;font-size:16px;cursor:pointer;padding:0 4px}
.lw-memo-ta{flex:1;resize:none;border:none;outline:none;background:#070910;color:#e0e6ff;font-size:13px;line-height:1.7;padding:10px 12px;font-family:inherit}
.lw-memo-ta::placeholder{color:#3e4a7a}
.lw-memo-foot{display:flex;justify-content:space-between;align-items:center;padding:6px 12px;border-top:1px solid #22284f;font-size:11px;color:#55639a}
.lw-memo-foot button{background:none;border:1px solid #3a4480;color:#9aa8d8;border-radius:6px;font-size:11px;padding:2px 8px;cursor:pointer}`;
    document.head.appendChild(st);
  }

  function build() {
    if (btn) return;
    css();
    btn = document.createElement('button');
    btn.className = 'lw-memo-btn';
    btn.type = 'button';
    btn.title = '推理メモ（自分だけに見えます）';
    btn.textContent = '📝';
    btn.onclick = () => toggle();
    panel = document.createElement('div');
    panel.className = 'lw-memo-panel';
    panel.innerHTML = `
      <div class="lw-memo-head"><span>📝 推理メモ<small>自分だけに見えます</small></span><button class="lw-memo-close" type="button" title="閉じる">✕</button></div>
      <textarea class="lw-memo-ta" placeholder="気づいたことを自由にメモしよう&#10;例）2日目：CPU2がCPU3をかばっていた"></textarea>
      <div class="lw-memo-foot"><span>自動で保存されます</span><button type="button" class="lw-memo-clear">全部消す</button></div>`;
    document.body.appendChild(btn);
    document.body.appendChild(panel);
    ta = panel.querySelector('.lw-memo-ta');
    ta.value = load();
    ta.addEventListener('input', () => { save(ta.value); mark(); });
    // メモを書いている間の Enter などのキー操作が、ゲーム側の操作（サイコロ等）にならないようにする
    ta.addEventListener('keydown', (e) => e.stopPropagation());
    panel.querySelector('.lw-memo-close').onclick = () => toggle(false);
    panel.querySelector('.lw-memo-clear').onclick = async () => {
      if (ta.value && !(await (window.LwDialog ? LwDialog.confirm('メモを全部消しますか？',{ danger: true, ok: '消す', cancel: 'やめる', icon: '📝' }) : Promise.resolve(confirm('メモを全部消しますか？'))))) return;
      ta.value = ''; save(''); mark();
    };
    place();
    mark();
  }
  function place() {
    const s = opts.size;
    Object.assign(btn.style, { left: opts.left + 'px', bottom: (opts.bottom != null ? opts.bottom : 14) + 'px', width: s + 'px', height: s + 'px', fontSize: Math.round(s * 0.45) + 'px' });
    Object.assign(panel.style, { left: Math.max(8, opts.left - s - 8) + 'px', bottom: ((opts.bottom != null ? opts.bottom : 14) + s + 10) + 'px' });
  }
  function mark() { if (btn) btn.classList.toggle('has', !!(ta && ta.value.trim())); }
  function toggle(open) {
    build();
    const o = open == null ? !panel.classList.contains('open') : open;
    panel.classList.toggle('open', o);
    if (o) setTimeout(() => ta.focus(), 0);
  }

  window.LwMemo = {
    setup(o) { opts = Object.assign(opts, o || {}); if (btn) place(); },
    /** ゲーム中だけボタンを出す */
    show(on) { build(); btn.style.display = on ? 'flex' : 'none'; if (!on) panel.classList.remove('open'); },
    /** 新しいゲームが始まった：メモを空にする */
    reset() { save(''); if (ta) ta.value = ''; mark(); },
  };
})();
