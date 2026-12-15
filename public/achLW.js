/* 🏆 LIFE WOLF の実績・戦績（ゲームのイベントを見て MyPage に伝えるだけ。ゲームの動きには関わらない） */
(function () {
  if (!window.MyPage || typeof socket === 'undefined') return;
  let T = null;   // 今のゲームの記録
  const reset = () => { T = { key: 'lw_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7), lucky: 0 }; };
  const rich = a => { if (typeof a !== 'number') return; if (a >= 2000000) MyPage.unlock('lw_rich2'); if (a >= 3000000) MyPage.unlock('lw_rich3'); };

  socket.on('lw:gameStarted', () => reset());
  socket.on('lw:myAssetUpdate', d => rich(d && d.asset));
  socket.on('lw:squareEvent', d => {
    if (!d || d.playerId !== G.myId) return;
    if (!T) reset();
    rich(d.myAsset);
    const ev = d.event || {};
    if (ev.squareType === 'fate') { T.lucky++; if (T.lucky >= 3) MyPage.unlock('lw_lucky3'); }
    if (ev.giftItem) MyPage.unlock('lw_gift');
  });
  socket.on('lw:abilityResult', r => {
    if (!r || r.error) return;
    rich(r.myAsset);
    // 暗殺（占い・調査・賭けなどは除く）
    if (typeof r.amount === 'number' && r.win === undefined && r.revealAsset === undefined && r.amount > 0) {
      MyPage.unlock('lw_steal');
      if (r.amount >= 300000) MyPage.unlock('lw_steal30');
    }
  });
  socket.on('lw:guardSuccess', () => MyPage.unlock('lw_guard'));
  socket.on('lw:charmSaved', () => MyPage.unlock('lw_charm'));
  socket.on('lw:itemResult', r => { if (r && r.purchased && !r.error) MyPage.add('lw_buy'); });
  socket.on('lw:turnStart', d => { if (d && d.jailSkip && d.player && d.player.id === G.myId) MyPage.unlock('lw_jail'); });
  socket.on('lw:gameOver', d => {
    if (!d) return;
    if (!T) reset();
    const res = d.results || [], tw = d.teamWinner;
    const me = res.find(p => p.id === G.myId);
    if (!me) return;
    const mode = (d.stats && d.stats.mode) || G.elimination;
    const won = !!tw && me.team === tw;
    const first = MyPage.recordGame('lw', { key: T.key, role: me.role, roleName: me.roleName, roleIcon: me.roleIcon, team: me.team, won, alive: me.alive, mode, asset: me.asset, players: res.length });
    if (!first) return;   // 同じゲームを2回数えない
    MyPage.unlock('lw_first');
    rich(me.asset);
    if (won) MyPage.unlock('lw_win1');
    if (mode === 'survive' && res[0] && res[0].id === G.myId) MyPage.unlock('lw_top');
    if (mode !== 'survive' && won && me.alive) MyPage.unlock('lw_alive');
    // T は次のゲームが始まるまで残す（同じゲームの終了がもう一度届いても、同じ key なので数えない）
  });
})();
