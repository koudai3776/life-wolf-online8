/* =====================================================================
 * 役職ごとの演出（人狼ONLINE・LIFE WOLF 共通）
 *   占い・霊媒の結果、護衛成功などを、その役職の本人の画面にだけ演出付きで見せる。
 *   （他のプレイヤーには何も表示も音も出さないので、役職はばれない）
 *   ・処刑/夜明けの演出やフェーズ切替のカウントダウン中は待ってから順番に再生する
 *   ・クリックで早送りできる
 *   使い方：RoleFx.seer({ name, isWolf }) / RoleFx.medium({ name, isWolf }) /  RoleFx.guard({ name })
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
/* 人狼側：暗殺に成功（爪が振り抜かれ、裂け目から金貨がこぼれる） */
#rfx .as-gash{position:absolute;left:50%;top:50%;width:10px;height:180px;margin:-90px 0 0 -5px;border-radius:50%;
  background:linear-gradient(180deg,transparent,#5a0010 20%,#ff2040 50%,#5a0010 80%,transparent);box-shadow:0 0 22px 6px rgba(255,30,60,.7);opacity:0}
#rfx .as-amt{margin-top:6px;font-size:34px;font-weight:900;color:#ffd36a;text-align:center;text-shadow:0 0 18px rgba(255,180,40,.8),0 2px 0 #6a2a00;animation:fxPop .45s 1.35s cubic-bezier(.2,1.6,.4,1) both}
/* ── 共通テンプレート（その他の役職・死に方の演出） ── */
#rfx .fx-icon{font-size:96px;line-height:1.1;position:relative;filter:drop-shadow(0 0 26px var(--glow,rgba(255,255,255,.6)));animation:fxPop .7s cubic-bezier(.2,1.5,.4,1) both}
@keyframes fxPop{from{transform:scale(2.2);opacity:0}to{transform:scale(1);opacity:1}}
#rfx .fx-title{margin-top:16px;font-size:24px;font-weight:900;text-align:center;color:var(--tc,#fff);text-shadow:0 0 18px var(--glow,rgba(255,255,255,.6));animation:rfxUp .5s .5s ease-out both}
#rfx .fx-sub{margin-top:6px;font-size:13px;text-align:center;color:var(--sc,#aab);animation:rfxUp .5s .7s ease-out both;max-width:86vw}
#rfx .fx-big{font-size:34px;font-weight:900;margin-top:10px;color:var(--tc,#fff);text-shadow:0 0 18px var(--glow);animation:rfxUp .5s .6s ease-out both}
#rfx .pt{position:absolute;left:50%;top:50%;pointer-events:none}
#rfx.t-purple{--glow:rgba(190,110,255,.85);--tc:#f0dcff;--sc:#b9a0d8;background:radial-gradient(ellipse at center,rgba(40,10,60,.93),rgba(8,2,14,.98) 70%)}
#rfx.t-red{--glow:rgba(255,50,70,.85);--tc:#ffd6da;--sc:#d08a94;background:radial-gradient(ellipse at center,rgba(60,6,14,.93),rgba(10,1,4,.98) 70%)}
#rfx.t-gold{--glow:rgba(255,210,110,.85);--tc:#fff2d0;--sc:#d8c08a;background:radial-gradient(ellipse at center,rgba(50,38,10,.93),rgba(10,8,2,.98) 70%)}
#rfx.t-blue{--glow:rgba(110,200,255,.85);--tc:#e0f4ff;--sc:#8cc0dc;background:radial-gradient(ellipse at center,rgba(8,26,50,.93),rgba(2,6,14,.98) 70%)}
#rfx.t-green{--glow:rgba(110,255,160,.85);--tc:#dcffe8;--sc:#8cd8a8;background:radial-gradient(ellipse at center,rgba(8,40,22,.93),rgba(2,10,6,.98) 70%)}
#rfx.t-orange{--glow:rgba(255,160,60,.85);--tc:#fff0dc;--sc:#d8b08a;background:radial-gradient(ellipse at center,rgba(50,24,6,.93),rgba(10,5,1,.98) 70%)}
#rfx.t-gray{--glow:rgba(200,200,220,.5);--tc:#e8e8f0;--sc:#9a9aae;background:radial-gradient(ellipse at center,rgba(24,24,30,.95),rgba(4,4,6,.99) 70%)}
/* 脱落なし：罰則 */
#rfx .jail-bars{position:absolute;inset:0;pointer-events:none;background:repeating-linear-gradient(90deg,transparent 0 9%,rgba(40,44,60,.95) 9% 11.5%,rgba(150,160,190,.55) 11.5% 12%,transparent 12% 18%);
  box-shadow:inset 0 0 120px rgba(0,0,0,.8);transform:translateY(-105%)}
#rfx .jail-bars::before,#rfx .jail-bars::after{content:'';position:absolute;left:0;right:0;height:16px;background:linear-gradient(180deg,#3a3f55,#1c1f2c);box-shadow:0 2px 6px rgba(0,0,0,.7)}
#rfx .jail-bars::before{top:16%}#rfx .jail-bars::after{bottom:16%}
#rfx .pn-items{display:flex;flex-wrap:wrap;gap:10px;justify-content:center;margin:14px auto 4px;max-width:min(560px,90vw)}
#rfx .pn-items span{display:inline-flex;align-items:center;gap:6px;padding:8px 12px;border-radius:10px;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.2);font-size:16px;font-weight:700;color:#fff}
#rfx .pn-stamp{position:relative;display:inline-block;margin-top:10px;padding:4px 18px;border:4px solid #ff4b5c;color:#ff4b5c;font-size:30px;font-weight:900;letter-spacing:8px;border-radius:6px;transform:rotate(-8deg);opacity:0}
#rfx .pn-lv{display:table;margin:0 auto 8px;padding:3px 12px;border-radius:999px;background:rgba(255,80,90,.18);border:1px solid rgba(255,90,100,.6);color:#ffb3ba;font-size:13px;font-weight:800;letter-spacing:2px}
/* 変身：アイコンが入れ替わる */
#rfx .morph{position:relative;width:120px;height:120px}
#rfx .morph span{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:96px}
#rfx .morph .m1{animation:mOut 1.2s .3s ease-in both}
#rfx .morph .m2{animation:mIn .8s 1.2s cubic-bezier(.2,1.6,.4,1) both;filter:drop-shadow(0 0 30px rgba(255,40,60,.95))}
@keyframes mOut{0%{transform:none;opacity:1;filter:none}60%{transform:scale(1.1) rotate(-6deg);filter:hue-rotate(-60deg) brightness(1.6)}100%{transform:scale(.2) rotate(20deg);opacity:0}}
@keyframes mIn{from{transform:scale(2.6);opacity:0}to{transform:none;opacity:1}}
/* スロット */
#rfx .reels{display:flex;gap:10px;margin-top:6px}
#rfx .reel{width:70px;height:84px;border-radius:12px;background:linear-gradient(#20180a,#3a2a0e,#20180a);border:2px solid #c9a24a;
  display:flex;align-items:center;justify-content:center;font-size:46px;box-shadow:inset 0 0 18px rgba(0,0,0,.8),0 0 14px rgba(255,200,90,.35);overflow:hidden}
#rfx .reel.spin span{animation:reelSpin .12s linear infinite}
@keyframes reelSpin{from{transform:translateY(-60%);filter:blur(2px)}to{transform:translateY(60%);filter:blur(2px)}}
/* 虫めがね */
#rfx .lens{animation:lensMove 1.6s ease-in-out both}
@keyframes lensMove{0%{transform:translate(-60px,20px) rotate(-10deg)}35%{transform:translate(50px,-10px) rotate(8deg)}70%{transform:translate(-20px,-20px)}100%{transform:none}}
/* 小槌 */
/* 仮面 */
#rfx .mask{animation:maskSpin 1.2s ease-in-out both}
@keyframes maskSpin{0%{transform:rotateY(0) scale(.6);opacity:0}60%{transform:rotateY(540deg) scale(1.1);opacity:1}100%{transform:rotateY(720deg) scale(1)}}
/* 光の柱（神父） */
#rfx .beam{position:absolute;left:50%;top:0;width:180px;margin-left:-90px;height:100%;pointer-events:none;
  background:linear-gradient(180deg,rgba(255,230,160,.45),rgba(255,230,160,.05) 70%,transparent);filter:blur(6px);animation:beam 1.4s ease-out both}
@keyframes beam{from{opacity:0;transform:scaleX(.2)}to{opacity:1;transform:none}}
/* 割れる（お守り・呪殺） */
#rfx .crack{animation:crack 1.1s .6s ease-in both}
@keyframes crack{0%{transform:none;opacity:1}30%{transform:scale(1.08) rotate(3deg)}100%{transform:scale(.4) rotate(-25deg);opacity:0;filter:blur(4px)}}
/* 死亡（自分）：心電図が止まる */
#rfx.t-gray .ecg{width:min(520px,86vw);height:90px}
#rfx.t-gray .ecg path{fill:none;stroke:#ff4b5c;stroke-width:3;stroke-dasharray:1200;stroke-dashoffset:1200;animation:ecg 2s linear forwards;filter:drop-shadow(0 0 6px rgba(255,60,80,.9))}
@keyframes ecg{to{stroke-dashoffset:0}}
#rfx.t-gray .dead-title{font-size:30px;font-weight:900;color:#f0f0f4;letter-spacing:4px;margin-top:14px;padding:0 16px;text-align:center;animation:rfxUp .8s 1.6s ease-out both}
#rfx.t-gray .dead-sub{font-size:13px;color:#9a9aae;margin-top:8px;padding:0 20px;text-align:center;word-break:keep-all;overflow-wrap:anywhere;animation:rfxUp .8s 1.9s ease-out both}
@media (max-width:480px){#rfx.t-gray .dead-title{font-size:min(24px,6.2vw);letter-spacing:1px;white-space:nowrap}}
/* 💔 恋人の後追い：ハートが脈打つ → ひびが入る → 2つに割れて落ち、桜の花びらが散る */
#rfx.t-kitsune{--glow:rgba(255,160,70,.55);--tc:#ffeed4;--sc:#ffbe6a;background:radial-gradient(ellipse at 50% 42%,rgba(58,32,8,.96) 0%,rgba(18,10,4,.98) 55%,rgba(4,3,2,.99) 100%)}
#rfx.t-kitsune .hm{position:relative;width:160px;height:168px;animation:rfxUp .7s ease-out both}
#rfx.t-kitsune .hm svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible;filter:drop-shadow(0 0 16px rgba(255,170,80,.45))}
#rfx.t-kitsune .hm .w{animation:hmGone .01s 1.6s linear forwards}
#rfx.t-kitsune .hm .ck path{fill:none;stroke:#3a1c08;stroke-width:3;stroke-linejoin:round;stroke-dasharray:230;stroke-dashoffset:230;animation:hmCrack .55s .95s ease-in forwards,hmGone .01s 1.6s linear forwards}
#rfx.t-kitsune .hm .l,#rfx.t-kitsune .hm .r{opacity:0;animation:hmL 2.6s 1.6s cubic-bezier(.4,.05,.7,.6) forwards}
#rfx.t-kitsune .hm .r{animation-name:hmR}
#rfx.t-kitsune .kbi{position:absolute;width:26px;height:38px;margin:-19px 0 0 -13px;border-radius:50% 50% 50% 50%/62% 62% 38% 38%;background:radial-gradient(ellipse at 50% 72%,#fff 0,#bfe6ff 26%,#4aa8ff 56%,rgba(40,90,255,0) 78%);filter:drop-shadow(0 0 14px #58b4ff);opacity:0;animation:kbiOn 1.1s ease-in-out infinite alternate,kbiOff .7s ease-in forwards}
@keyframes hmGone{to{opacity:0}}
@keyframes hmCrack{to{stroke-dashoffset:0}}
@keyframes hmL{0%{opacity:1;transform:none}25%{opacity:1;transform:translate(-14px,2px) rotate(-5deg)}100%{opacity:0;transform:translate(-46px,120px) rotate(-34deg)}}
@keyframes hmR{0%{opacity:1;transform:none}25%{opacity:1;transform:translate(14px,2px) rotate(5deg)}100%{opacity:0;transform:translate(46px,120px) rotate(34deg)}}
@keyframes kbiOn{0%{opacity:.55;transform:translateY(4px) scale(.9,.95)}100%{opacity:1;transform:translateY(-6px) scale(1.04,1.12)}}
@keyframes kbiOff{to{opacity:0;transform:translateY(-26px) scale(.3)}}
#rfx.t-love{--glow:rgba(255,130,175,.6);--tc:#ffe3ee;--sc:#ff9fc2;background:radial-gradient(ellipse at 50% 42%,rgba(74,18,46,.96) 0%,rgba(24,6,18,.98) 55%,rgba(6,2,6,.99) 100%)}
#rfx .lh{position:relative;width:170px;height:156px;margin:10px 0 4px;animation:lhIn .7s cubic-bezier(.2,1.4,.4,1) both,lhBeat .7s .7s ease-in-out both}
#rfx .lh svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible;filter:drop-shadow(0 0 22px rgba(255,90,150,.85))}
#rfx .lh .l{animation:lhL 1.7s 1.75s cubic-bezier(.4,0,.8,.6) both;transform-origin:30% 100%}
#rfx .lh .r{animation:lhR 1.7s 1.75s cubic-bezier(.4,0,.8,.6) both;transform-origin:70% 100%}
#rfx .lh .ck path{fill:none;stroke:#fff;stroke-width:3.5;stroke-linejoin:round;stroke-dasharray:160;stroke-dashoffset:160;animation:lhCk .3s 1.4s ease-in forwards,lhOut .2s 1.8s forwards}
#rfx .lh .w{animation:lhOut .05s 1.72s forwards}
@keyframes lhIn{from{opacity:0;transform:translateY(40px) scale(.5)}to{opacity:1;transform:none}}
@keyframes lhBeat{0%,60%,100%{scale:1}25%{scale:1.13}80%{scale:1.07}}
@keyframes lhCk{to{stroke-dashoffset:0}}
@keyframes lhOut{to{opacity:0}}
@keyframes lhL{25%{opacity:1;transform:translateX(-16px) rotate(-9deg)}100%{opacity:0;transform:translate(-44px,70px) rotate(-34deg)}}
@keyframes lhR{25%{opacity:1;transform:translateX(16px) rotate(9deg)}100%{opacity:0;transform:translate(44px,70px) rotate(34deg)}}
#rfx .lpetal{position:absolute;top:-5%;width:13px;height:10px;border-radius:80% 0 80% 0;background:linear-gradient(135deg,#ffd9e8,#ff9fc4);opacity:0;animation:lpFall 3.4s linear both}
@keyframes lpFall{0%{opacity:0;transform:translate(0,0) rotate(0)}12%{opacity:.95}85%{opacity:.8}100%{opacity:0;transform:translate(var(--dx),108vh) rotate(620deg)}}
#rfx .cateyes{display:flex;gap:46px}
#rfx .cateyes i{width:34px;height:20px;border-radius:50%;background:radial-gradient(ellipse at center,#111 0 18%,#ffe24a 22%,#ffb000 70%);
  box-shadow:0 0 22px 6px rgba(255,210,60,.8);animation:blink 1.6s ease-in-out both}
@keyframes blink{0%{transform:scaleY(0)}30%{transform:scaleY(1)}55%{transform:scaleY(.1)}70%,100%{transform:scaleY(1)}}
#rfx .bag{display:flex;flex-wrap:wrap;gap:10px;justify-content:center;margin-top:12px;max-width:min(420px,88vw)}
#rfx .bag-item{min-width:92px;padding:8px 10px;border-radius:12px;text-align:center;background:linear-gradient(160deg,rgba(20,50,90,.85),rgba(8,20,40,.9));
  border:1px solid rgba(120,200,255,.55);box-shadow:0 0 14px rgba(110,200,255,.35);opacity:0;transform:translateY(14px) scale(.7)}
#rfx .bag-item.show{opacity:1;transform:none;transition:opacity .35s,transform .45s cubic-bezier(.2,1.5,.4,1)}
#rfx .bag-item b{display:block;font-size:30px;line-height:1.2}
#rfx .bag-item span{font-size:12px;color:#d8f0ff}
#rfx .bag-empty{margin-top:14px;font-size:20px;font-weight:800;color:#8cc0dc;opacity:0;transition:opacity .5s}
#rfx .bag-empty.show{opacity:1}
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
  let queue = Promise.resolve(), skip = null, stopped = false, deathTok = 0, dying = false;
  try { (new Image()).src = 'image/crystal_ball.webp'; } catch (e) { /* 先に読み込んでおく */ }

  /* 処刑・夜明けの演出、フェーズ切替のカウントダウン、役職確認などが出ている間は待つ */
  function busy() {
    const on = sel => { const el = document.querySelector(sel); return !!el && getComputedStyle(el).display !== 'none'; };
    return ['#lw-drama.on', '#ww-drama.on', '#lw-transition', '#ww-transition', '#ww-role-modal', '#role-modal', '#rules-modal'].some(on);
  }
  async function untilFree() { for (let i = 0; i < 60 && busy() && !stopped; i++) await wait(250); }

  function css() {
    if (document.getElementById('rfx-style')) return;
    const st = document.createElement('style'); st.id = 'rfx-style'; st.textContent = CSS; document.head.appendChild(st);
  }
  /** 演出の画面を出して、指定時間 or クリックまで待つ */
  /* 再生中にフェーズ切替のカウントダウンなどが出てきたら、演出をいったん閉じて、
   * それが終わってから最初から流し直す（後半を見逃さないように。流し直しは2回まで） */
  async function stage(cls, html, ms, run, now) {
    css();
    for (let attempt = 0; attempt < 3; attempt++) {
      if (!now || attempt > 0) await untilFree();
      if (stopped) return;
      const el = document.createElement('div');
      el.id = 'rfx'; el.className = cls;
      el.innerHTML = html + `<div class="rfx-hint">${/(^| )spr?( |$)/.test(document.documentElement.className) ? 'タップ' : 'クリック'}で閉じる</div>`;
      document.body.appendChild(el);
      requestAnimationFrame(() => el.classList.add('on'));
      let done; const p = new Promise(r => { done = r; });
      skip = () => done('skip'); el.onclick = () => done('skip');
      if (run) run(el);
      // カウントダウン等が出てきたかを見張る（再生開始時点ですでに出ていたものは対象外）
      const busyAtStart = busy();
      const watch = setInterval(() => { if (!busyAtStart && busy()) done('busy'); }, 150);
      const why = await Promise.race([p, wait(ms).then(() => 'end')]);
      clearInterval(watch);
      el.classList.remove('on');
      await wait(why === 'busy' ? 120 : 350);
      el.remove();
      if (why !== 'busy') return;
    }
  }

  /** 粒をまき散らす（色・数・距離） */
  function burst(el, { n = 16, color = '#fff', glow = 'rgba(255,255,255,.8)', dist = 150, size = 5, delay = 0, up = 0, chars = null } = {}) {
    for (let i = 0; i < n; i++) {
      const d = document.createElement('div'); d.className = 'pt';
      if (chars) { d.textContent = chars[i % chars.length]; d.style.fontSize = (14 + Math.random() * 14) + 'px'; }
      else Object.assign(d.style, { width: size + 'px', height: size + 'px', borderRadius: '50%', background: color, boxShadow: `0 0 10px 3px ${glow}` });
      el.appendChild(d);
      const a = Math.random() * Math.PI * 2, r = dist * (0.4 + Math.random() * 0.6);
      d.animate([{ transform: 'translate(-50%,-50%)', opacity: 1 },
                 { transform: `translate(calc(-50% + ${Math.cos(a) * r}px),calc(-50% + ${Math.sin(a) * r + up}px))`, opacity: 0 }],
        { duration: 900 + Math.random() * 700, delay: delay + Math.random() * 200, easing: 'cubic-bezier(.1,.8,.3,1)', fill: 'both' });
    }
  }
  /** アイコン＋見出し＋説明の、よく使う形の演出 */
  function simple({ theme, tag, icon, iconCls = '', title, sub = '', big = '', ms = 3200, run, now }) {
    return stage(theme, `
      <div class="rfx-tag" style="color:var(--sc)">${tag}</div>
      <div class="fx-icon ${iconCls}">${icon}</div>
      <div class="fx-title">${title}</div>
      ${big ? `<div class="fx-big" style="animation-delay:.8s">${big}</div>` : ''}
      ${sub ? `<div class="fx-sub">${sub}</div>` : ''}`, ms, run, now);
  }
  const fmtYen = n => Math.round(Number(n) || 0).toLocaleString('ja-JP') + '円';

  /** 死に方ごとの演出（全員に見える。名前とどう亡くなったかだけ。役職は出さない） */
  function deathScene(d) {
    const nm = esc(d.name);
    switch (d.cause) {
      case 'curse': return simple({ theme: 't-purple', tag: '🔮 呪殺', icon: '🔮', iconCls: 'crack', now: true,
        title: `${nm} は<br>占いの力で命を落とした`, sub: '水晶の光に焼かれ、その身は霧のように消えた', ms: 2800,
        run: el => { sfx('reveal'); setTimeout(() => { sfx('attack'); burst(el, { n: 26, color: '#e0b8ff', glow: 'rgba(190,110,255,.9)', dist: 220 }); }, 900); } });
      case 'tatari': return simple({ theme: 't-purple', tag: '☠️ 祟り', icon: '☠️', iconCls: 'crack', now: true,
        title: `${nm} は<br>祟りによって命を落とした`, sub: '触れてはならないものを、占ってしまった……', ms: 2800,
        run: el => { sfx('night'); setTimeout(() => { sfx('attack'); burst(el, { n: 26, color: '#c890ff', glow: 'rgba(130,40,170,.9)', dist: 220 }); }, 900); } });
      case 'cat': return stage('t-orange', `
        <div class="rfx-tag" style="color:var(--sc)">🐱 猫又の道連れ</div>
        <div class="cateyes"><i></i><i></i></div>
        <div class="fx-title">${nm} は<br>猫又に連れていかれた</div>
        <div class="fx-sub">闇の中で、金色の目が光った……</div>`, 2800, el => { sfx('night'); setTimeout(() => sfx('attack'), 1000); }, true);
      case 'avenger': return simple({ theme: 't-red', tag: '💀 復讐者の道連れ', icon: '💀', now: true,
        title: `${nm} は<br>復讐者の呪いに巻き込まれた`, sub: '処刑された者の怨念が、最後に一人を道連れにした', ms: 2800,
        run: el => { sfx('execute'); burst(el, { n: 14, chars: ['⛓️'], dist: 200 }); } });
      case 'lover': {
        const H = 'M85 150 C20 100 5 70 5 45 C5 18 26 5 46 5 C64 5 78 15 85 30 C92 15 106 5 124 5 C144 5 165 18 165 45 C165 70 150 100 85 150Z', Z = [[85, 30], [73, 56], [96, 80], [76, 106], [85, 150]];
        const zig = Z.map(q => q.join(' ')).join(' L'), id = 'lh' + Math.random().toString(36).slice(2, 7);
        const half = (c, x) => `<svg class="${c}" viewBox="0 0 170 156"><defs><clipPath id="${id}${c}"><path d="M${zig} L${x} 160 L${x} -5 L85 -5Z"/></clipPath></defs><path d="${H}" fill="#ff5a95" clip-path="url(#${id}${c})"/></svg>`;
        const petals = Array.from({ length: 26 }, () => `<i class="lpetal" style="left:${(Math.random() * 100).toFixed(1)}%;--dx:${Math.round(Math.random() * 160 - 80)}px;animation-delay:${(1.6 + Math.random() * 1.4).toFixed(2)}s"></i>`).join('');
        return stage('t-love', `${petals}
          <div class="rfx-tag" style="color:var(--sc)">💔 後追い</div>
          <div class="lh">${half('l', -5)}${half('r', 175)}<svg class="w" viewBox="0 0 170 156"><path d="${H}" fill="#ff5a95"/></svg><svg class="ck" viewBox="0 0 170 156"><path d="M${zig}"/></svg></div>
          <div class="fx-title" style="animation-delay:1.9s">${nm} は<br>恋人の後を追った</div>
          <div class="fx-sub" style="animation-delay:2.4s">あなたのいない朝は、いらない……</div>`, 4800, el => {
          sfx('heartbeat'); setTimeout(() => sfx('heartbeat'), 750);
          setTimeout(() => sfx('impact'), 1450);
          setTimeout(() => { sfx('endBells'); burst(el, { n: 18, color: '#ffb3cf', glow: 'rgba(255,120,170,.9)', dist: 190 }); }, 1800);
        }, true);
      }
      case 'heretic': {
        // 🎭 背徳者の後追い：狐火がゆらめき、狐の面にひびが入って2つに割れ、落ちていく
        const id = 'hm' + Math.random().toString(36).slice(2, 7);
        const zig = '80 -6 L74 26 L88 52 L72 84 L86 112 L80 172';
        const mask = `<path d="M24 6 L56 40 Q80 32 104 40 L136 6 Q144 44 134 78 Q124 122 80 160 Q36 122 26 78 Q16 44 24 6Z" fill="#fbf3e4" stroke="#b98a4a" stroke-width="2"/>
          <path d="M31 22 L50 42 Q38 48 33 60 Q28 42 31 22Z M129 22 L110 42 Q122 48 127 60 Q132 42 129 22Z" fill="#d8452e"/>
          <path d="M42 78 Q56 66 70 84 Q55 86 42 78Z M118 78 Q104 66 90 84 Q105 86 118 78Z" fill="#241408"/>
          <path d="M40 72 Q56 58 72 78 M120 72 Q104 58 88 78" fill="none" stroke="#d8452e" stroke-width="3.5" stroke-linecap="round"/>
          <path d="M74 132 L86 132 L80 140Z" fill="#241408"/><path d="M80 140 Q72 150 62 146 M80 140 Q88 150 98 146" fill="none" stroke="#241408" stroke-width="2.2" stroke-linecap="round"/>
          <path d="M40 104 L58 108 M39 113 L57 114 M120 104 L102 108 M121 113 L103 114" stroke="#d8452e" stroke-width="2.4" stroke-linecap="round"/>
          <path d="M80 44 Q74 54 80 64 Q86 54 80 44Z" fill="#e8a93a"/>`;
        const half = (c, x) => `<svg class="${c}" viewBox="0 0 160 168"><defs><clipPath id="${id}${c}"><path d="M${zig} L${x} 172 L${x} -6Z"/></clipPath></defs><g clip-path="url(#${id}${c})">${mask}</g></svg>`;
        const fires = [[14, 30], [84, 26], [8, 62], [90, 60], [26, 80], [74, 82]].map(([x, y], i) => `<i class="kbi" style="left:${x}%;top:${y}%;animation-delay:${(i * .13).toFixed(2)}s,${(2.1 + i * .14).toFixed(2)}s"></i>`).join('');
        return stage('t-kitsune', `${fires}
          <div class="rfx-tag" style="color:var(--sc)">🎭 背徳者の後追い</div>
          <div class="hm">${half('l', -10)}${half('r', 170)}<svg class="w" viewBox="0 0 160 168">${mask}</svg><svg class="ck" viewBox="0 0 160 168"><path d="M${zig}"/></svg></div>
          <div class="fx-title" style="animation-delay:1.9s">${nm} は<br>妖狐の後を追った</div>
          <div class="fx-sub" style="animation-delay:2.4s">狐火は消え、割れた面だけが残った……</div>`, 4800, el => {
          sfx('night'); setTimeout(() => sfx('foxWin'), 250);
          setTimeout(() => sfx('impact'), 1450);
          setTimeout(() => burst(el, { n: 20, color: '#ffc98a', glow: 'rgba(255,150,50,.9)', dist: 190 }), 1650);
        }, true);
      }
      case 'mystery': return simple({ theme: 't-gray', tag: '🥀 謎の死', icon: '🥀', now: true,
        title: `${nm} は<br>静かに息を引き取った`, sub: '後を追うように……', ms: 2800,
        run: el => { sfx('night'); burst(el, { n: 12, chars: ['🌹'], dist: 180, up: 120 }); } });
      default: return Promise.resolve();
    }
  }
  /** 自分が死亡した時：心電図が止まり、画面が色を失う */
  function myDeath({ title = 'あなたは死亡しました', sub = 'これからは霊界から見守りましょう（👻 霊界チャットで話せます）' } = {}) {
    return stage('t-gray', `
      <svg class="ecg" viewBox="0 0 520 90"><path d="M0 45 H90 L105 20 L120 70 L135 45 H200 L215 10 L232 80 L248 45 H300 L310 35 L320 52 L330 45 H520"/></svg>
      <div class="dead-title">☠️ ${esc(title)}</div><div class="dead-sub">${esc(sub).replace('（', '<wbr>（').replace('👻 ', '👻&nbsp;')}</div>`, 3600, () => {
        sfx('heartbeat'); setTimeout(() => sfx('heartbeat'), 700); setTimeout(() => sfx('impact'), 1500);
      }, true);
  }
  const enqueue = fn => (queue = queue.then(fn).catch(() => {}));

  /** ⚖️ 弁護士の天秤（左右にゆれてから、守る側へ傾いて止まる。動きは lifeWolf.css の lw-scales） */
  const scalesSvg = () => `<svg class="lw-scales" viewBox="0 0 200 160" aria-hidden="true"><defs><linearGradient id="lwScalesG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3c4"/><stop offset=".5" stop-color="#e8b84a"/><stop offset="1" stop-color="#9a6a14"/></linearGradient></defs>
    <g fill="url(#lwScalesG)"><path d="M96 26h8v112h-8z"/><path d="M62 150c0-9 17-14 38-14s38 5 38 14v5H62z"/><circle cx="100" cy="22" r="9"/></g>
    <path class="sc-beam" d="M28 31q72-10 144 0v6q-72-8-144 0z" fill="url(#lwScalesG)"/>
    <g class="sc-l"><path d="M29 35L8 88M29 35L50 88" stroke="#e8c46a" stroke-width="2" fill="none"/><path d="M4 88h50q-4 20-25 20T4 88z" fill="url(#lwScalesG)"/></g>
    <g class="sc-r"><path d="M171 35L150 88M171 35L192 88" stroke="#e8c46a" stroke-width="2" fill="none"/><path d="M146 88h50q-4 20-25 20t-25-20z" fill="url(#lwScalesG)"/></g></svg>`;

  window.RoleFx = {
    scalesSvg,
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
    /** 👁️ 霊媒結果：ひとだまが浮かび、処刑された人が人狼だったかどうかが現れる（役職名は出さない） */
    medium({ name, isWolf }) {
      return enqueue(() => stage('medium', `
        <div class="rfx-tag">👁️ 霊媒結果</div>
        <div class="med-box"><div class="med-icon">${isWolf ? '🐺' : '👻'}</div>
          <div class="med-name">処刑された ${esc(name)} は……</div>
          <div class="med-role ${isWolf ? 'wolf' : ''}">${isWolf ? '人狼だった' : '人狼ではなかった'}</div></div>`, 3800, el => {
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
    /** 🐺 脱落なし：暗殺に成功した（人狼本人だけ） */
    assassinate({ name, amount, by }) {   // by：仲間の人狼が暗殺した時（仲間の画面に出す）
      return enqueue(() => stage('blocked', `
        <div class="rfx-tag" style="color:#e08a96">${by ? '🐺 仲間の暗殺成功' : '🐺 暗殺成功'}</div>
        <div class="bk-stage"></div>
        <div class="bk-text">${by ? esc(by) + ' が ' : ''}${name ? esc(name) + ' の資産を奪った' : '獲物の資産を奪った'}</div>
        <div class="as-amt">+${fmtYen(amount || 0)}</div>
        <div class="bk-sub">夜の闇にまぎれて、誰にも気づかれずに</div>`, 3600, el => {
        const st = el.querySelector('.bk-stage');
        sfx('attack');
        [-30, 0, 30].forEach((dx, i) => {
          // 爪が振り下ろされて、そのまま振り抜ける
          const c = document.createElement('div'); c.className = 'claw'; st.appendChild(c);
          c.animate([
            { transform: `translate(${dx - 80}px,-130px) rotate(-28deg) scaleY(.3)`, opacity: 0 },
            { transform: `translate(${dx}px,0) rotate(-28deg) scaleY(1)`, opacity: 1, offset: .45 },
            { transform: `translate(${dx + 80}px,130px) rotate(-28deg) scaleY(.4)`, opacity: 0 },
          ], { duration: 700, delay: 150 + i * 70, easing: 'cubic-bezier(.3,.7,.4,1)', fill: 'both' });
          // 残る爪痕
          const g = document.createElement('div'); g.className = 'as-gash'; st.appendChild(g);
          g.animate([
            { transform: `translate(${dx}px,0) rotate(-28deg) scaleY(0)`, opacity: 0 },
            { transform: `translate(${dx}px,0) rotate(-28deg) scaleY(1)`, opacity: 1, offset: .25 },
            { transform: `translate(${dx}px,0) rotate(-28deg) scaleY(1)`, opacity: .85 },
          ], { duration: 2600, delay: 420 + i * 70, easing: 'ease-out', fill: 'both' });
        });
        setTimeout(() => {
          st.classList.add('shake'); sfx('steal');
          burst(st, { n: 22, chars: ['🪙', '💴'], dist: 190, up: 150 });
        }, 700);
      }));
    },
    /* ───────── その他の役職（本人の画面だけ） ───────── */
    /** 🧿 呪い師：人狼に噛まれて人狼に変身した */
    cursed() {
      return enqueue(() => stage('t-red', `
        <div class="rfx-tag" style="color:var(--sc)">🧿 呪いの覚醒</div>
        <div class="morph"><span class="m1">🧿</span><span class="m2">🐺</span></div>
        <div class="fx-title" style="animation-delay:1.6s">あなたは人狼になった</div>
        <div class="fx-sub" style="animation-delay:1.8s">噛まれた呪いが目を覚ました。今夜から仲間と襲撃に加われる</div>`, 4200, el => {
        sfx('attack'); setTimeout(() => { sfx('howl'); burst(el, { n: 24, color: '#ff5566', glow: 'rgba(255,40,60,.9)', dist: 200 }); }, 1200);
      }));
    },
    /** 🦊 妖狐：襲撃されたが無傷 */
    foxImmune() {
      return enqueue(() => simple({ theme: 't-blue', tag: '🦊 妖狐の加護', icon: '🦊', title: '人狼の牙は届かなかった',
        sub: 'あなたは襲撃を受けたが、狐火に守られて無傷だった', run: el => {
          sfx('guard'); burst(el, { n: 12, chars: ['🔥'], dist: 170, delay: 200 }); } }));
    },
    /** 🕵️ 探偵：資産の調査 */
    detective({ name, amount }) {
      return enqueue(() => simple({ theme: 't-blue', tag: '🕵️ 調査結果', icon: '🔍', iconCls: 'lens', title: `${esc(name)} の資産`, big: fmtYen(amount), ms: 3400,
        run: el => { sfx('ability'); setTimeout(() => sfx('coin'), 1500); } }));
    },
    /** 🧳 探偵（脱落あり）：持ち物調査。虫めがねで探ったあと、持ち物が1つずつ出てくる */
    detectiveItems({ name, items }) {
      const list = Array.isArray(items) ? items : [];
      return enqueue(() => stage('t-blue', `
        <div class="rfx-tag" style="color:var(--sc)">🕵️ 持ち物調査</div>
        <div class="fx-icon lens">🔍</div>
        <div class="fx-title" style="animation-delay:1.2s">${esc(name)} の持ち物バッグ</div>
        ${list.length ? `<div class="bag">${list.map(i => `<div class="bag-item"><b>${esc(i.icon || '📦')}</b><span>${esc(i.name || '')}</span></div>`).join('')}</div>`
                      : '<div class="bag-empty">👜 何も持っていない</div>'}`, 3400 + list.length * 350, el => {
        sfx('ability');
        const its = el.querySelectorAll('.bag-item, .bag-empty');
        its.forEach((it, i) => setTimeout(() => { it.classList.add('show'); sfx(list.length ? 'item' : 'neutral'); }, 1700 + i * 350));
      }));
    },
    /** ⛪ 神父：処刑された人が人狼だったかどうか（役職名は出さない） */
    priest({ name, isWolf, survive }) {
      const wolf = !!isWolf;
      return enqueue(() => stage('t-gold', `<div class="beam"></div>
        <div class="rfx-tag" style="color:var(--sc)">⛪ 懺悔</div>
        <div class="fx-icon">🕯️</div>
        <div class="fx-title">${survive ? '罰則を受けた' : '処刑された'} ${esc(name)} は……</div>
        <div class="fx-big" style="animation-delay:1.1s;${wolf ? 'color:#ff6070;text-shadow:0 0 18px rgba(255,40,60,.8)' : ''}">${wolf ? '🐺 人狼だった' : '🕊️ 人狼ではなかった'}</div>`, 3600, () => {
        sfx('night'); setTimeout(() => sfx('reveal'), 1000);
      }));
    },
    /** ⚖️ 弁護士に守られた（守られた本人だけ。弁護士が誰かは出さない） */
    lawyerSaved({ survive }) {
      return enqueue(() => simple({ theme: 't-gold', tag: '⚖️ 弁護', icon: scalesSvg(), iconCls: 'scales', title: '弁護士が、あなたを守ってくれた！',
        sub: `あなたへの${survive ? '罰則' : '処刑'}は取り消されました`, run: el => { setTimeout(() => { sfx('guard'); burst(el, { n: 16, color: '#ffe9b0', glow: 'rgba(255,210,110,.9)' }); }, 700); } }));
    },
    /** ⚖️ 弁護士：処刑を阻止した */
    lawyer({ name, survive }) {
      return enqueue(() => simple({ theme: 't-gold', tag: '⚖️ 弁護成功', icon: scalesSvg(), iconCls: 'scales', title: `${esc(name)} の${survive ? '罰則' : '処刑'}を阻止した！`,
        sub: 'あなたの弁護が、判決をくつがえしました', run: el => { setTimeout(() => { sfx('execute'); burst(el, { n: 16, color: '#ffe9b0', glow: 'rgba(255,210,110,.9)' }); }, 500); } }));
    },
    /** 🎭 詐欺師：偽装の準備 */
    disguise() {
      return enqueue(() => simple({ theme: 't-purple', tag: '🎭 偽装', icon: '🎭', iconCls: 'mask', title: '仮面をかぶった',
        sub: '次に占われた時、判定は「人狼ではない」と出ます', ms: 2800, run: () => sfx('ability') }));
    },
    /** 🎰 ギャンブラー：賭けの結果 */
    gamble({ win, name, amount, loss }) {
      const syms = ['🍒', '🔔', '💎', '🍋', '7️⃣'];
      const fin = win ? ['7️⃣', '7️⃣', '7️⃣'] : ['🍒', '7️⃣', '🍋'];
      return enqueue(() => stage(win ? 't-gold' : 't-red', `
        <div class="rfx-tag" style="color:var(--sc)">🎰 ギャンブル</div>
        <div class="reels">${fin.map(() => `<div class="reel spin"><span>${syms[Math.floor(Math.random() * syms.length)]}</span></div>`).join('')}</div>
        <div class="fx-title" style="animation-delay:1.9s">${win ? `大当たり！ ${esc(name)} から奪った` : '外れ……'}</div>
        <div class="fx-big" style="animation-delay:2s">${win ? '+' + fmtYen(amount) : '-' + fmtYen(loss)}</div>`, 4000, el => {
        const reels = el.querySelectorAll('.reel');
        const iv = setInterval(() => reels.forEach(r => { if (r.classList.contains('spin')) r.firstChild.textContent = syms[Math.floor(Math.random() * syms.length)]; sfx('tick'); }), 120);
        reels.forEach((r, i) => setTimeout(() => {
          r.classList.remove('spin'); r.firstChild.textContent = fin[i]; sfx('dice');
          if (i === 2) { clearInterval(iv); setTimeout(() => { sfx(win ? 'win' : 'lose'); if (win) burst(el, { n: 30, chars: ['🪙', '💰'], dist: 240 }); }, 200); }
        }, 800 + i * 450));
        setTimeout(() => clearInterval(iv), 2400);
      }));
    },
    /** 🎰 ギャンブラーの賭けで、お金を奪われた（やられた側。誰がギャンブラーかは出さない） */
    gambled({ amount }) {
      return enqueue(() => simple({ theme: 't-red', tag: '🎰 ギャンブル', icon: '🎰', title: 'ギャンブラーの賭けで、お金を奪われた……', big: '-' + fmtYen(amount || 0),
        sub: '誰の仕業かは分かりません', run: el => { sfx('dice'); setTimeout(() => { sfx('steal'); burst(el, { n: 18, chars: ['🪙', '💴'], dist: 200, up: 160 }); }, 600); } }));
    },
    /** 🦇 吸血鬼：噛みつきに失敗した（守られていたか、噛めない相手だったかは区別しない） */
    biteFail({ name }) {
      return enqueue(() => simple({ theme: 't-purple', tag: '🦇 噛みつき失敗', icon: '🦇', iconCls: 'crack', title: '牙は届かなかった……',
        sub: `${esc(name)} を眷属にできなかった（守られていたか、噛めない相手だった）`, run: el => { sfx('attack'); setTimeout(() => { sfx('guard'); burst(el, { n: 14, chars: ['🦇'], dist: 220 }); }, 700); } }));
    },
    /** 🍀 お守りが襲撃・処刑の身代わりになった（本人だけ） */
    charm(opt) {
      const survive = opt && opt.survive;
      if (opt && opt.vote) return enqueue(() => simple({ theme: 't-green', tag: '🍀 お守り', icon: '🍀', iconCls: 'crack', title: 'お守りが身代わりになった！',
        sub: `あなたへの${survive ? '罰則' : '処刑'}を、お守りが砕けて防いだ（お守りを1個使いました）`, run: el => {
          sfx('execute'); setTimeout(() => { sfx('guard'); burst(el, { n: 22, color: '#b8ffcf', glow: 'rgba(110,255,160,.9)', dist: 200 }); }, 900); } }));
      return enqueue(() => simple({ theme: 't-green', tag: '🍀 お守り', icon: '🍀', iconCls: 'crack', title: 'お守りが身代わりになった！',
        sub: survive ? '暗殺されかけたが、お守りが砕けてあなたの資産を守った' : '襲撃を受けたが、お守りが砕けてあなたを守った', run: el => {
          sfx('attack'); setTimeout(() => { sfx('guard'); burst(el, { n: 22, color: '#b8ffcf', glow: 'rgba(110,255,160,.9)', dist: 200 }); }, 900); } }));
    },
    /* ───────── アイテム（本人だけ） ───────── */
    /** 🔭 双眼鏡：相手の役職をのぞき見た（相手には知らされない） */
    binoculars({ name, roleIcon, roleName }) {
      return enqueue(() => simple({ theme: 't-blue', tag: '🔭 双眼鏡', icon: '🔭', iconCls: 'lens', title: `${esc(name)} の正体は……`,
        big: `${esc(roleIcon || '')} ${esc(roleName || '')}`, sub: '相手には気づかれていません', ms: 3400, run: () => { sfx('ability'); setTimeout(() => sfx('reveal'), 1100); } }));
    },
    /** 👛 スリ：成功／資産ロックで失敗 */
    pickpocket({ name, amount, blocked }) {
      return enqueue(() => simple(blocked
        ? { theme: 't-red', tag: '👛 スリ', icon: '🔒', iconCls: 'crack', title: `${esc(name)} の財布には鍵がかかっていた……`, sub: '資産ロックに阻まれ、スリは失敗した',
            run: () => { sfx('ability'); setTimeout(() => sfx('lose'), 800); } }
        : { theme: 't-purple', tag: '👛 スリ', icon: '👛', title: `${esc(name)} の財布から抜き取った！`, big: '+' + fmtYen(amount || 0),
            run: el => { sfx('steal'); setTimeout(() => burst(el, { n: 18, chars: ['🪙', '💴'], dist: 200, up: 160 }), 500); } }));
    },
    /** 🛂💰🗳️🤝 自分にかけるアイテムを使った */
    itemUse({ itemId, icon, name, effect }) {
      const theme = { forgedPassport: 't-purple', savingsPlan: 't-green', voteBoost: 't-gold', voteShield: 't-gold' }[itemId] || 't-blue';
      return enqueue(() => simple({ theme, tag: `${esc(icon || '')} アイテム使用`, icon: icon || '🎁', title: `${esc(name)} を使った`, sub: esc(effect || ''), ms: 2800,
        run: el => { sfx('ability'); setTimeout(() => burst(el, { n: 14, dist: 180 }), 500); } }));
    },
    /* ───────── 脱落なし：罰則（全員の画面） ───────── */
    /** ⚖️ 罰則：前科の回数ごとに演出を変える */
    penalty({ level, kind, title, text, items, name, isMe, lost }) {
      const nm = esc(name), lv = `<div class="pn-lv">前科 ${level} 回目</div>`;
      if (kind === 'jail') {
        return enqueue(() => stage('t-gray', `<div class="jail-bars"></div>
          <div class="rfx-tag" style="color:var(--sc)">⚖️ 罰則</div>${lv}
          <div class="fx-icon">🚔</div>
          <div class="fx-title">${isMe ? 'あなた' : nm} は収監された</div>
          <div class="fx-sub">${esc(text)}</div>`, 3400, el => {
          sfx('execute');
          const b = el.querySelector('.jail-bars');
          b.animate([{ transform: 'translateY(-105%)' }, { transform: 'translateY(0)', offset: .8 }, { transform: 'translateY(-2%)' }, { transform: 'translateY(0)' }],
            { duration: 900, delay: 350, easing: 'cubic-bezier(.5,0,.7,1)', fill: 'both' });
          setTimeout(() => sfx('shutterDown'), 350);
          setTimeout(() => sfx('impact'), 1150);
        }));
      }
      if (kind === 'paycut') {
        return enqueue(() => simple({ theme: 't-orange', tag: '⚖️ 罰則', icon: '📉',
          title: `${lv}${isMe ? 'あなた' : nm} は減給された`, sub: esc(text), ms: 3200,
          run: el => { sfx('loss'); setTimeout(() => burst(el, { n: 16, chars: ['💴', '📄'], dist: 160, up: -120 }), 500); } }));
      }
      if (kind === 'seize') {
        const list = (items || []).length
          ? `<div class="pn-items">${items.map(it => `<span>${esc(it.icon)} ${esc(it.name)}</span>`).join('')}</div><div class="pn-stamp">没収</div>`
          : '<div class="fx-sub" style="margin-top:12px">……何も持っていなかった</div>';
        return enqueue(() => stage('t-blue', `
          <div class="rfx-tag" style="color:var(--sc)">⚖️ 罰則</div>${lv}
          <div class="fx-icon">🔍</div>
          <div class="fx-title">${isMe ? 'あなた' : nm} は取り調べを受けた</div>${list}`, 3800, el => {
          sfx('reveal');
          el.querySelectorAll('.pn-items span').forEach((sp, i) => sp.animate([{ opacity: 0, transform: 'translateY(-30px) rotate(-10deg)' }, { opacity: 1, transform: 'none' }],
            { duration: 380, delay: 500 + i * 160, easing: 'cubic-bezier(.2,1.4,.4,1)', fill: 'both' }));
          const st = el.querySelector('.pn-stamp');
          if (st) setTimeout(() => { sfx('impact'); st.animate([{ opacity: 0, transform: 'rotate(-8deg) scale(2.4)' }, { opacity: 1, transform: 'rotate(-8deg) scale(1)' }], { duration: 260, easing: 'ease-in', fill: 'both' }); }, 700 + (items || []).length * 160);
        }));
      }
      // 💸 半減・30%
      return enqueue(() => simple({ theme: 't-red', tag: '⚖️ 罰則', icon: '💸',
        title: `${lv}${isMe ? 'あなた' : nm} は${kind === 'halve' ? '資産が半分になった' : '資産の30%を失った'}`,
        big: isMe && typeof lost === 'number' ? '-' + fmtYen(lost) : '', sub: isMe ? '' : esc(text), ms: 3200,
        run: el => { sfx('execute'); setTimeout(() => burst(el, { n: 22, chars: ['🪙', '💴'], dist: 200, up: -140 }), 600); } }));
    },
    /** 🚔 収監中で一回休み（全員の画面・短め） */
    jailSkip({ name, isMe }) {
      return enqueue(() => stage('t-gray', `<div class="jail-bars" style="transform:none"></div>
        <div class="rfx-tag" style="color:var(--sc)">🚔 収監中</div>
        <div class="fx-title" style="color:#fff">${isMe ? 'あなた' : esc(name)} は一回休み</div>
        <div class="fx-sub">${isMe ? '収監中のため、今回はサイコロを振れません' : '収監中のため、サイコロを振れません'}</div>`, 2000, () => sfx('neutral')));
    },

    /** 👛 スリにあった（やられた側） */
    pickpocketed({ amount }) {
      return enqueue(() => simple({ theme: 't-red', tag: '👛 スリ', icon: '💸', title: '何者かに財布をすられた……', big: '-' + fmtYen(amount || 0),
        run: el => { sfx('steal'); burst(el, { n: 14, chars: ['🪙'], dist: 180, up: 140 }); } }));
    },
    /** 🔒 資産ロックがスリを防いだ（やられかけた側） */
    lockSaved() {
      return enqueue(() => simple({ theme: 't-green', tag: '🔒 資産ロック', icon: '🔒', iconCls: 'crack', title: '資産ロックがスリを防いだ！',
        sub: '何者かがあなたの財布を狙ったが、鍵が守った（資産ロックを1個使った）', run: el => { sfx('attack'); setTimeout(() => { sfx('guard'); burst(el, { n: 18, color: '#b8ffcf', glow: 'rgba(110,255,160,.9)' }); }, 700); } }));
    },
    /** 🛂 偽装が役に立った（調べられた側） */
    disguiseUsed() {
      return enqueue(() => simple({ theme: 't-purple', tag: '🛂 偽装', icon: '🎭', iconCls: 'mask', title: '何者かに正体を探られた……',
        sub: 'しかし偽装のおかげで「市民」に見せかけた', ms: 2800, run: () => sfx('ability') }));
    },
    /** 💸 誰かに資産を奪われた（本人だけ） */
    stolen({ amount }) {
      return enqueue(() => simple({ theme: 't-red', tag: '🌙 夜の闇の中で', icon: '💸', title: '何者かに資産を奪われた……', big: '-' + fmtYen(amount),
        run: el => { sfx('steal'); burst(el, { n: 18, chars: ['🪙'], dist: 200, up: 160 }); } }));
    },

    /* ───────── 公開される演出 ───────── */
    /** ⚔️ 騎士の断罪（全員に見える） */
    knight({ targetName, success, knightName }) {
      return enqueue(() => simple({ theme: success ? 't-gold' : 't-red', tag: '⚔️ 騎士の断罪', icon: '⚔️',
        title: success ? `${esc(targetName)} は人狼だった！` : `${esc(targetName)} は人狼ではなかった……`,
        sub: success ? '騎士の剣が人狼を討ち取った' : `断罪は失敗し、騎士 ${esc(knightName || '')} が倒れた`, ms: 3200,
        run: el => { sfx('attack'); setTimeout(() => { sfx(success ? 'win' : 'execute'); burst(el, success ? { n: 22, color: '#fff3c0', glow: 'rgba(255,210,110,.9)', dist: 220 } : { n: 16, color: '#ff5566', glow: 'rgba(255,40,60,.9)' }); }, 600); } }));
    },
    /**
     * 💀 死者の演出：夜明け・処刑の演出の直後に、結果ウィンドウより前に順番に流す（待たずに出す）
     *   list：[{ name, cause, me }]  cause = attack / execute / shown（別の演出で見せた）/ curse / cat / avenger / mystery
     *   ・襲撃と処刑は直前の演出ですでに見せているので、特別な死に方だけを流す
     *   ・自分が死んだ場合は最後に「あなたは死亡しました」
     */
    async deaths(list, opt = {}) {
      try {
        if (document.hidden) return;
        const tk = ++deathTok; dying = true;
        for (const d of (list || [])) { await deathScene(d); if (tk !== deathTok) return; }
        if ((list || []).some(d => d.me)) await myDeath(opt);
      } catch (e) { /* 無視 */ } finally { dying = false; }
    },
    /** 死者の演出の途中で次の画面へ進んだ時：今の演出を閉じて、残りも流さない（次の演出と重ならないように） */
    cutDeaths() { if (!dying) return; deathTok++; if (skip) skip(); },
    /** 自分だけの死亡演出（LIFE WOLF の脱落など） */
    myDeath(opt) { try { return document.hidden ? Promise.resolve() : myDeath(opt); } catch (e) { return Promise.resolve(); } },

    /** 🛡️ 護衛成功：盾が襲撃を弾く */
    guard({ name, survive, bite }) {   // bite：吸血鬼の噛みつきを防いだ（相手が何者かは出さない）
      return enqueue(() => stage('guard', `
        <div class="rfx-tag">🛡️ 護衛成功</div>
        <div class="shield">🛡️</div>
        <div class="gd-text">${esc(name)} を<br>${bite ? '何者か' : survive ? '暗殺' : '襲撃'}から守り抜いた！</div>
        <div class="gd-sub">あなたの護衛が、${bite ? '闇から伸びた' : '人狼の'}牙を弾き返しました</div>`, 3200, el => {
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
    /** 再生中の演出も、順番待ちの演出も、すべて取り消す（ルームに戻った時） */
    stop() {
      stopped = true;
      const el = document.getElementById('rfx'); if (el) el.style.display = 'none';
      if (skip) skip();
      queue = queue.catch(() => {}).then(() => { stopped = false; });
    },
  };
})();
