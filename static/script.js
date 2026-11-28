// ========================================
// 01. 경험 데이터
// ========================================

const experiences = {

    education: {
        number: "01",
        title: "대학교 졸업과제",
        description: "유아교육과 졸업 과제에서 조장을 맡았습니다. 팀원들과 의견을 나누고 어려운 부분은 서로 도우며 기획서와 작품을 함께 만들어 갔습니다.",
        learning: "팀원의 의견을 듣고 함께 과제를 진행하는 협업의 중요성",
        connection: "앞으로 IT 프로젝트에서도 진행 상황을 공유하고, 팀원들과 문제를 함께 해결하는 태도로 이어가고 싶습니다."
},

    cafe: {
        number: "02",
        title: "카페 근무",
        description: "약 4년 10개월 동안 카페에서 근무하며 매장 운영, 재고 관리, 발주, 직원 교육 등 다양한 업무를 경험했습니다.",
        learning: "책임감, 시간 관리, 협업, 문제 대응",
        connection: "안정적인 서비스 운영과 예상하지 못한 상황에 책임감 있게 대응하는 태도의 기반이 되었습니다."
    },

    transition: {
        number: "03",
        title: "진로 전환",
        description: "대학 졸업 프로젝트에서 아두이노를 활용한 경험을 계기로 IT 분야에 관심을 갖게 되었습니다.",
        learning: "호기심, 새로운 분야에 대한 도전, 자기주도 학습",
        connection: "익숙한 환경에서 벗어나 새로운 기술을 배우며 성장하는 계기가 되었습니다."
    },

    technology: {
        number: "04",
        title: "IT 학습",
        description: "Linux, Network, Python, DBMS 등의 기본기를 학습하고 AI와 보안 자동화 기술까지 학습 범위를 넓혀가고 있습니다.",
        learning: "기술적 기본기, 논리적 사고, 지속적인 학습",
        connection: "안정적인 시스템과 네트워크를 운영하는 인프라 엔지니어로 성장하기 위한 과정입니다."
    }
};

const experienceCards = document.querySelectorAll(".experience-card");
const experienceDetail = document.getElementById("experience-detail");

function showExperience(key) {

    const experience = experiences[key];

    if (!experience) return;

    experienceCards.forEach(card => {

        const selected = card.dataset.experience === key;

        card.classList.toggle("selected", selected);
        card.setAttribute("aria-pressed", String(selected));
    });

    experienceDetail.innerHTML = `
        <p class="detail-label">EXPERIENCE ${experience.number}</p>
        <h3>${experience.title}</h3>
        <p>${experience.description}</p>

        <div class="detail-group">
            <h4>이 경험에서 배운 점</h4>
            <p>${experience.learning}</p>
        </div>

        <div class="detail-group">
            <h4>미래와의 연결</h4>
            <p>${experience.connection}</p>
        </div>
    `;
}

experienceCards.forEach(card => {

    card.addEventListener("click", () => {
        showExperience(card.dataset.experience);
    });

});

showExperience("education");


// ========================================
// 02. 기술 데이터
// ========================================

const skills = [

    {
        id: "linux",
        group: "infra",
        name: "Linux",
        stage: 2,
        keywords: "Rocky Linux · Ubuntu · VMware",
        learning: "리눅스 명령어, 파일 관리, 사용자 및 권한 관리",
        practice: "가상환경 설치 및 리눅스 시스템 실습",
        evidence: "리눅스마스터 2급 취득"
    },

    {
        id: "network",
        group: "infra",
        name: "Network",
        stage: 2,
        keywords: "TCP/IP · VLAN · Subnet",
        learning: "OSI 7계층, TCP/IP, IP 주소 및 네트워크 통신 원리",
        practice: "VLAN 및 Trunk 설정, 네트워크 구성 실습",
        evidence: "네트워크관리사 2급 필기 합격"
    },

    {
        id: "security",
        group: "infra",
        name: "AI & Security",
        stage: 1,
        keywords: "Zero Trust · 접근통제 · 보안 자동화",
        learning: "Zero Trust, 접근통제, 이상탐지 및 보안 자동화의 개념 학습",
        practice: "아직 직접 수행한 실습 없음",
        evidence: "SKT 연계 교육과정 참여 중"
    },

    {
        id: "python",
        group: "dev",
        name: "Python",
        stage: 3,
        keywords: "Python · pandas · PyMySQL",
        learning: "변수, 조건문, 반복문, 함수 및 자료구조",
        practice: "데이터 처리 및 MySQL 연동 실습",
        evidence: "Python·PyMySQL을 이용한 MySQL 데이터 연동 실습"
    },

    {
        id: "dbms",
        group: "dev",
        name: "DBMS / SQL",
        stage: 3,
        keywords: "MySQL · JOIN · CRUD",
        learning: "데이터베이스 구조, SQL 문법, 데이터 조회 및 조작",
        practice: "JOIN, CSV 데이터 저장 및 Python 연동",
        evidence: "MySQL 데이터 조회 및 Flask 화면 연동 실습"
    },

    {
        id: "data",
        group: "dev",
        name: "Data Analysis",
        stage: 2,
        keywords: "pandas · Jupyter · Matplotlib",
        learning: "데이터프레임, 데이터 정제 및 시각화",
        practice: "결측치 처리, 데이터프레임 조작 및 그래프 작성",
        evidence: "공공데이터 분석 및 머신러닝 실무 학습 중"
    },

    {
        id: "web",
        group: "dev",
        name: "Web",
        stage: 3,
        keywords: "HTML · CSS · JavaScript · Flask",
        learning: "웹 구조, 디자인 및 사용자 인터랙션",
        practice: "Flask와 DB 연동, HTML 및 CSS 활용",
        evidence: "CONNECTED. 자기소개 웹사이트 제작"
    }

];

const stageInfo = {

    1: {
        label: "학습",
        badge: "badge-gold"
    },

    2: {
        label: "실습",
        badge: "badge-blue"
    },

    3: {
        label: "결과물 적용",
        badge: "badge-green"
    }

};



// ========================================
// 03. 기술 카드 생성
// ========================================

function renderSkills(group, elementId) {
    const container = document.getElementById(elementId);

    container.innerHTML = skills
        .filter(skill => skill.group === group)
        .map(skill => {
            const status = stageInfo[skill.stage];

            return `
                <button type="button"
                        class="skill-row"
                        data-skill="${skill.id}"
                        aria-pressed="false">

                    <span class="skill-header">
                        <span class="skill-name">${skill.name}</span>
                        <span class="badge ${status.badge}">
                            ${status.label}
                        </span>
                    </span>

                    <span class="skill-keywords">
                        ${skill.keywords}
                    </span>

                    <span class="stage-track" aria-hidden="true">
                        <span class="stage-segment learning ${skill.stage >= 1 ? "active" : ""}"></span>
                        <span class="stage-segment practice ${skill.stage >= 2 ? "active" : ""}"></span>
                        <span class="stage-segment applied ${skill.stage >= 3 ? "active" : ""}"></span>
                    </span>
                </button>
            `;
        })
        .join("");
}

renderSkills("infra", "infra-skills");
renderSkills("dev", "dev-skills");


// ========================================
// 04. 기술 상세 정보
// ========================================

// ========================================
// 04. 그룹별 기술 상세 정보
// ========================================

function showSkill(id) {

    // 선택한 기술 찾기
    const skill = skills.find(item => item.id === id);

    if (!skill) return;


    // 기술이 속한 그룹의 목록과 상세 칸 찾기
    const skillList = document.getElementById(
        `${skill.group}-skills`
    );

    const skillDetail = document.getElementById(
        `${skill.group}-detail`
    );

    if (!skillList || !skillDetail) return;


    // 같은 그룹 안에서만 선택 표시 변경
    skillList.querySelectorAll(".skill-row").forEach(button => {

        const selected = button.dataset.skill === id;

        button.classList.toggle("selected", selected);

        button.setAttribute(
            "aria-pressed",
            String(selected)
        );

    });


    // 기술 단계와 그룹 이름
    const status = stageInfo[skill.stage];

    const groupName = skill.group === "infra"
        ? "INFRASTRUCTURE"
        : "DEVELOPMENT";


    // 해당 그룹의 상세 내용만 변경
    skillDetail.innerHTML = `

        <p class="detail-label">
            ${groupName}
        </p>

        <h3>${skill.name}</h3>

        <span class="badge ${status.badge}">
            ${status.label}
        </span>

        <div class="detail-group">
            <h4>학습 내용</h4>
            <p>${skill.learning}</p>
        </div>

        <div class="detail-group">
            <h4>실습 경험</h4>
            <p>${skill.practice}</p>
        </div>

        <div class="detail-group">
            <h4>관련 경험 및 결과물</h4>
            <p>${skill.evidence}</p>
        </div>

    `;

}


// ========================================
// 기술 카드 클릭 이벤트
// ========================================

document.querySelectorAll(".skill-list").forEach(list => {

    list.addEventListener("click", event => {

        const button = event.target.closest(".skill-row");

        if (!button || !list.contains(button)) return;

        showSkill(button.dataset.skill);

    });

});


// ========================================
// 처음 화면에 표시할 기술
// ========================================

showSkill("linux");
showSkill("python");

// 기술 카드를 클릭하면 해당 기술의 상세 내용 표시
document.querySelectorAll(".skill-list").forEach(list => {
    list.addEventListener("click", event => {
        const button = event.target.closest(".skill-row");

        if (!button || !list.contains(button)) return;

        showSkill(button.dataset.skill);
    });
});

// 처음에는 Linux 표시
showSkill("linux");


// ========================================
// 05. 프로필 사진
// ========================================

const profilePhoto = document.getElementById("profile-photo");

function showPhoto() {
    profilePhoto.hidden = false;
    profilePhoto.parentElement.classList.add("has-photo");
}

function hidePhoto() {
    profilePhoto.hidden = true;
    profilePhoto.parentElement.classList.remove("has-photo");
}

profilePhoto.addEventListener("load", showPhoto);
profilePhoto.addEventListener("error", hidePhoto);

if (profilePhoto.complete) {

    if (profilePhoto.naturalWidth > 0) {
        showPhoto();
    } else {
        hidePhoto();
    }

}


// ========================================
// 06. 라이트 / 다크 모드
// ========================================

const themeToggle = document.getElementById("theme-toggle");

function applyTheme(theme) {

    const isDark = theme === "dark";

    document.body.classList.toggle("dark", isDark);

    themeToggle.textContent = isDark
        ? "☀ Light Mode"
        : "☾ Dark Mode";

    themeToggle.setAttribute("aria-pressed", String(isDark));

}

let savedTheme = "light";

try {
    savedTheme = localStorage.getItem("theme") || "light";
} catch (error) {
    console.log("테마 저장 기능을 사용할 수 없습니다.");
}

applyTheme(savedTheme);

themeToggle.addEventListener("click", () => {

    const isDark = document.body.classList.contains("dark");
    const nextTheme = isDark ? "light" : "dark";

    applyTheme(nextTheme);

    try {
        localStorage.setItem("theme", nextTheme);
    } catch (error) {
        console.log("테마 저장 실패");
    }

});


// ========================================
// 07. 모바일 목차
// ========================================

const menuToggle = document.getElementById("menu-toggle");
const sidebar = document.getElementById("sidebar");
const navLinks = document.querySelectorAll(".nav-link");

function setMenu(open) {

    sidebar.classList.toggle("open", open);

    menuToggle.setAttribute("aria-expanded", String(open));

    menuToggle.setAttribute(
        "aria-label",
        open ? "목차 닫기" : "목차 열기"
    );

    menuToggle.textContent = open ? "✕" : "☰";

}

menuToggle.addEventListener("click", () => {

    const isOpen = sidebar.classList.contains("open");

    setMenu(!isOpen);

});

navLinks.forEach(link => {

    link.addEventListener("click", () => {
        setMenu(false);
    });

});

document.addEventListener("keydown", event => {

    if (event.key === "Escape" &&
        sidebar.classList.contains("open")) {

        setMenu(false);
        menuToggle.focus();

    }

});

document.addEventListener("click", event => {

    if (
        sidebar.classList.contains("open") &&
        !sidebar.contains(event.target) &&
        !menuToggle.contains(event.target)
    ) {
        setMenu(false);
    }

});


// ========================================
// 08. 스크롤에 따른 현재 목차 표시
// ========================================

const sections = document.querySelectorAll("main section[id]");

function updateActiveSection() {

    let currentSection = sections[0].id;

    const offset = window.innerWidth <= 768 ? 120 : 100;

    sections.forEach(section => {

        if (section.getBoundingClientRect().top <= offset) {
            currentSection = section.id;
        }

    });

    if (
        window.scrollY > 0 &&
        window.scrollY + window.innerHeight >=
        document.documentElement.scrollHeight - 5
    ) {
        currentSection = sections[sections.length - 1].id;
    }

    navLinks.forEach(link => {

        const active =
            link.getAttribute("href") === `#${currentSection}`;

        link.classList.toggle("active", active);

        if (active) {
            link.setAttribute("aria-current", "location");
        } else {
            link.removeAttribute("aria-current");
        }

    });

}

window.addEventListener("scroll", updateActiveSection, {
    passive: true
});

window.addEventListener("resize", () => {

    updateActiveSection();

    if (window.innerWidth > 768) {
        setMenu(false);
    }

});

updateActiveSection();

// ========================================
// 09. My Future 연결선 애니메이션
// 화면에 들어왔을 때 한 번만 실행
// ========================================

const futureTimeline = document.querySelector("#future .timeline");

if (
    futureTimeline &&
    "IntersectionObserver" in window &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches
) {
    const futureObserver = new IntersectionObserver(
        entries => {
            if (entries.some(entry => entry.isIntersecting)) {
                futureTimeline.classList.add("is-visible");
                futureObserver.disconnect();
            }
        },
        {
            threshold: 0.15
        }
    );

    futureObserver.observe(futureTimeline);
}

// 푸터 이메일 클릭 시 복사
const copyEmail = document.getElementById("copy-email");
const copyStatus = document.getElementById("copy-status");

copyEmail?.addEventListener("click", async () => {
    try {
        await navigator.clipboard.writeText(copyEmail.textContent.trim());

        copyStatus.textContent = "복사 완료";

        setTimeout(() => {
            copyStatus.textContent = "";
        }, 2000);
    } catch {
        copyStatus.textContent = "주소를 직접 복사해 주세요.";
    }
});