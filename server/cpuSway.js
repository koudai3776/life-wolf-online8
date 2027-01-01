/* ════════════════════════════════════════════════════════════════
   🗣️ 人間の言葉で、CPUの投票が少し動く（人狼ONLINE・LIFE WOLF 共通）
   ・会議・投票の時間に、人間が「〇〇があやしい」と言うと少し投票されやすく、「〇〇を信じる」と言うと少しされにくくなる
   ・だれの言葉を信じるかは、CPU・言った人・相手・ラウンドの組み合わせで決まる（同じことを何度言っても変わらない）
   ・1人が1ラウンドに動かせるのは、あやしい1人・信じる1人まで（言い直したら、最後の言葉になる）。次のラウンドには残らない
   ・考えを変えたCPUは「気になってきた」と言い、だいたい95％はその人に投票する（あとから占いなどの強い情報が出た時だけ変わる）
   ・CPUどうしの話では動かない。人間が何も言わなければ、Math.random の回数も点数も変わらない（CPUだけの試合の勝率は同じ）
════════════════════════════════════════════════════════════════ */
'use strict';
const POINT = 45;                                          // 信じた時に足す点数。占い師の「人狼でした」（64 くらい）のような強い理由があれば、そちらに投票する
const PLEDGE = 20;                                         // 「気になってきた」と口に出したCPUは、もう少し強く（言ったのに別の人に入れる、を減らす）
const BELIEVE = { easy: 45, normal: 38, hard: 30, oni: 15, enma: 8 };       // 信じる割合（％）。5人・人間1人の時。人が多いほど・人間が多いほど下がるので、1回の言葉で考えを変えるのは、いつもCPU 1人くらい
const ST = new WeakMap();                                 // 部屋 → { key, by: { 言った人: { bad, good } } }
const hash = s => { let h = 0x811c9dc5; for (const c of String(s)) h = Math.imul(h ^ c.codePointAt(0), 0x01000193); h = Math.imul(h ^ (h >>> 16), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); return (h ^ (h >>> 16)) >>> 0; };
const roundOf = room => room.engine ? room.engine.round : room.round;
function said(room) {
    const key = (room._gen || 0) + ':' + roundOf(room), s = ST.get(room);
    if (s && s.key === key) return s; const n = { key, by: {}, pledge: {} }; ST.set(room, n); return n;
}
/** 人間が言ったことを覚える。kind … 'bad'（あやしい）| 'good'（信じる） */
function note(room, me, target, kind) {
    if (!me || !target || me.cpu || me.id === target.id) return;
    const s = said(room), b = s.by[me.id] = s.by[me.id] || {}, other = kind === 'bad' ? 'good' : 'bad';
    b[kind] = target.id; if (b[other] === target.id) delete b[other];
}
const here = p => p.alive !== false && !p.quit && !p.eliminated;
/** 人間の「あやしい」を信じて、投票したい相手（いちばん強く思っている人たち）。かんたんのCPUが使う */
function heard(room, cpu, pool) {
    const a = pool.map(p => [p, score(room, cpu, p)]).filter(x => x[1] > 0), top = Math.max(0, ...a.map(x => x[1]));
    return a.filter(x => x[1] === top).map(x => x[0]);
}
/** そのCPUが、言った人の話を信じるか（同じ日の同じ話なら、何度聞いても同じ） */
function believes(room, cpu, meId, targetId) {
    const a = room.players.filter(room.isActive ? p => room.isActive(p) : here), h = a.filter(p => !p.cpu).length;
    const rate = (BELIEVE[cpu.cpuLevel] || BELIEVE.normal) * Math.pow(Math.min(1, 5 / Math.max(1, a.length)), 1.5) / Math.max(1, h);
    return hash([cpu.id, meId, targetId, roundOf(room), room._gen || 0].join('|')) % 1000 < rate * 10;
}
/** 「気になってきた」と言ったCPUを覚える。言った人が別の人を疑い直したら、なくなる */
function pledge(room, cpu, meId, targetId) { said(room).pledge[cpu.id] = { by: meId, target: targetId }; }
function pledged(room, cpu) {
    if (!ST.get(room)) return null; const s = said(room), q = s.pledge[cpu.id];
    return q && s.by[q.by] && s.by[q.by].bad === q.target ? q : null;
}
/** そのCPUから見た p の「あやしさ」に足す点数。doubt(言った人のid) … その人の言葉を信じられない時 true */
function score(room, cpu, p, doubt) {
    const s = ST.get(room); if (!s) return 0;
    let v = 0; const q = pledged(room, cpu), own = q && q.target === p.id ? PLEDGE : 0;
    Object.entries(said(room).by).forEach(([by, b]) => {
        const d = b.bad === p.id ? POINT : b.good === p.id ? -POINT / 2 : 0;
        if (d && by !== cpu.id && believes(room, cpu, by, p.id) && !(doubt && doubt(by))) v += d;
    });
    return v > 0 ? Math.min(POINT, v) + own : Math.max(-POINT / 2, v);
}
module.exports = { note, score, heard, believes, pledge, pledged, POINT };
