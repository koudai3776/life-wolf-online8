/* ════════════════════════════════════════════════════════════════
   👑 待合室のホスト用ボタン ── 人狼ONLINE・LIFE WOLF 共通（見た目もこのファイルだけで完結）
   ・「👑 渡す」：ホストをその人に渡す（役職・時間・ルールの設定はそのまま引き継ぐ）
   ・「外す」　：その人を部屋から外す（間違って外しても、ルームIDを入れればまた入れる）
   どちらも待合室だけ。押すと確認のウィンドウが出る。サーバー側でも、ホスト本人か・待合室かを確かめている
   使い方：プレイヤー一覧の1人ぶんのHTMLに HostTools.btns('ww' | 'lw', p) を入れる
════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const EV = { ww: { give: 'giveHost', kick: 'kickPlayer' }, lw: { give: 'lw:giveHost', kick: 'lw:kickPlayer' } };
  const css = document.createElement('style');
  css.textContent = `
.ht-b{margin:-6px 0 -6px auto;display:inline-flex;gap:6px;flex:none}   /* 上下のマイナス：ボタンが出ても、行の高さは変わらない */
.ht-cpu{margin-left:auto;flex:none;font-size:11px;padding:2px 8px;border-radius:10px;border:1px solid #2a2f5a;color:#9aa6d8;background:#0d1022;white-space:nowrap}
.ht-cpu.lv-easy{color:#7fe0a3;border-color:#2c5a3c}.ht-cpu.lv-hard{color:#ff8f9a;border-color:#6a2a33}.ht-cpu.lv-oni{color:#ff4a60;border-color:#c2182f;background:#2a050b;font-weight:800}
.ht-b button{font-family:inherit;font-weight:700;font-size:12px;line-height:16px;padding:4px 9px;border-radius:7px;cursor:pointer;white-space:nowrap;background:#2a2412;border:1px solid #8a6a2a;color:#ffdc7a}
.ht-b button.x{background:#2a1420;border-color:#6a2a3a;color:#ff9aa8}
.ht-b button:hover{filter:brightness(1.3)}
.ht-host{flex:none;font-size:11px;font-weight:700;color:#ffdc7a;background:#2a2412;border:1px solid #8a6a2a;border-radius:99px;padding:2px 8px;white-space:nowrap}
.lobby-player{box-sizing:border-box;min-height:40px}#lobby-players.many .lobby-player{min-height:32px}
.lobby-player>b{min-width:0;overflow-wrap:anywhere;text-align:left}
.many .ht-b{gap:3px}.many .ht-b button{padding:4px 7px}.many .ht-b i{display:none}.many .ht-host i{display:none}
.many .lobby-player>b{overflow:hidden;text-overflow:ellipsis}
.ht-b i,.ht-host i{font-style:normal}.ht-b u{display:none;text-decoration:none}.many .ht-b u{display:inline}`;
  document.head.appendChild(css);

  document.addEventListener('click', async e => {
    const b = e.target.closest && e.target.closest('.ht-b button'); if (!b) return;
    const { g, id, name, act } = b.dataset;
    const ok = act === 'give'
      ? await LwDialog.confirm(`${name}さんに、ホストを渡しますか？\nこのあとは、${name}さんがゲームの開始や部屋の設定をします。\n今の設定はそのまま引き継がれます。`, { ok: '渡す', cancel: 'やめる', icon: '👑' })
      : await LwDialog.confirm(`${name}さんを、部屋から外しますか？\n間違って外しても、ルームIDを入れればまた入れます。`, { danger: true, ok: '外す', cancel: 'やめる', icon: '🚪' });
    if (ok) socket.emit(EV[g][act], { roomId: G.roomId, id });
  });

  /* 外された本人：お知らせを出してから、最初の画面に戻る */
  const kicked = async () => {
    try { sessionStorage.removeItem('wwSession'); sessionStorage.removeItem('lwSession'); } catch (e) { /* 無視 */ }
    if (window.HostPass) HostPass.hide();
    await LwDialog.alert('部屋から外れました\nホストが、あなたを部屋から外しました。\nもう一度入りたい時は、ホストに聞いてみてね。', { icon: '🚪' });
    location.reload();
  };
  socket.on('kicked', kicked); socket.on('lw:kicked', kicked);
  socket.on('hostToolMsg', m => LwDialog.toast(m, 2800));

  window.HostTools = {
    btns(g, p) {
      if (!G.isHost || p.cpu || p.id === G.myId) return '';
      const d = `data-g="${g}" data-id="${esc(p.id)}" data-name="${esc(p.name)}"`;
      return `<span class="ht-b"><button type="button" ${d} data-act="give" title="ホストを渡す">👑<i> 渡す</i><u>→</u></button><button type="button" class="x" ${d} data-act="kick" title="部屋から外す">✕<i> 外す</i></button></span>`;
    },
    cpuBadge: (lv, id) => `<span class="ht-cpu lv-${id}" title="${esc(lv.desc)}">${lv.icon} ${lv.label}</span>`,
    badge: '<span class="ht-host">👑<i> ホスト</i></span>',
  };
})();
