'use strict';
/* =====================================================================
 * LIFE WOLF 用 サウンド管理（BGM・効果音）
 *
 *  効果音 : ブラウザの Web Audio API でコードから合成する（音声ファイル不要）
 *  BGM    : public/audio/bgm/ に置いた音声ファイルを場面ごとに切り替えて流す
 *           ファイルが無い場面は無音のまま（エラーにはならない）
 *
 *  BGM の場面とファイル名（拡張子は mp3 / ogg / m4a / wav のどれでも可）
 *    lobby  … ロビー・待機画面      → lobby.mp3
 *    day    … 移動・イベント・能力・会議 → day.mp3
 *    vote   … 投票フェーズ          → vote.mp3
 *    night  … 人狼行動フェーズ      → night.mp3
 *    result … ゲーム終了画面        → result.mp3
 *
 *  トップページ・人狼ONLINE・LIFE WOLF の3ページで共通して使う。
 *    LwAudio.scene('lobby') … その場面のBGMを流す / LwAudio.scene(null) … BGMを止める
 *  ページを移動しても、同じ場面のBGMは続きから流れる（再生位置を sessionStorage に保存）。
 *  画面右下の🔊ボタン（音量・ミュート）もこのファイルが自動で表示する。
 *
 *  ブラウザの仕様で、最初にクリック／タップするまで音は出せない場合がある。
 *  （最初の操作で自動的に解禁して、その場面のBGMを流し始める）
 * ===================================================================== */
(function () {
  /* TOPページの中（iframe）で開かれた時は、TOPページ側の LwAudio をそのまま使う。
     → ページ移動なしでゲーム画面に切り替わるので、BGMが途切れず流れ続ける。 */
  try {
    if (window.parent !== window && window.parent.LwAudio && window.parent.LwAudio.hosting) {
      const host = window.parent.LwAudio;
      window.LwAudio = host;
      const un = () => host.unlock();
      ['pointerdown', 'keydown', 'touchstart', 'touchend', 'click'].forEach(ev =>
        document.addEventListener(ev, un, { passive: true }));
      // 「トップへ戻る」はページ移動ではなく、TOPページ側でゲーム画面を閉じる
      document.addEventListener('click', e => {
        const a = e.target.closest && e.target.closest('a[href="/"]');
        if (!a) return;
        e.preventDefault();
        window.parent.postMessage({ lwClose: true }, '*');
      });
      return;
    }
  } catch (e) { /* 別オリジン等：単独ページとして動く */ }
  const BGM_DIR  = 'audio/bgm/';
  const BGM_EXTS = ['mp3', 'ogg', 'm4a', 'wav'];
  const STORE_KEY = 'lwAudioSettings';

  const settings = { bgm: 0.35, sfx: 0.6, amb: 0.6, muted: false };   // amb：環境音（オープニング・第1夜）
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
    if (saved) {
      if (typeof saved.bgm === 'number')   settings.bgm   = Math.min(1, Math.max(0, saved.bgm));
      if (typeof saved.sfx === 'number')   settings.sfx   = Math.min(1, Math.max(0, saved.sfx));
      if (typeof saved.amb === 'number')   settings.amb   = Math.min(1, Math.max(0, saved.amb));
      if (typeof saved.muted === 'boolean') settings.muted = saved.muted;
    }
  } catch (e) { /* 保存が使えない環境では既定値のまま */ }
  function saveSettings() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(settings)); } catch (e) { /* 無視 */ }
  }

  /* ---------- AudioContext ---------- */
  let ctx = null, master = null, noiseBuf = null;
  function ensureCtx() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 1;
      master.connect(ctx.destination);
      // ホワイトノイズ（サイコロ・打撃音用）
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 1, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) { ctx = null; }
    if (ctx) setTimeout(loadHowl, 0);   // 遠吠えの素材を先に読み込んでおく
    return ctx;
  }
  function ready() {
    const c = ensureCtx();
    if (!c) return false;
    if (c.state === 'suspended') c.resume().catch(() => {});
    return c.state !== 'closed';
  }

  /* ---------- 効果音の部品 ---------- */
  /* 「BGMを再生しますか？」で「いいえ」を選んだタブでは、効果音も鳴らさない（🔊で効果音の音量を動かすと鳴るようになる） */
  function sfxOff() { try { return sessionStorage.getItem('lwSfxOff') === '1'; } catch (e) { return false; } }
  function setSfxOff(v) { try { if (v) sessionStorage.setItem('lwSfxOff', '1'); else sessionStorage.removeItem('lwSfxOff'); } catch (e) { /* 無視 */ } }
  /** 🎮 合言葉「8ビット」がオンか（マイページの設定。読むのは1秒に1回まで） */
  let _c8 = false, _c8At = 0;
  function chip8() { const n = Date.now(); if (n - _c8At > 1000) { _c8At = n; try { _c8 = !!(JSON.parse(localStorage.getItem('lwPrefs') || '{}').chip8); } catch (e) { _c8 = false; } } return _c8; }
  function sfxGain() { return (settings.muted || sfxOff()) ? 0 : settings.sfx; }
  function ambGain() { return (settings.muted || sfxOff()) ? 0 : settings.amb; }   // 環境音の音量（マイページで調整）

  /** 単音（周波数を滑らせられる） */
  function tone(opts) {
    if (!ready()) return;
    const { freq = 440, to = null, type = 'sine', start = 0, dur = 0.15, vol = 0.5, attack = 0.005 } = opts;
    const t0 = ctx.currentTime + start;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (to) osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t0 + dur);
    const v = vol * (opts.amb ? ambGain() : sfxGain());   // amb：環境音の音量で鳴らす
    if (!opts.amb && chip8()) osc.type = 'square';        // 🎮 合言葉「8ビット」：効果音をファミコン風の四角い波形に
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v), t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(master);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }

  /** ノイズ（フィルター付き） */
  /** 鐘の音：基音と、鐘らしい少しずれた倍音を重ねて、長く響かせる */
  function bell(f, start, vol, dur) {
    tone({ freq: f, type: 'sine', start, dur, vol, attack: 0.004 });
    tone({ freq: f * 2.76, type: 'sine', start, dur: dur * 0.55, vol: vol * 0.45, attack: 0.003 });
    tone({ freq: f * 5.4, type: 'sine', start, dur: dur * 0.3, vol: vol * 0.22, attack: 0.002 });
    tone({ freq: f * 0.5, type: 'sine', start, dur: dur * 1.2, vol: vol * 0.35, attack: 0.01 });
  }
  function noise(opts) {
    if (!ready() || !noiseBuf) return;
    const { start = 0, dur = 0.1, vol = 0.4, filter = 'bandpass', freq = 1500, q = 1, to = null } = opts;
    const t0 = ctx.currentTime + start;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = filter;
    f.frequency.setValueAtTime(freq, t0);
    if (to) f.frequency.exponentialRampToValueAtTime(Math.max(20, to), t0 + dur);
    f.Q.value = q;
    const g = ctx.createGain();
    const v = vol * sfxGain();
    g.gain.setValueAtTime(Math.max(0.0002, v), t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t0, Math.random() * 0.5, dur + 0.05);
  }

  /* 狼の遠吠え（効果音ラボ「オオカミの遠吠え」）。最初に鳴らす時に読み込んで使い回す。
   * 読み込めなかった場合は下の合成版で代用する。 */
  let howlBuf = null, howlLoading = false;
  function loadHowl() {
    if (howlBuf || howlLoading || !ctx) return;
    howlLoading = true;
    fetch('audio/sfx/howl.mp3').then(r => r.ok ? r.arrayBuffer() : Promise.reject(r.status))
      .then(ab => new Promise((res, rej) => ctx.decodeAudioData(ab, res, rej)))
      .then(buf => { howlBuf = buf; })
      .catch(() => {})
      .finally(() => { howlLoading = false; });
  }
  function howlFile(opts) {
    if (!ready()) return false;
    if (!howlBuf) { loadHowl(); return false; }
    const { vol = 0.35, pitch = 1, pan = 0 } = opts || {};
    const v = vol * sfxGain() * 2.4;   // 素材の音量に合わせて調整
    if (v <= 0) return true;
    const src = ctx.createBufferSource();
    src.buffer = howlBuf;
    src.playbackRate.value = pitch;      // 毎回少しだけ高さを変える
    const g = ctx.createGain(); g.gain.value = v;
    src.connect(g);
    let node = g;
    if (ctx.createStereoPanner) { const pn = ctx.createStereoPanner(); pn.pan.value = pan; g.connect(pn); node = pn; }
    node.connect(master);
    src.start();
    return true;
  }

  /** 狼の遠吠え（合成・素材が読み込めない時の代用）。。音程を 低→高→伸ばし→下降 と動かし、ビブラート・息のノイズ・こだまを付ける */
  function howl(opts) {
    if (!ready()) return;
    const { vol = 0.35, pitch = 1, pan = 0 } = opts || {};
    const v = vol * sfxGain();
    if (v <= 0) return;
    const t0 = ctx.currentTime + 0.02;
    const base = 330 * pitch, peak = 560 * pitch, end = 360 * pitch;
    const dur = 2.6;

    // 出口：左右の位置 → こだま（フィードバックディレイ）→ master
    const out = ctx.createGain(); out.gain.value = 1;
    let dest = out;
    if (ctx.createStereoPanner) { const pn = ctx.createStereoPanner(); pn.pan.value = pan; out.connect(pn); dest = pn; }
    const delay = ctx.createDelay(1.0); delay.delayTime.value = 0.32;
    const fb = ctx.createGain(); fb.gain.value = 0.35;
    const wet = ctx.createGain(); wet.gain.value = 0.45;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1800;
    dest.connect(master);
    dest.connect(delay); delay.connect(lp); lp.connect(fb); fb.connect(delay); lp.connect(wet); wet.connect(master);

    // 声（2つのオシレーターを少しずらして厚みを出す）
    const voice = ctx.createGain();
    const vf = ctx.createBiquadFilter(); vf.type = 'bandpass'; vf.frequency.value = 900; vf.Q.value = 0.8;
    voice.connect(vf); vf.connect(out);
    voice.gain.setValueAtTime(0.0001, t0);
    voice.gain.exponentialRampToValueAtTime(v, t0 + 0.35);
    voice.gain.setValueAtTime(v, t0 + dur - 0.9);
    voice.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    const lfo = ctx.createOscillator(); lfo.frequency.value = 5.2;
    const lfoAmt = ctx.createGain(); lfoAmt.gain.setValueAtTime(0, t0); lfoAmt.gain.linearRampToValueAtTime(9 * pitch, t0 + 1.0);
    lfo.connect(lfoAmt);
    [['triangle', 1, 1], ['sawtooth', 1.005, 0.18]].forEach(([type, det, g]) => {
      const o = ctx.createOscillator(); o.type = type;
      const og = ctx.createGain(); og.gain.value = g;
      o.frequency.setValueAtTime(base * det, t0);
      o.frequency.exponentialRampToValueAtTime(peak * det, t0 + 0.55);
      o.frequency.setValueAtTime(peak * det, t0 + 1.5);
      o.frequency.exponentialRampToValueAtTime(end * det, t0 + dur);
      lfoAmt.connect(o.frequency);
      o.connect(og); og.connect(voice);
      o.start(t0); o.stop(t0 + dur + 0.05);
    });
    lfo.start(t0); lfo.stop(t0 + dur + 0.05);

    // 息っぽさ
    if (noiseBuf) {
      const n = ctx.createBufferSource(); n.buffer = noiseBuf; n.loop = true;
      const nf = ctx.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = 1400; nf.Q.value = 1.2;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.0001, t0);
      ng.gain.exponentialRampToValueAtTime(v * 0.12, t0 + 0.3);
      ng.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      n.connect(nf); nf.connect(ng); ng.connect(out);
      n.start(t0); n.stop(t0 + dur + 0.05);
    }
  }

  const N = { C4: 261.6, D4: 293.7, E4: 329.6, F4: 349.2, G4: 392, A4: 440, B4: 493.9,
              C5: 523.3, D5: 587.3, E5: 659.3, G5: 784, A5: 880, C6: 1046.5 };

  /* ---------- 効果音の定義 ---------- */
  let hopN = 0, hopT = 0;   // コマが何マス目か（跳ねる音の高さ）
  const SFX = {
    click()  { tone({ freq: 700, to: 500, type: 'triangle', dur: 0.05, vol: 0.18 }); },
    pop()    { tone({ freq: 520, to: 780, type: 'sine', dur: 0.07, vol: 0.2 }); },
    myTurn() { tone({ freq: N.E5, dur: 0.12, vol: 0.35 }); tone({ freq: N.A5, start: 0.11, dur: 0.2, vol: 0.35 }); },
    dice() {
      for (let i = 0; i < 7; i++) {
        noise({ start: i * 0.07, dur: 0.05, vol: 0.35, filter: 'bandpass', freq: 1800 + Math.random() * 2200, q: 2 });
        tone({ freq: 220 + Math.random() * 200, type: 'square', start: i * 0.07, dur: 0.03, vol: 0.06 });
      }
      tone({ freq: 160, to: 90, type: 'triangle', start: 0.5, dur: 0.12, vol: 0.4 }); // 着地
    },
    step()   { tone({ freq: 380, to: 520, type: 'triangle', dur: 0.07, vol: 0.22 }); },
    hop()    { const n = performance.now(); hopN = n - hopT < 600 ? hopN + 1 : 1; hopT = n; tone({ freq: 400 + hopN * 28, to: 600 + hopN * 28, type: 'triangle', dur: 0.09, vol: 0.22 }); },   // 進むほど少しずつ高くなる
    land()   { tone({ freq: 150, to: 55, type: 'sine', dur: 0.22, vol: 0.5 }); tone({ freq: 900, to: 300, type: 'triangle', dur: 0.05, vol: 0.12 }); },
    gain()   { [N.C5, N.E5, N.G5, N.C6].forEach((f, i) => tone({ freq: f, type: 'triangle', start: i * 0.08, dur: 0.18, vol: 0.32 })); },
    loss()   { [N.G4, N.E4, N.C4].forEach((f, i) => tone({ freq: f, type: 'sawtooth', start: i * 0.1, dur: 0.22, vol: 0.2 })); },
    social() { [N.G4, N.C5, N.E5, N.G5].forEach((f, i) => tone({ freq: f, type: 'sine', start: i * 0.1, dur: 0.5, vol: 0.28 })); },
    fate()   { for (let i = 0; i < 7; i++) tone({ freq: 900 + Math.random() * 1800, type: 'sine', start: i * 0.06, dur: 0.18, vol: 0.2 }); },
    neutral(){ tone({ freq: N.A4, type: 'sine', dur: 0.14, vol: 0.2 }); },
    reveal() { [N.C4, N.E4, N.G4, N.C5].forEach(f => tone({ freq: f / 2, type: 'sine', dur: 1.2, vol: 0.2, attack: 0.25 }));
               tone({ freq: N.G5, type: 'sine', start: 0.5, dur: 0.8, vol: 0.18 }); },
    phase()  { tone({ freq: 196, to: 98, type: 'sine', dur: 0.9, vol: 0.4, attack: 0.02 });
               noise({ dur: 0.5, vol: 0.12, filter: 'lowpass', freq: 1200, to: 200 }); },
    night()  { tone({ freq: 110, to: 70, type: 'sine', dur: 1.4, vol: 0.4, attack: 0.1 });
               tone({ freq: 116.5, to: 73, type: 'sine', dur: 1.4, vol: 0.3, attack: 0.1 });
               noise({ dur: 1.2, vol: 0.1, filter: 'lowpass', freq: 600, to: 120 }); },
    vote()   { tone({ freq: 140, to: 80, type: 'triangle', dur: 0.12, vol: 0.45 }); noise({ dur: 0.05, vol: 0.2, filter: 'highpass', freq: 3000 }); },
    execute(){ tone({ freq: 90, to: 35, type: 'sine', dur: 0.9, vol: 0.6 }); noise({ dur: 0.5, vol: 0.4, filter: 'lowpass', freq: 800, to: 80 });
               tone({ freq: N.C4, type: 'sawtooth', start: 0.1, dur: 0.6, vol: 0.12 }); },
    attack() { noise({ dur: 0.35, vol: 0.4, filter: 'bandpass', freq: 3000, to: 300, q: 3 });
               tone({ freq: 220, to: 55, type: 'sawtooth', dur: 0.8, vol: 0.4 });
               tone({ freq: 70, to: 40, type: 'sine', start: 0.2, dur: 0.8, vol: 0.5 }); },
    guard()  { tone({ freq: N.C6, type: 'sine', dur: 0.6, vol: 0.3 }); tone({ freq: N.G5, type: 'sine', start: 0.06, dur: 0.6, vol: 0.25 });
               noise({ dur: 0.08, vol: 0.2, filter: 'highpass', freq: 5000 }); },
    ability(){ tone({ freq: 500, to: 1000, type: 'sine', dur: 0.25, vol: 0.28 }); tone({ freq: 1000, type: 'sine', start: 0.2, dur: 0.3, vol: 0.18 }); },
    steal()  { tone({ freq: 700, to: 200, type: 'sawtooth', dur: 0.3, vol: 0.25 }); },
    coin()   { tone({ freq: 1318, type: 'square', dur: 0.08, vol: 0.18 }); tone({ freq: 1760, type: 'square', start: 0.08, dur: 0.3, vol: 0.18 }); },
    item()   { tone({ freq: 440, to: 880, type: 'triangle', dur: 0.18, vol: 0.28 }); tone({ freq: 660, to: 1320, type: 'triangle', start: 0.1, dur: 0.2, vol: 0.2 }); },
    extendVote() { tone({ freq: N.E5, type: 'sine', dur: 0.09, vol: 0.28 }); tone({ freq: N.A5, type: 'sine', start: 0.07, dur: 0.14, vol: 0.24 }); },
    extend() { [N.G4, N.C5, N.E5, N.G5, N.C6].forEach((f, i) => tone({ freq: f, type: 'triangle', start: i * 0.07, dur: 0.22, vol: 0.28 }));
               tone({ freq: N.C5, type: 'sine', start: 0.4, dur: 0.6, vol: 0.18 }); },
    howl()   { const o = { vol: 0.32, pitch: 0.94 + Math.random() * 0.12, pan: Math.random() * 1.2 - 0.6 };
               if (!howlFile(o)) { howl(o); } },
    // 心臓の鼓動「ドクン」（低い2連打）
    heartbeat() { tone({ freq: 70, to: 42, type: 'sine', dur: 0.2, vol: 0.75 });
                  tone({ freq: 58, to: 36, type: 'sine', start: 0.2, dur: 0.24, vol: 0.6 }); },
    // 映画予告のような重低音のインパクト「ドォン……」（長い余韻つき）
    impact() { tone({ freq: 90, to: 28, type: 'sine', dur: 2.6, vol: 0.85, attack: 0.004 });
               tone({ freq: 45, to: 30, type: 'triangle', dur: 2.2, vol: 0.4 });
               noise({ dur: 0.9, vol: 0.45, filter: 'lowpass', freq: 900, to: 60 });
               noise({ dur: 0.12, vol: 0.3, filter: 'bandpass', freq: 2500, q: 0.7 }); },
    tick()   { tone({ freq: 1000, type: 'square', dur: 0.04, vol: 0.12 }); },
    // シャッターが上がる「ガラガラ…」（細かい金属音の連打＋低いうなり）
    shutterUp()   { for (let i = 0; i < 14; i++) noise({ start: i * 0.06, dur: 0.06, vol: 0.16, filter: 'bandpass', freq: 900 + i * 60, q: 3 });
                    tone({ freq: 70, to: 110, type: 'sawtooth', dur: 0.9, vol: 0.08, attack: 0.05 }); },
    // シャッターが下りる「ガラガラ…ガシャン」
    shutterDown() { for (let i = 0; i < 12; i++) noise({ start: i * 0.06, dur: 0.06, vol: 0.16, filter: 'bandpass', freq: 1500 - i * 60, q: 3 });
                    noise({ start: 0.75, dur: 0.25, vol: 0.4, filter: 'lowpass', freq: 900, to: 120 });
                    tone({ freq: 120, to: 50, type: 'sine', start: 0.75, dur: 0.35, vol: 0.4 }); },
    // ネオンが「ジジッ」と点く
    neon()        { [0, 0.12, 0.2].forEach(t => noise({ start: t, dur: 0.05, vol: 0.12, filter: 'highpass', freq: 3500 }));
                    tone({ freq: 120, type: 'square', start: 0.22, dur: 0.5, vol: 0.04 }); },
    // 闇市場で買った：低く怪しい音
    buyBlack()    { tone({ freq: 196, to: 147, type: 'sawtooth', dur: 0.5, vol: 0.12, attack: 0.02 });
                    tone({ freq: 233, to: 175, type: 'triangle', start: 0.08, dur: 0.6, vol: 0.12 });
                    noise({ dur: 0.3, vol: 0.08, filter: 'lowpass', freq: 600 }); },
    // アイテムの店で買った：明るい音
    buyLight()    { [N.E5, N.G5, N.C6].forEach((f, i) => tone({ freq: f, type: 'triangle', start: i * 0.08, dur: 0.3, vol: 0.22 })); },
    // 買えない「ブッ」
    deny()        { tone({ freq: 140, to: 110, type: 'square', dur: 0.18, vol: 0.12 }); },
    // トランプをめくる「シュッ・パタ」
    cardFlip() { noise({ dur: 0.07, vol: 0.35, filter: 'highpass', freq: 2600 });
                 noise({ start: 0.06, dur: 0.05, vol: 0.25, filter: 'bandpass', freq: 1200, q: 2 }); },
    // トランプが舞い散る（めくる音を細かく重ねる）
    shuffle()  { for (let i = 0; i < 8; i++) noise({ start: i * 0.045, dur: 0.05, vol: 0.18 + Math.random() * 0.1, filter: 'highpass', freq: 2200 + Math.random() * 1500 }); },
    // 怪しく笑う「ククク…ハハハ」（音程が上下する短い声の連打＋低い唸り）
    cackle()   { const base = 330;
                 for (let i = 0; i < 7; i++) {
                   const f = base * (1 + 0.18 * Math.sin(i * 1.7)) * (1 - i * 0.03);
                   tone({ freq: f * 1.25, to: f, type: 'sawtooth', start: 0.05 + i * 0.14, dur: 0.11, vol: 0.13, attack: 0.01 });
                   tone({ freq: f * 2.5, to: f * 2, type: 'triangle', start: 0.05 + i * 0.14, dur: 0.09, vol: 0.06 });
                   noise({ start: 0.05 + i * 0.14, dur: 0.08, vol: 0.08, filter: 'bandpass', freq: 1800, q: 1.5 });
                 }
                 tone({ freq: 82, to: 70, type: 'sawtooth', dur: 1.3, vol: 0.12, attack: 0.2 }); },
    // 雨音（2.4秒ほど降り続き、フェードアウト）
    rain()     { for (let i = 0; i < 3; i++) noise({ start: i * 0.85, dur: 1.0, vol: 0.16 - i * 0.03, filter: 'lowpass', freq: 3200, q: 0.3 });
                 for (let i = 0; i < 14; i++) tone({ freq: 1800 + Math.random() * 1600, to: 900, type: 'sine', start: Math.random() * 2.2, dur: 0.05, vol: 0.05 }); },
    // 雲が晴れて日が差す（明るく上がっていく和音＋きらめき）
    sunny()    { [N.C5, N.E5, N.G5, N.C6].forEach((f, i) => tone({ freq: f, type: 'triangle', start: i * 0.12, dur: 0.9, vol: 0.22, attack: 0.03 }));
                 [N.E5, N.G5, N.C6].forEach(f => tone({ freq: f, type: 'sine', start: 0.55, dur: 1.6, vol: 0.18, attack: 0.08 }));
                 for (let i = 0; i < 6; i++) tone({ freq: 2000 + i * 260, type: 'sine', start: 0.5 + i * 0.09, dur: 0.25, vol: 0.05 }); },
    /* ── 勝利演出の効果音（陣営ごと） ── */
    // 🏘 村人陣営：朝を知らせるファンファーレ（タタタ・ターン）と、鳴りわたる鐘
    villageWin() {
      [[N.G4, 0, 0.12], [N.G4, 0.15, 0.12], [N.G4, 0.3, 0.12], [N.C5, 0.45, 0.75]].forEach(([f, st, d]) => {
        tone({ freq: f, type: 'sawtooth', start: st, dur: d, vol: 0.12, attack: 0.02 });
        tone({ freq: f, type: 'square', start: st, dur: d, vol: 0.06, attack: 0.02 });
        tone({ freq: f * 2, type: 'triangle', start: st, dur: d, vol: 0.1, attack: 0.02 }); });
      [N.C5, N.E5, N.G5].forEach(f => tone({ freq: f, type: 'triangle', start: 1.2, dur: 1.4, vol: 0.18, attack: 0.04 }));
      tone({ freq: N.C4, type: 'sawtooth', start: 1.2, dur: 1.3, vol: 0.07, attack: 0.04 });
      bell(N.C6, 0.5, 0.16, 2.4); bell(N.G5, 1.15, 0.14, 2.2); bell(N.C6, 1.8, 0.12, 2.0);
    },
    // 🦊 妖狐：神楽鈴の「シャラン」と、怪しい和風の音（都節の音階）
    foxWin() {
      const suzu = st => { for (let i = 0; i < 16; i++) tone({ freq: 3200 + Math.random() * 3000, type: 'sine', start: st + Math.random() * 0.35, dur: 0.18 + Math.random() * 0.2, vol: 0.05, attack: 0.003 });
        noise({ start: st, dur: 0.45, vol: 0.06, filter: 'highpass', freq: 5000, q: 0.7 }); };
      suzu(0); suzu(0.75);
      tone({ freq: 146.8, type: 'sine', dur: 2.8, vol: 0.16, attack: 0.3 }); tone({ freq: 148.2, type: 'sine', dur: 2.8, vol: 0.12, attack: 0.3 });
      [[587.3, 0.3], [622.3, 0.65], [784, 1.0], [880, 1.35], [932.3, 1.7], [880, 2.0]].forEach(([f, st]) => {
        tone({ freq: f, type: 'triangle', start: st, dur: 0.7, vol: 0.16, attack: 0.004 });     // 琴のようにはじく音
        tone({ freq: f * 2, type: 'sine', start: st, dur: 0.3, vol: 0.05, attack: 0.004 }); });
    },
    // 💕 恋人：ハープのキラキラ（上がっていく分散和音）と、祝福の鐘
    loverWin() {
      [N.C5, N.E5, N.G5, 987.8, N.C6, 1318.5, 1568, 1975.5, 2093].forEach((f, i) => {
        tone({ freq: f, type: 'triangle', start: i * 0.05, dur: 0.9, vol: 0.13, attack: 0.004 });
        tone({ freq: f / 2, type: 'sine', start: i * 0.05, dur: 0.7, vol: 0.05, attack: 0.004 }); });
      [N.F4 * 2, N.A5, N.C6, N.E5 * 2].forEach(f => tone({ freq: f, type: 'sine', start: 0.75, dur: 1.8, vol: 0.09, attack: 0.15 }));
      bell(N.E5 * 2, 0.9, 0.12, 2.0); bell(N.C6, 1.4, 0.12, 2.0); bell(N.G5, 1.9, 0.12, 2.2);
      for (let i = 0; i < 8; i++) tone({ freq: 2600 + Math.random() * 1800, type: 'sine', start: 0.8 + i * 0.16, dur: 0.2, vol: 0.035 });
    },
    /* ───── 🎬 エンディングムービー用（endingFx.js が場面ごとに時間を決めて鳴らす。どれも控えめの音量） ───── */
    // 🐦 朝の小鳥のさえずり
    endBirds() { for (let k = 0; k < 3; k++) { const st = k * 0.55 + Math.random() * 0.2, f = 2600 + Math.random() * 900;
      for (let i = 0; i < 3; i++) tone({ freq: f + i * 120, to: f + 900 + i * 120, type: 'sine', start: st + i * 0.09, dur: 0.07, vol: 0.07, attack: 0.004 }); } },
    // 🌅 夜明け：あたたかい和音がふくらんで、鐘が鳴る
    endDawn() { [N.C4, N.G4, N.C5, N.E5].forEach((f, i) => tone({ freq: f, type: 'triangle', start: i * 0.08, dur: 2.6, vol: 0.09, attack: 0.6 }));
      bell(N.G5, 0.6, 0.1, 2.4); bell(N.C6, 1.3, 0.08, 2.2); },
    // 🌬 夜風
    endWind() { noise({ dur: 2.4, vol: 0.07, filter: 'bandpass', freq: 500, to: 900, q: 0.6 }); noise({ start: 1.6, dur: 2.0, vol: 0.05, filter: 'bandpass', freq: 800, to: 400, q: 0.6 }); },
    // 🌑 低いうなり（不気味な場面）
    endDrone() { tone({ freq: 55, type: 'sawtooth', dur: 3.2, vol: 0.07, attack: 0.8 }); tone({ freq: 58.3, type: 'sine', dur: 3.2, vol: 0.1, attack: 0.8 }); tone({ freq: 82.4, type: 'sine', dur: 3.0, vol: 0.05, attack: 1.0 }); },
    // 🔔 神楽鈴の「シャラン」
    endSuzu() { for (let i = 0; i < 14; i++) tone({ freq: 3200 + Math.random() * 3000, type: 'sine', start: Math.random() * 0.4, dur: 0.2 + Math.random() * 0.2, vol: 0.04, attack: 0.003 });
      noise({ dur: 0.5, vol: 0.05, filter: 'highpass', freq: 5000, q: 0.7 }); },
    // 🎐 琴（和風の短いフレーズ）
    endKoto() { [[587.3, 0], [622.3, 0.3], [784, 0.6], [880, 0.9], [622.3, 1.3]].forEach(([f, st]) => {
      tone({ freq: f, type: 'triangle', start: st, dur: 0.8, vol: 0.12, attack: 0.004 }); tone({ freq: f * 2, type: 'sine', start: st, dur: 0.3, vol: 0.04, attack: 0.004 }); }); },
    // 🎵 ハープ（上がっていく分散和音）
    endHarp() { [N.C5, N.E5, N.G5, 987.8, N.C6, 1318.5, 1568].forEach((f, i) => tone({ freq: f, type: 'triangle', start: i * 0.07, dur: 1.0, vol: 0.08, attack: 0.004 })); },
    // 🔔 祝福の鐘
    endBells() { bell(N.E5 * 2, 0, 0.1, 2.0); bell(N.C6, 0.45, 0.1, 2.0); bell(N.G5, 0.9, 0.1, 2.4); },
    // 🎪 オルゴールのような、ちょっと狂ったメロディ（道化師）
    endCircus() { [[N.C6, 0], [N.B4 * 2, 0.18], [N.C6, 0.36], [1480, 0.54], [N.G5, 0.8], [1244.5, 1.05], [N.C6, 1.3]].forEach(([f, st]) =>
      tone({ freq: f, type: 'sine', start: st, dur: 0.35, vol: 0.08, attack: 0.003 })); },
    // ⛪ オルガンの和音（聖女）
    endChoir() { [N.D4, N.A4, N.D4 * 2, N.F4 * 2].forEach(f => { tone({ freq: f, type: 'sine', dur: 3.0, vol: 0.07, attack: 0.8 }); tone({ freq: f * 1.004, type: 'triangle', dur: 3.0, vol: 0.03, attack: 0.9 }); }); },
    // 🔔 低い弔いの鐘
    endToll() { bell(110, 0, 0.16, 3.2); },
    // 🦇 コウモリの羽ばたき
    endWings() { for (let i = 0; i < 6; i++) noise({ start: i * 0.11, dur: 0.07, vol: 0.09, filter: 'bandpass', freq: 900 + Math.random() * 500, q: 1.2 }); },
    // 🪙 金貨がこぼれ落ちる
    endCoins() { for (let i = 0; i < 7; i++) { const st = i * 0.13 + Math.random() * 0.06, f = 1700 + Math.random() * 900;
      tone({ freq: f, type: 'square', start: st, dur: 0.06, vol: 0.05 }); tone({ freq: f * 1.5, type: 'square', start: st + 0.05, dur: 0.18, vol: 0.04 }); } },
    // 💰 レジの「チーン」
    endRegister() { noise({ dur: 0.12, vol: 0.12, filter: 'bandpass', freq: 2500, q: 1.5 }); bell(1975.5, 0.12, 0.12, 1.4); bell(2637, 0.14, 0.07, 1.0);
      for (let i = 0; i < 5; i++) tone({ freq: 2000 + i * 300, type: 'square', start: 0.3 + i * 0.05, dur: 0.1, vol: 0.03 }); },
    // 🎉 小さなファンファーレ（クラッカーつき）
    endFanfare() { noise({ dur: 0.08, vol: 0.14, filter: 'highpass', freq: 2000 }); noise({ start: 0.2, dur: 0.08, vol: 0.12, filter: 'highpass', freq: 2400 });
      [[N.C5, 0.35], [N.E5, 0.5], [N.G5, 0.65], [N.C6, 0.8]].forEach(([f, st]) => tone({ freq: f, type: 'triangle', start: st, dur: st > 0.7 ? 1.2 : 0.18, vol: 0.12, attack: 0.01 })); },
    // ✨ キラキラ
    endSparkle() { for (let i = 0; i < 10; i++) tone({ freq: 2400 + Math.random() * 2400, type: 'sine', start: i * 0.08, dur: 0.2, vol: 0.04, attack: 0.003 }); },
    win()    { [N.C5, N.E5, N.G5, N.C6].forEach((f, i) => tone({ freq: f, type: 'triangle', start: i * 0.13, dur: 0.3, vol: 0.35 }));
               [N.C5, N.E5, N.G5].forEach(f => tone({ freq: f, type: 'triangle', start: 0.6, dur: 1.1, vol: 0.28 })); },
    lose()   { [N.E4, N.D4, N.C4].forEach((f, i) => tone({ freq: f, type: 'sawtooth', start: i * 0.25, dur: 0.5, vol: 0.2 }));
               tone({ freq: 65, to: 55, type: 'sine', start: 0.75, dur: 1.2, vol: 0.4 }); },
  };

  function playSfx(name) {
    if (settings.muted || !SFX[name]) return;
    try { SFX[name](); } catch (e) { /* 音が鳴らなくてもゲームは止めない */ }
  }

  /* ---------- BGM ---------- */
  const SCENES = ['lobby', 'day', 'shop', 'vote', 'night', 'result', 'werewolf'];
  /* スマホ（特にiPhone）対策：
     ・iPhoneでは <audio> の volume が効かない → 音量は Web Audio の GainNode で変える
     ・最初にタップした時に再生を許された <audio> しか、あとから自由に再生できない
       → BGMは「1つの <audio>」を使い回し、場面が変わったら曲（src）だけ入れかえる
       （場面ごとに新しい <audio> を作ると、ゲーム開始など操作のない時に再生を止められて、TOPの曲が流れ続けていた） */
  const player = new Audio();
  player.loop = true;
  player.preload = 'auto';
  player.setAttribute('playsinline', '');
  let pScene = null;          // いま <audio> に入っている曲の場面
  let pVol = 0;               // いまの音量（0〜1）
  let extIdx = 0;
  const missing = {};         // 曲ファイルが無い場面
  let gainNode = null;        // 音量用（Web Audio）。使えない時は false
  let currentScene = null;    // 流したい場面
  let unlocked = false;       // 最初の操作が済んだか
  let fadeTimer = null;

  function hookGain() {
    if (gainNode !== null || !ctx || ctx.state !== 'running') return;
    try {
      const src = ctx.createMediaElementSource(player);
      gainNode = ctx.createGain();
      gainNode.gain.value = pVol;
      src.connect(gainNode); gainNode.connect(ctx.destination);
      player.volume = 1;
    } catch (e) { gainNode = false; }
  }
  function setPVol(v) {
    pVol = Math.min(1, Math.max(0, v));
    hookGain();
    if (gainNode) gainNode.gain.value = pVol; else { try { player.volume = pVol; } catch (e) { /* 無視 */ } }
  }
  function loadScene(scene) {
    pScene = scene; extIdx = 0;
    // 別ページから移動してきた直後は、保存しておいた再生位置から続きを流す
    const saved = loadPos();
    if (saved && saved.scene === scene && Date.now() - saved.at < 20000) {
      const resumeAt = saved.t + (Date.now() - saved.at) / 1000;
      player.addEventListener('loadedmetadata', () => {
        if (pScene === scene && isFinite(player.duration) && player.duration > 0) { try { player.currentTime = resumeAt % player.duration; } catch (e) { /* 無視 */ } }
      }, { once: true });
    }
    player.src = BGM_DIR + scene + '.' + BGM_EXTS[0];
    try { player.load(); } catch (e) { /* 無視 */ }
  }
  player.addEventListener('error', () => {
    if (!pScene) return;
    extIdx++;
    if (extIdx < BGM_EXTS.length) {
      player.src = BGM_DIR + pScene + '.' + BGM_EXTS[extIdx];
      try { player.load(); } catch (e) { /* 無視 */ }
      if (currentScene === pScene && unlocked) player.play().catch(() => {});
    } else { missing[pScene] = true; pScene = null; }   // ファイルが無い場面は無音
  });

  // 「BGMを再生しますか？」で「いいえ」を選んだ間は、BGMだけを止める（効果音はそのまま）
  function getChoice() { try { return sessionStorage.getItem('lwBgmChoice'); } catch (e) { return null; } }
  function setChoice(v) { try { sessionStorage.setItem('lwBgmChoice', v); localStorage.setItem('lwLastBgmChoice', v); } catch (e) { /* 無視 */ } }   // 前回の答えも覚える（マイページ「TOPのはじまり：初回だけ」で使う）
  // 🎬 エンディングなど、効果音を聞かせたい間だけBGMを小さくする（1＝ふつう、0.35＝3分の1くらい）
  let duckF = 1;
  function targetVolume() { return (settings.muted || getChoice() === 'off') ? 0 : settings.bgm * duckF; }
  function duck(f) { const v = typeof f === 'number' ? Math.min(1, Math.max(0.05, f)) : 1; if (v === duckF) return; duckF = v; startFade(); }

  /** 場面が変わったら、今の曲を小さくしてから次の曲に入れかえ、だんだん大きくする */
  function startFade() {
    if (fadeTimer) return;
    fadeTimer = setInterval(() => {
      let busy = false;
      const want = (currentScene && unlocked && !missing[currentScene]) ? currentScene : null;
      const step = 0.04;
      if (pScene !== want) {
        if (pVol > 0 && !player.paused) { setPVol(pVol - step * 1.5); busy = true; }
        else {
          try { player.pause(); } catch (e) { /* 無視 */ }
          setPVol(0);
          if (want) { loadScene(want); player.play().catch(() => {}); busy = true; }
          else pScene = null;
        }
      } else if (want) {
        const goal = targetVolume();
        if (pVol < goal) { setPVol(Math.min(goal, pVol + step)); busy = true; }
        else if (pVol > goal) { setPVol(Math.max(goal, pVol - step)); busy = true; }
        if (goal > 0 && player.paused) { player.play().catch(() => {}); busy = true; }
        if (goal === 0 && pVol === 0 && !player.paused) player.pause();
      }
      if (!busy) { clearInterval(fadeTimer); fadeTimer = null; }
    }, 60);
  }

  /** scene: 場面名 / null（BGMを止める） */
  /** restart=true なら、同じ場面でも曲を最初から流し直す（フェーズが切り替わった時など） */
  function setScene(scene, restart) {
    if (scene !== null && !SCENES.includes(scene)) return;
    if (wishOn && scene !== null) { wishPrev = scene; return; }   // 🎯 希望を選ぶ画面の間は、専用の音だけを流す（終わったら、この曲に戻す）
    if (scene === 'lobby') duckF = 1;   // ルームに戻ったら、小さくしていた音量を元に戻す
    currentScene = scene;
    if (scene === null) { startFade(); return; }
    if (restart && pScene === scene) {
      try { player.currentTime = 0; } catch (e) { /* 無視 */ }
      setPVol(0);   // 無音から立ち上げて頭出し
    }
    if (!unlocked) {
      // ページ移動直後など、操作なしで再生が許される場合もあるので、まず試す（ダメなら最初の操作を待つ）
      if (pScene !== scene && !missing[scene]) loadScene(scene);
      try {
        const pr = player.play();
        if (pr && pr.then) pr.then(() => { unlocked = true; ready(); startFade(); }).catch(() => {});
      } catch (e) { /* 最初の操作を待つ */ }
    }
    startFade();
  }

  /* ---------- 再生位置の保存（ページ移動で曲が頭に戻らないように） ---------- */
  function loadPos() {
    try { return JSON.parse(sessionStorage.getItem('lwAudioPos') || 'null'); } catch (e) { return null; }
  }
  function savePos() {
    try {
      if (pScene && pScene === currentScene && !player.paused && player.currentTime > 0) {
        sessionStorage.setItem('lwAudioPos', JSON.stringify({ scene: pScene, t: player.currentTime, at: Date.now() }));
      }
    } catch (e) { /* 無視 */ }
  }
  setInterval(savePos, 400);
  window.addEventListener('pagehide', savePos);

  /* ---------- 最初の操作で音を解禁 ---------- */
  function unlock() {
    ready();
    if (unlocked) return;
    unlocked = true;
    hideHint();
    // 操作の中で一度 play() しておくと、この <audio> はあとから（ゲーム開始など操作のない時も）再生できる
    if (currentScene && !missing[currentScene]) {
      if (pScene !== currentScene) loadScene(currentScene);
      player.play().catch(() => {});
    }
    if (currentScene) startFade();
  }
  // スマホで画面を消して戻った時など、止められた音をもう一度動かす
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    if (unlocked && currentScene) startFade();
  });

  /* ---------- 「BGMを再生しますか？」確認（TOPページ用） ---------- */
  /** 確認を出したら true。onReveal は暗い画面が明るくなり始める瞬間に呼ばれる */
  function gate(onReveal) {
    if (getChoice() || !document.body) return false;   // このタブで答え済みなら出さない
    const ov = document.createElement('div');
    ov.style.cssText = 'position:fixed;inset:0;z-index:10000;background:#050712;display:flex;align-items:center;justify-content:center;font-family:inherit;';
    ov.innerHTML = `<div style="background:#0a0d1e;border:1px solid #2a3060;border-radius:16px;padding:28px 26px;max-width:340px;width:86%;text-align:center;box-shadow:0 8px 40px rgba(0,0,0,.7)">
      <div style="font-size:34px;margin-bottom:8px">🎵</div>
      <div style="font-size:16px;font-weight:700;color:#e0e8ff;margin-bottom:6px">BGMを再生しますか？</div>
      <div style="font-size:12px;color:#8898cc;margin-bottom:20px;line-height:1.7">ゲームが始まるまで流れます。<br>あとから右下の🔊で変更できます。</div>
      <div style="display:flex;gap:12px;justify-content:center">
        <button data-a="on" style="flex:1;padding:11px 0;border-radius:10px;border:1px solid #7744cc;background:#3b2a6a;color:#ddb0ff;font-size:15px;font-weight:700;cursor:pointer">はい</button>
        <button data-a="off" style="flex:1;padding:11px 0;border-radius:10px;border:1px solid #2a3060;background:#14172e;color:#a0b0d0;font-size:15px;cursor:pointer">いいえ</button>
      </div></div>`;
    ov.addEventListener('click', e => {
      const a = e.target.closest && e.target.closest('button[data-a]');
      if (!a) return;
      setChoice(a.dataset.a);
      // 前回、効果音の音量を0にしたまま閉じていても、新しく開いた時は効果音が鳴るように戻す（はい／いいえ共通）
      if (settings.sfx <= 0) { settings.sfx = 0.6; saveSettings(); if (renderUI) renderUI(); }
      setSfxOff(a.dataset.a !== 'on');
      if (a.dataset.a === 'on') {
        // 前回ミュート・BGM音量0のまま閉じていても、「はい」を選んだら聞こえるように戻す
        if (settings.muted) settings.muted = false;
        if (settings.bgm <= 0) settings.bgm = 0.35;
        saveSettings();
        if (renderUI) renderUI();
        unlock(); if (currentScene) setScene(currentScene);
      }
      else startFade();
      // 確認の箱を消して暗い画面で少し間をおき、そのあとTOP画面をゆっくり浮かび上がらせる
      const box = ov.firstElementChild;
      box.style.transition = 'opacity .5s'; box.style.opacity = '0';
      ov.style.pointerEvents = 'none';
      setTimeout(() => {
        if (onReveal) { try { onReveal(); } catch (e) { /* 無視 */ } }
        ov.style.transition = 'opacity 2.6s ease-in-out'; ov.style.opacity = '0';
        setTimeout(() => ov.remove(), 2700);
      }, 1400);
    });
    document.body.appendChild(ov);
    return true;
  }

  /* ---------- 「はい」と答えたのに止められた時の案内（ページ移動直後など） ---------- */
  let hintEl = null;
  function hideHint() { if (hintEl) { hintEl.remove(); hintEl = null; } }
  setTimeout(() => {
    if (unlocked || getChoice() !== 'on' || !currentScene || !document.body) return;
    hintEl = document.createElement('div');
    hintEl.textContent = '🔇 画面をタップするとBGMが流れます';
    hintEl.style.cssText = 'position:fixed;left:50%;bottom:70px;transform:translateX(-50%);z-index:9000;background:#14172e;border:1px solid #7744cc;color:#ddb0ff;padding:8px 16px;border-radius:20px;font-size:13px;pointer-events:none;box-shadow:0 2px 12px rgba(0,0,0,.5)';
    document.body.appendChild(hintEl);
  }, 1200);
  ['pointerdown', 'keydown', 'touchstart', 'touchend', 'click'].forEach(ev =>
    document.addEventListener(ev, unlock, { passive: true }));

  /* ---------- 設定操作 ---------- */
  function setVolume(kind, v) {
    v = Math.min(1, Math.max(0, v));
    settings[kind] = v;
    saveSettings();
    if (kind === 'bgm') { if (v > 0 && getChoice() === 'off') setChoice('on'); startFade(); }
    if (kind === 'sfx' && v > 0) setSfxOff(false);
  }
  function setMuted(m) {
    settings.muted = !!m;
    saveSettings();
    startFade();
  }

  /* ---------- 画面右下の🔊（音量・ミュート）を自動で表示 ---------- */
  let uiEl = null, renderUI = null;
  function buildUI() {
    if (uiEl || !document.body) return;
    const style = document.createElement('style');
    style.textContent = `
.lw-sound-ui{ position:fixed; right:20px; bottom:14px; z-index:9000; display:flex; flex-direction:column; align-items:flex-end; gap:8px; font-family:inherit; }
.lw-sound-btn{ width:42px; height:42px; border-radius:50%; background:#14172e; border:1px solid #2a3060; color:#c0d0f0; font-size:19px; cursor:pointer; padding:0; line-height:1; box-shadow:0 2px 10px rgba(0,0,0,.45); }
.lw-sound-btn:hover{ background:#1e2240; }
.lw-sound-btns{ display:flex; gap:8px; align-items:center; }
.lw-fs-btn{ font-size:17px; }
.lw-fs-guide{ position:fixed; inset:0; z-index:9900; background:rgba(4,5,20,.78); display:flex; align-items:center; justify-content:center; padding:14px; font-family:inherit; }
.lw-fs-guide .bx{ width:min(420px,94vw); max-height:92vh; overflow:auto; box-sizing:border-box; background:linear-gradient(180deg,#1f2558,#12153a); border:1px solid #4a51a0; border-radius:16px; padding:18px 20px; color:#eef; line-height:1.65; font-size:13.5px; }
.lw-fs-guide h3{ margin:0 0 8px; font-size:18px; color:#7af0b8; }
.lw-fs-guide ol{ margin:6px 0 10px; padding-left:22px; }
.lw-fs-guide small{ color:#9aa3d8; display:block; font-size:12px; }
.lw-fs-guide button{ width:100%; margin-top:12px; padding:10px; border-radius:999px; border:1px solid #4a51a0; background:#14173a; color:#cfd3ff; font:inherit; font-weight:800; cursor:pointer; }
.lw-sound-panel{ background:#0a0d1e; border:1px solid #2a3060; border-radius:12px; padding:12px 14px; min-width:210px; box-shadow:0 4px 18px rgba(0,0,0,.55); }
.lw-sound-row{ display:flex; align-items:center; justify-content:space-between; gap:10px; font-size:12px; color:#a0b0e0; margin-bottom:10px; }
.lw-sound-row input[type=range]{ width:110px; }
.lw-sound-mute{ display:flex; align-items:center; gap:6px; font-size:12px; color:#8898cc; cursor:pointer; }`;
    document.head.appendChild(style);
    uiEl = document.createElement('div');
    uiEl.id = 'lw-sound-ui';
    uiEl.className = 'lw-sound-ui';
    uiEl.innerHTML = `
  <div id="lw-sound-panel" class="lw-sound-panel" style="display:none">
    <label class="lw-sound-row">🎵 BGM <input type="range" id="lw-vol-bgm" min="0" max="100"></label>
    <label class="lw-sound-row">🔔 効果音 <input type="range" id="lw-vol-sfx" min="0" max="100"></label>
    <label class="lw-sound-mute"><input type="checkbox" id="lw-mute"> すべてミュート</label>
  </div>
  <div class="lw-sound-btns"><button id="lw-fs-btn" class="lw-sound-btn lw-fs-btn" title="全画面" style="display:none">⛶</button><button id="lw-sound-btn" class="lw-sound-btn" title="サウンド設定">🔊</button></div>`;
    document.body.appendChild(uiEl);
    const $ = id => uiEl.querySelector('#' + id);
    const render = () => {
      $('lw-sound-btn').textContent = settings.muted ? '🔇' : '🔊';
      $('lw-vol-bgm').value = Math.round(settings.bgm * 100);
      $('lw-vol-sfx').value = Math.round(settings.sfx * 100);
      $('lw-mute').checked = settings.muted;
    };
    $('lw-sound-btn').addEventListener('click', () => {
      const panel = $('lw-sound-panel');
      panel.style.display = panel.style.display === 'none' ? '' : 'none';
    });
    $('lw-vol-bgm').addEventListener('input', e => { setVolume('bgm', e.target.value / 100); });
    $('lw-vol-sfx').addEventListener('input', e => { setVolume('sfx', e.target.value / 100); });
    $('lw-vol-sfx').addEventListener('change', () => playSfx('coin')); // 音量の確認用に1回鳴らす
    $('lw-mute').addEventListener('change', e => { setMuted(e.target.checked); render(); });
    render();
    renderUI = render;
    setupFullscreen($('lw-fs-btn'));
  }

  /* ---------- 📱 スマホ：全画面ボタン ----------
     Android など：押すとブラウザの上のバーが消えて全画面に（もう一度押すと戻る）
     iPhone：ページからは全画面にできないので、「ホーム画面に追加」して開く方法を案内する */
  function setupFullscreen(btn) {
    if (!btn) return;
    const mm = q => { try { return window.matchMedia(q).matches; } catch (e) { return false; } };
    const touch = mm('(pointer:coarse)') || ('ontouchstart' in window);
    const standalone = mm('(display-mode: fullscreen)') || mm('(display-mode: standalone)') || navigator.standalone === true;
    if (!touch || standalone) return;   // パソコン、またはホーム画面から開いた時は出さない
    const de = document.documentElement;
    const canFs = !!((de.requestFullscreen || de.webkitRequestFullscreen) && (document.fullscreenEnabled || document.webkitFullscreenEnabled));
    const isFs = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
    const upd = () => { btn.textContent = isFs() ? '🗗' : '⛶'; btn.title = isFs() ? '全画面をやめる' : '全画面'; };
    btn.style.display = '';
    btn.addEventListener('click', () => {
      if (canFs) {
        try {
          if (isFs()) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
          else { const r = (de.requestFullscreen || de.webkitRequestFullscreen).call(de, { navigationUI: 'hide' }); if (r && r.catch) r.catch(() => guide()); }
        } catch (e) { guide(); }
      } else guide();
    });
    document.addEventListener('fullscreenchange', upd); document.addEventListener('webkitfullscreenchange', upd); upd();
  }
  function guide() {
    if (document.querySelector('.lw-fs-guide')) return;
    const g = document.createElement('div'); g.className = 'lw-fs-guide';
    g.innerHTML = `<div class="bx"><h3>📲 全画面で遊ぶには</h3>
      このブラウザでは、ページから全画面にできません。<b>ホーム画面に追加</b>すると、アプリのように上のバーなしで遊べます。
      <ol><li>画面の下（または上）の <b>共有ボタン</b>（□に↑のマーク）を押す</li><li>「<b>ホーム画面に追加</b>」を選んで「追加」</li><li>ホーム画面にできた <b>LIFE WOLF</b> のアイコンから開く</li></ol>
      <small>※ ホーム画面から開いた時の実績・戦績は、ブラウザで開いた時とは別に保存されます。「マイページ → 🔁 記録の引き継ぎ」でまとめられます。</small>
      <button type="button">閉じる</button></div>`;
    g.addEventListener('click', e => { if (e.target === g || e.target.tagName === 'BUTTON') g.remove(); });
    document.body.appendChild(g);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', buildUI);
  else buildUI();
  function setUiVisible(v) { if (uiEl) uiEl.style.display = v ? '' : 'none'; }

  /* ════════ 🌙 環境音（オープニング用）：夜の不気味な音を鳴らし続ける ════════
   *   ambience('ww') … 人狼ONLINE：夜の村（風・低いうなり・虫の声・フクロウ）
   *   ambience('lw') … LIFE WOLF：不気味な夜（風・不協和なうなり・心臓の鼓動・オルゴールのような音）
   *   ambience('night') … 人狼ONLINEの第1夜（曲なし）：虫の声・ひぐらし・風・ときどきフクロウ
   *   ambience(null) … 少しずつ小さくして止める
   * 効果音の音量（ミュートを含む）に合わせる。音声ファイルは使わず合成している。 */
  let amb = null;
  function ambStop(fade) {
    if (!amb) return;
    const a = amb; amb = null;
    a.timers.forEach(t => clearInterval(t));
    a.timeouts.forEach(t => clearTimeout(t));
    const f = fade == null ? 1.5 : fade;
    try {
      const t0 = ctx.currentTime;
      a.out.gain.cancelScheduledValues(t0);
      a.out.gain.setValueAtTime(Math.max(0.0001, a.out.gain.value), t0);
      a.out.gain.exponentialRampToValueAtTime(0.0001, t0 + f + 0.01);
      a.nodes.forEach(n => { try { n.stop(t0 + f + 0.1); } catch (e) { /* 無視 */ } });
    } catch (e) { /* 無視 */ }
  }
  function ambience(kind) {
    ambStop(kind ? 0.3 : 1.5);
    if (!kind || !ready()) return;
    const v = ambGain();
    if (v <= 0) return;
    const t0 = ctx.currentTime;
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, t0);
    out.gain.exponentialRampToValueAtTime(1, t0 + 2.5);
    out.connect(master);
    const a = { out, nodes: [], timers: [], timeouts: [] };
    amb = a;
    const lw = kind === 'lw', night = kind === 'night';
    // 風：ノイズを低い音だけ残して、ゆっくり強弱をつける
    if (noiseBuf) {
      const n = ctx.createBufferSource(); n.buffer = noiseBuf; n.loop = true;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = lw ? 380 : 520; lp.Q.value = 1.4;
      const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07;
      const lfoAmt = ctx.createGain(); lfoAmt.gain.value = lw ? 220 : 320;
      lfo.connect(lfoAmt); lfoAmt.connect(lp.frequency);
      const g = ctx.createGain(); g.gain.value = (lw ? 0.2 : night ? 0.1 : 0.16) * v;
      const gl = ctx.createOscillator(); gl.frequency.value = 0.11;
      const glAmt = ctx.createGain(); glAmt.gain.value = (lw ? 0.08 : 0.07) * v;
      gl.connect(glAmt); glAmt.connect(g.gain);
      n.connect(lp); lp.connect(g); g.connect(out);
      [n, lfo, gl].forEach(x => { x.start(t0); a.nodes.push(x); });
    }
    // 低いうなり：少しずらした2つの音で、ゆっくり揺れる不安な響きにする（LIFE WOLFは不協和）
    (lw ? [[46, 0.07], [49, 0.06], [69, 0.025]] : night ? [[55, 0.035], [55.6, 0.03]] : [[55, 0.06], [55.7, 0.05]]).forEach(([f, gv]) => {
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f;
      const g = ctx.createGain(); g.gain.value = gv * v;
      o.connect(g); g.connect(out); o.start(t0); a.nodes.push(o);
    });
    const every = (ms, fn) => a.timers.push(setInterval(() => { if (amb === a) fn(); }, ms));
    const after = (ms, fn) => a.timeouts.push(setTimeout(() => { if (amb === a) fn(); }, ms));
    if (night) {
      // 虫の声（ずっと鳴いている）：高い音を細かく震わせる
      [[4300, 31, 0.018], [3700, 23, 0.012]].forEach(([f, rate, gv]) => {
        const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f;
        const g = ctx.createGain(); g.gain.value = 0;
        const am = ctx.createOscillator(); am.type = 'square'; am.frequency.value = rate;
        const amAmt = ctx.createGain(); amAmt.gain.value = gv * v;
        am.connect(amAmt); amAmt.connect(g.gain);
        const sw = ctx.createOscillator(); sw.frequency.value = 0.09 + Math.random() * 0.05;   // ゆっくり強弱
        const swAmt = ctx.createGain(); swAmt.gain.value = gv * v * 0.6;
        sw.connect(swAmt); swAmt.connect(g.gain);
        o.connect(g); g.connect(out);
        [o, am, sw].forEach(x => { x.start(t0); a.nodes.push(x); });
      });
      // コオロギ：「リリッ」
      every(1300, () => { if (Math.random() < 0.65) { const f = 4600 + Math.random() * 500; for (let i = 0; i < 3; i++) tone({ amb: true,  freq: f, type: 'sine', start: i * 0.055, dur: 0.035, vol: 0.04 }); } });
      // ひぐらし：「カナカナカナ…」（高い音が速く震えながら、少しずつ下がって消えていく）
      const higurashi = () => { const base = 4100 + Math.random() * 300, n = 22, pan = Math.random() * 1.2 - 0.6;
        for (let i = 0; i < n; i++) { const k = 1 - i / n;
          tone({ amb: true,  freq: base * (1 - i * 0.004), to: base * (1 - i * 0.004) * 0.94, type: 'sine', start: i * 0.085, dur: 0.07, vol: 0.06 * (0.35 + 0.65 * k), attack: 0.008 }); } };
      after(2500, higurashi); every(11000, higurashi);
      // フクロウ（ときどき）
      const owl = () => { [[0, 0.45], [0.6, 0.22], [0.86, 0.3]].forEach(([st, d]) => tone({ amb: true,  freq: 400, to: 352, type: 'sine', start: st, dur: d, vol: 0.1, attack: 0.06 })); };
      after(7000, owl); every(17000, owl);
    } else if (!lw) {
      // 虫の声：高い音を細かく3回ずつ
      every(1700, () => { if (Math.random() < 0.7) { const f = 4200 + Math.random() * 600; for (let i = 0; i < 3; i++) tone({ amb: true,  freq: f, type: 'sine', start: i * 0.06, dur: 0.04, vol: 0.035 }); } });
      // フクロウ：ホー……ホーホー
      const owl = () => { [[0, 0.45], [0.6, 0.22], [0.86, 0.3]].forEach(([st, d]) => tone({ amb: true,  freq: 410, to: 360, type: 'sine', start: st, dur: d, vol: 0.12, attack: 0.06 })); };
      after(4000, owl); every(9000, owl);
    } else {
      // 心臓の鼓動（ドクン、ドクン）：だんだん強く
      let beat = 0;
      every(1500, () => { const k = Math.min(1, 0.4 + beat++ * 0.04);
        tone({ amb: true,  freq: 62, to: 40, type: 'sine', dur: 0.16, vol: 0.32 * k, attack: 0.01 });
        tone({ amb: true,  freq: 58, to: 38, type: 'sine', start: 0.22, dur: 0.14, vol: 0.24 * k, attack: 0.01 }); });
      // オルゴールのような音：短調の音をぽつぽつと、長く響かせる
      const notes = [N.A4, N.C5, N.E5, 622.3, N.A5, 466.2];
      every(2600, () => { if (Math.random() < 0.75) { const f = notes[Math.floor(Math.random() * notes.length)];
        tone({ amb: true,  freq: f, type: 'sine', dur: 2.2, vol: 0.06, attack: 0.01 }); tone({ amb: true,  freq: f * 2.01, type: 'sine', dur: 1.2, vol: 0.02, attack: 0.01 }); } });
    }
    return a;
  }
  /* ---------- 🎯 希望役職を選ぶ画面の音（オリジナルの合成音・audio/wish/） ----------
     loop：オルゴールのくり返し（BGMの音量） ／ end：残り10秒の盛り上がり（BGMの音量） ／ intro・pick・done：効果音 */
  const WISH_LOOP = 19.2, WISH_AT = 0.1;   // くり返しの長さ（秒）。mp3の頭に入る無音をよけるため、少し後ろから使う
  const wishBuf = {};
  let wishOn = false, wishPrev = null, wishBed = null, wishIv = null, wishT0 = 0, wishTm = null;
  function wishLoad() {
    if (!ensureCtx()) return;
    ['loop', 'end', 'intro', 'pick', 'done'].forEach(n => {
      if (wishBuf[n] !== undefined) return;
      wishBuf[n] = null;
      fetch('audio/wish/' + n + '.mp3').then(r => r.ok ? r.arrayBuffer() : Promise.reject(r.status))
        .then(b => new Promise((ok, ng) => { const p = ctx.decodeAudioData(b, ok, ng); if (p && p.catch) p.catch(ng); }))
        .then(b => { wishBuf[n] = b; if (n === 'loop' && wishOn && !wishBed && Date.now() >= wishT0) wishPlay('loop', 0); if (n === 'intro' && wishOn && Date.now() < wishT0 - 800) wishSfx('intro'); })
        .catch(() => { delete wishBuf[n]; });   // 読めなくてもゲームは止めない
    });
  }
  const wishVol = () => targetVolume() * 1.6;
  function wishFade(b, sec) {
    if (!b) return;
    const t = ctx.currentTime, g = b.gain.gain;
    try { g.cancelScheduledValues(t); g.setValueAtTime(Math.max(0.0001, g.value), t); g.linearRampToValueAtTime(0.0001, t + sec); b.src.stop(t + sec + 0.05); } catch (e) { /* 無視 */ }
  }
  function wishPlay(n, from) {
    if (!wishBuf[n] || !ready()) return;
    wishFade(wishBed, 0.8);
    const src = ctx.createBufferSource(), gain = ctx.createGain(), t = ctx.currentTime;
    src.buffer = wishBuf[n];
    if (n === 'loop') { src.loop = true; src.loopStart = WISH_AT; src.loopEnd = WISH_AT + WISH_LOOP; from = WISH_AT; }
    src.connect(gain); gain.connect(master);
    gain.gain.setValueAtTime(0.0001, t); gain.gain.linearRampToValueAtTime(Math.max(0.0001, wishVol()), t + (n === 'loop' ? 1.2 : 0.3));
    src.start(t, Math.min(from, src.buffer.duration - 0.05));
    wishBed = { src, gain, n, at: Date.now() };
  }
  function wishSfx(n) {
    if (!wishBuf[n] || !ready() || sfxGain() <= 0) return;
    const src = ctx.createBufferSource(), gain = ctx.createGain(); src.buffer = wishBuf[n]; gain.gain.value = sfxGain() * 0.9; src.connect(gain); gain.connect(master); src.start();
  }
  /** wish('load') 先に読み込む ／ 'start',曲が始まるまでの間 ／ 'tail',たった秒数 … 残り10秒 ／ 'pick' ／ 'done' ／ 'stop',元の曲に戻すか */
  function wish(cmd, v) {
    if (cmd === 'load') return wishLoad();
    if (cmd === 'pick' || cmd === 'done') return wishSfx(cmd);
    if (cmd === 'start' && !wishOn) {
      wishPrev = currentScene; setScene(null); wishOn = true; wishLoad();
      wishT0 = Date.now() + (v || 0); wishSfx('intro');
      if (v) wishTm = setTimeout(() => { if (wishOn && !wishBed) wishPlay('loop', 0); }, v); else wishPlay('loop', 0);   // v：曲が始まるまでの「間」（ミリ秒）
      wishIv = setInterval(() => { if (wishBed && Date.now() - wishBed.at > 1400) wishBed.gain.gain.setTargetAtTime(Math.max(0.0001, wishVol()), ctx.currentTime, 0.1); }, 250);   // 🔊で音量を変えたら、すぐ合わせる
    }
    if (cmd === 'tail' && wishOn && !(wishBed && wishBed.n === 'end')) wishPlay('end', Math.max(0, v || 0));
    if (cmd === 'stop' && wishOn) {
      wishOn = false; clearInterval(wishIv); clearTimeout(wishTm); wishFade(wishBed, 0.5); wishBed = null;
      if (v) setScene(wishPrev || 'lobby', true);
      wishPrev = null;
    }
  }

  /** 遠くで狼が遠吠えする（オープニングの決まった場面で） */
  function distantHowl() { const o = { vol: 0.22, pitch: 0.9 + Math.random() * 0.1, pan: Math.random() * 1.4 - 0.7 }; if (!howlFile(o)) howl(o); }

  /* ---------- 👑 音のファイルを1つ鳴らす（制作者の演出・エンディング。audio/○○.mp3） ----------
     clipLoad(['creator/sight']) 先に読み込む ／ clip('creator/sight', { at:何ミリ秒後, loop, vol }) → { stop(消えるまでの秒) }
     効果音の音量で鳴る。まだ読めていなければ、読めた時に途中から鳴らす（絵とずれないように） */
  const clipBuf = {}, clipOn = new Set();
  let clipIv = null;
  function clipLoad(names) {
    if (!ensureCtx()) return Promise.resolve();
    return Promise.all(names.map(n => clipBuf[n] || (clipBuf[n] = fetch('audio/' + n + '.mp3').then(r => r.ok ? r.arrayBuffer() : Promise.reject(r.status))
      .then(b => new Promise((ok, ng) => { const p = ctx.decodeAudioData(b, ok, ng); if (p && p.catch) p.catch(ng); }))
      .catch(() => { delete clipBuf[n]; return null; }))));
  }
  function clip(name, { at = 0, loop = false, vol = 1.3 } = {}) {
    const c = { dead: false, vol, stop(f = 0.1) { c.dead = true; clipOn.delete(c); if (c.src) try { const t = ctx.currentTime; c.g.gain.cancelScheduledValues(t); c.g.gain.setValueAtTime(c.g.gain.value, t); c.g.gain.linearRampToValueAtTime(0.0001, t + f); c.src.stop(t + f + 0.05); } catch (e) { /* 無視 */ } } };
    const t0 = Date.now() + at;
    clipLoad([name]).then(r => {
      const b = r && r[0], late = (Date.now() - t0) / 1000;
      if (!b || c.dead || !ready() || (!loop && late > b.duration - 0.1)) return;
      c.src = ctx.createBufferSource(); c.g = ctx.createGain(); c.src.buffer = b; c.src.loop = loop; c.g.gain.value = sfxGain() * vol;
      c.src.connect(c.g); c.g.connect(master); c.src.onended = () => clipOn.delete(c);
      c.src.start(ctx.currentTime + Math.max(0, -late), Math.max(0, loop ? 0 : late)); clipOn.add(c);
      if (!clipIv) clipIv = setInterval(() => { if (!clipOn.size) { clearInterval(clipIv); clipIv = null; return; } clipOn.forEach(x => x.g.gain.setTargetAtTime(sfxGain() * x.vol, ctx.currentTime, 0.05)); }, 250);   // 🔊で音量を変えたら、すぐ合わせる
    });
    return c;
  }

  window.LwAudio = {
    gate,
    hosting: false,
    unlock,
    setUiVisible,
    sfx: playSfx,
    scene: setScene,
    ambience, distantHowl, duck, wish, clip, clipLoad,
    get clips() { return clipOn.size; },
    setVolume, setMuted,
    get settings() { return { ...settings }; },
    get sceneName() { return currentScene; },
    get playing() { return { scene: pScene, paused: player.paused, vol: Math.round(pVol * 100) / 100, gain: !!gainNode, wish: wishOn ? (wishBed ? wishBed.n : 'wait') : '', wishVol: wishBed ? wishBed.gain.gain.value : 0 }; },   // 確認用
    get names() { return Object.keys(SFX); },
    isMissing(scene) { return missing[scene] ? true : (pScene === scene ? false : null); },
  };
})();
