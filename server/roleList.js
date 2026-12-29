/* ═══════════════════════════════════════════════════════════════════
 * 📜 役職の構成（ゲーム中に ☰メニュー から見られる一覧・人狼ONLINE／LIFE WOLF 共通）
 *   ・始まった時の人数を1回だけ覚えておく。だれかが死んでも・変身しても変えない（変えると、その人の役職が分かってしまうため）
 *   ・ホストの設定に合わせて、見せてよいものだけを返す
 *       full    役職と人数 ／ faction 陣営ごとの人数だけ ／ hidden 何も教えない
 *     始めた時のホストだけは、自分で構成を選んで知っているので、いつも全部見える
 * ═══════════════════════════════════════════════════════════════════ */
const MODES = ['full', 'faction', 'hidden'];
const modeOf = room => MODES.includes(room.infoMode) ? room.infoMode : 'full';

/** ゲームが始まった時に呼ぶ。teamOf(役職id) → 陣営の名前 */
function save(room, teamOf, extra) {
    const roles = {}, factions = {};
    room.players.forEach(p => { roles[p.role] = (roles[p.role] || 0) + 1; const t = teamOf(p.role); factions[t] = (factions[t] || 0) + 1; });
    room._compo = { mode: modeOf(room), host: room.host, total: room.players.length, roles, factions, extra };
}
/** その人に見せてよい分だけを返す */
function view(room, pid) {
    const c = room && room._compo;
    if (!c || !room.started || !room.players.some(p => p.id === pid)) return null;
    const all = c.mode === 'full' || c.host === pid;
    return Object.assign({ mode: c.mode, total: c.total, mine: all && c.mode !== 'full', extra: c.extra },
        all ? { roles: c.roles, factions: c.factions } : c.mode === 'faction' ? { factions: c.factions } : {});
}
module.exports = { MODES, modeOf, save, view };
