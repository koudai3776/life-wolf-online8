/* ════════════════════════════════════════════════════════════════
   ⏸ 一時停止 ── 人狼ONLINE・LIFE WOLF 共通
   ・進行役だけが止められる。制限時間のあるフェーズだけ・1フェーズに1回・最大 MAX_SEC 秒（過ぎたら自動で再開）
   ・止まっている間は、チャット・投票・能力などの操作を受け付けない（allowed 以外は、サーバーに届いても捨てる）
   ・CPUの行動は Pause.later() で予約しておくと、止まっている間に時間が来た分は、再開してから順番に動く
   ・再開は 3・2・1 のあと。止めた時の残り時間から続く
   状態は WeakMap に持つ（部屋のデータに混ぜない）
════════════════════════════════════════════════════════════════ */
'use strict';
const MAX_SEC = 180, COUNT_SEC = 3;
const ST = new WeakMap();     // 部屋 → 止まっている間の状態
const USED = new WeakMap();   // 部屋 → 最後に一時停止を使ったフェーズ
const ALLOW = new Set(['pause', 'resume', 'pauseSync', 'rejoin', 'quitGame', 'abortGame', 'joinRoom', 'leaveRoom', 'hostAch', 'opDone', 'resultAck', 'roleAck'].flatMap(e => [e, 'lw:' + e]));

const on = room => ST.has(room);
const allowed = ev => ALLOW.has(ev);

/** 止める。c = { key: フェーズの印, phase, by: 止めた人の名前, tm: 部屋の _tm, send(ev, data), stop(), start(ms), after() }。止められたら true */
function pause(room, c) {
    if (on(room) || USED.get(room) === c.key) return false;
    const remain = Math.max(1000, c.tm.deadline - Date.now());
    c.stop();
    USED.set(room, c.key);
    // 止まっている間は「残り時間」が減らないようにする（再接続した人にも、止めた時の残り時間を送れる）
    Object.defineProperty(c.tm, 'deadline', { configurable: true, enumerable: true, get: () => Date.now() + remain });
    const s = { c, remain, queue: [], until: Date.now() + MAX_SEC * 1000, countEnd: 0, timer: null };
    ST.set(room, s);
    s.timer = setTimeout(() => resume(room), MAX_SEC * 1000);
    c.send('pause:on', info(s));
    return true;
}
const info = s => ({ by: s.c.by, phase: s.c.phase, remain: Math.ceil(s.remain / 1000), left: Math.max(0, s.until - Date.now()) });

/** 再開する：3・2・1 のあと、続きから */
function resume(room) {
    const s = ST.get(room);
    if (!s || s.countEnd) return false;
    clearTimeout(s.timer);
    s.countEnd = Date.now() + COUNT_SEC * 1000;
    s.c.send('pause:count', { ms: COUNT_SEC * 1000, remain: Math.ceil(s.remain / 1000) });
    s.timer = setTimeout(() => {
        ST.delete(room);
        Object.defineProperty(s.c.tm, 'deadline', { configurable: true, enumerable: true, writable: true, value: Date.now() + s.remain });
        s.c.start(s.remain);
        s.c.send('pause:off', { remainMs: s.remain });
        s.queue.forEach((fn, i) => later(room, fn, 400 + i * 500));
        if (s.c.after) s.c.after();
    }, COUNT_SEC * 1000);
    return true;
}
/** フェーズが終わった・ゲームが終わった・中断した：続きは始めずに、止まっている表示だけ片付ける */
function drop(room) {
    const s = room && ST.get(room);
    if (!s) return;
    clearTimeout(s.timer); ST.delete(room);
    s.c.send('pause:off', { cancel: true });
}
/** フェーズの中のCPUの行動などを予約する（setTimeout の代わり） */
function later(room, fn, ms) {
    return setTimeout(() => { const s = ST.get(room); if (s) s.queue.push(fn); else fn(); }, ms);
}
/** 再接続した人に、いまの状態を送る */
function sync(room, socket, key) {
    const s = ST.get(room);
    if (s) {
        socket.emit('pause:on', info(s));
        if (s.countEnd) socket.emit('pause:count', { ms: Math.max(0, s.countEnd - Date.now()), remain: Math.ceil(s.remain / 1000) });
    } else if (USED.get(room) === key) socket.emit('pause:used');
}
module.exports = { on, allowed, pause, resume, drop, later, sync };
