/* =====================================================================
 * 役職ごとの演出（人狼ONLINE・LIFE WOLF 共通）
 *   占い・霊媒の結果、護衛成功などを、その役職の本人の画面にだけ演出付きで見せる。
 *   （他のプレイヤーには何も表示も音も出さないので、役職はばれない）
 *   ・処刑/夜明けの演出やフェーズ切替のカウントダウン中は待ってから順番に再生する
 *   ・クリックで早送りできる
 *   使い方：RoleFx.seer({ name, isWolf }) / RoleFx.medium({ name, roleIcon, roleName, isWolf }) / RoleFx.guard({ name })
 * ===================================================================== */
(function () {
  'use strict';
  const CSS = `
#rfx{position:fixed;inset:0;z-index:9350;display:flex;align-items:center;justify-content:center;flex-direction:column;
  background:radial-gradient(ellipse at center,rgba(10,8,30,.88) 0%,rgba(3,3,12,.97) 70%);cursor:pointer;opacity:0;transition:opacity .35s}
#rfx.on{opacity:1}
#rfx .rfx-tag{font-size:12px;letter-spacing:4px;color:#9aa6e0;margin-bottom:14px}
#rfx .rfx-hint{position:absolute;bottom:22px;font-size:11px;color:#4e5a8a}
/* 占い：水晶玉 → カードが裏返る */
#rfx .orb{width:190px;height:190px;border-radius:50%;position:relative;
  background:url(image/crystal_ball.webp) center/cover no-repeat;
  box-shadow:0 0 70px 20px rgba(150,100,255,.45),0 0 140px 40px rgba(110,60,220,.2);animation:rfxOrb 1.1s ease-in-out infinite alternate}
#rfx .orb::after{content:'';position:absolute;inset:14%;border-radius:50%;background:conic-gradient(from 0deg,transparent,rgba(210,180,255,.28),transparent 40%);
  animation:rfxSpin 2s linear infinite;filter:blur(6px);mix-blend-mode:screen}
@keyframes rfxOrb{from{transform:translateY(3px) scale(.98);filter:brightness(.92)}to{transform:translateY(-3px) scale(1.02);filter:brightness(1.18)}}
@keyframes rfxSpin{to{transform:rotate(360deg)}}
#rfx .card{perspective:900px;margin-top:22px}
#rfx .card-in{width:min(300px,80vw);padding:22px 18px;border-radius:16px;text-align:center;transform:rotateY(90deg);transition:transform .6s cubic-bezier(.2,1.2,.4,1)}
#rfx .card.flip .card-in{transform:rotateY(0)}
#rfx .card-in.white{background:linear-gradient(160deg,#f4f6ff,#c8d2ff);color:#1a2050;box-shadow:0 0 60px 16px rgba(220,230,255,.6)}
#rfx .card-in.black{background:linear-gradient(160deg,#3a0a12,#12030a);color:#ffd0d4;border:1px solid #a02030;box-shadow:0 0 70px 20px rgba(230,30,50,.6)}
#rfx .card-name{font-size:22px;font-weight:900;margin-bottom:8px}
#rfx .card-verdict{font-size:28px;font-weight:900;letter-spacing:2px}
#rfx .card-in.white .card-verdict{color:#2a3a9a}
#rfx .card-in.black .card-verdict{color:#ff4e5c;text-shadow:0 0 18px rgba(255,40,60,.8)}
/* 霊媒：ひとだまが浮かぶ */
#rfx.medium{background:radial-gradient(ellipse at center,rgba(8,20,40,.9) 0%,rgba(2,6,14,.97) 70%)}
#rfx .wisp{position:absolute;width:26px;height:26px;border-radius:50%;
  background:radial-gradient(circle,#fff 0,#bfe8ff 30%,rgba(120,200,255,.4) 60%,transparent 72%);filter:blur(1px);
  animation:rfxWisp 3.2s ease-in-out forwards}
@keyframes rfxWisp{0%{opacity:0;transform:translateY(40px) scale(.6)}25%{opacity:1}100%{opacity:0;transform:translateY(-160px) translateX(var(--dx)) scale(1.2)}}
#rfx .med-box{text-align:center;color:#d8f0ff;opacity:0;filter:blur(8px);transition:opacity 1s,filter 1s}
#rfx .med-box.show{opacity:1;filter:blur(0)}
#rfx .med-icon{font-size:64px;line-height:1.1;filter:drop-shadow(0 0 20px rgba(150,210,255,.8))}
#rfx .med-name{font-size:20px;font-weight:800;margin-top:8px}
#rfx .med-role{font-size:26px;font-weight:900;margin-top:6px;color:#9fdcff;text-shadow:0 0 18px rgba(120,200,255,.8)}
#rfx .med-role.wolf{color:#ff6070;text-shadow:0 0 18px rgba(255,40,60,.8)}
/* 護衛成功：盾が攻撃を弾く */
#rfx .shield{font-size:110px;line-height:1;position:relative;animation:rfxShield .7s cubic-bezier(.2,1.6,.4,1) both;filter:drop-shadow(0 0 30px rgba(120,220,255,.9))}
@keyframes rfxShield{from{transform:scale(2.4);opacity:0}to{transform:scale(1);opacity:1}}
#rfx .ring{position:absolute;left:50%;top:50%;width:60px;height:60px;margin:-30px 0 0 -30px;border-radius:50%;border:3px solid rgba(140,230,255,.9);animation:rfxRing 1.1s ease-out forwards}
@keyframes rfxRing{from{transform:scale(.4);opacity:1}to{transform:scale(9);opacity:0}}
#rfx .spark{position:absolute;left:50%;top:50%;width:5px;height:5px;border-radius:50%;background:#dff8ff;box-shadow:0 0 10px 3px rgba(140,230,255,.9)}
#rfx .gd-text{margin-top:18px;font-size:22px;font-weight:900;color:#e8fbff;text-align:center;text-shadow:0 0 18px rgba(120,220,255,.8);animation:rfxUp .5s .35s ease-out both}
#rfx .gd-sub{font-size:13px;color:#8ccfe8;margin-top:6px;animation:rfxUp .5s .5s ease-out both}
@keyframes rfxUp{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion:reduce){#rfx .orb,#rfx .orb::after,#rfx .wisp{animation:none}}
`;
  const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const sfx = n => { try { if (window.LwAudio) window.LwAudio.sfx(n); } catch (e) { /* 無視 */ } };
  const wait = ms => new Promise(r => setTimeout(r, ms));
  let queue = Promise.resolve(), skip = null;
  try { (new Image()).src = 'image/crystal_ball.webp'; } catch (e) { /* 先に読み込んでおく */ }

  /* 処刑・夜明けの演出、フェーズ切替のカウントダウン、役職確認などが出ている間は待つ */
  function busy() {
    const on = sel => { const el = document.querySelector(sel); return !!el && getComputedStyle(el).display !== 'none'; };
    return ['#lw-drama.on', '#ww-drama.on', '#lw-transition', '#ww-transition', '#ww-role-modal', '#role-modal', '#rules-modal'].some(on);
  }
  async function untilFree() { for (let i = 0; i < 60 && busy(); i++) await wait(250); }

  function css() {
    if (document.getElementById('rfx-style')) return;
    const st = document.createElement('style'); st.id = 'rfx-style'; st.textContent = CSS; document.head.appendChild(st);
  }
  /** 演出の画面を出して、指定時間 or クリックまで待つ */
  async function stage(cls, html, ms, run) {
    css();
    await untilFree();
    const el = document.createElement('div');
    el.id = 'rfx'; el.className = cls;
    el.innerHTML = html + '<div class="rfx-hint">クリックで閉じる</div>';
    document.body.appendChild(el);
    requestAnimationFrame(() => el.classList.add('on'));
    let done; const p = new Promise(r => { done = r; });
    skip = done; el.onclick = () => done();
    if (run) run(el);
    await Promise.race([p, wait(ms)]);
    el.classList.remove('on');
    await wait(350);
    el.remove();
  }
  const enqueue = fn => (queue = queue.then(fn).catch(() => {}));

  window.RoleFx = {
    /** 🔮 占い結果：水晶玉が光り、カードが裏返って結果が出る（遠吠えはなし） */
    seer({ name, isWolf }) {
      return enqueue(() => stage('seer', `
        <div class="rfx-tag">🔮 占い結果</div>
        <div class="orb"></div>
        <div class="card"><div class="card-in ${isWolf ? 'black' : 'white'}">
          <div class="card-name">${esc(name)}</div>
          <div class="card-verdict">${isWolf ? '🐺 人狼' : '🕊️ 人狼ではない'}</div>
        </div></div>`, 3600, el => {
        sfx('ability');
        setTimeout(() => { const c = el.querySelector('.card'); if (c) c.classList.add('flip'); sfx(isWolf ? 'attack' : 'reveal'); }, 1100);
      }));
    },
    /** 👁️ 霊媒結果：ひとだまが浮かび、処刑された人の正体が現れる */
    medium({ name, roleIcon, roleName, isWolf }) {
      return enqueue(() => stage('medium', `
        <div class="rfx-tag">👁️ 霊媒結果</div>
        <div class="med-box"><div class="med-icon">${esc(roleIcon || '👻')}</div>
          <div class="med-name">${esc(name)} の正体は……</div>
          <div class="med-role ${isWolf ? 'wolf' : ''}">${esc(roleName || '')}</div></div>`, 3800, el => {
        sfx('night');
        for (let i = 0; i < 9; i++) {
          const w = document.createElement('div'); w.className = 'wisp';
          w.style.left = (20 + Math.random() * 60) + '%'; w.style.top = (45 + Math.random() * 30) + '%';
          w.style.setProperty('--dx', (Math.random() * 80 - 40) + 'px'); w.style.animationDelay = (Math.random() * 1.2).toFixed(2) + 's';
          el.appendChild(w);
        }
        setTimeout(() => { const b = el.querySelector('.med-box'); if (b) b.classList.add('show'); sfx('reveal'); }, 900);
      }));
    },
    /** 🛡️ 護衛成功：盾が襲撃を弾く */
    guard({ name }) {
      return enqueue(() => stage('guard', `
        <div class="rfx-tag">🛡️ 護衛成功</div>
        <div class="shield">🛡️</div>
        <div class="gd-text">${esc(name)} を<br>襲撃から守り抜いた！</div>
        <div class="gd-sub">あなたの護衛が、人狼の牙を弾き返しました</div>`, 3200, el => {
        sfx('guard');
        const sh = el.querySelector('.shield');
        for (let i = 0; i < 3; i++) { const r = document.createElement('div'); r.className = 'ring'; r.style.animationDelay = (0.15 + i * 0.2) + 's'; sh.appendChild(r); }
        for (let i = 0; i < 18; i++) {
          const s = document.createElement('div'); s.className = 'spark'; sh.appendChild(s);
          const a = Math.random() * Math.PI * 2, d = 90 + Math.random() * 120;
          s.animate([{ transform: 'translate(0,0)', opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d}px)`, opacity: 0 }],
            { duration: 700 + Math.random() * 500, delay: 200, easing: 'cubic-bezier(.1,.8,.3,1)', fill: 'both' });
        }
      }));
    },
    skip() { if (skip) skip(); },
  };
})();
