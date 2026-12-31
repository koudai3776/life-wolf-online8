/* ═══════════════════════════════════════════════════════════════════
 * 👑 制作者の演出を流す係（人狼ONLINE・LIFE WOLF 共通）：絵は creatorFx.js と creatorEnd.js、音は audio/creator/
 *   CreatorShow.preload(end)       … 先に読み込む（end：エンディングの番号）
 *   CreatorShow.fx(kind, opt)      … 能力の演出を画面いっぱいに流す → 終わると resolve
 *       kind：rebirth 輪廻転生 / blessing 加護 / sight 千里眼 / save ためる / use まとめて使う
 *       unlock 実績100個の瞬間（TOPページ。myPage.js の playKing から）
 *       rebirth と blessing は全員の画面に同じ長さで出る（mine：本人なら金色の姿、ほかの人には黒い影）
 *   CreatorShow.ending('1', stats) … 専用のエンディング → 続けてよければ true
 *   CreatorShow.title()            … 「👑 制作者の勝利」の文字（1.5秒） → 続けてよければ true
 *   CreatorShow.stop()             … 全部止める
 *   ・裏の画面では絵の更新が止まるので、終わりは時計（setTimeout）でも決める ・画面の向きを変えたら、続きから描き直す
 * ═══════════════════════════════════════════════════════════════════ */
(() => {
  'use strict';
  const IMG = { open: 'image/creator.webp', closed: 'image/creator_closed.webp', glow: 'image/creator_glow.webp', shadow: 'image/creator_shadow.webp' };
  const SND = { rebirth: ['rebirth'], blessing: ['blessing'], sight: ['sight'], save: ['save'], use: ['whip', 'hit', 'don'], unlock: ['save', 'warn', 'don', 'title'] };
  const calm = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches || !!(window.MyPage && MyPage.prefs && MyPage.prefs().calm); } catch (e) { return false; } };
  const A = () => window.LwAudio, path = n => 'creator/' + n, clip = (n, o) => A() && A().clip ? A().clip(path(n), o) : { stop() {} };
  const lib = f => new Promise((ok, ng) => { const s = document.createElement('script'); s.src = f; s.onload = ok; s.onerror = ng; document.head.appendChild(s); });
  let fxP = null, endP = null, cur = null, ttl = null;
  // 使う時に初めて読み込む（制作者がいない部屋では、何も読まない）
  const fxReady = () => fxP || (fxP = lib('common/creatorFx.js').then(() => CreatorFx.load(IMG)).catch(e => { fxP = null; throw e; }));
  const endReady = () => endP || (endP = lib('common/creatorEnd.js').then(() => CreatorEnd.load({ open: IMG.open, glow: IMG.glow })).catch(e => { endP = null; throw e; }));
  const sounds = l => { try { if (A() && A().clipLoad) return A().clipLoad(l.map(path)); } catch (e) { /* 無視 */ } return Promise.resolve(); };
  const within = (p, ms) => Promise.race([p, new Promise((_, ng) => setTimeout(() => ng(new Error('late')), ms))]);
  function preload(end) {
    fxReady().catch(() => {}); sounds([].concat(...Object.values(SND)));
    if (end) setTimeout(() => { endReady().catch(() => {}); sounds(['ending' + end, 'title']); }, 4000);
  }
  /** 絵を流す。画面の大きさが変わったら続きから描き直す。止める関数を返す */
  function run(host, play, len, done) {
    const t0 = performance.now(); let live = true, rz = null;
    const go = () => play(host, performance.now() - t0);
    const end = () => { if (!live) return; live = false; clearTimeout(tm); clearTimeout(rz); removeEventListener('resize', re); host.querySelectorAll('canvas').forEach(c => { c._stop = true; }); };
    const re = () => { clearTimeout(rz); rz = setTimeout(() => { if (live) go(); }, 200); };
    const tm = setTimeout(() => { if (live) { end(); done(); } }, len);
    addEventListener('resize', re); go(); return end;
  }
  function fx(kind, opt = {}) {
    if (cur) cur.close();
    return new Promise(done => {
      const el = document.createElement('div'), me = cur = { cl: [], end: null, close() { if (cur !== me) return; cur = null; clearInterval(me.iv); if (me.end) me.end(); me.cl.forEach(c => c.stop(.25)); el.style.opacity = 0; setTimeout(() => el.remove(), 260); done(); } };
      el.className = 'cr-fx'; el.setAttribute('role', 'status'); el.setAttribute('aria-label', opt.label || ''); document.body.appendChild(el);
      if (opt.tap) el.addEventListener('click', me.close);
      within(Promise.all([fxReady(), sounds(SND[kind])]), 2500).then(() => {
        if (cur !== me) return;
        const v = opt.votes || 1;
        if (kind === 'use') { const st = Math.min(130, 1050 / v), n = Math.min(v, 12); for (let i = 0; i < n; i++) { const t = i * st * (v > 1 ? (v - 1) / Math.max(1, n - 1) : 1); me.cl.push(clip('whip', { at: 600 + t }), clip('hit', { at: 1000 + t })); } me.cl.push(clip('don', { at: 1040 + (v - 1) * st })); }
        else if (kind === 'unlock') me.cl.push(clip('save', { at: 1150 }), clip('warn', { at: 2900 }), clip('don', { at: 5560 }), clip('title', { at: 5600, vol: 1.25 }));   // 数え終わり → 影の目 → 姿を現す
        else me.cl.push(clip(SND[kind][0]));
        me.end = run(el, (h, from) => CreatorFx.play(h, kind, Object.assign({ calm: calm() }, opt, { from })), CreatorFx.LEN[kind], me.close);
        if (opt.until) me.iv = setInterval(() => { if (opt.until()) me.close(); }, 150);
      }).catch(() => me.close());   // 読み込めない時は、演出なしで先へ
    });
  }
  function ending(no, stats, mine) {   // mine … 自分が制作者で勝った（最後まで見たら、実績101〜103）
    if (!window.EndingFx || !EndingFx.custom) return Promise.resolve(true);
    sounds(['title']);
    return EndingFx.custom({ scene: 'creator_' + no, noAch: true, onWatched: () => { if (mine && window.MyPage && MyPage.creatorEnding) MyPage.creatorEnding(no); }, load: within(Promise.all([endReady(), sounds(['ending' + no])]), 8000),
      run(host, fin) { const c = clip('ending' + no, { vol: 1.25 }), end = run(host, (h, from) => CreatorEnd.play(h, no, { dark: true, stats, calm: calm(), from }), CreatorEnd.TOTAL, fin); return () => { c.stop(.5); end(); }; } });
  }
  function title() {
    if (ttl) ttl(false);
    return new Promise(done => {
      const el = document.createElement('div'); el.className = 'cr-ttl' + (calm() ? ' calm' : ''); el.innerHTML = '<i></i><b>👑 制作者の勝利</b>'; document.body.appendChild(el);
      const c = clip('title', { vol: 1.25 }), tm = setTimeout(() => ttl(true), 1500);
      ttl = ok => { ttl = null; clearTimeout(tm); if (!ok) c.stop(.2); el.classList.add('out'); setTimeout(() => el.remove(), 470); done(ok); };
    });
  }
  function stop() { if (cur) cur.close(); if (ttl) ttl(false); }

  const st = document.createElement('style');
  st.textContent = `
.cr-fx{position:fixed;inset:0;z-index:9620;overflow:hidden;transition:opacity .25s}
.cr-ttl{position:fixed;inset:0;z-index:9620;display:flex;align-items:center;justify-content:center;overflow:hidden;background:radial-gradient(circle at 50% 50%,#3a0612 0%,#120208 45%,#000 80%);animation:crTin .16s}
.cr-ttl i{position:absolute;left:50%;top:50%;width:220vmax;height:220vmax;margin:-110vmax;background:repeating-conic-gradient(rgba(200,24,46,.2) 0 7deg,transparent 7deg 18deg);animation:crTsp 22s linear infinite}
.cr-ttl b{position:relative;font:900 clamp(32px,8vw,92px)/1.3 "Noto Sans JP","Hiragino Sans","Yu Gothic UI",sans-serif;letter-spacing:.06em;white-space:nowrap;color:#ecd09a;text-shadow:0 0 22px rgba(255,20,50,.95),0 0 70px rgba(200,0,40,.8),0 4px 0 #2a0008;animation:crTpop .48s cubic-bezier(.2,1.2,.4,1)}
.cr-face{display:block;width:118px;height:170px;margin:0 auto;background:url(image/creator.webp) center/contain no-repeat}@media(max-height:620px){.cr-face{width:76px;height:110px}}@media(max-height:430px){.cr-face{width:46px;height:66px}}
.cr-ic{display:inline-block;width:30px;height:30px;box-sizing:border-box;border-radius:8px;border:1.5px solid #ffd76a;background:#2a1a3a url(image/creator_icon.webp) center/cover no-repeat;vertical-align:middle;box-shadow:0 0 9px rgba(255,200,80,.7)}
.cr-ttl.out{opacity:0;transition:opacity .45s;pointer-events:none}.cr-ttl.calm i,.cr-ttl.calm b{animation:none}
@keyframes crTin{from{opacity:0}}@keyframes crTsp{to{transform:rotate(360deg)}}@keyframes crTpop{0%{transform:scale(2.2);opacity:0}70%{transform:scale(.96);opacity:1}}`;
  document.head.appendChild(st);
  window.CreatorShow = { preload, fx, ending, title, stop, clip, sounds, playing: () => !!cur || !!ttl };
})();
