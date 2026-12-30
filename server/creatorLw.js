/* ════════════════════════════════════════════════════════════════
   👑 制作者の能力（LIFE WOLF）：投票権の継承・輪廻転生・加護・千里眼・勝ち方のルール
   ・LifeWolfRoom に足して使う（room.creatorOf() など）。だれに見せるかは server.js が決める
   ・脱落なしの輪廻転生は「奪われたお金が全部もどり、同じ額を奪った人からもらう」。加護は5ラウンドごと
════════════════════════════════════════════════════════════════ */
'use strict';
const SAVE = '*save';     // 「今日は投票しないで、ためる」を選んだ印（だれのidとも重ならない）
const LIVES = 1;          // 《輪廻転生》の回数（遊んで物足りなければ、ここを2に）
const BLESS_GAP = 5;      // 脱落なしの《加護》：使ってから、また使えるまでのラウンド数

const methods = {
    creatorOf() { return this.players.find(p => p.role === 'creator'); },
    creatorState() { return this._cr || (this._cr = { bank: 0, use: 1, lives: LIVES, blessAt: 0, seen: {}, erased: 0, back: 0, rebornAt: 0 }); },
    /** 今日使える票の数 */
    creatorVotes() { return this.creatorState().bank + 1; },
    /** 加護：いま使えるか／次に使えるラウンド（もう使えない時は null） */
    creatorBlessed() { return this.round >= this.creatorState().blessAt; },
    /** 使う票の数を決める */
    creatorUse(n) { const s = this.creatorState(); s.use = Math.max(1, Math.min(this.creatorVotes(), Math.floor(+n) || 1)); },
    /** その人の1回の投票の重さ（制作者は、使うと決めた数） */
    voteBase(p) { return p && p.role === 'creator' ? this.creatorState().use : 1; },
    /** 投票が終わったあと：使わなかった票を次へ。何もしなかった時・ためた時は全部、スキップした時は今日の1票だけなくなる */
    creatorBank() {
        const c = this.creatorOf(); if (!c || !this.isActive(c)) return;
        const s = this.creatorState(), v = (this.votes || {})[c.id];
        s.bank = v === undefined || v === SAVE ? s.bank + 1 : v ? s.bank + 1 - s.use : s.bank;
        s.use = 1;
    },
    /** 加護：この人が最多票で、弁護もお守りもない時に、票を消す（true）。お守りがあれば、先にお守りが身代わりになる */
    creatorBless(id, n) {
        const c = this.creatorOf(), s = this.creatorState();
        if (!c || c.id !== id || !this.creatorBlessed() || c.protectedFromExecution || (c.inventory || []).includes('charm')) return false;
        s.blessAt = this.elimination === 'survive' ? this.round + BLESS_GAP : Infinity; s.erased += n;
        return true;
    },
    /** 輪廻転生：まだ使えるなら true（同じ夜なら、何人に狙われても1回分） */
    creatorReborn(p) {
        if (!p || p.role !== 'creator') return false;
        const s = this.creatorState();
        if (s.rebornAt === this.round) return true;
        if (s.lives <= 0) return false;
        s.lives--; s.rebornAt = this.round; return true;
    },
    /** 脱落なし：お金を奪われそうになった時。もどった上に、同じ額を相手からもらう → もらった額（使えない時は null） */
    creatorPayback(target, actor, amount) {
        if (this.elimination !== 'survive' || amount <= 0 || !this.creatorReborn(target)) return null;
        const got = Math.min(actor.asset, amount);
        actor.asset -= got; target.asset += got; this.creatorState().back += got;
        return got;
    },
    /** 千里眼：本当の役職（変装・偽造パスポートは効かず、使われもしない） */
    creatorSight(target) {
        const d = this.roles[target.role] || this.roles.villager;
        this.creatorState().seen[target.id] = d.id || target.role;
        return { sight: true, role: d.id || target.role, roleName: d.name, roleIcon: d.icon, roleTeam: d.team };
    },
    /** 脱落なし：前科がいちばん少ないか（同じ数でもよい） */
    creatorClean(c) { const cv = p => p.convictions || 0; return cv(c) <= Math.min(...this.players.filter(p => !p.quit).map(cv)); },
    /** 勝利を横取りした制作者（いなければ null）
     *  脱落あり：最後に生き残っている／脱落なし：前科がいちばん少ない（同じ数でもよい）か、資産1位 */
    creatorWinner() {
        const c = this.creatorOf(); if (!c || c.quit) return null;
        if (this.elimination === 'elim') return c.alive ? c : null;
        return this.creatorClean(c) || c.asset >= Math.max(...this.players.filter(p => !p.quit).map(p => p.asset)) ? c : null;
    },
};
module.exports = { SAVE, LIVES, BLESS_GAP, install: C => Object.assign(C.prototype, methods) };
