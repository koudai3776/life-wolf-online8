/* ════════════════════════════════════════════════════════════════
   👑 制作者（人狼ONLINE・LIFE WOLF 共通）：実績100個で使える、チート級の役職
   ・本当の名前が見えるのは、自分の実績が100個以上の人だけ。ほかの人には「？？？」（mystery）として送る
     （部屋の hostAch ではなく、見る人ごとに決める。画面で隠すだけだと、通信の中身で分かってしまうため）
   ・入れられるのは1人だけ。足せるのは、実績100個以上のホストだけ（100個未満のホストは、外すことだけできる）
   ・だれがなるか：'me' 入れた人（初期設定）／'rand' だれかにランダム。どちらを選んだかは、入れた本人にしか送らない
════════════════════════════════════════════════════════════════ */
const ID = 'creator', MASK = 'mystery', NEED = 100;
const S = new WeakMap();   // room → { ach: { pid: 実績の数 }, by: 入れた人のid, who: 'me'|'rand' }
const st = room => { if (!S.has(room)) S.set(room, { ach: Object.create(null), by: null, who: 'me' }); return S.get(room); };

/** 自分の実績の数を知らせてきた。見え方が変わったら true */
function setAch(room, pid, n) { const s = st(room), was = knows(room, pid); s.ach[pid] = Math.max(0, Math.min(999, parseInt(n, 10) || 0)); return was !== knows(room, pid); }
const knows = (room, pid) => !!pid && (st(room).ach[pid] || 0) >= NEED;
const inPool = pool => !!pool && +pool[ID] > 0;

/** その人に見せてよい役職の数。pid がない時（全員に同じものを送る時）は「？？？」にする */
function mask(room, pid, pool) {
    if (!inPool(pool) || knows(room, pid)) return pool;
    const out = {}; Object.entries(pool).forEach(([k, n]) => { out[k === ID ? MASK : k] = n; }); return out;
}
/** 制作者をぬいた役職の数（希望の一覧用。名前も送らない） */
const without = pool => { const o = Object.assign({}, pool); delete o[ID]; delete o[MASK]; return o; };
/** ホストが送ってきた役職の数を、サーバーの形に直す：1人まで・足せるのは実績100個以上の人だけ */
function clean(room, pid, next, prev) {
    const out = Object.assign({}, next), want = +out[ID] > 0 || +out[MASK] > 0, had = inPool(prev), s = st(room);
    delete out[ID]; delete out[MASK];
    if (want && (had || knows(room, pid))) { out[ID] = 1; if (!had) { s.by = pid; s.who = 'me'; } } else { s.by = null; s.who = 'me'; }
    return out;
}
function setWho(room, pid, who) { const s = st(room); if (s.by !== pid) return false; s.who = who === 'rand' ? 'rand' : 'me'; return true; }
/** 入れた本人にだけ送る、だれがなるかの設定 */
const mine = (room, pid) => { const s = st(room); return s.by && s.by === pid ? { who: s.who } : undefined; };
/** 必ず制作者になる人（ランダムの時・入っていない時は null） */
function seat(room, pool) { const s = st(room); return inPool(pool) && s.who === 'me' && room.players.some(p => p.id === s.by && !p.quit) ? s.by : null; }
/** 入れた人が部屋にいなくなっていたら、制作者を外して村人に変えた役職の数を返す（そのままでよければ null） */
function orphan(room, pool) {
    const s = st(room); if (!inPool(pool) || room.players.some(p => p.id === s.by && !p.quit)) return null;
    const out = Object.assign({}, pool, { villager: (+pool.villager || 0) + 1 }); delete out[ID]; s.by = null; s.who = 'me'; return out;
}
/** 配った役職（room.players と同じ順）を直す：入れた人が、制作者を引いた人と入れかわる */
function place(room, roles, pool) {
    const by = seat(room, pool), a = roles.indexOf(ID), b = by ? room.players.findIndex(p => p.id === by) : -1;
    if (a >= 0 && b >= 0 && a !== b) [roles[a], roles[b]] = [roles[b], roles[a]];
    return roles;
}
module.exports = { ID, MASK, NEED, setAch, knows, inPool, mask, without, clean, setWho, mine, seat, orphan, place };
