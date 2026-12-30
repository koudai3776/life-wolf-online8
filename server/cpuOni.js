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
function combos(a, k, f) { const s = []; (function go(i) { if (s.length === k) return f(s); for (let j = i; j <= a.length - (k - s.length); j++) { s.push(a[j]); go(j + 1); s.pop(); } })(0); }
const nCr = (n, k) => { let r = 1; for (let i = 0; i < k; i++) r = r * (n - i) / (i + 1); return r; };

/** o … { ids 全員, alive:Set, nW 人狼の数, nMad 狂人・狂信者の数, nAlpha, nSeer, nMed, claims, votes:[{day,by,to}], bitten:Set（襲われて死んだ人）, me（自分・人狼ではない時）, know:{id:true/false}, sure（know が絶対か） }
 *  → { id: 人狼の確率 }（計算できない時は null） */
function suspect(o) {
    const no = new Set(o.bitten); if (o.me) no.add(o.me);
    const must = [];
    Object.entries(o.know || {}).forEach(([id, w]) => { if (w) must.push(id); else if (!o.nAlpha) no.add(id); });
    const free = o.ids.filter(id => !no.has(id) && !must.includes(id)), k = o.nW - must.length;
    if (k < 0 || free.length < k || nCr(free.length, k) > (o.max || 6000)) return null;   // 大人数で組み合わせが多すぎる時は、「つよい」の考え方にまかせる
    const by = kind => { const m = {}; o.claims.filter(c => c.kind === kind).forEach(c => { (m[c.by] = m[c.by] || []).push(c); }); return m; };
    const S = by('seer'), M = by('medium'), sc = Object.keys(S), mc = Object.keys(M), acc = Object.fromEntries(o.ids.map(i => [i, 0])); let tot = 0;
    const aliveN = o.ids.filter(i => o.alive.has(i)).length, base = o.nW / Math.max(1, o.ids.length - 1);   // うその占いも、本物と同じくらいの割合で「人狼」と言うはず（色だけでは本物か分からない）
    const madB = base * W.mb, wB = Math.min(.9, base * W.wb);
    // 投票は、先に数えておく（人数が多くても速いように）：out 入れた数／inn 入れられた数／pair だれからだれへ
    const out = {}, inn = {}, pair = {}; o.votes.forEach(v => { out[v.by] = (out[v.by] || 0) + 1; inn[v.to] = (inn[v.to] || 0) + 1; const q = v.by + '>' + v.to; pair[q] = (pair[q] || 0) + 1; });
    const rO = W.vWN / W.vNN, rI = W.vNW / W.vNN, rP = W.vWW * W.vNN / (W.vWN * W.vNW);
    combos(free, k, pick => {
        const w = new Set([...must, ...pick]), aw = [...w].filter(i => o.alive.has(i)).length;
        if (aw < 1 || aw >= aliveN - aw) return;                       // まだ試合が続いている
        let L = 1;
        Object.entries(o.know || {}).forEach(([id, v]) => { if (!v && w.has(id)) L *= o.nAlpha / o.nW; });
        // 名乗り：本物の組み合わせをぜんぶためす
        const side = (list, C, n, fakeW, silent) => {
            let sum = 0; const cand = list.filter(i => !w.has(i) && i !== o.me), forced = o.me && list.includes(o.me) ? [o.me] : [];
            for (let bits = 0; bits < 1 << cand.length; bits++) {
                const T = new Set([...forced, ...cand.filter((_, i) => bits >> i & 1)]); if (T.size > n) continue;
                let p = 1, mad = 0;
                for (const id of list) {
                    if (T.has(id)) { if (o.cred) p *= o.cred(id); for (const c of C[id]) { const t = w.has(c.target); if (c.isWolf !== t) p *= !c.isWolf && t && o.nAlpha && c.kind === 'seer' ? o.nAlpha / o.nW : 0; } }
                    else if (w.has(id)) { p *= fakeW; for (const c of C[id]) { const q = w.has(c.target) ? W.wolfBlackOnMate : wB; p *= c.isWolf ? q : 1 - q; } }
                    else { mad++; p *= W.fakeMad; for (const c of C[id]) p *= c.isWolf ? madB : 1 - madB; }
                    if (!p) break;
                }
                if (mad > o.nMad) continue;
                if (T.size < n) p *= Math.pow(silent, n - T.size);
                sum += p;
            }
            return sum;
        };
        if (sc.length) L *= side(sc, S, o.nSeer, W.fakeWolf, W.silentSeer); if (!L) return;
        if (mc.length) L *= side(mc, M, o.nMed, W.fakeMed, W.silentMed); if (!L) return;
        for (const a of w) { L *= Math.pow(rO, out[a] || 0) * Math.pow(rI, inn[a] || 0); for (const b of w) { const c = pair[a + '>' + b]; if (c) L *= Math.pow(rP, c); } }
        tot += L; w.forEach(i => { acc[i] += L; });
    });
    if (!tot) return null;
    o.ids.forEach(i => { acc[i] /= tot; }); return acc;
}

const WOLF = ['wolf', 'alpha', 'pup', 'tatari'];
const MAX = 20;   // これより人数が多い部屋は「つよい」の考え方（処刑の回数が多く、推理だけで村人が必ず勝ってしまうため）
/** 部屋から、みんなに見えていることだけを集める。cpu を渡すと、その人の立場（自分は人狼ではない・自分の結果）で考える */
function view(room, cpu, mind) {
    if ((room.infoMode || 'full') !== 'full' || room.players.length > MAX) return null;
    const p = room.rolePool || {}, n = l => l.reduce((a, r) => a + (+p[r] || 0), 0), open = room.voteMode !== 'count';
    return { ids: room.players.map(x => x.id), alive: new Set(room.players.filter(x => x.alive).map(x => x.id)), nW: n(WOLF), nMad: n(['madman', 'fanatic', 'heretic']), nAlpha: n(['alpha']), nSeer: n(['seer']), nMed: n(['medium']),
        claims: (room._claims || []).map(c => ({ kind: c.kind, by: c.by, target: c.target, isWolf: c.isWolf })), votes: open ? room._voteLog || [] : [], bitten: room._bitten || new Set(),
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
    const key = [room._gen || 0, room.engine.round, (room._claims || []).length, (room._voteLog || []).length, room.players.filter(p => p.alive).length, JSON.stringify((mind || {}).know || 0)].join('|');
    let m = C.get(room); if (!m) C.set(room, m = {}); const id = cpu ? cpu.id : '*';
    if (m[id] && m[id].key === key) return m[id].v;
    const o = view(room, cpu, mind); if (o && cpu && mind) o.cred = cred(room);
    const v = o && o.nW ? suspect(o) : null; m[id] = { key, v }; return v;
}
/** もし、この発表を言ったら／この人を襲ったら、村からどう見えるか。aim(q) が小さいほど、人狼陣営に得 */
function after(room, add, aim) {
    const o = view(room, null, null); if (!o || !o.nW) return null; o.max = 1500;
    if (add.claims) o.claims = o.claims.concat(add.claims);
    if (add.bite) { o.bitten = new Set([...o.bitten, add.bite]); o.alive.delete(add.bite); }
    const q = suspect(o); return q ? aim(q) : null;
}
module.exports = { suspect, of, view, after, W };
