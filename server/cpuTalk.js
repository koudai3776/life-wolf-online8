/* ════════════════════════════════════════════════════════════════
   💬 CPUのおしゃべり（人狼ONLINE）
   ・結果の発表（占い師・霊媒師）は今まで通り server.js。ここは、それ以外の会話だけ
       自分から話す（あいさつ・朝のひとこと・だれがあやしいか・投票前）／発表への反応／言い返す／人に話しかけられた時の返事
   ・返事は「CPUの名前＋合図の言葉」で決める（定型文 spWW.js の言葉がそのまま合図になる。手で打った文でも、言葉が入っていれば反応する）
   ・勝率を変えない決まり：
       CPUどうしの会話は「読むだけ」。投票・夜の行動に使う情報（_claims・_mind など）は書きかえない。Math.random も使わない（CPUの行動のくじを動かさないため）
       人間の「〇〇があやしい」「〇〇を信じる」だけは、H.sway を通して CPU の投票を少し動かす（cpuSway.js）。考えを変えたCPUは、口に出して言う
   ・役職をばらさない決まり：人狼のCPUも、村人のCPUと同じ言葉で話す。占いで「人狼」と出た仲間のことも、村人に合わせて半分以上は名指しする（いつもかばうと、それだけで人狼だとばれる）
   room.cpuTalk … 'off'（なし）| 'normal'（ふつう。生きている人が多いほど少なめ）| 'many'（多め）
════════════════════════════════════════════════════════════════ */
'use strict';
const crypto = require('crypto');
const MODES = ['off', 'normal', 'many'];
const rnd = () => crypto.randomInt(0, 1 << 30) / (1 << 30);
const pick = a => a.length ? a[Math.floor(rnd() * a.length)] : null;
const hash = s => { let h = 11; for (const c of String(s)) h = (h * 33 + c.codePointAt(0)) >>> 0; return h; };
const Lines = require('./cpuTalkLines');   // 強さごとの話し方（かんたん・つよい・鬼）
const ST = new WeakMap();   // 部屋 → 会話のメモ（部屋のデータに混ぜない）

/* ───────── 言葉：意味ごとに、話し方4種類（ていねい・元気・ひかえめ・クール）。{n}＝相手 {b}＝発表した人 {m}＝話しかけてきた人 {r}＝結果 ───────── */
const W = {
    greet: [['よろしくお願いします', 'みなさん、よろしくお願いします'], ['よろしくー！', 'よーし、がんばろう！'], ['よろしくね…', 'お手やわらかに…'], ['よろしく', 'はじめよう']],
    dead: [['{n}さんが…。残念です', '{n}さんがやられてしまいましたね'], ['うわっ、{n}がやられた！', '{n}ー！かたきは取るぞ！'], ['{n}がやられちゃった…', 'えっ、{n}が…'], ['{n}がやられたか', '{n}か。なるほど']],
    peace: [['だれも亡くなっていませんね', '平和な朝でよかったです'], ['やった、全員無事だ！', 'だれもやられてない！'], ['よかった、みんないる…', '無事でほっとした…'], ['犠牲者なしか', 'だれか守られたのかもな']],
    vague: [['まだ何とも言えませんね', 'もう少し話を聞きたいです', '決め手がないですね'], ['うーん、まだ分からない！', 'ヒントが足りないなあ！', 'みんなの話も聞きたい！'], ['まだよく分からないかも…', 'むずかしいな…', 'だれだろう…'], ['情報が足りない', 'まだ決められない', '様子を見よう']],
    gut: [['なんとなくですが、{n}さんが気になります', '勘ですが、{n}さんかなと思っています'], ['勘だけど、{n}があやしい気がする！', '{n}、なんか気になるんだよね！'], ['ただの勘だけど、{n}かも…', '{n}がちょっと気になるかも…'], ['勘だが、{n}だな', 'しいて言えば{n}']],
    black: [['{b}さんの占いを信じて、{n}さんがあやしいと思います', '占いで人狼と出た{n}さんですね'], ['{n}でしょ！占いで人狼って出たし！', '{b}を信じるなら、{n}が人狼だ！'], ['占いの結果だと{n}なんだよね…', '{b}の言う通りなら、{n}かも…'], ['{n}だ。占いで人狼と出ている', '{b}の結果を信じて{n}']],
    mine: [['占いで{n}さんが人狼と出ました。信じてください', '{n}さんは人狼です。わたしが占いました'], ['{n}が人狼！占ったから間違いない！', '信じて！{n}が人狼だよ！'], ['{n}が人狼って出たんだけど…信じてほしいな', '占ったら{n}だったの…'], ['{n}が人狼。占った', '結果は出ている。{n}だ']],
    liar: [['{n}さんの結果は、霊媒の結果と合いませんね', '{n}さんは、うその占い師だと思います'], ['{n}の占い、霊媒の結果とちがうよ！', '{n}はうそをついてる！'], ['{n}の結果、霊媒師さんとちがうよね…', '{n}、うそついてるかも…'], ['{n}の結果は霊媒と食いちがう', '{n}は偽物だ']],
    accused: [['わたしを人狼と言った{n}さんは、うそをついています', '{n}さんのほうがあやしいです'], ['{n}がうそつきだ！わたしは人狼じゃない！', '人狼って言ってきた{n}があやしい！'], ['{n}にうそを言われた…', '{n}があやしいよ…わたしはちがうのに'], ['{n}はうそつきだ', '{n}だ。わたしを人狼と言った']],
    rival: [['{n}さんは偽物の占い師です。本物はわたしです', '占い師はわたしです。{n}さんを疑ってください'], ['占い師はわたし！{n}は偽物！', '{n}にだまされないで！'], ['{n}は偽物だよ…本物はわたし', '占い師はわたしなのに…{n}があやしい'], ['{n}は偽物。占い師はわたしだ', '本物はわたし。{n}を疑え']],
    doubt: [['{n}さんは本当に占い師でしょうか', '{n}さんの話、まだ信じきれません'], ['{n}って本当に占い師？', '{n}の話、うのみにしていいの？'], ['{n}を信じていいのかな…', '{n}、ほんとに占い師…？'], ['{n}が本物とは限らない', '{n}の話はまだ信じない']],
    split: [['占い師が2人以上いますね。だれかがうそをついています', 'どの占い師を信じるかですね'], ['占い師が何人もいる！だれがうそつきだ？', 'どっちの占い師が本物！？'], ['占い師、どの人が本物なんだろう…', '占い師が多くて分からない…'], ['占い師の中にうそつきがいる', 'どの占い師を信じるかだ']],
    other: [['占い師なら、{n}さんではないほうを信じます', '{n}さんが偽物の占い師だと思います'], ['{n}のほうが偽物の占い師っぽい！', '占い師の{n}、うそっぽくない？'], ['{n}が偽物の占い師かも…', '占い師の{n}が、ちょっと信じられない…'], ['占い師の{n}は偽物だと見る', '{n}は信じない']],
    same: [['わたしも{n}さんだと思います', '{n}さん、同じ意見です'], ['わたしも{n}だと思う！', '{n}だよね、賛成！'], ['わたしも{n}かなって…', 'うん、{n}だと思う…'], ['同じく{n}', '{n}に同意']],
    deny: [['わたしは人狼ではありません！', 'ちがいます。信じてください', '誤解です。人狼ではありません'], ['ちがうよ！人狼じゃない！', 'えー！？わたしじゃないって！', 'まってまって、ちがうから！'], ['ちがうよ…信じて…', 'わたしじゃないのに…', 'えっ、わたし…？ちがうよ'], ['わたしではない', '人狼じゃない。ほかを見てくれ', '見当ちがいだ']],
    reactBlack: [['{n}さんが人狼…本当でしょうか', '{n}さん、言いたいことはありますか'], ['えっ、{n}が人狼！？', '{n}なの！？びっくり！'], ['{n}が人狼なの…？', 'え、{n}が…？'], ['{n}が人狼か', '{n}、説明してくれ']],
    reactWhite: [['{n}さんは人狼ではないんですね', 'なるほど、{n}さんは安心ですね'], ['{n}は味方かな！', 'お、{n}は人狼じゃないんだ！'], ['{n}はちがうんだね…', 'そっか、{n}じゃないんだ…'], ['{n}は候補から外れるな', '{n}は人狼ではない、と']],
    humanCO: [['{m}さんが占い師なんですね。参考にします', '{m}さん、ありがとうございます'], ['{m}が占い師なの！？', 'おお、{m}の話は大事だね！'], ['{m}が占い師…ほんとかな', '{m}、教えてくれてありがとう…'], ['{m}の話、覚えておく', '{m}が占い師か']],
    thanks: [['ありがとうございます', '信じてくれてうれしいです'], ['ありがとう！', 'わーい、信じてくれて助かる！'], ['ありがとう…うれしい', 'えへへ、ありがとう…'], ['助かる', 'ありがとう']],
    intro: [['わたしは人狼ではありません。みなさんの役に立ちたいです', '人狼ではありません。聞きたいことがあればどうぞ'], ['人狼じゃないよ！いっしょに見つけよう！', 'わたしはあやしくないよ！'], ['人狼じゃないよ…信じてほしいな', 'えっと、わたしは人狼じゃないです…'], ['人狼ではない。それだけだ', '話すことは少ない。人狼ではない']],
    unknown: [['{n}さんは、まだ分からないですね', '{n}さんですか。今のところ何とも'], ['{n}かあ、まだ分からないな！', '{n}は、うーん、ふつう？'], ['{n}は…まだ分からないかも', '{n}のことは、よく分からない…'], ['{n}は判断できない', '{n}はまだ何とも']],
    white: [['{n}さんは、人狼ではないと思います', '{n}さんは占いで「人狼ではない」と出ていますね'], ['{n}は大丈夫だと思う！', '{n}は人狼じゃないって出てたよ！'], ['{n}はちがうと思うな…', '{n}は信じていいかも…'], ['{n}は人狼ではないだろう', '{n}は占いで外れている']],
    agree: [['そうですね、賛成です', 'わたしも同じ意見です'], ['賛成！', 'いいね、そうしよう！'], ['うん、いいと思う…', 'わたしもそう思うかも…'], ['賛成だ', '同意する']],
    notYet: [['まだ早いと思います', 'もう少し話してからにしませんか'], ['えっ、もう決めちゃうの？', 'まだ早くない？'], ['もうちょっと考えたいな…', 'それで大丈夫かな…'], ['早いな。まだ根拠がない', '決めるのは後でいい']],
    ok: [['分かりました', 'はい、そうしましょう'], ['オッケー！', '了解！'], ['うん、分かった…', 'そうだね…'], ['了解', '分かった']],
    info: [['そうですね。もう少し情報がほしいです', '次の夜を待つのも手ですね'], ['だよねー、ヒント少なすぎ！', 'ほんと、もっとヒントほしい！'], ['そうだよね…むずかしい', 'うん、まだ分からないよね…'], ['同感だ。情報が足りない', '次の結果待ちだな']],
    believe: [['信じたいですが、まだ分かりません', '{m}さんの言葉、覚えておきます'], ['ほんとかなー？', '{m}がそう言うなら信じる！'], ['そうなの…？信じていいのかな', '{m}…信じるね'], ['口では何とでも言える', '覚えておく']],
    restate: [['もう一度言いますね。{n}さんは{r}', '前にも言いましたが、{n}さんは{r}'], ['さっき言ったよ！{n}は{r}！', 'もう一回言うね！{n}は{r}！'], ['言ったと思うけど…{n}は{r}', 'えっと、{n}は{r}だよ…'], ['もう言った。{n}は{r}', '{n}は{r}。以上だ']],
    noSeer: [['占い師さんは、まだ名乗っていませんね', '占い師さん、いたら教えてください'], ['占い師ー！出てきてー！', '占い師、だれも名乗らないね！'], ['占い師さん、いないのかな…', 'だれも名乗らないね…'], ['占い師は名乗っていない', '占い師、いるなら出てくれ']],
    noMed: [['霊媒師さんは、まだ名乗っていませんね', '霊媒師さん、結果を教えてください'], ['霊媒師ー！結果どうだった？', '霊媒師、だれも名乗らないね！'], ['霊媒師さん、いないのかな…', '霊媒の結果、聞きたいな…'], ['霊媒師は名乗っていない', '霊媒の結果待ちだ']],
    noExec: [['まだだれも処刑されていないので、霊媒の結果はありませんね', '霊媒の結果は、処刑のあとですね'], ['まだ処刑してないから、霊媒の結果はないよ！', '霊媒師の出番は明日から！'], ['まだだれも処刑されてないよ…', '霊媒の結果は、明日かな…'], ['処刑がまだだ。結果はない', '霊媒の結果は明日以降だ']],
    divine: [['占い師さん、{n}さんをお願いします', '{n}さんを占うのは良さそうですね'], ['占い師、{n}をよろしく！', '{n}を占うの、いいね！'], ['{n}の結果、気になるな…', '{n}を占ってもらえるといいね…'], ['{n}を占う価値はある', '占い師、{n}を頼む']],
    divineMe: [['どうぞ占ってください。人狼ではありません', 'わたしでよければ占ってください'], ['占っていいよ！人狼じゃないから！', 'どうぞどうぞ、占って！'], ['占われるの、ちょっとこわいけど…いいよ', 'いいよ、わたしはちがうから…'], ['占えば分かる', '好きに占ってくれ']],
    hurry: [['そろそろ決めましょう', 'もうすぐ投票ですね'], ['そろそろ投票だ！みんな決めた？', 'もう時間ないよー！'], ['もうすぐ投票だね…', 'そろそろ決めないと…'], ['時間だ。そろそろ決めよう', 'もうすぐ投票だ']],
    /* ── 🤫 仲間だけのチャット ── w：人狼 */
    wHello: [['仲間ですね。よろしくお願いします', 'いっしょにがんばりましょう'], ['仲間だね！よろしくー！', 'おっ、仲間だ！がんばろう！'], ['仲間がいてよかった…よろしくね', 'よろしく…ばれないようにしようね'], ['仲間だな。よろしく', 'うまくやろう']],
    wPlan: [['{n}さんを狙うつもりです。どうでしょう？', '今夜は{n}さんを考えています'], ['{n}を狙うよ！どうかな？', '今夜は{n}にしようと思う！'], ['{n}を狙おうと思うんだけど…どう？', '{n}かなって思ってる…'], ['{n}を狙う。意見はあるか？', '今夜は{n}だ']],
    wPlanSeer: [['{n}さんは役職を名乗ったので、先に狙いたいです', '{n}さんが邪魔になりそうです。狙いますね'], ['{n}は役職を名乗ったから、先に狙うよ！', '{n}を残すとまずい！狙おう！'], ['{n}、役職を名乗ってたから…先に狙うね', '{n}がこわいから、狙おうかな…'], ['{n}は役職持ちだ。先に狙う', '{n}を残すと不利だ。狙う']],
    wFollow: [['分かりました。{n}さんに合わせます', '{n}さんですね。合わせました'], ['オッケー！{n}に合わせたよ！', '{n}だね、了解！'], ['うん、{n}に合わせたよ…', '{n}だね、分かった…'], ['了解。{n}に合わせた', '{n}だな']],
    wAlready: [['はい、もう{n}さんを狙っています', '同じです。{n}さんを狙っています'], ['もう{n}を狙ってるよ！', '気が合うね！{n}を狙ってる！'], ['うん、{n}を狙ってるところ…', 'もう{n}にしてあるよ…'], ['もう{n}を狙っている', '同じ考えだ。{n}だ']],
    wPress: [['いいですね。名前のボタンで{n}さんを選んでくれたら、合わせます', '{n}さんですね。ボタンで選んでください。合わせます'], ['いいね！ボタンで{n}を選んで！合わせるから！', '{n}だね！名前のボタンを押してくれたら合わせるよ！'], ['{n}だね…ボタンで選んでくれたら合わせるよ', 'うん、いいと思う…{n}のボタンを押してね'], ['いいだろう。ボタンで{n}を選んでくれ。合わせる', '{n}か。選んでくれれば合わせる']],
    wSwitch: [['では、{n}さんにします。どうでしょう？', '分かりました。{n}さんに変えました'], ['じゃあ{n}にする！どう？', 'オッケー、{n}に変えたよ！'], ['じゃあ…{n}にするね', '分かった、{n}に変えたよ…'], ['なら{n}に変える', '{n}に変えた。いいか？']],
    wChange: [['では、別の人を名前のボタンで選んでください。合わせます', '分かりました。だれにするか選んでくれますか'], ['じゃあ、だれにする？ボタンで選んでくれたら合わせる！', '了解！ほかの人を選んで！'], ['そっか…ほかの人をボタンで選んでくれる？合わせるね', 'じゃあ、選んでもらっていい…？'], ['なら、ボタンでほかを選んでくれ。合わせる', '別の相手を選んでくれ']],
    wNight: [['いいと思います。夜になったら、ボタンで選んでください', '{n}さんですね。夜に狙いましょう'], ['いいね！夜になったら選んで！', '{n}だね！夜を待とう！'], ['うん…夜になったら選んでね', '{n}だね…夜になったらね'], ['夜になったら選んでくれ', '{n}か。夜だな']],
    wHint: [['{n}さんですか。気をつけましょう', 'たしかに、{n}さんはこわいですね'], ['{n}か！それはまずいね！', 'たしかに、{n}はあやしいかも！'], ['{n}がそうだったら、こわいな…', 'そうかも…気をつけるね'], ['{n}か。警戒しておく', 'ありえるな']],
    wVote: [['なるほど。あやしまれないように気をつけます', '{n}さんですね。自然にいきましょう'], ['なるほどね！ばれないようにいこう！', '{n}か！自然にやろう！'], ['うん…ばれないようにするね', '{n}だね…どきどきする'], ['覚えておく。目立つなよ', '自然にやろう']],
    wDay: [['今は{n}さんがじゃまですね', '役職を名乗った{n}さんに気をつけましょう'], ['{n}がじゃまだなあ！', '役職を名乗った{n}に注意だね！'], ['{n}がこわいな…', '{n}に見つかりそう…'], ['{n}がやっかいだ', '警戒するなら{n}だ']],
    wQuiet: [['今は目立たないようにしましょう', '村人のふりをして、様子を見ます'], ['今は村人のふりだ！', '目立たないようにいこう！'], ['静かにしておこうかな…', 'ばれないようにしよう…'], ['今は動くな', '様子見だ']],
    wFake: [['いいですね。お願いします', '分かりました。うまくいくといいですね'], ['おっ、いいね！まかせた！', 'やるね！応援してる！'], ['すごい…気をつけてね', 'うまくいくといいね…'], ['まかせる', 'うまくやれよ']],
    wWhat: [['では、どうしましょうか', 'ほかの考えを聞かせてください'], ['えー、じゃあどうする？', 'ほかの案ある？'], ['そっか…どうしよう？', 'じゃあ、どうするのがいいかな…'], ['なら、どうする', '別の案を聞こう']],
    tName: [['{n}さんですね。分かりました', 'なるほど、{n}さんですか'], ['{n}だね！なるほど！', '{n}か、オッケー！'], ['{n}だね…覚えておく', '{n}なんだ…'], ['{n}か。分かった', '{n}だな。覚えておく']],
    welcome: [['どういたしまして', 'こちらこそ'], ['いえいえ！', 'こっちこそ！'], ['ううん、こちらこそ…', 'えへへ…'], ['気にするな', 'お互いさまだ']],
    /* ── 🗣️ 人の言葉で考えが変わった・変わらない ── */
    swayed: [['たしかに、{n}さんが気になってきました', '{m}さんの話を聞いて、{n}さんがあやしく思えてきました'], ['たしかに！{n}、あやしい気がしてきた！', '{m}の言う通りかも！{n}に入れようかな！'], ['言われてみれば…{n}が気になってきた', '{m}がそう言うなら…{n}かも…'], ['たしかに、{n}が気になってきた', '{m}の言う通りかもな。{n}だ']],
    unswayed: [['わたしは、そうは思いません', '{n}さんでしょうか…。まだ決められません'], ['えー、そうかな？', '{n}かなあ？ピンとこないな！'], ['そうかな…わたしは、ちがう気がする', 'うーん…{n}なのかな…'], ['そうは思わない', '{n}か？理由が弱いな']],
    swayTrust: [['{m}さんがそう言うなら、{n}さんは信じてみます', '分かりました。{n}さんは残しましょう'], ['{m}がそう言うなら、{n}を信じる！', 'オッケー、{n}は残そう！'], ['じゃあ、{n}を信じてみるね…', '{m}がそう言うなら、{n}はちがうのかも…'], ['分かった。{n}は残す', '{m}の言葉を信じて、{n}は外す']],
    told: [['{b}さんの話を聞いて、{n}さんが気になっています', '{b}さんと同じで、{n}さんだと思います'], ['{b}が言ってた{n}があやしいと思う！', '{n}かな！{b}の話を聞いてそう思った！'], ['{b}の話を聞いて、{n}かもって…', '{n}が気になる…{b}も言ってたし'], ['{b}の言う{n}が気になる', '{n}だ。{b}の話に乗る']],
    vote: [['投票の時間ですね。よく考えましょう', 'むずかしいですが、決めましょう'], ['よし、投票だ！', 'だれに入れるか決めた！'], ['投票か…どきどきする', 'まちがえたらどうしよう…'], ['投票だ', '決めた']],
};

/* ───────── 部屋ごとのメモ ───────── */
const memo = room => { let s = ST.get(room); if (!s || s.gen !== room._gen) { s = { gen: room._gen, used: [], said: {}, last: {}, count: {}, gut: {}, died: [], lastHuman: 0 }; ST.set(room, s); } return s; };
const mode = room => MODES.includes(room.cpuTalk) ? room.cpuTalk : 'normal';
const alive = room => room.live || room.players.filter(p => p.alive);   // live … LIFE WOLF の部屋（cpuTalkLW.js）
const cpus = room => alive(room).filter(p => p.cpu);
const humans = room => alive(room).filter(p => !p.cpu).length;

/** 言葉を選ぶ：そのCPUの話し方で。最近だれかが言った文は、なるべくさける */
function line(room, cpu, kind, v) {
    const own = room.words && room.words[kind], lv = Lines.pickLines(cpu.cpuLevel, kind, !!room.words, !!own);
    const s = memo(room), list = lv || (own || W[kind])[hash(cpu.id) % 4], fresh = list.filter(t => !s.used.includes(t)), t = pick(fresh.length ? fresh : list);
    s.used.push(t); if (s.used.length > 40) s.used.shift();
    const out = t.replace(/\{([nbmr])\}/g, (_, k) => (v && v[k]) || ''); if (lv) return Lines.result(cpu.cpuLevel, out);
    return out.replace(/^.*$/, x => hash(cpu.id) % 4 ? x.replace('人狼ではありませんでした', '人狼じゃなかった').replace('人狼でした', '人狼だった') : x);
}

/* H（server.js から渡される道具）… { room, heard(cpu), contradict(claims, seerId, medIds), knowsWolves(p), isWolf(role), level(cpu), say(cpu, 文), later(fn, ms) } */

/** 👹 鬼：自分の推理でいちばんあやしい人の話をする（言うことと投票が、ばらばらにならないように）。発表に理由があればそれを、なければ「読み」として言う
 *  H.read(cpu, own) → { id, q 人狼の確率 }（鬼でない時・計算できない時は null）。own … 仲間の人狼の名前も出してよいか（いつもかばうと、それだけで人狼だとばれる） */
function reading(H, cpu, others, all, dice) {
    const r = H.read && H.read(cpu, dice >= 75), p = r && others.find(z => z.id === r.id); if (!p) return null;
    const why = all.filter(c => c.p === p && c.why !== 'other').sort((a, b) => b.s - a.s)[0], s = r.q > .6 ? 80 : 40;
    return why ? Object.assign({}, why, { s: Math.max(s, why.s) }) : { p, s, why: r.q > .45 ? 'read' : 'gut' };
}
/** そのCPUが「今、口に出せる」あやしい人と理由。みんなの発表と自分の立場だけで考える（投票の計算と同じ考え方。くじと人の票は入れない） */
function think(H, cpu) {
    const room = H.room, claims = H.heard(cpu), by = k => [...new Set(claims.filter(c => c.kind === k).map(c => c.by))], seers = by('seer'), meds = by('medium');
    const iSeer = seers.includes(cpu.id), med = meds.includes(cpu.id) ? [cpu.id] : meds.length === 1 ? meds : [];
    const liars = seers.filter(id => id !== cpu.id && H.contradict(claims, id, med) > 0), live = seers.filter(id => !liars.includes(id));
    // 占い師が2人以上いる時、どちらを信じるか：投票で決めた相手（favor）。決めない役職（人狼など）も、2日目からは同じように話す（言わないと、それだけで人狼だとばれる）
    const favor = (cpu._mind || {}).favor || (room.engine.round >= 2 && live.length ? live[hash(cpu.id) % live.length] : null);
    const trust = id => id === cpu.id ? 1 : liars.includes(id) || iSeer ? 0 : live.length <= 1 ? 0.85 : id === favor ? 0.7 : 0;
    const knows = H.knowsWolves(cpu), vk = cpu._vampKnown || new Set();
    const mate = p => (knows && H.isWolf(p.role)) || (cpu.role === 'shared' && p.role === 'shared') || cpu.loverId === p.id || vk.has(p.id) || (['fox', 'heretic'].includes(cpu.role) && p.role === 'fox');   // 自分だけが知っている仲間は、名指ししない
    const others = alive(room).filter(p => p.id !== cpu.id), ok = others.filter(p => !mate(p)), nm = id => (room.players.find(p => p.id === id) || {}).name || '？';
    const white = new Set(claims.filter(c => c.kind === 'seer' && !c.isWolf && trust(c.by) >= 0.7).map(c => c.target));
    const dice = hash(cpu.id + room.engine.round + 'u') % 100, unsure = dice < 20;   // 占い結果があっても、2割は「まだ分からない」と言う
    let best = null; const all = [], cand = (p, s, why, b) => { all.push({ p, s, why, b }); if (!best || s > best.s) best = { p, s, why, b }; };
    if (H.level(cpu) !== 'easy') ok.forEach(p => {
        const blacks = claims.filter(c => c.kind === 'seer' && c.isWolf && c.target === p.id);
        if (blacks.some(c => c.by === cpu.id)) cand(p, 200, 'mine');
        if (claims.some(c => c.kind === 'seer' && c.by === p.id && c.target === cpu.id && c.isWolf)) cand(p, 140, 'accused');
        if (iSeer && seers.includes(p.id)) cand(p, 130, 'rival');
        if (liars.includes(p.id)) cand(p, 90, 'liar');
        const b = blacks.find(c => trust(c.by) >= 0.7); if (b && !unsure) cand(p, 75, 'black', nm(b.by));
        if (!iSeer && live.length >= 2 && favor && live.includes(p.id) && p.id !== favor) cand(p, 25, 'other');
    });
    // 仲間の人狼が「人狼」と言われた時も、65％は村人と同じことを言う
    if (!best && knows && H.level(cpu) !== 'easy' && dice >= 35) others.filter(p => H.isWolf(p.role)).forEach(p => { const b = claims.find(c => c.kind === 'seer' && c.isWolf && c.target === p.id && c.by !== cpu.id && trust(c.by) >= 0.7); if (b) cand(p, 75, 'black', nm(b.by)); });
    const deep = reading(H, cpu, others, all, dice); if (deep) return Object.assign(deep, { white, nm });   // 👹
    // ただ1人の占い師を疑う：だれでも少しの割合で言う。仲間を「人狼」と言われた人狼は、少し言いやすい（いつもだと、それだけで人狼だとばれる）
    if (!best && live.length === 1 && !iSeer && ok.some(p => p.id === live[0])) {
        const hit = knows && claims.some(c => c.by === live[0] && c.isWolf && others.some(p => p.id === c.target && mate(p)));
        if (hash(cpu.id + room.engine.round + 'd') % 100 < (hit ? 40 : 15)) best = { p: others.find(p => p.id === live[0]), s: 20, why: 'doubt' };
    }
    if (!best && !iSeer && live.length >= 2) best = { why: 'split', s: 10 };
    if (!best) {   // 勘：1日の中では、同じ人を言い続ける
        const s = memo(room), k = cpu.id + '|' + room.engine.round, pool = ok.filter(p => !white.has(p.id));
        if (!(k in s.gut)) s.gut[k] = rnd() < 0.5 && pool.length ? pick(pool).id : null;
        const p = pool.find(q => q.id === s.gut[k]); best = p ? { p, s: 5, why: 'gut' } : { why: 'vague', s: 0 };
    }
    return Object.assign(best, { white, nm });
}
const mind = (H, cpu) => {
    const t = H.think ? H.think(cpu) : think(H, cpu), q = H.pledged && H.pledged(cpu), p = q && alive(H.room).find(z => z.id === q.target);
    return p && !(t.s > 60) ? Object.assign(t, { p, s: 60, why: 'told', b: t.nm(q.by) }) : t;   // 🗣️ 人の言葉で考えを変えたCPUは、その人のことを言い続ける
};
// LIFE WOLF は、あやしい理由がちがうので別の考え方を使う
const opinion = (H, cpu) => { const t = mind(H, cpu); return { t, text: line(H.room, cpu, t.why, { n: t.p && t.p.name, b: t.b }) }; };

/** 話す（1人が続けて話しすぎないよう、時刻をおぼえる） */
function speak(H, cpu, text) { if (!cpu.alive || !H.say(cpu, text)) return; const s = memo(H.room); s.last[cpu.id] = Date.now(); s.lastBy = cpu.id; }
/** 今話せるCPU：さっき話した人は後回し */
function free(H, not) { const s = memo(H.room), now = Date.now(), a = cpus(H.room).filter(c => !(not || []).includes(c.id)), b = a.filter(c => now - (s.last[c.id] || 0) > 6000 && c.id !== s.lastBy); return pick(b.length ? b : a); }

/* ───────── 自分から話す ───────── */
function onDiscuss(H, died, limit) {
    const room = H.room, m = mode(room), list = cpus(room), s = memo(room);
    s.said = {}; s.count = {}; s.mem = 0; s.died = died || [];
    if (m === 'off' || !list.length) return;
    const h = humans(room), many = m === 'many', per = many ? 2 : 1, first = room.engine.round <= 1;
    const end = limit > 0 ? limit * 1000 : 90000, last = Math.min(end * 0.8, 80000);
    let n = (h <= 1 ? 6 : h <= 3 ? 4 : h <= 6 ? 2 : 1) * (many ? 2 : 1);
    n = Math.min(n, list.length * per, Math.max(1, Math.floor(last / (many ? 4000 : 6500))));
    for (let i = 0; i < n; i++) {
        const at = 2500 + (last - 2500) * (i + rnd() * 0.7) / n;
        H.later(() => {
            if (room.subphase !== 'discuss') return;
            const c = pick(cpus(room).filter(c => (s.count[c.id] || 0) < per && Date.now() - (s.last[c.id] || 0) > 4000)); if (!c) return;
            s.count[c.id] = (s.count[c.id] || 0) + 1;
            if (i === 0 || (many && i === 1)) {   // 最初は、あいさつか朝のひとこと
                if (H.opener) return speak(H, c, H.opener(c));
                if (first) return speak(H, c, line(room, c, 'greet'));
                const dead = s.died.length && pick(s.died);
                return speak(H, c, dead ? line(room, c, 'dead', { n: dead }) : line(room, c, 'peace'));
            }
            const side = H.side && H.side(c); if (side) return speak(H, c, side);
            const mem = c.cpuLevel === 'enma' && !s.mem && H.memory && H.memory(); if (mem) { s.mem = 1; return speak(H, c, line(room, c, mem.kind, mem)); }   // 閻魔：人間の投票を覚えている（1日1回）
            const { t, text } = opinion(H, c), key = t.why === 'vague' || t.why === 'split' ? t.why : t.p.id, k = s.said[key] = (s.said[key] || 0) + 1;
            if (k > 3) return;   // 同じ話ばかりにならないように
            speak(H, c, k > 1 && t.p && !['mine', 'accused', 'rival', 'doubt', 'gut'].includes(t.why) ? line(room, c, 'same', { n: t.p.name }) : text);
        }, at);
    }
    if (limit >= 45 && h <= 6) H.later(() => { if (room.subphase !== 'discuss') return; const c = free(H); if (c) speak(H, c, line(room, c, 'hurry')); }, end - 13000 + rnd() * 3000);
}
function onVote(H) {
    const room = H.room, m = mode(room); if (m === 'off' || humans(room) > 6) return;
    if (rnd() < (m === 'many' ? 1 : 0.6)) H.later(() => { if (room.subphase !== 'vote') return; const c = free(H); if (c) speak(H, c, line(room, c, 'vote')); }, 1500 + rnd() * 2500);
}
/** 占い師・霊媒師が発表した時（cl … { by, kind, target, isWolf }） */
function onClaim(H, cl) {
    const room = H.room, m = mode(room); if (m === 'off' || !(room.claimKinds || ['seer']).includes(cl.kind)) return;
    const t = alive(room).find(p => p.id === cl.target), h = humans(room); if (!t) return;
    if (cl.isWolf && t.cpu) H.later(() => speak(H, t, line(room, t, 'deny')), 1600 + rnd() * 1400);
    if (rnd() < (cl.isWolf ? 0.7 : 0.35) * (m === 'many' ? 1.5 : h <= 1 ? 1 : 0.5)) H.later(() => {
        const c = free(H, [cl.by, t.id]); if (!c) return;
        const seers = new Set((room._claims || []).filter(x => x.kind === 'seer').map(x => x.by));
        if (seers.size >= 2 && !seers.has(c.id) && !memo(room).split) { memo(room).split = 1; speak(H, c, line(room, c, 'split')); return; }
        speak(H, c, line(room, c, cl.isWolf ? 'reactBlack' : 'reactWhite', { n: t.name }));
    }, 3600 + rnd() * 2200);
}

/** 閻魔：人間の言うことが、前の言葉と合わない時 */
function onCaught(H, me) {
    const room = H.room; if (mode(room) === 'off') return;
    H.later(() => { const c = pick(cpus(room).filter(c => c.cpuLevel === 'enma')); if (c) speak(H, c, line(room, c, 'caught', { m: me.name })); }, 1400 + rnd() * 1300);
}

/* ───────── 人に話しかけられた時の返事 ───────── */
const norm = t => String(t).normalize('NFKC').toLowerCase().replace(/[\s、,。・]/g, '');
/** 文の中に名前が出てくる人（長い名前から。CPU1 と CPU10 をまちがえない） */
function mentioned(room, text) {
    let t = text; const out = [];
    alive(room).map(p => [p, norm(p.name)]).filter(x => x[1]).sort((a, b) => b[1].length - a[1].length).forEach(([p, n]) => {
        for (let i = t.indexOf(n); i >= 0; i = t.indexOf(n, i + 1)) {
            if (/\d$/.test(n) && /\d/.test(t[i + n.length] || '')) continue;
            out.push([i, p]); t = t.slice(0, i) + '\u0000'.repeat(n.length) + t.slice(i + n.length); break;
        }
    });
    return { list: out.sort((a, b) => a[0] - b[0]).map(x => x[1]), rest: t };
}
/** だれの話か。「CPU1、CPU2があやしいよ」のように呼びかけが先に付く時は、合図の言葉のすぐ前の名前（「CPU1とCPU2が」は、はじめの人） */
function aimed(rest, list, me) {
    const others = list.filter(p => p.id !== me.id); if (others.length < 2) return others[0];
    let i = 0; const at = list.map(p => { const s = rest.indexOf('\u0000', i); i = s + norm(p.name).length; return { p, end: i }; }).filter(a => a.p.id !== me.id);   // 名前のあった場所
    const key = rest.search(/あやし|怪し|疑|うたが|うそつき|嘘つき|人狼(だ|でしょ|っぽ|かも|です|じゃ|では|\?|!|$)|投票し|に投票|に入れ|吊|処刑し|信じ|信用|まだ残そ|味方/), before = at.filter(a => a.end <= key);
    if (key < 0 || before.length < 2 || /^(と|や|か|も)/.test(rest.slice(before[0].end))) return others[0];
    return before[before.length - 1].p;
}
function intent(t, named) {
    if (/(あやし|怪し)く(は)?な|人狼(じゃ|では)な(い|さそう)|(疑って|うたがって)(い)?な/.test(t)) return named ? 'trust' : 'innocent';
    if (/【占い師】|(私|わたし|僕|ぼく|俺|おれ)(は|が)占い師/.test(t)) return 'co';
    if (/【霊媒師】|わたしは.{1,8}です$/.test(t)) return 'none';
    if (/占い師.*(名乗|出て|だれ|誰|いる|結果|教え)/.test(t)) return 'seer';
    if (/霊媒.*(名乗|出て|だれ|誰|いる|結果|教え)/.test(t)) return 'medium';
    if (/を占っ|占って/.test(t)) return 'divine';
    if (/どう思|どうおも|どうかな|どう考|意見|(だれ|誰)(が|だと|を|に|かな|だろ|\?|$)/.test(t)) return 'ask';
    if (/話を聞|話聞|何か(言|話)|なにか(言|話)|しゃべって|喋って|話して|発言して|役職(は|を|教)|何者/.test(t)) return 'talk';
    if (/投票し|に投票|に入れ|吊(ろ|り)|処刑し/.test(t)) return 'vote';
    if (/あやし|怪し|疑|うたが|うそつき|嘘つき|人狼(だ|でしょ|っぽ|かも|です|じゃ|\?|!|$)/.test(t)) return 'accuse';
    if (/信じ|信用|まだ残そ|に賛成|味方/.test(t)) return 'trust';
    if (/よろしく|おはよ|こんにちは|こんばんは|はじめまして/.test(t)) return 'greet';
    if (/情報が少|ヒント(が|も)?(少|な)|分からない|わからない/.test(t)) return 'info';
    if (/まだ早|待って|もっと話/.test(t)) return 'ok';
    if (/そろそろ|スキップ|決めよう/.test(t)) return 'decide';
    return 'none';
}
function onHuman(H, me, message) {
    const room = H.room, m = mode(room); if (m === 'off' || !cpus(room).length) return;
    const text = norm(message), { list, rest } = mentioned(room, text), others = list.filter(p => p.id !== me.id), k = intent(rest, others.length > 0); if (k === 'none') return;
    const s = memo(room), h = humans(room), x = aimed(rest, list, me), v = { m: me.name }, solo = h <= 1;
    const by = (c, ms, fn) => { if (c) { s.last[c.id] = Date.now() + ms; H.later(() => { const r = typeof fn === 'function' ? fn() : fn; if (r) speak(H, c, r); }, ms); } };
    const t1 = 1300 + rnd() * 1300, t2 = t1 + 1800 + rnd() * 1500;
    // 名前のない話は、人どうしの会話かもしれない → 人が多いほど、口をはさまない
    const join = rnd() < (m === 'many' ? 0.9 : solo ? 1 : h <= 3 ? 0.5 : 0.2);
    const anyone = not => free(H, not);
    // 🗣️ 人の言葉で、CPUの投票が少し動く。考えを変えたCPU（2人まで）が、そう言う。だれも変えなければ no を行う
    const wolfCO = k === 'co' && /🐺|人狼でした/.test(message) && !/ではありません/.test(message), kind = k === 'accuse' || k === 'vote' || wolfCO ? 'bad' : k === 'trust' || k === 'co' ? 'good' : null;
    if (x && kind && H.sway) H.sway(me, x, kind);
    const turn = (ms, no) => H.later(() => {
        const a = !H.swayed || !me.alive || !x.alive ? [] : cpus(room).filter(c => c.id !== x.id).map(c => [rnd(), c]).sort((p, q) => p[0] - q[0]).map(p => p[1]).filter(c => H.swayed(c, me, x, kind)).slice(0, 2);
        const fresh = a.filter(c => { const key = ['sw', room.engine.round, c.id, x.id, kind].join('|'); return s[key] ? false : (s[key] = 1); });
        if (!a.length) { if (no) no(); return; }
        fresh.forEach((c, i) => { const say = () => speak(H, c, line(room, c, kind === 'bad' ? 'swayed' : 'swayTrust', { n: x.name, m: me.name })); if (i) H.later(say, 1500 + rnd() * 900); else say(); });
    }, ms);
    const about = (c, p) => { const o = mind(H, c); return o.p && o.p.id === p.id && o.why !== 'gut' ? line(room, c, o.why, { n: p.name, b: o.b }) : o.p && o.p.id === p.id ? line(room, c, 'gut', { n: p.name }) : line(room, c, o.white.has(p.id) ? 'white' : 'unknown', { n: p.name }); };
    if (k === 'ask') {
        if (x && /(のこと|について|のことを|に関して)/.test(rest)) { const c = anyone([x.id]); by(c, t1, () => about(c, x)); return; }   // 「〇〇のこと、どう思う？」
        const asked = others.filter(p => p.cpu).slice(0, 2);
        if (asked.length) { asked.forEach((c, i) => by(c, i ? t2 : t1, () => opinion(H, c).text)); return; }
        if (!x && join) { const c = anyone(); by(c, t1, () => opinion(H, c).text); if (solo && rnd() < 0.5) { const d = anyone([c.id]); by(d, t2, () => opinion(H, d).text); } }
        return;
    }
    if (k === 'talk') { others.filter(p => p.cpu).slice(0, 2).forEach((c, i) => by(c, i ? t2 : t1, () => rnd() < 0.5 ? line(room, c, 'intro') : opinion(H, c).text)); return; }
    if (k === 'accuse' || k === 'vote') {
        if (!x) { if (k === 'accuse' && join) { const c = anyone(); by(c, t1, () => opinion(H, c).text); } return; }
        if (x.cpu) by(x, t1, () => line(room, x, 'deny'));
        const talk = rnd() < (solo ? 0.8 : 0.4);
        turn(x.cpu ? t2 : t1, () => { const c = talk && anyone([x.id]); if (!c) return; const o = mind(H, c); speak(H, c, o.p && o.p.id === x.id ? (k === 'vote' ? line(room, c, 'agree') : line(room, c, 'same', { n: x.name })) : k === 'vote' ? line(room, c, 'notYet') : !o.white.has(x.id) && rnd() < 0.5 ? line(room, c, 'unswayed', { n: x.name, m: me.name }) : about(c, x)); });
        return;
    }
    if (k === 'trust') { if (x && x.cpu) by(x, t1, () => line(room, x, 'thanks')); if (x) turn(x.cpu ? t2 : t1); return; }
    if (k === 'divine') { if (!x) return; if (x.cpu) by(x, t1, () => line(room, x, 'divineMe')); else if (join) { const c = anyone(); by(c, t1, () => line(room, c, 'divine', { n: x.name })); } return; }
    if (k === 'co') {
        if (x && x.cpu && wolfCO) by(x, t1, () => line(room, x, 'deny'));
        if (join) { const c = anyone(x ? [x.id] : []); by(c, x && wolfCO ? t2 : t1, () => line(room, c, 'humanCO', v)); }
        if (x) turn(t2 + 1700);
        return;
    }
    if (k === 'seer' || k === 'medium') {   // もう名乗っているCPUがいれば、その人が結果をくり返す。名乗っていない時は「まだいない」とだけ言う（だれが持っているかは言わない）
        const said = (room._claims || []).filter(c => c.kind === (k === 'medium' && room.medKind || k)), c0 = pick(cpus(room).filter(c => said.some(q => q.by === c.id)));
        if (c0) { by(c0, t1, () => { const q = said.filter(z => z.by === c0.id).pop(), n = (room.players.find(p => p.id === q.target) || {}).name; return line(room, c0, 'restate', { n, r: q.isWolf ? '人狼でした' : '人狼ではありませんでした' }); }); return; }
        if (join && !said.length) { const c = anyone(); by(c, t1, () => line(room, c, k === 'seer' ? 'noSeer' : room.engine.round > 1 ? 'noMed' : 'noExec')); }
        return;
    }
    if (!join) return;
    const c = x && x.cpu ? x : anyone();
    if (k === 'innocent') by(c, t1, () => line(room, c, 'believe', v));
    else if (k === 'greet') by(c, t1, () => line(room, c, 'greet'));
    else if (k === 'info') by(c, t1, () => line(room, c, 'info'));
    else by(c, t1, () => line(room, c, 'ok'));
}

/* ───────── 🤫 仲間だけのチャット ─────────
   ・相手の人（仲間の人間）がいる時だけ話す。届くのも仲間だけ（server.js の wwTeamSay を通す）
   ・人狼：夜に「〇〇を狙おう」と言うと、言った人とCPUの仲間の狙いが変わる（ボタンで選んだ時と同じ結果）。「〇〇はやめよう」で別の人に変える。人間の仲間の狙いは変えない（おすすめの印だけ出す）
   H に足す道具 … teamSay(cpu, 文) / mates(p)＝仲間のCPU / hasHuman(cpu)＝生きている人間の仲間がいるか / target(p)＝今夜狙っている人 / aim(me, x)＝狙いを変える / drop(me, x)＝xをやめて別の人へ（新しい相手を返す） / night()＝相手を選べる夜か */
const wPlan = (H, c) => { const t = H.target(c); if (!t) return H.canHunt && H.canHunt(c) ? line(H.room, c, 'wRest') : null; const co = (H.room._claims || []).some(q => q.by === t.id && !H.isWolf(t.role)); return line(H.room, c, co ? 'wPlanSeer' : 'wPlan', { n: t.name }); };
const tell = (H, c, text) => { if (text && c.alive && H.teamSay(c, text)) memo(H.room).last[c.id] = Date.now(); };
/** 夜の始まり：1日目は仲間へのあいさつ、2日目からは人狼が狙いを相談する */
function onNight(H) {
    const room = H.room; if (mode(room) === 'off') return;
    const done = new Set(), first = room.engine.round <= 1;
    alive(room).filter(p => !p.cpu).forEach(me => {
        const list = H.mates(me).filter(c => !done.has(c.id)); if (!list.length) return;
        if (!first && !H.isWolf(me.role)) return;
        list.forEach(c => done.add(c.id));
        const c = pick(list); H.later(() => tell(H, c, first ? line(room, c, 'wHello') : wPlan(H, c)), 2600 + rnd() * 1800);
    });
}
/** 人の人狼が相手を選んで、CPUが合わせた時（選び直しが続いたら、最後の1回だけ返事をする） */
function onFollow(H, me, target, who) {
    const room = H.room; if (mode(room) === 'off') return;
    const s = memo(room), list = H.mates(me); if (!list.length || s.follow === room.engine.round + target.id) return;
    s.follow = room.engine.round + target.id; const k = s.fseq = (s.fseq || 0) + 1, c = who || pick(list.filter(q => q.id !== target.id && (!H.canHunt || H.canHunt(q)))); if (!c) return;
    H.later(() => { if (s.fseq !== k) return; const t = H.target(c); if (t && t.id === target.id) tell(H, c, line(room, c, 'wFollow', { n: t.name })); }, 1500 + rnd() * 900);
}
function onTeam(H, me, message) {
    const room = H.room, list = H.mates(me), wolf = H.isWolf(me.role), { list: named, rest: t } = mentioned(room, norm(message)), quiet = mode(room) === 'off' || !list.length;
    const called = named.find(p => list.includes(p)), x = named.find(p => p.id !== me.id && !list.includes(p) && !(wolf && H.isWolf(p.role))), c = called || pick(list), n = x && x.name;
    // 狙いを変える言葉（おしゃべりが「なし」でも効く）
    if (wolf && H.night() && !/\?|どう/.test(t)) {
        if (/やめよ|やめて|やめとこ|やめる|狙わな|別の人|ほかの人|他の人/.test(t)) {
            const now = x || H.target(me) || (c && H.target(c)), to = now && H.drop(me, now), r = to && (list.find(q => (H.target(q) || {}).id === to.id) || c);
            if (to && !quiet) { memo(room).follow = null; H.later(() => { const g = H.target(r); if (g && g.id === to.id) tell(H, r, line(room, r, 'wSwitch', { n: g.name })); }, 1700 + rnd() * 900); }
            if (to) return;
        } else if (x && /狙お|狙う|狙いた|狙って|ねらお|ねらう|襲お|襲う|襲って|おそお|噛も|かもう|噛む|食べよ|でいこ|にしよ/.test(t)) {
            const same = list.every(q => (H.target(q) || {}).id === x.id);
            if (H.aim(me, x, called)) { memo(room).follow = null; if (quiet) return; if (same) H.later(() => tell(H, c, line(room, c, 'wAlready', { n })), 1300 + rnd() * 900); else onFollow(H, me, x, called); return; }
        } else if (/賛成|それでいこ|それにしよ/.test(t) && !H.target(me) && c && H.target(c)) H.aim(me, H.target(c));   // CPUの案に「賛成！」→ 自分もその人を狙う
    }
    if (quiet) return;
    const say = fn => H.later(() => tell(H, c, fn()), 1300 + rnd() * 1300), L = (k, v) => line(room, c, k, v);
    if (/ありがと|助かる/.test(t)) return say(() => L('welcome'));
    if (/よろしく/.test(t)) return say(() => L('wHello'));
    if (wolf) {
        if (/やめ|やめて|ほか(の|に)|別の/.test(t)) return say(() => { const g = H.target(c); return H.night() && (!x || (g && g.id === x.id)) ? L('wChange') : L('ok'); });
        if (x && /狙|ねら|襲|おそ|噛|かも|食べ|いこう/.test(t) && !/っぽ/.test(t)) return say(() => { const g = H.target(c); return !H.night() ? L('wNight', { n }) : g && g.id === x.id ? L('wAlready', { n }) : L('wPress', { n }); });
        if (x && /投票|合わせ|入れ|吊/.test(t)) return say(() => L('wVote', { n }));
        if (/名乗る|名乗ろう|なりすま/.test(t) && !/名乗らない/.test(t)) return say(() => L('wFake'));
        if (/目立た|名乗らない|静かに/.test(t)) return say(() => L('ok'));
        if (/どうする|どうしよ|どう思|だれ|誰|まかせ|任せ|相談/.test(t)) return say(() => {
            if (H.night()) return wPlan(H, c) || L('wQuiet');
            const co = pick(alive(room).filter(p => !H.isWolf(p.role) && (room._claims || []).some(q => q.by === p.id && !q.fake))); return co ? L('wDay', { n: co.name }) : L('wQuiet');
        });
        if (/反対|だめ|ダメ/.test(t)) return say(() => L('wWhat'));
        if (x && /っぽ|かも|だと思|あやし|怪し/.test(t)) return say(() => L('wHint', { n }));
    } else {
        if (/どうする|どう思|だれ|誰/.test(t)) return say(() => opinion(H, c).text);
        if (x) return say(() => L('tName', { n }));
    }
    if (/賛成|了解|わかった|分かった|オッケ|ok|目立た|名乗|まかせ|任せ|反対/.test(t)) return say(() => L('ok'));
}
module.exports = { MODES, onDiscuss, onVote, onClaim, onCaught, onHuman, onNight, onFollow, onTeam, _t: { aimed, intent, mentioned, norm, think, W, rnd, pick, hash, line, memo, mode, speak, free, tell, wPlan, reading } };
