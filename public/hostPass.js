/* ════════════════════════════════════════════════════════════════
   👑 進行役を託された時のお知らせ ── 人狼ONLINE・LIFE WOLF 共通（見た目もこのファイルだけで完結）
   HostPass.show({ who, reason, button, sample, note, alive, sound })
     button() … いま右上に出ているボタン（なければ null）。見本はこのボタンの名前と色をまねる
     sample   … ボタンがまだ出ていない時に使う見本（ライフウルフの移動フェーズなど）
     alive()  … false になったら片付ける（ゲーム終了など）
     host()   … ホストそのものが移った時だけ渡す。いまの画面を 'lead'（ゲーム中で進行役も自分）/ 'game'（ゲーム中）/ 'over'（結果の画面）/ 'lobby'（待合室）で返す
     ready()  … true になるまで、出すのを待つ（エンディングの間など）
   HostPass.hide()
════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const SEC = 10, GLOW_MS = 12000;
  const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const HOST_TXT = {
    game: '<span>ゲームが終わったら、</span><br><em><span>もう一度プレイや、</span><span>部屋の設定ができます</span></em>',
    over: '<em><span>もう一度プレイや、</span><span>部屋の設定ができます</span></em>',
    lobby: '<em><span>ゲームの開始や、</span><span>部屋の設定ができます</span></em>',
  };
  let el = null, iv = null, glowEl = null, wait = null;

  function css() {
    if (document.getElementById('hp-css')) return;
    const s = document.createElement('style'); s.id = 'hp-css';
    s.textContent = `
.hp-pop{position:fixed;left:50%;top:46%;transform:translate(-50%,-50%);z-index:9000;width:min(400px,88vw);max-height:92vh;overflow:auto;box-sizing:border-box;padding:18px 22px 14px;border-radius:18px;text-align:center;background:linear-gradient(160deg,#2b2350,#14142c);border:2px solid #ffcf4a;box-shadow:0 0 0 6px rgba(255,207,74,.12),0 0 60px rgba(255,190,60,.35),0 18px 50px rgba(0,0,0,.7);color:#eef0ff;animation:hpIn .35s cubic-bezier(.2,1.4,.4,1)}
@keyframes hpIn{from{opacity:0;transform:translate(-50%,-50%) scale(.85)}}
.hp-c{font-size:38px;line-height:1;filter:drop-shadow(0 0 14px rgba(255,207,74,.7))}
.hp-t{font-size:20px;font-weight:900;color:#ffdc7a;margin:6px 0 5px}
.hp-d{font-size:13px;line-height:1.7;color:#c3c9f2;overflow-wrap:anywhere}
.hp-x{margin-top:11px;padding:12px 10px 10px;border-radius:12px;background:rgba(0,0,0,.32);border:1px solid rgba(255,207,74,.35)}
.hp-bt{display:inline-block;padding:6px 14px;border-radius:8px;font-size:13px;font-weight:800;color:#fff;box-shadow:0 0 0 2px #ffcf4a,0 0 14px rgba(255,207,74,.6)}
.hp-m{margin-top:9px;font-size:14.5px;font-weight:800;line-height:1.6;color:#fff}.hp-m em{font-style:normal;color:#ffdc7a}
.hp-n{margin-top:6px;font-size:12px;line-height:1.7;color:#b9c0ee}.hp-n.pre{margin:0 0 8px}
.hp-m span,.hp-n span{display:inline-block}.hp-h{margin-top:8px;padding-top:7px;border-top:1px solid rgba(255,207,74,.25);color:#ffe6a8}
.hp-k{display:block;width:100%;margin-top:13px;padding:11px;border:0;border-radius:11px;background:linear-gradient(90deg,#5b3fe0,#8a4be0);color:#fff;font-size:15px;font-weight:800;cursor:pointer}
.hp-s{margin-top:7px;font-size:11.5px;color:#8f97cc}.hp-s b{color:#ffdc7a;font-size:14px}
.hp-glow{animation:hpGlow 1.1s ease-in-out infinite alternate!important}
@keyframes hpGlow{from{box-shadow:0 0 0 2px #ffcf4a,0 0 8px rgba(255,207,74,.5)}to{box-shadow:0 0 0 3px #ffcf4a,0 0 26px rgba(255,207,74,.95)}}
@media (max-width:768px){.hp-pop{top:calc(50% + 34px);padding:12px 14px 10px;max-height:calc(calc(100vh / var(--z, 1)) - 140px)}.hp-c{font-size:28px}.hp-t{font-size:18px;margin:3px 0}.hp-d{font-size:12.5px;line-height:1.6}.hp-x{margin-top:8px;padding:10px 6px 8px}.hp-m{font-size:13px;margin-top:7px}.hp-n{font-size:11.5px;line-height:1.6;margin-top:5px}.hp-k{margin-top:9px;padding:10px}}`;
    document.head.appendChild(s);
  }
  function unglow() { if (glowEl) { glowEl.classList.remove('hp-glow'); glowEl = null; } }
  function close() { if (el) { el.remove(); el = null; } }
  function hide() { clearInterval(iv); iv = null; clearTimeout(wait); wait = null; close(); unglow(); }

  function show(o) {
    hide(); css();
    // 次のフェーズの表示（「第2日目」など）と重ならないように、少し待ってから出す
    let tries = 0;
    const open = () => {
      wait = null;
      if (!o.alive()) return;
      if (o.ready && !o.ready() && ++tries < 900) { wait = setTimeout(open, 300); return; }
      const ctx = o.host ? o.host() : 'lead', lead = ctx === 'lead';
      el = document.createElement('div'); el.className = 'hp-pop';
      el.innerHTML = `<div class="hp-c">👑</div><div class="hp-t">${o.host ? '新しいホストになりました' : '進行役を託されました'}</div>
        <div class="hp-d">${esc(o.who)}が${esc(o.reason)}ので、<br>${o.host ? 'あなたにホストが移りました' : 'あなたが代わりにゲームを進めます'}</div>
        ${lead ? `<div class="hp-x"><div class="hp-n pre"></div><span class="hp-bt"></span>
          <div class="hp-m">右上のこのボタンを押すと<br><em><span>残り時間を待たずに、</span><span>全員が次へ進みます</span></em></div>
          <div class="hp-n"><span>押さなくても、時間が来れば自動で進みます</span><br><span>⚠️ みんなの話し合いや行動が</span><span>終わってから押そう</span></div>${o.host ? '<div class="hp-n hp-h"><span>🔁 もう一度プレイや部屋の設定も、</span><span>あなたができます</span></div>' : ''}</div>` : `<div class="hp-x"><div class="hp-m" style="margin:0">${HOST_TXT[ctx] || HOST_TXT.game}</div></div>`}
        <button class="hp-k">✅ 確認しました</button><div class="hp-s">自動で閉じるまで <b>${SEC}</b> 秒</div>`;
      el.querySelector('.hp-k').onclick = () => { if (o.sound) o.sound(); close(); };
      document.body.appendChild(el);
      if (o.sound) o.sound();
      const end = Date.now() + SEC * 1000;
      let glowMs = 0, last = Date.now();
      const tick = () => {
        if (!o.alive()) return hide();
        const b = lead ? o.button() : null, now = Date.now();
        // 右上のボタン：見つけやすいように光らせる（合わせて12秒、または押すまで）
        if (b !== glowEl) { unglow(); if (b && glowMs < GLOW_MS) { glowEl = b; b.classList.add('hp-glow'); b.addEventListener('click', () => { glowMs = GLOW_MS; unglow(); }, { once: true }); } }
        if (glowEl) { glowMs += now - last; if (glowMs >= GLOW_MS) unglow(); }
        last = now;
        if (el) {
          const left = Math.max(0, Math.ceil((end - now) / 1000)), bt = el.querySelector('.hp-bt'), pre = el.querySelector('.hp-n.pre');
          el.querySelector('.hp-s b').textContent = left;
          if (lead) {
          bt.textContent = b ? b.textContent.trim() : o.sample.text;
          bt.style.background = b ? getComputedStyle(b).backgroundColor : o.sample.color;
          pre.textContent = b ? '' : o.note; pre.style.display = b ? 'none' : '';
          }
          if (now >= end) close();
        }
        if (!el && (!lead || glowMs >= GLOW_MS)) hide();
      };
      tick(); iv = setInterval(tick, 200);
    };
    wait = setTimeout(open, 1800);
  }
  window.HostPass = { show, hide };
})();
