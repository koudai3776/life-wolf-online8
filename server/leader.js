/* ════════════════════════════════════════════════════════════════
   👑 進行役 ── 人狼ONLINE・LIFE WOLF 共通
   右上の「次へ進むボタン」（夜を終了・投票へ など）を押せる人。ふだんはホスト。
   ホストが死亡したら、生きている人間に、部屋に入った順で移る（移るのはこのボタンだけ。部屋の設定や再戦はホストのまま）
   ・生きている人間がだれもいなければ、ホストのまま
   ・切断（通信切れ・画面を閉じた）した時は、AWAY_SEC 秒は待つ。戻らなければ次の人へ。ホストが戻ってきたら、ホストに戻る
   ・移った人が死亡・退出・切断したら、また次の人へ。ホストが生き返った時（ライフウルフの医者）も、ホストに戻る
════════════════════════════════════════════════════════════════ */
'use strict';
const alive = p => !!p && !p.cpu && !p.quit && p.alive !== false;
const AWAY_SEC = 30;
const timers = new WeakMap();   // 切断してからの待ち時間。プレイヤー本体には持たせない（そのまま画面へ送ると、サーバーが止まってしまうため）
const ready = p => alive(p) && !p._away;                  // まだ任せておける（切断してすぐなら待つ）
const online = p => alive(p) && p.connected !== false;    // 新しく任せられる（いまつながっている）

function pick(room) {
    const find = id => room.players.find(p => p.id === id);
    if (ready(find(room.host))) return room.host;
    if (ready(find(room._leader))) return room._leader;   // もう移っている人がいれば、そのまま続ける
    const next = room.players.find(online);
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
/** 切断した：AWAY_SEC 秒たっても戻らなければ、fn で進行役を見直す */
function left(p, fn) {
    clearTimeout(timers.get(p));
    timers.set(p, setTimeout(() => { timers.delete(p); if (p.connected === false) { p._away = true; fn(); } }, AWAY_SEC * 1000));
}
/** 戻ってきた */
function came(p) { clearTimeout(timers.get(p)); timers.delete(p); p._away = false; }
/** ホストそのものを、つながっている人（死亡していてもよい）へ移す。移せたら true */
function nextHost(room) {
    const n = room.players.find(p => !p.cpu && !p.quit && p.connected !== false && p.id !== room.host);
    if (n) room.host = n.id;
    return !!n;
}
module.exports = { nextHost, reset, is, idOf, sync, left, came };
