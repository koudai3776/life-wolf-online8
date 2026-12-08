/* =====================================================================
 * 役職ごとの演出（人狼ONLINE・LIFE WOLF 共通）
 *   占い・霊媒の結果、護衛成功などを、その役職の本人の画面にだけ演出付きで見せる。
 *   （他のプレイヤーには何も表示も音も出さないので、役職はばれない）
 *   ・処刑/夜明けの演出やフェーズ切替のカウントダウン中は待ってから順番に再生する
 *   ・クリックで早送りできる
 *   使い方：RoleFx.seer({ name, isWolf }) / RoleFx.medium({ name, roleIcon, roleName, isWolf }) /  RoleFx.guard({ name })
 *         RoleFx.blocked({ name })（人狼側：襲撃が護衛で防がれた）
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
/* 人狼側：襲撃が防がれた（爪痕が見えない壁に弾かれる） */
#rfx.blocked{background:radial-gradient(ellipse at center,rgba(40,4,10,.95) 0%,rgba(6,1,3,.99) 70%)}
#rfx .bk-stage{position:relative;width:220px;height:220px}
#rfx .claw{position:absolute;left:50%;top:50%;width:14px;height:170px;margin:-85px 0 0 -7px;border-radius:50%;
  background:linear-gradient(180deg,transparent,#ff3348 35%,#ffb0b8 50%,#ff3348 65%,transparent);
  box-shadow:0 0 18px 4px rgba(255,40,60,.75);opacity:0}
#rfx .barrier{position:absolute;inset:10px;border-radius:50%;border:3px solid rgba(160,220,255,.0);
  box-shadow:inset 0 0 0 rgba(140,210,255,0);opacity:0}
#rfx .barrier.hit{animation:rfxBarrier .9s ease-out forwards}
@keyframes rfxBarrier{0%{opacity:0;transform:scale(.7)}25%{opacity:1;border-color:rgba(170,225,255,.95);box-shadow:inset 0 0 40px rgba(140,210,255,.55),0 0 50px rgba(140,210,255,.6);transform:scale(1.05)}100%{opacity:0;transform:scale(1.25)}}
#rfx .bk-stage.shake{animation:rfxShake .45s linear}
@keyframes rfxShake{0%,100%{transform:none}20%{transform:translate(-8px,3px)}40%{transform:translate(7px,-4px)}60%{transform:translate(-5px,2px)}80%{transform:translate(3px,-1px)}}
#rfx .bk-text{margin-top:10px;font-size:24px;font-weight:900;color:#ffd0d6;text-align:center;text-shadow:0 0 18px rgba(255,40,60,.8);animation:rfxUp .5s 1.1s ease-out both}
#rfx .bk-sub{font-size:13px;color:#d08a94;margin-top:6px;text-align:center;animation:rfxUp .5s 1.3s ease-out both}
@media (prefers-reduced-motion:reduce){#rfx .orb,#rfx .orb::after,#rfx .wisp{animation:none}}
`;
  /* 人狼陣営だけに見える「襲撃先の印」と「人狼チャットの赤い雰囲気」（両ゲーム共通） */
  const WOLF_CSS = `
.wolf-marked{position:relative;border-color:#c0202e !important;background:linear-gradient(90deg,rgba(90,8,18,.55),rgba(30,6,12,.35)) !important;
  animation:wmPulse 1.6s ease-in-out infinite;overflow:hidden}
.wolf-marked::after{content:'';position:absolute;left:46%;top:50%;width:34px;height:34px;margin-top:-17px;pointer-events:none;opacity:.5;
  background:linear-gradient(115deg,transparent 18%,#ff2b3e 20%,#ff2b3e 24%,transparent 26%,transparent 41%,#ff2b3e 43%,#ff2b3e 47%,transparent 49%,transparent 64%,#ff2b3e 66%,#ff2b3e 70%,transparent 72%);
  filter:drop-shadow(0 0 4px rgba(255,40,60,.9));z-index:0}
.wolf-marked > *{position:relative;z-index:1}
@keyframes wmPulse{0%,100%{box-shadow:0 0 6px rgba(220,30,50,.35),inset 0 0 8px rgba(220,30,50,.15)}50%{box-shadow:0 0 16px rgba(255,40,60,.7),inset 0 0 14px rgba(255,40,60,.3)}}
.wolf-slash::before{content:'';position:absolute;inset:-20% 30%;z-index:2;pointer-events:none;
  background:linear-gradient(115deg,transparent 40%,rgba(255,220,225,.95) 49%,#ff2b3e 51%,transparent 60%);animation:wmSlash .45s ease-out both}
@keyframes wmSlash{from{transform:translate(-160%,-40%);opacity:1}to{transform:translate(160%,40%);opacity:0}}
.wolf-count{display:inline-block;margin-left:6px;padding:0 6px;border-radius:8px;font-size:10px;font-weight:800;color:#fff;background:#b01828;box-shadow:0 0 8px rgba(255,40,60,.7)}
/* 人狼チャット：赤く暗い密談の雰囲気 */
.wolf-den{position:relative;box-shadow:inset 0 0 0 1px rgba(200,30,45,.55),inset 0 0 40px rgba(160,10,25,.35)}
.wolf-den #chat-messages,.wolf-den .lwp-chat-messages{background:radial-gradient(ellipse at 50% 110%,rgba(110,8,20,.55),rgba(20,3,8,.96) 70%) !important;transition:background .6s}
.wolf-den::before{content:'🐺 人狼の密談 ― 仲間にしか見えません';display:block;padding:5px 10px;font-size:11px;font-weight:800;letter-spacing:2px;text-align:center;
  color:#ffb6be;background:linear-gradient(90deg,transparent,rgba(150,10,25,.8),transparent);text-shadow:0 0 8px rgba(255,40,60,.9);animation:wdGlow 2.4s ease-in-out infinite;flex-shrink:0}
@keyframes wdGlow{0%,100%{opacity:.75}50%{opacity:1}}
.wolf-den #reaction-bar{background:#1c060c !important}
.wolf-den .rxn-btn{background:#2a0a12 !important}
.wolf-den #chat-row,.wolf-den .lwp-chat-row{background:#1c060c !important;border-top-color:#5a1420 !important}
.wolf-den #chat-input,.wolf-den .lwp-chat-input{background:#14040a !important;border-color:#7a1a28 !important;color:#ffd6da !important}
.wolf-den #chat-input:focus,.wolf-den .lwp-chat-input:focus{border-color:#ff3a4e !important;box-shadow:0 0 10px rgba(255,40,60,.45)}
.wolf-den #btn-send,.wolf-den .lwp-chat-send{background:#a3172a !important}
.cm.wolf-chat,.lwp-cm-wolf{margin:3px 0;padding:4px 9px !important;border-left:3px solid #d0283a;border-radius:0 8px 8px 0;
  background:linear-gradient(90deg,rgba(120,10,25,.45),rgba(60,5,15,.12));color:#ffb3ba !important;animation:wcIn .5s ease-out}
@keyframes wcIn{from{opacity:0;transform:translateX(-8px);box-shadow:0 0 14px rgba(255,40,60,.6)}to{opacity:1;transform:none;box-shadow:none}}
@media (prefers-reduced-motion:reduce){.wolf-marked,.wolf-den::before,.cm.wolf-chat,.lwp-cm-wolf{animation:none}.wolf-slash::before{display:none}}
`;
  try {
    const ws = document.createElement('style'); ws.id = 'rfx-wolf-style'; ws.textContent = WOLF_CSS;
    (document.head || document.documentElement).appendChild(ws);
  } catch (e) { /* 無視 */ }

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
    /** 🐺 人狼側：襲撃が防がれた。爪が見えない壁に弾かれる（人狼陣営の画面にだけ） */
    blocked({ name }) {
      return enqueue(() => stage('blocked', `
        <div class="rfx-tag" style="color:#e08a96">🐺 襲撃失敗</div>
        <div class="bk-stage"><div class="barrier"></div></div>
        <div class="bk-text">襲撃は防がれた……</div>
        <div class="bk-sub">${name ? esc(name) + ' は何者かに守られていた' : '獲物は何者かに守られていた'}</div>`, 3400, el => {
        const st = el.querySelector('.bk-stage');
        sfx('attack');
        [-26, 0, 26].forEach((dx, i) => {
          const c = document.createElement('div'); c.className = 'claw'; st.appendChild(c);
          // 爪が振り下ろされ → 壁に当たって弾き返される
          c.animate([
            { transform: `translate(${dx - 70}px,-120px) rotate(-28deg) scaleY(.3)`, opacity: 0 },
            { transform: `translate(${dx}px,0) rotate(-28deg) scaleY(1)`, opacity: 1, offset: .45 },
            { transform: `translate(${dx + 40}px,-70px) rotate(-60deg) scaleY(.5)`, opacity: .6, offset: .7 },
            { transform: `translate(${dx + 90}px,-150px) rotate(-90deg) scaleY(.2)`, opacity: 0 },
          ], { duration: 900, delay: 150 + i * 60, easing: 'cubic-bezier(.3,.7,.4,1)', fill: 'both' });
        });
        setTimeout(() => {
          const b = st.querySelector('.barrier'); if (b) b.classList.add('hit');
          st.classList.add('shake'); sfx('guard');
          for (let i = 0; i < 14; i++) {
            const s = document.createElement('div'); s.className = 'spark'; s.style.background = '#ffd6dc';
            s.style.boxShadow = '0 0 10px 3px rgba(255,80,100,.9)'; st.appendChild(s);
            const a = Math.random() * Math.PI * 2, d = 60 + Math.random() * 100;
            s.animate([{ transform: 'translate(0,0)', opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d}px)`, opacity: 0 }],
              { duration: 600 + Math.random() * 400, easing: 'cubic-bezier(.1,.8,.3,1)', fill: 'both' });
          }
        }, 560);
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
