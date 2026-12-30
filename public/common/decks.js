/* ════════════════════════════════════════════════════════════════
   🃏 デッキ（役職構成のセット）── 人狼ONLINE・LIFE WOLF 共通
   ・押すと、そのデッキの役職がまとめて入る（人数に合わせて自動で調整）
   ・人数が変わったら、デッキのまま（手で変えていない）なら新しい人数に合わせて入れ直す
   ・⭐ マイデッキ：今の役職に名前を付けて、このブラウザに保存できる
   使い方: Decks.mount('ww' | 'lw', 置き場所の要素, api)
     api = { players(): 人数, pool(): 今の役職, setPool(pool): 役職を入れる, need(roleId): 解放に必要な実績数（使えるなら0）,
             ach(): ホストの実績数, roleName(id), roleIcon(id), roleTeam(id) }
════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ge = (n, k) => (n >= k ? 1 : 0);

  /* ── デッキの中身（村人／市民は、残りの人数で自動的に入る） ──
     min: 何人から遊べるか ／ bal: バランス（★5がいちばん五分五分） ／ diff: むずかしさ（★1〜3）
     勝率は画面には出さない（CPU同士の対戦で測って、★と中身の調整にだけ使う） */
  /* ♾️ 大人数（人狼ONLINE 16人〜・ライフウルフ 9人〜）の中身。20人・30人のところを CPU どうしで試して決めた
     WW: s = 16〜24人 ／ l = 25〜59人。60人からは l を少しずつ増やす（人狼はゆっくり、村人側の役職は少し速く、1人勝ちの役職は増やさない） */
  const WW_BIG = {
    first: { s: { wolf: 2, seer: 1, guard: 1 }, l: { wolf: 3, seer: 5, guard: 5 } },
    curse: { s: { wolf: 1, tatari: 1, madman: 2, seer: 1, guard: 1, medium: 1, apothecary: 1, mayor: 1 },
      l: { wolf: 2, tatari: 1, seer: 4, guard: 3, medium: 2, apothecary: 2, mayor: 1 } },
    fox: { s: { wolf: 2, madman: 1, seer: 2, guard: 1, medium: 1, shared: 2, fox: 1 }, l: { wolf: 3, madman: 1, seer: 3, guard: 3, medium: 2, shared: 3, fox: 1 } },
    night: { s: { wolf: 3, seer: 1, guard: 1, apothecary: 1, vampire: 2, lover: 4 }, l: { wolf: 3, seer: 2, guard: 2, medium: 2, apothecary: 2, vampire: 1, lover: 4 } },
    chaos: { s: { alpha: 1, fanatic: 1, seer: 2, medium: 1, guard: 1, knight: 1, cat: 1, avenger: 1, fox: 1, joker: 1, angel: 1, shared: 2 },
      l: { wolf: 1, alpha: 1, fanatic: 1, seer: 3, medium: 2, guard: 3, knight: 2, cat: 2, avenger: 2, fox: 1, joker: 1, angel: 1, shared: 3 } },
  };
  const WW_GROW = ['seer', 'medium', 'guard', 'knight', 'cat', 'shared', 'apothecary', 'avenger'], WW_ATK = ['wolf', 'alpha', 'pup', 'tatari'];
  function wwBig(id, n, base) {
    const p = { ...(base || WW_BIG[id][n < 25 ? 's' : 'l']) };
    if (n >= 60) {
      const k = n / 30;
      WW_GROW.forEach(r => { if (p[r]) p[r] = Math.round(p[r] * Math.sqrt(k)); });
      if (p.lover) p.lover = 2 * Math.round(p.lover / 2 * Math.sqrt(k));   // 恋人は必ず2人1組
      const atk = WW_ATK.reduce((a, r) => a + (p[r] || 0), 0);
      p.wolf = (p.wolf || 0) + Math.round(atk * Math.pow(k, 0.3)) - atk;
    }
    return p;
  }
  /* ライフウルフ：W = 人狼陣営の人数、c = 占い師の人数、d = そのほかの役職の人数 */
  function lwBig(id, n, m) {
    const sv = m === 'survive', c = Math.ceil(n / 10), d = n < 16 ? 1 : c;
    const W = sv ? 2 : n <= 11 ? 2 : n <= 15 ? 3 : n >= 29 ? (id === 'rich' ? 9 : 8) : n >= 25 ? 7 : Math.floor((n + 1) / 4);
    if (id === 'first') return { werewolf: Math.min(W, 8), seer: c, guard: d };
    if (id === 'help') return { werewolf: W, seer: c, doctor: sv ? d : 1, police: d, guard: d, priest: sv && n >= 11 ? Math.ceil(n / 15) : 0 };   // 脱落ありは、医者が多いと生き返りすぎる
    if (id === 'trick' && !sv && n >= 29) return { werewolf: 5, scammer: 2, seer: 4, detective: 3, guard: 4, priest: 2, lawyer: 3 };   // 詐欺師2人の分、見抜く側と守る側も増やす
    if (id === 'trick') { const w = sv ? 2 : Math.min(6, Math.max(2, W - 1)); return { werewolf: w - 1, scammer: 1, seer: c, detective: d, guard: d, priest: Math.min(2, d), lawyer: Math.min(sv && n < 25 ? 1 : 2, d) }; }
    const par = !sv && n >= 25 ? 2 : 1;   // rich
    return { werewolf: W - par, parasite: par, richfox: 1, seer: c, police: d, guard: d };
  }
  /* ♾️ 大人数専用デッキ（cat: 'big'）：合言葉「人数制限解除」の部屋だけに出す。普通の部屋では、あることも見せない */
  function wwAllStars(n) {   // 選べる役職を全部1人以上。26人からは、村人側を少しずつ足す
    const p = { wolf: 1, alpha: 1, pup: 1, tatari: 1, madman: 1, fanatic: 1, seer: 1, medium: 1, guard: 1, knight: 1, cat: 1, cursed: 1, apothecary: 1, mayor: 1,
      avenger: 1, saint: 1, shared: 2, fox: 1, heretic: 1, joker: 1, angel: 1, vampire: 1, lover: 2 };
    ['seer', 'guard', 'knight', 'seer'].slice(0, Math.max(0, n - 26)).forEach(r => p[r]++);
    return wwBig('', n, p);
  }
  const wwWar = n => wwBig('', n, n >= 20 && n < 25 ? { wolf: 3, fox: 1, heretic: 1, vampire: 2, seer: 3, guard: 1, medium: 1, knight: 1 } : n >= 40 && n < 60 ? { wolf: 6, fox: 1, heretic: 2, vampire: 2, seer: 3, guard: 2, medium: 2, knight: 2 } : n < 25 ? { wolf: 2, fox: 1, heretic: 1, vampire: 2, seer: 2, guard: 1, medium: 1, knight: 1 }
    : { wolf: 4, fox: 1, heretic: 2, vampire: 2, seer: 3, guard: 2, medium: 2, knight: 2 });
  const wwPanic = n => wwBig('', n, n < 25 ? { wolf: 1, pup: 1, cat: 3, avenger: 2, knight: n < 20 ? 1 : 2, seer: 1, guard: 1 }
    : { wolf: 1, pup: 2, cat: 5, avenger: 3, knight: 4, seer: 3, guard: 3 });
  /* 全役職大集合・悪の組織は、脱落なしだと人狼陣営が8〜9割勝つ（人狼側が多すぎる）ので、脱落ありだけ（only: 'elim'） */
  const lwAllStars = n => ({ werewolf: n >= 30 ? 4 : n >= 28 ? 3 : n >= 23 ? 2 : 1, scammer: 1, gambler: 1, spy: 1, parasite: 1, richfox: 1,
    seer: n >= 28 ? 3 : 2, detective: n >= 23 ? 2 : 1, guard: n >= 28 ? 3 : 2, police: n >= 23 ? 2 : 1, lawyer: 1, priest: 1, doctor: 1 });
  const lwOrg = n => ({ werewolf: n >= 29 ? 2 : 1, scammer: 1, parasite: 1, gambler: n >= 19 ? 1 : 0, spy: n >= 22 ? 1 : 0,
    police: n < 19 ? 2 : n < 22 || n >= 29 ? 4 : 3, seer: n < 19 ? 2 : 3, detective: n < 19 ? 1 : n < 29 ? 2 : 3, guard: n < 19 ? 2 : 3 });
  function lwFoxWar(n, m) {
    const W = m === 'survive' ? 1 : n < 14 ? 2 : n < 18 ? 3 : n < 22 ? 4 : n < 25 ? 5 : n < 28 ? 6 : n < 30 ? 7 : 8, d = n < 16 ? 1 : n < 29 ? 2 : 3;
    return { werewolf: W, richfox: n < 18 ? 2 : 3, seer: Math.ceil(n / 10), police: d, guard: d, lawyer: n < 16 ? 0 : n < 29 ? 1 : 2 };
  }
  const WW = [
    { id: 'first', cat: 'first', icon: '🔰', name: 'はじめての人狼', sub: '役職少なめ。ルールを覚えるのにぴったり', min: 4, bal: 5, diff: 1,
      build: n => ({ wolf: n >= 6 ? 2 : 1, madman: n === 5 ? 1 : 0, seer: 1, guard: ge(n, 6) }) },   // 5人だけ、狩人のかわりに狂人（人狼が弱くなりすぎるため）
    { id: 'std', cat: 'bal', icon: '⚖️', name: 'スタンダード', sub: 'いつもの構成。迷ったらこれ', min: 3, bal: 5, diff: 2, tag: 'rec',
      build: n => { const p = Balance.ww(n); delete p.villager; return p; } },   // 中身は balance.js
    { id: 'curse', cat: 'bal', icon: '☠️', name: '祟りの村', sub: '祟り狼・薬師・村長。占いも命がけ', min: 8, bal: 4, diff: 2,
      build: n => ({ wolf: 1, tatari: 1, madman: n === 12 || n === 14 ? 1 : 0, seer: 1, knight: n === 10 ? 1 : 0, medium: ge(n, 11), apothecary: 1, mayor: 1 }) },   // 偶数の人数は村人が勝ちやすいので、12・14人だけ狂人を入れる
    { id: 'fox', cat: 'fun', icon: '🦊', name: 'キツネのいたずら', sub: '妖狐が勝ちを横取り。3つの陣営で三つどもえ', min: 10, bal: 4, diff: 2,
      build: n => ({ wolf: 2, seer: 1, guard: 1, medium: ge(n, 12), shared: n >= 13 ? 2 : 0, fox: 1 }) },   // CPU同士で妖狐・村人・人狼が約3分の1ずつ（背徳者を入れると妖狐陣営が5割前後勝つので入れない）
    { id: 'night', cat: 'fun', icon: '🦇', name: '恋と闇の夜', sub: '吸血鬼と恋人が夜をかき回す', min: 10, bal: 3, diff: 3,
      build: n => ({ wolf: 2, seer: 1, guard: 1, apothecary: 1, vampire: 2, lover: 2 }) },   // 吸血鬼は1人だとほとんど勝てないので2人
    { id: 'chaos', cat: 'fun', icon: '🌀', name: 'なんでもアリ', sub: '特殊役職てんこ盛り。何が起きるかわからない！', min: 11, bal: 1, diff: 3, tag: 'chaos',
      build: n => ({ alpha: 1, fanatic: 1, seer: 2, medium: 1, guard: 1, knight: n >= 13 ? 1 : 0, cat: 1, fox: 1, joker: 1, angel: 1, avenger: n >= 12 && n !== 14 ? 1 : 0, shared: n >= 14 ? 2 : 0 }) },   // 子狼・呪い師を入れると、村人陣営がほとんど勝てない。ふつうの村人も1人は残す
    { id: 'all', cat: 'big', icon: '🎪', name: '全役職大集合', sub: '選べる役職が全員集合。秘密の部屋のお祭りデッキ', min: 25, bal: 1, diff: 3, tag: 'chaos', build: wwAllStars },
    { id: 'war', cat: 'big', icon: '⚔️', name: '三つ巴の大戦争', sub: '人狼・妖狐・吸血鬼がチームでぶつかる', min: 16, bal: 3, diff: 3, build: wwWar },
    { id: 'panic', cat: 'big', icon: '💥', name: '道連れパニック', sub: '1人倒れると次々に倒れる。決着が早い', min: 16, bal: 4, diff: 2, build: wwPanic },
  ];
  /* 大人数の時は、上の wwBig の中身を使う（スタンダードは balance.js） */
  WW.forEach(d => { if (WW_BIG[d.id]) { const small = d.build; d.build = n => n > 15 ? wwBig(d.id, n) : small(n); } });
  /* ライフウルフ：mode は 'elim'（脱落あり）／'survive'（脱落なし）。
     CPU同士の対戦で、脱落ありの6〜7人に人狼陣営が2人いると人狼側が9割近く勝つので、脱落ありの少人数は人狼陣営を1人にしている */
  const LW = [
    { id: 'first', cat: 'first', icon: '🔰', name: 'はじめての人生', sub: '人狼・占い師・警備員だけのシンプル構成', min: 4, bal: 4, diff: 1,
      build: (n, m) => ({ werewolf: n >= 7 ? 2 : 1, seer: 1, guard: m === 'survive' ? ge(n, 5) : n === 7 ? 2 : n === 6 ? 0 : 1 }),
      tune: (n, m, st) => m === 'survive' ? (n >= 7 ? { ct: 2, steal: st(8) } : { ct: 0, steal: st(n) + (n >= 5 ? 5 : 0) }) : { ct: n === 7 ? 2 : n === 8 ? 1 : 0 } },
    { id: 'std', cat: 'bal', icon: '⚖️', name: 'スタンダード', sub: 'いつもの構成。迷ったらこれ', min: 3, bal: 4, diff: 2, tag: 'rec',
      build: (n, m) => { const p = Balance.lw(n, m).pool; delete p.villager; return p; } },   // 中身は balance.js
    { id: 'help', cat: 'bal', icon: '🏥', name: '頼れる仲間', sub: '医者と警察官が村を支える', min: 5, bal: 4, diff: 2,
      build: (n, m) => m === 'survive' ? { werewolf: n >= 8 ? 2 : 1, seer: 1, doctor: 1, police: ge(n, 6), guard: ge(n, 8) } : { werewolf: n >= 7 ? 2 : 1, seer: 1, doctor: 1, police: ge(n, 7), guard: ge(n, 7) },
      tune: (n, m, st) => m === 'survive' ? (n >= 8 ? { ct: 2, steal: st(8) } : { ct: 0, steal: st(Math.min(n, 6)) - (n === 5 ? 5 : 0) }) : { ct: n === 7 ? 2 : n === 8 ? 1 : 0 } },
    { id: 'trick', cat: 'fun', icon: '🎭', name: 'だまし合い', sub: '詐欺師が占いをすり抜ける。神父と探偵で見抜け', min: 6, bal: 3, diff: 3,
      build: (n, m) => m === 'survive' ? { werewolf: 1, scammer: 1, seer: 1, detective: 1, guard: ge(n, 7), priest: 1 } : { werewolf: ge(n, 8), scammer: 1, seer: 1, detective: 1, guard: n === 7 ? 0 : 1, priest: ge(n, 7), lawyer: ge(n, 8) },   // 脱落ありの6・7人は、詐欺師1人だけが人狼陣営
      tune: (n, m, st) => m === 'survive' ? { ct: 2, steal: st(8) } : { ct: n >= 8 ? 2 : 0 } },
    { id: 'rich', cat: 'fun', icon: '💰', name: '成金パニック', sub: '成金キツネと寄生虫で、お金の奪い合い', min: 6, bal: 3, diff: 3,
      build: n => ({ werewolf: 1, richfox: 1, seer: 1, police: 1, parasite: ge(n, 8), guard: ge(n, 8) }),
      tune: (n, m, st, rounds) => m === 'survive' ? (n >= 8 ? { ct: 2, steal: st(8) + (rounds >= 18 ? 10 : rounds >= 13 ? 5 : 0) } : { ct: 0, steal: st(6) }) : { ct: n >= 8 ? 2 : 0 } },
  ];
  LW.forEach(d => { if (d.id !== 'std') { const small = d.build; d.build = (n, m) => n > 8 ? lwBig(d.id, n, m) : small(n, m); } });
  LW.push(
    { id: 'all', cat: 'big', icon: '🎪', name: '全役職大集合', sub: '特殊役職13種類が全員集合（脱落ありだけ）', min: 20, bal: 3, diff: 3, tag: 'chaos', only: 'elim', build: lwAllStars },
    { id: 'org', cat: 'big', icon: '🕴️', name: '悪の組織', sub: 'いろんな悪党と警察の対決（脱落ありだけ）', min: 16, bal: 4, diff: 3, only: 'elim', build: lwOrg },
    { id: 'foxes', cat: 'big', icon: '🤑', name: 'キツネの成金戦争', sub: '成金キツネが何人もいて、1位を横取りし合う', min: 12, bal: 3, diff: 2, build: lwFoxWar },
  );
  const BIG_CAT = ['big', '♾️ 大人数'];
  const isBig = g => !!(ST[g] && ST[g].api.big && ST[g].api.big());   // 人数制限解除の部屋か
  const CATS = [['all', 'すべて'], ['first', '🔰 はじめて'], ['bal', '⚖️ バランス'], ['fun', '🌀 わいわい'], ['my', '⭐ マイデッキ']];

  /* ── ⭐ マイデッキ（このブラウザに保存） ── */
  const myKey = g => g === 'ww' ? 'wwMyDecks' : 'lwMyDecks';
  const myLoad = g => { try { const a = JSON.parse(localStorage.getItem(myKey(g)) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
  const mySave = (g, a) => { try { localStorage.setItem(myKey(g), JSON.stringify(a.slice(0, 20))); } catch (e) { /* 無視 */ } };

  const VILLAGER = { ww: 'villager', lw: 'villager' };
  const sum = p => Object.values(p).reduce((a, b) => a + (b || 0), 0);
  const clean = p => { const o = {}; Object.entries(p).forEach(([k, v]) => { if (v > 0) o[k] = v; }); return o; };
  const same = (a, b) => { const x = clean(a), y = clean(b), ka = Object.keys(x); return ka.length === Object.keys(y).length && ka.every(k => x[k] === y[k]); };

  /** デッキを n 人用の役職にする（村人で人数ぴったりに。特殊役職が人数より多ければ null） */
  function poolFor(g, d, n) {
    let p;
    if (d.my) {
      // マイデッキ：特殊役職はそのまま、村人の数で人数に合わせる
      p = { ...d.pool }; delete p[VILLAGER[g]];
    } else p = d.build(n, (ST[g] && ST[g].api.mode) ? ST[g].api.mode() : '');   // ライフウルフは脱落あり／なしで中身が変わるデッキもある
    p = clean(p);
    const sp = sum(p);
    if (sp > n) return null;
    if (n - sp > 0) p[VILLAGER[g]] = n - sp;
    return p;
  }

  const ST = {};   // ゲームごとの状態 { api, el, cat, active: {deck, pool} }

  /** デッキが使えるか：人数が足りない → { short }／解放されていない役職がある → { need } */
  function check(g, d, n) {
    const s = ST[g];
    const p = poolFor(g, d, Math.max(n, d.min || 0));
    let need = 0;
    Object.keys(p || {}).forEach(id => { need = Math.max(need, s.api.need(id) || 0); });
    const minN = d.my ? sum(clean(Object.fromEntries(Object.entries(d.pool).filter(([k]) => k !== VILLAGER[g])))) : d.min;
    const mode = s.api.mode ? s.api.mode() : '';
    return { short: n < minN ? minN : 0, need, only: !!d.only && d.only !== mode, pool: poolFor(g, d, n) };
  }

  function stars(k, max, on) { return '★'.repeat(k) + `<span class="dk-off">${'★'.repeat(max - k)}</span>`; }
  function chips(g, pool) {
    const s = ST[g], order = Object.keys(pool).sort((a, b) => (a === VILLAGER[g]) - (b === VILLAGER[g]));
    return order.map(id => {
      const t = s.api.roleTeam(id), cls = t === 'wolf' ? ' w' : (t === 'village' ? '' : ' t');
      return `<span class="dk-chip${cls}">${s.api.roleIcon(id)} ${esc(s.api.roleName(id))}${pool[id] > 1 ? '×' + pool[id] : ''}</span>`;
    }).join('');
  }

  function render(g) {
    const s = ST[g]; if (!s || !s.el) return;
    if (window.SetupUI) SetupUI.refresh(g);   // 📋 いまの設定カードも更新
    const n = s.api.players(), big = isBig(g);
    if (!big && s.cat === 'big') s.cat = 'all';
    const cats = big ? [...CATS.slice(0, -1), BIG_CAT, CATS[CATS.length - 1]] : CATS;
    const defs = (g === 'ww' ? WW : LW).filter(d => big || d.cat !== 'big').map(d => ({ ...d }));
    const mine = myLoad(g).map((m, i) => ({ id: 'my' + i, my: true, idx: i, cat: 'my', icon: '⭐', name: m.name, sub: `マイデッキ・${m.n}人で保存`, pool: m.pool }));
    const list = [...defs, ...mine].filter(d => s.cat === 'all' || d.cat === s.cat);
    const act = s.active;
    const modified = act && !same(act.pool, s.api.pool());
    let h = `<div class="dk-head">🃏 デッキから選ぶ <small>押すと役職がまとめて入ります（あとで1つずつ変更もOK）</small></div>`;
    if (act) {
      h += `<div class="dk-applied${modified ? ' mod' : ''}"><b>${act.deck.icon} ${esc(act.deck.name)}</b>${modified ? '<span>✏️ デッキから変更中</span>' : `<span>👥 ${n}人に合わせて入れました</span>`}
        <button onclick="Decks._reset('${g}')">${modified ? '↩️ デッキに戻す' : '✖ デッキをやめる'}</button></div>`;
    }
    h += `<div class="dk-tabs">${cats.map(([k, l]) => `<button class="dk-tab${s.cat === k ? ' on' : ''}" onclick="Decks._cat('${g}','${k}')">${l}</button>`).join('')}</div><div class="dk-grid">`;
    list.forEach(d => {
      const c = check(g, d, n), sel = act && act.deck.id === d.id;
      const shown = c.pool || poolFor(g, d, Math.max(n, c.short || 0)) || {};
      const lockMsg = c.need ? `<b>🔒</b>実績${c.need}個で解放<small>（あと ${Math.max(0, c.need - s.api.ach())}個）</small>` : c.only ? '<b>🔴</b>「脱落あり」で遊べます' : c.short ? `<b>👥</b>${c.short}人から遊べます<small>（いま ${n}人）</small>` : '';
      const tag = d.tag === 'rec' ? '<span class="dk-tag rec">おすすめ</span>' : d.tag === 'chaos' ? '<span class="dk-tag chaos">カオス</span>' : '';
      h += `<div class="dk-card${sel ? ' sel' : ''}${lockMsg ? ' off' : ''}" onclick="Decks._apply('${g}','${d.id}')">${tag}
        <div class="dk-top"><div class="dk-ic">${d.icon}</div><div><div class="dk-nm">${esc(d.name)}</div><div class="dk-sub">${esc(d.sub)}</div></div></div>
        <div class="dk-chips">${chips(g, shown)}</div>
        ${d.my ? `<div class="dk-foot"><span>👥 ${n}人に合わせて村人を増減</span><button class="dk-del" onclick="event.stopPropagation();Decks._del('${g}',${d.idx})">🗑 削除</button></div>`
          : `<div class="dk-foot"><span>バランス <i>${stars(d.bal, 5)}</i></span><span>むずかしさ <i>${stars(d.diff, 3)}</i></span><span>👥 ${d.min}人〜</span></div>`}
        ${lockMsg ? `<div class="dk-lock">${lockMsg}</div>` : ''}</div>`;
    });
    if (s.cat === 'all' || s.cat === 'my') h += `<div class="dk-card dk-add" onclick="Decks._save('${g}')"><div>＋</div>いまの役職を<br>マイデッキに保存</div>`;
    h += '</div>';
    s.el.innerHTML = h;
  }

  function find(g, id) {
    if (id.startsWith('my')) { const i = +id.slice(2), m = myLoad(g)[i]; return m && { id, my: true, idx: i, icon: '⭐', name: m.name, pool: m.pool }; }
    return (g === 'ww' ? WW : LW).find(d => d.id === id);
  }

  const Decks = {
    WW, LW, poolFor,
    mount(g, el, api) { ST[g] = Object.assign(ST[g] || { cat: 'all', active: null }, { el, api }); css(); render(g); },
    render,
    /** 人数が変わった：デッキのまま（手で変えていない）なら、新しい人数に合わせて入れ直す。入れ直したら true */
    playersChanged(g) {
      const s = ST[g]; if (!s) return false;
      const act = s.active;
      const key = s.api.players() + '|' + (s.api.mode ? s.api.mode() : '');
      if (act && act.deck.only && act.deck.only !== s.api.mode() && same(act.pool, s.api.pool())) {   // 脱落ありだけのデッキのまま、脱落なしに変えた
        if (window.LwDialog) LwDialog.toast(`「${act.deck.name}」は脱落ありだけのデッキなので、デフォルトの役職に戻しました`);
        s.active = null; s.api.reset(); render(g); return true;
      }
      if (act && act.key !== key && same(act.pool, s.api.pool())) {
        const p = poolFor(g, act.deck, s.api.players());
        if (p) { act.pool = p; act.n = s.api.players(); act.key = key; s.api.setPool({ ...p }); render(g); return true; }
      }
      render(g); return false;
    },
    /** 役職を手で変えた・デフォルト／クリアを押した：表示だけ更新（デフォルト・クリアはデッキをやめる） */
    changed(g, stop) { const s = ST[g]; if (!s) return; if (stop) s.active = null; render(g); },
    /** ホストを引き継いだ：届いたデッキ名と役職が、用意してあるデッキとぴったり同じなら、そのデッキを選んだ状態にする */
    adopt(g, label) {
      const s = ST[g]; if (!s) return;
      const n = sum(clean(s.api.pool())), d = (g === 'ww' ? WW : LW).find(x => `${x.icon} ${x.name}` === label), p = d && poolFor(g, d, n);
      s.active = p && same(p, s.api.pool()) ? { deck: d, pool: p, n, key: n + '|' + (s.api.mode ? s.api.mode() : '') } : null;
      render(g);
    },
    active(g) { const s = ST[g]; return s && s.active && same(s.active.pool, s.api.pool()) ? s.active.deck.name : null; },
    /** ⚖️ 選んでいるデッキの、おすすめの { ct: 人狼のCT, steal: 奪う割合 }（ライフウルフ・8人まで）。デッキのままでなければ null */
    tune(g, rounds) {
      const s = ST[g], a = s && s.active, n = s ? s.api.players() : 0;
      if (!a || !a.deck.tune || n > 8 || !same(a.pool, s.api.pool())) return null;
      const t = a.deck.tune(n, s.api.mode(), k => Balance.stealFor(Math.max(4, Math.min(8, k)), rounds), rounds);
      return t.steal ? { ...t, steal: Math.max(5, Math.min(40, t.steal)) } : t;   // 奪う割合は 5〜40%
    },
    /** 勝率を測って決めたデッキのままか（カオスなデッキ・マイデッキは除く） */
    tuned(g) { const s = ST[g], a = s && s.active; return !!a && !a.deck.my && a.deck.tag !== 'chaos' && same(a.pool, s.api.pool()); },
    /** 📋 いまの設定カードに出す名前。デッキを使っていなければ '' */
    label(g) { const s = ST[g], a = s && s.active; return a ? `${a.deck.icon} ${a.deck.name}${same(a.pool, s.api.pool()) ? '' : '・変更あり'}` : ''; },
    _cat(g, k) { ST[g].cat = k; render(g); },
    _apply(g, id) {
      const s = ST[g], d = find(g, id); if (!d) return;
      const n = s.api.players(), c = check(g, d, n);
      const toast = m => { if (window.LwDialog) LwDialog.toast(m); };
      if (c.need) return toast(`🔒 このデッキの役職は、実績${c.need}個で解放されます`);
      if (d.cat === 'big' && !isBig(g)) return;
      if (c.only) return toast('🔴 このデッキは「脱落あり」で遊べます');
      if (c.short || !c.pool) return toast(`👥 このデッキは${c.short || '?'}人から遊べます（いま${n}人）`);
      s.active = { deck: d, pool: c.pool, n, key: n + '|' + (s.api.mode ? s.api.mode() : '') };
      s.api.setPool({ ...c.pool });
      render(g);
    },
    _reset(g) {
      const s = ST[g], act = s.active; if (!act) return;
      if (!same(act.pool, s.api.pool())) { const p = poolFor(g, act.deck, s.api.players()); if (p) { act.pool = p; act.n = s.api.players(); act.key = act.n + '|' + (s.api.mode ? s.api.mode() : ''); s.api.setPool({ ...p }); } }
      else { s.active = null; if (s.api.stopped) s.api.stopped(); }
      render(g);
    },
    async _save(g) {
      const s = ST[g], pool = clean(s.api.pool()), n = s.api.players(); if (pool.mystery) { pool.villager = (pool.villager || 0) + 1; delete pool.mystery; }   // 👑 「？？？」は覚えられない（村人にする）
      if (!sum(pool)) { if (window.LwDialog) LwDialog.toast('先に役職を選んでください'); return; }
      const ask = window.LwDialog ? LwDialog.prompt('マイデッキの名前', { placeholder: '例：金曜日のいつもの', icon: '⭐', ok: '保存' }) : Promise.resolve(prompt('マイデッキの名前'));
      let name = await ask; if (name == null) return;
      name = String(name).replace(/[\u0000-\u001f]/g, '').trim().slice(0, 16) || `マイデッキ${myLoad(g).length + 1}`;
      const a = myLoad(g); a.push({ name, n, pool }); mySave(g, a);
      s.active = { deck: { id: 'my' + (a.length - 1), my: true, idx: a.length - 1, icon: '⭐', name, pool }, pool: poolFor(g, { my: true, pool }, n), n, key: n + '|' + (s.api.mode ? s.api.mode() : '') };
      s.cat = s.cat === 'my' ? 'my' : s.cat;
      if (window.LwDialog) LwDialog.toast(`⭐「${name}」を保存しました`);
      render(g);
    },
    async _del(g, i) {
      const a = myLoad(g), m = a[i]; if (!m) return;
      const ok = window.LwDialog ? await LwDialog.confirm(`マイデッキ「${m.name}」を削除しますか？`, { danger: true, ok: '削除', cancel: 'やめる', icon: '🗑' }) : confirm('削除しますか？');
      if (!ok) return;
      a.splice(i, 1); mySave(g, a);
      const s = ST[g]; if (s.active && s.active.deck.my) s.active = null;
      render(g);
    },
  };

  /* ── 見た目（このファイルだけで完結） ── */
  function css() {
    if (document.getElementById('dk-css')) return;
    const st = document.createElement('style'); st.id = 'dk-css';
    st.textContent = `
.dk-wrap{border:1px solid #2c3260;border-radius:10px;background:#12152a;padding:12px;margin:0 0 12px;text-align:left;color:#dfe4ff}
.dk-head{font-size:14px;font-weight:800;display:flex;flex-wrap:wrap;align-items:baseline;gap:6px}
.dk-head small{font-weight:600;color:#7d86c0;font-size:11px}
.dk-applied{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:8px;padding:7px 10px;border-radius:9px;border:1.5px solid #ffc24a;background:linear-gradient(160deg,#2a2412,#171a2e);font-size:12.5px}
.dk-applied span{color:#c9b27a;font-size:11px}.dk-applied.mod span{color:#ffcf5a}
.dk-applied button{margin-left:auto;font-size:11px;padding:4px 9px;border-radius:7px;background:#1e2342;border:1px solid #2e3566;color:#b9c0f0;cursor:pointer}
.dk-tabs{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0}
.dk-tab{font-size:11px;padding:5px 10px;border-radius:99px;background:#1e2342;color:#9aa3dd;border:1px solid #2c3260;cursor:pointer}
.dk-tab.on{background:#3b4bd8;color:#fff;border-color:#5566ff}
.dk-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:9px}
.dk-card{position:relative;border-radius:12px;padding:11px 11px 9px;background:linear-gradient(160deg,#1d2242,#151a33);border:1.5px solid #2e3566;cursor:pointer;transition:transform .12s,border-color .12s}
.dk-card:hover{transform:translateY(-1px);border-color:#4a56a8}
.dk-card.sel{border-color:#ffc24a;box-shadow:0 0 0 2px #ffc24a55,0 0 16px #ffc24a33}
.dk-top{display:flex;align-items:center;gap:8px;padding-right:44px}
.dk-ic{font-size:24px;width:36px;height:36px;flex:none;display:flex;align-items:center;justify-content:center;border-radius:10px;background:#0e1124}
.dk-nm{font-size:13.5px;font-weight:800}.dk-sub{font-size:10.5px;color:#8d96cf;margin-top:1px;line-height:1.35}
.dk-chips{display:flex;flex-wrap:wrap;gap:3px;margin:8px 0 7px}
.dk-chip{font-size:10.5px;padding:2px 6px;border-radius:6px;background:#0e1124;border:1px solid #262c55}
.dk-chip.w{border-color:#6a2a3a;color:#ff9aa8}.dk-chip.t{border-color:#6a5a2a;color:#ffd27a}
.dk-foot{display:flex;flex-wrap:wrap;gap:4px 10px;font-size:10.5px;color:#8d96cf;align-items:center}
.dk-foot i{font-style:normal;color:#ffcf5a}.dk-off{color:#3a4070}
.dk-del{margin-left:auto;font-size:10.5px;padding:2px 8px;border-radius:6px;background:#2a1420;border:1px solid #5a2433;color:#ff9aa8;cursor:pointer}
.dk-tag{position:absolute;top:9px;right:9px;font-size:9.5px;font-weight:800;padding:2px 7px;border-radius:99px}
.dk-tag.rec{background:#2f8f4e;color:#eaffef}.dk-tag.chaos{background:#7a2a8a;color:#ffe0ff}
.dk-lock{position:absolute;inset:0;border-radius:11px;background:#0b0d16cc;display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:12px;color:#c4c9ee;gap:2px;text-align:center}
.dk-lock b{font-size:22px}.dk-lock small{font-size:10px;color:#8d96cf}
.dk-add{border-style:dashed;display:flex;align-items:center;justify-content:center;flex-direction:column;color:#8d96cf;font-size:12px;gap:4px;min-height:120px;text-align:center}
.dk-add div{font-size:24px}
@media (max-width:520px){.dk-grid{grid-template-columns:1fr}}`;
    document.head.appendChild(st);
  }

  window.Decks = Decks;
})();
