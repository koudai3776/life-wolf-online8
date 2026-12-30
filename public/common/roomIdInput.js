/* ════════════════════════════════════════════════════════════════
   🔑 ルームIDの入力欄 ── 人狼ONLINE・LIFE WOLF 共通
   ・半角の英数字だけにそろえる（全角や空白が混ざっても直す）。小文字は見た目だけ大文字にして、参加する時に大文字にする
     （打つたびに書き直すと、Ctrl+Z の取り消しが効かなくなるため）
   ・日本語入力の変換中（下線が出ている間）は書き直さない。
     変換中に書き直すと、ブラウザが同じ文字をもう一度入れてしまい、2重に出る
   ・日本語入力のまま打って「か」になっても、押したキー（K・A）を覚えておき、確定した時に「KA」に直す
════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const clean = s => s.normalize('NFKC').replace(/[^0-9a-zA-Z]/g, '').toUpperCase();

  function setup(el) {
    const MAX = el.maxLength > 0 ? el.maxLength : 6;
    let ime = null;   // 変換中だけ { before, after, keys, seen: 変換中の文字→その時までのキー, back: 直前に1文字消したか }
    let last = null;  // 変換が始まる直前に押したキー（最初の1文字は、変換が始まるより先に届く）
    el.removeAttribute('maxlength');   // 文字数はここで切る（貼り付けの前後の空白で、IDが途中で切れないように）

    const put = (before, mid, after) => {
      const b = clean(before), m = clean(mid), a = clean(after), v = (b + m + a).slice(0, MAX);
      if (el.value.toUpperCase() === v) return;
      el.value = v;
      const pos = Math.min(v.length, b.length + m.length); try { el.setSelectionRange(pos, pos); } catch (e) { /* 無視 */ }
    };
    const press = code => {
      const m = /^(?:Key([A-Z])|(?:Digit|Numpad)([0-9]))$/.exec(code || '');
      if (m) ime.keys += m[1] || m[2]; 
      ime.back = code === 'Backspace';
    };

    el.addEventListener('keydown', e => {
      if (ime) press(e.code); else last = (e.key === 'Process' || e.keyCode === 229) ? e.code : null;
    });
    el.addEventListener('compositionstart', () => {
      ime = { before: el.value.slice(0, el.selectionStart), after: el.value.slice(el.selectionEnd), keys: '', seen: { '': '' }, back: false };
      if (last) press(last); last = null;
    });
    // 「か」を1回消すと K と A の両方が消えるので、消した時は「その文字だった時のキー」まで戻す
    el.addEventListener('compositionupdate', e => {
      if (!ime) return;
      const d = e.data || '';
      if (ime.back) ime.keys = d in ime.seen ? ime.seen[d] : ime.keys.slice(0, -1); else ime.seen[d] = ime.keys;
    });
    el.addEventListener('compositionend', e => {
      const s = ime; ime = null; if (!s) return;
      const typed = e.data ? (s.keys || e.data) : '';   // キーが分からない時（スマホなど）は、確定した文字をそのまま使う
      setTimeout(() => put(s.before, typed, s.after), 0);   // ブラウザが確定した文字を入れ終わってから直す
    });
    el.addEventListener('input', e => {
      if (ime || e.isComposing) return;
      const p = el.selectionStart; put(el.value.slice(0, p), '', el.value.slice(p));
    });
  }

  ['lw-room-id', 'inp-room'].forEach(id => { const el = document.getElementById(id); if (el) setup(el); });
})();
