/* LIFE WOLF：マスイベントの演出（脱落あり・なし共通）
 *  ① カードがめくれて登場 ② マスごとのテーマ演出 ③ 金額のカウントアップ＆ヘッダー資産の数字が動く
 *  ④ 大当たり・大損の特別演出 ⑤ マスごとの効果音
 *  使い方：LwEventFx.card(panel, ev, { who, isMe, showAmount, amtColor, dirText, dirColor }) → カードを描いて演出する
 *          LwEventFx.asset(fromValue, toValue) → ヘッダーの資産を動かす */
(function () {
  const reduce = (() => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } })();
  const css = `
.evx{perspective:900px;margin-top:8px}
.evx-flip{position:relative;transform-style:preserve-3d}
.evx-face{border-radius:10px;padding:12px 10px;backface-visibility:hidden;-webkit-backface-visibility:hidden;position:relative;overflow:hidden}
.evx-back{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;transform:rotateY(180deg);
  border:2px solid var(--c);background:radial-gradient(circle at 50% 40%,var(--b2),var(--b1));box-shadow:0 0 22px var(--g)}
.evx-back .mk{font-size:34px;filter:drop-shadow(0 0 10px var(--g))}
.evx-back .lb{margin-top:4px;font-size:12px;font-weight:800;letter-spacing:4px;color:var(--c)}
.evx-back::after{content:'';position:absolute;inset:6px;border:1px dashed var(--c);border-radius:7px;opacity:.45}
.evx-front{border:1px solid var(--c);background:linear-gradient(160deg,var(--b2),var(--b1));box-shadow:0 0 16px var(--g)}
.evx-icon{font-size:30px;text-align:center;line-height:1.2;position:relative;z-index:2}
.evx-title{font-size:15px;font-weight:900;text-align:center;margin:2px 0;color:#fff;position:relative;z-index:2;text-shadow:0 0 10px var(--g)}
.evx-who{font-size:11px;color:#9aa6cc;text-align:center;position:relative;z-index:2}
.evx-amt{font-size:24px;font-weight:900;text-align:center;margin:8px 0 6px;position:relative;z-index:2;font-variant-numeric:tabular-nums}
.evx-desc{font-size:11px;color:#a9b2d6;text-align:center;position:relative;z-index:2}
.evx-boost{text-align:center;font-size:11px;color:#ffcc55;margin-top:2px;position:relative;z-index:2}
/* マスごとの色 */
.evx-work{--c:#4f86ff;--b1:#08111f;--b2:#0f2347;--g:rgba(80,140,255,.45)}
.evx-fate{--c:#8fe86a;--b1:#071405;--b2:#1f3a0c;--g:rgba(150,240,100,.45)}
.evx-happen{--c:#ffcc22;--b1:#120c02;--b2:#2a1c06;--g:rgba(255,190,30,.4)}
.evx-social{--c:#4fd88a;--b1:#06140c;--b2:#0e2c1b;--g:rgba(80,220,140,.4)}
.evx-bond{--c:#ff7ab8;--b1:#16070f;--b2:#36122a;--g:rgba(255,110,180,.45)}
.evx-goal,.evx-start{--c:#c98bff;--b1:#120720;--b2:#2c1247;--g:rgba(200,130,255,.5)}
/* ハプニング：上下に警告ストライプ */
.evx-happen .evx-front::before,.evx-happen .evx-front::after{content:'';position:absolute;left:0;right:0;height:7px;z-index:1;
  background:repeating-linear-gradient(-45deg,#ffcc22 0 9px,#111 9px 18px);animation:evxStripe 1s linear infinite}
.evx-happen .evx-front::before{top:0}.evx-happen .evx-front::after{bottom:0}
@keyframes evxStripe{to{background-position:25px 0}}
/* 仕事：方眼の背景 */
.evx-work .evx-front{background-image:linear-gradient(160deg,rgba(15,35,71,.92),rgba(8,17,31,.95)),
  repeating-linear-gradient(0deg,rgba(79,134,255,.12) 0 1px,transparent 1px 14px),repeating-linear-gradient(90deg,rgba(79,134,255,.12) 0 1px,transparent 1px 14px)}
/* ラッキー：スロット */
.evx-reel{height:42px;margin:0 auto 2px;width:64px;border-radius:8px;overflow:hidden;position:relative;z-index:2;
  background:#061003;border:2px solid #8fe86a;box-shadow:inset 0 6px 10px rgba(0,0,0,.8),0 0 14px rgba(150,240,100,.5)}
.evx-reel .rl{font-size:28px;line-height:42px;text-align:center}
.evx-fate .evx-front .shine{position:absolute;inset:-40%;z-index:1;background:conic-gradient(from 0deg,transparent 0 20deg,rgba(170,255,120,.16) 30deg,transparent 40deg 80deg,rgba(170,255,120,.12) 90deg,transparent 100deg);animation:evxSpin 6s linear infinite}
@keyframes evxSpin{to{transform:rotate(360deg)}}
/* 浮かんで消える粒 */
.evx-pt{position:fixed;z-index:9200;pointer-events:none;line-height:1;will-change:transform,opacity}
/* 号外（社会マス・全員の画面） */
.evx-news{position:fixed;left:50%;top:44%;z-index:9300;width:360px;padding:14px 18px 16px;background:#f1ead8;color:#1b1b1b;
  border-radius:3px;box-shadow:0 18px 50px rgba(0,0,0,.65);font-family:'Yu Mincho','Hiragino Mincho ProN',serif;pointer-events:none}
.evx-news .hd{display:flex;justify-content:space-between;align-items:center;border-bottom:3px double #1b1b1b;padding-bottom:4px;font-size:11px}
.evx-news .gg{font-size:34px;font-weight:900;color:#c4161c;letter-spacing:6px}
.evx-news .tt{font-size:26px;font-weight:900;margin-top:8px;line-height:1.25}
.evx-news .ds{font-size:13px;margin-top:6px;color:#333}
.evx-news .am{font-size:20px;font-weight:900;margin-top:6px}
/* 大当たり・大損（自分の画面全体） */
.evx-big{position:fixed;inset:0;z-index:9250;pointer-events:none;display:flex;flex-direction:column;align-items:center;justify-content:center}
.evx-big .bt{font-size:56px;font-weight:900;letter-spacing:4px;text-align:center}
.evx-big .bs{font-size:30px;font-weight:900;margin-top:6px;font-variant-numeric:tabular-nums}
.evx-big.win{background:radial-gradient(circle at 50% 50%,rgba(255,210,80,.35),rgba(0,0,0,0) 65%)}
.evx-big.win .bt{color:#ffe27a;text-shadow:0 0 24px rgba(255,190,40,.95),0 4px 0 #7a4a00}
.evx-big.win .bs{color:#fff2b0;text-shadow:0 0 16px rgba(255,190,40,.8)}
.evx-big.lucky{background:radial-gradient(circle at 50% 50%,rgba(90,230,130,.3),rgba(0,0,0,0) 62%)}
.evx-big.lucky .bt{color:#b8ffcf;text-shadow:0 0 24px rgba(60,230,120,.95),0 4px 0 #0b4a22}
.evx-big.lucky .bs{color:#fff4b8;font-size:26px;text-shadow:0 0 14px rgba(255,210,80,.8)}
.evx-gift{font-size:16px !important;color:#ffb3d6;text-shadow:0 0 12px rgba(255,110,180,.7)}
.evx-lucky{font-size:19px !important;color:#ffe27a;text-shadow:0 0 12px rgba(255,200,60,.7)}
.evx-big.lose{background:radial-gradient(circle at 50% 50%,rgba(120,0,10,.45),rgba(0,0,0,.55) 75%)}
.evx-big.lose .bt{color:#ff5a66;text-shadow:0 0 24px rgba(255,20,40,.95),0 4px 0 #300}
.evx-big.lose .bs{color:#ffb0b6}
.evx-crack{position:fixed;inset:0;z-index:9251;pointer-events:none}
.evx-conf{position:fixed;top:-20px;z-index:9260;width:9px;height:14px;pointer-events:none;border-radius:2px}
/* ヘッダーの資産：増減が浮かぶ */
.evx-delta{position:fixed;z-index:9300;pointer-events:none;font-size:14px;font-weight:900;white-space:nowrap;text-shadow:0 1px 3px #000}
/* くす玉（GOAL・START） */
.evx-kusu{position:fixed;left:50%;top:-6px;z-index:9300;pointer-events:none;width:120px;height:120px;margin-left:-60px;transform-origin:50% 0;scale:1.4}
.evx-kusu .hf{position:absolute;top:0;width:60px;height:120px;overflow:hidden}
.evx-kusu .hf i{position:absolute;top:0;width:120px;height:120px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#ffd86a,#e2a400 60%,#9a6a00)}
.evx-kusu::before{content:'';position:absolute;left:50%;top:-40px;width:3px;height:46px;margin-left:-1px;background:#d8262c}
.evx-kusu .hf i::after{content:'';position:absolute;top:0;bottom:0;left:50%;width:2px;margin-left:-1px;background:rgba(120,70,0,.7)}
.evx-kusu .hf.l{left:0}.evx-kusu .hf.r{right:0}.evx-kusu .hf.r i{right:0}
.evx-kusu .tag{position:absolute;left:50%;top:104px;transform:translateX(-50%);background:#fff;color:#c4161c;font-weight:900;font-size:15px;
  padding:6px 10px;border:2px solid #c4161c;writing-mode:vertical-rl;letter-spacing:3px;opacity:0;white-space:nowrap}
`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  const MARK = { work: ['💼', '仕事'], fate: ['🎲', 'ラッキー'], happen: ['❗', 'ハプニング'], social: ['🌍', '社会'], bond: ['🤝', '縁'], goal: ['⭐', 'GOAL'], start: ['🏠', 'START'] };
  const fmt = n => Math.round(n).toLocaleString('ja-JP');
  const yen = n => (n > 0 ? '+' : n < 0 ? '-' : '±') + fmt(Math.abs(n)) + '円';
  const sfx = n => { try { if (window.LwAudio) LwAudio.sfx(n); } catch (e) {} };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const center = el => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, r }; };

  /** el から粒（絵文字）を浮かばせる */
  function float(el, chars, n, o = {}) {
    if (reduce || !el) return;
    const c = center(el), { spread = 120, rise = 110, size = 18, dur = 1300 } = o;
    for (let i = 0; i < n; i++) {
      const d = document.createElement('div'); d.className = 'evx-pt'; d.textContent = chars[i % chars.length];
      d.style.left = (c.x + (Math.random() - .5) * c.r.width * .8) + 'px'; d.style.top = (c.y + c.r.height * .2) + 'px';
      d.style.fontSize = (size * (.7 + Math.random() * .6)) + 'px'; document.body.appendChild(d);
      const dx = (Math.random() - .5) * spread, dy = -rise * (.6 + Math.random() * .6);
      d.animate([{ transform: 'translate(-50%,0) scale(.4)', opacity: 0 }, { transform: `translate(calc(-50% + ${dx * .4}px),${dy * .4}px) scale(1)`, opacity: 1, offset: .3 },
        { transform: `translate(calc(-50% + ${dx}px),${dy}px) scale(.9) rotate(${(Math.random() - .5) * 60}deg)`, opacity: 0 }],
        { duration: dur + Math.random() * 500, delay: Math.random() * 300, easing: 'cubic-bezier(.2,.7,.4,1)', fill: 'both' }).onfinish = () => d.remove();
    }
  }
  /** 数字をくるくる動かす */
  function countUp(el, from, to, ms, fmtFn, stillValid) {
    if (!el) return;
    if (reduce) { el.textContent = fmtFn(to); return; }
    const t0 = performance.now();
    const step = t => {
      if (stillValid && !stillValid()) return;   // 途中で値が変わった：上書きしない（画面側がもう本当の値を出している）
      const k = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - k, 3); el.textContent = fmtFn(from + (to - from) * e); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  /** 紙吹雪 */
  function confetti(n, colors) {
    if (reduce) return;
    const cols = colors || ['#ffd23f', '#ff5d8f', '#4fd1ff', '#7dff8a', '#b388ff', '#ff9f43'];
    for (let i = 0; i < n; i++) {
      const d = document.createElement('div'); d.className = 'evx-conf';
      d.style.left = (Math.random() * 100) + 'vw'; d.style.background = cols[i % cols.length]; document.body.appendChild(d);
      const dx = (Math.random() - .5) * 200, rot = (Math.random() - .5) * 1440;
      d.animate([{ transform: 'translate(0,0) rotate(0)' }, { transform: `translate(${dx}px,${innerHeight + 60}px) rotate(${rot}deg)` }],
        { duration: 1800 + Math.random() * 1600, delay: Math.random() * 500, easing: 'cubic-bezier(.25,.4,.5,1)', fill: 'both' }).onfinish = () => d.remove();
    }
  }

  /** ② 号外（社会マス）：新聞が回転しながら飛んでくる */
  function newspaper(ev, amtText) {
    if (reduce) return Promise.resolve();
    const d = document.createElement('div'); d.className = 'evx-news';
    d.innerHTML = `<div class="hd"><span>人狼村タイムズ</span><span class="gg">号外</span><span>第${Math.floor(Math.random() * 900 + 100)}号</span></div>
      <div class="tt">${esc(ev.icon || '')} ${esc(ev.name)}</div><div class="ds">${esc(ev.desc || '')}</div>
      <div class="am" style="color:${ev.amount >= 0 ? '#0a7a35' : '#b3121a'}">全員 ${esc(amtText)}</div>`;
    document.body.appendChild(d);
    sfx('social');
    const a = d.animate([
      { transform: 'translate(-50%,-50%) rotate(-900deg) scale(.05)', opacity: 0 },
      { transform: 'translate(-50%,-50%) rotate(-8deg) scale(1.08)', opacity: 1, offset: .32 },
      { transform: 'translate(-50%,-50%) rotate(-4deg) scale(1)', opacity: 1, offset: .4 },
      { transform: 'translate(-50%,-50%) rotate(-4deg) scale(1)', opacity: 1, offset: .86 },
      { transform: 'translate(-50%,-80%) rotate(6deg) scale(.9)', opacity: 0 },
    ], { duration: 2600, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'both' });
    return new Promise(res => { a.onfinish = () => { d.remove(); res(); }; });
  }
  /** くす玉（GOAL・START） */
  function kusudama(text) {
    if (reduce) return;
    const k = document.createElement('div'); k.className = 'evx-kusu';
    k.innerHTML = `<div class="hf l"><i></i></div><div class="hf r"><i></i></div><div class="tag">${esc(text)}</div>`;
    document.body.appendChild(k);
    const [l, r] = k.querySelectorAll('.hf'), tag = k.querySelector('.tag');
    k.animate([{ transform: 'translateY(-130px)' }, { transform: 'translateY(0)' }], { duration: 450, easing: 'cubic-bezier(.3,1.5,.6,1)', fill: 'both' });
    setTimeout(() => {
      sfx('win');
      l.style.transformOrigin = '100% 0'; r.style.transformOrigin = '0 0';
      l.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(-50deg)' }], { duration: 500, easing: 'ease-out', fill: 'both' });
      r.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(50deg)' }], { duration: 500, easing: 'ease-out', fill: 'both' });
      tag.animate([{ opacity: 0, transform: 'translate(-50%,-20px)' }, { opacity: 1, transform: 'translate(-50%,0)' }], { duration: 400, fill: 'both' });
      confetti(70);
    }, 550);
    setTimeout(() => k.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 500, fill: 'both' }).onfinish = () => k.remove(), 3200);
  }
  /** ④ 大当たり・大損（自分の画面全体） */
  function bigFx(ev) {
    if (reduce) return;
    const win = ev.amount > 0;
    const d = document.createElement('div'); d.className = 'evx-big ' + (win ? 'win' : 'lose');
    d.innerHTML = `<div class="bt">${win ? '🌈 大当たり！' : '💥 大ピンチ…'}</div><div class="bs">${esc(yen(ev.amount))}</div>`;
    document.body.appendChild(d);
    const bt = d.querySelector('.bt'), bs = d.querySelector('.bs');
    countUp(bs, 0, ev.amount, 1000, yen);
    bt.animate([{ transform: 'scale(2.6)', opacity: 0 }, { transform: 'scale(.92)', opacity: 1, offset: .6 }, { transform: 'scale(1)', opacity: 1 }], { duration: 520, easing: 'cubic-bezier(.2,1.4,.4,1)', fill: 'both' });
    if (win) {
      sfx('extend'); confetti(110);
    } else {
      sfx('impact');
      // 稲妻とひび割れ
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('class', 'evx-crack');
      svg.setAttribute('viewBox', '0 0 100 100'); svg.setAttribute('preserveAspectRatio', 'none');
      const P = [['M50 0 L46 22 L54 30 L44 52 L52 60 L40 100', 1.1], ['M46 22 L30 30 L22 46', .5], ['M54 30 L70 36 L78 52', .5], ['M44 52 L60 66 L64 84', .45], ['M52 60 L30 70', .4]];
      svg.innerHTML = P.map(([dd, w]) => `<path d="${dd}" fill="none" stroke="#ffd6da" stroke-width="${w}" vector-effect="non-scaling-stroke" style="filter:drop-shadow(0 0 4px #ff2a40)"/>`).join('');
      document.body.appendChild(svg);
      svg.querySelectorAll('path').forEach((p, i) => { const L = 200; p.style.strokeDasharray = L; p.style.strokeDashoffset = L;
        p.animate([{ strokeDashoffset: L }, { strokeDashoffset: 0 }], { duration: 260, delay: 80 + i * 70, fill: 'both', easing: 'ease-out' }); });
      d.animate([{ filter: 'brightness(3)' }, { filter: 'brightness(1)' }], { duration: 300 });
      const root = document.getElementById('s-game') || document.body;
      root.animate([{ transform: 'translate(0,0)' }, { transform: 'translate(-14px,7px)' }, { transform: 'translate(12px,-8px)' }, { transform: 'translate(-8px,-4px)' }, { transform: 'translate(5px,4px)' }, { transform: 'none' }], { duration: 520 });
      setTimeout(() => svg.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 600, fill: 'both' }).onfinish = () => svg.remove(), 2000);
    }
    setTimeout(() => d.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 600, fill: 'both' }).onfinish = () => d.remove(), 2200);
  }

  /** 🍀 ラッキー：自分の画面に「LUCKY!」＋四つ葉が広がる */
  function luckyFx() {
    if (reduce) return;
    const d = document.createElement('div'); d.className = 'evx-big lucky';
    d.innerHTML = '<div class="bt">🍀 LUCKY!</div><div class="bs">もう一度サイコロを振れる！</div>';
    document.body.appendChild(d);
    d.querySelector('.bt').animate([{ transform: 'scale(2.4) rotate(-8deg)', opacity: 0 }, { transform: 'scale(.92) rotate(2deg)', opacity: 1, offset: .6 }, { transform: 'none', opacity: 1 }], { duration: 560, easing: 'cubic-bezier(.2,1.4,.4,1)', fill: 'both' });
    d.querySelector('.bs').animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 400, delay: 300, fill: 'both' });
    for (let i = 0; i < 26; i++) {
      const c = document.createElement('div'); c.className = 'evx-pt'; c.textContent = i % 5 ? '🍀' : '✨';
      c.style.left = '50%'; c.style.top = '50%'; c.style.fontSize = (18 + Math.random() * 16) + 'px'; document.body.appendChild(c);
      const a = Math.random() * Math.PI * 2, r = 180 + Math.random() * 260;
      c.animate([{ transform: 'translate(-50%,-50%) scale(.2)', opacity: 0 }, { transform: `translate(calc(-50% + ${Math.cos(a) * r * .55}px),calc(-50% + ${Math.sin(a) * r * .55}px)) scale(1.1) rotate(${Math.random() * 180}deg)`, opacity: 1, offset: .4 },
        { transform: `translate(calc(-50% + ${Math.cos(a) * r}px),calc(-50% + ${Math.sin(a) * r + 60}px)) scale(.8) rotate(${Math.random() * 360}deg)`, opacity: 0 }],
        { duration: 1500 + Math.random() * 500, delay: 120 + Math.random() * 200, easing: 'cubic-bezier(.2,.7,.4,1)', fill: 'both' }).onfinish = () => c.remove();
    }
    setTimeout(() => d.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 500, fill: 'both' }).onfinish = () => d.remove(), 1900);
  }

  window.LwEventFx = {
    /** ① カードを描いて、めくって、マスごとの演出をする */
    async card(panel, ev, o) {
      const type = MARK[ev.squareType] ? ev.squareType : 'fate';
      const [mk, lb] = MARK[type];
      const isMe = !!o.isMe, show = !!o.showAmount;
      const reel = type === 'fate' && isMe;
      const lucky = type === 'fate' && (ev.extraRoll || ev.luckyAgain);
      const gift  = !!ev.gift;   // 🤝 縁マス：アイテムのプレゼント
      panel.innerHTML = `<div class="evx evx-${type}"><div class="evx-flip">
        <div class="evx-face evx-front">
          ${type === 'fate' ? '<div class="shine"></div>' : ''}
          ${reel ? '<div class="evx-reel"><div class="rl">🎲</div></div>' : `<div class="evx-icon">${esc(ev.icon || mk)}</div>`}
          <div class="evx-title" ${reel ? 'style="opacity:0"' : ''}>${esc(ev.name)}</div>
          <div class="evx-who">${ev.isAll ? '👥 全員に影響！' : esc(o.who) + 'に発生'}</div>
          ${o.boosted ? '<div class="evx-boost">📈 積立プランで1.5倍になりました</div>' : ''}
          ${o.paycut ? `<div class="evx-boost" style="color:#ff9a6a">📉 減給中のため${ev.squareType === 'happen' ? '減る額が2倍' : '収入が半分'}になりました</div>` : ''}
          ${gift ? `<div class="evx-amt evx-gift">${ev.giftItem ? `${esc(ev.giftItem.icon)} ${esc(ev.giftItem.name)} をもらった！` : '🎁 プレゼントをもらった'}</div>
                   ${ev.giftItem ? `<div class="evx-desc" style="color:#ffd0e6;margin-bottom:4px">${esc(ev.giftItem.desc)}</div>` : '<div class="evx-desc" style="margin-bottom:4px">中身は本人だけが知っています</div>'}`
           : lucky ? `<div class="evx-amt evx-lucky" style="${reel ? 'opacity:0' : ''}">${ev.extraRoll ? '🎲 もう一度サイコロ！' : '今回はここまで'}</div>`
           : show ? `<div class="evx-amt" style="color:${o.amtColor}${reel ? ';opacity:0' : ''}">${ev.amount === 0 ? '±0円' : yen(0)}</div>`
                 : `<div class="evx-amt" style="font-size:16px;color:${o.dirColor}">${esc(o.dirText)}</div>`}
          <div class="evx-desc">${esc(ev.desc || '')}</div>
        </div>
        <div class="evx-face evx-back"><div class="mk">${mk}</div><div class="lb">${lb}</div></div>
      </div></div>${o.after || ''}`;
      const flip = panel.querySelector('.evx-flip'), front = panel.querySelector('.evx-front');
      const amt = panel.querySelector('.evx-amt'), title = panel.querySelector('.evx-title');
      if (type === 'social' && !reduce) { flip.style.opacity = '0'; await newspaper(ev, o.amtText || yen(ev.amount)); flip.style.opacity = ''; }
      // 裏向き → めくる（他人のイベントは短く）
      const hold = isMe ? 520 : 200, dur = isMe ? 620 : 380;
      if (!reduce) {
        sfx('cardFlip');
        flip.animate([{ transform: 'rotateY(180deg) translateY(14px) scale(.9)', opacity: 0 }, { transform: 'rotateY(180deg) translateY(0) scale(1)', opacity: 1, offset: hold / (hold + dur) * .5 },
          { transform: 'rotateY(180deg)', opacity: 1, offset: hold / (hold + dur) }, { transform: 'rotateY(0deg)', opacity: 1 }],
          { duration: hold + dur, easing: 'cubic-bezier(.4,.1,.3,1)', fill: 'both' });
        await new Promise(r => setTimeout(r, hold + dur * .55));
      }
      // ② マスごとの演出
      if (reel && !reduce) {
        // 🍀 ラッキー：スロットが回って止まる
        sfx('fate');
        const rl = panel.querySelector('.evx-reel .rl'), pool = ['🍀', '🌈', '⭐', '🎯', '✨', '🎲', '🌟', '🎁'];
        let i = 0, delay = 45;
        await new Promise(res => { const tick = () => { rl.textContent = pool[i++ % pool.length]; sfx('tick'); delay *= 1.16; if (delay < 260) setTimeout(tick, delay); else res(); }; tick(); });
        rl.textContent = ev.icon || '🎲';
        rl.animate([{ transform: 'scale(1.8)' }, { transform: 'scale(1)' }], { duration: 350, easing: 'cubic-bezier(.2,1.6,.4,1)' });
        title.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 300, fill: 'both' });
        if (amt) amt.style.opacity = '';
      } else if (type === 'happen' && !reduce) {
        sfx('deny');
        const ic = panel.querySelector('.evx-icon');
        ic.animate([{ transform: 'scale(.4) rotate(-20deg)' }, { transform: 'scale(1.5) rotate(12deg)' }, { transform: 'scale(.9) rotate(-6deg)' }, { transform: 'scale(1.1) rotate(3deg)' }, { transform: 'none' }], { duration: 650 });
        front.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(-3px)' }, { transform: 'none' }], { duration: 380, delay: 120 });
      } else if (type === 'work') {
        sfx(ev.amount >= 0 ? 'coin' : 'loss');
        float(front, ev.amount >= 0 ? ['💴', '📄', '💴'] : ['📉', '📄'], isMe ? 10 : 5);
      } else if (type === 'bond' && gift && !reduce) {
        // 🎁 プレゼントの箱が揺れて開き、中のアイテムが飛び出す
        const ic = panel.querySelector('.evx-icon'), g = panel.querySelector('.evx-gift');
        if (g) g.style.opacity = '0';
        ic.textContent = '🎁'; sfx('shuffle');
        await ic.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(-14deg)' }, { transform: 'rotate(12deg)' }, { transform: 'rotate(-10deg)' }, { transform: 'rotate(8deg) scale(1.1)' }, { transform: 'scale(1.25)' }],
          { duration: isMe ? 760 : 420, easing: 'ease-in-out' }).finished.catch(() => {});
        ic.textContent = isMe && ev.giftItem ? ev.giftItem.icon : '✨';
        sfx(isMe ? 'buyLight' : 'neutral');
        ic.animate([{ transform: 'scale(.2) translateY(14px)', opacity: 0 }, { transform: 'scale(1.5) translateY(-6px)', opacity: 1, offset: .6 }, { transform: 'none', opacity: 1 }], { duration: 520, easing: 'cubic-bezier(.2,1.5,.4,1)' });
        float(front, ['✨', '🎀', '💕'], isMe ? 14 : 6, { rise: 140 });
        if (g) g.animate([{ opacity: 0, transform: 'translateY(8px) scale(.8)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: 200, fill: 'both' });
        return;
      } else if (type === 'bond') {
        sfx('buyLight');
        float(front, ev.amount >= 0 ? ['💕', '🤝', '💗'] : ['💔', '😟'], isMe ? 12 : 6, { rise: 140 });
      } else if (type === 'goal' || type === 'start') {
        kusudama(type === 'goal' ? 'ゴールおめでとう' : 'おかえりなさい');
      }
      // ③ 金額のカウントアップ
      if (typeof o.onReveal === 'function') { try { o.onReveal(); } catch (e) {} }
      if (lucky) {
        // 🍀 ラッキー：お金は動かない。もう一度振れる時は、自分の画面に「LUCKY!」
        amt.animate([{ transform: 'scale(.6)', opacity: 0 }, { transform: 'scale(1.18)', opacity: 1, offset: .65 }, { transform: 'scale(1)', opacity: 1 }], { duration: 600, easing: 'cubic-bezier(.2,1.5,.4,1)', fill: 'both' });
        if (ev.extraRoll) { sfx('extend'); float(front, ['🍀', '✨', '🎲'], isMe ? 12 : 6, { rise: 130 }); if (isMe) setTimeout(() => { if (o.onBig) o.onBig(2500); luckyFx(); }, 350); }
        else sfx('neutral');
        return;
      }
      if (!show) sfx(ev.direction === 'up' ? 'gain' : ev.direction === 'down' ? 'loss' : 'neutral');
      if (show && ev.amount === 0) sfx('neutral');
      if (show && ev.amount !== 0) {
        sfx(ev.amount > 0 ? 'gain' : 'loss');
        countUp(amt, 0, ev.amount, isMe ? 900 : 500, yen);
        amt.animate([{ transform: 'scale(.7)' }, { transform: 'scale(1.15)', offset: .7 }, { transform: 'scale(1)' }], { duration: isMe ? 900 : 500 });
      }
      // ④ 大当たり・大損（自分のイベントで、金額が大きい時だけ）
      if (isMe && type !== 'goal' && type !== 'start' && Math.abs(ev.amount || 0) >= (o.bigAt || 300000)) setTimeout(() => { if (o.onBig) o.onBig(2900); bigFx(ev); }, 700);
    },
    /** ③ ヘッダーの資産を動かして、増減を浮かべる */
    asset(from, to, current) {
      const el = document.getElementById('g-my-asset');
      if (!el || from === to) return;
      countUp(el, from, to, 1000, v => fmt(v), () => !current || current() === to);
      if (reduce) return;
      const c = center(el), d = document.createElement('div'); d.className = 'evx-delta';
      const diff = to - from; d.textContent = (diff > 0 ? '+' : '-') + (Math.abs(diff) >= 10000 ? fmt(Math.abs(diff) / 10000) + '万' : fmt(Math.abs(diff)));
      d.style.color = diff > 0 ? '#6dffa0' : '#ff7080';
      // 画面の右端で切れないように、資産の数字のすぐ下に出す
      d.style.left = Math.min(c.x, innerWidth - 60) + 'px'; d.style.top = (c.r.bottom + 2) + 'px'; d.style.marginLeft = '-24px';
      document.body.appendChild(d);
      d.animate([{ transform: 'translateY(6px)', opacity: 0 }, { transform: 'translateY(0)', opacity: 1, offset: .2 }, { transform: 'translateY(-22px)', opacity: 0 }], { duration: 1700, fill: 'both' }).onfinish = () => d.remove();
    },
    bigFx, newspaper, kusudama, confetti,
  };
})();
