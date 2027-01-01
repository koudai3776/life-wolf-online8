/* ════════════════════════════════════════════════════════════════
   💬 CPUのおしゃべり（LIFE WOLF）
   ・話すタイミング・返事のしかた・話し方4種類は、人狼ONLINEと同じもの（cpuTalk.js）を使う。
     ここには LIFE WOLF だけのこと（部屋の読みかえ・あやしい理由・お金の話・神父／双眼鏡／探偵・仲間の狙い）だけを書く
   ・勝率を変えない決まり・役職をばらさない決まりも cpuTalk.js と同じ（人間の「あやしい」「信じる」だけが、cpuSway.js を通して投票を少し動かす）
   ・⚠️ お金の決まり：ほかの人の資産・持ち物は、画面では見えない情報。CPUの話にも絶対に使わない
       （使ってよいのは、全員に知らされたことだけ … 発表・だれが暗殺されたか・前科・収監・役職の構成）
   room.cpuTalk … 'off' | 'normal' | 'many'
════════════════════════════════════════════════════════════════ */
'use strict';
const Core = require('./cpuTalk');
const { rnd, pick, hash, norm, mentioned, line, memo, mode, speak, free, tell, reading } = Core._t;

/* ───────── LIFE WOLF だけの言葉（同じ名前のものは、人狼ONLINEの言葉のかわりに使う） ───────── */
const WORDS = {
    robbed: [['{n}さんがお金を取られてしまいましたね', '{n}さんが狙われました。気をつけましょう'], ['うわっ、{n}のお金が取られた！', '{n}がやられた！人狼ゆるせない！'], ['{n}のお金、取られちゃったね…', '{n}、かわいそう…'], ['{n}が狙われたか', '{n}の金が取られた。人狼はだれだ']],
    robbedMe: [['わたしのお金が取られました…。人狼を見つけたいです', 'お金を取られてしまいました。くやしいです'], ['わたしのお金、取られたー！返してー！', 'もう！お金取られた！ぜったい見つける！'], ['わたしのお金、取られちゃった…', 'お金がへっちゃった…だれなの…'], ['金を取られた。許さん', 'やられた。犯人はこの中にいる']],
    peace: [['何も起きませんでしたね', '何もなくて、よかったです'], ['やった、何も起きなかった！', '今回はみんな無事だ！'], ['よかった、何もなかったね…', '無事でほっとした…'], ['何も起きなかったか', '静かだったな']],
    quietJail: [['{n}さんが収監されている間、静かでしたね', '何も起きなかったのは、{n}さんの収監と関係があるかもしれませんね'], ['{n}が収監されてたら何も起きなかった！あやしい？', '静かだったね！{n}がいなかったから？'], ['{n}が収監されてる時、静かだったね…', 'たまたまかな…{n}がちょっと気になる'], ['{n}の収監中に静かだった。ぐうぜんか？', '静かすぎたな。{n}が気になる']],
    money: [['お金をふやすのは、むずかしいですね', '次のマスで、いいことがあるといいですね'], ['次こそ、いいマスに止まるぞ！', 'お金持ちになりたーい！'], ['サイコロ、いい目が出るといいな…', 'お金、大事にしないと…'], ['金より、まず人狼だ', '運も実力のうちだ']],
    item: [['お守りがあると、少し安心ですね', 'ショップの買い物は、なやみますね'], ['ショップって、見てるだけで楽しい！', 'お守り、買ったほうがいいかな？'], ['ショップ、何を買えばいいかな…', 'お守り、ほしいな…'], ['道具は使いどころだ', '買い物も作戦のうちだ']],
    foxWarn: [['成金キツネにも気をつけたいですね', 'お金持ちすぎる人にも注意ですね'], ['成金キツネもいるんだよね！', 'キツネに勝ちを取られないようにしよう！'], ['成金キツネも、こわいな…', 'キツネって、だれなんだろう…'], ['キツネも忘れるな', '人狼だけ見ていると、キツネに負けるぞ']],
    last: [['もうすぐ終わりですね。大事な投票です', '残りのラウンドは、わずかですね'], ['もうすぐ終わりだ！がんばろう！', 'ここが勝負どころだ！'], ['もうすぐ終わっちゃうね…', '最後まで分からないね…'], ['終わりが近い。まちがえるな', 'ここで決めるぞ']],
    conv: [['前科のある{n}さんが、少し気になります', '{n}さんは、前にも票を集めていましたね'], ['{n}って前科あるよね？あやしくない？', '前にも投票された{n}が気になる！'], ['{n}、前科があるから…ちょっと気になる', '{n}かなあ…前にも投票されてたし'], ['前科のある{n}が気になる', '{n}だ。前にも疑われている']],
    priest: [['神父さんの結果で、{n}さんは人狼と出ています', '{b}さんの結果を信じて、{n}さんだと思います'], ['神父の結果で、{n}は人狼って出たよ！', '{n}だよ！神父さんが言ってたもん！'], ['神父さんの結果だと、{n}が人狼だよね…', '{b}の結果を信じるなら、{n}かな…'], ['神父の結果どおり、{n}だ', '{b}の結果を信じる。{n}だ']],
    bino: [['双眼鏡で、{n}さんは人狼陣営と出ましたね', '{b}さんの双眼鏡を信じて、{n}さんです'], ['{b}が双眼鏡で見たよね！{n}だ！', '{n}でしょ！双眼鏡で見られてたし！'], ['双眼鏡の結果だと、{n}だよね…', '{b}が見たなら、{n}かな…'], ['双眼鏡の結果を信じる。{n}だ', '{n}だ。{b}が見ている']],
    rich: [['探偵の{b}さんの話だと、{n}さんのお金は多すぎますね', '{n}さんのお金の出どころが気になります'], ['{n}、お金持ちすぎない？あやしい！', '探偵の話だと、{n}があやしい！'], ['{n}、お金が多いって探偵さんが…', '{n}のお金、どこから来たのかな…'], ['{n}の金は多すぎる。探偵の{b}が調べた', '{n}だ。金の出どころが怪しい']],
    mine: [['わたしの調べで、{n}さんは人狼側と出ました。信じてください', '{n}さんです。わたしが調べました'], ['{n}だよ！調べたから間違いない！', '信じて！{n}があやしいって出たよ！'], ['{n}があやしいって出たの…信じて', '調べたら{n}だったの…本当だよ'], ['{n}だ。結果を見た', '調べた。{n}だ']],
    liar: [['{n}さんの占いは、神父さんの結果と合いませんね', '{n}さんは、うその占い師かもしれません'], ['{n}の占い、神父の結果とちがうよ！', '{n}はうそをついてるかも！'], ['{n}の結果、神父さんとちがうよね…', '{n}、うそついてない…？'], ['{n}の占いは神父の結果と合わない', '{n}は偽物かもしれん']],
    info: [['そうですね。もう少し情報がほしいです', '次の結果を待つのも手ですね'], ['だよねー、ヒント少なすぎ！', 'ほんと、もっとヒントほしい！'], ['そうだよね…むずかしい', 'うん、まだ分からないよね…'], ['同感だ。情報が足りない', '次の結果待ちだな']],
    noMed: [['神父さんは、まだ結果を話していませんね', '神父さん、結果を教えてください'], ['神父さーん！結果どうだった？', '神父さん、だれも名乗らないね！'], ['神父さん、いないのかな…', '神父さんの結果、聞きたいな…'], ['神父は名乗っていない', '神父の結果待ちだ']],
    noExec: [['まだ投票がないので、神父さんの結果もありませんね', '神父さんの結果は、投票のあとですね'], ['まだ投票してないから、神父の結果はないよ！', '神父さんの出番は、次のラウンドから！'], ['まだ投票してないもんね…', '神父さんの結果は、次かな…'], ['投票がまだだ。結果はない', '神父の結果は次だ']],
    humanPriest: [['{m}さん、結果をありがとうございます', '神父さんの結果は助かりますね'], ['おお、神父さんの結果だ！', '{m}、ありがとう！助かる！'], ['そうなんだ…教えてくれてありがとう', '神父さんの結果…大事だね'], ['覚えておく', '神父の結果か。参考にする']],
    moneyDeny: [['ふつうにふやしただけですよ', 'お金の数え方が、おかしいのでは？'], ['えー、ふつうだよ！たまたまだよ！', '悪いことしてないよ！ほんとだよ！'], ['そ、そんなに持ってないよ…', 'マスで当たっただけだよ…'], ['運がよかっただけだ', '金の多さだけで疑うな']],
    reactRich: [['{n}さん、どうやってふやしたんでしょう', 'それは気になりますね'], ['{n}、そんなにお金持ちなの！？', 'えっ、{n}あやしくない？'], ['{n}、そんなに持ってるの…？', 'ちょっと気になるね…'], ['{n}か。出どころを聞きたい', '覚えておく']],
    sorry: [['{m}さん、大変でしたね', '{m}さんの分も、人狼を見つけましょう'], ['{m}、かたきは取るよ！', 'えー、ひどい！人狼ゆるせない！'], ['{m}、だいじょうぶ…？', 'かわいそう…いっしょに見つけよう'], ['災難だったな', '取り返すぞ']],
    really: [['本当ですか？お知らせには出ていませんでしたが', 'いつの話でしょうか'], ['えっ、そうなの？いつ？', 'ほんとに？お知らせになかったよ？'], ['え、いつ取られたの…？', 'そうなの…？気づかなかった'], ['お知らせにはなかったが？', '本当か？']],
    /* ── 🤫 人狼陣営だけのチャット ── */
    wPlan: [['{n}さんを狙うつもりです。どうでしょう？', '今回は{n}さんを考えています'], ['{n}を狙うよ！どうかな？', '今回は{n}にしようと思う！'], ['{n}を狙おうと思うんだけど…どう？', '{n}かなって思ってる…'], ['{n}を狙う。意見はあるか？', '今回は{n}だ']],
    wNight: [['いいと思います。人狼行動の時間に狙いましょう', '{n}さんですね。あとで狙いましょう'], ['いいね！人狼行動の時間に狙おう！', '{n}だね！もうちょっと待とう！'], ['うん…人狼行動の時間になったらね', '{n}だね…あとでね'], ['人狼行動の時間まで待て', '{n}か。あとだな']],
    wPress: [['いいですね。{n}さんは、よさそうです', '{n}さんですね。いいと思います'], ['いいね！{n}、いいと思う！', '{n}だね！さんせい！'], ['{n}だね…いいと思う', 'うん、{n}でいいかも…'], ['{n}か。悪くない', '{n}でいい']],
    wRest: [['今回は様子を見ます。狙うなら言ってください', '今回は動かないつもりです。どうしますか'], ['今回はおやすみするつもり！狙うなら言って！', '今回は様子見！どうする？'], ['今回は静かにしておこうかな…どう？', '今回はやめておくね…狙うなら言って'], ['今回は動かない。狙うなら言え', '様子を見る。どうする？']],
    wCT: [['今回は襲撃できませんね。待ちましょう', 'まだ襲撃できません。次を考えましょう'], ['今回は襲撃おやすみだ！次は、だれにする？', 'まだ襲えない！作戦会議しよう！'], ['今回は襲えないね…次を考えよう', 'おやすみの回だね…'], ['今回は襲えない。次を考えろ', 'クールタイムだ。待て']],
    wRich: [['お金があるなら、狙う価値がありますね', '{n}さんですか。考えておきます'], ['おっ、それはおいしいね！', '{n}、いいかも！'], ['そうなの…？じゃあ、いいかも', '{n}、狙っちゃう…？'], ['金があるなら狙い目だ', '{n}か。悪くない']],
};

/* ───────── 部屋の読みかえ：LIFE WOLF の部屋を、cpuTalk.js が読める形で見せる（中身は写さず、その場で読むだけ） ───────── */
const VIEW = new WeakMap(), SUB = { ability: 'discuss', council: 'discuss', voting: 'vote', wolfAction: 'night' };
function view(r) {
    let v = VIEW.get(r); if (v) return v;
    v = { words: WORDS, medKind: 'priest', claimKinds: ['seer', 'priest', 'bino'],
        get players() { return r.players; }, get live() { return r.players.filter(p => r.isActive(p)); },
        get cpuTalk() { return r.cpuTalk; }, get teamChat() { return r.teamChat; }, get _gen() { return r._gen; }, get _claims() { return r._claims; },
        get subphase() { return SUB[r.phase] || ''; }, engine: { get round() { return r.round; } } };
    VIEW.set(r, v); return v;
}
/** T（server.js から渡される道具）に、LIFE WOLF の考え方を足す */
function wrap(T) {
    const r = T.lw, H = Object.assign({}, T, { room: view(r) }), news = () => r._talkNews && r._talkNews.round === r.round - 1 ? r._talkNews : null;
    H.think = cpu => think(H, cpu);
    /** 会議の最初のひとこと（全員に知らされたことだけ） */
    H.opener = cpu => {
        const d = news(); if (r.round <= 1 || !d) return line(H.room, cpu, 'greet');
        const s = memo(H.room);
        if (d.ids.includes(cpu.id)) { s['me' + r.round + cpu.id] = 1; return line(H.room, cpu, 'robbedMe'); }
        if (d.names.length) return line(H.room, cpu, r.elimination === 'elim' ? 'dead' : 'robbed', { n: pick(d.names) });
        const j = d.jailed.filter(n => n !== cpu.name); return j.length && rnd() < 0.6 ? line(H.room, cpu, 'quietJail', { n: pick(j) }) : line(H.room, cpu, 'peace');
    };
    /** 会議の合間の、人狼さがし以外の話（ときどき） */
    H.side = cpu => {
        const d = news(), s = memo(H.room), me = 'me' + r.round + cpu.id;
        if (d && d.ids.includes(cpu.id) && !s[me] && rnd() < 0.7) { s[me] = 1; return line(H.room, cpu, 'robbedMe'); }
        if (rnd() >= 0.16 || s.side === r.round) return null;   // 1ラウンドに1回まで
        s.side = r.round;
        const k = ['money', 'item']; if (r.players.some(p => p.role === 'richfox') && r.round > 1) k.push('foxWarn'); if (r.elimination === 'survive' && r.maxRounds - r.round <= 1) k.push('last', 'last');
        return line(H.room, cpu, pick(k));
    };
    return H;
}

/** そのCPUが「今、口に出せる」あやしい人と理由（cpuTalk.js の think の LIFE WOLF 版） */
function think(H, cpu) {
    const room = H.room, rd = room.engine.round, claims = H.heard(cpu), seers = [...new Set(claims.filter(c => c.kind === 'seer').map(c => c.by))], iSeer = seers.includes(cpu.id);
    // 「人狼」と言った相手が、神父の結果で「人狼ではない」と出た占い師（反対の組み合わせは、偽造パスポートのせいかもしれないので言わない）
    const liars = seers.filter(id => id !== cpu.id && claims.some(c => c.kind === 'seer' && c.by === id && c.isWolf && claims.some(m => m.kind === 'priest' && m.target === c.target && !m.isWolf))), live = seers.filter(id => !liars.includes(id));
    const favor = (cpu._mind || {}).favor || (rd >= 2 && live.length ? live[hash(cpu.id) % live.length] : null);
    const trust = id => id === cpu.id ? 1 : liars.includes(id) || iSeer ? 0 : live.length <= 1 ? 0.85 : id === favor ? 0.7 : 0;
    const good = c => c.kind === 'seer' ? trust(c.by) >= 0.7 : c.kind === 'priest' || c.kind === 'bino';
    const knows = H.knowsWolves(cpu), mate = p => knows && H.isWolf(p.role), nm = id => (room.players.find(p => p.id === id) || {}).name || '？';
    const others = room.live.filter(p => p.id !== cpu.id), ok = others.filter(p => !mate(p)), easy = H.level(cpu) === 'easy';
    const white = new Set(claims.filter(c => ['seer', 'priest', 'bino'].includes(c.kind) && !c.isWolf && good(c)).map(c => c.target));
    const dice = hash(cpu.id + rd + 'u') % 100, unsure = dice < 20;
    let best = null; const all = [], cand = (p, s, why, b) => { all.push({ p, s, why, b }); if (!best || s > best.s) best = { p, s, why, b }; };
    const WHY = { seer: ['black', 75], priest: ['priest', 85], bino: ['bino', 70] };
    const blackOf = p => claims.filter(c => WHY[c.kind] && c.isWolf && c.target === p.id && c.by !== cpu.id && good(c)).sort((a, b) => WHY[b.kind][1] - WHY[a.kind][1])[0];
    if (!easy) ok.forEach(p => {
        if (claims.some(c => c.by === cpu.id && WHY[c.kind] && c.isWolf && c.target === p.id)) cand(p, 200, 'mine');
        if (claims.some(c => c.kind === 'seer' && c.by === p.id && c.target === cpu.id && c.isWolf)) cand(p, 140, 'accused');
        if (iSeer && seers.includes(p.id)) cand(p, 130, 'rival');
        if (liars.includes(p.id)) cand(p, 80, 'liar');
        const b = blackOf(p); if (b && !unsure) cand(p, WHY[b.kind][1], WHY[b.kind][0], nm(b.by));
        const d = claims.find(c => c.kind === 'detective' && c.rich && c.target === p.id && c.by !== cpu.id); if (d && !unsure && !white.has(p.id)) cand(p, 30, 'rich', nm(d.by));
        if (!iSeer && live.length >= 2 && favor && live.includes(p.id) && p.id !== favor) cand(p, 25, 'other');
    });
    // 仲間の人狼が「人狼」と言われた時も、65％は村人と同じことを言う（いつもかばうと、それだけで人狼だとばれる）
    if (!best && knows && !easy && dice >= 35) others.filter(mate).forEach(p => { const b = blackOf(p); if (b) cand(p, WHY[b.kind][1], WHY[b.kind][0], nm(b.by)); });
    const deep = reading(H, cpu, others, all, dice); if (deep) return Object.assign(deep, { white, nm });   // 👹
    if (!best && live.length === 1 && !iSeer && ok.some(p => p.id === live[0])) {
        const hit = knows && claims.some(c => c.by === live[0] && c.isWolf && others.some(p => p.id === c.target && mate(p)));
        if (hash(cpu.id + rd + 'd') % 100 < (hit ? 40 : 15)) best = { p: others.find(p => p.id === live[0]), s: 20, why: 'doubt' };
    }
    if (!best && !iSeer && live.length >= 2) best = { why: 'split', s: 10 };
    if (!best) {   // 勘：1ラウンドの中では、同じ人を言い続ける
        const s = memo(room), k = cpu.id + '|' + rd, pool = ok.filter(p => !white.has(p.id));
        if (!(k in s.gut)) s.gut[k] = rnd() < 0.5 && pool.length ? pick(pool).id : null;
        const p = pool.find(q => q.id === s.gut[k]); best = p ? { p, s: 5, why: p.convictions && hash(k) % 2 ? 'conv' : 'gut' } : { why: 'vague', s: 0 };
    }
    return Object.assign(best, { white, nm });
}

/* ───────── 入口（server.js から呼ぶ。T … lwTalk() が作る道具） ───────── */
const onCaught = (T, me) => Core.onCaught(wrap(T), me);
const onCouncil = (T, limit) => Core.onDiscuss(wrap(T), [], limit);
const onVote = T => Core.onVote(wrap(T));
function onClaim(T, cl) {
    const H = wrap(T), room = H.room;
    if (cl.kind !== 'detective') return Core.onClaim(H, cl);
    const t = room.live.find(p => p.id === cl.target); if (mode(room) === 'off' || !cl.rich || !t) return;   // 🕵️ 探偵の「お金が多すぎる」
    if (t.cpu) H.later(() => speak(H, t, line(room, t, 'moneyDeny')), 1600 + rnd() * 1400);
    if (rnd() < 0.5) H.later(() => { const c = free(H, [cl.by, t.id]); if (c) speak(H, c, line(room, c, 'reactRich', { n: t.name })); }, 3800 + rnd() * 2000);
}
function onHuman(T, me, message) {
    const H = wrap(T), room = H.room; if (mode(room) === 'off') return;
    const text = norm(message), { list, rest } = mentioned(room, text), x = list.find(p => p.id !== me.id);
    const by = (c, ms, k, v) => { if (c) H.later(() => speak(H, c, line(room, c, k, v)), ms); }, t1 = 1300 + rnd() * 1300, t2 = t1 + 1800 + rnd() * 1500;
    if (/【神父】/.test(rest)) { const wolf = /人狼でした/.test(rest); if (x && H.sway) H.sway(me, x, wolf ? 'bad' : 'good'); const d = wolf && x && x.cpu; if (d) by(x, t1, 'deny'); by(free(H, x ? [x.id] : []), d ? t2 : t1, 'humanPriest', { m: me.name }); return; }
    if (!x && /(お金|金|資産)(を|が|は)?.{0,6}(取ら|とら|盗ま|ぬすま|奪わ|うばわ|減っ|へっ|やられ)/.test(rest)) {   // 「お金を取られた！」
        const d = room.engine.round > 1 && T.lw._talkNews; by(free(H), t1, d && d.ids.includes(me.id) ? 'sorry' : 'really', { m: me.name }); return;
    }
    if (x && /(お金|金|資産).{0,10}(増|ふえ|ふや|持|多|もうけ|稼)|お?金持ち/.test(rest) && !/どう思/.test(rest)) {
        if (x.cpu) by(x, t1, 'moneyDeny'); if (!x.cpu || rnd() < 0.5) by(free(H, [x.id]), x.cpu ? t2 : t1, 'reactRich', { n: x.name }); return;
    }
    Core.onHuman(H, me, room.players.some(p => /神父/.test(p.name)) ? message : String(message).replace(/神父/g, '霊媒師'));
}
/** 🐺 人狼行動フェーズの始まり：1ラウンド目はあいさつもする。ct＝脱落ありで、今回は襲撃できない */
function onWolf(T, ct) {
    const H = wrap(T), room = H.room; if (mode(room) === 'off') return;
    const me = room.live.find(p => !p.cpu && H.isWolf(p.role)), all = me ? H.mates(me) : []; if (!all.length) return;
    const first = room.engine.round <= 1; if (first) { const g = pick(all); H.later(() => tell(H, g, line(room, g, 'wHello')), 1800 + rnd() * 900); }
    const c = pick(all.filter(p => H.target(p))) || pick(all);
    H.later(() => { if (room.subphase === 'night') tell(H, c, ct ? line(room, c, 'wCT') : Core._t.wPlan(H, c)); }, (first ? 5000 : 2600) + rnd() * 1500);
}
const onFollow = (T, me, x) => Core.onFollow(wrap(T), me, x);
function onTeam(T, me, message) {
    const H = wrap(T), room = H.room, { list, rest } = mentioned(room, norm(message)), w = list.find(p => p.id !== me.id && H.isWolf(p.role)), x = list.find(p => !H.isWolf(p.role)), c = pick(H.mates(me));
    if (H.night() && w && !x && /に合わせ/.test(rest) && H.target(w)) { const t = H.target(w); if (H.aim(me, t)) Core.onFollow(H, me, t); return; }   // 「（仲間）に合わせよう」
    if (x && c && mode(room) !== 'off' && /(お金|金|資産).{0,6}(持|多|あり)|お?金持ち/.test(rest)) { H.later(() => tell(H, c, line(room, c, 'wRich', { n: x.name })), 1300 + rnd() * 1300); return; }
    if (x && c && mode(room) !== 'off' && room.subphase === 'night' && !H.night() && /狙|襲/.test(rest)) { H.later(() => tell(H, c, line(room, c, 'wCT')), 1300 + rnd() * 1300); return; }
    Core.onTeam(H, me, x && /に合わせよ/.test(rest) ? message + '狙おう' : message);
}
module.exports = { onCouncil, onVote, onClaim, onCaught, onHuman, onWolf, onFollow, onTeam, _t: { WORDS, think, wrap, view } };
