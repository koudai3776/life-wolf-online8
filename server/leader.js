/* ════════════════════════════════════════════════════════════════
   👑 進行役 ── 人狼ONLINE・LIFE WOLF 共通
   右上の「次へ進むボタン」（夜を終了・投票へ など）を押せる人。ふだんはホスト。
   ホストが死亡したら、生きている人間に、部屋に入った順で移る（移るのはこのボタンだけ。部屋の設定や再戦はホストのまま）
   ・生きている人間がだれもいなければ、ホストのまま
   ・移った人が死亡・退出・切断したら、また次の人へ。ホストが生き返ったら（ライフウルフの医者）ホストに戻る
════════════════════════════════════════════════════════════════ */
'use strict';
const alive = p => !!p && !p.cpu && !p.quit && p.alive !== false;
const ready = p => alive(p) && p.connected !== false;

function pick(room) {
    const find = id => room.players.find(p => p.id === id);
    if (alive(find(room.host))) return room.host;
    if (ready(find(room._leader))) return room._leader;   // もう移っている人がいれば、そのまま続ける
    const next = room.players.find(ready) || room.players.find(alive);
    return next ? next.id : room.host;
}
/** ゲームの始め：ホストに戻す */
function reset(room) { room._leader = room.host; room._leaderHost = room.host; }
const idOf = room => room._leader || room.host;
const is = (room, pid) => idOf(room) === pid;

/** 進行役を見直す。変わっていれば、知らせる内容を返す（変わっていなければ null） */
function sync(room) {
    const prevId = idOf(room), id = pick(room);
    if (prevId === id) { room._leader = id; room._leaderHost = room.host; return null; }
    const prev = room.players.find(p => p.id === prevId), now = room.players.find(p => p.id === id);
    const why = !prev || prev.quit ? 'quit' : prev.alive === false ? 'dead' : prev.connected === false ? 'offline' : 'back';
    const d = { id, name: now ? now.name : '', prevName: prev ? prev.name : '', prevHost: prevId === (room._leaderHost || room.host), why,
        back: id === room.host && prevId !== (room._leaderHost || room.host) };   // ホストに戻った時
    room._leader = id; room._leaderHost = room.host;
    return d;
}
module.exports = { reset, is, idOf, sync };
