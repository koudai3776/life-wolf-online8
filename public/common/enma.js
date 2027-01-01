/* ════════════════════════════════════════════════════════════════
   CPUの強さ「閻魔」の見つけ方（人狼ONLINE・LIFE WOLF 共通）
   ・「CPU追加」の鬼のカードに、光る🔥ボタンを付ける。押すと、カードがゆれて炎が上がり、閻魔に変わる（👹ボタンで鬼にもどる）
   ・どこにも知らせない（更新内容・ごほうび・遊び方説明・鬼の説明文に書かない）。自分で見つけてもらう
   EnmaUI.LEVEL … 強さの一覧に入れる1行（hide：一覧には出さない）／EnmaUI.mount(ov, add) … 鬼のカードに🔥を付ける
════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const IMG = '<img class="enma-i" alt="" src="image/enma.svg">';
  const LEVEL = { label: '閻魔', icon: IMG, hide: true, need: 100, desc: '手かげんなし。あなたの嘘も、くせも、見のがしません。……本当に、いいのですか？' };
  const st = document.createElement('style');
  st.textContent = `
.enma-i{width:17px;height:17px;vertical-align:middle;margin:-3px 0}
.en-big{position:relative;margin-bottom:9px}.en-big .cl-btn{margin:0!important;padding-right:74px!important;transition:background .5s,border-color .5s,box-shadow .5s}
.en-sw{position:absolute;right:12px;top:50%;width:46px;height:46px;margin-top:-23px;border-radius:50%;border:1px solid #ff6a3a;background:radial-gradient(circle,#6a1408,#240404);font-size:21px;line-height:1;cursor:pointer;animation:enPu 1.8s infinite;z-index:2;padding:0;color:#fff}
.en-big.e .en-sw{border-color:#c58bff;background:radial-gradient(circle,#4a1580,#14032a);animation:none}
@keyframes enPu{50%{box-shadow:0 0 16px rgba(255,110,40,.85)}}
.en-big.ch{animation:enSh .09s linear 9}.en-big.ch .en-sw,.en-big.ch .cl-btn{pointer-events:none}@keyframes enSh{25%{transform:translate(-3px,1px)}75%{transform:translate(3px,-1px)}}
.en-fl{position:absolute;inset:-6px;border-radius:16px;pointer-events:none;overflow:hidden;z-index:3}.en-fl i{position:absolute;bottom:-20px;font-style:normal;animation:enUp .9s ease-out both}@keyframes enUp{to{transform:translateY(-130px) scale(.3);opacity:0}}
.en-wh{position:absolute;inset:0;border-radius:12px;background:#fff;opacity:0;pointer-events:none;z-index:4}.en-big.fla .en-wh{animation:enWh .55s ease-out}@keyframes enWh{0%{opacity:.95}100%{opacity:0}}
.en-big.e .cl-btn.cl-enma{border-color:#8a3fd0!important;background:linear-gradient(100deg,#2b0a48,#0e0318)!important;animation:enGl 2.4s infinite}.en-big.e .cl-btn.cl-enma:hover{box-shadow:0 0 20px rgba(170,80,255,.5)}
.en-big.e .cl-enma b{color:#dcaaff!important}.en-big.e .cl-enma small{color:#b79ad0!important}@keyframes enGl{50%{box-shadow:0 0 26px rgba(170,80,255,.6)}}
.en-big .cl-ic .enma-i{width:42px;height:42px;display:block;margin:0 -6px;filter:drop-shadow(0 0 7px rgba(200,120,255,.8))}.en-big.fla .cl-ic{animation:enPo .5s cubic-bezier(.2,1.8,.4,1)}@keyframes enPo{0%{transform:scale(2.2) rotate(-12deg)}}
.en-dark{background:rgba(12,0,26,.86)!important}
.ht-cpu.lv-enma{color:#e2b6ff;border-color:#8a3fd0;background:#1d0730;font-weight:800}
@media(max-height:520px){.en-big{margin:0}.en-big .cl-btn{height:100%}}
@media(prefers-reduced-motion:reduce){.en-big,.en-big *{animation:none!important}}`;
  document.head.appendChild(st);

  function mount(ov, add) {
    const b0 = ov.querySelector('.cl-btn.cl-oni'); if (!b0 || ov.querySelector('.en-big')) return;
    const box = document.createElement('div'), oni = { icon: b0.querySelector('.cl-ic').innerHTML, label: b0.querySelector('b').textContent, desc: b0.querySelector('small').textContent };
    box.className = 'en-big'; b0.replaceWith(box); let form = 'oni', busy = false;
    const draw = (f, flash) => {
      form = f; const v = f === 'enma' ? LEVEL : oni;
      box.className = 'en-big' + (f === 'enma' ? ' e' : '') + (flash ? ' fla' : ''); ov.classList.toggle('en-dark', f === 'enma');
      box.innerHTML = `<button class="cl-btn cl-${f}"><span class="cl-ic">${v.icon}</span><span class="cl-txt"><b>${v.label}</b><small>${v.desc}</small></span></button><button class="en-sw" aria-label="${f === 'oni' ? '？？？' : '鬼にもどす'}">${f === 'oni' ? '🔥' : '👹'}</button><span class="en-wh"></span>`;
      box.querySelector('.cl-btn').onclick = () => { if (!busy) add(form); };
      box.querySelector('.en-sw').onclick = turn;
    };
    const turn = () => {
      if (busy) return; if (form === 'enma') return draw('oni', true);
      busy = true; box.classList.add('ch'); const f = document.createElement('span'); f.className = 'en-fl';
      f.innerHTML = Array.from({ length: 22 }, (_, i) => `<i style="left:${Math.random() * 96}%;font-size:${16 + Math.random() * 20}px;animation-delay:${i * .03}s;filter:${i % 2 ? 'none' : 'hue-rotate(250deg) saturate(1.6)'}">🔥</i>`).join(''); box.appendChild(f);
      try { if (window.LwAudio) LwAudio.sfx('reveal'); } catch (e) { /* 無視 */ }
      setTimeout(() => { busy = false; draw('enma', true); }, 850);
    };
    draw('oni');
  }
  window.EnmaUI = { LEVEL, mount, IMG };
})();
