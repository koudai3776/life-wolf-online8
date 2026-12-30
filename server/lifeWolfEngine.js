'use strict';
const RoleWish = require('./roleWish.js');   // 🎯 役職の決め方
const Creator = require('./creator');   // 👑 制作者
const CreatorLw = require('./creatorLw');   // 👑 制作者の能力
const { modeOf: infoModeOf } = require('./roleList.js');   // 📋 役職の見せ方

/* ===== 30マスのボード定義（楕円配置・タイプのみ使用） ===== */
const SQUARES = [
  {idx:0,  type:'start',  label:'START'},
  {idx:1,  type:'work',   label:'仕事'},
  {idx:2,  type:'happen', label:'ハプニング'},
  {idx:3,  type:'work',   label:'仕事'},
  {idx:4,  type:'fate',   label:'ラッキー'},
  {idx:5,  type:'social', label:'社会'},
  {idx:6,  type:'bond',   label:'縁'},
  {idx:7,  type:'work',   label:'仕事'},
  {idx:8,  type:'happen', label:'ハプニング'},
  {idx:9,  type:'work',   label:'仕事'},
  {idx:10, type:'fate',   label:'ラッキー'},
  {idx:11, type:'work',   label:'仕事'},
  {idx:12, type:'social', label:'社会'},
  {idx:13, type:'bond',   label:'縁'},
  {idx:14, type:'work',   label:'仕事'},
  {idx:15, type:'happen', label:'ハプニング'},
  {idx:16, type:'work',   label:'仕事'},
  {idx:17, type:'fate',   label:'ラッキー'},
  {idx:18, type:'work',   label:'仕事'},
  {idx:19, type:'social', label:'社会'},
  {idx:20, type:'bond',   label:'縁'},
  {idx:21, type:'work',   label:'仕事'},
  {idx:22, type:'happen', label:'ハプニング'},
  {idx:23, type:'work',   label:'仕事'},
  {idx:24, type:'fate',   label:'ラッキー'},
  {idx:25, type:'social', label:'社会'},
  {idx:26, type:'bond',   label:'縁'},
  {idx:27, type:'work',   label:'仕事'},
  {idx:28, type:'happen', label:'ハプニング'},
  {idx:29, type:'goal',   label:'GOAL'},
];

/* ===== 役職定義 ===== */
const ROLES = {
  villager: {
    id          : 'villager',
    name        : '市民',
    team        : 'village',
    icon        : '👤',
    color       : '#55aaff',
    desc        : '平和な村人です。人狼を見つけて村を守りましょう！',
    ability     : null,
    abilityName : null,
    abilityDesc : null,
    cooldown    : 0,
  },
  werewolf: {
    id          : 'werewolf',
    name        : '人狼',
    team        : 'wolf',
    icon        : '🐺',
    color       : '#ee4444',
    desc        : '正体を隠しながら村人の資産を狙え！人狼仲間とは秘密裏に連携できる。',
    ability     : 'steal',
    abilityName : '暗殺',
    abilityDesc : '対象プレイヤーの資産の20%を奪う（2ラウンドCT）',
    cooldown    : 2,   // 脱落なし：CPU対戦で人狼が強すぎたので 1→2（76%→67%）
    resolveOrder: 2,
    lockable    : false,
  },
  seer: {
    id          : 'seer',
    name        : '占い師',
    team        : 'village',
    icon        : '🔮',
    color       : '#cc55ee',
    desc        : '星の導きで人々の本質を見抜く。能力で誰かが人狼かどうかを判定できる。',
    ability     : 'divine',
    abilityName : '占い',
    abilityDesc : '対象プレイヤーが人狼かどうかを占う（2ラウンドCT）',
    cooldown    : 2,
    resolveOrder: 3,
    lockable    : true,
  },
  detective: {
    id          : 'detective',
    name        : '探偵',
    team        : 'village',
    icon        : '🕵️',
    color       : '#ffcc33',
    desc        : '鋭い洞察力で真実を追う。能力で誰かの現在の資産を調査できる。',
    ability     : 'inspectAsset',
    abilityName : '調査',
    abilityDesc : '対象プレイヤーの現在の資産を調査する（CTなし）',
    cooldown    : 0,
    resolveOrder: 3,
    lockable    : true,
  },
  lawyer: {
    id          : 'lawyer',
    name        : '弁護士',
    team        : 'village',
    icon        : '⚖️',
    color       : '#66ccaa',
    desc        : '法の力で無実の人を守る。能力で誰かを罰則（投票）から守れる。',
    ability     : 'guardExecution',
    abilityName : '弁護',
    abilityDesc : '対象プレイヤーをこのラウンドの罰則（投票）から守る（2ラウンドCT）',
    cooldown    : 2,
    resolveOrder: 1,
    lockable    : false,
  },
  guard: {
    id          : 'guard',
    name        : '警備員',
    team        : 'village',
    icon        : '💂',
    color       : '#7799dd',
    desc        : '鍛えた身体で村を守る。能力で誰かを人狼の暗殺から守れる。',
    ability     : 'guardAssassination',
    abilityName : '護衛',
    abilityDesc : '対象プレイヤーをこのラウンドの暗殺から守る（2ラウンドCT）',
    cooldown    : 2,
    resolveOrder: 1,
    lockable    : false,
  },
  priest: {
    id          : 'priest',
    name        : '神父',
    team        : 'village',
    icon        : '⛪',
    color       : '#ddccaa',
    desc        : '罪人の声に耳を傾ける。罰則を受けたプレイヤーが人狼だったかどうかを、こっそり教えてもらえる。',
    ability     : null,
    abilityName : null,
    abilityDesc : null,
    cooldown    : 0,
  },
  scammer: {
    id          : 'scammer',
    name        : '詐欺師',
    team        : 'wolf',
    icon        : '🎭',
    color       : '#bb6688',
    desc        : '嘘で塗り固めた正体を隠す。能力を使うと、次に占われた際の結果を偽装できる。',
    ability     : 'disguise',
    abilityName : '偽装',
    abilityDesc : '自分自身に使用。次に占われた時、判定が「人狼ではない」に偽装される（2ラウンドCT・使うと消費）',
    cooldown    : 2,
    resolveOrder: 1,
    lockable    : true,
  },
  gambler: {
    id          : 'gambler',
    name        : 'ギャンブラー',
    team        : 'wolf',
    icon        : '🎰',
    color       : '#dd8833',
    desc        : '一攫千金を狙う勝負師。能力は大きなリターンとリスクが半々。',
    ability     : 'gamble',
    abilityName : '賭け',
    abilityDesc : '対象プレイヤーに勝負を仕掛ける。50%で相手の資産30%を奪い、50%で自分の資産15%を失う（2ラウンドCT）',
    lockable    : true,   // 選んだ瞬間に勝負する（結果の演出がフェーズ切替と重ならないように）
    cooldown    : 2,
    resolveOrder: 2,
  },
  // 🏥 医者（🔓 実績20個で解放）：脱落なしは「治療」、脱落ありは「蘇生」（buildElimRoles で差し替え）
  doctor: {
    id          : 'doctor',
    name        : '医者',
    team        : 'village',
    icon        : '🏥',
    color       : '#5ab0ff',
    desc        : '人々の暮らしを支える名医。ついてない仲間に手を差しのべよう。',
    ability     : 'treat',
    abilityName : '治療',
    abilityDesc : '1人を選び、前のラウンドから今までに罰則やマスのできごとで失ったお金の半分を取り戻してあげる（2ラウンドCT・自分には使えない）',
    cooldown    : 2,
    resolveOrder: 3,
    lockable    : true,
    unlock      : 20,
  },
  // 🚓 警察官（🔓 実績40個で解放）：張り込み。脱落なしは「お金を奪ったか」、脱落ありは「襲撃に参加したか」（buildElimRoles で差し替え）
  police: {
    id          : 'police',
    name        : '警察官',
    team        : 'village',
    icon        : '🚓',
    color       : '#4a7dff',
    desc        : '町の平和を守るおまわりさん。怪しい人を張り込みして、悪事の現場をおさえよう。',
    ability     : 'stakeout',
    abilityName : '張り込み',
    abilityDesc : '1人を張り込みして、その夜にその人が誰かのお金を奪おうとしたか（暗殺・スリ・賭け・寄生）を、夜明けにこっそり知る（2ラウンドCT）',
    cooldown    : 2,
    resolveOrder: 3,
    lockable    : false,
    unlock      : 40,
  },
  // 🐀 寄生虫（🔓 実績60個で解放）：人狼陣営だが襲撃には加わらない。取りついた人の収入の10%を2ラウンドもらう
  parasite: {
    id          : 'parasite',
    name        : '寄生虫',
    team        : 'wolf',
    icon        : '🐀',
    color       : '#8a9a3a',
    desc        : 'こっそり人に取りつき、その人の稼ぎを少しずつ吸い取る。人狼陣営だが、襲撃には加わらない。占いでは「人狼」と出る。',
    ability     : 'parasite',
    abilityName : '寄生',
    abilityDesc : '1人に取りつき、次の2ラウンドの間、その人がマスでもらうお金の10%を自分のものにする（取りつかれた人は少しだるくなるだけで、誰の仕業かはわからない）（2ラウンドCT）',
    cooldown    : 2,
    resolveOrder: 3,
    lockable    : true,
    unlock      : 60,
  },
  // 💰 成金キツネ（🔓 実績80個で解放）：第三陣営。能力なし。資産1位で勝利を横取りする
  richfox: {
    id          : 'richfox',
    name        : '成金キツネ',
    team        : 'fox',
    icon        : '💰',
    color       : '#ffc23a',
    desc        : 'お金がすべての成金ギツネ。ゲーム終了時に全員の中で資産1位（2位と10万円以上の差）なら、どの陣営が勝っていても勝利を横取りする。能力なし。占いでは「人狼ではない」と出る。',
    ability     : null,
    abilityName : null,
    abilityDesc : null,
    cooldown    : 0,
    unlock      : 80,
  },
  // 👑 制作者（実績100個。入れられる人・見え方は creator.js が決める）
  creator: {
    id          : 'creator',
    name        : '制作者',
    team        : 'creator',
    icon        : '👑',
    color       : '#ffd76a',
    desc        : 'この村を作った者。前科がいちばん少ない（同じ数でもよい）か、資産が1位なら、どの陣営が勝っていても、勝利はすべてあなたのもの。投票しない日の票をためて、まとめて使える。5ラウンドごとに1回、自分への票を消し、一度だけ、奪われたお金が全部もどってくる。',
    ability     : 'sight',
    abilityName : '千里眼',
    abilityDesc : '1人を選び、本当の役職を見破る（CTなし）',
    lockable    : true,   // 選んだ瞬間に結果が出る
    cooldown    : 0,
    resolveOrder: 3,
  },
  spy: {
    id          : 'spy',
    name        : 'スパイ',
    team        : 'wolf',
    icon        : '🕶️',
    color       : '#557799',
    desc        : '完璧な潜入工作員。占い師に占われても常に「人狼ではない」としか判定されない。',
    ability     : null,
    abilityName : null,
    abilityDesc : null,
    cooldown    : 0,
  },
};

/* ===== 脱落あり用の役職定義 =====
 * 脱落ありでは資産は「アイテムを買うためのもの」。奪う・探る能力を脱落ルールに合わせて差し替える。
 *  - 人狼陣営は毎ラウンド全員で1人を襲撃して脱落させる（襲撃自体は資産を奪わない）
 *  - 警備員は襲撃から守る（同じ人を2ラウンド連続では守れない）
 *  - 探偵は対象の持ち物を調査する
 *  それ以外（占い師・弁護士・詐欺師・ギャンブラー等）は脱落なしと共通。 */
function buildElimRoles() {
  const r = JSON.parse(JSON.stringify(ROLES));
  r.werewolf.ability     = 'attack';
  r.werewolf.abilityName = '襲撃';
  r.werewolf.abilityDesc = '人狼陣営全員で1人を選んで襲撃し、脱落させる（CTなし・警備員やお守りに阻止されると失敗）';
  r.werewolf.desc        = '正体を隠しながら村人を襲撃して脱落させろ！人狼仲間とは秘密裏に相談できる。';
  r.werewolf.cooldown    = 0;
  r.guard.ability        = 'guardAttack';
  r.guard.abilityName    = '護衛';
  r.guard.abilityDesc    = '対象プレイヤーを今夜の襲撃から守る（CTなし・同じ人は2ラウンド連続で守れない）';
  r.guard.desc           = '鍛えた身体で村を守る。能力で誰かを人狼の襲撃から守れる。';
  r.guard.cooldown       = 0;
  r.detective.ability     = 'inspectItems';
  r.detective.abilityName = '持ち物調査';
  r.detective.abilityDesc = '対象プレイヤーの持ち物バッグの中身を調査する（1ラウンドCT）';
  r.detective.desc        = '鋭い洞察力で真実を追う。能力で誰かの持ち物を調査できる。';
  r.detective.cooldown    = 1;
  r.lawyer.desc          = '法の力で無実の人を守る。能力で誰かを処刑（投票）から守れる。';
  r.lawyer.abilityDesc   = '対象プレイヤーをこのラウンドの処刑（投票）から守る（2ラウンドCT）';
  r.priest.desc          = '死者の声に耳を傾ける。処刑されたプレイヤーが人狼だったかどうかを、こっそり教えてもらえる。';
  r.doctor.ability       = 'revive';
  r.doctor.abilityName   = '蘇生';
  r.doctor.abilityDesc   = '脱落した人を1人、復活させる（ゲーム中に1回だけ・自分には使えない）';
  r.doctor.desc          = '人々の命を救う名医。倒れた仲間を、一度だけよみがえらせることができる。';
  r.doctor.cooldown      = 0;
  r.police.abilityDesc   = '1人を張り込みして、その夜にその人が人狼の襲撃に参加したか（寄生していたかも）を、夜明けにこっそり知る（2ラウンドCT）';
  r.richfox.desc         = 'お金がすべての成金ギツネ。最後まで生き残り、生き残った人の中で資産1位（2位と10万円以上の差）なら、どの陣営が勝っていても勝利を横取りする。能力なし。占いでは「人狼ではない」と出る。';
  r.creator.desc         = 'この村を作った者。村人陣営か人狼陣営が勝った時に生き残っていれば、勝利はすべてあなたのもの。投票しない日の票をためて、まとめて使える。襲われても一度だけよみがえり、一度だけ、自分への票を消せる。';
  return r;
}
const ELIM_ROLES = buildElimRoles();

/* ===== ホストが設定できるCT・奪う割合を反映した役職表を作る =====
 * CTを変えられるのは「能力を使う役職」のみ（0〜5）。説明文中のCT表記も合わせて書き換える。 */
const RICHFOX_LEAD = +(process.env.RICHFOX_LEAD || 100000);   // 💰 成金キツネの横取りに必要な、2位との差
const CT_ROLES = ['werewolf', 'seer', 'detective', 'lawyer', 'guard', 'scammer', 'gambler', 'doctor', 'police', 'parasite', 'creator'];
const STEAL_PCT_MIN = 5, STEAL_PCT_MAX = 40;
function clampInt(v, lo, hi, def) {
  const n = parseInt(v, 10);
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : def;
}
function buildRolesWithSettings(elim, ctSettings, stealPct) {
  const roles = JSON.parse(JSON.stringify(elim ? ELIM_ROLES : ROLES));
  CT_ROLES.forEach(id => {
    const def = roles[id];
    if (!def) return;
    if (ctSettings && ctSettings[id] !== undefined) def.cooldown = clampInt(ctSettings[id], 0, id === 'creator' ? 2 : 5, def.cooldown);
    if (def.abilityDesc) {
      const label = def.cooldown > 0 ? `${def.cooldown}ラウンドCT` : 'CTなし';
      def.abilityDesc = def.abilityDesc.replace(/\d+ラウンドCT|CTなし/, label);
    }
  });
  if (!elim && roles.werewolf.abilityDesc) {
    roles.werewolf.abilityDesc = roles.werewolf.abilityDesc.replace('20%', `${stealPct}%`);
  }
  return roles;
}

/* ===== ショップ・アイテム定義 =====
 * 能力フェーズ中に資産を使って購入できるアイテム。
 * needsTarget: true のものは対象プレイヤーを選んで購入する。
 * elimOnly   : true のものは「脱落あり」ルームでのみ購入できる。
 * phases     : 使えるフェーズ（サーバーでも判定する）
 * passive    : true のものは「使う」必要がなく、持っているだけで効果（効果が出た時に1個消える）。 */
const ITEMS = {
  binoculars: {
    id      : 'binoculars',
    name    : '双眼鏡',
    icon    : '🔭',
    price   : 500000,
    desc    : '指定した相手の役職を知ることができる',
    phases  : ['ability', 'council', 'voting', 'wolfAction'],
  },
  pickpocket: {
    id      : 'pickpocket',
    name    : 'スリ',
    icon    : '👛',
    price   : 200000,
    desc    : '指定した相手から資産の一部（15%）を盗む（相手が資産ロックを持っていると失敗する）',
    phases  : ['ability', 'council', 'voting', 'wolfAction'],
  },
  assetLock: {
    id      : 'assetLock',
    name    : '資産ロック',
    icon    : '🔒',
    price   : 150000,
    desc    : '持っているだけで効果：他人から受けるスリを1回無効化する（使うと消える）',
    passive : true,
  },
  charm: {
    id      : 'charm',
    name    : 'お守り',
    icon    : '🍀',
    price   : 400000,
    single  : true,   // 持てるのは1個まで（使ってなくなれば、また手に入る）
    desc    : '持っているだけで効果：処刑（罰則）か襲撃（暗殺）を1回だけ防ぐ。脱落あり：生還できる／脱落なし：罰則を受けない（前科も付かない）・暗殺で資産を奪われない',
    descByMode: { elim: '持っているだけで効果：処刑か人狼の襲撃を1回だけ防いで、生き残れる（持てるのは1個まで）', survive: '持っているだけで効果：罰則か暗殺を1回だけ防ぐ。罰則なら前科も付かず、暗殺なら資産を奪われない（持てるのは1個まで）' },   // モードごとの説明（ショップ・縁マスのプレゼントで使う）
    passive : true,
  },
  savingsPlan: {
    id      : 'savingsPlan',
    name    : '積立プラン',
    icon    : '💰',
    price   : 100000,
    desc    : '次に仕事マスに止まった時の収入を1.5倍にする',
    phases  : ['rolling', 'moving', 'event'],
  },
  voteBoost: {
    id      : 'voteBoost',
    name    : '票買収',
    icon    : '🗳️',
    price   : 250000,
    desc    : 'この投票で、自分の1票を2票分としてカウントする',
    phases  : ['voting'],
  },
  voteShield: {
    id      : 'voteShield',
    name    : '根回し',
    icon    : '🤝',
    price   : 250000,
    desc    : 'この投票で、自分への票を1票分減らす',
    phases  : ['voting'],
  },
  forgedPassport: {
    id      : 'forgedPassport',
    name    : '偽造パスポート',
    icon    : '🛂',
    price   : 350000,
    desc    : '持っているだけで効果：占いや双眼鏡で調べられても「市民（人狼ではない）」に見える（ごまかした時に1個消える・ごまかせるのは1ゲーム1回まで）',
    passive : true,
  },
};

/* ===== プレイヤー数別・役職リスト ===== */
function buildRoleList(count) {
  if (count <= 2) return ['werewolf', 'villager'].slice(0, count);
  if (count === 3) return ['werewolf', 'seer', 'villager'];
  if (count === 4) return ['werewolf', 'seer', 'villager', 'villager'];
  if (count === 5) return ['werewolf', 'seer', 'detective', 'villager', 'villager'];
  if (count === 6) return ['werewolf', 'werewolf', 'seer', 'detective', 'villager', 'villager'];
  if (count === 7) return ['werewolf', 'werewolf', 'seer', 'detective', 'villager', 'villager', 'villager'];
  return           ['werewolf', 'werewolf', 'seer', 'detective', 'villager', 'villager', 'villager', 'villager'];
}

/* ===== マスイベントテーブル（役職テーマ対応版） ===== */
const EVENTS = {

  /* 💰 仕事マス：資産が増えるイベントだけ（収入・臨時収入・幸運） */
  work: [
    { name:'昇給！',            desc:'頑張りが上司に認められました！',                 amount:+150000, icon:'🎉' },
    { name:'ボーナス支給！',    desc:'今年の業績は過去最高でした！',                   amount:+200000, icon:'💴' },
    { name:'副業成功！',        desc:'コツコツ積み上げた努力が実りました！',           amount:+100000, icon:'📈' },
    { name:'株式投資成功！',    desc:'読みが的中！大きな利益を得ました',               amount:+250000, icon:'📊' },
    { name:'臨時収入！',        desc:'思いがけないところから収入が！',                 amount:+80000,  icon:'💫' },
    { name:'特許取得！',        desc:'あなたの発明が社会に認められました！',           amount:+300000, icon:'💡' },
    { name:'フリーランス成功！',desc:'独立して大きな案件を獲得しました！',             amount:+180000, icon:'🖥️' },
    { name:'不動産収入！',      desc:'所有物件の家賃収入が入りました！',               amount:+120000, icon:'🏠' },
    { name:'宝くじ当選！',      desc:'奇跡！大当たりです！',                           amount:+300000, icon:'🎰' },
    { name:'拾得物のお礼！',    desc:'落とし物を届けたらお礼をもらいました',           amount:+30000,  icon:'🙏' },
    { name:'📨 謎の封筒！',     desc:'差出人不明の封筒に大金が！一体誰が送ってきた…？',amount:+200000,icon:'📨' },
    { name:'👀 謎の目撃情報！', desc:'夜に怪しい人物を目撃し通報…お礼金をもらった！', amount:+50000,  icon:'👀' },
    { name:'🗝️ 隠し財産発見！', desc:'屋根裏から古い財産が見つかりました！',          amount:+160000, icon:'🗝️' },
    { name:'🔍 調査を依頼された',desc:'ある人物から秘密の調査を依頼され報酬をもらった',amount:+80000, icon:'🔍' },
    { name:'🌈 大逆転！',       desc:'まさかの大当たり！人生何があるかわからない！',   amount:+500000, icon:'🌈' },
    { name:'🍀 幸運の風！',     desc:'幸運が舞い込んできました！',                     amount:+200000, icon:'🍀' },
    { name:'🎁 棚からぼたもち！',desc:'何もしていないのに大きな幸運が！',             amount:+150000, icon:'🎁' },
    { name:'🤝 運命の出会い',   desc:'人生を変えるような出会いがありました',           amount:+100000, icon:'🤝' },
    { name:'✨ 小さな幸せ',     desc:'少しだけ運が向いてきました',                     amount:+50000,  icon:'✨' },
    { name:'🌟 二重の幸運！',   desc:'連続して良いことが起きました！',                 amount:+250000, icon:'🌟' },
    { name:'親友からの贈り物',     desc:'困っていたら友人が助けてくれました！',           amount:+120000, icon:'🎁' },
    { name:'人脈で大成功',         desc:'紹介してもらった仕事がうまくいきました！',       amount:+180000, icon:'🤝' },
    { name:'恩人との出会い',       desc:'人生を変える出会いがありました！',               amount:+220000, icon:'✨' },
    { name:'紹介料が入った',       desc:'知人を紹介したお礼をもらいました',               amount:+90000,  icon:'💌' },
    { name:'ビジネスパートナー発見', desc:'頼もしい仲間が見つかりました！',               amount:+150000, icon:'🤝' },
  ],

  /* 🌍 社会マス：全員に影響するイベント */
  social: [
    { name:'好景気到来！',      desc:'景気上昇の波に全員が乗りました！',               amount:+120000, icon:'🌟', all:true },
    { name:'株価暴騰！',        desc:'株式市場が急騰！全員が潤います！',               amount:+150000, icon:'🚀', all:true },
    { name:'村の祭り！',        desc:'お祭り効果で商売繁盛！全員が恩恵を受けました！', amount:+80000,  icon:'🎊', all:true },
    { name:'新技術普及！',      desc:'社会が大きく発展！全員に利益が！',               amount:+100000, icon:'💻', all:true },
    { name:'豊作の年！',        desc:'今年は恵みの年でした！全員に恩恵！',             amount:+90000,  icon:'🌾', all:true },
    { name:'観光ブーム！',      desc:'地域が活性化し全員が潤いました！',               amount:+70000,  icon:'🗺️', all:true },
    { name:'不況…',             desc:'景気後退で全員の資産が減りました…',             amount:-100000, icon:'😰', all:true },
    { name:'増税…',             desc:'税率アップで全員の負担が増えました',             amount:-80000,  icon:'🏛️', all:true },
    { name:'自然災害…',         desc:'大規模災害が発生しました…全員が被害を受けました',amount:-150000, icon:'🌊', all:true },
    { name:'疫病の流行…',       desc:'村に病が広まりました…全員が影響を受けました',   amount:-120000, icon:'😷', all:true },
    { name:'物価高騰…',         desc:'生活費が急上昇…全員の資産が目減りします',       amount:-90000,  icon:'🛒', all:true },
  ],

  /* ❓ ハプニングマス：資産が減るイベントだけ（予想外の出費・事故・不運） */
  happen: [
    { name:'急な出費！',        desc:'予想外の出費が発生しました…',                   amount:-80000,  icon:'💀' },
    { name:'車が故障…',         desc:'愛車が壊れて修理費がかかりました…',             amount:-100000, icon:'🔧' },
    { name:'入院…',             desc:'体調を崩して入院しました…',                     amount:-120000, icon:'🏥' },
    { name:'詐欺被害！',        desc:'巧みな嘘に騙されてしまいました…悔しい！',       amount:-200000, icon:'😱' },
    { name:'財布を紛失…',       desc:'うっかり財布を落としてしまいました',             amount:-50000,  icon:'👛' },
    { name:'🌙 夜中に何者かが…',desc:'眠っている間に資産が消えていた…誰の仕業！？', amount:-150000, icon:'🌙' },
    { name:'🕵️ 情報が漏れた…', desc:'秘密を誰かに知られてしまった…痛手を受けた',   amount:-100000, icon:'🕵️' },
    { name:'💣 罠にはまった…',  desc:'誰かに仕掛けられた罠で損害を受けた！',         amount:-130000, icon:'💣' },
    { name:'失業…',             desc:'急に職を失ってしまいました…',                   amount:-200000, icon:'😢' },
    { name:'減給…',             desc:'業績不振で給料が大幅ダウン…',                   amount:-100000, icon:'📉' },
    { name:'取引失敗…',         desc:'大切な契約が破談になりました…',                 amount:-150000, icon:'💸' },
    { name:'残業続きで体調不良',desc:'無理がたたって医療費がかかりました',             amount:-80000,  icon:'🏥' },
    { name:'投資失敗…',         desc:'見立てが大きく外れてしまいました…',             amount:-180000, icon:'📉' },
    { name:'リストラ対象に…',   desc:'会社の都合で職を失いました…',                   amount:-130000, icon:'🗂️' },
    { name:'🍂 不運…',         desc:'ついてない一日でした…',                          amount:-50000,  icon:'🍂' },
    { name:'⚡ 天からの試練',   desc:'運命の悪戯…大きな損失です',                     amount:-300000, icon:'⚡' },
    { name:'💔 大損失…',       desc:'大きな損失を被りました…立て直せるか',            amount:-200000, icon:'💔' },
    { name:'💣 破産の危機！',   desc:'かなりの損失です…なんとか踏ん張れ！',           amount:-400000, icon:'💣' },
    { name:'同窓会で再会',         desc:'懐かしい仲間と思い出話に花が咲きました',         amount:-30000,  icon:'🍻' },
    { name:'結婚式のご祝儀',       desc:'友人の晴れ舞台にお祝いを包みました',             amount:-80000,  icon:'💐' },
    { name:'人間関係のもつれ',     desc:'ちょっとしたすれ違いで気まずい雰囲気に…',       amount:-60000,  icon:'😟' },
    { name:'飲み会続きで出費',     desc:'お付き合いが続いて財布が軽くなりました',         amount:-50000,  icon:'🍶' },
    { name:'裏切られた…',         desc:'信じていた人に裏切られてしまいました',           amount:-150000, icon:'💔' },
  ],

  /* 🍀 ラッキーマス：お金は動かず、もう一度サイコロを振れる（1手番に1回まで） */
  fate: [
    { name:'🍀 ラッキー！',       desc:'幸運の四つ葉を見つけた！もう一度サイコロを振れる！', amount:0, icon:'🍀', extraRoll:true },
    { name:'🌈 追い風が吹いた！', desc:'背中を押されるように前へ！もう一度サイコロを振れる！', amount:0, icon:'🌈', extraRoll:true },
    { name:'⭐ 流れ星に願いを',   desc:'願いが届いた！もう一度サイコロを振れる！',           amount:0, icon:'⭐', extraRoll:true },
    { name:'🎯 絶好調！',         desc:'今日はツイてる！もう一度サイコロを振れる！',         amount:0, icon:'🎯', extraRoll:true },
  ],

  start: [
    { name:'スタートに戻った！', desc:'ひとまず安全地帯。周回ボーナス！', amount:+100000, icon:'🏠' },
  ],
  goal: [
    { name:'ゴール通過！', desc:'おめでとう！ゴールボーナス獲得！', amount:+300000, icon:'⭐' },
  ],

  /* 🤝 縁マス：人とのつながりで、ショップのアイテムを1つ無料でもらえる（何をもらったかは本人だけが知る） */
  bond: [
    { name:'🎁 親友からのプレゼント', desc:'仲良しの友人がプレゼントをくれました！',       amount:0, icon:'🎁', gift:true },
    { name:'💝 お祝いの品が届いた',   desc:'日頃の感謝をこめて、お祝いの品が届きました！', amount:0, icon:'💝', gift:true },
    { name:'🤝 恩人からのお礼',       desc:'昔助けた人が、お礼の品を持ってきてくれました！', amount:0, icon:'🤝', gift:true },
    { name:'📦 差出人不明の小包',     desc:'玄関に小包が…中には役に立ちそうな物が！',       amount:0, icon:'📦', gift:true },
  ],
};

/** 9人目からの色（♾️ 人数制限解除の部屋）：使われていない色を、黄金角で色相をずらして作る */
function lwColorFor(i, used) {
  if (i < PLAYER_COLORS.length && !used.includes(PLAYER_COLORS[i])) return PLAYER_COLORS[i];
  const free = PLAYER_COLORS.find(c => !used.includes(c)); if (free) return free;
  for (let k = i; k < i + 400; k++) {
    const h = (k * 137.508 + 20) % 360, s = 0.68, l = k % 2 ? 0.62 : 0.55;
    const f = n => { const a = s * Math.min(l, 1 - l), kk = (n + h / 30) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(kk - 3, 9 - kk, 1)))).toString(16).padStart(2, '0'); };
    const c = '#' + f(0) + f(8) + f(4);
    if (!used.includes(c)) return c;
  }
  return '#888888';
}
const PLAYER_COLORS = [
  '#ee5555','#55aaff','#55ee88','#ffcc33',
  '#cc55ee','#ff8833','#55dddd','#ff66aa',
];

class LifeWolfRoom {
  constructor(id, host) {
    this.id                  = id;
    this.host                = host;
    this.players             = [];
    this.started             = false;
    this.phase               = 'lobby';
    this.currentTurn         = 0;
    this.round               = 0;
    this.elimination         = 'elim';  // 'elim'(脱落あり) | 'survive'(脱落なし)
    this.roles               = ELIM_ROLES; // 現在のルールで使う役職表（ゲーム開始時に脱落設定で確定）
    this.attackCT            = 0;       // 脱落あり：人狼陣営の襲撃クールタイム（ラウンド数）
    this.ctSettings          = {};      // ホスト設定：役職ごとのCT上書き（脱落設定ごとに別々の値が送られてくる）
    this.stealPct            = 10;      // 脱落なし：人狼の暗殺で奪う資産の割合（%・初期値10%）
    this._lastAttackRound    = -99;
    this.maxRounds           = 10;
    this._eliminationSeq     = 0;   // 脱落順カウンター（脱落ありモードで処刑された順に採番）
    this.votes               = {};
    this.teamChat            = 'night'; // 人狼陣営だけのチャット：'night'（人狼行動フェーズだけ）| 'always'（いつでも）
    this.dealMode            = 'random'; // 🎯 役職の決め方：'random' | 'wish' | 'self'
    this.cpuTalk             = 'normal'; // 💬 CPUのおしゃべり：'off' | 'normal' | 'many'
    this.voteMode            = 'open';  // 投票の公開：'open'（記名）| 'count'（票数のみ）
    this.ending              = true;    // 勝敗が決まった時のエンディングムービー（あり／なし）
    this._roleConfirmed      = new Set();
    this._roleRevealTimer    = null;
    this._eventTimer         = null;
  }

  _newPlayer(id, name, cpu, color, token) {
    return {
      id,
      name,
      cpu,
      color,
      token           : cpu ? null : (token || require('crypto').randomUUID()), // 切断からの復帰用（本人にだけ渡す）
      connected       : true,
      position        : 0,
      asset           : 1000000,
      alive           : true,
      role            : 'villager',
      abilityCooldown : 0,
      lastAction      : 'まだ行動していない',
      laps            : 0,
      // ショップアイテム用フラグ
      workBoostActive : false, // 積立プラン：次の仕事マス収入を1.5倍
      voteBoost       : false, // 票買収：次の投票で自分の票を+1
      voteShield      : false, // 根回し：次の投票で自分への票を-1
      itemPurchasesThisRound: 0, // ショップ購入回数（1ラウンド1回まで）
      inventory       : [], // 持ち物バッグ（購入済み・未使用のアイテムID一覧）
    };
  }

  addPlayer(id, name, cpu = false) {
    if (this.players.length >= (this.maxPlayers || 8)) return false;
    const color = lwColorFor(this.players.length, this.players.map(p => p.color));
    this.players.push(this._newPlayer(id, name, cpu, color));
    return true;
  }

  /** ゲーム終了後、メンバーとルール設定（脱落設定・時間・ラウンド数・CT・奪う割合）は残したまま、
   *  ゲーム中のデータ（資産・位置・役職・各種タイマーや途中状態）を初期化してロビーの状態に戻す */
  resetForNewGame() {
    this.players = this.players.filter(p => !p.quit)   // ゲームを抜けた人は部屋からも外す
      .map(p => Object.assign(this._newPlayer(p.id, p.name, p.cpu, p.color, p.token), { connected: p.connected !== false, cpuLevel: p.cpuLevel, avatar: p.avatar || '' }));
    const gen = (this._gen || 0) + 1;   // 進行中だった遅延処理を無効にするための世代番号
    Object.keys(this).forEach(k => { if (k.startsWith('_') && k !== '_lastStart') delete this[k]; });
    this._gen = gen;
    if (this.chosenRounds) this.maxRounds = this.chosenRounds;   // 脱落ありの内部用の上限（30）を、次の設定に残さない
    this.started          = false;
    this.phase            = 'lobby';
    this.currentTurn      = 0;
    this.round            = 0;
    this.attackCT         = 0;
    this._lastAttackRound = -99;
    this._eliminationSeq  = 0;
    this.votes            = {};
    this._roleConfirmed   = new Set();
    this._roleRevealTimer = null;
    this._eventTimer      = null;
  }

  /* ===== 役職をプールから配布（ホストが設定した構成で） ===== */
  assignRolesFromPool(pool) {
    this.stealPct = clampInt(this.stealPct, STEAL_PCT_MIN, STEAL_PCT_MAX, 10);
    this.roles = buildRolesWithSettings(this.elimination === 'elim', this.ctSettings, this.stealPct); // 脱落設定・CT設定で能力表を確定
    this.attackCT = this.elimination === 'elim' ? this.roles.werewolf.cooldown : 0;
    this._lastAttackRound = -99;
    const list = [];
    Object.keys(ROLES).filter(r => r !== 'villager').forEach(role => {
      const count = pool[role] || 0;
      for (let i = 0; i < count; i++) list.push(role);
    });
    while (list.length < this.players.length) list.push('villager');
    while (list.length > this.players.length) list.pop();
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    this.rolePool = pool; this._cr = null;
    const dealt = Creator.place(this, RoleWish.deal(this, list), pool);   // 🎯 希望を出す・自分で決める（ランダムの時は、そのまま） → 👑 制作者を入れた人に、制作者を
    RoleWish.settle(this, dealt);
    this.players.forEach((p, i) => {
      p.role                      = dealt[i] || 'villager';
      p.abilityCooldown           = 0;
      p.lastAction                = 'まだ行動していない';
      p.protectedFromExecution    = false;
      p.protectedFromAssassination= false;
      p.lastGuardTargetId         = null;
      p.lastGuardRound            = 0;
      p.disguiseActive            = false;
      p.workBoostActive           = false;
      p.voteBoost                 = false;
      p.voteShield                = false;
      p.itemPurchasesThisRound    = 0;
      p.inventory                 = [];
      // CPUの記憶（前のゲームの情報が新しいゲームに引き継がれないようにする）
      p._cpuKnownWolves           = null;
      p._cpuChecked                = null;
      p.stakeoutId = null; p.stakeoutRound = 0;            // 🚓 張り込み
      p.parasitedBy = null; p.parasiteThroughRound = 0;    // 🐀 取りつかれている
      p._robRound = 0; p._attackRound = 0; p._pickRound = 0; p._attacked = false;                 // 🚓 その夜にお金を奪おうとした／襲撃に参加した
    });
  }

  /** 🛡️ 警備員（脱落あり）：前のラウンドに守った人は、続けて守れない（1ラウンドでも守らなければ、また守れる） */
  lastGuardBlocks(actor, targetId) {
    return !!actor && actor.lastGuardTargetId === targetId && actor.lastGuardRound === this.round - 1;
  }

  /** 🐀 p に取りついている寄生虫（効き目が切れている・寄生虫が脱落していれば null） */
  parasiteOf(p) {
    if (!p || !p.parasitedBy || (p.parasiteThroughRound || 0) < this.round) return null;
    const h = this.players.find(q => q.id === p.parasitedBy);
    return h && h.role === 'parasite' && this.isActive(h) ? h : null;
  }

  /** 🚓 警察官の張り込みの結果（人狼行動フェーズのあとに呼ぶ）。[{ policeId, targetId, targetName, caught, kinds }] */
  stakeoutResults() {
    const out = [];
    this.players.forEach(pol => {
      if (pol.role !== 'police' || pol.stakeoutRound !== this.round || !pol.stakeoutId) return;
      pol.stakeoutRound = 0;
      if (!this.isActive(pol)) return;
      const t = this.players.find(q => q.id === pol.stakeoutId);
      if (!t) return;
      const kinds = [];
      if (this.elimination === 'elim') { if (t._attackRound === this.round) kinds.push('attack'); }
      else if (t._robRound === this.round && t.role !== 'parasite') kinds.push('rob');
      if (this.elimination !== 'elim' && t._pickRound === this.round) kinds.push('pick');   // スリ（村人陣営も使える）
      // 🐀 寄生：その夜に取りついた、または誰かに取りついたまま
      if (t.role === 'parasite' && (t._robRound === this.round || this.players.some(q => this.parasiteOf(q) === t))) kinds.push('parasite');
      out.push({ policeId: pol.id, targetId: t.id, targetName: t.name, caught: kinds.length > 0, kinds });
    });
    return out;
  }

  /** 💰 成金キツネが勝利を横取りするか。脱落あり：生き残っていて、生存者の中で資産1位／脱落なし：全員の中で資産1位。どちらも2位と10万円以上の差が必要 */
  richfoxWinner() {
    const pool = this.players.filter(p => !p.quit && (this.elimination === 'elim' ? p.alive : true));
    if (!pool.length) return null;
    const sorted = [...pool].sort((a, b) => b.asset - a.asset);
    const lead = sorted.length > 1 ? sorted[0].asset - sorted[1].asset : Infinity;
    return sorted[0].role === 'richfox' && lead >= RICHFOX_LEAD ? sorted[0] : null;   // 2位と RICHFOX_LEAD 円以上の差が必要
  }

  /* ===== 役職をランダム配布（プレイヤー数から自動計算） ===== */
  assignRoles() {
    const list = buildRoleList(this.players.length);
    // Fisher-Yates シャッフル
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    this.players.forEach((p, i) => {
      p.role           = list[i] || 'villager';
      p.abilityCooldown = 0;
      p.lastAction     = 'まだ行動していない';
    });
  }

  /* ===== 特定プレイヤーへの個人情報 ===== */
  privateInfo(playerId) {
    const p = this.players.find(q => q.id === playerId);
    if (!p) return null;
    const def = this.roles[p.role] || this.roles.villager;
    return {
      role            : p.role,
      roleName        : def.name,
      roleIcon        : def.icon,
      roleColor       : def.color,
      roleDesc        : def.desc,
      roleTeam        : def.team,
      abilityName     : def.abilityName,
      abilityDesc     : def.abilityDesc,
      abilityCooldown : p.abilityCooldown,
      asset           : p.asset,
    };
  }

  currentPlayer() {
    return this.players[this.currentTurn] || null;
  }

  rollDice() {
    return Math.floor(Math.random() * 6) + 1;
  }

  movePlayer(playerId, steps) {
    const p = this.players.find(q => q.id === playerId);
    if (!p) return null;
    const oldPos = p.position;
    const newPos = (p.position + steps) % 30;
    if (oldPos + steps >= 30) p.laps++;
    p.position   = newPos;
    const sq     = SQUARES[newPos];
    p.lastAction = `マス${newPos}（${sq.label}）に移動`;
    return { playerId, oldPos, newPos, steps, squareType: sq.type, squareLabel: sq.label };
  }

  processSquareEvent(squareType, playerId, opt = {}) {
    this._parasiteGain = null;
    // 🍀 ラッキーマス：この手番でもう一度振った後なら、さらにもう一度は振れない
    if (squareType === 'fate' && opt.extraUsed) {
      return { name:'🍀 ラッキー連続！', desc:'ツキが続いている！…でも、もう一度振れるのは1手番に1回まで', amount:0, icon:'🍀',
               extraRoll:false, luckyAgain:true, boosted:false, squareType, playerId, isAll:false };
    }
    const list = EVENTS[squareType];
    if (!list || list.length === 0) return null;
    const ev    = list[Math.floor(Math.random() * list.length)];
    const isAll = !!ev.all;
    let amount  = ev.amount;
    let boosted = false;
    let paycut  = false;

    if (isAll) {
      this.players.forEach(p => {
        if (p.alive) { const before = p.asset; p.asset = Math.max(0, p.asset + amount); if (p.asset < before) p.lossCur = (p.lossCur || 0) + (before - p.asset); }
      });
    } else {
      const p = this.players.find(q => q.id === playerId);
      if (p) {
        // 積立プラン：次の仕事マスの収入（プラスの時のみ）を1.5倍にする（1回消費）
        if (squareType === 'work' && p.workBoostActive && amount > 0) {
          amount  = Math.round(amount * 1.5);
          boosted = true;
          p.workBoostActive = false;
        }
        // 減給中（罰則2回目）：仕事マスの収入が半分・ハプニングマスで減る額が2倍
        if (this.isPaycut(p)) {
          if (squareType === 'work' && amount > 0)   { amount = Math.round(amount * 0.5); paycut = true; }
          if (squareType === 'happen' && amount < 0) { amount = amount * 2;               paycut = true; }
        }
        // 🐀 寄生虫に取りつかれている：もらうお金の10%を寄生虫に吸い取られる（医者の治療でも戻らない）
        const host = this.parasiteOf(p);
        if (host && amount > 0) {
          const cut = Math.round(amount * 0.1);
          amount -= cut; host.asset += cut;
          this._parasiteGain = { parasiteId: host.id, hostId: p.id, hostName: p.name, amount: cut };
        }
        const before = p.asset;
        p.asset = Math.max(0, p.asset + amount);
        if (p.asset < before) p.lossCur = (p.lossCur || 0) + (before - p.asset);   // 🏥 医者の治療で戻せるお金
      }
    }
    // 🤝 縁マス：ショップのアイテムを1つ無料でもらえる（ランダム・お金は動かない）
    let giftItem = null;
    if (ev.gift) {
      const p = this.players.find(q => q.id === playerId);
      const ids = Object.keys(ITEMS).filter(id => !this.holdsMax(p, id));   // もう持っているお守りは出ない（ほかのアイテムになる）
      const it  = ITEMS[ids[Math.floor(Math.random() * ids.length)]];
      if (p) {
        if (!Array.isArray(p.inventory)) p.inventory = [];
        p.inventory.push(it.id);
        giftItem = { id: it.id, name: it.name, icon: it.icon, desc: (it.descByMode && it.descByMode[this.elimination === 'survive' ? 'survive' : 'elim']) || it.desc };
      }
    }
    const drained = !!(this._parasiteGain && this._parasiteGain.hostId === playerId);
    return { ...ev, amount, boosted, paycut, squareType, playerId, isAll, giftItem, drained };
  }

  /* ===== 役職能力を使用 ===== */
  /* ===== ラウンド開始時に「処刑から守る」「暗殺から守る」の効果をリセット =====
     弁護士の弁護・警備員の護衛は、その回のラウンド限定の効果のため、
     新しいラウンドの能力フェーズが始まる前に必ずクリアする。 */
  resetRoundProtections() {
    this.players.forEach(p => {
      p.protectedFromExecution     = false;
      p.protectedFromAssassination = false;
      p.guardingId                 = null;   // このラウンドに護衛した相手（護衛成功の通知用）
      p.lawyerGuardingId           = null;   // このラウンドに弁護した相手（弁護成功の通知用）
    });
  }

  useAbility(actorId, targetId) {
    const actor = this.players.find(p => p.id === actorId);
    if (!actor || !actor.alive) return { error: 'invalid_actor' };
    if (this.isJailed(actor)) return { error: 'jailed' };
    const def = this.roles[actor.role] || this.roles.villager;
    if (!def.ability || def.ability === 'attack') return { error: 'no_ability' }; // 襲撃は resolveAttack で集計
    if (actor.abilityCooldown > 0) return { error: 'cooldown' };

    // 🏥 医者（脱落あり）：脱落した人を1人よみがえらせる（ゲーム中に1回だけ）
    if (def.ability === 'revive') {
      const t = this.players.find(p => p.id === targetId);
      if (actor.doctorUsed || !t || t.alive || t.quit || t.id === actor.id) return { error: 'invalid_target' };
      t.alive = true; t.eliminatedSeq = undefined;
      actor.doctorUsed = true;
      actor.lastAction = `蘇生を${t.name}に使用`;
      return { abilityName: def.abilityName, targetId, targetName: t.name, revived: true };
    }
    // 詐欺師の「偽装」は自分自身に使う特殊なアビリティ
    const selfTargetable = def.ability === 'disguise';
    const target = this.players.find(p => p.id === targetId);
    if (!target || !this.isActive(target)) return { error: 'invalid_target' };   // 脱落した人・抜けた人
    if (!selfTargetable && target.id === actor.id) return { error: 'invalid_target' };
    if (selfTargetable && target.id !== actor.id) return { error: 'invalid_target' };

    if (def.ability === 'guardAttack' && this.lastGuardBlocks(actor, target.id)) return { error: 'consecutive_guard' };

    // 能力フェーズ後（投票・人狼行動フェーズ）に使う能力は、同ラウンドのCT減算が済んだ後に使うので1ラウンド分上乗せし、
    // 「CT n = n ラウンド休む」をどの能力でも同じ意味にそろえる。
    const lateAbility = ['steal', 'guardAssassination', 'guardAttack', 'guardExecution'].includes(def.ability)
      || (def.ability === 'gamble' && this.elimination === 'survive');
    actor.abilityCooldown = def.cooldown > 0 && lateAbility ? def.cooldown + 1 : def.cooldown;
    let result = { abilityName: def.abilityName, targetId, targetName: target.name };
    if (def.ability === 'steal' || def.ability === 'gamble') actor._robRound = this.round;   // 🚓 警察官の張り込み用（お金を奪おうとした）

    if (def.ability === 'divine') {
      // スパイは常時、詐欺師は偽装発動中のみ「人狼ではない」と判定される（人狼ONLINEと同じ白黒判定）
      if (this.seenAsCitizen(target)) {
        result.isWolf = false;
      } else {
        result.isWolf = (this.roles[target.role] || this.roles.villager).team === 'wolf';
      }
    } else if (def.ability === 'sight') {
      Object.assign(result, this.creatorSight(target));   // 👑 千里眼
    } else if (def.ability === 'inspectItems') {
      result.revealItems = (target.inventory || []).map(id => {
        const it = ITEMS[id];
        return it ? { id, name: it.name, icon: it.icon } : { id, name: id, icon: '❔' };
      });
    } else if (def.ability === 'guardAttack') {
      target.protectedFromAssassination = true; // 襲撃・暗殺どちらの保護フラグも共通
      actor.lastGuardTargetId = target.id;
      actor.lastGuardRound = this.round;   // 守ったラウンド（前のラウンドに守った人だけ、続けて守れない）
      actor.guardingId = target.id;
      result.protected = true;
    } else if (def.ability === 'inspectAsset') {
      result.revealAsset = target.asset;
    } else if (def.ability === 'steal') {
      if (target.protectedFromAssassination) {
        result.blocked = true; // 警備員に護衛されていて失敗
      } else if (this.consumeItem(target, 'charm')) {
        // 脱落なし：お守りを持っていたので身代わりになり、資産を奪われない（お守りはここで1個消える）
        result.blocked = true;
        result.charm   = true;
      } else {
        const amount = Math.round(target.asset * this.stealPct / 100), back = this.creatorPayback(target, actor, amount);
        if (back !== null) { result.blocked = true; result.back = back; }   // 👑 お金がもどってきて、奪った側が同じ額を失う
        else {
          target.asset = Math.max(0, target.asset - amount);
          actor.asset += amount;
          result.amount = amount;
        }
      }
    } else if (def.ability === 'guardExecution') {
      target.protectedFromExecution = true;
      actor.lawyerGuardingId = target.id; // 処刑を阻止できたら本人に知らせるため
      result.protected = true;
    } else if (def.ability === 'guardAssassination') {
      target.protectedFromAssassination = true;
      actor.guardingId = target.id;
      result.protected = true;
    } else if (def.ability === 'treat') {
      // 🏥 医者（脱落なし）：前のラウンドから今までに失ったお金の半分を戻す
      const refund = Math.floor(((target.lossPrev || 0) + (target.lossCur || 0)) / 2);
      target.asset += refund; target.lossPrev = 0; target.lossCur = 0;
      result.refund = refund; result.treated = true;
    } else if (def.ability === 'stakeout') {
      // 🚓 警察官：張り込み（結果は人狼行動フェーズのあと、夜明けに出す）
      actor.stakeoutId = target.id; actor.stakeoutRound = this.round;
      result.stakeout = true;
    } else if (def.ability === 'parasite') {
      // 🐀 寄生虫：次の2ラウンド、取りついた人の収入の10%をもらう
      target.parasitedBy = actor.id; target.parasiteThroughRound = this.round + 2;
      actor._robRound = this.round;
      result.parasite = true; result.throughRound = this.round + 2;
    } else if (def.ability === 'disguise') {
      actor.disguiseActive = true;
      result.disguised = true;
    } else if (def.ability === 'gamble') {
      if (Math.random() < 0.5) {
        const amount = Math.round(target.asset * 0.3), back = this.creatorPayback(target, actor, amount);
        if (back !== null) { result.win = false; result.loss = result.back = back; }   // 👑 勝ったはずの賭けが、裏返る
        else {
          target.asset = Math.max(0, target.asset - amount);
          actor.asset += amount;
          result.amount = amount;
          result.win    = true;
        }
      } else {
        const loss = Math.round(actor.asset * 0.15);
        actor.asset = Math.max(0, actor.asset - loss);
        result.loss = loss;
        result.win  = false;
      }
    }
    actor.lastAction = `${def.abilityName}を${selfTargetable ? '自分' : target.name}に使用`;
    return result;
  }

  /* ===== ショップ：アイテム購入（能力フェーズ中、資産を消費して持ち物バッグに追加。効果はまだ発動しない） ===== */
  buyItem(actorId, itemId) {
    const actor = this.players.find(p => p.id === actorId);
    if (!actor || !this.isActive(actor)) return { error: 'invalid_actor' };
    if (this.isJailed(actor)) return { error: 'jailed' };
    const item = ITEMS[itemId];
    if (!item) return { error: 'invalid_item' };
    if (item.elimOnly && this.elimination !== 'elim') return { error: 'invalid_item' };
    if (this.holdsMax(actor, itemId)) return { error: 'already_owned' };
    if (actor.asset < item.price) return { error: 'insufficient_funds' };
    if ((actor.itemPurchasesThisRound || 0) >= 1) return { error: 'purchase_limit' };

    actor.asset = Math.max(0, actor.asset - item.price);
    actor.itemPurchasesThisRound = (actor.itemPurchasesThisRound || 0) + 1;
    actor.inventory = actor.inventory || [];
    actor.inventory.push(itemId);

    return {
      itemId, itemName: item.name, itemIcon: item.icon,
      asset: actor.asset, inventory: actor.inventory.slice(), purchased: true,
    };
  }

  /** 持てるのは1個までのアイテム（お守り）を、もう持っているか */
  holdsMax(p, itemId) {
    return !!(ITEMS[itemId] && ITEMS[itemId].single && p && (p.inventory || []).includes(itemId));
  }

  /** 持ち物に itemId があれば1個消費して true（お守り・資産ロックなど「持っているだけで効果」のアイテム用） */
  consumeItem(p, itemId) {
    if (!p || !Array.isArray(p.inventory)) return false;
    const i = p.inventory.indexOf(itemId);
    if (i === -1) return false;
    p.inventory.splice(i, 1);
    return true;
  }

  /* ===== 持ち物バッグ：アイテムを使用して効果を発動（アイテムごとに使えるフェーズが決まっている） ===== */
  useItem(actorId, itemId, targetId) {
    const actor = this.players.find(p => p.id === actorId);
    if (!actor || !this.isActive(actor)) return { error: 'invalid_actor' };
    const item = ITEMS[itemId];
    if (!item) return { error: 'invalid_item' };
    actor.inventory = actor.inventory || [];
    if (!item.passive && this.isJailed(actor)) return { error: 'jailed' };
    const idx = actor.inventory.indexOf(itemId);
    if (idx === -1) return { error: 'not_owned' };
    if (item.passive) return { error: 'passive_item' };                                  // 持っているだけで効果
    if (item.phases && !item.phases.includes(this.phase)) return { error: 'wrong_phase' };  // このフェーズでは使えない

    if (itemId === 'binoculars') {
      const target = this.players.find(p => p.id === targetId);
      if (!target || !this.isActive(target) || target.id === actor.id) {
        return { error: 'invalid_target' };
      }
      actor.inventory.splice(idx, 1);

      const result = {
        itemId, itemName: item.name, itemIcon: item.icon,
        targetId, targetName: target.name, inventory: actor.inventory.slice(),
      };
      // スパイは常時、詐欺師は偽装発動中のみ「市民」に見える（占い師と同じ仕様）
      if (target.role === 'creator' || this.seenAsCitizen(target)) {   // 👑 制作者も「市民」に見える
        result.revealRole     = this.roles.villager.name;
        result.revealRoleIcon = this.roles.villager.icon;
      } else {
        const tDef = this.roles[target.role] || this.roles.villager;
        result.revealRole     = tDef.name;
        result.revealRoleIcon = tDef.icon;
      }
      return result;
    }

    if (itemId === 'pickpocket') {
      const target = this.players.find(p => p.id === targetId);
      if (!target || !this.isActive(target) || target.id === actor.id) {
        return { error: 'invalid_target' };
      }
      actor.inventory.splice(idx, 1);
      actor._pickRound = this.round;   // 🚓 警察官の張り込み用（スリ）

      if (this.consumeItem(target, 'assetLock')) {
        // 相手が資産ロックを持っていて無効化された（資産ロックはここで1個消える）
        return {
          itemId, itemName: item.name, itemIcon: item.icon,
          targetId, targetName: target.name, asset: actor.asset,
          inventory: actor.inventory.slice(), blocked: true,
        };
      }
      const amount = Math.round(target.asset * 0.15);
      target.asset = Math.max(0, target.asset - amount);
      actor.asset += amount;
      return {
        itemId, itemName: item.name, itemIcon: item.icon,
        targetId, targetName: target.name, asset: actor.asset,
        inventory: actor.inventory.slice(), amount,
      };
    }

    if (itemId === 'savingsPlan') {
      actor.inventory.splice(idx, 1);
      actor.workBoostActive = true;
      return { itemId, itemName: item.name, itemIcon: item.icon, inventory: actor.inventory.slice(), selfEffect: true };
    }

    if (itemId === 'voteBoost') {
      actor.inventory.splice(idx, 1);
      actor.voteBoost = true;
      return { itemId, itemName: item.name, itemIcon: item.icon, inventory: actor.inventory.slice(), selfEffect: true };
    }

    if (itemId === 'voteShield') {
      actor.inventory.splice(idx, 1);
      actor.voteShield = true;
      return { itemId, itemName: item.name, itemIcon: item.icon, inventory: actor.inventory.slice(), selfEffect: true };
    }

    return { error: 'invalid_item' };
  }

  /* ===== 投票の集計（最多票・同数はランダム） =====
     票買収／根回しアイテムを使っていた場合はここで重み付けし、使用後は消費する。 */
  resolveVotes() { const r = this._resolveVotes(); this.creatorBank(); return r; }
  _resolveVotes() {
    const tally = {};
    const skippedIds = [];  // 「投票をスキップ」した人（未投票の人は数えない）
    Object.entries(this.votes || {}).forEach(([voterId, targetId]) => {
      if (!targetId) { skippedIds.push(voterId); return; }
      if (targetId === CreatorLw.SAVE) return;   // 👑 ためた：投票しなかったのと同じ
      const voter = this.players.find(p => p.id === voterId);
      const to = this.players.find(p => p.id === targetId);
      if (!to || !this.isActive(to)) return;   // 投票中に抜けた人への票は数えない
      const weight = this.voteBase(voter) + ((voter && voter.voteBoost) ? 1 : 0); // 票買収：自分の投票を+1
      tally[targetId] = (tally[targetId] || 0) + weight;
    });
    // 根回し：自分への投票を-1（0未満にはしない）
    this.players.forEach(p => {
      if (p.voteShield && tally[p.id]) {
        tally[p.id] = Math.max(0, tally[p.id] - 1);
      }
    });
    // 使用済みフラグを消費（1回限りの効果）
    this.players.forEach(p => { p.voteBoost = false; p.voteShield = false; });

    // 投票内訳（誰が誰に投票したか）を対象ごとにまとめる。人狼ONLINEと同一仕様。
    // 票数は票買収・根回しを反映した実際の票数（処刑の判定と同じ数）
    const voteMap = {};
    Object.entries(this.votes || {}).forEach(([fromId, toId]) => {
      const voter  = this.players.find(p => p.id === fromId);
      const target = this.players.find(p => p.id === toId);
      if (!voter || !target || !this.isActive(target)) return;
      if (!voteMap[target.id]) voteMap[target.id] = { targetName: target.name, voters: [] };
      const n = this.voteBase(voter);
      voteMap[target.id].voters.push(voter.name + (voter.cpu ? ' 🤖' : '') + (n > 1 ? `（${n}票）` : ''));
    });
    let vanish = null;   // 👑 加護で消えた票 { n, voters }
    const list = () => Object.entries(voteMap)
      .map(([tid, v]) => ({ targetName: v.targetName, voters: v.voters, count: tally[tid] || 0 }))
      .sort((a, b) => b.count - a.count);
    const skipped = skippedIds.map(id => this.players.find(p => p.id === id)).filter(Boolean)
      .map(p => p.name + (p.cpu ? ' 🤖' : ''));

    const decide = () => {
      const breakdown = list();
      const entries = Object.entries(tally).filter(([, c]) => c > 0);
      if (entries.length === 0) {
        if (!skipped.length && !breakdown.length && !vanish) return null;            // 誰も投票しなかった
        return { targetId: null, skipWin: skipped.length > 0, tally, breakdown, skipped };
      }
      const max = Math.max(...entries.map(([, c]) => c));
      // スキップも1つの選択肢：スキップの数が最多票と同じか多ければ、追放を見送る
      if (skipped.length > 0 && skipped.length >= max) {
        return { targetId: null, skipWin: true, tally, breakdown, skipped };
      }
      const top = entries.filter(([, c]) => c === max).map(([id]) => id);
      const targetId = top[Math.floor(Math.random() * top.length)];

      return { targetId, tally, breakdown, skipped };
    };
    let res = decide();
    if (res && res.targetId && this.creatorBless(res.targetId, tally[res.targetId])) {
      const id = res.targetId;
      vanish = { n: tally[id], voters: (voteMap[id] || { voters: [] }).voters };
      delete tally[id]; delete voteMap[id];
      res = Object.assign(decide(), { vanish });   // 2番目に票の多い人へ（いなければ見送り）
    }
    return res;
  }

  /* ===== 処刑処理（脱落設定によって挙動が変わる） ===== */
  /* ===== 脱落させる（処刑・襲撃共通） ===== */
  eliminatePlayer(playerId) {
    const p = this.players.find(q => q.id === playerId);
    if (!p || !p.alive) return null;
    p.alive = false;
    p.eliminatedSeq = ++this._eliminationSeq;
    return p;
  }

  /* ===== 脱落あり：人狼陣営が今ラウンド襲撃できるか（襲撃CT。0なら毎ラウンド可） ===== */
  canAttack() {
    return this.elimination === 'elim' && (this.round - this._lastAttackRound) > this.attackCT;
  }

  /* ===== 脱落あり：人狼陣営の襲撃投票を集計して実行 =====
     votes: { 人狼陣営メンバーID: 襲撃先ID }
     - 無効票（人狼陣営以外が投票・仲間への票・脱落済みへの票）は除外
     - 最多票の対象を襲撃。同数なら同数の中からランダム
     - 守られていれば失敗（誰も脱落しない）
     戻り値: { none:true } | { blocked:true, victim } | { victim } */
  resolveAttack(votes) {
    const isWolfTeam = p => (this.roles[p.role] || this.roles.villager).team === 'wolf';
    const tally = {};
    Object.entries(votes || {}).forEach(([voterId, targetId]) => {
      const voter  = this.players.find(p => p.id === voterId);
      const target = this.players.find(p => p.id === targetId);
      if (!voter || !voter.alive || !isWolfTeam(voter) || voter.role === 'parasite') return;   // 🐀 寄生虫は襲撃に加わらない
      if (!target || !target.alive || targetId === voterId) return;   // 仲間の人狼も、わざと襲える（人狼ONLINEと同じ。CPUは自分からは狙わない）
      tally[targetId] = (tally[targetId] || 0) + 1;
      voter._attackRound = this.round;   // 🚓 警察官の張り込み用（襲撃に参加した）
    });
    const entries = Object.entries(tally);
    if (!entries.length) return { none: true };
    const max  = Math.max(...entries.map(([, n]) => n));
    const tops = entries.filter(([, n]) => n === max).map(([id]) => id);
    const victimId = tops[Math.floor(Math.random() * tops.length)];
    const victim = this.players.find(p => p.id === victimId);
    this._lastAttackRound = this.round;
    if (victim.protectedFromAssassination) return { blocked: true, victim };
    if (this.consumeItem(victim, 'charm')) { // お守り：持っていれば襲撃を1回だけ防ぐ（誰が持っていたかは伏せる）
      return { blocked: true, charm: true, victim };
    }
    if (this.creatorReborn(victim)) return { blocked: true, reborn: true, victim };   // 👑 輪廻転生
    this.eliminatePlayer(victimId);
    victim._attacked = true;   // 🏥 CPUの医者が「襲撃で脱落した人」を優先してよみがえらせるため
    return { victim };
  }

  executePlayer(playerId) {
    const p = this.players.find(q => q.id === playerId);
    if (!p) return null;
    if (this.elimination === 'survive') {
      this._lastPenalty = this.applyPenalty(p);   // 脱落なし：罰則（前科が増えるほど重くなる）
    } else {
      this.eliminatePlayer(playerId); // 脱落順を記録（最終結果の順位付けに使用）
    }
    return p;
  }

  /* ===== 脱落なし：投票による罰則（前科の回数で重くなる） =====
     1回目：収監（今夜と次のラウンドは、サイコロ・能力・アイテム・ショップが使えない）
     2回目：減給（次の3ラウンドの間、仕事マスの収入が半分・ハプニングマスの減る額が2倍）
     3回目：取り調べ（持ち物を全員に公開して、全部没収）
     4回目：資産が半減
     5回目以降：毎回、資産の30% */
  applyPenalty(p) {
    p.convictions = (p.convictions || 0) + 1;
    const level = p.convictions;
    const pen = { level, convictions: level, playerId: p.id, playerName: p.name };
    if (level === 1) {
      p.jailedThroughRound = this.round + 1;
      Object.assign(pen, { kind: 'jail', title: '🚔 収監', text: '今夜と次のラウンドは、サイコロ・能力・アイテム・ショップが使えない' });
    } else if (level === 2) {
      p.paycutFromRound = this.round + 1; p.paycutThroughRound = this.round + 3;
      Object.assign(pen, { kind: 'paycut', title: '📉 減給', text: '次の3ラウンドの間、仕事マスの収入が半分・ハプニングマスで減る額が2倍' });
    } else if (level === 3) {
      const items = (p.inventory || []).map(id => ITEMS[id]).filter(Boolean).map(it => ({ id: it.id, name: it.name, icon: it.icon }));
      p.inventory = [];
      Object.assign(pen, { kind: 'seize', title: '🔍 取り調べ', text: items.length ? '持ち物を全員に公開して、全部没収' : '持ち物を調べたが、何も持っていなかった', items });
    } else {
      const rate = level === 4 ? 0.5 : 0.3;
      const lost = Math.floor(p.asset * rate);
      p.asset -= lost;
      p.lossCur = (p.lossCur || 0) + lost;   // 🏥 医者の治療で戻せるお金
      Object.assign(pen, { kind: level === 4 ? 'halve' : 'fine', title: level === 4 ? '💸 資産が半減' : '💸 罰金（資産の30%）', text: level === 4 ? '資産が半分になった' : '資産の30%を失った', lost, rate });
    }
    return pen;
  }
  /** 占い・双眼鏡で「市民（人狼ではない）」に見えるか。
   *  スパイは常に。詐欺師の偽装は発動中なら（1回で消費）。
   *  偽造パスポートは持っているだけで効果：人狼陣営が持っていて実際にごまかした時だけ1個消える（1人1ゲーム1回まで）
   *  （村人陣営はもともと「人狼ではない」と出るので消えない）。消えた時は _passportUsedBy に記録（持ち主に知らせるため） */
  seenAsCitizen(target) {
    if (!target) return false;
    if (target.role === 'spy') return true;
    if (target.disguiseActive) { target.disguiseActive = false; return true; }
    const wolf = (this.roles[target.role] || this.roles.villager).team === 'wolf';
    // ごまかせるのは1人1ゲーム1回まで（何個持っていても2回目からは効かない）
    if (wolf && !target.passportUsed && this.consumeItem(target, 'forgedPassport')) { target.passportUsed = true; this._passportUsedBy = target.id; return true; }
    return false;
  }

  /** 脱落なし：収監中か（収監された夜と、次のラウンドの間） */
  isJailed(p) { return this.elimination === 'survive' && !!p && (p.jailedThroughRound || 0) >= this.round; }
  /** 脱落なし：減給中か（罰則を受けた次のラウンドから3ラウンドの間。収監中と印が重ならないように、受けた夜はまだ始まらない） */
  isPaycut(p) { return this.elimination === 'survive' && !!p && (p.paycutThroughRound || 0) >= this.round && this.round >= (p.paycutFromRound || 0); }

  /* ===== プレイヤーが「活動中」かどうか（脱落設定により判定方法が異なる） =====
     elim    : 生存している（alive === true）
     survive : 誰も脱落しない（資産が0になってもリタイアせず、手番・能力・投票・ショップに参加できる） */
  isActive(p) {
    if (p.quit) return false;   // ゲームを抜けた人は以後なにもしない
    if (this.elimination === 'survive') return true;
    return p.alive;
  }

  /* ===== 早期決着判定（脱落ありのときのみ・ゲーム中に毎回チェック） =====
     脱落なしは誰も脱落しないため、ここでは判定しない（規定ラウンド終了時のみ判定）。
     - 人狼陣営（人狼・詐欺師・ギャンブラー・スパイ）が全滅した瞬間、村人陣営の勝利
     - 人狼陣営の生存人数が村人陣営の生存人数と同数以上になった瞬間、人狼陣営の勝利
       （同数以上＝以降の投票で村人側が数的に人狼を上回れなくなるため、その時点で決着とする）
     - 人狼陣営が一人もいない構成では陣営勝敗は発生しない
     条件を満たさなければ null を返す（＝プレイを続行） */
  checkEarlyWinner() {
    if (this.elimination !== 'elim') return null;

    const wolves = this.players.filter(p => (this.roles[p.role] || this.roles.villager).team === 'wolf');
    if (wolves.length === 0) return null;
    const aliveWolves  = wolves.filter(p => p.alive);
    const aliveVillage = this.players.filter(p => (this.roles[p.role] || this.roles.villager).team !== 'wolf' && p.alive);
    if (aliveWolves.length === 0) return { type: 'team', team: 'village', reason: 'wolf_wiped' };
    if (aliveWolves.length >= aliveVillage.length) return { type: 'team', team: 'wolf', reason: 'parity' };
    return null;
  }

  /* ===== 陣営別の資産平均（合計 ÷ 人数）＝人数差の影響を受けない指標 =====
     脱落あり：生存している陣営メンバーのみを対象に平均を取る
     脱落なし：誰も脱落しないため、陣営の全メンバーを対象に平均を取る */
  teamAssetAverages() {
    const wolves  = this.players.filter(p => (this.roles[p.role] || this.roles.villager).team === 'wolf');
    const village = this.players.filter(p => (this.roles[p.role] || this.roles.villager).team === 'village');   // 💰 成金キツネ（第三陣営）は入れない
    const pool    = arr => this.elimination === 'elim' ? arr.filter(p => p.alive) : arr;

    const wolvesPool  = pool(wolves);
    const villagePool = pool(village);
    const sum = arr => arr.reduce((s, p) => s + p.asset, 0);

    const wolfTotal    = sum(wolvesPool);
    const villageTotal = sum(villagePool);

    return {
      wolfTotal, villageTotal,
      wolfCount    : wolvesPool.length,
      villageCount : villagePool.length,
      wolfAvg      : wolvesPool.length  ? wolfTotal    / wolvesPool.length  : 0,
      villageAvg   : villagePool.length ? villageTotal / villagePool.length : 0,
    };
  }

  /* ===== 陣営勝利判定（規定ラウンド終了時＝脱落なしモード） =====
     陣営の資産平均（合計÷人数）を比較。人数が少ない陣営が不利にならないようにするため。
     同額の場合は引き分け（team: null）。人狼陣営が一人もいない構成では陣営勝敗は発生しない（null）。 */
  checkTeamRoundLimitWinner() {
    const wolves = this.players.filter(p => (this.roles[p.role] || this.roles.villager).team === 'wolf');
    if (wolves.length === 0) return null;

    const avgs = this.teamAssetAverages();
    if (avgs.wolfAvg === avgs.villageAvg) {
      return { type: 'team', team: null, reason: 'assetTie', ...avgs };
    }
    return {
      type   : 'team',
      team   : avgs.wolfAvg > avgs.villageAvg ? 'wolf' : 'village',
      reason : 'assetAverage',
      ...avgs,
    };
  }

  /* ===== ゲーム終了時の最終結果 =====
     脱落あり：生存者は資産降順で上位に並べ、脱落者は資産0表示で下位に。
              脱落者同士は「脱落が遅い人ほど上位」（＝最後まで粘った人が有利）。
     脱落なし：誰も脱落しないため、全員を資産降順で並べる（従来通り）。 */
  finalResults() {
    const mapped = this.players.map(p => {
      const def        = this.roles[p.role] || this.roles.villager;
      const eliminated = this.elimination === 'elim' && !p.alive;
      return {
        id: p.id, name: p.name, color: p.color, avatar: p.avatar || '', cpu: !!p.cpu,
        asset: eliminated ? 0 : p.asset,
        alive: p.alive, active: this.isActive(p),
        role: p.role, roleName: def.name, roleIcon: def.icon, team: def.team,
        eliminatedSeq: p.eliminatedSeq || 0,
      };
    });

    if (this.elimination !== 'elim') {
      return mapped.sort((a, b) => b.asset - a.asset);
    }

    const aliveList      = mapped.filter(p => p.alive).sort((a, b) => b.asset - a.asset);
    const eliminatedList = mapped.filter(p => !p.alive).sort((a, b) => b.eliminatedSeq - a.eliminatedSeq);
    return [...aliveList, ...eliminatedList];
  }

  nextTurn() {
    let next  = (this.currentTurn + 1) % this.players.length;
    let count = 0;
    // 脱落した人・ゲームを抜けた人の手番は飛ばす
    while (!this.isActive(this.players[next]) && count < this.players.length) {
      next = (next + 1) % this.players.length;
      count++;
    }
    const roundEnd = next <= this.currentTurn;
    this.currentTurn = next;
    if (roundEnd) {
      // ここではラウンド番号はまだ進めない（能力/会議/投票フェーズは「今終わったラウンド」の番号のまま行う）
      return { roundEnd: true, round: this.round };
    }
    return { roundEnd: false };
  }

  /** 投票フェーズが終わり、次のラウンドの移動フェーズを始める直前に呼ぶ。
   *  ここで初めてラウンド番号を1つ進める。 */
  advanceRound() {
    this.round++;
    // ショップのアイテム購入は1ラウンドにつき1回まで（新ラウンドでリセット）
    this.players.forEach(p => { p.itemPurchasesThisRound = 0; p.lossPrev = p.lossCur || 0; p.lossCur = 0; });   // 🏥 治療で戻せるのは「前のラウンドから今まで」の分
  }

  /* ===== currentTurn が非活動プレイヤー（脱落 / 資産0でリタイア）を指していたら、
     次の活動中プレイヤーまで進める =====
     nextTurn() は「今のターンの次」を計算する際に非活動プレイヤーを飛ばすが、
     ラウンドの節目（能力→会議→投票フェーズ）で誰かが新たに脱落した場合、
     既に確定していた次ラウンドの手番が脱落者を指したままになることがある。
     ラウンド開始直前に必ずこれを呼び、手番が有効なプレイヤーを指すことを保証する。
     全員が非活動な場合は何もしない（呼び出し側でゲーム終了処理が行われている想定）。 */
  advanceToActivePlayer() {
    let count = 0;
    while (!this.isActive(this.players[this.currentTurn]) && count < this.players.length) {
      this.currentTurn = (this.currentTurn + 1) % this.players.length;
      count++;
    }
  }

  /* 全員に見せる情報（役職・資産は隠す） */
  /** 📋 いまの設定カードの中身。構成を隠している部屋では、役職・デッキ名・CTを入れない（ホストは lw:getLobbyInfo で受け取る） */
  lobbyInfoShown() {
    const lb = this.lobbyInfo, mode = infoModeOf(this);
    if (!lb) return null;
    if (mode === 'full') { const ct = Object.assign({}, lb.ct); delete ct.creator; return Object.assign({}, lb, { rolePool: Creator.mask(this, null, lb.rolePool), ct }); }   // 👑 通信の中では、だれにでも「？？？」（実績100個の人の画面で、制作者と出す）
    const factions = {};
    if (mode === 'faction') Object.entries(lb.rolePool || {}).forEach(([id, n]) => { if (n > 0) { const t = (ROLES[id] || {}).team, k = t === 'wolf' || t === 'village' ? t : 'other'; factions[k] = (factions[k] || 0) + n; } });
    return { masked: true, rolePool: {}, ct: {}, label: '', stealPct: lb.stealPct, factions };
  }

  sanitize() {
    return {
      id          : this.id,
      host        : this.host,
      gameKey     : this._gameKey || null,       // 🏆 ゲームごとの番号（実績・戦績を1ゲームに1回だけ数えるため）
      ownerId     : this.ownerId || null,        // 部屋を作った人（ホストが移っても変わらない）
      leaderId    : this._leader || this.host,   // 👑 右上の「次へ進むボタン」を押せる人
      started     : this.started,
      phase       : this.phase,
      currentTurn : this.currentTurn,
      round       : this.round,
      elimination : this.elimination,
      maxRounds   : this.maxRounds,
      teamChat    : this.teamChat || 'night',
      cpuTalk     : this.cpuTalk || 'normal',
      dealMode    : RoleWish.shown(this),        // 🎯 役職の決め方：'random' | 'wish' | 'self'
      voteMode    : this.voteMode || 'open',
      ending      : this.ending !== false,
      timeConfig  : this.lwTimeConfig || { ability:60, council:90, vote:60, wolf:60 },
      unlimited   : !!this.unlimited, maxPlayers: this.maxPlayers || 8, hostAch: this.hostAch || 0,   // 🔓 ホストの解除した実績の数   // ♾️ 人数制限解除の部屋
      infoMode    : infoModeOf(this),            // 📋 役職の見せ方：'full' | 'faction' | 'hidden'
      lobbyInfo   : this.started ? undefined : this.lobbyInfoShown(),   // 📋 いまの設定カード（待合室だけ）
      players     : this.players.map(p => ({
        id       : p.id,
        name     : p.name,
        avatar   : p.avatar || '',
        cpu      : p.cpu,
        cpuLevel : p.cpu ? (p.cpuLevel || 'normal') : undefined,   // CPUの強さ：'easy' | 'normal' | 'hard'
        color    : p.color,
        position : p.position,
        alive    : p.alive,
        laps     : p.laps,
        offline  : p.connected === false,
        quit     : !!p.quit,
        convictions: p.convictions || 0,           // 脱落なし：前科（罰則を受けた回数）
        jailed     : this.isJailed(p),             // 脱落なし：収監中
        paycut     : this.isPaycut(p),             // 脱落なし：減給中
        // role / asset / lastAction は送らない
      })),
    };
  }
}

CreatorLw.install(LifeWolfRoom);
module.exports = { LifeWolfRoom, SQUARES, PLAYER_COLORS, ROLES, ELIM_ROLES, ITEMS, CT_ROLES };
