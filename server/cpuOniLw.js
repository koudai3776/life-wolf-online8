/* ════════════════════════════════════════════════════════════════
   👹 CPUの強さ「鬼」の推理（LIFE WOLF）。人狼ONLINEの cpuOni.js と同じ考え方
   ・みんなに見えていること（名乗り・結果・記名投票・襲撃で脱落した人・役職の構成）と、自分の結果だけを使う。ほかの人の本当の役職は見ない
   ・LIFE WOLF には狂人がいないので、うその結果を言う人は、かならず人狼陣営
   ・「人狼ではない」は、詐欺師・スパイ・偽造パスポートのうそかもしれない。2回続けて出たら、だいぶ信じる
   ・使う側（server.js）は make(道具) で受け取る
════════════════════════════════════════════════════════════════ */
'use strict';
const Table = require('./oniTableLw');
const Enma = require('./cpuEnma');   // 閻魔：鬼の推理を土台に、先読みを足す
const W = { seer: .35, priest: .12, bino: .12, silent: .15, black: 1.3, mate: .04, vWW: .45, vWN: 1.12, vNW: 1.25, vNN: .93 };   // それぞれの出来事の起こりやすさ
const MAX = 20;   // これより人数が多い部屋は「つよい」の考え方
const nCr = (n, k) => { let r = 1; for (let i = 0; i < k; i++) r = r * (n - i) / (i + 1); return r; };

/** o … { ids, alive:Set, elim, nW, nSeer, nPriest, hide:[1回目, 2回目から]（人狼なのに「ちがう」と出る割合）, gap（占いの間かくの最小）, round, claims:[{kind,by,target,isWolf,round}], votes, bitten:Set, me, must:[id], cred(id) }
 *  → { id: 人狼陣営の確率 }（計算できない時は null） */
function suspect(o) {
    const no = new Set(o.bitten); if (o.me) no.add(o.me);
    const must = [...new Set(o.must || [])].filter(id => !no.has(id)), free = o.ids.filter(id => !no.has(id) && !must.includes(id)), k = o.nW - must.length;
    if (k < 0 || free.length < k || nCr(free.length, k) > (o.max || 6000)) return null;
    const by = {}; o.claims.forEach(c => { const q = c.kind + c.by; (by[q] = by[q] || { kind: c.kind, by: c.by, list: [] }).list.push(c); });
    const G = Object.values(by), real = { seer: o.nSeer, priest: o.nPriest, bino: 99 };
    G.forEach(g => { g.bad = g.kind === 'seer' && g.list.some((c, i) => i && c.round - g.list[i - 1].round < o.gap) || g.list.some((c, i) => g.kind === 'priest' && g.list.some(d => d !== c && d.target === c.target && d.isWolf !== c.isWolf)); });   // 占いのCTより早く次の結果を言う人は、本物ではない
    const base = o.nW / Math.max(1, o.ids.length - 1), wB = Math.min(.85, base * W.black), silent = o.round >= 2 ? W.silent : .5;
    // 人を番号にして計算する（組み合わせが多いので、速いように）
    const N = o.ids.length, ix = {}; o.ids.forEach((id, i) => { ix[id] = i; });
    const live = o.ids.map(i => o.alive.has(i) ? 1 : 0), aliveN = o.alive.size, T = G.map(g => ({ i: ix[g.by], kind: g.kind, w: W[g.kind], bad: g.bad, pri: g.kind === 'priest', cred: o.cred ? o.cred(g.by) : 1, list: g.list.map(c => ({ t: ix[c.target], b: c.isWolf ? 1 : 0 })) }));
    const rO = W.vWN / W.vNN, rI = W.vNW / W.vNN, rP = W.vWW * W.vNN / (W.vWN * W.vNW), solo = new Float64Array(N).fill(1), pair = new Float64Array(N * N).fill(1);
    o.votes.forEach(v => { const a = ix[v.by], b = ix[v.to]; if (a === undefined || b === undefined) return; solo[a] *= rO; solo[b] *= rI; pair[a * N + b] *= rP; });
    for (let a = 0; a < N; a++) for (let b = a + 1; b < N; b++) pair[a * N + b] *= pair[b * N + a];
    const F = free.map(i => ix[i]), w = new Uint8Array(N), acc = new Float64Array(N), white = new Uint8Array(N), pick = []; let tot = 0, aw = 0;
    const leaf = P => {
        if (o.elim && (aw < 1 || aw >= aliveN - aw)) return;   // まだ試合が続いている
        let L = P, nS = 0, nP = 0; white.fill(0);
        for (const g of T) {
            if (w[g.i]) { L *= g.w; for (const c of g.list) { const q = w[c.t] ? W.mate : wB; L *= c.b ? q : 1 - q; } continue; }
            if (g.bad || g.kind === 'seer' && ++nS > real.seer || g.pri && ++nP > real.priest) return;
            L *= g.cred;
            for (const c of g.list) {
                const t = w[c.t];
                if (c.b !== t) { if (c.b || g.pri) return; white[c.t]++; L *= white[c.t] === 1 ? o.hide[0] : o.hide[1]; }
                else if (t && !g.pri) L *= white[c.t] ? 1 - o.hide[1] : 1 - o.hide[0];
            }
        }
        if (nS < o.nSeer) L *= Math.pow(silent, o.nSeer - nS);
        tot += L; for (const i of pick) acc[i] += L;
    };
    const join = (i, P) => { let q = P * solo[i]; for (const j of pick) q *= i < j ? pair[i * N + j] : pair[j * N + i]; return q; };
    let P0 = 1; must.forEach(id => { const i = ix[id]; P0 = join(i, P0); pick.push(i); w[i] = 1; aw += live[i]; });
    (function go(s, left, P) { if (!left) return leaf(P); for (let j = s; j <= F.length - left; j++) { const i = F[j], q = join(i, P); w[i] = 1; aw += live[i]; pick.push(i); go(j + 1, left - 1, q); pick.pop(); w[i] = 0; aw -= live[i]; } })(0, k, P0);
    if (!tot) return null;
    const out = {}; o.ids.forEach((id, i) => { out[id] = acc[i] / tot; }); return out;
}

/** h … server.js の道具 { team(room,p), abil(room,p), mind(cpu), say(room,rid,cpu,text,claim), follow(room), sway(room,cpu,p,doubt), foxWatch(room,cpu,p) } */
function make(h) {
    const en = p => !!p && p.cpuLevel === 'enma', is = p => !!p && (p.cpuLevel === 'oni' || p.cpuLevel === 'enma'), act = room => room.players.filter(p => room.isActive(p)), find = (room, id) => room.players.find(p => p.id === id);
    const elim = room => room.elimination === 'elim';
    /** この試合の鬼の本気度（役職が決まった時に1回だけ）。人間が1人の部屋だけ、その人の敵の側を強くする。だれかを狙うことはしない */
    function mood(room) {
        if (room._oniMood) return room._oniMood;
        const hs = room.players.filter(p => !p.cpu), t0 = hs.length === 1 ? (room.roles[hs[0].role] || {}).team : 'mix', side = ['village', 'wolf', 'fox'].includes(t0) ? t0 : 'mix';
        const t = room.players.some(en) ? Enma.lw(elim(room) ? 'elim' : 'survive', side) : Table.pick(room, side), D = {};
        if (t.du) room.players.forEach(p => { if (p.cpu && (h.team(room, p) === 'wolf') === (t.du === 2)) D[p.id] = 1; });
        return room._oniMood = { side, plan: !!t.p && t.du !== 2, dull: D, money: t.mo === 1, save: t.mo === 2 };
    }
    const on = (room, cpu) => is(cpu) && !mood(room).dull[cpu.id];
    /** 閻魔の村人が本気を出す時（脱落なし）：人間の敵の時だけ。味方の時は鬼と同じ */
    const foe = (room, cpu) => en(cpu) && !elim(room) && mood(room).side !== 'village';
    /** みんなに見えていることだけを集める。cpu を渡すと、その人の立場（自分は人狼ではない・自分の結果）で考える */
    function view(room, cpu) {
        if ((room.infoMode || 'full') !== 'full' || room.players.length > MAX) return null;
        const p = room.rolePool || {}, sum = f => Object.keys(p).reduce((a, r) => a + (f(room.roles[r] || {}, r) ? +p[r] || 0 : 0), 0), nW = sum(d => d.team === 'wolf'); if (!nW) return null;
        const spy = +p.spy || 0, sc = +p.scammer || 0, rest = nW - spy - sc, m = cpu ? h.mind(cpu) : null;
        let claims = (room._claims || []).filter(c => ['seer', 'priest', 'bino'].includes(c.kind) && !(cpu && c.by === cpu.id)).map(c => ({ kind: c.kind, by: c.by, target: c.target, isWolf: c.isWolf, round: c.round }));
        const must = [];
        if (cpu) {
            const own = (kind, l) => (l || []).forEach((r, i) => claims.push({ kind, by: cpu.id, target: r.target, isWolf: r.isWolf, round: i * 100 }));
            own('seer', m.seer); own('priest', m.priest); own('bino', m.bino);
            Object.keys(m.know).forEach(id => { if (m.know[id] === true) must.push(id); });
        }
        return { ids: room.players.map(x => x.id), alive: new Set(act(room).map(x => x.id)), elim: elim(room), nW, nSeer: sum((d, r) => r === 'seer'), nPriest: sum((d, r) => r === 'priest'),
            hide: [(spy + .9 * sc + .7 * rest) / nW, (spy + .5 * sc + .03 * rest) / nW], gap: ((room.roles.seer || {}).cooldown || 0) + 1, round: room.round,
            claims, votes: room.voteMode === 'count' ? [] : room._voteLog || [], bitten: room._bitten || new Set(), me: cpu ? cpu.id : null, must };
    }
    /** 名乗った人への「なんとなくの信用」：試合ごとに変わる（村人の鬼はみんな同じ）。どちらも本物に見える時に、いつも同じ側にだまされないように。人狼側は知らない */
    function cred(room) {
        const m = room._oniCred = room._oniCred || {};
        return id => m[id] || (m[id] = Math.exp(.6 * Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random())));
    }
    const C = new WeakMap();   // 同じ情報なら、計算し直さない
    function of(room, cpu) {
        const m = cpu ? h.mind(cpu) : null, key = [room._gen || 0, room._gameKey, room.round, (room._claims || []).length, (room._voteLog || []).length, act(room).length, m ? [m.seer.length, m.priest.length, (m.bino || []).length, JSON.stringify(m.know)].join('/') : ''].join('|');
        let c = C.get(room); if (!c) C.set(room, c = {}); const id = cpu ? cpu.id : '*';
        if (c[id] && c[id].key === key) return c[id].v;
        const o = view(room, cpu); if (o && cpu) o.cred = cred(room);
        const v = o ? suspect(o) : null; c[id] = { key, v }; return v;
    }
    /** もし、この発表を言ったら／この人を襲ったら、村からどう見えるか。小さいほど、人狼陣営に得 */
    function after(room, add, aim) {
        const o = view(room, null); if (!o) return null; o.max = 1500;
        if (add.claim) o.claims = o.claims.concat(add.claim);
        if (add.bite) { o.bitten = new Set([...o.bitten, add.bite]); o.alive.delete(add.bite); }
        const q = suspect(o); return q ? aim(q) : null;
    }
    const aimOf = room => { const w = act(room).filter(p => h.team(room, p) === 'wolf').map(p => p.id); return q => { let s = 0; w.forEach(i => { s += q[i]; }); return s; }; };

    /** 村人の鬼：つじつまの合う組み合わせから出した「人狼らしさ」で決める */
    function villageScore(room, cpu, p, tally) {
        if (!on(room, cpu)) return null; const q = of(room, cpu); if (!q) return null;
        const E = Enma.L;
        if (foe(room, cpu) && E.vp) {   // 閻魔：「この人に罰則を与えると、陣営の平均がどれだけ動くか」で決める
            const nw = (view(room, cpu) || { nW: 1 }).nW, nv = Math.max(1, room.players.length - nw), lv = (p.convictions || 0) + 1, pen = lv === 4 ? p.asset * .5 : lv > 4 ? p.asset * .3 : E.J * (1 + .2 * lv);
            return (q[p.id] * pen / nw - (1 - q[p.id]) * pen / nv) / E.vp + (tally[p.id] || 0) * 9 * h.follow(room) + Math.random() * 3 + h.foxWatch(room, cpu, p) * 1.5 + h.sway(room, cpu, p, by => (q[by] || 0) > .5) * .6;
        }
        return q[p.id] * 300 * (elim(room) ? 1 : 1 + (en(cpu) ? E.cv : .12) * Math.min(5, p.convictions || 0)) + (tally[p.id] || 0) * 9 * h.follow(room) + Math.random() * 3 + h.foxWatch(room, cpu, p) * 1.5 + h.sway(room, cpu, p, by => (q[by] || 0) > .5) * .6;
    }
    /** 人狼の鬼：村からあやしく見えている人に合わせて投票し、目立たないようにする。仲間があぶない時は、いちばん票の多い村人に重ねる */
    function wolfScore(room, cpu, p, tally) {
        if (!on(room, cpu)) return null; const q = of(room, null); if (!q) return null;
        const claims = room._claims || [], ally = id => { const x = find(room, id); return !!x && h.team(room, x) === 'wolf'; }, top = Math.max(0, ...act(room).filter(x => ally(x.id)).map(x => tally[x.id] || 0));
        let s = q[p.id] * 160 + (tally[p.id] || 0) * (top ? 22 : 12) * h.follow(room) + Math.random() * 3 + h.foxWatch(room, cpu, p) * 1.2 + Math.max(0, h.sway(room, cpu, p));
        if (claims.some(c => c.by === p.id && c.isWolf && ally(c.target))) s += 60;
        if (!elim(room)) s += (p.convictions || 0) * 14;   // 脱落なし：前科の多い村人は、次の罰則が重い
        return s;
    }
    /** 占い・双眼鏡・張り込みの相手：いちばん情報がふえる人。「ちがう」と出た人も、もう一度見る価値があれば見る */
    function infoPick(room, cpu, pool, kind) {
        if (!on(room, cpu) || h.team(room, cpu) === 'wolf') return null; const q = of(room, cpu), o = q && view(room, cpu); if (!o) return null;
        const f = p => { const seen = o.claims.filter(c => c.target === p.id && !c.isWolf && c.kind !== 'priest' && (q[c.by] || 0) < .5).length, b = q[p.id] * (kind === 'police' ? (elim(room) ? .95 : .4) : 1 - (seen ? o.hide[1] : o.hide[0])); return b * (1 - b) + Math.random() * .01; };
        return pool.map(p => [f(p), p]).sort((a, b) => b[0] - a[0])[0][1];
    }
    /** 守る相手（警備員・弁護士）：人狼ではなさそうで、狙われそうな人 */
    function guardPick(room, cpu, pool, vote) {
        if (!on(room, cpu) || h.team(room, cpu) === 'wolf' || !pool.length) return null; const q = of(room, cpu); if (!q) return null;
        const cl = (room._claims || []), tally = {}; Object.values(room.votes || {}).forEach(id => { if (id) tally[id] = (tally[id] || 0) + 1; });
        const gd = foe(room, cpu) && !vote ? Enma.L.gd : 0, av = gd ? act(room).reduce((a, p) => a + p.asset, 0) / act(room).length || 1 : 1;
        const f = p => (1 - q[p.id]) * (gd ? Math.pow(Math.max(.1, p.asset / av), gd) : 1) * (vote ? 1 + (tally[p.id] || 0) : 1 + (cl.some(c => c.by === p.id && c.kind === 'seer') ? 2 : 0) + (cl.some(c => c.by === p.id && c.kind !== 'seer') ? 1 : 0)) + Math.random() * .4;
        return pool.map(p => [f(p), p]).sort((a, b) => b[0] - a[0])[0][1];
    }
    const wolves = room => new Set(room.players.filter(p => h.team(room, p) === 'wolf').map(p => p.id));
    const danger = (room, q, W, skip) => Enma.danger(q, act(room).filter(p => p.id !== skip), p => W.has(p.id) ? 1 : 0, Enma.L);
    /** 閻魔の襲撃：「この人を襲ったら、明日の村からどう見えるか」を先に計算して選ぶ */
    function enmaAttack(room, pool, q, cl, ally, last) {
        const E = Enma.L, W = wolves(room);
        const f = p => {
            const mine = cl.filter(c => c.by === p.id && ['seer', 'priest', 'bino'].includes(c.kind)), v = after(room, { bite: p.id }, x => danger(room, x, W, p.id));
            return Math.random() * E.aR - (v === null ? .5 : v) * E.aL + E.aQ * (1 - q[p.id]) + (mine.length ? E.aS : 0) + (mine.some(c => c.isWolf && ally(c.target)) ? E.aA : 0) + (cl.some(c => c.kind === 'seer' && c.target === p.id && !c.isWolf && !c.fake) ? E.aW : 0) - (last && last.id === p.id && last.round === room.round - 1 ? 200 : 0);
        };
        return pool.map(p => [f(p), p]).sort((a, b) => b[0] - a[0])[0][1];
    }
    /** 襲撃（脱落あり）：信じられている人から消して、疑われている人は残す */
    function attackPick(room, cpu, pool) {
        if (!on(room, cpu) || !elim(room) || !pool.length) return null; const q = of(room, null); if (!q) return null;
        const cl = room._claims || [], ally = id => { const x = find(room, id); return !!x && h.team(room, x) === 'wolf'; }, m = h.mind(cpu), last = room._oniBlocked;
        if (en(cpu) && Enma.L.atk) return enmaAttack(room, pool, q, cl, ally, last);
        const f = p => 90 * (1 - q[p.id]) + (m.realSeer === p.id ? 100 : 0) + (cl.some(c => c.by === p.id && c.isWolf && ally(c.target)) ? 50 : 0) + (cl.some(c => c.by === p.id && c.kind === 'seer') ? 60 : 0) + (cl.some(c => c.by === p.id && c.kind !== 'seer') ? 25 : 0)
            - (last && last.id === p.id && last.round === room.round - 1 ? 60 : 0) + Math.random() * 12;
        return pool.map(p => [f(p), p]).sort((a, b) => b[0] - a[0])[0][1];
    }
    /** 人狼陣営のうそ：「これを言ったら、村からどう見えるか」を先に計算して、いちばん得なことを言う。計画しない試合・計算できない部屋では false（「つよい」のうそ） */
    function fakeTalk(room, rid, cpus, later, nm, EW) {
        const team = cpus.filter(p => is(p) && h.team(room, p) === 'wolf'); if (!team.length) return false;
        if (!mood(room).plan || after(room, {}, () => 1) === null) return false;
        const S = room._oniFake = room._oniFake || {}, day = room.round, gap = room.roles.seer.cooldown + 1, EN = team.some(en), WS = wolves(room), aim = EN ? q => danger(room, q, WS) : aimOf(room), ex = room._oniEx;
        const say = (f, c) => {
            const st = S[f.id] = S[f.id] || { kind: c.kind, said: [], day: 0 }; st.said.push(c.target); st.day = day;
            const col = c.isWolf ? '🐺 人狼でした！' : '🕊️ 人狼ではありませんでした';
            h.say(room, rid, f, c.kind === 'seer' ? `【占い結果】${nm(c.target)} を占ったら……${col}` : c.kind === 'priest' ? `【神父】${EW}を受けた ${nm(c.target)} は……${col}`
                : `【双眼鏡】${nm(c.target)} をのぞいたら……${c.isWolf ? '🐺 人狼陣営だった！' : '🕊️ 人狼陣営ではなかった'}`, { kind: c.kind, target: c.target, isWolf: c.isWolf, fake: true });
            if (c.kind === 'seer' && !room._fakeSeerId) room._fakeSeerId = f.id;
        };
        const options = (f, kind) => {
            const said = S[f.id] ? S[f.id].said : [], out = [], mk = (t, w) => ({ kind, by: f.id, target: t, isWolf: w, round: day });
            if (kind === 'priest') { if (ex && ex.round === day - 1 && ex.id !== f.id) out.push(mk(ex.id, true), mk(ex.id, false)); return out; }
            act(room).filter(p => p.id !== f.id && !said.includes(p.id)).forEach(p => out.push(mk(p.id, true), mk(p.id, false))); return out;
        };
        const best = (f, kind) => { let b = null; const all = []; options(f, kind).forEach(c => { const v = after(room, { claim: [c] }, aim); if (v !== null) { all.push({ v, c }); if (!b || v < b.v) b = { v, c }; } });
            if (b && EN && elim(room) && Enma.L.look >= 0) {   // 閻魔：先の日まで読んで選ぶ（狂人がいないので、人狼が自分で名乗るしかない）
                let t = null; all.sort((x, y) => x.v - y.v).slice(0, Enma.L.N).forEach(x => { const o = view(room, null); Enma.useLw(); o.nMed = o.nPriest; o.medKind = 'priest'; o.claims = o.claims.concat(x.c); const v = Enma.look({ suspect }, o, WS, Enma.L.look); if (v !== null && (!t || v < t.v)) t = { v, c: x.c, d: x.v }; });
                if (t) b = { v: t.d, c: t.c };
            }
            return b; };
        // もう名乗っている人は、本物と同じ間かくでつづける
        team.filter(f => S[f.id]).forEach(f => later(() => { const st = S[f.id]; if (!room.isActive(f) || day - st.day < (st.kind === 'seer' ? gap : 1)) return; const b = best(f, st.kind), v0 = after(room, {}, aim); if (b && (st.kind !== 'bino' || b.v < v0 - .05)) say(f, b.c); }));
        // 新しく名乗るか。言わない時より得な時だけ
        later(() => {
            const n = Object.keys(S).length, v0 = after(room, {}, aim); let b = null; if (n >= Math.min(4, view(room, null).nW) || v0 === null) return;
            team.filter(f => room.isActive(f) && !S[f.id]).slice(0, room.players.length > 13 ? 2 : 9).forEach(f => (elim(room) ? ['seer', 'priest', 'bino'] : ['bino']).forEach(kind => {
                if (kind !== 'bino' && !((room.rolePool || {})[kind] > 0) || kind === 'seer' && day > 2 && !(room._claims || []).some(c => c.target === f.id && c.isWolf) || kind === 'priest' && day > 3 || kind === 'bino' && day < 2) return;
                const x = best(f, kind); if (x && v0 - x.v > (EN && !n ? Enma.L.g1 : n ? n < 2 ? .05 : 0 : 0) && (!b || v0 - x.v > b.g)) b = { g: v0 - x.v, f, c: x.c };
            }));
            if (b) say(b.f, b.c);
        });
        return true;
    }
    /** 買い物。脱落ありの人狼：身を守る物と票／脱落なしの人狼：スリで取れる額が値段より多い時だけ、スリ／脱落なしの村人：むだづかいをしない（人狼らしい人からスリでもうかる時だけ） */
    function pickShop(room, cpu) {
        if (!on(room, cpu)) return null;
        if (h.team(room, cpu) !== 'wolf') {
            if (foe(room, cpu) && Enma.L.sh && cpu.role !== 'richfox') { const q = of(room, cpu); if (!q || (cpu.inventory || []).includes('pickpocket')) return null; return act(room).some(p => p.id !== cpu.id && q[p.id] > .5 && p.asset * .15 > 200000 * Enma.L.sh) ? { urgent: ['pickpocket'], extra: [] } : Enma.L.bx === 1 ? { urgent: [], extra: ['savingsPlan'] } : Enma.L.bx === 2 ? { urgent: [], extra: act(room).some(p => q[p.id] > Enma.L.b0 && q[p.id] < Enma.L.b1) && room.round <= room.maxRounds * Enma.L.b2 ? ['binoculars', 'savingsPlan'] : ['savingsPlan'] } : Enma.L.bx === 3 ? { urgent: [], extra: [] } : null; }
            if (elim(room) || !mood(room).save || cpu.role === 'richfox') return null; const q = of(room, cpu); if (!q) return null;
            return { urgent: !(cpu.inventory || []).includes('pickpocket') && act(room).some(p => p.id !== cpu.id && q[p.id] > .7 && p.asset * .15 > 200000) ? ['pickpocket'] : [], extra: [] };
        }
        const inv = cpu.inventory || [];
        if (elim(room)) return 1 ? { urgent: ['forgedPassport', 'charm', 'voteBoost'].filter(i => !inv.includes(i) && !(i === 'forgedPassport' && (cpu.role === 'spy' || cpu.passportUsed))), extra: [] } : null;
        if (!mood(room).money) return null; const rich = act(room).filter(p => h.team(room, p) !== 'wolf').reduce((a, p) => a + p.asset, 0) / Math.max(1, act(room).filter(p => h.team(room, p) !== 'wolf').length), u = [], lone = act(room).filter(p => h.team(room, p) === 'wolf').length === 1;
        if (lone && cpu.role !== 'spy' && !cpu.passportUsed && !inv.includes('forgedPassport')) u.push('forgedPassport');
        if (!inv.includes('pickpocket') && rich * .15 > 200000 * 1.1) u.push('pickpocket');
        return { urgent: u, extra: [] };
    }
    /** おしゃべり用：今いちばんあやしいと思う人。投票の計算と同じ推理。own … 仲間の人狼でもよいか（人狼は、村からどう見えるかで話す） */
    function read(room, cpu, own) {
        const t = (room.roles[cpu.role] || {}).team, wolf = t === 'wolf'; if (!on(room, cpu) || !wolf && t !== 'village') return null; const q = of(room, wolf ? null : cpu); if (!q) return null;
        const w = p => q[p.id] * (elim(room) ? 1 : 1 + .12 * Math.min(5, p.convictions || 0)), l = act(room).filter(p => p.id !== cpu.id && !(wolf && !own && h.team(room, p) === 'wolf')).sort((a, b) => w(b) - w(a))[0];
        return l ? { id: l.id, q: q[l.id] } : null;
    }
    /** 投票が終わった：だれがだれに入れたか（記名の時だけ使う）。処刑・罰則を受けた人 */
    const voted = (room, votes) => { const L = room._voteLog = room._voteLog || []; Object.entries(votes || {}).forEach(([by, to]) => { if (to && find(room, to)) L.push({ day: room.round, by, to }); }); };
    const punished = (room, id) => { room._oniEx = { id, round: room.round }; };
    const attacked = (room, res) => { if (res && res.victim) { if (res.blocked) room._oniBlocked = { id: res.victim.id, round: room.round }; else (room._bitten = room._bitten || new Set()).add(res.victim.id); } };
    const reset = room => { room._voteLog = []; room._bitten = new Set(); room._oniFake = room._oniMood = room._oniCred = room._oniEx = room._oniBlocked = null; };
    return { is, on, pickShop, read, of, mood, villageScore, wolfScore, infoPick, guardPick, attackPick, fakeTalk, voted, punished, attacked, reset };
}
module.exports = { make, suspect, W };
