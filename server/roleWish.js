/* ════════════════════════════════════════════════════════════════
   🎯 役職の決め方（人狼ONLINE・LIFE WOLF 共通）
   room.dealMode … 'random'（いつも通り）｜'wish'（希望を出す）｜'self'（自分で決める）
   ・希望は、部屋の役職の「種類と数」を変えない。だれに配るかだけを変える
   ・だれが何を希望したかは、本人以外には送らない（ホストにも。部屋の情報にも入れない）
   ・「自分で決める」は、人間が1人だけの部屋でだけ効く（2人以上いる時は、いつも通りのランダムにする）
   ・CPUは希望を出さない。ランダムの時は、このファイルは何もしない（くじの回数も変わらない）
════════════════════════════════════════════════════════════════ */
const MODES = ['random', 'wish', 'self'];
const WEIGHT = 10;     // 希望した人は、ほかの人の10倍当たりやすい
const PICK_SEC = 10;   // カードを引ける時間（過ぎたら自動で引く）
const EXTRA_SEC = 14;  // 「希望を出す」の時に、役職の確認の時間へ足す秒数（引く10秒＋めくる演出）

const LEAD_MS = 2500;  // 「ゲーム開始」を押してから、選ぶ画面が出るまでの間（暗くなって、ひと呼吸おく）
const WISH_SEC = 30;   // 希望を選ぶ画面の時間（「自分で決める」は1人用なので、時間の制限なし）

const Creator = require('./creator');   // 👑 制作者は、希望できない・自分で決められない（なり方は creator.js）

const W = new WeakMap();   // room → { 希望した人のid: 役職id }
const wishes = room => { if (!W.has(room)) W.set(room, Object.create(null)); return W.get(room); };
const humans = room => room.players.filter(p => !p.cpu && !p.quit);

/** 今の部屋で、実際に使う決め方 */
function modeOf(room) {
    const m = MODES.includes(room.dealMode) ? room.dealMode : 'random';
    return m === 'self' && humans(room).length !== 1 ? 'random' : m;
}
function set(room, pid, role) {
    const me = room.players.find(p => p.id === pid && !p.cpu); if (!me) return false;
    if (typeof role === 'string' && /^[a-z]{1,20}$/i.test(role) && role !== Creator.ID && role !== Creator.MASK) wishes(room)[pid] = role; else delete wishes(room)[pid];
    return true;
}
const get = (room, pid) => wishes(room)[pid] || '';

/** roles：よく切った役職の並び（room.players と同じ順）。希望に合わせて配り直した並びを返す */
function deal(room, roles) {
    const mode = modeOf(room); room._dealt = mode; room._dealRes = {};
    if (mode === 'random') return roles;
    const n = room.players.length, out = Array(n).fill(null), left = roles.slice(), seat = Creator.seat(room, room.rolePool), want = room.players.map(p => p.cpu || p.quit || p.id === seat ? '' : get(room, p.id));
    const give = (i, r) => { out[i] = r; left.splice(left.indexOf(r), 1); };
    const free = () => room.players.map((p, i) => i).filter(i => out[i] === null);
    if (mode === 'self') {
        want.forEach((r, i) => { if (r && left.includes(r)) give(i, r); });
    } else {
        // 希望が出ている役職から先に、1枠ずつくじを引く（希望した人は10枚・ほかの人は1枚のくじ）
        const slots = left.filter(r => want.includes(r));
        for (const r of slots) {
            const pool = free(), w = pool.map(i => want[i] === r ? WEIGHT : 1); let x = Math.random() * w.reduce((a, b) => a + b, 0), k = 0;
            while (k < pool.length - 1 && (x -= w[k]) >= 0) k++;
            give(pool[k], r);
        }
    }
    free().forEach(i => { out[i] = left.shift(); });
    settle(room, out);
    return out;
}
/** 希望どおりになったかを覚える（人狼ONLINEは、制作者の入れかえのあとに、もう一度呼ぶ） */
function settle(room, roles) {
    if (!room._dealt || room._dealt === 'random') return;
    room.players.forEach((p, i) => { if (!p.cpu) room._dealRes[p.id] = !!get(room, p.id) && roles[i] === get(room, p.id); });
}
/** 本人にだけ送る、配った結果（ランダムの時は undefined） */
function info(room, pid) {
    if (!room._dealt || room._dealt === 'random') return undefined;
    return { mode: room._dealt, wish: get(room, pid), hit: !!(room._dealRes || {})[pid], cards: Math.min(8, room.players.length), sec: PICK_SEC };
}
/** 役職の確認の時間に足す秒数 */
const extraSec = room => room._dealt === 'wish' ? EXTRA_SEC : 0;
/** 部屋の情報に入れる決め方（ゲーム中は、実際に使った決め方） */
const shown = room => room.started && room._dealt ? room._dealt : MODES.includes(room.dealMode) ? room.dealMode : 'random';

/* ── 🎯 希望を選ぶ画面：ホストが「ゲーム開始」を押してから、オープニングの前まで ──
 * まだゲームは始まっていない（room.started は false のまま）。全員が決めるか時間切れになったら、go() で本当に始める。
 * 待っている間に部屋の人数が変わったら、役職の数が合わなくなるので取りやめる */
const GATE = new WeakMap();   // room → 開いている画面
const gating = room => GATE.has(room);
function close(room) { const g = GATE.get(room); if (g) { clearInterval(g.iv); GATE.delete(room); } return g; }
function gateState(room, p) {
    const g = GATE.get(room), hs = humans(room);
    return { roomId: g.roomId, mode: g.mode, roles: g.roles(p), wish: get(room, p.id), ok: g.done.has(p.id), done: hs.filter(q => g.done.has(q.id) && (q.id !== g.seat || Date.now() >= g.seatAt)).length, total: hs.length,
        left: g.end ? Math.min(WISH_SEC, Math.max(0, Math.ceil((g.end - Date.now()) / 1000))) : null, lead: Math.max(0, g.at - Date.now()), host: room.host === p.id, seat: g.seat === p.id || undefined };   // seat：制作者になる人（選ばずに、みんなを待つ）
}
function sendGate(room) { const g = GATE.get(room); if (g) humans(room).forEach(p => g.emit(p.id, 'wishGate', gateState(room, p))); }
/** 画面を開く。開いた（または、もう開いている）なら true、ランダムの時は false
 *  o = { roomId, alive() 部屋がまだあるか, emit(pid,名前,中身), roles(player) → { 役職id: 人数 }（隠す時は null）, go() } */
function open(room, o) {
    if (gating(room)) return true;
    const mode = modeOf(room); if (mode === 'random') return false;
    if (o.seat && humans(room).every(p => p.id === o.seat)) return false;   // 👑 人間が、制作者になる人だけ：選ぶことがないので、すぐ始める
    const ids = () => room.players.map(p => p.id).join();
    const g = Object.assign({ mode, done: new Set(), at: Date.now() + LEAD_MS, end: mode === 'self' ? 0 : Date.now() + LEAD_MS + WISH_SEC * 1000, ids: ids(), beat: 0 }, o);
    if (g.seat) { g.done.add(g.seat); g.seatAt = g.at + 3000 + Math.random() * 6000; }   // 「決めました」の人数には、少したってから数える（すぐ1人になると、制作者がいると気づかれる）
    GATE.set(room, g);
    g.check = () => {
        if (!g.alive()) return close(room);
        if (ids() !== g.ids) return cancel(room, 'members');
        const hs = humans(room);
        if (!hs.length || hs.some(p => p.connected === false)) return;   // 通信が切れた人：8秒で戻るか、部屋から外れる（外れたら取りやめ）
        if ((g.end && Date.now() >= g.end) || hs.every(p => g.done.has(p.id))) { close(room); g.go(); }
    };
    // 2秒ごとに今の様子を送り直す（通信が切れて戻ってきた人・再読み込みした人にも、すぐ画面が出る）
    g.iv = setInterval(() => { g.check(); if (GATE.get(room) === g && ++g.beat % 4 === 0) sendGate(room); }, 500);
    sendGate(room);
    return true;
}
function decide(room, pid, on) {
    const g = GATE.get(room); if (!g || !humans(room).some(p => p.id === pid)) return;
    if (pid === g.seat) return;
    if (on) g.done.add(pid); else g.done.delete(pid);
    sendGate(room); g.check();
}
function cancel(room, why) { const g = close(room); if (g) humans(room).forEach(p => g.emit(p.id, 'wishCancel', { roomId: g.roomId, why })); }

module.exports = { WISH_SEC, LEAD_MS, open, gating, decide, cancel, MODES, WEIGHT, modeOf, set, get, deal, settle, info, extraSec, shown };
