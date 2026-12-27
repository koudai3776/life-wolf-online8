/* ════════════════════════════════════════════════════════════════
   ⚖️ 人数ごとのスタンダードの構成 ── 人狼ONLINE・LIFE WOLF 共通（画面とサーバーの両方がここを見る）
   CPU（ふつう）どうしを人数ごとに数百〜1500回対戦させて、人狼陣営の勝率が 45〜55% に近くなるように決めた
   ・Balance.ww(n)        … 人狼ONLINE の役職（村人も入れて n 人ぴったり）
   ・Balance.lw(n, mode, rounds)  … ライフウルフの { pool: 役職, ct: 人狼のCT, steal: 奪う割合（脱落なし） }
   使う役職は、実績なしで最初から使えるものだけにする。いつもの役職（霊媒師・共有者・弁護士など）は、勝率が少しずれても残す
════════════════════════════════════════════════════════════════ */
(function (root, make) {
  const B = make();
  if (typeof module === 'object' && module.exports) module.exports = B; else root.Balance = B;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const fill = (p, n) => {
    const o = {}; let s = 0;
    Object.entries(p).forEach(([k, v]) => { if (v > 0) { o[k] = v; s += v; } });
    if (n > s) o.villager = n - s;
    return o;
  };

  const WW = {
    1: { wolf: 1 }, 2: { wolf: 1 },   // 3人そろうまでの表示用（役職が人数より多くならないように）
    3: { wolf: 1, madman: 1 },   // 占い師がいると、すぐ見つかって村人が8割以上勝つ
    4: { wolf: 1, madman: 1, guard: 1 },
    5: { wolf: 1, madman: 1, seer: 1 },
    6: { wolf: 1, madman: 1, seer: 1, medium: 1 },
    7: { wolf: 1, madman: 2, seer: 1, guard: 1, medium: 1 },
    8: { wolf: 2, madman: 1, seer: 1, guard: 2, medium: 1 },   // 村人が必ず1人は入るようにする（どの人数も同じ）
    9: { wolf: 2, madman: 1, seer: 1, guard: 1, medium: 1, shared: 2 },
  };
  /* 処刑は1日1人なので、人狼を人数に合わせて増やすと人狼が勝ちすぎる。大人数でも人狼は少しずつしか増やさない */
  function ww(n) {
    if (n <= 9) return fill(WW[Math.max(1, n)], n);
    if (n <= 26) return fill({ wolf: 2, madman: 1, seer: 1, guard: 1, medium: 1, shared: n >= 12 ? 2 : 0 }, n);
    if (n < 90) return fill({ wolf: 3, seer: 4, guard: 4, medium: 2, shared: 4 }, n);   // 人狼3人の分、見抜く側と守る側を増やして狂人を外す
    if (n < 150) return fill({ wolf: 4, seer: 6, guard: 6, medium: 3, shared: 6 }, n);
    return fill({ wolf: 5, madman: 2, seer: 8, guard: 8, medium: 4, shared: 8 }, n);
  }

  /* 脱落なしの奪う割合：長いほど罰則がたまって人狼が苦しくなるので、割合を上げる。表にないラウンド数は、一番近い列を使う */
  const STEAL_ROUNDS = [5, 10, 15, 20, 25, 30];
  const STEAL = {
    4: [10, 25, 30, 30, 35, 40],
    5: [10, 25, 30, 35, 40, 40],
    6: [10, 25, 35, 40, 40, 40],
    7: [ 5,  5,  5, 10, 15, 20],
    8: [ 5,  5,  5, 10, 15, 20],
  };
  function stealFor(n, rounds) {
    if (n > 8) return 5;   // 9人以上は、ラウンド数ではまだ変えない
    const r = rounds || 10;
    let k = 0;
    STEAL_ROUNDS.forEach((v, i) => { if (Math.abs(v - r) < Math.abs(STEAL_ROUNDS[k] - r)) k = i; });
    return STEAL[Math.max(4, n)][k];
  }

  function lw(n, mode, rounds) {
    if (mode === 'survive') {
      const steal = stealFor(n, rounds);
      // 4〜6人は人狼1人で強め（毎ラウンド襲える）、7人からは2人で弱め（CT2・奪う割合も低い）
      if (n <= 6) return { pool: fill({ werewolf: 1, seer: n >= 4 ? 1 : 0, detective: n >= 5 ? 1 : 0 }, n), ct: 0, steal: n <= 3 ? Math.max(5, steal - 10) : steal };
      if (n <= 8) return { pool: fill({ werewolf: 2, seer: 1, detective: 1, guard: 1, lawyer: n >= 8 ? 1 : 0 }, n), ct: 2, steal };
      return { pool: fill({ werewolf: 2, seer: Math.ceil(n / 10), detective: Math.ceil(n / 12), guard: Math.ceil(n / 12), lawyer: Math.ceil(n / 16), priest: n >= 11 ? Math.ceil(n / 15) : 0 }, n), ct: 2, steal };   // 大人数は人狼が見つかりにくいので、神父を足す
    }
    const r = (pool, ct) => ({ pool: fill(pool, n), ct: ct || 0, steal: 10 });
    if (n <= 3) return r({ werewolf: 1 });
    if (n === 4) return r({ werewolf: 1, seer: 1, guard: 1 });
    if (n <= 6) return r({ werewolf: 1, seer: 1, detective: 1 });
    if (n === 7) return r({ werewolf: 2, seer: 1, detective: 1, guard: 1, lawyer: 1 }, 2);   // 人狼2人は強いので、襲撃を減らす
    if (n === 8) return r({ werewolf: 2, seer: 1, detective: 1, guard: 1, lawyer: 1 }, 1);
    if (n <= 10) return r({ werewolf: 2, seer: 1, detective: 1, guard: 1, lawyer: 1 });
    if (n === 11) return r({ werewolf: 3, seer: 1, detective: 1, guard: 1, lawyer: 1 }, 1);
    if (n <= 15) return r({ werewolf: 3, seer: 2, detective: 1, guard: 2, lawyer: 1 });
    return r({ werewolf: n >= 29 ? 8 : n >= 25 ? 7 : Math.floor((n + 1) / 4), seer: Math.ceil(n / 10), detective: Math.ceil(n / 12), guard: Math.ceil(n / 12) + (n >= 25 && n < 29 ? 1 : 0), lawyer: Math.ceil(n / 16) });
  }
  return { ww, lw, stealFor };
});
