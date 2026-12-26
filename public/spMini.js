/* =====================================================================
 * 📱 スマホ用の画面：ミニゲーム3つ・パチンコ・スロット（縦・横）
 *   ・見た目は spMini.css（<html> の spr・spr-port・spr-land の時だけ効く。PCには影響しない）
 *   ・ゲームの中身（確率・点数・動き）はさわらない。ここで足すのは「大きなボタン」と「見やすい数字」だけで、
 *     押すと今までのボタンやキーを代わりに押す
 *   ・パチンコの「🔁 連続」：押しっぱなしにしなくても打ち続ける（スマホだけ）
 * ===================================================================== */
(function () {
  const H = document.documentElement, on = () => H.classList.contains('spr');
  const E = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; if (tag === 'button') e.type = 'button'; return e; };
  const put = (e, h) => { if (e._h !== h) { e._h = h; e.innerHTML = h; } };
  const key = (type, k, code) => document.dispatchEvent(new KeyboardEvent(type, { key: k, code: code || '', bubbles: true, cancelable: true }));
  const num = n => Number(n).toLocaleString('ja-JP');

  /* ---------- ミニゲーム3つ：画面が作り直されるたびに、印とボタンを付ける ---------- */
  function mini(ov) {
    const st = ov.querySelector('.mg-stage'); if (!st || st.dataset.sm) return; st.dataset.sm = 1;
    const cv = st.querySelector('canvas'), chain = st.querySelector('#mg-chain');
    if (!cv) { st.classList.add('sm-whack'); return; }
    if (chain) { st.classList.add('sm-merge'); cv.parentElement.classList.add('sm-row'); chain.parentElement.classList.add('sm-side'); return; }
    st.classList.add('sm-run');
    const v = E('div', 'sm-view'); cv.before(v); v.appendChild(cv);
    const b = E('button', 'sm-jump', '⬆ ジャンプ<small>長押しで高くとぶ（画面のどこを押してもOK）</small>'); st.appendChild(b);
    st.addEventListener('pointerdown', e => {   // 絵の外を押しても、ジャンプ
      if (!on() || cv.contains(e.target) || e.target.closest('.mg-res')) return;
      e.preventDefault(); cv.dispatchEvent(new PointerEvent('pointerdown', { bubbles: false, cancelable: true }));
    });
  }

  /* ---------- パチンコ ---------- */
  function pachinko(ov) {
    if (ov.dataset.sm) return; ov.dataset.sm = 1;
    const $ = id => ov.querySelector('#' + id), wrap = ov.querySelector('.wrap');
    const info = E('div', 'sm-info', '<div></div><div></div><div></div><div class="top"></div>'), ctl = E('div', 'sm-ctl');
    ctl.innerHTML = `<div class="sm-i"><button type="button" data-a="man" aria-label="説明書">📖<i> 説明書</i></button><button type="button" data-a="data" aria-label="データ">📊<i> データ</i></button></div>
      <div class="sm-seg"><button type="button" data-p="55">◀ 左打ち</button><button type="button" data-p="100">右打ち ▶</button></div>
      <label class="sm-r"><span>強さ</span><input type="range" min="0" max="100" aria-label="打ち出しの強さ"><b></b></label>
      <div class="sm-f"><button type="button" class="sm-fire"></button><button type="button" class="sm-lock" aria-label="連続で打つ"></button></div>`;
    wrap.append(info, ctl);
    const range = ctl.querySelector('input'), rv = ctl.querySelector('b'), fire = ctl.querySelector('.sm-fire'), lock = ctl.querySelector('.sm-lock'), org = $('pc-fire'), pow = $('pc-pow');
    let keep = false;
    const st = () => Pachinko._st(), setPow = v => { pow.value = v; pow.dispatchEvent(new Event('input')); tick(); };
    const blocked = () => document.hidden || !!ov.querySelector('.manual, .res') || !st() || st().over;
    const shoot = () => org.onpointerdown({ preventDefault() {} });
    range.oninput = () => setPow(range.value);
    ctl.querySelector('.sm-seg').onclick = e => { const b = e.target.closest('button'); if (b) setPow(b.dataset.p); };
    ctl.querySelector('.sm-i').onclick = e => { const b = e.target.closest('button'); if (b) $(b.dataset.a === 'man' ? 'pc-man' : 'pc-dbtn').click(); };
    let push = false;
    fire.addEventListener('pointerdown', e => {
      e.preventDefault(); if (blocked()) return;
      const s = st(); if (s.spin && s.spin.pushWait) { push = true; key('keydown', ' ', 'Space'); } else shoot();   // リーチの「PUSH」の時は、このボタンが PUSH になる
      tick();
    });
    addEventListener('pointerup', up); addEventListener('pointercancel', up);
    function up() { if (push) { push = false; key('keyup', ' ', 'Space'); } }
    lock.onclick = () => { keep = !keep; tick(); };
    function tick() {
      if (!ov.isConnected || !window.Pachinko || !Pachinko.isOpen) { clearInterval(iv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); return; }
      const s = st(); if (!s) return;
      if (!on()) keep = false;
      if (keep && s.over) keep = false;   // 玉がなくなったら止める
      if (keep && !s.firing && !blocked()) shoot();
      const p = Math.round(s.pow * 100), pw = !!(s.spin && s.spin.pushWait), c = info.children;
      if (document.activeElement !== range || +range.value !== p) range.value = p; put(rv, p + '%');
      ctl.querySelectorAll('.sm-seg button').forEach((b, i) => b.classList.toggle('on', i ? p >= 90 : p >= 40 && p <= 70));
      put(c[0], s.kaku ? `<small>🌕 ST中 ${$('pc-pv').textContent}</small><b>残り ${s.stLeft}回転</b>` : s.jitan > 0 ? `<small>⏱ 時短中</small><b>残り ${s.jitan}回転</b>` : `<small>大当たり確率</small><b class="y">${$('pc-pv').textContent}</b>`);
      c[0].classList.toggle('hot', !!(s.kaku || s.jitan > 0));
      put(c[1], `<small>持ち玉</small><b class="bal${s.balls > 99999 ? ' lg' : ''}">${num(s.balls)}<i>発</i></b>`);
      put(c[2], `<span><b>${s.sinceHit}</b>回転</span><span>大当たり <b>${s.hits}</b>回</span>`);
      put(c[3], s.bestRen ? `<small>🏆 この台の最高</small><span><b>${s.bestRen}</b>連</span><span>TOTAL <b>+${num(s.bestTot)}</b>発</span>` : ''); c[3].classList.toggle('on', !!s.bestRen);
      fire.classList.toggle('on', s.firing); fire.classList.toggle('push', pw); put(fire, pw ? { long: '🔘 長押し！', mash: '🔘 連打！' }[(s.spin.r.btn || {}).type] || '🔘 PUSH！' : keep ? '連続で打っています' : '長押しで打つ');
      lock.classList.toggle('on', keep); put(lock, `🔁 連続<br>${keep ? 'ON' : 'OFF'}`);
    }
    const iv = setInterval(tick, 90); tick();
  }

  /* ---------- スロット ---------- */
  function slot(ov) {
    if (ov.dataset.sm) return; ov.dataset.sm = 1;
    const $ = id => ov.querySelector('#' + id), wrap = ov.querySelector('.wrap');
    const info = E('div', 'sm-info', '<div></div><div></div><div></div><div class="top"></div>'), ctl = E('div', 'sm-ctl');
    ctl.innerHTML = `<div class="sm-i"><button type="button" data-a="man" aria-label="説明書">📖<i> 説明書</i></button><button type="button" data-a="data" aria-label="データ">📊<i> データ</i></button></div>
      <button type="button" class="lev">🎰 レバー（まわす）</button><div class="sm-st">${[1, 2, 3].map(i => `<button type="button" data-k="${i}" aria-label="リール${i}を止める">STOP</button>`).join('')}</div>`;
    wrap.append(info, ctl);
    const lev = ctl.querySelector('.lev'), stops = [...ctl.querySelectorAll('.sm-st button')], probs = [...$('sl-prob').querySelectorAll('b')].map(b => b.textContent);
    ctl.querySelector('.sm-i').onclick = e => { const b = e.target.closest('button'); if (b) $(b.dataset.a === 'man' ? 'sl-man' : 'sl-dbtn').click(); };
    lev.addEventListener('pointerdown', e => { e.preventDefault(); const s = Slot._st(); if (s && s.phase === 'idle') key('keydown', ' ', 'Space'); tick(); });
    stops.forEach(b => b.addEventListener('pointerdown', e => { e.preventDefault(); key('keydown', b.dataset.k); tick(); }));
    function tick() {
      if (!ov.isConnected || !window.Slot || !Slot.isOpen) { clearInterval(iv); return; }
      const s = Slot._st(); if (!s) return; const c = info.children, rt = s.rt > 0 && !s.bonus;
      put(c[0], rt ? `<small>🌕 RT中</small><b>残り ${s.rt}G</b>` : `<span>BIG <b class="y">${probs[0]}</b></span><span>REG <b class="y">${probs[1]}</b></span>`); c[0].classList.toggle('hot', rt);
      put(c[1], `<small>持ちメダル</small><b class="bal${s.medals > 99999 ? ' lg' : ''}">${num(s.medals)}<i>枚</i></b>`);
      put(c[2], `<span><b>${s.since}</b>G</span><span>BIG <b>${s.nBig}</b> ／ REG <b>${s.nReg}</b></span>`);
      put(c[3], s.bestRen ? `<small>🏆 この台の最高</small><span><b>${s.bestRen}</b>連</span><span>TOTAL <b>+${num(s.bestTot)}</b>枚</span>` : ''); c[3].classList.toggle('on', !!s.bestRen);
      lev.classList.toggle('dim', s.phase !== 'idle');
      stops.forEach((b, i) => { const r = s.reels[i]; b.classList.toggle('dim', !(s.phase === 'spin' && r.spin && r.target == null && !s.freezeSpin)); });
    }
    const iv = setInterval(tick, 60); tick();
  }

  /* ---------- 開かれたら付ける ---------- */
  new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => {
    if (n.id === 'mg-ov') { new MutationObserver(() => mini(n)).observe(n, { childList: true }); mini(n); }
    if (n.id === 'pc-ov') pachinko(n);
    if (n.id === 'sl-ov') slot(n);
  }))).observe(document.body, { childList: true });
})();
