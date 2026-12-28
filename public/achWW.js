/* 🏆 人狼ONLINE の実績・戦績（ゲームのイベントを見て MyPage に伝えるだけ。ゲームの動きには関わらない） */
(function () {
  if (!window.MyPage || typeof socket === 'undefined') return;
  // ✋ 「自分で決める」で始めた試合は、役職の実績だけ数えない（遊んだ回数・戦績・そのほかの実績は、いつも通り）
  const ROLE_ACH = new Set('seer seer2 medium guard guard2 knight vwin wwin perfect madman heretic alpha pup avenger saint cursed fox lover joker angel vampire roles'.split(' ').map(x => 'ww_' + x));
  const M = {}; ['unlock', 'add', 'collect'].forEach(k => { M[k] = (id, ...a) => T && T.self && ROLE_ACH.has(id) ? false : MyPage[k](id, ...a); });
  let T = null;   // 今のゲームの記録（次のゲームが始まるまで残す）
  /** ゲームの番号＋自分の番号。同じゲームなら、再読み込みしても同じになる */
  const keyOf = gk => 'ww_' + (gk ? gk + '_' + G.myId : Date.now() + '_' + Math.random().toString(36).slice(2, 7));
  const reset = (n, hasHard, gk) => { T = { key: keyOf(gk), votedMe: 0, anon: false, players: n || 0,
    hasHard: !!hasHard, seerWolves: new Set(), guards: 0, execByMe: [], cursed: false }; };
  /** 途中の記録を端末に残す（再読み込みや切断のあと、続きから数えるため） */
  const keep = () => { if (T) MyPage.saveTrack(T.key, Object.assign({}, T, { seerWolves: [...T.seerWolves] })); };
  /** 戻ってきた時：同じゲームの記録があれば、続きから */
  const resume = room => {
    if (!room || !room.gameKey) return;
    const key = keyOf(room.gameKey), old = T && T.key === key ? null : MyPage.loadTrack(key);
    if (old) T = Object.assign(old, { seerWolves: new Set(old.seerWolves || []) });
    else if (!T || T.key !== key) { const ps = room.players || []; reset(ps.length, ps.some(p => p.cpu && p.cpuLevel === 'hard'), room.gameKey); T.self = room.dealMode === 'self'; }
  };
  const ensure = () => { if (!T) reset((G.players || []).length, (G.players || []).some(p => p.cpu && p.cpuLevel === 'hard')); return T; };
  const isWolf = r => ['wolf', 'alpha', 'pup', 'tatari'].includes(r);

  socket.on('gameStarted', room => { const ps = (room && room.players) || []; reset(ps.length, ps.some(p => p.cpu && p.cpuLevel === 'hard'), room && room.gameKey); T.self = !!room && room.dealMode === 'self'; keep(); });
  // 護衛・占いの結果は、このあと全部もう一度届くので、二重に数えないように 0 からにする
  socket.on('resync', d => { resume(d && d.room); if (T) T.guards = 0; });
  socket.on('seerResult', d => {
    if (!d || !d.isWolf) return;
    M.unlock('ww_seer');
    ensure().seerWolves.add(d.targetId || d.targetName); if (T.seerWolves.size >= 2) M.unlock('ww_seer2'); keep();
  });
  socket.on('mediumResult', d => { if (d && d.isWolf) M.unlock('ww_medium'); });
  socket.on('guardResult', d => { if (!d || !d.success) return; M.unlock('ww_guard'); if (++ensure().guards >= 2) M.unlock('ww_guard2'); keep(); });
  socket.on('knightResult', d => { if (d && d.result === 'wolf_died' && d.accuserId === G.myId) M.unlock('ww_knight'); });
  socket.on('cursedNotice', d => { if (d && d.self && !d.kind) { ensure().cursed = true; keep(); } });
  // 最初の襲撃（2日目の朝）で自分が襲われて死んでいた（後追い・占い・祟りなどは数えない）
  socket.on('dayStart', d => { if (d && (d.died || []).some(x => x.name === G.myName && x.cause === 'attack') && (G.round || 0) <= 2) M.unlock('ww_firstvictim'); });
  socket.on('voteResult', d => {
    ensure();
    // 一網打尽：自分が投票した人が処刑された（人狼だったかはゲームの終わりに答え合わせ）
    if (d.executed && d.executed.id && G.myVote === d.executed.id) T.execByMe.push(d.executed.id);
    // 完全犯罪：自分に入った票を数える（票数のみの投票では誰に入ったかわからないので、そのゲームは対象外）
    if (d.anon) { T.anon = true; keep(); return; }
    (d.breakdown || []).forEach(b => { if (b.targetName === G.myName) T.votedMe += b.count || 0; });
    keep();
  });
  socket.on('gameOver', d => {
    // 🔌 結果画面で再読み込みして、もう一度届いた分は、recordGame が「もう数えたゲーム」として断る（切断していて初めて届いた時だけ数える）
    if (d && d.replay && !d.gameKey) return;
    ensure();
    const ps = d.players || [], w = d.winner;
    const me = ps.find(p => p.name === G.myName);
    if (!me) return;   // 観戦など
    const won = d.winnerIds ? d.winnerIds.includes(me.id) : w === me.role || w === me.team || (w === 'fox' && ['fox', 'heretic'].includes(me.role));
    const friends = ps.filter(p => p !== me && !p.cpu && p.name).map(p => ({ name: p.name, team: p.team }));   // 🤝 一緒に遊んだ人（CPU以外）
    const first = MyPage.recordGame('ww', { key: T.key, role: me.role, roleName: me.roleName, roleIcon: me.roleIcon, team: me.team, won, alive: me.alive, players: ps.length, friends, host: !!G.ownerId && G.ownerId === G.myId });
    if (!first) return;   // 同じゲームを2回数えない（再接続でもう一度届いた時など）
    M.unlock('ww_first');
    if (me.origRole) M.collect('ww_roles', me.origRole);   // 最初に配られた役職（呪い師・噛まれた人など、途中で変わっても数える）
    M.collect('ww_roles', me.role);
    if (ps.length >= 12) M.unlock('ww_big');
    if (T.execByMe.some(id => ps.some(p => p.id === id && isWolf(p.role)))) M.unlock('ww_votewolf');
    if (won) {
      M.unlock('ww_win1');
      if (me.alive) M.unlock('ww_alive');
      if (me.team === 'village' && w === 'village') M.add('ww_vwin');
      if (isWolf(me.role)) { M.add('ww_wwin'); if (!T.anon && !d.anon && T.votedMe === 0 && !(d.voted || []).includes(me.id)) M.unlock('ww_perfect'); }
      const byRole = { madman: 'ww_madman', heretic: 'ww_heretic', alpha: 'ww_alpha', pup: 'ww_pup', avenger: 'ww_avenger' };
      if (byRole[me.role]) M.unlock(byRole[me.role]);
      if (me.role === 'saint' && me.alive) M.unlock('ww_saint');
      if (T.cursed) M.unlock('ww_cursed');
      if (T.hasHard) M.unlock('ww_hardcpu');
      if (w === 'fox' && me.role === 'fox') M.unlock('ww_fox');
      if (w === 'lover') M.unlock('ww_lover');
      if (w === 'joker') M.unlock('ww_joker');
      if (w === 'angel') M.unlock('ww_angel');
      if (w === 'vampire') M.unlock('ww_vampire');
    }
  });
})();
