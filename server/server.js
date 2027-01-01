/* ════════════════════════════════════════════════════════════════
   共通セットアップ
════════════════════════════════════════════════════════════════ */
const path       = require('path');
const express    = require('express');
const http       = require('http');
const { Server } = require('socket.io');
const cors       = require('cors');
const { v4: uuidv4 } = require('uuid');
const Leader     = require('./leader');   // 👑 進行役（右上のボタンを押せる人）
const Pause = require('./pause');   // ⏸ 一時停止
const CpuTalk = require('./cpuTalk');   // 💬 CPUのおしゃべり（人狼ONLINE）
const RoleWish = require('./roleWish.js');   // 🎯 役職の決め方
const Creator = require('./creator');   // 👑 制作者（見る人ごとに「？？？」と出し分ける）
const RoleList = require('./roleList.js');   // 📜 役職の構成（ゲーム中に見られる一覧）
const CpuSway = require('./cpuSway');   // 🗣️ 人間の言葉で、CPUの投票が少し動く
const CpuTalkLW = require('./cpuTalkLW');   // 💬 CPUのおしゃべり（LIFE WOLF）

const app    = express();
const server = http.createServer(app);
const io     = new Server(server, { cors: { origin: '*', methods: ['GET', 'POST'] } });
app.use(cors());
app.use(express.static(path.join(__dirname, '../public')));

/* ⏻ サーバーの状態・終了（TOPの「ゲーム終了」と、デスクトップの「LIFE WOLF」の更新後の再起動に使う）
   止められるのは、このパソコン自身（localhost）からだけ。友達のスマホや別のサイトからは止められない */
const STARTED_AT = Date.now();   // 起動した時刻（これより新しいファイルがあれば、更新されたということ）
const isLoopback = a => ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(String(a || ''));
const fromThisPc = req => {
  if (!isLoopback(req.socket.remoteAddress)) return false;
  const o = req.headers.origin;   // ブラウザから来たときは、このゲームの画面からだけ受け付ける
  return !o || /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(o);
};
app.get('/api/status', (req, res) => {
  let friends = 0;
  for (const s of io.sockets.sockets.values()) if (!isLoopback(s.handshake.address)) friends++;
  res.json({ ok: true, friends, local: fromThisPc(req), startedAt: STARTED_AT });
});
app.post('/api/shutdown', (req, res) => {
  if (!fromThisPc(req)) return res.status(403).json({ ok: false });
  res.json({ ok: true });
  console.log('⏻ サーバーを終了します');
  io.emit('serverShutdown');
  setTimeout(() => { io.close(); server.close(); process.exit(0); }, 500);
});

/* 📡 友達を招待：このパソコンの、同じWi-Fiの中で使えるアドレス（IPv4）を返す */
app.get('/api/lan', (req, res) => {
  const nets = require('os').networkInterfaces(), ips = [];
  for (const [name, list] of Object.entries(nets)) for (const n of list || []) {
    const v4 = n.family === 'IPv4' || n.family === 4;
    if (!v4 || n.internal || n.address.startsWith('169.254.')) continue;   // 自分専用・自動割り当ての失敗は除く
    const home = /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(n.address);
    const virt = /vethernet|virtualbox|vmware|hyper-v|wsl|docker|loopback|vpn|tailscale|zerotier/i.test(name);
    ips.push({ address: n.address, name, score: (home ? 2 : 0) + (virt ? -3 : 0) + (/wi-?fi|wlan|wireless|en0/i.test(name) ? 1 : 0) });
  }
  ips.sort((x, y) => y.score - x.score);
  res.json({ ips: ips.map(x => ({ address: x.address, name: x.name })) });
});




/* ════════════════════════════════════════════════════════════════
   🐺  人狼 ONLINE
════════════════════════════════════════════════════════════════ */
const GameEngine = require('./gameEngine');
const CreatorCpu = require('./creatorCpu');
const CreatorLw = require('./creatorLw');
const CreatorCpuLw = require('./creatorCpuLw');
const OniLw = require('./cpuOniLw').make({ team: (r, p) => lwTeam(r, p), abil: (r, p) => lwAbil(r, p), mind: c => lwMind(c), say: (...a) => lwCpuSay(...a), follow: r => cpuFollow(r),   // 👹 鬼（LIFE WOLF）
    sway: (r, c, p, d) => CpuSway.score(r, c, p, d), foxWatch: (r, c, p) => lwCpuFoxWatch(r, c, p) });
const Oni = require('./cpuOni');
const OniTable = require('./oniTable');
const Enma = require('./cpuEnma');
const ROLES      = require('./roles');

/* ── ルーム管理 ── */
const rooms      = {};
const roomTimers = {};

/* ── ユーティリティ ── */
// ルームID：見まちがえやすい文字（0とO、1とIとL）は使わない
// アバター：public/avatars/<id>.gif の id（決まった文字だけ）
const cleanAvatar = a => (typeof a === 'string' && /^[a-z0-9_-]{1,24}$/.test(a)) ? a : '';
const LW_MAX_UNLIMITED = 30;   // ♾️ 人数制限解除の LIFE WOLF の上限（1人約10秒の手番なので、30人で1周5分ほど）
const ROOM_CH = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
function genId()          { let id = ''; for (let i = 0; i < 6; i++) id += ROOM_CH[Math.floor(Math.random() * ROOM_CH.length)]; return (typeof rooms !== 'undefined' && rooms[id]) ? genId() : id; }
function ri(id)           { return ROLES.find(r => r.id === id) || { id, name: id, team: 'village', icon: '❓' }; }
function isWolfRole(role) { return ['wolf', 'alpha', 'pup', 'tatari'].includes(role); }
const isVampRole = role => ['vampire', 'thrall'].includes(role);
/* 🔓 実績で解放される役職：ホストの解除した実績の数（room.hostAch）が足りない役職は、役職構成に入れられない */
const WW_ROLE_UNLOCK = Object.fromEntries(ROLES.filter(r => r.unlock && r.id !== Creator.ID).map(r => [r.id, r.unlock]));
const QUIT_MSG = 'このゲームは抜けたので戻れません（ゲームが終わって待合室に戻れば、また入れます）';
const cleanAchN = n => Math.max(0, Math.min(999, parseInt(n, 10) || 0));
/* ✏️ 名前とチャットの文字数・中身の決まり（入力欄の制限は抜けられるので、サーバーでも必ず確かめる） */
const NAME_MAX = 12, CHAT_MAX = 100;
// 改行・タブなどの制御文字と、見えない文字（ゼロ幅スペース・方向を変える文字など）
const INVISIBLE_RE = /[\u0000-\u001f\u007f-\u009f\u00ad\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g;
/** 名前：文字であること・見えない文字を消す・空白をまとめる・前後の空白を取る・12文字まで（空なら ''） */
const NAME_WIDE = { '<': '＜', '>': '＞', '&': '＆', '"': '”', "'": '’' };   // 画面の文字飾り（HTML）として効いてしまう記号は、全角にする
function cleanName(v) {
    if (typeof v !== 'string') return '';
    const s = v.replace(INVISIBLE_RE, '').replace(/[<>&"']/g, c => NAME_WIDE[c]).replace(/\s+/g, ' ').trim();
    return Array.from(s).slice(0, NAME_MAX).join('').trim();
}
/** デッキ名（📋 いまの設定カード用）：見えない文字を消す・30文字まで。絵文字の合字は残したいので、名前とは別に扱う */
function cleanLabel(v) {
    return typeof v === 'string' ? Array.from(v.replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g, '').trim()).slice(0, 30).join('') : '';
}
/** チャット：改行は空白に・見えない文字を消す・100文字まで（空なら ''） */
function cleanChat(v) {
    if (typeof v !== 'string') return '';
    const s = v.replace(/[\r\n\t]+/g, ' ').replace(INVISIBLE_RE, '').replace(/\s{2,}/g, ' ').trim();
    return Array.from(s).slice(0, CHAT_MAX).join('');
}
/** 連続投稿の制限：1秒に1回まで・5秒に5回まで（超えたら送らない）。p はプレイヤー */
function chatAllowed(p) {
    const now = Date.now(), t = (p._chatTimes || []).filter(x => now - x < 5000);
    if ((t.length && now - t[t.length - 1] < 1000) || t.length >= 5) { p._chatTimes = t; return false; }
    t.push(now); p._chatTimes = t; return true;
}
function wwFilterLocked(room, pool) {
    const out = {}; const n = room.hostAch || 0;
    Object.entries(pool || {}).forEach(([id, c]) => { if (!WW_ROLE_UNLOCK[id] || n >= WW_ROLE_UNLOCK[id]) out[id] = c; });
    return out;
}

/** 陣営ごとの人数（吸血鬼は第三陣営に数える） */
function wwFactions(pool) {
    const c = {};
    Object.entries(pool || {}).forEach(([id, n]) => { if (!(+n > 0)) return; const t = ri(id).team, k = ['village', 'wolf', 'fox', 'lover'].includes(t) ? t : 'other'; c[k] = (c[k] || 0) + +n; });
    return c;
}
/** 部屋の情報（全員に送る用）。「役職情報」の設定が 陣営ごと／非表示 の時は、役職の構成とデッキ名を入れない。
 *  full = true はホスト本人に送る時だけ（役職の設定画面に必要） */
function sanitize(room, full, pid) {   // pid：受け取る人（👑 制作者の見え方だけに使う。全員に同じものを送る時はなし＝「？？？」）
    const show = full || (room.infoMode || 'full') === 'full';
    return {
        phase:      room.engine.phase,
        gameKey:    room._gameKey || null,   // 🏆 ゲームごとの番号（実績・戦績を1ゲームに1回だけ数えるため）
        hostId:     room.host,
        ownerId:    room.ownerId || null,   // 部屋を作った人（ホストが移っても変わらない。「自分が作った部屋」の実績に使う）
        leaderId:   Leader.idOf(room),   // 👑 右上の「次へ進むボタン」を押せる人（ふだんはホスト）
        subphase:   room.subphase || 'night',
        round:      room.engine.round,
        players:    room.players.map(p => ({ id: p.id, name: p.name, avatar: p.avatar || '', cpu: p.cpu, cpuLevel: p.cpu ? p.cpuLevel || 'normal' : undefined, alive: p.alive, offline: p.connected === false })),
        rolePool:   show ? Creator.mask(room, pid, room.rolePool || {}) : {},
        crMine:     pid ? Creator.mine(room, pid) : undefined,   // 👑 だれが制作者になるか（入れた本人だけ）
        roleTotal:  Object.values(room.rolePool || {}).reduce((t, n) => t + (+n || 0), 0),   // 役職が選ばれているか
        factions:   room.infoMode === 'faction' ? wwFactions(room.rolePool) : undefined,      // 陣営ごとの人数だけ
        unlimited:  !!room.unlimited, maxPlayers: wwMax(room),
        timeConfig: room.timeConfig || { night: 60, discuss: 90, vote: 30 },
        infoMode:   room.infoMode   || 'full',   // 開始時の役職情報：'full' | 'faction' | 'hidden'
        deckLabel:  show ? room.deckLabel || '' : '',       // 📋 いまの設定カードに出すデッキ名
        teamChat:   room.teamChat   || 'night',  // 仲間だけのチャット：'night'（夜だけ）| 'always'（昼もいつでも）
        dealMode:   RoleWish.shown(room),        // 🎯 役職の決め方：'random' | 'wish' | 'self'
        cpuTalk:    room.cpuTalk    || 'normal', // 💬 CPUのおしゃべり：'off' | 'normal' | 'many'
        voteMode:   room.voteMode   || 'open',   // 投票の公開：'open'（記名）| 'count'（票数のみ）
        ending:     room.ending !== false,        // OP・ED（オープニング・エンディングのムービー）あり／なし
        hostAch:    room.hostAch || 0,            // 🔓 ホストの解除した実績の数（実績で解放される役職に使う）
    };
}

/** 👑 進行役の見直し：ホストが死亡していたら、生きている人にボタンを移して知らせる（フェーズの始まり・退出・切断の時に呼ぶ） */
/** 🔓 新しいホストの実績の数を足し合わせる：多い方に合わせる（前のホストが使えた役職も、そのまま使える） */
function hostAchUp(room, n) {
    const v = Math.max(room.hostAch || 0, cleanAchN(n)), up = v !== (room.hostAch || 0);
    room.hostAch = v; if (up) room.achBy = room.host;
    return up;
}
/** 🗑️ ホストが実績をリセットして、同じ待合室に戻ってきた：使えなくなったものを外す（👹 鬼 → つよい・🔒に戻った役職と👑 制作者 → 村人）。
 *  前のホストの実績で使えていた分（achBy が今のホストでない）は、そのまま。外したものがあれば { oni, roles } を返す */
function hostAchDown(room, pid, n) {
    n = cleanAchN(n);
    if (room.started || room.host !== pid || (room.achBy || room.ownerId) !== pid || n >= (room.hostAch || 0)) return null;
    room.hostAch = n;
    const lw = room instanceof LifeWolfRoom, pool = Object.assign({}, lw ? (room.lobbyInfo || {}).rolePool : room.rolePool);
    const oni = n < ONI_NEED ? room.players.filter(isOni) : []; oni.forEach(p => { p.cpuLevel = 'hard'; });
    const roles = Object.keys(pool).filter(r => pool[r] > 0 && (r === Creator.ID ? n < Creator.NEED && Creator.mine(room, pid) : (lw ? (LW_ROLES[r] || {}).unlock || 0 : WW_ROLE_UNLOCK[r] || 0) > n));
    if (roles.length) {
        roles.forEach(r => { pool.villager = (+pool.villager || 0) + +pool[r]; delete pool[r]; });
        const out = Creator.clean(room, pid, pool, pool);
        if (lw) { room.lobbyInfo.rolePool = out; if (room.lobbyInfo.ct && roles.includes(Creator.ID)) delete room.lobbyInfo.ct[Creator.ID]; } else room.rolePool = out;
    }
    return { oni: oni.length, roles: roles.map(r => r === Creator.ID ? Creator.MASK : r) };
}
function wwSyncLeader(rid, hostMoved) {
    const room = rooms[rid];
    if (!room || !room.started || room._over) return;
    const d = Leader.sync(room);
    if (d) io.to(rid).emit('leaderChange', Object.assign(d, { withHost: !!hostMoved && d.id === room.host }));   // withHost：ホストごと移った（お知らせは hostPassed の方で出す）
}
/** 👑 ホストそのものが移った（退出・切断）：全員に知らせる。新しいホストには、お知らせの窓が出る */
function hostPassed(ch, ev, room, prev, why) {
    const now = room.players.find(p => p.id === room.host);
    if (now && !now.cpu && prev && now.id !== prev.id) io.to(ch).emit(ev, { id: now.id, name: now.name, prevName: prev.name, why });
}
/** ゲームが終わった時に、ホストが切断したまま（30秒以上）なら、つながっている人へホストを移す（だれも「もう一度プレイ」を押せなくなるため） */
function wwEndHost(rid) {
    const room = rooms[rid], h = room && room.players.find(p => p.id === room.host);
    if (!room || !room._over || !h || !h._away || h.connected !== false) return;
    if (!Leader.nextHost(room)) return;
    broadcast(rid);
    hostPassed(rid, 'hostPassed', room, h, 'offline');
}
function lwEndHost(room, roomId) {
    const h = room && room.players.find(p => p.id === room.host);
    if (!room || lwRooms[roomId] !== room || room.phase !== 'gameover' || !h || !h._away || h.connected !== false) return;
    if (!Leader.nextHost(room)) return;
    io.to('lw:' + roomId).emit('lw:roomUpdate', { room: room.sanitize() });
    hostPassed('lw:' + roomId, 'lw:hostPassed', room, h, 'offline');
}
function lwSyncLeader(room, roomId, hostMoved) {
    if (!room || lwRooms[roomId] !== room || !room.started || room.phase === 'gameover' || room._lwFinalizing) return;
    const d = Leader.sync(room);
    if (d) io.to('lw:' + roomId).emit('lw:leaderChange', Object.assign(d, { withHost: !!hostMoved && d.id === room.host }));
}
/* 進行役を見直す、ライフウルフのフェーズの始まり */
const LW_LEADER_EV = ['lw:turnStart', 'lw:shopPhaseStart', 'lw:abilityPhaseStart', 'lw:councilStart', 'lw:voteStart', 'lw:wolfPhaseStart'];

/** その人がもう部屋に入っているか（抜けた人は数えない） */
function inRoom(list, pid) { return Object.values(list).some(r => r.players.some(p => p.id === pid && !p.quit)); }
/** 部屋の情報を送る：役職の構成を隠す設定の時も、ホストにだけは構成を入れて送る */
function sendRoom(rid, ev) {
    const room = rooms[rid];
    if (Creator.inPool(room.rolePool)) { room.players.forEach(p => { if (!p.cpu && !p.quit) io.to(p.id).emit(ev, { roomId: rid, room: sanitize(room, p.id === room.host, p.id) }); }); return; }   // 👑 1人ずつ中身がちがう
    if ((room.infoMode || 'full') === 'full') { io.to(rid).emit(ev, { roomId: rid, room: sanitize(room) }); return; }
    io.to(rid).except(room.host).emit(ev, { roomId: rid, room: sanitize(room) });
    io.to(room.host).emit(ev, { roomId: rid, room: sanitize(room, true) });
}
function broadcast(rid) {
    if (!rooms[rid]) return;
    sendRoom(rid, 'updateRoom');
}

function voteTally(engine) {
    const t = {};
    Object.entries(engine.votes).forEach(([from, id]) => { if (id && id !== GameEngine.SAVE) t[id] = (t[id] || 0) + engine.voteWeight(from); });   // 🏛️ 村長は2票分
    return t;
}

/* ── 👑 制作者（能力の中身は gameEngine.js。ここは、本人にだけ知らせる所） ── */
/** 本人の画面に出す残り（使える票・復活・加護）。制作者でなければ undefined */
const wwCreatorInfo = (room, p) => { if (!p || p.role !== 'creator') return undefined; const s = room.engine.creatorState(); return { votes: room.engine.creatorVotes(), use: s.use, lives: s.lives, bless: s.bless }; };
function wwCreatorSend(room) { const c = room.engine.creatorOf(); if (c && !c.cpu) io.to(c.id).emit('creatorInfo', wwCreatorInfo(room, c)); }
const wwCreatorStats = room => { const s = room.engine.creatorState(); return { sights: Object.keys(s.seen || {}).length, erased: s.erased || 0, reborn: s.lives < GameEngine.CREATOR_LIVES }; };
/** よみがえった・票が消えた：本人にだけ、くわしく知らせる（全員には名前を出さない）。結果のウィンドウに出せるように、結果より先に送る */
/** 全員の画面に流す演出（輪廻転生・加護）。だれのことかは入れない */
const wwCreatorShows = events => events.filter(e => e.type === 'reborn' || e.type === 'blessing').map(e => e.type === 'reborn' ? { k: 'rise' } : { k: 'vanish', n: e.n });
const WW_CREATOR_FX_SEC = 5;   // 1つ分の演出（4.4秒）＋つなぎ。結果ウィンドウの待ち時間をのばす
function wwCreatorNotify(room, events, anon) {
    events.filter(e => e.type === 'reborn' || e.type === 'blessing').forEach(e => {
        const p = room.players.find(q => q.id === e.id); if (!p || p.cpu) return;
        wwPriv(room, p.id, 'creatorFx', e.type === 'reborn' ? { kind: 'rebirth', by: e.by } : { kind: 'bless', n: e.n, voters: anon ? [] : e.voters.map(id => (room.players.find(q => q.id === id) || {}).name).filter(Boolean) });
    });
}

function gameOverPayload(room, winner) {
    const detail = room.engine.lastWinnerDetail;
    const specialName = (() => {
        if (winner === 'joker') {
            // 複数体いる場合に備え、実際に勝利条件（人狼に殺された）を満たした本人を優先参照
            return detail?.name ?? room.players.find(p => p.role === 'joker' && !p.alive)?.name;
        }
        if (winner === 'angel') {
            return detail?.name ?? room.players.find(p => p.role === 'angel' && !p.alive)?.name;
        }
        if (winner === 'creator' || (winner === 'wolf' && detail?.cause === 'saint')) {
            return detail.name;
        }
        if (winner === 'lover') {
            const pairs = room.engine.getSurvivingLoverPairs();
            return pairs.map(([a, b]) => `${a.name}＆${b.name}`).join('、');
        }
    })();
    const cause = (winner === 'wolf' && detail?.cause === 'saint') ? 'saint' : undefined;
    return {
        gameKey: room._gameKey || null, voted: room.voteMode === 'count' ? [] : Object.keys(room._votedIds || {}), anon: room.voteMode === 'count',   // 🏆 実績用：一度でも票を入れられた人
        winner, specialName, cause,
        // 同じ役職でも、勝ちになるのは条件を満たした本人だけ（恋人は生き残った組・ジョーカーとてるてる坊主は本人）
        winnerIds: winner === 'lover' ? room.engine.getSurvivingLoverPairs().flat().map(p => p.id)
                 : (winner === 'joker' || winner === 'angel' || winner === 'creator') && detail ? [detail.id] : undefined,
        stolenFrom: winner === 'fox' || winner === 'creator' ? room.engine.lastStolenFrom : undefined,   // 🦊 どちらの陣営の勝利を横取りしたか
        creator: winner === 'creator' ? wwCreatorStats(room) : undefined,   // 👑 見破った役職の数・消した票・よみがえったか
        movies: room.ending !== false,   // エンディングを流すか（OP・ED が「あり」なら毎回。オープニングはルームの最初のゲームだけ）
        players: room.players.map(p => {
            const r = ri(p.role);
            const pub = Object.fromEntries(Object.entries(p).filter(([k]) => k !== 'token' && k[0] !== '_'));   // 再接続用の合言葉（token）と、サーバーの中だけで使うもの（_ で始まる）は送らない
            return { ...pub, roleName: r.name, roleIcon: r.icon, team: r.team };
        }),
    };
}

function eventsToLogs(events) {
    const bites = events.filter(e => e.type === 'vampire_bite');   // 🦇 何人か噛まれた夜も、1行にまとめる
    return events.map(e => {
        switch (e.type) {
            case 'first_night_safe': return '🌙 初夜は平和でした。誰も死亡しませんでした';
            case 'potion_saved':     return '🧪 薬の力で、誰かが助かったようだ…';
            case 'tatari_curse':     return `☠️ ${e.name} が祟りによって命を落としました`;
            case 'vampire_bite':     return e !== bites[0] ? null : bites.length > 1 ? `🦇 昨夜、${bites.length}人が吸血鬼に噛まれたようだ…` : '🦇 昨夜、誰かが吸血鬼に噛まれたようだ…';   // 誰が噛まれたかは伏せる
            case 'vampire_bite_fail': return null;
            case 'vampire_bite_lover': return null;   // 恋人の相方も眷属に（全体には「誰かが噛まれた」の1行だけ）
            case 'lover_follow':     return `💔 ${e.name} が恋人の後を追って命を落としました`;
            case 'heretic_follow':   return `🎭 ${e.name} が妖狐の後を追って命を落としました`;
            case 'night_kill':       return `🌙 ${e.name} が人狼に襲撃されました`;
            case 'fox_seer_kill':    return `🔮 ${e.name} が占いの影響で命を落としました`;
            case 'fox_immune':       return null;
            case 'cursed_wolf':      return '🧿 昨夜、誰かが人狼に変身しました';   // 誰が変身したかは伏せる
            case 'joker_win':        return `🃏 ${e.name} が人狼に殺され、単独勝利！`;
            case 'pup_died':         return `🐶 子狼 ${e.name} が死亡。翌夜は追加で1人が襲われます！`;
            case 'pup_bonus_kill':   return `🐶 子狼の恨みで ${e.name} も犠牲に`;
            case 'pup_bonus_blocked': return '🐶 子狼の恨みで、もう1人が狙われた…が、無事だったようだ';
            case 'executed':         return `⚖️ ${e.name} が処刑されました`;
            case 'saint_executed':   return `👸 聖女 ${e.name} が処刑！人狼陣営が即勝利！`;
            case 'angel_win':        return `⛩️ てるてる坊主 ${e.name} が1日目に処刑、単独勝利！`;
            case 'cat_drag':         return `🐱 猫又の道連れで ${e.name} も死亡`;
            case 'avenger_drag':     return `💀 復讐者の道連れで ${e.name} も死亡`;
            case 'reborn':           return '🕊️ だれかが、死の淵からよみがえった…';   // 👑 名前は出さない
            case 'blessing':         return `✨ ${e.n}票が、どこかへ消えました…`;
            case 'no_execution':     return e.skip ? '⚖️ スキップが最多のため、本日の処刑なし' : '⚖️ 本日の処刑なし';
            default:                 return null;
        }
    }).filter(Boolean);
}

/* ── タイマー管理 ── */
function clearRoomTimer(rid) {
    Pause.drop(rooms[rid]);   // ⏸ 止まっている間にフェーズやゲームが終わったら、一時停止も終わり
    if (roomTimers[rid]) { clearTimeout(roomTimers[rid]); delete roomTimers[rid]; }
    if (rooms[rid]) rooms[rid]._tm = null;
}

/* ── ⏸ 一時停止（しくみは pause.js） ── */
const PAUSE_NG = '⏸ 今は止められません';
const LW_PAUSE_PHASE = { shop: '_shopTimer', ability: '_abilityTimer', council: '_councilTimer', voting: '_voteTimer', wolfAction: '_wolfTimer' };
function wwPause(socket, rid) {
    const room = rooms[rid], me = wwSid(socket);
    if (!room || !room.started || room._over || !Leader.is(room, me)) return;
    const tm = room._tm;
    const ok = tm && roomTimers[rid] && ['night', 'discuss', 'vote'].includes(room.subphase) && Pause.pause(room, {
        phase: room.subphase, by: (room.players.find(p => p.id === me) || {}).name || '', tm,
        send: (ev, d) => io.to(rid).emit(ev, d),
        stop: () => { clearTimeout(roomTimers[rid]); delete roomTimers[rid]; },
        start: ms => { roomTimers[rid] = setTimeout(() => { delete roomTimers[rid]; room._tm = null; tm.cb(); }, ms); },
    });
    if (!ok) socket.emit('pause:ng', PAUSE_NG);
}
function lwPause(socket, roomId) {
    const room = lwRooms[roomId], me = lwSid(socket);
    if (!room || !room.started || !Leader.is(room, me)) return;
    const tm = room._tm, key = LW_PAUSE_PHASE[room.phase];
    const ok = key && tm && tm.key === key && room[key] && !room._lwFinalizing && Pause.pause(room, {
        phase: room.phase, by: (room.players.find(p => p.id === me) || {}).name || '', tm,
        send: (ev, d) => io.to('lw:' + roomId).emit(ev, d),
        stop: () => { clearTimeout(room[key]); room[key] = null; },
        start: ms => { room[key] = setTimeout(() => { room[key] = null; tm.cb(); }, ms); },
        after: () => { if (room.phase === 'shop') lwCheckShopDone(room, roomId); },
    });
    if (!ok) socket.emit('pause:ng', PAUSE_NG);
}

function startTimer(rid, seconds, callback) {
    clearRoomTimer(rid);
    // 0 = 無制限
    io.to(rid).emit('timerStart', { duration: seconds || 0, ts: Date.now() });
    if (seconds && seconds > 0) {
        roomTimers[rid] = setTimeout(() => { delete roomTimers[rid]; if (rooms[rid]) rooms[rid]._tm = null; callback(); }, seconds * 1000);
        // 時間延長（過半数の賛成で+60秒・各フェーズ1回）と、復帰した人への残り時間の再送に使う
        if (rooms[rid]) rooms[rid]._tm = { deadline: Date.now() + seconds * 1000, total: seconds, cb: callback, extended: false, votes: new Set() };
    }
}

/* 選んだ瞬間に演出が出る能力（占い・騎士の断罪 など）は、フェーズの残り5秒で受付を締め切る。
 * 演出が次のフェーズへのカウントダウンと重ならないように。画面側は5秒で締め切り、
 * サーバーは通信の遅れを見込んで4.5秒を切ったら受け付けない。 */
const FX_CUTOFF_MS = 4500;
function fxLate(room) { return !!(room && room._tm && room._tm.deadline - Date.now() < FX_CUTOFF_MS); }

const WW_KNIGHT_FX_WAIT_MS = 4000; // 断罪の演出（約3.6秒）が終わるまで
const WW_MYDEATH_FX_MS    = 3800; // 自分が死んだ時の演出（約4秒）
const WW_EXTEND_SEC = 60;
const WW_FIRST_NIGHT_SEC = 30;   // 第1夜の時間（タイムリミットの設定に関係なく）
const WW_MAX_PLAYERS = 15;   // 1部屋の上限（人間＋CPU）
const WW_MAX_UNLIMITED = 200;   // ♾️ 合言葉「人数制限解除」の部屋の上限（300人でもサーバーは軽いが、一覧を見て投票できるのはこのくらいまで）
const wwMax = room => room && room.unlimited ? WW_MAX_UNLIMITED : WW_MAX_PLAYERS;
/** 時間延長の投票権：生きていて接続中の人間 */
function wwExtendVoters(room) { return room.players.filter(p => !p.cpu && p.alive && p.connected !== false); }

/* ════════ 切断からの復帰（人狼ONLINE） ════════
 * プレイヤーの id は最初の socket.id のまま変えず、戻ってきた新しい接続をその id の
 * Socket.IO ルームへ参加させる（io.to(p.id) の個別通知がそのまま新しい接続に届く）。 */
function wwSid(socket) { return (socket.data && socket.data.wwPid) || socket.id; }
function wwToken() { return require('crypto').randomUUID(); }
/** 本人宛ての情報（占い結果など）を覚えておき、復帰した時に送り直す */
function wwPriv(room, pid, ev, data) {
    room._priv = room._priv || {};
    (room._priv[pid] = room._priv[pid] || []).push({ ev, data });
    io.to(pid).emit(ev, data);
}
/* 🧹 人間が全員切断した部屋は、10分たったら片付ける。誰かが戻ったら取り消して、次に全員切れた時に数え直す */
const EMPTY_T = new WeakMap(), EMPTY_MS = 10 * 60 * 1000;
function emptyTimer(room, fn) { clearTimeout(EMPTY_T.get(room)); EMPTY_T.set(room, setTimeout(fn, EMPTY_MS)); }
function emptyCancel(room) { clearTimeout(EMPTY_T.get(room)); EMPTY_T.delete(room); }

function wwAttach(socket, room, rid, p) {
    emptyCancel(room);
    if (p._dropTimer) { clearTimeout(p._dropTimer); p._dropTimer = null; }
    for (const s of io.sockets.sockets.values()) {
        if (s !== socket && wwSid(s) === p.id) { s.data.wwKicked = true; s.disconnect(true); }
    }
    socket.data.wwPid = p.id;
    socket.join(p.id);
    socket.join(rid);
    socket.roomId = rid;
    const wasOffline = p.connected === false;
    p.connected = true;
    Leader.came(p);
    if (!room.started) {
        socket.emit(room.host === p.id ? 'roomCreated' : 'joinedRoom', { roomId: rid, room: sanitize(room, room.host === p.id, p.id), myToken: p.token, myId: p.id, myName: p.name });
        broadcast(rid);
        return;
    }
    if (room._over) {
        socket.emit('resync', wwResyncPayload(room, rid, p));
        if (room._overPayload) socket.emit('gameOver', Object.assign({}, room._overPayload, { replay: true }));   // replay：エンディングを流し直さない（実績は、まだ数えていない時だけ数える）
        return;
    }
    socket.emit('resync', wwResyncPayload(room, rid, p));
    ((room._priv || {})[p.id] || []).forEach(e => socket.emit(e.ev, e.data));
    if (isVampRole(p.role) && room.subphase === 'night') broadcastVampTally(room, p.id);
    wwSyncLeader(rid);   // 👑 切断していたホストが戻ったら、進行役も戻す
    Pause.sync(room, socket);
    // 🧪 夜明け前に戻ってきた薬師：薬を使うかの窓をもう一度出す
    if (room.subphase === 'dawn' && room._tm && !(room.engine.nightActions || {}).potionSave) {
        const offer = room.engine.potionOffer(), left = Math.ceil((room._tm.deadline - Date.now()) / 1000) - 1;
        if (offer && left > 0 && offer.apos.some(a => a.id === p.id)) socket.emit('potionOffer', { targetId: offer.target.id, name: offer.target.name, seconds: left });
    }
    if (room.subphase === 'roleReveal' && room._rrEnd) {
        socket.emit('roleRevealStart', { seconds: Math.max(1, Math.ceil((room._rrEnd - Date.now()) / 1000)), total: room.players.filter(q => !q.cpu).length });
    }
    if (wasOffline) socket.to(rid).emit('presence', { name: p.name, connected: true, room: sanitize(room) });
}
/** 本人だけの結果メモ（占い・霊媒・神父・探偵など）。再接続した時に画面へ戻すためにサーバーにも残す */
function memoOf(room, pid) { room._memo = room._memo || {}; return (room._memo[pid] = room._memo[pid] || {}); }

const wwSighted = (room, p) => p.role === 'creator' && room.engine.creatorState().sightNight === room.engine.round;   // 👑 今夜の千里眼をもう使ったか
function wwResyncPayload(room, rid, p) {
    const r = ri(p.role);
    const na = room.engine.nightActions || {};
    return {
        roomId: rid, myId: p.id, myName: p.name, myToken: p.token, isHost: room.host === p.id,
        room: sanitize(room, room.host === p.id, p.id),
        role: { role: p.role, roleName: r.name, roleIcon: r.icon, team: r.team, desc: r.desc },
        allies: (room._team || {})[p.id] || null,
        lastBiteRound: p.role === 'vampire' ? (room.engine.lastBites || {})[p.id] ?? null : null,   // 🦇 再接続しても噛める夜が分かるように（本人にだけ）
        subphase: room.subphase,
        from: room.subphase === 'resultAck' ? room._ackFrom : room._wwFrom,   // 結果の確認中・切り替え中に戻ってきた時：画面をどのフェーズの表示にするか
        remain: room._tm ? Math.max(0, Math.ceil((room._tm.deadline - Date.now()) / 1000)) : 0,
        total: room._tm ? room._tm.total : 0,
        myVote: p.id in (room.engine.votes || {}) ? (room.engine.votes[p.id] === GameEngine.SAVE ? 'SAVE' : room.engine.votes[p.id] || 'SKIP') : null,
        cr: wwCreatorInfo(room, p),
        myNightTarget: (na.attackVotes || {})[p.id] || (na.protectVotes || {})[p.id] || (na.divineBy || {})[p.id] || (na.bites || {})[p.id] || (wwSighted(room, p) ? room.engine.creatorState().sightAt : null),   // 🔮 占い師：今夜占った相手も戻す
        seerUsed: !!(room.engine.seerUsedBy && room.engine.seerUsedBy.has(p.id)) || wwSighted(room, p),
        potionUsed: !!(room.engine.potionUsedBy && room.engine.potionUsedBy.has(p.id)),   // 🧪 薬師の薬を使ったか
        knightUsed: !!p.knightUsed,
        extended: !!(room._tm && room._tm.extended),
        memo: { seer: Object.values(memoOf(room, p.id).seer || {}), medium: memoOf(room, p.id).medium || [], sight: Object.values(memoOf(room, p.id).sight || {}) },
        ack: wwAckInfo(room, p.id),   // 結果ウィンドウの途中で戻ってきた時：残り時間・確認した人数・自分が確認済みか
    };
}
/** 結果ウィンドウ（確認待ち）の状態。確認待ちでなければ null（人狼ONLINE・ライフウルフ共通） */
function wwAckInfo(room, pid) {
    if (!room._ackSet || !room._ackVoters || !room._ackEnd) return null;
    return { left: Math.max(1, Math.ceil((room._ackEnd - Date.now()) / 1000)), total: room._ackVoters.size, done: room._ackSet.size, mine: room._ackSet.has(pid), canAck: room._ackVoters.has(pid) };
}

/* ── フェーズ遷移 ── */

/** 人狼陣営の人間プレイヤーに現在の襲撃タリーを送信 */
function broadcastWolfTally(room, rid) {
    const tally = room.engine.getAttackTally();
    room.players.filter(p => isWolfRole(p.role) && !p.cpu && p.alive).forEach(w => {
        io.to(w.id).emit('wolfTargetUpdate', { tally });
    });
}

/** 特定の人狼が誰を狙ったかをログとして仲間（人間）に通知 */
/** 🦇 吸血鬼陣営：仲間が今夜だれを噛もうとしているか。自分と、知っている仲間の分だけを届ける（眷属にも） */
function broadcastVampTally(room, only) {
    const bites = Object.entries(room.engine.nightActions.bites || {});
    room.players.filter(p => isVampRole(p.role) && !p.cpu && p.alive && (!only || p.id === only)).forEach(v => {
        const tally = {};
        bites.forEach(([by, t]) => { if (by === v.id || (v._vampKnown && v._vampKnown.has(by))) tally[t] = (tally[t] || 0) + 1; });
        io.to(v.id).emit('vampTargetUpdate', { tally });
    });
}
function notifyVampTargetChange(room, me, target) {
    broadcastVampTally(room);
    const known = me._vampKnown;
    if (!known) return;
    room.players.filter(p => known.has(p.id) && isVampRole(p.role) && !p.cpu && p.alive)
        .forEach(v => io.to(v.id).emit('vampTargetLog', { text: `🦇 ${me.name} は ${target.name} を噛もうとしています` }));
}
/** 🦇 CPUの吸血鬼が噛む相手を選ぶ：仲間は噛まない。仲間がもう選んでいる人は、ほかにいればさける（1人ずつ別々に噛めるので、手分けする） */
function wwCpuBitePick(room, cpu) {
    const vk = cpu._vampKnown || new Set();
    const pool = wwAlive(room).filter(p => !vk.has(p.id) && p.id !== cpu.id);
    const taken = new Set(Object.entries(room.engine.nightActions.bites || {}).filter(([by]) => by !== cpu.id && vk.has(by)).map(([, t]) => t));
    const free = pool.filter(p => !taken.has(p.id));
    return wwRand(free.length ? free : pool);
}
/** 🦇 人間の吸血鬼が選んだ人を、CPUの仲間も選んでいたら、CPUの方が別の人に変える */
function wwCpuYieldBite(room, me, targetId) {
    const bites = room.engine.nightActions.bites || {};
    room.players.filter(p => p.cpu && p.alive && p.role === 'vampire' && bites[p.id] === targetId && me._vampKnown && me._vampKnown.has(p.id)).forEach(cpu => {
        const t = wwCpuBitePick(room, cpu);
        if (t && t.id !== targetId && room.engine.nightAction('vampire', t.id, cpu.id)) notifyVampTargetChange(room, cpu, t);
    });
}
function notifyWolfTargetChange(room, wolfPlayer, targetPlayer) {
    const text = `🎯 ${wolfPlayer.name} は ${targetPlayer.name} を狙っています`;
    room.players.filter(p => isWolfRole(p.role) && !p.cpu && p.alive).forEach(w => {
        io.to(w.id).emit('wolfTargetLog', { text });
    });
}

/* ── フェーズ切り替えの「3・2・1」演出（人狼ONLINE） ──
 * 次のフェーズへ進む前に全員の画面へカウントダウンを出し、その間は操作を受け付けない */
const WW_TRANSITION_SEC = 3;
function wwCountdown(rid, next, fn) {
    const room = rooms[rid];
    if (!room || room._over || room._wwTransition) return;
    room._wwTransition = true;
    const gen = room._gen;
    clearRoomTimer(rid);
    room._wwFrom  = room.subphase;   // 切り替え中のチャットを、元のフェーズ（夜なら人狼チャット）として扱うため
    room.subphase = 'transition';
    io.to(rid).emit('phaseTransition', { next, seconds: WW_TRANSITION_SEC, round: room.engine.round });
    setTimeout(() => {
        if (room._gen !== gen) return;   // 中断されてロビーに戻った
        room._wwTransition = false;
        if (rooms[rid] !== room || room._over) return;
        fn();
    }, WW_TRANSITION_SEC * 1000);
}
/** 勝敗が決まった：以降のフェーズ進行（タイマー・カウントダウン）をすべて止めてから通知 */
function wwGameOver(rid, room, winner) {
    room._over = true;
    clearRoomTimer(rid);
    room._overPayload = gameOverPayload(room, winner);
    io.to(rid).emit('gameOver', room._overPayload);
    wwEndHost(rid);
}

/* ── ゲーム開始時の役職確認（人狼ONLINE） ──
 * 人間が全員「確認しました」を押すか、20秒たったら第1夜を始める（その間はタイマーも行動も止めておく） */
const WW_ROLE_REVEAL_SEC = 20;
function wwRoleReveal(rid) {
    const room = rooms[rid];
    if (!room) return;
    room.subphase = 'roleReveal';
    room._roleAck = new Set();
    const sec = WW_ROLE_REVEAL_SEC + RoleWish.extraSec(room);   // 🃏 カードを引く時間を足す
    room._rrEnd   = Date.now() + sec * 1000;
    const total = room.players.filter(p => !p.cpu).length;
    io.to(rid).emit('roleRevealStart', { seconds: sec, total });
    if (room._rrTimer) clearTimeout(room._rrTimer);
    room._rrTimer = setTimeout(() => wwRoleRevealDone(rid), sec * 1000);
}
/** 抜けた人を待たない：役職の確認・オープニング・結果の確認で、残りの全員がもう済ませていれば、すぐ次へ */
function wwQuitCheck(rid, room, pid) {
    const humans = room.players.filter(p => !p.cpu && !p.quit);
    if (room.subphase === 'roleReveal' && room._roleAck) {
        room._roleAck.delete(pid);
        if (room._roleAck.size >= humans.length) wwRoleRevealDone(rid);
        else io.to(rid).emit('roleAckProgress', { done: room._roleAck.size, total: humans.length });
    } else if (room.subphase === 'opening' && room._opDone) {
        if (humans.filter(p => p.connected !== false).every(p => room._opDone.has(p.id))) wwOpeningDone(rid);
    } else if (room.subphase === 'resultAck' && room._ackVoters) {
        room._ackVoters.delete(pid); room._ackSet.delete(pid);
        io.to(rid).emit('resultAckProgress', { done: room._ackSet.size, total: room._ackVoters.size });
        if (room._ackSet.size >= room._ackVoters.size && room._ackFinish) room._ackFinish();
    }
}
function wwRoleRevealDone(rid) {
    const room = rooms[rid];
    if (!room || room.subphase !== 'roleReveal') return;
    if (room._rrTimer) { clearTimeout(room._rrTimer); room._rrTimer = null; }
    room._roleAck = null;
    phaseNight(rid);
}

/* ── オープニング（ルームの最初のゲームだけ）：人間が全員見終わるか、34秒たったら役職確認へ ── */
const WW_OPENING_MAX_SEC = 34;
function wwOpeningWait(rid) {
    const room = rooms[rid];
    if (!room) return;
    room.subphase = 'opening';
    room._opDone = new Set();
    const gen = room._gen;
    if (room._opTimer) clearTimeout(room._opTimer);
    room._opTimer = setTimeout(() => wwOpeningDone(rid, gen), WW_OPENING_MAX_SEC * 1000);
}
function wwOpeningDone(rid, gen) {
    const room = rooms[rid];
    if (!room || room.subphase !== 'opening' || (gen !== undefined && room._gen !== gen)) return;
    if (room._opTimer) { clearTimeout(room._opTimer); room._opTimer = null; }
    room._opDone = null;
    wwRoleReveal(rid);
}

/** ゲーム終了後、メンバーと設定（役職構成・時間）を残したまま、ロビーの状態に戻す */
function wwResetRoom(room) {
    if (room._ackTimer) { clearTimeout(room._ackTimer); room._ackTimer = null; }
    if (room._rrTimer)  { clearTimeout(room._rrTimer);  room._rrTimer  = null; }
    if (room._opTimer)  { clearTimeout(room._opTimer);  room._opTimer  = null; }
    room.players.forEach(p => { p.alive = true; p.role = null; p.knightUsed = false; });   // 騎士の断罪の記録も消す
    room.engine       = new GameEngine(room);
    room.started      = false;
    room.subphase     = 'waiting';
    room.lastExecuted = null;
    room._over        = false;
    room._ackFinish   = null;
    room.voteFinished = false;
    room._priv = {}; room._team = {}; room._overPayload = null; room._memo = {};
    room._wwTransition = false;
    room._gen = (room._gen || 0) + 1;   // 進行中だった遅延処理を無効にする
    room.players = room.players.filter(p => !p.quit);   // ゲームを抜けた人は部屋からも外す
    if (!room.players.some(p => p.id === room.host)) { const n = room.players.find(p => !p.cpu); if (n) room.host = n.id; }
}
/** プレイヤーを部屋から外す（ホストなら次の人間へ引き継ぎ、人間がいなくなれば部屋を削除） */
function wwRemovePlayer(rid, pid) {
    const room = rooms[rid];
    if (!room) return;
    const idx = room.players.findIndex(p => p.id === pid);
    if (idx === -1) return;
    const gone = room.players.splice(idx, 1)[0], wasHost = room.host === pid;
    if (room.players.filter(p => !p.cpu).length === 0) { clearRoomTimer(rid); delete rooms[rid]; return; }
    if (wasHost) { const next = room.players.find(p => !p.cpu && p.connected !== false) || room.players.find(p => !p.cpu); if (next) room.host = next.id; }
    const crGone = !room.started && Creator.orphan(room, room.rolePool); if (crGone) { room.rolePool = crGone; io.to(room.host).emit('creatorGone'); }   // 👑 制作者を入れた人がいなくなった：村人に変える
    broadcast(rid);
    if (wasHost) hostPassed(rid, 'hostPassed', room, gone, gone.connected === false ? 'offline' : 'left');
}

function wwStartGame(rid, socket, wished = false, crOk = false) {
    const room = rooms[rid];
    if (!room) return;
    if (room.players.length < 3) { socket.emit('errorMessage', '3人以上必要です'); return; }

    room.rolePool = Creator.orphan(room, room.rolePool) || room.rolePool;   // 👑 制作者を入れた人がいなければ、村人に変える
    const pool  = room.rolePool || {};
    const total = Object.values(pool).reduce((s, n) => s + n, 0);
    if (total === 0) {
        socket.emit('errorMessage', '役職が選択されていません。役職を選んでからスタートしてください'); return;
    }
    if (total !== room.players.length) {
        socket.emit('errorMessage', `役職数(${total})とプレイヤー数(${room.players.length})が一致しません`); return;
    }
    if (!['wolf', 'alpha', 'pup', 'tatari'].some(id => pool[id] > 0)) {
        socket.emit('errorMessage', '人狼系の役職が必要です'); return;
    }
    if (pool.lover > 0 && pool.lover % 2 !== 0) {
        socket.emit('errorMessage', `恋人は2人1組で選択してください（現在${pool.lover}人）`); return;
    }
    if (pool.shared === 1) {
        socket.emit('errorMessage', '共有者は2人以上で選択してください（現在1人）'); return;
    }
    if (pool.heretic > 0 && !(pool.fox > 0)) {
        socket.emit('errorMessage', '背徳者は、妖狐がいる時だけ選べます。妖狐も1人以上選んでください'); return;
    }
    if (!wished && !crOk && Creator.inPool(pool)) { socket.emit('mysteryWarn', {}); return; }   // 👑 人数や役職の数に問題がない時だけ、制作者の警告を出す（「それでも始める」で crOk が付いて戻ってくる）

    // 🎯 希望を出す・自分で決める：先に選ぶ画面を出して、全員が決めたら、ここへ戻ってくる
    if (!wished && RoleWish.open(room, { roomId: rid, alive: () => rooms[rid] === room && !room.started,
        emit: (id, ev, d) => io.to(id).emit(ev, d),
        seat: Creator.seat(room, pool),
        roles: () => RoleList.modeOf(room) === 'full' || RoleWish.modeOf(room) === 'self' ? Creator.without(pool) : null,   // 構成を隠している部屋では教えない（「自分で決める」は1人用で、選ぶために必要）。👑 制作者は選べない
        go: () => wwStartGame(rid, { emit: (ev, d) => io.to(room.host).emit(ev, d) }, true) })) return;

    room.engine.startGame();
    room._hasDawn = room.players.some(p => p.role === 'apothecary');   // 🧪 「夜明け前」をはさむか。開始時に決める（途中で薬師が眷属になっても変えない。変えると噛まれたことがばれる）
    wwCpuReset(room);
    Leader.reset(room);
    // OP・ED は、設定が「あり」の時、ルームの最初のゲームだけ流す
    room._gameNo = (room._gameNo || 0) + 1;
    room._movies = room.ending !== false && room._gameNo === 1;
    room.started  = true;
    room.subphase = 'night';

     // 各プレイヤーに役職を個別送信
    room.players.forEach(p => {
        if (p.cpu) return;
        const r = ri(p.role);
        io.to(p.id).emit('yourRole', { role: p.role, roleName: r.name, roleIcon: r.icon, team: r.team, desc: r.desc, deal: RoleWish.info(room, p.id) });
    });

    // 狼チーム情報
    const wolves   = room.players.filter(p => isWolfRole(p.role));
    const wolfInfo = wolves.map(w => ({ id: w.id, name: w.name }));
    [...wolves, ...room.players.filter(p => p.role === 'fanatic')].forEach(p => {
        if (!p.cpu) { const d = { type: 'wolf', members: wolfInfo }; (room._team = room._team || {})[p.id] = d; io.to(p.id).emit('teamReveal', d); }
    });

    // 妖狐の情報：妖狐同士と背徳者にだけ知らせる。背徳者が誰かは、妖狐にも別の背徳者にも知らせない
    const foxes   = room.players.filter(p => p.role === 'fox');
    const foxInfo = foxes.map(f => ({ id: f.id, name: f.name }));
    [...foxes, ...room.players.filter(p => p.role === 'heretic')].forEach(p => {
        if (!p.cpu) { const d = { type: 'fox', members: foxInfo }; (room._team = room._team || {})[p.id] = d; io.to(p.id).emit('teamReveal', d); }
    });

    // 🦇 吸血鬼が2人以上：最初からお互いを知っている（眷属が増えたら wwVampireTurned で知らせる）
    const vamps = room.players.filter(p => p.role === 'vampire');
    if (vamps.length > 1) vamps.forEach(p => {
        if (!p.cpu) { const d = { type: 'vampire', members: vamps.map(v => ({ id: v.id, name: v.name, role: v.role })) }; (room._team = room._team || {})[p.id] = d; io.to(p.id).emit('teamReveal', d); }
    });

    // 共有者
    const shared = room.players.filter(p => p.role === 'shared');
    shared.forEach(p => {
        if (!p.cpu) { const d = { type: 'shared', members: shared.map(s => ({ id: s.id, name: s.name })) }; (room._team = room._team || {})[p.id] = d; io.to(p.id).emit('teamReveal', d); }
    });

    // 恋人ペア
    const lovers = room.players.filter(p => p.role === 'lover');
    for (let i = 0; i + 1 < lovers.length; i += 2) {
        const pair = lovers.slice(i, i + 2).map(p => ({ id: p.id, name: p.name }));
        lovers.slice(i, i + 2).forEach(p => {
            if (!p.cpu) { const d = { type: 'lover', members: pair }; (room._team = room._team || {})[p.id] = d; io.to(p.id).emit('teamReveal', d); }
        });
    }

    // 初期配役の集計（実際に割り当てられた役職から正確に集計。誰がどれかは含めない）
    const roleCounts  = {};
    room.players.forEach(p => { roleCounts[p.role] = (roleCounts[p.role] || 0) + 1; });
    const roleSummary = Object.entries(roleCounts).map(([id, count]) => {
        const r = ri(id);
        return { id, name: r.name, icon: r.icon, team: r.team, count };
    }).sort((a, b) => b.count - a.count); // 人数の多い順

    RoleList.save(room, id => { const t = ri(id).team; return ['village', 'wolf', 'fox', 'lover'].includes(t) ? t : 'other'; });
    const im = room.infoMode || 'full';   // 隠す設定の時は、役職の内訳そのものを送らない
    const secret = r => r.id === Creator.ID ? Object.assign({}, r, (({ id, name, icon, team }) => ({ id, name, icon, team }))(ri(Creator.MASK))) : r;
    const summaryFor = pid => im === 'full' ? roleSummary.map(r => Creator.knows(room, pid) ? r : secret(r)) : im === 'faction' ? Object.entries(wwFactions(roleCounts)).map(([team, count]) => ({ team, count })) : [];
    room._gameKey = wwToken(); room._votedIds = {};
    const startMsg = pid => ({ ...sanitize(room, false, pid), roleSummary: summaryFor(pid), totalPlayers: room.players.length, infoMode: room.infoMode || 'full', opening: room._movies });
    if (Creator.inPool(room.rolePool)) room.players.forEach(p => { if (!p.cpu) io.to(p.id).emit('gameStarted', startMsg(p.id)); });   // 👑 1人ずつ中身がちがう
    else io.to(rid).emit('gameStarted', startMsg());
    room._over = false;
    // オープニングを流す時は、全員が見終わる（スキップを含む）か時間切れになってから役職確認へ
    if (room._movies) wwOpeningWait(rid);
    else wwRoleReveal(rid);   // 役職確認ウィンドウ（全員が確認 or 20秒）→ 第1夜をすぐ始める
}

/* ── 結果ウィンドウ（夜明け・投票結果）の確認待ち ──
 * 生きている人間が全員「確認しました」を押すか、演出(約3秒)+10秒たったら next() へ進む */
const WW_RESULT_ACK_SEC = 13;
/** 特別な死に方の演出にかかる秒数（roleFx.js の deathScene の長さ＋つなぎ）。襲撃・処刑はふだんの演出に含まれている */
const WW_DEATH_FX_SEC = { curse: 3.3, tatari: 3.3, cat: 3.3, avenger: 3.3, mystery: 3.3, lover: 5.3, heretic: 5.3 };
/** 演出が多い時に、結果ウィンドウの待ち時間をのばす秒数。特別な死に方がなければ 0（ふだんどおり） */
function wwExtraFxSec(room, died) {
    const fx = died.reduce((s, d) => s + (WW_DEATH_FX_SEC[d.cause] || 0), 0);
    return fx ? Math.ceil(fx + 4.5) : 0;   // ＋ 自分の死亡・変身・護衛成功など、本人だけの演出1つ分
}
function wwResultGate(rid, next, died = [], more = 0) {   // more：制作者の演出の分
    const room = rooms[rid];
    if (!room || room._over) return;
    clearRoomTimer(rid);
    room.subphase = 'resultAck';
    // 確認するのは生きている人＋今回死んだばかりの人（自分の死の演出を見てから結果ウィンドウで確認できるように）
    const jd = new Set(died.map(d => d.id));
    const ackSec = WW_RESULT_ACK_SEC + wwExtraFxSec(room, died) + more;
    const voters = room.players.filter(p => !p.cpu && (p.alive || (jd.has(p.id) && p.connected !== false))).map(p => p.id);
    room._ackVoters = new Set(voters);
    room._ackSet = new Set();
    const finish = () => {
        if (room.subphase !== 'resultAck' || room._ackFinish !== finish) return;
        if (room._ackTimer) { clearTimeout(room._ackTimer); room._ackTimer = null; }
        room._ackFinish = null;
        if (rooms[rid] !== room || room._over) return;
        next();
    };
    room._ackFinish = finish;
    io.to(rid).emit('resultAckStart', { seconds: ackSec, total: voters.length });
    room._ackTimer = setTimeout(finish, (voters.length ? ackSec : 4) * 1000);
    room._ackEnd = Date.now() + (voters.length ? ackSec : 4) * 1000;   // 再接続した人に、結果ウィンドウの残り時間を教えるため
}
/** 生きている人の一覧を名前で（処刑・襲撃の前後を比べて、死亡した人を求めるため） */
function wwAliveIds(room) { return new Set(room.players.filter(p => p.alive).map(p => p.id)); }
function wwDiedSince(room, before, events, primaryId) {
    // 死に方（演出用）。役職そのものは伏せ、ログで公開されている範囲の死因だけを送る
    const CAUSE = { night_kill: 'attack', pup_bonus_kill: 'attack', joker_win: 'attack', pup_died: 'attack',
                    fox_seer_kill: 'curse', executed: 'execute', saint_executed: 'execute', angel_win: 'execute',
                    cat_drag: 'cat', avenger_drag: 'avenger', tatari_curse: 'tatari', lover_follow: 'lover', heretic_follow: 'heretic' };
    const causeOf = {};
    (events || []).forEach(e => {
        if (!e.id || !CAUSE[e.type] || causeOf[e.id]) return;
        // 処刑・襲撃の巻き添え（恋人の後追いなど）は、本来の対象と区別する
        if (primaryId && (e.type === 'executed' || e.type === 'night_kill') && e.id !== primaryId) { causeOf[e.id] = 'mystery'; return; }
        causeOf[e.id] = CAUSE[e.type];
    });
    // 演出は死んだ順に流す（妖狐が占われる → 背徳者が後を追う）。出来事の記録にない人は最後
    const order = {};
    (events || []).forEach((e, i) => { if (e.id && CAUSE[e.type] && order[e.id] === undefined) order[e.id] = i; });
    const at = id => order[id] === undefined ? 999 : order[id];
    return room.players.filter(p => before.has(p.id) && !p.alive)
        .map(p => ({ id: p.id, name: p.name, cause: causeOf[p.id] || 'mystery' }))
        .sort((a, b) => at(a.id) - at(b.id));
}

/** 呪い師が人狼に噛まれて人狼に変身した：本人に新しい役職を、人狼側に新しい仲間を知らせる */
/** 🦇 吸血鬼に噛まれて眷属になった：本人に新しい役職を、吸血鬼陣営の全員に仲間を知らせる */
function wwVampireTurned(room, pid, byId, viaLover, pair) {
    const p = room.players.find(q => q.id === pid);
    if (!p) return;
    // 仲間として知らせるのは、噛んだ吸血鬼とその仲間（ほかの吸血鬼・眷属）・噛まれた人
    const biter = room.players.find(q => q.id === byId);
    const known = new Set([...(biter && biter._vampKnown ? biter._vampKnown : []), biter ? biter.id : null, p.id].filter(Boolean));
    const vamps = room.players.filter(q => known.has(q.id));
    vamps.forEach(q => { q._vampKnown = new Set(known); });
    const info = vamps.map(v => ({ id: v.id, name: v.name, role: v.role }));   // role：吸血鬼か眷属かを、仲間の表示で分けるため
    if (!p.cpu) { const r = ri(p.role); io.to(p.id).emit('yourRole', { role: p.role, roleName: r.name, roleIcon: r.icon, team: r.team, desc: r.desc, bitten: true }); }
    vamps.forEach(q => {
        if (q.cpu) return;
        const d = { type: 'vampire', members: info };
        (room._team = room._team || {})[q.id] = d;
        io.to(q.id).emit('teamReveal', d);
        if (q.id === p.id) wwPriv(room, q.id, 'cursedNotice', { text: viaLover === 'mate' ? '💕🦇 恋人が吸血鬼に噛まれ、愛で結ばれたあなたも一緒に眷属になりました。これからは吸血鬼陣営として戦います' : viaLover === 'first' ? '💕🦇 吸血鬼に噛まれ、愛で結ばれた恋人と一緒に眷属になりました。これからは2人で吸血鬼陣営として戦います' : '🦇 吸血鬼に噛まれ、眷属になりました。元の役職の力は失われ、これからは吸血鬼陣営として戦います', self: true, kind: pair ? 'vampire_lover' : 'vampire', pair });
        else wwPriv(room, q.id, 'cursedNotice', { text: `🦇 ${p.name} が新たな眷属になりました`, kind: 'vampire' });
    });
}
function wwCursedTurned(room, pid) {
    const p = room.players.find(q => q.id === pid);
    if (!p) return;
    const wolves   = room.players.filter(q => isWolfRole(q.role));
    const wolfInfo = wolves.map(w => ({ id: w.id, name: w.name }));
    if (!p.cpu) {
        const r = ri(p.role);
        io.to(p.id).emit('yourRole', { role: p.role, roleName: r.name, roleIcon: r.icon, team: r.team, desc: r.desc, cursed: true });
    }
    [...wolves, ...room.players.filter(q => q.role === 'fanatic')].forEach(q => {
        if (q.cpu) return;
        const d = { type: 'wolf', members: wolfInfo };
        (room._team = room._team || {})[q.id] = d;
        io.to(q.id).emit('teamReveal', d);
        if (q.id === p.id) wwPriv(room, q.id, 'cursedNotice', { text: '🧿 人狼に噛まれ、人狼に変身しました。今夜から人狼として襲撃に参加できます', self: true });
        else wwPriv(room, q.id, 'cursedNotice', { text: `🐺 ${p.name} が新たな仲間（人狼）になりました` });
    });
}

/* ════════════════════════════════════════════════════════════════
   🤖 人狼ONLINE の CPU（人間のプレイヤーでも知れる情報だけを使う）
   - 占い師・霊媒師のCPUは、自分の結果を覚えて、議論フェーズのチャットで発表する
   - 狩人のCPUは、信じている占い師（いなければ霊媒師）を守る
   - 人狼陣営のCPUは、ときどき占い師になりすまして嘘の結果を発表する（狂人が優先）
   - 村人陣営のCPUは、発表と自分の情報から点数をつけて投票先を決める
   - 投票は時間差で1人ずつ行う
   強さ：easy＝何も考えない（ランダム・票に乗る）／normal＝推理するが、ときどき見落とす／hard＝全部の情報を使う
════════════════════════════════════════════════════════════════ */
const isEnma = cpu => !!cpu && cpu.cpuLevel === 'enma';   // 閻魔：鬼の推理を土台に、cpuEnma.js の考え方を足す
const isOni = cpu => !!cpu && (cpu.cpuLevel === 'oni' || cpu.cpuLevel === 'enma');   // 👹 鬼：「つよい」の考え方に、cpuOni.js の推理を足す
const wwLv = cpu => isOni(cpu) ? 'hard' : (cpu && cpu.cpuLevel) || 'normal';
const WW_CPU_LEVELS = ['easy', 'normal', 'hard', 'oni', 'enma'];
const ONI_NEED = 100;   // 👹 鬼を足せるのは、実績100個以上のホストだけ
/** 1つの部屋に、鬼と閻魔はまぜない：あとから足したほうに、全員そろえる。変わった時は、お知らせの文を返す */
function oneOni(room, level) {
    if (level !== 'oni' && level !== 'enma') return ''; const l = room.players.filter(p => p.cpu && isOni(p) && p.cpuLevel !== level); if (!l.length) return '';
    l.forEach(p => { p.cpuLevel = level; }); return level === 'enma' ? 'この部屋の鬼は、全員「閻魔」になりました' : 'この部屋の閻魔は、全員「鬼」にもどりました';
}
function wwMind(cpu) { return cpu._mind || (cpu._mind = { know: {}, seer: [], medium: [], favor: null, favorM: null, said: 0, saidM: 0 }); }
/** 陣営（投票の考え方を分けるため）：wolf＝人狼陣営／fox＝妖狐陣営／other＝ジョーカー・てるてる坊主／village＝それ以外 */
function wwSide(role) {
    if (['wolf', 'alpha', 'pup', 'tatari', 'madman', 'fanatic'].includes(role)) return 'wolf';
    if (isVampRole(role)) return 'vampire';
    if (['fox', 'heretic'].includes(role)) return 'fox';
    if (['joker', 'angel'].includes(role)) return 'other';
    return 'village';
}
/** その人が人狼（襲撃する側）だと知っているか：人狼どうしと狂信者は仲間の人狼を知っている */
function wwKnowsWolves(p) { return isWolfRole(p.role) || p.role === 'fanatic'; }
const wwAlive = room => room.players.filter(p => p.alive);
const wwHash = str => { let h = 7; for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0; return h; };
const wwRand = arr => arr.length ? arr[Math.floor(Math.random() * arr.length)] : null;

/** CPUの発言：全員のチャットに流し、発表の内容（claim）は全CPUが覚えられるよう記録する */
function wwCpuSay(room, rid, cpu, message, claim) {
    if (!room || room._over || !cpu.alive || !['discuss', 'vote'].includes(room.subphase)) return false;
    io.to(rid).emit('chat', { name: cpu.name, message, isWolfChat: false });
    if (claim) {
        (room._claims = room._claims || []).push(Object.assign({ by: cpu.id, round: room.engine.round }, claim));
        CpuTalk.onClaim(wwTalk(room, rid), { by: cpu.id, kind: claim.kind, target: claim.target, isWolf: claim.isWolf });
    }
    return true;
}
/** 💬 おしゃべり（cpuTalk.js）に渡す道具。読むための関数と、話す・予約するだけ */
/** 🗣️ そのCPUが、人の言葉で考えを変えたか（今の気持ちで投票するなら、言われた通りになるか）。「あやしい」で変えた時は、口に出したことを覚えて守る */
function cpuSwayed(room, cpu, me, x, kind, targetOf) {
    if (cpu.id === x.id || !CpuSway.believes(room, cpu, me.id, x.id)) return false;
    const t = targetOf(room, cpu), hit = !!t && t.id === x.id;
    if (kind !== 'bad') return !hit;
    if (hit) CpuSway.pledge(room, cpu, me.id, x.id);
    return hit;
}
function wwTalk(room, rid) {
    const gen = room._gen;
    return { room, heard: cpu => wwHeard(room, cpu), contradict: wwSeerContradict, knowsWolves: wwKnowsWolves, isWolf: isWolfRole, level: wwLv, read: (cpu, own) => oniRead(room, cpu, own),
        say: (cpu, text) => wwCpuSay(room, rid, cpu, text),
        // 🗣️ 人間の言葉で、CPUの投票が少し動く（cpuSway.js）
        sway: (me, x, kind) => CpuSway.note(room, me, x, kind), pledged: cpu => CpuSway.pledged(room, cpu),
        swayed: (cpu, me, x, kind) => wwSide(cpu.role) !== 'vampire' && room.engine.votes[cpu.id] === undefined && cpuSwayed(room, cpu, me, x, kind, wwCpuVoteTarget),
        memory: () => room.players.some(p => isEnma(p) && p.alive) ? Enma.memory(room, room.engine.round) : null,
        later: (fn, ms) => Pause.later(room, () => { if (room._gen === gen && !room._over && rooms[rid] === room) fn(); }, ms),
        // 🤫 仲間だけのチャット
        teamSay: (cpu, text) => wwTeamCpuSay(room, cpu, text), mates: me => wwTeamCpus(room, me), night: () => room.subphase === 'night' && room.engine.round > 1,
        target: p => room.players.find(q => q.id === room.engine.nightActions.attackVotes[p.id] && q.alive) || null,
        aim: (me, x) => wwWolfAim(room, rid, me, x), drop: (me, x) => wwWolfDrop(room, rid, me, x) };
}
/** 🐺 夜の仲間チャットの「〇〇を狙おう」：言った人の狙いを変え、CPUの人狼も少しずつ合わせる。人間の仲間には、おすすめの印だけ出す（勝手には変えない） */
function wwWolfAim(room, rid, me, x) {
    if (room.subphase !== 'night' || room.engine.round <= 1 || !me.alive || !x.alive || isWolfRole(x.role)) return false;
    if (room.engine.nightActions.attackVotes[me.id] !== x.id) {
        if (!room.engine.nightAction(me.role, x.id, me.id)) return false;
        notifyWolfTargetChange(room, me, x);
    }
    broadcastWolfTally(room, rid);
    io.to(me.id).emit('aimSet', { targetId: x.id });
    room.players.filter(p => !p.cpu && p.alive && p.id !== me.id && isWolfRole(p.role)).forEach(p => io.to(p.id).emit('wolfSuggest', { targetId: x.id, by: me.name }));
    room._cpuFollow = x.id;
    room.players.filter(p => p.cpu && p.alive && isWolfRole(p.role)).forEach((cpu, i) => Pause.later(room, () => {
        if (rooms[rid] !== room || room.subphase !== 'night' || room._cpuFollow !== x.id || !cpu.alive || !x.alive || room.engine.nightActions.attackVotes[cpu.id] === x.id) return;
        room.engine.nightAction(cpu.role, x.id, cpu.id); notifyWolfTargetChange(room, cpu, x); broadcastWolfTally(room, rid);
    }, 500 + Math.min(i, 3) * 350));
    return true;
}
/** 🐺 「〇〇はやめよう」：ほかの人間の仲間が選んだ人がいればその人、いなければCPUが選び直した人に変える。新しい相手を返す */
function wwWolfDrop(room, rid, me, x) {
    const V = room.engine.nightActions.attackVotes, ok = id => id && id !== x.id && room.players.find(p => p.id === id && p.alive && !isWolfRole(p.role));
    const cpus = room.players.filter(p => p.cpu && p.alive && isWolfRole(p.role));
    let to = ok(V[me.id]) || room.players.filter(p => !p.cpu && p.alive && isWolfRole(p.role)).map(p => ok(V[p.id])).find(Boolean);
    for (let i = 0; !to && cpus.length && i < 12; i++) { const t = wwCpuAttackPick(room, cpus[0]); to = t && ok(t.id); }
    if (!to) to = wwRand(room.players.filter(p => ok(p.id)));
    return to && wwWolfAim(room, rid, me, to) ? to : null;
}
/** 🐺 合わせている途中で夜が終わった時：残りのCPUも、まとめて合わせる */
function wwWolfFollowNow(room, rid) {
    const t = room._cpuFollow && room.players.find(p => p.id === room._cpuFollow && p.alive); room._cpuFollow = null;
    if (t) wwCpuFollowWolf(room, rid, t);
}
/** 🤫 その人と仲間だけのチャットができる、生きているCPU（本人が知らされている仲間だけ） */
function wwTeamCpus(room, me) {
    const list = room.players.filter(p => p.cpu && p.alive && p.id !== me.id);
    if (isWolfRole(me.role)) return list.filter(p => isWolfRole(p.role));
    if (isVampRole(me.role)) return list.filter(p => me._vampKnown && me._vampKnown.has(p.id) && isVampRole(p.role));
    if (me.role === 'fox') return list.filter(p => p.role === 'fox');
    const team = ['lover', 'shared'].includes(me.role) && (room._team || {})[me.id];
    return team && team.type === me.role ? list.filter(p => p.role === me.role && team.members.some(m => m.id === p.id)) : [];
}
/** 🤫 CPUの発言を、仲間の人間にだけ届ける。話せる時間でなければ送らない（昼は、設定が「いつでも」の時だけ） */
function wwTeamCpuSay(room, cpu, message) {
    if (!cpu.alive || !(room.subphase === 'night' || (room.teamChat === 'always' && ['discuss', 'vote'].includes(room.subphase)))) return false;
    const to = room.players.filter(p => !p.cpu && p.alive && wwTeamCpus(room, p).includes(cpu));
    const flag = isWolfRole(cpu.role) ? 'isWolfChat' : isVampRole(cpu.role) ? 'isVampChat' : cpu.role === 'fox' ? 'isFoxChat' : cpu.role === 'lover' ? 'isLoverChat' : 'isSharedChat';
    to.forEach(p => io.to(p.id).emit('chat', { name: cpu.name, message, [flag]: true }));
    return to.length > 0;
}
/** 🗳️ 「もう票が入っている人に合わせる」強さ：人数が多いほど弱くする（1人に票が集まりすぎないように。両方のゲームで使う） */
const CPU_FOLLOW_EASY = 0.5;   // かんたん：票の多い人に乗る確率
const cpuFollow = room => Math.min(1, 5 / Math.max(1, room.players.filter(p => p.alive && !p.quit).length));
/** そのCPUが聞いた発表（ふつうは2割を聞き逃す） */
function wwHeard(room, cpu) {
    const lv = wwLv(cpu);
    // 誰がどの発表を聞き逃すかは、CPU と発表の組み合わせごとに決まる（毎回変わらない）
    return (room._claims || []).filter(c => c.by === cpu.id || lv === 'hard' || wwHash(cpu.id + '|' + c.by + '|' + c.target + '|' + c.round) % 10 >= 2);
}
/** 占い師を名乗る人と、霊媒師を名乗る人（名乗った順） */
const wwClaimers = (claims, kind) => [...new Set(claims.filter(c => c.kind === kind).map(c => c.by))];

/** 占い師の名乗りのうち、霊媒の結果と食い違うもの（＝偽物）を数える */
function wwSeerContradict(claims, seerId, mediumIds) {
    let bad = 0;
    claims.filter(c => c.kind === 'seer' && c.by === seerId).forEach(c => {
        claims.filter(m => m.kind === 'medium' && mediumIds.includes(m.by) && m.target === c.target)
            .forEach(m => { if (m.isWolf !== c.isWolf) bad++; });
    });
    return bad;
}

/** 議論フェーズ：CPUが結果を発表する（少しずつ時間をずらして） */
function wwCpuDiscussTalk(room, rid) {
    const gen = room._gen;
    const nm = id => (room.players.find(p => p.id === id) || {}).name || '？';
    const cpus = room.players.filter(p => p.cpu && p.alive);
    let delay = 1500;
    const later = fn => { const d = delay + Math.random() * 1500; delay += 1800; Pause.later(room, () => { if (room._gen === gen && !room._over) fn(); }, d); };
    cpus.forEach(cpu => {
        if (wwLv(cpu) === 'easy') return;   // かんたん：結果を発表しない
        const m = wwMind(cpu);
        if (cpu.role === 'seer' && m.seer.length > m.said) {
            m.seer.slice(m.said).forEach(r => later(() => wwCpuSay(room, rid, cpu,
                `【占い師】${nm(r.target)} を占ったら……${r.isWolf ? '🐺 人狼でした！' : '🕊️ 人狼ではありませんでした'}`, { kind: 'seer', target: r.target, isWolf: r.isWolf })));
            m.said = m.seer.length;
        }
        if (cpu.role === 'medium' && m.medium.length > m.saidM) {
            m.medium.slice(m.saidM).forEach(r => later(() => wwCpuSay(room, rid, cpu,
                `【霊媒師】処刑された ${nm(r.target)} は……${r.isWolf ? '🐺 人狼でした！' : '🕊️ 人狼ではありませんでした'}`, { kind: 'medium', target: r.target, isWolf: r.isWolf })));
            m.saidM = m.medium.length;
        }
    });
    // 人狼陣営のなりすまし（偽の占い師）
    const claims = room._claims || [];
    if (cpus.some(p => isOni(p) && wwSide(p.role) === 'wolf') && oniMood(room).plan && Oni.after(room, {}, () => 1)) { oniFakeTalk(room, rid, cpus, later, nm); room._fakeDecided = true; }
    else {
    const wolfSide = cpus.filter(p => wwSide(p.role) === 'wolf' && wwLv(p) !== 'easy');
    if (!room._fakeSeerId && wolfSide.length) {
        const hard = wolfSide.filter(p => wwLv(p) === 'hard');
        // 自分が人狼だと言われた人狼（つよい）は、言い返すために名乗る
        const accused = hard.filter(p => isWolfRole(p.role) && claims.some(c => c.kind === 'seer' && c.target === p.id && c.isWolf && !c.fake));
        if (accused.length) { if (Math.random() < 0.7) room._fakeSeerId = accused[0].id; }
        else if (!room._fakeDecided) {
            room._fakeDecided = true;
            // 狂人がいれば狂人がなりすます（人狼が名乗るより安全）。つよいほど名乗りやすい
            const madmen = wolfSide.filter(p => p.role === 'madman' || p.role === 'fanatic');
            const pick = madmen.length ? wwRand(madmen) : wwRand(wolfSide);
            const pr = madmen.length ? (wwLv(pick) === 'hard' ? 0.85 : 0.6) : (wwLv(pick) === 'hard' ? 0.45 : 0.3);
            if (pick && Math.random() < pr) room._fakeSeerId = pick.id;
        }
    }
    const fake = room._fakeSeerId && cpus.find(p => p.id === room._fakeSeerId);
    if (fake && room.engine.round > (fake._fakeLastRound || 0)) {
        fake._fakeLastRound = room.engine.round;
        const m = wwMind(fake);
        m.fakeSaid = m.fakeSaid || new Set();
        const knows = wwKnowsWolves(fake);
        const others = wwAlive(room).filter(p => p.id !== fake.id && !m.fakeSaid.has(p.id));
        const nonWolf = knows ? others.filter(p => !isWolfRole(p.role)) : others;
        const hard = wwLv(fake) === 'hard';
        // 霊媒で「人狼ではない」と出た人などに「人狼」と言うと嘘がばれる → つよいは避ける
        const cleared = new Set(claims.filter(c => c.kind === 'medium' && !c.isWolf).map(c => c.target));
        const accuser = claims.find(c => c.kind === 'seer' && c.target === fake.id && c.isWolf);
        const rivals = hard ? nonWolf.filter(p => claims.some(c => c.kind === 'seer' && c.by === p.id)) : [];
        let target = null, isWolf = true;
        if (accuser && room.players.some(p => p.id === accuser.by && p.alive)) target = room.players.find(p => p.id === accuser.by);
        else if (rivals.length) target = rivals[0];
        else {
            const pool = hard ? nonWolf.filter(p => !cleared.has(p.id)) : nonWolf;
            if (pool.length && Math.random() < 0.6) target = wwRand(pool);
            else {
                // 白（人狼ではない）と言う：人狼を知っていれば仲間を白にしてかばう
                const allies = knows ? others.filter(p => isWolfRole(p.role)) : [];
                target = (allies.length && Math.random() < 0.6) ? wwRand(allies) : wwRand(others); isWolf = false;
            }
        }
        if (target) {
            m.fakeSaid.add(target.id);
            later(() => wwCpuSay(room, rid, fake,
                `【占い師】${target.name} を占ったら……${isWolf ? '🐺 人狼でした！' : '🕊️ 人狼ではありませんでした'}`, { kind: 'seer', target: target.id, isWolf, fake: true }));
        }
    }
    }
    cpus.filter(p => p.role === 'heretic' && wwLv(p) !== 'easy').forEach(h => wwCpuHereticTalk(room, rid, h, later));
    // 騎士：信じている占い師が「人狼」と言った相手を断罪する（1ゲーム1回）
    cpus.filter(p => p.role === 'knight' && !p.knightUsed && wwLv(p) !== 'easy').forEach(k => {
        later(() => {
            if (room.subphase !== 'discuss' || !k.alive || k.knightUsed) return;
            const t = wwKnightPick(room, k);
            if (t && Math.random() < (wwLv(k) === 'hard' ? 0.8 : 0.45)) wwKnightAccuse(room, rid, k, t.id);
        });
    });
}

/** 👹 この試合の鬼の本気度（役職が決まった時に1回だけ決める）。人間が1人の部屋だけ、その人の敵の側を強くする。だれかを狙うことはしない
 *  plan … 人狼陣営が、うその名乗りを計画するか／max … うそを名乗る人の上限 */
function oniMood(room) {
    if (room._oniMood) return room._oniMood;
    const hs = room.players.filter(p => !p.cpu), n = room.players.length, s = hs.length === 1 ? wwSide(hs[0].role) : 'mix';
    if (room.players.some(isEnma)) return room._oniMood = Enma.mood(room, s);   // 閻魔：手かげんしない
    const t = OniTable.pick(room.rolePool || {}, n, s), D = {}, P = t.p, dull = t.du;
    if (s === 'village' && Math.random() < dull) room.players.forEach(p => { if (p.cpu && wwSide(p.role) !== 'wolf') D[p.id] = 1; });
    return room._oniMood = { side: s, plan: Math.random() < P, max: ['madman', 'fanatic'].some(r => (room.rolePool || {})[r] > 0) ? 2 : 1, dull: D, sig: t.sig, fl: t.fl };
}
/** 👹 鬼の人狼陣営のうそ：「これを言ったら、村からどう見えるか」を先に計算して、いちばん得なことを言う */
function oniFakeTalk(room, rid, cpus, later, nm) {
    const team = cpus.filter(p => isOni(p) && wwSide(p.role) === 'wolf'), S = room._oniFake = room._oniFake || {}, day = room.engine.round;
    const real = room.players.filter(p => isWolfRole(p.role)).map(p => p.id);
    // そのCPUから見た「守りたい人」：人狼・狂信者は本当の仲間。狂人は知らないので、自分の推理であやしいと思う人
    const aimOf = f => { const g = wwKnowsWolves(f) ? null : Oni.of(room, f, { know: {} }); if (isEnma(f)) return q => Enma.danger(q, wwAlive(room), p => g ? g[p.id] : real.includes(p.id) ? 1 : 0) + (isWolfRole(f.role) ? 0 : .02 * q[f.id]); return q => wwAlive(room).reduce((a, p) => a + q[p.id] * (g ? g[p.id] : real.includes(p.id) ? 1 : 0), 0) + (isWolfRole(f.role) ? 0 : .1 * q[f.id]); };
    const say = (f, c) => {
        S[f.id] = S[f.id] || { kind: c.kind, said: [], day: 0 }; S[f.id].said.push(c.target); S[f.id].day = day;
        const col = c.isWolf ? '🐺 人狼でした！' : '🕊️ 人狼ではありませんでした';
        wwCpuSay(room, rid, f, c.kind === 'seer' ? `【占い師】${nm(c.target)} を占ったら……${col}` : `【霊媒師】処刑された ${nm(c.target)} は……${col}`, { kind: c.kind, target: c.target, isWolf: c.isWolf, fake: true });
        if (c.kind === 'seer' && !room._fakeSeerId) room._fakeSeerId = f.id;
    };
    const options = (f, kind) => {
        const st = S[f.id], said = st ? st.said : [], out = [];
        if (kind === 'medium') { if (room._oniExDay === day - 1 && room._oniEx) [true, false].forEach(w => out.push({ kind, by: f.id, target: room._oniEx, isWolf: w })); return out; }
        wwAlive(room).filter(p => p.id !== f.id && !said.includes(p.id)).forEach(p => [true, false].forEach(w => out.push({ kind, by: f.id, target: p.id, isWolf: w })));
        return out;
    };
    const best = (f, kind) => { const aim = aimOf(f); let b = null; const all = []; options(f, kind).forEach(c => { const v = Oni.after(room, { claims: [c] }, aim); if (v !== null) { all.push({ v, c }); if (!b || v < b.v) b = { v, c }; } });
        if (b && isEnma(f) && wwKnowsWolves(f) && Enma.deep(room) >= 0 && !wwFoxAtLarge(room)) {   // 閻魔：良さそうなうそを、先の日まで読んで選ぶ
            const W = new Set(real); let t = null;
            all.sort((x, y) => x.v - y.v).slice(0, Enma.use(room).cN).forEach(x => { const o = Oni.view(room, null, null); o.claims = o.claims.concat(x.c); const v = Enma.look(Oni, o, W, Enma.deep(room)); if (v !== null && (!t || v < t.v)) t = { v, c: x.c, d: x.v }; });
            if (t) b = { v: t.d, c: t.c };
        }
        return b; };
    // もう名乗っている人は、毎日つづける
    team.filter(f => S[f.id]).forEach(f => later(() => { if (!f.alive || S[f.id].day === day) return; const b = best(f, S[f.id].kind); if (b) say(f, b.c); }));
    // 新しく名乗るか（同じ陣営で2人まで）。言わない時より得な時だけ
    later(() => {
        if (Object.keys(S).length >= oniMood(room).max) return;
        let b = null;
        team.filter(f => f.alive && !S[f.id]).forEach(f => {
            const base = Oni.after(room, {}, aimOf(f));
            ['seer', 'medium'].forEach(kind => {
                if (!((room.rolePool || {})[kind] > 0) || (kind === 'seer' && day > 2 && !(room._claims || []).some(c => c.target === f.id && c.isWolf))) return;
                const x = best(f, kind); if (!x) return; const gain = base - x.v ;
                if (gain > (isEnma(f) ? (Object.keys(S).length ? Enma.use(room).g2 : Enma.use(room).g1) : Object.keys(S).length ? .02 : -1) && (!b || gain > b.gain)) b = { gain, f, c: x.c };
            });
        });
        if (b) say(b.f, b.c);
    });
}

/** 🎭 背徳者CPU：ときどき占い師になりすまして妖狐を守る（知っているのは妖狐が誰かだけ。人狼や別の背徳者は知らない）
 *  ・妖狐を「人狼ではない」と言ってかばう  ・妖狐を人狼だと言った占い師には「人狼だ」と言い返す */
function wwCpuHereticTalk(room, rid, h, later) {
    const m = wwMind(h), claims = room._claims || [], hard = wwLv(h) === 'hard';
    const foxes = wwAlive(room).filter(p => p.role === 'fox');
    if (!foxes.length || m.herRound === room.engine.round) return;
    m.herRound = room.engine.round;
    const accuser = claims.find(c => c.kind === 'seer' && c.isWolf && c.by !== h.id && (c.target === h.id || foxes.some(f => f.id === c.target)) && room.players.some(p => p.id === c.by && p.alive));
    if (!m.herFake) {
        const others = wwClaimers(claims, 'seer').length;
        const first = !m.herDecided; m.herDecided = true;
        // 名乗るかどうかは最初の日に決める（占い師が何人も名乗っていると怪しまれるので控えめに）。妖狐が疑われたら、守るために名乗りやすい
        const pr = accuser ? (hard ? 0.8 : 0.6) : first ? (hard ? 0.6 : 0.4) * (others >= 2 ? 0.3 : 1) : 0;
        if (Math.random() >= pr) return;
        m.herFake = true;
    }
    const said = m.herSaid = m.herSaid || new Set();
    const rest = wwAlive(room).filter(p => p.id !== h.id && !said.has(p.id));
    const others = rest.filter(p => p.role !== 'fox'), fx = rest.filter(p => p.role === 'fox');
    let target = null, isWolf = false;
    if (accuser && !said.has(accuser.by)) { target = room.players.find(p => p.id === accuser.by); isWolf = true; }
    else if (fx.length && (accuser || Math.random() < (hard ? 0.5 : 0.65))) target = wwRand(fx);   // 妖狐をかばう
    else if (others.length) { target = wwRand(others); isWolf = Math.random() < 0.4; }               // 本物らしく見せる
    if (!target) return;
    said.add(target.id);
    later(() => wwCpuSay(room, rid, h,
        `【占い師】${target.name} を占ったら……${isWolf ? '🐺 人狼でした！' : '🕊️ 人狼ではありませんでした'}`, { kind: 'seer', target: target.id, isWolf }));
}

/** 騎士CPU：確かな証拠がある相手だけを断罪する（ただ1人の占い師が「人狼」と言った人／霊媒と食い違う偽の占い師） */
function wwKnightPick(room, k) {
    const claims = wwHeard(room, k);
    const seerBy = wwClaimers(claims, 'seer'), medBy = wwClaimers(claims, 'medium');
    const trustedMed = medBy.length === 1 ? medBy : [];
    const liar = seerBy.filter(id => wwSeerContradict(claims, id, trustedMed) > 0);
    const live = seerBy.filter(id => !liar.includes(id));
    const alive = id => room.players.some(p => p.id === id && p.alive && p.id !== k.id);
    // 偽物だとわかった占い師は、人狼かもしれないが狂人かもしれない → つよいだけが狙う（ふつうは確実な黒だけ）
    const cands = [];
    if (live.length === 1) claims.filter(c => c.kind === 'seer' && c.by === live[0] && c.isWolf).forEach(c => cands.push(c.target));
    if (wwLv(k) === 'hard' && live.length === 1) liar.forEach(id => cands.push(id));
    const id = cands.find(alive);
    return id ? room.players.find(p => p.id === id) : null;
}
/** 村人陣営のCPUが、その人をどれくらい怪しいと思うか（高いほど投票したい） */
function wwCpuVillageScore(room, cpu, p, tally) {
    const m = wwMind(cpu), lv = wwLv(cpu);
    const claims = wwHeard(room, cpu), q = isOni(cpu) && !oniMood(room).dull[cpu.id] ? Oni.of(room, cpu, m) : null;
    if (q) return oniVillageScore(room, cpu, p, tally, q);
    let s = Math.random() * (lv === 'hard' ? 15 : 30) + (tally[p.id] || 0) * (lv === 'hard' ? 8 : 9) * cpuFollow(room);
    if (m.know[p.id] === true) s += 200;
    if (m.know[p.id] === false) s -= 120;
    if (cpu.role === 'shared' && p.role === 'shared') s -= 300;             // 共有者どうしは仲間だとわかっている
    if (cpu.loverId === p.id) s -= 300;                                      // 恋人は相手を処刑したくない
    const seerBy = wwClaimers(claims, 'seer');
    const medBy = wwClaimers(claims, 'medium');
    const iAmSeer = cpu.role === 'seer', iAmMed = cpu.role === 'medium';
    // 霊媒の結果と食い違う占い師は偽物（つよい・ふつう）
    const trustedMed = iAmMed ? [cpu.id] : medBy.length === 1 ? medBy : [];
    const liar = new Set(seerBy.filter(id => id !== cpu.id && wwSeerContradict(claims, id, trustedMed) > 0));
    const live = seerBy.filter(id => !liar.has(id));
    if (!iAmSeer && live.length >= 2 && (!m.favor || !live.includes(m.favor))) m.favor = wwRand(live);
    const trust = by => by === cpu.id ? 1 : liar.has(by) ? 0 : iAmSeer ? 0 : live.length <= 1 ? 0.85 : by === m.favor ? 0.7 : 0.15;
    if (liar.has(p.id)) s += lv === 'hard' ? 130 : 80;
    if (iAmSeer && seerBy.includes(p.id) && p.id !== cpu.id) s += 130;       // 本物の占い師から見れば、名乗った他の人は偽物
    else if (live.length >= 2 && live.includes(p.id) && p.id !== m.favor) s += 25;
    if (iAmMed && medBy.includes(p.id) && p.id !== cpu.id) s += 110;         // 霊媒師を名乗った他の人は偽物
    claims.forEach(c => {
        if (c.target !== p.id) return;
        if (c.kind === 'seer') s += c.isWolf ? 75 * trust(c.by) : -30 * trust(c.by);
    });
    // 🦊 妖狐がいるうちは、まだ占われていない人を少し多めに疑う（妖狐を残したまま終わると、勝ちを横取りされるため）
    if (lv !== 'easy' && wwFoxAtLarge(room) && m.know[p.id] === undefined && !wwNotFox(claims, p) && !seerBy.includes(p.id) && !medBy.includes(p.id)) s += lv === 'hard' ? 22 : 14;
    // 🦊 最後の人狼だと思う人は、妖狐を見つけるまで処刑を待つ
    if (lv !== 'easy' && (m.know[p.id] === true || claims.some(c => c.kind === 'seer' && c.target === p.id && c.isWolf && trust(c.by) >= 0.7))
        && wwHoldLastWolf(room, claims, by => claims.some(c => c.by === by && c.kind === 'medium') ? (trustedMed.includes(by) ? 1 : 0) : trust(by))) s -= m.know[p.id] === true ? 230 : 110;
    // 自分を人狼だと言った占い師は嘘つき
    if (claims.some(c => c.kind === 'seer' && c.by === p.id && c.target === cpu.id && c.isWolf)) s += 140;
    // 占い師・霊媒師を名乗っていて信じられている人は、処刑しない
    if (live.length === 1 && live[0] === p.id) s -= 60;
    if (medBy.length === 1 && medBy[0] === p.id) s -= 50;
    // 🗣️ 人間の言葉（「人狼」と言われている人の言葉は信じない）
    s += CpuSway.score(room, cpu, p, by => m.know[by] === true || claims.some(c => c.kind === 'seer' && c.isWolf && c.target === by && trust(c.by) >= 0.7));
    return s;
}
/** 👹 おしゃべり用：鬼が今いちばんあやしいと思う人。投票の計算と同じ推理（くじは使わない）。own … 仲間の人狼でもよいか（人狼は、村からどう見えるかで話す） */
function oniRead(room, cpu, own) {
    if (!isOni(cpu)) return null;
    return calmRandom(() => {
        const wolf = wwSide(cpu.role) === 'wolf'; if (wolf ? !wwKnowsWolves(cpu) : wwSide(cpu.role) !== 'village' || oniMood(room).dull[cpu.id]) return null;
        const q = Oni.of(room, wolf ? null : cpu, wolf ? null : wwMind(cpu)); if (!q || oniFox(room, q)) return null;
        const l = wwAlive(room).filter(p => p.id !== cpu.id && !(wolf && !own && isWolfRole(p.role)) && cpu.loverId !== p.id && !(cpu.role === 'shared' && p.role === 'shared')).sort((a, b) => q[b.id] - q[a.id])[0];
        return l ? { id: l.id, q: q[l.id] } : null;
    });
}
/** おしゃべりの中で計算する時：CPUの行動のくじ（Math.random）の順番を動かさない */
function calmRandom(fn) { const r = Math.random; Math.random = () => require('crypto').randomInt(0, 1 << 30) / (1 << 30); try { return fn(); } finally { Math.random = r; } }
/** 👹 妖狐がまだいそうな時：{ f(p) 妖狐かもしれない度合い, left 残りの人狼の人数（予想） }。いなければ null */
function oniFox(room, q, know) {
    if (!wwFoxAtLarge(room)) return null;
    const claims = room._claims || [], live = wwAlive(room), ok = p => !wwNotFox(claims, p) && !(know && know.has(p.id)) && !claims.some(c => c.by === p.id && c.kind !== 'bino');
    const c = live.filter(ok), tot = c.reduce((a, p) => a + 1 - q[p.id], 0) || 1;
    return { f: p => c.includes(p) ? (1 - q[p.id]) / tot : 0, left: live.reduce((a, p) => a + q[p.id], 0) };
}
/** 👹 鬼の村人：つじつまの合う組み合わせから出した「人狼らしさ」で決める。迷ったら、票をまとめる */
function oniVillageScore(room, cpu, p, tally, q) {
    const claims = room._claims || [], m = wwMind(cpu);
    if (cpu.role === 'shared' && p.role === 'shared') return -300;
    if (cpu.loverId === p.id) return -300;
    let s = q[p.id] * 300 + (tally[p.id] || 0) * 9 * cpuFollow(room) + Math.random() * 3;
    const fx = oniFox(room, q, new Set(m.seer.filter(r => r.round >= 2 && !r.isWolf).map(r => r.target)));
    if (fx) s = fx.left < oniMood(room).fl ? fx.f(p) * 900 - q[p.id] * 300 + (tally[p.id] || 0) * 9 * cpuFollow(room) : s + fx.f(p) * 250;   // 🦊 最後の人狼を先に処刑すると、妖狐に横取りされる
    s += CpuSway.score(room, cpu, p, by => (q[by] || 0) > .5) * .6;
    return s;
}
/** 🦊 人狼から見た「妖狐かもしれない」度合い：襲撃が防がれた回数（狩人の護衛かもしれないので確実ではない）。
 *  役職構成が公開されていて、妖狐がいるゲームの時だけ考える */
function wwFoxHint(room, id) {
    if (!((room.rolePool || {}).fox > 0) || (room.infoMode || 'full') !== 'full') return 0;
    return Math.min(2, (room._wwBlockedCnt || {})[id] || 0);
}
/** 🦊 妖狐がまだ生きているかもしれないゲームか（役職構成が公開されている時だけ。占いで命を落とした・背徳者が後を追った、で妖狐の死は全員にわかる） */
function wwFoxAtLarge(room) { return (room.rolePool || {}).fox > 0 && (room.infoMode || 'full') === 'full' && !room._wwFoxGone; }
/** 🦊 妖狐ではないとわかっている人：2夜目からの占いで「人狼ではなかった」と発表されて、まだ生きている人（妖狐なら占われた夜に死んでいる）。
 *  1夜目は妖狐を占っても死なないので、1日目の「人狼ではなかった」だけでは、妖狐の疑いは晴れない */
function wwNotFox(claims, p) { return claims.some(c => c.kind === 'seer' && c.target === p.id && !c.isWolf && c.round >= 2); }
/** 🦊 人狼が残り1人で、妖狐がまだ生きていそうな時：最後の人狼を処刑すると妖狐に勝ちを横取りされるので、余裕があれば（5人以上）先に妖狐を探す */
function wwHoldLastWolf(room, claims, trust) {
    if (!wwFoxAtLarge(room) || wwAlive(room).length < 5) return false;
    const rp = room.rolePool || {}, total = (rp.wolf || 0) + (rp.alpha || 0) + (rp.pup || 0) + (rp.tatari || 0);
    const gone = new Set(claims.filter(c => (c.kind === 'medium' || c.kind === 'seer') && c.isWolf && trust(c.by) >= 0.7 && room.players.some(q => q.id === c.target && !q.alive)).map(c => c.target));
    return total - gone.size === 1;
}
/** 人狼陣営のCPU：仲間は避け、仲間を人狼だと言った人や本物らしい占い師・票が集まっている村人を狙う */
function wwCpuWolfScore(room, cpu, p, tally) {
    const claims = room._claims || [];
    const hard = wwLv(cpu) === 'hard';
    const knows = wwKnowsWolves(cpu);
    if (isOni(cpu) && knows) { const q = Oni.of(room, null, null); if (q) return oniWolfScore(room, cpu, p, tally, q); }
    let s = Math.random() * (hard ? 8 : 15) + (tally[p.id] || 0) * 10 * cpuFollow(room);
    s += Math.max(0, CpuSway.score(room, cpu, p));   // 🗣️ 人間の「あやしい」には乗る（仲間の人狼は、投票先に入っていない）
    if (!knows) {
        // 狂人：誰が人狼かわからない。「人狼」と言われた人はかばい、占い師・霊媒師を名乗る人を疑う
        if (claims.some(c => c.kind === 'seer' && c.target === p.id && c.isWolf && c.by !== cpu.id)) s -= 30;
        if (claims.some(c => (c.kind === 'seer' || c.kind === 'medium') && c.by === p.id && c.by !== room._fakeSeerId)) s += 35;
        return s;
    }
    const isAllyId = id => room.players.some(q => q.id === id && isWolfRole(q.role));
    if (wwFoxAtLarge(room) && !wwNotFox(claims, p) && !claims.some(c => c.by === p.id)) s += hard ? 28 : 20;   // 🦊 妖狐を残したままだと人狼も勝てないので、占われていない人を処刑したい
    if (isWolfRole(cpu.role)) s += wwFoxHint(room, p.id) * (hard ? 70 : 55);   // 🦊 襲っても死なない人は妖狐かもしれない → 襲撃では倒せないので、処刑を狙う
    if (claims.some(c => c.by === p.id && c.kind === 'seer' && c.isWolf && isAllyId(c.target))) s += 70;
    if (claims.some(c => c.by === p.id && (c.kind === 'seer' || c.kind === 'medium') && !c.fake)) s += 25;
    if (hard) {
        // 仲間が票を集めているときは、村人の中で一番票が多い人に票を重ねて仲間を守る
        const allyTop = Math.max(0, ...room.players.filter(q => q.id !== cpu.id && isWolfRole(q.role)).map(q => tally[q.id] || 0));
        if (allyTop >= 1) s += (tally[p.id] || 0) * 8 * cpuFollow(room);
        if (claims.some(c => c.fake && c.target === p.id && c.isWolf)) s += 35;   // 偽の占い師の話に合わせる
        // 嘘の結果を言っている占い師（＝狂人）は仲間なので残す
        if (claims.some(c => c.kind === 'seer' && c.by === p.id && c.isWolf !== isAllyId(c.target))) s -= 60;
    }
    return s;
}

/** 👹 鬼の人狼：村人の鬼から見て「あやしい」人に合わせて投票し、目立たないようにする。仲間があぶない時は、いちばん票の多い村人に重ねる */
function oniWolfScore(room, cpu, p, tally, q) {
    const claims = room._claims || [], ally = id => room.players.some(x => x.id === id && isWolfRole(x.role));
    const allyTop = Math.max(0, ...room.players.filter(x => x.alive && isWolfRole(x.role)).map(x => tally[x.id] || 0));
    const E = isEnma(cpu) ? Enma.use(room) : null;
    let s = E ? q[p.id] * E.vQ + (tally[p.id] || 0) * (allyTop ? E.vH : E.vT) * cpuFollow(room) + Math.random() * 3 : q[p.id] * 160 + (tally[p.id] || 0) * (allyTop ? 22 : 12) * cpuFollow(room) + Math.random() * 3;
    if (E && E.vD) { const v = Oni.after(room, { vote: { day: room.engine.round, by: cpu.id, to: p.id } }, x => Enma.danger(x, wwAlive(room).filter(z => z.id !== p.id), z => isWolfRole(z.role) ? 1 : 0)); if (v !== null) s -= v * E.vD; }   // この票が残ったら、明日どう見えるか
    const fx = oniFox(room, q); if (fx) s += fx.f(p) * 400;
    if (isWolfRole(cpu.role)) s += wwFoxHint(room, p.id) * 100;
    if (claims.some(c => c.by === p.id && c.kind === 'seer' && c.isWolf && ally(c.target))) s += E ? E.vB : 60;
    if (claims.some(c => c.kind === 'seer' && c.by === p.id && c.isWolf !== ally(c.target))) s -= 60;   // 嘘を言っている＝狂人（仲間）
    s += Math.max(0, CpuSway.score(room, cpu, p));
    return s;
}
/** CPU の投票先（スキップはしない） */
/** 👑 CPUの制作者：今日の投票の作戦（考え方は creatorCpu.js）。あやしさは、いつも「つよい」の計算を使う */
function wwCpuCreatorPlan(room, cpu) {
    const m = wwMind(cpu), v = room.engine.votes, tally = voteTally(room.engine), alive = wwAlive(room);
    const me = Object.create(cpu, { cpuLevel: { value: 'hard' } });
    return CreatorCpu.votePlan(room, cpu, m, { tally, skips: alive.filter(p => v[p.id] === null).length, waiting: alive.filter(p => p.id !== cpu.id && v[p.id] === undefined).length, guess: p => wwCpuVillageScore(room, me, p, tally) });
}
function wwCpuVoteTarget(room, cpu) {
    if (cpu.role === 'creator') { const q = wwCpuCreatorPlan(room, cpu); return q && q.t; }
    const others = wwAlive(room).filter(p => p.id !== cpu.id);
    if (!others.length) return null;
    const tally = voteTally(room.engine);
    const side = wwSide(cpu.role);
    const knows = wwKnowsWolves(cpu);
    const pool0 = knows ? others.filter(p => !isWolfRole(p.role)) : others;
    let pool = pool0.length ? pool0 : others;
    // 🦇 吸血鬼陣営：知っている仲間（噛んだ・噛まれた相手）にだけは入れない。本当の役職は見ない
    //    人狼が全滅すると村人陣営の勝ちになってしまうので、占いで「人狼」と言われた人にも、できるだけ入れない（みんなに言われたことだけで判断する）
    if (side === 'vampire') {
        const vk = cpu._vampKnown || new Set(), vp = pool.filter(p => !vk.has(p.id));
        if (vp.length) {
            const black = new Set((room._claims || []).filter(c => c.kind === 'seer' && c.isWolf).map(c => c.target));
            const soft = vp.filter(p => !black.has(p.id)), vq = soft.length ? soft : vp;
            const wv = vq.filter(p => tally[p.id]);
            return wv.length && Math.random() < 0.6 ? wv.sort((a, b) => tally[b.id] - tally[a.id])[0] : wwRand(vq);
        }
    }
    // 🦊 妖狐陣営：妖狐の正体を知っている（妖狐同士・背徳者）ので、妖狐には入れない。誰が背徳者かは知らない
    if (side === 'fox') { const fp = pool.filter(p => p.role !== 'fox'); if (fp.length) pool = fp; }
    if (wwLv(cpu) === 'easy' || side === 'other') {
        const heard = CpuSway.heard(room, cpu, pool);   // 🗣️ かんたん：人間の「あやしい」をすぐ信じる
        if (heard.length) return wwRand(heard);
        const withVotes = pool.filter(p => tally[p.id]);
        if (withVotes.length && Math.random() < CPU_FOLLOW_EASY) return withVotes.sort((a, b) => tally[b.id] - tally[a.id])[0];
        return wwRand(pool);
    }
    const score = side === 'wolf' ? (p => wwCpuWolfScore(room, cpu, p, tally)) : (p => wwCpuVillageScore(room, cpu, p, tally));
    // 🎭 背徳者：妖狐に票が集まっていたら、ほかの人に票を重ねて妖狐を守る（妖狐が死ぬと自分も死ぬ）
    const foxTop = cpu.role === 'heretic' ? Math.max(0, ...others.filter(p => p.role === 'fox').map(p => tally[p.id] || 0)) : 0;
    let best = null, bs = -Infinity;
    pool.forEach(p => { const v = score(p) + (foxTop ? (tally[p.id] || 0) * 14 : 0); if (v > bs) { bs = v; best = p; } });
    return best;
}
function wwCpuCastVote(room, rid, cpu) {
    if (room.subphase !== 'vote' || room.voteFinished || !cpu.alive || room.engine.votes[cpu.id] !== undefined) return;
    if (cpu.role === 'creator') {
        const q = wwCpuCreatorPlan(room, cpu);
        if (!q) return;
        if (q.save) wwMind(cpu).savedRound = room.engine.round;
        room.engine.creatorVote(cpu.id, q.save ? GameEngine.SAVE : q.t.id, q.n);
    } else {
        const t = wwCpuVoteTarget(room, cpu);
        if (!t) return;
        room.engine.vote(cpu.id, t.id);
    }
    io.to(rid).emit('voteUpdate', { cast: Object.keys(room.engine.votes).length, total: wwAlive(room).length });
}
/** 投票フェーズ：CPUは時間差で1人ずつ投票する（制限時間の前半のうちに） */
function wwCpuScheduleVotes(room, rid) {
    const cpus = room.players.filter(p => p.cpu && p.alive);
    const limit = (room.timeConfig && room.timeConfig.vote) || 0;
    const span = limit > 0 ? Math.max(2000, Math.min(limit * 600, 12000)) : 9000;
    const order = cpus.slice().sort(() => Math.random() - 0.5);
    const ci = order.findIndex(p => p.role === 'creator'); if (ci >= 0) order.push(...order.splice(ci, 1));   // 👑 みんなの票を見てから決める
    const gen = room._gen;
    room._cpuVotePending = new Set(order.map(c => c.id));
    order.forEach((cpu, i) => {
        const d = 1200 + (span - 1200) * (i + Math.random() * 0.8) / Math.max(1, order.length);
        Pause.later(room, () => {
            if (room._gen !== gen || !room._cpuVotePending || !room._cpuVotePending.has(cpu.id)) return;
            room._cpuVotePending.delete(cpu.id);
            wwCpuCastVote(room, rid, cpu);
        }, d);
    });
}
/** 投票の締め切り：まだ投票していないCPUの票を入れる */
function wwCpuFlushVotes(room, rid) {
    const pend = room._cpuVotePending; room._cpuVotePending = null;
    if (!pend) return;
    const rest = room.players.filter(p => pend.has(p.id));
    [...rest.filter(p => p.role !== 'creator'), ...rest.filter(p => p.role === 'creator')].forEach(cpu => wwCpuCastVote(room, rid, cpu));   // 👑 制作者は、みんなの票を見てから
}

/** 占い師CPU：まだ占っていない人。疑いが出ている人や、名乗っていない人を優先 */
function wwCpuDivinePick(room, cpu) {
    const m = wwMind(cpu);
    // 🦊 1夜目に占って「人狼ではない」と出た人は、妖狐かもしれない（1夜目は占っても死なない）→ 妖狐がいるうちは、もう一度占う候補に入れる
    const again = p => wwLv(cpu) !== 'easy' && wwFoxAtLarge(room) && room.engine.round >= 2 && m.know[p.id] === false && m.seer.filter(r => r.target === p.id).every(r => r.round === 1);
    const pool = wwAlive(room).filter(p => p.id !== cpu.id && (m.know[p.id] === undefined || again(p)));
    if (!pool.length) return null;
    if (wwLv(cpu) === 'easy') return wwRand(pool);
    const claims = room._claims || [], oq = isOni(cpu) ? Oni.of(room, cpu, m) : null;
    if (oq) { const sc = p => Math.random() * 3 + 400 * oq[p.id] * (1 - oq[p.id]) + (wwFoxAtLarge(room) ? 8 : 0); const fx = oniFox(room, oq), sf = p => sc(p) + (fx ? fx.f(p) * 400 : 0); return pool.map(p => [sf(p), p]).sort((a, b) => b[0] - a[0])[0][1]; }   // 👹 いちばん情報がふえる人
    const sc = p => Math.random() * 20
        + (claims.some(c => c.target === p.id && c.isWolf && c.by !== cpu.id) ? 40 : 0)
        + (claims.some(c => c.kind === 'seer' && c.by === p.id && c.by !== cpu.id) ? (wwLv(cpu) === 'hard' ? 35 : 15) : 0)
        - (claims.some(c => c.kind === 'medium' && c.by === p.id) ? 25 : 0);
    return pool.sort((a, b) => sc(b) - sc(a))[0];
}
/** 狩人CPU：信じている占い師（いなければ霊媒師）を守る */
function wwCpuGuardPick(room, cpu) {
    const pool = wwAlive(room).filter(p => p.id !== cpu.id);
    if (!pool.length) return null;
    const lv = wwLv(cpu), eq = isEnma(cpu) && oniMood(room).side !== 'village' ? Oni.of(room, cpu, wwMind(cpu)) : null;
    if (eq) {   // 閻魔：「人狼なら今夜だれを襲うか」を読む。毎晩同じ人ばかりだと読み返されるので、くじで少しずらす
        const cl = room._claims || [], E = Enma.use(room), w = p => Math.pow(1 - eq[p.id], 2) * (cl.some(c => c.by === p.id && c.kind === 'seer') ? E.gS : cl.some(c => c.by === p.id && c.kind === 'medium') ? E.gM : cl.some(c => c.target === p.id && c.kind === 'seer' && !c.isWolf) ? E.gW : 1);
        let r = Math.random() * pool.reduce((a, p) => a + w(p), 0); for (const p of pool) { r -= w(p); if (r <= 0) return p; }
    }
    if (lv !== 'easy' && Math.random() < (lv === 'hard' ? 0.6 : 0.55)) {
        const m = wwMind(cpu), claims = wwHeard(room, cpu);
        const medBy = wwClaimers(claims, 'medium');
        const trustedMed = medBy.length === 1 ? medBy : [];
        const live = wwClaimers(claims, 'seer').filter(id => wwSeerContradict(claims, id, trustedMed) === 0);
        const seer = live.length === 1 ? live[0] : live.includes(m.favor) ? m.favor : null;
        const cand = [seer, ...medBy].filter(id => id && pool.some(p => p.id === id));
        if (cand.length) return pool.find(p => p.id === cand[0]);
    }
    return wwRand(pool);
}
/** 人狼CPU：襲撃先。ふつう以上は、仲間が先に選んでいればそれに合わせ、本物らしい占い師・霊媒師を狙う */
function wwCpuAttackPick(room, cpu) {
    const pool = wwAlive(room).filter(p => !isWolfRole(p.role));
    if (!pool.length) return null;
    const lv = wwLv(cpu);
    if (lv === 'easy') return wwRand(pool);
    const tally = room.engine.getAttackTally();
    const voted = pool.filter(p => tally[p.id]);
    if (voted.length) return voted.sort((a, b) => tally[b.id] - tally[a.id])[0];   // 仲間の票がもう入っていれば、いちばん票の多い人にそろえる（票が割れないように）
    const claims = room._claims || [];
    const isAllyId = id => room.players.some(q => q.id === id && isWolfRole(q.role));
    const blocked = room._wwLastBlocked;   // 前の夜に守られた人（狩人がまた守るかもしれない）
    const oq = isOni(cpu) ? Oni.of(room, null, null) : null;
    const sc = p => {
        let s = Math.random() * 20;
        const mySeer = claims.filter(c => c.kind === 'seer' && c.by === p.id);
        if (mySeer.length) {
            // 嘘の結果を言っていれば狂人（仲間）なので残す（つよいだけが見抜く）
            const lying = mySeer.some(c => c.isWolf !== isAllyId(c.target));
            // 🦊 妖狐が生きているうちは、占い師に妖狐を見つけてもらいたいので、急いで襲わない
            s += lv === 'hard' ? (lying ? -40 : wwFoxAtLarge(room) ? 5 : 70) : wwFoxAtLarge(room) ? 8 : 45;
            if (mySeer.some(c => c.isWolf && isAllyId(c.target))) s += 40;
        }
        if (claims.some(c => c.kind === 'medium' && c.by === p.id)) s += lv === 'hard' ? 45 : 30;
        s -= wwFoxHint(room, p.id) * (lv === 'hard' ? 45 : 30);   // 🦊 前に襲って死ななかった人は、妖狐かもしれないので後回し
        if (blocked === p.id) s -= 200;   // 守られた人は、次の夜は狙わない（同じ人を何日も襲い続けないように）
        if (oq) s += wwFoxAtLarge(room) ? (mySeer.length ? -60 : 40 * (1 - oq[p.id])) : 90 * (1 - oq[p.id]);   // 👹 疑われている人は残して、信じられている人から消す
        if (lv === 'hard' && claims.some(c => c.kind === 'seer' && c.target === p.id && !c.isWolf && !c.fake)) s += 30;   // 村人だと分かっている人は、村人側の頼りになるので消したい
        return s;
    };
    if (isEnma(cpu) && oq && !wwFoxAtLarge(room)) return wwEnmaAttack(room, pool, claims, isAllyId, blocked, oq);
    return pool.sort((a, b) => sc(b) - sc(a))[0];
}
/** 閻魔の人狼：「この人を襲ったら、明日の村からどう見えるか」を先に計算して選ぶ。怪しまれるなら、占い師でもあえて残す */
function wwEnmaAttack(room, pool, claims, ally, blocked, q) {
    const E = Enma.use(room), live = wwAlive(room), wolf = p => isWolfRole(p.role) ? 1 : 0;
    if (E.aD >= 0) {
        const o = Oni.view(room, null, null), W = new Set(room.players.filter(p => isWolfRole(p.role)).map(p => p.id)), B = o && Enma.bites(Oni, o, W, q, E.aD, pool.filter(p => p.id !== blocked).map(p => p.id));
        if (B && B.id) { const sc = x => x.v * E.aV + Math.random() * E.aR; return pool.find(p => p.id === B.list.map(x => [sc(x), x.id]).sort((a, b) => a[0] - b[0])[0][1]); }
    }
    const sc = p => {
        const mine = claims.filter(c => c.by === p.id && (c.kind === 'seer' || c.kind === 'medium')), lie = mine.some(c => c.isWolf !== ally(c.target));
        const v = Oni.after(room, { bite: p.id }, x => Enma.danger(x, live.filter(z => z.id !== p.id), wolf));
        let s = Math.random() * E.aR - (v === null ? .5 : v) * E.aL + E.aQ * (1 - q[p.id]);
        if (mine.length) s += lie ? -60 : mine[0].kind === 'seer' ? E.aS : E.aM;
        if (!lie && mine.some(c => c.isWolf && ally(c.target))) s += E.aA;
        if (claims.some(c => c.kind === 'seer' && c.target === p.id && !c.isWolf && !c.fake)) s += E.aW;
        return blocked === p.id ? s - 200 : s;
    };
    return pool.map(p => [sc(p), p]).sort((a, b) => b[0] - a[0])[0][1];
}
/** 夜のCPUの行動（1夜1回）。phaseNight で時間差に予約し、夜の締め切りで残りを実行する */
function wwCpuNightAct(room, rid, cpu) {
    if (!cpu.alive || cpu._nightDone === room.engine.round || room.subphase !== 'night' && room.subphase !== 'transition') return;
    cpu._nightDone = room.engine.round;
    const round = room.engine.round;
    if (isWolfRole(cpu.role) && round > 1) {
        const t = wwCpuAttackPick(room, cpu);
        if (t) { room.engine.nightAction(cpu.role, t.id, cpu.id); broadcastWolfTally(room, rid); notifyWolfTargetChange(room, cpu, t); }
    } else if (cpu.role === 'seer') {
        const t = wwCpuDivinePick(room, cpu);
        if (t && room.engine.nightAction('seer', t.id, cpu.id)) {
            const res = room.engine.getSeerResult(t.id);
            if (res) { const m = wwMind(cpu); m.seer.push({ target: t.id, isWolf: res.isWolf, round }); m.know[t.id] = res.isWolf; }
        }
    } else if (cpu.role === 'creator') {   // 👑 千里眼：正確な役職を覚える（だれにも言わない）
        const m = wwMind(cpu), t = CreatorCpu.sightPick(room, cpu, m);
        if (t && room.engine.nightAction('creator', t.id, cpu.id)) CreatorCpu.sightOf(m)[t.id] = t.role;
    } else if (cpu.role === 'guard' && round > 1) {
        const t = wwCpuGuardPick(room, cpu);
        if (t) room.engine.nightAction('guard', t.id, cpu.id);
    } else if (cpu.role === 'vampire' && room.engine.canBite(cpu.id)) {
        const t = wwCpuBitePick(room, cpu);
        if (t && room.engine.nightAction('vampire', t.id, cpu.id)) notifyVampTargetChange(room, cpu, t);
    }
}
function wwCpuScheduleNight(room, rid) {
    const gen = room._gen;
    // 🐺 人狼の襲撃は、夜が始まった時点でもう決めておく（wwCpuWolvesNow）。それ以外の役職は少し時間をずらす
    room.players.filter(p => p.cpu && p.alive && !(isWolfRole(p.role) && room.engine.round > 1)).forEach(cpu => {
        const d = (isWolfRole(cpu.role) ? 2500 : 1200) + Math.random() * 2500;
        Pause.later(room, () => { if (room._gen === gen && room.subphase === 'night') wwCpuNightAct(room, rid, cpu); }, d);
    });
}
/** 🐺 CPUの人狼：夜が始まった時点で襲撃先を決めておく（順番はランダム。あとのCPUは前の仲間の狙いに合わせやすい） */
function wwCpuWolvesNow(room, rid) {
    if (room.engine.round <= 1) return;
    const wolves = room.players.filter(p => p.cpu && p.alive && isWolfRole(p.role));
    for (let i = wolves.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [wolves[i], wolves[j]] = [wolves[j], wolves[i]]; }
    wolves.forEach(cpu => wwCpuNightAct(room, rid, cpu));
}
/** 🐺 人間の人狼が襲撃先を選んだら、CPUの人狼もその人に合わせ直す（票が割れて狙いが外れないように） */
function wwCpuFollowWolf(room, rid, target) {
    room.players.filter(p => p.cpu && p.alive && isWolfRole(p.role)).forEach(cpu => {
        if (room.engine.nightActions.attackVotes[cpu.id] === target.id) return;
        room.engine.nightAction(cpu.role, target.id, cpu.id);
        notifyWolfTargetChange(room, cpu, target);
    });
    broadcastWolfTally(room, rid);
}
function wwCpuFlushNight(room, rid) {
    room.players.filter(p => p.cpu && p.alive).forEach(cpu => wwCpuNightAct(room, rid, cpu));
}
/** 🤫 仲間だけのチャット（人狼・吸血鬼陣営・妖狐同士・恋人・共有者）：同じ仲間の人にだけ届ける */
function wwTeamSay(room, me, message) {
    // 🦇 吸血鬼陣営チャット：お互いを知っている吸血鬼と眷属だけ
    if (isVampRole(me.role)) {
        const known = me._vampKnown;
        if (!known || known.size < 2) return;
        room.players.filter(p => known.has(p.id) && isVampRole(p.role) && !p.cpu)
            .forEach(v => io.to(v.id).emit('chat', { name: me.name, message, isVampChat: true }));
        return;
    }
    // 🦊 妖狐チャット：生きている妖狐が2人以上いる時、妖狐同士だけ（背徳者は使えない・見えない）
    if (me.role === 'fox') {
        const mates = room.players.filter(p => p.role === 'fox');
        if (mates.filter(p => p.alive).length < 2) return;
        mates.filter(p => !p.cpu).forEach(p => io.to(p.id).emit('chat', { name: me.name, message, isFoxChat: true }));
        return;
    }
    // 💕 恋人チャット（自分の相手とだけ）・🤝 共有者チャット（共有者全員）：最初に知らされた仲間のうち、2人以上が生きている間だけ
    //    吸血鬼に噛まれて役職が変わった人には届かない（残った人にも、噛まれたことは知らせない）
    if (['lover', 'shared'].includes(me.role)) {
        const team = (room._team || {})[me.id];
        const ids = new Set(team && team.type === me.role ? team.members.map(m => m.id) : []);
        const mates = room.players.filter(p => ids.has(p.id));
        if (mates.filter(p => p.alive).length < 2) return;
        mates.filter(p => p.role === me.role && !p.cpu)
            .forEach(p => io.to(p.id).emit('chat', { name: me.name, message, [me.role === 'lover' ? 'isLoverChat' : 'isSharedChat']: true }));
        return;
    }
    if (!isWolfRole(me.role)) return;
    room.players.filter(p => isWolfRole(p.role) && !p.cpu)
        .forEach(w => io.to(w.id).emit('chat', { name: me.name, message, isWolfChat: true }));
}
/** 新しいゲームの開始：CPUの記憶をリセット */
function wwCpuReset(room) {
    room._co = []; room._voteLog = []; room._bitten = new Set(); room._oniFake = null; room._oniMood = null; room._oniCred = null; room._oniEx = null; room._oniExDay = 0;
    room._claims = []; room._fakeSeerId = null; room._fakeDecided = false; room._wwLastBlocked = null; room._wwBlockedCnt = {}; room._wwFoxGone = false; room._cpuVotePending = null;
    room.players.forEach(p => { p._mind = null; p._nightDone = 0; p._fakeLastRound = 0; p._vampKnown = null; });
    // 🦇 吸血鬼が2人以上いる時は、最初からお互いを知っている（1人の時は、噛んで仲間ができるまで null）
    const vamps = room.players.filter(p => p.role === 'vampire');
    if (vamps.length > 1) vamps.forEach(p => { p._vampKnown = new Set(vamps.map(v => v.id)); });
}

/** 騎士の断罪（人間・CPU共通）。使用済みなら false */
/** 🌙 夜の間に抜けた人を狙っていた人（襲撃・護衛・噛みつき）：選択を取り消して選び直してもらう。CPUは自動で選び直す */
function wwVoidNight(rid, gone) {
    const room = rooms[rid];
    if (!room || room._over) return;
    const now = room.subphase === 'night';
    if (!now && !(room.subphase === 'transition' && room._wwFrom === 'night')) return;
    const na = room.engine.nightActions, again = new Set();
    [na.attackVotes, na.protectVotes, na.bites].forEach(m => {
        if (!m) return;
        delete m[gone.id];
        Object.keys(m).filter(by => m[by] === gone.id).forEach(by => { delete m[by]; again.add(by); });
    });
    const who = room.players.filter(p => again.has(p.id) && p.alive);
    who.filter(p => !p.cpu).forEach(p => { if (now) io.to(p.id).emit('nightVoided', { names: [gone.name] }); });
    who.filter(p => p.cpu).forEach(cpu => { cpu._nightDone = 0; wwCpuNightAct(room, rid, cpu); });
    if (room.engine.round > 1) { broadcastWolfTally(room, rid); broadcastVampTally(room); }
}
/** 🗳️ 投票中にいなくなった人（抜けた・断罪で死亡した）への票を取り消す。入れていた人には投票し直してもらい、CPUは自動で入れ直す */
function wwVoidVotes(rid, gone) {
    const room = rooms[rid];
    if (!room || room.subphase !== 'vote' || room._over || !gone.length) return;
    const ids = new Set(gone.map(p => p.id)), votes = room.engine.votes, gen = room._gen;
    ids.forEach(id => delete votes[id]);
    Object.keys(votes).filter(v => ids.has(votes[v])).forEach(v => {
        const p = room.players.find(q => q.id === v);
        delete votes[v];
        if (!p || !p.alive) return;
        if (!p.cpu) { io.to(v).emit('voteVoided', { names: gone.map(g => g.name) }); return; }
        const pend = room._cpuVotePending; if (!pend) return;
        pend.add(v);
        Pause.later(room, () => { if (room._gen === gen && room._cpuVotePending === pend && pend.delete(v)) wwCpuCastVote(room, rid, p); }, 1500 + Math.random() * 2500);
    });
    io.to(rid).emit('voteUpdate', { cast: Object.keys(votes).length, total: wwAlive(room).length });
}
function wwKnightAccuse(room, roomId, me, targetId) {
    const result = room.engine.knightAccuse(targetId, me.id);
    if (!result.ok) return false;
    me.knightUsed = true;
    const logs = result.dead.map((p, i) => i > 0 ? (p.role === 'heretic' ? `🎭 ${p.name} が妖狐の後を追って命を落としました` : `💔 ${p.name} が恋人の後を追って命を落としました`) : result.result === 'wolf_died'
        ? `⚔️ ${result.targetName} は人狼でした！討伐成功`
        : `⚔️ ${result.targetName} は人狼ではありませんでした。騎士 ${p.name} が死亡`);
    io.to(roomId).emit('knightResult', { result: result.result, dead: result.dead.map(p => p.id), logs, room: sanitize(room), accuserId: me.id,
        targetName: result.targetName, knightName: me.name,
        died: result.dead.map((p, i) => ({ id: p.id, name: p.name, cause: i === 0 ? 'shown' : p.role === 'heretic' ? 'heretic' : 'lover' })) });
    const winner = room.engine.checkWinner();
    if (winner) {
        // 断罪で勝負が決まった：全員の画面で断罪の演出（＋騎士本人の死亡の演出）が終わってから勝敗の画面へ
        clearRoomTimer(roomId);
        room.subphase = 'ending';                              // 投票・断罪・フェーズ終了ボタンを止める
        io.to(roomId).emit('timerStart', { duration: 0, ts: Date.now() }); // 画面のタイマーも止める
        const knightDied = result.result === 'knight_died' && !me.cpu;
        const gen = room._gen;
        setTimeout(() => {
            if (rooms[roomId] !== room || room._gen !== gen || room._over) return;
            wwGameOver(roomId, room, winner);
        }, WW_KNIGHT_FX_WAIT_MS + (knightDied ? WW_MYDEATH_FX_MS : 0));
    } else if (result.dead.length) {
        wwVoidVotes(roomId, result.dead);
        const gen = room._gen;   // 👑 断罪で進行役が死亡した：演出が終わってから、次の人へ
        setTimeout(() => { if (rooms[roomId] === room && room._gen === gen) wwSyncLeader(roomId); }, WW_KNIGHT_FX_WAIT_MS + WW_MYDEATH_FX_MS);
    }
    return true;
}

/** 夜フェーズ開始 */
function phaseNight(rid) {
    const room = rooms[rid];
    if (!room || room._over) return;
    room.subphase = 'night';

    // CPUの夜の行動（人狼の襲撃・占い・護衛）は少し時間をずらして行う（夜の締め切りでまだのCPUも行動する）
    wwCpuScheduleNight(room, rid);

    io.to(rid).emit('nightStart', sanitize(room));
    wwSyncLeader(rid);
    room._cpuFollow = null;
    wwCpuWolvesNow(room, rid);   // 🐺 CPUの人狼は、夜が始まった時点でもう狙いを決めている
    CpuTalk.onNight(wwTalk(room, rid));
    if (room.engine.round > 1) broadcastWolfTally(room, rid);
    // 第1夜は誰も死なず、やることは占いくらいなので、時間の設定に関係なく30秒（延長もなし）
    const nightSec = room.engine.round === 1 ? WW_FIRST_NIGHT_SEC : (room.timeConfig?.night || 0);
    startTimer(rid, nightSec, () => wwNightEnd(rid));
}

/* 🧪 夜の終わり：薬師がいるゲームでは、2夜目から「夜明け前」をはさむ
   （薬を使えるかどうかに関係なく、毎晩同じ長さにする。長さで「誰かが襲われた」とばれないように） */
const WW_DAWN_SEC = 8;
function wwNightEnd(rid) {
    const room = rooms[rid];
    if (!room || room._over || room.subphase !== 'night') return;
    wwWolfFollowNow(room, rid);
    if (room.engine.round > 1 && room._hasDawn) wwDawn(rid);
    else wwCountdown(rid, 'day', () => phaseFinishNight(rid));
}
function wwDawn(rid) {
    const room = rooms[rid];
    clearRoomTimer(rid);
    wwCpuFlushNight(room, rid);           // まだ行動していないCPUの夜の行動を済ませてから、襲撃先を確定
    room.engine.fixAttack();
    room.subphase = 'dawn';
    io.to(rid).emit('dawnStart', { seconds: WW_DAWN_SEC });
    const offer = room.engine.potionOffer();
    if (offer) {
        offer.apos.forEach(a => {
            if (a.cpu) {
                // CPUの薬師：生き残りが少ないほど使いやすい
                const alive = room.players.filter(p => p.alive).length;
                const rate = alive <= 5 ? 0.9 : alive <= 8 ? 0.7 : 0.55;
                const gen = room._gen;
                setTimeout(() => { if (room._gen === gen && room.subphase === 'dawn' && Math.random() < rate) wwUsePotion(room, rid, a); }, 1500 + Math.random() * 2500);
            } else {
                io.to(a.id).emit('potionOffer', { targetId: offer.target.id, name: offer.target.name, seconds: WW_DAWN_SEC - 1 });
            }
        });
    }
    startTimer(rid, WW_DAWN_SEC, () => wwCountdown(rid, 'day', () => phaseFinishNight(rid)));
}
function wwUsePotion(room, rid, me) {
    if (!room.engine.usePotion(me.id)) return false;
    const t = room.players.find(p => p.id === room.engine.nightActions.potionSave);
    if (!me.cpu) io.to(me.id).emit('potionUsed', { name: t ? t.name : '' });
    room.players.filter(p => p.role === 'apothecary' && p.id !== me.id && !p.cpu).forEach(p => io.to(p.id).emit('potionClosed', {}));
    return true;
}

/** 夜フェーズ終了 → 昼議論へ */
function phaseFinishNight(rid) {
    const room = rooms[rid];
    if (!room || room._over) return;
    clearRoomTimer(rid);

    // まだ行動していないCPUの夜の行動をここで済ませる
    wwCpuFlushNight(room, rid);

    const wasFirst        = room.engine.round === 1;
    const aliveBefore     = wwAliveIds(room);
    const events          = room.engine.resolveNight();
    // 呪い師の変身：全員には「誰かが変身した」とだけ知らせ、名前は本人と人狼仲間にだけ知らせる
    const logs            = eventsToLogs(events);
    if (!room.players.some(p => p.role === 'fox' && p.alive) && events.some(e => e.type === 'fox_seer_kill' || e.type === 'heretic_follow')) room._wwFoxGone = true;   // 🦊 妖狐がいなくなったことが、全員にわかった
    const cursedCount     = events.filter(e => e.type === 'cursed_wolf').length;

     // startDay()でリセットされる前に、結果通知用の情報を確保しておく
    const resolvedAttack  = room.engine.lastResolvedAttack;
    const reborn          = events.some(e => e.type === 'reborn' && e.id === resolvedAttack);   // 👑 よみがえった時も、人狼には「防がれた」とだけ伝える
    const wasBlocked      = reborn || events.some(e => e.type === 'attack_blocked' || e.type === 'potion_saved');   // 狩人・薬師どちらでも、人狼には「防がれた」と伝える
    if (resolvedAttack && (reborn || events.some(e => ['attack_blocked', 'potion_saved', 'fox_immune'].includes(e.type)))) { const bc = room._wwBlockedCnt = room._wwBlockedCnt || {}; bc[resolvedAttack] = (bc[resolvedAttack] || 0) + 1; }   // 🦊 襲っても死ななかった人（人狼には護衛か妖狐か区別がつかない）
    room._wwLastBlocked   = wasBlocked ? resolvedAttack : null;   // CPU人狼が覚えておく（守られた人をまた狙わない）

    // 即時勝利判定は startDay() が this.events をリセットする前に行う
    // （これを後回しにすると joker_win 等の夜間の即時勝利イベントが消えてしまうバグになる）
    const winner          = room.engine.checkWinner();

    room.engine.startDay();
    const died = wwDiedSince(room, aliveBefore, events, resolvedAttack);
    died.filter(d => d.cause === 'attack').forEach(d => (room._bitten = room._bitten || new Set()).add(d.id));   // 👹 夜に襲われた人（人狼ではない）
    room._diedNames = died.map(d => d.name || (room.players.find(p => p.id === d.id) || {}).name).filter(Boolean);   // 💬 朝のひとこと用
    const killedIds = died.map(d => d.id);   // この夜に死んだ人みんな（占いで死んだ妖狐なども含む）
    // ログだけでなく、夜明けの結果ウィンドウにも出す出来事（誰のことかは伏せたまま）
    const notes = eventsToLogs(events.filter(e => ['potion_saved', 'vampire_bite', 'pup_bonus_blocked', 'reborn'].includes(e.type)));
    wwCreatorNotify(room, events);
    const shows = wwCreatorShows(events);
    io.to(rid).emit('dayStart', { killedIds, logs, notes, shows: shows.length ? shows : undefined, firstNightSafe: wasFirst, died, cursed: cursedCount, room: sanitize(room) });
    // 呪い師の変身は夜明けの通知のあとに送る（本人の変身の演出が、夜明けの演出が終わってから出るように）
    events.filter(e => e.type === 'cursed_wolf').forEach(e => wwCursedTurned(room, e.id));
    // 🦇 吸血鬼の噛みつきの結果：噛んだ吸血鬼に知らせ、噛まれた人は眷属に
    events.filter(e => e.type === 'vampire_bite' || e.type === 'vampire_bite_fail').forEach(bite => {
        const biter = room.players.find(p => p.id === bite.by);
        const mate = bite.type === 'vampire_bite' && events.find(e => e.type === 'vampire_bite_lover' && e.by === bite.by);   // 💕 恋人を噛んで、相方も一緒に眷属になった
        if (biter && !biter.cpu) wwPriv(room, biter.id, 'biteResult', { ok: bite.type === 'vampire_bite', name: bite.name, mate: mate ? mate.name : null, dup: !!bite.dup, round: (room.engine.lastBites || {})[biter.id] ?? null });   // 噛んだ本人にだけ
        if (bite.type === 'vampire_bite') wwVampireTurned(room, bite.id, bite.by, mate ? 'first' : false, mate ? [bite.name, mate.name] : null);
        if (mate) wwVampireTurned(room, mate.id, bite.by, 'mate', [bite.name, mate.name]);
    });

    // ── 人狼陣営へ：襲撃が狩人に阻止されたことを個別通知（村側には一切知らせない） ──
    if (!wasFirst && wasBlocked) {
        const bt = room.players.find(p => p.id === resolvedAttack);
        room.players.filter(p => isWolfRole(p.role) && !p.cpu && p.alive).forEach(w => {
            io.to(w.id).emit('wolfTargetLog', { text: `🐺 襲撃失敗：${bt ? bt.name : '獲物'} は何者かに守られていました`, blocked: true, name: bt ? bt.name : '' });
        });
    }

     // ── 人狼陣営へ：妖狐の不死で襲撃が無効化されたことを個別通知 ──
    const foxImmuneEvent = events.find(e => e.type === 'fox_immune');
    if (!wasFirst && foxImmuneEvent) {
        const ft = room.players.find(p => p.id === foxImmuneEvent.id);
        room.players.filter(p => isWolfRole(p.role) && !p.cpu && p.alive).forEach(w => {
            // 狐の不死も護衛と見分けがつかないよう、同じ演出にする
            io.to(w.id).emit('wolfTargetLog', { text: `🐺 襲撃失敗：${ft ? ft.name : '獲物'} は何者かに守られていました`, blocked: true, name: ft ? ft.name : '' });
        });
        // ── 妖狐本人へ：襲撃を受けたが無傷だったことを個別通知 ──
        const fox = room.players.find(p => p.id === foxImmuneEvent.id && !p.cpu);
        if (fox) {
            wwPriv(room, fox.id, 'foxImmuneResult', { message: '🦊 襲撃を受けました。しかし、あなたは無傷でした。' });
        }
    }

    // ── 🐶 子狼の追加襲撃を妖狐が受けた：妖狐本人にだけ知らせる ──
    events.filter(e => e.type === 'pup_bonus_blocked' && e.fox).forEach(e => {
        const fox = room.players.find(p => p.id === e.id && !p.cpu);
        if (fox) wwPriv(room, fox.id, 'foxImmuneResult', { message: '🦊 襲撃を受けました。しかし、あなたは無傷でした。' });
    });

    // ── 狩人へ：護衛の結果を個別通知（村側には一切知らせない。複数人いても各自の選択に基づいて個別に通知） ──
    if (!wasFirst) {
        room.players.filter(p => p.role === 'guard' && p.alive && !p.cpu).forEach(guard => {
            const myTarget = room.engine.nightActions.protectVotes[guard.id];
            if (!myTarget) return;// この狩人は今夜何もしていない
            const protectedPlayer = room.players.find(p => p.id === myTarget);
            if (!protectedPlayer) return;
            const succeeded = myTarget === resolvedAttack || events.some(e => e.type === 'pup_bonus_blocked' && !e.fox && e.id === myTarget);   // 🐶 子狼の追加襲撃を防いだ時も成功
            // 🦇 吸血鬼の噛みつきを防いだ時（吸血鬼が生きていて、守っていた人が噛まれなかった）
            const bitten = !succeeded && events.some(e => e.type === 'vampire_bite_fail' && !e.dup && e.id === myTarget && room.players.some(p => p.id === e.by && p.alive));
            const msg = succeeded
                ? `🛡️ ${protectedPlayer.name} を襲撃から守りました！`
                : bitten ? `🛡️ ${protectedPlayer.name} を何者かから守りました！`
                : '🛡️ 守った対象は襲撃されませんでした。';
            wwPriv(room, guard.id, 'guardResult', { success: succeeded || bitten, bite: bitten, message: msg, targetName: protectedPlayer.name });
        });
    }

    // 霊媒師通知（複数人いれば全員に個別通知）
    if (room.lastExecuted) {
        room.players.filter(p => p.role === 'medium' && p.alive && p.cpu).forEach(medium => {
            wwMind(medium).medium.push({ target: room.lastExecuted.id, isWolf: isWolfRole(room.lastExecuted.role) });
        });
        room.players.filter(p => p.role === 'medium' && p.alive && !p.cpu).forEach(medium => {
            // 役職名は教えず「人狼かどうか」だけ（人狼・大狼・子狼が人狼。狂人・狂信者は人狼ではない）
            const mr = { targetId: room.lastExecuted.id, name: room.lastExecuted.name, isWolf: isWolfRole(room.lastExecuted.role), day: room.lastExecutedDay || 0 };
            const mm = memoOf(room, medium.id); (mm.medium = mm.medium || []).push(mr);
            wwPriv(room, medium.id, 'mediumResult', mr);
        });
        room.lastExecuted = null;
    }

    // 夜明けのウィンドウ（第1夜で誰も死んでいなければ出さない）→ 勝敗 or 議論へ
    const goOn = () => { if (winner) wwGameOver(rid, room, winner); else phaseDiscuss(rid); };
    room._ackFrom = 'discuss';
    if (wasFirst && !died.length && !winner) goOn();
    else wwResultGate(rid, goOn, died, shows.length * WW_CREATOR_FX_SEC);
}

/** 議論フェーズ */
function phaseDiscuss(rid) {
    const room = rooms[rid];
    if (!room || room._over) return;
    room.subphase = 'discuss';
    io.to(rid).emit('discussStart', sanitize(room));
    wwSyncLeader(rid);
    wwCpuDiscussTalk(room, rid);
    CpuTalk.onDiscuss(wwTalk(room, rid), room._diedNames, room.timeConfig?.discuss || 0);
    startTimer(rid, room.timeConfig?.discuss || 0, () => wwCountdown(rid, 'vote', () => phaseVote(rid)));
}

/** 投票フェーズ */
function phaseVote(rid) {
    const room = rooms[rid];
    if (!room || room._over) return;
    room.subphase   = 'vote';
    room.voteFinished = false; // 二重実行防止フラグをリセット

    io.to(rid).emit('votePhaseStart', sanitize(room));
    wwCreatorSend(room);
    wwSyncLeader(rid);
    // CPUは時間差で1人ずつ投票する（締め切りまでに投票していないCPUは、締め切りの時に投票する）
    wwCpuScheduleVotes(room, rid);
    CpuTalk.onVote(wwTalk(room, rid));

    const cast  = Object.keys(room.engine.votes).length;
    const total = room.players.filter(p => p.alive).length;
    io.to(rid).emit('voteUpdate', { cast, total });

    startTimer(rid, room.timeConfig?.vote || 0, () => phaseFinishVote(rid));
}

/** 投票確定 → 次の夜へ */
function phaseFinishVote(rid) {
    const room = rooms[rid];
    if (!room || room.voteFinished || room._over) return; // 二重実行防止
    room.voteFinished = true;
    clearRoomTimer(rid);

    // 未投票の人は数えない（以前は自分自身に1票入れていた）。「投票をスキップ」は選択肢の1つとして数える

    // まだ投票していないCPUの票をここで入れる
    room.voteFinished = false; wwCpuFlushVotes(room, rid); room.voteFinished = true;

    // ── 投票内訳収集（誰が誰に入れたか） ──
    const rawVotes  = room.engine.votes;
    const voteMap   = {};
    Object.entries(rawVotes).forEach(([fromId, toId]) => {
        const voter  = room.players.find(p => p.id === fromId);
        const target = room.players.find(p => p.id === toId);
        if (!voter || !target) return;
        if (!voteMap[target.name]) voteMap[target.name] = { voters: [], count: 0 };
        const w = room.engine.voteWeight(fromId);   // 🏛️ 村長の票は2票分（記名投票では名前の横に「2票」と出る）
        voteMap[target.name].voters.push(voter.name + (voter.cpu ? ' 🤖' : '') + (w > 1 ? `（${w}票）` : ''));
        voteMap[target.name].count += w;
    });
    room._votedIds = room._votedIds || {};
    Object.values(rawVotes).forEach(id => { if (id && id !== GameEngine.SAVE) room._votedIds[id] = 1; });
    let breakdown = Object.entries(voteMap)
        .sort(([, a], [, b]) => b.count - a.count)
        .map(([targetName, v]) => ({ targetName, voters: v.voters, count: v.count }));
    // スキップした人（誰がスキップしたかも投票内訳と同じく公開）
    const skipped = Object.entries(rawVotes).filter(([fromId, toId]) => !toId)
        .map(([fromId]) => room.players.find(p => p.id === fromId)).filter(p => p && p.alive)
        .map(p => p.name + (p.cpu ? ' 🤖' : ''));

    const aliveBefore = wwAliveIds(room);
    const events = room.engine.executeVote();
    const logs   = eventsToLogs(events);
    const bless  = events.find(e => e.type === 'blessing');   // 👑 だれへの票が消えたかは、だれにも送らない（内訳からもぬく）
    if (bless) breakdown = breakdown.filter(b => b.targetName !== bless.name);
    Object.entries(rawVotes).forEach(([a, b]) => { if (b && room.players.some(p => p.id === b) && !(bless && bless.id === b)) (room._voteLog = room._voteLog || []).push({ day: room.engine.round, by: a, to: b }); });   // 👹 記名投票で、みんなに見えた投票
    const notes  = eventsToLogs(events.filter(e => e.type === 'blessing' || e.type === 'reborn'));

    if (events.some(e => e.type === 'heretic_follow')) room._wwFoxGone = true;
    // 処刑された人（てるてる坊主・聖女は専用のイベント名で記録されるので、それも処刑として扱う）
    const exEvent = events.find(e => ['executed', 'angel_win', 'saint_executed'].includes(e.type));
    if (exEvent) {
        const exPlayer = room.players.find(p => p.id === exEvent.id);
        if (exPlayer) { room.lastExecuted = exPlayer; room.lastExecutedDay = room.engine.round; room._oniEx = exPlayer.id; room._oniExDay = room.engine.round; }
    }

    const died = wwDiedSince(room, aliveBefore, events, exEvent && exEvent.id);
    // 票数のみ：誰が誰に入れたか・誰がスキップしたかは送らない（画面で隠すだけだと開発者ツールで見えてしまうため）
    const anon = room.voteMode === 'count';
    wwCreatorNotify(room, events, anon);
    const shows = wwCreatorShows(events);
    io.to(rid).emit('voteResult', {
        logs, notes, shows: shows.length ? shows : undefined, room: sanitize(room), died,
        breakdown: anon ? breakdown.map(b => ({ targetName: b.targetName, voters: [], count: b.count })) : breakdown,
        skipped: anon ? [] : skipped, skipCount: skipped.length, anon,
        executed: exEvent ? { id: exEvent.id, name: (room.players.find(p => p.id === exEvent.id) || {}).name } : null,
    });

    const winner = room.engine.checkWinner();
    // 投票結果ウィンドウ → 勝敗 or 次の夜へ
    room._ackFrom = 'vote';
    wwResultGate(rid, () => {
        if (winner) { wwGameOver(rid, room, winner); return; }
        room.engine.startNight();
        room.subphase = 'night-wait';
        wwCountdown(rid, 'night', () => phaseNight(rid));
    }, died, shows.length * WW_CREATOR_FX_SEC);
}




/* ════════════════════════════════════════════════════════════════
   🎲  LIFE WOLF
════════════════════════════════════════════════════════════════ */
const { LifeWolfRoom, ROLES: LW_ROLES, ITEMS: LW_ITEMS, CT_ROLES } = require('./lifeWolfEngine');

/* ── ルーム管理 ── */
const lwRooms = {};

function lwGenId() {
    const ch = ROOM_CH;   // 見まちがえやすい文字は使わない
    let id = '';
    for (let i = 0; i < 6; i++) id += ch[Math.floor(Math.random() * ch.length)];
    return lwRooms[id] ? lwGenId() : id;
}

/* ── フェーズ関数 ── */

/** 数値パース（人狼ONLINEと同一仕様：0 は「無制限」として有効な値、NaN のときだけ既定値） */
function lwParseSeconds(v, def) {
    const n = parseInt(v, 10);
    return Number.isFinite(n) && n >= 0 ? n : def;
}

/** 脱落ありモードの内部上限ラウンド数（ユーザー設定は無し。決着がつかない場合の保険） */
const LW_ELIM_SAFETY_MAX_ROUNDS = 30;

/** 最大ラウンド数パース（3〜30 の範囲にクランプ、NaN のときは既定値） */
function lwParseMaxRounds(v, def) {
    const n = parseInt(v, 10);
    if (!Number.isFinite(n)) return def;
    return Math.min(30, Math.max(3, n));
}

/** フェーズタイマー開始（人狼ONLINEの startTimer と同一仕様：0 = 無制限＝setTimeoutを張らない） */
function lwStartTimer(room, timerKey, seconds, callback) {
    Pause.drop(room);
    if (room[timerKey]) { clearTimeout(room[timerKey]); room[timerKey] = null; }
    room._tm = null;
    if (seconds && seconds > 0) {
        room[timerKey] = setTimeout(() => { room[timerKey] = null; callback(); }, seconds * 1000);
        // 時間延長（過半数の賛成で+60秒・各フェーズ1回）用の情報
        room._tm = { key: timerKey, deadline: Date.now() + seconds * 1000, cb: callback, extended: false, votes: new Set() };
    }
}

const LW_EXTEND_SEC = 60;
const LW_EXTEND_PHASE_KEY = { ability: '_abilityTimer', council: '_councilTimer', voting: '_voteTimer', wolfAction: '_wolfTimer' };
/** 延長の投票権がある人（活動中の人間。人狼行動フェーズは人狼陣営のみ） */
function lwExtendVoters(room) {
    return room.players.filter(p => !p.cpu && room.isActive(p) &&
        (room.phase !== 'wolfAction' || (room.roles[p.role] || {}).team === 'wolf'));
}

/** サイコロ〜移動〜マスイベント処理（人間・CPU 両対応） */
const LW_DICE_ANIM_MS = 2500;   // クライアントのサイコロ演出の長さ(lifeWolf.js の FLY+HOLD+OUT)に合わせる
/** ♾️ 9人以上の部屋では、CPUの番を早送りにする（大きいサイコロの演出を省き、コマもすばやく進める。人の番は今までどおり） */
const LW_FAST_FROM = 9;
function lwFastTurn(room, p) { return !!p && !!p.cpu && room.players.length >= LW_FAST_FROM; }
/** マスの出来事を覚えておく：この間に再接続した人に、もう一度出すため（own は本人だけに見せる内容） */
function lwKeepEvent(room, playerId, pub, own) { room._pub = room._pub || {}; room._pub.sq = { playerId, pub, own }; }
function lwProcessTurn(room, roomId, playerId) {
    const cur = room.players.find(p => p.id === playerId);
    // 非活動プレイヤー（脱落・資産0でリタイア）に手番が回ってきた場合はゲームが停止しないよう
    // 自動的に次のプレイヤーへターンを進める（安全策）
    if (!cur || !room.isActive(cur)) { lwAdvanceTurn(room, roomId); return; }
    if (room.phase !== 'rolling') return;

    room.phase  = 'moving';
    const dice  = room.rollDice();
    const move  = room.movePlayer(playerId, dice);
    const fast  = lwFastTurn(room, cur);
    io.to('lw:' + roomId).emit('lw:diceResult', { playerId, dice, moveResult: move, fast });

    // サイコロの演出(約2.5秒) → コマの移動(1マス220ms) → 止まってから少し間をおいてマスイベント
    const animMs = fast ? 350 + dice * 60 : LW_DICE_ANIM_MS + dice * 220 + 600;
    const gen = room._gen;
    setTimeout(() => {
        if (room._gen !== gen || room.phase !== 'moving') return;       // 中断・終了された
        if (!move) { lwAdvanceTurn(room, roomId); return; }

        const ev = room.processSquareEvent(move.squareType, playerId, { extraUsed: room._extraRollUsed === playerId });
        if (!ev)  { lwAdvanceTurn(room, roomId); return; }
        // 🍀 ラッキーマス：確認の後、同じ人がもう一度サイコロを振る
        room._extraRollFor = ev.extraRoll ? playerId : null;

        room.phase = 'event';

        if (ev.isAll) {
            // 社会マス：全員に影響するイベントなので、金額・資産は全員に公開してよい
            const d = {
                playerId,
                playerName   : cur.name,
                event        : ev,
                room         : room.sanitize(),
                myAsset      : cur.asset,  // 手番プレイヤーの資産（後方互換）
                playerAssets : Object.fromEntries(room.players.map(p => [p.id, p.asset])),
            };
            lwKeepEvent(room, playerId, d, d);
            io.to('lw:' + roomId).emit('lw:squareEvent', d);
        } else {
            // 個人マス：どこに止まって何のイベントだったかは公開するが、増減額・資産は本人にしか見せない
            // ただし「増えたのか減ったのか」の方向だけは全員に見せる
            const publicEvent = { ...ev };
            publicEvent.direction = ev.amount > 0 ? 'up' : ev.amount < 0 ? 'down' : 'flat';
            delete publicEvent.amount;
            delete publicEvent.giftItem;   // 縁マスで何をもらったかは本人だけ（ショップの買い物と同じく秘密）
            delete publicEvent.drained;    // 🐀 寄生されていることは本人だけ（それも「体がだるい」としか分からない）
            const pub = {
                playerId,
                playerName : cur.name,
                event      : publicEvent,
                room       : room.sanitize(),
            };
            const own = {
                playerId,
                playerName : cur.name,
                event      : ev,
                room       : room.sanitize(),
                myAsset    : cur.asset,
                inventory  : ev.giftItem ? cur.inventory : undefined,
            };
            lwKeepEvent(room, playerId, pub, own);
            io.to('lw:' + roomId).except(playerId).emit('lw:squareEvent', pub);
            io.to(playerId).emit('lw:squareEvent', own);
        }
        
        // 🐀 寄生虫：取りついた人の収入から吸い取った分を、寄生虫本人にだけ知らせる
        const pg = room._parasiteGain; room._parasiteGain = null;
        if (pg) { const par = room.players.find(p => p.id === pg.parasiteId); if (par && !par.cpu) io.to(par.id).emit('lw:parasiteGain', { hostName: pg.hostName, amount: pg.amount, asset: par.asset }); }
        // マスイベントで資産が変動した結果、陣営勝利条件を満たしていないか確認
        if (lwCheckWinner(room, roomId)) return;
        
        // CPUは5秒、人間は12秒で自動ターン終了（人間は ackEvent で早期終了可）
        // 早送りの時も、全員のお金が動く社会マスだけは読めるくらい止める
        const autoMs = !cur.cpu ? 12000 : fast ? (ev.isAll ? 2600 : 850) : 5000;
        room._eventTimer = setTimeout(() => lwAdvanceTurn(room, roomId), autoMs);
    }, animMs);
}

/* ===== 🤖 CPU AI ヘルパー（人狼行動・投票・ショップ利用を、単純ランダムより賢く判断させる） ===== */

/** CPU用：資産が多い相手ほど選ばれやすくする（上位半分からランダム抽選） */
function lwCpuPickRichestPlayer(pool) {
    if (!pool.length) return null;
    const sorted = [...pool].sort((a, b) => b.asset - a.asset);
    const top = sorted.slice(0, Math.max(1, Math.ceil(sorted.length / 2)));
    return top[Math.floor(Math.random() * top.length)];
}

/* ════════════════════════════════════════════════════════════════
   🤖 CPUの推理（人間のプレイヤーでも知れる情報だけを使う）
   - 占い師・神父・探偵のCPUは、自分の結果を覚えて、会議フェーズのチャットで発表する
   - 人狼陣営のCPUは、ときどき占い師になりすまして嘘の結果を発表する
   - 村人陣営のCPUは、発表と自分の情報から点数をつけて投票先を決める
     （占い師を名乗る人が複数いたら、どちらを信じるかはCPUごとに確率で決める）
   - 投票は時間差で行う（最初にまとめて投票しない）
════════════════════════════════════════════════════════════════ */
/** CPUの強さ：easy＝何も考えない（ランダム・票に乗る）／normal＝推理するが、ときどき見落とす／hard＝全部の情報を使う */
const lwLv = cpu => isOni(cpu) ? 'hard' : (cpu && cpu.cpuLevel) || 'normal';   // 👹 鬼：「つよい」の考え方に、cpuOniLw.js の推理を足す
function lwMind(cpu) { return cpu._mind || (cpu._mind = { know: {}, seer: [], priest: [], det: [], favor: null, said: 0, saidP: 0, saidD: 0 }); }
const lwTeam = (room, p) => ((room.roles[p.role] || {}).team === 'wolf' ? 'wolf' : 'village');
const lwAbil = (room, p) => (room.roles[p.role] || {}).ability;
/** CPUの発言：全員のチャットに流し、発表の内容（claim）は全CPUが覚えられるよう記録する */
function lwCpuSay(room, roomId, cpu, message, claim) {
    if (!room || room.phase !== 'council' || !room.isActive(cpu)) return false;
    io.to('lw:' + roomId).emit('lw:phaseChatMsg', { name: cpu.name, color: cpu.color, message });
    if (claim) {
        (room._claims = room._claims || []).push(Object.assign({ by: cpu.id, round: room.round }, claim));
        CpuTalkLW.onClaim(lwTalk(room, roomId), { by: cpu.id, kind: claim.kind, target: claim.target, isWolf: claim.isWolf, rich: claim.rich });
    }
    return true;
}
/** 💬 おしゃべり（cpuTalkLW.js）に渡す道具。読むための関数と、話す・予約するだけ */
function lwTalk(room, roomId) {
    const gen = room._gen, isWolf = role => (room.roles[role] || {}).team === 'wolf', canHunt = c => !!(room._wolfActors && room._wolfActors.has(c.id)) && lwIsHunter(room, c);
    return { lw: room, isWolf, knowsWolves: p => isWolf(p.role), level: lwLv, canHunt, memory: () => room.players.some(p => isEnma(p) && room.isActive(p)) ? Enma.memory(room, room.round) : null, read: (cpu, own) => calmRandom(() => OniLw.read(room, cpu, own)),
        // ふつうのCPUは発表の3割を聞き逃す（投票の計算 lwCpuVillageScore と同じ決め方）
        heard: cpu => (room._claims || []).filter(c => c.by === cpu.id || lwLv(cpu) === 'hard' || wwHash(cpu.id + '|' + c.by + '|' + c.target + '|' + c.round + '|' + c.kind) % 10 >= 3),
        say: (cpu, text) => {
            if (!room.isActive(cpu) || !['ability', 'council', 'voting'].includes(room.phase)) return false;
            io.to('lw:' + roomId).emit('lw:phaseChatMsg', { name: cpu.name, color: cpu.color, message: text }); return true;
        },
        later: (fn, ms) => Pause.later(room, () => { if (room._gen === gen && lwRooms[roomId] === room && room.started && room.phase !== 'gameover') fn(); }, ms),
        // 🗣️ 人間の言葉で、CPUの投票が少し動く（cpuSway.js）
        sway: (me, x, kind) => CpuSway.note(room, me, x, kind), pledged: cpu => CpuSway.pledged(room, cpu),
        swayed: (cpu, me, x, kind) => !(room.phase === 'voting' && room.votes[cpu.id] !== undefined) && cpuSwayed(room, cpu, me, x, kind, lwCpuVoteTarget),
        // 🤫 人狼陣営だけのチャット（届くのは人狼陣営の人間だけ。会議などの間は、設定が「いつでも」の時だけ）
        teamSay: (cpu, text) => {
            if (!room.isActive(cpu) || !isWolf(cpu.role) || !(room.phase === 'wolfAction' || (room.teamChat === 'always' && ['ability', 'council', 'voting'].includes(room.phase)))) return false;
            const to = room.players.filter(p => !p.cpu && room.isActive(p) && isWolf(p.role));
            to.forEach(p => io.to(p.id).emit('lw:phaseChatMsg', { name: cpu.name, color: cpu.color, message: text, isWolfChat: true })); return to.length > 0;
        },
        mates: me => isWolf(me.role) ? room.players.filter(p => p.cpu && p.id !== me.id && room.isActive(p) && isWolf(p.role)) : [],
        night: () => room.phase === 'wolfAction' && room.players.some(canHunt),
        target: p => canHunt(p) && room.players.find(q => q.id === (room._wolfQueue || {})[p.id] && room.isActive(q)) || null,
        aim: (me, x, who) => lwWolfAim(room, roomId, me, x, who), drop: (me, x) => lwWolfDrop(room, roomId, me, x) };
}
/** 🐺 人狼行動フェーズで、相手を選んで襲う（脱落あり）・お金を奪う（脱落なし）人か */
const lwIsHunter = (room, p) => lwTeam(room, p) === 'wolf' && p.role !== 'parasite' && (room.elimination === 'elim' || lwAbil(room, p) === 'steal');
/** 🐺 仲間チャットの「〇〇を狙おう」：言った人とCPUの仲間の狙いを変える（人間の仲間の狙いは変えない）。who＝名前を呼ばれたCPUだけ変える時 */
function lwWolfAim(room, roomId, me, x, who) {
    if (room.phase !== 'wolfAction' || !room.isActive(me) || !room.isActive(x) || lwTeam(room, x) === 'wolf' || fxLate(room)) return false;
    const can = p => room.isActive(p) && room._wolfActors && room._wolfActors.has(p.id) && lwIsHunter(room, p), single = who && room.elimination !== 'elim';
    const list = (single ? [who] : [me, ...room.players.filter(p => p.cpu)]).filter(can); if (!list.length) return false;
    list.forEach(p => { if ((room._wolfQueue || {})[p.id] !== x.id) lwQueueWolfAbility(room, roomId, p.id, x.id); });   // 脱落ありは、言った人が選んだ時点でCPUもそろう
    return true;
}
/** 🐺 「〇〇はやめよう」：ほかの人に変える。新しい相手を返す */
function lwWolfDrop(room, roomId, me, x) {
    const V = room._wolfQueue || {}, ok = id => id && id !== x.id && room.players.find(p => p.id === id && room.isActive(p) && lwTeam(room, p) !== 'wolf');
    const pool = room.players.filter(p => ok(p.id)), cpu = room.players.find(p => p.cpu && room.isActive(p) && lwIsHunter(room, p));
    const to = ok(V[me.id]) || room.players.filter(p => !p.cpu && lwIsHunter(room, p)).map(p => ok(V[p.id])).find(Boolean) || (cpu && lwCpuHardWolfTarget(room, cpu, pool, room.elimination === 'elim')) || lwCpuPickRichestPlayer(pool);
    return to && lwWolfAim(room, roomId, me, to) ? to : null;
}
/** 会議フェーズ：CPUが結果を発表する（少しずつ時間をずらして） */
function lwCpuCouncilTalk(room, roomId) {
    const EW = room.elimination === 'survive' ? '罰則' : '処刑';
    const nm = id => (room.players.find(p => p.id === id) || {}).name || '？';
    const cpus = room.players.filter(p => p.cpu && room.isActive(p));
    let delay = 1500;
    const later = (fn) => { const d = delay + Math.random() * 1500; delay += 1800; Pause.later(room, fn, d); };
    // 本物の占い師・神父・探偵
    cpus.forEach(cpu => {
        if (lwLv(cpu) === 'easy') return;   // かんたん：結果を発表しない
        const m = lwMind(cpu), ab = lwAbil(room, cpu);
        if (ab === 'divine') {
            m.seer.slice(m.said).forEach(r => later(() => lwCpuSay(room, roomId, cpu,
                `【占い結果】${nm(r.target)} を占ったら……${r.isWolf ? '🐺 人狼でした！' : '🕊️ 人狼ではありませんでした'}`, { kind: 'seer', target: r.target, isWolf: r.isWolf })));
            m.said = m.seer.length;
        }
        if (m.priest.length > m.saidP) {
            m.priest.slice(m.saidP).forEach(r => later(() => lwCpuSay(room, roomId, cpu,
                `【神父】${EW}を受けた ${nm(r.target)} は……${r.isWolf ? '🐺 人狼でした！' : '🕊️ 人狼ではありませんでした'}`, { kind: 'priest', target: r.target, isWolf: r.isWolf })));
            m.saidP = m.priest.length;
        }
        if (m.bino && m.bino.length > (m.saidB || 0)) {
            m.bino.slice(m.saidB || 0).forEach(r => later(() => lwCpuSay(room, roomId, cpu,
                `【双眼鏡】${nm(r.target)} をのぞいたら……${r.isWolf ? '🐺 人狼陣営だった！' : '🕊️ 人狼陣営ではなかった'}`, { kind: 'bino', target: r.target, isWolf: r.isWolf })));
            m.saidB = m.bino.length;
        }
        if (m.det.length > m.saidD) {
            m.det.slice(m.saidD).forEach(r => {
                const rich = r.asset > 1000000 + room.round * 80000;   // 普通に稼いだにしては多すぎる＝奪っているかも
                later(() => lwCpuSay(room, roomId, cpu,
                    rich ? `【探偵】${nm(r.target)} の資産を調べたら ${lwFmtYen(r.asset)}円 もあった…多すぎる。怪しい`
                         : `【探偵】${nm(r.target)} の資産は ${lwFmtYen(r.asset)}円。おかしな所はなかった`, { kind: 'detective', target: r.target, rich }));
            });
            m.saidD = m.det.length;
        }
    });
    if (OniLw.fakeTalk(room, roomId, cpus, later, nm, EW)) return;   // 👹 鬼：計画してうそをつく
    // 人狼陣営のなりすまし（偽の占い師）：一度決めたら、毎回の会議で嘘の結果を発表する
    const claims = room._claims || [];
    // つよい：状況を見て決める（毎回の会議で考え直す）
    //  - 自分が人狼だと発表された → 言い返すために占い師を名乗る（追いつめられているので）
    //  - まだ誰も占い師を名乗っていない → 先に名乗って村人の信用を取る
    //  - 本物の占い師がもう名乗っていて、自分は疑われていない → 名乗らずに隠れる（名乗り合いになると疑われるだけなので）
    const hardWolves = cpus.filter(p => lwTeam(room, p) === 'wolf' && lwLv(p) === 'hard');
    if (!room._fakeSeerId && hardWolves.length) {
        const accused = hardWolves.filter(p => claims.some(c => c.kind === 'seer' && c.target === p.id && c.isWolf && !c.fake));
        if (accused.length) { if (Math.random() < 0.8) room._fakeSeerId = accused[0].id; }
        else if (!claims.some(c => c.kind === 'seer') && room.round >= 2 && !room._hardFakeTried) {
            room._hardFakeTried = true;
            if (Math.random() < 0.6) room._fakeSeerId = hardWolves[Math.floor(Math.random() * hardWolves.length)].id;
        }
    } else if (!room._fakeSeerDecided && (room.round >= 2 || claims.some(c => c.kind === 'seer'))) {
        room._fakeSeerDecided = true;
        const wolvesCpu = cpus.filter(p => lwTeam(room, p) === 'wolf' && lwLv(p) === 'normal');
        const pick = wolvesCpu.length ? wolvesCpu[Math.floor(Math.random() * wolvesCpu.length)] : null;
        if (pick && Math.random() < 0.35) room._fakeSeerId = pick.id;
    }
    const fake = room._fakeSeerId && cpus.find(p => p.id === room._fakeSeerId);
    if (fake) {
        const m = lwMind(fake);
        m.fakeSaid = m.fakeSaid || new Set();
        const others = room.players.filter(p => room.isActive(p) && p.id !== fake.id && !m.fakeSaid.has(p.id));
        const village = others.filter(p => lwTeam(room, p) === 'village');
        // 自分を人狼だと言った占い師がいれば、その人を人狼だと言い返す
        const accuser = claims.find(c => c.kind === 'seer' && c.target === fake.id && c.isWolf);
        let target = null, isWolf = true;
        // つよい：神父・双眼鏡で「人狼ではない」と出ている人を人狼だと言うと嘘がばれるので避ける。本物の占い師がいればその人を人狼だと言う
        const cleared = new Set(claims.filter(c => (c.kind === 'priest' || c.kind === 'bino') && !c.isWolf).map(c => c.target));
        const rivals = lwLv(fake) === 'hard' ? village.filter(p => claims.some(c => c.kind === 'seer' && c.by === p.id && !c.fake)) : [];
        const safeVillage = lwLv(fake) === 'hard' ? village.filter(p => !cleared.has(p.id)) : village;
        if (accuser && room.players.some(p => p.id === accuser.by && room.isActive(p))) target = room.players.find(p => p.id === accuser.by);
        else if (rivals.length) target = rivals[0];
        else if (safeVillage.length && Math.random() < 0.65) target = safeVillage[Math.floor(Math.random() * safeVillage.length)];
        else if (others.length) { target = others[Math.floor(Math.random() * others.length)]; isWolf = false; }
        if (target) {
            m.fakeSaid.add(target.id);
            later(() => lwCpuSay(room, roomId, fake,
                `【占い結果】${target.name} を占ったら……${isWolf ? '🐺 人狼でした！' : '🕊️ 人狼ではありませんでした'}`, { kind: 'seer', target: target.id, isWolf, fake: true }));
        }
    }
}
/** 村人陣営のCPUが、その人をどれくらい怪しいと思うか（高いほど投票したい） */
/** 💰 成金キツネがいる構成：資産がとびぬけて1位の人（キツネかもしれない）を、2位との差が大きいほど警戒する */
function lwCpuFoxWatch(room, cpu, p) {
    if (cpu.role === 'richfox' || cpu.role === 'creator' || !room.players.some(q => q.role === 'richfox')) return 0;   // 👑 制作者は、ほかの人の資産を見て決めない
    if (room.infoMode === 'hidden') return 0;   // 🙈 構成を隠している部屋では、CPUもキツネがいるとは知らない
    const act = room.players.filter(q => room.isActive(q)).sort((a, b) => b.asset - a.asset);
    if (act.length < 2 || act[0].id !== p.id) return 0;
    const lead = act[0].asset - act[1].asset;
    return lead > 0 ? Math.min(80, 15 + lead / 10000) : 0;
}
function lwCpuVillageScore(room, cpu, p, tally) {
    const oni = OniLw.villageScore(room, cpu, p, tally); if (oni !== null) return oni;
    const m = lwMind(cpu), lv = lwLv(cpu);
    // ふつう：発表の3割は聞き逃し、迷い（ランダム）も大きい
    // 誰がどの発表を聞き逃すかは、CPU と発表の組み合わせごとに決まる（全員が同じ発表を一斉に聞き逃さないように）
    const claims = (room._claims || []).filter(c => c.by === cpu.id || lv === 'hard' || wwHash(cpu.id + '|' + c.by + '|' + c.target + '|' + c.round + '|' + c.kind) % 10 >= 3);
    let s = Math.random() * (lv === 'hard' ? 15 : 45) + (tally[p.id] || 0) * 8 * cpuFollow(room);
    if (m.know[p.id] === true) s += 150;
    if (m.know[p.id] === false) s -= 60;   // 白でも偽造パスポートでごまかしている可能性があるので、信じすぎない
    const seerBy = [...new Set(claims.filter(c => c.kind === 'seer').map(c => c.by))];
    const iAmSeer = lwAbil(room, cpu) === 'divine';
    if (!iAmSeer && seerBy.length >= 2 && (!m.favor || !seerBy.includes(m.favor))) m.favor = seerBy[Math.floor(Math.random() * seerBy.length)];
    // つよい：「人狼」と言われたあとで占い師を名乗った人は、言い返しているだけかもしれないので信じない
    if (lv === 'hard' && !iAmSeer && seerBy.length >= 2) {
        const at = id => claims.findIndex(c => c.kind === 'seer' && c.by === id);
        const late = id => claims.some((c, i) => c.kind === 'seer' && c.isWolf && c.target === id && i < at(id));
        const ok = seerBy.filter(id => !late(id));
        if (ok.length && ok.length < seerBy.length && !ok.includes(m.favor)) m.favor = ok[wwHash(cpu.id) % ok.length];
    }
    const trust = by => by === cpu.id ? 1 : iAmSeer ? 0 : seerBy.length <= 1 ? 0.8 : by === m.favor ? 0.7 : 0.15;
    if (iAmSeer && seerBy.includes(p.id)) s += 120;                                  // 本物の占い師から見れば、名乗った他の人は偽物
    else if (seerBy.length >= 2 && seerBy.includes(p.id) && p.id !== m.favor) s += 25; // 信じていない方の占い師は少し怪しい
    claims.forEach(c => {
        if (c.target !== p.id) return;
        if (c.kind === 'seer') s += c.isWolf ? 70 * trust(c.by) : -20 * trust(c.by);
        if (c.kind === 'priest') s += c.isWolf ? 80 : -40;
        if (c.kind === 'bino') s += c.isWolf ? 60 : -15;
        if (c.kind === 'detective' && c.rich) s += 25;
    });
    // 自分（村人）を人狼だと言った占い師は嘘つき
    if (claims.some(c => c.kind === 'seer' && c.by === p.id && c.target === cpu.id && c.isWolf)) s += 110;
    s += lwCpuFoxWatch(room, cpu, p);   // 💰 とびぬけたお金持ちは成金キツネかも
    // 🗣️ 人間の言葉（「人狼」と言われている人の言葉は信じない）
    s += CpuSway.score(room, cpu, p, by => m.know[by] === true || claims.some(c => c.isWolf && c.target === by && (c.kind !== 'seer' || trust(c.by) >= 0.7)));
    return s;
}
/** 💰 成金キツネのCPU：村人のふりをしつつ（村人と同じ疑い方を半分だけ）、自分よりお金持ちの人ほど罰則・脱落に追い込む */
function lwCpuFoxScore(room, cpu, p, tally) {
    let s = lwCpuVillageScore(room, cpu, p, tally) * 0.5;
    if (p.asset > cpu.asset) s += 40 + Math.min(120, (p.asset - cpu.asset) / 15000);
    return s;
}
/** 人狼陣営のCPU：仲間は避け、仲間を人狼だと言った人や票が集まっている人を狙う */
function lwCpuWolfScore(room, cpu, p, tally) {
    const oni = OniLw.wolfScore(room, cpu, p, tally); if (oni !== null) return oni;
    const claims = room._claims || [];
    const hard = lwLv(cpu) === 'hard';
    let s = Math.random() * (hard ? 8 : 15) + (tally[p.id] || 0) * 10 * cpuFollow(room);
    s += Math.max(0, CpuSway.score(room, cpu, p));   // 🗣️ 人間の「あやしい」には乗る（仲間の人狼は、投票先に入っていない）
    s += lwCpuFoxWatch(room, cpu, p) * 0.6;   // 💰 人狼も、横取りされないよう、とびぬけたお金持ちを少し狙う
    if (claims.some(c => c.by === p.id && (c.kind === 'seer' || c.kind === 'priest' || c.kind === 'bino') && c.isWolf && room.players.some(q => q.id === c.target && lwTeam(room, q) === 'wolf'))) s += 60;
    if (claims.some(c => c.by === p.id && c.kind === 'seer' && !c.fake)) s += 20;
    if (hard) {
        // 仲間の人狼が票を集めているときは、村人の中で一番票が多い人に全員で票を重ねて、仲間を守る
        const allyTop = Math.max(0, ...room.players.filter(q => q.id !== cpu.id && lwTeam(room, q) === 'wolf').map(q => tally[q.id] || 0));
        if (allyTop >= 1) s += (tally[p.id] || 0) * 8 * cpuFollow(room);
        // 仲間の偽の占い師が「人狼」と言った人に票を合わせる（話のつじつまを合わせる）
        if (claims.some(c => c.fake && c.target === p.id && c.isWolf)) s += 35;
        // 脱落なし：前科のある村人は次の罰則が重い（資産を減らせる）ので狙う
        if (room.elimination === 'survive') s += (p.convictions || 0) * 12 + Math.min(20, p.asset / 100000);
    }
    return s;
}
/** 守る役（警備員・弁護士）のCPU：信じている占い師・神父がいれば、その人を守る（人狼に狙われやすいので） */
function lwCpuProtectPick(room, cpu, pool) {
    const oni = OniLw.guardPick(room, cpu, pool, room.phase === 'voting'); if (oni) return oni;
    if (lwLv(cpu) === 'easy' || lwTeam(room, cpu) !== 'village' || !pool.length || Math.random() > (lwLv(cpu) === 'hard' ? 0.75 : 0.5)) return null;
    const m = lwMind(cpu), claims = room._claims || [];
    const seerBy = [...new Set(claims.filter(c => c.kind === 'seer').map(c => c.by))];
    const trusted = seerBy.length === 1 ? seerBy : seerBy.length >= 2 && m.favor ? [m.favor] : [];
    claims.filter(c => c.kind === 'priest').forEach(c => { if (!trusted.includes(c.by)) trusted.push(c.by); });
    const cand = pool.filter(p => trusted.includes(p.id) && p.id !== cpu.id);
    return cand.length ? cand[Math.floor(Math.random() * cand.length)] : null;
}
/** 夜の行動をするか（CPU）。
 *  警備員は毎回守る。人狼は、仲間が収監されている夜は必ず暗殺する（静かな夜＝収監された人が人狼、と読まれないように）。
 *  仲間が収監されていない夜は、ときどき（20%）わざと見送る（静かな夜を混ぜて、収監との関係を読みにくくする）。
 *  ギャンブラーは今まで通り75% */
function lwCpuNightAct(room, cpu) {
    const ab = lwAbil(room, cpu);
    if (lwLv(cpu) === 'easy') return Math.random() < 0.75;
    if (ab === 'guardAssassination' || ab === 'guardAttack') return true;
    if (ab === 'steal') {
        const allyJailed = room.players.some(q => q.id !== cpu.id && lwTeam(room, q) === 'wolf' && room.isJailed(q));
        if (allyJailed) return true;
        return room.elimination !== 'survive' || Math.random() >= 0.2;
    }
    return Math.random() < 0.75;
}
/** 人狼CPU：本物の占い師（双眼鏡で確かめた人／ただ1人名乗っている人）を狙う */
function lwCpuSeerTarget(room, cpu, pool) {
    if (lwLv(cpu) === 'easy') return null;
    const m = lwMind(cpu);
    if (m.realSeer && pool.some(q => q.id === m.realSeer) && Math.random() < 0.7) return pool.find(q => q.id === m.realSeer);
    const seerBy = [...new Set((room._claims || []).filter(c => c.kind === 'seer' && !c.fake).map(c => c.by))];
    const fakes = new Set((room._claims || []).filter(c => c.fake).map(c => c.by));
    const real = seerBy.filter(id => !fakes.has(id));
    if (real.length === 1 && pool.some(q => q.id === real[0]) && Math.random() < 0.5) return pool.find(q => q.id === real[0]);
    return null;
}
/** つよい人狼CPU：夜に狙う相手を選ぶ。
 *  脱落あり：人狼を見つけられる人（本物らしい占い師・神父・仲間を人狼だと言った人）を最優先で消す
 *  脱落なし：20ラウンド以上の長い試合だけ、資産が一番多い村人から奪う（守られていそうな、名乗り出た占い師・神父は避ける）。
 *            短い試合や、お金を奪う人が1人の時にいつもこれをすると、人狼が勝ちすぎる */
function lwCpuHardWolfTarget(room, cpu, pool, elim) {
    if (lwLv(cpu) !== 'hard' || !pool.length) return null;
    const oni = OniLw.attackPick(room, cpu, pool); if (oni) return oni;
    const claims = room._claims || [];
    const m = lwMind(cpu);
    const isWolfId = id => room.players.some(q => q.id === id && lwTeam(room, q) === 'wolf');
    const fakes = new Set(claims.filter(c => c.fake).map(c => c.by));
    const claimant = new Set(claims.filter(c => (c.kind === 'seer' || c.kind === 'priest') && !fakes.has(c.by)).map(c => c.by));
    if (elim) {
        const score = q => (m.realSeer === q.id ? 100 : 0)
            + (claims.some(c => c.by === q.id && !fakes.has(c.by) && c.isWolf && isWolfId(c.target)) ? 80 : 0)
            + (claimant.has(q.id) ? 50 : 0)
            + (claims.some(c => c.kind === 'bino' && c.by === q.id) ? 20 : 0)
            + Math.random() * 10;
        return [...pool].sort((a, b) => score(b) - score(a))[0];
    }
    const richest = room.maxRounds < 20 ? 0 : room.players.filter(q => lwAbil(room, q) === 'steal').length >= 2 ? 1 : 0.25;
    if (Math.random() >= richest) return null;   // null の時は、「ふつう」と同じ選び方になる
    const safe = pool.filter(q => !claimant.has(q.id));
    return [...(safe.length ? safe : pool)].sort((a, b) => b.asset - a.asset)[0];
}
const lwIsCreator = (room, id) => { const c = room.creatorOf(); return c && c.id === id ? 1 : 0; };
/** CPUの投票（時間差で1人ずつ） */
function lwCpuCastVote(room, roomId, cpu) {
    if (room.phase !== 'voting' || !room.isActive(cpu) || room.votes[cpu.id] !== undefined) return;
    if (cpu.role === 'creator') {   // 👑
        const q = lwCpuCreatorPlan(room, cpu); if (!q) return;
        if (!room.isJailed(cpu)) { if (q.shield) lwUseItem(room, roomId, cpu.id, 'voteShield'); if (q.boost) lwUseItem(room, roomId, cpu.id, 'voteBoost'); }
        if (q.save) lwMind(cpu).savedRound = room.round;
        lwSubmitVote(room, roomId, cpu.id, q.save ? null : q.t.id, q.n, q.save); return;
    }
    const t = lwCpuVoteTarget(room, cpu);
    if (t) lwSubmitVote(room, roomId, cpu.id, t.id);
}
/** CPUが投票したい相手 */
/** 👑 CPUの制作者：今回の投票の作戦（考え方は creatorCpuLw.js）。あやしさは、いつも「つよい」の計算を使う */
function lwCpuCreatorPlan(room, cpu) {
    const v = room.votes || {}, tally = {}, act = room.players.filter(p => room.isActive(p)), me = Object.create(cpu, { cpuLevel: { value: 'hard' } });
    Object.values(v).forEach(id => { if (id && id !== CreatorLw.SAVE) tally[id] = (tally[id] || 0) + 1; });
    return CreatorCpuLw.votePlan(room, cpu, lwMind(cpu), { tally, skips: act.filter(p => v[p.id] === null).length, waiting: act.filter(p => p.id !== cpu.id && v[p.id] === undefined).length,
        guess: p => lwCpuVillageScore(room, me, p, tally), isWolf: r => (room.roles[r] || {}).team === 'wolf' });
}
function lwCpuVoteTarget(room, cpu) {
    if (cpu.role === 'creator') { const q = lwCpuCreatorPlan(room, cpu); return q && q.t; }
    const others = room.players.filter(p => room.isActive(p) && p.id !== cpu.id);
    if (!others.length) return null;
    const tally = {};
    Object.values(room.votes || {}).forEach(id => { if (id) tally[id] = (tally[id] || 0) + 1; });
    let pool = others, score;
    if (lwLv(cpu) === 'easy') {
        const non = lwTeam(room, cpu) === 'wolf' ? others.filter(p => lwTeam(room, p) !== 'wolf') : others;
        const heard = CpuSway.heard(room, cpu, non.length ? non : others);   // 🗣️ かんたん：人間の「あやしい」をすぐ信じる
        return heard.length ? wwRand(heard) : lwCpuBandwagonPick(non.length ? non : others, room.votes, CPU_FOLLOW_EASY);
    }
    if (lwTeam(room, cpu) === 'wolf') {
        const non = others.filter(p => lwTeam(room, p) !== 'wolf');
        pool = non.length ? non : others;
        score = p => lwCpuWolfScore(room, cpu, p, tally);
    } else if (cpu.role === 'richfox') score = p => lwCpuFoxScore(room, cpu, p, tally);   // 💰 成金キツネ：自分よりお金持ちを狙う
    else score = p => lwCpuVillageScore(room, cpu, p, tally);
    let best = null, bs = -Infinity;
    pool.forEach(p => { const v = score(p); if (v > bs) { bs = v; best = p; } });
    return best;
}

/** CPU用（情報系能力の対象）：まだ調べていない人を優先。疑いが出ている人がいれば、確かめるためにその人を */
function lwCpuPickInfoTarget(actor, pool, room) {
    if (!pool.length) return null;
    const oni = room && ['seer', 'police'].includes(actor.role) && OniLw.infoPick(room, actor, room.players.filter(p => pool.some(q => q.id === p.id)), actor.role); if (oni) return oni;
    actor._cpuChecked = actor._cpuChecked || new Set();
    const unchecked = pool.filter(q => !actor._cpuChecked.has(q.id));
    const chosenPool = unchecked.length ? unchecked : pool;
    let t = null;
    if (room && room._claims) {
        const sus = chosenPool.filter(q => room._claims.some(c => c.target === q.id && c.isWolf && c.by !== actor.id));
        if (sus.length && Math.random() < 0.6) t = sus[Math.floor(Math.random() * sus.length)];
    }
    if (!t) t = chosenPool[Math.floor(Math.random() * chosenPool.length)];
    actor._cpuChecked.add(t.id);
    return t;
}

/** いちばん票の多い人（票が入っていなければ null） */
function lwCpuTopVoted(pool, votes) {
    const tally = {};
    Object.values(votes || {}).forEach(id => { if (id) tally[id] = (tally[id] || 0) + 1; });
    const withVotes = pool.filter(p => tally[p.id]).sort((a, b) => tally[b.id] - tally[a.id]);
    return withVotes[0] || null;
}
/** CPU用：すでに票が集まっている人に、rate の確率で乗る（バンドワゴン。投票と襲撃で使う） */
function lwCpuBandwagonPick(pool, votes, rate = 0.7) {
    if (!pool.length) return null;
    const tally = {};
    Object.values(votes || {}).forEach(id => { tally[id] = (tally[id] || 0) + 1; });
    const withVotes = pool.filter(p => tally[p.id]);
    if (withVotes.length && Math.random() < rate) {
        withVotes.sort((a, b) => (tally[b.id] || 0) - (tally[a.id] || 0));
        return withVotes[0];
    }
    return pool[Math.floor(Math.random() * pool.length)];
}

/** アイテムを使って、本人に結果を届ける。やられた側（スリされた人・資産ロックで防いだ人・偽装が効いた人）にも知らせる */
function lwUseItem(room, roomId, actorId, itemId, targetId) {
    const actor = room.players.find(p => p.id === actorId);
    const target = targetId ? room.players.find(p => p.id === targetId) : null;
    const disguisedBefore = !!(target && target.disguiseActive);
    room._passportUsedBy = null;
    const result = room.useItem(actorId, itemId, targetId);
    lwNotifyPassport(room);
    if (result && !result.error) {
        if (itemId === 'binoculars') room._binoUsed = true;                                       // 誰かが双眼鏡を使った（人狼CPUが警戒する）
        if (itemId === 'pickpocket' && target && result.amount) { target._stolenRound = room.round; target._pickedRound = room.round; }
    }
    if (actor && !actor.cpu) io.to(actorId).emit('lw:itemResult', result);
    if (actor && !actor.cpu && result && result.revealRole) {   // 🔭 双眼鏡の結果も、結果メモに残す（再接続しても戻す）
        const m = memoOf(room, actorId); (m.bino = m.bino || []).push({ round: room.round, targetName: result.targetName, revealRole: result.revealRole, revealRoleIcon: result.revealRoleIcon });
    }
    if (!result || result.error || !target || target.cpu) return result;
    if (itemId === 'pickpocket') {
        if (result.blocked) io.to(target.id).emit('lw:lockSaved', { inventory: (target.inventory || []).slice() });     // 資産ロックが守った
        else if (result.amount) io.to(target.id).emit('lw:pickpocketed', { amount: result.amount, asset: target.asset }); // すられた
    }
    if (itemId === 'binoculars' && disguisedBefore && !target.disguiseActive) io.to(target.id).emit('lw:disguiseUsed', {}); // 偽装で正体を隠せた
    return result;
}

/** 偽造パスポートで正体をごまかせた：持ち主にだけ知らせて、持ち物を更新する */
function lwNotifyPassport(room) {
    const id = room._passportUsedBy; room._passportUsedBy = null;
    const p = id && room.players.find(q => q.id === id);
    if (!p || p.cpu) return;
    io.to(p.id).emit('lw:disguiseUsed', { passport: true });
    io.to(p.id).emit('lw:inventoryUpdate', { inventory: (p.inventory || []).slice() });
}
/** CPU：自分が疑われているか（前科がある・人狼だと発表された・票が集まっている） */
function lwCpuSuspected(room, cpu) {
    if (cpu.convictions) return true;
    if ((room._claims || []).some(c => c.target === cpu.id && c.isWolf)) return true;
    const n = Object.values(room.votes || {}).filter(id => id === cpu.id).length;
    return n >= 2;
}
/** 双眼鏡で見えた役職名から陣営を判断（偽装中の詐欺師・スパイは「市民」に見える） */
function lwRoleTeamByName(room, name) {
    const id = Object.keys(room.roles).find(k => room.roles[k].name === name);
    return id ? { id, team: (room.roles[id] || {}).team === 'wolf' ? 'wolf' : 'village' } : null;
}
/** CPU用：持っているアイテムを、そのフェーズで使えるものだけ、状況を見て使う（kind: 'move' | 'council' | 'voting'） */
function lwCpuUseItems(room, roomId, kind) {
    room.players.filter(p => p.cpu && room.isActive(p) && !room.isJailed(p) && (p.inventory || []).length).forEach(cpu => {
        const has = id => (cpu.inventory || []).includes(id);
        const delay = kind === 'move' && lwFastTurn(room, room.currentPlayer()) ? 40 + Math.random() * 180 : 600 + Math.random() * 2500;   // 早送りの時は、サイコロを振る前に使い終える
        Pause.later(room, () => {
            if (!room.isActive(cpu) || room.isJailed(cpu)) return;
            const others = room.players.filter(q => room.isActive(q) && q.id !== cpu.id);
            if (cpu.role === 'creator') {   // 👑 いつもかしこく（根回し・票買収は、投票する時に決める）
                if (kind === 'move' && has('savingsPlan') && !cpu.workBoostActive) lwUseItem(room, roomId, cpu.id, 'savingsPlan');
                const seen = CreatorCpuLw.sightOf(lwMind(cpu)), left = others.filter(q => !seen[q.id]);
                if (kind === 'council' && has('pickpocket') && others.length) { const w = others.filter(q => (room.roles[seen[q.id]] || {}).team === 'wolf'); lwUseItem(room, roomId, cpu.id, 'pickpocket', wwRand(w.length ? w : others).id); }
                if (kind === 'council' && has('binoculars') && left.length) { const t = wwRand(left), r = lwUseItem(room, roomId, cpu.id, 'binoculars', t.id), x = r && !r.error && lwRoleTeamByName(room, r.revealRole); if (x && x.id !== 'villager') seen[t.id] = x.id; }   // 「市民」は、変装かもしれないので信じない
                return;
            }
            if (lwLv(cpu) === 'easy') {   // かんたん：持っていれば何も考えずに使う
                if (kind === 'move' && has('savingsPlan') && !cpu.workBoostActive) lwUseItem(room, roomId, cpu.id, 'savingsPlan');
                if (kind === 'voting') { if (has('voteBoost')) lwUseItem(room, roomId, cpu.id, 'voteBoost'); if (has('voteShield')) lwUseItem(room, roomId, cpu.id, 'voteShield'); }
                if (kind === 'council') {
                    if (has('pickpocket') && Math.random() < 0.7) { const t = lwCpuPickRichestPlayer(others); if (t) lwUseItem(room, roomId, cpu.id, 'pickpocket', t.id); }
                    if (has('binoculars') && Math.random() < 0.7 && others.length) lwUseItem(room, roomId, cpu.id, 'binoculars', others[Math.floor(Math.random() * others.length)].id);
                }
                return;
            }
            const wolf = lwTeam(room, cpu) === 'wolf', m = lwMind(cpu);
            if (kind === 'move' && has('savingsPlan') && !cpu.workBoostActive) lwUseItem(room, roomId, cpu.id, 'savingsPlan');
            if (kind === 'voting') {
                // 根回し：自分が疑われている時だけ ／ 票買収：投票したい相手がはっきりしている時
                if (has('voteShield') && lwCpuSuspected(room, cpu)) lwUseItem(room, roomId, cpu.id, 'voteShield');
                const sure = wolf || Object.values(m.know).some(v => v === true) || (room._claims || []).some(c => c.isWolf && c.by !== cpu.id);
                if (has('voteBoost') && sure) lwUseItem(room, roomId, cpu.id, 'voteBoost');
            }
            if (kind === 'council') {
                // スリ：人狼は村人のお金持ちから、村人は一番怪しい人から（怪しい人がいなければ使わない）
                if (has('pickpocket')) {
                    let t = null;
                    if (wolf) t = lwCpuPickRichestPlayer(others.filter(q => lwTeam(room, q) !== 'wolf'));
                    else if (cpu.role === 'richfox') { const r = lwCpuPickRichestPlayer(others); t = r && r.asset > cpu.asset ? r : null; }   // 💰 自分より上のお金持ちから
                    else {
                        let bs = 40; others.forEach(q => { const v = lwCpuVillageScore(room, cpu, q, {}); if (v > bs) { bs = v; t = q; } });
                    }
                    if (t) lwUseItem(room, roomId, cpu.id, 'pickpocket', t.id);
                }
                // 双眼鏡：村人は怪しいのにまだ分からない人を、人狼は占い師を名乗った人（本物を見つけて狙うため）を見る
                if (has('binoculars') && others.length) {
                    const unknown = others.filter(q => m.know[q.id] === undefined && !(m.binoSeen || {})[q.id]);
                    let t = OniLw.infoPick(room, cpu, others, 'bino');
                    if (t) { /* 👹 いちばん情報がふえる人 */ } else if (wolf) {
                        const claim = [...new Set((room._claims || []).filter(c => c.kind === 'seer' && !c.fake).map(c => c.by))].filter(id => unknown.some(q => q.id === id));
                        t = claim.length ? unknown.find(q => q.id === claim[0]) : null;
                    } else if (unknown.length) {
                        let bs = -Infinity; unknown.forEach(q => { const v = lwCpuVillageScore(room, cpu, q, {}); if (v > bs) { bs = v; t = q; } });
                    }
                    if (t) {
                        const r = lwUseItem(room, roomId, cpu.id, 'binoculars', t.id);
                        const seen = r && !r.error && r.revealRole ? lwRoleTeamByName(room, r.revealRole) : null;
                        if (seen) {
                            m.binoSeen = m.binoSeen || {}; m.binoSeen[t.id] = seen;
                            if (!wolf) { m.know[t.id] = seen.team === 'wolf'; (m.bino = m.bino || []).push({ target: t.id, isWolf: seen.team === 'wolf' }); }
                            else if (seen.id === 'seer') m.realSeer = t.id;   // 本物の占い師を見つけた
                        }
                    }
                }
            }
        }, delay);
    });
}

/** CPU：今、買いたいアイテム（urgent＝身を守るために優先／extra＝余裕があれば）
 *  ふつうは急ぎの守りを6割の確率でしか思いつかない（少人数の1人だけの人狼は毎回）。つよいは毎回考える */
function lwCpuShopWants(room, cpu) {
    const wolf = lwTeam(room, cpu) === 'wolf', inv = cpu.inventory || [];
    const has = id => inv.includes(id);
    // 🐺 脱落ありの5・6人で人狼陣営が1人だけの時は、占いで1回当てられるとほぼ負けになるので、「ふつう」の人狼も毎回考える（偽造パスポートを買い忘れない）
    const lone = wolf && room.elimination === 'elim' && [5, 6].includes(room.players.length) && room.players.filter(p => lwTeam(room, p) === 'wolf').length === 1;
    const think = () => lwLv(cpu) === 'hard' || lone || Math.random() < 0.6;
    const claims = room._claims || [];
    const urgent = [], extra = [];
    const add = (arr, id) => { if (!has(id) && !urgent.includes(id) && !extra.includes(id)) arr.push(id); };
    // 人狼陣営：占い師がいる・誰かが双眼鏡を使っている（使いそう）なら、偽造パスポートを1個持っておく
    if (wolf && cpu.role !== 'spy' && !cpu.passportUsed) {   // 一度ごまかしたら、もう効かないので買わない
        const seerThreat = room.players.some(p => (room.roles[p.role] || {}).ability === 'divine');
        const binoThreat = room._binoUsed || claims.some(c => c.kind === 'bino');
        if ((seerThreat || binoThreat) && think()) add(urgent, 'forgedPassport');
    }
    const oni = OniLw.pickShop(room, cpu); if (oni) return oni;   // 👹
    // 暗殺・スリにあった（自分が狙われている）：お守り／資産ロック
    // 村人陣営のお守り（40万円）は、資産に余裕がある時だけ（買いすぎると陣営の平均資産が減って負けやすくなるため）
    const rich = wolf || cpu.asset >= 1200000;
    if (cpu._stolenRound && room.round - cpu._stolenRound <= 1 && think()) { if (rich) add(urgent, 'charm'); if (cpu._pickedRound && room.round - cpu._pickedRound <= 1) add(urgent, 'assetLock'); }
    // 占い師・神父・双眼鏡の結果を発表した（人狼に狙われやすい）：お守り
    if (rich && claims.some(c => c.by === cpu.id && ['seer', 'priest', 'bino'].includes(c.kind)) && think()) add(urgent, 'charm');
    // 疑われている：お守り（罰則を1回防ぐ）・根回し
    if (lwCpuSuspected(room, cpu) && think()) { add(urgent, 'charm'); add(urgent, 'voteShield'); }
    if (cpu.role === 'richfox') {
        // 💰 成金キツネ：お金を増やすもの・守るもの・1位の人から奪うものだけ（双眼鏡など村人のための買い物はしない）
        add(extra, 'savingsPlan');
        add(extra, 'pickpocket');
        if (cpu.asset >= 1200000) add(extra, 'assetLock');
    } else if (wolf) {
        add(extra, 'pickpocket');
        if (claims.some(c => c.kind === 'seer')) add(extra, 'binoculars');
    } else {
        add(extra, 'binoculars');
        if (cpu.asset >= 1200000) add(extra, 'assetLock');   // お金持ちはスリ対策
        add(extra, 'savingsPlan');
    }
    return { urgent, extra };
}

/** CPU用：ショップで、役職と状況に合ったアイテムを買う（使うのは、それぞれ使えるフェーズになってから）
 *  脱落なしは資産の多さで勝敗が決まるので、手元に資金を残せる時だけ買う */
function lwCpuTryShopping(room, roomId, cpu) {
    if (room.phase !== 'shop' || !room.isActive(cpu) || room.isJailed(cpu)) return;
    if (cpu.role === 'creator') {   // 👑
        const w = CreatorCpuLw.shopWants(room, cpu), it = w.list.map(id => LW_ITEMS[id]).find(x => x && cpu.asset - x.price >= (x.id === 'charm' ? w.reserve : Math.max(w.reserve, w.keepFor || 0)));
        if (it) room.buyItem(cpu.id, it.id);
        return;
    }
    if (lwLv(cpu) === 'easy') {   // かんたん：買えるものからランダム
        const aff = Object.values(LW_ITEMS).filter(it => (!it.elimOnly || room.elimination === 'elim') && cpu.asset >= it.price && !room.holdsMax(cpu, it.id));
        if (aff.length) room.buyItem(cpu.id, aff[Math.floor(Math.random() * aff.length)].id);
        return;
    }
    const { urgent, extra } = lwCpuShopWants(room, cpu);
    const want = urgent.concat(extra);
    const reserve = (room.elimination === 'survive' || cpu.role === 'richfox') ? 400000 : 0;   // 💰 成金キツネは脱落ありでも資産が勝敗に関わる
    const pick = want.map(id => LW_ITEMS[id]).find(it => it && (!it.elimOnly || room.elimination === 'elim') && cpu.asset - it.price >= reserve);
    if (pick) room.buyItem(cpu.id, pick.id);
}

/** 能力使用フェーズ（ラウンド終了後・生存者全員が同時に）
 *  占い師・探偵・詐欺師など「情報・自己バフ系」の役職のみが対象。
 *  人狼・ギャンブラー・警備員は投票フェーズ後の「人狼行動フェーズ」で、
 *  弁護士は投票フェーズ中に、それぞれ別途行動する（人狼ONLINE方式）。 */
/* ── フェーズ切替の演出：全員の画面に「◯◯フェーズに移動します 3,2,1」を出してから次のフェーズへ ── */
const LW_TRANSITION_SEC = 3;
function lwCountdown(room, roomId, next, fn) {
    if (room._lwTransition) return;                                      // 演出中の二重起動を防ぐ
    if (room.phase === 'gameover' || room._lwFinalizing) return;
    room._lwTransition = true;
    const gen = room._gen;
    room._priv = {};   // 前のフェーズの本人宛て通知は、復帰時に再送しない
    room.phase = 'transition';                                           // 演出中は各フェーズの操作を受け付けない
    io.to('lw:' + roomId).emit('lw:phaseTransition', { next, seconds: LW_TRANSITION_SEC, round: room.round });
    setTimeout(() => {
        if (room._gen !== gen) return;                                   // 中断されてロビーに戻った
        room._lwTransition = false;
        if (room.phase !== 'transition') return;                         // 演出中にゲームが終わった等
        fn();
    }, LW_TRANSITION_SEC * 1000);
}

/* ── 🛒 ショップフェーズ（移動フェーズの後・能力使用フェーズの前） ──
 * 闇市場・アイテムで買い物ができるのはこのフェーズだけ（購入は1ラウンド1回まで）。
 * 30秒 or 参加中の人間全員が「買い物を終える」を押したら終了 → 閉店（シャッター）→ 能力使用フェーズへ。 */
const LW_SHOP_SEC = 30;
const LW_SHOP_CLOSE_MS = 1300; // 閉店（シャッターが下りる）演出の時間
function lwRoundAbilityPhase(room, roomId) {
    lwCountdown(room, roomId, 'shop', () => lwShopPhaseImpl(room, roomId));
}
/** 「買い物を終える」の対象：参加中で接続している人間 */
function lwShopVoters(room) { return room.players.filter(p => !p.cpu && room.isActive(p) && !room.isJailed(p) && p.connected !== false); }
function lwShopPhaseImpl(room, roomId) {
    if (room.phase === 'gameover' || room._lwFinalizing) return;
    room.phase = 'shop';
    room._shopDone = new Set();
    const humans = lwShopVoters(room);
    const duration = humans.length ? LW_SHOP_SEC : 4;   // 人間がいなければCPUの買い物だけ済ませてすぐ進む
    lwPub(room, roomId, 'lw:shopPhaseStart', { round: room.round, duration, total: humans.length });
    // CPUの経済行動：一定確率でアイテムを買い、必要なら即座に使う
    room.players.filter(p => p.cpu && room.isActive(p)).forEach(cpu => {
        // 毎ラウンド35%の確率で買い物。身を守る必要がある時（ふつう・つよい）は必ず考える
        if (!(lwLv(cpu) !== 'easy' && lwCpuShopWants(room, cpu).urgent.length) && Math.random() > 0.35) return;
        Pause.later(room, () => lwCpuTryShopping(room, roomId, cpu), 300 + Math.random() * (duration > 4 ? 2500 : 1500));
    });
    lwStartTimer(room, '_shopTimer', duration, () => lwEndShopPhase(room, roomId));
}
/** 全員が「買い物を終えた」か確認して、そろっていれば閉店 */
function lwCheckShopDone(room, roomId) {
    if (room.phase !== 'shop' || !room._shopDone) return;
    const humans = lwShopVoters(room);
    const done = humans.filter(p => room._shopDone.has(p.id)).length;
    io.to('lw:' + roomId).emit('lw:shopProgress', { done, total: humans.length });
    if (done >= humans.length && !Pause.on(room)) lwEndShopPhase(room, roomId);   // ⏸ 一時停止中は閉めない（再開した時に、もう一度確かめる）
}
/** ショップを閉店して能力使用フェーズへ（このフェーズで動く役職が編成にいなければ会議フェーズへ） */
function lwEndShopPhase(room, roomId) {
    if (room.phase !== 'shop') return;
    if (room._shopTimer) { clearTimeout(room._shopTimer); room._shopTimer = null; }
    room._tm = null;
    room._shopDone = null;
    room.phase = 'shopClosed';
    io.to('lw:' + roomId).emit('lw:shopClosed', {});
    const gen = room._gen;
    setTimeout(() => {
        if (room._gen !== gen || room.phase !== 'shopClosed') return;
        if (lwHasAbilityRole(room)) {
            lwCountdown(room, roomId, 'ability', () => lwRoundAbilityPhaseImpl(room, roomId));
        } else {
            // このフェーズで動く役職が、最初から編成にいない：能力使用フェーズは飛ばす（ラウンドごとの後片付けとCTの減算だけ行う）
            room.phase = 'ability';
            room.resetRoundProtections();
            room.players.forEach(p => { if (p.abilityCooldown > 0) p.abilityCooldown--; });
            lwAfterRoundAbility(room, roomId);
        }
    }, LW_SHOP_CLOSE_MS);
}
/** 能力使用フェーズで使う能力。脱落なし：占い・調査・偽装 / 脱落あり：占い・持ち物調査・偽装・賭け（襲撃・護衛は人狼行動フェーズ） */
function lwInfoAbilities(room) {
    return room.elimination === 'elim'
        ? ['divine', 'inspectItems', 'disguise', 'gamble', 'revive', 'stakeout', 'parasite', 'sight']
        : ['divine', 'inspectAsset', 'disguise', 'treat', 'stakeout', 'parasite', 'sight'];
}
/** 能力使用フェーズで動く役職が編成にいるか（脱落・収監・クールタイム中の人も数える）。
 *  「いま使える人がいないから飛ばす」と、休んでいる人の正体のヒントになるため、全員が知っている編成だけで決める */
function lwHasAbilityRole(room) {
    const list = lwInfoAbilities(room);
    return room.players.some(p => list.includes((room.roles[p.role] || {}).ability));
}
/** 能力使用フェーズで行動できる人 */
function lwAbilityActors(room) {
    const INFO_ABILITIES = lwInfoAbilities(room);
    return room.players.filter(
        p => room.isActive(p) && !room.isJailed(p) && INFO_ABILITIES.includes((room.roles[p.role] || {}).ability) && p.abilityCooldown === 0
            // 🏥 医者（脱落あり）：使用済み、または脱落した人がいなければ出番なし
            && !((room.roles[p.role] || {}).ability === 'revive' && (p.doctorUsed || !lwReviveTargets(room, p).length))
    );
}
/** 🏥 蘇生できる人（脱落していて、ゲームを抜けていない・自分以外） */
function lwReviveTargets(room, actor) { return room.players.filter(q => !q.alive && !q.quit && q.id !== actor.id); }
function lwRoundAbilityPhaseImpl(room, roomId) {
    if (room.phase === 'gameover' || room._lwFinalizing) return; // 勝利確定後の二重起動防止
    room.phase = 'ability';
    room.resetRoundProtections(); // 前ラウンドの弁護/護衛効果をクリア

    const actors = lwAbilityActors(room);
    room._abilityActors = new Set(actors.map(p => p.id)); // このフェーズで行動できる人（フェーズ終了まで不変）
    room._abilityLocked = new Set();                      // 一度選択したら変更不可な役職が確定済みかどうか
    room._abilityQueue  = {};                              // actorId -> targetId（タイムアップ or ホスト操作でまとめて実行）

    const abilityDuration = room.lwTimeConfig ? room.lwTimeConfig.ability : 60;
    lwPub(room, roomId, 'lw:abilityPhaseStart', { round: room.round, duration: abilityDuration });

    // クールダウンを1ターン分減らす（全員一律。人狼・警備員・弁護士など、このフェーズの対象外の役職のCTもここで減る）
    room.players.forEach(p => { if (p.abilityCooldown > 0) p.abilityCooldown--; });

    actors.forEach(p => {
        const def           = room.roles[p.role];
        const selfTargetable = def.ability === 'disguise'; // 詐欺師の「偽装」は自分自身が対象
        // ターゲットも活動中のみ（自己対象アビリティは自分自身を候補に含める）
        const targets = (def.ability === 'revive' ? lwReviveTargets(room, p) : room.players
            .filter(q => room.isActive(q) && (selfTargetable ? q.id === p.id : q.id !== p.id)))
            .map(q => ({ id: q.id, name: q.name, color: q.color }));

        lwPriv(room, p.id, 'lw:abilityPhase', {
            ability  : { id: def.ability, name: def.abilityName, desc: def.abilityDesc },
            cooldown : 0,
            targets,
            selfTargetable,
            lockable : !!def.lockable, // true: 一度選択したら変更不可／false: 制限時間内なら変更可能
        });

        if (p.cpu) {
            Pause.later(room, () => {
                if (!room._abilityActors || !room._abilityActors.has(p.id)) return;
                if (def.ability === 'sight') {   // 👑 千里眼：毎ラウンド必ず使う
                    const t = CreatorCpuLw.sightPick(room, p, lwMind(p));
                    if (t) lwQueueAbility(room, roomId, p.id, t.id); else lwSkipAbility(room, roomId, p.id);
                } else if (selfTargetable) {
                    lwQueueAbility(room, roomId, p.id, p.id);
                } else if (def.ability === 'revive') {
                    // 🏥 CPUの医者（脱落あり）：いちばん最近脱落した人を、7割くらいでよみがえらせる
                    // 人狼だと分かっている人（占い・神父・張り込み）はよみがえらせない。襲撃で脱落した人を優先
                    const know = lwMind(p).know || {};
                    const dead = lwReviveTargets(room, p).filter(q => know[q.id] !== true)
                        .sort((a, b) => (b._attacked ? 1 : 0) - (a._attacked ? 1 : 0) || (b.eliminatedSeq || 0) - (a.eliminatedSeq || 0));
                    if (dead.length && Math.random() < 0.7) lwQueueAbility(room, roomId, p.id, dead[0].id);
                    else lwSkipAbility(room, roomId, p.id);
                } else if (def.ability === 'treat') {
                    // 🏥 CPUの医者（脱落なし）：いちばん多く失った人を治療（誰も失っていなければ使わない）
                    const loss = q => (q.lossPrev || 0) + (q.lossCur || 0);
                    const best = room.players.filter(q => targets.some(t => t.id === q.id) && loss(q) > 0).sort((a, b) => loss(b) - loss(a))[0];
                    if (best) lwQueueAbility(room, roomId, p.id, best.id); else lwSkipAbility(room, roomId, p.id);
                } else if (def.ability === 'parasite') {
                    // 🐀 CPUの寄生虫：仲間以外で、いちばんお金を稼いでいそうな人（＝お金持ち）に取りつく
                    const pool = room.players.filter(q => targets.some(t => t.id === q.id) && (room.roles[q.role] || {}).team !== 'wolf');
                    const t = lwCpuPickRichestPlayer(pool.length ? pool : room.players.filter(q => targets.some(x => x.id === q.id)));
                    if (t) lwQueueAbility(room, roomId, p.id, t.id); else lwSkipAbility(room, roomId, p.id);
                } else if (targets.length && (OniLw.on(room, p) || Math.random() < 0.75)) {
                    const t = lwCpuPickInfoTarget(p, targets, room);
                    if (t) lwQueueAbility(room, roomId, p.id, t.id);
                    else lwSkipAbility(room, roomId, p.id);
                } else {
                    lwSkipAbility(room, roomId, p.id);
                }
            }, 1000 + Math.random() * 1800);
        }
    });

    lwStartTimer(room, '_abilityTimer', abilityDuration, () => lwForceAbilityPhase(room, roomId));
}

/** 能力フェーズを強制終了（時間切れ or ホストのスキップ・唯一の確定タイミング） */
function lwForceAbilityPhase(room, roomId) {
    if (room.phase !== 'ability') return;
    if (room._abilityTimer) { clearTimeout(room._abilityTimer); room._abilityTimer = null; }
    room._abilityActors = null;
    room._abilityLocked = null;
    lwResolveAllAbilities(room, roomId);
}

/** 能力の対象を選択/変更する。
 *  - lockable な役職（占い師・探偵・詐欺師・ギャンブラー）：一度選択したら以降は変更不可（選んだ瞬間に結果が出る）
 *  - それ以外（人狼・弁護士・警備員）：制限時間内なら何度でも選び直せる
 *  実際の効果適用はタイムアップ or ホストの操作でまとめて行う（lwResolveAllAbilities）。 */
function lwQueueAbility(room, roomId, actorId, targetId) {
    if (!room._abilityActors || !room._abilityActors.has(actorId)) return;
    if (room._abilityLocked && room._abilityLocked.has(actorId)) return; // 既に確定済み
    const actor = room.players.find(p => p.id === actorId);
    const def   = actor && room.roles[actor.role];
    const locked = !!(def && def.lockable);
    // 選んだ瞬間に結果（演出）が出る能力は、残り5秒を切ったら受け付けない（CPUは対象外）
    if (locked && actor && !actor.cpu && fxLate(room)) {
        lwPriv(room, actorId, 'lw:abilitySelected', { targetId: null, locked: false, closed: true });
        return;
    }
    if (!room._abilityQueue) room._abilityQueue = {};
    room._abilityQueue[actorId] = targetId;

    if (locked) room._abilityLocked.add(actorId);

    lwPriv(room, actorId, 'lw:abilitySelected', { targetId, locked });

    // 一度選んだら変更できない役職（占い師・探偵・詐欺師・ギャンブラー）は、選んだ瞬間に結果を出す
    // （フェーズの終わりにまとめて出すと、次のフェーズへの切り替え演出と重なるため）
    if (locked) {
        delete room._abilityQueue[actorId];
        lwApplyAbility(room, roomId, actorId, targetId);
    }
}

/** 能力を使わない（対象選択を解除する）。lockable な役職は以降選択不可になる。 */
function lwSkipAbility(room, roomId, actorId) {
    if (!room._abilityActors || !room._abilityActors.has(actorId)) return;
    if (room._abilityLocked && room._abilityLocked.has(actorId)) return; // 既に確定済み
    if (room._abilityQueue) delete room._abilityQueue[actorId];

    const actor = room.players.find(p => p.id === actorId);
    const def   = actor && room.roles[actor.role];
    const locked = !!(def && def.lockable);
    if (locked) room._abilityLocked.add(actorId);

    lwPriv(room, actorId, 'lw:abilitySelected', { targetId: null, locked });
}

/** 能力を1件だけ実行して、結果を本人に届ける（占い師・探偵・詐欺師は選んだ瞬間に、他はフェーズ終了時に呼ばれる） */
function lwApplyAbility(room, roomId, actorId, targetId) {
    const actor = room.players.find(p => p.id === actorId);
    if (!actor) return;
    const tgt = room.players.find(p => p.id === targetId);
    const disguisedBefore = !!(tgt && tgt.disguiseActive);
    room._passportUsedBy = null;
    const result = room.useAbility(actorId, targetId);
    lwNotifyPassport(room);
    if (tgt && !tgt.cpu && disguisedBefore && !tgt.disguiseActive && result && typeof result.isWolf === 'boolean') io.to(tgt.id).emit('lw:disguiseUsed', {});
    if (result && !result.error) {
        io.to(actorId).emit('lw:abilityResult', lwWithAsset(room, actorId, result)); // 結果は本人のみ
        // 占い・探偵の結果はメモとして残す（再接続した時に戻す）
        if (!actor.cpu && (typeof result.isWolf === 'boolean' || typeof result.revealAsset === 'number' || Array.isArray(result.revealItems))) {
            const m = memoOf(room, actorId); (m.abilities = m.abilities || []).push(Object.assign({ round: room.round }, result));
        }

        if (result.sight) lwCreatorSight(room, actor, targetId, result);   // 👑 千里眼：本人のメモに残す

        // CPU占い師・探偵：結果を覚えて、会議で発表し、投票の判断材料にする
        if (actor.cpu && typeof result.isWolf === 'boolean') {
            const m = lwMind(actor); m.know[targetId] = result.isWolf; m.seer.push({ target: targetId, isWolf: result.isWolf });
        }
        if (actor.cpu && typeof result.revealAsset === 'number') lwMind(actor).det.push({ target: targetId, asset: result.revealAsset });

        // 誰が能力を使ったかは全体ログに流さない（名前が出ると役職がばれるため。結果は本人にのみ届く）

        // 🏥 蘇生：全員の画面に演出（誰が医者かは伏せる）
        if (result.revived) {
            io.to('lw:' + roomId).emit('lw:revived', { targetId, name: result.targetName });
            io.to('lw:' + roomId).emit('lw:roomUpdate', { room: room.sanitize() });
        }
        // 🏥 治療：治療された本人にだけ知らせる（誰が治療したかは伏せる）
        if (result.treated && result.refund > 0) {
            const t = room.players.find(p => p.id === targetId);
            if (t && !t.cpu) io.to(targetId).emit('lw:treated', { amount: result.refund, asset: t.asset });
        }

        // 🎰 賭けでお金を奪われた本人にだけ知らせる（誰がギャンブラーかは伏せる）
        if (result.win && result.amount && tgt && !tgt.cpu) io.to(tgt.id).emit('lw:gambled', { amount: result.amount, asset: tgt.asset });
        // 暗殺（資産を奪われた）場合は対象本人にだけ気づきを通知
        if (result.amount && room.roles[actor.role].ability !== 'gamble') {
            const target = room.players.find(p => p.id === targetId);
            if (target) io.to(targetId).emit('lw:assetStolen', { amount: result.amount, asset: target.asset });
        }
    }
}

/** 全員の能力提出が出揃った後、優先順位（護衛・偽装 → 攻撃系 → 情報系）にまとめて解決する。
 *  これにより「警備員の護衛」「弁護士の弁護」が、同ラウンドの人狼の暗殺より必ず先に適用される。 */
function lwResolveAllAbilities(room, roomId) {
    const queue = room._abilityQueue || {};
    room._abilityQueue = null;

    const entries = Object.entries(queue)
        .map(([actorId, targetId]) => ({ actorId, targetId, actor: room.players.find(p => p.id === actorId) }))
        .filter(e => e.actor)
        .sort((a, b) => (room.roles[a.actor.role].resolveOrder || 9) - (room.roles[b.actor.role].resolveOrder || 9));

    entries.forEach(({ actorId, targetId }) => lwApplyAbility(room, roomId, actorId, targetId));

    if (lwCheckWinner(room, roomId)) return;
    lwAfterRoundAbility(room, roomId);
}

function lwAfterRoundAbility(room, roomId) {
    if (room.phase !== 'ability') return; // 二重実行防止
    lwCouncilStart(room, roomId);
}

/** 会議フェーズ */
function lwCouncilStart(room, roomId) {
    lwCountdown(room, roomId, 'council', () => lwCouncilStartImpl(room, roomId));
}
function lwCouncilStartImpl(room, roomId) {
    room.phase = 'council';
    const councilDuration = room.lwTimeConfig ? room.lwTimeConfig.council : 90;
    lwPub(room, roomId, 'lw:councilStart', { round: room.round, duration: councilDuration });
    lwCpuUseItems(room, roomId, 'council');
    lwCpuCouncilTalk(room, roomId);   // 🤖 CPUが占い・神父・探偵の結果を発表する
    CpuTalkLW.onCouncil(lwTalk(room, roomId), councilDuration);
    lwStartTimer(room, '_councilTimer', councilDuration, () => lwVoteStart(room, roomId));
}

/** 投票フェーズ */
function lwVoteStart(room, roomId) {
    if (room._councilTimer) { clearTimeout(room._councilTimer); room._councilTimer = null; }
    lwCountdown(room, roomId, 'vote', () => lwVoteStartImpl(room, roomId));
}
function lwVoteStartImpl(room, roomId) {
    room.phase = 'voting';
    room.votes = {};
    lwCpuUseItems(room, roomId, 'voting');

    // survive モードは破産プレイヤーを投票から除外
    const active       = room.players.filter(p => room.isActive(p));
    const voteDuration = room.lwTimeConfig ? room.lwTimeConfig.vote : 60;
    lwCreatorSend(room);   // 👑 今回使える票
    lwPub(room, roomId, 'lw:voteStart', {
        players  : active.map(p => ({ id: p.id, name: p.name, color: p.color })),
        duration : voteDuration,
        round    : room.round,
    });

    // 🤖 CPUの投票：推理の点数で投票先を決め、時間差で1人ずつ投票する（締め切りが早まった時は締め切り直前にまとめて投票）
    room._cpuVotePending = new Set();
    active.filter(p => p.cpu).forEach(cpu => {
        room._cpuVotePending.add(cpu.id);
        const d = (cpu.role === 'creator' ? 0.6 : 0.1 + Math.random() * 0.45) * voteDuration * 1000;   // 👑 みんなの票を見てから決める
        Pause.later(room, () => { if (room._cpuVotePending && room._cpuVotePending.delete(cpu.id)) lwCpuCastVote(room, roomId, cpu); }, d);
    });

    CpuTalkLW.onVote(lwTalk(room, roomId));

    // CPUの投票を反映した初期の投票状況を通知（人間側のカウント表示をズレなく開始させる）
    lwPub(room, roomId, 'lw:voteProgress', { voted: Object.keys(room.votes).length, total: active.length });

    // 弁護士：投票フェーズ中、誰か1人をこの回の処刑からこっそり守れる（人狼ONLINE方式。結果は本人にのみ）
    const lawyers = active.filter(p => (room.roles[p.role] || {}).ability === 'guardExecution' && p.abilityCooldown === 0 && !room.isJailed(p));
    room._voteGuardActors = new Set(lawyers.map(p => p.id));
    room._voteGuardQueue  = {};
    lawyers.forEach(p => {
        const def          = room.roles[p.role];
        const targetPlayers = active.filter(q => q.id !== p.id);
        const targets       = targetPlayers.map(q => ({ id: q.id, name: q.name, color: q.color }));
        lwPriv(room, p.id, 'lw:voteGuardPhase', {
            ability: { id: def.ability, name: def.abilityName, desc: def.abilityDesc },
            targets,
        });
        if (p.cpu) {
            Pause.later(room, () => {
                if (!room._voteGuardActors || !room._voteGuardActors.has(p.id)) return;
                if (targetPlayers.length && Math.random() < 0.7) {
                    const villagePool = targetPlayers.filter(q => (room.roles[q.role] || {}).team !== 'wolf');
                    const t = lwCpuProtectPick(room, p, targetPlayers) || lwCpuPickRichestPlayer(villagePool.length ? villagePool : targetPlayers);
                    if (t) room._voteGuardQueue[p.id] = t.id;
                }
            }, 800 + Math.random() * 1500);
        }
    });

    lwStartTimer(room, '_voteTimer', voteDuration, () => lwFinishVote(room, roomId));
}

/** 弁護士の護衛先を選択/変更する（投票フェーズ中、制限時間内なら何度でも選び直せる） */
function lwQueueVoteGuard(room, roomId, actorId, targetId) {
    if (!room._voteGuardActors || !room._voteGuardActors.has(actorId)) return;
    if (!room._voteGuardQueue) room._voteGuardQueue = {};
    room._voteGuardQueue[actorId] = targetId;
    lwPriv(room, actorId, 'lw:voteGuardSelected', { targetId });
}

/** 弁護士が護衛を使わない（対象選択を解除する） */
function lwSkipVoteGuard(room, roomId, actorId) {
    if (!room._voteGuardActors || !room._voteGuardActors.has(actorId)) return;
    if (room._voteGuardQueue) delete room._voteGuardQueue[actorId];
    lwPriv(room, actorId, 'lw:voteGuardSelected', { targetId: null });
}

/** 投票を記録する。全員が投票し終えても自動では次フェーズへ進まない
 *（タイムアップ or ホストが「投票を締め切る」を押した時のみ lwFinishVote で確定する） */
function lwSubmitVote(room, roomId, voterId, targetId, n, save) {
    if (room.phase !== 'voting') return;
    const voter = room.players.find(p => p.id === voterId);
    if (!voter || !room.isActive(voter)) return; // 非活動プレイヤーの投票を無効化
    if (targetId) {
        const target = room.players.find(p => p.id === targetId);
        if (!target || !room.isActive(target)) return;   // 脱落した人・抜けた人には投票できない
    }
    if (voter.role === 'creator') { if (save === true) targetId = CreatorLw.SAVE; room.creatorUse(targetId && save !== true ? n : 1); }   // 👑 ためる・使う票の数
    room.votes[voterId] = targetId;
    if (voter.role === 'creator') lwCreatorSend(room);
    const activeCount = room.players.filter(p => room.isActive(p)).length;
    lwPub(room, roomId, 'lw:voteProgress', { voted: Object.keys(room.votes).length, total: activeCount });
}

function lwFinishVote(room, roomId) {
    // 二重発火防止（「全員投票完了」「タイマー満了」「ホスト強制終了」が
    // ほぼ同時に発生すると、これまでは投票結果が2回処理されてしまっていた）
    if (room.phase !== 'voting') return;
    // まだ投票していないCPUは、締め切りの前に投票する
    if (room._cpuVotePending && room._cpuVotePending.size) {
        [...room._cpuVotePending].sort((a, b) => lwIsCreator(room, a) - lwIsCreator(room, b)).forEach(id => { const c = room.players.find(p => p.id === id); if (c) lwCpuCastVote(room, roomId, c); });
    }
    room._cpuVotePending = null;
    room.phase = 'voteResolved';

    if (room._voteTimer) { clearTimeout(room._voteTimer); room._voteTimer = null; }

    // 弁護士の護衛選択を、投票集計より先に確定させる（静かな効果。結果は本人にのみ通知）
    const guardQueue = room._voteGuardQueue || {};
    room._voteGuardActors = null;
    room._voteGuardQueue  = null;
    Object.entries(guardQueue).forEach(([actorId, targetId]) => {
        const result = room.useAbility(actorId, targetId);
        if (result && !result.error) io.to(actorId).emit('lw:abilityResult', result);
    });

    OniLw.voted(room, room.votes);
    const result = room.resolveVotes();
    room.votes = {}; // 集計済みの投票をクリア（次ラウンドまでの間の二重集計を防止）
    let payload, saveCharm = null;
    const vanish = result && result.vanish;   // 👑 加護で消えた票
    if (vanish) lwCreatorNotify(room, { kind: 'bless', n: vanish.n, voters: room.voteMode === 'count' ? [] : vanish.voters });

    if (result) {
        const target = room.players.find(p => p.id === result.targetId);
        // 対象がまだ活動中の場合のみ実行（タイムラグで非活動になった場合はスキップ）
        if (target && room.isActive(target)) {
            if (target.protectedFromExecution) {
                // 弁護士に守られていて処刑を免れた
                payload = {
                    executed       : false,
                    blockedByLawyer: true,
                    targetName     : target.name,
                    breakdown      : result.breakdown,
                    room           : room.sanitize(),
                };
            } else if (room.consumeItem(target, 'charm')) {
                // お守りを持っていて処刑を免れた（お守りはここで1個消える）
                if (!target.cpu) saveCharm = target;   // 結果のあとに、本人へ知らせる
                payload = {
                    executed      : false,
                    blockedByCharm: true,
                    targetName    : target.name,
                    breakdown     : result.breakdown,
                    room          : room.sanitize(),
                };
            } else {
                room._lastPenalty = null;
                room.executePlayer(result.targetId); OniLw.punished(room, result.targetId);
                const penalty = room.elimination === 'survive' ? room._lastPenalty : null;

                // 脱落なし：罰則で資産・持ち物が変わったら、すぐ本人の画面へ反映させる
                if (!target.cpu) io.to(target.id).emit('lw:myAssetUpdate', { asset: target.asset, penaltyLost: penalty && penalty.lost });
                if (!target.cpu && penalty && penalty.kind === 'seize') io.to(target.id).emit('lw:inventoryUpdate', { inventory: [] });

                // 神父：処刑された直後、生存している神父にだけ「人狼かどうか」をこっそり教える（役職名は教えない）
                const tDef = room.roles[target.role] || room.roles.villager;
                room.players
                    .filter(p => room.isActive(p) && p.role === 'priest' && p.cpu)
                    .forEach(pr => { const m = lwMind(pr); m.know[target.id] = tDef.team === 'wolf'; m.priest.push({ target: target.id, isWolf: tDef.team === 'wolf' }); });
                room.players
                    .filter(p => room.isActive(p) && p.role === 'priest' && !p.cpu)
                    .forEach(pr => {
                        const pv = { targetId: target.id, targetName: target.name, isWolf: tDef.team === 'wolf', round: room.round };
                        const m = memoOf(room, pr.id); (m.priest = m.priest || []).push(pv);
                        io.to(pr.id).emit('lw:priestReveal', pv);
                    });

                payload = {
                    executed   : true,
                    targetId   : result.targetId,
                    targetName : target.name,
                    tally      : result.tally,
                    breakdown  : result.breakdown,
                    elimination: room.elimination,
                    // 脱落なし：罰則の内容（前科の回数・種類・没収した持ち物）。失った額は資産がばれるので本人にだけ送る
                    penalty    : penalty ? Object.assign({}, penalty, { lost: undefined }) : null,
                    room       : room.sanitize(),
                };
            }
        } else {
            payload = { executed: false, breakdown: result.breakdown, skipWin: !!result.skipWin, room: room.sanitize() };
        }
    } else {
        payload = { executed: false, room: room.sanitize() };
    }

    if (payload && result) {
        payload.skipped = result.skipped || [];
        payload.skipCount = payload.skipped.length;
        // 票数のみ：誰が誰に入れたか・誰がスキップしたかは送らない
        if (room.voteMode === 'count') {
            payload.anon = true;
            payload.skipped = [];
            if (payload.breakdown) payload.breakdown = payload.breakdown.map(b => ({ targetName: b.targetName, voters: [], count: b.count }));
        }
    }
    if (payload && vanish) { payload.shows = [{ k: 'vanish', n: vanish.n }]; payload.notes = [`${vanish.n}票が、どこかへ消えました…`]; }   // 👑 だれへの票かは入れない
    if (payload) payload.elimination = room.elimination;   // 守られた時・見送りの時も「処刑」か「罰則」かを正しく出すため
    io.to('lw:' + roomId).emit('lw:voteResult', payload);
    // 🍀 お守りが処刑・罰則の身代わりになった：持ち主に知らせて、持ち物を減らす
    if (saveCharm) io.to(saveCharm.id).emit('lw:charmSaved', { mode: 'vote', inventory: saveCharm.inventory.slice() });
    // 弁護士：自分の弁護で処刑を阻止できた時だけ本人に知らせる
    if (payload && payload.blockedByLawyer && result) {
        room.players.filter(p => p.lawyerGuardingId === result.targetId && !p.cpu)
            .forEach(p => io.to(p.id).emit('lw:lawyerSuccess', { targetName: payload.targetName }));
        // 守られた本人にも知らせる（弁護士が誰かは送らない）
        const saved = room.players.find(p => p.id === result.targetId);
        if (saved && !saved.cpu) io.to(saved.id).emit('lw:lawyerSaved', {});
    }

    // 投票結果ウィンドウを全員が確認（or 10秒）→ 勝敗判定 → 人狼行動フェーズへ
    lwResultGate(room, roomId, () => lwWolfActionPhase(room, roomId),
        payload && payload.executed && room.elimination === 'elim' ? [payload.targetId] : [], payload && payload.shows);
}

/** 結果ウィンドウ（投票結果・襲撃結果）の確認待ち。
 *  活動中の人間が全員「確認しました」を押すか、10秒経ったら勝敗判定 → next() へ進む */
const LW_RESULT_ACK_SEC = 13; // 画面の演出(約3秒) + ウィンドウ表示10秒
const LW_CREATOR_FX_SEC = 5;   // 👑 全員の画面に流す演出（輪廻転生・加護）1つ分（4.4秒）＋つなぎ
function lwResultGate(room, roomId, next, justDied, shows) {   // shows：制作者の演出
    if (room.phase === 'gameover' || room._lwFinalizing) return;
    room.phase = 'resultAck';
    room._ackSet = new Set();
    // 確認するのは参加中の人＋今回脱落したばかりの人（自分の脱落の演出を見てから結果ウィンドウで確認できるように）
    const jd = new Set((justDied || []).filter(Boolean));
    const voters = room.players.filter(p => !p.cpu && (room.isActive(p) || (jd.has(p.id) && p.connected !== false && !p.quit))).map(p => p.id);
    room._ackVoters = new Set(voters);
    const finish = () => {
        if (room.phase !== 'resultAck') return;
        if (room._ackTimer) { clearTimeout(room._ackTimer); room._ackTimer = null; }
        room._ackSet = null; room._ackVoters = null; room._ackFinish = null;
        room.phase = 'resultDone';
        if (lwCheckWinner(room, roomId)) return;
        next();
    };
    room._ackFinish = finish;
    const sec = voters.length ? LW_RESULT_ACK_SEC + (shows || []).length * LW_CREATOR_FX_SEC : 3;
    io.to('lw:' + roomId).emit('lw:resultAckStart', { seconds: sec, total: voters.length });
    room._ackTimer = setTimeout(finish, sec * 1000);
    room._ackEnd = Date.now() + sec * 1000;   // 再接続した人に、結果ウィンドウの残り時間を教えるため
}

/** 人狼行動フェーズの終了後、規定ラウンドに達していればゲーム終了、そうでなければ次ラウンドへ */
function lwAfterVotePhase(room, roomId) {
    const gen = room._gen;   // この間に中断されてロビーに戻ったら、続きは始めない
    if (room.round >= room.maxRounds) {
        setTimeout(() => { if (room._gen === gen) lwEndGame(room, roomId); }, 1500);
    } else {
        setTimeout(() => {
            if (room._gen !== gen) return;
            lwCountdown(room, roomId, 'move', () => {
                room.advanceRound(); // ここで初めてラウンド番号を進める
                // 新しいラウンドの状態（出所した・減給が始まった／終わった など）を、移動フェーズの画面に変わる時に届ける
                io.to('lw:' + roomId).emit('lw:roundBegin', { players: room.sanitize().players });
                lwStartRoundTurn(room, roomId);
            });
        }, 1500);
    }
}

/** 人狼行動フェーズ（投票フェーズの直後・毎ラウンド）
 *  人狼・ギャンブラーが資産を狙い、警備員がそれを守る（人狼ONLINEの「夜」に相当）。 */
function lwWolfActionPhase(room, roomId) {
    lwCountdown(room, roomId, 'wolf', () => lwWolfActionPhaseImpl(room, roomId));
}
function lwWolfActionPhaseImpl(room, roomId) {
    if (room.phase === 'gameover' || room._lwFinalizing) return; // 勝利確定後の二重起動防止
    room.phase = 'wolfAction';

    const elim = room.elimination === 'elim';
    const isWolfTeam = p => (room.roles[p.role] || {}).team === 'wolf';
    let actors;
    if (elim) {
        // 脱落あり：人狼陣営は全員が襲撃投票に参加（襲撃CT中は不可）、警備員は護衛
        const canAttack = room.canAttack();
        actors = room.players.filter(p => p.alive &&
            ((canAttack && isWolfTeam(p) && p.role !== 'parasite') || ((room.roles[p.role] || {}).ability === 'guardAttack' && p.abilityCooldown === 0)));   // 🐀 寄生虫は襲撃に加わらない
    } else {
        const WOLF_ABILITIES = ['steal', 'gamble', 'guardAssassination'];
        actors = room.players.filter(
            p => room.isActive(p) && !room.isJailed(p) && WOLF_ABILITIES.includes((room.roles[p.role] || {}).ability) && p.abilityCooldown === 0
        );
    }
    room._wolfActors = new Set(actors.map(p => p.id));
    room._wolfLocked = new Set();
    room._wolfQueue  = {};

    const wolfDuration = room.lwTimeConfig ? room.lwTimeConfig.wolf : 60;   // 0 = 無制限（進行役が右上のボタンで進める）
    lwPub(room, roomId, 'lw:wolfPhaseStart', { round: room.round, duration: wolfDuration });

    // 行動できる人が1人もいなくても（収監中・クールタイム中など）、いつもと同じ時間だけ続ける。
    // すぐ終わらせると「収監された人が人狼か警備員」と全員にばれてしまい、人狼陣営の内緒チャットの時間もなくなるため

    actors.forEach(p => {
        const def = room.roles[p.role];
        const isAttacker = elim && isWolfTeam(p);
        let targetPlayers = room.players.filter(q => room.isActive(q) && q.id !== p.id);
        if (isAttacker && p.cpu) targetPlayers = targetPlayers.filter(q => !isWolfTeam(q));   // CPUは、自分からは仲間を狙わない（人間は、わざと仲間も襲える）
        if (elim && def.ability === 'guardAttack') targetPlayers = targetPlayers.filter(q => !room.lastGuardBlocks(p, q.id)); // 連続護衛不可（前のラウンドに守った人だけ）
        const targets = targetPlayers.map(q => ({ id: q.id, name: q.name, color: q.color }));
        const abilityInfo = isAttacker
            ? { id: 'attack', name: '襲撃', desc: '人狼陣営全員の投票で1人を襲撃して脱落させる（最多票・同数はランダム）' }
            : { id: def.ability, name: def.abilityName, desc: def.abilityDesc };

        lwPriv(room, p.id, 'lw:wolfPhase', { ability: abilityInfo, targets });

        if (p.cpu) {
            Pause.later(room, () => {
                if (!room._wolfActors || !room._wolfActors.has(p.id)) return;
                if (isAttacker) {
                    // 襲撃は必ず投票。すでに票が入っている相手に乗る（人間の仲間と足並みをそろえる）
                    const queued = Object.values(room._wolfQueue || {}).some(Boolean);
                    const smart = !queued && lwCpuHardWolfTarget(room, p, targetPlayers, true);
                    // 仲間の票がもう入っていれば、いちばん票の多い人にそろえる（票が割れて、狙いが外れないように）。かんたんのCPUは今までどおり、ときどき外す
                    const top = queued && lwLv(p) !== 'easy' && lwCpuTopVoted(targetPlayers, room._wolfQueue);
                    const t = smart || top || lwCpuBandwagonPick(targetPlayers, room._wolfQueue) || lwCpuPickRichestPlayer(targetPlayers);
                    if (t) lwQueueWolfAbility(room, roomId, p.id, t.id);
                } else if (targetPlayers.length && lwCpuNightAct(room, p)) {
                    // 人狼/ギャンブラーは仲間を狙わない、警備員も仲間を守っても仕方ないので村人陣営を優先
                    const villagePool = targetPlayers.filter(q => (room.roles[q.role] || {}).team !== 'wolf');
                    const pool = villagePool.length ? villagePool : targetPlayers;
                    const isGuard = ['guardAssassination', 'guardAttack'].includes(lwAbil(room, p));
                    // 人狼：本物の占い師が分かっていれば優先して狙う（それ以外はお金持ち）
                    const seer = lwAbil(room, p) === 'steal' && (lwCpuHardWolfTarget(room, p, pool, elim) || lwCpuSeerTarget(room, p, pool));
                    const t = (isGuard && lwCpuProtectPick(room, p, targetPlayers)) || seer || lwCpuPickRichestPlayer(pool);
                    if (t) lwQueueWolfAbility(room, roomId, p.id, t.id);
                    else lwSkipWolfAbility(room, roomId, p.id);
                } else {
                    lwSkipWolfAbility(room, roomId, p.id);
                }
            }, (isAttacker || def.ability === 'steal') ? 0 : 1000 + Math.random() * 1800);   // 🐺 襲撃・暗殺は、フェーズが始まった時点でもう狙いを決めている
        }
    });

    CpuTalkLW.onWolf(lwTalk(room, roomId), elim && !room.canAttack());
    lwStartTimer(room, '_wolfTimer', wolfDuration, () => lwForceWolfPhase(room, roomId));
}

/** 人狼行動フェーズを強制終了（時間切れ or ホストのスキップ） */
function lwForceWolfPhase(room, roomId) {
    if (room.phase !== 'wolfAction') return;
    if (room._wolfTimer) { clearTimeout(room._wolfTimer); room._wolfTimer = null; }
    room._wolfActors = null;
    room._wolfLocked = null;
    lwResolveWolfPhase(room, roomId);
}

/** 人狼行動フェーズの対象を選択/変更する（制限時間内なら何度でも選び直せる） */
function lwQueueWolfAbility(room, roomId, actorId, targetId) {
    if (!room._wolfActors || !room._wolfActors.has(actorId)) return;
    if (room._wolfLocked && room._wolfLocked.has(actorId)) return;
    const actor  = room.players.find(p => p.id === actorId);
    const target = room.players.find(p => p.id === targetId);
    if (!actor || !room.isActive(actor) || !target || !room.isActive(target) || target.id === actor.id) return;
    if (room.elimination === 'elim') {
        const aDef = room.roles[actor.role] || {};
        if (aDef.ability === 'guardAttack' && room.lastGuardBlocks(actor, targetId)) return; // 前のラウンドに守った人は続けて守れない
    }
    // 脱落なし：ギャンブラーの賭けは護衛と関係ないので、選んだ瞬間に勝負して結果を出す
    //（フェーズの終わりにまとめて出すと、次のフェーズへの切り替え演出と重なるため）
    if (room.elimination !== 'elim' && (room.roles[actor.role] || {}).ability === 'gamble') {
        if (!actor.cpu && fxLate(room)) { lwPriv(room, actorId, 'lw:wolfAbilitySelected', { targetId: null, closed: true }); return; }
        if (room._wolfLocked) room._wolfLocked.add(actorId);
        if (room._wolfQueue) delete room._wolfQueue[actorId];
        lwPriv(room, actorId, 'lw:wolfAbilitySelected', { targetId, locked: true });
        lwApplyAbility(room, roomId, actorId, targetId);
        return;
    }
    if (!room._wolfQueue) room._wolfQueue = {};
    room._wolfQueue[actorId] = targetId;
    lwPriv(room, actorId, 'lw:wolfAbilitySelected', { targetId });
    // 🐺 脱落あり（多数決）：人間の人狼陣営が襲撃先を選んだら、CPUの仲間もその人に合わせ直す（票が割れないように）
    //    脱落なし（1人ずつ暗殺）は合わせ直さない（同じ人から2回奪うか、2人から奪うかは人間が決める）
    if (room.elimination === 'elim' && !actor.cpu && (room.roles[actor.role] || {}).ability !== 'guardAttack') {
        const isWT = q => (room.roles[q.role] || {}).team === 'wolf';
        room.players.filter(c => c.cpu && isWT(c) && c.role !== 'parasite' && room._wolfActors.has(c.id) && !(room._wolfLocked && room._wolfLocked.has(c.id)) && room._wolfQueue[c.id] !== targetId)
            .forEach(c => c.id === targetId ? lwSkipWolfAbility(room, roomId, c.id) : lwQueueWolfAbility(room, roomId, c.id, targetId));   // 狙われた本人は、票を入れない（票が割れないように）
    }
    // 脱落なし：暗殺の狙いも人狼陣営の仲間にだけ共有（CPUの人狼の狙いも見えるように）
    if (room.elimination !== 'elim' && (room.roles[actor.role] || {}).ability === 'steal') {
        room.players
            .filter(w => (room.roles[w.role] || {}).team === 'wolf' && !w.cpu && w.id !== actorId)
            .forEach(w => io.to(w.id).emit('lw:phaseChatMsg', {
                name: '📣 暗殺の狙い', color: actor.color, isWolfChat: true,
                message: `${actor.name} が ${target.name} を狙っています`,
            }));
    }
    // 脱落あり：襲撃投票は人狼陣営の仲間にだけ共有（人狼チャット欄に表示）
    if (room.elimination === 'elim' && (room.roles[actor.role] || {}).ability !== 'guardAttack') {
        room.players
            .filter(w => (room.roles[w.role] || {}).team === 'wolf' && !w.cpu)
            .forEach(w => io.to(w.id).emit('lw:phaseChatMsg', {
                name: '📣 襲撃投票', color: actor.color, isWolfChat: true,
                message: `${actor.name} が ${target.name} を襲撃対象に選びました`,
            }));
    }
    lwSendWolfTally(room);
}

/** 人狼行動フェーズで能力を使わない（対象選択を解除する） */
function lwSkipWolfAbility(room, roomId, actorId) {
    if (!room._wolfActors || !room._wolfActors.has(actorId)) return;
    if (room._wolfLocked && room._wolfLocked.has(actorId)) return;
    if (room._wolfQueue) delete room._wolfQueue[actorId];
    lwPriv(room, actorId, 'lw:wolfAbilitySelected', { targetId: null });
    lwCpuLeaveAlly(room, roomId);
    lwSendWolfTally(room);
}
/** 🐺 脱落あり：仲間を狙っていた人間が全員やめたら、合わせていたCPUも仲間を狙うのをやめて、選び直す */
function lwCpuLeaveAlly(room, roomId) {
    if (room.elimination !== 'elim' || !room._wolfQueue || !room._wolfActors) return;
    const Q = room._wolfQueue, find = id => room.players.find(p => p.id === id), isAlly = id => { const t = find(id); return !!t && lwTeam(room, t) === 'wolf'; };
    const hunters = room.players.filter(p => room._wolfActors.has(p.id) && room.isActive(p) && lwIsHunter(room, p));
    if (hunters.some(p => !p.cpu && isAlly(Q[p.id])) || !hunters.some(p => p.cpu && isAlly(Q[p.id]))) return;
    const pool = room.players.filter(p => room.isActive(p) && lwTeam(room, p) !== 'wolf'), cpus = hunters.filter(p => p.cpu);
    const t = lwCpuTopVoted(pool, Q) || lwCpuHardWolfTarget(room, cpus[0], pool, true) || lwCpuPickRichestPlayer(pool);
    if (t) cpus.forEach(c => { if (Q[c.id] !== t.id) lwQueueWolfAbility(room, roomId, c.id, t.id); });
}

/** 脱落あり：人狼陣営の襲撃先の集計を、人狼陣営（人間）にだけ送る（襲撃先の印に使う） */
function lwSendWolfTally(room) {
    const tally = {}, by = {};   // by：誰が狙っているか（名前。CPUの人狼の狙いも仲間に見えるように）
    Object.entries(room._wolfQueue || {}).forEach(([aid, tid]) => {
        const a = room.players.find(p => p.id === aid);
        if (!a || (room.roles[a.role] || {}).ability === 'guardAttack') return; // 警備員の護衛は含めない
        tally[tid] = (tally[tid] || 0) + 1;
        (by[tid] = by[tid] || []).push(a.name);
    });
    room.players.filter(w => (room.roles[w.role] || {}).team === 'wolf' && !w.cpu)
        .forEach(w => io.to(w.id).emit('lw:wolfTally', { tally, by }));
}

/** 全員の行動が出揃った後、優先順位（警備員の護衛 → 人狼/ギャンブラーの攻撃）でまとめて解決する */
function lwResolveWolfPhase(room, roomId) {
    const queue = room._wolfQueue || {};
    room._wolfQueue = null;

    if (room.elimination === 'elim') { lwResolveNightAttack(room, roomId, queue); return; }

    // 一度終了処理をしたら、もう「人狼行動中」ではない（ホストのスキップ連打などで二重に処理されないように）
    room.phase = 'wolfResolved';
    let fxShown = false; // 本人の画面に演出が出る結果があったか
    let back = false;    // 👑 奪われたお金が、もどっていったか
    const victims = [];  // 暗殺で資産を奪われた人（夜明けに全員へ知らせる。金額は本人にだけ）
    const allyMsgs = []; // 🐺 仲間の人狼への暗殺の知らせ（自分の結果の演出を先に見せるため、最後にまとめて送る）

    const entries = Object.entries(queue)
        .map(([actorId, targetId]) => ({ actorId, targetId, actor: room.players.find(p => p.id === actorId) }))
        .filter(e => e.actor)
        .sort((a, b) => (room.roles[a.actor.role].resolveOrder || 9) - (room.roles[b.actor.role].resolveOrder || 9));

    entries.forEach(({ actorId, targetId, actor }) => {
        const result = room.useAbility(actorId, targetId);
        if (result && !result.error) {
            if (result.back !== undefined) back = true;
            io.to(actorId).emit('lw:abilityResult', lwWithAsset(room, actorId, result)); // 結果は本人のみ
        // 占い・探偵の結果はメモとして残す（再接続した時に戻す）
        if (!actor.cpu && (typeof result.isWolf === 'boolean' || typeof result.revealAsset === 'number' || Array.isArray(result.revealItems))) {
            const m = memoOf(room, actorId); (m.abilities = m.abilities || []).push(Object.assign({ round: room.round }, result));
        }

            // 誰が夜に行動したかは全体ログに流さない（名前が出ると人狼陣営だとばれるため）

            // 🐺 仲間の人狼にも、暗殺の成否と奪った額を知らせる（行動した本人以外の人狼陣営）
            if (room.roles[actor.role].ability === 'steal' && (result.blocked || result.amount)) {
                room.players.filter(w => w.id !== actorId && !w.cpu && (room.roles[w.role] || {}).team === 'wolf')
                    .forEach(w => { fxShown = true; allyMsgs.push([w.id, { byName: actor.name, targetName: result.targetName, amount: result.amount || 0, blocked: !!result.blocked }]); });
            }
            // 脱落なし：暗殺が護衛で防がれた → 守った警備員にだけ「護衛成功」を知らせる
            if (result.blocked && room.roles[actor.role].ability === 'steal') {
                if (!actor.cpu) fxShown = true; // 人狼本人に「襲撃は防がれた」の演出
                const target = room.players.find(p => p.id === targetId);
                // お守りが身代わりになった → 持ち主にだけ知らせる（誰が持っていたかは他の人には伏せる）
                if (result.charm && target) { if (!target.cpu) fxShown = true; io.to(target.id).emit('lw:charmSaved', { mode: 'survive', inventory: (target.inventory || []).slice() }); }
                room.players.filter(g => (room.roles[g.role] || {}).ability === 'guardAssassination' && g.guardingId === targetId)
                    .forEach(g => { if (!g.cpu) fxShown = true; io.to(g.id).emit('lw:guardSuccess', { targetName: target ? target.name : '' }); });
            }

            // 暗殺（資産を奪われた）場合は対象本人にだけ気づきを通知
            if (result.amount && room.roles[actor.role].ability !== 'gamble') {
                if (!actor.cpu) fxShown = true; // 人狼本人に「暗殺成功」の演出
                const target = room.players.find(p => p.id === targetId);
                if (target) { if (!target.cpu) fxShown = true; target._stolenRound = room.round; io.to(targetId).emit('lw:assetStolen', { amount: result.amount, asset: target.asset }); if (!victims.some(v => v.id === target.id)) victims.push(target); }
            }
        }
    });

    allyMsgs.forEach(([id, d]) => io.to(id).emit('lw:allySteal', d));
    if (lwCheckWinner(room, roomId)) return;
    if (back) lwCreatorNotify(room, { kind: 'rebirth', back: room.creatorState().back });
    lwSendStakeouts(room);   // 🚓 警察官の張り込みの結果（本人にだけ）
    // 🌅 夜明けの結果（全員）：誰が暗殺されたか／何も起きなかったか。
    //   護衛・お守りで防いだ時や、誰も暗殺しなかった時は、どれも「何も起きなかった」（区別がつかないようにする）
    //   本人だけの演出（暗殺成功・奪われた・護衛成功など）は、夜明けの演出のあと結果ウィンドウの前に流れる
    lwTalkNews(room, victims);
    io.to('lw:' + roomId).emit('lw:dawnResult', {
        victims: victims.map(v => ({ id: v.id, name: v.name })),
        pct    : room.stealPct,
        room   : room.sanitize(),
        ...(back ? { shows: [{ k: 'rise' }], notes: ['奪われたお金が、持ち主のもとへ帰っていった…'] } : {}),   // 👑 だれのことかは入れない
    });
    lwResultGate(room, roomId, () => lwAfterVotePhase(room, roomId), [], back ? [1] : []);
}
/** 💬 次の会議でCPUが話すために、全員に知らせた夜明けの結果だけを覚える */
function lwTalkNews(room, list) { room._talkNews = { round: room.round, ids: list.map(v => v.id), names: list.map(v => v.name), jailed: room.players.filter(p => room.isJailed(p)).map(p => p.name) }; }
/** 🚓 警察官の張り込みの結果を、警察官本人にだけ届ける（CPUは推理に使う） */
function lwSendStakeouts(room) {
    room.stakeoutResults().forEach(r => {
        const pol = room.players.find(p => p.id === r.policeId);
        if (!pol) return;
        const res = Object.assign({ round: room.round, mode: room.elimination }, r);
        // CPU：スリだけ（村人陣営も使える）なら人狼と決めつけない
        if (pol.cpu) { if (r.kinds.some(k => k !== 'pick')) { const m = lwMind(pol); m.know[r.targetId] = true; } return; }
        io.to(pol.id).emit('lw:stakeoutResult', res);
        const m = memoOf(room, pol.id); (m.abilities = m.abilities || []).push(Object.assign({ stakeoutResult: true }, res));
    });
}
const LW_WOLF_FX_WAIT_MS = 2500; // ＋もともとの1.5秒で、合計約4秒
/** 能力の結果に、本人の今の資産を添える（暗殺・賭けで資産が変わった時に、本人の画面の資産を合わせるため） */
function lwWithAsset(room, actorId, result) {
    const a = room.players.find(p => p.id === actorId);
    return a ? Object.assign({}, result, { myAsset: a.asset }) : result;
}

/** 脱落あり：警備員の護衛 → 人狼陣営の襲撃投票を集計して脱落させる */
function lwResolveNightAttack(room, roomId, queue) {
    const isWolfTeam = p => (room.roles[p.role] || {}).team === 'wolf';
    const attackVotes = {};

    // 1) 護衛を先に適用（本人にのみ結果を通知）
    Object.entries(queue).forEach(([actorId, targetId]) => {
        const actor = room.players.find(p => p.id === actorId);
        if (!actor) return;
        if ((room.roles[actor.role] || {}).ability === 'guardAttack') {
            const result = room.useAbility(actorId, targetId);
            if (result && !result.error) io.to(actorId).emit('lw:abilityResult', result);
        } else if (isWolfTeam(actor)) {
            attackVotes[actorId] = targetId;
        }
    });

    // 2) 襲撃の集計・実行（全員にそのラウンドの結果を公開。襲撃者や護衛者の正体は伏せる）
    const hadVotes = Object.keys(attackVotes).length > 0;
    const res = hadVotes ? room.resolveAttack(attackVotes) : { none: true };
    OniLw.attacked(room, res);

    lwTalkNews(room, res.victim && !res.blocked ? [res.victim] : []);
    if (res.reborn) lwCreatorNotify(room, { kind: 'rebirth' });
    io.to('lw:' + roomId).emit('lw:attackResult', {
        room      : room.sanitize(),
        none      : !!res.none,
        blocked   : !!res.blocked,
        // 防がれた場合は、誰が狙われたかを全員には送らない（警備員の推理に使われないように）
        victimId  : res.victim && !res.blocked ? res.victim.id   : null,
        victimName: res.victim && !res.blocked ? res.victim.name : null,
        ...(res.reborn ? { shows: [{ k: 'rise' }], notes: ['だれかが、死の淵からよみがえった…'] } : {}),   // 👑 だれのことかは入れない
    });
    if (res.blocked) {
        // 人狼陣営にだけ「襲撃が防がれた」演出を出す（護衛かお守りかは区別しない）
        room.players.filter(p => p.alive && !p.cpu && isWolfTeam(p))
            .forEach(w => io.to(w.id).emit('lw:attackBlocked', { targetName: res.victim.name }));
        // 護衛が成功した警備員にだけ知らせる
        if (res.charm) {
            io.to(res.victim.id).emit('lw:charmSaved', { inventory: (res.victim.inventory || []).slice() }); // お守りが身代わりになった（本人のみ）
        } else {
            room.players.filter(p => p.alive && (room.roles[p.role] || {}).ability === 'guardAttack' && p.guardingId === res.victim.id)
                .forEach(g => io.to(g.id).emit('lw:guardSuccess', { targetName: res.victim.name }));
        }
    }

    lwSendStakeouts(room);   // 🚓 警察官の張り込みの結果（本人にだけ）
    // 襲撃結果ウィンドウを全員が確認（or 10秒）→ 勝敗判定 → 次ラウンドへ
    lwResultGate(room, roomId, () => lwAfterVotePhase(room, roomId), res.victim && !res.blocked ? [res.victim.id] : [], res.reborn ? [1] : []);
}

/* ── ゲーム終了 ── */

/** 3桁区切りの円表記 */
function lwFmtYen(n) { return Math.round(n).toLocaleString('ja-JP'); }

/** result: checkEarlyWinner() / checkTeamRoundLimitWinner() の戻り値、または null */
function lwFinalizeGame(room, roomId, result) {
    if (room.phase === 'gameover' || room._lwFinalizing) return;
    room._lwFinalizing = true;
    Pause.drop(room);

      // 進行中の全タイマーを停止
    ['_eventTimer', '_shopTimer', '_abilityTimer', '_councilTimer', '_voteTimer', '_wolfTimer', '_roleRevealTimer', '_opTimer', '_ackTimer'].forEach(k => {
        if (room[k]) { clearTimeout(room[k]); room[k] = null; }
    });

    room.phase = 'gameover';
    const results = room.finalResults();

    let teamWinner = null, reason = 'roundLimit', reasonText = '規定ラウンドが終了しました。';

    if (result && result.type === 'team') {
        teamWinner = result.team;
        reason = result.reason;
        if (result.reason === 'wolf_wiped') {
            reasonText = '人狼が全員リタイアし、村人陣営の勝利です！';
        } else if (result.reason === 'parity') {
            reasonText = '人狼の生存人数が村人陣営と同数以上になり、人狼陣営の勝利です！';
        } else if (result.reason === 'assetAverage' && !room.players.some(p => (room.roles[p.role] || {}).team === 'village')) {
            // 村人陣営が0人の構成（人狼と成金キツネだけなど）：比べる相手がいない
            reasonText = `規定ラウンドが終了しました。村人陣営がいないため、人狼陣営の勝利です！（人狼陣営の平均資産 ${lwFmtYen(result.wolfAvg)}円）`;
        } else if (result.reason === 'assetAverage') {
            const winnerLabel = result.team === 'wolf' ? '人狼陣営' : '村人陣営';
            reasonText = `規定ラウンドが終了しました。陣営平均資産は 人狼陣営 ${lwFmtYen(result.wolfAvg)}円 / 村人陣営 ${lwFmtYen(result.villageAvg)}円 ── ${winnerLabel}の勝利です！`;
        } else if (result.reason === 'assetTie') {
            reasonText = `規定ラウンドが終了しました。陣営平均資産が同額（${lwFmtYen(result.wolfAvg)}円）のため引き分けです。`;
        }
    }

    // 💰 成金キツネ：資産1位なら、どの陣営が勝っていても勝利を横取り
    let stolenFrom = null, foxName = null;
    const fox = room.richfoxWinner();
    if (fox) {
        stolenFrom = teamWinner; foxName = fox.name;
        teamWinner = 'fox'; reason = 'richfox';
        reasonText = room.elimination === 'elim'
            ? `${fox.name}（成金キツネ）が生き残った人の中で資産1位！ 勝利を横取りしました！`
            : `${fox.name}（成金キツネ）が資産1位！ 勝利を横取りしました！`;
    }
    // 👑 制作者：成金キツネよりも先に、勝利を横取りする
    const crown = room.creatorWinner();
    if (crown) {
        const from = fox ? 'fox' : teamWinner;
        stolenFrom = from; teamWinner = 'creator'; reason = 'creator';
        reasonText = room.elimination === 'elim'
            ? `${from === 'fox' ? `${fox.name}（成金キツネ）が勝った` : from ? `${from === 'wolf' ? '人狼' : '村人'}陣営が勝った` : '引き分けだった'}…と思いきや、玉座の主が生きていた！ 勝利は、すべて王のものになりました。`
            : room.creatorClean(crown) ? `前科は${crown.convictions || 0}犯。だれよりも罪のない王が、すべてを手に入れました。` : `資産は${lwFmtYen(crown.asset)}円。だれよりも富める王が、すべてを手に入れました。`;
    }
    // 💰 成金キツネがいたのに横取りできなかった理由（結果画面に出す）
    let foxNote = null;
    if (!fox && room.players.some(p => p.role === 'richfox')) {
        const pool = room.players.filter(p => !p.quit && (room.elimination === 'elim' ? p.alive : true)).sort((a, b) => b.asset - a.asset);
        const foxes = pool.filter(p => p.role === 'richfox');
        const top = pool[0];
        if (!foxes.length) foxNote = '💰 成金キツネの横取りならず：成金キツネは全員脱落していました';
        else if (top && top.role === 'richfox') {
            const second = pool[1];
            foxNote = `💰 成金キツネの横取りならず：資産1位は ${top.name}（${lwFmtYen(top.asset)}円）でしたが、2位の ${second ? second.name : ''}（${lwFmtYen(second ? second.asset : 0)}円）との差が10万円に届きませんでした`;
        } else if (top) {
            const best = foxes[0], rank = pool.indexOf(best) + 1;
            foxNote = `💰 成金キツネの横取りならず：資産1位は ${top.name}（${lwFmtYen(top.asset)}円）。キツネでいちばん多かった ${best.name}（${lwFmtYen(best.asset)}円）は${rank}位でした`;
        }
    }
    // 🏆 1人ずつの勝ち負け：成金キツネが横取りした時は、1位のキツネだけが勝ち（ほかのキツネは負け）
    results.forEach(r => { r.won = !!teamWinner && (teamWinner === 'creator' ? r.id === crown.id : teamWinner === 'fox' ? r.id === fox.id : r.team === teamWinner); });
    // エンディングムービーの最後に出す数字（ラウンド・陣営の平均資産）
    const avgs = room.teamAssetAverages();
    lwPub(room, roomId, 'lw:gameOver', {
        gameKey: room._gameKey || null,
        convicted: room.players.filter(p => p.convictions).map(p => p.id),   // 🏆 実績用：罰則を受けた人
        results,
        teamWinner,
        reason,
        reasonText,
        creator: crown ? lwCreatorStats(room, crown) : undefined,   // 👑 エンディングに出す数字
        stolenFrom, foxName, foxNote,   // 💰 成金キツネが横取りした時：本来勝つはずだった陣営と、キツネの名前
        movies: room.ending !== false,   // エンディングを流すか（OP・ED が「あり」なら毎回。オープニングはルームの最初のゲームだけ）
        stats: { round: room.round, mode: room.elimination, wolfAvg: avgs.wolfAvg, villageAvg: avgs.villageAvg },
        // 🏆 実績用：各プレイヤーの、途中のラウンドでいちばん悪かった資産の順位（ゲームが終わってから送るので、ゲーム中の情報は漏れない）
        worstRank: room._worstRank || null, rankN: room._rankN || 0,
    });
    lwEndHost(room, roomId);
}

/** 陣営の早期決着条件をチェックし、満たしていればゲームを終了する。終了した場合 true を返す */
function lwCheckWinner(room, roomId) {
    if (room.phase === 'gameover' || room._lwFinalizing) return true;
    const w = room.checkEarlyWinner();
    if (w) { lwFinalizeGame(room, roomId, w); return true; }
    return false;
}

/** 規定ラウンド終了時のゲーム終了処理。陣営の資産平均で陣営勝敗を判定する。 */
function lwEndGame(room, roomId) {
    const result = room.checkTeamRoundLimitWinner(); // 人狼陣営が一人もいない構成では null
    lwFinalizeGame(room, roomId, result);
}

/* ── 👑 制作者（LIFE WOLF）：通信の中では、役職の構成はいつも「？？？」。だれがなるかは、入れた本人にだけ送る ── */
/* 👑 能力（中身は creatorLw.js。ここは、本人にだけ知らせる所） */
/** 本人の画面に出す残り：使える票・復活・加護（bless は、次に使えるラウンド。もう使えない時は null） */
const lwCreatorInfo = room => { const s = room.creatorState(); return { votes: room.creatorVotes(), use: s.use, lives: s.lives, bless: Number.isFinite(s.blessAt) ? s.blessAt : null }; };
function lwCreatorSend(room) { const c = room.creatorOf(); if (c && !c.cpu) io.to(c.id).emit('lw:creatorInfo', lwCreatorInfo(room)); }
/** よみがえった・票が消えた：結果のウィンドウに出せるように、結果より先に送る */
function lwCreatorNotify(room, d) { const c = room.creatorOf(); if (c && !c.cpu) io.to(c.id).emit('lw:creatorFx', Object.assign({ asset: c.asset }, d)); }
function lwCreatorSight(room, me, targetId, r) {
    if (me.cpu) { CreatorCpuLw.sightOf(lwMind(me))[targetId] = r.role; return; }   // CPU：覚えるだけ（だれにも言わない）
    const m = memoOf(room, me.id); (m.sight = m.sight || []).push(Object.assign({ round: room.round }, r));
}
const lwCreatorStats = (room, c) => { const s = room.creatorState(); return { sights: Object.keys(s.seen).length, erased: s.erased, reborn: s.lives < CreatorLw.LIVES, back: s.back, convictions: c.convictions || 0, asset: c.asset }; };
function lwCreatorMine(room) { room.players.forEach(p => { if (!p.cpu && !p.quit) { const m = Creator.mine(room, p.id); if (m) io.to(p.id).emit('lw:creatorMine', m); } }); }
/** CTの設定：実績100個でない人には、制作者の分を渡さない（keep：その人が送ってきた設定に、前からの制作者のCTを足し直す） */
function lwCreatorCt(room, pid, ct, keep) {
    const out = Object.assign({}, ct); if (Creator.knows(room, pid)) return out;
    delete out[Creator.ID]; const was = ((room.lobbyInfo || {}).ct || {})[Creator.ID]; if (keep && was !== undefined) out[Creator.ID] = was; return out;
}
/** ホストが送ってきた役職の数を直す：1人まで・足せるのは実績100個以上の人だけ。だめなら市民に */
function lwCreatorClean(room, pid, pool, prev) {
    const out = Creator.clean(room, pid, pool, prev);
    if ((+pool[Creator.ID] > 0 || +pool[Creator.MASK] > 0) && !Creator.inPool(out)) out.villager = (+out.villager || 0) + 1;
    return out;
}

/** ゲーム開始（初回の「ゲーム開始」と「もう一度プレイ」で共通）。設定は room._lastStart に保存し、再戦で再利用する */
function lwStartGame(socket, room, roomId, params, wished = false) {
    const { rolePool, elimination, timeConfig, maxRounds, ctSettings, stealPct, voteMode } = params;
    room._lastStart = { rolePool: Object.assign({}, rolePool), elimination, timeConfig, maxRounds, ctSettings, stealPct, voteMode };
    if (voteMode === 'open' || voteMode === 'count') room.voteMode = voteMode;
    if (room.players.length < 3) {
        socket.emit('lw:error', { message: '3人以上必要です（CPUを追加するか、プレイヤーの参加を待ってください）' });
        return;
    }
    
    // 役職構成のバリデーション（人狼ONLINEと同一仕様：
    //   選択数の合計がある場合のみ、プレイヤー数と一致するか／人狼陣営が含まれるかをチェック）
    let pool  = lwCreatorClean(room, room.host, rolePool || {}, (room.lobbyInfo || {}).rolePool);
    pool = Creator.orphan(room, pool) || pool;   // 👑 制作者を入れた人がいなければ、市民に変える
    room._lastStart.rolePool = Object.assign({}, pool);
    // 🔓 まだ解放されていない役職は、市民に置きかえる
    Object.keys(pool).forEach(r => { const u = (LW_ROLES[r] || {}).unlock; if (u && (room.hostAch || 0) < u && pool[r]) { pool.villager = (pool.villager || 0) + pool[r]; delete pool[r]; } });
    const total = Object.values(pool).reduce((s, n) => s + (n || 0), 0);
    if (total > 0 && total !== room.players.length) {
        socket.emit('lw:error', { message: `役職数(${total})とプレイヤー数(${room.players.length})が一致しません` });
        return;
    }
    const wolfTeamCount = Object.keys(pool).reduce((s, r) => s + ((room.roles[r] || {}).team === 'wolf' ? (pool[r] || 0) : 0), 0);
    if (total > 0 && wolfTeamCount === 0) {
        socket.emit('lw:error', { message: '人狼陣営の役職が必要です' });
        return;
    }
    if (!wished && !params.crOk && Creator.inPool(pool)) { socket.emit('lw:mysteryWarn', {}); return; }   // 👑 人数や役職の数に問題がない時だけ、制作者の警告を出す（「それでも始める」で crOk が付いて戻ってくる）

    // 🎯 希望を出す・自分で決める：先に選ぶ画面を出して、全員が決めたら、ここへ戻ってくる
    if (!wished && total > 0 && RoleWish.open(room, { roomId, alive: () => lwRooms[roomId] === room && !room.started,
        emit: (id, ev, d) => io.to(id).emit('lw:' + ev, d),
        seat: Creator.seat(room, pool),
        roles: () => RoleList.modeOf(room) === 'full' || RoleWish.modeOf(room) === 'self' ? Creator.without(pool) : null,   // 構成を隠している部屋では教えない（「自分で決める」は1人用で、選ぶために必要）
       
        go: () => lwStartGame({ emit: (ev, d) => io.to(room.host).emit(ev, d) }, room, roomId, params, true) })) return;

    // 脱落設定・役職プール・タイム設定・最大ラウンド数を反映
    if (elimination === 'elim' || elimination === 'survive') room.elimination = elimination;
    if (timeConfig) {
        room.lwTimeConfig = {
            ability : lwParseSeconds(timeConfig.ability, 60),
            council : lwParseSeconds(timeConfig.council, 90),
            vote    : lwParseSeconds(timeConfig.vote,    60),
            wolf    : lwParseSeconds(timeConfig.wolf,    60),
        };
    }
    if (maxRounds !== undefined) room.maxRounds = lwParseMaxRounds(maxRounds, room.maxRounds);
    // 脱落あり：ラウンド数の設定は無く、人数で決着がつくまで続く（無限ループ防止の上限だけ内部で持つ）
    // ホストが選んだラウンド数は別に覚えておき、ゲームが終わったら戻す（resetForNewGame）
    room.chosenRounds = room.maxRounds;
    if (room.elimination === 'elim') room.maxRounds = LW_ELIM_SAFETY_MAX_ROUNDS;
    // CT設定（能力を持つ役職のみ・0〜5）と奪う割合（脱落なしのみ・5〜40%）を反映
    room.ctSettings = {};
    if (ctSettings && typeof ctSettings === 'object') {
        CT_ROLES.forEach(r => { if (ctSettings[r] !== undefined) room.ctSettings[r] = ctSettings[r]; });
        room.ctSettings = lwCreatorCt(room, room.host, room.ctSettings, true);
    }
    if (stealPct !== undefined) room.stealPct = stealPct;
    room.assignRolesFromPool(pool);
    RoleList.save(room, id => { const t = (LW_ROLES[id] || {}).team; return t === 'wolf' || t === 'village' ? t : 'other'; }, { ct: Object.fromEntries(Object.entries(room.ctSettings).filter(([k]) => k !== Creator.ID)), stealPct: room.stealPct });
    // 🤖 CPUの推理の記憶は、ゲームごとに最初から
    room._claims = []; room._talkNews = null; room._fakeSeerDecided = false; room._fakeSeerId = null; room._hardFakeTried = false; room._binoUsed = false; OniLw.reset(room);
    room.players.forEach(p => { delete p._mind; delete p._cpuChecked; delete p._stolenRound; delete p._pickedRound; delete p.passportUsed; });
    room.started        = true;
    Leader.reset(room);
    room.round          = 1;
    room._roleConfirmed = new Set();
    // OP・ED は、設定が「あり」の時、ルームの最初のゲームだけ流す
    // （ゲームの数は resetForNewGame で消えないよう「_」なしの名前で覚える）
    room.gamesStarted = (room.gamesStarted || 0) + 1;
    room._gameKey = wwToken();
    room._worstRank = null; room._rankN = 0;   // 実績「逆転の人生」用の順位の記録もゲームごとに消す
    room._movies = room.ending !== false && room.gamesStarted === 1;
    room.phase          = room._movies ? 'opening' : 'roleReveal';

     // 全員にゲーム開始を通知（役職・資産情報は含まない）
    io.to('lw:' + roomId).emit('lw:gameStarted', { room: room.sanitize(), opening: room._movies });

    // オープニングを流す時は、全員が見終わる（スキップを含む）か34秒たってから役職を配る
    if (room._movies) {
        room._opDone = new Set();
        room._opTimer = setTimeout(() => lwOpeningDone(room, roomId), 34000);
        return;
    }
    lwBeginRoleReveal(room, roomId);
}

/** 脱落なしの資産の順位を記録する（1位＝いちばんお金持ち）。プレイヤーごとに、いちばん悪かった順位を残す */
function lwRecordRanks(room) {
    if (room.elimination !== 'survive') return;
    const act = room.players.filter(p => room.isActive(p)).sort((a, b) => b.asset - a.asset);
    room._worstRank = room._worstRank || {};
    act.forEach((p, i) => { room._worstRank[p.id] = Math.max(room._worstRank[p.id] || 0, i + 1); });
    room._rankN = act.length;
}

/** オープニングが終わった → 役職の確認へ */
function lwOpeningDone(room, roomId) {
    if (room.phase !== 'opening') return;
    if (room._opTimer) { clearTimeout(room._opTimer); room._opTimer = null; }
    room._opDone = null;
    room.phase = 'roleReveal';
    lwBeginRoleReveal(room, roomId);
}

/** 役職を配って、役職確認（全員が確認 or 15秒）を始める */
function lwBeginRoleReveal(room, roomId) {
    const revealSec = 15 + RoleWish.extraSec(room);   // 🃏 カードを引く時間を足す
    room._rrEnd = Date.now() + revealSec * 1000;
    // 各プレイヤーに役職を個別送信
    room.players.forEach(p => {
        const info = room.privateInfo(p.id);
        if (info) io.to(p.id).emit('lw:roleReveal', Object.assign({}, info, { deal: RoleWish.info(room, p.id), revealSec }));
    });

    // 人狼陣営チーム情報（陣営が複数人の場合、互いの正体を教える。人狼ONLINEと同一仕様）
    const wolves   = room.players.filter(p => (room.roles[p.role] || room.roles.villager).team === 'wolf');
    const wolfInfo = wolves.map(w => ({ id: w.id, name: w.name }));
    wolves.forEach(p => {
        if (!p.cpu) io.to(p.id).emit('lw:teamReveal', { type: 'wolf', members: wolfInfo });
    });

    // 15秒で全員自動確認 → ゲーム開始
    room._roleRevealTimer = setTimeout(() => {
        if (room.phase !== 'roleReveal') return;
        lwRoleRevealDone(room, roomId);
    }, revealSec * 1000);
}
/** 役職の確認が終わった → 1番目の人の手番へ（2番目からの手番と同じ仕組み：CPUは自動で振る・抜けた人は飛ばす・切断中の人は少し待って自動で振る） */
function lwRoleRevealDone(room, roomId) {
    if (room.phase !== 'roleReveal') return;
    if (room._roleRevealTimer) { clearTimeout(room._roleRevealTimer); room._roleRevealTimer = null; }
    room.phase = 'advancing';
    io.to('lw:' + roomId).emit('lw:allRoleConfirmed', {});
    lwStartRoundTurn(room, roomId);
}
/** 抜けた人を待たない：役職の確認・オープニング・結果の確認で、残りの全員がもう済ませていれば、すぐ次へ */
function lwQuitCheck(room, roomId, pid) {
    const humans = room.players.filter(p => !p.cpu && !p.quit);
    if (room.phase === 'roleReveal') {
        room._roleConfirmed.delete(pid);
        if (room._roleConfirmed.size >= humans.length) lwRoleRevealDone(room, roomId);
        else io.to('lw:' + roomId).emit('lw:roleRevealProgress', { confirmed: room._roleConfirmed.size, total: humans.length });
    } else if (room.phase === 'opening' && room._opDone) {
        if (humans.filter(p => p.connected !== false).every(p => room._opDone.has(p.id))) lwOpeningDone(room, roomId);
    } else if (room.phase === 'resultAck' && room._ackVoters) {
        room._ackVoters.delete(pid); room._ackSet.delete(pid);
        io.to('lw:' + roomId).emit('lw:resultAckProgress', { done: room._ackSet.size, total: room._ackVoters.size });
        if (room._ackSet.size >= room._ackVoters.size && room._ackFinish) room._ackFinish();
    }
}
/** 🌙 抜けた人を狙っていた人（襲撃・暗殺・護衛・弁護・張り込みなど）：選択を取り消して選び直してもらう。CPUは自動で選び直す */
function lwVoidTargets(room, roomId, gone) {
    const Q = { ability: ['_abilityQueue', 'lw:abilitySelected', { targetId: null, locked: false }], voting: ['_voteGuardQueue', 'lw:voteGuardSelected', { targetId: null }], wolfAction: ['_wolfQueue', 'lw:wolfAbilitySelected', { targetId: null }] }[room.phase];
    const q = Q && room[Q[0]];
    if (!q) return;
    delete q[gone.id];
    const who = Object.keys(q).filter(id => q[id] === gone.id).map(id => { delete q[id]; return room.players.find(p => p.id === id); }).filter(p => p && room.isActive(p));
    who.filter(p => !p.cpu).forEach(p => { lwPriv(room, p.id, Q[1], Q[2]); io.to(p.id).emit('lw:targetVoided', { names: [gone.name] }); });
    who.filter(p => p.cpu).forEach(p => {
        const wolf = x => (room.roles[x.role] || {}).team === 'wolf', abil = (room.roles[p.role] || {}).ability, elim = room.elimination === 'elim';
        let pool = room.players.filter(x => room.isActive(x) && x.id !== p.id);
        if (room.phase === 'ability') { const t = lwCpuPickInfoTarget(p, pool, room); if (t) lwQueueAbility(room, roomId, p.id, t.id); return; }
        if (room.phase === 'voting') { const t = lwCpuProtectPick(room, p, pool) || lwCpuPickRichestPlayer(pool); if (t) q[p.id] = t.id; return; }
        const guard = ['guardAttack', 'guardAssassination'].includes(abil);
        if (guard && elim) pool = pool.filter(x => !room.lastGuardBlocks(p, x.id));
        if (!guard) pool = pool.filter(x => !wolf(x));
        const t = guard ? lwCpuProtectPick(room, p, pool) || lwCpuPickRichestPlayer(pool)
            : (elim && lwCpuTopVoted(pool, q)) || lwCpuHardWolfTarget(room, p, pool, elim) || lwCpuPickRichestPlayer(pool);
        if (t) lwQueueWolfAbility(room, roomId, p.id, t.id);
    });
    if (room.phase === 'wolfAction') lwSendWolfTally(room);
}
/** 🗳️ 投票中に抜けた人への票を取り消す。入れていた人には投票し直してもらい、CPUは自動で入れ直す */
function lwVoidVotes(room, roomId, gone) {
    if (room.phase !== 'voting') return;
    const gen = room._gen;
    Object.keys(room.votes).filter(v => room.votes[v] === gone.id).forEach(v => {
        const p = room.players.find(q => q.id === v);
        delete room.votes[v];
        if (!p || !room.isActive(p)) return;
        if (!p.cpu) { io.to(v).emit('lw:voteVoided', { names: [gone.name] }); return; }
        const pend = room._cpuVotePending; if (!pend) return;
        pend.add(v);
        Pause.later(room, () => { if (room._gen === gen && room._cpuVotePending === pend && pend.delete(v)) lwCpuCastVote(room, roomId, p); }, 1500 + Math.random() * 2500);
    });
    lwPub(room, roomId, 'lw:voteProgress', { voted: Object.keys(room.votes).length, total: room.players.filter(p => room.isActive(p)).length });
}

/** プレイヤーを部屋から外す（ホストなら次の人間へ引き継ぎ、誰もいなければ部屋を削除） */
function lwRemovePlayer(socket, roomId) {
    socket.leave('lw:' + roomId);
    lwRemovePlayerById(roomId, lwSid(socket));
}
function lwRemovePlayerById(roomId, pid) {
    const room = lwRooms[roomId];
    if (!room) return;
    const idx = room.players.findIndex(p => p.id === pid);
    if (idx === -1) return;
    const gone = room.players.splice(idx, 1)[0], wasHost = room.host === pid;
    if (room.players.filter(p => !p.cpu).length === 0) {
        ['_eventTimer', '_shopTimer', '_abilityTimer', '_councilTimer', '_voteTimer', '_wolfTimer', '_roleRevealTimer', '_opTimer', '_ackTimer'].forEach(k => { if (room[k]) clearTimeout(room[k]); });
        delete lwRooms[roomId];
        return;
    }
    if (room.host === pid) { const next = room.players.find(p => !p.cpu && p.connected !== false) || room.players.find(p => !p.cpu); if (next) room.host = next.id; }
    const crGone = !room.started && room.lobbyInfo && Creator.orphan(room, room.lobbyInfo.rolePool); if (crGone) { room.lobbyInfo.rolePool = crGone; io.to(room.host).emit('lw:creatorGone'); }   // 👑 制作者を入れた人がいなくなった：市民に変える
    io.to('lw:' + roomId).emit('lw:roomUpdate', { room: room.sanitize() });
    if (wasHost) hostPassed('lw:' + roomId, 'lw:hostPassed', room, gone, gone.connected === false ? 'offline' : 'left');
}


/* ════════ 切断からの復帰（LIFE WOLF） ════════
 * 各プレイヤーの id は最初に接続した socket.id のまま変えず、復帰した新しい socket を
 * その id の Socket.IO ルームに参加させる。io.to(p.id) の通知はそのまま新しい接続に届く。 */
function lwSid(socket) { return (socket.data && socket.data.lwPid) || socket.id; }
/** 全員宛ての通知。フェーズ開始などは最後の1件を覚えておき、復帰した人に再送する */
const lwWho = p => p ? { id: p.id, name: p.name } : null;   // 画面に送る「だれの番か」。役職・資産・合言葉などは送らない
function lwPub(room, roomId, ev, data) {
    room._pub = room._pub || {};
    if (ev === 'lw:voteProgress') room._pub.vp = data;
    else if (ev === 'lw:gameOver') room._pub.over = data;
    else room._pub.main = { ev, data };
    io.to('lw:' + roomId).emit(ev, data);
    if (LW_LEADER_EV.includes(ev)) lwSyncLeader(room, roomId);
}
/** 本人宛ての通知（能力の候補・選択状態など）。そのフェーズ中は覚えておき、復帰時に再送する */
function lwPriv(room, pid, ev, data) {
    room._priv = room._priv || {};
    (room._priv[pid] = room._priv[pid] || []).push({ ev, data });
    io.to(pid).emit(ev, data);
}
/** 復帰した人に、今のゲームの状態を送り直す */
function lwResync(socket, room, roomId, pid) {
    const me = room.players.find(p => p.id === pid);
    if (!me) return;
    const info = room.privateInfo(pid);
    const wolves = room.players.filter(p => (room.roles[p.role] || room.roles.villager).team === 'wolf');
    const allies = info && info.roleTeam === 'wolf' && wolves.length > 1
        ? { type: 'wolf', members: wolves.map(w => ({ id: w.id, name: w.name })) } : null;
    socket.emit('lw:resync', {
        roomId, room: room.sanitize(), isHost: room.host === pid, myId: pid, myName: me.name, myToken: me.token,
        cr: me.role === 'creator' ? lwCreatorInfo(room) : undefined,   // 👑 使える票・復活・加護の残り
        info, allies, inventory: (me.inventory || []).slice(), phase: room.phase, last: ((room._pub || {}).main || {}).ev || null,
        memo: { abilities: memoOf(room, pid).abilities || [], priest: memoOf(room, pid).priest || [], bino: memoOf(room, pid).bino || [], sight: memoOf(room, pid).sight },
        ack: room.phase === 'resultAck' ? wwAckInfo(room, pid) : null,   // 結果ウィンドウの途中で戻ってきた時
    });
    if (room.phase === 'roleReveal') {
        socket.emit('lw:roleReveal', Object.assign({}, info, { revealSec: Math.max(1, Math.ceil(((room._rrEnd || 0) - Date.now()) / 1000)) }));   // 戻ってきた時は、カードは引かずに役職の説明だけ
        if (allies) socket.emit('lw:teamReveal', allies);
        return;
    }
    if (room.phase === 'gameover') { if (room._pub && room._pub.over) socket.emit('lw:gameOver', Object.assign({}, room._pub.over, { replay: true })); return; }   // replay：エンディングを流し直さない（実績は、まだ数えていない時だけ数える）
    const live = ['rolling', 'moving', 'event', 'advancing', 'shop', 'ability', 'council', 'voting', 'wolfAction'];
    if (!live.includes(room.phase)) return;   // フェーズの切り替え中・結果表示中は、次のフェーズの通知を待つ
    // 🎲 マスの出来事の途中：サイコロの画面ではなく、出来事のカードをもう一度出す（お金はもう動いているので、表示だけ）
    if (room.phase === 'event' && room._pub && room._pub.sq) {
        const q = room._pub.sq;
        socket.emit('lw:squareEvent', Object.assign({}, q.playerId === pid ? q.own : q.pub, { again: true }));
        return;
    }
    const m = room._pub && room._pub.main;
    if (m) {
        const data = Object.assign({}, m.data);
        if (data.duration && room._tm) data.duration = Math.max(1, Math.ceil((room._tm.deadline - Date.now()) / 1000));
        socket.emit(m.ev, data);
    }
    if (room.phase === 'voting') {
        if (room._pub && room._pub.vp) socket.emit('lw:voteProgress', room._pub.vp);
        if (room.votes && pid in room.votes) socket.emit('lw:resyncVote', { targetId: room.votes[pid] });
    }
    ((room._priv || {})[pid] || []).forEach(e => socket.emit(e.ev, e.data));
    if (me.role === 'creator') socket.emit('lw:creatorInfo', lwCreatorInfo(room));
    if (room.phase === 'wolfAction' && info && info.roleTeam === 'wolf') lwSendWolfTally(room);   // 🎯 仲間の狙いの印
}
/** socket をプレイヤー p として部屋に（再）接続する */
function lwAttach(socket, room, roomId, p) {
    emptyCancel(room);
    if (p._dropTimer) { clearTimeout(p._dropTimer); p._dropTimer = null; }
    // 同じプレイヤーの古い接続が残っていれば切る（別タブで開き直した場合など）
    for (const s of io.sockets.sockets.values()) {
        if (s !== socket && lwSid(s) === p.id) { s.data.lwKicked = true; s.disconnect(true); }
    }
    socket.data.lwPid = p.id;
    socket.join(p.id);
    socket.join('lw:' + roomId);
    const wasOffline = p.connected === false;
    p.connected = true;
    Leader.came(p);
    if (!room.started) {
        socket.emit(room.host === p.id ? 'lw:roomCreated' : 'lw:roomJoined', { roomId, room: room.sanitize(), myToken: p.token, myId: p.id, rejoined: true });
        io.to('lw:' + roomId).emit('lw:roomUpdate', { room: room.sanitize() });
        lwCreatorMine(room);
        return;
    }
    lwResync(socket, room, roomId, p.id);
    lwSyncLeader(room, roomId);   // 👑 切断していたホストが戻ったら、進行役も戻す
    Pause.sync(room, socket);
    if (wasOffline) socket.to('lw:' + roomId).emit('lw:presence', { id: p.id, name: p.name, connected: true });
}
/** 切断中の人の手番になったら、少し待って自動でサイコロを振る（ゲームが止まらないように） */
function lwAutoRollIfOffline(room, roomId, p, ms) {
    if (!p || p.cpu || p.connected !== false) return;
    setTimeout(() => {
        const cur = room.currentPlayer();
        if (room.phase === 'rolling' && cur && cur.id === p.id && p.connected === false) lwProcessTurn(room, roomId, p.id);
    }, ms);
}

/* ── ターン管理 ── */

function lwStartRoundTurn(room, roomId) {
    room._extraRollFor = null; room._extraRollUsed = null;   // 🍀 もう一度振る権利は手番ごと
    room.advanceToActivePlayer(); // 脱落/資産0で非活動になったプレイヤーの手番を飛ばす
    const next   = room.currentPlayer();
    // 脱落なし：収監中の人は一回休み（サイコロを振らずに次の人へ）
    if (next && room.isJailed(next)) {
        room.phase = 'jailSkip';
        lwPub(room, roomId, 'lw:turnStart', { currentTurn: room.currentTurn, round: room.round, player: lwWho(next), jailSkip: true });
        const gen = room._gen;
        setTimeout(() => { if (room._gen === gen && room.phase === 'jailSkip') lwAdvanceTurn(room, roomId); }, 2600);
        return;
    }
    room.phase   = 'rolling';
    lwPub(room, roomId, 'lw:turnStart', { currentTurn: room.currentTurn, round: room.round, player: lwWho(next) });
    lwCpuUseItems(room, roomId, 'move');
    if (next && next.cpu) setTimeout(() => lwProcessTurn(room, roomId, next.id), lwFastTurn(room, next) ? 300 : 1200);
    lwAutoRollIfOffline(room, roomId, next, 3000);
}

/** ターンを次へ進める。ラウンド終了なら能力→会議→投票フェーズへ */
function lwAdvanceTurn(room, roomId) {
    if (room.phase === 'advancing' || room.phase === 'gameover') return;
    // 🍀 ラッキーマス：同じ人の手番のまま、もう一度サイコロ（1手番に1回まで）
    const cur0 = room.currentPlayer();
    if (room._extraRollFor && cur0 && cur0.id === room._extraRollFor && room.isActive(cur0)) {
        room._extraRollFor = null; room._extraRollUsed = cur0.id;
        room.phase = 'rolling';
        lwPub(room, roomId, 'lw:turnStart', { currentTurn: room.currentTurn, round: room.round, player: lwWho(cur0), extraRoll: true });
        if (cur0.cpu) setTimeout(() => lwProcessTurn(room, roomId, cur0.id), lwFastTurn(room, cur0) ? 500 : 1600);
        lwAutoRollIfOffline(room, roomId, cur0, 3000);
        return;
    }
    room._extraRollFor = null;
    room.phase  = 'advancing';
    const tr    = room.nextTurn();

    if (tr.roundEnd) {
        io.to('lw:' + roomId).emit('lw:roundEnd', { round: room.round });
        lwRecordRanks(room);   // 🏆 実績「逆転の人生」用：各ラウンドの資産の順位（いちばん悪かった順位）を覚えておく
        // 全員の移動が終わった → 能力フェーズ → 会議 → 投票 へ
        // （規定ラウンドの最終ラウンドであっても、能力/会議/投票フェーズは必ず行う。
        //   ゲーム終了判定は投票フェーズが終わった後に行う）
        const gen = room._gen;
        setTimeout(() => { if (room._gen === gen && room.phase === 'advancing') lwRoundAbilityPhase(room, roomId); }, 1200);
    } else {
        lwStartRoundTurn(room, roomId);
    }
}




/* ════════════════════════════════════════════════════════════════
   Socket.IO 接続ハンドラ
════════════════════════════════════════════════════════════════ */
io.on('connection', socket => {
    console.log('接続:', socket.id);
    // ⏸ 一時停止中の部屋への操作（チャット・投票・能力など）は、ここでまとめて止める（1つずつ処理する直前に確かめるので、ほぼ同時に届いても大丈夫）
    const pausedNow = (ev, a) => {
        const rid = a && typeof a === 'object' ? a.roomId : a, room = typeof rid === 'string' ? (ev.startsWith('lw:') ? lwRooms : rooms)[rid] : null;
        return !!room && ev !== 'disconnect' && Pause.on(room) && !Pause.allowed(ev);
    };
    // 🛡 おかしなデータが送られてきて1つの処理でエラーになっても、サーバー全体は止めない（ログに残して、その1回だけ無視）
    { const on = socket.on.bind(socket);
      socket.on = (ev, fn) => on(ev, (...args) => { try { if (pausedNow(ev, args[0])) return; return fn(...args); } catch (e) { console.error(`[socket:${ev}]`, e && e.message); } }); }

    /* ----------------------------------------------------------------
       🐺  人狼 ONLINE ハンドラ
    ---------------------------------------------------------------- */

    /* ルーム作成 */
    socket.on('createRoom', arg => {
        const avatar = cleanAvatar(arg && typeof arg === 'object' ? arg.avatar : '');   // 古い画面は名前だけ送ってくる
        const hostAch = cleanAchN(arg && typeof arg === 'object' ? arg.achN : 0);       // 🔓 ホストの解除した実績の数
        const name = cleanName(arg && typeof arg === 'object' ? arg.name : arg);
        if (!name) { socket.emit('errorMessage', `名前を入力してください（${NAME_MAX}文字まで）`); return; }
        if (inRoom(rooms, wwSid(socket))) return;   // 「部屋を作る」の連打：2つ目は作らない
        socket.join(wwSid(socket));
        const rid  = genId();
        const room = {
            host: wwSid(socket), ownerId: wwSid(socket), started: false, subphase: 'waiting', lastExecuted: null,
            players: [{ id: wwSid(socket), name, avatar, cpu: false, alive: true, role: null, token: wwToken(), connected: true }],
            engine: null, rolePool: {}, hostAch, unlimited: !!(arg && typeof arg === 'object' && arg.unlimited),
            timeConfig: { night: 60, discuss: 90, vote: 30 },
        };
        room.engine  = new GameEngine(room);
        rooms[rid]   = room;
        Creator.setAch(room, wwSid(socket), hostAch);
        socket.join(rid);
        socket.roomId = rid;
        socket.emit('roomCreated', { roomId: rid, room: sanitize(room, true), myToken: room.players[0].token, myId: room.players[0].id, myName: name });
    });

    /* ルーム参加 */
    socket.on('joinRoom', ({ roomId, playerName, avatar, achN } = {}) => {
        const room = rooms[roomId];
        if (!room)        { socket.emit('errorMessage', 'ルームが見つかりません'); return; }
        if (inRoom({ room }, wwSid(socket))) return;   // 「参加する」の連打：もう入っている
        socket.join(wwSid(socket));
        const name = cleanName(playerName);
        if (!name) { socket.emit('errorMessage', `名前を入力してください（${NAME_MAX}文字まで）`); return; }
        if (room.started) {
            // ゲーム中：切断中のプレイヤーと同じ名前なら、その人として復帰させる
            const back = room.players.find(p => !p.cpu && !p.quit && p.name === name && p.connected === false);
            if (back) { if (avatar !== undefined) back.avatar = cleanAvatar(avatar); wwAttach(socket, room, roomId, back); return; }
            if (room.players.some(p => p.quit && p.name === name)) { socket.emit('errorMessage', QUIT_MSG); return; }
            socket.emit('errorMessage', 'ゲームはすでに開始されています（切断したプレイヤーは同じ名前で入ると復帰できます）'); return;
        }
        if (RoleWish.gating(room)) { socket.emit('errorMessage', 'ゲームが始まるところなので、今は入れません'); return; }
        if (room.players.find(p => p.name === name)) {
            socket.emit('errorMessage', 'その名前はすでに使われています'); return;
        }
        if (room.players.length >= wwMax(room)) { socket.emit('errorMessage', `このルームは満員です（最大${wwMax(room)}人）`); return; }
        const me = { id: wwSid(socket), name, avatar: cleanAvatar(avatar), cpu: false, alive: true, role: null, token: wwToken(), connected: true };
        room.players.push(me); Creator.setAch(room, me.id, achN);
        socket.join(roomId);
        socket.roomId = roomId;
        socket.emit('joinedRoom', { roomId, room: sanitize(room, false, me.id), myToken: me.token, myId: me.id, myName: name });
        broadcast(roomId);
    });

    /* CPU追加 / 削除 */
    socket.on('addCPU', arg => {
        const rid = typeof arg === 'object' && arg ? arg.roomId : arg;   // 強さを選んだ時は { roomId, level }
        const room = rooms[rid];
        let level = typeof arg === 'object' && arg && WW_CPU_LEVELS.includes(arg.level) ? arg.level : 'normal';
        if (['oni', 'enma'].includes(level) && !(room && (room.hostAch || 0) >= ONI_NEED)) level = 'hard';
        if (!room || room.host !== wwSid(socket) || room.started) return;
        if (room.players.length >= wwMax(room)) { socket.emit('errorMessage', `これ以上は追加できません（最大${wwMax(room)}人）`); return; }
        const used = new Set(room.players.map(p => p.name));
        let n = room.players.filter(p => p.cpu).length + 1;
        while (used.has('CPU' + n)) n++;
        room.players.push({ id: 'cpu_' + uuidv4(), name: 'CPU' + n, cpu: true, cpuLevel: level, alive: true, role: null });
        const note = oneOni(room, level); if (note) io.to(wwSid(socket)).emit('cpuNote', { text: note });
        broadcast(rid);
    });
    /* 👑 待合室：ホストを、選んだ人に渡す／🚪 選んだ人を部屋から外す（ホストのみ・ゲーム中はできない） */
    socket.on('giveHost', ({ roomId, id } = {}) => {
        const room = rooms[roomId], me = wwSid(socket);
        if (!room || room.host !== me || room.started || id === me) return;
        const p = room.players.find(q => q.id === id && !q.cpu);
        if (!p) return;
        if (p.connected === false) { socket.emit('hostToolMsg', `📴 ${p.name}さんは、いま接続が切れています`); return; }
        const prev = room.players.find(q => q.id === me);
        room.host = p.id;
        broadcast(roomId);
        hostPassed(roomId, 'hostPassed', room, prev, 'gave');
    });
    socket.on('kickPlayer', ({ roomId, id } = {}) => {
        const room = rooms[roomId], me = wwSid(socket);
        if (!room || room.host !== me || room.started || id === me) return;
        const p = room.players.find(q => q.id === id && !q.cpu);
        if (!p) return;
        io.to(p.id).emit('kicked');
        io.in(p.id).socketsLeave(roomId);
        wwRemovePlayer(roomId, p.id);
        socket.emit('hostToolMsg', `🚪 ${p.name}さんを部屋から外しました`);
    });

    socket.on('removeCPU', rid => {
        const room = rooms[rid];
        if (!room || room.host !== wwSid(socket)) return;
        const cpus = room.players.filter(p => p.cpu);
        if (!cpus.length) return;
        room.players = room.players.filter(p => p.id !== cpus[cpus.length - 1].id);
        broadcast(rid);
    });

    /* 役職プール更新 */
    socket.on('setRoles', ({ roomId, rolePool }) => {
        const room = rooms[roomId];
        if (!room || room.host !== wwSid(socket)) return;
        const sum = Object.values(rolePool || {}).reduce((t, n) => t + (+n || 0), 0);
        if (sum > wwMax(room)) return;   // 役職の合計は最大人数まで
        room.rolePool = Creator.clean(room, wwSid(socket), wwFilterLocked(room, rolePool), room.rolePool);   // 🔓 まだ解放されていない役職は入れない（👑 制作者は1人まで・実績100個の人だけ）
        if (Creator.inPool(room.rolePool)) broadcast(roomId);
        else if ((room.infoMode || 'full') === 'full') io.to(roomId).emit('rolesUpdated', { rolePool: room.rolePool, roleTotal: sum });
        else broadcast(roomId);
    });

    /* 👑 自分の実績の数を知らせる（制作者を「？？？」で見せるかどうか）／だれが制作者になるか（入れた本人だけ） */
    socket.on('myAch', ({ roomId, achN } = {}) => { const room = rooms[roomId], me = wwSid(socket); if (!room || !room.players.some(p => p.id === me && !p.quit)) return; const down = hostAchDown(room, me, achN); if ((Creator.setAch(room, me, achN) || down) && !room.started) broadcast(roomId); if (down && (down.oni || down.roles.length)) io.to(me).emit('achDown', down); });
    socket.on('setCreatorWho', ({ roomId, who } = {}) => { const room = rooms[roomId]; if (room && !room.started && Creator.setWho(room, wwSid(socket), who)) broadcast(roomId); });

    /* 🔓 ホストが移った時：新しいホストが、自分の実績の数を知らせる */
    socket.on('hostAch', ({ roomId, achN } = {}) => {
        const room = rooms[roomId];
        if (!room || room.host !== wwSid(socket)) return;
        if (hostAchUp(room, achN) && (!room.started || room._over)) broadcast(roomId);
    });
    socket.on('lw:hostAch', ({ roomId, achN } = {}) => {
        const room = lwRooms[roomId];
        if (!room || room.host !== lwSid(socket)) return;
        if (hostAchUp(room, achN) && (!room.started || room.phase === 'gameover')) io.to('lw:' + roomId).emit('lw:roomUpdate', { room: room.sanitize() });
    });

    /* 📋 いまの設定カードに出すデッキ名（ホストのみ・表示だけに使う） */
    socket.on('setDeckLabel', ({ roomId, label } = {}) => {
        const room = rooms[roomId];
        if (!room || room.host !== wwSid(socket) || room.started) return;
        room.deckLabel = cleanLabel(label);
        broadcast(roomId);
    });

    /* タイマー設定更新 */
    socket.on('setTimers', ({ roomId, timeConfig }) => {
        const room = rooms[roomId];
        if (!room || room.host !== wwSid(socket)) return;
        room.timeConfig = timeConfig;
        broadcast(roomId); // 全員に設定を共有
    });

    /* 投票の公開（ホストのみ）：'open' 記名投票 ／ 'count' 票数のみ（誰が誰に入れたかは送らない） */
    socket.on('setVoteMode', ({ roomId, voteMode }) => {
        const room = rooms[roomId];
        if (!room || room.host !== wwSid(socket)) return;
        room.voteMode = voteMode === 'count' ? 'count' : 'open';
        broadcast(roomId);
    });

    /* 🤫 仲間のチャット（ホストのみ）：'night' 夜だけ ／ 'always' いつでも */
    socket.on('setTeamChat', ({ roomId, teamChat } = {}) => {
        const room = rooms[roomId];
        if (!room || room.host !== wwSid(socket) || room.started) return;
        room.teamChat = teamChat === 'always' ? 'always' : 'night';
        broadcast(roomId);
    });

    /* 🎯 役職の決め方（ホストのみ）と、やりたい役職（本人だけ。ほかの人には送らない） */
    socket.on('setDealMode', ({ roomId, dealMode } = {}) => {
        const room = rooms[roomId];
        if (!room || room.host !== wwSid(socket) || room.started) return;
        room.dealMode = RoleWish.MODES.includes(dealMode) ? dealMode : 'random';
        broadcast(roomId);
    });
    socket.on('setWish', ({ roomId, role } = {}) => { const room = rooms[roomId]; if (room && !room.started) RoleWish.set(room, wwSid(socket), role); });
    socket.on('wishDone', ({ roomId, on } = {}) => { const room = rooms[roomId]; if (room) RoleWish.decide(room, wwSid(socket), on !== false); });
    socket.on('wishCancel', ({ roomId } = {}) => { const room = rooms[roomId]; if (room && room.host === wwSid(socket)) RoleWish.cancel(room, 'host'); });

    /* 💬 CPUのおしゃべり（ホストのみ）：'off' なし ／ 'normal' ふつう ／ 'many' 多め */
    socket.on('setCpuTalk', ({ roomId, cpuTalk } = {}) => {
        const room = rooms[roomId];
        if (!room || room.host !== wwSid(socket) || room.started) return;
        room.cpuTalk = CpuTalk.MODES.includes(cpuTalk) ? cpuTalk : 'normal';
        broadcast(roomId);
    });

    /* OP・ED（オープニング・エンディングのムービー）（ホストのみ）：あり／なし */
    socket.on('setEnding', ({ roomId, ending }) => {
        const room = rooms[roomId];
        if (!room || room.host !== wwSid(socket)) return;
        room.ending = ending !== false;
        broadcast(roomId);
    });

    /* 📜 役職の構成（ゲーム中・見せてよい分だけ） */
    socket.on('getCompo', ({ roomId } = {}, cb) => { if (typeof cb === 'function') cb(RoleList.view(rooms[roomId], wwSid(socket))); });

    socket.on('setInfoMode', ({ roomId, infoMode }) => {
        const room = rooms[roomId];
        if (!room || room.host !== wwSid(socket)) return;
        room.infoMode = RoleList.MODES.includes(infoMode) ? infoMode : 'full';
        broadcast(roomId);
    });

    /* ゲーム開始 */
    socket.on('startGame', (rid, crOk) => {
        const room = rooms[rid];
        if (!room || room.host !== wwSid(socket) || room.started || RoleWish.gating(room)) return;   // もう始まっている（「開始」の連打）
        wwStartGame(rid, socket, false, crOk === true);
    });

    /* ゲーム終了後：もう一度プレイ（ホストのみ。同じメンバー・同じ設定で役職を配り直して再開） */
    socket.on('rematch', (rid, crOk) => {
        const room = rooms[rid];
        if (!room || room.host !== wwSid(socket) || (room.started && !room._over) || RoleWish.gating(room)) return;
        const total = Object.values(room.rolePool || {}).reduce((t, n) => t + n, 0);
        if (total !== room.players.filter(p => !p.quit).length) {   // ゲームを抜けた人は、次の試合には入らない
            socket.emit('rematchError', 'メンバーの人数が変わったため、そのままでは再開できません。「ルームに戻る」から役職を設定し直してください');
            return;
        }
        if (Creator.inPool(room.rolePool) && crOk !== true) { socket.emit('mysteryWarn', { again: true }); return; }   // 👑 結果の画面を片付ける前に、警告を出す
        if (room._over) wwResetRoom(room);
        wwStartGame(rid, socket, false, true);
    });

    /* ゲーム終了後：ルームに戻る（押した人から順に。部屋・メンバー・設定はそのまま） */
    socket.on('backToRoom', rid => {
        const room = rooms[rid];
        if (!room || !room.players.some(p => p.id === wwSid(socket))) return;
        if (room._over) wwResetRoom(room);
        if (room.started) return;
        const me = room.players.find(p => p.id === wwSid(socket));
        socket.emit(room.host === wwSid(socket) ? 'roomCreated' : 'joinedRoom', { roomId: rid, room: sanitize(room, room.host === wwSid(socket), wwSid(socket)), back: true, myToken: me.token, myId: me.id, myName: me.name });
        broadcast(rid);
    });

    /* ゲームの途中で抜ける（本人は脱落＝突然死扱い。役職は公開しない） */
    socket.on('quitGame', rid => {
        const room = rooms[rid];
        const pid = wwSid(socket);
        const p = room && room.players.find(q => q.id === pid);
        if (!room || !p || !room.started || room._over) return;
        p.quit = true; p.alive = false; p.token = null; p.connected = false;
        const wasHost = room.host === pid;
        delete room.engine.votes[pid];
        socket.leave(rid); socket.leave(pid);   // 本人宛ての通知（仲間のチャットなど）も、もう届けない
        if (room.host === pid) { const n = room.players.find(q => !q.cpu && !q.quit && q.connected !== false) || room.players.find(q => !q.cpu && !q.quit); if (n) room.host = n.id; }
        io.to(rid).emit('playerQuit', { name: p.name, room: sanitize(room) });
        if (room.players.every(q => q.cpu || q.quit)) { room._over = true; clearRoomTimer(rid); delete rooms[rid]; return; }
        const winner = room.engine.checkWinner();
        if (winner) wwGameOver(rid, room, winner);
        else { wwSyncLeader(rid, wasHost); wwVoidVotes(rid, [p]); wwVoidNight(rid, p); wwQuitCheck(rid, room, pid); }
        if (wasHost) hostPassed(rid, 'hostPassed', room, p, 'quit');
    });

    /* ホスト：ゲームを中断して、全員をルーム（ロビー）に戻す */
    socket.on('abortGame', rid => {
        const room = rooms[rid];
        if (!room || room.host !== wwSid(socket) || !room.started) return;
        room._over = true;
        clearRoomTimer(rid);
        wwResetRoom(room);
        sendRoom(rid, 'gameAborted');
    });

    /* 切断からの復帰（再読み込み・通信の切断のあとに自動で送られてくる） */
    socket.on('rejoin', ({ roomId, token }) => {
        const room = rooms[roomId];
        const p = room && token && room.players.find(q => !q.cpu && q.token === token);
        if (!p) { socket.emit('rejoinFailed'); return; }
        wwAttach(socket, room, roomId, p);
    });

    /* ⏸ 一時停止・再開（進行役だけ） */
    socket.on('pause', ({ roomId } = {}) => wwPause(socket, roomId));
    socket.on('resume', ({ roomId } = {}) => { const r = rooms[roomId]; if (r && Leader.is(r, wwSid(socket))) Pause.resume(r); });
    socket.on('pauseSync', ({ roomId } = {}) => { const r = rooms[roomId]; if (r && r.started && r.players.some(p => p.id === wwSid(socket))) Pause.sync(r, socket); });
    socket.on('lw:pauseSync', ({ roomId } = {}) => { const r = lwRooms[roomId]; if (r && r.started && r.players.some(p => p.id === lwSid(socket))) Pause.sync(r, socket); });
    socket.on('lw:pause', ({ roomId } = {}) => lwPause(socket, roomId));
    socket.on('lw:resume', ({ roomId } = {}) => { const r = lwRooms[roomId]; if (r && Leader.is(r, lwSid(socket))) Pause.resume(r); });

    /* 時間延長：生きている人の過半数が押すと、そのフェーズに限り1回だけ +60秒 */
    socket.on('extendTime', rid => {
        const room = rooms[rid];
        if (!room || !['night', 'discuss', 'vote'].includes(room.subphase)) return;
        if (room.subphase === 'night' && room.engine.round === 1) return;   // 第1夜は延長なし
        const tm = room._tm;
        if (!tm || tm.extended || !roomTimers[rid]) return;
        const voters = wwExtendVoters(room);
        const pid = wwSid(socket);
        if (!voters.some(p => p.id === pid)) return;
        tm.votes.add(pid);
        const ids = new Set(voters.map(p => p.id));
        const count = [...tm.votes].filter(id => ids.has(id)).length;
        const need = Math.floor(voters.length / 2) + 1;
        if (count < need) { io.to(rid).emit('extendProgress', { count, need }); return; }
        tm.extended = true;
        clearTimeout(roomTimers[rid]);
        const remain = Math.max(0, tm.deadline - Date.now()) + WW_EXTEND_SEC * 1000;
        tm.deadline = Date.now() + remain;
        tm.total += WW_EXTEND_SEC;
        roomTimers[rid] = setTimeout(() => { delete roomTimers[rid]; room._tm = null; tm.cb(); }, remain);
        io.to(rid).emit('timeExtended', { seconds: WW_EXTEND_SEC, remainMs: remain });
    });

    /* 部屋から抜ける（タイトルに戻る時） */
    socket.on('leaveRoom', rid => { wwRemovePlayer(rid, wwSid(socket)); socket.leave(rid); });

    /* 結果ウィンドウの「確認しました」 */
    socket.on('resultAck', rid => {
        const room = rooms[rid];
        if (!room || room.subphase !== 'resultAck' || !room._ackVoters || !room._ackVoters.has(wwSid(socket))) return;
        room._ackSet.add(wwSid(socket));
        io.to(rid).emit('resultAckProgress', { done: room._ackSet.size, total: room._ackVoters.size });
        if (room._ackSet.size >= room._ackVoters.size && room._ackFinish) room._ackFinish();
    });

    /* オープニングを見終わった（スキップを含む） */
    socket.on('opDone', rid => {
        const room = rooms[rid];
        if (!room || room.subphase !== 'opening' || !room._opDone) return;
        const me = room.players.find(p => p.id === wwSid(socket));
        if (!me || me.cpu) return;
        room._opDone.add(me.id);
        const humans = room.players.filter(p => !p.cpu && p.connected !== false);
        if (humans.every(p => room._opDone.has(p.id))) wwOpeningDone(rid);
    });

    /* 役職確認ウィンドウの「確認しました」 */
    socket.on('roleAck', rid => {
        const room = rooms[rid];
        if (!room || room.subphase !== 'roleReveal' || !room._roleAck) return;
        const me = room.players.find(p => p.id === wwSid(socket));
        if (!me || me.cpu) return;
        room._roleAck.add(wwSid(socket));
        const total = room.players.filter(p => !p.cpu && !p.quit).length;
        io.to(rid).emit('roleAckProgress', { done: room._roleAck.size, total });
        if (room._roleAck.size >= total) wwRoleRevealDone(rid);
    });

    /* 夜の行動 */
    socket.on('nightAction', ({ roomId, targetId }) => {
        const room = rooms[roomId];
        if (!room) return;
        const me = room.players.find(p => p.id === wwSid(socket));
        if (!me || !me.alive) return;
        if (room.subphase !== 'night') return; // 夜以外（切り替え中など）は受け付けない
        // 占いは結果の演出がすぐ出るので、残り5秒を切ったら受け付けない
        if ((me.role === 'seer' || me.role === 'creator') && fxLate(room)) { wwPriv(room, me.id, 'abilityClosed', { role: me.role }); return; }
        const ok = room.engine.nightAction(me.role, targetId, wwSid(socket));
         // 占い師：成功時のみ結果を返す（2回目以降は無視）
        if (me.role === 'seer' && ok) {
            const res = room.engine.getSeerResult(targetId);
            if (res) {
                res.night = room.engine.round;   // 結果メモに「○夜目」と出す
                const sm = memoOf(room, me.id); (sm.seer = sm.seer || {})[targetId] = res;
                wwPriv(room, wwSid(socket), 'seerResult', res);
            }
        }
        // 👑 千里眼：本当の役職がそのまま分かる（大狼も見破る）。見られた人には知らせない
        if (me.role === 'creator' && ok) {
            const t = room.players.find(p => p.id === targetId), r = ri(t.role);
            const res = { targetId, name: t.name, role: t.role, roleName: r.name, roleIcon: r.icon, team: r.team, night: room.engine.round };
            const sm = memoOf(room, me.id); (sm.sight = sm.sight || {})[targetId] = res;
            wwPriv(room, me.id, 'sightResult', res);
        }
         // 人狼系：仲間（人間）にタリーと「誰を狙ったか」のログを通知
        if (ok && isWolfRole(me.role) && room.engine.round > 1) {
            const target = room.players.find(p => p.id === targetId);
            if (target) { broadcastWolfTally(room, roomId); notifyWolfTargetChange(room, me, target); room._cpuFollow = null; wwCpuFollowWolf(room, roomId, target); CpuTalk.onFollow(wwTalk(room, roomId), me, target); }
        }
        // 🦇 吸血鬼：仲間に「誰を噛もうとしているか」を知らせる
        if (ok && me.role === 'vampire') {
            const target = room.players.find(p => p.id === targetId);
            if (target) { notifyVampTargetChange(room, me, target); wwCpuYieldBite(room, me, targetId); }
        }
    });

    /* 騎士の断罪 */
    socket.on('knightAccuse', ({ roomId, targetId }) => {
        const room = rooms[roomId];
        if (!room) return;
        const me = room.players.find(p => p.id === wwSid(socket));
        if (!me || me.role !== 'knight' || !me.alive) return;
        if (room._over || room.subphase === 'ending') return; // 勝負が決まって終了演出を待っている間は受け付けない
        // 断罪は演出がすぐ出るので、残り5秒を切ったら受け付けない
        if (fxLate(room)) { wwPriv(room, me.id, 'abilityClosed', { role: 'knight' }); return; }
        if (!wwKnightAccuse(room, roomId, me, targetId)) socket.emit('errorMessage', '断罪はすでに使用済みです');
    });

    /* 投票 */
    socket.on('vote', ({ roomId, targetId, n, save }) => {
        const room = rooms[roomId];
        if (!room) return;
        const me = room.players.find(p => p.id === wwSid(socket));
        if (!me || !me.alive) return;
        if (room.subphase !== 'vote') return; // 投票フェーズ以外は無効
        if (targetId) {   // targetId なし ＝ 投票をスキップ
            const t = room.players.find(p => p.id === targetId);
            if (!t || !t.alive) return;
        }
        // 👑 制作者：使う票の数を選べる・「投票しないで、ためる」もできる（ためた時も「投票した人」に数えるので、だれにも分からない）
        if (me.role === 'creator') { room.engine.creatorVote(me.id, save === true ? GameEngine.SAVE : targetId || null, targetId && save !== true ? n : 1); wwCreatorSend(room); }
        else room.engine.vote(wwSid(socket), targetId || null);

        const castCount  = Object.keys(room.engine.votes).length;
        const aliveCount = room.players.filter(p => p.alive).length;
        // 誰が誰に入れたかは隠す。合計票数のみ送信
        io.to(roomId).emit('voteUpdate', { cast: castCount, total: aliveCount });
    });

    /* ホストによる手動フェーズ終了 */
    socket.on('finishNight',   rid => { const r = rooms[rid]; if (r && Leader.is(r, wwSid(socket)) && r.subphase === 'night')   wwNightEnd(rid); });
    /* 🧪 薬師：夜明け前に薬を使う */
    socket.on('usePotion', rid => { const r = rooms[rid]; if (!r || r.subphase !== 'dawn') return; const me = r.players.find(p => p.id === wwSid(socket)); if (me && me.alive && me.role === 'apothecary') wwUsePotion(r, rid, me); });
    socket.on('finishDiscuss', rid => { const r = rooms[rid]; if (r && Leader.is(r, wwSid(socket)) && r.subphase === 'discuss') wwCountdown(rid, 'vote', () => phaseVote(rid)); });
    socket.on('finishVote',    rid => { const r = rooms[rid]; if (r && Leader.is(r, wwSid(socket)) && r.subphase === 'vote')    phaseFinishVote(rid); });

    /* チャット */
    socket.on('chat', ({ roomId, message, team } = {}) => {
        const room = rooms[roomId];
        if (!room) return;
        const me = room.players.find(p => p.id === wwSid(socket));
        if (!me || !me.alive) return;
        message = cleanChat(message);                       // ✏️ 100文字まで・改行なし
        if (!message || !chatAllowed(me)) return;           // ✏️ 空・連続投稿は送らない
        const nightChat = room.subphase === 'night' || room.subphase === 'dawn' || (room.subphase === 'transition' && ['night', 'dawn'].includes(room._wwFrom));
        if (nightChat) {
            wwTeamSay(room, me, message);
            if (room.subphase === 'night') CpuTalk.onTeam(wwTalk(room, roomId), me, message);   // 💬 仲間のCPUが返事をする・狙いを合わせる
        } else if (team) {
            // 昼に「仲間だけ」のつもりで送られた発言：設定が「いつでも」の時だけ仲間に届ける。だめな時も、決して全員には流さない
            if (room.teamChat === 'always' && ['discuss', 'vote'].includes(room.subphase)) { wwTeamSay(room, me, message); CpuTalk.onTeam(wwTalk(room, roomId), me, message); }
            else socket.emit('teamChatClosed', { message });
        } else {
            io.to(roomId).emit('chat', { name: me.name, message, isWolfChat: false });
            const heard = ['discuss', 'vote'].includes(room.subphase) && me.alive && room.players.some(isEnma) ? Enma.hear(room, me, message, room.engine.round) : null;   // 閻魔：人間の名乗りと結果を、推理に入れる
            if (heard && heard.lie) CpuTalk.onCaught(wwTalk(room, roomId), me);
            else if (['discuss', 'vote'].includes(room.subphase)) CpuTalk.onHuman(wwTalk(room, roomId), me, message);   // 💬 CPUが返事をする
        }
    });

    /* 観戦チャット（死亡者専用 → 生存者には一切届かない） */
    socket.on('specChat', ({ roomId, message } = {}) => {
        const room = rooms[roomId];
        if (!room) return;
        const me = room.players.find(p => p.id === wwSid(socket));
        if (!me || me.alive) return; // 生存者は無視
        const msg = cleanChat(message);                     // ✏️ 100文字まで・改行なし
        if (!msg || !chatAllowed(me)) return;               // ✏️ 空・連続投稿は送らない
        room.players
            .filter(p => !p.alive && !p.cpu)  // 死亡した人間プレイヤーのみに配信
            .forEach(p => io.to(p.id).emit('specChatMsg', { name: me.name, message: msg }));
    });

    /* ----------------------------------------------------------------
       🎲  LIFE WOLF ハンドラ
    ---------------------------------------------------------------- */

    /* ルーム作成 */
    socket.on('lw:createRoom', ({ name, avatar, unlimited, achN } = {}) => {
        name = cleanName(name);
        if (!name) { socket.emit('lw:error', { message: `名前を入力してください（${NAME_MAX}文字まで）` }); return; }
        if (inRoom(lwRooms, lwSid(socket))) return;   // 「部屋を作る」の連打：2つ目は作らない
        socket.join(lwSid(socket));
        const roomId = lwGenId();
        const room   = new LifeWolfRoom(roomId, lwSid(socket));
        room.ownerId = lwSid(socket);
        room.hostAch = cleanAchN(achN);   // 🔓 ホストの解除した実績の数（実績で解放される役職に使う）
        if (unlimited) { room.unlimited = true; room.maxPlayers = LW_MAX_UNLIMITED; }   // ♾️ 合言葉「人数制限解除」
        room.elimination = 'elim';
        room.addPlayer(lwSid(socket), name);
        room.players[0].avatar = cleanAvatar(avatar);
        Creator.setAch(room, lwSid(socket), room.hostAch);
        lwRooms[roomId] = room;
        socket.join('lw:' + roomId);
        socket.emit('lw:roomCreated', { roomId, room: room.sanitize(), myToken: room.players[0].token });
    });

    /* ルーム参加 */
    socket.on('lw:joinRoom', ({ name, roomId, avatar, achN } = {}) => {
        name = cleanName(name);
        if (!name) { socket.emit('lw:error', { message: `名前を入力してください（${NAME_MAX}文字まで）` }); return; }
        const room = lwRooms[roomId];
        if (!room)                    { socket.emit('lw:error', { message: '部屋が見つかりません' }); return; }
        if (inRoom({ room }, lwSid(socket))) return;   // 「参加する」の連打：もう入っている
        socket.join(lwSid(socket));
        if (room.started) {
            // ゲーム中：切断中のプレイヤーと同じ名前なら、その人として復帰させる
            const back = room.players.find(p => !p.cpu && !p.quit && p.name === (name || '').trim() && p.connected === false);
            if (back) { if (avatar !== undefined) back.avatar = cleanAvatar(avatar); lwAttach(socket, room, roomId, back); return; }
            if (room.players.some(p => p.quit && p.name === name)) { socket.emit('lw:error', { message: QUIT_MSG }); return; }
            socket.emit('lw:error', { message: 'すでに開始されています（切断したプレイヤーは同じ名前で入ると復帰できます）' }); return;
        }
        if (room.players.length >= (room.maxPlayers || 8)) { socket.emit('lw:error', { message: `満員です（最大${room.maxPlayers || 8}人）` }); return; }
        if (RoleWish.gating(room)) { socket.emit('lw:error', { message: 'ゲームが始まるところなので、今は入れません' }); return; }
        const trimmedName = (name || '').trim();
        if (room.players.find(p => p.name === trimmedName)) {
            socket.emit('lw:error', { message: 'その名前はすでに使われています' }); return;
        }
        room.addPlayer(lwSid(socket), name);
        room.players[room.players.length - 1].avatar = cleanAvatar(avatar);
        Creator.setAch(room, lwSid(socket), achN);
        socket.join('lw:' + roomId);
        socket.emit('lw:roomJoined', { roomId, room: room.sanitize(), myToken: room.players[room.players.length - 1].token });
        socket.to('lw:' + roomId).emit('lw:roomUpdate', { room: room.sanitize() });
    });

    /* CPU追加 / 削除 */
    socket.on('lw:addCpu', ({ roomId, level }) => {
        const room = lwRooms[roomId];
        if (!room || room.host !== lwSid(socket) || room.started) return;
        if (room.players.length >= (room.maxPlayers || 8)) { socket.emit('lw:error', { message: `満員です（最大${room.maxPlayers || 8}人）` }); return; }
        // 人の名前とかぶらない「CPU番号」を選ぶ（人が「CPU1」と名乗っていても同じ名前にならないように）
        const used = new Set(room.players.map(p => p.name));
        let n = room.players.filter(p => p.cpu).length + 1;
        while (used.has('CPU' + n)) n++;
        const cid = 'cpu_' + uuidv4();
        room.addPlayer(cid, 'CPU' + n, true);
        const cp = room.players.find(p => p.id === cid);
        if (cp) cp.cpuLevel = ['oni', 'enma'].includes(level) ? ((room.hostAch || 0) >= ONI_NEED ? level : 'hard') : ['easy', 'normal', 'hard'].includes(level) ? level : 'normal';   // CPUの強さ（👹 鬼は、実績100個以上のホストだけ）
        const note = cp && oneOni(room, cp.cpuLevel); if (note) io.to(lwSid(socket)).emit('cpuNote', { text: note });
        io.to('lw:' + roomId).emit('lw:roomUpdate', { room: room.sanitize() });
    });
    /* 👑 待合室：ホストを、選んだ人に渡す／🚪 選んだ人を部屋から外す（ホストのみ・ゲーム中はできない） */
    socket.on('lw:giveHost', ({ roomId, id } = {}) => {
        const room = lwRooms[roomId], me = lwSid(socket);
        if (!room || room.host !== me || room.started || id === me) return;
        const p = room.players.find(q => q.id === id && !q.cpu);
        if (!p) return;
        if (p.connected === false) { socket.emit('hostToolMsg', `📴 ${p.name}さんは、いま接続が切れています`); return; }
        const prev = room.players.find(q => q.id === me);
        room.host = p.id;
        io.to('lw:' + roomId).emit('lw:roomUpdate', { room: room.sanitize() });
        hostPassed('lw:' + roomId, 'lw:hostPassed', room, prev, 'gave');
    });
    socket.on('lw:kickPlayer', ({ roomId, id } = {}) => {
        const room = lwRooms[roomId], me = lwSid(socket);
        if (!room || room.host !== me || room.started || id === me) return;
        const p = room.players.find(q => q.id === id && !q.cpu);
        if (!p) return;
        io.to(p.id).emit('lw:kicked');
        io.in(p.id).socketsLeave('lw:' + roomId);
        lwRemovePlayerById(roomId, p.id);
        socket.emit('hostToolMsg', `🚪 ${p.name}さんを部屋から外しました`);
    });

    socket.on('lw:removeCpu', ({ roomId }) => {
        const room = lwRooms[roomId];
        if (!room || room.host !== lwSid(socket) || room.started) return;
        const cpus = room.players.filter(p => p.cpu);
        if (cpus.length === 0) return;
        room.players = room.players.filter(p => p.id !== cpus[cpus.length - 1].id);
        io.to('lw:' + roomId).emit('lw:roomUpdate', { room: room.sanitize() });
    });

    /* 脱落設定変更（ホストのみ・ルーム画面で変更） */
    socket.on('lw:setElimination', ({ roomId, elimination }) => {
        const room = lwRooms[roomId];
        if (!room || room.host !== lwSid(socket) || room.started) return;
        if (elimination !== 'elim' && elimination !== 'survive') return;
        room.elimination = elimination;
        io.to('lw:' + roomId).emit('lw:roomUpdate', { room: room.sanitize() });
    });

    /* 📋 いまの設定カード（ホストのみ・表示だけに使う）：役職の人数・CT・奪う割合・デッキ名。実際の設定は lw:startGame で届いたものを使う */
    socket.on('lw:setLobbyInfo', ({ roomId, info } = {}) => {
        const room = lwRooms[roomId];
        if (!room || room.host !== lwSid(socket) || room.started || !info || typeof info !== 'object') return;
        const nums = (o, max) => { const r = {}; if (o && typeof o === 'object') Object.keys(LW_ROLES).forEach(k => { const v = Math.floor(+o[k]); if (Object.prototype.hasOwnProperty.call(o, k) && v >= 0) r[k] = Math.min(max, v); }); return r; };
        const pool = nums(info.rolePool, 200); if (info.rolePool && +info.rolePool[Creator.MASK] > 0) pool[Creator.MASK] = 1;
        room.lobbyInfo = { rolePool: lwCreatorClean(room, room.host, pool, (room.lobbyInfo || {}).rolePool), ct: lwCreatorCt(room, room.host, nums(info.ct, 5), true), stealPct: Math.min(40, Math.max(5, Math.floor(+info.stealPct) || 10)), label: cleanLabel(info.label) };
        if (!Creator.inPool(room.lobbyInfo.rolePool)) delete room.lobbyInfo.ct[Creator.ID];   // 👑 外したら、CTの設定も残さない
        socket.to('lw:' + roomId).emit('lw:roomUpdate', { room: room.sanitize() });
        lwCreatorMine(room);
    });
    /* 👑 自分の実績の数（制作者を入れられるか・構成を本当の名前で見られるか）／だれが制作者になるか（入れた本人だけ） */
    socket.on('lw:myAch', ({ roomId, achN } = {}) => { const room = lwRooms[roomId], me = lwSid(socket); if (!room || !room.players.some(p => p.id === me && !p.quit)) return; const down = hostAchDown(room, me, achN); Creator.setAch(room, me, achN); if (!down) return; if (down.oni || down.roles.length) io.to(me).emit('lw:achDown', down); io.to('lw:' + roomId).emit('lw:roomUpdate', { room: room.sanitize() }); });   // 先に achDown（🔒に戻った役職が0人にされる前に、市民へ変える）
    socket.on('lw:setCreatorWho', ({ roomId, who } = {}) => { const room = lwRooms[roomId]; if (room && !room.started && Creator.setWho(room, lwSid(socket), who)) lwCreatorMine(room); });

    /* OP・ED（オープニング・エンディングのムービー）（ホストのみ）：あり／なし */
    socket.on('lw:setEnding', ({ roomId, ending }) => {
        const room = lwRooms[roomId];
        if (!room || room.host !== lwSid(socket) || room.started) return;
        room.ending = ending !== false;
        io.to('lw:' + roomId).emit('lw:roomUpdate', { room: room.sanitize() });
    });

    /* 投票の公開（ホストのみ）：'open' 記名投票 ／ 'count' 票数のみ */
    socket.on('lw:setVoteMode', ({ roomId, voteMode }) => {
        const room = lwRooms[roomId];
        if (!room || room.host !== lwSid(socket) || room.started) return;
        room.voteMode = voteMode === 'count' ? 'count' : 'open';
        io.to('lw:' + roomId).emit('lw:roomUpdate', { room: room.sanitize() });
    });

    /* 🎯 役職の決め方（ホストのみ）と、やりたい役職（本人だけ。ほかの人には送らない） */
    /* 📋 役職の見せ方（ホストのみ）：役職と人数／陣営ごとの人数だけ／非表示 */
    socket.on('lw:setInfoMode', ({ roomId, infoMode } = {}) => {
        const room = lwRooms[roomId];
        if (!room || room.host !== lwSid(socket) || room.started) return;
        room.infoMode = RoleList.MODES.includes(infoMode) ? infoMode : 'full';
        io.to('lw:' + roomId).emit('lw:roomUpdate', { room: room.sanitize() });
    });
    /* 隠している部屋では、みんなに送る情報に役職の構成が入っていない → 新しいホスト・再読み込みしたホストは、ここで受け取る */
    socket.on('lw:getLobbyInfo', ({ roomId } = {}, cb) => { const room = lwRooms[roomId]; if (typeof cb === 'function') cb(room && room.host === lwSid(socket) && room.lobbyInfo ? Object.assign({}, room.lobbyInfo, { rolePool: Creator.mask(room, lwSid(socket), room.lobbyInfo.rolePool), ct: lwCreatorCt(room, lwSid(socket), room.lobbyInfo.ct, false) }) : null); });
    /* 📜 役職の構成（ゲーム中・見せてよい分だけ） */
    socket.on('lw:getCompo', ({ roomId } = {}, cb) => { if (typeof cb === 'function') cb(RoleList.view(lwRooms[roomId], lwSid(socket))); });

    socket.on('lw:setDealMode', ({ roomId, dealMode } = {}) => {
        const room = lwRooms[roomId];
        if (!room || room.host !== lwSid(socket) || room.started) return;
        room.dealMode = RoleWish.MODES.includes(dealMode) ? dealMode : 'random';
        io.to('lw:' + roomId).emit('lw:roomUpdate', { room: room.sanitize() });
    });
    socket.on('lw:setWish', ({ roomId, role } = {}) => { const room = lwRooms[roomId]; if (room && !room.started) RoleWish.set(room, lwSid(socket), role); });
    socket.on('lw:wishDone', ({ roomId, on } = {}) => { const room = lwRooms[roomId]; if (room) RoleWish.decide(room, lwSid(socket), on !== false); });
    socket.on('lw:wishCancel', ({ roomId } = {}) => { const room = lwRooms[roomId]; if (room && room.host === lwSid(socket)) RoleWish.cancel(room, 'host'); });

    /* 💬 CPUのおしゃべり（ホストのみ） */
    socket.on('lw:setCpuTalk', ({ roomId, cpuTalk } = {}) => {
        const room = lwRooms[roomId];
        if (!room || room.host !== lwSid(socket) || room.started) return;
        room.cpuTalk = CpuTalk.MODES.includes(cpuTalk) ? cpuTalk : 'normal';
        io.to('lw:' + roomId).emit('lw:roomUpdate', { room: room.sanitize() });
    });

    /* 🤫 仲間のチャット（ホストのみ）：'night' 人狼行動フェーズだけ ／ 'always' いつでも */
    socket.on('lw:setTeamChat', ({ roomId, teamChat } = {}) => {
        const room = lwRooms[roomId];
        if (!room || room.host !== lwSid(socket) || room.started) return;
        room.teamChat = teamChat === 'always' ? 'always' : 'night';
        io.to('lw:' + roomId).emit('lw:roomUpdate', { room: room.sanitize() });
    });

    /* タイムリミット設定 */
    socket.on('lw:setTimers', ({ roomId, timeConfig }) => {
        const room = lwRooms[roomId];
        if (!room || room.host !== lwSid(socket) || room.started) return;
        room.lwTimeConfig = {
            ability : lwParseSeconds(timeConfig.ability, 60),
            council : lwParseSeconds(timeConfig.council, 90),
            vote    : lwParseSeconds(timeConfig.vote,    60),
            wolf    : lwParseSeconds(timeConfig.wolf,    60),
        };
        io.to('lw:' + roomId).emit('lw:roomUpdate', { room: room.sanitize() });
    });

    /* 最大ラウンド数設定（ホストのみ・ルーム画面で変更、3〜30） */
    socket.on('lw:setRounds', ({ roomId, maxRounds }) => {
        const room = lwRooms[roomId];
        if (!room || room.host !== lwSid(socket) || room.started) return;
        room.maxRounds = lwParseMaxRounds(maxRounds, room.maxRounds);
        io.to('lw:' + roomId).emit('lw:roomUpdate', { room: room.sanitize() });
    });

    /* ゲーム開始 */
    socket.on('lw:startGame', (params) => {
        const room = lwRooms[params && params.roomId];
        if (!room || room.host !== lwSid(socket) || room.started || RoleWish.gating(room)) return;   // もう始まっている（「開始」の連打）
        lwStartGame(socket, room, params.roomId, params);
    });

    /* ゲーム終了後：もう一度プレイ（ホストのみ）。メンバーとルール設定はそのまま、ゲーム内のデータだけ初期化して再開 */
    socket.on('lw:rematch', ({ roomId, crOk }) => {
        const room = lwRooms[roomId];
        if (!room || room.host !== lwSid(socket) || !room._lastStart || RoleWish.gating(room)) return;
        if (room.phase !== 'gameover' && room.phase !== 'lobby') return;
        const poolTotal = Object.values(room._lastStart.rolePool || {}).reduce((t, n) => t + (n || 0), 0);
        if (poolTotal > 0 && poolTotal !== room.players.filter(p => !p.quit).length) {   // ゲームを抜けた人は、次の試合には入らない
            socket.emit('lw:rematchError', { message: 'メンバーの人数が変わったため、そのままでは再開できません。「ルームに戻る」から役職を設定し直してください' });
            return;
        }
        if (Creator.inPool(room._lastStart.rolePool) && crOk !== true) { socket.emit('lw:mysteryWarn', { again: true }); return; }   // 👑 始める前に、必ず警告を出す
        if (room.phase === 'gameover') room.resetForNewGame();
        lwStartGame(socket, room, roomId, Object.assign({}, room._lastStart, { crOk: true }));
    });

    /* ゲーム終了後：ルームに戻る（押した人から順に。部屋・メンバー・設定は保存したまま） */
    socket.on('lw:backToRoom', ({ roomId }) => {
        const room = lwRooms[roomId];
        if (!room || !room.players.some(p => p.id === lwSid(socket))) return;
        if (room.phase === 'gameover') {
            room.resetForNewGame();
            if (!room.players.some(p => p.id === room.host)) { const n = room.players.find(p => !p.cpu); if (n) room.host = n.id; }
            io.to('lw:' + roomId).emit('lw:roomUpdate', { room: room.sanitize() });
        }
        if (room.phase !== 'lobby') return;
        socket.emit('lw:returnedToRoom', { roomId, room: room.sanitize(), isHost: room.host === lwSid(socket) });
        lwCreatorMine(room);
    });

    /* 結果ウィンドウの「確認しました」 */
    socket.on('lw:resultAck', ({ roomId }) => {
        const room = lwRooms[roomId];
        if (!room || room.phase !== 'resultAck' || !room._ackVoters || !room._ackVoters.has(lwSid(socket))) return;
        room._ackSet.add(lwSid(socket));
        io.to('lw:' + roomId).emit('lw:resultAckProgress', { done: room._ackSet.size, total: room._ackVoters.size });
        if (room._ackSet.size >= room._ackVoters.size && room._ackFinish) room._ackFinish();
    });

    /* ゲームの途中で抜ける（脱落あり＝脱落扱い／脱落なし＝以後の手番なし。役職は公開しない） */
    socket.on('lw:quitGame', ({ roomId }) => {
        const room = lwRooms[roomId];
        const pid = lwSid(socket);
        const p = room && room.players.find(q => q.id === pid);
        if (!room || !p || !room.started || room.phase === 'gameover') return;
        p.quit = true; p.token = null; p.connected = false;
        const wasHost = room.host === pid;
        if (room.elimination !== 'survive') p.alive = false;
        if (room.votes) delete room.votes[pid];
        socket.leave('lw:' + roomId); socket.leave(pid);   // 本人宛ての通知（仲間のチャットなど）も、もう届けない
        if (room.host === pid) { const n = room.players.find(q => !q.cpu && !q.quit && q.connected !== false) || room.players.find(q => !q.cpu && !q.quit); if (n) room.host = n.id; }
        io.to('lw:' + roomId).emit('lw:playerQuit', { name: p.name, room: room.sanitize() });
        if (room.players.every(q => q.cpu || q.quit)) {
            Pause.drop(room);
            ['_eventTimer', '_shopTimer', '_abilityTimer', '_councilTimer', '_voteTimer', '_wolfTimer', '_roleRevealTimer', '_opTimer', '_ackTimer'].forEach(k => { if (room[k]) clearTimeout(room[k]); });
            room.phase = 'gameover'; delete lwRooms[roomId]; return;
        }
        const over = lwCheckWinner(room, roomId);
        if (!over) lwSyncLeader(room, roomId, wasHost);
        if (wasHost) hostPassed('lw:' + roomId, 'lw:hostPassed', room, p, 'quit');
        if (over) return;
        lwVoidVotes(room, roomId, p);
        lwVoidTargets(room, roomId, p);
        lwQuitCheck(room, roomId, pid);
        if (room.phase === 'shop') lwCheckShopDone(room, roomId); // 残りの全員が買い物を終えていれば閉店
        // 抜けた人の手番中だったら、少し待って自動で進める
        lwAutoRollIfOffline(room, roomId, p, 1500);
    });

    /* ホスト：ゲームを中断して、全員をルームに戻す（メンバー・設定はそのまま） */
    socket.on('lw:abortGame', ({ roomId }) => {
        const room = lwRooms[roomId];
        if (!room || room.host !== lwSid(socket) || !room.started) return;
        Pause.drop(room);
        ['_eventTimer', '_shopTimer', '_abilityTimer', '_councilTimer', '_voteTimer', '_wolfTimer', '_roleRevealTimer', '_opTimer', '_ackTimer'].forEach(k => { if (room[k]) clearTimeout(room[k]); });
        room.resetForNewGame();
        if (!room.players.some(p => p.id === room.host)) { const n = room.players.find(p => !p.cpu); if (n) room.host = n.id; }
        io.to('lw:' + roomId).emit('lw:returnedToRoom', { roomId, room: room.sanitize(), aborted: true });
    });

    /* 切断からの復帰（ページの再読み込み・通信の切断後に自動で送られてくる） */
    socket.on('lw:rejoin', ({ roomId, token }) => {
        const room = lwRooms[roomId];
        const p = room && token && room.players.find(q => !q.cpu && q.token === token);
        if (!p) { socket.emit('lw:rejoinFailed', {}); return; }
        lwAttach(socket, room, roomId, p);
    });

    /* 部屋から抜ける（タイトルに戻る時） */
    socket.on('lw:leaveRoom', ({ roomId }) => { lwRemovePlayer(socket, roomId); });

    /* オープニングを見終わった（スキップを含む） */
    socket.on('lw:opDone', ({ roomId }) => {
        const room = lwRooms[roomId];
        if (!room || room.phase !== 'opening' || !room._opDone) return;
        const me = room.players.find(p => p.id === lwSid(socket));
        if (!me || me.cpu) return;
        room._opDone.add(me.id);
        const humans = room.players.filter(p => !p.cpu && p.connected !== false);
        if (humans.every(p => room._opDone.has(p.id))) lwOpeningDone(room, roomId);
    });

    /* 役職確認ボタン */
    socket.on('lw:roleConfirm', ({ roomId }) => {
        const room = lwRooms[roomId];
        if (!room || room.phase !== 'roleReveal') return;
        const me = room.players.find(p => p.id === lwSid(socket));
        if (!me || me.cpu || me.quit) return;
        room._roleConfirmed.add(me.id);
        const humanCount = room.players.filter(p => !p.cpu && !p.quit).length;
        // 全員確認したら即開始
        if (room._roleConfirmed.size >= humanCount) {
            lwRoleRevealDone(room, roomId);
        } else {
            // 途中経過を全員に通知
            io.to('lw:' + roomId).emit('lw:roleRevealProgress', {
                confirmed : room._roleConfirmed.size,
                total     : humanCount,
            });
        }
    });

    /* サイコロを振る */
    socket.on('lw:rollDice', ({ roomId }) => {
        const room = lwRooms[roomId];
        if (!room || !room.started) return;
        const cur = room.currentPlayer();
        if (!cur || cur.id !== lwSid(socket) || room.phase !== 'rolling') return;
        lwProcessTurn(room, roomId, lwSid(socket));
    });

    /* イベント確認 */
    socket.on('lw:eventAck', ({ roomId }) => {
        const room = lwRooms[roomId];
        if (!room) return;
        if (room.phase !== 'event') return;   // イベント中だけ（連打で、ラッキーマスの振り直しや次の手番を飛ばさないように）
        const cur = room.currentPlayer();
        if (!cur || cur.id !== lwSid(socket)) return;
        if (room._eventTimer) { clearTimeout(room._eventTimer); room._eventTimer = null; }
        lwAdvanceTurn(room, roomId);
    });

    /* 能力使用（対象の選択・変更） */
    socket.on('lw:useAbility', ({ roomId, targetId }) => {
        const room = lwRooms[roomId];
        if (!room || room.phase !== 'ability') return;
        lwQueueAbility(room, roomId, lwSid(socket), targetId);
    });

    /* 時間延長：過半数が押すと、そのフェーズに限り1回だけ +60秒 */
    socket.on('lw:extendTime', ({ roomId }) => {
        const room = lwRooms[roomId];
        if (!room) return;
        const key = LW_EXTEND_PHASE_KEY[room.phase];
        const tm = room._tm;
        if (!key || !tm || tm.key !== key || !room[key] || tm.extended) return;
        const voters = lwExtendVoters(room);
        if (!voters.some(p => p.id === lwSid(socket))) return;
        tm.votes.add(lwSid(socket));
        const ids = new Set(voters.map(p => p.id));
        const count = [...tm.votes].filter(id => ids.has(id)).length;
        const need = Math.floor(voters.length / 2) + 1;
        const targets = room.phase === 'wolfAction' ? voters.map(p => p.id) : null;
        if (count < need) {
            if (targets) targets.forEach(id => io.to(id).emit('lw:extendProgress', { count, need }));
            else io.to('lw:' + roomId).emit('lw:extendProgress', { count, need });
            return;
        }
        // 成立：残り時間に +60秒
        tm.extended = true;
        clearTimeout(room[key]);
        const remain = Math.max(0, tm.deadline - Date.now()) + LW_EXTEND_SEC * 1000;
        tm.deadline = Date.now() + remain;
        room[key] = setTimeout(() => { room[key] = null; tm.cb(); }, remain);
        io.to('lw:' + roomId).emit('lw:timeExtended', { seconds: LW_EXTEND_SEC, phase: room.phase }); // 人狼行動フェーズでも全員のタイマーを延ばす
    });

    /* ショップタイム：「買い物を終える」。全員（人間・活動中）が押したら能力フェーズを早期終了 */
    socket.on('lw:shopDone', ({ roomId }) => {
        const room = lwRooms[roomId];
        if (!room || room.phase !== 'shop' || !room._shopDone) return;
        const me = room.players.find(p => p.id === lwSid(socket));
        if (!me || me.cpu || !room.isActive(me)) return;
        room._shopDone.add(lwSid(socket));
        lwCheckShopDone(room, roomId);
    });

    /* ショップ：アイテム購入（ショップフェーズ中のみ。持ち物バッグに追加されるだけで効果はまだ発動しない。誰が何を買ったかは非公開） */
    socket.on('lw:buyItem', ({ roomId, itemId }) => {
        const room = lwRooms[roomId];
        if (!room || room.phase !== 'shop') return;
        const result = room.buyItem(lwSid(socket), itemId);
        socket.emit('lw:itemResult', result);
    });

    /* 持ち物バッグ：アイテムを使用して効果を発動（進行中のフェーズならいつでも可。結果は使用者にのみ通知） */
    socket.on('lw:useItem', ({ roomId, itemId, targetId }) => {
        const room = lwRooms[roomId];
        if (!room) return;
        // 使えるフェーズはアイテムごとに決まっている（判定は useItem の中）。
        // 使うと演出が出るので、フェーズの残り5秒を切ったら受け付けない（カウントダウンと重ならないように）
        if (fxLate(room) && LW_ITEMS[itemId] && !LW_ITEMS[itemId].passive) { socket.emit('lw:itemResult', { error: 'closing', itemId }); return; }
        lwUseItem(room, roomId, lwSid(socket), itemId, targetId);
    });

    /* 弁護士：投票フェーズ中の護衛選択 */
    socket.on('lw:useVoteGuard', ({ roomId, targetId }) => {
        const room = lwRooms[roomId];
        if (!room || room.phase !== 'voting') return;
        lwQueueVoteGuard(room, roomId, lwSid(socket), targetId);
    });
    socket.on('lw:skipVoteGuard', ({ roomId }) => {
        const room = lwRooms[roomId];
        if (!room || room.phase !== 'voting') return;
        lwSkipVoteGuard(room, roomId, lwSid(socket));
    });

    /* 人狼行動フェーズ：人狼/ギャンブラーの攻撃、警備員の護衛 */
    socket.on('lw:useWolfAbility', ({ roomId, targetId }) => {
        const room = lwRooms[roomId];
        if (!room || room.phase !== 'wolfAction') return;
        lwQueueWolfAbility(room, roomId, lwSid(socket), targetId);
        const me = room.players.find(p => p.id === lwSid(socket)), x = room.players.find(p => p.id === targetId);
        if (room.elimination === 'elim' && me && x && lwIsHunter(room, me) && (room._wolfQueue || {})[me.id] === x.id) CpuTalkLW.onFollow(lwTalk(room, roomId), me, x);   // 💬 合わせたCPUの返事
    });
    socket.on('lw:skipWolfAbility', ({ roomId }) => {
        const room = lwRooms[roomId];
        if (!room || room.phase !== 'wolfAction') return;
        lwSkipWolfAbility(room, roomId, lwSid(socket));
    });

    /* 能力スキップ（対象選択の解除） */
    socket.on('lw:skipAbility', ({ roomId }) => {
        const room = lwRooms[roomId];
        if (!room || room.phase !== 'ability') return;
        lwSkipAbility(room, roomId, lwSid(socket));
    });

    /* 投票 */
    socket.on('lw:vote', ({ roomId, targetId, n, save } = {}) => {
        const room = lwRooms[roomId];
        if (!room) return;
        lwSubmitVote(room, roomId, lwSid(socket), targetId === CreatorLw.SAVE ? null : targetId, n, save);
    });

    /* フェーズチャット（能力・会議・投票・人狼行動フェーズ共通）
     * 人狼行動フェーズだけは特別扱い：人狼陣営(人狼・ギャンブラー・詐欺師・スパイ)にしか届かない、
     * 人狼ONLINEの「夜チャット」と同じ仕様のこっそりチャット。 */
    socket.on('lw:phaseChat', ({ roomId, message, team } = {}) => {
        const room = lwRooms[roomId];
        if (!room) return;
        if (!['ability', 'council', 'voting', 'wolfAction'].includes(room.phase)) { if (team) socket.emit('lw:teamChatClosed', { message: cleanChat(message) }); return; }
        const me = room.players.find(p => p.id === lwSid(socket));
        if (!me) return;
        const msg = cleanChat(message);                     // ✏️ 100文字まで・改行なし
        if (!msg || !chatAllowed(me)) return;               // ✏️ 空・連続投稿は送らない

        // 霊界チャット：脱落した人どうしだけで話せる（生きている人には届かない）
        if (!me.alive) {
            room.players.filter(p => !p.alive && !p.cpu)
                .forEach(d => io.to(d.id).emit('lw:phaseChatMsg', { name: me.name, color: me.color, message: msg, ghost: true }));
            return;
        }

        // 能力・会議・投票の間に「仲間だけ」のつもりで送られた発言：設定が「いつでも」の時だけ届ける。だめな時も、決して全員には流さない
        if (team && room.phase !== 'wolfAction' && room.teamChat !== 'always') { socket.emit('lw:teamChatClosed', { message: msg }); return; }
        if (room.phase === 'wolfAction' || team) {
            if ((room.roles[me.role] || {}).team !== 'wolf') return; // 村人陣営はここでは発言できない
            room.players
                .filter(p => (room.roles[p.role] || {}).team === 'wolf' && !p.cpu)
                .forEach(w => io.to(w.id).emit('lw:phaseChatMsg', { name: me.name, color: me.color, message: msg, isWolfChat: true }));
            if (room.isActive(me)) CpuTalkLW.onTeam(lwTalk(room, roomId), me, msg);   // 💬 仲間のCPUが返事をする・狙いを合わせる
            return;
        }

        io.to('lw:' + roomId).emit('lw:phaseChatMsg', { name: me.name, color: me.color, message: msg });
        const heard = room.isActive(me) && room.players.some(isEnma) ? Enma.hear(room, me, msg, room.round, true) : null;   // 閻魔：人間の名乗りと結果を、推理に入れる
        if (heard && heard.lie) CpuTalkLW.onCaught(lwTalk(room, roomId), me); else
        CpuTalkLW.onHuman(lwTalk(room, roomId), me, msg);   // 💬 CPUが返事をする
    });

    /* ホスト専用：フェーズ強制終了 */
    socket.on('lw:hostFinishShop', ({ roomId }) => {
        const room = lwRooms[roomId];
        if (!room || !Leader.is(room, lwSid(socket)) || room.phase !== 'shop') return;
        lwEndShopPhase(room, roomId);
    });
    socket.on('lw:hostFinishAbility', ({ roomId }) => {
        const room = lwRooms[roomId];
        if (!room || !Leader.is(room, lwSid(socket)) || room.phase !== 'ability') return;
        if (room._abilityTimer) { clearTimeout(room._abilityTimer); room._abilityTimer = null; }
        lwForceAbilityPhase(room, roomId);
    });
    socket.on('lw:hostFinishCouncil', ({ roomId }) => {
        const room = lwRooms[roomId];
        if (!room || !Leader.is(room, lwSid(socket)) || room.phase !== 'council') return;
        lwVoteStart(room, roomId);
    });
    socket.on('lw:hostFinishVote', ({ roomId }) => {
        const room = lwRooms[roomId];
        if (!room || !Leader.is(room, lwSid(socket)) || room.phase !== 'voting') return;
        lwFinishVote(room, roomId);
    });
    socket.on('lw:hostFinishWolfAction', ({ roomId }) => {
        const room = lwRooms[roomId];
        if (!room || !Leader.is(room, lwSid(socket)) || room.phase !== 'wolfAction') return;
        lwForceWolfPhase(room, roomId);
    });

    /* ----------------------------------------------------------------
       切断処理
    ---------------------------------------------------------------- */
    socket.on('disconnect', () => {
        // 人狼 ONLINE：すぐには外さず「切断中」にして、復帰を待つ
        if (!(socket.data && socket.data.wwKicked)) {
            const wwPid = wwSid(socket);
            for (const rid in rooms) {
                const room = rooms[rid];
                const p = room.players.find(q => q.id === wwPid);
                if (!p) continue;
                p.connected = false;
                if (room.started && room._over) {
                    // 終了画面のまま切断した人：8秒以内に戻らなければ外す（再読み込み・一瞬の通信切れなら結果画面に戻れる）
                    p._dropTimer = setTimeout(() => { p._dropTimer = null; if (p.connected === false && rooms[rid] === room && (room._over || !room.started)) wwRemovePlayer(rid, wwPid); }, 8000);
                    continue;
                }
                if (!room.started) {
                    // ロビー：8秒以内に戻らなければ部屋から外す（再読み込みなら戻ってこられる）
                    p._dropTimer = setTimeout(() => { p._dropTimer = null; if (p.connected === false) wwRemovePlayer(rid, wwPid); }, 8000);
                } else {
                    // 🚪 自分で抜けた人は戻らないので、「復帰を待っています」は出さない
                    if (!p.quit) io.to(rid).emit('presence', { name: p.name, connected: false, room: sanitize(room) });
                    if (!p.quit) Leader.left(p, () => { if (rooms[rid] === room) { wwSyncLeader(rid); wwEndHost(rid); } });   // 👑 進行役が30秒戻らなければ、次の人へ
                    // 人間が全員切断したまま10分たったら、部屋を片付ける
                    if (room.players.every(q => q.cpu || q.connected === false)) {
                        emptyTimer(room, () => {
                            if (rooms[rid] !== room || !room.players.every(q => q.cpu || q.connected === false)) return;
                            room._over = true; clearRoomTimer(rid); delete rooms[rid];
                        });
                    }
                }
            }
        }
        // LIFE WOLF：すぐには部屋から外さず「切断中」にして、復帰を待つ
        if (socket.data && socket.data.lwKicked) return;   // 新しい接続に置き換えられた古い接続
        const lwPid = lwSid(socket);
        for (const rid in lwRooms) {
            const room = lwRooms[rid];
            const p = room.players.find(q => q.id === lwPid);
            if (!p) continue;
            p.connected = false;
            if (room.phase === 'gameover') {
                // 終了画面のまま切断した人：8秒以内に戻らなければ部屋から外す（再読み込み・一瞬の通信切れなら結果画面に戻れる）
                p._dropTimer = setTimeout(() => { p._dropTimer = null; if (p.connected === false && lwRooms[rid] === room && (room.phase === 'gameover' || !room.started)) lwRemovePlayerById(rid, lwPid); }, 8000);
                continue;
            }
            if (!room.started) {
                // ロビー：8秒以内に戻らなければ部屋から外す（再読み込みなら戻ってこられる）
                p._dropTimer = setTimeout(() => { p._dropTimer = null; if (p.connected === false) lwRemovePlayerById(rid, lwPid); }, 8000);
            } else {
                // 🚪 自分で抜けた人は戻らないので、「復帰を待っています」は出さない
                if (!p.quit) io.to('lw:' + rid).emit('lw:presence', { id: p.id, name: p.name, connected: false });
                if (!p.quit) Leader.left(p, () => { lwSyncLeader(room, rid); lwEndHost(room, rid); });   // 👑 進行役が30秒戻らなければ、次の人へ
                if (!p.quit) lwAutoRollIfOffline(room, rid, p, 10000);   // 自分の手番中に切れたら、10秒後に自動で振る
                if (room.phase === 'shop') lwCheckShopDone(room, rid);   // 残りの全員が買い物を終えていれば閉店
                // 人間が全員切断したまま10分たったら、部屋を片付ける
                if (room.players.every(q => q.cpu || q.connected === false)) {
                    emptyTimer(room, () => {
                        if (lwRooms[rid] !== room || !room.players.every(q => q.cpu || q.connected === false)) return;
                        ['_eventTimer', '_shopTimer', '_abilityTimer', '_councilTimer', '_voteTimer', '_wolfTimer', '_roleRevealTimer', '_opTimer', '_ackTimer'].forEach(k => { if (room[k]) clearTimeout(room[k]); });
                        room.phase = 'gameover';
                        delete lwRooms[rid];
                    });
                }
            }
        }
    });
});




/* ════════════════════════════════════════════════════════════════
   サーバー起動
════════════════════════════════════════════════════════════════ */
server.on('error', e => {
  if (e.code === 'EADDRINUSE') {   // もう起動しているときは、エラーの代わりにお知らせだけ出す
    console.log('🐺 サーバーはすでに起動しています → http://localhost:3000');
    process.exit(0);
  }
  throw e;
});
server.listen(3000, () => console.log('🐺 http://localhost:3000'));
