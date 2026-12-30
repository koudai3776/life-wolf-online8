/* ════════════════════════════════════════════════════════════════
   👑🤖 CPUが制作者になった時の考え方（LIFE WOLF）。部屋が「かんたん」でも、いつもかしこい
   ・使うのは、自分の千里眼で見た役職（mind.sight）と、みんなに見えていること（票の数・前科・発表）と、自分の資産だけ
     ほかの人の本当の役職や資産は見ない
   ・脱落あり：生き残ったまま、早く決着させる（村人・人狼のどちらが勝っても、勝利を横取りできる）
   ・脱落なし：前科をふやさないのがいちばん大事（前科が最少なら勝ち）。前科で負けている時は、自分より少ない人へ罰則を回す
   ・発言は村人と同じ。見た役職は、だれにも言わない
════════════════════════════════════════════════════════════════ */
'use strict';
const CreatorCpu = require('./creatorCpu');
const sightOf = CreatorCpu.sightOf;
const sum = a => a.reduce((x, y) => x + y, 0);

/** 千里眼：まだ見ていない人から（選び方は人狼ONLINEと同じ）。全員見たら使わない */
const sightPick = (room, cpu, mind) => CreatorCpu.sightPick({ players: room.players.filter(p => room.isActive(p)), _claims: room._claims }, cpu, mind);

/** 今回の投票：{ t 相手, n 使う票, save ためるか, shield 根回しを使うか, boost 票買収を使うか }
 *  o … { tally いまの票, skips スキップの数, waiting まだ投票していない人の数, guess(p) 村人としてのあやしさ, isWolf(role) } */
function votePlan(room, cpu, mind, o) {
    const s = room.creatorState(), votes = room.creatorVotes(), seen = sightOf(mind), T = p => o.tally[p.id] || 0, inv = cpu.inventory || [];
    const live = room.players.filter(p => room.isActive(p)), rest = live.filter(p => p.id !== cpu.id);
    if (!rest.length) return null;
    const isW = p => o.isWolf(seen[p.id]), elim = room.elimination === 'elim', last = !elim && room.round >= room.maxRounds;
    const top = f => rest.filter(f).map(p => [T(p) * 10 + o.guess(p) / 100, p]).sort((a, b) => b[0] - a[0]).map(x => x[1])[0];
    const need = t => Math.max(o.skips, ...live.filter(p => p.id !== t.id).map(T), 0) - T(t) + 1;   // その人をいちばん多くするのに、あと何票いるか
    const use = (t, more) => ({ t, n: Math.max(1, Math.min(votes, need(t) + more)), save: false });
    // 自分が処刑・罰則を受けそうか（弁護されているかは分からない）。加護・お守りがあれば、のがれられる
    const mine = T(cpu), threat = mine > 0 && mine >= Math.max(o.skips, ...rest.map(T)) - Math.floor(o.waiting / 3), safe = room.creatorBlessed() || inv.includes('charm');
    const extra = { shield: threat && inv.includes('voteShield'), boost: inv.includes('voteBoost') };
    const out = q => Object.assign(q, { shield: extra.shield, boost: extra.boost && !q.save });

    if (elim) {
        const known = rest.filter(isW).length;
        // この人を処刑すれば、すぐ決着する（＝自分の勝ち）：最後の人狼陣営／人狼陣営と、それ以外の人数が並ぶ
        const pool = room.rolePool || {}, left = (room.infoMode || 'full') === 'full' ? sum(Object.keys(pool).filter(o.isWolf).map(r => +pool[r] || 0)) - room.players.filter(p => !p.alive && isW(p)).length : 0;
        const end = top(p => isW(p) ? left === 1 : 2 * Math.max(1, known) >= live.length - 1);
        if (end && (need(end) <= votes || live.length <= 3)) return out(use(end, o.waiting));
        if (threat && !safe) return out(use(top(() => true), o.waiting));
        const hunt = top(isW);
        if (hunt) {
            const k = need(hunt);
            if (k + o.waiting <= 0) return out({ t: hunt, n: 1, save: true });   // もう決まっているので、ためる
            if (k <= votes) return out(use(hunt, Math.ceil(o.waiting / 2)));
        }
    } else {
        if (threat && !safe) return out(use(top(() => true), o.waiting));
        // 前科で負けている：自分より前科の少ない人に、罰則を受けてもらう。票が多くて、前科の少ない人から
        const cv = p => p.convictions || 0, low = Math.min(...rest.map(cv)), behind = cv(cpu) > low;
        const t = top(p => cv(p) < cv(cpu)) || (last ? top(p => cv(p) === cv(cpu)) : null);
        if (behind && t) {
            const k = need(t);
            if (k + o.waiting <= 0) return out({ t, n: 1, save: !last });
            if (k <= votes) return out(use(t, last ? o.waiting : Math.ceil(o.waiting / 2)));
        }
    }
    // まだ決め手がない：ためる。記名投票では、毎回いないと目立つので、2回続けてはためない
    const g = rest.map(p => [o.guess(p) - (seen[p.id] && !isW(p) ? 60 : 0) + (isW(p) ? 100 : 0) - (elim ? 0 : (p.convictions || 0) * 30), p]).sort((a, b) => b[0] - a[0])[0][1];
    return out({ t: g, n: 1, save: !last && (room.voteMode === 'count' || mind.savedRound !== room.round - 1) });
}

/** 買い物：いつも身を守るものから（お守りは、襲撃・暗殺・処刑・罰則のどれも防ぐ）。勝ち負けは生き残り・前科で決まるので、お金は残さない */
function shopWants(room, cpu) {
    const inv = cpu.inventory || [], has = id => inv.includes(id), min = Math.min(...room.players.filter(p => !p.quit && p.id !== cpu.id).map(p => p.convictions || 0));
    if (room.elimination === 'survive' && (cpu.convictions || 0) > min + 1) return { list: ['charm', 'savingsPlan'].filter(id => !has(id)), reserve: 400000 };   // 前科では追いつけそうにない：資産1位をめざす
    // お守りがあと少しで買える時は、ほかのものを買わずに待つ
    const list = ['charm', 'voteShield', 'voteBoost', 'savingsPlan'].filter(id => !has(id));
    return { list, reserve: 0, keepFor: has('charm') ? 0 : 400000 };
}
module.exports = { sightPick, votePlan, shopWants, sightOf };
