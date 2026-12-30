/* ════════════════════════════════════════════════════════════════
   💬 確認・お知らせのダイアログ（ブラウザ標準の confirm / alert / prompt の代わり）
   ・ゲームの雰囲気に合わせた見た目。スマホでも押しやすい大きなボタン
   ・1行目が見出し、2行目からが説明（\n で区切る）
   使い方（どれも Promise を返す）：
     if (!(await LwDialog.confirm('ゲームを抜けますか？\n説明…', { danger: true, ok: '抜ける' }))) return;
     await LwDialog.alert('リセットしました');
     const s = await LwDialog.prompt('「リセット」と入力してください', { placeholder: 'リセット' });   // キャンセルは null
     LwDialog.toast('📋 コピーしました');
════════════════════════════════════════════════════════════════ */
(function () {
  if (window.LwDialog) return;
  const CSS = `
#lwd-ov{position:fixed;inset:0;z-index:20000;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(3,4,14,.72);backdrop-filter:blur(3px);-webkit-backdrop-filter:blur(3px);opacity:0;transition:opacity .16s;font-family:inherit}
#lwd-ov.on{opacity:1}
#lwd-ov .lwd-box{width:min(420px,94vw);max-height:90vh;overflow:auto;box-sizing:border-box;background:linear-gradient(180deg,#1d2254,#11143a);border:1px solid #4a51a0;border-radius:18px;padding:22px 22px 18px;color:#e8ecff;box-shadow:0 18px 60px rgba(0,0,0,.6),0 0 0 1px rgba(255,255,255,.03) inset;transform:translateY(10px) scale(.96);transition:transform .18s cubic-bezier(.3,1.4,.6,1);text-align:center}
#lwd-ov.on .lwd-box{transform:none}
#lwd-ov.danger .lwd-box{border-color:#a8404e;background:linear-gradient(180deg,#2a1530,#160b1e)}
#lwd-ov .lwd-ic{font-size:34px;line-height:1;margin-bottom:8px}
#lwd-ov .lwd-ttl{font-size:17px;font-weight:900;line-height:1.45;margin:0 0 6px;color:#fff}
#lwd-ov .lwd-msg{font-size:13.5px;line-height:1.7;color:#b8c0ee;white-space:pre-wrap;margin:0}
#lwd-ov .lwd-inp{width:100%;box-sizing:border-box;margin-top:14px;padding:11px 14px;border-radius:12px;border:1px solid #4a51a0;background:#0a0c24;color:#fff;font:inherit;font-size:16px;text-align:center;outline:none}
#lwd-ov .lwd-inp:focus{border-color:#8a7aff;box-shadow:0 0 0 3px rgba(138,122,255,.25)}
#lwd-ov .lwd-btns{display:flex;gap:10px;margin-top:18px}
#lwd-ov .lwd-btns button{flex:1;padding:12px 10px;border-radius:999px;font:inherit;font-size:15px;font-weight:800;cursor:pointer;border:1px solid #4a51a0;background:#161a42;color:#cfd3ff;transition:filter .12s,transform .08s}
#lwd-ov .lwd-btns button:active{transform:scale(.97)}
#lwd-ov .lwd-btns button:hover{filter:brightness(1.15)}
#lwd-ov .lwd-btns .lwd-ok{border:0;background:linear-gradient(90deg,#5b6cff,#a35bff);color:#fff;box-shadow:0 4px 14px rgba(110,90,255,.35)}
#lwd-ov.danger .lwd-btns .lwd-ok{background:linear-gradient(90deg,#d8344a,#ff6a5a);box-shadow:0 4px 14px rgba(230,60,80,.35)}
#lwd-toast{position:fixed;left:50%;top:18px;transform:translate(-50%,-20px);z-index:20001;background:#1d2254;border:1px solid #4a51a0;color:#e8ecff;padding:10px 18px;border-radius:999px;font-size:14px;font-weight:700;box-shadow:0 8px 28px rgba(0,0,0,.5);opacity:0;transition:opacity .2s,transform .2s;pointer-events:none;font-family:inherit;max-width:90vw;text-align:center}
#lwd-toast.on{opacity:1;transform:translate(-50%,0)}
@media (prefers-reduced-motion:reduce){#lwd-ov,#lwd-ov .lwd-box,#lwd-toast{transition:none}}`;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function css() { if (document.getElementById('lwd-css')) return; const s = document.createElement('style'); s.id = 'lwd-css'; s.textContent = CSS; document.head.appendChild(s); }
  const queue = []; let busy = false;
  function next() { if (busy || !queue.length) return; busy = true; const job = queue.shift(); job(); }
  function open(kind, message, o) {
    o = o || {};
    return new Promise(resolve => {
      queue.push(() => {
        css();
        const lines = String(message == null ? '' : message).split('\n');
        const title = o.title || lines.shift(), body = o.title ? lines.join('\n') : lines.join('\n').replace(/^\n+/, '');
        const danger = !!o.danger;
        const icon = o.icon || (kind === 'alert' ? 'ℹ️' : danger ? '⚠️' : kind === 'prompt' ? '✏️' : '❓');
        const ov = document.createElement('div'); ov.id = 'lwd-ov'; if (danger) ov.className = 'danger';
        ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
        ov.innerHTML = `<div class="lwd-box"><div class="lwd-ic">${icon}</div><p class="lwd-ttl">${esc(title)}</p>${body ? `<p class="lwd-msg">${esc(body)}</p>` : ''}
          ${kind === 'prompt' ? `<input class="lwd-inp" type="text" autocomplete="off" placeholder="${esc(o.placeholder || '')}" value="${esc(o.value || '')}">` : ''}
          <div class="lwd-btns">${kind === 'alert' ? '' : `<button type="button" class="lwd-no">${esc(o.cancel || 'キャンセル')}</button>`}<button type="button" class="lwd-ok">${esc(o.ok || 'OK')}</button></div></div>`;
        document.body.appendChild(ov);
        requestAnimationFrame(() => ov.classList.add('on'));
        const inp = ov.querySelector('.lwd-inp');
        let done = false;
        const finish = val => {
          if (done) return; done = true;
          document.removeEventListener('keydown', onKey, true);
          ov.classList.remove('on'); setTimeout(() => { ov.remove(); busy = false; next(); }, 160);
          resolve(val);
        };
        const okVal = () => kind === 'prompt' ? (inp ? inp.value : '') : true;
        const noVal = kind === 'prompt' ? null : (kind === 'alert' ? true : false);
        function onKey(e) {
          if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(noVal); }
          else if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); if (e.target && e.target.tagName === 'BUTTON' && ov.contains(e.target)) e.target.click(); else finish(okVal()); }
          else e.stopPropagation();   // ダイアログ中のキー操作がゲーム側に届かないように
        }
        document.addEventListener('keydown', onKey, true);
        ov.addEventListener('click', e => {
          const b = e.target.closest('button');
          if (b && b.classList.contains('lwd-ok')) finish(okVal());
          else if (b && b.classList.contains('lwd-no')) finish(noVal);
          else if (e.target === ov && kind !== 'prompt') finish(noVal);
        });
        setTimeout(() => { try { (inp || ov.querySelector(danger ? '.lwd-no' : '.lwd-ok') || ov.querySelector('.lwd-ok')).focus(); } catch (e) { /* 無視 */ } }, 30);
      });
      next();
    });
  }
  let toastT = 0;
  function toast(msg, ms) {
    css();
    let t = document.getElementById('lwd-toast');
    if (!t) { t = document.createElement('div'); t.id = 'lwd-toast'; document.body.appendChild(t); }
    t.textContent = msg; requestAnimationFrame(() => t.classList.add('on'));
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), ms || 1800);
  }
  /** 文字をコピーする。http://192.168… のような接続では navigator.clipboard が使えないので、昔ながらの方法でも試す（成功したら true） */
  function copy(text) {
    const old = () => { try { const t = document.createElement('textarea'); t.value = text; t.readOnly = true; t.style.cssText = 'position:fixed;left:-9999px;font-size:16px'; document.body.appendChild(t); t.select(); t.setSelectionRange(0, text.length); const ok = document.execCommand('copy'); t.remove(); return ok; } catch (e) { return false; } };
    return navigator.clipboard && window.isSecureContext ? navigator.clipboard.writeText(text).then(() => true, old) : Promise.resolve(old());
  }

  window.LwDialog = {
    copy,
    confirm: (m, o) => open('confirm', m, o),
    alert: (m, o) => open('alert', m, o),
    prompt: (m, o) => open('prompt', m, o),
    toast,
  };
})();
