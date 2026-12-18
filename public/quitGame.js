/* ════════════════════════════════════════════════════════════════
   ⏻ ゲーム終了（TOPページの下のボタン）
   ・押すと確認 → サーバーを止めて「おつかれさまでした」の画面にする
   ・出すのは、このパソコン（localhost）で開いたときだけ。友達の画面には出ない
     （サーバー側も、このパソコンから以外の「止めて」は受け付けない）
════════════════════════════════════════════════════════════════ */
(function () {
  if (!/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) return;

  const confirmDlg = (m, o) => window.LwDialog ? LwDialog.confirm(m, o) : Promise.resolve(confirm(m));
  const alertDlg = (m, o) => window.LwDialog ? LwDialog.alert(m, o) : Promise.resolve(alert(m));

  async function quitGame() {
    let st = { friends: 0 };
    try { st = await (await fetch('/api/status', { cache: 'no-store' })).json(); } catch (e) {}
    const who = st.friends > 0 ? `\nいま友達 ${st.friends} 人がつながっています。終了すると全員の接続が切れます。` : '';
    if (!(await confirmDlg(`ゲームを終了しますか？${who}\nサーバーが止まります。次に遊ぶときは、デスクトップの「LIFE WOLF」から起動できます。`,
      { danger: true, ok: '終了する', icon: '⏻' }))) return;

    try { const r = await fetch('/api/shutdown', { method: 'POST' }); if (!r.ok) throw 0; }
    catch (e) { return alertDlg('ゲームを終了できませんでした。\nコマンドプロンプトで起動したときは、その画面で Ctrl+C を押してください。'); }

    document.querySelectorAll('audio').forEach(a => { try { a.pause(); } catch (e) {} });
    try { if (window.LwAudio && LwAudio.ambience) LwAudio.ambience(null); } catch (e) {}
    const f = document.getElementById('game-frame'); if (f) f.remove();

    const d = document.createElement('div');
    d.id = 'lw-quit-screen';
    d.innerHTML = '<div class="moon">🌙</div><b>おつかれさまでした</b>'
      + '<p>ゲームを終了しました。このタブは閉じて大丈夫です。<br>次に遊ぶときは、デスクトップの🐺「LIFE WOLF」から起動できます。</p>';
    document.body.appendChild(d);
    document.documentElement.style.overflow = 'hidden';
    setTimeout(() => { try { window.close(); } catch (e) {} }, 1800);   // 開き方によっては、そのまま閉じられる
  }

  const css = document.createElement('style');
  css.textContent = `
    .nav-btn.nav-quit{color:#8a5060;border-color:#3a1f2c}
    .nav-btn.nav-quit:hover{color:#ff8aa0;border-color:#6a2a40;background:rgba(255,80,110,.08)}
    #lw-quit-screen{position:fixed;inset:0;z-index:99999;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;
      background:radial-gradient(ellipse at 50% 35%,#1a1f4a 0%,#0b0d1e 65%);color:#e8eaff;text-align:center;padding:24px;animation:lwq-in .6s ease}
    #lw-quit-screen .moon{font-size:64px;filter:drop-shadow(0 0 24px rgba(255,220,120,.5))}
    #lw-quit-screen b{font-size:24px;letter-spacing:.05em}
    #lw-quit-screen p{color:#9aa3d8;font-size:14px;line-height:1.9;margin:0}
    @keyframes lwq-in{from{opacity:0}to{opacity:1}}`;
  document.head.appendChild(css);

  function addButton() {
    const nav = document.querySelector('.bottom-nav');
    if (!nav || nav.querySelector('.nav-quit')) return;
    const b = document.createElement('button');
    b.className = 'nav-btn nav-quit'; b.type = 'button'; b.textContent = '⏻ ゲーム終了';
    b.addEventListener('click', quitGame);
    nav.appendChild(b);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', addButton); else addButton();
})();
