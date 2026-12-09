/* =====================================================================
 * LIFE WOLF オープニングムービー（TOPページ用）
 *   「BGMを再生しますか？」に答えた直後に1回だけ流れ、終わるとTOP画面が浮かび上がる。
 *   動画ファイルは使わず、文字・図形・アニメーションと合成効果音で作っている。
 *   スキップ：右下のボタン / Enter / Esc / Space
 *   使い方：LwOpening.play(onDone)
 * ===================================================================== */
(function () {
  'use strict';

  const CSS = `
#lwop{position:fixed;inset:0;z-index:10001;background:#000;overflow:hidden;font-family:inherit;color:#fff;
  opacity:1;transition:opacity 1.2s ease;user-select:none}
#lwop.out{opacity:0;pointer-events:none}
#lwop .sky{position:absolute;inset:0;background:linear-gradient(to bottom,#01020a 0%,#070b24 55%,#151a3e 100%);opacity:0;transition:opacity 2s}
#lwop.s-night .sky{opacity:1}
#lwop.s-blood .sky{background:linear-gradient(to bottom,#0a0003 0%,#2a0208 55%,#4a0610 100%);opacity:1}
#lwop .stars{position:absolute;inset:0;opacity:0;transition:opacity 2.5s;
  background-image:
   radial-gradient(1.5px 1.5px at 8% 12%,#fff 0,transparent 100%),radial-gradient(1px 1px at 18% 36%,#ccd 0,transparent 100%),
   radial-gradient(2px 2px at 27% 8%,#fff 0,transparent 100%),radial-gradient(1px 1px at 38% 28%,#ccd 0,transparent 100%),
   radial-gradient(1.5px 1.5px at 47% 16%,#fff 0,transparent 100%),radial-gradient(1px 1px at 56% 40%,#ccd 0,transparent 100%),
   radial-gradient(2px 2px at 64% 10%,#fff 0,transparent 100%),radial-gradient(1px 1px at 73% 30%,#ccd 0,transparent 100%),
   radial-gradient(1.5px 1.5px at 82% 6%,#fff 0,transparent 100%),radial-gradient(1px 1px at 91% 26%,#ccd 0,transparent 100%),
   radial-gradient(1px 1px at 12% 52%,#ccd 0,transparent 100%),radial-gradient(1.5px 1.5px at 33% 48%,#fff 0,transparent 100%),
   radial-gradient(1px 1px at 69% 52%,#ccd 0,transparent 100%),radial-gradient(1.5px 1.5px at 95% 46%,#fff 0,transparent 100%);
  animation:lwopTwinkle 3s ease-in-out infinite alternate}
#lwop.s-night .stars{opacity:1}
@keyframes lwopTwinkle{from{filter:brightness(.7)}to{filter:brightness(1.3)}}
#lwop .shoot{position:absolute;top:12%;left:70%;width:160px;height:2px;background:linear-gradient(90deg,#fff,transparent);
  transform:rotate(-25deg);opacity:0}
#lwop .shoot.go{animation:lwopShoot 1.1s ease-out forwards}
@keyframes lwopShoot{0%{opacity:0;transform:translate(0,0) rotate(-25deg)}15%{opacity:1}100%{opacity:0;transform:translate(-420px,200px) rotate(-25deg)}}
#lwop .moon{position:absolute;left:50%;top:4%;width:min(28vmin,210px);height:min(28vmin,210px);margin-left:calc(min(28vmin,210px) / -2);
  border-radius:50%;box-shadow:0 0 70px 14px rgba(255,236,180,.32),0 0 160px 40px rgba(255,220,150,.12);
  transform:translateY(60vh);opacity:0;transition:transform 3.5s cubic-bezier(.2,.7,.3,1),opacity 2s,box-shadow 1.4s}
#lwop .moon i{position:absolute;inset:0;border-radius:50%;background:center/112% no-repeat;transition:opacity 1.4s} /* 画像の外周の黒いふちが見えないよう少し拡大 */
#lwop .moon .m-y{background-image:url(image/moon_yellow.webp)}
#lwop .moon .m-r{background-image:url(image/moon_red.webp);opacity:0}
#lwop.s-moon .moon{transform:translateY(0);opacity:1}
#lwop.s-blood .moon{box-shadow:0 0 90px 24px rgba(230,30,40,.55),0 0 200px 60px rgba(200,0,20,.25)}
#lwop.s-blood .moon .m-r{opacity:1}
#lwop.s-blood .moon .m-y{opacity:0}
#lwop .village{position:absolute;left:0;right:0;bottom:0;width:100%;height:34vh;opacity:0;transition:opacity 2s;filter:drop-shadow(0 -4px 20px rgba(0,0,0,.6))}
#lwop.s-night .village{opacity:1}
#lwop .village .win{fill:#ffcf6a;animation:lwopWin 2.4s ease-in-out infinite alternate}
#lwop.s-blood .village .win{fill:#ff5a4a}
@keyframes lwopWin{from{opacity:.55}to{opacity:1}}
#lwop .fog{position:absolute;left:-50%;width:200%;bottom:0;height:38vh;opacity:.22;filter:blur(20px);
  background:radial-gradient(ellipse at 20% 60%,#9aa0d0 0,transparent 40%),radial-gradient(ellipse at 55% 50%,#8890c0 0,transparent 35%),radial-gradient(ellipse at 85% 65%,#a0a8d8 0,transparent 38%);
  animation:lwopFog 30s linear infinite}
@keyframes lwopFog{to{transform:translateX(25%)}}
#lwop .center{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:0 6vw;pointer-events:none}
#lwop .line{font-size:clamp(18px,3vw,34px);font-weight:700;letter-spacing:.18em;line-height:1.8;color:#e8ecff;
  text-shadow:0 0 18px rgba(140,160,255,.6),0 2px 6px #000;opacity:0;filter:blur(8px);transform:translateY(10px);
  transition:opacity 1s,filter 1s,transform 1s}
#lwop .line.show{opacity:1;filter:blur(0);transform:none}
#lwop .line.hide{opacity:0;filter:blur(10px);transform:translateY(-10px)}
#lwop .line.red{color:#ff4e5c;font-size:clamp(30px,6vw,72px);font-weight:900;letter-spacing:.12em;text-shadow:0 0 30px rgba(255,30,50,.9),0 0 80px rgba(255,0,30,.5)}
#lwop.s-hush .sky,#lwop.s-hush .moon{filter:brightness(.45);transition:filter 1.2s}
#lwop .line.big{font-size:clamp(28px,5vw,60px);font-weight:900;letter-spacing:.1em;margin-top:10px}
#lwop .line.big .hu{color:#8fd0ff;text-shadow:0 0 26px rgba(90,170,255,.9)}
#lwop .line.big .wo{color:#ff4e5c;text-shadow:0 0 30px rgba(255,30,50,.95)}
#lwop .word{position:absolute;font-size:clamp(56px,14vw,170px);font-weight:900;letter-spacing:.1em;
  background:linear-gradient(180deg,#fff 0%,#ffd0d0 45%,#ff3040 100%);-webkit-background-clip:text;background-clip:text;color:transparent;
  filter:drop-shadow(0 0 24px rgba(255,40,60,.8));animation:lwopWord .9s cubic-bezier(.2,1.6,.4,1) both}
@keyframes lwopWord{0%{transform:scale(3);opacity:0}35%{transform:scale(.95);opacity:1}55%{transform:scale(1.04)}100%{transform:scale(1);opacity:1}}
#lwop .word.out{animation:lwopWordOut .35s ease-in forwards}
@keyframes lwopWordOut{to{transform:scale(.6);opacity:0;filter:blur(10px)}}
#lwop .claw{position:absolute;left:50%;top:50%;width:min(80vw,760px);height:min(60vh,480px);transform:translate(-50%,-50%) rotate(-28deg);pointer-events:none}
#lwop .claw i{position:absolute;left:0;height:16px;width:100%;border-radius:50%;
  background:linear-gradient(90deg,transparent,#8a0010 15%,#ff2a3a 50%,#8a0010 85%,transparent);box-shadow:0 0 24px rgba(255,20,40,.9);
  transform-origin:left center;transform:scaleX(0);animation:lwopClaw .3s ease-out forwards}
#lwop .claw i:nth-child(1){top:28%}#lwop .claw i:nth-child(2){top:48%;animation-delay:.06s}#lwop .claw i:nth-child(3){top:68%;animation-delay:.12s}
@keyframes lwopClaw{to{transform:scaleX(1)}}
/* 「人狼が、紛れている。」を爪で削る：文字に3本の切れ込み（透明の帯）を入れ、奥に傷の光を残す */
#lwop .carve{position:relative;display:inline-block}
#lwop .carve .txt{display:inline-block;padding:.5em 1.2em;margin:-.5em -1.2em;--g:.085em}
#lwop .carve.cut .txt{
  -webkit-mask-image:linear-gradient(152deg,
     #000 calc(50% - .46em - var(--g)),transparent calc(50% - .46em - var(--g)),transparent calc(50% - .46em + var(--g)),#000 calc(50% - .46em + var(--g)),
     #000 calc(50% - var(--g)),transparent calc(50% - var(--g)),transparent calc(50% + var(--g)),#000 calc(50% + var(--g)),
     #000 calc(50% + .46em - var(--g)),transparent calc(50% + .46em - var(--g)),transparent calc(50% + .46em + var(--g)),#000 calc(50% + .46em + var(--g)));
  mask-image:linear-gradient(152deg,
     #000 calc(50% - .46em - var(--g)),transparent calc(50% - .46em - var(--g)),transparent calc(50% - .46em + var(--g)),#000 calc(50% - .46em + var(--g)),
     #000 calc(50% - var(--g)),transparent calc(50% - var(--g)),transparent calc(50% + var(--g)),#000 calc(50% + var(--g)),
     #000 calc(50% + .46em - var(--g)),transparent calc(50% + .46em - var(--g)),transparent calc(50% + .46em + var(--g)),#000 calc(50% + .46em + var(--g)))}
#lwop .carve .gash{position:absolute;left:50%;top:50%;width:6.2em;height:.04em;border-radius:50%;opacity:0;
  background:linear-gradient(90deg,transparent,#ff3040 18%,#ffc8cc 50%,#ff3040 82%,transparent);box-shadow:0 0 .22em .02em rgba(255,30,50,.9)}
#lwop .carve.cut .gash{animation:lwopGash .28s ease-out forwards}
@keyframes lwopGash{from{opacity:1;clip-path:inset(0 100% 0 0)}to{opacity:1;clip-path:inset(0 0 0 0)}}
#lwop .carve .chip{position:absolute;left:50%;top:50%;width:.1em;height:.06em;background:#ff5a66;border-radius:2px;box-shadow:0 0 6px rgba(255,40,60,.9);opacity:0}
#lwop .flash{position:absolute;inset:0;background:#fff;opacity:0;pointer-events:none}
#lwop .flash.go{animation:lwopFlash .9s ease-out}
#lwop .flash.red{background:#ff1a30}
@keyframes lwopFlash{0%{opacity:.95}100%{opacity:0}}
#lwop .dice{position:absolute;left:0;top:0;font-size:clamp(40px,8vw,90px);filter:drop-shadow(0 6px 14px rgba(0,0,0,.6))}
#lwop .coin{position:absolute;left:0;top:0;font-size:clamp(20px,3vw,34px)}
/* タイトル */
#lwop .rays{position:absolute;left:50%;top:50%;width:220vmax;height:220vmax;margin:-110vmax 0 0 -110vmax;opacity:0;
  background:repeating-conic-gradient(from 0deg,rgba(255,220,160,.5) 0deg 5deg,transparent 5deg 15deg);transition:opacity 1s;animation:lwopSpin 20s linear infinite}
#lwop.s-title .rays{opacity:.35}
@keyframes lwopSpin{to{transform:rotate(360deg)}}
#lwop .ring{position:absolute;left:50%;top:50%;width:40px;height:40px;margin:-20px 0 0 -20px;border-radius:50%;border:4px solid rgba(255,210,140,.9);
  animation:lwopRing 1.4s ease-out forwards}
@keyframes lwopRing{from{transform:scale(.2);opacity:1}to{transform:scale(40);opacity:0;border-width:1px}}
#lwop .logo{position:relative;display:flex;flex-direction:column;align-items:center;opacity:0}
#lwop .logo.show{animation:lwopLogo 1.4s cubic-bezier(.2,1.4,.4,1) forwards}
@keyframes lwopLogo{0%{opacity:0;transform:scale(2.4);filter:blur(16px)}60%{opacity:1;transform:scale(.96);filter:blur(0)}100%{opacity:1;transform:scale(1)}}
#lwop .logo img{width:min(30vmin,220px);filter:drop-shadow(0 0 30px rgba(255,200,120,.7));margin-bottom:8px}
#lwop .logo .t{font-size:clamp(54px,12vw,150px);font-weight:900;letter-spacing:.08em;line-height:1;
  background:linear-gradient(180deg,#fffbe8 0%,#ffd77a 40%,#e08a2a 70%,#fff2c0 100%);-webkit-background-clip:text;background-clip:text;color:transparent;
  filter:drop-shadow(0 0 20px rgba(255,190,90,.8)) drop-shadow(0 4px 2px rgba(0,0,0,.6))}
#lwop .logo .sub{margin-top:18px;font-size:clamp(14px,2.2vw,24px);letter-spacing:.35em;color:#ffe9c8;text-shadow:0 0 14px rgba(255,170,90,.9);opacity:0;transition:opacity 1.2s}
#lwop .logo .sub.show{opacity:1}
#lwop .spark{position:absolute;width:6px;height:6px;border-radius:50%;background:#fff3c8;box-shadow:0 0 10px 3px rgba(255,210,130,.9)}
#lwop .skip{position:absolute;right:22px;bottom:20px;z-index:2;padding:8px 18px;border-radius:20px;border:1px solid rgba(255,255,255,.35);
  background:rgba(5,6,15,.85);color:#dde;font-size:13px;letter-spacing:.1em;cursor:pointer;opacity:.75}
#lwop .skip:hover{opacity:1;background:rgba(255,255,255,.12)}
#lwop.shake{animation:lwopShake .5s ease-out}
@keyframes lwopShake{20%{transform:translate(-14px,8px)}40%{transform:translate(12px,-8px)}60%{transform:translate(-8px,-4px)}80%{transform:translate(5px,4px)}}
@media (prefers-reduced-motion:reduce){#lwop.shake{animation:none}#lwop .rays,#lwop .fog{animation:none}}
`;

  /* 村のシルエット（屋根・塔・窓） */
  const VILLAGE = `<svg class="village" viewBox="0 0 1200 300" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
    <g fill="#05060f"><rect x="0" y="215" width="90" height="85"/><polygon points="-8,215 45.0,180 98,215"/><rect x="80" y="235" width="70" height="65"/><polygon points="72,235 115.0,210 158,235"/><rect x="140" y="200" width="100" height="100"/><polygon points="132,200 190.0,160 248,200"/><rect x="235" y="230" width="80" height="70"/><polygon points="227,230 275.0,200 323,230"/><rect x="305" y="150" width="60" height="150"/><polygon points="301,150 335.0,80 369,150"/><rect x="360" y="215" width="110" height="85"/><polygon points="352,215 415.0,170 478,215"/><rect x="465" y="240" width="85" height="60"/><polygon points="457,240 507.5,215 558,240"/><rect x="545" y="195" width="140" height="105"/><polygon points="537,195 615.0,140 693,195"/><rect x="680" y="230" width="90" height="70"/><polygon points="672,230 725.0,200 778,230"/><rect x="765" y="145" width="55" height="155"/><polygon points="761,145 792.5,70 824,145"/><rect x="815" y="210" width="110" height="90"/><polygon points="807,210 870.0,170 933,210"/><rect x="920" y="235" width="95" height="65"/><polygon points="912,235 967.5,205 1023,235"/><rect x="1010" y="205" width="100" height="95"/><polygon points="1002,205 1060.0,165 1118,205"/><rect x="1105" y="225" width="95" height="75"/><polygon points="1097,225 1152.5,190 1208,225"/><rect x="0" y="282" width="1200" height="18"/></g>
    <rect class="win" x="98" y="253" width="10" height="13"/><rect class="win" x="168" y="218" width="10" height="13"/><rect class="win" x="202" y="218" width="10" height="13"/><rect class="win" x="283" y="248" width="10" height="13"/><rect class="win" x="330" y="206" width="10" height="13"/><rect class="win" x="438" y="233" width="10" height="13"/><rect class="win" x="488" y="258" width="10" height="13"/><rect class="win" x="610" y="213" width="10" height="13"/><rect class="win" x="645" y="213" width="10" height="13"/><rect class="win" x="705" y="248" width="10" height="13"/><rect class="win" x="735" y="248" width="10" height="13"/><rect class="win" x="788" y="163" width="10" height="13"/><rect class="win" x="838" y="228" width="10" height="13"/><rect class="win" x="1038" y="223" width="10" height="13"/><rect class="win" x="1132" y="243" width="10" height="13"/><rect class="win" x="1163" y="243" width="10" height="13"/>
  </svg>`;

  let root = null, token = 0, doneCb = null;
  const sfx = n => { try { if (window.LwAudio) window.LwAudio.sfx(n); } catch (e) { /* 無視 */ } };
  const wait = ms => new Promise((res, rej) => { const t = token; setTimeout(() => (t === token ? res() : rej('skip')), ms); });
  const $c = sel => root.querySelector(sel);
  const el = (cls, html, parent) => { const d = document.createElement('div'); d.className = cls; if (html != null) d.innerHTML = html; (parent || root).appendChild(d); return d; };

  function shake() { root.classList.remove('shake'); void root.offsetWidth; root.classList.add('shake'); }
  function flash(red) { const f = $c('.flash'); f.classList.toggle('red', !!red); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); }

  /** 1行ずつ浮かび上がる文字 */
  async function lines(list, holdMs) {
    const box = $c('.center');
    box.innerHTML = '';
    const nodes = list.map(t => el('line', t, box));
    for (const n of nodes) { n.classList.add('show'); await wait(900); }
    await wait(holdMs || 1200);
    nodes.forEach(n => n.classList.add('hide'));
    await wait(800);
    box.innerHTML = '';
  }

  /** サイコロと金貨が舞う */
  function diceAndCoins() {
    const W = innerWidth, H = innerHeight;
    for (let i = 0; i < 5; i++) {
      const d = el('dice', '🎲');
      const x0 = -100, y0 = H * (0.2 + Math.random() * 0.5), x1 = W + 100, y1 = H * (0.2 + Math.random() * 0.5);
      d.animate([{ transform: `translate(${x0}px,${y0}px) rotate(0)` }, { transform: `translate(${x1}px,${y1}px) rotate(${720 + Math.random() * 720}deg)` }],
        { duration: 2600 + Math.random() * 900, delay: i * 260, easing: 'cubic-bezier(.3,.1,.6,1)', fill: 'both' }).onfinish = () => d.remove();
    }
    for (let i = 0; i < 26; i++) {
      const c = el('coin', i % 3 ? '🪙' : '💰');
      const x = Math.random() * W;
      c.animate([{ transform: `translate(${x}px,-60px) rotate(0)`, opacity: 1 }, { transform: `translate(${x + (Math.random() * 120 - 60)}px,${H + 60}px) rotate(${Math.random() * 720}deg)`, opacity: .9 }],
        { duration: 2200 + Math.random() * 1200, delay: Math.random() * 1600, easing: 'ease-in', fill: 'both' }).onfinish = () => c.remove();
    }
  }

  function sparks() {
    const W = innerWidth, H = innerHeight;
    for (let i = 0; i < 46; i++) {
      const s = el('spark');
      const a = Math.random() * Math.PI * 2, r = 120 + Math.random() * Math.max(W, H) * 0.5;
      s.style.left = W / 2 + 'px'; s.style.top = H / 2 + 'px';
      s.animate([{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: `translate(${Math.cos(a) * r}px,${Math.sin(a) * r}px) scale(.2)`, opacity: 0 }],
        { duration: 1200 + Math.random() * 1000, easing: 'cubic-bezier(.1,.8,.3,1)', fill: 'both' }).onfinish = () => s.remove();
    }
  }

  async function timeline() {
    // ① 星降る村
    root.classList.add('s-night');
    await wait(900);
    $c('.shoot').classList.add('go');
    sfx('reveal');
    await lines(['ここは、星降る村。', '人々はサイコロを振り、<br>それぞれの人生を歩んでいた――'], 1400);

    // ② 富と運命
    sfx('dice'); diceAndCoins();
    setTimeout(() => sfx('coin'), 700); setTimeout(() => sfx('gain'), 1500);
    await lines(['富を築く者。', 'すべてを失う者。'], 900);

    // ③ 月が昇り、赤く染まる
    root.classList.add('s-moon');
    sfx('night');
    await lines(['だが、この村には――'], 600);
    sfx('howl');
    await wait(900);
    root.classList.add('s-blood');
    flash(true); shake();
    const box = $c('.center');
    const red = el('line red', '<span class="carve"><span class="txt">人狼が、紛れている。</span></span>', box);
    const carve = red.querySelector('.carve');
    [-.46, 0, .46].forEach((o, i) => {   // 3本の爪痕（文字の切れ込みと同じ角度・位置）
      const g = document.createElement('i'); g.className = 'gash';
      g.style.transform = `translate(-50%,-50%) rotate(-28deg) translateY(${o}em)`; g.style.animationDelay = (i * 0.06) + 's';
      carve.appendChild(g);
    });
    await wait(50); red.classList.add('show');
    await wait(750);
    // 爪が振り下ろされて、文字が削れる（切れ込みが開き、かけらが飛び散る）
    carve.classList.add('cut'); flash(true); shake(); sfx('attack');
    for (let i = 0; i < 20; i++) {
      const c = document.createElement('i'); c.className = 'chip'; carve.appendChild(c);
      const a = -28 * Math.PI / 180 + (Math.random() < .5 ? Math.PI / 2 : -Math.PI / 2) + (Math.random() - .5) * 1.4, d = 40 + Math.random() * 110;
      c.animate([{ transform: 'translate(-50%,-50%) rotate(0deg)', opacity: 1 },
                 { transform: `translate(calc(-50% + ${Math.cos(a) * d + (Math.random() - .5) * 120}px), calc(-50% + ${Math.sin(a) * d}px)) rotate(${Math.random() * 360}deg)`, opacity: .85, offset: .6 },
                 { transform: `translate(calc(-50% + ${Math.cos(a) * d * 1.3 + (Math.random() - .5) * 140}px), calc(-50% + ${Math.sin(a) * d * 1.3 + 40}px)) rotate(${Math.random() * 540}deg)`, opacity: 0 }],
        { duration: 1300 + Math.random() * 700, delay: Math.random() * 120, easing: 'cubic-bezier(.15,.8,.3,1)', fill: 'forwards' });
    }
    await wait(1450);
    red.classList.add('hide');
    await wait(700); box.innerHTML = '';

    // ④ 疑え。欺け。生き残れ。
    for (const w of ['疑え。', '欺け。', '生き残れ。']) {
      const n = el('word', w, box);
      sfx('execute'); shake();
      await wait(850);
      n.classList.add('out');
      await wait(260);
      n.remove();
    }

    // ④' 問いかけ（暗転して静かに → 最後の一文で盛り上げてタイトルへ）
    root.classList.add('s-hush');
    sfx('phase');
    await lines(['誰を信じるのか。', '誰が嘘をついているのか。'], 1100);
    sfx('night');
    const q1 = el('line', 'そして、最後に生き残るのは――', box);
    await wait(50); q1.classList.add('show');
    // 鼓動で溜めて……
    await wait(300); sfx('heartbeat');
    await wait(800); sfx('heartbeat');
    await wait(900);
    const q2 = el('line big', '<span class="hu">人間</span>か、それとも<span class="wo">人狼</span>か。', box);
    await wait(50); q2.classList.add('show');
    sfx('impact'); shake();   // ……「ドォン」
    await wait(2300);
    q1.classList.add('hide'); q2.classList.add('hide');
    await wait(700); box.innerHTML = '';
    root.classList.remove('s-hush');

    // ⑤ タイトル
    root.classList.remove('s-blood', 's-moon');
    flash(false);
    root.classList.add('s-title');
    sfx('win');
    el('ring'); setTimeout(() => root && el('ring'), 250); setTimeout(() => root && el('ring'), 500);
    sparks();
    const logo = el('logo', '<img src="image/moon_wolf.png" alt=""><div class="t">LIFE WOLF</div><div class="sub">人生を賭けて、嘘を見抜け。</div>', box);
    logo.classList.add('show');
    await wait(1300);
    logo.querySelector('.sub').classList.add('show');
    await wait(2600);
  }

  function finish() {
    if (!root) return;
    token++;
    const r = root; root = null;
    document.removeEventListener('keydown', onKey, true);
    r.classList.add('out');
    setTimeout(() => r.remove(), 1300);
    const cb = doneCb; doneCb = null;
    if (cb) setTimeout(cb, 500);
  }
  function onKey(e) {
    if (['Enter', 'Escape', ' '].includes(e.key)) { e.preventDefault(); finish(); }
  }

  function play(onDone) {
    if (root) return;
    ['image/moon_yellow.webp', 'image/moon_red.webp'].forEach(src => { const im = new Image(); im.src = src; }); // 月の画像を先に読み込む
    doneCb = onDone;
    if (!document.getElementById('lwop-style')) {
      const st = document.createElement('style'); st.id = 'lwop-style'; st.textContent = CSS; document.head.appendChild(st);
    }
    root = document.createElement('div');
    root.id = 'lwop';
    root.innerHTML = `<div class="sky"></div><div class="stars"></div><div class="rays"></div><div class="shoot"></div><div class="moon"><i class="m-y"></i><i class="m-r"></i></div>
      ${VILLAGE}<div class="fog"></div><div class="center"></div><div class="flash"></div>
      <button class="skip" type="button">スキップ ▶</button>`;
    document.body.appendChild(root);
    root.querySelector('.skip').addEventListener('click', finish);
    document.addEventListener('keydown', onKey, true);
    token++;
    timeline().then(finish, () => { /* スキップされた */ });
  }

  window.LwOpening = { play, skip: finish };
})();
