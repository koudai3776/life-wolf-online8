/* ════════════════════════════════════════════════════════════════
   🎬 オープニング・エンディングムービー（人狼ONLINE・LIFE WOLF 共通）
   ホストの設定「OP・ED あり」の時、オープニングはルームの最初のゲームだけ、エンディングは毎回流れる。
   ▼ オープニング：ゲーム開始時、物語の文章が下から上へ流れる（約26秒）→ 役職の確認へ
     EndingFx.opening({ scene }) → Promise<boolean>
   ▼ エンディング
   勝敗が決まったあと、陣営ごとの背景と文章が流れる（約9秒）。
   そのあとに今までの勝利演出 → 結果画面へ進む。
     EndingFx.play({ scene, stats:[{label, value}] }) → Promise<boolean>
       true＝最後まで流れた／スキップした、false＝途中で止められた（ゲームの中断など）
     EndingFx.stop()  … 流れているムービーを止める
   右下の「スキップ ▶」で、自分の画面だけ飛ばせる。
════════════════════════════════════════════════════════════════ */
(function () {
  const CSS = `
#end-fx{position:fixed;inset:0;z-index:9600;overflow:hidden;font-family:"Noto Sans JP","Hiragino Sans","Yu Gothic",sans-serif;opacity:0;transition:opacity .7s ease}
#end-fx.on{opacity:1}
#end-fx.out{opacity:0;transition:opacity .6s ease}
#end-fx .ef-bg{position:absolute;inset:0}
#end-fx .ef-deco{position:absolute;inset:0;pointer-events:none}
#end-fx .ef-tag{position:absolute;left:0;right:0;top:9%;text-align:center;font-size:clamp(11px,1.6vw,14px);letter-spacing:.6em;opacity:0;transition:opacity 1.5s}
#end-fx .ef-tag.on{opacity:.85}
#end-fx .ef-lines{position:absolute;left:4%;right:4%;top:20%;text-align:center}
#end-fx .ef-lines p{font-size:clamp(17px,2.7vw,26px);letter-spacing:.14em;line-height:2.25;opacity:0;transform:translateY(12px);filter:blur(5px);transition:opacity 1.3s ease,transform 1.3s ease,filter 1.3s ease}
#end-fx .ef-lines p.on{opacity:1;transform:none;filter:none}
#end-fx .ef-stats{position:absolute;left:0;right:0;top:57%;display:flex;justify-content:center;flex-wrap:wrap;gap:12px;padding:0 4%;opacity:0;transform:translateY(10px);transition:opacity 1s ease,transform 1s ease}
#end-fx .ef-stats.on{opacity:1;transform:none}
#end-fx .ef-stat{min-width:140px;padding:10px 20px 12px;border-radius:14px;text-align:center;background:rgba(8,10,24,.62);border:1px solid rgba(255,255,255,.22);box-shadow:0 8px 30px rgba(0,0,0,.35);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)}
#end-fx .ef-stat small{display:block;font-size:clamp(11px,1.4vw,13px);letter-spacing:.12em;color:rgba(255,255,255,.75);margin-bottom:3px}
#end-fx .ef-stat b{display:block;font-size:clamp(20px,3.2vw,30px);font-weight:900;letter-spacing:.04em;color:#fff;text-shadow:0 2px 12px rgba(0,0,0,.5)}
#end-fx .ef-stat.vs{min-width:0;padding:0 2px;background:none;border:none;box-shadow:none;backdrop-filter:none;display:flex;align-items:center}
#end-fx .ef-stat.vs b{font-size:clamp(14px,2vw,18px);color:rgba(255,255,255,.7)}
/* ムービー中も🔊（音量ボタン）を使えるように、ムービーより前に出す */
body:has(#end-fx) .lw-sound-ui{z-index:9700}
/* スキップは、右下の🔊（音量ボタン・幅42px）の左に並べる（重ならないように） */
#end-fx .ef-skip{position:absolute;right:74px;bottom:17px;padding:8px 16px;border-radius:20px;font-size:13px;cursor:pointer;background:rgba(0,0,0,.4);border:1px solid rgba(255,255,255,.3);color:rgba(255,255,255,.85)}
/* スマホ・タブレットは🔊の左に⛶もあるので、その分も左へ */
@media (pointer:coarse){#end-fx .ef-skip{right:126px}}
#end-fx .ef-skip:hover{background:rgba(0,0,0,.6)}
#end-fx .p{position:absolute;font-style:normal}
#end-fx .ef-sil{position:absolute;bottom:0;left:0;width:100%;height:30%}
#end-fx .op-crawl{position:absolute;left:0;right:0;top:0;bottom:0;overflow:hidden;-webkit-mask-image:linear-gradient(transparent 4%,#000 26%,#000 70%,transparent 94%);mask-image:linear-gradient(transparent 4%,#000 26%,#000 70%,transparent 94%)}
#end-fx .op-in{position:absolute;left:6%;right:6%;top:100%;text-align:center;animation:efCrawl 24s linear forwards}
#end-fx .op-in p{font-size:clamp(17px,2.6vw,24px);line-height:2.5;letter-spacing:.14em;text-shadow:0 2px 12px rgba(0,0,0,.75)}
#end-fx .op-in p.gap{height:26px}
#end-fx .op-title{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;opacity:0;transition:opacity 1.2s}
#end-fx .op-title.on{opacity:1}
#end-fx .op-stars{position:absolute;inset:0;opacity:.7;background-image:radial-gradient(1.5px 1.5px at 8% 12%,#fff 0,transparent 100%),radial-gradient(1px 1px at 18% 36%,#ccd 0,transparent 100%),radial-gradient(2px 2px at 27% 8%,#fff 0,transparent 100%),radial-gradient(1px 1px at 38% 28%,#ccd 0,transparent 100%),radial-gradient(1.5px 1.5px at 47% 16%,#fff 0,transparent 100%),radial-gradient(1px 1px at 56% 40%,#ccd 0,transparent 100%),radial-gradient(2px 2px at 64% 10%,#fff 0,transparent 100%),radial-gradient(1px 1px at 73% 30%,#ccd 0,transparent 100%),radial-gradient(1.5px 1.5px at 91% 26%,#fff 0,transparent 100%),radial-gradient(1px 1px at 12% 52%,#ccd 0,transparent 100%),radial-gradient(1.5px 1.5px at 33% 48%,#fff 0,transparent 100%),radial-gradient(1px 1px at 84% 44%,#ccd 0,transparent 100%)}
#end-fx .op-sq{position:absolute;width:46px;height:46px;border-radius:10px;display:flex;align-items:center;justify-content:center;font-size:24px;border:3px solid}
#end-fx .op-black{position:absolute;inset:0;background:#000;opacity:0;transition:opacity 1.8s ease;pointer-events:none}
#end-fx .op-black.fast{transition-duration:.9s}
#end-fx.dark.out{transition:opacity 1s ease}
#end-fx .op-black.on{opacity:1}
#end-fx .op-wait{position:absolute;left:0;right:0;bottom:24%;text-align:center;color:rgba(255,255,255,.55);font-size:13px;letter-spacing:.2em;opacity:0;transition:opacity 1s}
#end-fx .op-wait.on{opacity:1}
#end-fx.dark .ef-skip{opacity:0;pointer-events:none;transition:opacity .4s}
@keyframes efCrawl{to{transform:translateY(calc(-100% - 100vh))}}
@keyframes efPulse{50%{opacity:.6}}
@keyframes efFog{to{transform:translateX(10%)}}
@keyframes efBlink{0%,44%,48%,100%{opacity:1}46%{opacity:0}}
@keyframes efDimFlick{0%,100%{opacity:.75}50%{opacity:.35}}
@keyframes efRise{to{transform:translateY(-130px)}}
@keyframes efSunUp{to{transform:translateY(-75px)}}
@keyframes efFall{0%{transform:translateY(0) rotate(0)}100%{transform:translateY(120vh) rotate(540deg)}}
@keyframes efFlick{50%{opacity:.3}}
@keyframes efUp{0%{transform:translateY(0);opacity:0}20%{opacity:1}100%{transform:translateY(-100vh);opacity:.2}}
@keyframes efSwing{0%,100%{transform:rotate(-12deg)}50%{transform:rotate(12deg)}}
@keyframes efRain{to{transform:translateY(110vh)}}
@keyframes efRainStop{to{opacity:0}}
@keyframes efClear{to{opacity:1}}
@keyframes efSpot{0%,100%{transform:translateX(-30%)}50%{transform:translateX(30%)}}
@keyframes efDim{to{opacity:.85}}
@keyframes efGlow{0%,100%{opacity:.55}50%{opacity:1}}
@keyframes efBat{0%{transform:translate(0,0) scale(1)}100%{transform:translate(-125vw,-30vh) scale(.6)}}
@keyframes efFlap{50%{transform:scaleX(.55)}}
@keyframes efDrip{0%{height:0}100%{height:var(--h)}}
@keyframes efFoxBob{0%,100%{transform:translateY(0) rotate(-4deg)}50%{transform:translateY(-10px) rotate(4deg)}}
@keyframes efShine{0%,100%{opacity:.35}50%{opacity:.9}}
`;
  const VILLAGE_SIL = '<svg class="ef-sil" viewBox="0 0 1000 300" preserveAspectRatio="none"><path fill="FILL" d="M0 300V200l40-30 40 30v-40h30l50-60 50 60v20h40l35-35 35 35v60h30v-90l60-50 60 50v30h40l30-25 30 25v70h40v-120l70-60 70 60v50h50l40-40 40 40v30h40l45-45 45 45V300z"/></svg>';
  const rnd = (a, b) => a + Math.random() * (b - a);
  const many = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
  const eyes = (x, y) => `<div class="p" style="left:${x}%;top:${y}%;display:flex;gap:14px;animation:efGlow 2.4s infinite">${'<b style="width:14px;height:6px;border-radius:50%;background:#ff3b3b;box-shadow:0 0 12px 4px rgba(255,40,40,.7)"></b>'.repeat(2)}</div>`;
  // 月はゲームで使っている画像（image/moon_red.webp・moon_yellow.webp）
  const redMoon = (r, t, sz) => `<div class="p ef-moon" style="right:${r}%;top:${t}%;width:${sz}px;height:${sz}px;border-radius:50%;background:url(image/moon_red.webp) center/cover no-repeat;box-shadow:0 0 90px 24px rgba(230,30,40,.55),0 0 200px 60px rgba(200,0,20,.25)"></div>`;
  const yellowMoon = (r, t, sz, op) => `<div class="p ef-moon" style="right:${r}%;top:${t}%;width:${sz}px;height:${sz}px;border-radius:50%;opacity:${op};background:url(image/moon_yellow.webp) center/cover no-repeat;box-shadow:0 0 80px 20px rgba(255,230,160,.3)"></div>`;
  // てるてる坊主（ひもで吊るされて、ゆらゆら揺れる）
  const TERU = '<div class="p ef-teru" style="left:9%;top:0;width:70px;transform-origin:50% 0;animation:efSwing 2.6s ease-in-out infinite;filter:drop-shadow(0 6px 10px rgba(0,0,0,.25))">'
    + '<div style="width:2px;height:46px;background:#c8cfe0;margin:0 auto"></div>'
    + '<div style="position:relative;width:52px;height:50px;margin:0 auto;border-radius:50%;background:#fff;z-index:1">'
    + '<i style="position:absolute;left:14px;top:20px;width:5px;height:7px;border-radius:50%;background:#333"></i><i style="position:absolute;right:14px;top:20px;width:5px;height:7px;border-radius:50%;background:#333"></i>'
    + '<i style="position:absolute;left:19px;top:30px;width:14px;height:7px;border-bottom:2.5px solid #e66;border-radius:0 0 50% 50%"></i>'
    + '<i style="position:absolute;left:6px;top:28px;width:8px;height:5px;border-radius:50%;background:rgba(255,140,160,.5)"></i><i style="position:absolute;right:6px;top:28px;width:8px;height:5px;border-radius:50%;background:rgba(255,140,160,.5)"></i></div>'
    + '<div style="width:0;height:0;margin:-14px auto 0;border-left:34px solid transparent;border-right:34px solid transparent;border-bottom:50px solid #fff;border-radius:0 0 8px 8px"></div>'
    + '<div style="width:40px;height:4px;margin:-36px auto 0;background:#e88;border-radius:2px;position:relative"></div></div>';
  // 村人の勝利でのぼる太陽（image/sun.webp：光の筋つき、背景は透明）
  const sunrise = (top, size) => { const w = Math.round(size * 1.35); return `<div class="p ef-sunr" style="left:50%;top:${top + 6}%;width:${w}px;height:${w}px;margin-left:-${w / 2}px;margin-top:-${Math.round(w * 0.2)}px;background:url(image/sun.webp) center/contain no-repeat;animation:efSunUp 9s ease-out forwards"></div>`; };

  /* 場面ごとの設定：bg＝背景、color＝文字色、tag＝上の小さな英字、lines＝文章、hl＝光らせる行、deco＝背景の飾り */
  const SCENES = {
    /* ── 人狼ONLINE ── */
    ww_village: { bg: 'linear-gradient(#0d1a3a 0%,#3a5a9a 35%,#f6b46a 70%,#ffe3a6 100%)', color: '#fff', tag: 'VILLAGE WINS',
      lines: ['長い夜が、ようやく明けた。', '人狼は、一匹残らず姿を消した。', '村に、静かな朝が戻ってきた。'], hl: 2, hlc: '#fff3c4',
      deco: () => sunrise(66, 220) + VILLAGE_SIL.replace('FILL', '#2a2440') + many(6, () => `<div class="p" style="left:${rnd(5, 95)}%;top:${rnd(12, 40)}%;font-size:18px;opacity:.85">🕊️</div>`) },
    ww_wolf: { bg: 'radial-gradient(ellipse at 70% 20%,#4a0f18 0%,#16060c 45%,#050205 85%)', color: '#ffd6d6', tag: 'WEREWOLVES WIN',
      lines: ['最後の灯りが、消えた。', 'もう、この村に人間はいない。', '月夜に、勝利の遠吠えが響く。'], hl: 2, hlc: '#ff5b5b',
      deco: () => redMoon(14, 7, 130) + VILLAGE_SIL.replace('FILL', '#070205') + eyes(20, 80) + eyes(64, 83) },
    ww_fox: { bg: 'radial-gradient(ellipse at 50% 60%,#2a2a3a 0%,#121222 55%,#07070f 100%)', color: '#ffe2b0', tag: 'FOX WINS',
      lines: ['人も、狼も、気づかなかった。', 'すべてを見ていたのは――妖狐。', '村は、狐のものになった。'], hl: 1, hlc: '#ffb347',
      deco: () => yellowMoon(16, 8, 120, .75) + '<div class="p" style="left:0;right:0;top:0;height:40%;background:linear-gradient(rgba(30,30,50,.35),transparent)"></div>'
        + '<div class="p" style="left:0;right:0;bottom:0;height:45%;background:linear-gradient(transparent,rgba(180,180,220,.12))"></div>'
        + many(14, () => { const s = rnd(8, 16); return `<div class="p" style="left:${rnd(4, 96)}%;top:${rnd(70, 95)}%;width:${s}px;height:${s}px;border-radius:50%;background:radial-gradient(#fff2c0,#ff9a2a 60%,transparent 72%);box-shadow:0 0 18px 6px rgba(255,150,40,.45);animation:efFlick ${rnd(1.2, 2.4).toFixed(2)}s infinite"></div>`; }) },
    ww_lover: { bg: 'linear-gradient(#2a1030 0%,#6a2a5a 45%,#f0a0c0 100%)', color: '#fff', tag: 'LOVERS WIN',
      lines: ['疑いと裏切りの中でも、', '二人は、最後まで信じ合った。', '勝ったのは――愛だった。'], hl: 2, hlc: '#ffd0e4',
      deco: () => many(26, () => `<div class="p" style="left:${rnd(0, 100)}%;top:-6%;font-size:${rnd(12, 22).toFixed(0)}px;animation:efFall ${rnd(6, 11).toFixed(1)}s linear ${-rnd(0, 8).toFixed(1)}s infinite">🌸</div>`)
        + '<div class="p" style="left:50%;bottom:5%;margin-left:-40px;font-size:60px;filter:drop-shadow(0 0 20px rgba(255,120,180,.8))">💑</div>' },
    ww_joker: { bg: 'radial-gradient(ellipse at 50% 30%,#3a1a5a 0%,#150a26 55%,#06030c 100%)', color: '#e9dcff', tag: 'JOKER WINS',
      lines: ['人狼に襲われた――はずだった。', 'それこそが、ジョーカーの狙い。', '最後に笑ったのは、道化師だった。'], hl: 2, hlc: '#c89bff',
      deco: () => '<div class="p" style="left:20%;right:20%;top:-10%;height:120%;background:radial-gradient(ellipse at 50% 0%,rgba(220,190,255,.22),transparent 60%);animation:efSpot 6s ease-in-out infinite"></div>'
        + many(18, () => `<div class="p" style="left:${rnd(0, 100)}%;top:-8%;font-size:${rnd(18, 30).toFixed(0)}px;animation:efFall ${rnd(5, 9).toFixed(1)}s linear ${-rnd(0, 7).toFixed(1)}s infinite">${['🃏', '♠️', '♥️', '♦️', '♣️'][Math.floor(Math.random() * 5)]}</div>`) },
    ww_angel: { bg: 'linear-gradient(#5a7fb8 0%,#9cc4ea 50%,#e6f4ff 100%)', color: '#fff', tag: 'TERU TERU BOZU WINS',
      lines: ['最初の処刑台に、迷わず立った。', 'それが、てるてる坊主の願い。', '雨は上がり、空はひとりで笑っている。'], hl: 2, hlc: '#fff8c8',
      deco: () => '<div class="p" style="inset:0;background:linear-gradient(#2a3448,#4a5a74);animation:efRainStop 3s ease 2.5s forwards"></div>'
        + many(60, () => `<div class="p" style="left:${rnd(0, 100)}%;top:-12%;width:1.5px;height:${rnd(14, 26).toFixed(0)}px;background:rgba(200,220,255,.55);animation:efRain ${rnd(.5, .9).toFixed(2)}s linear ${-rnd(0, 1).toFixed(2)}s infinite,efRainStop 1.5s ease 3s forwards"></div>`)
        + TERU
        + '<div class="p" style="left:-10%;right:-10%;bottom:-30%;height:60%;border-radius:50%;border-top:14px solid rgba(255,120,120,.35);box-shadow:inset 0 14px 0 rgba(255,210,120,.3),inset 0 28px 0 rgba(140,220,140,.25),inset 0 42px 0 rgba(120,170,255,.25);opacity:0;animation:efClear 2s ease 4s forwards"></div>' },
    ww_saint: { bg: 'radial-gradient(ellipse at 50% 30%,#3a3420 0%,#14100a 55%,#050403 100%)', color: '#f2e6c8', tag: 'THE SAINT HAS FALLEN',
      lines: ['村人は、聖女を手にかけてしまった。', '祈りは途絶え、加護は消えた。', '闇に包まれた村を、人狼が嗤う。'], hl: 2, hlc: '#ff6b6b',
      deco: () => '<div class="p" style="left:50%;top:6%;margin-left:-60px;width:120px;height:150px;border-radius:60px 60px 0 0;background:linear-gradient(135deg,#e8c060 0 25%,#6aa0e8 25% 50%,#e07070 50% 75%,#80d090 75%);opacity:.55;box-shadow:0 0 60px rgba(255,220,140,.35)"></div>'
        + '<div class="p" style="inset:0;background:#000;opacity:0;animation:efDim 5s ease 1s forwards"></div>'
        + many(16, () => `<div class="p" style="left:${rnd(35, 65)}%;top:${rnd(5, 30)}%;width:4px;height:4px;border-radius:50%;background:#ffe9a8;box-shadow:0 0 8px 3px rgba(255,220,140,.6);animation:efFall ${rnd(5, 9).toFixed(1)}s linear ${-rnd(0, 6).toFixed(1)}s infinite"></div>`)
        + eyes(30, 82) + eyes(62, 80) },
    /* ── LIFE WOLF ── */
    lw_village_elim: { bg: 'linear-gradient(#1c2a5a 0%,#4a76c0 35%,#ffcf8a 75%,#fff0c8 100%)', color: '#fff', tag: 'VILLAGE WINS',
      lines: ['人狼は、すべて捕まった。', '町に、いつもの朝が戻ってきた。', '人生は、まだまだ続いていく。'], hl: 2, hlc: '#fff3c4',
      deco: () => sunrise(62, 200)
        + '<svg class="ef-sil" viewBox="0 0 1000 300" preserveAspectRatio="none"><path d="M-50 300 C 300 200, 600 180, 1050 120 L1050 300Z" fill="#3d7a3a"/><path d="M-50 300 C 300 220, 600 200, 1050 150" stroke="#f3d79a" stroke-width="40" fill="none"/></svg>'
        + '<div class="p" style="right:8%;bottom:20%;width:54px;height:54px;border-radius:12px;background:#fff7e6;border:3px solid #e8a33c;box-shadow:0 6px 0 #b9771f;display:flex;align-items:center;justify-content:center;font-size:28px">🏆</div>' },
    lw_village_survive: { bg: 'linear-gradient(#3a1a5a 0%,#c0507a 40%,#ffc66a 100%)', color: '#fff', tag: 'VILLAGE WINS',
      lines: ['働いて、稼いで、守り抜いた。', '奪われても、何度でも立ち上がった。', '村人たちの資産は、人狼に勝った。'], hl: 2, hlc: '#ffe08a',
      deco: () => many(40, () => `<div class="p" style="left:${rnd(0, 100)}%;top:-6%;width:${rnd(6, 11).toFixed(0)}px;height:${rnd(10, 16).toFixed(0)}px;background:hsl(${rnd(0, 360).toFixed(0)},85%,65%);animation:efFall ${rnd(4, 8).toFixed(1)}s linear ${-rnd(0, 6).toFixed(1)}s infinite"></div>`)
        + many(10, () => `<div class="p" style="left:${rnd(2, 96)}%;top:-6%;font-size:24px;animation:efFall ${rnd(5, 9).toFixed(1)}s linear ${-rnd(0, 6).toFixed(1)}s infinite">${Math.random() < 0.5 ? '💰' : '🪙'}</div>`) },
    lw_wolf_elim: { bg: 'linear-gradient(#050210 0%,#1c0614 50%,#3a0a14 100%)', color: '#ffd6d6', tag: 'WEREWOLVES WIN',
      lines: ['町から、人の声が消えた。', '双六のマスに、もう誰も止まらない。', '最後に残ったのは――人狼だけ。'], hl: 2, hlc: '#ff5b6b',
      deco: () => redMoon(14, 7, 120)
        + [.1, .22, .34, .46, .58, .7, .82].map((x, i) => `<div class="p" style="left:${x * 100}%;bottom:${4 + i * 2}%;width:46px;height:46px;border-radius:10px;background:#1a0a10;border:2px solid #4a1420;display:flex;align-items:center;justify-content:center;font-size:22px;opacity:.75">${i === 6 ? '🐺' : '🕳️'}</div>`).join('') },
    /* 🦇 人狼ONLINE：吸血鬼陣営の勝利 */
    ww_vampire: { bg: 'radial-gradient(ellipse at 72% 18%,#5a0a1e 0%,#24040e 40%,#0a0208 75%,#030103 100%)', color: '#ffd6e0', tag: 'VAMPIRES WIN',
      lines: ['ひとり、またひとりと、牙に落ちた。', '気づいたときには、もう誰も人間ではなかった。', '紅い月の下、夜の宴が始まる。'], hl: 2, hlc: '#ff4a6a',
      deco: () => redMoon(12, 6, 150)
        + '<svg class="ef-sil" viewBox="0 0 1000 300" preserveAspectRatio="none"><path fill="#060104" d="M0 300V230h60v-40h20v-50l25-35 25 35v50h20v40h70v-70h18v-60l30-45 30 45v60h18v70h120v-30h40v-90l18-30 18 30v90h40v30h150v-60h20v-50l28-40 28 40v50h20v60h80V300z"/></svg>'
        + many(9, i => `<div class="p" style="left:${rnd(3, 97)}%;top:0;width:${rnd(3, 6).toFixed(0)}px;--h:${rnd(30, 110).toFixed(0)}px;height:0;border-radius:0 0 4px 4px;background:linear-gradient(#8a0016,#e01030);box-shadow:0 0 8px rgba(220,20,50,.6);animation:efDrip ${rnd(2.5, 5).toFixed(1)}s ease-in ${rnd(0, 2).toFixed(1)}s forwards"></div>`)
        + many(16, () => `<div class="p" style="left:${rnd(100, 125)}%;top:${rnd(18, 70)}%;font-size:${rnd(16, 34).toFixed(0)}px;filter:drop-shadow(0 0 6px #000);animation:efBat ${rnd(5, 9).toFixed(1)}s linear ${-rnd(0, 8).toFixed(1)}s infinite"><span style="display:inline-block;animation:efFlap .35s ease-in-out infinite">🦇</span></div>`)
        + eyes(24, 84) + eyes(70, 86) },
    /* 💰 LIFE WOLF：成金キツネの勝利（脱落あり） */
    lw_fox_elim: { bg: 'linear-gradient(#0a0612 0%,#2a1a08 45%,#7a5410 80%,#d8a43a 100%)', color: '#fff2cc', tag: 'RICH FOX WINS',
      lines: ['人狼も、村人も、生き残りをかけて争った。', 'その陰で、ずっと金を数えていた者がいた。', '最後に笑ったのは――成金キツネ。'], hl: 2, hlc: '#ffd24a',
      deco: () => yellowMoon(14, 7, 110, .8)
        + '<svg class="ef-sil" viewBox="0 0 1000 300" preserveAspectRatio="none"><path d="M-50 300 C 300 220, 600 200, 1050 150 L1050 300Z" fill="#1a1006"/></svg>'
        + [.1, .22, .34, .46, .58, .7].map((x, i) => `<div class="p" style="left:${x * 100}%;bottom:${4 + i * 2}%;width:42px;height:42px;border-radius:10px;background:#1a1208;border:2px solid #4a3410;display:flex;align-items:center;justify-content:center;font-size:20px;opacity:.6">🕳️</div>`).join('')
        + '<div class="p" style="right:12%;bottom:15%;font-size:88px;filter:drop-shadow(0 0 26px rgba(255,200,60,.8));animation:efFoxBob 2.4s ease-in-out infinite">🦊</div>'
        + many(16, () => `<div class="p" style="left:${rnd(70, 92)}%;bottom:${rnd(8, 22)}%;font-size:${rnd(16, 24).toFixed(0)}px;animation:efUp ${rnd(3, 6).toFixed(1)}s linear ${-rnd(0, 5).toFixed(1)}s infinite">🪙</div>`) },
    /* 💰 LIFE WOLF：成金キツネの勝利（脱落なし） */
    lw_fox_survive: { bg: 'radial-gradient(ellipse at 50% 85%,#ffe08a 0%,#c8901a 30%,#5a3a06 65%,#1a1004 100%)', color: '#fff6dc', tag: 'RICH FOX WINS',
      lines: ['誰が人狼か、誰が村人か。', 'そんなことは、どうでもよかった。', 'この町でいちばん稼いだのは――成金キツネ。'], hl: 2, hlc: '#fff0a0',
      deco: () => '<svg class="ef-sil" viewBox="0 0 1000 300" preserveAspectRatio="none"><path fill="#2a1a04" d="M0 300V180h70v-60h50v60h40V90h70v90h30v-50h60v50h40V60h80v120h30v-70h60v70h40V100h70v80h40v-40h60v40h60v-90h70v90h80V300z"/></svg>'
        + many(12, () => `<div class="p" style="left:${rnd(4, 96)}%;top:${rnd(55, 75)}%;width:6px;height:6px;border-radius:50%;background:#fff6c0;box-shadow:0 0 10px 4px rgba(255,230,140,.7);animation:efShine ${rnd(1, 2.2).toFixed(1)}s ease-in-out infinite"></div>`)
        + many(26, () => `<div class="p" style="left:${rnd(0, 100)}%;top:-8%;font-size:${rnd(18, 30).toFixed(0)}px;animation:efFall ${rnd(4, 8).toFixed(1)}s linear ${-rnd(0, 7).toFixed(1)}s infinite">${['💴', '🪙', '💰', '💎'][Math.floor(Math.random() * 4)]}</div>`)
        + '<div class="p" style="left:50%;bottom:3%;margin-left:-55px;font-size:100px;filter:drop-shadow(0 0 30px rgba(255,220,100,.9));animation:efFoxBob 2.4s ease-in-out infinite">🦊</div>' },
    lw_wolf_survive: { bg: 'radial-gradient(ellipse at 50% 70%,#3a1420 0%,#14060e 55%,#050206 100%)', color: '#ffe0c0', tag: 'WEREWOLVES WIN',
      lines: ['少しずつ、確実に、奪い続けた。', '誰にも、気づかれないように。', '町の富は――人狼の手に落ちた。'], hl: 2, hlc: '#ffb347',
      deco: () => '<div class="p" style="left:50%;bottom:2%;margin-left:-55px;font-size:96px;filter:drop-shadow(0 0 30px rgba(255,170,60,.55))">🐺</div>'
        + many(14, () => `<div class="p" style="left:${rnd(30, 70)}%;bottom:${rnd(5, 20)}%;font-size:${rnd(16, 26).toFixed(0)}px;animation:efUp ${rnd(3, 6).toFixed(1)}s linear ${-rnd(0, 5).toFixed(1)}s infinite">🪙</div>`) },
  };

  /* 🔊 エンディングの効果音：[鳴らす時間(ミリ秒), 効果音の名前]。文章は 0.9秒・2.6秒・4.3秒（光る行）に出て、数字は 6.0秒
   *  名前は lwAudio.js の効果音（end〜 はエンディング用）。'howl' は遠くの遠吠え */
  const SCENE_SFX = {
    ww_village        : [[400, 'endBirds'], [2700, 'endBirds'], [4300, 'endDawn']],
    ww_wolf           : [[300, 'endWind'], [2600, 'endDrone'], [4300, 'howl']],
    ww_fox            : [[500, 'endSuzu'], [2600, 'endSuzu'], [4300, 'endKoto']],
    ww_lover          : [[500, 'endHarp'], [2600, 'endHarp'], [4300, 'endBells']],
    ww_joker          : [[500, 'endCircus'], [2600, 'endCircus'], [4300, 'cackle']],
    ww_angel          : [[200, 'rain'], [1500, 'rain'], [4300, 'sunny'], [4600, 'endSparkle']],
    ww_saint          : [[400, 'endChoir'], [2600, 'endToll'], [4300, 'endToll'], [4600, 'endDrone']],
    ww_vampire        : [[500, 'endWings'], [1900, 'endWings'], [2600, 'endToll'], [3400, 'endWings'], [4300, 'cackle']],
    lw_village_elim   : [[400, 'endBirds'], [2700, 'endBirds'], [4300, 'endDawn']],
    lw_village_survive: [[500, 'endCoins'], [2600, 'endCoins'], [4300, 'endFanfare']],
    lw_wolf_elim      : [[300, 'endWind'], [2600, 'endDrone'], [4300, 'howl']],
    lw_wolf_survive   : [[700, 'endCoins'], [2600, 'endDrone'], [4300, 'endCoins'], [4400, 'howl']],
    lw_fox_elim       : [[700, 'endCoins'], [2600, 'endCoins'], [4300, 'endRegister']],
    lw_fox_survive    : [[400, 'endCoins'], [1800, 'endCoins'], [4300, 'endRegister'], [4700, 'endSparkle']],
  };
  function sceneSfx(name) {
    const A = window.LwAudio; if (!A) return;
    try { if (name === 'howl') { if (A.distantHowl) A.distantHowl(); } else if (A.sfx) A.sfx(name); } catch (e) { /* 音が鳴らなくても止めない */ }
  }

  const LINE_START = 900, LINE_GAP = 1700, HOLD_AFTER_STATS = 2600;
  let cur = null;   // { el, done(result), timers }

  function ensureCss() {
    if (document.getElementById('end-fx-css')) return;
    const s = document.createElement('style'); s.id = 'end-fx-css'; s.textContent = CSS; document.head.appendChild(s);
  }
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function finish(result) {
    if (!cur) return;
    const c = cur; cur = null;
    if (result === false) { try { if (window.LwAudio && LwAudio.duck) LwAudio.duck(1); } catch (e) { /* 無視 */ } }   // 途中で止まった時は、曲の音量をすぐ戻す
    c.timers.forEach(clearTimeout);
    if (c.onEnd) try { c.onEnd(); } catch (e) { /* 無視 */ }
    // 🏆 エンディングを最後まで見た（スキップ・中断では数えない）→ 実績
    if (c.watched && c.scene && !c.noAch && window.MyPage && MyPage.endingWatched) try { MyPage.endingWatched(c.scene); } catch (e) { /* 無視 */ }
    if (c.watched && c.onWatched) try { c.onWatched(); } catch (e) { /* 無視 */ }
    c.el.style.transition = 'opacity .6s ease';   // 終わる時は、いつもの速さで消す
    c.el.classList.add('out');
    setTimeout(() => c.el.remove(), 650);
    c.done(result);
  }

  // 🌑 エンディングの前に、画面を少しずつ真っ暗にする（1.5秒）→ 0.3秒の間 → 真っ暗な中からエンディングが浮かび上がる
  const PRE_DIM = 1500, PRE_GAP = 300, PRE = PRE_DIM + PRE_GAP;
  function play(opt) {
    const sc = SCENES[opt && opt.scene];
    if (!sc) return Promise.resolve(true);
    ensureCss();
    if (cur) finish(false);
    return new Promise(resolve => {
      const el = document.createElement('div');
      el.id = 'end-fx';
      el.style.background = '#000';
      el.style.transition = `opacity ${PRE_DIM / 1000}s ease`;
      const stats = (opt.stats || []).filter(Boolean);
      // 暗くなっている間は、黒い幕とスキップボタンだけ
      el.innerHTML = `<div class="ef-main" style="position:absolute;inset:0;opacity:0;transition:opacity 1s ease"></div><button class="ef-skip">スキップ ▶</button>`;
      document.body.appendChild(el);
      const timers = [];
      cur = { el, done: resolve, timers, scene: opt.scene, noAch: !!opt.noAch };   // noAch：観賞モード（実績は解除しない）
      el.querySelector('.ef-skip').addEventListener('click', e => { e.stopPropagation(); finish(true); });
      const at = (ms, fn) => timers.push(setTimeout(fn, ms));
      requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('on')));
      // 🔉 エンディングの効果音が聞こえやすいように、暗くなり始めると同時に曲を少し小さくする（結果画面で元に戻す）
      try { if (window.LwAudio && LwAudio.duck) LwAudio.duck(0.35); } catch (e) { /* 無視 */ }
      // 真っ暗になってから、エンディングの中身を入れて浮かび上がらせる（背景の動きも、ここから始まる）
      at(PRE, () => {
        const main = el.querySelector('.ef-main');
        main.innerHTML = `<div class="ef-bg" style="background:${sc.bg}"></div><div class="ef-deco">${sc.deco()}</div>
          <div class="ef-tag" style="color:${sc.color}">${esc(sc.tag)}</div>
          <div class="ef-lines">${sc.lines.map((t, i) => `<p style="color:${i === sc.hl ? sc.hlc : sc.color};${i === sc.hl ? `font-weight:800;text-shadow:0 0 18px ${sc.hlc}` : 'text-shadow:0 2px 10px rgba(0,0,0,.5)'}">${esc(t)}</p>`).join('')}</div>
          <div class="ef-stats">${stats.map(s => s.vs ? '<div class="ef-stat vs"><b>vs</b></div>' : `<div class="ef-stat"><small>${esc(s.label)}</small><b>${esc(s.value)}</b></div>`).join('')}</div>`;
        requestAnimationFrame(() => requestAnimationFrame(() => { main.style.opacity = '1'; }));
        const lines = main.querySelectorAll('.ef-lines p');
        at(400, () => main.querySelector('.ef-tag').classList.add('on'));
        (SCENE_SFX[opt.scene] || []).forEach(([ms, name]) => at(ms, () => sceneSfx(name)));   // 🔊 場面ごとの効果音
        lines.forEach((p, i) => at(LINE_START + i * LINE_GAP, () => p.classList.add('on')));
        const statsAt = LINE_START + sc.lines.length * LINE_GAP;
        if (stats.length) at(statsAt, () => main.querySelector('.ef-stats').classList.add('on'));
        at(statsAt + HOLD_AFTER_STATS, () => { if (cur) cur.watched = true; finish(true); });   // 暗くなる時間を入れて、全体で約11秒（最後まで見た）
      });
    });
  }

  /* ════════ オープニング（物語の文章が下から上へ流れる） ════════ */
  const OP_LW_COMMON = ['サイコロを振って進む、', '人生という名の双六。', '', '働いて稼ぎ、ときには大損し、', '思わぬ縁に恵まれる。', '誰もが自分の人生を、懸命に生きていた。', '',
    '――だが、この村には', '*「人狼」が紛れ込んでいる。', '', '人の顔をして、', 'あなたのすぐ隣で笑いながら。'];
  const OP_LW_DECO = () => `<div class="p ef-moon" style="right:13%;top:7%;width:110px;height:110px;border-radius:50%;background:url(image/moon_red.webp) center/cover;opacity:.85;box-shadow:0 0 90px 24px rgba(230,30,40,.4),0 0 200px 60px rgba(200,0,20,.18);animation:efPulse 4s ease-in-out infinite"></div>`
    + '<svg class="ef-sil" viewBox="0 0 1000 400" preserveAspectRatio="none"><path d="M-50 400 C 250 300, 350 260, 500 230 S 850 170, 1050 140 L1050 400Z" fill="#0c140e"/><path d="M-50 400 C 250 320, 380 290, 520 260 S 860 200, 1050 175" stroke="#3a3428" stroke-width="44" fill="none" opacity=".9"/></svg>'
    + [['💼', .05, .93], ['🎉', .17, .9], ['🎲', .29, .87], ['🤝', .41, .845], ['💸', .53, .82], ['🏠', .65, .8], ['💼', .77, .78], ['🐺', .89, .76]].map(([ic, x, y], i) =>
      `<div class="op-sq" style="left:calc(${x * 100}% - 23px);top:calc(${y * 100}% - 23px);${ic === '🐺' ? 'background:#2a0a12;border-color:#ff3b4c;box-shadow:0 6px 0 #4a0a14,0 0 30px rgba(255,40,60,.75)' : `background:#2a2630;border-color:#4a4250;box-shadow:0 6px 0 #18141c;filter:grayscale(.85) brightness(.55);animation:efDimFlick ${(2 + i * .37).toFixed(2)}s infinite`}">${ic}</div>`).join('')
    + '<div class="p" style="left:-10%;right:-10%;bottom:4%;height:34%;background:radial-gradient(ellipse at 30% 60%,rgba(150,140,170,.16),transparent 60%),radial-gradient(ellipse at 75% 50%,rgba(150,140,170,.12),transparent 60%);animation:efFog 9s linear infinite alternate"></div>'
    + [[9, 71], [83, 69], [55, 73]].map(([x, y], i) => `<div class="p" style="left:${x}%;top:${y}%;display:flex;gap:12px;animation:efBlink ${3 + i}s infinite ${i * .7}s">${'<b style="width:12px;height:5px;border-radius:50%;background:#ff3b3b;box-shadow:0 0 10px 3px rgba(255,40,40,.7)"></b>'.repeat(2)}</div>`).join('')
    + '<div class="p" style="inset:0;background:radial-gradient(ellipse at center,transparent 45%,rgba(0,0,0,.7) 100%)"></div>';
  const OP_LW_TITLE = '<img src="image/moon_wolf.png" alt="" style="width:110px;height:110px;object-fit:contain;filter:drop-shadow(0 0 24px rgba(255,40,60,.5))">'
    + '<div style="font-size:clamp(40px,7vw,64px);font-weight:900;color:#e8e0ee;margin:6px 0;text-shadow:0 0 30px rgba(160,120,200,.4)">LIFE <span style="color:#ff3b4c;text-shadow:0 0 40px rgba(255,40,60,.8)">WOLF</span></div>'
    + '<div style="margin-top:8px;padding:8px 22px;border-radius:24px;background:#3a0a14;border:1px solid #ff3b4c;color:#ffb0b8;font-weight:800;letter-spacing:.2em;box-shadow:0 0 24px rgba(255,40,60,.45)">GAME START</div>';
  /* 文章の先頭に * を付けた行は、色付きで光らせる */
  const OPENINGS = {
    ww: { sound: 'ww', howlAt: [9500, 23500], bg: 'radial-gradient(ellipse at 72% 18%,#1b2550 0%,#0a0f26 45%,#04060f 85%)', color: '#fff', em: '#ff6b6b', em2: '#ffe08a',
      deco: () => '<div class="op-stars"></div>'
        + '<div class="p ef-moon" style="right:12%;top:8%;width:130px;height:130px;border-radius:50%;background:url(image/moon_yellow.webp) center/cover;box-shadow:0 0 90px 24px rgba(255,230,160,.3)"></div>'
        + '<svg class="ef-sil" style="height:26%" viewBox="0 0 1000 300" preserveAspectRatio="none"><path fill="#03040c" d="M0 300V200l40-30 40 30v-40h30l50-60 50 60v20h40l35-35 35 35v60h30v-90l60-50 60 50v30h40l30-25 30 25v70h40v-120l70-60 70 60v50h50l40-40 40 40v30h40l45-45 45 45V300z"/><g fill="#ffcf6b" opacity=".75"><rect x="150" y="170" width="10" height="12"/><rect x="415" y="185" width="10" height="12"/><rect x="740" y="180" width="10" height="12"/></g></svg>',
      lines: ['山あいの小さな村。', '人々は畑を耕し、', '肩を寄せ合って暮らしていた。', '', 'ある満月の夜、村人が一人、姿を消した。', '残されていたのは、大きな獣の足跡だけ。', '',
        '*「この村の中に、人狼がいる」', '', '昼は話し合い、', '怪しい者を一人選んで処刑する。', '夜になれば、人狼が牙をむく。', '', '占い師は真実を見抜き、', '狩人は仲間を守る。', '', '疑え。信じろ。', '**そして――生き残れ。'],
      title: '<div style="font-size:15px;letter-spacing:.6em;color:#8c96c8">THE NIGHT BEGINS</div><div style="font-size:clamp(40px,7vw,62px);font-weight:900;color:#dfe5ff;letter-spacing:.15em;margin:12px 0;text-shadow:0 0 30px rgba(120,140,255,.5)">🌙 第1夜</div><div style="font-size:14px;color:#aab3e0;letter-spacing:.2em">あなたの役職を確認してください</div>' },
    lw_elim: { sound: 'lw', howlAt: [9000, 23500], bg: 'linear-gradient(#020106 0%,#0c0614 35%,#1c0a1c 65%,#2a0c14 100%)', color: '#d8d0e0', em: '#ff4b5c', em2: '#ff8a8a', crawlBottom: '30%', deco: OP_LW_DECO, title: OP_LW_TITLE,
      lines: [...OP_LW_COMMON, '夜になれば、一人、また一人と襲っていく。', '', '会議で話し合い、', '投票で怪しい者を処刑せよ。', '倒れた者は、二度と双六に戻れない。', '', '**最後に生き残るのは、村人か、人狼か。'] },
    lw_survive: { sound: 'lw', howlAt: [9000, 23500], bg: 'linear-gradient(#020106 0%,#0c0614 35%,#1c0a1c 65%,#2a0c14 100%)', color: '#d8d0e0', em: '#ff4b5c', em2: '#ff8a8a', crawlBottom: '30%', deco: OP_LW_DECO, title: OP_LW_TITLE,
      lines: [...OP_LW_COMMON, '夜になれば、こっそり資産を奪っていく。', '', '会議で話し合い、', '投票で怪しい者に罰則を。', '罪を重ねるほど、罰は重くなる。', '', '誰も脱落しない――', '勝負を決めるのは、資産だけ。', '', '**最後に笑うのは、村人か、人狼か。'] },
  };
  const OP_CRAWL_MS = 24000, OP_TITLE_AT = 23500, OP_END_AT = 26000;   // 文章は24秒かけてゆっくり流れる

  function opening(opt) {
    const sc = OPENINGS[opt && opt.scene];
    if (!sc) return Promise.resolve(true);
    ensureCss();
    if (cur) finish(false);
    return new Promise(resolve => {
      const el = document.createElement('div');
      el.id = 'end-fx';
      const line = t => {
        if (!t) return '<p class="gap"></p>';
        const em2 = t.startsWith('**'), em = !em2 && t.startsWith('*');
        const txt = t.replace(/^\*+/, '');
        const c = em2 ? sc.em2 : em ? sc.em : sc.color;
        return `<p style="color:${c};${em || em2 ? `font-weight:800;text-shadow:0 0 16px ${c}` : ''}">${esc(txt)}</p>`;
      };
      el.innerHTML = `<div class="ef-bg" style="background:${sc.bg}"></div><div class="ef-deco">${sc.deco()}</div>
        <div class="op-crawl"${sc.crawlBottom ? ` style="bottom:${sc.crawlBottom}"` : ''}><div class="op-in" style="animation-duration:${OP_CRAWL_MS}ms">${sc.lines.map(line).join('')}</div></div>
        <div class="op-title">${sc.title}</div>
        <div class="op-black"></div><div class="op-wait">他のプレイヤーを待っています…</div>
        <button class="ef-skip">スキップ ▶</button>`;
      document.body.appendChild(el);
      const timers = [];
      const c = cur = { el, done: resolve, timers };
      /* 終わり方：画面が少しずつ暗くなる → 真っ暗のまま待つ（ここで「見終わった」と知らせる）
       * → 役職確認の画面が出る時に EndingFx.stop() で明るく戻る。スキップした時は少し速く暗くなる */
      const toBlack = fast => {
        if (c.dark || cur !== c) return;
        c.dark = true;
        el.classList.add('dark');
        const bk = el.querySelector('.op-black'); if (fast) bk.classList.add('fast');
        requestAnimationFrame(() => bk.classList.add('on'));
        if (c.onEnd) { try { c.onEnd(); } catch (e) { /* 無視 */ } c.onEnd = null; }   // 環境音も一緒に小さくして止める
        timers.push(setTimeout(() => {
          const d = c.done; c.done = () => {}; d(true);                                   // 見終わった（サーバーへ知らせる）
          timers.push(setTimeout(() => { const w = el.querySelector('.op-wait'); if (w) w.classList.add('on'); }, 1500));
          timers.push(setTimeout(() => { if (cur === c) finish(false); }, 12000));         // 念のため：ずっと暗いままにはしない
        }, fast ? 900 : 1800));
      };
      el.querySelector('.ef-skip').addEventListener('click', e => { e.stopPropagation(); toBlack(true); });
      requestAnimationFrame(() => el.classList.add('on'));
      // 🌙 夜の不気味な環境音（効果音の音量に合わせる）。「人狼」の行とタイトルで、遠くに遠吠えが聞こえる
      const A = window.LwAudio;
      if (A && A.ambience && sc.sound) {
        try { A.ambience(sc.sound); } catch (e) { /* 無視 */ }
        cur.onEnd = () => { try { A.ambience(null); } catch (e) { /* 無視 */ } };
        (sc.howlAt || []).forEach(ms => timers.push(setTimeout(() => { try { A.distantHowl(); } catch (e) { /* 無視 */ } }, ms)));
      }
      timers.push(setTimeout(() => el.querySelector('.op-title').classList.add('on'), OP_TITLE_AT));
      timers.push(setTimeout(() => toBlack(false), OP_END_AT));
    });
  }

  // ゲームの画面が閉じられる・読み込み直される時は、環境音を止める（TOPページの中で開いている時は、音はTOPページ側で鳴っているため）
  window.addEventListener('pagehide', () => { try { if (window.LwAudio && LwAudio.ambience) LwAudio.ambience(null); } catch (e) { /* 無視 */ } });

  /** 👑 絵も時間も自分で持っているエンディング（制作者）：暗くなってから run(入れ物, 終わったと知らせる関数) を呼ぶ。run は片付ける関数を返す。スキップ・中断は、ほかのエンディングと同じ */
  function custom({ scene, noAch, run, load, onWatched }) {
    ensureCss(); if (cur) finish(false);
    return new Promise(resolve => {
      const el = document.createElement('div'); el.id = 'end-fx'; el.style.background = '#000'; el.style.transition = `opacity ${PRE_DIM / 1000}s ease`;
      el.innerHTML = '<div class="ef-main" style="position:absolute;inset:0"></div><button class="ef-skip">スキップ ▶</button>'; document.body.appendChild(el);
      const me = cur = { el, done: resolve, timers: [], scene, noAch: !!noAch, onWatched };
      el.querySelector('.ef-skip').addEventListener('click', e => { e.stopPropagation(); finish(true); });
      requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('on')));
      try { if (window.LwAudio && LwAudio.duck) LwAudio.duck(0.05); } catch (e) { /* 無視 */ }
      Promise.all([new Promise(r => me.timers.push(setTimeout(r, PRE))), load]).then(() => { if (cur === me) me.onEnd = run(el.querySelector('.ef-main'), () => { if (cur === me) { me.watched = true; finish(true); } }); })
        .catch(() => { if (cur === me) finish(true); });   // 読み込めなくても、ゲームは止めない
    });
  }

  window.EndingFx = { play, custom, opening, stop: () => finish(false), isPlaying: () => !!cur, scenes: Object.keys(SCENES) };
})();
