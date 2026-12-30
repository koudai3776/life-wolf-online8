/* ═══════════════════════════════════════════════════════════════════
 * 📜 役職の構成（ゲーム中に ☰メニュー から見られる一覧・人狼ONLINE／LIFE WOLF 共通）
 *   ・始まった時の人数を1回だけ覚えておく。だれかが死んでも・変身しても変えない（変えると、その人の役職が分かってしまうため）
 *   ・ホストの設定に合わせて、見せてよいものだけを返す
 *       full    役職と人数 ／ faction 陣営ごとの人数だけ ／ hidden 何も教えない
 *     ホストも、ゲーム中はみんなと同じ見え方（画面を見られた時・配信の時に、構成がばれないように）
 * ═══════════════════════════════════════════════════════════════════ */
const MODES = ['full', 'faction', 'hidden'];
const modeOf = room => MODES.includes(room.infoMode) ? room.infoMode : 'full';

/** ゲームが始まった時に呼ぶ。teamOf(役職id) → 陣営の名前 */
function save(room, teamOf, extra) {
    const roles = {}, factions = {};
    room.players.forEach(p => { roles[p.role] = (roles[p.role] || 0) + 1; const t = teamOf(p.role); factions[t] = (factions[t] || 0) + 1; });
    room._compo = { mode: modeOf(room), total: room.players.length, roles, factions, extra };
}
const Creator = require('./creator');   // 👑 制作者は、実績100個の人にだけ本当の名前で見せる
/** 見せてよい分だけを返す（部屋にいる人だけ） */
function view(room, pid) {
    const c = room && room._compo;
    if (!c || !room.started || !room.players.some(p => p.id === pid)) return null;
    return Object.assign({ mode: c.mode, total: c.total, extra: c.extra },
        c.mode === 'full' ? { roles: Creator.mask(room, pid, c.roles), factions: c.factions } : c.mode === 'faction' ? { factions: c.factions } : {});
}
module.exports = { MODES, modeOf, save, view };
