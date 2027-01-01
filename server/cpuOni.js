/* ════════════════════════════════════════════════════════════════
   👹 CPUの強さ「鬼」の推理（人狼ONLINE）
   ・みんなに見えていること（名乗り・結果・だれがだれに投票したか・夜に襲われた人・人狼の人数）と、自分の結果だけを使う
     ほかの人の本当の役職は見ない。嘘の印（fake）も見ない
   ・「人狼はこの組み合わせかもしれない」を全部ならべて、つじつまの合わない組み合わせを消し、残りから1人ずつの「人狼らしさ」を出す
════════════════════════════════════════════════════════════════ */
'use strict';
const W = { // それぞれの出来事の起こりやすさ
    fakeWolf: .35, fakeMad: .8, silentSeer: .12, silentMed: .3, fakeMed: .2,
    wolfBlackOnMate: .05, mb: 1, wb: 1.3,
    vWW: .45, vWN: 1.12, vNW: 1.25, vNN: .93,   // 投票：人狼→人狼／人狼→ほか／ほか→人狼／ほか→ほか
};
const nCr = (n, k) => { let r = 1; for (let i = 0; i < k; i++) r = r * (n - i) / (i + 1); return r; };

/** o … { ids 全員, alive:Set, nW 人狼の数, nMad 狂人・狂信者の数, nAlpha, nSeer, nMed, claims, votes:[{day,by,to}], bitten:Set（襲われて死んだ人）, me（自分・人狼ではない時）, know:{id:true/false}, sure（know が絶対か） }
 *  → { id: 人狼の確率 }（計算できない時は null） */
function suspect(o) {
    const no = new Set(o.bitten); if (o.me) no.add(o.me);
    const must = [];
    Object.entries(o.know || {}).forEach(([id, w]) => { if (w) must.push(id); else if (!o.nAlpha) no.add(id); });
    const free = o.ids.filter(id => !no.has(id) && !must.includes(id)), k = o.nW - must.length;
    if (k < 0 || free.length < k || nCr(free.length, k) > (o.max || 6000)) return null;   // 大人数で組み合わせが多すぎる時は、「つよい」の考え方にまかせる
    // 人を番号にして計算する（組み合わせが多いので、速いように）
    const N = o.ids.length, ix = {}; o.ids.forEach((id, i) => { ix[id] = i; });
    const live = o.ids.map(i => o.alive.has(i) ? 1 : 0), aliveN = live.reduce((a, b) => a + b, 0), base = o.nW / Math.max(1, N - 1);   // うその占いも、本物と同じくらいの割合で「人狼」と言うはず（色だけでは本物か分からない）
    const madB = base * W.mb, wB = Math.min(.9, base * W.wb), me = o.me ? ix[o.me] : -1;
    const kinds = [['seer', o.nSeer, W.fakeWolf, W.silentSeer], ['medium', o.nMed, W.fakeMed, W.silentMed]].map(([kind, n, fakeW, silent]) => {
        const m = {}; o.claims.filter(c => c.kind === kind && ix[c.by] !== undefined).forEach(c => { (m[c.by] = m[c.by] || []).push(c); });
        const who = Object.keys(m).map(id => { const cs = m[id].filter(c => c.target && ix[c.target] !== undefined); return { i: ix[id], cs: cs.map(c => ({ t: ix[c.target], w: c.isWolf ? 1 : 0 })), cred: o.cred ? o.cred(id) : 1, mad: cs.reduce((a, c) => a * (c.isWolf ? madB : 1 - madB), W.fakeMad) }; });
        return { seer: kind === 'seer', n, fakeW, silent, who };
    }).filter(k => k.who.length);
    // 投票は、先に数えておく（人数が多くても速いように）：1人分 solo と、2人の組 pair
    const rO = W.vWN / W.vNN, rI = W.vNW / W.vNN, rP = W.vWW * W.vNN / (W.vWN * W.vNW), solo = new Float64Array(N).fill(1), pair = new Float64Array(N * N).fill(1);
    o.votes.forEach(v => { const a = ix[v.by], b = ix[v.to]; if (a === undefined || b === undefined) return; solo[a] *= rO; solo[b] *= rI; pair[a * N + b] *= rP; });
    for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) if (a < b) pair[a * N + b] *= pair[b * N + a];
    const white = Object.entries(o.know || {}).filter(x => !x[1]).map(x => ix[x[0]]), F = free.map(i => ix[i]), w = new Uint8Array(N), acc = new Float64Array(N), pick = must.map(i => ix[i]); let tot = 0, aw = 0;
    pick.forEach(i => { w[i] = 1; aw += live[i]; });
    /** 名乗り：本物の組み合わせをぜんぶためす（n 本物の人数） */
    const side = k => {
        const L = k.who, T = (i, left, mad, p) => {
            if (!p || mad > o.nMad) return 0;
            if (i === L.length) return left > 0 ? p * Math.pow(k.silent, left) : p;
            const x = L[i]; let sum = 0;
            if (!w[x.i] && left > 0) { let q = x.cred; for (const c of x.cs) if (c.w !== w[c.t]) q *= !c.w && w[c.t] && o.nAlpha && k.seer ? o.nAlpha / o.nW : 0; sum += T(i + 1, left - 1, mad, p * q); }
            if (x.i === me) return sum;
            if (w[x.i]) { let q = k.fakeW; for (const c of x.cs) { const b = w[c.t] ? W.wolfBlackOnMate : wB; q *= c.w ? b : 1 - b; } return sum + T(i + 1, left, mad, p * q); }
            return sum + T(i + 1, left, mad + 1, p * x.mad);
        };
        return T(0, k.n, 0, 1);
    };
    const leaf = P => {
        if (aw < 1 || aw >= aliveN - aw) return;                       // まだ試合が続いている
        let L = P; for (const i of white) if (w[i]) L *= o.nAlpha / o.nW;
        for (const x of kinds) { L *= side(x); if (!L) return; }
        tot += L; for (const i of pick) acc[i] += L;
    };
    const join = (i, P) => { let q = P * solo[i]; for (const j of pick) q *= i < j ? pair[i * N + j] : pair[j * N + i]; return q; };
    let P0 = 1; { const m = pick.slice(); pick.length = 0; m.forEach(i => { P0 = join(i, P0); pick.push(i); }); }
    (function go(s, left, P) { if (!left) return leaf(P); for (let j = s; j <= F.length - left; j++) { const i = F[j], q = join(i, P); w[i] = 1; aw += live[i]; pick.push(i); go(j + 1, left - 1, q); pick.pop(); w[i] = 0; aw -= live[i]; } })(0, k, P0);
    if (!tot) return null;
    const out = {}; o.ids.forEach((id, i) => { out[id] = acc[i] / tot; }); return out;
}

const WOLF = ['wolf', 'alpha', 'pup', 'tatari'];
const MAX = 20;   // これより人数が多い部屋は「つよい」の考え方（処刑の回数が多く、推理だけで村人が必ず勝ってしまうため）
/** 部屋から、みんなに見えていることだけを集める。cpu を渡すと、その人の立場（自分は人狼ではない・自分の結果）で考える */
function view(room, cpu, mind) {
    if ((room.infoMode || 'full') !== 'full' || room.players.length > MAX) return null;
    const p = room.rolePool || {}, n = l => l.reduce((a, r) => a + (+p[r] || 0), 0), open = room.voteMode !== 'count';
    return { ids: room.players.map(x => x.id), alive: new Set(room.players.filter(x => x.alive).map(x => x.id)), nW: n(WOLF), nMad: n(['madman', 'fanatic', 'heretic']), nAlpha: n(['alpha']), nSeer: n(['seer']), nMed: n(['medium']),
        claims: (room._claims || []).map(c => ({ kind: c.kind, by: c.by, target: c.target, isWolf: c.isWolf })).concat((room._co || []).filter(c => !(room._claims || []).some(x => x.by === c.by && x.kind === c.kind))),   // _co … 名乗っただけの人間（閻魔の部屋だけ。結果はまだ言っていない）
        votes: open ? room._voteLog || [] : [], bitten: room._bitten || new Set(),
        me: cpu ? cpu.id : null, know: cpu && mind ? mind.know : {} };
}
/** 名乗った人への「なんとなくの信用」：試合ごとに変わる（村人の鬼はみんな同じ）。どちらも本物に見える時に、いつも同じ側にだまされないように。人狼側は知らない */
function cred(room) {
    const m = room._oniCred = room._oniCred || {};
    return id => m[id] || (m[id] = Math.exp((room._oniMood ? room._oniMood.sig : .6) * Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random())));
}
/** 同じ日・同じ情報なら、計算し直さない */
const C = new WeakMap();
function of(room, cpu, mind) {
    const key = [room._gen || 0, room.engine.round, (room._claims || []).map(c => c.isWolf ? 1 : 0).join(''), (room._co || []).length, (room._voteLog || []).length, room.players.filter(p => p.alive).length, JSON.stringify((mind || {}).know || 0)].join('|');
    let m = C.get(room); if (!m) C.set(room, m = {}); const id = cpu ? cpu.id : '*';
    if (m[id] && m[id].key === key) return m[id].v;
    const o = view(room, cpu, mind); if (o && cpu && mind) o.cred = cred(room);
    const v = o && o.nW ? suspect(o) : null; m[id] = { key, v }; return v;
}
/** もし、この発表を言ったら／この人を襲ったら、村からどう見えるか。aim(q) が小さいほど、人狼陣営に得 */
function after(room, add, aim) {
    const o = view(room, null, null); if (!o || !o.nW) return null; o.max = 1500;
    if (add.claims) o.claims = o.claims.concat(add.claims);
    if (add.vote) o.votes = o.votes.concat(add.vote);
    if (add.bite) { o.bitten = new Set([...o.bitten, add.bite]); o.alive.delete(add.bite); }
    const q = suspect(o); return q ? aim(q) : null;
}
module.exports = { suspect, of, view, after, W };
