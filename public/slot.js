/* ============================================================
 *  🎰 人狼スロット（合言葉「スロット」で開く隠し要素）
 *   ・3リール・1リール21コマ。レバーで役が決まり（内部抽選）、STOP から最大4コマすべって役がそろう
 *   ・ボーナス（🐺BIG／🌕REG）は目押しでそろえる（そろうまで持ち越し）。成立すると WOLFランプが光る
 *   ・フリーズ（BIG確定のプレミア）、予告（リール消灯・特殊レバー音・カットイン）、テンパイ音
 *   ・BIGのあとは「ブラッドムーンRT」：リプレイが増えてメダルが減りにくく、ボーナスが当たりやすい
 *  お金は使わない（ゲームの中のメダルだけ）。記録は開いている間だけ。
 *  使い方： Slot.open()
 * ============================================================ */
(function () {
  'use strict';

  /* ───────── 絵柄とリール ───────── */
  const SYM = {
    W: { e: '🐺', n: '人狼' }, M: { e: '🌕', n: '満月' }, S: { e: '👸', n: '聖女' }, F: { e: '🦊', n: '妖狐' },
    C: { e: '🔮', n: '占い師' }, R: { e: '🏘️', n: '村人' }, K: { e: '⚔️', n: '騎士' },
  };
  // 21コマ。聖女(S)と村人(R)は4コマおきにあるので、どこで押してもすべってそろう。人狼・満月は目押しが必要
  const BASE = ['S', 'W', 'R', 'C', 'S', 'M', 'R', 'F', 'S', 'K', 'R', 'W', 'S', 'C', 'R', 'M', 'S', 'F', 'R', 'K', 'K'];
  const rot = (a, k) => a.slice(k).concat(a.slice(0, k));
  const STRIPS = [BASE, rot(BASE, 7), rot(BASE, 14)];
  const N21 = 21, SLIP = 4;

  /* ───────── 抽選の表（説明書の数字もここから計算） ───────── */
  const P_NORMAL = { replay: 1 / 7.3, bell: 1 / 7, cherry: 1 / 36, fox: 1 / 90, BIG: 1 / 320, REG: 1 / 420 };
  const P_RT = { replay: 1 / 1.6, bell: 1 / 7, cherry: 1 / 36, fox: 1 / 90, BIG: 1 / 60, REG: 1 / 100 };
  const PAY = { bell: 7, fox: 15, cherry: 2, bonusGame: 15 };
  const BIG_GET = 240, REG_GET = 90, RT_GAMES = 40;
  const P_TEXT = { BIG: '1/320', REG: '1/420', SUM: '1/' + Math.round(1 / (P_NORMAL.BIG + P_NORMAL.REG)) };
  const P_TEXT_RT = '1/' + Math.round(1 / (P_RT.BIG + P_RT.REG));
  const RT_CONT = 1 - Math.pow(1 - (P_RT.BIG + P_RT.REG), RT_GAMES);
  const FREEZE = 1 / 12;            // BIG成立のときフリーズする割合
  const PRE_LAMP = 0.3;             // ボーナス成立時、レバーでランプが光る（先告知）割合。のこりは3つ目を止めたあと（後告知）
  // 予告（レバーを引いたとき）：ボーナス成立・小役・ハズレで出やすさが違う
  const YK = {
    dark: { bonus: 0.35, fox: 0.15, cherry: 0.08, none: 0.006 },   // リール消灯
    lever: { bonus: 0.4, fox: 0.05, cherry: 0.05, none: 0.005 },   // 特殊レバー音
    cut: { bonus: 0.45, fox: 0.1, cherry: 0.05, none: 0.012 },     // 液晶カットイン
  };
  const START_MEDALS = 500;

  function lottery(rt) {
    const f = window.Slot && window.Slot._force; if (f) { window.Slot._force = null; return Object.assign({ small: null, bonus: null }, f); }
    const P = rt ? P_RT : P_NORMAL; let r = Math.random();
    for (const k of ['BIG', 'REG', 'fox', 'cherry', 'bell', 'replay']) { if (r < P[k]) return k === 'BIG' || k === 'REG' ? { small: null, bonus: k } : { small: k, bonus: null }; r -= P[k]; }
    return { small: null, bonus: null };
  }
  function odds() {
    const P = P_NORMAL, pb = P.BIG + P.REG, pf = P.fox, pc = P.cherry, pn = 1 - pb - pf - pc;
    const yk = {}; Object.keys(YK).forEach(k => { const t = YK[k], h = pb * t.bonus, m = pf * t.fox + pc * t.cherry + pn * t.none; yk[k] = { exp: h / (h + m), freq: h + m }; });
    return { yk, base: (P.replay * 3 + P.bell * PAY.bell + P.cherry * PAY.cherry + P.fox * PAY.fox) / 3 };
  }

  /* ───────── 効果音 ───────── */
  let ac = null, master = null;
  function vol() { try { const s = window.LwAudio ? LwAudio.settings : null; if (!s) return 0.5; if (s.muted || sessionStorage.getItem('lwSfxOff') === '1') return 0; return s.sfx; } catch (e) { return 0.5; } }
  function audio() { if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.connect(ac.destination); } catch (e) { return null; } } if (ac.state === 'suspended') ac.resume(); master.gain.value = vol() * 0.9; return ac; }
  function tone(o) { const a = audio(); if (!a || master.gain.value <= 0) return; const t = a.currentTime + (o.start || 0), dur = o.dur || 0.2; const os = a.createOscillator(), g = a.createGain(); os.type = o.type || 'sine'; os.frequency.setValueAtTime(o.freq, t); if (o.to) os.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(o.vol || 0.2, t + (o.attack || 0.005)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); os.connect(g); g.connect(master); os.start(t); os.stop(t + dur + 0.05); }
  let noiseBuf = null;
  function noise(o) { const a = audio(); if (!a || master.gain.value <= 0) return; if (!noiseBuf) { noiseBuf = a.createBuffer(1, a.sampleRate, a.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } const t = a.currentTime + (o.start || 0), dur = o.dur || 0.2; const s = a.createBufferSource(); s.buffer = noiseBuf; const f = a.createBiquadFilter(); f.type = o.filter || 'bandpass'; f.frequency.setValueAtTime(o.freq || 2000, t); if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + dur); f.Q.value = o.q || 1; const g = a.createGain(); g.gain.setValueAtTime(o.vol || 0.2, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + dur + 0.05); }
  const N = n => 440 * Math.pow(2, (n - 69) / 12);
  const LW = n => { try { window.LwAudio && LwAudio.sfx(n); } catch (e) { /* 無視 */ } };
  const SND = {
    bet() { [N(84), N(88)].forEach((f, i) => tone({ freq: f, type: 'square', start: i * 0.04, dur: 0.06, vol: 0.05 })); },
    lever() { noise({ dur: 0.08, vol: 0.3, filter: 'lowpass', freq: 1500 }); tone({ freq: 220, to: 110, type: 'square', dur: 0.08, vol: 0.12 }); },
    leverSp() { noise({ dur: 0.25, vol: 0.5, filter: 'lowpass', freq: 600, to: 80 }); tone({ freq: 70, to: 35, type: 'sine', dur: 0.7, vol: 0.6 }); },
    stop() { tone({ freq: 160, to: 80, type: 'square', dur: 0.06, vol: 0.14 }); noise({ dur: 0.04, vol: 0.2, filter: 'lowpass', freq: 1200 }); },
    tenpai() { [N(76), N(83), N(88)].forEach((f, i) => tone({ freq: f, type: 'sawtooth', start: i * 0.06, dur: 0.3, vol: 0.09 })); },
    lamp() { tone({ freq: 500, to: 2600, type: 'sawtooth', dur: 0.5, vol: 0.12 }); tone({ freq: 1000, to: 5200, type: 'square', start: 0.05, dur: 0.45, vol: 0.05 }); noise({ start: 0.1, dur: 0.5, vol: 0.08, filter: 'highpass', freq: 6000 }); },
    coin(i) { tone({ freq: 2200 + (i % 3) * 300, type: 'square', start: i * 0.045, dur: 0.04, vol: 0.05 }); },
    replay() { [N(79), N(84)].forEach((f, i) => tone({ freq: f, type: 'triangle', start: i * 0.08, dur: 0.15, vol: 0.08 })); },
    cherry() { [N(88), N(91), N(96)].forEach((f, i) => tone({ freq: f, type: 'square', start: i * 0.05, dur: 0.1, vol: 0.07 })); },
    dark() { tone({ freq: 400, to: 60, type: 'sine', dur: 0.5, vol: 0.2 }); },
    cut(c) { noise({ dur: 0.25, vol: 0.3, filter: 'highpass', freq: 1500, to: 6000 }); tone({ freq: c === 'gold' ? 220 : 160, to: 60, type: 'sawtooth', start: 0.15, dur: 0.45, vol: 0.14 }); if (c === 'gold') setTimeout(() => LW('howl'), 250); },
    freeze() { tone({ freq: 50, to: 30, type: 'sine', dur: 2.5, vol: 0.7 }); noise({ dur: 2.2, vol: 0.18, filter: 'lowpass', freq: 300, to: 60 }); },
    big() { const seq = [[72, 0, 0.12], [72, 0.13, 0.12], [72, 0.26, 0.12], [77, 0.4, 0.5], [76, 0.95, 0.14], [77, 1.1, 0.14], [79, 1.25, 0.14], [84, 1.4, 0.9]]; seq.forEach(([n, s0, d]) => { tone({ freq: N(n), type: 'sawtooth', start: s0, dur: d, vol: 0.11, attack: 0.02 }); tone({ freq: N(n - 12), type: 'square', start: s0, dur: d, vol: 0.05 }); tone({ freq: N(n + 7), type: 'triangle', start: s0, dur: d, vol: 0.05 }); }); setTimeout(() => LW('howl'), 2300); },
    reg() { [N(72), N(76), N(79), N(84)].forEach((f, i) => tone({ freq: f, type: 'square', start: i * 0.12, dur: 0.3, vol: 0.09 })); },
    end() { [N(84), N(79), N(76), N(72)].forEach((f, i) => tone({ freq: f, type: 'triangle', start: i * 0.1, dur: 0.25, vol: 0.08 })); },
    lose() { tone({ freq: 300, to: 120, type: 'triangle', dur: 0.5, vol: 0.12 }); },
    rainbow() { [N(72), N(76), N(79), N(84), N(88), N(91), N(96)].forEach((f, i) => tone({ freq: f, type: 'triangle', start: i * 0.06, dur: 0.5, vol: 0.12 })); },
    spin() { noise({ dur: 0.5, vol: 0.05, filter: 'bandpass', freq: 300, q: 3 }); },
  };
  let musicT = 0, musicKind = null, musicStep = 0;
  const SONGS = { big: { bpm: 168, bass: [48, 48, 60, 48, 53, 53, 65, 53, 55, 55, 67, 55, 53, 55, 57, 59], lead: [72, 76, 79, 84, 79, 76, 81, 0, 79, 83, 86, 0, 84, 83, 81, 79] }, reg: { bpm: 150, bass: [45, 45, 57, 45, 43, 43, 55, 43, 41, 41, 53, 41, 43, 43, 55, 47], lead: [69, 0, 72, 0, 76, 0, 72, 74, 0, 72, 0, 69, 67, 0, 69, 0] }, rt: { bpm: 140, bass: [40, 40, 52, 40, 43, 43, 55, 43, 45, 45, 57, 45, 43, 43, 55, 47], lead: [64, 0, 67, 0, 71, 0, 67, 69, 0, 67, 0, 64, 62, 0, 64, 0] } };
  function music(kind) {
    if (musicKind === kind) return; musicKind = kind; clearInterval(musicT); musicT = 0; musicStep = 0; if (!kind) return;
    const s = SONGS[kind], ms = 60000 / s.bpm / 4;
    musicT = setInterval(() => { const i = musicStep++ % 16, b = s.bass[i], l = s.lead[i]; if (b && i % 2 === 0) tone({ freq: N(b), type: 'triangle', dur: ms / 1000 * 1.8, vol: 0.07 }); if (l) tone({ freq: N(l), type: 'square', dur: ms / 1000 * 0.9, vol: 0.025 }); if (i % 4 === 0) noise({ dur: 0.05, vol: 0.05, filter: 'highpass', freq: 7000 }); }, ms);
  }

  /* ───────── 画面 ───────── */
  const W = 560, H = 640;
  const RW = { x: 112, y: 256, w: 336, h: 210 }, CELL = 70, REELW = 112;   // リールの窓（3リール×3段）
  const LCDR = { x: 60, y: 40, w: 440, h: 190 };
  const LAMP = { x: 62, y: 360, r: 36 };
  const STOPS = [0, 1, 2].map(i => ({ x: RW.x + REELW * i + REELW / 2, y: 548, r: 28 }));
  const LEVER = { x: 66, y: 560, r: 26 };
  const CSS = `
#sl-ov{position:fixed;inset:0;z-index:9600;background:radial-gradient(ellipse at 50% 0%,#2a1640,#08040f 70%);color:#eef;display:flex;align-items:center;justify-content:center;opacity:0;transition:opacity .25s;user-select:none}
#sl-ov.on{opacity:1}
#sl-ov .x{position:absolute;top:14px;right:16px;width:40px;height:40px;border-radius:50%;border:1px solid #5a3a7a;background:#1a0f2a;color:#e0d0ff;font-size:18px;cursor:pointer;z-index:5}
#sl-ov .ttl{position:absolute;top:14px;left:0;right:0;text-align:center;font-size:22px;font-weight:900;letter-spacing:.12em;color:#ffd56a;text-shadow:0 0 12px rgba(255,200,90,.5);pointer-events:none}
#sl-ov .wrap{display:flex;gap:22px;align-items:center;margin-top:24px}
#sl-ov canvas.main{height:min(84vh,1200px,calc((100vw - 310px) * ${H} / ${W}));aspect-ratio:${W}/${H};display:block;touch-action:none}
#sl-ov .side{width:240px;display:flex;flex-direction:column;gap:10px;max-height:calc(calc(100vh / var(--z, 1)) - 70px);overflow-y:auto;overflow-x:hidden;scrollbar-width:thin;padding-right:2px}
#sl-ov .side>*{flex-shrink:0}
@media (max-height:860px){#sl-ov .side{gap:7px}#sl-ov .card{padding:7px 12px}#sl-ov .big{font-size:25px}#sl-ov .help{display:none}}
#sl-ov .card{background:linear-gradient(180deg,#24143a,#140a22);border:1px solid #5a3a7a;border-radius:14px;padding:10px 14px;text-align:center}
#sl-ov .card small{color:#b8a0d8;font-size:12px}
#sl-ov .big{font-size:30px;font-weight:900;line-height:1.15}
#sl-ov .prob b{color:#ffd56a;font-size:15px}
#sl-ov .rt{display:none;background:linear-gradient(90deg,#5a0a18,#b8283a);border-color:#ff5a6a;font-weight:900;box-shadow:0 0 18px rgba(255,60,80,.5)}
#sl-ov .rt.on{display:block}
#sl-ov .rec{display:none;background:linear-gradient(180deg,#2a1e08,#120c02);border-color:#c8962f}
#sl-ov .rec.on{display:block}#sl-ov .rec b{color:#ffd56a;font-size:17px}
#sl-ov .btn{padding:9px;border-radius:12px;border:1px solid #5a3a7a;background:#1a0f2a;color:#e8dcff;font:inherit;font-weight:800;font-size:13px;cursor:pointer}
#sl-ov .help{font-size:11.5px;color:#a890c8;line-height:1.6}
#sl-ov .panel{position:absolute;inset:0;z-index:6;background:rgba(6,3,14,.88);display:flex;align-items:center;justify-content:center}
#sl-ov .panel .bx{width:min(760px,94vw);max-height:88vh;overflow:auto;background:linear-gradient(180deg,#221338,#120a20);border:1px solid #6a4a9a;border-radius:18px;padding:22px 26px;line-height:1.7;font-size:14px}
#sl-ov .panel h3{margin:0 0 4px;font-size:22px;color:#ffd56a}#sl-ov .panel h4{margin:16px 0 6px;font-size:16px;color:#ffd56a;border-bottom:1px solid #4a2a6a;padding-bottom:3px}
#sl-ov .panel table{width:100%;border-collapse:collapse;font-size:13.5px}#sl-ov .panel td,#sl-ov .panel th{border-bottom:1px solid #3a2258;padding:5px 6px;text-align:left}
#sl-ov .panel th{color:#b8a0d8}#sl-ov .panel .n{text-align:right;white-space:nowrap}#sl-ov .panel td.n{font-weight:800}#sl-ov .panel .note{color:#b8a0d8;font-size:12px}
#sl-ov .panel .cl{position:sticky;top:0;float:right;width:36px;height:36px;border-radius:50%;border:1px solid #6a4a9a;background:#1a0f2a;color:#e0d0ff;font-size:16px;cursor:pointer}
#sl-ov .res{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(6,3,14,.7);z-index:5;cursor:pointer}
#sl-ov .res .bx{position:relative;background:linear-gradient(180deg,#2a0c18,#10040a);border:3px solid #d8b04a;border-radius:20px;padding:22px 30px;text-align:center;box-shadow:0 0 40px rgba(255,190,80,.5);animation:slPop .35s ease-out}
@keyframes slPop{from{transform:scale(.6);opacity:0}to{transform:scale(1);opacity:1}}
#sl-ov .res button{margin:12px 6px 0;padding:10px 18px;border-radius:999px;border:1px solid #6a4a9a;background:#2a1640;color:#fff;font:inherit;font-weight:800;cursor:pointer}
#sl-ov .res button.pri{background:linear-gradient(90deg,#a35bff,#ff5b9a);border-color:transparent}
@media (min-height:1000px) and (min-width:1500px){#sl-ov .side{zoom:1.22}}
@media (min-height:1300px) and (min-width:2000px){#sl-ov .side{zoom:1.5}}
@media (max-height:660px){#sl-ov .side{gap:6px}#sl-ov .card{padding:6px 10px}#sl-ov .big{font-size:21px}}
@media (max-width:820px){#sl-ov{align-items:flex-start;overflow-y:auto}#sl-ov .wrap{flex-direction:column;gap:8px;margin:60px 0 20px}#sl-ov .side{max-height:none;overflow:visible}#sl-ov canvas.main{height:min(60vh,540px)}#sl-ov .side{width:min(92vw,560px);flex-direction:row;flex-wrap:wrap}#sl-ov .side>*{flex:1 1 40%}#sl-ov .help{display:none}}

@media (orientation:landscape) and (max-height:500px){#sl-ov{align-items:center;overflow:hidden}#sl-ov .ttl{font-size:14px;top:6px}#sl-ov .wrap{flex-direction:row;gap:12px;margin:22px 0 0}#sl-ov canvas.main{height:min(calc(calc(100vh / var(--z, 1)) - 34px),calc((100vw - 250px) * ${H} / ${W}))}#sl-ov .side{width:220px;max-height:calc(calc(100vh / var(--z, 1)) - 34px);overflow-y:auto;flex-direction:column;flex-wrap:nowrap;gap:6px}#sl-ov .side>*{flex:0 0 auto}#sl-ov .help{display:none}}
`;
  let ov = null, S = null;
  const calm = () => document.documentElement.classList.contains('lw-calm');
  const fmt = n => Number(n).toLocaleString('ja-JP');
  function open() {
    if (ov) return;
    if (!document.getElementById('sl-css')) { const s = document.createElement('style'); s.id = 'sl-css'; s.textContent = CSS; document.head.appendChild(s); }
    ov = document.createElement('div'); ov.id = 'sl-ov';
    ov.innerHTML = `<button class="x" aria-label="閉じる">✕</button><div class="ttl">🎰 人狼スロット</div>
      <div class="wrap"><canvas class="main"></canvas><div class="side">
        <div class="card prob" id="sl-prob"><small>ボーナス確率</small><div>BIG <b>${P_TEXT.BIG}</b> ／ REG <b>${P_TEXT.REG}</b></div><div style="font-size:12px;color:#d8c8f0">合算 <b>${P_TEXT.SUM}</b></div></div>
        <div class="card"><small>持ちメダル</small><div class="big"><span id="sl-med">0</span><span style="font-size:15px"> 枚</span></div><small id="sl-sub"></small></div>
        <div class="card rt" id="sl-rt">🌕 ブラッドムーンRT<br><span style="font-size:22px" id="sl-rtl"></span><br><span style="font-size:11.5px;font-weight:600">リプレイ多め・ボーナス ${P_TEXT_RT}！</span></div>
        <div class="card"><small>📊 データ</small><div style="font-size:13px"><b id="sl-g" style="color:#9fe8ff">0</b>G ／ BIG <b id="sl-nb" style="color:#ffd56a">0</b> ／ REG <b id="sl-nr" style="color:#ffd56a">0</b> <button class="btn" id="sl-dbtn" style="padding:2px 8px;font-size:11.5px">くわしく</button></div></div>
        <div class="card rec" id="sl-rec"><small>🏆 この台での最高記録</small><div style="font-size:13px">最高 <b id="sl-bren">0</b>連 ／ 最高TOTAL <b id="sl-btot">+0</b>枚</div></div>
        <button class="btn" id="sl-man">📖 説明書（スペック・期待度）</button>
        <div class="help">スペース／エンター：レバー→STOP→STOP→STOP（連打でOK）<br>1・2・3 キー（←↓→）：好きなリールを止める<br>WOLFランプが光ったら 🐺 をねらえ！<br>Esc または ✕ で閉じる</div>
      </div></div>`;
    document.body.appendChild(ov); requestAnimationFrame(() => ov && ov.classList.add('on'));
    ov.querySelector('.x').onclick = close;
    audio(); start();
  }
  function close() { if (!ov) return; if (S) S.stop(); S = null; music(null); const o = ov; ov = null; o.classList.remove('on'); setTimeout(() => o.remove(), 260); }

  function start(carry) {
    if (S) S.stop();
    const cv = ov.querySelector('canvas.main'), dpr = Math.min(3, Math.max(1, (window.devicePixelRatio || 1) * Math.max(1, (ov.querySelector('canvas.main').getBoundingClientRect().height || 0) / H)));
    cv.width = W * dpr; cv.height = H * dpr; const c = cv.getContext('2d'); c.scale(dpr, dpr);
    const $ = id => ov.querySelector('#' + id);
    const st = {
      medals: START_MEDALS, best: START_MEDALS, games: 0, since: 0, nBig: 0, nReg: 0, refills: 0,
      reels: [0, 1, 2].map(i => ({ pos: Math.floor(Math.random() * N21), spin: false, target: null, stopped: true })),
      phase: 'idle', flag: null, pending: null, lamp: false, replay: false, credit: 0, pay: 0, payShow: 0,
      bonus: null, rt: 0, rush: null, bestRen: 0, bestTot: 0, hist: [], slump: [],
      fx: [], coins: [], flash: 0, shake: 0, dark: 0, cut: null, freeze: null, t: 0, raf: 0, lastT: performance.now(), leverT: 0, msg: null, over: false,
    };
    S = st; if (carry) Object.assign(st, carry);
    const ui = () => {
      $('sl-med').textContent = fmt(st.medals); $('sl-g').textContent = st.since; $('sl-nb').textContent = st.nBig; $('sl-nr').textContent = st.nReg;
      $('sl-sub').textContent = `${st.games}G${st.refills ? ` ／ 補充${st.refills}回` : ''}`;
      $('sl-rt').classList.toggle('on', st.rt > 0 && !st.bonus); $('sl-rtl').textContent = `残り ${st.rt} G`;
      if (st.bestRen) { $('sl-bren').textContent = st.bestRen; $('sl-btot').textContent = '+' + fmt(st.bestTot); $('sl-rec').classList.add('on'); }
    };
    $('sl-man').onclick = openManual; $('sl-dbtn').onclick = openData;
    // 入力
    const kd = e => {
      if (!ov) return;
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); const p = ov.querySelector('.panel'); if (p) p.remove(); else close(); return; }
      if (ov.querySelector('.panel') || ov.querySelector('.res')) return;
      if (e.repeat) return;
      if (e.code === 'Space' || e.key === 'Enter') { e.preventDefault(); action(); }
      else if (e.key === '1' || e.key === 'ArrowLeft' || e.key === 'z') { e.preventDefault(); stopReel(0); }
      else if (e.key === '2' || e.key === 'ArrowDown' || e.key === 'x') { e.preventDefault(); stopReel(1); }
      else if (e.key === '3' || e.key === 'ArrowRight' || e.key === 'c') { e.preventDefault(); stopReel(2); }
    };
    document.addEventListener('keydown', kd, true);
    const cvDown = e => {
      audio(); const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) * W / r.width, y = (e.clientY - r.top) * H / r.height;
      for (let i = 0; i < 3; i++) if (Math.hypot(x - STOPS[i].x, y - STOPS[i].y) < STOPS[i].r + 6) return stopReel(i);
      if (Math.hypot(x - LEVER.x, y - LEVER.y) < LEVER.r + 12 || (x < 140 && y > 480)) return action();
      if (y > RW.y && y < RW.y + RW.h) action();
    };
    cv.addEventListener('pointerdown', cvDown);
    st.stop = () => { cancelAnimationFrame(st.raf); document.removeEventListener('keydown', kd, true); music(null); };

    /* ── 1ゲームの流れ ── */
    function action() {
      if (st.over || st.freeze) return;
      if (st.phase === 'idle') return lever();
      if (st.phase === 'spin') { const i = st.reels.findIndex(r => r.spin && r.target == null); if (i >= 0) stopReel(i); }
    }
    function lever() {
      if (!st.replay && !st.bonus && st.medals < 3) return gameOver();
      if (performance.now() - st.leverT < 380) return;   // ウェイト
      if (st.bonus && st.bonus.paid >= st.bonus.target) return;
      st.leverT = performance.now();
      if (st.replay) st.replay = false; else { st.medals -= 3; SND.bet(); }
      st.games++; st.since++; st.pay = 0; st.payShow = 0; st.msg = null;
      if (st.rt > 0 && !st.bonus) st.rt--;
      st.slump.push(st.medals); if (st.slump.length > 1500) st.slump.splice(0, st.slump.length - 1500);
      // 抽選（ボーナス持ち越し中は、ボーナスの抽選はしない）
      let f = st.bonus ? { small: null, bonus: null } : lottery(st.rt > 0);
      if (st.pending && f.bonus) f.bonus = null;
      const newBonus = !st.pending && f.bonus;
      if (newBonus) { st.pending = f.bonus; st.pendingLamp = Math.random() < PRE_LAMP ? 'pre' : 'post'; }
      st.flag = f;
      // 予告
      const kind = newBonus ? 'bonus' : f.small === 'fox' ? 'fox' : f.small === 'cherry' ? 'cherry' : 'none';
      if (!st.bonus) {
        if (newBonus === 'BIG' && (f.freeze || Math.random() < FREEZE)) return startFreeze();
        if (Math.random() < YK.lever[kind]) { SND.leverSp(); st.shake = 12; } else SND.lever();
        if (Math.random() < YK.dark[kind]) { st.dark = 1; SND.dark(); }
        if (Math.random() < YK.cut[kind]) { const col = kind === 'bonus' ? (Math.random() < 0.5 ? 'gold' : 'red') : Math.random() < 0.85 ? 'green' : 'red'; st.cut = { col, t0: performance.now() }; SND.cut(col); }
        if (newBonus && st.pendingLamp === 'pre') lightLamp();
      } else SND.lever();
      st.reels.forEach(r => { r.spin = true; r.target = null; r.stopped = false; });
      st.phase = 'spin'; SND.spin(); ui();
    }
    function startFreeze() {
      st.freeze = { t0: performance.now() }; SND.freeze(); st.dark = 1;
      st.reels.forEach(r => { r.spin = false; r.stopped = false; r.target = null; });
      st.phase = 'freeze'; ui();
      setTimeout(() => {
        if (S !== st) return;
        // ゆっくり回って、🐺 がそろって止まる
        st.reels.forEach((r, i) => { r.slow = true; r.spin = true; r.target = null; setTimeout(() => { if (S !== st) return; r.target = alignIdx(i, r.pos, 'W', true); }, 900 + i * 500); });
        st.phase = 'spin'; st.freezeSpin = true;
      }, 2400);
    }
    function lightLamp() { if (st.lamp) return; st.lamp = true; SND.lamp(); st.flash = 0.6; addFx(LAMP.x + 60, LAMP.y - 50, 'ペカッ!!', '#ffd56a', true); }
    function alignIdx(i, pos, sym, forceAny) {
      const base = Math.floor(pos) + 1; const strip = STRIPS[i];
      for (let d = 0; d <= (forceAny ? N21 : SLIP); d++) if (strip[(base + d) % N21] === sym) return base + d;
      return null;
    }
    // すべり制御：止める位置を、いま見えている所から最大4コマ先までで決める
    function stopReel(i) {
      const r = st.reels[i]; if (st.phase !== 'spin' || !r.spin || r.target != null || st.freezeSpin) return;
      const base = Math.floor(r.pos) + 1, strip = STRIPS[i], f = st.flag || {};
      const stoppedSyms = st.reels.map((rr, k) => k === i ? null : rr.target != null ? strip0(k, rr.target) : (rr.stopped ? strip0(k, rr.pos | 0) : null));
      const bonusSym = st.pending === 'BIG' ? 'W' : st.pending === 'REG' ? 'M' : null;
      let want = null;
      if (st.bonus) want = 'S';
      else if (f.small === 'replay') want = 'R';
      else if (f.small === 'bell') want = 'S';
      else if (f.small === 'fox') want = 'F';
      else if (f.small === 'cherry') want = i === 0 ? 'C' : null;
      else if (bonusSym) want = (stoppedSyms.every((s2, k) => k === i || s2 == null || s2 === bonusSym)) ? bonusSym : null;
      const ok = sym => {
        // ほかの役がうっかりそろわないように
        if (i === 0 && sym === 'C' && f.small !== 'cherry') return false;
        const line = stoppedSyms.slice(); line[i] = sym;
        if (line.every(s2 => s2 != null)) { const tri = line[0] === line[1] && line[1] === line[2]; if (tri && !(sym === want)) return false; }
        return true;
      };
      let pick = null;
      if (want) for (let d = 0; d <= SLIP; d++) if (strip[(base + d) % N21] === want && ok(want)) { pick = base + d; break; }
      if (pick == null) for (let d = 0; d <= SLIP; d++) { const sym = strip[(base + d) % N21]; if (ok(sym) && sym !== want) { pick = base + d; break; } }
      if (pick == null) pick = base;
      r.target = pick; SND.stop();
    }
    const strip0 = (k, idx) => STRIPS[k][((idx % N21) + N21) % N21];
    function onAllStopped() {
      const line = [0, 1, 2].map(k => strip0(k, st.reels[k].pos | 0));
      const f = st.flag || {};
      st.freezeSpin = false; st.freeze = null;
      let got = 0, txtMsg = null;
      if (st.bonus) { got = PAY.bonusGame; }
      else if (line[0] === 'W' && line[1] === 'W' && line[2] === 'W') return startBonus('BIG');
      else if (line[0] === 'M' && line[1] === 'M' && line[2] === 'M') return startBonus('REG');
      else if (line.every(s2 => s2 === 'R')) { st.replay = true; SND.replay(); txtMsg = 'REPLAY'; }
      else if (line.every(s2 => s2 === 'S')) { got = PAY.bell; txtMsg = '聖女'; }
      else if (line.every(s2 => s2 === 'F')) { got = PAY.fox; txtMsg = '妖狐!'; }
      else if (line[0] === 'C') { got = PAY.cherry; SND.cherry(); txtMsg = '占い師'; }
      if (st.pending && !st.lamp && st.pendingLamp === 'post') setTimeout(() => { if (S === st) lightLamp(); }, 250);
      if (got) payout(got, txtMsg);
      if (st.bonus) {
        st.bonus.paid += got; if (st.rush) st.rush.total += got;
        st.bonus.games++;
        if (st.bonus.paid >= st.bonus.target) setTimeout(() => endBonus(), 500);
      }
      if (!st.bonus && st.rt === 0 && st.rush && st.rtOn && !st.pending) endRush();
      st.phase = 'idle'; ui();
    }
    function payout(n, label) {
      st.pay = n; st.medals += n; if (st.medals > st.best) st.best = st.medals;
      for (let i = 0; i < Math.min(n, 15); i++) SND.coin(i);
      for (let i = 0; i < Math.min(n, 15); i++) st.coins.push({ x: W - 70 + Math.random() * 20, y: 470, vx: (Math.random() - 0.5) * 4, vy: -3 - Math.random() * 4, life: 70 });
      if (label) st.msg = { t: label, n, t0: performance.now() };
      ui();
    }
    /* ── ボーナス・RT ── */
    function startBonus(type) {
      const inRT = st.rt > 0 || !!st.rtOn;
      st.pending = null; st.lamp = false; st.flag = null;
      st.bonus = { type, paid: 0, target: type === 'BIG' ? BIG_GET : REG_GET, games: 0, t0: performance.now(), fromRT: inRT };
      st.hist.unshift({ n: st.since, type, rt: inRT }); if (st.hist.length > 20) st.hist.pop(); st.since = 0;
      if (type === 'BIG') st.nBig++; else st.nReg++;
      if (!inRT && type === 'BIG') st.rush = { count: 1, total: 0, big: 1, reg: 0 };
      else if (inRT && st.rush) { st.rush.count++; st.rush[type === 'BIG' ? 'big' : 'reg']++; }
      st.rt = 0; st.rtOn = false;
      st.flash = 1.2; st.shake = 20; burst(type === 'BIG' ? 120 : 50);
      if (type === 'BIG') SND.big(); else SND.reg();
      setTimeout(() => music(type === 'BIG' ? 'big' : 'reg'), 2200);
      st.phase = 'idle'; ui();
    }
    function endBonus() {
      const b = st.bonus; if (!b) return; st.bonus = null;
      SND.end(); st.msg = { t: `${b.type} 終了`, n: b.paid, t0: performance.now(), big: true };
      const toRT = b.type === 'BIG' || b.fromRT;   // 普段のBIG、またはRT中のボーナスなら RT へ
      if (toRT) { st.rt = RT_GAMES; st.rtOn = true; music('rt'); addFx(W / 2, LCDR.y + LCDR.h + 16, `ブラッドムーンRT ${RT_GAMES}G!!`, '#ff6a7a', true); }
      else music(null);
      ui();
    }
    function endRush() {
      st.rtOn = false; const r = st.rush; st.rush = null; music(null);
      addFx(W / 2, LCDR.y + LCDR.h + 16, 'RT終了…', '#ccd', true);
      if (r) setTimeout(() => showRushResult(r), 700);
    }
    function showRushResult(r) {
      const isBest = r.count > st.bestRen || (r.count === st.bestRen && r.total > st.bestTot);
      st.bestRen = Math.max(st.bestRen, r.count); st.bestTot = Math.max(st.bestTot, r.total); ui();
      const el = document.createElement('div'); el.className = 'res';
      const title = r.count >= 10 ? '🌕 満月の覇者' : r.count >= 5 ? '⚔️ 騎士の守り' : r.count >= 3 ? '🔮 占い師の予言' : r.count >= 2 ? '🏘️ 村人の意地' : '';
      el.innerHTML = `<div class="bx">${isBest && r.count >= 2 ? '<div style="position:absolute;right:-14px;top:-16px;transform:rotate(10deg);background:linear-gradient(135deg,#ff3a4a,#ffb800);font-weight:900;padding:6px 12px;border-radius:10px;border:2px solid #fff">最高記録 更新!!</div>' : ''}
        <div style="letter-spacing:.35em;color:#e8c46a;font-weight:900">RT RESULT</div><div style="font-size:20px;font-weight:900;color:#ffe48a">🌕 ブラッドムーンRT 終了</div>
        <div style="font-size:80px;font-weight:900;line-height:1;-webkit-text-stroke:3px #a8000a;text-shadow:0 0 20px #ff4a00">${r.count}<span style="font-size:36px">連</span></div>
        <div style="font-size:28px;font-weight:900;color:#ffd56a">TOTAL +${fmt(r.total)}枚</div><div style="color:#ffe0c0">🐺 BIG × ${r.big} ／ 🌕 REG × ${r.reg}</div>
        ${title ? `<div style="display:inline-block;margin-top:8px;padding:5px 16px;border-radius:999px;background:linear-gradient(90deg,#5a1a8a,#a83a5a);font-weight:900">称号：${title}</div>` : ''}
        <div style="font-size:11px;color:#a89ab8;margin-top:8px">クリックで閉じる</div></div>`;
      ov.appendChild(el); if (isBest && r.count >= 2) { burst(80); SND.rainbow(); } else SND.reg();
      const t = setTimeout(() => el.remove(), 7000); el.addEventListener('pointerdown', () => { clearTimeout(t); el.remove(); });
    }
    function gameOver() {
      st.over = true; SND.lose(); music(null);
      const el = document.createElement('div'); el.className = 'res';
      el.innerHTML = `<div class="bx"><div style="color:#b8a0d8">🎰 人狼スロット</div><div style="font-size:28px;font-weight:900;margin:8px 0">メダルがなくなった…</div>
        <div style="color:#ffd56a">最高 ${fmt(st.best)}枚 ／ BIG ${st.nBig}回 ／ REG ${st.nReg}回 ／ ${st.games}G</div>
        <div><button class="pri" data-a="cont">続きから（記録はそのまま・${START_MEDALS}枚補充）</button><button data-a="again">最初から</button><button data-a="close">やめる</button></div></div>`;
      ov.appendChild(el);
      el.querySelector('[data-a=cont]').onclick = () => { el.remove(); start({ games: st.games, nBig: st.nBig, nReg: st.nReg, best: st.best, bestRen: st.bestRen, bestTot: st.bestTot, refills: st.refills + 1, hist: st.hist, slump: st.slump }); };
      el.querySelector('[data-a=again]').onclick = () => { el.remove(); start(); };
      el.querySelector('[data-a=close]').onclick = () => close();
    }
    /* ── パネル（説明書・データ） ── */
    function panel(html) { const el = document.createElement('div'); el.className = 'panel'; el.innerHTML = `<div class="bx"><button class="cl" aria-label="閉じる">✕</button>${html}</div>`; ov.appendChild(el); el.querySelector('.cl').onclick = () => el.remove(); el.addEventListener('pointerdown', e => { if (e.target === el) el.remove(); }); return el; }
    function openManual() {
      const o = odds(), pct = v => (v * 100 >= 10 ? Math.round(v * 100) : (v * 100).toFixed(1)) + '%', per = v => '約1/' + Math.round(1 / v);
      const row = (a, b, c2) => `<tr><td>${a}</td><td class="n">${b}</td>${c2 != null ? `<td class="n">${c2}</td>` : ''}</tr>`;
      const YN = { dark: '🌑 リール消灯', lever: '🔊 特殊レバー音（ガコッ）', cut: '⚡ 液晶カットイン' };
      panel(`<h3>📖 人狼スロット 説明書</h3><div class="note">数字はゲームの中の抽選の表から計算した値です。</div>
        <h4>🎰 スペック</h4><table>${row('BIG（🐺🐺🐺）', `${P_TEXT.BIG}・約${BIG_GET}枚`)}${row('REG（🌕🌕🌕）', `${P_TEXT.REG}・約${REG_GET}枚`)}${row('ボーナス合算', P_TEXT.SUM)}
          ${row('ブラッドムーンRT', `${RT_GAMES}G・ボーナス ${P_TEXT_RT}・継続率 約${pct(RT_CONT)}`)}${row('最初のメダル', START_MEDALS + '枚（1ゲーム3枚）')}${row('ボーナスなしの払い戻し（小役だけ）', '約' + pct(o.base))}</table>
        <h4>🎯 小役（中段の1ライン）</h4><table><tr><th>役</th><th class="n">確率</th><th class="n">払い出し</th></tr>
          ${row('🏘️🏘️🏘️ リプレイ', '約1/' + (1 / P_NORMAL.replay).toFixed(1), '次のゲームが無料')}${row('👸👸👸 聖女', '約1/' + Math.round(1 / P_NORMAL.bell), PAY.bell + '枚')}
          ${row('🦊🦊🦊 妖狐', '約1/' + Math.round(1 / P_NORMAL.fox), PAY.fox + '枚')}${row('🔮 占い師（左リール）', '約1/' + Math.round(1 / P_NORMAL.cherry), PAY.cherry + '枚')}</table>
        <h4>🕹️ 遊び方</h4><div>・スペース／エンターでレバー。続けて押すと STOP が左から順に止まる（1・2・3キーやクリックで好きな順に止めてもOK）。<br>
        ・レバーを引いた瞬間に役が決まる（内部抽選）。STOP を押した所から<b>最大${SLIP}コマすべって</b>役がそろう。リプレイと聖女はどこで押してもそろう。<br>
        ・ボーナスが成立すると <b>WOLFランプ</b>が光る（レバーで光る先告知 ${pct(PRE_LAMP)}／3つ目を止めたあとの後告知）。光ったら 🐺（BIG）か 🌕（REG）を<b>目押し</b>でそろえよう。そろうまで持ち越し。ランプが光っている間は、リールの 🐺🌕 が光って見える。<br>
        ・BIG中・REG中は毎ゲーム ${PAY.bonusGame}枚。BIGは約${BIG_GET}枚、REGは約${REG_GET}枚で終わり。</div>
        <h4>⚡ 予告（レバーのとき）</h4><table><tr><th>予告</th><th class="n">ボーナス期待度</th><th class="n">出やすさ</th></tr>${Object.keys(YK).map(k => row(YN[k], pct(o.yk[k].exp), per(o.yk[k].freq) + 'G')).join('')}</table>
        <div class="note">カットインは金色なら熱い。🐺が2つそろうとテンパイ音。<b>フリーズ</b>（真っ暗になってリールがゆっくり回る）は BIG 確定のプレミア（BIGの約${pct(FREEZE)}）。</div>
        <h4>🌕 ブラッドムーンRT</h4><div>普段の BIG のあとに ${RT_GAMES}G。リプレイが約1/${(1 / P_RT.replay).toFixed(1)}でメダルが減りにくく、ボーナスが ${P_TEXT_RT} で当たる。RT中にボーナスを引けば（約${pct(RT_CONT)}）、終わったあとにもう一度 RT ${RT_GAMES}G。何連したかと増えたメダルは RT RESULT に出る。</div>
        <div class="note" style="margin-top:12px">お金は使いません（ゲームの中のメダルだけ）。Esc または ✕ で閉じる。</div>`);
    }
    function openData() {
      const hist = st.hist.slice(0, 14).map(h => `<span style="display:inline-block;margin:2px;padding:3px 8px;border-radius:8px;font-size:12px;font-weight:800;background:${h.type === 'BIG' ? 'linear-gradient(180deg,#8a1020,#4a0410)' : '#2a3a7a'};${h.rt ? 'outline:2px solid #ffd56a' : ''}">${h.type === 'BIG' ? '🐺 BIG' : '🌕 REG'} ${h.n}G</span>`).join('') || 'まだボーナスはありません';
      const el = panel(`<h3>📊 データカウンター</h3>
        <table>${['今のゲーム数', '総ゲーム数', 'BIG', 'REG', 'ボーナス合算', '最高メダル'].map((k, i) => `<tr><td>${k}</td><td class="n">${[st.since + 'G', st.games + 'G', st.nBig + '回', st.nReg + '回', (st.nBig + st.nReg) ? '1/' + Math.round(st.games / (st.nBig + st.nReg)) : '-', fmt(st.best) + '枚'][i]}</td></tr>`).join('')}</table>
        <h4>🕘 ボーナス履歴（新しい順）</h4><div>${hist}</div><div class="note">金のふちは RT 中のボーナス。数字は当たるまでのゲーム数。</div>
        <h4>📈 スランプグラフ（メダルの増え減り）</h4><canvas width="680" height="220" style="width:100%;height:auto;background:#0e0818;border-radius:10px;border:1px solid #3a2258"></canvas><div class="note">点線は最初の${START_MEDALS}枚。</div>`);
      const g = el.querySelector('canvas').getContext('2d'), d = st.slump.concat([st.medals]), W2 = 680, H2 = 220;
      const mx = Math.max(START_MEDALS + 200, ...d), mn = Math.min(0, ...d), X = i => 30 + i / Math.max(1, d.length - 1) * (W2 - 40), Y = v => H2 - 20 - (v - mn) / (mx - mn) * (H2 - 40);
      g.strokeStyle = '#3a2258'; for (let k = 0; k <= 4; k++) { const v = mn + (mx - mn) * k / 4; g.beginPath(); g.moveTo(30, Y(v)); g.lineTo(W2 - 10, Y(v)); g.stroke(); g.fillStyle = '#9a80c0'; g.font = '11px sans-serif'; g.fillText(Math.round(v), 2, Y(v) + 4); }
      g.setLineDash([5, 4]); g.strokeStyle = '#b8a0d8'; g.beginPath(); g.moveTo(30, Y(START_MEDALS)); g.lineTo(W2 - 10, Y(START_MEDALS)); g.stroke(); g.setLineDash([]);
      g.strokeStyle = '#ffd56a'; g.lineWidth = 2.5; g.beginPath(); d.forEach((v, i) => i ? g.lineTo(X(i), Y(v)) : g.moveTo(X(i), Y(v))); g.stroke();
    }
    /* ── 演出 ── */
    function addFx(x, y, t, col, big) { st.fx.push({ x, y, t, col, big, life: big ? 90 : 50 }); }
    function burst(n) { for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, v = 2 + Math.random() * 7; st.coins.push({ x: W / 2, y: RW.y + RW.h / 2, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 3, life: 100 + Math.random() * 50, conf: Math.random() < 0.5, hue: Math.random() * 360 }); } }

    /* ── 1コマ ── */
    function step(now) {
      st.t++;
      for (let i = 0; i < 3; i++) {
        const r = st.reels[i]; if (!r.spin) continue;
        const sp = r.slow ? 0.06 : 0.42;
        if (r.target != null) {
          // 目標のコマまで進んで止まる
          const remain = r.target - r.pos;
          if (remain <= sp) { r.pos = r.target % N21; r.spin = false; r.stopped = true; r.target = null; r.slow = false; afterStop(i); }
          else r.pos += Math.min(sp, Math.max(0.12, remain * 0.5));
        } else r.pos += sp;
        if (r.pos >= N21 * 4 && r.target == null) r.pos -= N21;
      }
      if (st.phase === 'spin' && st.reels.every(r => r.stopped && !r.spin)) onAllStopped();
      st.fx.forEach(f => { f.life--; f.y -= 0.5; }); st.fx = st.fx.filter(f => f.life > 0);
      st.coins.forEach(p => { p.vy += 0.2; p.x += p.vx; p.y += p.vy; p.life--; }); st.coins = st.coins.filter(p => p.life > 0 && p.y < H + 20);
      if (st.flash > 0) st.flash = Math.max(0, st.flash - 0.03);
      if (st.shake > 0) st.shake *= 0.88;
      if (st.dark > 0 && st.phase !== 'freeze') st.dark = Math.max(0, st.dark - 0.02);
      if (st.payShow < st.pay) st.payShow++;
    }
    function afterStop(i) {
      // テンパイ音：止まったリールの中段に 🐺 か 🌕 が2つ
      const line = st.reels.map((r, k) => r.stopped ? strip0(k, r.pos | 0) : null);
      const stoppedN = line.filter(s2 => s2 != null).length;
      if (stoppedN === 2 && !st.bonus) for (const sym of ['W', 'M']) if (line.filter(s2 => s2 === sym).length === 2) { SND.tenpai(); st.flash = 0.3; }
    }

    /* ── 描画 ── */
    const EMO = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
    function emoji(ch, x, y, size, alpha) { c.globalAlpha = alpha == null ? 1 : alpha; c.font = `${size}px ${EMO}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(ch, x, y); c.globalAlpha = 1; }
    function txt(s2, x, y, size, col, stroke, glow) { c.font = `900 ${size}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; if (glow) { c.shadowColor = glow; c.shadowBlur = calm() ? 6 : 18; } if (stroke) { c.lineWidth = Math.max(3, size / 8); c.strokeStyle = stroke; c.strokeText(s2, x, y); } c.fillStyle = col; c.fillText(s2, x, y); c.shadowBlur = 0; }
    function rr(x, y, w, h, r2) { c.beginPath(); c.roundRect ? c.roundRect(x, y, w, h, r2) : c.rect(x, y, w, h); }
    function seg(label, val, x, y, w, col) { c.fillStyle = '#0a0410'; rr(x, y, w, 36, 6); c.fill(); c.strokeStyle = '#4a2a6a'; c.lineWidth = 1.5; c.stroke(); c.font = '700 9px sans-serif'; c.fillStyle = '#9a80c0'; c.textAlign = 'left'; c.textBaseline = 'top'; c.fillText(label, x + 6, y + 3); c.font = '900 20px "Courier New",monospace'; c.fillStyle = col; c.textAlign = 'right'; c.textBaseline = 'bottom'; c.shadowColor = col; c.shadowBlur = 8; c.fillText(String(val), x + w - 6, y + 34); c.shadowBlur = 0; }
    function drawCabinet(now) {
      const inBonus = !!st.bonus, rt = st.rt > 0 && !st.bonus;
      const bg = c.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, inBonus ? '#4a1a08' : rt ? '#3a0814' : '#2a1640'); bg.addColorStop(1, '#0c0614');
      c.fillStyle = bg; rr(6, 6, W - 12, H - 12, 26); c.fill();
      // 枠のランプ（流れる光）
      const n = 36; for (let i = 0; i < n; i++) { const t2 = i / n, per = 2 * (W + H - 40); let d = t2 * per, x, y; if (d < W - 20) { x = 10 + d; y = 10; } else if ((d -= W - 20) < H - 20) { x = W - 10; y = 10 + d; } else if ((d -= H - 20) < W - 20) { x = W - 10 - d; y = H - 10; } else { d -= W - 20; x = 10; y = H - 10 - d; }
        const phase = (t2 * 6 - now / (inBonus ? 200 : rt ? 350 : 900)) % 1, on = phase < 0 ? phase + 1 : phase, b = Math.pow(1 - on, 3);
        const col = inBonus ? `hsl(${(now / 4 + i * 10) % 360},100%,${40 + b * 35}%)` : rt ? `rgba(255,${60 + b * 80},${80 + b * 40},${0.3 + b * 0.7})` : `rgba(255,${200},${120},${0.15 + b * 0.6})`;
        c.fillStyle = col; c.beginPath(); c.arc(x, y, 4, 0, 7); c.fill(); }
      c.strokeStyle = '#c8962f'; c.lineWidth = 4; rr(6, 6, W - 12, H - 12, 26); c.stroke();
      // 液晶
      drawLCD(now);
      // WOLFランプ
      const lit = st.lamp, pulse = lit ? 1 + Math.sin(now / 90) * 0.05 : 1;
      const lg = c.createRadialGradient(LAMP.x, LAMP.y, 4, LAMP.x, LAMP.y, LAMP.r * pulse);
      if (lit) { lg.addColorStop(0, '#fff6c0'); lg.addColorStop(0.5, '#ff3a4a'); lg.addColorStop(1, '#6a0010'); c.shadowColor = '#ff3a4a'; c.shadowBlur = calm() ? 10 : 40; }
      else { lg.addColorStop(0, '#3a2030'); lg.addColorStop(1, '#140810'); }
      c.fillStyle = lg; c.beginPath(); c.arc(LAMP.x, LAMP.y, LAMP.r * pulse, 0, 7); c.fill(); c.shadowBlur = 0;
      c.strokeStyle = '#c8962f'; c.lineWidth = 3; c.stroke();
      emoji('🐺', LAMP.x, LAMP.y - 4, 34, lit ? 1 : 0.25); txt('WOLF', LAMP.x, LAMP.y + 26, 10, lit ? '#fff' : '#6a5060');
      // リールの窓
      drawReels(now);
      // 右のメダル表示
      seg('CREDIT', Math.min(50, st.medals), 462, 270, 84, '#ff5a5a');
      seg('PAY', st.payShow, 462, 316, 84, '#ffd56a');
      seg(st.bonus ? 'BONUS' : st.rt > 0 ? 'RT' : 'GAME', st.bonus ? st.bonus.paid : st.rt > 0 ? st.rt : st.since, 462, 362, 84, st.bonus ? '#ffd56a' : '#9fe8ff');
      if (st.replay) txt('REPLAY', 504, 420, 13, '#3adc7a', 'rgba(0,0,0,.6)', '#3adc7a');
      // ボタン
      c.fillStyle = '#1a0c28'; rr(20, 488, W - 40, 130, 16); c.fill(); c.strokeStyle = '#4a2a6a'; c.lineWidth = 2; c.stroke();
      const lv = performance.now() - st.leverT < 150 ? 10 : 0;
      c.strokeStyle = '#ccc'; c.lineWidth = 8; c.beginPath(); c.moveTo(LEVER.x, LEVER.y + 30); c.lineTo(LEVER.x, LEVER.y - 22 + lv); c.stroke();
      const kg = c.createRadialGradient(LEVER.x - 6, LEVER.y - 30 + lv, 3, LEVER.x, LEVER.y - 24 + lv, 20); kg.addColorStop(0, '#ff9a9a'); kg.addColorStop(1, '#a01020');
      c.fillStyle = kg; c.beginPath(); c.arc(LEVER.x, LEVER.y - 24 + lv, 18, 0, 7); c.fill();
      txt('LEVER', LEVER.x, LEVER.y + 44, 9, '#b8a0d8');
      STOPS.forEach((b, i) => {
        const r = st.reels[i], active = st.phase === 'spin' && r.spin && r.target == null && !st.freezeSpin;
        const g2 = c.createRadialGradient(b.x - 6, b.y - 8, 3, b.x, b.y, b.r); g2.addColorStop(0, active ? '#ffd0e0' : '#5a4a6a'); g2.addColorStop(1, active ? '#c8285a' : '#2a1a3a');
        c.fillStyle = g2; c.shadowColor = active ? '#ff5a9a' : 'transparent'; c.shadowBlur = active ? 14 : 0; c.beginPath(); c.arc(b.x, b.y, b.r, 0, 7); c.fill(); c.shadowBlur = 0;
        txt('STOP', b.x, b.y, 11, active ? '#fff' : '#8a7a9a'); txt(String(i + 1), b.x, b.y + 42, 10, '#8a7a9a');
      });
      txt('MAX BET 3', 500, 560, 10, '#ffd56a');
    }
    function drawReels(now) {
      c.fillStyle = '#0a0410'; rr(RW.x - 10, RW.y - 10, RW.w + 20, RW.h + 20, 12); c.fill();
      for (let i = 0; i < 3; i++) {
        const r = st.reels[i], x0 = RW.x + REELW * i, base = Math.floor(r.pos), frac = r.pos - base;
        c.save(); c.beginPath(); c.rect(x0 + 3, RW.y, REELW - 6, RW.h); c.clip();
        const rg = c.createLinearGradient(0, RW.y, 0, RW.y + RW.h); rg.addColorStop(0, '#bdb6a8'); rg.addColorStop(0.18, '#fffaf0'); rg.addColorStop(0.82, '#fffaf0'); rg.addColorStop(1, '#bdb6a8');
        c.fillStyle = rg; c.fillRect(x0 + 3, RW.y, REELW - 6, RW.h);
        for (let k = -2; k <= 2; k++) {
          const idx = base + k, sym = strip0(i, idx), y = RW.y + RW.h / 2 - k * CELL + frac * CELL;
          const glow = st.lamp && (sym === 'W' || sym === 'M') && !r.stopped;
          if (glow) { c.fillStyle = 'rgba(255,60,80,.25)'; c.fillRect(x0 + 6, y - CELL / 2 + 4, REELW - 12, CELL - 8); }
          const blur = r.spin && !r.slow && r.target == null;
          if (blur) { c.save(); c.filter = 'blur(1.5px)'; }
          emoji(SYM[sym].e, x0 + REELW / 2, y, 46);
          if (blur) c.restore();
        }
        // 上下を暗く
        const sh = c.createLinearGradient(0, RW.y, 0, RW.y + RW.h); sh.addColorStop(0, 'rgba(0,0,0,.35)'); sh.addColorStop(0.25, 'rgba(0,0,0,0)'); sh.addColorStop(0.75, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.35)');
        c.fillStyle = sh; c.fillRect(x0, RW.y, REELW, RW.h);
        c.restore();
        c.strokeStyle = '#3a2a4a'; c.lineWidth = 2; c.strokeRect(x0 + 3, RW.y, REELW - 6, RW.h);
      }
      // ライン
      const ly = RW.y + RW.h / 2; c.strokeStyle = st.bonus ? `hsl(${(now / 4) % 360},100%,60%)` : 'rgba(255,60,80,.75)'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(RW.x - 8, ly); c.lineTo(RW.x + RW.w + 8, ly); c.stroke();
      // リール消灯・フリーズ
      const dk = calm() ? Math.min(0.6, st.dark) : st.dark; if (dk > 0) { c.fillStyle = `rgba(0,0,0,${0.85 * dk})`; c.fillRect(RW.x - 10, RW.y - 10, RW.w + 20, RW.h + 20); }
    }
    function drawLCD(now) {
      const L = LCDR, cx = L.x + L.w / 2, cy = L.y + L.h / 2;
      c.save(); rr(L.x, L.y, L.w, L.h, 14); c.clip();
      const b = st.bonus;
      if (st.phase === 'freeze' || (st.freezeSpin)) { c.fillStyle = '#000'; c.fillRect(L.x, L.y, L.w, L.h); const e2 = now - (st.freeze ? st.freeze.t0 : now); txt('……', cx, cy - 10, 40, `rgba(255,60,60,${0.5 + 0.5 * Math.sin(now / 200)})`); if (st.freezeSpin) txt('フリーズ', cx, cy + 40, 26, '#ff4a4a', null, '#f00'); }
      else if (b) {
        const g = c.createConicGradient ? c.createConicGradient(now / 400, cx, cy) : null; if (g) { ['#ff3a3a', '#ffb800', '#fff23a', '#3aff6a', '#3ad0ff', '#8a3aff', '#ff3ad0', '#ff3a3a'].forEach((col, i) => g.addColorStop(i / 7, col)); c.fillStyle = g; } else c.fillStyle = '#ffb800';
        c.fillRect(L.x, L.y, L.w, L.h); const w2 = c.createRadialGradient(cx, cy, 0, cx, cy, 240); w2.addColorStop(0, 'rgba(255,255,255,.85)'); w2.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = w2; c.fillRect(L.x, L.y, L.w, L.h);
        emoji(b.type === 'BIG' ? '🐺🐺🐺' : '🌕🌕🌕', cx, L.y + 46, 46);
        txt(b.type === 'BIG' ? 'BIG BONUS!!' : 'REGULAR BONUS', cx, cy + 10, b.type === 'BIG' ? 44 : 32, '#fff', '#a8000a', '#ffff00');
        txt(`${fmt(b.paid)} / ${b.target}枚`, cx, L.y + L.h - 22, 20, '#7a1000', 'rgba(255,255,255,.85)');
      } else {
        const rt = st.rt > 0;
        const g = c.createLinearGradient(0, L.y, 0, L.y + L.h); g.addColorStop(0, rt ? '#5a0a18' : '#141a4a'); g.addColorStop(1, rt ? '#1a0206' : '#2a1a4a'); c.fillStyle = g; c.fillRect(L.x, L.y, L.w, L.h);
        const mg = c.createRadialGradient(L.x + L.w - 70, L.y + 60, 6, L.x + L.w - 70, L.y + 60, 40); mg.addColorStop(0, rt ? '#ffb3a0' : '#fff6d0'); mg.addColorStop(1, rt ? '#c8283a' : '#ffd56a'); c.fillStyle = mg; c.shadowColor = rt ? '#f33' : '#ffd56a'; c.shadowBlur = 24; c.beginPath(); c.arc(L.x + L.w - 70, L.y + 60, 34, 0, 7); c.fill(); c.shadowBlur = 0;
        c.fillStyle = rt ? '#2a0408' : '#0e0a24'; c.beginPath(); c.ellipse(cx, L.y + L.h + 40, L.w * 0.7, 80, 0, Math.PI, 0); c.fill();
        emoji('🏘️', L.x + 60, L.y + L.h - 34, 34); emoji('🌲', L.x + 120, L.y + L.h - 36, 36); emoji('🌲', L.x + L.w - 130, L.y + L.h - 34, 32);
        if (rt) { txt('BLOOD MOON RT', cx - 40, L.y + 34, 24, '#fff', '#600', '#ff2a3a'); txt(`残り ${st.rt}G`, cx - 40, L.y + 68, 20, '#ffd56a', 'rgba(0,0,0,.7)'); if (st.rush) txt(`🔥 ${st.rush.count}連目  +${fmt(st.rush.total)}枚`, cx - 40, L.y + 98, 15, '#fff', 'rgba(0,0,0,.7)'); }
        else if (st.lamp) txt('🐺 か 🌕 をねらえ!!', cx - 30, L.y + 44, 22, '#fff', '#7a0010', '#ff3a4a');
        else { emoji('🐺', L.x + 70 + Math.sin(now / 700) * 10, L.y + 70, 40, 0.9); txt('人狼スロット', cx, L.y + 36, 22, '#ffd56a', 'rgba(0,0,0,.6)'); }
        // カットイン
        if (st.cut && now - st.cut.t0 < 1300) { const e2 = now - st.cut.t0, cc = { green: '#3adc7a', red: '#ff3a4a', gold: '#ffc400' }[st.cut.col], x = L.x + L.w - Math.min(1, e2 / 180) * L.w * 0.8;
          c.save(); c.translate(x, cy); c.transform(1, 0, -0.35, 1, 0, 0); const gg = c.createLinearGradient(-20, 0, L.w, 0); gg.addColorStop(0, cc); gg.addColorStop(1, 'rgba(0,0,0,.85)'); c.fillStyle = gg; c.fillRect(-20, -48, L.w, 96); c.restore();
          emoji('🐺', x + 44, cy, 80); txt(st.cut.col === 'gold' ? '今夜は…満月だ!!' : st.cut.col === 'red' ? '狼の気配…!' : '気のせいか…', Math.min(x + 190, L.x + L.w - 90), cy + 30, 17, '#fff', 'rgba(0,0,0,.8)', st.cut.col === 'gold' ? '#ffb800' : null); }
        // 役の表示
        if (st.msg && now - st.msg.t0 < 1600 && !st.msg.big) txt(`${st.msg.t}${st.msg.n ? `  +${st.msg.n}枚` : ''}`, cx, L.y + L.h - 22, 20, '#fff', 'rgba(0,0,0,.75)', '#ffd56a');
      }
      if (st.msg && st.msg.big && now - st.msg.t0 < 2600) { c.fillStyle = 'rgba(0,0,0,.6)'; c.fillRect(L.x, cy - 40, L.w, 80); txt(`${st.msg.t}  GET ${fmt(st.msg.n)}枚`, cx, cy, 30, '#ffd56a', '#5a2000', '#ffb800'); }
      c.restore();
      c.strokeStyle = '#c8962f'; c.lineWidth = 5; c.shadowColor = st.rt > 0 ? '#ff3a3a' : '#ffbe5a'; c.shadowBlur = calm() ? 4 : 16; rr(L.x, L.y, L.w, L.h, 14); c.stroke(); c.shadowBlur = 0;
    }
    function render(now) {
      c.save(); const sh = calm() ? st.shake * 0.25 : st.shake; if (sh > 0.5) c.translate((Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh);
      c.fillStyle = '#08040f'; c.fillRect(-20, -20, W + 40, H + 40);
      drawCabinet(now);
      for (const p of st.coins) { if (p.conf) { c.fillStyle = `hsl(${p.hue},90%,60%)`; c.fillRect(p.x, p.y, 6, 9); } else { const g = c.createRadialGradient(p.x - 2, p.y - 2, 1, p.x, p.y, 7); g.addColorStop(0, '#fff7c0'); g.addColorStop(1, '#b8860b'); c.fillStyle = g; c.beginPath(); c.arc(p.x, p.y, 7, 0, 7); c.fill(); } }
      st.fx.forEach(f => { c.globalAlpha = Math.min(1, f.life / 20); txt(f.t, f.x, f.y, f.big ? 24 : 15, f.col, 'rgba(0,0,0,.7)'); c.globalAlpha = 1; });
      c.restore();
      const fl = calm() ? Math.min(0.25, st.flash) : st.flash; if (fl > 0) { c.fillStyle = `rgba(255,250,220,${Math.min(0.85, fl)})`; c.fillRect(0, 0, W, H); }
    }
    function frame(now) {
      if (S !== st || !ov) return;
      let dt = now - st.lastT; st.lastT = now; if (dt > 100) dt = 100; st.acc = (st.acc || 0) + dt;
      while (st.acc >= 1000 / 60) { step(now); st.acc -= 1000 / 60; }
      render(now); st.raf = requestAnimationFrame(frame);
    }
    ui(); st.raf = requestAnimationFrame(frame);
  }

  window.Slot = { open, close, get isOpen() { return !!ov; }, _st: () => S, _test: { STRIPS, lottery, odds, RT_CONT } };
})();
