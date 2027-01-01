/* ════════════════════════════════════════════════════════════════
   CPUの強さ「閻魔」の考え方（人狼ONLINE・LIFE WOLF 共通）。鬼の推理（cpuOni.js・cpuOniLw.js）が土台で、ここは足した分だけ
   ・P … 人狼ONLINE の重み ／ L … LIFE WOLF の重み（どちらも、たくさん試合をさせて決めた）
   ・danger・look・bites … 人狼のうそと襲撃：「明日の投票で人狼が処刑されそうか」を、何日か先まで読む
   ・parse・hear … 人間の「占い師です」「〇〇は人狼でした」を聞き取って、推理に入れる ／ memory … 人間の投票を覚えている
   ・ほかの人の本当の役職は見ない（人狼どうしが仲間を知っているのは、人間と同じ）
   ・人間が1人の部屋では、その人の敵の側だけが本気。味方のCPUは鬼と同じくらい
   ・この強さがあることは、どこにも知らせない（🔥ボタンで見つけてもらう。public/common/enma.js）
════════════════════════════════════════════════════════════════ */
'use strict';
const P = { sig: .6, sig0: 0, sig1: .45, fl: 1.6, sigW: 0, flW: 0, fxW: .2, gS: 12, gM: 6, gW: 3, dullV: 0, planW: 0,
    K: 14, kS: .15, g1: -.02, g2: .02, max: 2, max0: 1,            // うそ：明日の投票で人狼が処刑される見こみ
    aL: 120, aQ: 40, aS: 60, aA: 80, aM: 80, aW: 20, aR: 8, aF: 60,
    vQ: 160, vT: 12, vH: 22, vD: 0, vB: 60,
    wide: 4, med: 1, cD: -1, cD0: 1, cN: 30, aD: -1, aV: 300 };   // 先読み   // 人狼の投票の重み   // 襲撃の重み
const WOLFSIDE = ['wolf', 'alpha', 'pup', 'tatari', 'madman', 'fanatic'];
/** 構成ごとの作戦（測って決めた）。人間が村人側の時だけ
 *  ・ジョーカー・てるてる坊主がいる … 村人のCPUは「つよい」の考え方（推理だけだと、いつも同じ読みになる）
 *  ・人狼1人＋狂人 … うそを名乗るのは1人だけにして、先まで読む　・狂人がいない … 名乗った人への信用を、ばらつかせない */
let C = null;
function tune(room, side) {
    const p = room.rolePool || {}, n = l => l.reduce((a, r) => a + (+p[r] || 0), 0), E = Object.assign({}, P); if (side !== 'village' || P.raw) return E;
    if (n(['joker', 'angel'])) Object.assign(E, { dullV: 1, K: 4, aL: 0, aS: 0, aQ: 100, aW: 60 });
    else if (!n(['madman', 'fanatic'])) E.sig = room.players.length <= 6 ? P.sig0 : n(['medium']) ? .2 : P.sig1;
    else if (n(['wolf', 'alpha', 'pup', 'tatari']) === 1) Object.assign(E, { max: 1, cD: 1 });
    return E;
}
const use = room => (C = (room._oniMood && room._oniMood.E) || P);
function mood(room, side) {
    const P = C = tune(room, side);
    const D = {}; if (side === 'village' && P.dullV) room.players.forEach(p => { if (p.cpu && !WOLFSIDE.includes(p.role)) D[p.id] = 1; });
    return { side, plan: side === 'wolf' ? Math.random() < P.planW : true, max: ['madman', 'fanatic'].some(r => (room.rolePool || {})[r] > 0) ? P.max : P.max0, dull: D, sig: side === 'wolf' ? P.sigW : P.sig, fl: side === 'wolf' ? (Math.random() < P.fxW ? 1.1 : P.flW) : P.fl, E: P };
}
/** 明日の投票で、守りたい人が処刑されそうな度合い（0〜1）。w(p) … 守りたい度合い */
function danger(q, live, w, E = C || P) {
    let a = 0, b = 0, c = 0; live.forEach(p => { const e = Math.exp(E.K * q[p.id]); b += e; a += e * w(p); c += q[p.id] * w(p); });
    return a / b + E.kS * c;
}
/** 残りの試合が運まかせだった時に、村人が勝つ割合（n人・人狼w人。day … これから投票／night … これから襲撃） */
const M = {};
const day = (n, w) => w <= 0 ? 1 : w >= n - w ? 0 : M[n * 50 + w] !== undefined ? M[n * 50 + w] : (M[n * 50 + w] = (w / n) * night(n - 1, w - 1) + (1 - w / n) * night(n - 1, w));
const night = (n, w) => w <= 0 ? 1 : w >= n - w ? 0 : day(n - 1, w);

/** 何手か先まで読んで、村人が勝つ見こみを出す（人狼はこれを小さくしたい）。
 *  o … cpuOni.js の view（みんなに見えていること）／W … 本当の人狼の id（人狼どうしは知っている）／deep … あと何日先まで読むか */
function look(Oni, o, W, deep) {
    const q = Oni.suspect(o); if (!q) return null;
    const live = o.ids.filter(i => o.alive.has(i)), w = live.filter(i => W.has(i)).length, n = live.length;
    let e = live.map(i => [Math.exp((C || P).K * q[i]), i]).sort((a, b) => b[0] - a[0]); const all = e.reduce((a, x) => a + x[0], 0); e = e.slice(0, (C || P).wide); const top = e.reduce((a, x) => a + x[0], 0);
    let v = 0, rest = 1 - top / all;
    for (const [s, x] of e) {
        const w2 = w - (W.has(x) ? 1 : 0); let r;
        if (w2 <= 0) r = 1; else if (w2 >= n - 1 - w2) r = 0; else if (!deep) r = night(n - 1, w2);
        else { const o2 = Object.assign({}, o, { alive: new Set(live.filter(i => i !== x)) }); if (!tell(o2, o.medKind || 'medium', x, W) && (C || P).med && o.nMed > 0 && !o.claims.some(c => c.kind === 'medium')) o2.know = Object.assign({}, o.know, { [x]: W.has(x) }); /* まだ名乗っていない霊媒師が、明日言うはず */ r = bites(Oni, o2, W, q, deep - 1).v; }
        v += s / all * r;
    }
    return v + rest * day(n, w);
}
/** 本物の占い師・霊媒師（名乗っていて、うそを言っていない人）が、次の朝に言いそうなことを足す */
function tell(o, kind, x, W) {
    const by = [...new Set(o.claims.filter(c => c.kind === kind).map(c => c.by))].find(b => o.alive.has(b) && !W.has(b) && o.claims.every(c => c.by !== b || !c.target || c.isWolf === W.has(c.target)));
    if (by && x) o.claims = o.claims.concat({ kind, by, target: x, isWolf: W.has(x), round: (o.round || 0) + 9 });
    return by;
}
/** 今夜だれを襲うと、いちばん得か → { v, id } */
function bites(Oni, o, W, q, deep, pool) {
    const live = o.ids.filter(i => o.alive.has(i)), cand = (pool || live).filter(i => !W.has(i) && o.alive.has(i)), co = new Set(o.claims.map(c => c.by));
    const list = pool ? cand : [...cand.filter(i => co.has(i)).slice(0, 2), ...cand.filter(i => !co.has(i)).sort((a, b) => q[a] - q[b]).slice(0, 2)];
    const w = live.length - cand.length, wn = live.filter(i => W.has(i)).length, out = [];
    for (const b of list) {
        if (wn >= live.length - 1 - wn) { out.push({ v: 0, id: b }); continue; }
        const o2 = Object.assign({}, o, { alive: new Set(live.filter(i => i !== b)), bitten: new Set([...o.bitten, b]) });
        const known = new Set(o.claims.filter(c => c.kind === 'seer').map(c => c.target)), t = live.filter(i => i !== b && !known.has(i)).sort((a, c) => q[c] * (1 - q[c]) - q[a] * (1 - q[a]));
        tell(o2, 'seer', t.find(i => !co.has(i)) || t[0], W);
        const v = look(Oni, o2, W, deep); if (v !== null) out.push({ v, id: b });
    }
    const best = out.sort((a, b) => a.v - b.v)[0] || { v: .5, id: null }; best.list = out; return best;
}
/** LIFE WOLF の閻魔：人間の立場ごとの作戦 → { p うそを計画する, du（1 人間の味方の村人／人狼いがいが「つよい」の考え方）, mo 人狼のお金（1）・村人の節約（2） } */
const L = { elim: { village: '110', wolf: '000', fox: '110', mix: '100' }, survive: { village: '101', wolf: '100', fox: '101', mix: '101' }, K: 6, kS: .15, g1: 0, look: -1, N: 30, wide: 4, med: 1, aL: 0, aQ: 40, aS: 0, aA: 80, aW: 20, aR: 8, atk: 1,
    J: 600000, vp: 3000, cv: .12, gd: 0, sh: 1, bx: 2, b0: .1, b1: .95, b2: .6 };   // 脱落なしの村人：罰則のききめで投票する／前科の重み／お金持ちを守る／スリ
const lw = (mode, side) => { C = L; const c = L[mode][side] || L[mode].mix; return { p: +c[0], du: +c[1], mo: +c[2] }; };
/** うそを何日先まで読むか（狂人がいない構成では、人狼が自分で名乗るしかないので、よく読む） */
const deep = room => ['madman', 'fanatic'].some(r => (room.rolePool || {})[r] > 0) ? use(room).cD : use(room).cD0;
/* ───────── 👂 人間の言葉を聞き取る（人狼ONLINE） ─────────
   「わたしは占い師です」「CPU1を占ったら人狼でした」「霊媒の結果、CPU2は人狼ではなかった」を、CPUの発表と同じ形（room._claims）にして覚える。
   閻魔が1人でもいる部屋だけ。言ったことが本当かどうかは、ここでは分からない（推理で決める） */
const norm = t => String(t).normalize('NFKC').toLowerCase().replace(/[\s、,・「」『』]/g, '');
const SELF = '(?:わたし|私|僕|ぼく|俺|おれ|自分|うち|あたし)';
function parse(room, me, message, lw) {
    const MED = lw ? '神父' : '霊媒師', ROLE = lw ? '占い師|神父' : '占い師|霊媒師|霊能者', kindOf = r => r === '占い師' ? 'seer' : lw ? 'priest' : 'medium';
    let t = norm(message); if (/(ですか|なの|かな|のか|でしょうか)?\?$/.test(t)) return null;   // 質問は、名乗りではない
    const fin = (kind, co) => {
        const white = /人狼(?:陣営)?(じゃ|では)(ない|なかった|なく|ありません)|(白|シロ|しろ)(でした|だった|です|だ|だよ|!|。|$)|村人(でした|だった|です)/.test(t), black = !white && /人狼(?:陣営)?(でした|だった|だ|です|と出|って出|!|。|$)|(黒|クロ|くろ)(でした|だった|です|だ|だよ|!|。|$)/.test(t), target = list.length === 1 && (white || black) ? list[0] : null;
        return co || target ? { kind, target, isWolf: black } : null;
    };
    const names = []; room.players.map(p => [p, norm(p.name)]).filter(x => x[1]).sort((a, b) => b[1].length - a[1].length).forEach(([p, n]) => {
        for (let i = t.indexOf(n); i >= 0; i = t.indexOf(n, i + 1)) { if (/\d$/.test(n) && /\d/.test(t[i + n.length] || '')) continue; names.push([i, p]); t = t.slice(0, i) + '\u0000'.repeat(n.length) + t.slice(i + n.length); break; }
    });
    const list = names.sort((a, b) => a[0] - b[0]).map(x => x[1]).filter(p => p.id !== me.id), form = lw ? /^【(占い結果|神父|双眼鏡)】/.test(t) : /^【(占い師|霊媒師)】/.test(t);
    if (!form && new RegExp('\u0000(は|が|も)(本物の|偽物の|うその)?(' + ROLE + ')').test(t)) return null;            // ほかの人の話
    if (/(占い師|霊媒師|神父)(じゃ|では)(ない|ありません)|占って(ほしい|もら|くだ|みて|よ|$)|占いたい|占うのは/.test(t)) return null;
    const co = new RegExp('^(?:' + SELF + '(?:は|が|こそ)?|実は|じつは)?(?:本物の|本当の|真の)?(' + ROLE + ')(?:です|だ|だよ|なんだ|なんです|なの|カミングアウト|$|!|。)').exec(t) || new RegExp(SELF + '(?:は|が|こそ)(?:本物の|本当の|真の)?(' + ROLE + ')').exec(t);
    if (/^(占い|霊媒|神父)(師)?co/.test(t)) return fin(/^占/.test(t) ? 'seer' : lw ? 'priest' : 'medium', true);
    const did = /\u0000を?占(った|いました|ったら|ってみた|ったところ)|占い(の)?結果|占ったら/.test(t), med = lw ? /神父(の)?結果|懺悔/.test(t) : /霊媒(の)?結果/.test(t), bino = lw && /双眼鏡(で|を|の)/.test(t);
    const kind = form ? (/^【占/.test(t) ? 'seer' : /^【双/.test(t) ? 'bino' : lw ? 'priest' : 'medium') : co ? kindOf(co[1]) : bino ? 'bino' : med ? (lw ? 'priest' : 'medium') : did ? 'seer' : null; if (!kind) return null;
    return fin(kind, !!(co || form));
}
/** → { claim 新しく覚えたか, lie 前の言葉と合わないか } */
function hear(room, me, message, round, lw) {
    const c = parse(room, me, message, lw); if (!c) return null;
    const all = room._claims = room._claims || [], co = room._co = room._co || [], mine = all.filter(x => x.by === me.id), out = { kind: c.kind, claim: false, lie: false };
    if (mine.concat(co.filter(x => x.by === me.id)).some(x => x.kind !== c.kind && x.kind !== 'bino' && c.kind !== 'bino')) out.lie = true;   // 役職を2つ名乗った
    if (!co.some(x => x.by === me.id && x.kind === c.kind)) { co.push({ by: me.id, kind: c.kind }); out.claim = true; }
    if (!c.target) return out;
    const dead = !c.target.alive && !(room._bitten || new Set()).has(c.target.id); if (c.kind === 'medium' && !dead || c.kind === 'priest' && !(c.target.convictions > 0 || c.target.alive === false && !(room._bitten || new Set()).has(c.target.id))) return out;   // 霊媒・神父は、処刑や罰則を受けた人だけ
    const old = mine.find(x => x.kind === c.kind && x.target === c.target.id);
    if (old) { if (old.isWolf !== c.isWolf) { old.isWolf = c.isWolf; out.lie = true; } return out; }
    if (mine.filter(x => x.kind === c.kind).length >= round) { out.lie = true; return out; }                                    // 占える回数より多い
    const same = lw && mine.filter(x => x.kind === c.kind && x.round >= round).pop();   // 前に見た分をまとめて言った時に、「早すぎる」と思わないように
    all.push({ by: me.id, round: same ? same.round + 9 : round, kind: c.kind, target: c.target.id, isWolf: c.isWolf, human: true }); out.claim = true; return out;
}
/** 🗳️ 人間が、前の日にだれに入れたか（記名投票の時だけ）→ { kind, m, n } */
function memory(room, day) {
    if (room.voteMode === 'count') return null;
    const log = room._voteLog || [], nm = id => (room.players.find(p => p.id === id) || {}).name, L = log.filter(v => v.day === day - 1), hs = room.players.filter(p => !p.cpu && p.alive !== false && L.some(v => v.by === p.id)); if (!hs.length) return null;
    const me = hs[require('crypto').randomInt(hs.length)], v = L.find(x => x.by === me.id), v0 = log.find(x => x.day === day - 2 && x.by === me.id), n = nm(v.to); if (!n || v.to === me.id) return null;
    return { kind: v0 && v0.to === v.to ? 'memSame' : L.length >= 4 && L.filter(x => x.to === v.to).length === 1 ? 'memAlone' : 'memVote', m: me.name, n };
}
const useLw = () => { C = L; };
module.exports = { use, useLw, L, lw, parse, hear, memory, P, mood, deep, danger, look, bites };
