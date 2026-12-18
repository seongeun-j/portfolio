// ========================================
// 1. 물고기 데이터
// ========================================

// rate와 cost는 현재 물고기에서 다음 단계로 도전할 때의 값
const fishList = [
  {
    name: "멸치",
    image: "🐟",
    description: "작지만 소중한 첫 번째 물고기",
    rate: 95,
    cost: 5,
    price: 0
  },
  {
    name: "흰동가리",
    image: "🐠",
    description: "알록달록한 바다의 인기쟁이",
    rate: 80,
    cost: 15,
    price: 10
  },
  {
    name: "복어",
    image: "🐡",
    description: "건드리면 잔뜩 부풀어 오릅니다",
    rate: 60,
    cost: 35,
    price: 40
  },
    {
    name: "상어",
    image: "🦈",
    description: "초보자의 낚시터에서 만난 강력한 포식자!",
    rate: 45,
    cost: 50,
    price: 120
  },
    {
    name: "대왕문어",
    image: "🐙",
    description: "신비의 낚시터에서 거대한 녀석이 나타났습니다!",
    rate: 35,
    cost: 80,
    price: 300
  },
  {
    name: "황새치",
    image: "🐟",
    description: "날카로운 부리로 바다를 가르는 사냥꾼",
    rate: 25,
    cost: 120,
    price: 700
  },
  {
    name: "귀상어",
    image: "🦈",
    description: "망치 모양의 머리를 가진 전설의 낚시터 포식자",
    rate: 15,
    cost: 180,
    price: 1600
  },
  {
    name: "황금 아로와나",
    image: "🐉",
    description: "전설 속 황금빛 물고기를 낚았습니다!",
    rate: null,
    cost: null,
    price: 5000
  }
];

    // 스페셜 물고기 4종
    const collectionFish = [
      {
        id: "mackerel",
        name: "고등어",
        image: "🐟",
        description: "은빛 비늘을 반짝이며 무리 지어 헤엄칩니다.",
        area: "신비의 낚시터",
        price: 10
      },
      {
        id: "squid",
        name: "오징어",
        image: "🦑",
        description: "먹물을 뿜으며 재빠르게 도망가는 녀석입니다.",
        area: "신비의 낚시터",
        price: 20
      },
      {
        id: "jellyfish",
        name: "해파리",
        image: "🪼",
        description: "신비의 낚시터를 유유히 떠다니는 투명한 생명체입니다.",
        area: "신비의 낚시터",
        price: 50
      },
      {
        id: "anglerfish",
        name: "아귀",
        image: "🐡",
        description: "전설의 낚시터에서 조용히 먹이를 기다립니다.",
        area: "전설의 낚시터",
        price: 120
      }
    ];

// ========================================
// 2. 게임 상태
// ========================================

const START_GOLD = 100;
const MAX_LEVEL = fishList.length - 1;
const STEEL_ROD_PRICE = 150;
const GOLD_ROD_PRICE = 300;


let gold = START_GOLD;
let level = 0;
let hasSteelRod = false;
let hasGoldRod = false;

const PROTECT_PRICE = 30;

let protectCount = 0;

// 스페셜 물고기 어망: 물고기별 보유 수량
let specialNet = {
  mackerel: 0,
  squid: 0,
  jellyfish: 0,
  anglerfish: 0
};

let failurePending = false;
let isPaused = false;

// ========================================
// 3. HTML 요소 연결
// ========================================

const goldText = document.getElementById("gold");
const fishImage = document.getElementById("fishImage");
const fishName = document.getElementById("fishName");
const fishDescription = document.getElementById("fishDescription");

const successRate = document.getElementById("successRate");
const challengeCost = document.getElementById("challengeCost");
const sellPrice = document.getElementById("sellPrice");

const challengeBtn = document.getElementById("challengeBtn");
const sellBtn = document.getElementById("sellBtn");
const message = document.getElementById("message");


// ========================================
// 4. 화면 업데이트
// ========================================

function updateScreen() {

  const seaArea = document.getElementById("seaArea");

  if (hasGoldRod) {
    seaArea.textContent = "📍 전설의 낚시터";
  } else if (hasSteelRod) {
    seaArea.textContent = "📍 신비의 낚시터";
  } else {
    seaArea.textContent = "📍 초보자의 낚시터";
  }

  const fish = fishList[level];
  

  goldText.textContent = `💰 ${gold} G`;

  fishImage.textContent = fish.image;
  fishName.textContent = `+${level} ${fish.name}`;
  fishDescription.textContent = fish.description;

  sellPrice.textContent = `${fish.price} G`;

    // +7: 게임의 최고 단계
  if (level === MAX_LEVEL) {
  successRate.textContent = "MAX";
  challengeCost.textContent = "-";

  challengeBtn.textContent = "🏆 다시 시작";
  challengeBtn.disabled = false;
  }

  // +3: 강철 낚싯대가 없으면 잠금
  else if (level === 3 && !hasSteelRod) {
    successRate.textContent = "-";
    challengeCost.textContent = "-";

    challengeBtn.textContent = "🔒 강철 낚싯대 필요";
    challengeBtn.disabled = true;
  }
    // +5: 황금 낚싯대가 없으면 잠금
  else if (level === 5 && !hasGoldRod) {
    successRate.textContent = "-";
    challengeCost.textContent = "-";

    challengeBtn.textContent = "🔒 황금 낚싯대 필요";
    challengeBtn.disabled = true;
  }

  // 도전 가능한 단계
  else {
    successRate.textContent = `${fish.rate}%`;
    challengeCost.textContent = `${fish.cost} G`;

    challengeBtn.textContent =
      gold < fish.cost ? "골드 부족" : "도전하기";

    challengeBtn.disabled = gold < fish.cost;
  }

  // +0 멸치는 판매할 수 없음
  sellBtn.disabled = level === 0;
}


// ========================================
// 5. 도전하기
// ========================================

function challenge() {
  if (isPaused) return;
  if (failurePending) return;
  if (level >= MAX_LEVEL) return;
  if (level === 3 && !hasSteelRod) return;
  if (level === 5 && !hasGoldRod) return;

  const fish = fishList[level];

  // 골드 부족 확인
  if (gold < fish.cost) return;

  // 도전 비용 차감
  gold -= fish.cost;

  // 0 이상 100 미만의 무작위 숫자 생성
  const random = Math.random() * 100;

  // 성공
  if (random < fish.rate) {
    level++;

    playSuccessSound();

    const nextFish = fishList[level];

    discoverFish(nextFish.name);

    recordBestLevel(level);

    message.textContent =
      `🎉 성공! ${nextFish.name}를 낚았습니다!`;

    // 스페셜 물고기도 잡혔는지 확인
    const specialFish = catchSpecialFish();

    if (specialFish) {
      message.textContent +=
        ` 🐟 스페셜 포획! ${specialFish.image} ${specialFish.name} ` +
        `(어망 ${specialNet[specialFish.id]}마리)`;

        showSpecialCard(specialFish);
    }

    if (level === 3 && !hasSteelRod) {
    message.textContent +=
        " 다음 단계에는 강철 낚싯대가 필요합니다.";
    }

    if (level === MAX_LEVEL) {
      message.textContent +=
        " 🏆 황금 아로와나 포획! 한 판 성공입니다! 다시 시작할 수 있습니다.";
    }
  }

// 낚시 실패
else {
  if (level > 0 && protectCount > 0) {
    failurePending = true;

    failText.textContent =
      `+${level} ${fish.name} → +${level + 1} ${fishList[level + 1].name} 도전 실패! ` +
      `방지권 1장을 사용하면 +${level} ${fish.name}를 지킵니다. ` +
      `(보유 ${protectCount}장)`;

    failDialog.showModal(); // 방지권 사용 여부 선택창 표시
  } else {
    loseFish();
    return;
  }
}
  updateScreen();
  checkGameOver();
} // challenge() 함수 끝

// ========================================
// 6. 판매하기
// ========================================

function sellFish() {
  if (isPaused) return;
  if (level === 0) return;

  const fish = fishList[level];

  gold += fish.price;
  level = 0;

  message.textContent =
    `💰 ${fish.name} 판매 완료! ${fish.price} G를 얻었습니다.`;

  updateScreen();
  checkGameOver();
}


// ========================================
// 7. 게임 종료 확인
// ========================================

// 어망에 판매할 물고기가 있는지 확인
function hasSellableSpecialFish() {
  return collectionFish.some(
    fish => specialNet[fish.id] > 0 && fish.price > 0
  );
}

// 현재 판이 정말 종료됐는지 확인
function isGameOver() {
  return (
    level === 0 &&
    gold < fishList[0].cost &&
    !hasSellableSpecialFish()
  );
}

function checkGameOver() {
  if (level !== 0 || gold >= fishList[0].cost) return;

  if (hasSellableSpecialFish()) {
    message.textContent =
      "💰 골드가 부족합니다. 어망의 물고기를 판매해 보세요!";

    challengeBtn.textContent = "골드 부족";
    challengeBtn.disabled = true;
  } else {
    message.textContent =
      "낚시할 골드가 부족하고 어망도 비었습니다. 게임오버!";

    challengeBtn.textContent = "다시 시작";
    challengeBtn.disabled = false;
  }
}


// ========================================
// 8. 버튼 연결
// ========================================

function startNewGame() {
  gold = START_GOLD;
  level = 0;
  hasSteelRod = false;
  hasGoldRod = false;
  protectCount = 0;
  failurePending = false;

  Object.keys(specialNet).forEach(id => {
    specialNet[id] = 0;
  });

  message.textContent = "새로운 낚시를 시작합니다!";

  updateScreen();
  updateProtectUI();
  updateNetUI();
  updateBestLevelUI();
}

challengeBtn.addEventListener("click", function () {
  if (level === MAX_LEVEL || isGameOver()) {
    startNewGame();
    return;
  }

  challenge();
});

sellBtn.addEventListener("click", sellFish);


// ========================================
// 9. 게임 시작
// ========================================

updateScreen();

// 상점 HTML 요소 연결
const shopBtn = document.getElementById("shopBtn");
const shopDialog = document.getElementById("shopDialog");
const closeShopBtn = document.getElementById("closeShopBtn");

// 상점 열기
shopBtn.addEventListener("click", () => {
  shopDialog.showModal();
});

// 상점 닫기
closeShopBtn.addEventListener("click", () => {
  shopDialog.close();
});

// ========================================
// 놓침 방지권
// ========================================

const protectStatus = document.getElementById("protectStatus");
const shopGold = document.getElementById("shopGold");
const protectPrice = document.getElementById("protectPrice");
const protectCountText = document.getElementById("protectCount");
const buyProtectBtn = document.getElementById("buyProtectBtn");

const failDialog = document.getElementById("failDialog");
const failText = document.getElementById("failText");
const useProtectBtn = document.getElementById("useProtectBtn");
const giveUpBtn = document.getElementById("giveUpBtn");


// 메인 화면과 상점의 방지권 정보 갱신
function updateProtectUI() {
  protectStatus.textContent =
    `🧵 놓침 방지권: ${protectCount}장`;

  shopGold.textContent = `보유 골드: ${gold} G`;
  protectPrice.textContent = `${PROTECT_PRICE} G`;
  protectCountText.textContent = `보유: ${protectCount}장`;

  buyProtectBtn.disabled = gold < PROTECT_PRICE + 5;
  buyProtectBtn.textContent =
    gold < PROTECT_PRICE + 5 ? "골드 부족" : "구매하기";
updateRodUI();
}


// 방지권 구매
buyProtectBtn.addEventListener("click", () => {
  if (gold < PROTECT_PRICE + 5) return;

  gold -= PROTECT_PRICE;
  protectCount++;

  updateScreen();
  updateProtectUI();

  message.textContent = "🧵 놓침 방지권을 구매했습니다!";
});


// 방지권을 사용하지 않고 물고기를 놓침
function loseFish() {
  level = 0;
  failurePending = false;

  message.textContent =
    "💦 물고기를 놓쳤습니다! 멸치부터 다시 시작합니다.";

  updateScreen();
  checkGameOver();
  updateProtectUI();
}


// 방지권 사용
useProtectBtn.addEventListener("click", () => {
  if (!failurePending || protectCount <= 0) return;

  protectCount--;          // 방지권 1장 사용
  failurePending = false;  // 다시 도전할 수 있도록 잠금 해제

  failDialog.close();

  // level은 변경하지 않음!
  updateScreen();
  updateProtectUI();

  message.textContent =
  `🧵 방지권 사용! +${level} ${fishList[level].name} 유지 ` +
  `(남은 방지권 ${protectCount}장). 도전하기를 눌러 다시 시도하세요.`;
});

// 포기하기
giveUpBtn.addEventListener("click", () => {
  if (!failurePending) return;

  failDialog.close();
  loseFish();
});


// ESC로 실패 선택을 건너뛰지 못하게 처리
failDialog.addEventListener("cancel", (event) => {
  event.preventDefault();
});


// 상점에 들어갈 때 최신 골드와 수량 표시
shopBtn.addEventListener("click", updateProtectUI);



// ========================================
// 강철 낚싯대 상점
// ========================================

const rodStatus = document.getElementById("rodStatus");
const rodPrice = document.getElementById("rodPrice");
const buyRodBtn = document.getElementById("buyRodBtn");
const goldRodPrice = document.getElementById("goldRodPrice");
const buyGoldRodBtn = document.getElementById("buyGoldRodBtn");
const shopNotice = document.getElementById("shopNotice");


// 낚싯대 정보 갱신
function updateRodUI() {
  rodPrice.textContent = `${STEEL_ROD_PRICE} G`;

  if (hasSteelRod) {
    rodStatus.textContent = "장착 중: 🎣 강철 낚싯대";

    buyRodBtn.textContent = "장착 완료";
    buyRodBtn.disabled = true;
  } else {
    rodStatus.textContent = "장착 중: 🎋 기본 낚싯대";

    buyRodBtn.textContent =
    gold < STEEL_ROD_PRICE + 5 ? "골드 부족" : "구매하기";

  buyRodBtn.disabled = gold < STEEL_ROD_PRICE + 5;
  }
    goldRodPrice.textContent = `${GOLD_ROD_PRICE} G`;

  if (hasGoldRod) {
    rodStatus.textContent = "장착 중: ✨ 황금 낚싯대";
    buyGoldRodBtn.textContent = "장착 완료";
    buyGoldRodBtn.disabled = true;
  } else {
    buyGoldRodBtn.textContent =
  !hasSteelRod ? "강철 낚싯대 필요" :
  gold < GOLD_ROD_PRICE + 5 ? "골드 부족" : "구매하기";

buyGoldRodBtn.disabled =
  !hasSteelRod || gold < GOLD_ROD_PRICE + 5;
  }

}


// 낚싯대 구매
buyRodBtn.addEventListener("click", () => {
  if (hasSteelRod || gold < STEEL_ROD_PRICE + 5) return;

  gold -= STEEL_ROD_PRICE;
  hasSteelRod = true;

  updateScreen();
  updateProtectUI();
  updateRodUI();

  shopNotice.textContent =
    "🎣 강철 낚싯대 구매 완료! 자동 장착되었습니다.";

  message.textContent =
    "🎣 강철 낚싯대를 장착했습니다. 이제 +4에 도전할 수 있습니다!";
});


// 상점을 열 때 최신 정보 표시
shopBtn.addEventListener("click", () => {
  shopNotice.textContent = "";
  updateRodUI();
});


// 최초 표시
updateRodUI();

// 황금 낚싯대 구매
buyGoldRodBtn.addEventListener("click", () => {
  if (!hasSteelRod || hasGoldRod || gold < GOLD_ROD_PRICE + 5) return;

  gold -= GOLD_ROD_PRICE;
  hasGoldRod = true;
  hasSteelRod = true;

  updateScreen();
  updateProtectUI();

  shopNotice.textContent =
    "✨ 황금 낚싯대 구매 완료! 자동 장착되었습니다.";

  message.textContent =
    "🎣 황금 낚싯대를 장착했습니다!";
});

// ========================================
// 물고기 도감
// ========================================

const collectionBtn = document.getElementById("collectionBtn");
const collectionDialog = document.getElementById("collectionDialog");
const closeCollectionBtn = document.getElementById("closeCollectionBtn");
const collectionGrid = document.getElementById("collectionGrid");
const collectionProgress = document.getElementById("collectionProgress");

// 기존 물고기 8종 + 도감 전용 4종
const allCollectionFish = [...fishList, ...collectionFish];

// 새 게임은 멸치만 발견한 상태로 시작
// 최고 기록과 도감 저장
const SAVE_KEY = "suspiciousFishingSave";


let bestLevel = 0;
const discoveredFish = new Set(["멸치"]);

function saveProgress() {
  const data = {
    bestLevel: bestLevel,
    discoveredFish: [...discoveredFish]
  };

  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch (error) {
    console.warn("기록을 저장하지 못했습니다.", error);
  }
}

function loadProgress() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);

    // 저장 기록이 없으면 기본값 사용
    if (!raw) return;

    const data = JSON.parse(raw);

    // 저장 구조가 잘못되면 기본값으로 복구
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      saveProgress();
      return;
    }

    // 최고 강화 단계 검사
    if (
      Number.isInteger(data.bestLevel) &&
      data.bestLevel >= 0 &&
      data.bestLevel <= MAX_LEVEL
    ) {
      bestLevel = data.bestLevel;
    }

    // 실제 게임에 존재하는 물고기만 도감에 복구
    const validNames = new Set(
      allCollectionFish.map(fish => fish.name)
    );

    if (Array.isArray(data.discoveredFish)) {
      data.discoveredFish.forEach(name => {
        if (validNames.has(name)) {
          discoveredFish.add(name);
        }
      });
    }

    // 잘못된 값이 섞여 있었다면 정리된 값으로 저장
    saveProgress();

  } catch (error) {
    // JSON 손상 또는 저장소 접근 오류
    bestLevel = 0;
    discoveredFish.clear();
    discoveredFish.add("멸치");
  

    console.warn("저장 기록을 불러오지 못해 기본값을 사용합니다.", error);
    saveProgress();
  }
}

function discoverFish(fishName) {
  discoveredFish.add(fishName);
  saveProgress();
}

function recordBestLevel(currentLevel) {
  if (
    Number.isInteger(currentLevel) &&
    currentLevel > bestLevel &&
    currentLevel <= MAX_LEVEL
  ) {
    bestLevel = currentLevel;
    saveProgress();
    updateBestLevelUI();
  }
}

    loadProgress();

    // 스페셜 물고기 추가 포획
  function catchSpecialFish() {
    // 기본 낚싯대에서는 스페셜이 나오지 않음
    if (!hasSteelRod && !hasGoldRod) return null;

    // 낚시 성공 시 10% 확률
    if (Math.random() >= 0.1) return null;

    // 낚싯대에 따라 출현 물고기 해금
    const candidates = collectionFish.filter(fish => {
      if (hasGoldRod) return true;
      return fish.id !== "anglerfish";
    });

    if (candidates.length === 0) return null;

    const index = Math.floor(Math.random() * candidates.length);
    const caughtFish = candidates[index];

    // 어망 보관 + 도감 등록
    specialNet[caughtFish.id]++;
    discoverFish(caughtFish.name);

    return caughtFish;
  }

// 도감 화면 만들기
function updateCollectionUI() {
  collectionGrid.innerHTML = "";

  let foundCount = 0;

  allCollectionFish.forEach((fish) => {
    const found = discoveredFish.has(fish.name);

    if (found) foundCount++;

    const card = document.createElement("div");
    card.className = found
      ? "collection-card"
      : "collection-card locked";

    const icon = document.createElement("div");
    icon.className = "collection-icon";
    icon.textContent = found ? fish.image : "❔";

    const name = document.createElement("p");
    name.className = "collection-name";
    name.textContent = found ? fish.name : "???";

    card.append(icon, name);
    collectionGrid.appendChild(card);
  });

  collectionProgress.textContent =
    `발견 ${foundCount} / ${allCollectionFish.length}`;
}

// 도감 열기
collectionBtn.addEventListener("click", () => {
  updateCollectionUI();
  collectionDialog.showModal();
});

// 도감 닫기
closeCollectionBtn.addEventListener("click", () => {
  collectionDialog.close();
});

// 스페셜 포획 카드
const specialDialog = document.getElementById("specialDialog");
const specialImage = document.getElementById("specialImage");
const specialTitle = document.getElementById("specialTitle");
const specialDescription = document.getElementById("specialDescription");
const specialPrice = document.getElementById("specialPrice");
const specialCount = document.getElementById("specialCount");
const closeSpecialBtn = document.getElementById("closeSpecialBtn");

function showSpecialCard(fish) {
  specialImage.textContent = fish.image;
  specialTitle.textContent = fish.name;
  specialDescription.textContent = fish.description;
  specialPrice.textContent = `${fish.price} G`;
  specialCount.textContent = `${specialNet[fish.id]}마리`;

  specialDialog.showModal();
}

closeSpecialBtn.addEventListener("click", () => {
  specialDialog.close();
});

// 스페셜 어망
const netDialog = document.getElementById("netDialog");
const netList = document.getElementById("netList");
const openNetBtn = document.getElementById("openNetBtn");
const closeNetBtn = document.getElementById("closeNetBtn");

function updateNetUI() {
  netList.replaceChildren();

  const ownedFish = collectionFish.filter(
    fish => specialNet[fish.id] > 0
  );

  if (ownedFish.length === 0) {
    const empty = document.createElement("p");
    empty.className = "net-empty";
    empty.textContent = "아직 어망에 물고기가 없습니다.";
    netList.append(empty);
    return;
  }

  ownedFish.forEach(fish => {
    const card = document.createElement("article");
    card.className = "net-card";

    card.innerHTML = `
      <div class="net-icon" aria-hidden="true">${fish.image}</div>
      <h3>${fish.name}</h3>
      <p>보유 수량 <strong>${specialNet[fish.id]}마리</strong></p>
      <p>마리당 판매가 <strong>${fish.price} G</strong></p>
      <button type="button">1마리 판매</button>
    `;

    card.querySelector("button").addEventListener("click", () => {
      sellSpecialFish(fish.id);
    });

    netList.append(card);
  });
}

    function sellSpecialFish(fishId) {
    if (isPaused) return;
    const fish = collectionFish.find(fish => fish.id === fishId);

    if (!fish || !(specialNet[fishId] > 0)) return;

    specialNet[fishId]--;
    gold += fish.price;

    message.textContent =
      `💰 ${fish.name} 1마리를 ${fish.price}G에 판매했습니다!`;

    updateScreen();
    updateProtectUI();
    updateNetUI();
    checkGameOver();
  }

openNetBtn.addEventListener("click", () => {
  updateNetUI();
  netDialog.showModal();
});

closeNetBtn.addEventListener("click", () => {
  netDialog.close();
});

function updateBestLevelUI() {
  const bestLevelText = document.getElementById("bestLevelText");

  if (bestLevelText) {
    bestLevelText.textContent = `+${bestLevel}`;
  }
}

// 효과 줄이기 설정
const reduceEffects = document.getElementById("reduceEffects");
const EFFECT_KEY = "suspiciousFishingReduceEffects";

function applyEffectSetting() {
  document.documentElement.classList.toggle(
    "reduce-effects",
    reduceEffects.checked
  );
}

if (reduceEffects) {
  try {
    const saved = localStorage.getItem(EFFECT_KEY);

    reduceEffects.checked =
      saved === null
        ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
        : saved === "true";
  } catch {
    reduceEffects.checked = true;
  }

  applyEffectSetting();

  reduceEffects.addEventListener("change", () => {
    applyEffectSetting();

    try {
      localStorage.setItem(EFFECT_KEY, String(reduceEffects.checked));
    } catch {
      // 저장할 수 없어도 현재 화면에는 설정 적용
    }
  });
}

// 설정 창
const settingsBtn = document.getElementById("settingsBtn");
const settingsDialog = document.getElementById("settingsDialog");
const closeSettingsBtn = document.getElementById("closeSettingsBtn");
const newGameBtn = document.getElementById("newGameBtn");

settingsBtn.addEventListener("click", () => {
  settingsDialog.showModal();
});

closeSettingsBtn.addEventListener("click", () => {
  settingsDialog.close();
});

// 게임 내 공통 확인창
const confirmDialog = document.getElementById("confirmDialog");
const confirmTitle = document.getElementById("confirmTitle");
const confirmDescription = document.getElementById("confirmDescription");
const confirmCancelBtn = document.getElementById("confirmCancelBtn");
const confirmOkBtn = document.getElementById("confirmOkBtn");

let confirmAction = null;

function openGameConfirm(title, description, action, danger = false) {
  confirmTitle.textContent = title;
  confirmDescription.textContent = description;
  confirmOkBtn.classList.toggle("is-danger", danger);
  confirmAction = action;

  confirmDialog.showModal();
}

confirmCancelBtn.addEventListener("click", () => {
  confirmDialog.close();
});

confirmOkBtn.addEventListener("click", () => {
  const action = confirmAction;
  confirmAction = null;
  confirmDialog.close();

  if (action) action();
});

confirmDialog.addEventListener("close", () => {
  confirmAction = null;
});

// 새 판 시작
newGameBtn.addEventListener("click", () => {
  openGameConfirm(
    "🎣 새 판 시작",
    "현재 판을 끝내고 새로 시작할까요?\n" +
    "골드, 낚싯대, 방지권, 어망은 초기화됩니다.\n" +
    "최고 기록과 도감은 유지됩니다.",
    () => {
      startNewGame();
      settingsDialog.close();
    }
  );
});

// 전체 기록 초기화
resetAllBtn.addEventListener("click", () => {
  openGameConfirm(
    "⚠️ 전체 기록 초기화",
    "현재 판과 도감, 최고 기록을 모두 초기화할까요?\n" +
    "삭제한 기록은 복구할 수 없습니다.",
    () => {
      bestLevel = 0;
      discoveredFish.clear();
      discoveredFish.add("멸치");

      saveProgress();
      startNewGame();
      updateCollectionUI();

      message.textContent = "모든 게임 기록을 초기화했습니다.";
      settingsDialog.close();
    },
    true
  );
});

// ========================================
// 10. 배경음악 및 효과음
// ========================================

const bgmEnabled = document.getElementById("bgmEnabled");
const soundEnabled = document.getElementById("soundEnabled");

const BGM_KEY = "suspiciousFishingBGM";
const SOUND_KEY = "suspiciousFishingSound";

let audioContext = null;
let bgmGain = null;
let soundGain = null;
let bgmTimer = null;
let melodyIndex = 0;

// 음악 설정 불러오기
try {
  bgmEnabled.checked =
    localStorage.getItem(BGM_KEY) !== "false";

  soundEnabled.checked =
    localStorage.getItem(SOUND_KEY) !== "false";
} catch {
  // 저장소 접근이 불가능해도 게임은 실행
}

// 오디오 초기화
function initAudio() {
  const AudioClass =
    window.AudioContext || window.webkitAudioContext;

  if (!AudioClass) return false;

  if (!audioContext) {
    audioContext = new AudioClass();

    bgmGain = audioContext.createGain();
    soundGain = audioContext.createGain();

    bgmGain.gain.value = bgmEnabled.checked ? 1 : 0;
    soundGain.gain.value = soundEnabled.checked ? 1 : 0;

    bgmGain.connect(audioContext.destination);
    soundGain.connect(audioContext.destination);
  }

  return true;
}

// 음표 재생
function playNote(
  frequency,
  duration,
  volume,
  output,
  type = "sine",
  delay = 0
) {
  if (!audioContext || !output) return;

  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();

  const start = audioContext.currentTime + delay;

  oscillator.type = type;
  oscillator.frequency.value = frequency;

  gain.gain.setValueAtTime(0.0001, start);

  gain.gain.exponentialRampToValueAtTime(
    volume,
    start + 0.02
  );

  gain.gain.exponentialRampToValueAtTime(
    0.0001,
    start + duration
  );

  oscillator.connect(gain);
  gain.connect(output);

  oscillator.start(start);
  oscillator.stop(start + duration + 0.01);

  oscillator.onended = () => {
    oscillator.disconnect();
    gain.disconnect();
  };
}

// 몽환적인 낚시터 멜로디
const fishingMelody = [
  261.63, 329.63, 392.00, 523.25,
  440.00, 392.00, 329.63, 0,

  220.00, 261.63, 329.63, 440.00,
  392.00, 329.63, 261.63, 0,

  174.61, 261.63, 349.23, 440.00,
  523.25, 440.00, 349.23, 0,

  196.00, 293.66, 392.00, 493.88,
  440.00, 392.00, 293.66, 0
];

// 배경음악 한 음 재생
function playBgmStep() {
  if (!bgmEnabled.checked) return;
  if (document.hidden) return;
  if (audioContext.state !== "running") return;

  const note = fishingMelody[melodyIndex];

  if (note > 0) {
    playNote(note, 0.55, 0.035, bgmGain, "triangle");
    playNote(note / 2, 0.65, 0.015, bgmGain, "sine");
  }

  melodyIndex =
    (melodyIndex + 1) % fishingMelody.length;
}

// 배경음악 시작
function startBgm() {
  if (isPaused) return;
  if (!bgmEnabled.checked) return;
  if (!audioContext) return;
  if (bgmTimer !== null) return;
  if (document.hidden) return;

  bgmGain.gain.value = 1;

  playBgmStep();

  bgmTimer = setInterval(playBgmStep, 480);
}

// 배경음악 정지
function stopBgm() {
  if (bgmTimer !== null) {
    clearInterval(bgmTimer);
    bgmTimer = null;
  }

  if (bgmGain) {
    bgmGain.gain.value = 0;
  }
}

// 사용자 조작 이후 오디오 활성화
async function activateAudio() {
  if (!bgmEnabled.checked && !soundEnabled.checked) return;

  try {
    if (!initAudio()) return;

    if (audioContext.state !== "running") {
      await audioContext.resume();
    }

    startBgm();
  } catch {
    // 음악 재생이 불가능해도 게임은 계속 진행
  }
}

document.addEventListener("click", activateAudio, true);
document.addEventListener("keydown", activateAudio, true);

// 낚시 성공 효과음
async function playSuccessSound() {
  if (!soundEnabled.checked) return;

  try {
    if (!initAudio()) return;

    if (audioContext.state !== "running") {
      await audioContext.resume();
    }

    if (!soundEnabled.checked) return;

    playNote(523.25, 0.16, 0.08, soundGain, "triangle");
    playNote(659.25, 0.16, 0.08, soundGain, "triangle", 0.10);
    playNote(783.99, 0.25, 0.08, soundGain, "triangle", 0.20);
    playNote(1046.50, 0.35, 0.06, soundGain, "triangle", 0.30);

  } catch {
    // 효과음 오류가 게임 진행에 영향을 주지 않도록 처리
  }
}

// 배경음악 설정 변경
bgmEnabled.addEventListener("change", () => {
  try {
    localStorage.setItem(
      BGM_KEY,
      String(bgmEnabled.checked)
    );
  } catch {}

  if (bgmEnabled.checked) {
    activateAudio();
  } else {
    stopBgm();
  }
});

// 효과음 설정 변경
soundEnabled.addEventListener("change", () => {
  try {
    localStorage.setItem(
      SOUND_KEY,
      String(soundEnabled.checked)
    );
  } catch {}

  if (soundGain) {
    soundGain.gain.value =
      soundEnabled.checked ? 1 : 0;
  }
});

// 다른 탭으로 이동하면 배경음악 정지
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    stopBgm();
  } else if (audioContext?.state === "running") {
    startBgm();
  }
});

// ========================================
// 게임 방법 팝업
// ========================================

const helpBtn = document.getElementById("helpBtn");
const helpDialog = document.getElementById("helpDialog");
const closeHelpBtn = document.getElementById("closeHelpBtn");
const helpDoneBtn = document.getElementById("helpDoneBtn");

// 게임 방법 열기
helpBtn.addEventListener("click", () => {
  helpDialog.showModal();
});

// X 버튼으로 닫기
closeHelpBtn.addEventListener("click", () => {
  helpDialog.close();
});

// 확인 버튼으로 닫기
helpDoneBtn.addEventListener("click", () => {
  helpDialog.close();
});

// ========================================
// 게임 일시정지 및 재개
// ========================================

const pauseBtn = document.getElementById("pauseBtn");

let previousMessage = "";

function applyPauseState() {

  pauseBtn.textContent = isPaused
    ? "▶ 게임 재개"
    : "⏸ 게임 일시정지";

  pauseBtn.classList.toggle("is-paused", isPaused);

  shopBtn.disabled = isPaused;
  openNetBtn.disabled = isPaused;
  newGameBtn.disabled = isPaused;

  document.getElementById("resetAllBtn").disabled = isPaused;

  if (isPaused) {

    challengeBtn.disabled = true;
    sellBtn.disabled = true;

    message.textContent =
      "⏸ 게임이 일시정지되었습니다.";

    stopBgm();

  } else {

    updateScreen();
    updateProtectUI();
    checkGameOver();

    message.textContent = previousMessage;

    if (bgmEnabled.checked) {
      activateAudio();
    }
  }
}

pauseBtn.addEventListener("click", () => {

  if (!isPaused) {
    previousMessage = message.textContent;
  }

  isPaused = !isPaused;

  applyPauseState();

  settingsDialog.close();
});

updateBestLevelUI();