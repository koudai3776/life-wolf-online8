/* 🏆 人狼ONLINE の実績・戦績（ゲームのイベントを見て MyPage に伝えるだけ。ゲームの動きには関わらない） */
(function () {
  if (!window.MyPage || typeof socket === 'undefined') return;
  let T = null;   // 今のゲームの記録
  const reset = n => { T = { key: 'ww_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7), votedMe: 0, anon: false, players: n || 0 }; };
  const isWolf = r => ['wolf', 'alpha', 'pup'].includes(r);

  socket.on('gameStarted', room => reset(((room && room.players) || []).length));
  socket.on('seerResult', d => { if (d && d.isWolf) MyPage.unlock('ww_seer'); });
  socket.on('mediumResult', d => { if (d && d.isWolf) MyPage.unlock('ww_medium'); });
  socket.on('guardResult', d => { if (d && d.success) MyPage.unlock('ww_guard'); });
  socket.on('knightResult', d => { if (d && d.result === 'wolf_died' && d.accuserId === G.myId) MyPage.unlock('ww_knight'); });
  // 完全犯罪：自分に入った票を数える（票数のみの投票では誰に入ったかわからないので、そのゲームは対象外）
  socket.on('voteResult', d => {
    if (!T) reset((G.players || []).length);
    if (d.anon) { T.anon = true; return; }
    (d.breakdown || []).forEach(b => { if (b.targetName === G.myName) T.votedMe += b.count || 0; });
  });
  socket.on('gameOver', d => {
    if (!T) reset((d.players || []).length);
    const ps = d.players || [], w = d.winner;
    const me = ps.find(p => p.name === G.myName);
    if (!me) return;   // 観戦など
    const won = w === me.role || w === me.team || (w === 'fox' && ['fox', 'heretic'].includes(me.role));
    const first = MyPage.recordGame('ww', { key: T.key, role: me.role, roleName: me.roleName, roleIcon: me.roleIcon, team: me.team, won, alive: me.alive, players: ps.length });
    if (!first) return;   // 同じゲームを2回数えない（再接続でもう一度届いた時など）
    MyPage.unlock('ww_first');
    MyPage.collect('ww_roles', me.role);
    if (ps.length >= 12) MyPage.unlock('ww_big');
    if (won) {
      MyPage.unlock('ww_win1');
      if (me.alive) MyPage.unlock('ww_alive');
      if (me.team === 'village' && w === 'village') MyPage.add('ww_vwin');
      if (isWolf(me.role)) { MyPage.add('ww_wwin'); if (!T.anon && T.votedMe === 0) MyPage.unlock('ww_perfect'); }
      if (w === 'fox') MyPage.unlock('ww_fox');
      if (w === 'lover') MyPage.unlock('ww_lover');
      if (w === 'joker') MyPage.unlock('ww_joker');
      if (w === 'angel') MyPage.unlock('ww_angel');
    }
    // T は次のゲームが始まるまで残す（同じゲームの終了がもう一度届いても、同じ key なので数えない）
  });
})();
