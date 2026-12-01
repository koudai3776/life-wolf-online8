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
 *  ブラウザの仕様で、最初にクリック／タップするまで音は出せない。
 *  （最初の操作で自動的に解禁して、その場面のBGMを流し始める）
 * ===================================================================== */
(function () {
  const BGM_DIR  = 'audio/bgm/';
  const BGM_EXTS = ['mp3', 'ogg', 'm4a', 'wav'];
  const STORE_KEY = 'lwAudioSettings';

  const settings = { bgm: 0.35, sfx: 0.6, muted: false };
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
    if (saved) {
      if (typeof saved.bgm === 'number')   settings.bgm   = Math.min(1, Math.max(0, saved.bgm));
      if (typeof saved.sfx === 'number')   settings.sfx   = Math.min(1, Math.max(0, saved.sfx));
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
    return ctx;
  }
  function ready() {
    const c = ensureCtx();
    if (!c) return false;
    if (c.state === 'suspended') c.resume().catch(() => {});
    return c.state !== 'closed';
  }

  /* ---------- 効果音の部品 ---------- */
  function sfxGain() { return settings.muted ? 0 : settings.sfx; }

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
    const v = vol * sfxGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v), t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(master);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }

  /** ノイズ（フィルター付き） */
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

  const N = { C4: 261.6, D4: 293.7, E4: 329.6, F4: 349.2, G4: 392, A4: 440, B4: 493.9,
              C5: 523.3, D5: 587.3, E5: 659.3, G5: 784, A5: 880, C6: 1046.5 };

  /* ---------- 効果音の定義 ---------- */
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
    tick()   { tone({ freq: 1000, type: 'square', dur: 0.04, vol: 0.12 }); },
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
  const SCENES = ['lobby', 'day', 'vote', 'night', 'result'];
  const tracks = {};          // scene -> { el, missing }
  let currentScene = null;    // 流したい場面
  let unlocked = false;       // 最初の操作が済んだか
  let fadeTimer = null;

  function trackFor(scene) {
    if (tracks[scene]) return tracks[scene];
    const el = new Audio();
    el.loop = true;
    el.preload = 'auto';
    el.volume = 0;
    const t = { el, missing: false, extIdx: 0 };
    el.addEventListener('error', () => {
      t.extIdx++;
      if (t.extIdx < BGM_EXTS.length) {
        el.src = BGM_DIR + scene + '.' + BGM_EXTS[t.extIdx];
        el.load();
      } else {
        t.missing = true; // ファイルが無い場面は無音
      }
    });
    el.src = BGM_DIR + scene + '.' + BGM_EXTS[0];
    tracks[scene] = t;
    return t;
  }

  function targetVolume() { return settings.muted ? 0 : settings.bgm; }

  /** 全トラックの音量を、場面に応じた目標へなめらかに近づける（クロスフェード） */
  function startFade() {
    if (fadeTimer) return;
    fadeTimer = setInterval(() => {
      let busy = false;
      Object.keys(tracks).forEach(scene => {
        const t = tracks[scene];
        const goal = (scene === currentScene && unlocked && !t.missing) ? targetVolume() : 0;
        const cur = t.el.volume;
        const step = 0.04;
        let next = cur;
        if (cur < goal) next = Math.min(goal, cur + step);
        else if (cur > goal) next = Math.max(goal, cur - step);
        if (next !== cur) { t.el.volume = next; busy = true; }
        if (goal > 0 && t.el.paused && !t.missing) { t.el.play().catch(() => {}); busy = true; }
        if (goal === 0 && next === 0 && !t.el.paused) t.el.pause();
      });
      if (!busy) { clearInterval(fadeTimer); fadeTimer = null; }
    }, 60);
  }

  function setScene(scene) {
    if (!SCENES.includes(scene)) return;
    currentScene = scene;
    trackFor(scene);
    startFade();
  }

  /* ---------- 最初の操作で音を解禁 ---------- */
  function unlock() {
    if (unlocked) return;
    ready();
    unlocked = true;
    if (currentScene) startFade();
  }
  ['pointerdown', 'keydown', 'touchstart'].forEach(ev =>
    document.addEventListener(ev, unlock, { passive: true }));

  /* ---------- 設定操作 ---------- */
  function setVolume(kind, v) {
    v = Math.min(1, Math.max(0, v));
    settings[kind] = v;
    saveSettings();
    if (kind === 'bgm') startFade();
  }
  function setMuted(m) {
    settings.muted = !!m;
    saveSettings();
    startFade();
  }

  window.LwAudio = {
    sfx: playSfx,
    scene: setScene,
    setVolume, setMuted,
    get settings() { return { ...settings }; },
    get sceneName() { return currentScene; },
    get names() { return Object.keys(SFX); },
    isMissing(scene) { return tracks[scene] ? tracks[scene].missing : null; },
  };
})();
