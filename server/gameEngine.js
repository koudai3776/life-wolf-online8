const Creator = require('./creator');
const SAVE = '*save';        // 👑 「今日は投票しないで、ためる」を選んだ印（だれのidとも重ならない）
const CREATOR_LIVES = 1;     // 👑 《輪廻転生》で復活できる回数（遊んで物足りなければ、ここを2に）
const Balance = require('../public/common/balance.js');   // 人数ごとの役職の構成
const RoleWish = require('./roleWish.js');

class GameEngine {
    constructor(room) {
        this.room  = room;
        this.phase = "waiting";
        this.round = 0;
        this.votes = {};
        this.nightActions = { attackVotes:{}, protectVotes:{}, divineTargets:[], bites:{} };
        this.knightUsedBy    = new Set(); // 騎士ごとの使用済み管理（ゲーム全体で1回。夜ごとにはリセットしない）
        this.pupDiedThisNight = false; // 子狼が死んだフラグ
        this.extraAttackNext  = false; // 翌夜追加襲撃
        this.events = [];
    }

    /* ── 役職判定ヘルパー ── */
    isAttacker(role)  { return ["wolf","alpha","pup","tatari"].includes(role); }
    isWolfTeam(role)  { return ["wolf","alpha","pup","tatari","madman","fanatic"].includes(role); }
    isVampireTeam(role) { return ["vampire","thrall"].includes(role); }
    isFoxTeam(role)   { return ["fox","heretic"].includes(role); }

    /* ── デフォルト役職構成 ── */
    defaultPool(n) {
        // 人数ごとの構成は public/common/balance.js（画面とサーバーで同じものを使う）
        const b = Object.entries(Balance.ww(n)).flatMap(([id, c]) => Array(c).fill(id));
        return b.slice(0, n);
    }

    assignRoles() {
        const players = this.room.players;
        // room.rolePool が { id: count } 形式か配列かを許容
        let pool;
        if (Array.isArray(this.room.rolePool)) {
            pool = [...this.room.rolePool];
        } else if (this.room.rolePool && typeof this.room.rolePool === "object") {
            pool = Object.entries(this.room.rolePool)
                         .flatMap(([id,n]) => Array(n).fill(id));
        } else {
            pool = this.defaultPool(players.length);
        }
        while (pool.length < players.length) pool.push("villager");
        pool.splice(players.length);

        // Fisher-Yates シャッフル
        for (let i=pool.length-1; i>0; i--) {
            const j=Math.floor(Math.random()*(i+1));
            [pool[i],pool[j]]=[pool[j],pool[i]];
        }

        pool = RoleWish.deal(this.room, pool);   // 🎯 希望を出す・自分で決める（ランダムの時は、そのまま）
        pool = Creator.place(this.room, pool, this.room.rolePool);   // 👑 制作者を入れた人が、必ず制作者になる（「だれかにランダム」の時は、そのまま）
        RoleWish.settle(this.room, pool);

        players.forEach((p,i) => { p.role=pool[i]; p.origRole=pool[i]; p.alive=true; p.loverId=null; });

        // 恋人ペア設定
        const lovers = players.filter(p=>p.role==="lover");
        for (let i=0; i+1<lovers.length; i+=2) {
            lovers[i].loverId   = lovers[i+1].id;
            lovers[i+1].loverId = lovers[i].id;
        }
    }

    startGame() {
        this.potionUsedBy = new Set(); // 🧪 薬師ごとの薬の使用済み（ゲーム全体で1回）
        this.cr = null;                // 👑 制作者の能力の使用状況（creatorState で作る）
        this.lastBites = {};           // 🦇 吸血鬼ごとの、最後に噛んだ夜（それぞれ2夜に1回）
        this.assignRoles();
        this.phase="night"; this.round=1; this.events=[];
        this._resetNight();
    }
    startDay()   { this.phase="day";   this.votes={}; this.events=[]; }
    startNight() { this.phase="night"; this.round++;  this.events=[]; this._resetNight(); }
    _resetNight(){
        this.nightActions = { attackVotes:{}, protectVotes:{}, divineTargets:[], bites:{} };
        this.pupDiedThisNight = false;
        this.seerUsedBy = new Set(); // 占い師ごとの使用済み管理（1夜ごとにリセット）
    }

    vote(fromId, toId) { this.votes[fromId]=toId; }

    /* 役職から夜アクション種別を決定。占い師は1人につき1夜1回のみ。人狼系・狩人系は個別に記録（複数人いても独立して動作）。戻り値: 成功=true */
    nightAction(role, targetId, voterId) {
        if (role === "seer") {
            if (this.seerUsedBy.has(voterId)) return false; // この占い師は今夜すでに占い済み
            this.nightActions.divineTargets.push(targetId);
            (this.nightActions.divineBy = this.nightActions.divineBy || {})[voterId] = targetId;   // ☠️ 祟り狼を占った占い師を探すため
            this.seerUsedBy.add(voterId);
            return true;
        }
        if (this.isAttacker(role)) {
            this.nightActions.attackVotes[voterId] = targetId; // 仲間ごとの個別票
            return true;
        }
        if (role === "guard") {
            this.nightActions.protectVotes[voterId] = targetId; // 狩人ごとに独立して対象を選択
            return true;
        }
        if (role === "creator") {   // 👑 千里眼：1夜に1人。占いではないので、妖狐は死なない・祟り狼に呪われない
            const s = this.creatorState();
            if (s.sightNight === this.round || targetId === voterId || !this.room.players.some(p => p.id === targetId && p.alive)) return false;
            s.sightNight = this.round; s.sightAt = targetId; (s.seen = s.seen || {})[targetId] = 1; return true;
        }
        if (role === "vampire") {
            if (!this.canBite(voterId)) return false;
            this.nightActions.bites[voterId] = targetId;   // 🦇 噛む相手（吸血鬼ごと。夜明けに解決）
            return true;
        }
        return true;
    }

    /* 人狼陣営の襲撃先の票集計 {targetId: count} */
    getAttackTally() {
        const tally = {};
        const ok = id => this.room.players.some(p => p.id === id && p.alive);   // 夜の間に抜けた人の票・抜けた人への票は数えない
        Object.entries(this.nightActions.attackVotes).forEach(([by, id])=>{
            if (ok(by) && ok(id)) tally[id] = (tally[id]||0)+1;
        });
        return tally;
    }

    /* 票数の多い順に襲撃先を決定（同数はランダム） */
    resolveAttackTarget() {
        const tally = this.getAttackTally();
        const ids = Object.keys(tally);
        if (!ids.length) return null;
        const max = Math.max(...Object.values(tally));
        const cands = ids.filter(id=>tally[id]===max);
        return cands[Math.floor(Math.random()*cands.length)];
    }

    /* 🦇 吸血鬼：今夜噛めるか（2夜目から・2夜に1回） */
    canBite(id) { return this.round >= 2 && this.round - ((this.lastBites || {})[id] ?? -9) >= 2; }

    /* 襲撃先をここで確定する（夜明け前に薬師へ知らせるため。以後 resolveNight も同じ相手を使う） */
    fixAttack() {
        if (this.nightActions.fixedAttack === undefined) this.nightActions.fixedAttack = this.resolveAttackTarget();
        return this.nightActions.fixedAttack;
    }

    /* 🧪 薬師：この夜、薬で助けられる人がいるか（いれば { target, apos }）
       2夜目以降・襲撃が決まっていて・狩人に守られていない・襲撃で死ぬ役職（妖狐・呪い師は死なない）・
       薬が残っている生きた薬師（襲われたのが自分なら使えない） */
    potionOffer() {
        if (this.round <= 1) return null;
        const attack = this.fixAttack();
        if (!attack || this.getProtectedSet().has(attack)) return null;
        const t = this.room.players.find(p => p.id === attack);
        if (!t || !t.alive || t.role === "fox" || t.role === "cursed") return null;
        const used = this.potionUsedBy || (this.potionUsedBy = new Set());
        const apos = this.room.players.filter(p => p.alive && p.role === "apothecary" && !used.has(p.id) && p.id !== attack);
        return apos.length ? { target: t, apos } : null;
    }
    /* 🧪 薬を使う（成功したら true） */
    usePotion(apoId) {
        const offer = this.potionOffer();
        if (!offer || !offer.apos.some(p => p.id === apoId) || this.nightActions.potionSave) return false;
        this.potionUsedBy.add(apoId);
        this.nightActions.potionSave = offer.target.id;
        return true;
    }

    /* 現在守られている対象のSet（狩人が複数人いれば全員分を合算） */
    getProtectedSet() {
        return new Set(Object.values(this.nightActions.protectVotes));
    }

    /* 騎士の断罪（昼） */
    knightAccuse(targetId, voterId) {
        if (this.knightUsedBy.has(voterId)) return {ok:false, reason:"already_used"};
        this.knightUsedBy.add(voterId);
        const target = this.room.players.find(p=>p.id===targetId);
        if (!target||!target.alive) return {ok:false, reason:"invalid"};

        if (this.isAttacker(target.role)) {
            const dead = this._kill(targetId);
            return {ok:true, result:"wolf_died", dead, targetName:target.name};
        } else {
            // 外れた場合は断罪した本人（その騎士）が死ぬ。他の騎士には影響しない
            const dead = this._kill(voterId);
            return {ok:true, result:"knight_died", dead, targetName:target.name};
        }
    }

    /** _kill の結果をイベントに積む：1人目は typeOf(p) の死因、2人目からは後追い（恋人は "lover_follow"、背徳者は "heretic_follow"） */
    _pushDead(dead, typeOf) {
        dead.forEach((p, i) => this.events.push({type: i === 0 ? typeOf(p) : p.role === "heretic" ? "heretic_follow" : "lover_follow", id: p.id, name: p.name}));
    }

    /** 🎭 背徳者の後追い：このゲームにいた妖狐が全員いなくなったら、生きている背徳者も死亡する → 後を追った人の配列 */
    _hereticFollow() {
        const foxes = this.room.players.filter(p => p.role === "fox");
        if (!foxes.length || foxes.some(p => p.alive)) return [];
        const dead = this.room.players.filter(p => p.role === "heretic" && p.alive);
        dead.forEach(p => { p.alive = false; });
        return dead;
    }
    /** 妖狐がゲームを抜けていなくなった場合など、まだ後を追っていない背徳者がいれば、夜明け・処刑の時に後を追う */
    _hereticSweep() { this._hereticFollow().forEach(p => this.events.push({type:"heretic_follow", id:p.id, name:p.name})); }

    /* プレイヤーを殺す（恋人・背徳者の後追いあり）→ 死者配列を返す（先頭が本人、2人目からは後を追った人） */
    _kill(playerId) {
        const p = this.room.players.find(p=>p.id===playerId);
        if (!p||!p.alive) return [];
        p.alive=false;
        const dead=[p];
        if (p.loverId) {
            const lover = this.room.players.find(l=>l.id===p.loverId&&l.alive);
            if (lover) { lover.alive=false; dead.push(lover); }
        }
        if (p.role === "fox") dead.push(...this._hereticFollow());   // 🎭 最後の妖狐が死んだら、背徳者も後を追う
        // 🐶 子狼は、どんな死に方でも（処刑・断罪・道連れ・襲撃）翌夜に追加の襲撃が起きる（死んだことは全員には知らせない）
        if (dead.some(d => d.role === "pup")) this.extraAttackNext = true;
        return dead;
    }

    /* ── 👑 制作者（実績100個の役職） ──
       票をためる（bank）・輪廻転生（一度だけ、襲撃と道連れからよみがえる）・創造主の加護（一度だけ、自分への票を消す） */
    creatorOf() { return this.room.players.find(p => p.role === "creator"); }
    creatorState() { return this.cr || (this.cr = { bank: 0, use: 1, lives: CREATOR_LIVES, bless: 1, sightNight: 0, at: "" }); }
    /* 今日使える票の数（今日の1票＋ためた票） */
    creatorVotes() { return this.creatorState().bank + 1; }
    /* 制作者の投票：to が SAVE なら「投票しないで、ためる」。n は使う票の数 */
    creatorVote(id, to, n) {
        const s = this.creatorState();
        s.use = Math.max(1, Math.min(this.creatorVotes(), Math.floor(+n) || 1));
        this.votes[id] = to;
    }
    /* 投票が終わったあと：使わなかった票を次の日へ。何もしなかった時・ためた時は全部、スキップした時は今日の1票だけなくなる */
    _creatorBank() {
        const c = this.creatorOf(); if (!c || !c.alive) return;
        const s = this.creatorState(), v = this.votes[c.id];
        s.bank = v === undefined || v === SAVE ? s.bank + 1 : v ? s.bank + 1 - s.use : s.bank;
        s.use = 1;
    }
    /* 輪廻転生：この人が制作者で、まだ復活できるなら、死なずによみがえる（true）。同じ夜・同じ投票の中で何度も襲われても、1回分で助かる */
    _reborn(id, by) {
        const p = this.room.players.find(q => q.id === id); if (!p || !p.alive || p.role !== "creator") return false;
        const s = this.creatorState(), at = this.phase + this.round;
        if (s.at === at) return true;
        if (s.lives <= 0) return false;
        s.lives--; s.at = at;
        this.events.push({type:"reborn", id:p.id, name:p.name, by});
        return true;
    }

    /* 夜の解決 */
    resolveNight() {
        this.events=[];
        const divineTargets = this.nightActions.divineTargets;
        const protectedSet  = this.getProtectedSet();
        const attack = this.fixAttack(); // 人狼陣営の多数決で決定（夜明け前に確定していればその相手）

        // server.js側で「狩人/人狼への個別結果通知」を組み立てるために記録
        this.lastResolvedAttack = attack;
        this.lastProtectedSet   = protectedSet;

        // ── 1ターン目は全員安全（占い結果は届くが死者なし） ──
        if (this.round === 1) {
            this.events.push({type:"first_night_safe"});
            return this.events;
        }
        // 🐶 子狼の追加襲撃：この夜より前に子狼が死んでいたら、今夜発動する（今夜死んだ子狼の分は、次の夜に）
        const pupBonus = this.extraAttackNext;
        this.extraAttackNext = false;

        // ── 占い師の占い（2ターン目以降：妖狐死亡あり。複数人いれば全員分チェック） ──
        divineTargets.forEach(divineId=>{
            const t = this.room.players.find(p=>p.id===divineId);
            if (t&&t.alive&&t.role==="fox") {
                const dead = this._kill(divineId);
                this._pushDead(dead, () => "fox_seer_kill");
            }
        });

        // ── 人狼の襲撃（守られている対象なら、狩人が何人いても阻止される） ──
        const isProtected = attack && protectedSet.has(attack);
        if (attack && !isProtected && this.nightActions.potionSave === attack) {
            // 🧪 薬師の薬で助かった（誰が助かったかは伏せる）
            const t = this.room.players.find(p => p.id === attack);
            if (t) this.events.push({type:"potion_saved", id:t.id, name:t.name});
        } else if (attack && isProtected) {
            // 狩人の護衛が成功し、襲撃が阻止された
            const t = this.room.players.find(p=>p.id===attack);
            if (t) this.events.push({type:"attack_blocked", id:t.id, name:t.name});
        } else if (attack && !isProtected) {
            const t = this.room.players.find(p=>p.id===attack);
            if (t&&t.alive) {
                if (t.role==="fox") {
                    // 妖狐は不死
                    this.events.push({type:"fox_immune",id:t.id});
                } else if (t.role==="cursed") {
                    // 呪い師は人狼に変身
                    t.role="wolf";
                    this.events.push({type:"cursed_wolf",id:t.id,name:t.name});
                } else if (!this._reborn(attack, "attack")) {
                    const dead = this._kill(attack);
                    this._pushDead(dead, p => p.role === "joker" ? "joker_win" : "night_kill");
                }
            }
        }

        // ── ☠️ 祟り狼：祟り狼を占った占い師は、祟りによって命を落とす ──
        Object.entries(this.nightActions.divineBy || {}).forEach(([seerId, tid]) => {
            const t = this.room.players.find(p => p.id === tid), s = this.room.players.find(p => p.id === seerId);
            if (t && t.role === "tatari" && s && s.alive) this._pushDead(this._kill(seerId), () => "tatari_curse");
        });

        // ── 🐶 子狼特殊：追加の自動襲撃（相手はランダム。ふつうの襲撃と同じルール：護衛で失敗・妖狐は不死・呪い師は人狼に・ジョーカーは勝利） ──
        if (pupBonus) {
            const targets = this.room.players.filter(p=>p.alive&&!this.isAttacker(p.role));
            const pool = targets.length > 1 ? targets.filter(p => p.id !== attack) : targets;
            if (pool.length) {
                const t2 = pool[Math.floor(Math.random()*pool.length)];
                if (protectedSet.has(t2.id))   this.events.push({type:"pup_bonus_blocked", id:t2.id, name:t2.name});
                else if (t2.role === "fox")    this.events.push({type:"pup_bonus_blocked", id:t2.id, name:t2.name, fox:true});
                else if (t2.role === "cursed") { t2.role = "wolf"; this.events.push({type:"cursed_wolf", id:t2.id, name:t2.name}); }
                else if (!this._reborn(t2.id, "attack")) {
                    this._pushDead(this._kill(t2.id), p => p.role === "joker" ? "joker_win" : "pup_bonus_kill");
                }
            }
        }

        // ── 🦇 吸血鬼の噛みつき：生きていて、守られていない人（人狼・妖狐・吸血鬼陣営を除く）を眷属にする ──
        // 吸血鬼が何人もいる時は、1人ずつ別々に噛む
        const bittenNow = new Set();   // この夜に眷属になった人
        Object.entries(this.nightActions.bites || {}).forEach(([by, bt]) => {
            const biter = this.room.players.find(p => p.id === by);
            const t = this.room.players.find(p => p.id === bt);
            if (!biter || !t) return;
            // 仲間の吸血鬼が、同じ夜に先に噛んでいた：噛む回数は減らない
            if (biter.alive && bittenNow.has(bt)) { this.events.push({type:"vampire_bite_fail", id:t.id, name:t.name, by, dup:true}); return; }
            (this.lastBites = this.lastBites || {})[by] = this.round;
            // 同じ夜に吸血鬼が倒れていたら、噛みつきは失敗（噛んだのに眷属が増える、ということがないように）
            const ok = biter.alive && t.alive && !protectedSet.has(bt) && !this.isAttacker(t.role) && t.role !== "fox" && t.role !== "creator" && !this.isVampireTeam(t.role);
            if (!ok) { this.events.push({type:"vampire_bite_fail", id:t.id, name:t.name, by}); return; }
            const wasLover = t.role === "lover";
            t.prevRole = t.role; t.role = "thrall"; bittenNow.add(t.id);
            this.events.push({type:"vampire_bite", id:t.id, name:t.name, by});
            // 💕 恋人を噛むと、相方の恋人も一緒に眷属になる（愛で結ばれた2人は、一緒に闇に落ちる）
            const mate = wasLover && this.room.players.find(p => p.id === t.loverId && p.alive && p.role === "lover");
            if (mate) { mate.prevRole = mate.role; mate.role = "thrall"; bittenNow.add(mate.id); this.events.push({type:"vampire_bite_lover", id:mate.id, name:mate.name, by}); }
        });

        this._hereticSweep();

        // 🧪 薬で襲撃から助かった人が、同じ夜に別の理由（祟りなど）で死んでいたら「誰かが助かった」は出さない（薬は使ったことになる）
        this.events = this.events.filter(ev => {
            if (ev.type !== "potion_saved") return true;
            const t = this.room.players.find(p => p.id === ev.id);
            return t && t.alive;
        });

        return this.events;
    }

    /* 投票の処刑 */
    executeVote() { const ev = this._executeVote(); this._creatorBank(); return ev; }
    _executeVote() {
        this.events=[];
        const aliveIds = this.room.players.filter(p=>p.alive).map(p=>p.id); // CPUも含む
        const tally={};
        let skips=0; // 「投票をスキップ」した人の数（未投票の人は数えない）
        for (const [from,to] of Object.entries(this.votes)) {
            if (!aliveIds.includes(from)) continue;
            if (!to) { skips++; continue; }
            if (!aliveIds.includes(to)) continue;   // もう生きていない人（投票中に抜けた・死亡した）への票は数えない
            tally[to]=(tally[to]||0)+this.voteWeight(from);   // 🏛️ 村長の票は2票分
        }

        if (!Object.keys(tally).length) {
            this.events.push({type:"no_execution", skip:skips>0}); return this.events;
        }
        let max = Math.max(...Object.values(tally));
        // スキップも1つの選択肢：スキップの数が最多票と同じか多ければ、処刑を見送る
        if (skips>0 && skips>=max) {
            this.events.push({type:"no_execution", skip:true}); return this.events;
        }
        const pick = () => { const cands = Object.keys(tally).filter(id=>tally[id]===max); return cands[Math.floor(Math.random()*cands.length)]; };
        let exId = pick();
        // 👑 創造主の加護：制作者が処刑されそうになったら、一度だけ自分への票を全部消す → 2番目に票が多い人が処刑される
        const cr = this.creatorOf();
        if (cr && cr.id === exId && this.creatorState().bless > 0) {
            this.cr.bless--; this.cr.erased = (this.cr.erased || 0) + tally[exId];
            this.events.push({type:"blessing", id:cr.id, name:cr.name, n:tally[exId], voters:Object.keys(this.votes).filter(f => this.votes[f] === exId && aliveIds.includes(f))});
            delete tally[exId];
            max = Math.max(0, ...Object.values(tally));
            if (!max || (skips>0 && skips>=max)) { this.events.push({type:"no_execution", skip:skips>0}); return this.events; }
            exId = pick();
        }
        const ex    = this.room.players.find(p=>p.id===exId);
        if (!ex) return this.events;

        // 聖女 → 即狼勝利
        if (ex.role==="saint") {
            ex.alive=false;
            this.events.push({type:"saint_executed",id:ex.id,name:ex.name});
            this.events.push({type:"wolf_win_saint"});
            return this.events;
        }
        // てるてる坊主 → 1日目処刑で単独勝利
        if (ex.role==="angel"&&this.round===1) {
            ex.alive=false;
            this.events.push({type:"angel_win",id:ex.id,name:ex.name});
            return this.events;
        }

        // 通常処刑（恋人連鎖あり）
        const dead = this._kill(exId);
        this._pushDead(dead, () => "executed");

        // 猫又 → 投票者を道連れ
        if (ex.role==="cat") {
            const voters = Object.entries(this.votes)
                .filter(([f,t])=>t===exId&&aliveIds.includes(f)).map(([f])=>f);
            if (voters.length) {
                const v = voters[Math.floor(Math.random()*voters.length)];
                const vp = this.room.players.find(p=>p.id===v&&p.alive);
                if (vp && !this._reborn(v, "cat")) {
                    const cd = this._kill(v);
                    this._pushDead(cd, () => "cat_drag");
                }
            }
        }
        // 復讐者 → ランダム道連れ
        if (ex.role==="avenger") {
            const alive2 = this.room.players.filter(p=>p.alive&&p.id!==exId);
            if (alive2.length) {
                const v2=alive2[Math.floor(Math.random()*alive2.length)];
                if (!this._reborn(v2.id, "avenger")) this._pushDead(this._kill(v2.id), () => "avenger_drag");
            }
        }
        this._hereticSweep();
        return this.events;
    }

    /* 🏛️ 票の重さ：村長は2票分 */
    voteWeight(id) { const p = this.room.players.find(q => q.id === id); return p && p.alive && p.role === "mayor" ? 2 : p && p.role === "creator" ? this.creatorState().use : 1; }   // 👑 制作者は、使うと決めた数

    /* 占い結果：人狼かどうかの2択のみ
       大狼は「占いでは人狼ではないと出る」のが特徴のため除外。
       妖狐・狂人・狂信者・村人系は全て「人狼ではない」。 */
    getSeerResult(targetId) {
        const t = this.room.players.find(p=>p.id===targetId);
        if (!t) return null;
        const appearsAsWolf = ["wolf","pup","tatari"].includes(t.role); // alphaは含めない（変装）
        return { targetId, name:t.name, isWolf:appearsAsWolf };
    }

    /* 生存中の恋人ペア（両方aliveのペアのみ）を返す。複数ペアいる場合は全て返す */
    getSurvivingLoverPairs() {
        const lovers = this.room.players.filter(p=>p.role==="lover");
        const pairs=[]; const seen=new Set();
        lovers.forEach(p=>{
            if (seen.has(p.id)) return;
            const partner = this.room.players.find(q=>q.id===p.loverId);
            if (!partner) return;
            seen.add(p.id); seen.add(partner.id);
            if (p.alive && partner.alive) pairs.push([p,partner]);
        });
        return pairs;
    }

    /* 勝敗判定 */
    checkWinner() {
        let winner = null;
        this.lastStolenFrom = null;   // 🦊 妖狐が勝利を横取りした時の、もとの勝者（'village' / 'wolf'）
        this.lastWinnerDetail = null; // 即時勝利を起こした「本人」を正確に記録（複数体いる場合の誤帰属を防ぐ）

        const jokerWinEvent = this.events.find(e=>e.type==="joker_win");
        const angelWinEvent = this.events.find(e=>e.type==="angel_win");

        if (jokerWinEvent) {
            winner = "joker";
            this.lastWinnerDetail = { id:jokerWinEvent.id, name:jokerWinEvent.name };
        } else if (angelWinEvent) {
            winner = "angel";
            this.lastWinnerDetail = { id:angelWinEvent.id, name:angelWinEvent.name };
        } else if (this.events.find(e=>e.type==="wolf_win_saint")) {
            winner = "wolf";
            const saintEvent = this.events.find(e=>e.type==="saint_executed");
            if (saintEvent) {
                this.lastWinnerDetail = { id:saintEvent.id, name:saintEvent.name, cause:"saint" };
            }
        } else {
            const alive      = this.room.players.filter(p=>p.alive);
            const wolves     = alive.filter(p=>this.isAttacker(p.role));
            const nonWolves  = alive.filter(p=>!this.isAttacker(p.role));
            const vamps      = alive.filter(p=>this.isVampireTeam(p.role));

            // 🦇 生き残った全員が吸血鬼陣営 → 吸血鬼の単独勝利
            if (alive.length>0 && vamps.length===alive.length) {
                winner = "vampire";
                const v = this.room.players.find(p=>p.role==="vampire") || vamps[0];
                if (v) this.lastWinnerDetail = { id:v.id, name:v.name };
            }
            else if (wolves.length>0 && wolves.length>=nonWolves.length) winner = "wolf";
            else if (wolves.length===0) winner = "village";
        }

        // 🦊 妖狐陣営：村人陣営か人狼陣営が勝った瞬間に妖狐が生きていれば、代わりに妖狐陣営の勝利になる
        // （背徳者だけが生き残っていてもだめ。ジョーカー・てるてる坊主・吸血鬼の単独勝利は横取りできない）
        if ((winner === "village" || winner === "wolf") && this.room.players.some(p=>p.alive&&p.role==="fox")) {
            this.lastStolenFrom = winner;
            this.lastWinnerDetail = null;
            winner = "fox";
        }

        // 恋人陣営：ゲームが終了する瞬間にペアが2人とも生存していれば、
        // 他のどの陣営の勝利条件が成立していても恋人陣営の勝利で上書きする
        if (winner && this.getSurvivingLoverPairs().length > 0) {
            winner = "lover";
        }

        // 👑 制作者：村人・人狼・妖狐・恋人・吸血鬼のどれが勝っていても、生きていれば勝利を横取りする
        // （ジョーカーとてるてる坊主は、その場で勝ちが決まるので横取りできない）
        const cr = this.creatorOf();
        if (winner && winner !== "joker" && winner !== "angel" && cr && cr.alive) {
            this.lastStolenFrom = winner;
            this.lastWinnerDetail = { id:cr.id, name:cr.name };
            winner = "creator";
        }

        return winner;
    }
}

GameEngine.SAVE = SAVE; GameEngine.CREATOR_LIVES = CREATOR_LIVES;
module.exports = GameEngine;
