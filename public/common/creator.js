/* ═══════════════════════════════════════════════════════════════════
 * 👑 制作者（人狼ONLINE・LIFE WOLF 共通）の画面
 *   実績が100個以上の人にだけ、本当の名前と姿を見せる。ほかの人には「？？？」と黒い影
 *   （役職の中身は server/creator.js が見る人ごとに出し分ける。'creator' か 'mystery' のどちらかが届く）
 *   CreatorUI.knows()           … 自分が100個以上か
 *   CreatorUI.has(pool)         … 役職の数に、制作者か「？？？」が入っているか
 *   （card の text：{ d 説明, a [継承, 輪廻転生, 千里眼, 加護] の説明 }・ct：千里眼のCT。LIFE WOLF だけ）
 *   CreatorUI.card({ on, who }) … 役職の設定に並べるカード（on：入っている ／ who：'me'|'rand'。入れた本人だけ）
 *   CreatorUI.warn(pool)        … 「ゲーム開始」を押した時の警告 → 始めるなら true
 *   ボタンは data-cr="add|del|me|rand"。押した時の処理は各ゲームが CreatorUI.onCard = 名前 => … で受け取る
 * ═══════════════════════════════════════════════════════════════════ */
(() => {
  'use strict';
  const NEED = 100, knows = () => !!(window.MyPage && MyPage.achN && MyPage.achN() >= NEED), has = p => !!p && (p.creator > 0 || p.mystery > 0);
  const calm = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches || !!(window.MyPage && MyPage.prefs && MyPage.prefs().calm); } catch (e) { return false; } };
  const ABIL = [['投票権の継承', '票をためて、まとめて使う'], ['輪廻転生', '襲われても、一度だけ復活'], ['千里眼', '毎晩、正確な役職を見破る'], ['創造主の加護', '一度だけ、自分への票を消す']];

  function card(o) {
    css(); const k = knows(), on = !!o.on;
    const ctrl = `<span class="cr-ctrl"><button type="button" data-cr="del" aria-label="減らす"${on ? '' : ' disabled'}>－</button><b>${on ? 1 : 0}</b><button type="button" data-cr="add" aria-label="増やす"${on || !k ? ' disabled' : ''}>＋</button></span>`;
    const warn = on ? '<div class="cr-warn">⚠️ ゲームバランスは、完全に崩壊します</div>' : '';
    if (!k) return `<div class="cr-card lock${on ? ' on' : ''}"><i class="cr-pic sh"></i><div class="cr-b"><div class="cr-h"><b class="cr-n q">？？？</b>${on ? ctrl : ''}</div><div class="cr-d">正体不明</div>${warn}<div class="cr-bar">🔒 実績100個で解放</div></div></div>`;
    const ct = on && o.ct !== undefined ? `<label class="cr-ct">千里眼のCT <select data-crct>${['なし', '1', '2'].map((t, i) => `<option value="${i}"${o.ct === i ? ' selected' : ''}>${t}</option>`).join('')}</select></label>` : '';
    const who = on && o.who ? `<div class="cr-who"><span>だれがなる？</span><button type="button" data-cr="me" class="${o.who === 'me' ? 'on' : ''}" aria-pressed="${o.who === 'me'}">👑 自分がなる</button><button type="button" data-cr="rand" class="${o.who === 'rand' ? 'on' : ''}" aria-pressed="${o.who === 'rand'}">🎲 だれかにランダム</button></div>` : '';
    return `<div class="cr-card${on ? ' on' : ''}"><i class="cr-pic"></i><div class="cr-b"><div class="cr-h"><b class="cr-n">制作者</b>${ctrl}</div><div class="cr-d">${o.text ? o.text.d : '村人か人狼が勝った時に生きていれば、1人だけの勝ち。入れられるのは1人だけです。'}</div><div class="cr-ab">${ABIL.map(([a, b], i) => `<div><b>${a}</b>${o.text ? o.text.a[i] : b}</div>`).join('')}</div>${warn}${ct}${who}</div></div>`;
  }
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-cr]'); if (b && !b.disabled && window.CreatorUI.onCard) CreatorUI.onCard(b.dataset.cr); });

  document.addEventListener('change', e => { if (e.target.matches && e.target.matches('[data-crct]') && window.CreatorUI.onCard) CreatorUI.onCard('ct', e.target.value); });

  /** 実績をリセットした後の部屋で、元に戻ったもののお知らせ */
  const downText = (d, v) => '🗑️ 実績をリセットしたので、' + [d.oni && 'CPUの強さは「つよい」に', d.roles.length && `🔒の役職は${v}に`].filter(Boolean).join('、') + '戻りました';

  let cur = null;
  function warn(pool) {
    if (!has(pool)) return Promise.resolve(true);
    if (cur) return Promise.resolve(false);
    css();
    return new Promise(done => {
      const el = cur = document.createElement('div'); el.id = 'cr-warn'; el.setAttribute('role', 'alertdialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'cr-wt'); if (calm()) el.className = 'calm';
      el.innerHTML = `<div class="bx"><div class="im"><i></i><s></s><s></s></div><h2 id="cr-wt">⚠️ 警告</h2><p>この試合には「${pool.creator > 0 ? '制作者' : '？？？'}」がいます。</p><p>投票も、襲撃も、常識も、通用しません。</p><p class="q">それでも、始めますか？</p><div class="bt"><button type="button" class="no">やめておく</button><button type="button" class="go">覚悟はできている</button></div></div>`;
      const snd = window.CreatorShow, duck = v => { try { if (window.LwAudio && LwAudio.duck) LwAudio.duck(v); } catch (e) { /* 無視 */ } }, beat = snd && snd.clip('warn', { loop: true }); duck(.12);   // 🔊 重い鼓動の音がくり返す（曲は小さくする）
      const end = ok => { if (cur !== el) return; cur = null; if (beat) beat.stop(.3); if (ok && snd) snd.clip('dare'); setTimeout(() => duck(1), ok ? 1200 : 0); removeEventListener('keydown', key, true); el.classList.add(ok ? 'gone' : 'out'); setTimeout(() => el.remove(), ok ? 1100 : 220); setTimeout(() => done(ok), ok ? 620 : 0); };
      const key = e => { if (e.key === 'Escape') { e.stopPropagation(); end(false); } else if (e.key === 'Tab') { const b = [...el.querySelectorAll('button')], i = b.indexOf(document.activeElement); e.preventDefault(); b[(i + 1) % 2].focus(); } };
      el.querySelector('.no').onclick = () => end(false); el.querySelector('.go').onclick = () => end(true);
      addEventListener('keydown', key, true); document.body.appendChild(el); el.querySelector('.no').focus({ preventScroll: true });
    });
  }
  /** 部屋から出された・ホストでなくなった時など：警告を閉じる */
  function close() { if (cur) { const b = cur.querySelector('.no'); if (b) b.click(); } }

  function css() {
    if (document.getElementById('cr-css')) return;
    const st = document.createElement('style'); st.id = 'cr-css';
    st.textContent = `
.cr-card{grid-column:1/-1;position:relative;display:flex;gap:16px;align-items:center;box-sizing:border-box;padding:12px 16px;border:1.5px solid #8a6a24;border-radius:12px;background:linear-gradient(100deg,#2c2110,#0f0d1e 65%);color:#eef0ff;text-align:left}
.cr-card.lock{border-color:#5b3fa8;background:linear-gradient(100deg,#1c0f3c,#0c0a1e 60%)}
.cr-card.on{border-color:#ff3b4e;box-shadow:0 0 0 1px #ff3b4e,0 0 26px 4px rgba(255,40,60,.5);background:linear-gradient(100deg,#4a0f18,#170a14 65%)}
.cr-pic{flex:none;width:74px;height:107px;background:url(image/creator.webp) center/contain no-repeat}.cr-pic.sh{width:62px;height:90px;background-image:url(image/creator_shadow.webp);filter:drop-shadow(0 0 7px #a06cff)}
.cr-b{flex:1;min-width:0}.cr-h{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:32px}.cr-n{font-size:18px;font-weight:800}.cr-n.q{letter-spacing:6px}
.cr-d{margin:3px 0 6px;font-size:12.5px;line-height:1.55;color:#aeb6de}
.cr-ab{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px 12px;font-size:12px;line-height:1.5;color:#cfd3ee}.cr-ab b{display:block;color:#ffd76a}
.cr-warn{margin-top:7px;color:#ff8a94;font-weight:800;font-size:13px;line-height:1.5}
.cr-bar{margin-top:7px;padding:5px;border:1px dashed rgba(255,213,106,.5);border-radius:8px;background:rgba(255,213,106,.08);color:#ffd56a;font-weight:800;font-size:12px;text-align:center}
.cr-ctrl{flex:none;display:flex;align-items:center;gap:9px}.cr-ctrl b{min-width:18px;text-align:center;font-size:17px}.cr-ctrl button{width:32px;height:32px;border:1px solid #4a5296;border-radius:8px;background:#262d5c;color:#fff;font-size:17px;font-weight:700;line-height:1;cursor:pointer}.cr-ctrl button:disabled{opacity:.32;cursor:default}
.cr-who{display:flex;flex-wrap:wrap;align-items:center;gap:7px;margin-top:9px;font-size:12.5px;color:#c3c9ee}.cr-who button{padding:7px 12px;border:1px solid #5a66a8;border-radius:9px;background:#11142e;color:#dfe4ff;font:700 12.5px inherit;font-family:inherit;cursor:pointer}.cr-who button.on{background:#ffcf4a;border-color:#ffe9a8;color:#2a1a00}
.cr-card button:focus-visible,#cr-warn button:focus-visible{outline:3px solid #9fb4ff;outline-offset:2px}
html.spr .cr-card{padding:12px 13px;gap:12px}html.spr .cr-ctrl button{width:42px;height:40px;border-radius:12px;font-size:20px}html.spr .cr-who button{min-height:42px;font-size:13.5px}html.spr .cr-pic{width:66px;height:95px}html.spr .cr-ab,html.spr .cr-d{font-size:12.5px}
@media(max-width:360px){.cr-ab{grid-template-columns:1fr}}
/* PC：ほかの役職と同じ幅で、吸血鬼のとなりに並べる（文章と並びは同じ。絵は名前の横の小さいアイコンに） */
html:not(.spr) .role-card:has(+.cr-card){align-self:start}
html:not(.spr) .cr-card{grid-column:auto;display:block;padding:9px 11px;border-width:1px;border-radius:9px}
html:not(.spr) .cr-pic{position:absolute;left:11px;top:9px;width:26px;height:26px;border-radius:7px;background:url(image/creator_icon.webp) center/cover no-repeat}html:not(.spr) .cr-pic.sh{background:url(image/creator_shadow.webp) center/contain no-repeat;filter:drop-shadow(0 0 4px #a06cff)}
html:not(.spr) .cr-h{min-height:26px;padding-left:33px;gap:6px}html:not(.spr) .cr-n{font-size:13px}html:not(.spr) .cr-n.q{letter-spacing:4px}
html:not(.spr) .cr-ctrl{gap:8px}html:not(.spr) .cr-ctrl b{min-width:22px;font-size:16px}html:not(.spr) .cr-ctrl button{width:26px;height:26px;border-radius:6px;font-size:16px}
html:not(.spr) .cr-d{margin:4px 0 5px;font-size:11px;line-height:1.5}html:not(.spr) .cr-ab{gap:3px 8px;font-size:10.5px;line-height:1.45}html:not(.spr) .cr-ab div,html:not(.spr) .cr-d{text-wrap:balance}
html:not(.spr) .cr-warn{margin-top:6px;font-size:11px}html:not(.spr) .cr-bar{font-size:11.5px}
html:not(.spr) .cr-who{gap:5px;margin-top:6px;font-size:11px}html:not(.spr) .cr-who span{flex:1 0 100%}html:not(.spr) .cr-who button{flex:1 1 auto;padding:6px 4px;border-radius:8px;font-size:11px;white-space:nowrap}
#cr-warn{position:fixed;inset:0;z-index:99995;display:flex;align-items:center;justify-content:center;padding:12px;box-sizing:border-box;overflow:auto;background:radial-gradient(circle at 50% 32%,#32040f,#050108 62%);animation:crIn .35s ease-out;font-family:"Noto Sans JP","Hiragino Sans","Yu Gothic UI",sans-serif}
#cr-warn .bx{width:min(460px,100%);margin:auto;text-align:center;color:#fff;font-weight:800}
#cr-warn .im{position:relative;height:min(42vh,340px);aspect-ratio:425/614;margin:0 auto 10px;animation:crBeat 1.2s infinite}#cr-warn .im i{position:absolute;inset:0;background:url(image/creator_shadow.webp) center/contain no-repeat;filter:drop-shadow(0 0 18px #ff2040)}
#cr-warn .im s{position:absolute;top:27.2%;left:44.1%;width:5.7%;height:2.4%;border-radius:50%;background:#ffe27a;box-shadow:0 0 16px 6px #ffb020}#cr-warn .im s+s{left:58%}
#cr-warn h2{margin:0 0 6px;color:#ff5064;font-size:30px;letter-spacing:8px;text-shadow:0 0 22px #ff1030}#cr-warn p{margin:3px 0;font-size:16px;line-height:1.65}#cr-warn .q{color:#ffd0d4}
#cr-warn .bt{display:flex;gap:10px;margin-top:16px}#cr-warn button{flex:1;min-height:52px;padding:0 6px;border:1.5px solid #5a66a8;border-radius:13px;background:#171b3c;color:#dfe4ff;font:800 16px "Noto Sans JP","Hiragino Sans","Yu Gothic UI",sans-serif;cursor:pointer}#cr-warn .go{background:linear-gradient(90deg,#8a0f20,#d02438);border-color:#ff6474;color:#fff}
#cr-warn.out{opacity:0;transition:opacity .2s}#cr-warn.gone{opacity:0;transition:opacity .6s .45s;pointer-events:none}#cr-warn.gone .im s{background:#fff;box-shadow:0 0 60px 34px #ffd070;transition:box-shadow .35s}#cr-warn.calm .im{animation:none}#cr-warn.calm.gone .im s{box-shadow:0 0 18px 7px #ffb020}
@media(orientation:landscape) and (max-height:500px){#cr-warn .bx{display:grid;grid-template-columns:auto 1fr;column-gap:22px;width:min(660px,100%);align-items:center}#cr-warn .im{grid-row:1/6;height:78vh;margin:0}#cr-warn h2{font-size:24px;margin:0}#cr-warn p{font-size:14.5px;margin:0}#cr-warn .bt{margin-top:8px}}
@keyframes crIn{from{opacity:0}}@keyframes crBeat{0%,40%,100%{transform:scale(1)}8%{transform:scale(1.035)}30%{transform:scale(1.022)}}
@media(prefers-reduced-motion:reduce){#cr-warn,#cr-warn .im{animation:none}}`;
    document.head.appendChild(st);
  }
  window.CreatorUI = { NEED, knows, has, card, warn, close, downText, onCard: null };
})();
