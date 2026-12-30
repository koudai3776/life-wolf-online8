/* ════════════════════════════════════════════════════════════════
   📋 ルーム画面の設定まわり ── 人狼ONLINE・LIFE WOLF 共通
   ・📋 いまの設定カード：デッキ名・役職・時間・ルールを短くまとめて出す（ホスト以外の人にも同じカードを出す）
     札を押すと、下に1行の説明が出る
   ・タブ：🃏 デッキ・役職 ／ ⏱ 時間 ／ ⚙️ ルール（押したタブの中身だけを出す）
   ・🎭 役職を調整：最初は閉じていて、押すと開く
   使い方: SetupUI.mount('ww' | 'lw', { card: カードの要素, state(): 表示する内容, send(): ホストの設定をサーバーへ })
     state() = { title, chips: [{ t, cls, d }], rules: [{ t, d }], warn }   （HTMLはこのファイルで無害化する）
   設定が変わったら SetupUI.refresh('ww' | 'lw') を呼ぶ（何度呼んでも、まとめて1回だけ描き直す）
════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ST = {};   // ゲームごと { api, pick: 説明を出している札, timer }

  function render(g) {
    const s = ST[g]; if (!s || !s.api.card()) return;
    if (s.api.send) s.api.send();
    const v = s.api.state(), all = [...v.chips.map(c => ({ ...c, k: 'r:' + c.t.replace(/×\d+$/, '') })), ...v.rules.map((c, i) => ({ ...c, k: 'k:' + i, rule: true }))];
    const chip = c => `<button type="button" class="su-chip ${c.rule ? 'k' : (c.cls || '')}${s.pick === c.k ? ' on' : ''}" data-k="${esc(c.k)}">${esc(c.t)}</button>`;
    const sel = all.find(c => c.k === s.pick && c.d);
    const el = s.api.card();
    el.innerHTML = `<div class="su-t">📋 いまの設定 <b>${esc(v.title)}</b></div>
      ${v.chips.length ? `<div class="su-c">${all.filter(c => !c.rule).map(chip).join('')}</div>` : ''}
      <div class="su-c">${all.filter(c => c.rule).map(chip).join('')}</div>
      ${sel ? `<div class="su-d"><b>${esc(sel.t)}</b> ${esc(sel.d)}</div>` : ''}
      ${v.warn ? `<div class="su-w">${esc(v.warn)}</div>` : ''}`;
  }

  window.SetupUI = {
    mount(g, api) {
      css();
      if (!ST[g]) {
        ST[g] = { api, pick: null, timer: null };
        api.card().addEventListener('click', e => {
          const b = e.target.closest('.su-chip'); if (!b) return;
          ST[g].pick = ST[g].pick === b.dataset.k ? null : b.dataset.k; render(g);
        });
      }
      render(g);
    },
    refresh(g) { const s = ST[g]; if (!s || s.timer) return; s.timer = setTimeout(() => { s.timer = null; render(g); }, 0); },
    /** タブの切り替え（root：.su-tabs と .su-pane が入っている要素） */
    tab(btn, key) {
      const root = btn.closest('.su-root'); if (!root) return;
      root.querySelectorAll('.su-tabs button').forEach(b => { const on = b === btn; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
      root.querySelectorAll('.su-pane').forEach(p => p.classList.toggle('on', p.dataset.tab === key));
    },
  };

  function css() {
    if (document.getElementById('su-css')) return;
    const st = document.createElement('style'); st.id = 'su-css';
    st.textContent = `
.su-card{border:1.5px solid #ffc24a;border-radius:12px;padding:11px 13px;margin:12px 0 0;background:linear-gradient(160deg,#2a2412,#171a2e);text-align:left;color:#dfe4ff}
.su-t{font-size:12px;color:#c9b27a;font-weight:700;display:flex;align-items:center;gap:4px 8px;flex-wrap:wrap}
.su-t b{font-size:15px;color:#fff;overflow-wrap:anywhere}
.su-c{display:flex;flex-wrap:wrap;gap:5px;margin-top:8px}
.su-chip{font:600 12px/1.4 inherit;font-family:inherit;padding:4px 9px;border-radius:7px;background:#0e1124;border:1px solid #2e3566;color:#dfe4ff;cursor:pointer}
.su-chip.w{border-color:#6a2a3a;color:#ff9aa8}.su-chip.t{border-color:#6a5a2a;color:#ffd27a}.su-chip.k{border-color:#3a4a80;color:#b9c6ff}
.su-chip:hover,.su-chip.on{background:#1e2650;border-color:#ffc24a}
.su-d{margin-top:8px;padding:7px 10px;border-radius:8px;background:#0b0e1e;font-size:12px;line-height:1.6;color:#c4cbf0}.su-d b{color:#fff}
.su-w{margin-top:8px;font-size:12px;line-height:1.5;color:#ffcf5a}
.su-tabs{display:flex;margin:12px 0;border-bottom:1px solid #2c3260}
.su-tabs button{flex:1;background:none;border:0;border-bottom:3px solid transparent;color:#8d96cf;font-weight:800;font-size:14px;padding:11px 2px;font-family:inherit;cursor:pointer;white-space:nowrap}
.su-tabs button:hover{color:#cfd5ff}
.su-tabs .on{color:#fff;border-color:var(--su-ac,#5d7bff);background:linear-gradient(180deg,transparent,#5d7bff22)}
.su-pane{display:none}.su-pane.on{display:block}
.su-adj{width:100%;display:flex;justify-content:space-between;align-items:center;gap:8px;margin:10px 0;padding:12px 14px;border-radius:10px;background:#1a1f3d;border:1px solid #3a4280;color:#dfe4ff;font:800 14px/1.4 inherit;font-family:inherit;cursor:pointer;text-align:left}
.su-adj:hover{background:#232a52}.su-adj small{font-size:11px;font-weight:600;color:#8d96cf}
@media (max-width:520px){.su-tabs button{font-size:12.5px}}`;
    document.head.appendChild(st);
  }
})();
