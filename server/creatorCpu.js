/* ════════════════════════════════════════════════════════════════
   👑🤖 CPUが制作者になった時の考え方（人狼ONLINE）。部屋が「かんたん」でも、いつもかしこい
   ・使うのは、自分の千里眼で見た役職（mind.sight）と、みんなに見えていることだけ。ほかの人の本当の役職は見ない
   ・勝ち方は「生き残ったまま、早くゲームを終わらせる」こと。村人・人狼のどちらが勝っても、勝利を横取りできる
   ・発言は村人と同じ。見た役職は、だれにも言わない（話し方で正体が分からないように、おしゃべりの強さは部屋の設定のまま）
════════════════════════════════════════════════════════════════ */
'use strict';
const WOLF = ['wolf', 'alpha', 'pup', 'tatari'];
const sightOf = mind => mind.sight || (mind.sight = {});
const total = pool => WOLF.reduce((n, r) => n + (+(pool || {})[r] || 0), 0);

/** 千里眼：まだ見ていない人から。「人狼」と言われた人・占い師を名乗った人（2人以上いれば、どちらかがうそ）を先に見る */
function sightPick(room, cpu, mind) {
    const seen = sightOf(mind), claims = room._claims || [], rest = room.players.filter(p => p.alive && p.id !== cpu.id), fresh = rest.filter(p => !seen[p.id]);
    const pool = fresh.length ? fresh : rest.filter(p => seen[p.id] === 'cursed');   // 呪い師は、あとで人狼に変わっているかもしれない
    if (!pool.length) return null;
    const seers = new Set(claims.filter(c => c.kind === 'seer').map(c => c.by));
    const sc = p => Math.random() * 20 + (claims.some(c => c.isWolf && c.target === p.id) ? 40 : 0) + (seers.has(p.id) ? (seers.size > 1 ? 35 : 15) : 0);
    return pool.map(p => [sc(p), p]).sort((a, b) => b[0] - a[0])[0][1];
}

/** 今日の投票：{ t 相手, n 使う票, save ためるか }。o … { tally いまの票, skips スキップの数, waiting まだ投票していない人の数, guess(p) 村人としてのあやしさ } */
function votePlan(room, cpu, mind, o) {
    const e = room.engine, s = e.creatorState(), votes = e.creatorVotes(), seen = sightOf(mind), T = p => o.tally[p.id] || 0;
    const live = room.players.filter(p => p.alive), rest = live.filter(p => p.id !== cpu.id);
    if (!rest.length) return null;
    const isW = p => WOLF.includes(seen[p.id]), known = rest.filter(isW).length;
    // 道連れにする役職・1日目のてるてる坊主は、処刑しない
    const bad = p => (seen[p.id] === 'angel' && e.round === 1) || (['cat', 'avenger'].includes(seen[p.id]) && s.lives <= 0);
    // この人を処刑すれば、すぐゲームが終わる（＝自分の勝ち）：聖女／人狼と、それ以外の人数が並ぶ／最後の人狼
    const left = (room.infoMode || 'full') === 'full' ? total(room.rolePool) - room.players.filter(p => !p.alive && isW(p)).length : 0;
    const ends = p => !bad(p) && (seen[p.id] === 'saint' || (isW(p) ? left === 1 : 2 * Math.max(1, known) >= live.length - 1));
    const top = f => rest.filter(f).map(p => [T(p) * 10 + o.guess(p) / 100, p]).sort((a, b) => b[0] - a[0]).map(x => x[1])[0];
    const need = t => Math.max(o.skips, ...live.filter(p => p.id !== t.id).map(T), 0) - T(t) + 1;   // その人をいちばん多くするのに、あと何票いるか
    const use = (t, more) => ({ t, n: Math.max(1, Math.min(votes, need(t) + more)), save: false });

    const last = top(p => seen[p.id] === 'saint' && ends(p)) || top(ends);
    if (last && (need(last) <= votes || live.length <= 3)) return use(last, o.waiting);
    // 自分が処刑されそうで、加護も残っていない：次に票の多い人へ重ねて、のがれる
    const mine = T(cpu), rival = top(p => !bad(p)) || top(() => true);
    if (s.bless <= 0 && mine > 0 && mine >= Math.max(o.skips, ...rest.map(T)) - Math.floor(o.waiting / 3)) return use(rival, o.waiting);
    // 見破った人狼と、襲われると1人で勝ってしまうジョーカーは、足りる時だけ票を使う。もう決まっていれば、ためる
    const hunt = top(p => isW(p) || seen[p.id] === 'joker');
    if (hunt) {
        const k = need(hunt);
        if (k + o.waiting <= 0) return { t: hunt, n: 1, save: true };
        if (k <= votes) return use(hunt, Math.ceil(o.waiting / 2));
    }
    // まだ決め手がない：ためる。記名投票では、毎日いないと目立つので、2日続けてはためない
    const g = hunt || rest.filter(p => !bad(p)).map(p => [o.guess(p) - (seen[p.id] ? 60 : 0), p]).sort((a, b) => b[0] - a[0]).map(x => x[1])[0] || rest[0];
    const save = room.voteMode === 'count' || mind.savedRound !== e.round - 1;
    return { t: g, n: 1, save };
}
module.exports = { sightPick, votePlan, sightOf };
