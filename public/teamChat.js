/* 🤫 仲間のチャットを「いつでも」にした時の部品（人狼ONLINE・LIFE WOLF 共通）
 *   ・入力欄の横の［👥 全員］［🐺 仲間］切り替えボタン
 *   ・選んだ方のチャットだけを表示する。仲間の発言の行には tmc-m、区切り線には tmc-sep を付けておく
 *   ・「全員」を選んでいる時に仲間から届いたら、LINE のような通知と赤い数字で知らせる（音は鳴らさない：同じ部屋で遊んでいる時にばれないように）
 *   使い方：
 *     TeamChat.init({ row, input, send, area, box, header, info(), night(), key(), me(), busy() })
 *       info()  … 設定が「いつでも」で、仲間が生きている間 { cls, ic, who } を返す（それ以外は null＝チャットは1つのまま）
 *       night() … いま仲間だけのチャットの時間（夜・人狼行動フェーズ）か
 *       key()   … フェーズが変わるたびに変わる文字。変わったら「全員」に戻す（夜は「仲間」にする）
 *     TeamChat.refresh()        … 画面を描き直すたびに呼ぶ
 *     TeamChat.flag()           … 送る時に付ける印（true：仲間だけに送るつもり）
 *     TeamChat.incoming(名前, 文) … 仲間のチャットが届いた時に呼ぶ。全員のチャットは incomingAll(名前) */
(function () {
  const TH = {   // 仲間ごとの色：線・濃い色・文字・光・送信ボタン
    wolf:  ['#c22a3c', '#5a1220', '#ffb0b6', 'rgba(255,50,70,.35)', '#a3172a'],
    vamp:  ['#b03be0', '#40105a', '#eab4ff', 'rgba(180,70,230,.35)', '#7a1f9e'],
    fox:   ['#ff9a2e', '#5c3708', '#ffd49a', 'rgba(255,150,50,.32)', '#a3660f'],
    love:  ['#ff9cc4', '#6a3350', '#ffe0ec', 'rgba(255,140,185,.35)', '#d9668f'],
    share: ['#25c4ba', '#0c4a4c', '#a8f2ea', 'rgba(40,200,190,.3)', '#12787a'],
  };
  const CSS = `
.tmc-sw{display:none;flex-shrink:0;align-items:center;gap:9px}
.has-tmc .tmc-sw{display:flex}
.tmc-seg{display:inline-flex;border-radius:10px;border:1px solid #2c3568;background:#0c1024}
.tmc-seg button{position:relative;border:none;background:none;color:#8792c8;font:inherit;font-size:13px;font-weight:800;padding:0 12px;min-height:36px;cursor:pointer;white-space:nowrap}
.tmc-seg button:first-child{border-radius:9px 0 0 9px}.tmc-seg button:last-child{border-radius:0 9px 9px 0}
.tmc-seg button.on{background:#2b3a78;color:#fff}
.tmc-seg button.on.mate{background:var(--tcs);color:#fff}
.tmc-bdg{position:absolute;right:-8px;top:-9px;min-width:20px;height:20px;border-radius:10px;background:#ff3347;color:#fff;font-size:12px;font-weight:900;line-height:20px;text-align:center;padding:0 5px;box-sizing:border-box;box-shadow:0 0 0 2px #0d1026,0 0 10px rgba(255,50,70,.7)}
.tmc-line{display:none;flex-shrink:0;padding:5px 13px;font-size:12px;font-weight:800;letter-spacing:.5px;color:var(--tct);background:var(--tcb)}
.tmc-team .tmc-line,.tmc-peek .tmc-line{display:block}
/* 画面の切り替え：「全員」では仲間の発言を、「仲間」では全員の発言を隠す（夜・投票などの区切り線は両方に出す） */
.has-tmc:not(.tmc-vt) .tmc-box>.tmc-m{display:none}
.tmc-vt .tmc-box>:not(.tmc-m):not(.tmc-sep){display:none}
.tmc-team .tmc-box{background:linear-gradient(rgba(9,12,26,.6),rgba(9,12,26,.78)),var(--tcb) !important}
.tmc-mini{display:none;font-size:11px;font-weight:800;color:var(--tct)}
.tmc-team .tmc-row input{border-color:var(--tcc) !important;box-shadow:0 0 0 1px var(--tcg)}
.tmc-team .tmc-row .tmc-send{background:var(--tcs) !important}
.tmc-back{flex-shrink:0;padding:5px 13px;font-size:12px;font-weight:800;color:#cfe0ff;background:#1b2550}
#tmc-ntf{position:fixed;z-index:8850;left:50%;width:min(400px,calc(100vw - 20px));box-sizing:border-box;display:flex;align-items:center;gap:11px;padding:10px 13px 10px 11px;border-radius:16px;background:rgba(24,28,54,.98);border:1px solid var(--tcc);box-shadow:0 10px 30px rgba(0,0,0,.6),0 0 18px var(--tcg);color:#eef;font-family:inherit;transform:translate(-50%,-24px);opacity:0;pointer-events:none;transition:transform .32s cubic-bezier(.2,1.2,.4,1),opacity .22s}
#tmc-ntf.on{transform:translate(-50%,0);opacity:1;pointer-events:auto}
#tmc-ntf .i{width:40px;height:40px;border-radius:11px;background:var(--tcb);display:flex;align-items:center;justify-content:center;font-size:23px;flex-shrink:0}
#tmc-ntf .t{flex:1;min-width:0}
#tmc-ntf small{display:flex;justify-content:space-between;font-size:11.5px;color:var(--tct);font-weight:800;margin-bottom:2px}
#tmc-ntf small i{font-style:normal;color:#8b96c8;font-weight:600}
#tmc-ntf p{margin:0;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#tmc-ntf p b{color:#fff;margin-right:.7em}
#tmc-ntf button{flex-shrink:0;font:inherit;font-size:12px;font-weight:800;color:var(--tct);background:none;border:1px solid var(--tcc);border-radius:999px;padding:7px 12px;cursor:pointer}
@media (prefers-reduced-motion:reduce){#tmc-ntf{transition:none}}
@media (max-width:600px){
  .has-tmc .tmc-row{flex-wrap:wrap}
  .tmc-back{position:relative;z-index:2;height:28px;box-sizing:border-box;margin-top:-28px}   /* 入力欄を押し下げないように、上に重ねて出す */
  .has-tmc .tmc-sw{flex:1 0 100%}
  .tmc-seg button{min-height:32px}
  .tmc-team .tmc-line,.tmc-peek .tmc-line{display:none}
  .tmc-team .tmc-mini,.tmc-peek .tmc-mini{display:inline}
}
/* 切り替えボタンの段が増えた分、スマホの縦画面ではプレイヤー一覧とログの方を縮めて、入力欄が必ず見えるようにする */
@media (max-width:768px) and (min-height:501px),(max-width:768px) and (orientation:portrait){
  #game-main:has(.has-tmc) #players-panel,.lwp-main:has(.has-tmc) .lwp-players{flex:0 1 auto;min-height:104px}
  #game-main:has(.has-tmc) #right-panel,.lwp-main:has(.has-tmc) .lwp-right{flex:1 0.001 auto !important}
  #game-main:has(.has-tmc) #chat-area{flex:1 1 206px !important}
  .lwp-main:has(.has-tmc) .lwp-chat-area{flex:1 1 170px !important}
  #game-main:has(.has-tmc) #right-panel:not(.log-max) #log-area,.lwp-main:has(.has-tmc) .lwp-right:not(.log-max) .lwp-log{height:48px}
}
/* 背の低いスマホ・文字を打っている時：切り替えボタンがなくても、入力欄が必ず見えるように、一覧とログを縮める */
@media (max-width:768px) and (min-height:501px) and (max-height:660px),(max-width:768px) and (orientation:portrait) and (max-height:660px){
  #game-main:not(:has(.has-tmc)):not(:has(.pb)) #players-panel,.lwp-main:not(:has(.has-tmc)):not(:has(.lwp-vote-btn)) .lwp-players{flex:0 1 auto;min-height:104px}
  #game-main:not(:has(.has-tmc)):not(:has(.pb)) #right-panel,.lwp-main:not(:has(.has-tmc)):not(:has(.lwp-vote-btn)) .lwp-right{flex:1 0.001 auto !important}
  #game-main:not(:has(.has-tmc)):not(:has(.pb)) #chat-area{flex:1 1 166px !important}
  .lwp-main:not(:has(.has-tmc)):not(:has(.lwp-vote-btn)) .lwp-chat-area{flex:1 1 130px !important}
  #game-main:not(:has(.has-tmc)):not(:has(.pb)) #right-panel:not(.log-max) #log-area,.lwp-main:not(:has(.has-tmc)):not(:has(.lwp-vote-btn)) .lwp-right:not(.log-max) .lwp-log{height:48px}
}
/* 相手を選ぶ時（投票・夜の行動）：背の低いスマホではログをたたんで、プレイヤー一覧に場所をゆずる */
@media (max-width:768px) and (min-height:501px) and (max-height:740px){
  #game-main:has(.has-tmc):has(.pb) #right-panel:not(.log-max) #log-area,.lwp-main:has(.has-tmc):has(.lwp-vote-btn) .lwp-right:not(.log-max) .lwp-log{height:0;padding-top:0;padding-bottom:0;border:none}
  #game-main:has(.has-tmc):has(.pb) #chat-area{flex-basis:172px !important}
  .lwp-main:has(.has-tmc):has(.lwp-vote-btn) .lwp-chat-area{flex-basis:132px !important}
}
/* さらに背が低い時（文字を打っている時など）は、選ぶ間だけリアクションの段もたたむ */
@media (max-width:768px) and (min-height:501px) and (max-height:640px){
  #game-main:has(.has-tmc):has(.pb) #reaction-bar{display:none !important}
  #game-main:has(.has-tmc):has(.pb) #chat-area{flex-basis:138px !important}
}`;
  let o = null, basePh = '', teamPh = null, mode = 'all', unread = 0, unreadAll = 0, pend = false, lastKey = null, lastNight = false, sw, line, mini, bAll, bMate, bdg, bdgAll, ntf, ntT = 0, backT = 0;
  const info = () => { try { return o && o.info(); } catch (e) { return null; } };
  const paint = (el, cls) => { const t = TH[cls] || TH.wolf; ['--tcc', '--tcb', '--tct', '--tcg', '--tcs'].forEach((k, i) => el.style.setProperty(k, t[i])); };

  function init(opt) {
    o = opt;
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    o.row.classList.add('tmc-row'); o.send.classList.add('tmc-send'); o.box.classList.add('tmc-box');
    sw = document.createElement('div'); sw.className = 'tmc-sw';
    sw.innerHTML = '<div class="tmc-seg"><button type="button" class="on">👥 全員</button><button type="button"><span></span></button></div><span class="tmc-mini"></span>';
    [bAll, bMate] = sw.querySelectorAll('button'); mini = sw.querySelector('.tmc-mini');
    bdg = document.createElement('span'); bdg.className = 'tmc-bdg'; bdg.style.display = 'none'; bMate.appendChild(bdg);
    bdgAll = document.createElement('span'); bdgAll.className = 'tmc-bdg'; bdgAll.style.display = 'none'; bAll.appendChild(bdgAll);
    o.row.prepend(sw);
    line = document.createElement('div'); line.className = 'tmc-line'; o.row.before(line);
    bAll.onclick = () => { setMode('all'); o.input.focus(); };
    bMate.onclick = () => { setMode('team'); o.input.focus(); };
    ntf = document.createElement('div'); ntf.id = 'tmc-ntf';
    ntf.innerHTML = '<div class="i"></div><div class="t"><small><span></span><i>いま</i></small><p><b></b><span></span></p></div><button type="button">返事する</button>';
    ntf.querySelector('button').onclick = () => { hideNtf(); if (info()) { setMode('team'); o.input.focus(); } };
    document.body.appendChild(ntf);
    refresh();
  }
  function setMode(m) {
    mode = m === 'team' && info() ? 'team' : 'all';
    if (mode === 'team') { unread = 0; hideNtf(); } else unreadAll = 0;
    const b = document.getElementById('tmc-back'); if (b) b.remove();
    draw(); StickScroll.down(o.box);   // 画面を切り替えたら、いちばん新しい発言を見せる
  }
  function hideNtf() { clearTimeout(ntT); if (ntf) ntf.classList.remove('on'); }
  /** 仲間だけに送る時間が終わって「全員」に戻ったことを、入力欄の上で小さく知らせる（書きかけの文は消さない） */
  function back(text) {
    let b = document.getElementById('tmc-back');
    if (!b) { b = document.createElement('div'); b.id = 'tmc-back'; b.className = 'tmc-back'; o.row.before(b); }
    b.textContent = text; clearTimeout(backT); backT = setTimeout(() => b.remove(), 6000);
  }
  function draw() {
    const v = info(), on = !!v, night = !!o.night(), view = on && mode === 'team', team = view && !night, peek = on && night && mode === 'all';
    o.area.classList.toggle('has-tmc', on); o.area.classList.toggle('tmc-vt', view);
    o.area.classList.toggle('tmc-team', team); o.area.classList.toggle('tmc-peek', peek);
    if (on) {
      paint(o.area, v.cls);
      bMate.firstChild.textContent = `${v.ic} 仲間`;
      bAll.className = view ? '' : 'on'; bMate.className = view ? 'on mate' : 'mate';
      line.textContent = peek ? '👀 全員のチャットを読んでいます。いま送ると、仲間だけに届きます' : '🤫 仲間だけのチャットです（ほかの人には見えません）';
      mini.textContent = peek ? '👀 読むだけ（送ると仲間へ）' : '🤫 仲間だけのチャット';
      num(bdg, unread); num(bdgAll, unreadAll);
    }
    // 入力欄の案内文：「全員」に戻したら、必ず元の案内に戻す（仲間だけに送ると勘違いしないように）
    const ph = o.input.placeholder;
    if (ph !== teamPh) basePh = ph;
    if (team) o.input.placeholder = teamPh = `${v.ic} ${v.who}だけに送る`;
    else if (ph === teamPh) o.input.placeholder = basePh;
  }
  const num = (el, n) => { el.style.display = n ? '' : 'none'; el.textContent = n > 99 ? '99+' : n; };
  function refresh() {
    if (!o) return;
    const k = o.key(), night = !!o.night(), v = info();
    if (k !== lastKey) {
      // 夜は「仲間」の画面、それ以外は「全員」の画面から始める
      if (night) { pend = false; unread = 0; }
      else if (lastKey !== null && (mode === 'team' || (lastNight && o.input.value.trim()))) pend = true;
      mode = night && v ? 'team' : 'all'; unreadAll = 0; lastKey = k; hideNtf();
      StickScroll.down(o.box);
    } else if (!v && mode === 'team') { mode = 'all'; if (!night) back('👥 仲間がいなくなったため、全員に戻りました'); }
    if (pend && !o.input.disabled) { pend = false; back('👥 全員に戻りました。ここからは全員に送ります'); }
    lastNight = night;
    if (!v) { unread = unreadAll = 0; hideNtf(); }
    draw();
  }
  function incoming(name, text) {
    const v = info(); if (!o || !v || mode === 'team' || name === o.me()) return;
    unread++; draw();
    if (o.night() || o.busy()) return;   // 夜や、処刑・夜明けなどの演出中は、数字だけ増やす
    paint(ntf, v.cls);
    ntf.querySelector('.i').textContent = v.ic; ntf.querySelector('small span').textContent = v.who;
    ntf.querySelector('p b').textContent = name; ntf.querySelector('p span').textContent = text;
    ntf.style.top = (Math.max(0, o.header.getBoundingClientRect().bottom) + 8) + 'px';
    ntf.classList.add('on'); clearTimeout(ntT); ntT = setTimeout(hideNtf, 4200);
  }
  /** 「仲間」の画面を見ている間に、全員のチャットが進んだ時：［全員］のボタンに数字だけ出す */
  function incomingAll(name) { if (!o || mode !== 'team' || !info() || name === o.me()) return; unreadAll++; draw(); }
  window.TeamChat = {
    init, refresh, incoming, incomingAll,
    flag() {
      if (!o) return false;
      if (o.night()) { if (mode === 'all' && info()) setMode('team'); return true; }   // 夜の発言はいつも仲間だけ。読み返し中に送ったら、仲間の画面に戻す
      return mode === 'team' && !!info();
    },
    reset() { mode = 'all'; unread = unreadAll = 0; pend = false; lastKey = null; lastNight = false; if (o) { hideNtf(); const b = document.getElementById('tmc-back'); if (b) b.remove(); draw(); } },
    /** 仲間に送るつもりの発言が、時間切れで届かなかった時 */
    closed(text) { if (!o) return; if (text && !o.input.value) o.input.value = text; back('🌙 仲間のチャットの時間が終わったため、送りませんでした'); },
    get mode() { return mode; },
  };
})();
