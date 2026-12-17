// ========================================
// 01. 강점 펼치기 (상황 · 행동 · 결과)
//     button 요소라 마우스 클릭, Enter, Space 모두 동작합니다.
// ========================================

document.querySelectorAll(".strength-toggle").forEach(button => {
    const panel = document.getElementById(button.getAttribute("aria-controls"));

    button.addEventListener("click", () => {
        const open = button.getAttribute("aria-expanded") === "true";
        button.setAttribute("aria-expanded", String(!open));
        panel.hidden = open;
    });
});


// ========================================
// 02. 전체 프로젝트 보기 / 접기
// ========================================

const archiveToggle = document.getElementById("archive-toggle");
const archive = document.getElementById("archive");

archiveToggle?.addEventListener("click", () => {
    const open = archiveToggle.getAttribute("aria-expanded") === "true";
    archiveToggle.setAttribute("aria-expanded", String(!open));
    archive.hidden = open;
    archiveToggle.textContent = open ? "전체 프로젝트 보기 →" : "전체 프로젝트 접기 ↑";
});


// ========================================
// 03. 라이트 / 다크 모드 (선택을 기억)
// ========================================

const themeToggle = document.getElementById("theme-toggle");

function readSetting(key, fallback) {
    try { return localStorage.getItem(key) || fallback; } catch { return fallback; }
}

function saveSetting(key, value) {
    try { localStorage.setItem(key, value); } catch { /* 저장할 수 없으면 이번 방문에만 적용 */ }
}

function applyTheme(theme) {
    const dark = theme === "dark";
    document.body.classList.toggle("dark", dark);
    themeToggle.textContent = dark ? "☀" : "☾";
    themeToggle.setAttribute("aria-pressed", String(dark));
    themeToggle.setAttribute("aria-label", dark ? "라이트 모드 켜기" : "다크 모드 켜기");
}

applyTheme(readSetting("theme", "light"));

themeToggle.addEventListener("click", () => {
    const next = document.body.classList.contains("dark") ? "light" : "dark";
    applyTheme(next);
    saveSetting("theme", next);
});


// ========================================
// 04. 모바일 메뉴
// ========================================

const menuToggle = document.getElementById("menu-toggle");
const siteNav = document.getElementById("site-nav");
const navLinks = document.querySelectorAll(".nav-link");

function setMenu(open) {
    siteNav.classList.toggle("open", open);
    menuToggle.setAttribute("aria-expanded", String(open));
    menuToggle.setAttribute("aria-label", open ? "메뉴 닫기" : "메뉴 열기");
    menuToggle.textContent = open ? "✕" : "☰";
}

menuToggle.addEventListener("click", () => setMenu(!siteNav.classList.contains("open")));
navLinks.forEach(link => link.addEventListener("click", () => setMenu(false)));

document.addEventListener("keydown", event => {
    if (event.key === "Escape" && siteNav.classList.contains("open")) {
        setMenu(false);
        menuToggle.focus();
    }
});

window.addEventListener("resize", () => {
    if (window.innerWidth > 900) setMenu(false);
});


// ========================================
// 05. 스크롤 위치에 맞춰 메뉴 강조
// ========================================

const sections = [...navLinks]
    .map(link => document.querySelector(link.getAttribute("href")))
    .filter(Boolean);

function updateActive() {
    let current = null;
    sections.forEach(section => {
        if (section.getBoundingClientRect().top <= 120) current = section.id;
    });

    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) {
        current = sections[sections.length - 1].id;
    }

    navLinks.forEach(link => {
        const active = link.getAttribute("href") === `#${current}`;
        link.classList.toggle("active", active);
        if (active) link.setAttribute("aria-current", "location");
        else link.removeAttribute("aria-current");
    });
}

window.addEventListener("scroll", updateActive, { passive: true });
updateActive();


// ========================================
// 06. 이메일 복사
// ========================================

document.querySelectorAll(".copy-email").forEach(button => {
    const state = button.querySelector(".copy-state");

    button.addEventListener("click", async () => {
        try {
            await navigator.clipboard.writeText(button.dataset.email);
            state.textContent = "복사됨 ✓";
        } catch {
            state.textContent = "직접 복사해 주세요";
        }
        setTimeout(() => { state.textContent = "복사"; }, 2000);
    });
});
