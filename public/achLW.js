/* 🏆 LIFE WOLF の実績・戦績（ゲームのイベントを見て MyPage に伝えるだけ。ゲームの動きには関わらない） */
(function () {
  if (!window.MyPage || typeof socket === 'undefined') return;
  let T = null;   // 今のゲームの記録（次のゲームが始まるまで残す）
  /** ゲームの番号＋自分の番号。同じゲームなら、再読み込みしても同じになる */
  const keyOf = gk => 'lw_' + (gk ? gk + '_' + G.myId : Date.now() + '_' + Math.random().toString(36).slice(2, 7));
  const reset = gk => { T = { key: keyOf(gk), lucky: 0, squares: new Set(), work: 0, happen: 0, bond: 0, steals: 0, penalized: false }; };
  const ensure = () => { if (!T) reset(); return T; };
  /** 途中の記録を端末に残す（再読み込みや切断のあと、続きから数えるため） */
  const keep = () => { if (T) MyPage.saveTrack(T.key, Object.assign({}, T, { squares: [...T.squares] })); };
  /** 戻ってきた時：同じゲームの記録があれば、続きから */
  const resume = room => {
    if (!room || !room.gameKey) return;
    const key = keyOf(room.gameKey), old = T && T.key === key ? null : MyPage.loadTrack(key);
    if (old) T = Object.assign(old, { squares: new Set(old.squares || []) });
    else if (!T || T.key !== key) reset(room.gameKey);
  };
  let playing = false;   // ゲームを遊んでいる最中か（結果画面では false）
  const money = a => { if (typeof a !== 'number') return;
    if (a >= 2000000) MyPage.unlock('lw_rich2');
    if (playing && a < 100000) MyPage.unlock('lw_broke'); };   // どん底：遊んでいる最中に10万円を下回った時だけ
  // 資産はいろいろな場面で変わるので、遊んでいる間は画面の自分の資産を1秒ごとに見る
  setInterval(() => { try { if (playing && typeof G.myAsset === 'number' && G.myAsset < 100000) MyPage.unlock('lw_broke'); } catch (e) { /* 無視 */ } }, 1000);

  socket.on('lw:gameStarted', d => { reset(d && d.room && d.room.gameKey); playing = true; keep(); });
  socket.on('lw:resync', d => { resume(d && d.room); playing = !!d && d.phase !== 'gameover'; });
  socket.on('lw:myAssetUpdate', d => money(d && d.asset));
  socket.on('lw:squareEvent', d => {
    if (!d || d.playerId !== G.myId) return;
    ensure(); money(d.myAsset);
    const ev = d.event || {}, sq = ev.squareType;
    // 🔌 出来事の途中で戻ってきて、同じ出来事がもう一度届いた分は数えない
    const sig = [G.round, sq, ev.name, d.myAsset].join('|');
    if (d.again && T.lastSq === sig) return;
    T.lastSq = sig;
    if (sq) { T.squares.add(sq); if (['work', 'happen', 'social', 'fate', 'bond'].every(x => T.squares.has(x))) MyPage.unlock('lw_squares'); }
    if (sq === 'fate') { T.lucky++; if (T.lucky >= 3) MyPage.unlock('lw_lucky3'); }
    if (sq === 'work' && ++T.work >= 5) MyPage.unlock('lw_work5');
    if (sq === 'happen' && ++T.happen >= 5) MyPage.unlock('lw_happen5');
    if (sq === 'bond' && ++T.bond >= 3) MyPage.unlock('lw_bond3');
    if (sq === 'social') MyPage.add('lw_social');
    if (ev.giftItem) MyPage.unlock('lw_gift');
    keep();
  });
  socket.on('lw:abilityResult', r => {
    if (!r || r.error) return;
    money(r.myAsset);
    if (r.isWolf === true) MyPage.unlock('lw_seer');
    if (r.win === true) MyPage.unlock('lw_gamble');
    // 暗殺（占い・調査・賭けなどは除く）
    if (typeof r.amount === 'number' && r.win === undefined && r.revealAsset === undefined && r.amount > 0) {
      MyPage.unlock('lw_steal');
      if (r.amount >= 300000) MyPage.unlock('lw_steal30');
      if (++ensure().steals >= 3) MyPage.unlock('lw_steal3');
      keep();
    }
  });
  socket.on('lw:guardSuccess', () => MyPage.unlock('lw_guard'));
  socket.on('lw:lawyerSuccess', () => MyPage.unlock('lw_lawyer'));
  socket.on('lw:charmSaved', () => MyPage.unlock('lw_charm'));
  socket.on('lw:lockSaved', () => MyPage.unlock('lw_lock'));
  socket.on('lw:pickpocketed', d => { money(d && d.asset); });
  socket.on('lw:itemResult', r => { if (r && r.purchased && !r.error) MyPage.add('lw_buy'); });
  socket.on('lw:turnStart', d => { playing = true; if (d && d.jailSkip && d.player && d.player.id === G.myId) MyPage.unlock('lw_jail'); });
  socket.on('lw:voteResult', d => {
    if (!d) return;
    if (d.executed && d.targetId === G.myId) {
      ensure().penalized = true; keep();   // 処刑・罰則を受けた
      if (d.penalty && d.penalty.kind === 'jail') MyPage.unlock('lw_jail');   // 最後のラウンドで収監された時も数える
    }
    if (d.blockedByCharm && d.targetName === G.myName) MyPage.unlock('lw_charm');   // お守りで処刑・罰則を防いだ
  });
  socket.on('lw:gameOver', d => {
    playing = false;   // 結果画面の資産（脱落した人は0円になる）では「どん底」にしない
    // 🔌 結果画面で再読み込みして、もう一度届いた分は、recordGame が「もう数えたゲーム」として断る（切断していて初めて届いた時だけ数える）
    if (!d || (d.replay && !d.gameKey)) return;
    ensure();
    const res = d.results || [], tw = d.teamWinner;
    const me = res.find(p => p.id === G.myId);
    if (!me) return;
    const mode = (d.stats && d.stats.mode) || G.elimination;
    const won = typeof me.won === 'boolean' ? me.won : (!!tw && me.team === tw);   // 💰 成金キツネは1位の1人だけが勝ち
    const friends = res.filter(p => p !== me && !p.cpu && p.name).map(p => ({ name: p.name, team: p.team }));   // 🤝 一緒に遊んだ人（CPU以外）
    const topAsset = Math.max(...res.map(p => p.asset || 0));
    const first = MyPage.recordGame('lw', { key: T.key, role: me.role, roleName: me.roleName, roleIcon: me.roleIcon, team: me.team, won, alive: me.alive, mode, asset: me.asset, players: res.length, friends, host: !!G.ownerId && G.ownerId === G.myId, top: (me.asset || 0) >= topAsset && topAsset > 0 });
    if (!first) return;   // 同じゲームを2回数えない
    MyPage.unlock('lw_first');
    money(me.asset);
    const top = res[0] && res[0].id === G.myId;
    if (won && me.role === 'richfox') MyPage.unlock('lw_richfox');
    if (won) { MyPage.unlock('lw_win1'); MyPage.collect('lw_winmodes', mode === 'survive' ? 'survive' : 'elim'); }
    if (mode === 'survive' && top) MyPage.unlock('lw_top');
    if (mode === 'survive' && won && !T.penalized && !(d.convicted || []).includes(me.id)) MyPage.unlock('lw_clean');
    // 逆転の人生：途中のラウンドで最下位だったのに、資産1位で終わった（各ラウンドの順位はゲームの終わりにサーバーから届く）
    if (mode === 'survive' && top && d.worstRank && d.rankN >= 3 && d.worstRank[G.myId] >= d.rankN) MyPage.unlock('lw_comeback');
    if (mode !== 'survive' && won && me.alive) MyPage.unlock('lw_alive');
  });
})();
