/* ════════════════════════════════════════════════════════════════
   ⏸ 一時停止 ── 人狼ONLINE・LIFE WOLF 共通（見た目もこのファイルだけで完結）
   ・☰メニューの一番上に「⏸ 一時停止」を出す（進行役だけ）
   ・止まっている間は、全員の画面に「一時停止中」を出す。進行役には「▶ 再開する」も出す
   使い方: このファイルより先に window.PauseApi を用意する。{ pre: '' | 'lw:', leader(), inGame(), phase(): 止められるフェーズなら { 名前 }、違えば null, timed(): 時間制限があるか,
                        freeze(): 画面のタイマーを止める, unfreeze(ms): 残り ms から動かす, log(文) }
     Pause.newPhase() … 画面のタイマーが新しく始まった時に呼ぶ ／ Pause.menu() … メニューを開いた時に呼ぶ
════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const sfx = n => { try { if (window.LwAudio) LwAudio.sfx(n); } catch (e) { /* 無視 */ } };
  const NAMES = { night: '🌙 夜', discuss: '💬 議論', vote: '🗳️ 投票', shop: '🛒 ショップ', ability: '🧠 能力', council: '💬 会議', voting: '🗳️ 投票', wolfAction: '🐺 人狼行動' };
  const api = window.PauseApi;   // 各ゲームが用意する（script.js / lifeWolf.js）
  let used = false, st = null, el = null, iv = null, hintT = 0;

  const css = document.createElement('style');
  css.textContent = `
.pz-ov{position:fixed;inset:0;z-index:8700;background:rgba(5,7,20,.74);-webkit-backdrop-filter:blur(5px);backdrop-filter:blur(5px);display:flex;align-items:center;justify-content:center;font-family:inherit}
.pz-box{width:min(420px,88vw);max-height:84vh;overflow:auto;box-sizing:border-box;padding:22px 24px 18px;border-radius:20px;text-align:center;background:linear-gradient(180deg,#1d2350,#0f1330);border:1.5px solid #6f7fd0;box-shadow:0 0 40px rgba(110,130,255,.35);color:#fff}
.pz-i{font-size:44px;line-height:1}.pz-t{font-size:23px;font-weight:900;margin:8px 0 4px}.pz-w{font-size:13px;color:#b9c2f2;overflow-wrap:anywhere}
.pz-r{margin:14px 0 0;padding:10px;border-radius:12px;background:rgba(0,0,0,.32);font-size:13.5px;color:#c9d0f7;line-height:1.8}.pz-r b{color:#ffdc7a;font-size:18px;font-variant-numeric:tabular-nums}
.pz-g{display:block;width:100%;margin-top:14px;padding:13px;border:0;border-radius:12px;background:linear-gradient(90deg,#2f9f6a,#38c98a);color:#fff;font-size:16px;font-weight:800;font-family:inherit;cursor:pointer}
.pz-g:hover{filter:brightness(1.1)}
.pz-m{margin-top:14px;font-size:13.5px;color:#cfd6ff}.pz-n{margin-top:9px;font-size:12px;color:#8f99cf;line-height:1.6}
.pz-c{text-align:center;color:#fff;font-weight:900}.pz-c div{font-size:20px}.pz-c b{display:block;font-size:120px;line-height:1.15;text-shadow:0 0 40px #6f8cff}
.gm-panel .pz-btn{border-color:#6f7fd0;background:#2b3358}.gm-panel .pz-btn:disabled{opacity:.55;cursor:default;background:#1a1d33;border-color:#2f355c}
@media (max-height:480px){.pz-box{padding:10px 18px}.pz-i{display:none}.pz-t{margin:0}.pz-r,.pz-g,.pz-m{margin-top:8px}}`;
  document.head.appendChild(css);

  /* ── ☰メニューのボタン ── */
  function menu() {
    const panel = document.getElementById('gm-panel'); if (!panel) return;
    let b = panel.querySelector('.pz-btn');
    if (!b) {
      b = document.createElement('button'); b.className = 'pz-btn';
      b.onclick = () => { panel.classList.remove('open'); socket.emit(api.pre + 'pause', { roomId: G.roomId }); };
      panel.prepend(b);
    }
    const show = api.leader() && !st, ph = api.phase();
    const why = !ph ? '⏸ 今は止められません' : !api.timed() ? '⏸ 時間が無制限の時は使えません' : used ? '⏸ このフェーズではもう使いました' : '';
    b.style.display = show ? '' : 'none';
    b.disabled = !!why;
    const t = why || '⏸ 一時停止'; if (b.textContent !== t) b.textContent = t;
  }
  setInterval(() => { const p = document.getElementById('gm-panel'); if (p && p.classList.contains('open')) menu(); }, 400);   // 開いている間にフェーズが変わっても合わせる

  /* ── 止まっている間の画面 ── */
  function close() { clearInterval(iv); iv = null; if (el) { el.remove(); el = null; } }
  function draw() {
    const now = Date.now();
    if (!st) { close(); return; }
    if (!api.inGame()) { if (el) { el.remove(); el = null; } return; }   // 再読み込みした直後など、ゲーム画面がまだ出ていない
    if (!el) { el = document.createElement('div'); el.className = 'pz-ov'; document.body.appendChild(el); }
    if (st.countEnd) {
      const n = Math.max(1, Math.ceil((st.countEnd - now) / 1000));
      if (el.dataset.k !== 'c' + n) { el.dataset.k = 'c' + n; el.innerHTML = `<div class="pz-c"><div>▶ まもなく再開</div><b>${n}</b></div>`; sfx('tick'); }
      return;
    }
    const lead = api.leader(), k = lead ? 'lead' : 'wait';
    if (el.dataset.k !== k) {   // 進行役が移ったら、ボタンの出し方も変える
      el.dataset.k = k;
      el.innerHTML = `<div class="pz-box"><div class="pz-i">⏸</div><div class="pz-t">一時停止中</div><div class="pz-w">進行役の${esc(st.by)}さんが止めました</div>
        <div class="pz-r">${NAMES[st.phase] || ''}：残り <b>${st.remain}</b> 秒でストップ<br>自動で再開するまで <b class="pz-left"></b></div>
        ${lead ? '<button class="pz-g">▶ 再開する</button><div class="pz-n">押すと、3秒数えてから続きが始まります</div>'
          : '<div class="pz-m">⏳ 再開するまでお待ちください</div><div class="pz-n">止まっている間は、チャットや行動はできません</div>'}</div>`;
      const g = el.querySelector('.pz-g'); if (g) g.onclick = () => { sfx('pop'); socket.emit(api.pre + 'resume', { roomId: G.roomId }); };
    }
    const left = Math.max(0, Math.ceil((st.until - now) / 1000));
    el.querySelector('.pz-left').textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  }

  socket.on('pause:on', d => {
    const again = !!st;
    st = { by: d.by, phase: d.phase, remain: d.remain, until: Date.now() + d.left, countEnd: 0 }; used = true;
    if (el) el.dataset.k = '';
    api.freeze();
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    if (!again) { sfx('pop'); api.log(`⏸ ${d.by} が一時停止しました`); }
    clearInterval(iv); iv = setInterval(draw, 200); draw(); menu();
  });
  socket.on('pause:count', d => { if (st) { st.countEnd = Date.now() + d.ms; draw(); } });
  socket.on('pause:off', d => {
    const was = !!st; st = null; close();
    if (!d.cancel) { api.unfreeze(d.remainMs); if (was) api.log('▶ 再開しました'); }
    menu();
  });
  socket.on('pause:used', () => { used = true; menu(); });
  socket.on('pause:ng', m => { if (window.LwDialog) LwDialog.toast(m, 2600); });

  // 再読み込みした時：このファイルを読み込む前に届いていたかもしれないので、もう一度聞く
  if (G.roomId) socket.emit(api.pre + 'pauseSync', { roomId: G.roomId });

  window.Pause = {
    menu,
    newPhase() {
      if (st) { api.freeze(); return; }   // 止まっている間に再読み込みした：画面のタイマーも止めたままにする
      used = false; menu(); clearTimeout(hintT);
      // 初めて進行役になった時だけ、メニューから止められることを短く知らせる
      hintT = setTimeout(() => {
        try {
          if (st || !api.leader() || !api.phase() || !api.timed() || localStorage.getItem('lwPauseHint')) return;
          localStorage.setItem('lwPauseHint', '1');
          if (window.LwDialog) LwDialog.toast('⏸ 左下の☰メニューから、一時停止できます', 5000);
        } catch (e) { /* 無視 */ }
      }, 3500);
    },
  };
})();
