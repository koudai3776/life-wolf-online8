/* ════════════════════════════════════════════════════════════════
   👤 マイページ（TOPページ・人狼ONLINE・LIFE WOLF 共通）
   ・⚙️ 設定：サウンド／プレイヤー名／演出／見やすさ／その他
   ・🏆 実績：遊ぶと解除される実績（金・銀・銅、シークレットあり）
   ・📊 戦績：遊んだ回数・勝率・役職ごとの成績・最近のゲーム
   すべて、この端末（ブラウザ）の localStorage に保存する。ほかのプレイヤーには影響しない。
     MyPage.prefs()            … 設定を読む
     MyPage.setPref(k, v)      … 設定を変えて保存・反映
     MyPage.fxScale()          … 演出の長さの倍率（「演出を短めに」で 0.6）
     MyPage.unlock(id)         … 実績を解除（解除済みなら何もしない）
     MyPage.add(key, n, max?)  … 回数を数える（累計）
     MyPage.recordGame(game, info) … ゲームが終わった時の戦績を記録
     MyPage.open(tab)          … マイページを開く（TOPページ）
     MyPage.hasNew()           … まだ見ていない実績があるか
════════════════════════════════════════════════════════════════ */
(function () {
  const VERSION = 'v2.26.2';
  const VERSION_DATE = '2026/12/31';
  // 新しいものを上に足していく。表示するのは上から CHANGES_SHOW 個だけ（古いものは自動で出なくなる）
  const CHANGES_SHOW = 7;
  const CHANGES = [
    '🎁 実績のごほうび（アバター・新しい役職）を手に入れた時に、中身が分かるウインドウを追加。マイページの「実績」に「ごほうび一覧」も',
    '💬 CPUのおしゃべりが、強さごとに変わるように。のんびりした「かんたん」、理由を話す「つよい」など（両方のゲーム）',
    '🤖 LIFE WOLFにも、いちばん強いCPU「？？？」が登場。実績を100個集めた人が作る部屋で選べます（脱落あり・脱落なし）',
    '🤖 人狼ONLINEに、いちばん強いCPU「？？？」が登場。実績を100個集めた人が作る部屋で選べます',
    '❓ LIFE WOLFにも、とても強い役職「？？？」が登場。実績を100個集めた人にだけ、正体が分かります（脱落あり・脱落なし）',
    '❓ 人狼ONLINEに、とても強い役職「？？？」が登場。実績を100個集めた人にだけ、正体が分かります',
    '🎲 LIFE WOLF：移動フェーズがにぎやかに。今の番の人が光って名前が出て、コマが跳ねて進みます。自分のできごとは、マップの真ん中に大きなカードで（PC）',
    '🎯 役職の決め方に「希望を出す」「自分で決める」を追加。ゲームの前に、なりたい役職を選べます（ふだんは「ランダム」）',
    '📜 役職の構成を、ゲーム中もメニューで見られるように。LIFE WOLFには「役職の見せ方」の設定も追加',
    '💬 会議や議論で話した内容で、CPUの投票が少し動くように',
    '📖 遊び方説明に「CPUのおしゃべり」を追加。LIFE WOLFのCPUの丸は、文字の「C」から🤖に',
    '⚖️ 全部のデッキの勝率を調整。CPUの票が1人に集まりすぎないように、CPUの人狼が守られた人を何日も襲い続けないように',
    '🐺 LIFE WOLF：デッキを選ぶと、奪う割合と人狼のCTも、人数とラウンド数に合わせて自動で変わります',
    '🐺 LIFE WOLF：脱落ありでも、仲間の人狼をわざと襲えるように。仲間を狙う時は、確認が出ます（脱落なしも）',
    '💬 LIFE WOLF：CPUが会議でおしゃべり。話しかけると返事をして、人狼の仲間なら「〇〇を狙おう」にも合わせてくれます',
    '🐺 人狼ONLINE：仲間の人狼を狙う時に、確認が出るように（押しまちがいを防ぎます）',
    '🐺 人狼ONLINE：夜の仲間チャットで「〇〇を狙おう」と言うと、CPUの仲間も狙いを合わせてくれます',
    '💬 人狼ONLINE：CPUが議論でおしゃべり。定型文や名前で話しかけると返事をします（設定で「なし・ふつう・多め」）',
    '⚡ PCにも「定型文」ボタン。打たずに、よく使う言葉を送れます（仲間のチャットにも対応）',
    '🧑 スマホのチャットで、アバターが大きく。自分のアバターも見えます',
    '👥 LIFE WOLF のスマホ横画面：サイコロの時間に、プレイヤー一覧が見えるように',
    '🎬 スマホで、役職・勝利の演出とオープニング・エンディングが切れないように（縦・横）',
    '📖 遊び方説明とクレジットを、スマホで読みやすく。見出しのボタンで、読みたい所へすぐ飛べます',
    '🎮 ミニゲーム・パチンコ・スロットも、スマホ用の画面（縦・横）に。大きなボタンで遊びやすくなりました',
    '👆 スマホで、「ゲームを抜ける」などのボタンが1回で反応するように',
    '🎲 LIFE WOLF のスマホ横画面：できごとの窓が、マップやお金に重ならないように',
    '📱 待合室・設定・結果・マイページ・TOPも、スマホ用の画面（縦・横）に。「ゲーム開始」がいつも見えます',
    '📱 LIFE WOLF も、スマホ用の新しいゲーム画面（縦・横）に。盤面・ショップ・投票・持ち物が押しやすくなりました',
    '⚡ スマホの画面に定型文（打たずに「〇〇があやしい」などを送れる）と、振動のお知らせを追加',
    '📱 人狼ONLINEに、スマホ用の新しいゲーム画面（縦・横）。前の画面にも、設定やゲーム中のメニューから戻せます',
    '⏸ ゲームを一時停止できるように（☰メニューから。1回につき最大3分）',
    '👑 待合室で、ホストを渡す・部屋から外すことができるように',
    '👑 ホストが死亡・脱落したら、「次へ進むボタン」を生きている人に自動で交代',
    '🏆 再読み込みしたり、終わった時に通信が切れていたりしても、実績・戦績がちゃんと残るように',
    '🔤 文字の大きさを「大」にした時や、小さいスマホ・横向きでの画面の崩れを修正',
    '🛠️ 細かい不具合をたくさん修正',
    '🔓 新しい役職が解放されたら通知でお知らせ',
    '🎬 エンディングを3本追加（🦇吸血鬼陣営の勝利・💰成金キツネの勝利 脱落あり／なし）。全14本のエンディングに効果音',
    '🏆 実績を入れ替え（新しい役職の解放・吸血鬼／成金キツネで勝つ・ミニゲームなど9個を追加、似た実績9個を整理。100個のまま）',
    '🔓 LIFE WOLFに新しい役職：🚓警察官（実績40個）・🐀寄生虫（実績60個）・💰成金キツネ（実績80個）',
    '🔓 人狼ONLINEに新しい役職：🏛️村長（実績40個）・☠️祟り狼（実績60個）・🦇吸血鬼（実績80個）',
    '🔓 実績を集めると新しい役職が使えるように（第1弾：実績20個で 人狼ONLINE🧪薬師・LIFE WOLF🏥医者）',
    '🎁 ごほうびアバターを追加（実績10・30・50・80・100個で、光るギリシャ神話の神々が使える）',
    '🏆 実績を3個追加して、ちょうど100個に（新しい自分・秘密を知る者・伝説の村人）',
    '🖥️ デスクトップのアイコンから起動できるように（更新したときは自動で再起動）／TOPに「ゲーム終了」',
    '🤝 友達と遊ぶ実績を10個追加（実績は全部で97個に）／戦績に「友達と遊んだ記録」',
    '📤 ホストの部屋で遊んだ記録を、自分のアプリに送れるように',
    '🧑 アバターを追加（10体。ゲームの名前の横・すごろくのコマ・チャットにも表示）',
    '🔁 記録の引き継ぎを追加（コードで実績・戦績を別のアドレスや端末へ移せる）',
    '🔑 秘密の合言葉を追加（何が起きるかはお楽しみ）',
  ];
  const K_PREFS = 'lwPrefs', K_ACH = 'lwAch', K_STATS = 'lwStats', K_TRACK = 'lwTrack', K_DONE = 'lwDone';   // lwTrack：途中の記録／lwDone：もう数えたゲーム
  // sakura・snow・blood・retro・chip8 は合言葉で切り替える見た目・音（初期値はすべてオフ）
  const DEF_PREFS = { name: '', avatar: '', introOnce: false, shortFx: false, calm: false, textSize: 'm', sakura: false, snow: false, blood: false, retro: false, chip8: false, unlimited: false, spUI: true, spVib: true };   // spUI：スマホ用の新しいゲーム画面を使うか　spVib：フェーズの始まりなどを振動で知らせるか
  const load = (k, def) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v && typeof v === 'object' ? v : def; } catch (e) { return def; } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 保存できない環境では何もしない */ } };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ───────── 🧑 アバター ─────────
     増やすとき：public/avatars/<id>.gif（32×32のドット絵）を置いて、下の一覧に1行足すだけ
     絵が枠の中で小さい時は scale（何倍に見せるか）と foot（足もとの高さ：上から何％）で大きく見せられる */
  const AVATARS = [
    { id: 'blugirl', name: '青髪の少女' },
    { id: 'obasann', name: 'おばあさん' },
    { id: 'neko', name: 'はちわれねこ', scale: 1.4, foot: 75 },
    { id: 'neko2', name: 'グレーねこ', scale: 1.55, foot: 72 },
    { id: 'dog', name: 'こいぬ' },
    { id: 'youth', name: '少年' },
    { id: 'grandpa', name: 'おじいさん' },
    { id: 'idol', name: 'アイドル' },
    { id: 'kidboy', name: '小さい男の子' },
    { id: 'kidgirl', name: '小さい女の子' },
    // 🎁 ごほうびアバター：解除した実績の数（need）で使えるようになる。tier の色で光る
    { id: 'hermes',   name: 'ヘルメス',   need: 10,  tier: 'bronze',  rank: '★' },
    { id: 'poseidon', name: 'ポセイドン', need: 30,  tier: 'silver',  rank: '★★' },
    { id: 'apollo',   name: 'アポロン',   need: 50,  tier: 'gold',    rank: '★★★' },
    { id: 'selene',   name: 'セレネ',     need: 80,  tier: 'plat',    rank: '★★★★' },
    { id: 'zeus',     name: 'ゼウス',     need: 100, tier: 'rainbow', rank: '★★★★★' },
  ];
  const REWARDS = AVATARS.filter(a => a.need);
  /* ごほうびアバターの光（ゲームの画面でも使うので、どのページでも読めるようにする） */
  const RW_CSS = `@keyframes lwRwGlow{0%,100%{filter:drop-shadow(0 0 1px var(--rwa)) drop-shadow(0 0 3px var(--rwa))}50%{filter:drop-shadow(0 0 2px var(--rwa)) drop-shadow(0 0 8px var(--rwa))}}
@keyframes lwRwRainbow{0%{filter:drop-shadow(0 0 2px #ff5a7a) drop-shadow(0 0 6px #ff5a7a)}20%{filter:drop-shadow(0 0 2px #ffd84a) drop-shadow(0 0 6px #ffd84a)}40%{filter:drop-shadow(0 0 2px #5aff9a) drop-shadow(0 0 6px #5aff9a)}60%{filter:drop-shadow(0 0 2px #5ac8ff) drop-shadow(0 0 6px #5ac8ff)}80%{filter:drop-shadow(0 0 2px #c07aff) drop-shadow(0 0 6px #c07aff)}100%{filter:drop-shadow(0 0 2px #ff5a7a) drop-shadow(0 0 6px #ff5a7a)}}
.lw-rw{animation:lwRwGlow 1.6s ease-in-out infinite}.lw-rw-bronze{--rwa:#ff9a4a}.lw-rw-silver{--rwa:#e8f0ff}.lw-rw-gold{--rwa:#ffd84a}.lw-rw-plat{--rwa:#a8e8ff}.lw-rw-rainbow{animation:lwRwRainbow 2.4s linear infinite}
@media (prefers-reduced-motion:reduce){.lw-rw,.lw-rw-rainbow{animation:none;filter:drop-shadow(0 0 3px var(--rwa,#fff))}}`;
  function ensureRwCss() { if (document.getElementById('lw-rw-css') || !document.head) return; const st = document.createElement('style'); st.id = 'lw-rw-css'; st.textContent = RW_CSS; document.head.appendChild(st); }
  const AV_BY = Object.fromEntries(AVATARS.map(a => [a.id, a]));
  const AV_ID = /^[a-z0-9_-]{1,24}$/;
  /** アバターの <img>（ない・読めない時は fallback を出す）。px は 32 の倍数だとくっきり */
  function avatarImg(id, px, opt) {
    opt = opt || {};
    if (!id || !AV_ID.test(id)) return opt.fallback || '';
    const d = AV_BY[id], tf = d && d.scale ? `transform:translateY(${100 - (d.foot || 100)}%) scale(${d.scale});transform-origin:50% ${d.foot || 100}%;` : '';   // 足もとを枠の下にそろえてから拡大
    const fb = String(opt.fallback || '').replace(/'/g, '&#39;').replace(/"/g, '&quot;');
    if (d && d.tier) ensureRwCss();
    return `<img class="lw-avatar${d && d.tier ? ' lw-rw lw-rw-' + d.tier : ''}${opt.cls ? ' ' + opt.cls : ''}" src="avatars/${id}.gif" alt="" width="${px}" height="${px}" draggable="false" style="width:${px}px;height:${px}px;image-rendering:pixelated;image-rendering:crisp-edges;vertical-align:middle;flex:none;${tf}${opt.style || ''}" onerror="this.outerHTML='${fb}'">`;
  }
  const achCount = a => Object.keys(a.unlocked).filter(id => ACH_BY[id]).length;
  const rewardGot = d => !d || !d.need || achCount(ach()) >= d.need;
  /** いま使うアバター。ごほうびアバターが使えなくなっていたら（実績のリセットなど）、その前の普通のアバターに戻す */
  const myAvatar = () => {
    const p = prefs(), a = p.avatar;
    if (!a || !AV_ID.test(a)) return '';
    if (rewardGot(AV_BY[a])) return a;
    const b = p.avatarBase; return b && AV_ID.test(b) && !(AV_BY[b] || {}).need ? b : '';
  };
  let avPick = null;   // マイページで選んでいる途中のアバター（保存するまで反映しない）
  const fmtYen = n => Math.round(n || 0).toLocaleString('ja-JP') + '円';

  /* ───────── 実績の一覧 ─────────
     rank：g＝金 s＝銀 b＝銅。count：回数を数える実績（key の累計が target に達したら解除）。secret：解除するまで「？？？」 */
  const ACH = [
    // 🤝 友達と遊ぶ（CPUではない人と一緒に遊んだゲーム。ローカル通信など）
    { id: 'fr_first',  game: 'all', cat: 'friend', rank: 'b', icon: '🤝', name: 'はじめての対戦',   desc: '友達と1回遊ぶ' },
    { id: 'fr_hostfirst', game: 'all', cat: 'friend', rank: 'b', icon: '🏡', name: 'ようこそ我が村へ', desc: '自分が作った部屋で、はじめて友達と遊ぶ' },
    { id: 'fr_party8', game: 'all', cat: 'friend', rank: 'g', icon: '🎊', name: '大宴会',           desc: '人間8人以上のゲームで遊ぶ' },
    { id: 'fr_host10', game: 'all', cat: 'friend', rank: 's', icon: '👑', name: 'ホストの鑑',       desc: '自分が作った部屋で友達と10回遊ぶ', count: 'fr_host', target: 10 },
    { id: 'fr_regular', game: 'all', cat: 'friend', rank: 'b', icon: '😊', name: '顔なじみ',        desc: '同じ友達と5回遊ぶ', count: 'fr_best', target: 5 },
    { id: 'fr_circle', game: 'all', cat: 'friend', rank: 'g', icon: '🌐', name: '友達の輪',         desc: 'ちがう友達10人と遊ぶ', count: 'fr_names', target: 10 },
    { id: 'fr_win10',  game: 'all', cat: 'friend', rank: 's', icon: '🏆', name: '友達に勝利',       desc: '友達がいるゲームで10回勝つ', count: 'fr_win', target: 10 },
    { id: 'fr_rival',  game: 'all', cat: 'friend', rank: 'g', icon: '⚔️', name: '宿命のライバル',   desc: '同じ友達と、敵の陣営どうしで5回戦う', count: 'fr_rivalbest', target: 5 },
    { id: 'fr_lwtop',  game: 'lw',  cat: 'friend', rank: 'g', icon: '💰', name: 'LIFE WOLFの覇者',  desc: '友達がいるLIFE WOLFで資産1位になる' },
    // 共通
    { id: 'all_both',   game: 'all', rank: 'b', icon: '🎮', name: '二刀流',       desc: '人狼ONLINE と LIFE WOLF の両方を遊ぶ' },
    { id: 'all_plays50', game: 'all', rank: 'g', icon: '👑', name: '人狼マスター',  desc: '2つのゲームを合わせて50回遊ぶ', count: 'plays', target: 50 },
    { id: 'all_plays100', game: 'all', rank: 'g', icon: '🔥', name: '熱中',        desc: '2つのゲームを合わせて100回遊ぶ', count: 'plays', target: 100 },
    { id: 'all_streak3', game: 'all', rank: 's', icon: '📈', name: '連勝街道',      desc: '3連勝する（2つのゲームを合わせて）' },
    { id: 'all_comeback', game: 'all', rank: 's', icon: '💪', name: '不屈の心',     desc: '5連敗のあとに勝つ', secret: true },
    { id: 'all_night',  game: 'all', rank: 'b', icon: '🦉', name: '夜更かし',      desc: '深夜0時〜4時にゲームを最後まで遊ぶ', secret: true },
    { id: 'all_avatar', game: 'all', rank: 'b', icon: '🧑', name: '新しい自分',    desc: 'マイページでアバターを選ぶ' },
    { id: 'all_secret', game: 'all', rank: 's', icon: '🔑', name: '秘密を知る者',  desc: '秘密の合言葉を見つける', secret: true },
    { id: 'all_legend', game: 'all', rank: 'g', icon: '👑', name: '伝説の村人',    desc: 'ほかの実績を99個すべて解除する', count: '_ach', target: 99 },
    // 人狼ONLINE
    { id: 'ww_first',   game: 'ww', rank: 'b', icon: '🌙', name: 'はじめの一夜',   desc: '人狼ONLINE を最後まで遊ぶ' },
    { id: 'ww_win1',    game: 'ww', rank: 'b', icon: '🎉', name: 'はじめての勝利', desc: '人狼ONLINE で勝つ' },
    { id: 'ww_vwin10',  game: 'ww', rank: 's', icon: '🏘️', name: '村の英雄',       desc: '村人陣営で10回勝つ', count: 'ww_vwin', target: 10 },
    { id: 'ww_wwin5',   game: 'ww', rank: 's', icon: '🐺', name: '闇の支配者',     desc: '人狼で5回勝つ', count: 'ww_wwin', target: 5 },
    { id: 'ww_seer',    game: 'ww', rank: 'b', icon: '🔮', name: '真実の目',       desc: '占い師で人狼を見つける' },
    { id: 'ww_medium',  game: 'ww', rank: 'b', icon: '👻', name: '霊の声',         desc: '霊媒師で、処刑された人狼を見抜く' },
    { id: 'ww_guard',   game: 'ww', rank: 'b', icon: '🛡️', name: '鉄壁の守り',     desc: '狩人で護衛に成功する' },
    { id: 'ww_knight',  game: 'ww', rank: 's', icon: '⚔️', name: '断罪の剣',       desc: '騎士の断罪で人狼を討つ' },
    { id: 'ww_perfect', game: 'ww', rank: 'g', icon: '🧠', name: '完全犯罪',       desc: '人狼で、一度も票を入れられずに勝つ（記名投票のゲーム）' },
    { id: 'ww_alive',   game: 'ww', rank: 's', icon: '🫀', name: '最後まで生き残る', desc: '生き残ったまま勝つ' },
    { id: 'ww_fox',     game: 'ww', rank: 's', icon: '🦊', name: '化かし合い',     desc: '妖狐で勝つ' },
    { id: 'ww_lover',   game: 'ww', rank: 's', icon: '💕', name: '運命の二人',     desc: '恋人で勝つ' },
    { id: 'ww_joker',   game: 'ww', rank: 'g', icon: '🃏', name: '計画通り',       desc: 'ジョーカーで勝つ', secret: true },
    { id: 'ww_angel',   game: 'ww', rank: 'g', icon: '⛩️', name: 'てるてる日和',   desc: 'てるてる坊主で勝つ', secret: true },
    { id: 'ww_roles10', game: 'ww', rank: 's', icon: '🎭', name: '役職コレクター', desc: '10種類の役職で遊ぶ', count: 'ww_roles', target: 10 },
    { id: 'ww_big',     game: 'ww', rank: 'b', icon: '👥', name: '大きな村',       desc: '12人以上のゲームを遊ぶ' },
    { id: 'ww_plays100', game: 'ww', rank: 'g', icon: '🏡', name: '村の古株',      desc: '人狼ONLINE を100回遊ぶ', count: 'ww_plays', target: 100 },
    { id: 'ww_seer2',   game: 'ww', rank: 's', icon: '🔎', name: '名探偵',         desc: '占い師で、1ゲームに人狼を2人見つける' },
    { id: 'ww_guard2',  game: 'ww', rank: 'g', icon: '🏰', name: '守護神',         desc: '狩人で、1ゲームに2回護衛に成功する' },
    { id: 'ww_votewolf', game: 'ww', rank: 'b', icon: '🗳️', name: '一網打尽',     desc: '自分が投票した人が処刑され、人狼だった' },
    { id: 'ww_madman',  game: 'ww', rank: 's', icon: '🤡', name: '狂気の協力者',   desc: '狂人で勝つ' },
    { id: 'ww_heretic', game: 'ww', rank: 's', icon: '🙏', name: '背中を預けて',   desc: '背徳者で勝つ' },
    { id: 'ww_alpha',   game: 'ww', rank: 's', icon: '🐺', name: '大狼の威厳',     desc: '大狼で勝つ' },
    { id: 'ww_pup',     game: 'ww', rank: 's', icon: '🐶', name: '子狼の逆襲',     desc: '子狼で勝つ' },
    { id: 'ww_saint',   game: 'ww', rank: 's', icon: '👸', name: '聖女の祈り',     desc: '聖女で、最後まで生き残って勝つ' },
    { id: 'ww_avenger', game: 'ww', rank: 's', icon: '🗡️', name: '復讐の刃',       desc: '復讐者で勝つ' },
    { id: 'ww_cursed',  game: 'ww', rank: 'g', icon: '🌑', name: '呪われし者',     desc: '呪い師が人狼に変わったうえで勝つ', secret: true },
    { id: 'ww_firstvictim', game: 'ww', rank: 'b', icon: '🩸', name: '初日の犠牲', desc: '最初の襲撃の夜に襲われる', secret: true },
    { id: 'ww_hardcpu', game: 'ww', rank: 's', icon: '🤖', name: 'CPU使い',        desc: '「つよい」CPU がいるゲームで勝つ' },
    { id: 'ww_allroles', game: 'ww', rank: 'g', icon: '👑', name: '全役職制覇',    desc: '20種類の役職で遊ぶ（新しい役職も数える）', count: 'ww_roles', target: 20 },
    // LIFE WOLF
    { id: 'lw_first',   game: 'lw', rank: 'b', icon: '🎲', name: '人生の始まり',   desc: 'LIFE WOLF を最後まで遊ぶ' },
    { id: 'lw_win1',    game: 'lw', rank: 'b', icon: '🎉', name: '勝ち組',         desc: 'LIFE WOLF で勝つ' },
    { id: 'lw_rich2',   game: 'lw', rank: 's', icon: '💴', name: 'お金持ち',       desc: '資産が200万円を超える' },
    { id: 'lw_top',     game: 'lw', rank: 's', icon: '🏆', name: 'トップの人生',   desc: '脱落なしで、資産1位でゲームを終える' },
    { id: 'lw_alive',   game: 'lw', rank: 's', icon: '🫀', name: '生き残った者',   desc: '脱落ありで、生き残ったまま勝つ' },
    { id: 'lw_lucky3',  game: 'lw', rank: 's', icon: '🎲', name: 'ツイてる！',     desc: '1ゲームでラッキーマスに3回止まる' },
    { id: 'lw_gift',    game: 'lw', rank: 'b', icon: '🎁', name: '縁がつないだ',   desc: '縁マスでアイテムをもらう' },
    { id: 'lw_steal',   game: 'lw', rank: 'b', icon: '🐺', name: 'はじめての暗殺', desc: '人狼で暗殺に成功する' },
    { id: 'lw_steal30', game: 'lw', rank: 's', icon: '💸', name: '一夜の稼ぎ',     desc: '一度の暗殺で30万円以上奪う' },
    { id: 'lw_guard',   game: 'lw', rank: 'b', icon: '🛡️', name: '町の守り手',     desc: '警備員で暗殺を防ぐ' },
    { id: 'lw_charm',   game: 'lw', rank: 'b', icon: '🍀', name: 'お守りに救われた', desc: 'お守りで暗殺か処刑・罰則を防ぐ' },
    { id: 'lw_shop10',  game: 'lw', rank: 'b', icon: '🛒', name: '買い物上手',     desc: 'ショップでアイテムを10個買う', count: 'lw_buy', target: 10 },
    { id: 'lw_jail',    game: 'lw', rank: 'b', icon: '⛓️', name: '塀の中',         desc: '罰則で収監される', secret: true },
    { id: 'lw_plays100', game: 'lw', rank: 'g', icon: '🧓', name: '人生の達人',    desc: 'LIFE WOLF を100回遊ぶ', count: 'lw_plays', target: 100 },
    { id: 'lw_squares', game: 'lw', rank: 'g', icon: '🗺️', name: 'マス・コンプリート', desc: '1ゲームで、仕事・ハプニング・社会・ラッキー・縁のマスすべてに止まる', secret: true },
    { id: 'lw_broke',   game: 'lw', rank: 'b', icon: '🕳️', name: 'どん底',         desc: 'ゲーム中に資産が10万円を下回る', secret: true },
    { id: 'lw_work5',   game: 'lw', rank: 's', icon: '💼', name: '働き者',         desc: '1ゲームで仕事マスに5回止まる' },
    { id: 'lw_happen5', game: 'lw', rank: 's', icon: '🌪️', name: '波乱万丈',       desc: '1ゲームでハプニングマスに5回止まる' },
    { id: 'lw_bond3',   game: 'lw', rank: 's', icon: '🤝', name: '縁結び',         desc: '1ゲームで縁マスに3回止まる' },
    { id: 'lw_social10', game: 'lw', rank: 'b', icon: '🏛️', name: '社会派',        desc: '社会マスに10回止まる（累計）', count: 'lw_social', target: 10 },
    { id: 'lw_steal3',  game: 'lw', rank: 'g', icon: '🦹', name: '怪盗',           desc: '人狼で、1ゲームに3回暗殺に成功する' },
    { id: 'lw_gamble',  game: 'lw', rank: 's', icon: '🎰', name: '一攫千金',       desc: 'ギャンブラーの賭けに成功する' },
    { id: 'lw_seer',    game: 'lw', rank: 'b', icon: '🔮', name: '占いの的中',     desc: '占い師で人狼を見つける' },
    { id: 'lw_lawyer',  game: 'lw', rank: 's', icon: '⚖️', name: '名弁護',         desc: '弁護士で、処刑・罰則から守る' },
    { id: 'lw_lock',    game: 'lw', rank: 'b', icon: '🔒', name: '資産ロック',     desc: '資産ロックでスリを防ぐ' },
    { id: 'lw_clean',   game: 'lw', rank: 's', icon: '😇', name: '無傷の人生',     desc: '脱落なしで、一度も罰則を受けずに勝つ' },
    { id: 'lw_comeback', game: 'lw', rank: 'g', icon: '🚀', name: '逆転の人生',    desc: '脱落なしで、途中で資産が最下位だったのに1位で終わる' },
    { id: 'lw_shop50',  game: 'lw', rank: 's', icon: '🛍️', name: 'ショッピング王', desc: 'ショップでアイテムを50個買う（累計）', count: 'lw_buy', target: 50 },
    { id: 'lw_bothwin', game: 'lw', rank: 's', icon: '⚔️', name: '両刀使い',       desc: '脱落ありと脱落なしの両方で勝つ', count: 'lw_winmodes', target: 2 },
    // 🎬 エンディング（最後まで見た時だけ。スキップは数えない）
    { id: 'end_ww_village', game: 'ww', cat: 'end', scene: 'ww_village', rank: 'b', icon: '🌅', name: '夜明けの村',   desc: '人狼ONLINE「村人の勝利」のエンディングを最後まで見る' },
    { id: 'end_ww_wolf',    game: 'ww', cat: 'end', scene: 'ww_wolf',    rank: 'b', icon: '🌕', name: '赤い月の夜',   desc: '人狼ONLINE「人狼の勝利」のエンディングを最後まで見る' },
    { id: 'end_ww_fox',     game: 'ww', cat: 'end', scene: 'ww_fox',     rank: 's', icon: '🦊', name: '狐火の幻',     desc: '「妖狐の勝利」のエンディングを最後まで見る' },
    { id: 'end_ww_lover',   game: 'ww', cat: 'end', scene: 'ww_lover',   rank: 's', icon: '🌸', name: '桜の誓い',     desc: '「恋人の勝利」のエンディングを最後まで見る' },
    { id: 'end_ww_joker',   game: 'ww', cat: 'end', scene: 'ww_joker',   rank: 'g', icon: '🃏', name: '道化の笑い',   desc: '「ジョーカーの勝利」のエンディングを最後まで見る', secret: true },
    { id: 'end_ww_angel',   game: 'ww', cat: 'end', scene: 'ww_angel',   rank: 'g', icon: '🌈', name: '雨上がりの空', desc: '「てるてる坊主の勝利」のエンディングを最後まで見る', secret: true },
    { id: 'end_ww_saint',   game: 'ww', cat: 'end', scene: 'ww_saint',   rank: 'g', icon: '🕯️', name: '失われた祈り', desc: '「聖女が処刑された」エンディングを最後まで見る', secret: true },
    { id: 'end_lw_village_elim',    game: 'lw', cat: 'end', scene: 'lw_village_elim',    rank: 'b', icon: '🌄', name: 'いつもの朝',     desc: 'LIFE WOLF「村人の勝利（脱落あり）」のエンディングを最後まで見る' },
    { id: 'end_lw_village_survive', game: 'lw', cat: 'end', scene: 'lw_village_survive', rank: 'b', icon: '🎊', name: '守り抜いた資産', desc: 'LIFE WOLF「村人の勝利（脱落なし）」のエンディングを最後まで見る' },
    { id: 'end_lw_wolf_elim',       game: 'lw', cat: 'end', scene: 'lw_wolf_elim',       rank: 'b', icon: '🌑', name: '消えた人の声',   desc: 'LIFE WOLF「人狼の勝利（脱落あり）」のエンディングを最後まで見る' },
    { id: 'end_lw_wolf_survive',    game: 'lw', cat: 'end', scene: 'lw_wolf_survive',    rank: 'b', icon: '🪙', name: '奪われた富',     desc: 'LIFE WOLF「人狼の勝利（脱落なし）」のエンディングを最後まで見る' },
    { id: 'end_ww_vampire',     game: 'ww', cat: 'end', scene: 'ww_vampire',     rank: 'g', icon: '🦇', name: '紅い月の晩餐', desc: '「吸血鬼陣営の勝利」のエンディングを最後まで見る', secret: true },
    { id: 'end_lw_fox_elim',    game: 'lw', cat: 'end', scene: 'lw_fox_elim',    rank: 'g', icon: '🦊', name: '横取りの朝',   desc: 'LIFE WOLF「成金キツネの勝利（脱落あり）」のエンディングを最後まで見る', secret: true },
    { id: 'end_lw_fox_survive', game: 'lw', cat: 'end', scene: 'lw_fox_survive', rank: 'g', icon: '💰', name: '成金の高笑い', desc: 'LIFE WOLF「成金キツネの勝利（脱落なし）」のエンディングを最後まで見る', secret: true },
    { id: 'end_ww_all', game: 'ww', cat: 'end', rank: 'g', icon: '📜', name: '村の語り部',   desc: '人狼ONLINE のエンディングを8種類すべて見る', count: 'end_ww', target: 8 },
    { id: 'end_lw_all', game: 'lw', cat: 'end', rank: 's', icon: '📖', name: '人生の語り部', desc: 'LIFE WOLF のエンディングを6種類すべて見る', count: 'end_lw', target: 6 },
    { id: 'end_all',    game: 'all', cat: 'end', rank: 'g', icon: '🎬', name: 'すべての結末', desc: '14種類すべてのエンディングを見る', count: 'end_all', target: 14 },
    // 🔓 新しい役職の解放（実績の数で決まる）
    { id: 'unl_first', game: 'all', rank: 's', icon: '🔓', name: '新たな役職',         desc: '実績を20個解除して、新しい役職をはじめて解放する', count: '_ach', target: 20 },
    { id: 'unl_all',   game: 'all', rank: 'g', icon: '🗝️', name: 'すべての役職がそろった', desc: '実績を80個解除して、新しい役職をすべて解放する', count: '_ach', target: 80 },
    // 🦇💰 新しい役職で勝つ
    { id: 'ww_vampire', game: 'ww', rank: 'g', icon: '🦇', name: '夜の貴族',   desc: '吸血鬼陣営で勝つ' },
    { id: 'lw_richfox', game: 'lw', rank: 'g', icon: '💰', name: '勝利の横取り', desc: '成金キツネで勝つ' },
    // 🎮 ミニゲーム（合言葉で開く隠し要素）
    { id: 'mini_play', game: 'all', rank: 's', icon: '🎮', name: 'ひと休み',       desc: 'ミニゲームを遊ぶ', secret: true },
    { id: 'mini_all',  game: 'all', rank: 'g', icon: '🕹️', name: 'ミニゲーム三昧', desc: 'ミニゲームを3種類すべて遊ぶ', count: 'mini', target: 3, secret: true },
  ];
  const ACH_BY = Object.fromEntries(ACH.map(a => [a.id, a]));
  /* ✨ 100個のその先（101〜105）：上の100個を全部解除すると現れる。全実績解除のボタンでは埋まらない
     achCount（ごほうび・役職・鬼などの解放に使う数）には入れない。hint … まだの時に出すヒント ／ rank 'r' … 虹色 */
  const EXTRA = [
    { id: 'x_ww',      game: 'ww',  cat: 'end', rank: 'g', icon: '👑', name: '夜を統べる者',     desc: '制作者で勝って、人狼ONLINEの特別なエンディングを最後まで見る', hint: '人狼ONLINEの制作者で、結末を見とどける' },
    { id: 'x_elim',    game: 'lw',  cat: 'end', rank: 'g', icon: '👑', name: '最後に残る玉座',   desc: '制作者で勝って、LIFE WOLF（脱落あり）の特別なエンディングを最後まで見る', hint: 'LIFE WOLF（脱落あり）の制作者で、結末を見とどける' },
    { id: 'x_survive', game: 'lw',  cat: 'end', rank: 'g', icon: '👑', name: 'すべての富の持ち主', desc: '制作者で勝って、LIFE WOLF（脱落なし）の特別なエンディングを最後まで見る', hint: 'LIFE WOLF（脱落なし）の制作者で、結末を見とどける' },
    { id: 'x_roll',    game: 'all', cat: 'end', rank: 'g', icon: '🎬', name: '幕が下りるまで',   desc: 'スタッフロールを最後まで見る', hint: 'この上の「🎬 スタッフロール」を、最後まで' },
    { id: 'x_thanks',  game: 'all',             rank: 'r', icon: '🏆', name: '遊んでくれてありがとう', desc: 'ほかの104個の実績を、すべて解除する', hint: 'ほかの104個を、すべて集めた人へ' },
  ];
  const EX_BY = Object.fromEntries(EXTRA.map(a => [a.id, a])), exOpen = a => achCount(a) >= ACH.length, exCount = a => exOpen(a) ? EXTRA.filter(x => a.unlocked[x.id]).length : 0;
  const achShown = a => achCount(a) + exCount(a), achTotal = a => ACH.length + (exOpen(a) ? EXTRA.length : 0);   // 画面に出す数（100個になると「/ 105」に広がる）
  /** ほかの104個がそろったら、最後の1つ */
  const thanksReady = a => exOpen(a) && !a.unlocked.x_thanks && EXTRA.every(x => x.id === 'x_thanks' || a.unlocked[x.id]);
  /** 👑 制作者の本人が、専用のエンディングを最後まで見た（creatorShow.js から。no … '1' 人狼ONLINE ／ '2' 脱落あり ／ '3' 脱落なし） */
  const creatorEnding = no => unlock({ 1: 'x_ww', 2: 'x_elim', 3: 'x_survive' }[no]);
  /** 🌈 105個そろった時のお祝い（虹色のトロフィー）。まだ見ていない時（force なら、いつでも） */
  let thxP = null;
  function showThanks(force) {
    const a = ach(); if (!exOpen(a) || !a.unlocked.x_thanks || (a.thx && !force) || document.getElementById('ach-thanks')) return;
    (thxP = thxP || new Promise((ok, ng) => { const s = document.createElement('script'); s.src = 'common/achThanks.js'; s.onload = ok; s.onerror = () => { s.remove(); ng(); }; document.head.appendChild(s); })).then(() => {
      const b = ach(); b.thx = 1; save(K_ACH, b); window.AchThanks.show({ at: b.unlocked.x_thanks, total: achTotal(b) });
    }).catch(() => { thxP = null; });
  }
  const RANK = { g: { label: '金', medal: '🥇' }, s: { label: '銀', medal: '🥈' }, b: { label: '銅', medal: '🥉' }, r: { label: '虹', medal: '🌈' } };

  /* ───────── 保存データ ───────── */
  const prefs = () => Object.assign({}, DEF_PREFS, load(K_PREFS, {}));
  const ach = () => { const a = load(K_ACH, {}); a.unlocked = a.unlocked || {}; a.seen = a.seen || {}; a.counts = a.counts || {}; a.sets = a.sets || {}; return a; };
  const stats = () => { const s = load(K_STATS, {}); s.recent = s.recent || []; s.ww = s.ww || { plays: 0, wins: 0, roles: {} }; s.lw = s.lw || { plays: 0, wins: 0, roles: {}, elim: 0, survive: 0, maxAsset: 0 }; s.fr = s.fr || { games: 0, ww: 0, lw: 0, host: 0, wins: 0, byName: {}, rivals: {} }; s.fr.byName = s.fr.byName || {}; s.fr.rivals = s.fr.rivals || {}; return s; };

  function setPref(k, v) { const p = prefs(); p[k] = v; save(K_PREFS, p); applyPrefs(); }
  function fxScale() { return prefs().shortFx ? 0.6 : 1; }

  /* ───────── 設定の反映（文字の大きさ・揺れとフラッシュ） ───────── */
  const CALM_CSS = `html.lw-calm #lw-drama.exec.flash::after,html.lw-calm #ww-drama.exec.flash::after{display:none!important}
html.lw-calm #lwop .flash.go{animation:none!important;opacity:0!important}
html.lw-calm #lwop.shake,html.lw-calm #rfx .bk-stage.shake{animation:none!important}`;
  /* 合言葉の見た目：🌸さくら・❄️ゆき（舞う粒）、🌕ブラッドムーン（赤い月夜の色）、👾レトロ（ドット風の文字と緑の画面） */
  const SECRET_CSS = `.lw-fall{position:fixed;inset:0;pointer-events:none;z-index:9400;overflow:hidden}
.lw-fall i{position:absolute;top:-6%;font-style:normal;animation:lwFall linear infinite;will-change:transform}
.lw-fall.snow i{color:#fff;text-shadow:0 0 6px rgba(255,255,255,.8)}
@keyframes lwFall{0%{transform:translate(0,0) rotate(0)}50%{transform:translate(40px,55vh) rotate(200deg)}100%{transform:translate(-20px,112vh) rotate(420deg)}}
#lw-blood-tint{position:fixed;inset:0;pointer-events:none;z-index:9390;mix-blend-mode:multiply;background:radial-gradient(ellipse at 70% 10%,rgb(255,175,175),rgb(240,125,135) 45%,rgb(205,90,105) 100%)}
html.lw-retro{filter:grayscale(1) sepia(1) hue-rotate(50deg) saturate(2.4) contrast(1.15) brightness(.95)}
html.lw-retro body,html.lw-retro button,html.lw-retro input,html.lw-retro textarea{font-family:"DotGothic16","MS Gothic",monospace!important}
html.lw-retro img{image-rendering:pixelated}`;
  function fallLayer(id, on, kind) {
    let el = document.getElementById(id);
    if (!on) { if (el) el.remove(); return; }
    if (el || !document.body) return;
    el = document.createElement('div'); el.id = id; el.className = 'lw-fall ' + kind;
    const n = kind === 'snow' ? 46 : 28;
    el.innerHTML = Array.from({ length: n }, () => {
      const size = kind === 'snow' ? 6 + Math.random() * 10 : 12 + Math.random() * 12;
      return `<i style="left:${(Math.random() * 100).toFixed(1)}%;font-size:${size.toFixed(0)}px;opacity:${(0.55 + Math.random() * 0.45).toFixed(2)};animation-duration:${(kind === 'snow' ? 9 + Math.random() * 9 : 7 + Math.random() * 7).toFixed(1)}s;animation-delay:${(-Math.random() * 14).toFixed(1)}s">${kind === 'snow' ? '❄' : '🌸'}</i>`;
    }).join('');
    document.body.appendChild(el);
  }
  function applyPrefs() {
    const p = prefs(), h = document.documentElement;
    h.style.setProperty('--z', p.textSize === 's' ? '0.9' : p.textSize === 'l' ? '1.12' : '1');   // 画面の高さの計算（100vh ÷ --z）に使う
    h.style.zoom = p.textSize === 's' ? '0.9' : p.textSize === 'l' ? '1.12' : '';
    h.classList.toggle('lw-big', p.textSize === 'l');
    h.classList.toggle('lw-calm', !!p.calm);
    if (!document.getElementById('lw-calm-css')) { const s = document.createElement('style'); s.id = 'lw-calm-css'; s.textContent = CALM_CSS + '\n' + SECRET_CSS; (document.head || h).appendChild(s); }
    if (!document.body) { document.addEventListener('DOMContentLoaded', applyPrefs, { once: true }); return; }
    fallLayer('lw-sakura', !!p.sakura, 'sakura');
    fallLayer('lw-snow', !!p.snow, 'snow');
    let tint = document.getElementById('lw-blood-tint');
    if (p.blood && !tint) { tint = document.createElement('div'); tint.id = 'lw-blood-tint'; document.body.appendChild(tint); }
    if (!p.blood && tint) tint.remove();
    h.classList.toggle('lw-retro', !!p.retro);
    if (p.retro && !document.getElementById('lw-dotfont')) {   // ドット風の文字（読み込めない時は等幅の文字になる）
      const l = document.createElement('link'); l.id = 'lw-dotfont'; l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=DotGothic16&display=swap'; document.head.appendChild(l);
    }
  }
  applyPrefs();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', tkReceive, { once: true }); else tkReceive();
  // プレイヤー名：登録してあれば、ゲームの名前欄に最初から入れる
  function fillName() {
    const n = prefs().name; if (!n) return;
    ['inp-name', 'lw-name'].forEach(id => { const el = document.getElementById(id); if (el && !el.value) el.value = n; });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fillName); else fillName();

  /** 🎁 新しく使えるようになったごほうびアバターをお知らせ（何体かまとめて増えたら1回にまとめる） */
  /* 🎁 手に入れたごほうびのウインドウ（rewardWin.js）：ゲームの途中ではじゃまなので、節目の数（20・30 など）を a.pend に覚えておき、
     TOPページに戻った時・マイページを開いた時・TOPページにいる間に手に入れた時に、まとめて1回だけ見せる */
  const isTop = () => !!document.getElementById('nav-mypage'), playing = () => { const g = document.getElementById('game-frame'); return !!g && g.style.display !== 'none'; };
  function addPend(a, fresh) { if (!fresh.length) return; a.pend = [...new Set([...(a.pend || []), ...fresh.map(r => r.need)])].sort((x, y) => x - y); if (isTop() && !playing()) setTimeout(showRewards, 2600); }
  let rwP = null;
  const rwLib = () => rwP || (rwP = new Promise((ok, ng) => { const s = document.createElement('script'); s.src = 'common/rewardWin.js'; s.onload = ok; s.onerror = () => { rwP = null; s.remove(); ng(); }; document.head.appendChild(s); }));
  const rwData = more => Object.assign({ n: achCount(ach()), avatars: REWARDS, ww: ROLE_INFO.ww, lw: ROLE_INFO.lw, img: (id, px) => avatarImg(id, px) }, more);
  const rwBusy = () => ['rw-win', 'mp-sum', 'mp-cele', 'staff-roll', 'ach-thanks'].some(id => document.getElementById(id)) || !!document.querySelector('.cr-fx');
  /* 👑 実績100個の瞬間：制作者が初めて姿を見せる演出 → 特別なごほうびのウインドウ（100 → 105 に広がる）。TOPページで1回だけ
     自分の力で集めた人・全実績解除・この演出が入る前から100個の人の、だれでも同じ。見たかどうかは a.king（リセットでいっしょに消える） */
  const kingDue = a => isTop() && achCount(a) >= ACH.length && !a.king;
  function playKing(next) {
    const a = ach(); if (!kingDue(a) || rwBusy() || playing()) return; a.king = Date.now(); a.pend = []; save(K_ACH, a);
    const show = () => rwLib().then(() => window.RewardWin.king(rwData({ onClose: () => { if (ov) render(); setTimeout(next || showThanks, 500); } })));
    const lib = window.CreatorShow ? Promise.resolve() : new Promise((ok, ng) => { const s = document.createElement('script'); s.src = 'common/creatorShow.js'; s.onload = ok; s.onerror = ng; document.head.appendChild(s); });
    try { if (window.LwAudio && LwAudio.duck) LwAudio.duck(.25); } catch (e) { /* 無視 */ }
    lib.then(() => window.CreatorShow.fx('unlock', { tap: true, label: '制作者が姿を現した' })).catch(() => {}).then(() => { try { if (window.LwAudio && LwAudio.duck) LwAudio.duck(1); } catch (e) { /* 無視 */ } return show(); }).catch(() => {});
  }
  /** まだ見せていないごほうびがあれば見せる。終わったら next */
  function showRewards(next) {
    const go0 = typeof next === 'function' ? next : showThanks, a = ach(), go = kingDue(a) ? () => playKing(go0) : go0; if (!(a.pend || []).some(m => m !== 100)) return rwBusy() || (isTop() && playing()) ? undefined : go();
    if (rwBusy() || (isTop() && playing())) return;
    rwLib().then(() => { const b = ach(), p = (b.pend || []).filter(m => achCount(b) >= m); if (p.includes(100)) p.splice(p.indexOf(100), 1); b.pend = []; save(K_ACH, b); if (p.length) window.RewardWin.got(p, rwData({ onAvatar: () => { open('set'); setTimeout(() => { const t = ov && ov.querySelector('#mp-av-track'); if (t) t.scrollIntoView({ block: 'center' }); }, 60); }, onClose: () => setTimeout(go, 500) })); else go(); }).catch(() => {});
  }
  function checkRewards() {
    const a = ach(), seen = a.rseen || {}, n = achCount(a);
    const fresh = REWARDS.filter(r => n >= r.need && !seen[r.id]);
    if (!fresh.length && a.rseen) return;
    fresh.forEach(r => { seen[r.id] = 1; }); a.rseen = seen; addPend(a, fresh); save(K_ACH, a);
    if (!fresh.length) return;
    const top = fresh[fresh.length - 1];
    queue.push({ rank: 'g', head: fresh.length > 1 ? `🎁 ごほうびアバターを${fresh.length}体手に入れた！` : '🎁 ごほうびアバターを手に入れた！',
      icon: avatarImg(top.id, 32), name: fresh.map(r => r.name).join('・'), desc: isTop() ? 'マイページのアバターから選べます' : 'くわしくは、TOPページに戻った時に' });
    pump();
  }
  /* 🔓 実績の数で新しい役職が解放された時の知らせ（1回出したら出さない。🔒に戻ったら、また解放した時に出す）
   *  役職は server/roles.js・lifeWolfEngine.js の unlock と同じ */
  const ROLE_UNLOCKS = [
    { need: 20, ww: '🧪 薬師',   lw: '🏥 医者' },
    { need: 40, ww: '🏛️ 村長',   lw: '🚓 警察官' },
    { need: 60, ww: '☠️ 祟り狼', lw: '🐀 寄生虫' },
    { need: 80, ww: '🦇 吸血鬼', lw: '💰 成金キツネ' },
  ];
  // 全実績解除のまとめ画面に出す、新しい役職の短い説明（team：village＝緑・wolf＝赤・third＝金）
  const ROLE_INFO = {
    ww: [
      { need: 20, icon: '🧪', name: '薬師',   team: 'village', desc: '襲われた人を、1回だけ薬で助けられる' },
      { need: 40, icon: '🏛️', name: '村長',   team: 'village', desc: '投票が2票分になる' },
      { need: 60, icon: '☠️', name: '祟り狼', team: 'wolf',    desc: '自分を占った占い師を、祟りで呪い殺す' },
      { need: 80, icon: '🦇', name: '吸血鬼', team: 'third',   desc: '2夜に1回噛んで眷属に。全員を吸血鬼陣営にすれば勝ち' },
    ],
    lw: [
      { need: 20, icon: '🏥', name: '医者',       team: 'village', desc: '脱落した人を復活／失ったお金の半分を戻す' },
      { need: 40, icon: '🚓', name: '警察官',     team: 'village', desc: '張り込みで、お金を奪った人・襲撃した人を見抜く' },
      { need: 60, icon: '🐀', name: '寄生虫',     team: 'wolf',    desc: '取りついた人の収入の10%を2ラウンドもらう' },
      { need: 80, icon: '💰', name: '成金キツネ', team: 'third',   desc: '資産1位（2位と10万円以上の差）で勝利を横取り' },
    ],
  };
  /** 🔓 全実績解除のあと：手に入ったアバターと新しい役職を、大きなウインドウで一覧にする */
  function showUnlockSummary(prevN) {
    if (!document.body) return;
    prevN = prevN || 0;   // 全実績解除の前に解除していた数：それまでに手に入れていた分は「手に入れ済み」として暗く、今回の分に NEW をつける
    const isNew = need => need > prevN;
    const newAv = REWARDS.filter(r => isNew(r.need)).length, newRole = ROLE_INFO.ww.concat(ROLE_INFO.lw).filter(r => isNew(r.need)).length;
    if (!document.getElementById('mp-sum-css')) { const st = document.createElement('style'); st.id = 'mp-sum-css'; st.textContent = `
#mp-sum{position:fixed;inset:0;z-index:9850;display:flex;align-items:center;justify-content:center;background:rgba(3,4,14,.78);backdrop-filter:blur(3px);-webkit-backdrop-filter:blur(3px);opacity:0;transition:opacity .35s;font-family:inherit}
#mp-sum.on{opacity:1}
#mp-sum .sw{width:min(860px,95vw);max-height:92vh;overflow:auto;padding:24px 26px 20px;border-radius:22px;background:linear-gradient(180deg,#1a1f48,#0f1232);border:2px solid #ffd66b;box-shadow:0 0 50px rgba(255,200,90,.35),0 20px 60px rgba(0,0,0,.6);color:#dde2fa;transform:scale(.9);transition:transform .45s cubic-bezier(.2,1.5,.4,1)}
#mp-sum.on .sw{transform:none}
#mp-sum h2{margin:0;text-align:center;font-size:24px;color:#fff;text-shadow:0 0 16px rgba(255,210,100,.6)}
#mp-sum .lead{text-align:center;font-size:13px;color:#b8bfe8;margin:4px 0 16px}
#mp-sum h3{margin:14px 0 10px;font-size:15px;color:#ffd98a;letter-spacing:.08em;display:flex;align-items:center;gap:8px}
#mp-sum h3::after{content:'';flex:1;height:1px;background:linear-gradient(90deg,rgba(255,217,138,.5),transparent)}
#mp-sum .avs{display:grid;grid-template-columns:repeat(5,1fr);gap:10px}
#mp-sum .av{display:flex;flex-direction:column;align-items:center;gap:4px;padding:12px 6px 10px;border-radius:14px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.1);animation:mpSumIn .5s cubic-bezier(.2,1.4,.4,1) both}
#mp-sum .av b{font-size:14px;color:#fff}#mp-sum .av small{font-size:11px;color:#ffd98a}
#mp-sum .roles{display:grid;grid-template-columns:1fr 1fr;gap:12px}
#mp-sum .col h4{margin:0 0 8px;font-size:13px;color:#b8c4ff;text-align:center}
#mp-sum .rl{display:flex;align-items:center;gap:10px;padding:8px 12px;margin-bottom:7px;border-radius:12px;background:rgba(255,255,255,.04);border:1px solid;border-left-width:4px;animation:mpSumIn .5s cubic-bezier(.2,1.4,.4,1) both}
#mp-sum .rl.village{border-color:rgba(90,220,140,.35);border-left-color:#4adf8a}
#mp-sum .rl.wolf{border-color:rgba(240,90,90,.35);border-left-color:#ff5a5a}
#mp-sum .rl.third{border-color:rgba(255,200,80,.35);border-left-color:#ffc23a}
#mp-sum .rl .ic{font-size:26px;width:34px;text-align:center;flex-shrink:0}
#mp-sum .rl b{font-size:14px;color:#fff}#mp-sum .rl em{font-style:normal;margin-left:6px;font-size:10px;padding:1px 6px;border-radius:8px;color:#ffe9a8;background:rgba(255,200,80,.14);border:1px solid rgba(255,200,80,.4)}
#mp-sum .rl .ds{display:block;font-size:11.5px;color:#b8bfe8;margin-top:2px;line-height:1.45}
#mp-sum .got{opacity:.45;filter:saturate(.5)}
#mp-sum .nw{display:inline-block;margin-left:6px;padding:0 6px;border-radius:7px;font-size:10px;font-weight:900;color:#08210f;background:#4adf8a;box-shadow:0 0 8px rgba(80,240,150,.7);vertical-align:middle}
#mp-sum .gt{display:inline-block;margin-left:6px;font-size:10px;color:#9aa3d8;vertical-align:middle}
#mp-sum .kb{display:flex;align-items:center;gap:16px;margin-top:14px;padding:9px 18px;border-radius:14px;border:1px solid #8a5cff;background:linear-gradient(100deg,#3a1f86,#150a30 60%);box-shadow:0 0 22px rgba(140,90,255,.45)}#mp-sum .kb img{height:84px;filter:drop-shadow(0 0 12px rgba(170,110,255,.95))}#mp-sum .kb b{display:block;font-size:20px;letter-spacing:.2em;color:#e0ceff}#mp-sum .kb small{color:#b7a4e8;font-size:13px}
@media(max-height:900px) and (min-width:700px){#mp-sum .sw{padding:12px 24px 10px;zoom:.88;max-height:109vh}#mp-sum .av{padding:7px 6px 6px;gap:2px}#mp-sum .rl{padding:5px 12px;margin-bottom:5px}#mp-sum .col h4{margin-bottom:4px}#mp-sum .sw .note{margin-top:3px}#mp-sum .sw .ok{margin-top:9px;padding:9px 46px}#mp-sum .lead{margin-bottom:6px}#mp-sum h3{margin:8px 0 6px}#mp-sum .kb{margin-top:8px;padding:5px 18px}#mp-sum .kb img{height:58px}}
#mp-sum .note{text-align:center;font-size:12px;color:#9aa3d8;margin-top:6px}
#mp-sum .ok{display:block;margin:16px auto 0;padding:11px 46px;border-radius:14px;border:none;font-size:16px;font-weight:900;color:#2a1800;background:linear-gradient(90deg,#ffe48a,#ffb347);box-shadow:0 0 18px rgba(255,200,90,.45);cursor:pointer}
@keyframes mpSumIn{from{opacity:0;transform:translateY(12px) scale(.9)}}
@media(max-width:600px){#mp-sum .avs{grid-template-columns:repeat(3,1fr)}#mp-sum .roles{grid-template-columns:1fr}}`; document.head.appendChild(st); }
    const el = document.createElement('div'); el.id = 'mp-sum';
    const mark = need => isNew(need) ? '<span class="nw">NEW</span>' : '<span class="gt">✓ 手に入れ済み</span>';
    const roleCol = (title, list, d0) => `<div class="col"><h4>${title}</h4>${list.map((r, i) => `<div class="rl ${r.team}${isNew(r.need) ? '' : ' got'}" style="animation-delay:${(d0 + i * 0.08).toFixed(2)}s"><div class="ic">${r.icon}</div><div><b>${esc(r.name)}</b><em>実績${r.need}個</em>${mark(r.need)}<span class="ds">${esc(r.desc)}</span></div></div>`).join('')}</div>`;
    const lead = newAv || newRole
      ? `${[newAv ? `ごほうびアバター ${newAv}体` : '', newRole ? `新しい役職 ${newRole}つ` : ''].filter(Boolean).join('と、')}が、新しく使えるようになりました`
      : 'アバターと役職は、すべて手に入れ済みです';
    el.innerHTML = `<div class="sw"><h2>🏆 全実績解除で手に入ったもの</h2><div class="lead">${lead}</div>
      <h3>🎁 ごほうびアバター</h3><div class="avs">${REWARDS.map((r, i) => `<div class="av${isNew(r.need) ? '' : ' got'}" style="animation-delay:${(0.1 + i * 0.08).toFixed(2)}s">${avatarImg(r.id, 64)}<b>${esc(r.name)}</b><small>${r.rank}　実績${r.need}個</small><div>${mark(r.need)}</div></div>`).join('')}</div>
      <div class="note">マイページの「アバター」から選べます</div>
      <h3>🔓 新しい役職</h3><div class="roles">${roleCol('🐺 人狼ONLINE', ROLE_INFO.ww, 0.5)}${roleCol('🎲 LIFE WOLF', ROLE_INFO.lw, 0.6)}</div>
      <div class="note">ホストの「役職設定」から使えます（🟩村人陣営　🟥人狼陣営　🟨第三陣営）</div>
      ${kingDue(ach()) ? '<div class="kb"><img alt="" src="image/creator_shadow.webp"><div><b>？？？</b><small>まだ、何かがいる…</small></div></div>' : ''}
      <button class="ok">${kingDue(ach()) ? '次へ' : 'OK'}</button></div>`;
    document.body.appendChild(el);
    try { if (window.LwAudio) LwAudio.sfx('reveal'); } catch (e) { /* 無視 */ }
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('on')));
    const close = () => { el.classList.remove('on'); setTimeout(() => { el.remove(); if (kingDue(ach())) playKing(); }, 380); };
    el.querySelector('.ok').addEventListener('click', close);
    el.addEventListener('click', e => { if (e.target === el) close(); });
  }
  function checkRoleUnlocks() {
    const a = ach(), seen = a.useen || {}, n = achCount(a);
    ROLE_UNLOCKS.forEach(r => { if (n < r.need) delete seen[r.need]; });   // 🔒に戻った分は忘れる
    const fresh = ROLE_UNLOCKS.filter(r => n >= r.need && !seen[r.need]);
    const first = !a.useen;   // この仕組みが入る前から解放していた分は、まとめて1回だけ知らせる
    fresh.forEach(r => { seen[r.need] = 1; }); a.useen = seen; if (!first) addPend(a, fresh); save(K_ACH, a);
    if (!fresh.length) return;
    queue.push({ rank: 'role', icon: '🔓',
      head: fresh.length > 1 ? `🔓 新しい役職が解放されました！（${fresh.length}組）` : `🔓 新しい役職が解放されました！（実績${fresh[0].need}個）`,
      name: `人狼ONLINE：${fresh.map(r => r.ww).join('・')}　／　LIFE WOLF：${fresh.map(r => r.lw).join('・')}`,
      desc: first && fresh.length > 1 ? 'これまでに解放した役職です。ホストの「役職設定」から使えます' : isTop() ? 'ホストの「役職設定」から使えます' : 'くわしくは、TOPページに戻った時に' });
    pump();
  }
  /* ───────── 実績の解除・回数 ───────── */
  /** 🧑🔑 前から条件を満たしている人にも、ページを開いたときに解除する */
  function checkProfileAch() {
    const p = prefs();
    if (p.avatar) unlock('all_avatar');
    // 🔑「秘密を知る者」は、実際に合言葉を入れたときだけ解除する（前の記録からは解除しない）
  }
  setTimeout(() => { try { checkProfileAch(); checkRewards(); checkRoleUnlocks(); } catch (e) { /* 無視 */ } }, 1500);
  const queue = []; let showing = false;
  function unlock(id) {
    const def = ACH_BY[id] || EX_BY[id]; if (!def) return false;
    const a = ach(); if (a.unlocked[id] || (EX_BY[id] && !exOpen(a))) return false;
    a.unlocked[id] = Date.now(); save(K_ACH, a);
    queue.push(def); pump();
    // 解除した数で決まる実績（今ある実績だけを数える。消した実績は数えない）
    const n = achCount(a);
    ACH.filter(x => x.count === '_ach' && n >= x.target).forEach(x => unlock(x.id));
    checkRewards(); checkRoleUnlocks(); if (thanksReady(ach())) unlock('x_thanks');
    return true;
  }
  function add(key, n, max) {
    const a = ach(); a.counts[key] = (a.counts[key] || 0) + (n || 1);
    if (max) a.counts[key] = Math.min(max, a.counts[key]);
    save(K_ACH, a);
    ACH.filter(x => x.count === key && a.counts[key] >= x.target).forEach(x => unlock(x.id));
    return a.counts[key];
  }
  /** 種類を集める（同じものは1回だけ数える） */
  function collect(setKey, item) {
    const a = ach(); const s = a.sets[setKey] = a.sets[setKey] || [];
    if (s.includes(item)) return s.length;
    s.push(item); a.counts[setKey] = s.length; save(K_ACH, a);
    ACH.filter(x => x.count === setKey && s.length >= x.target).forEach(x => unlock(x.id));
    return s.length;
  }
  /** エンディングを最後まで見た（endingFx.js から呼ばれる。スキップした時は呼ばれない） */
  function endingWatched(scene) {
    ACH.filter(x => x.scene === scene).forEach(x => unlock(x.id));
    const g = scene.startsWith('ww_') ? 'ww' : 'lw';
    collect('end_' + g, scene); collect('end_all', scene);
  }
  const hasNew = () => { const a = ach(); return Object.keys(a.unlocked).some(id => !a.seen[id]); };
  function markSeen() { const a = ach(); Object.keys(a.unlocked).forEach(id => { a.seen[id] = true; }); save(K_ACH, a); }

  /* ───────── 実績解除の知らせ（画面の上に小さく出る） ───────── */
  const TOAST_CSS = `#mp-toast{position:fixed;top:18px;left:50%;transform:translate(-50%,-140%);z-index:9800;display:flex;align-items:center;gap:12px;padding:10px 20px 10px 12px;border-radius:30px;
background:linear-gradient(90deg,#2a1f5a,#3a1f4a);border:1px solid #c99a2e;box-shadow:0 8px 30px rgba(0,0,0,.5),0 0 22px rgba(255,200,90,.3);font-family:inherit;transition:transform .5s cubic-bezier(.2,1.4,.4,1);pointer-events:none;max-width:92vw}
@media (max-width:768px){#mp-toast{width:max-content;box-sizing:border-box;max-width:calc(100vw - 20px)}}
#mp-toast.on{transform:translate(-50%,0)}
#mp-toast .ic{width:40px;height:40px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:20px;flex-shrink:0}
#mp-toast .ic.g{background:radial-gradient(#ffe48a,#c99a2e);box-shadow:0 0 12px rgba(255,210,90,.6)}
#mp-toast .ic.s{background:radial-gradient(#f2f4ff,#9aa3c0);box-shadow:0 0 10px rgba(200,210,255,.5)}
#mp-toast .ic.b{background:radial-gradient(#ffc69a,#b06a3a)}
#mp-toast .ic.r{background:conic-gradient(#ff8f8f,#ffd76a,#a4ff8f,#7ad8ff,#c79bff,#ff8f8f);box-shadow:0 0 14px rgba(255,255,255,.7)}
#mp-toast.role{background:linear-gradient(90deg,#123a2a,#1f2a5a);border-color:#4adf8a;box-shadow:0 8px 30px rgba(0,0,0,.5),0 0 26px rgba(80,240,150,.45)}
#mp-toast .ic.role{background:radial-gradient(#c8ffd8,#2aa860);box-shadow:0 0 14px rgba(90,255,160,.7)}
#mp-toast.role small{color:#8affb8}
#mp-toast small{display:block;font-size:11px;color:#ffd98a;letter-spacing:.12em}
#mp-toast b{display:block;color:#fff;font-size:16px}
#mp-toast span{display:block;font-size:11px;color:#b8b0e0}`;
  /** エンディングムービー・勝利演出の間は、実績などの通知を出さずに待つ（ムービーの文字にかぶらないように） */
  let waitT = null, waitSince = 0;
  function fxPlaying() {
    if (document.getElementById('end-fx')) return true;
    return ['lw-drama', 'ww-drama'].some(id => { const el = document.getElementById(id); return el && el.className && el.innerHTML.trim() && /win|vp-|on/.test(el.className); });
  }
  function pump() {
    if (showing || !queue.length || !document.body) return;
    // 念のため：30秒以上待ったら、演出中でも出す（ずっと出ないままにはしない）
    if (fxPlaying() && (!waitSince || Date.now() - waitSince < 30000)) { if (!waitSince) waitSince = Date.now(); if (!waitT) waitT = setTimeout(() => { waitT = null; pump(); }, 700); return; }
    waitSince = 0;
    showing = true;
    const def = queue.shift();
    if (!document.getElementById('mp-toast-css')) { const s = document.createElement('style'); s.id = 'mp-toast-css'; s.textContent = TOAST_CSS; document.head.appendChild(s); }
    const el = document.createElement('div'); el.id = 'mp-toast';
    if (def.rank === 'role') el.className = 'role';   // 🔓 役職の解放は少し長めに・緑の縁
    el.innerHTML = `<div class="ic ${def.rank}">${def.icon}</div><div><small>${def.head || `🏆 実績解除！ ${RANK[def.rank].medal}`}</small><b>${esc(def.name)}</b><span>${esc(def.desc)}</span></div>`;
    document.body.appendChild(el);
    // スマホの結果画面では、「○○陣営の勝利！」にかぶらないよう、その下に出す
    if (innerWidth <= 768) {
      const h = [...document.querySelectorAll('#winner-banner, #winner-sub')].map(e => e.getBoundingClientRect()).filter(r => r.height && r.top < 130 && r.bottom > 18);
      if (h.length) el.style.top = Math.round(Math.max(...h.map(r => r.bottom)) + 8) + 'px';
    }
    try { if (window.LwAudio) LwAudio.sfx(def.rank === 'role' ? 'reveal' : def.rank === 'g' ? 'extend' : 'extendVote'); } catch (e) { /* 無視 */ }
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('on')));
    setTimeout(() => { el.classList.remove('on'); setTimeout(() => { el.remove(); showing = false; pump(); }, 550); }, def.rank === 'role' ? 5200 : 3600);
  }

  /* ───────── 遊んでいる途中の記録 ─────────
     再読み込みや切断で戻ってきても続きから数えられるように、ゲームごとに保存する（新しい6ゲーム分だけ） */
  function saveTrack(key, d) {
    const all = load(K_TRACK, {}); all[key] = { at: Date.now(), d };
    Object.keys(all).sort((x, y) => all[y].at - all[x].at).slice(6).forEach(k => delete all[k]);
    save(K_TRACK, all);
  }
  const loadTrack = key => (load(K_TRACK, {})[key] || {}).d || null;

  /* ───────── 戦績の記録（ゲームが終わった時に1回） ─────────
     info：{ key（同じゲームを2回数えないため）, role, roleName, roleIcon, team, won, alive, players, mode, asset, rank } */
  function recordGame(game, info) {
    const a0 = ach(), done = load(K_DONE, { keys: [] });
    if (info.key && (a0.lastGameKey === info.key || (done.keys || []).includes(info.key))) return false;
    if (info.key) save(K_DONE, { keys: [info.key].concat(done.keys || []).slice(0, 40) });
    a0.lastGameKey = info.key || null; save(K_ACH, a0);
    const st = stats(), g = st[game];
    g.plays++; if (info.won) g.wins++;
    const r = g.roles[info.role] = g.roles[info.role] || { name: info.roleName || info.role, icon: info.roleIcon || '', plays: 0, wins: 0 };
    r.plays++; if (info.won) r.wins++; r.name = info.roleName || r.name; r.icon = info.roleIcon || r.icon;
    if (game === 'lw') { if (info.mode === 'survive') g.survive++; else g.elim++; if (info.asset > (g.maxAsset || 0)) g.maxAsset = info.asset; }
    st.recent.unshift({ game, at: Date.now(), won: !!info.won, roleName: info.roleName, roleIcon: info.roleIcon, players: info.players, mode: info.mode, asset: info.asset, note: info.note || '' });
    st.recent = st.recent.slice(0, 10);
    // 連勝・連敗（2つのゲームを合わせて）
    const loseBefore = st.loseStreak || 0;
    if (info.won) { st.winStreak = (st.winStreak || 0) + 1; st.loseStreak = 0; } else { st.loseStreak = loseBefore + 1; st.winStreak = 0; }
    save(K_STATS, st);
    if (st.winStreak >= 3) unlock('all_streak3');
    if (info.won && loseBefore >= 5) unlock('all_comeback');
    const hr = new Date().getHours(); if (hr >= 0 && hr < 4) unlock('all_night');
    // 回数の実績
    add('plays'); add(game + '_plays');
    collect('games', game); if ((ach().sets.games || []).length >= 2) unlock('all_both');
    if (info.friends && info.friends.length) recordFriends(game, info);
    return true;
  }
  /** 🤝 友達（CPUではない人）と遊んだゲーム。info.friends = [{ name, team }], info.host = 自分が部屋を作ったか, info.top = 資産1位（LIFE WOLF） */
  function recordFriends(game, info) {
    const st = stats(), f = st.fr, fs = info.friends.filter(x => x && x.name).slice(0, 300);
    f.games++; f[game] = (f[game] || 0) + 1; if (info.host) f.host++; if (info.won) f.wins++;
    fs.forEach(x => { f.byName[x.name] = (f.byName[x.name] || 0) + 1; if (info.team && x.team && x.team !== info.team) f.rivals[x.name] = (f.rivals[x.name] || 0) + 1; });
    save(K_STATS, st);
    unlock('fr_first');
    if (info.host) { unlock('fr_hostfirst'); add('fr_host'); }
    const humans = fs.length + 1;
    if (humans >= 8) unlock('fr_party8');
    if (info.won) add('fr_win');
    fs.forEach(x => collect('fr_names', x.name));
    const a = ach(), best = Math.max(0, ...Object.values(f.byName)), rb = Math.max(0, ...Object.values(f.rivals));
    a.counts.fr_best = best; a.counts.fr_rivalbest = rb; save(K_ACH, a);
    if (best >= 5) unlock('fr_regular');
    if (rb >= 5) unlock('fr_rival');
    if (game === 'lw' && info.top) unlock('fr_lwtop');
  }

  /* ════════ 🔑 合言葉（プレイヤー名の欄に入れて保存すると起きる。名前は変わらない） ════════ */
  const norm = w => String(w || '').trim().replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)).replace(/\s+/g, '');
  const TOGGLES = { sakura: ['🌸', 'さくら'], snow: ['❄️', 'ゆき'], blood: ['🌕', 'ブラッドムーン'], retro: ['👾', 'レトロ'], chip8: ['🎮', '8ビット'], unlimited: ['♾️', '人数制限解除'] };
  const SECRETS = {
    'さくら': 'sakura', '桜': 'sakura', 'サクラ': 'sakura',
    'ゆき': 'snow', '雪': 'snow', 'ユキ': 'snow',
    'ブラッドムーン': 'blood', 'ぶらっどむーん': 'blood',
    'レトロ': 'retro', 'れとろ': 'retro',
    '8ビット': 'chip8', '8びっと': 'chip8', '8bit': 'chip8',
    'エンディング': 'endings', 'えんでぃんぐ': 'endings',
    'オープニング': 'openings', 'おーぷにんぐ': 'openings',
    'パチンコ': 'pachinko', 'ぱちんこ': 'pachinko',
    'スロット': 'slot', 'すろっと': 'slot',
    'ミニゲーム': 'minigame', 'みにげーむ': 'minigame',
    '人数制限解除': 'unlimited', 'にんずうせいげんかいじょ': 'unlimited', 'ニンズウセイゲンカイジョ': 'unlimited',
    '今日の運勢': 'fortune', 'きょうのうんせい': 'fortune', '運勢': 'fortune',
  };
  function runSecret(word) {
    const key = SECRETS[norm(word)];
    if (!key) return false;
    unlock('all_secret');   // 🔑 秘密を知る者
    if (TOGGLES[key]) {
      const on = !prefs()[key]; setPref(key, on);
      const [ic, nm] = TOGGLES[key];
      notice(`✨ 合言葉「${nm}」 ${ic} ${on ? 'ON' : 'OFF'}`, key === 'unlimited' ? (on ? 'あなたが作る部屋は、人数の上限がなくなります（人狼ONLINE 200人・LIFE WOLF 30人まで）。もう一度入れると元に戻ります' : '部屋の人数の上限を元に戻しました（次に作る部屋から）') : (on ? 'もう一度入れると元に戻ります' : '元に戻しました'));
      if (key === 'chip8' && on) try { window.LwAudio && LwAudio.sfx('win'); } catch (e) { /* 無視 */ }
      return true;
    }
    if (key === 'endings') { close(); setTimeout(galleryEndings, 350); return true; }
    if (key === 'openings') { close(); setTimeout(galleryOpenings, 350); return true; }
    if (key === 'fortune') { showFortune(); return true; }
    if (key === 'slot' && window.Slot) { close(); setTimeout(() => Slot.open(), 300); return true; }
    if (key === 'pachinko' && window.Pachinko) { close(); setTimeout(() => Pachinko.open(), 300); return true; }
    if (key === 'minigame' && window.MiniGame) { close(); setTimeout(() => MiniGame.open(), 300); return true; }
    return false;
  }
  /** 小さなお知らせ（画面の上） */
  function notice(title, sub) {
    if (!document.getElementById('mp-toast-css')) { const s = document.createElement('style'); s.id = 'mp-toast-css'; s.textContent = TOAST_CSS; document.head.appendChild(s); }
    const old = document.getElementById('mp-notice'); if (old) old.remove();
    const el = document.createElement('div'); el.id = 'mp-toast'; el.setAttribute('data-n', '1'); el.id = 'mp-notice';
    el.style.cssText = 'position:fixed;top:18px;left:50%;transform:translate(-50%,-140%);z-index:9950;display:flex;align-items:center;gap:10px;padding:10px 20px;border-radius:30px;background:linear-gradient(90deg,#1f2a5a,#3a1f5a);border:1px solid #8a6bff;box-shadow:0 8px 30px rgba(0,0,0,.5);transition:transform .45s cubic-bezier(.2,1.4,.4,1);pointer-events:none;color:#fff;font-family:inherit;max-width:92vw';
    el.innerHTML = `<div><b style="display:block;font-size:15px">${esc(title)}</b>${sub ? `<span style="display:block;font-size:11px;color:#b8b0e0">${esc(sub)}</span>` : ''}</div>`;
    document.body.appendChild(el);
    requestAnimationFrame(() => requestAnimationFrame(() => { el.style.transform = 'translate(-50%,0)'; }));
    setTimeout(() => { el.style.transform = 'translate(-50%,-140%)'; setTimeout(() => el.remove(), 500); }, 3000);
  }
  /** 🎬 エンディング観賞：全種類を、下の一覧の順（人狼ONLINE → LIFE WOLF）に続けて流す（スキップ＝次へ、Esc＝終了）。観賞では実績は解除されない
      数字や名前は見本。エンディングを足したら、ここにも1行足す */
  const GALLERY_STATS = {
    ww_village: [{ label: '生き残った村人', value: '5人' }, { label: '決着', value: '4日目' }], ww_wolf: [{ label: '生き残った人狼', value: '2人' }, { label: '決着', value: '3日目' }],
    ww_fox: [{ label: '最後まで化かしきった妖狐', value: 'CPU4' }], ww_lover: [{ label: '最後まで生き残った二人', value: 'CPU1＆CPU2' }],
    ww_joker: [{ label: 'ジョーカー', value: 'CPU3' }], ww_angel: [{ label: 'てるてる坊主', value: 'CPU5' }], ww_saint: [{ label: '処刑された聖女', value: 'CPU6' }],
    ww_vampire: [{ label: '生き残った吸血鬼陣営', value: '3人' }, { label: '決着', value: '5日目' }],
    lw_village_elim: [{ label: '生き残った村人陣営', value: '4人' }, { label: '決着', value: 'ラウンド 7' }],
    lw_village_survive: [{ label: '村人陣営の平均資産', value: '1,284,000円' }, { vs: true }, { label: '人狼陣営の平均資産', value: '962,000円' }],
    lw_wolf_elim: [{ label: '生き残った人狼陣営', value: '2人' }, { label: '決着', value: 'ラウンド 5' }],
    lw_wolf_survive: [{ label: '人狼陣営の平均資産', value: '1,860,000円' }, { vs: true }, { label: '村人陣営の平均資産', value: '702,000円' }],
    lw_fox_elim: [{ label: '成金キツネ', value: 'CPU2' }, { label: '資産', value: '2,450,000円' }],
    lw_fox_survive: [{ label: '成金キツネ', value: 'CPU7' }, { label: '資産', value: '3,120,000円' }],
  };
  let galleryOn = false;
  async function galleryEndings() {
    if (!window.EndingFx || galleryOn) return;
    galleryOn = true; notice('🎬 エンディング観賞', 'スキップで次へ ／ Esc で終わります');
    const esc2 = e => { if (e.key === 'Escape') { galleryOn = false; EndingFx.stop(); } };
    document.addEventListener('keydown', esc2);
    const order = [...new Set([...Object.keys(GALLERY_STATS), ...EndingFx.scenes])].filter(sc => EndingFx.scenes.includes(sc));   // 一覧に書き忘れたものも、最後に流す
    for (const sc of order) { if (!galleryOn) break; const ok = await EndingFx.play({ scene: sc, stats: GALLERY_STATS[sc] || [], noAch: true }); if (!ok) break; await new Promise(r => setTimeout(r, 500)); }
    document.removeEventListener('keydown', esc2); galleryOn = false;
  }
  /** 🎬 オープニング観賞：人狼ONLINE → LIFE WOLF（脱落あり）→ LIFE WOLF（脱落なし） */
  async function galleryOpenings() {
    if (!window.EndingFx || galleryOn) return;
    galleryOn = true; notice('🎬 オープニング観賞', 'スキップで次へ ／ Esc で終わります');
    const esc2 = e => { if (e.key === 'Escape') { galleryOn = false; EndingFx.stop(); } };
    document.addEventListener('keydown', esc2);
    for (const sc of ['ww', 'lw_elim', 'lw_survive']) {
      if (!galleryOn) break;
      const ok = await EndingFx.opening({ scene: sc });
      await new Promise(r => setTimeout(r, 700)); EndingFx.stop();   // 暗くなったところで次へ
      if (!ok) break; await new Promise(r => setTimeout(r, 900));
    }
    document.removeEventListener('keydown', esc2); galleryOn = false;
  }
  /** 🔮 今日の運勢：日付で決まる（同じ日なら何度見ても同じ）。何にも影響しないおまけ */
  function showFortune() {
    const d = new Date(), seedStr = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}|${prefs().name || ''}`;
    let h = 2166136261; for (let i = 0; i < seedStr.length; i++) { h ^= seedStr.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    const rnd = () => { h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0; h = Math.imul(h ^ (h >>> 13), 3266489909) >>> 0; h ^= h >>> 16; return (h >>> 0) / 4294967296; };
    const pick = arr => arr[Math.floor(rnd() * arr.length)];
    const luckT = [['大吉', '#ffd75e', 12], ['中吉', '#ffb347', 20], ['小吉', '#9dff8a', 22], ['吉', '#7ad0ff', 24], ['末吉', '#c8a8ff', 16], ['凶', '#ff7a8a', 6]];
    let r = rnd() * 100, luck = luckT[0]; for (const t of luckT) { if ((r -= t[2]) < 0) { luck = t; break; } }
    const roles = ['🔮 占い師', '🛡️ 狩人', '👻 霊媒師', '🐺 人狼', '🤡 狂人', '🦊 妖狐', '⚔️ 騎士', '🃏 ジョーカー', '🏘️ 村人', '🎰 ギャンブラー', '⚖️ 弁護士', '🕵️ 探偵'];
    const squares = ['💼 仕事マス', '🎲 ラッキーマス', '🤝 縁マス', '🏛️ 社会マス'];
    const msgs = { '大吉': ['今日は何をやってもうまくいく日。強気の推理が当たるかも！', 'サイコロの目もあなたの味方。思い切って攻めましょう'],
      '中吉': ['冷静な一言が、村を救うかもしれません', '仲間を信じると、いいことがありそう'],
      '小吉': ['小さな違和感を大切に。それが人狼の手がかりです', 'こつこつ貯めた資産が、最後に効いてきます'],
      '吉': ['いつも通りが一番。落ち着いて遊びましょう', '話し合いで、意外な味方が見つかるかも'],
      '末吉': ['今日は慎重に。疑いすぎず、信じすぎず', '後半に運が向いてきます。あきらめないで'],
      '凶': ['今日はちょっと疑われやすいかも……。笑顔を忘れずに', '大きな賭けは明日にしておきましょう'] };
    const role = pick(roles), sq = pick(squares), msg = pick(msgs[luck[0]]), num = 1 + Math.floor(rnd() * 6);
    const old = document.getElementById('mp-fortune'); if (old) old.remove();
    const el = document.createElement('div'); el.id = 'mp-fortune';
    el.style.cssText = 'position:fixed;inset:0;z-index:9900;display:flex;align-items:center;justify-content:center;background:rgba(3,4,14,.6);backdrop-filter:blur(2px)';
    el.innerHTML = `<div style="width:min(360px,90vw);padding:22px 24px;border-radius:20px;text-align:center;background:linear-gradient(160deg,#241a4a,#14102e);border:2px solid ${luck[1]};box-shadow:0 0 40px ${luck[1]}55;color:#e8e4ff;font-family:inherit">
      <div style="font-size:13px;letter-spacing:.3em;color:#b8b0e0">🔮 今日の運勢</div>
      <div style="font-size:12px;color:#8a83b8;margin-top:4px">${d.getMonth() + 1}月${d.getDate()}日</div>
      <div style="font-size:54px;font-weight:900;color:${luck[1]};text-shadow:0 0 24px ${luck[1]};margin:8px 0">${luck[0]}</div>
      <div style="font-size:14px;line-height:1.7;margin-bottom:12px">${esc(msg)}</div>
      <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;font-size:12px">
        <div style="background:#1a1640;border-radius:10px;padding:8px"><div style="color:#8a83b8">おすすめ役職</div><b style="font-size:13px">${role}</b></div>
        <div style="background:#1a1640;border-radius:10px;padding:8px"><div style="color:#8a83b8">ラッキーマス</div><b style="font-size:13px">${sq}</b></div>
        <div style="background:#1a1640;border-radius:10px;padding:8px"><div style="color:#8a83b8">ラッキーな目</div><b style="font-size:18px">🎲 ${num}</b></div></div>
      <button style="margin-top:16px;padding:9px 26px;border-radius:20px;border:1px solid #6a5cff;background:#2a2470;color:#fff;font-size:14px;cursor:pointer;font-family:inherit">閉じる</button></div>`;
    el.addEventListener('click', e => { if (e.target === el || e.target.tagName === 'BUTTON') el.remove(); });
    document.body.appendChild(el);
    try { if (window.LwAudio) LwAudio.sfx(luck[0] === '凶' ? 'neutral' : 'reveal'); } catch (e) { /* 無視 */ }
  }

  /** 🔓 全実績解除（合言葉の隠しボタン）：実績だけを全部解除する。戦績はそのまま。知らせは1回だけ */
  function unlockAll() {
    const a = ach(), now = Date.now(), prevN = achCount(a);   // 解除する前の数（それまでに手に入れていたものを区別する）
    ACH.forEach(x => { if (!a.unlocked[x.id]) a.unlocked[x.id] = now; a.seen[x.id] = true; });
    // 🎁🔓 アバターと役職の小さい通知は出さず（出したことにする）、お祝いのあとに大きなウインドウでまとめて見せる
    a.pend = []; a.rseen = Object.fromEntries(REWARDS.map(r => [r.id, 1])); a.useen = Object.fromEntries(ROLE_UNLOCKS.map(r => [r.need, 1]));
    save(K_ACH, a); notifyBadge(); setTimeout(() => showUnlockSummary(prevN), 3500);
    if (!document.getElementById('mp-cele-css')) { const st = document.createElement('style'); st.id = 'mp-cele-css';
      st.textContent = `#mp-cele{position:fixed;inset:0;z-index:9900;display:flex;align-items:center;justify-content:center;pointer-events:none;overflow:hidden;background:radial-gradient(ellipse at center,rgba(40,20,70,.55),rgba(0,0,0,0) 70%);animation:mpCeleIn .4s ease}
#mp-cele .box{padding:22px 34px;border-radius:20px;text-align:center;background:linear-gradient(135deg,#2a1f5a,#4a1f4a);border:2px solid #ffd66b;box-shadow:0 0 50px rgba(255,200,90,.55);animation:mpCelePop .7s cubic-bezier(.2,1.6,.4,1)}
#mp-cele .box b{display:block;font-size:30px;color:#fff;text-shadow:0 0 18px rgba(255,210,100,.8)}#mp-cele .box span{display:block;font-size:20px;color:#ffd98a;margin-top:6px;font-weight:800;letter-spacing:.1em}
#mp-cele i{position:absolute;top:-20px;width:9px;height:14px;animation:mpCeleFall linear forwards}
@keyframes mpCeleIn{from{opacity:0}}@keyframes mpCelePop{0%{transform:scale(.4);opacity:0}100%{transform:none;opacity:1}}@keyframes mpCeleFall{to{transform:translateY(110vh) rotate(720deg)}}`;
      document.head.appendChild(st); }
    const el = document.createElement('div'); el.id = 'mp-cele';
    const cols = ['#ffd75e', '#ff7a7a', '#7ad0ff', '#9dff8a', '#e0a0ff', '#ffb347'];
    el.innerHTML = Array.from({ length: 90 }, () => `<i style="left:${Math.random() * 100}%;background:${cols[Math.floor(Math.random() * cols.length)]};animation-duration:${(2 + Math.random() * 2).toFixed(2)}s;animation-delay:${(Math.random() * .8).toFixed(2)}s"></i>`).join('')
      + `<div class="box"><b>🏆 全実績解除！</b><span>${ACH.length} / ${ACH.length}</span></div>`;
    document.body.appendChild(el);
    try { if (window.LwAudio) LwAudio.sfx('villageWin'); } catch (e) { /* 無視 */ }
    setTimeout(() => { el.style.transition = 'opacity .6s'; el.style.opacity = '0'; setTimeout(() => el.remove(), 650); }, 3200);
  }

  /* ════════════════ 👤 マイページの画面（TOPページで開く） ════════════════ */
  const UI_CSS = `#mp-ov{position:fixed;inset:0;z-index:9500;background:rgba(3,4,14,.72);backdrop-filter:blur(3px);-webkit-backdrop-filter:blur(3px);display:flex;align-items:center;justify-content:center;opacity:0;transition:opacity .25s}
#mp-ov.on{opacity:1}
#mp-ov *{box-sizing:border-box}
#mp-ov .panel{width:min(880px,95vw);height:min(660px,92vh);border-radius:20px;background:linear-gradient(180deg,#151a3e,#0e1130);border:1px solid #3a3f8a;box-shadow:0 20px 60px rgba(0,0,0,.6);display:flex;flex-direction:column;overflow:hidden;color:#d8def8;font-family:'Segoe UI',system-ui,sans-serif}
#mp-ov .hd{display:flex;align-items:center;justify-content:space-between;padding:16px 22px 0}
#mp-ov .hd h2{font-size:20px;color:#fff;letter-spacing:.06em;margin:0}
#mp-ov .x{width:34px;height:34px;border-radius:50%;border:1px solid #3a3f7a;background:none;color:#9aa3d8;font-size:16px;cursor:pointer}
#mp-ov .tabs{display:flex;gap:6px;padding:14px 22px 0;border-bottom:1px solid #262b5e}
#mp-ov .tab{padding:10px 20px;border-radius:12px 12px 0 0;color:#8a93c8;font-size:15px;position:relative;background:none;border:none;cursor:pointer;font-family:inherit}
#mp-ov .tab.on{background:#1f2558;color:#fff;font-weight:700;box-shadow:inset 0 3px 0 #b06bff}
#mp-ov .tab .new{position:absolute;top:1px;right:0;font-size:9px;background:#ff4b6b;color:#fff;border-radius:8px;padding:1px 5px;font-weight:800}
#mp-ov .body{flex:1;overflow:auto;padding:18px 22px}
#mp-ov .grid2{display:grid;grid-template-columns:1fr 1fr;gap:16px}
@media (max-width:720px){#mp-ov .grid2{grid-template-columns:1fr}#mp-ov .ach{grid-template-columns:1fr!important}#mp-ov .kpis{grid-template-columns:1fr 1fr!important}#mp-ov .gcards{grid-template-columns:1fr!important}}
#mp-ov .sec{margin-bottom:16px}
#mp-ov .sec h3{font-size:13px;color:#9aa6e0;letter-spacing:.12em;margin:0 0 8px}
#mp-ov .row{display:flex;align-items:center;gap:12px;background:#12163a;border:1px solid #232860;border-radius:12px;padding:10px 14px;margin-bottom:6px;flex-wrap:wrap}
#mp-ov .lb{min-width:110px;font-size:14px;color:#cfd6f8}
#mp-ov .av-big{width:76px;height:76px;border-radius:50%;display:flex;align-items:center;justify-content:center;flex:none;background:#0c0f2a;border:1px solid #3a4190}
#mp-ov .grid2>div{min-width:0}
#mp-ov .av-car{display:flex;align-items:center;gap:6px;min-width:0}
#mp-ov .av-track{flex:1;min-width:0;display:flex;gap:8px;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;padding:4px 2px;-webkit-overflow-scrolling:touch}
#mp-ov .av-track::-webkit-scrollbar{display:none}
#mp-ov .av-card{flex:0 0 calc((100% - 32px) / 5);min-width:70px;scroll-snap-align:start;position:relative;display:flex;flex-direction:column;align-items:center;gap:3px;padding:8px 2px 6px;border-radius:14px;cursor:pointer;font:inherit;color:#dfe3ff;background:#12163a;border:2px solid #232860;box-sizing:border-box}
#mp-ov .av-card:hover{border-color:#4a51a0}
#mp-ov .av-card.on{background:linear-gradient(180deg,#3a2f7a,#241c58);border-color:#b06bff;box-shadow:0 0 12px rgba(176,107,255,.45)}
#mp-ov .av-card i{position:absolute;top:2px;right:6px;font-style:normal;font-size:11px;color:#ffd56a}
#mp-ov .av-pic{width:64px;height:64px;display:flex;align-items:center;justify-content:center}
#mp-ov .av-nm{font-size:10.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%;letter-spacing:-.02em}
#mp-ov .av-nav{flex:none;width:28px;height:52px;border-radius:10px;border:1px solid #3a4190;background:#14173a;color:#cfd3ff;cursor:pointer;font-size:13px}
#mp-ov .av-nav:disabled{opacity:.3;cursor:default}#mp-ov .av-nav.hide{display:none}
#mp-ov .av-card.rw{border-color:var(--rwc);box-shadow:0 0 10px var(--rwg)}#mp-ov .av-card.rw .rk{position:absolute;top:3px;left:6px;font-size:9px;color:var(--rwc);letter-spacing:-1px}
#mp-ov .av-card.rw.on{border-color:#fff;box-shadow:0 0 14px var(--rwg),inset 0 0 0 1px var(--rwc)}
#mp-ov .av-card.lock{cursor:default}#mp-ov .av-card.lock .av-pic img{filter:brightness(0) opacity(.55);animation:none}#mp-ov .av-card.lock .av-nm{font-size:10px;color:#9aa3d8}
#mp-ov .rw-bronze{--rwc:#d08a4a;--rwg:rgba(208,138,74,.5)}#mp-ov .rw-silver{--rwc:#d8e0ec;--rwg:rgba(216,224,236,.45)}#mp-ov .rw-gold{--rwc:#ffcf3a;--rwg:rgba(255,207,58,.55)}#mp-ov .rw-plat{--rwc:#bfe8ff;--rwg:rgba(170,230,255,.5)}
#mp-ov .rw-rainbow{--rwc:#ff8ad8;--rwg:rgba(255,140,220,.5)}
#mp-ov .av-save:disabled{opacity:.45;cursor:default}
#mp-ov .tksend{width:100%;justify-content:center;background:linear-gradient(90deg,#d8682a,#f0a03a);border-color:#ffc06a;font-size:15px;margin-bottom:8px}
#mp-ov .tkbig.tksmall{font-size:12.5px;padding-top:7px;padding-bottom:7px;opacity:.9}
#mp-ov .tkhost{background:linear-gradient(90deg,#2a1f5a,#1f2a5a);border-color:#8a6bff;gap:10px;align-items:flex-start;flex-wrap:nowrap}
#mp-ov .frw{display:flex;gap:18px;align-items:stretch;flex-wrap:wrap}
#mp-ov .frk{flex:0 0 170px;background:#0c0f2a;border:1px solid #2c3170;border-radius:12px;padding:10px 14px;text-align:center;line-height:1.5}
#mp-ov .frk small{color:#9aa3d8;display:block;font-size:11.5px}#mp-ov .frk b{display:block;font-size:30px;font-weight:900;color:#7af0b8;line-height:1.25}#mp-ov .frk b em{font-size:14px;color:#cfd3ff;font-style:normal}
#mp-ov .frr{flex:1;min-width:220px}#mp-ov .frh{font-size:12px;color:#9aa3d8;margin-bottom:4px}
#mp-ov .fri{display:flex;align-items:center;gap:10px;padding:6px 4px;border-bottom:1px solid #1c2050}#mp-ov .fri .m{font-size:20px}#mp-ov .fri .n{flex:1;font-weight:700;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#mp-ov .fri .bb{flex:1.2;height:8px;border-radius:4px;background:#1a1e44;overflow:hidden}#mp-ov .fri .bb i{display:block;height:100%;background:linear-gradient(90deg,#3adca0,#7af0b8)}#mp-ov .fri .c{width:46px;text-align:right;color:#ffd56a;font-weight:800}
#mp-ov .tkbig{flex:1;justify-content:center;font-weight:800;cursor:pointer;color:#fff;font-family:inherit;font-size:14px}
#mp-ov .tkbig:hover{filter:brightness(1.12)}
#mp-tk{position:absolute;inset:0;z-index:20;background:rgba(4,5,20,.78);display:flex;align-items:center;justify-content:center;padding:12px}
#mp-tk .tkb{width:min(580px,94vw);max-height:92vh;overflow:auto;background:linear-gradient(180deg,#1f2558,#12153a);border:1px solid #4a51a0;border-radius:18px;padding:20px 24px;color:#eef;box-shadow:0 0 40px rgba(120,100,255,.35);line-height:1.6;box-sizing:border-box}
#mp-tk .tkh{font-size:20px;font-weight:900}#mp-tk .tkd{font-size:13px;color:#b8c0f0;margin:2px 0 10px}
#mp-tk .tkcs{display:flex;gap:8px;margin-bottom:10px}#mp-tk .tkc{flex:1;background:#0c0f2a;border:1px solid #2c3170;border-radius:12px;padding:7px;text-align:center}#mp-tk .tkc small{color:#9aa3d8;font-size:12px}#mp-tk .tkc b{display:block;font-size:13px}
#mp-tk textarea{width:100%;height:92px;box-sizing:border-box;background:#090b22;color:#9fe8ff;border:1px solid #3a4190;border-radius:10px;padding:10px;font-family:monospace;font-size:12px;resize:vertical;word-break:break-all}
#mp-tk #mp-tk-in{height:72px;border-color:#3adca0}
#mp-tk .tkbtns{display:flex;gap:8px;margin-top:12px;flex-wrap:wrap}#mp-tk .tkbtns button{flex:1;padding:11px;border-radius:999px;font:inherit;font-weight:800;cursor:pointer;min-width:90px}
#mp-tk .tkp{flex:2!important;border:0;background:linear-gradient(90deg,#5b6cff,#a35bff);color:#fff;font-size:15px!important}
#mp-tk .tkg{flex:2!important;border:0;background:linear-gradient(90deg,#1f8a6a,#2fbf8a);color:#fff;font-size:15px!important}#mp-tk .tkg:disabled{opacity:.45;cursor:default}
#mp-tk .tkr{border:1px solid #8a3a4a;background:#2a1020;color:#ffb0c0;font-size:13px!important}
#mp-tk .tkn{border:1px solid #4a51a0;background:#14173a;color:#cfd3ff}
#mp-tk .tkf{font-size:11.5px;color:#8a93c8;margin-top:10px}#mp-tk .tke{font-size:13px;color:#ffb0a0;margin-top:10px}
#mp-tk .tkok{margin:12px 0 0;font-weight:800}#mp-tk .tkfrom{font-size:11.5px;color:#8a93c8;margin-bottom:4px}
#mp-tk .tkt{width:100%;border-collapse:collapse;font-size:13.5px}#mp-tk .tkt th{color:#9aa3d8;font-weight:700;padding:4px 6px;border-bottom:1px solid #2c3170}#mp-tk .tkt td{padding:6px;border-bottom:1px solid #22275a;text-align:center}
#mp-tk .tkt td:first-child{text-align:left}#mp-tk .tkt td div{font-size:10.5px;color:#8a93c8}#mp-tk .af{color:#7af0b8;font-weight:900}
#mp-ov .row small.hint{font-size:11px;color:#6a74a8;flex-basis:100%;margin-top:-4px}
#mp-ov input[type=range]{flex:1;accent-color:#b06bff;min-width:120px}
#mp-ov .val{width:42px;text-align:right;font-size:13px;color:#9aa3d8}
#mp-ov .seg{display:flex;gap:6px;flex-wrap:wrap}
#mp-ov .seg button{padding:6px 14px;border-radius:16px;border:1px solid #2e3370;background:none;font-size:13px;color:#9aa3d8;cursor:pointer;font-family:inherit}
#mp-ov .seg button.on{background:#3a2a8a;border-color:#8a6bff;color:#fff;font-weight:700}
#mp-ov .sw{width:46px;height:26px;border-radius:13px;background:#2a2f60;position:relative;margin-left:auto;border:none;cursor:pointer;flex-shrink:0}
#mp-ov .sw.on{background:#7a4bff}
#mp-ov .sw::after{content:"";position:absolute;top:4px;left:4px;width:18px;height:18px;border-radius:50%;background:#fff;transition:left .2s}
#mp-ov .sw.on::after{left:24px}
#mp-ov .inp{flex:1;min-width:140px;padding:8px 12px;border-radius:9px;border:1px solid #2e3370;background:#0b0e28;color:#fff;font-size:14px;font-family:inherit}
#mp-ov .btn{padding:8px 14px;border-radius:9px;border:1px solid #4a3fa0;background:#2a2470;color:#fff;font-size:13px;cursor:pointer;font-family:inherit}
#mp-ov .danger{width:100%;justify-content:center;color:#ff8a9a;font-size:13px;cursor:pointer;border:1px solid #4a2333;background:#1a0f20}
#mp-ov .chg{font-size:12px;color:#9aa3d8;line-height:1.8;margin:4px 0 0 0;padding-left:16px;flex-basis:100%}
#mp-ov .prog{display:flex;align-items:center;gap:14px;margin-bottom:12px;flex-wrap:wrap}
#mp-ov .big{font-size:28px;font-weight:900;color:#fff}#mp-ov .big small{font-size:15px;color:#8a93c8}
#mp-ov .bar{flex:1;min-width:120px;height:10px;border-radius:5px;background:#232860;overflow:hidden}#mp-ov .bar i{display:block;height:100%;background:linear-gradient(90deg,#ffb347,#ff6bb3,#9a6bff)}
#mp-ov .med{font-size:13px;color:#9aa3d8;display:flex;gap:10px}
#mp-ov .srb{position:relative;overflow:hidden;display:flex;align-items:center;gap:14px;width:100%;margin:12px 0 12px;padding:13px 18px;border-radius:14px;border:1px solid #d9a93a;text-align:left;font-family:inherit;cursor:pointer;color:#fff;background:linear-gradient(100deg,#0c1034 0%,#251a55 45%,#7a3b5e 78%,#e08a4a 100%);box-shadow:0 0 16px rgba(255,200,90,.22);transition:transform .15s,box-shadow .2s;flex:none}
#mp-ov .srb:hover{transform:translateY(-1px);box-shadow:0 0 24px rgba(255,205,100,.45)}
#mp-ov .srb::before{content:'';position:absolute;inset:0;pointer-events:none;background:radial-gradient(1.2px 1.2px at 8% 24%,#fff,transparent),radial-gradient(1.2px 1.2px at 19% 72%,#cfd8ff,transparent),radial-gradient(1.6px 1.6px at 31% 18%,#ffe9a8,transparent),radial-gradient(1.2px 1.2px at 44% 80%,#fff,transparent),radial-gradient(1.2px 1.2px at 55% 26%,#fff,transparent);animation:srTw 2.6s ease-in-out infinite}
@keyframes srTw{50%{opacity:.35}}
#mp-ov .srb .si{font-size:30px;flex:none}#mp-ov .srb .st{flex:1;min-width:0;position:relative}#mp-ov .srb .st b{display:block;font-size:16px;color:#ffe08a;letter-spacing:1px}#mp-ov .srb .st small{display:block;font-size:12px;color:#e6dcf5;margin-top:2px}
#mp-ov .srb .sp{position:relative;flex:none;width:38px;height:38px;border-radius:50%;background:#ffe08a;color:#5a2b10;display:flex;align-items:center;justify-content:center;font-size:15px;padding-left:3px}
#mp-ov .srb .sn{display:inline-block;margin-left:8px;font-size:9px;font-weight:800;letter-spacing:0;color:#fff;background:#ff4b6b;border-radius:8px;padding:1px 6px;vertical-align:3px}
#mp-ov .rwb{display:flex;align-items:center;gap:10px;width:100%;margin:0 0 12px;padding:9px 16px;border-radius:12px;border:1px solid #4a4390;background:#1d1c52;color:#ffe6a6;font-weight:700;font-size:14px;font-family:inherit;cursor:pointer;text-align:left}#mp-ov .rwb small{color:#b9b4ea;font-size:12px;font-weight:400}#mp-ov .rwb i{margin-left:auto;font-style:normal;font-size:19px;color:#b9b4ea}#mp-ov .rwb:hover{background:#28266a}
#mp-ov .srb.lk{background:#12152e;border:1px dashed #3a3f6a;box-shadow:none;cursor:default;opacity:.75}#mp-ov .srb.lk:hover{transform:none}#mp-ov .srb.lk::before{display:none}#mp-ov .srb.lk .st b{color:#aab2dc;letter-spacing:0}#mp-ov .srb.lk .st small{color:#7f88b8}
@media(max-width:560px){#mp-ov .srb{padding:11px 13px;gap:11px}#mp-ov .srb .si{font-size:26px}#mp-ov .srb .st b{font-size:15px}}@media(prefers-reduced-motion:reduce){#mp-ov .srb::before{animation:none}}
#mp-ov .chips{display:flex;gap:6px;margin-bottom:12px;flex-wrap:wrap}
#mp-ov .chips button{padding:5px 12px;border-radius:14px;border:1px solid #2e3370;background:none;font-size:12px;color:#9aa3d8;cursor:pointer;font-family:inherit}
#mp-ov .chips button.on{background:#2a2f70;color:#fff;border-color:#6a6bff}
#mp-ov .ach{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
#mp-ov .a{display:flex;gap:10px;align-items:center;padding:10px;border-radius:12px;background:#141a44;border:1px solid #2a3070;position:relative;min-height:66px}
#mp-ov .a .ic{width:42px;height:42px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:22px;flex-shrink:0}
#mp-ov .a.g .ic{background:radial-gradient(#ffe48a,#c99a2e);box-shadow:0 0 12px rgba(255,210,90,.5)}
#mp-ov .a.s .ic{background:radial-gradient(#f2f4ff,#9aa3c0);box-shadow:0 0 10px rgba(200,210,255,.4)}
#mp-ov .a.b .ic{background:radial-gradient(#ffc69a,#b06a3a)}
#mp-ov .a .t{font-size:13px;font-weight:700;color:#fff}#mp-ov .a .d{font-size:11px;color:#8a93c8;margin-top:2px;line-height:1.35}
#mp-ov .a.lk{background:#0f1230;border-color:#1e2350}#mp-ov .a.lk .ic{background:#1e2350;box-shadow:none;filter:grayscale(1);opacity:.5}#mp-ov .a.lk .t{color:#6a72a0}
#mp-ov .a.ex{width:100%;text-align:left;font-family:inherit;color:inherit;border:1px solid transparent;background:linear-gradient(#1a1a4c,#141a44) padding-box,linear-gradient(100deg,#ff9a9a,#ffd76a,#9dff9a,#7ad8ff,#c79bff) border-box}
#mp-ov .a.ex.lk{background:linear-gradient(#0f1230,#0f1230) padding-box,linear-gradient(100deg,#6b4a6b,#6b633f,#456b52,#3f5f78,#5d4a80) border-box}#mp-ov .a.ex.lk .d{color:#8f97c4}
#mp-ov .a.r{cursor:pointer;box-shadow:0 0 16px rgba(255,220,140,.3)}#mp-ov .a.r .ic{background:conic-gradient(#ff8f8f,#ffd76a,#a4ff8f,#7ad8ff,#c79bff,#ff8f8f);box-shadow:0 0 14px rgba(255,255,255,.55);animation:mpHue 6s linear infinite}#mp-ov .a.r .t{background:linear-gradient(90deg,#ffb0a0,#ffe08a,#b8ffa8,#9ae0ff,#dcb8ff);-webkit-background-clip:text;background-clip:text;color:transparent}
#mp-ov .a.r.lk{cursor:default;box-shadow:none}#mp-ov .a.r.lk .ic{background:#1e2350;animation:none}#mp-ov .a.r.lk .t{background:none;color:#6a72a0}
#mp-ov .prog.full .bar i{background:linear-gradient(90deg,#ff8f8f,#ffd76a,#a4ff8f,#7ad8ff,#c79bff)}#mp-ov .med .rb1{color:#ffe9a8;font-weight:800;text-shadow:0 0 8px #ffd76a}
@keyframes mpHue{to{filter:hue-rotate(360deg)}}@media(prefers-reduced-motion:reduce){#mp-ov .a.r .ic{animation:none}}
#mp-ov .a .nw{position:absolute;top:-6px;right:-4px;font-size:9px;background:#ff4b6b;color:#fff;border-radius:8px;padding:1px 6px;font-weight:800}
#mp-ov .a .pg{font-size:10px;color:#9a8bff;margin-top:3px}
#mp-ov .kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:14px}
#mp-ov .k{background:#141a44;border:1px solid #2a3070;border-radius:12px;padding:12px;text-align:center}
#mp-ov .k small{display:block;font-size:11px;color:#8a93c8;margin-bottom:4px}#mp-ov .k b{font-size:24px;color:#fff}#mp-ov .k b em{font-style:normal;font-size:13px;color:#8a93c8}
#mp-ov .gcards{display:grid;grid-template-columns:1fr 1fr;gap:12px}
#mp-ov .gc{background:#12163a;border:1px solid #232860;border-radius:12px;padding:12px 14px}
#mp-ov .gc h4{font-size:14px;color:#fff;margin:0 0 8px}
#mp-ov .rb{display:flex;align-items:center;gap:8px;font-size:12px;color:#cfd6f8;margin:5px 0}
#mp-ov .rb .n{width:96px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#mp-ov .rb .bb{flex:1;height:8px;border-radius:4px;background:#232860;overflow:hidden}#mp-ov .rb .bb i{display:block;height:100%;background:linear-gradient(90deg,#6a5cff,#e64bd6)}
#mp-ov .rb .p{width:70px;text-align:right;color:#9aa3d8}
#mp-ov .rc{display:flex;gap:10px;align-items:center;font-size:12px;padding:7px 10px;border-radius:9px;background:#0f1332;margin-bottom:5px;flex-wrap:wrap}
#mp-ov .rc .w{padding:2px 8px;border-radius:8px;font-weight:800;font-size:11px}#mp-ov .rc .w.win{background:#1f5a3a;color:#8affb8}#mp-ov .rc .w.lose{background:#5a1f2a;color:#ff9aa8}
#mp-ov .rc .g{color:#8a93c8;margin-left:auto}
#mp-ov .empty{color:#6a74a8;font-size:13px;text-align:center;padding:30px 0}`;
  let ov = null, curTab = 'set', achFilter = 'all';
  let secretOpen = false;   // 合言葉「全実績解除」で現れる隠しボタン（マイページを閉じたら消える）
  let resetChoosing = false; // 実績・戦績のリセット：何を消すか選んでいる途中
  const SECRET_WORD = '全実績解除';
  function ensureUiCss() { if (!document.getElementById('mp-ui-css')) { const s = document.createElement('style'); s.id = 'mp-ui-css'; s.textContent = UI_CSS; document.head.appendChild(s); } }

  function renderAvatar(p) {
    const saved = myAvatar(), cur = avPick == null ? saved : avPick, def = AV_BY[cur];
    const big = cur ? avatarImg(cur, 64, { fallback: '<span style="font-size:40px">😊</span>' }) : '<span style="font-size:40px">😊</span>';
    const card = (id, name) => {
      const d = AV_BY[id], rw = d && d.need, lock = rw && !rewardGot(d);
      if (lock) return `<button class="av-card rw rw-${d.tier} lock" title="実績を${d.need === ACH.length ? 'すべて' : d.need + '個'}解除すると使えます"><span class="rk">${d.rank}</span><span class="av-pic">${avatarImg(id, 64)}</span><span class="av-nm">🔒 ${d.need === ACH.length ? 'すべて' : '実績' + d.need + '個'}</span></button>`;
      return `<button class="av-card${rw ? ` rw rw-${d.tier}` : ''}${id === cur ? ' on' : ''}" data-av="${id}" title="${esc(name)}">${id === cur ? '<i>✔</i>' : ''}${rw ? `<span class="rk">${d.rank}</span>` : ''}<span class="av-pic">${id ? avatarImg(id, 64) : '<span style="font-size:30px">😊</span>'}</span><span class="av-nm">${esc(name)}</span></button>`;
    };
    return `<div class="row" style="gap:14px;align-items:center;flex-wrap:nowrap"><span class="av-big">${big}</span>
        <div style="flex:1;min-width:0"><div style="font-weight:800;font-size:15px">${esc(def ? def.name : 'アバターなし')}${cur !== saved ? ' <span style="font-size:11px;color:#ffd56a;font-weight:700">（まだ保存していません）</span>' : ''}</div>
        <small class="hint" style="margin:0">${cur ? 'ゲームで遊ぶとき、名前の横やすごろくのコマがこのアバターになります' : 'これまでどおりの表示です（人狼ONLINEは😊、LIFE WOLFは名前の1文字目）'}</small></div></div>
      <div class="av-car"><button class="av-nav" data-avnav="-1" aria-label="前へ">◀</button>
        <div class="av-track" id="mp-av-track">${card('', 'アバターなし')}${AVATARS.map(a => card(a.id, a.name)).join('')}</div>
        <button class="av-nav" data-avnav="1" aria-label="次へ">▶</button></div>
      <div style="display:flex;justify-content:flex-end;align-items:center;gap:10px;margin-top:6px"><span id="mp-av-msg" style="font-size:12px;color:#7af0b8"></span><button class="btn av-save" id="mp-av-save"${cur === saved ? ' disabled' : ''}>保存</button></div>`;
  }
  function avNavUpdate() {
    const t = ov && ov.querySelector('#mp-av-track'); if (!t) return;
    const max = t.scrollWidth - t.clientWidth - 2;
    ov.querySelectorAll('.av-nav').forEach(b => { const d = +b.dataset.avnav; b.disabled = max <= 0 || (d < 0 ? t.scrollLeft <= 2 : t.scrollLeft >= max); b.classList.toggle('hide', max <= 0); });
  }
  function avRerender() {
    const sec = ov && ov.querySelector('#mp-av-sec'); if (!sec) return;
    const t = sec.querySelector('#mp-av-track'), sl = t ? t.scrollLeft : 0;
    sec.innerHTML = '<h3>🧑 アバター</h3>' + renderAvatar(prefs());
    const t2 = sec.querySelector('#mp-av-track'); if (t2) { t2.scrollLeft = sl; t2.addEventListener('scroll', avNavUpdate, { passive: true }); }
    avNavUpdate();
  }
  function renderSet() {
    const p = prefs(), au = (window.LwAudio && LwAudio.settings) || { bgm: 0.35, sfx: 0.6, amb: 0.6, muted: false };
    const pct = v => Math.round((v == null ? 0.6 : v) * 100);
    const sl = (k, l, v) => `<div class="row"><span class="lb">${l}</span><input type="range" min="0" max="100" value="${pct(v)}" data-vol="${k}"><span class="val" data-val="${k}">${pct(v)}%</span></div>`;
    const seg = (k, opts, cur) => `<div class="seg">${opts.map(([v, l]) => `<button data-pref="${k}" data-v="${v}" class="${String(cur) === String(v) ? 'on' : ''}">${l}</button>`).join('')}</div>`;
    const sw = (k, on) => `<button class="sw ${on ? 'on' : ''}" data-sw="${k}" aria-label="切り替え"></button>`;
    return `<div class="grid2"><div>
      <div class="sec"><h3>🔊 サウンド</h3>${sl('bgm', '🎵 BGM', au.bgm)}${sl('sfx', '🔔 効果音', au.sfx)}${sl('amb', '🌙 環境音', au.amb)}
        <div class="row"><span class="lb">🔇 ミュート</span>${sw('muted', au.muted)}</div></div>
      <div class="sec"><h3>👤 プレイヤー名</h3><div class="row"><input class="inp" id="mp-name" maxlength="12" placeholder="名前を入力" value="${esc(p.name)}"><button class="btn" id="mp-name-save">保存</button>
        <small class="hint">登録すると、両方のゲームの名前欄に最初から入ります</small></div></div>
      <div class="sec" id="mp-av-sec"><h3>🧑 アバター</h3>${renderAvatar(p)}</div>
      <div class="sec"><h3>🔁 記録の引き継ぎ</h3>
        ${tkRemote() ? `<div class="row tkhost"><span style="font-size:20px">🏠</span><div><b style="font-size:13.5px">ここはホストのサーバーです（${esc(location.host)}）</b><small class="hint" style="display:block;margin:2px 0 0">ここで遊んだ実績・戦績は、このアドレスに保存されています。遊び終わったら「自分のアプリに記録を送る」で、ふだんの記録にまとめよう！</small></div></div>` : ''}
        <div class="row"><span class="lb">別のアドレス・別の端末へ記録を移す</span><small class="hint">ローカル通信で遊んだ記録を、ふだんのマイページにまとめられます（実績・戦績・ミニゲームの記録）</small></div>
        ${tkRemote() ? `<button class="row tkbig tksend" id="mp-tk-send">📤 自分のアプリ（localhost:${tkPort()}）に記録を送る</button>` : ''}
        <div style="display:flex;gap:10px"><button class="row tkbig${tkRemote() ? ' tksmall' : ''}" id="mp-tk-out" style="background:linear-gradient(90deg,#3a4bd8,#7a4bff);border-color:#6a6aff">📤 記録を書き出す</button><button class="row tkbig${tkRemote() ? ' tksmall' : ''}" id="mp-tk-imp" style="background:linear-gradient(90deg,#1f8a6a,#2fbf8a);border-color:#3adca0">📥 記録を読み込む</button></div>
        <small class="hint" style="display:block;margin:2px 2px 0">いま開いているアドレス：<b style="color:#ffd56a">${esc(location.host || 'このファイル')}</b>（アドレスごとに記録は別々に保存されます）</small></div>
    </div><div>
      <div class="sec"><h3>🎬 演出</h3>
        <div class="row"><span class="lb">TOPのはじまり</span>${seg('introOnce', [[false, '毎回'], [true, '初回だけ']], p.introOnce)}
          <small class="hint">「BGMを再生しますか？」の確認とムービー。初回だけにすると、前回の答えを使います</small></div>
        <div class="row"><span class="lb">演出を短めに</span>${sw('shortFx', p.shortFx)}<small class="hint">投票結果や夜明けなどの演出を短くして、テンポよく遊べます</small></div>
        <div class="row"><span class="lb">揺れ・フラッシュを控えめに</span>${sw('calm', p.calm)}<small class="hint">画面の揺れと、まぶしい光を出しません</small></div></div>
      <div class="sec"><h3>🔤 見やすさ</h3><div class="row"><span class="lb">文字の大きさ</span>${seg('textSize', [['s', '小'], ['m', '中'], ['l', '大']], p.textSize)}</div>
        <div class="row"><span class="lb">📱 スマホの画面</span>${seg('spUI', [[true, '新しい'], [false, '前の']], p.spUI)}<small class="hint">スマホで遊ぶ時の画面です（待合室・ゲーム中・結果・TOPなど、全部）。パソコンの画面は変わりません</small></div>
        <div class="row"><span class="lb">📳 振動で知らせる</span>${seg('spVib', [[true, 'あり'], [false, 'なし']], p.spVib)}<small class="hint">投票の始まりや、投票を忘れている時などに知らせます。iPhoneは振動できないので、画面のふちが光ります</small></div></div>
      <div class="sec"><h3>ℹ️ その他</h3>
        <div class="row"><span class="lb">バージョン</span><span style="font-size:13px;color:#9aa3d8">${VERSION}（${VERSION_DATE}）</span>
          <ul class="chg">${CHANGES.slice(0, CHANGES_SHOW).map(c => `<li>${esc(c)}</li>`).join('')}</ul></div>
        <button class="row danger" id="mp-reset">↺ 設定を初期値に戻す（実績・戦績は消えません）</button>
        ${resetChoosing ? `<div class="row" style="border-color:#5a2333"><span class="lb">🗑️ 何を消しますか？</span>
          <div class="seg"><button data-wipe="ach">実績だけ</button><button data-wipe="stats">戦績だけ</button><button data-wipe="both">両方</button><button data-wipe="cancel">やめる</button></div>
          <small class="hint">消したものは元に戻せません。設定（音量・名前など）は消えません</small></div>`
          : '<button class="row danger" id="mp-wipe">🗑️ 実績・戦績をリセット</button>'}
        ${secretOpen ? '<button class="row" id="mp-unlockall" style="width:100%;justify-content:center;font-weight:800;color:#3a2000;background:linear-gradient(90deg,#ffe48a,#ffb347);border-color:#c99a2e;cursor:pointer;box-shadow:0 0 18px rgba(255,200,90,.45)">🔓 全実績解除</button>' : ''}</div>
    </div></div>`;
  }
  /* ════════ 🔁 記録の引き継ぎ（アドレスや端末が違うと記録が別々になるので、コードで移す） ════════
     ・それぞれの保存場所に「場所ID」をつける（lwSync.id）
     ・足し算する数（戦績の回数など）は「どの場所で増えた分か」を覚えておき、前回から増えた分だけ足す
       → 同じコードを2回読み込んでも、A→B→A と行き来しても、二重に増えない
     ・実績・集めたもの・最高記録は「どちらか」「高い方」を残す */
  const K_SYNC = 'lwSync', K_MINI = 'lwMini';
  const newId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  const sync = () => { const s = load(K_SYNC, {}); if (!s.id) { s.id = newId(); s.contrib = {}; save(K_SYNC, s); } s.contrib = s.contrib || {}; return s; };
  const miniData = () => load(K_MINI, {});
  const clone = o => JSON.parse(JSON.stringify(o));
  function vecOf(st, a, m) {
    const v = {}, put = (k, n) => { if (n > 0) v[k] = n; }, sk = new Set(Object.keys(a.sets || {}));
    ['ww', 'lw'].forEach(g => { const G = st[g] || {}; put(`s.${g}.p`, G.plays); put(`s.${g}.w`, G.wins); if (g === 'lw') { put('s.lw.e', G.elim); put('s.lw.s', G.survive); }
      Object.entries(G.roles || {}).forEach(([r, o]) => { put(`s.${g}.r.${r}.p`, o.plays); put(`s.${g}.r.${r}.w`, o.wins); }); });
    Object.entries(a.counts || {}).forEach(([k, n]) => { if (!sk.has(k)) put('a.' + k, n); });
    Object.entries(m || {}).forEach(([g, o]) => put('m.' + g, o && o.plays));
    const fr = st.fr || {}; ['games', 'ww', 'lw', 'host', 'wins'].forEach(k => put('f.' + k, fr[k]));
    Object.entries(fr.byName || {}).forEach(([n, c]) => put('f.n.' + n, c)); Object.entries(fr.rivals || {}).forEach(([n, c]) => put('f.r.' + n, c));
    return v;
  }
  const vsub = (a, b) => { const r = {}; for (const k in a) { const d = a[k] - ((b || {})[k] || 0); if (d > 0) r[k] = d; } return r; };
  const vmax = (a, b) => { const r = Object.assign({}, a); for (const k in b) r[k] = Math.max(r[k] || 0, b[k]); return r; };
  function ownVec() { const s = sync(); let v = vecOf(stats(), ach(), miniData()); for (const src in s.contrib) if (src !== s.id) v = vsub(v, s.contrib[src]); return v; }
  function addVec(st, a, m, d, meta) {
    for (const k in d) {
      const n = d[k], p = k.split('.');
      if (p[0] === 's') {
        const G = st[p[1]]; if (!G) continue;
        if (p[2] === 'p') G.plays = (G.plays || 0) + n; else if (p[2] === 'w') G.wins = (G.wins || 0) + n;
        else if (p[2] === 'e') G.elim = (G.elim || 0) + n; else if (p[2] === 's') G.survive = (G.survive || 0) + n;
        else if (p[2] === 'r') { const role = p.slice(3, -1).join('.'), f = p[p.length - 1], src = (((meta || {})[p[1]] || {}).roles || {})[role] || {};
          const R = G.roles[role] = G.roles[role] || { name: src.name || role, icon: src.icon || '', plays: 0, wins: 0 }; R[f === 'p' ? 'plays' : 'wins'] += n; }
      } else if (p[0] === 'a') { const key = p.slice(1).join('.'); a.counts[key] = (a.counts[key] || 0) + n; }
      else if (p[0] === 'f') {
        const fr = st.fr = st.fr || { games: 0, ww: 0, lw: 0, host: 0, wins: 0, byName: {}, rivals: {} }; fr.byName = fr.byName || {}; fr.rivals = fr.rivals || {};
        if (p[1] === 'n' || p[1] === 'r') { const nm = p.slice(2).join('.'), o = p[1] === 'n' ? fr.byName : fr.rivals; o[nm] = (o[nm] || 0) + n; }
        else fr[p[1]] = (fr[p[1]] || 0) + n;
      }
      else if (p[0] === 'm') { const g = p.slice(1).join('.'), o = m[g] = m[g] || { best: 0, plays: 0 }; o.plays = (o.plays || 0) + n; }
    }
  }
  function unionFrom(st, a, m, T) {
    const ta = T.a || {}, ts = T.s || {}, tm = T.m || {};
    for (const id in (ta.unlocked || {})) if (ACH_BY[id]) a.unlocked[id] = Math.min(a.unlocked[id] || Infinity, ta.unlocked[id] || Date.now());
    for (const k in (ta.sets || {})) { const S = a.sets[k] = a.sets[k] || []; (ta.sets[k] || []).forEach(x => { if (!S.includes(x)) S.push(x); }); a.counts[k] = S.length; }
    st.lw.maxAsset = Math.max(st.lw.maxAsset || 0, (ts.lw || {}).maxAsset || 0);
    const seen = new Set(st.recent.map(r => r.game + r.at)); (ts.recent || []).forEach(r => { if (r && !seen.has(r.game + r.at)) st.recent.push(r); });
    st.recent.sort((x, y) => (y.at || 0) - (x.at || 0)); st.recent = st.recent.slice(0, 10);
    for (const g in tm) { const o = m[g] = m[g] || { best: 0, plays: 0 }; o.best = Math.max(o.best || 0, (tm[g] || {}).best || 0); }
  }
  function recheckAch(a, st) {
    const now = Date.now();
    if (st && st.fr) { a.counts.fr_best = Math.max(0, ...Object.values(st.fr.byName || {})); a.counts.fr_rivalbest = Math.max(0, ...Object.values(st.fr.rivals || {})); }
    ACH.forEach(x => { if (!a.unlocked[x.id] && x.count && x.count !== '_ach' && (a.counts[x.count] || 0) >= x.target) a.unlocked[x.id] = now; });
    if ((a.sets.games || []).length >= 2 && ACH_BY.all_both && !a.unlocked.all_both) a.unlocked.all_both = now;
    const n = achCount(a); ACH.forEach(x => { if (!a.unlocked[x.id] && x.count === '_ach' && n >= x.target) a.unlocked[x.id] = now; });
    if (thanksReady(a)) a.unlocked.x_thanks = now;
  }
  // コードの形：LW1z-（確認用4文字）-（中身）   z＝圧縮あり／j＝圧縮なし
  const b64u = u8 => { let t = ''; for (let i = 0; i < u8.length; i += 0x8000) t += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(t).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const ub64u = t => { t = t.replace(/-/g, '+').replace(/_/g, '/'); while (t.length % 4) t += '='; const b = atob(t), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
  const chk = t => { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return (h >>> 0).toString(36).padStart(7, '0').slice(-4); };
  async function pipeStream(u8, Kind) { const cs = new Kind('deflate-raw'), w = cs.writable.getWriter(); w.write(u8); w.close(); return new Uint8Array(await new Response(cs.readable).arrayBuffer()); }
  async function makeCode() {
    const sy = sync(), a = ach(), parts = Object.assign({}, sy.contrib); parts[sy.id] = ownVec();
    const raw = new TextEncoder().encode(JSON.stringify({ v: 1, id: sy.id, at: Date.now(), host: location.host, t: { s: stats(), a: { unlocked: a.unlocked, counts: a.counts, sets: a.sets }, m: miniData() }, p: parts }));
    let tag = 'j', body = raw;
    if (window.CompressionStream) { try { body = await pipeStream(raw, CompressionStream); tag = 'z'; } catch (e) { body = raw; tag = 'j'; } }
    const t = b64u(body); return `LW1${tag}-${chk(t)}-${t}`;
  }
  async function readCode(code) {
    const m = String(code || '').replace(/\s+/g, '').match(/^LW1([zj])-([0-9a-z]{4})-([A-Za-z0-9_-]+)$/);
    if (!m) throw new Error('form');
    if (chk(m[3]) !== m[2]) throw new Error('broken');
    let u = ub64u(m[3]);
    if (m[1] === 'z') { if (!window.DecompressionStream) throw new Error('old'); u = await pipeStream(u, DecompressionStream); }
    const o = JSON.parse(new TextDecoder().decode(u));
    if (o.v !== 1 || !o.t || !o.p || !o.id) throw new Error('form');
    o.t.s = o.t.s || {}; o.t.s.ww = o.t.s.ww || { plays: 0, wins: 0, roles: {} }; o.t.s.lw = o.t.s.lw || { plays: 0, wins: 0, roles: {} }; o.t.s.recent = o.t.s.recent || [];
    o.t.a = o.t.a || {}; o.t.a.unlocked = o.t.a.unlocked || {}; o.t.a.counts = o.t.a.counts || {}; o.t.a.sets = o.t.a.sets || {}; o.t.m = o.t.m || {};
    return o;
  }
  /** まとめる（dry=true なら保存しないで結果だけ返す） */
  function mergeCode(P, dry) {
    const sy = sync(), st = stats(), a = ach(), m = miniData(), contrib = clone(sy.contrib);
    for (const src in P.p) { if (src === sy.id) continue; addVec(st, a, m, vsub(P.p[src], contrib[src]), P.t.s); contrib[src] = vmax(contrib[src] || {}, P.p[src]); }
    unionFrom(st, a, m, P.t); recheckAch(a, st);
    if (!dry) { save(K_STATS, st); save(K_ACH, a); save(K_MINI, m); sy.contrib = contrib; save(K_SYNC, sy); }
    return { st, a, m };
  }
  /** 上書き：コードの記録と同じにする */
  function overwriteCode(P) {
    const sy = sync(), a0 = ach(), st = clone(P.t.s), a = { unlocked: clone(P.t.a.unlocked), counts: clone(P.t.a.counts), sets: clone(P.t.a.sets), seen: {}, lastGameKey: a0.lastGameKey || null };
    Object.keys(a.unlocked).forEach(id => { if (a0.seen[id]) a.seen[id] = true; });
    save(K_STATS, st); save(K_ACH, a); save(K_MINI, clone(P.t.m));
    const c = {}; for (const src in P.p) if (src !== sy.id) c[src] = P.p[src]; sy.contrib = c; save(K_SYNC, sy);   // この場所で増えた分は 0 からやり直し
  }
  /** リセットしたら場所IDを新しくする（ほかの場所に、古い数がまた足されないように） */
  function rotateSync(what) {
    const sy = sync(), keep = k => what === 'ach' ? !k.startsWith('a.') : what === 'stats' ? k.startsWith('a.') : false;
    const c = {}; for (const src in sy.contrib) { const v = {}; for (const k in sy.contrib[src]) if (keep(k)) v[k] = sy.contrib[src][k]; if (Object.keys(v).length) c[src] = v; }
    save(K_SYNC, { id: newId(), contrib: c });
  }
  const MINI_NAMES = { whack: ['🐺 人狼をさがせ！', '点'], run: ['🏃 人狼から逃げろ！', 'm'], merge: ['🔮 役職がったい！', '点'] };
  const fmtN = n => Number(n || 0).toLocaleString('ja-JP');
  let tkState = null;   // { mode:'out'|'in', code, P, msg }
  function tkSummary(st, a, m) {
    const mi = Object.keys(MINI_NAMES).filter(g => m[g] && (m[g].plays || m[g].best)).length;
    return [['🏆 実績', `${achShown(a)} / ${achTotal(a)}`], ['🎮 戦績', `人狼ONLINE ${fmtN(st.ww.plays)}戦 ・ LIFE WOLF ${fmtN(st.lw.plays)}戦`], ['🕹️ ミニゲーム', mi ? `記録 ${mi}件` : 'なし']];
  }
  function tkHtml() {
    if (!tkState) return '';
    const S = tkState, box = inner => `<div id="mp-tk"><div class="tkb">${inner}</div></div>`;
    if (S.mode === 'out') {
      const cards = tkSummary(stats(), ach(), miniData()).map(([h, b]) => `<div class="tkc"><small>${h}</small><b>${b}</b></div>`).join('');
      return box(`<div class="tkh" style="color:#ffd56a">📤 記録を書き出す</div>
        <div class="tkd">このコードを、移したい先のマイページの「📥 記録を読み込む」に貼りつけてください。</div>
        <div class="tkcs">${cards}</div>
        <textarea id="mp-tk-code" readonly>${S.code ? esc(S.code) : 'コードを作っています…'}</textarea>
        <div class="tkbtns"><button class="tkp" id="mp-tk-copy">📋 コードをコピー</button><button class="tkn" id="mp-tk-close">閉じる</button></div>
        <div class="tkf">※ コードには設定（音量・名前など）は入りません。パスワードのような大事な情報も入っていません。<br>※ LINEやメールで自分に送れば、別の端末にも移せます。</div>`);
    }
    let prev = '';
    if (S.P) {
      if (S.P.id === sync().id) prev = '<div class="tke">これは、いま開いているこの場所で書き出したコードです。ほかの場所（アドレス・端末）のマイページで読み込んでください。</div><div class="tkbtns"><button class="tkn" id="mp-tk-close">閉じる</button></div>';
      else {
        const cur = { st: stats(), a: ach(), m: miniData() }, aft = mergeCode(S.P, true), T = S.P.t;
        const nA = a => achShown({ unlocked: a.unlocked || {} }), wl = g => `${fmtN(g.plays)}戦 ${fmtN(g.wins)}勝`;
        const rows = [['🏆 実績', '両方で取った実績を全部', `${nA(cur.a)}個`, `${nA(T.a)}個`, `${nA(aft.a)}個`],
          ['🐺 人狼ONLINE', '回数を足し算', wl(cur.st.ww), wl(T.s.ww), wl(aft.st.ww)],
          ['🌕 LIFE WOLF', '回数を足し算', wl(cur.st.lw), wl(T.s.lw), wl(aft.st.lw)]];
        Object.entries(MINI_NAMES).forEach(([g, [nm, u]]) => { const b = o => ((o || {})[g] || {}).best || 0; if (b(cur.m) || b(T.m)) rows.push([nm, '自己ベストは高い方', `${fmtN(b(cur.m))}${u}`, `${fmtN(b(T.m))}${u}`, `${fmtN(b(aft.m))}${u}`]); });
        const same = JSON.stringify([cur.st.ww, cur.st.lw, Object.keys(cur.a.unlocked).length, cur.m]) === JSON.stringify([aft.st.ww, aft.st.lw, Object.keys(aft.a.unlocked).length, aft.m]);
        prev = `<div class="tkok">✅ コードを確認しました。${same ? 'このコードの記録は、もう全部入っています。' : 'こうなります：'}</div>
          <div class="tkfrom">書き出した場所：${esc(S.P.host || '?')}（${new Date(S.P.at).toLocaleString('ja-JP', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}）</div>
          <table class="tkt"><tr><th></th><th>いま</th><th>コード</th><th class="af">まとめた後</th></tr>
          ${rows.map(r => `<tr><td>${r[0]}<div>${r[1]}</div></td><td>${r[2]}</td><td>${r[3]}</td><td class="af">${r[4]}</td></tr>`).join('')}</table>
          <div class="tkbtns"><button class="tkg" id="mp-tk-merge"${same ? ' disabled' : ''}>🔁 まとめる（おすすめ）</button><button class="tkr" id="mp-tk-over">上書きする</button><button class="tkn" id="mp-tk-close">やめる</button></div>
          <div class="tkf">※ 同じコードを2回読み込んでも、戦績が二重に増えることはありません。<br>※「上書きする」は、いまの記録をコードの記録に入れ替えます（いまの記録は消えます）。</div>`;
      }
    }
    if (S.from) return box(`<div class="tkh" style="color:#7af0b8">📥 届いた記録をまとめる</div>
      <div class="tkd"><b style="color:#ffd56a">${esc(S.from)}</b> で遊んだ記録が届きました。</div>
      ${S.msg ? `<div class="tke">${S.msg}</div>` : ''}${prev || '<div class="tkd">読み込んでいます…</div>'}
      ${S.P ? '' : '<div class="tkbtns"><button class="tkn" id="mp-tk-close">やめる</button></div>'}`);
    return box(`<div class="tkh" style="color:#7af0b8">📥 記録を読み込む</div>
      <div class="tkd">書き出したコードを貼りつけてください。</div>
      <textarea id="mp-tk-in" placeholder="LW1z-…">${S.code ? esc(S.code) : ''}</textarea>
      ${S.msg ? `<div class="tke">${S.msg}</div>` : ''}${prev}
      ${S.P ? '' : '<div class="tkbtns"><button class="tkn" id="mp-tk-close">やめる</button></div>'}`);
  }
  function tkRender() { if (!ov) return; const old = ov.querySelector('#mp-tk'); const h = tkHtml(); if (old) old.remove(); if (h) ov.insertAdjacentHTML('beforeend', h); }
  /** localhost 以外（ホストのアドレスなど）で開いているか */
  const tkRemote = () => !!location.host && !/^(localhost|127\.|\[::1\])/.test(location.hostname) && location.protocol.startsWith('http');
  const tkPort = () => location.port || '3000';
  /** 📤 自分のアプリ（localhost）に記録を送る：新しいタブで自分の localhost を開き、そこで「まとめる」 */
  async function tkSend(btn) {
    const w = window.open('', '_blank');   // 操作の中で先にタブを開く（あとからだとブラウザに止められるため）
    if (!w) { notice('⚠️ 新しいタブを開けませんでした', '「記録を書き出す」でコードをコピーして、自分のアプリで読み込んでください'); return; }
    try { w.document.write('<body style="background:#06071a;color:#cfd3ff;font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0">📤 記録を送っています…</body>'); } catch (e) { /* 無視 */ }
    let code = '';
    try { code = await makeCode(); } catch (e) { /* 下で案内 */ }
    if (!code) { try { w.close(); } catch (e) { /* 無視 */ } notice('⚠️ 記録を作れませんでした', '「記録を書き出す」を使ってください'); return; }
    w.location.href = `http://localhost:${tkPort()}/#lwImport=${encodeURIComponent(code)}&from=${encodeURIComponent(location.host)}`;
    if (btn) { const t = btn.textContent; btn.textContent = '✅ 新しいタブで「まとめる」を押してください'; setTimeout(() => { if (btn.isConnected) btn.textContent = t; }, 3500); }
  }
  /** 届いた記録（#lwImport=…）があれば、マイページを開いて「まとめる」画面を出す */
  function tkReceive() {
    if (window.top !== window) return;
    const m = (location.hash || '').match(/lwImport=([^&]+)(?:&from=([^&]+))?/); if (!m) return;
    let code = '', from = '';
    try { code = decodeURIComponent(m[1]); from = m[2] ? decodeURIComponent(m[2]) : ''; } catch (e) { return; }
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { location.hash = ''; }
    const go = async () => {
      open('set');
      tkState = { mode: 'in', code, P: null, msg: '', from }; tkRender();
      try { tkState.P = await readCode(code); } catch (e) { tkState.msg = '⚠️ 届いた記録が読めませんでした。「記録を書き出す」でコードをコピーして、貼りつけてください。'; tkState.from = ''; }
      tkRender();
    };
    setTimeout(go, 900);
  }
  async function tkOpen(mode) {
    tkState = { mode, code: '', P: null, msg: '' }; tkRender();
    if (mode === 'out') { try { tkState.code = await makeCode(); } catch (e) { tkState.code = 'コードを作れませんでした'; } if (tkState && tkState.mode === 'out') tkRender(); }
    else { const t = ov && ov.querySelector('#mp-tk-in'); if (t) t.focus(); }
  }
  let tkTimer = 0;
  function tkInput(v) {
    clearTimeout(tkTimer);
    tkTimer = setTimeout(async () => {
      if (!tkState || tkState.mode !== 'in') return;
      tkState.code = v; tkState.P = null; tkState.msg = '';
      if (v.trim()) {
        try { tkState.P = await readCode(v); }
        catch (e) { tkState.msg = e.message === 'broken' ? '⚠️ コードが途中で切れているか、まちがっています。最後までコピーできているか確かめてください。' : e.message === 'old' ? '⚠️ このブラウザでは読み込めません。新しいブラウザ（Chrome・Edge・Safari など）で開いてください。' : '⚠️ 記録のコードではないようです。「📤 記録を書き出す」で出たコードを貼りつけてください。'; }
      }
      tkRender(); const t = ov && ov.querySelector('#mp-tk-in'); if (t && !tkState.P) { t.focus(); t.selectionStart = t.selectionEnd = t.value.length; }
    }, 250);
  }
  function tkCopy(btn) {
    const ta = ov && ov.querySelector('#mp-tk-code'); if (!ta || !tkState.code) return;
    const done = ok => { btn.textContent = ok ? '✅ コピーしました！' : '⚠️ コピーできませんでした（コードを長押し・選択してコピーしてください）'; setTimeout(() => { if (btn.isConnected) btn.textContent = '📋 コードをコピー'; }, 2200); };
    const legacy = () => { try { ta.focus(); ta.select(); ta.setSelectionRange(0, ta.value.length); done(document.execCommand('copy')); } catch (e) { done(false); } };
    // http://192.168… のような「保護されていない接続」では navigator.clipboard が使えないので、昔ながらの方法も用意
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(tkState.code).then(() => done(true), legacy); else legacy();
  }
  function tkClick(t) {
    if (t.id === 'mp-tk-send') { tkSend(t); return true; }
    if (t.id === 'mp-tk-out') { tkOpen('out'); return true; }
    if (t.id === 'mp-tk-imp') { tkOpen('in'); return true; }
    if (t.id === 'mp-tk-close') { tkState = null; tkRender(); return true; }
    if (t.id === 'mp-tk-copy') { tkCopy(t); return true; }
    if (t.id === 'mp-tk-merge' && tkState && tkState.P) {
      mergeCode(tkState.P, false); tkState = null; tkRender(); render(); notifyBadge();
      notice('🔁 記録をまとめました', '実績・戦績・ミニゲームの記録が入りました'); return true;
    }
    if (t.id === 'mp-tk-over' && tkState && tkState.P) {
      const P = tkState.P;
      const go = () => { overwriteCode(P); tkState = null; tkRender(); render(); notifyBadge(); notice('🔁 記録を上書きしました', 'コードの記録に入れ替えました'); };
      const msg = 'いまの記録を、コードの記録に入れ替えますか？\nいまの記録は消えて、元に戻せません。（ふつうは「まとめる」がおすすめです）';
      if (window.LwDialog) LwDialog.confirm(msg, { danger: true, ok: '上書きする', cancel: 'やめる', icon: '⚠️' }).then(ok => { if (ok && tkState && tkState.P === P) go(); });
      else if (confirm(msg)) go();
      return true;
    }
    return false;
  }
  /** 🎬 スタッフロールのボタン（実績タブの上）：実績100個から見られる。まだ見ていなければ NEW */
  const ROLL_NEED = 100, nextNeed = n => REWARDS.concat(ROLE_UNLOCKS).map(r => r.need).sort((x, y) => x - y).find(m => m > n);
  const rollBtn = (a, n) => n < ROLL_NEED ? `<button class="srb lk" disabled><span class="si">🔒</span><span class="st"><b>？？？</b><small>実績${ROLL_NEED}個で解放</small></span></button>`
    : `<button class="srb" id="mp-roll"><span class="si">🎬</span><span class="st"><b>スタッフロール${a.roll ? '' : '<span class="sn">NEW</span>'}</b><small>${a.roll ? 'もう一度見る' : 'ここまで遊んでくれた、あなたへ'}</small></span><span class="sp">▶</span></button>`;
  let rollP = null;   // 流すためのファイルは、はじめて押した時だけ読み込む
  function playRoll() {
    const a = ach(); if (achCount(a) < ROLL_NEED) return;
    const lib = f => new Promise((ok, ng) => { const s = document.createElement('script'); s.src = 'common/' + f; s.onload = ok; s.onerror = () => { s.remove(); ng(); }; document.head.appendChild(s); });
    (rollP = rollP || Promise.all([lib('staffRollText.js'), lib('staffRoll.js')])).then(() => {
      if (document.getElementById('staff-roll')) return;
      const b = ach(); if (!b.roll) { b.roll = Date.now(); save(K_ACH, b); if (ov) render(); }
      window.StaffRoll.play({ king: 'image/creator.webp', onEnd: done => { if (done) unlock('x_roll'); if (ov) render(); setTimeout(showThanks, 700); } });
    }).catch(() => { rollP = null; });   // 読み込めなかった時は、もう一度押せば読み直す
  }
  function renderAch() {
    const a = ach(), n = achCount(a);
    const ex = exOpen(a), shown = achShown(a), total = achTotal(a), all = ex ? EXTRA.concat(ACH) : ACH;
    const by = r => all.filter(x => x.rank === r && a.unlocked[x.id]).length;
    const list = all.filter(x => achFilter === 'all' || (achFilter === 'done' ? a.unlocked[x.id] : achFilter === 'todo' ? !a.unlocked[x.id] : achFilter === 'end' ? x.cat === 'end' : achFilter === 'friend' ? x.cat === 'friend' : x.game === achFilter || x.game === 'all'));
    const card = x => {
      const got = !!a.unlocked[x.id], hide = x.secret && !got;
      if (EX_BY[x.id]) return `<${got && x.rank === 'r' ? 'button data-thx' : 'div'} class="a ex ${x.rank} ${got ? '' : 'lk'}"><div class="ic">${got ? x.icon : '❔'}</div><div><div class="t">${got ? esc(x.name) : '？？？'}</div><div class="d">${esc(got ? x.desc : x.hint)}</div></div>${got && !a.seen[x.id] ? '<span class="nw">NEW</span>' : ''}</${got && x.rank === 'r' ? 'button' : 'div'}>`;
      const prog = !got && x.count ? `<div class="pg">進み具合 ${Math.min(x.target, x.count === '_ach' ? n : (a.counts[x.count] || 0))} / ${x.target}</div>` : '';
      return `<div class="a ${x.rank} ${got ? '' : 'lk'}"><div class="ic">${hide ? '❓' : x.icon}</div><div><div class="t">${hide ? '？？？' : esc(x.name)}</div>
        <div class="d">${hide ? 'シークレット実績' : esc(x.desc)}</div>${prog}</div>${got && !a.seen[x.id] ? '<span class="nw">NEW</span>' : ''}</div>`;
    };
    const chips = [['all', 'すべて'], ['ww', '🐺 人狼ONLINE'], ['lw', '🎲 LIFE WOLF'], ['end', '🎬 エンディング'], ['friend', '🤝 友達'], ['done', '✨ 解除済み'], ['todo', '🔒 未解除']];
    return `<div class="prog${shown >= ACH.length + EXTRA.length ? ' full' : ''}"><div class="big">${shown}<small> / ${total}</small></div><div class="bar"><i style="width:${Math.floor(shown / total * 100)}%"></i></div>
      <div class="med"><span>🥇 ${by('g')}</span><span>🥈 ${by('s')}</span><span>🥉 ${by('b')}</span>${by('r') ? '<span class="rb1">🏆 1</span>' : ''}</div></div>${rollBtn(a, n)}
      <button class="rwb" id="mp-rewards">🎁 ごほうび一覧${nextNeed(n) ? `<small>次まで、あと${nextNeed(n) - n}個</small>` : '<small>全部手に入れました</small>'}<i>›</i></button>
      <div class="chips">${chips.map(([k, l]) => `<button data-af="${k}" class="${achFilter === k ? 'on' : ''}">${l}</button>`).join('')}</div>
      <div class="ach">${list.map(card).join('') || '<div class="empty">ありません</div>'}</div>`;
  }
  /** 🎮 ミニゲームの自己ベスト（合言葉で遊んだことがある時だけ表示） */
  function mini() {
    const m = window.MiniGame ? MiniGame.records() : null;
    if (!m || (!m.whack.plays && !m.run.plays && !(m.merge && m.merge.plays))) return '';
    return `<div class="gc" style="margin-top:14px"><h4>🎮 ミニゲーム</h4>
      <div style="display:flex;gap:14px;align-items:center;font-size:13px;padding:4px 0"><span style="flex:1">🐺 人狼をさがせ！</span><span style="color:#ffd56a;font-weight:800">🏆 自己ベスト ${m.whack.best}点</span><span style="color:#9aa3d8;min-width:60px;text-align:right">${m.whack.plays}回</span></div>
      <div style="display:flex;gap:14px;align-items:center;font-size:13px;padding:4px 0"><span style="flex:1">🏃 人狼から逃げろ！</span><span style="color:#ffd56a;font-weight:800">🏆 自己ベスト ${m.run.best}m</span><span style="color:#9aa3d8;min-width:60px;text-align:right">${m.run.plays}回</span></div>
      ${m.merge ? `<div style="display:flex;gap:14px;align-items:center;font-size:13px;padding:4px 0"><span style="flex:1">🔮 役職がったい！</span><span style="color:#ffd56a;font-weight:800">🏆 自己ベスト ${m.merge.best}点</span><span style="color:#9aa3d8;min-width:60px;text-align:right">${m.merge.plays}回</span></div>` : ''}</div>`;
  }
  /** 🤝 友達と遊んだ記録（戦績タブ） */
  function friendsCard(s) {
    const f = s.fr || { games: 0, byName: {} };
    if (!f.games) return `<div class="gc" style="margin-top:14px"><h4>🤝 友達と遊んだ記録</h4><div class="empty" style="padding:8px 0">まだ友達と遊んでいません。ローカル通信などで友達と遊ぶと記録されます</div></div>`;
    const rank = Object.entries(f.byName).sort((a, b) => b[1] - a[1]).slice(0, 3), mx = Math.max(1, ...rank.map(r => r[1])), med = ['🥇', '🥈', '🥉'];
    return `<div class="gc" style="margin-top:14px"><h4>🤝 友達と遊んだ記録</h4>
      <div class="frw"><div class="frk"><small>友達と遊んだ回数</small><b>${f.games}<em> 回</em></b><small>人狼ONLINE ${f.ww || 0} ／ LIFE WOLF ${f.lw || 0}<br>うち自分の部屋で ${f.host || 0}回</small></div>
      <div class="frr"><div class="frh">よく遊ぶ友達</div>${rank.map(([n, c], i) => `<div class="fri"><span class="m">${med[i]}</span><span class="n">${esc(n)}</span><div class="bb"><i style="width:${Math.round(c / mx * 100)}%"></i></div><span class="c">${c}回</span></div>`).join('')}</div></div></div>`;
  }
  function renderRec() {
    const s = stats(), plays = s.ww.plays + s.lw.plays, wins = s.ww.wins + s.lw.wins;
    const rate = (w, p) => p ? Math.round(w / p * 100) : 0;
    const roles = g => { const rs = Object.values(s[g].roles).sort((a, b) => b.plays - a.plays).slice(0, 6); const mx = Math.max(1, ...rs.map(r => r.plays));
      return rs.map(r => `<div class="rb"><span class="n">${r.icon} ${esc(r.name)}</span><div class="bb"><i style="width:${Math.round(r.plays / mx * 100)}%"></i></div><span class="p">${r.plays}回 ${rate(r.wins, r.plays)}%</span></div>`).join('') || '<div class="empty" style="padding:10px 0">まだ遊んでいません</div>'; };
    const dt = t => { const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
    const rc = r => `<div class="rc"><span class="w ${r.won ? 'win' : 'lose'}">${r.won ? '勝ち' : '負け'}</span>${r.game === 'ww' ? `🐺 人狼ONLINE・${r.players || '?'}人` : `🎲 LIFE WOLF・${r.mode === 'survive' ? '脱落なし' : '脱落あり'}`}　${r.roleIcon || ''} ${esc(r.roleName || '')}${r.game === 'lw' && r.asset != null ? `　資産 ${fmtYen(r.asset)}` : ''}<span class="g">${dt(r.at)}</span></div>`;
    return `<div class="kpis"><div class="k"><small>遊んだ回数</small><b>${plays}<em> 回</em></b></div><div class="k"><small>勝った回数</small><b>${wins}<em> 回</em></b></div>
      <div class="k"><small>勝率</small><b>${rate(wins, plays)}<em> %</em></b></div><div class="k"><small>最高資産（LIFE WOLF）</small><b>${s.lw.maxAsset ? Math.round(s.lw.maxAsset / 10000).toLocaleString('ja-JP') : 0}<em> 万円</em></b></div></div>
      <div class="gcards"><div class="gc"><h4>🐺 人狼ONLINE　${s.ww.plays}回・勝率 ${rate(s.ww.wins, s.ww.plays)}%</h4>${roles('ww')}</div>
      <div class="gc"><h4>🎲 LIFE WOLF　${s.lw.plays}回・勝率 ${rate(s.lw.wins, s.lw.plays)}%</h4>${roles('lw')}
        <div class="rb" style="margin-top:8px"><span class="n">モード</span><span style="color:#9aa3d8">脱落あり ${s.lw.elim}回 ／ 脱落なし ${s.lw.survive}回</span></div></div></div>
      ${friendsCard(s)}
      ${mini()}
      <div class="sec" style="margin-top:14px"><h3>🕘 最近のゲーム</h3>${s.recent.map(rc).join('') || '<div class="empty">まだ遊んでいません。ゲームを最後まで遊ぶと記録されます</div>'}</div>`;
  }
  function render() {
    if (!ov) return;
    const nw = hasNew();
    ov.querySelector('.tabs').innerHTML = [['set', '⚙️ 設定'], ['ach', '🏆 実績'], ['rec', '📊 戦績']]
      .map(([k, l]) => `<button class="tab ${curTab === k ? 'on' : ''}" data-tab="${k}">${l}${k === 'ach' && nw && curTab !== 'ach' ? '<span class="new">NEW</span>' : ''}</button>`).join('');
    ov.querySelector('.body').innerHTML = curTab === 'set' ? renderSet() : curTab === 'ach' ? renderAch() : renderRec();
    if (curTab === 'ach') { markSeen(); notifyBadge(); }
    if (curTab === 'set') { const t = ov.querySelector('#mp-av-track'); if (t) { t.addEventListener('scroll', avNavUpdate, { passive: true }); const on = t.querySelector('.av-card.on'); if (on) t.scrollLeft = Math.max(0, on.offsetLeft - t.offsetLeft - (t.clientWidth - on.offsetWidth) / 2); requestAnimationFrame(avNavUpdate); setTimeout(avNavUpdate, 350); } }   // 選んでいるアバターが見えるところまで送っておく
  }
  /* 確認・お知らせ（ゲームの雰囲気に合わせたダイアログ。読み込まれていない時はブラウザ標準） */
  const dConfirm = (m, o) => window.LwDialog ? LwDialog.confirm(m, o) : Promise.resolve(confirm(m));
  const dAlert = (m, o) => window.LwDialog ? LwDialog.alert(m, o) : Promise.resolve(alert(m));
  const dPrompt = (m, o) => window.LwDialog ? LwDialog.prompt(m, o) : Promise.resolve(prompt(m));
  async function onClick(e) {
    const t = e.target.closest('button'); if (!t) { if (e.target === ov) close(); return; }
    if (t.classList.contains('x')) return close();
    if (tkClick(t)) return;
    if (t.dataset.av != null) { avPick = t.dataset.av; return avRerender(); }
    if (t.dataset.avnav) { const tr = ov.querySelector('#mp-av-track'); if (tr) tr.scrollBy({ left: +t.dataset.avnav * tr.clientWidth * 0.8, behavior: 'smooth' }); return; }
    if (t.id === 'mp-av-save') { const nv = avPick == null ? myAvatar() : avPick, prev = myAvatar(); if (!(AV_BY[nv] || {}).need) setPref('avatarBase', nv); else if (!(AV_BY[prev] || {}).need && prefs().avatarBase == null) setPref('avatarBase', prev); setPref('avatar', nv); avPick = null; if (prefs().avatar) unlock('all_avatar'); avRerender(); const m = ov.querySelector('#mp-av-msg'); if (m) { m.textContent = '✅ 保存しました（次に部屋に入った時から反映されます）'; setTimeout(() => { if (m.isConnected) m.textContent = ''; }, 2600); } return; }
    if (t.dataset.tab) { curTab = t.dataset.tab; return render(); }
    if (t.id === 'mp-roll') return playRoll();
    if (t.id === 'mp-rewards') return void rwLib().then(() => window.RewardWin.list(rwData())).catch(() => {});
    if (t.dataset.thx !== undefined) return showThanks(true);
    if (t.dataset.af) { achFilter = t.dataset.af; return render(); }
    if (t.dataset.pref) { const v = t.dataset.v; setPref(t.dataset.pref, v === 'true' ? true : v === 'false' ? false : v); return render(); }
    if (t.dataset.sw) {
      const k = t.dataset.sw;
      if (k === 'muted') { if (window.LwAudio) LwAudio.setMuted(!(LwAudio.settings || {}).muted); }
      else setPref(k, !prefs()[k]);
      return render();
    }
    if (t.id === 'mp-name-save') {
      const v = (ov.querySelector('#mp-name').value || '').trim().slice(0, 12);
      // 🔓 合言葉：名前は前のままにして、隠しボタンを出す
      if (v === SECRET_WORD) { unlock('all_secret'); secretOpen = true; render(); const b = ov && ov.querySelector('#mp-unlockall'); if (b) b.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
      if (runSecret(v)) { const inp = ov && ov.querySelector('#mp-name'); if (inp) inp.value = prefs().name; return; }   // ほかの合言葉：名前は前のまま
      setPref('name', v); t.textContent = '保存しました'; setTimeout(() => { if (t.isConnected) t.textContent = '保存'; }, 1500); return;
    }
    if (t.id === 'mp-unlockall') {
      if (!(await dConfirm(`実績を${ACH.length}個すべて解除しますか？\n戦績はそのままです。「実績・戦績をリセット」で元に戻せます。`, { ok: '解除する', cancel: 'やめる', icon: '🔓' }))) return;
      unlockAll(); return render();
    }
    if (t.id === 'mp-wipe') { resetChoosing = true; return render(); }
    if (t.dataset.wipe) {
      const w = t.dataset.wipe;
      if (w === 'cancel') { resetChoosing = false; return render(); }
      const what = w === 'ach' ? '実績' : w === 'stats' ? '戦績' : '実績と戦績';
      if (!(await dConfirm(`${what}をリセットしますか？\n元に戻せません。`, { danger: true, ok: 'リセットする', cancel: 'やめる', icon: '🗑️' }))) return;
      const typed = await dPrompt('最後の確認です\n消してよければ「リセット」と入力してください。', { danger: true, ok: '消す', cancel: 'やめる', placeholder: 'リセット', icon: '⚠️' });
      if (typed === null) return;
      if ((typed || '').trim() !== 'リセット') { await dAlert('入力が違うため、リセットしませんでした', { icon: '🙅' }); return; }
      try { if (w !== 'stats') localStorage.removeItem(K_ACH); if (w !== 'ach') { localStorage.removeItem(K_STATS); localStorage.removeItem('lwMini'); } } catch (e) { /* 無視 */ }
      rotateSync(w);
      if (w !== 'stats') { const cur = prefs().avatar; if ((AV_BY[cur] || {}).need) setPref('avatar', myAvatar()); }   // 🎁 ごほうびアバターは、前の普通のアバターに戻す
      resetChoosing = false; notifyBadge(); render(); dAlert(`${what}をリセットしました`, { icon: '✅' });
      return;
    }
    if (t.id === 'mp-reset') {
      if (!(await dConfirm('設定を初期値に戻しますか？\n実績・戦績は消えません。', { ok: '戻す', cancel: 'やめる', icon: '↺' }))) return;
      save(K_PREFS, DEF_PREFS); applyPrefs();
      if (window.LwAudio) { LwAudio.setVolume('bgm', 0.35); LwAudio.setVolume('sfx', 0.6); LwAudio.setVolume('amb', 0.6); LwAudio.setMuted(false); }
      return render();
    }
  }
  function onInput(e) {
    if (e.target && e.target.id === 'mp-tk-in') return tkInput(e.target.value);
    const k = e.target.dataset && e.target.dataset.vol; if (!k) return;
    const v = (+e.target.value) / 100;
    if (window.LwAudio) LwAudio.setVolume(k, v);
    const lab = ov.querySelector(`[data-val="${k}"]`); if (lab) lab.textContent = Math.round(v * 100) + '%';
  }
  function open(tab) {
    ensureUiCss();
    if (!ov) { secretOpen = false; resetChoosing = false; avPick = null; }
    curTab = tab || (hasNew() ? 'ach' : 'set');
    if (!ov) {
      ov = document.createElement('div'); ov.id = 'mp-ov';
      ov.innerHTML = '<div class="panel" role="dialog" aria-label="マイページ"><div class="hd"><h2>👤 マイページ</h2><button class="x" aria-label="閉じる">✕</button></div><div class="tabs"></div><div class="body"></div></div>';
      ov.addEventListener('click', onClick); ov.addEventListener('input', onInput);
      document.body.appendChild(ov);
      document.addEventListener('keydown', escClose);
    }
    render(); if (isTop()) setTimeout(showRewards, 500);   // 🎁🌈 まだ見せていないごほうび・105個のお祝い
    requestAnimationFrame(() => ov && ov.classList.add('on'));
  }
  function escClose(e) { if (e.key !== 'Escape') return; if (tkState) { tkState = null; tkRender(); return; } close(); }
  function close() { if (!ov) return; tkState = null; secretOpen = false; resetChoosing = false; const o = ov; ov = null; document.removeEventListener('keydown', escClose); o.classList.remove('on'); setTimeout(() => o.remove(), 260); notifyBadge(); }

  /* TOPページの「👤 マイページ」ボタンの🔴（まだ見ていない実績がある時） */
  const badgeFns = [];
  function onBadge(fn) { badgeFns.push(fn); fn(hasNew()); }
  function notifyBadge() { const n = hasNew(); badgeFns.forEach(f => { try { f(n); } catch (e) { /* 無視 */ } }); }
  // ゲームの画面（TOPページの中で開いたもの）で実績が解除されたら、TOPページのボタンにも反映する
  window.addEventListener('storage', e => { if (e.key === K_ACH) notifyBadge(); if (e.key === K_PREFS) applyPrefs(); });

  window.MyPage = { VERSION, prefs, setPref, AVATARS, avatarImg, myAvatar, achN: () => achCount(ach()), fxScale, unlock, add, collect, recordGame, saveTrack, loadTrack, endingWatched, creatorEnding, backHome: () => setTimeout(showRewards, 1000), open, close, hasNew, onBadge, notifyBadge, achievements: ACH };
})();
