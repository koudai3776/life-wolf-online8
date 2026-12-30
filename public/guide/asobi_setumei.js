//タブ切り替えのコード
document.querySelectorAll(".tab").forEach(tab => {
tab.addEventListener("click", () => {

    // タブの見た目切り替え
    document.querySelectorAll(".tab").forEach(t => t.classList.remove("active"));
    tab.classList.add("active");

    // コンテンツ切り替え
    const target = tab.dataset.target;
    document.querySelectorAll(".tab-content").forEach(c => c.classList.remove("active"));
    document.getElementById(target).classList.add("active");
});
});

//サイコロをクリックして回転させる
document.querySelectorAll(".dice").forEach(dice => {
dice.addEventListener("click", () => {
    dice.classList.remove("roll");
    void dice.offsetWidth;
    dice.classList.add("roll");
});
});

//Life♥Wolfのモード選択（脱落あり／なし）
function updateModeDescription(mode){

    const life = document.getElementById("life");
    life.dataset.death = mode;

    const area = document.getElementById("modeDescription");

    if(mode==="on"){
        area.innerHTML=`
        <h3>🔴 脱落あり</h3>
        <p>
        処刑と、人狼陣営の襲撃で、プレイヤーが脱落していきます。<br>
        人数で決着がつくまで続く、緊張感のあるルールです。
        </p>
        `;
    }else{
        area.innerHTML=`
        <h3>🟡 脱落なし</h3>
        <p>
        投票で選ばれても罰則を受けるだけで、全員が最後まで参加できます。<br>
        規定ラウンドの終了時に、陣営の平均資産で勝敗が決まります。
        </p>
        `;
    }

}

document.querySelectorAll(".mode-btn").forEach(btn=>{

    btn.addEventListener("click",()=>{

        document.querySelectorAll(".mode-btn").forEach(b=>b.classList.remove("active"));
        btn.classList.add("active");

        updateModeDescription(btn.dataset.value);

    });

});

updateModeDescription("on");

//閉じるボタン
function closeGuide(){

    // ポップアップで開かれている場合は閉じる
    if(window.opener){
        window.close();
    }else{
        // 通常のページとして開いた場合は戻る
        history.back();
    }

}



// 人狼 ONLINE の画像カルーセル
const carouselImages = [
    {
        src: "image/online1.png",
        caption: "1.遊びたいゲームを選択"
    },
    {
        src: "image/online2.png",
        caption: "2.名前を入力＆3.ルームID入力"
    },
    {
        src: "image/online3.png",
        caption: "5.デッキか役職を選んで、6.ゲーム開始"
    }
];

let currentImage = 0;

function changeImage(direction) {
    currentImage =
        (currentImage + direction + carouselImages.length)
        % carouselImages.length;

    const imageElement = document.getElementById("carouselImage");
    const counterElement = document.getElementById("carouselCounter");
    const captionElement = document.getElementById("carouselCaption");

    imageElement.src = carouselImages[currentImage].src;
    captionElement.textContent = carouselImages[currentImage].caption;
    counterElement.textContent =
        `${currentImage + 1} / ${carouselImages.length}`;
}
