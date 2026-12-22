// 과제 8 · 패스키(WebAuthn) 화면 스크립트
// 서버가 준 옵션(JSON)을 브라우저 WebAuthn API 형식으로 바꿔 인증기에 넘기고,
// 인증기 응답을 다시 JSON으로 바꿔 서버에 보냅니다. 개인키는 인증기 밖으로 나오지 않습니다.

(function () {
    "use strict";

    // 저장된 테마 반영 (공개 페이지와 같은 설정)
    try { if (localStorage.getItem("theme") === "dark") document.body.classList.add("dark"); } catch (e) {}

    const statusEl = document.getElementById("auth-status");
    function say(msg, kind) {
        if (!statusEl) return;
        statusEl.textContent = msg;
        statusEl.dataset.kind = kind || "info";
    }

    // ---------- base64url <-> ArrayBuffer ----------
    function b64urlToBuf(s) {
        const pad = "=".repeat((4 - (s.length % 4)) % 4);
        const bin = atob((s + pad).replace(/-/g, "+").replace(/_/g, "/"));
        const out = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
        return out.buffer;
    }
    function bufToB64url(buf) {
        const bytes = new Uint8Array(buf);
        let bin = "";
        for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
        return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    }

    function toCreateOptions(o) {
        return {
            ...o,
            challenge: b64urlToBuf(o.challenge),
            user: { ...o.user, id: b64urlToBuf(o.user.id) },
            excludeCredentials: (o.excludeCredentials || []).map(c => ({ ...c, id: b64urlToBuf(c.id) })),
        };
    }
    function toGetOptions(o) {
        return {
            ...o,
            challenge: b64urlToBuf(o.challenge),
            allowCredentials: (o.allowCredentials || []).map(c => ({ ...c, id: b64urlToBuf(c.id) })),
        };
    }
    function credentialToJSON(cred) {
        const r = cred.response;
        const out = {
            id: cred.id,
            rawId: bufToB64url(cred.rawId),
            type: cred.type,
            authenticatorAttachment: cred.authenticatorAttachment || undefined,
            clientExtensionResults: cred.getClientExtensionResults ? cred.getClientExtensionResults() : {},
            response: { clientDataJSON: bufToB64url(r.clientDataJSON) },
        };
        if (r.attestationObject) {
            out.response.attestationObject = bufToB64url(r.attestationObject);
            out.response.transports = r.getTransports ? r.getTransports() : [];
        } else {
            out.response.authenticatorData = bufToB64url(r.authenticatorData);
            out.response.signature = bufToB64url(r.signature);
            out.response.userHandle = r.userHandle ? bufToB64url(r.userHandle) : null;
        }
        return out;
    }

    async function api(method, url, data) {
        const res = await fetch(url, {
            method,
            headers: data ? { "Content-Type": "application/json" } : {},
            body: data ? JSON.stringify(data) : undefined,
            credentials: "same-origin",
        });
        let json = {};
        try { json = await res.json(); } catch (e) {}
        if (!res.ok) {
            const error = new Error(json.message || `요청 실패 (${res.status})`);
            error.status = res.status;
            throw error;
        }
        return json;
    }

    function friendly(e) {
        if (e && e.name === "NotAllowedError") return "패스키 창이 취소되었거나 시간이 지났습니다. 서버에는 아무것도 저장되지 않았습니다.";
        if (e && e.name === "InvalidStateError") return "이 기기에는 이미 이 계정의 패스키가 있습니다. 다른 기기나 비밀번호 관리자를 골라 주세요.";
        if (e && e.name === "NotSupportedError") return "이 브라우저나 기기는 패스키를 지원하지 않습니다.";
        if (e && e.name === "SecurityError") return "보안 연결(HTTPS)에서만 패스키를 쓸 수 있습니다.";
        return (e && e.message) || "알 수 없는 오류가 발생했습니다.";
    }

    function supported() {
        if (!window.PublicKeyCredential) {
            say("이 브라우저는 패스키를 지원하지 않습니다. 최신 Chrome·Edge·Safari·Firefox를 사용해 주세요.", "error");
            return false;
        }
        return true;
    }

    // ---------- 로그인 ↔ 가입 화면 전환 ----------
    const viewLogin = document.getElementById("view-login");
    const viewSignup = document.getElementById("view-signup");
    function showView(which, moveFocus) {
        if (!viewLogin || !viewSignup) return;
        const signup = which === "signup";
        viewLogin.hidden = signup;
        viewSignup.hidden = !signup;
        document.querySelectorAll(".pk-tab[data-view], .pk-pill[data-view]").forEach((b) =>
            b.setAttribute("aria-pressed", String(b.dataset.view === which)));
        say("");
        if (moveFocus !== false) {
            const focusEl = signup ? document.getElementById("su-username") : document.getElementById("login-btn");
            if (focusEl) focusEl.focus();
        }
    }
    document.querySelectorAll("[data-view]").forEach((b) =>
        b.addEventListener("click", () => showView(b.dataset.view)));
    if (viewLogin) showView(location.hash === "#signup" ? "signup" : "login", false);

    // ---------- 오른쪽 패널: 패스키 3단계 넘기기 ----------
    const quote = document.getElementById("lg-quote");
    if (quote) {
        const steps = [
            ["로그인할 때마다 서버가 새 일회용 챌린지를 보냅니다.", "01 · CHALLENGE", "같은 응답을 다시 써도 열리지 않습니다"],
            ["기기 안의 개인키로 서명합니다. 개인키는 기기 밖으로 나오지 않습니다.", "02 · SIGN", "지문·얼굴 인식이나 화면 잠금으로 확인"],
            ["서버는 저장해 둔 공개키로 서명을 확인한 뒤에만 엽니다.", "03 · VERIFY", "서버에는 공개키와 자격 증명 ID만 저장"],
        ];
        let idx = 0;
        const textEl = quote.querySelector(".lg-quote-text");
        const metaB = quote.querySelector(".lg-quote-meta b");
        const metaS = quote.querySelector(".lg-quote-meta span");
        const show = (n) => {
            idx = (n + steps.length) % steps.length;
            [textEl.textContent, metaB.textContent, metaS.textContent] = steps[idx];
        };
        const prev = document.getElementById("lg-prev"), next = document.getElementById("lg-next");
        if (prev) prev.addEventListener("click", () => show(idx - 1));
        if (next) next.addEventListener("click", () => show(idx + 1));
    }

    // ---------- 로그인 화면 ----------
    const loginBtn = document.getElementById("login-btn");
    if (loginBtn) {
        loginBtn.addEventListener("click", async () => {
            if (!supported()) return;
            loginBtn.disabled = true;
            say("패스키를 선택해 주세요…");
            try {
                const { challenge_id, options } = await api("POST", "/auth/login/options", {});
                const cred = await navigator.credentials.get({ publicKey: toGetOptions(options) });
                await api("POST", "/auth/login/verify", { challenge_id, credential: credentialToJSON(cred) });
                say("확인되었습니다. 비공개 영역으로 이동합니다.", "ok");
                location.href = "/private";
            } catch (e) {
                say(friendly(e), "error");
            } finally {
                loginBtn.disabled = false;
            }
        });
    }

    const signupForm = document.getElementById("signup-form");
    if (signupForm) {
        signupForm.addEventListener("submit", async (ev) => {
            ev.preventDefault();
            if (!supported()) return;
            const btn = signupForm.querySelector("button[type=submit]");
            btn.disabled = true;
            say("패스키를 만들 위치를 골라 주세요…");
            try {
                const username = signupForm.username.value.trim().toLowerCase();
                const passkey_name = signupForm.passkey_name.value.trim();
                const { challenge_id, options } = await api("POST", "/auth/register/options", { username, passkey_name });
                const cred = await navigator.credentials.create({ publicKey: toCreateOptions(options) });
                await api("POST", "/auth/register/verify", { challenge_id, credential: credentialToJSON(cred) });
                say("가입되었습니다. 비공개 영역으로 이동합니다.", "ok");
                location.href = "/private";
            } catch (e) {
                say(friendly(e), "error");
            } finally {
                btn.disabled = false;
            }
        });
    }

    // ---------- 비공개 화면 ----------
    const logoutBtn = document.getElementById("logout-btn");
    if (logoutBtn) {
        logoutBtn.addEventListener("click", async () => {
            try { await api("POST", "/auth/logout", {}); } catch (e) {}
            location.href = "/login";
        });
    }

    function fmtDate(iso) { return iso ? iso.slice(0, 10).replace(/-/g, ".") : "—"; }

    const keyRows = document.getElementById("key-rows");
    function renderKeys(keys) {
        keyRows.replaceChildren(...keys.map(k => {
            const tr = document.createElement("tr");
            tr.dataset.id = k.id;
            const name = document.createElement("td");
            const b = document.createElement("b"); b.textContent = k.name; name.append(b);
            const c = document.createElement("td"); c.textContent = fmtDate(k.created_at);
            const u = document.createElement("td"); u.textContent = fmtDate(k.last_used_at);
            const act = document.createElement("td");
            const del = document.createElement("button");
            del.type = "button"; del.className = "link-btn key-del"; del.dataset.id = k.id;
            del.textContent = "삭제"; del.setAttribute("aria-label", `${k.name} 삭제`);
            act.append(del);
            tr.append(name, c, u, act);
            return tr;
        }));
        document.getElementById("key-count").textContent = keys.length;
    }

    if (keyRows) {
        keyRows.addEventListener("click", async (ev) => {
            const btn = ev.target.closest(".key-del");
            if (!btn) return;
            const name = btn.closest("tr").querySelector("b").textContent;
            if (!confirm(`'${name}' 패스키를 삭제할까요? 삭제한 패스키로는 더 이상 로그인할 수 없습니다.`)) return;
            try {
                await api("DELETE", `/api/passkeys/${btn.dataset.id}`);
                const { passkeys } = await api("GET", "/api/passkeys");
                renderKeys(passkeys);
                say(`'${name}' 패스키를 삭제했습니다.`, "ok");
            } catch (e) {
                say(friendly(e), "error");
            }
        });
    }

    const addKeyForm = document.getElementById("add-key-form");
    if (addKeyForm) {
        addKeyForm.addEventListener("submit", async (ev) => {
            ev.preventDefault();
            if (!supported()) return;
            const btn = addKeyForm.querySelector("button");
            btn.disabled = true;
            say("새 패스키를 만들 위치를 골라 주세요…");
            try {
                const passkey_name = document.getElementById("new-key-name").value.trim();
                const { challenge_id, options } = await api("POST", "/auth/passkeys/options", { passkey_name });
                const cred = await navigator.credentials.create({ publicKey: toCreateOptions(options) });
                await api("POST", "/auth/passkeys/verify", { challenge_id, credential: credentialToJSON(cred) });
                const { passkeys } = await api("GET", "/api/passkeys");
                renderKeys(passkeys);
                document.getElementById("new-key-name").value = "";
                say("패스키를 추가했습니다.", "ok");
            } catch (e) {
                say(friendly(e), "error");
            } finally {
                btn.disabled = false;
            }
        });
    }

    const memoList = document.getElementById("memo-list");
    function memoEl(it) {
        const li = document.createElement("li");
        li.className = "memo"; li.dataset.id = it.id;
        const h = document.createElement("h2"); h.textContent = it.title;
        const p = document.createElement("p"); p.textContent = it.body;
        const foot = document.createElement("div"); foot.className = "memo-foot";
        const d = document.createElement("span"); d.textContent = fmtDate(it.created_at);
        const del = document.createElement("button");
        del.type = "button"; del.className = "link-btn memo-del"; del.dataset.id = it.id;
        del.textContent = "삭제"; del.setAttribute("aria-label", `${it.title} 삭제`);
        foot.append(d, del);
        li.append(h, p, foot);
        return li;
    }
    function updateMemoCount() {
        document.getElementById("item-count").textContent = memoList.children.length;
    }
    if (memoList) {
        memoList.addEventListener("click", async (ev) => {
            const btn = ev.target.closest(".memo-del");
            if (!btn) return;
            if (!confirm("이 메모를 삭제할까요?")) return;
            try {
                await api("DELETE", `/api/private/items/${btn.dataset.id}`);
                btn.closest("li").remove();
                updateMemoCount();
                say("메모를 삭제했습니다.", "ok");
            } catch (e) { say(friendly(e), "error"); }
        });
        document.getElementById("memo-form").addEventListener("submit", async (ev) => {
            ev.preventDefault();
            const f = ev.target;
            try {
                const { item } = await api("POST", "/api/private/items", { title: f.elements["title"].value, body: f.elements["body"].value });
                memoList.append(memoEl(item));
                f.reset();
                updateMemoCount();
                say("메모를 추가했습니다.", "ok");
            } catch (e) { say(friendly(e), "error"); }
        });
    }
})();
