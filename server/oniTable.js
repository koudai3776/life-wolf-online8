/* ════════════════════════════════════════════════════════════════
   👹 CPU「鬼」の強さの表（人狼ONLINE）：役職の構成ごとに測って決めた（人間1人の勝率が25〜30%に近くなるように）
   1つの構成に、[人間が村人側, 人間が人狼側, 人間が2人以上など] の3つ。それぞれ [p, du, sig, fl]
     p   … 人狼陣営が、うその名乗りを計画する割合        du … 味方の村人が「つよい」の考え方になる割合
     sig … 名乗った人への「なんとなくの信用」のばらつき   fl … 残りの人狼がこれより少なければ、先に妖狐をさがす（[a,b,k]：kの割合でa、ほかはb）
   表にない構成（自分で役職を選んだ時・大人数）は、いちばん似ている構成の値を使う
════════════════════════════════════════════════════════════════ */
'use strict';
const T = {
  'alpha1,angel1,cat1,fanatic1,fox1,guard1,joker1,medium1,seer2,villager1': [[1,0,0,1.6],[0.51,0.0,0.6,1.1],[0,0,0.6,0.8]],
  'alpha1,angel1,avenger1,cat1,fanatic1,fox1,guard1,joker1,medium1,seer2,villager1': [[1,0,0.6,1.6],[0.57,0.0,0.6,1.1],[0,0,0.6,1.6]],
  'alpha1,angel1,avenger1,cat1,fanatic1,fox1,guard1,joker1,knight1,medium1,seer2,villager1': [[0,0,0.6,1.6],[1,0,0.6,1.6],[0,0,0.6,1.6]],
  'alpha1,angel1,cat1,fanatic1,fox1,guard1,joker1,knight1,medium1,seer2,shared2,villager1': [[1,0,0.6,1.6],[0.26,0.0,0.6,1.1],[0,0,0.6,1.6]],
  'alpha1,angel1,avenger1,cat1,fanatic1,fox1,guard1,joker1,knight1,medium1,seer2,shared2,villager1': [[1,0,0,1.6],[1,0,0.6,1.6],[1,0,0.6,1.6]],
  'apothecary1,mayor1,seer1,tatari1,villager3,wolf1': [[1,0,0.6,1.6],[0.22,0.0,0.6,1.6],[0.61,0.0,0.6,1.6]],
  'apothecary1,mayor1,seer1,tatari1,villager4,wolf1': [[1,0,0.6,1.6],[0.35,0.0,0.6,1.6],[0.59,0.0,0.6,1.6]],
  'apothecary1,knight1,mayor1,seer1,tatari1,villager4,wolf1': [[1,0,0.6,1.6],[0.21,0.0,0.6,1.6],[0.55,0.0,0.6,1.6]],
  'apothecary1,mayor1,medium1,seer1,tatari1,villager5,wolf1': [[0,1,0.6,1.6],[1,0,0.6,1.6],[1,0,0.6,1.6]],
  'apothecary1,madman1,mayor1,medium1,seer1,tatari1,villager5,wolf1': [[1.0,0.58,0.6,1.6],[0.23,0.0,0.6,1.6],[0.56,0.0,0.6,1.6]],
  'apothecary1,mayor1,medium1,seer1,tatari1,villager7,wolf1': [[0,1,0.6,1.6],[0.54,0.0,0.6,1.6],[1,0,0.6,1.6]],
  'apothecary1,madman1,mayor1,medium1,seer1,tatari1,villager7,wolf1': [[1,0,0.6,1.6],[0.19,0.0,0.6,1.6],[0.48,0.0,0.6,1.6]],
  'apothecary1,mayor1,medium1,seer1,tatari1,villager9,wolf1': [[1,0,0,1.6],[0.37,0.0,0.6,1.6],[0.85,0.0,0.6,1.6]],
  'seer1,villager2,wolf1': [[1,0,0,1.6],[1,0,0.6,1.6],[1,0,0.6,1.6]],
  'madman1,seer1,villager2,wolf1': [[1,0,0.6,1.6],[0.1,0.0,0.6,1.6],[1,0,0.6,1.6]],
  'guard1,seer1,villager2,wolf2': [[0.84,0.0,0.6,1.6],[0.07,0.0,0.6,1.6],[0.42,0.0,0.6,1.6]],
  'guard1,seer1,villager3,wolf2': [[0.88,0.0,0.6,1.6],[0.22,0.0,0.6,1.6],[0.48,0.0,0.6,1.6]],
  'guard1,seer1,villager4,wolf2': [[0.92,0.0,0.6,1.6],[0.29,0.0,0.6,1.6],[0.58,0.0,0.6,1.6]],
  'guard1,seer1,villager5,wolf2': [[1,0,0.6,1.6],[0.34,0.0,0.6,1.6],[0.62,0.0,0.6,1.6]],
  'guard1,seer1,villager6,wolf2': [[0.93,0.0,0.6,1.6],[0.27,0.0,0.6,1.6],[0.57,0.0,0.6,1.6]],
  'guard1,seer1,villager7,wolf2': [[0.96,0.0,0.6,1.6],[0.35,0.0,0.6,1.6],[0.59,0.0,0.6,1.6]],
  'guard1,seer1,villager8,wolf2': [[1,0,0,1.6],[0.3,0.0,0.6,1.6],[0.71,0.0,0.6,1.6]],
  'guard1,seer1,villager9,wolf2': [[1,1,0.6,1.6],[0,0,0.6,1.6],[1,0,0.6,1.6]],
  'guard1,seer1,villager10,wolf2': [[1,1,0.6,1.6],[0,0,0.6,1.6],[1,0,0.6,1.6]],
  'guard1,seer1,villager11,wolf2': [[1,1,0.6,1.6],[0,0,0.6,1.6],[1,0,0.6,1.6]],
  'fox1,guard1,seer1,villager5,wolf2': [[0,0,0.6,1.6],[0,0,0.6,[1.1,0.8,0.5]],[0,0,0.6,0.8]],
  'fox1,guard1,seer1,villager6,wolf2': [[0.18,0.0,0.6,1.6],[0,0,0.6,[1.1,0.8,0.59]],[0,0,0.6,1.1]],
  'fox1,guard1,medium1,seer1,villager6,wolf2': [[0.4,0.0,0.6,1.1],[0,0,0.6,[1.1,0.8,0.4]],[0,0,0.6,1.1]],
  'fox1,guard1,medium1,seer1,shared2,villager5,wolf2': [[0.52,0.0,0.6,1.1],[0,0,0.6,[1.1,0.8,0.5]],[0.05,0.0,0.6,1.1]],
  'fox1,guard1,medium1,seer1,shared2,villager6,wolf2': [[1,0,0.6,2.5],[0,0,0.6,[1.1,0.8,0.56]],[0,0,0.6,1.1]],
  'fox1,guard1,medium1,seer1,shared2,villager7,wolf2': [[1,0,0.6,2.5],[0,0,0.6,[1.1,0.8,0.46]],[0,0,0.6,1.6]],
  'apothecary1,guard1,lover2,seer1,vampire2,villager1,wolf2': [[0.46,0.0,0.6,1.6],[0.29,0.0,0.6,1.6],[0.26,0.0,0.6,1.6]],
  'apothecary1,guard1,lover2,seer1,vampire2,villager2,wolf2': [[1,0,0,1.6],[0.48,0.0,0.6,1.6],[0.57,0.0,0.6,1.6]],
  'apothecary1,guard1,lover2,seer1,vampire2,villager3,wolf2': [[0,0,0.6,1.6],[1,0,0.6,1.6],[1,0,0.6,1.6]],
  'apothecary1,guard1,lover2,seer1,vampire2,villager4,wolf2': [[0,0,0.6,1.6],[1,0,0.6,1.6],[1,0,0.6,1.6]],
  'apothecary1,guard1,lover2,seer1,vampire2,villager5,wolf2': [[0,1,0.6,1.6],[1,0,0.6,1.6],[0,0,0.6,1.6]],
  'apothecary1,guard1,lover2,seer1,vampire2,villager6,wolf2': [[1,1,0.6,1.6],[1,0,0.6,1.6],[0,0,0.6,1.6]],
  'madman1,villager1,wolf1': [[1,0,0.6,1.6],[0,0,0.6,1.6],[0.12,0.0,0.6,1.6]],
  'guard1,madman1,villager1,wolf1': [[1,0,0.6,1.6],[0,0,0.6,1.6],[0,0,0.6,1.6]],
  'madman1,medium1,seer1,villager2,wolf1': [[1,0,0.6,1.6],[0,0,0.6,1.6],[0.42,0.0,0.6,1.6]],
  'guard1,madman2,medium1,seer1,villager1,wolf1': [[1,0,0.6,1.6],[0,0,0.6,1.6],[0.67,0.0,0.6,1.6]],
  'guard2,madman1,medium1,seer1,villager1,wolf2': [[0.81,0.0,0.6,1.6],[0.19,0.0,0.6,1.6],[0.44,0.0,0.6,1.6]],
  'guard1,madman1,medium1,seer1,shared2,villager1,wolf2': [[0.96,0.0,0.6,1.6],[0.21,0.0,0.6,1.6],[0.54,0.0,0.6,1.6]],
  'guard1,madman1,medium1,seer1,villager4,wolf2': [[1,0,0.6,1.6],[0.28,0.0,0.6,1.6],[0.59,0.0,0.6,1.6]],
  'guard1,madman1,medium1,seer1,villager5,wolf2': [[1,1,0.6,1.6],[0.52,0.0,0.6,1.6],[0.86,0.0,0.6,1.6]],
  'guard1,madman1,medium1,seer1,shared2,villager4,wolf2': [[1,0,0,1.6],[0.31,0.0,0.6,1.6],[0.59,0.0,0.6,1.6]],
  'guard1,madman1,medium1,seer1,shared2,villager5,wolf2': [[1,0,0,1.6],[0.2,0.0,0.6,1.6],[0.59,0.0,0.6,1.6]],
  'guard1,madman1,medium1,seer1,shared2,villager6,wolf2': [[1,0,0,1.6],[0.3,0.0,0.6,1.6],[0.58,0.0,0.6,1.6]],
  'guard1,madman1,medium1,seer1,shared2,villager7,wolf2': [[1,0,0.6,1.6],[0.43,0.0,0.6,1.6],[0.58,0.0,0.6,1.6]]
};
const parse = k => Object.fromEntries(k.split(',').map(x => x.match(/^(\D+)(\d+)$/).slice(1)).map(([a, b]) => [a, +b]));
const W = ['wolf', 'alpha', 'pup', 'tatari'], M = ['madman', 'fanatic'], sum = (p, l) => l.reduce((a, r) => a + (+p[r] || 0), 0), all = p => Object.values(p).reduce((a, b) => a + (+b || 0), 0);
const LIST = Object.keys(T).map(k => [parse(k), T[k]]);
/** 構成の似ていなさ：狂人・霊媒師・妖狐がいるかが大事。次に人数と人狼の数 */
function far(a, b) {
    const has = (p, l) => sum(p, l) > 0;
    return (has(a, M) !== has(b, M)) * 4 + (has(a, ['medium']) !== has(b, ['medium'])) * 4 + (has(a, ['fox']) !== has(b, ['fox'])) * 8 + (has(a, ['vampire', 'lover']) !== has(b, ['vampire', 'lover'])) * 3 + (has(a, ['joker', 'angel']) !== has(b, ['joker', 'angel'])) * 2
        + Math.abs(all(a) - all(b)) * .6 + Math.abs(sum(a, W) - sum(b, W)) * 1.5 + Math.abs(sum(a, ['seer', 'guard']) - sum(b, ['seer', 'guard'])) * .5;
}
function pick(pool, n, side) {
    const key = Object.keys(pool).filter(k => +pool[k] > 0).sort().map(k => k + pool[k]).join(',');
    const hit = T[key], row = hit || LIST.map(([p, v]) => [far(pool, p), v]).sort((a, b) => a[0] - b[0])[0][1], [p, du, sig, fl] = row[side === 'village' ? 0 : side === 'wolf' ? 1 : 2];
    if (!hit) return { p: side === 'village' ? .5 : side === 'wolf' ? .2 : .5, du: 0, sig: .6, fl: 1.6 * 1 };
    return { p, du, sig, fl: Array.isArray(fl) ? (Math.random() < fl[2] ? fl[0] : fl[1]) : fl };
}
module.exports = { pick, T };
