/* 20役職の定義 */
module.exports = [
  /* ===== 村人陣営 ===== */
  {
    id:"villager", name:"村人",    team:"village", icon:"🏘️", color:"#4a8a6a",
    desc:"特殊能力はない普通の村人。昼の議論で人狼を見つけ出そう。",
    nightAction:null
  },
  {
    id:"seer",     name:"占い師",  team:"village", icon:"🔮", color:"#8855cc",
    desc:"毎夜1人を占い、人狼かどうかだけを知ることができる（大狼・狂人・狂信者・妖狐は「人狼ではない」と表示される）。妖狐を占うと、その妖狐は死亡する。",
    nightAction:"divine"
  },
  {
    id:"medium",   name:"霊媒師",  team:"village", icon:"👁️", color:"#5588cc",
    desc:"処刑されたプレイヤーが人狼だったかどうかを自動的に知ることができる。夜明けに結果が届く。",
    nightAction:null
  },
  {
    id:"guard",    name:"狩人",    team:"village", icon:"🛡️", color:"#44aa66",
    desc:"毎夜1人を選び、その夜の人狼の襲撃から守ることができる。",
    nightAction:"protect"
  },
  {
    id:"knight",   name:"騎士",    team:"village", icon:"⚔️", color:"#886644",
    desc:"昼に1度だけ「断罪」できる。対象が人狼なら人狼が死亡。人狼でなければ自分が死亡。",
    nightAction:null, dayAction:"accuse"
  },
  {
    id:"cat",      name:"猫又",    team:"village", icon:"🐱", color:"#cc6688",
    desc:"投票で処刑されると、自分に投票したプレイヤーの中からランダムに1人を道連れにする。",
    nightAction:null
  },
  {
    id:"shared",   name:"共有者",  team:"village", icon:"🤝", color:"#6688aa",
    desc:"ゲーム開始時にほかの共有者が誰かを知ることができ、夜は共有者だけで話せる。2人以上選択すること。",
    nightAction:null
  },
  {
    id:"cursed",   name:"呪い師",  team:"village", icon:"🧿", color:"#aa4466",
    desc:"人狼に噛まれると死亡せず人狼に変身する。人狼は噛んだ相手が呪い師かどうかわからない。",
    nightAction:null
  },
  {
    id:"apothecary", name:"薬師", team:"village", icon:"🧪", color:"#2ecc71",
    desc:"薬の知識で村を救う。ゲーム中に1回だけ、夜明け前に人狼に襲われた人がわかったとき、薬で助けられる（自分には使えない）。",
    nightAction:null, unlock:20
  },
  {
    id:"mayor", name:"村長", team:"village", icon:"🏛️", color:"#c8a040",
    desc:"村をまとめる長。昼の投票で、あなたの1票は2票分として数えられる。誰が村長かは秘密。",
    nightAction:null, unlock:40
  },
  /* ===== 人狼陣営 ===== */
  {
    id:"wolf",     name:"人狼",    team:"wolf",    icon:"🐺", color:"#cc3333",
    desc:"毎夜1人を選んで襲撃する。人狼同士はお互いを知っている。",
    nightAction:"attack"
  },
  {
    id:"madman",   name:"狂人",    team:"wolf",    icon:"🤪", color:"#cc6633",
    desc:"人狼陣営だが仲間の人狼が誰かは知らない。占い師の結果では「人狼ではない」と表示される。人狼陣営が勝てば勝利。",
    nightAction:null
  },
  {
    id:"fanatic",  name:"狂信者",  team:"wolf",    icon:"😤", color:"#bb5522",
    desc:"人狼が誰かを知っている。占い師の結果では「人狼ではない」と表示される。夜の行動はできないが情報収集に長ける。",
    nightAction:null
  },
  {
    id:"alpha",    name:"大狼",    team:"wolf",    icon:"🦁", color:"#dd4444",
    desc:"占い師の結果では「人狼ではない」と表示される強力な人狼。人狼と同様に毎夜誰かを襲撃できる。",
    nightAction:"attack"
  },
  {
    id:"pup",      name:"子狼",    team:"wolf",    icon:"🐶", color:"#ee6655",
    desc:"普通の人狼として動く。子狼が死亡した翌夜は、追加で1人が自動的に襲われる（相手はランダム）。",
    nightAction:"attack"
  },
  {
    id:"tatari", name:"祟り狼", team:"wolf", icon:"☠️", color:"#7a2a8a",
    desc:"人狼の1人。毎夜、仲間と1人を襲撃する。占い師に占われると、その占い師は祟りによって命を落とす（占い結果は「人狼」と出る）。",
    nightAction:"attack", unlock:60
  },
  /* ===== 妖狐陣営 ===== */
  {
    id:"fox",      name:"妖狐",    team:"fox",     icon:"🦊", color:"#dd9933",
    desc:"人狼の襲撃を無効化する（不死）。占い師の結果には「人狼ではない」と表示されるが、占われると死亡する。村人陣営か人狼陣営が勝った時に生き残っていれば、代わりに妖狐陣営の勝利になる。",
    nightAction:null
  },
  {
    id:"heretic",  name:"背徳者",  team:"fox",     icon:"🎭", color:"#cc8822",
    desc:"妖狐を守る協力者。妖狐が誰かを知っているが、妖狐からは自分が背徳者だとわからない（別の背徳者もわからない）。占い師を名乗ったり、身代わりになったりして妖狐を守ろう。妖狐陣営が勝てば、自分が死亡していても勝利。妖狐が全員死亡すると、後を追って死亡する。妖狐がいる時だけ選べる。",
    nightAction:null
  },
  /* ===== 第三陣営 ===== */
  {
    id:"joker",    name:"ジョーカー", team:"other", icon:"🃏", color:"#6644cc",
    desc:"人狼に殺されると単独勝利。投票で処刑されると負け。独自の勝利を目指せ。",
    nightAction:null
  },
  {
    id:"angel",    name:"てるてる坊主", team:"other", icon:"⛩️", color:"#cc44aa",
    desc:"最初の昼の投票で処刑されると単独勝利。それ以外の死に方では負け。1日目に処刑を狙え。",
    nightAction:null
  },
  {
    id:"lover",    name:"恋人",    team:"lover", icon:"💕", color:"#cc4477",
    desc:"ゲーム開始時にもう1人の恋人を知り、夜は2人だけで話せる。一方が死ぬと他方も道連れになる。2人以上選択すること。ゲーム終了時に恋人ペアの2人がそろって生存していれば、他のどの陣営の勝利条件が満たされていても恋人陣営の勝利となる（複数ペアいる場合は最後まで生き残ったペアが勝利）。",
    nightAction:null
  },
  {
    id:"avenger",  name:"復讐者",  team:"village", icon:"💀", color:"#886600",
    desc:"投票で処刑されると、他のプレイヤーの中からランダムに1人を道連れにする。",
    nightAction:null
  },
  {
    id:"saint",    name:"聖女",    team:"village", icon:"👸", color:"#aaaa44",
    desc:"投票で処刑されると人狼陣営が即座に勝利する。村人は絶対に処刑してはいけない要注意人物。",
    nightAction:null
  },
  /* ===== 吸血鬼陣営（第三陣営） ===== */
  {
    id:"vampire", name:"吸血鬼", team:"vampire", icon:"🦇", color:"#b0203a",
    desc:"夜の闇にひそむ吸血鬼。2夜に1回、1人を噛んで眷属（仲間）にできる（狩人に守られている人・人狼・妖狐は噛めない）。生き残った全員が吸血鬼陣営（吸血鬼と眷属）になったら、吸血鬼陣営の勝利。占いでは「人狼ではない」と出る。",
    nightAction:"bite", unlock:80
  },
  {
    id:"thrall", name:"眷属", team:"vampire", icon:"🩸", color:"#8a2030", hidden:true,
    desc:"吸血鬼に噛まれ、吸血鬼の仲間になった。元の役職の力は失われた。生き残った全員が吸血鬼陣営（吸血鬼と眷属）になれば、吸血鬼と一緒に勝利。人狼が全滅した時点でほかの人が残っていると村人陣営の勝ちになるので、人狼を残しつつ、最後に吸血鬼陣営だけが残るように立ち回ろう。夜は吸血鬼陣営チャットで仲間と相談できる。",
    nightAction:null
  }
];
