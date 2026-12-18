"""
과제 8 패스키 인증 검증 스크립트 (Chromium 가상 인증기 사용)

실행:  python scripts/verify_passkey.py http://localhost:5055  [결과파일.md]
준비:  pip install playwright && python -m playwright install chromium
       서버는 DATABASE_URL을 넣고 localhost로 띄운다 (패스키는 localhost 또는 HTTPS에서만 동작).

계정 두 개(A, B)를 새로 만들고 아래를 확인해 요청·응답을 마크다운으로 남긴다.
세션 쿠키 값은 앞 6자만 남기고 가린다.
"""

import asyncio
import json
import re
import sys
import time
from datetime import datetime

from playwright.async_api import async_playwright

BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://localhost:5055").rstrip("/")
OUT = sys.argv[2] if len(sys.argv) > 2 else "docs/T08-VERIFY.md"
STAMP = datetime.now().strftime("%d%H%M%S")
USER_A = f"seongeun_{STAMP}"
USER_B = f"tester_{STAMP}"

log = []          # 마크다운 줄
results = []      # (번호, 설명, 통과여부)


def mask(text):
    if text is None:
        return text
    return re.sub(r"(pk_sid=)([A-Za-z0-9_\-]{6})[A-Za-z0-9_\-]+", r"\1\2…(가림)", str(text))


def short(obj, limit=900):
    s = json.dumps(obj, ensure_ascii=False, indent=2) if not isinstance(obj, str) else obj
    s = mask(s)
    return s if len(s) <= limit else s[:limit] + "\n… (생략)"


def section(title):
    log.append(f"\n## {title}\n")


def note(text):
    log.append(text + "\n")


def record(label, method, url, req_body, status, resp_body, headers=None):
    log.append(f"**{label}**\n")
    log.append("```http")
    log.append(f"{method} {url.replace(BASE, '')}")
    if headers:
        for k, v in headers.items():
            log.append(f"{k}: {mask(v)}")
    if req_body is not None:
        log.append("")
        log.append(short(req_body))
    log.append("```")
    log.append("```http")
    log.append(f"HTTP {status}")
    log.append("")
    log.append(short(resp_body))
    log.append("```\n")


def check(no, desc, passed):
    results.append((no, desc, bool(passed)))
    note(f"> {'✅ 통과' if passed else '❌ 실패'} · {no} {desc}")


async def add_authenticator(cdp):
    r = await cdp.send("WebAuthn.addVirtualAuthenticator", {"options": {
        "protocol": "ctap2", "transport": "internal", "hasResidentKey": True,
        "hasUserVerification": True, "isUserVerified": True, "automaticPresenceSimulation": True}})
    return r["authenticatorId"]


class Net:
    """페이지가 보낸 /auth, /api 요청을 가로채 서버에 그대로 보내고, 요청·응답을 기록한다.
    (성공 직후 화면이 넘어가도 응답 본문을 놓치지 않기 위해 route로 받는다)"""
    def __init__(self, page):
        self.items = []
        self.page = page

    async def start(self):
        await self.page.route(re.compile(r".*/(auth|api)/.*"), self._handle)

    async def _handle(self, route):
        req = route.request
        resp = await route.fetch()
        text = await resp.text()
        try:
            body = json.loads(text)
        except Exception:
            body = None
        try:
            post = json.loads(req.post_data) if req.post_data else None
        except Exception:
            post = req.post_data
        self.items.append({"method": req.method, "url": req.url, "req": post, "status": resp.status,
                           "resp": body, "set_cookie": resp.headers.get("set-cookie")})
        await route.fulfill(response=resp, body=text)

    def last(self, path):
        for it in reversed(self.items):
            if it["url"].endswith(path):
                return it
        return None


async def api(ctx, method, path, data=None, cookie=None, label=None, extra_headers=None):
    headers = {"Origin": BASE}
    if data is not None:
        headers["Content-Type"] = "application/json"
    if cookie is not None:
        headers["Cookie"] = cookie
    if extra_headers:
        headers.update(extra_headers)
    resp = await ctx.request.fetch(BASE + path, method=method, headers=headers,
                                   data=json.dumps(data) if data is not None else None)
    try:
        body = await resp.json()
    except Exception:
        body = (await resp.text())[:300]
    if label:
        shown = {k: v for k, v in headers.items() if k in ("Cookie",)}
        record(label, method, BASE + path, data, resp.status, body, shown or None)
    return resp.status, body


async def ui_signup(page, username, keyname):
    await page.goto(BASE + "/login")
    await page.click("#signup summary")
    await page.fill("#su-username", username)
    await page.fill("#su-keyname", keyname)
    await page.click("#signup-form button[type=submit]")
    await page.wait_for_url(BASE + "/private", timeout=15000)


async def ui_login(page):
    await page.goto(BASE + "/login")
    await page.click("#login-btn")
    await page.wait_for_url(BASE + "/private", timeout=15000)


async def sid(ctx):
    for c in await ctx.cookies():
        if c["name"] == "pk_sid":
            return c["value"]
    return None


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch()

        # ------------------------------------------------------------------
        ctxA = await browser.new_context(viewport={"width": 1366, "height": 900})
        pageA = await ctxA.new_page()
        cdpA = await ctxA.new_cdp_session(pageA)
        await cdpA.send("WebAuthn.enable")
        netA = Net(pageA)
        await netA.start()

        section("1. 로그인하지 않은 상태 (카드 1 · C15~C18)")
        r = await ctxA.request.get(BASE + "/private", max_redirects=0)
        record("비로그인으로 /private 요청", "GET", BASE + "/private", None, r.status,
               {"Location": r.headers.get("location")})
        check("T08-C15", "비로그인 상태에서 /private는 로그인 화면으로 보내고 비공개 내용을 주지 않는다",
              r.status == 302 and "/login" in (r.headers.get("location") or ""))
        st, body = await api(ctxA, "GET", "/api/private/items", label="비로그인으로 비공개 자료 API 직접 요청")
        check("T08-C16/C17", "비공개 자료를 직접 요청하면 401로 거절", st == 401)
        html_public = await (await ctxA.request.get(BASE + "/")).text()
        html_login = await (await ctxA.request.get(BASE + "/login")).text()
        secret_words = ["준비 중인 프로젝트 메모", "관심 분야 정리", "주간 회고", "가상의 메모"]
        leaked = [w for w in secret_words if w in html_public or w in html_login]
        note(f"비로그인 상태로 받은 `/`와 `/login` HTML에서 비공개 메모 문구 {len(secret_words)}개를 검색한 결과: {len(leaked)}건")
        check("T08-C18", "로그인하지 않고 받은 페이지 소스 어디에도 비공개 내용이 없다", not leaked)

        section("2. 등록 챌린지 (카드 2 · C19~C20)")
        s1, b1 = await api(ctxA, "POST", "/auth/register/options", {"username": USER_A, "passkey_name": "x"})
        s2, b2 = await api(ctxA, "POST", "/auth/register/options", {"username": USER_A, "passkey_name": "x"})
        c1, c2 = b1["options"]["challenge"], b2["options"]["challenge"]
        note(f"같은 아이디로 등록 옵션을 두 번 요청한 결과\n\n- 1차 challenge: `{c1}`\n- 2차 challenge: `{c2}`")
        check("T08-C19/C20", "등록 요청마다 서버가 새 챌린지를 만들어 보낸다 (두 값이 다름)", c1 != c2)

        section("3. 등록 취소 시 아무것도 저장되지 않음 (C25)")
        # 인증기 없이 패스키 만들기를 누르면 브라우저가 NotAllowedError로 끝난다 (사용자가 창을 닫은 것과 같음)
        ctxX = await browser.new_context()
        pageX = await ctxX.new_page()
        cdpX = await ctxX.new_cdp_session(pageX)
        await cdpX.send("WebAuthn.enable")
        aidX = await add_authenticator(cdpX)
        await cdpX.send("WebAuthn.setUserVerified", {"authenticatorId": aidX, "isUserVerified": False})
        await cdpX.send("WebAuthn.setAutomaticPresenceSimulation", {"authenticatorId": aidX, "enabled": False})
        await pageX.goto(BASE + "/login")
        await pageX.evaluate("""() => { const o = navigator.credentials.create.bind(navigator.credentials);
            navigator.credentials.create = (args) => o({...args, signal: AbortSignal.timeout(1500)})
              .catch(e => { throw new DOMException('cancelled', 'NotAllowedError'); }); }""")
        await pageX.click("#signup summary")
        await pageX.fill("#su-username", f"cancel_{STAMP}")
        await pageX.click("#signup-form button[type=submit]")
        await pageX.wait_for_timeout(3000)
        msg = await pageX.inner_text("#auth-status")
        note(f"등록 도중 취소했을 때 화면 안내: \"{msg}\"")
        st_c, _ = await api(ctxX, "POST", "/auth/register/options", {"username": f"cancel_{STAMP}"},
                            label="취소 뒤 같은 아이디로 다시 등록 옵션 요청 (계정이 만들어지지 않았다면 200)")
        check("T08-C25", "등록을 취소하면 화면에 안내가 나오고 서버에 계정·패스키가 저장되지 않는다",
              "저장되지 않았습니다" in msg and st_c == 200)
        await ctxX.close()

        section("4. 계정 A 등록 (카드 2 · C21~C24)")
        aid1 = await add_authenticator(cdpA)
        await ui_signup(pageA, USER_A, "노트북 패스키")
        opt = netA.last("/auth/register/options")
        ver = netA.last("/auth/register/verify")
        record("등록 옵션 요청", "POST", opt["url"], opt["req"], opt["status"], opt["resp"])
        record("등록 응답 제출 (브라우저 → 서버 본문 전체)", "POST", ver["url"], ver["req"], ver["status"], ver["resp"],
               {"Set-Cookie": ver["set_cookie"]})
        req_keys = sorted(ver["req"]["credential"]["response"].keys())
        note(f"등록 요청 본문의 `credential.response`에 들어 있는 키: `{', '.join(req_keys)}` — "
             "개인키 필드(privateKey, d 등)는 없다. attestationObject 안에는 공개키(COSE)만 있다.")
        check("T08-C23", "개인키는 서버로 전송되지 않는다 (요청 본문에 개인키 필드 없음)",
              not any(k.lower() in ("privatekey", "private_key", "d") for k in req_keys))
        check("T08-C21/C24", "등록이 끝나면 서버에 공개키가 저장되고 패스키에 이름이 붙는다",
              ver["status"] == 201 and ver["resp"]["stored"]["name"] == "노트북 패스키")

        section("5. 패스키로 로그인 (카드 3 · C27~C33)")
        cookie_before = await sid(ctxA)
        await pageA.click("#logout-btn")
        await pageA.wait_for_url(BASE + "/login")
        lo = netA.last("/auth/logout")
        record("로그아웃", "POST", lo["url"], lo["req"], lo["status"], lo["resp"])
        st, body = await api(ctxA, "GET", "/api/private/items", cookie=f"pk_sid={cookie_before}",
                             label="로그아웃 전에 쓰던 세션 쿠키 값으로 다시 요청")
        check("T08-C33", "로그아웃한 뒤 같은 세션 값으로 요청하면 거절된다", st == 401)

        sA, oA = await api(ctxA, "POST", "/auth/login/options", {})
        sB, oB = await api(ctxA, "POST", "/auth/login/options", {})
        note(f"로그인 옵션을 두 번 요청한 결과\n\n- 1차 challenge: `{oA['options']['challenge']}`\n- 2차 challenge: `{oB['options']['challenge']}`")
        check("T08-C27/C28", "로그인할 때마다 서버가 새 챌린지를 만든다 (두 값이 다름)",
              oA["options"]["challenge"] != oB["options"]["challenge"])

        await ui_login(pageA)
        lopt = netA.last("/auth/login/options")
        lver = netA.last("/auth/login/verify")
        record("로그인 옵션", "POST", lopt["url"], lopt["req"], lopt["status"], lopt["resp"])
        record("로그인 서명 제출 → 성공", "POST", lver["url"], lver["req"], lver["status"], lver["resp"],
               {"Set-Cookie": lver["set_cookie"]})
        check("T08-C29/C30(성공)", "저장된 공개키로 서명을 확인한 뒤 로그인 성공", lver["status"] == 200)

        st, body = await api(ctxA, "POST", "/auth/login/verify", lver["req"],
                             label="방금 성공한 로그인 요청을 그대로 한 번 더 보냄 (이미 사용한 챌린지 재사용)")
        check("T08-C31", "이미 한 번 사용한 챌린지로 다시 로그인하면 거절된다", st == 400 and body.get("error") == "bad_challenge")

        # 서명을 일부러 망가뜨린 요청
        async def tamper(route):
            data = json.loads(route.request.post_data)
            sig = data["credential"]["response"]["signature"]
            data["credential"]["response"]["signature"] = ("A" if sig[0] != "A" else "B") + sig[1:]
            await route.fallback(post_data=json.dumps(data))
        await pageA.goto(BASE + "/private")
        await pageA.click("#logout-btn")
        await pageA.wait_for_url(BASE + "/login")
        await pageA.route("**/auth/login/verify", tamper)
        await pageA.click("#login-btn")
        await pageA.wait_for_timeout(2500)
        await pageA.unroute("**/auth/login/verify")
        bad = netA.last("/auth/login/verify")
        record("서명 한 글자를 바꿔 보낸 로그인 → 실패", "POST", bad["url"], bad["req"], bad["status"], bad["resp"])
        check("T08-C30(실패)", "틀린 서명은 공개키 검증에서 거절된다", bad["status"] == 401)

        section("6. 세션 방식과 비공개 자료")
        note("로그인 후 사용자 식별은 **서버 세션** 방식이다. 쿠키 `pk_sid`에는 무작위 토큰만 있고 (HttpOnly, SameSite=Lax, 배포 시 Secure), "
             "DB에는 토큰의 SHA-256 해시만 저장된다. 로그아웃하면 DB 행을 지운다.")
        await ui_login(pageA)
        st, itemsA = await api(ctxA, "GET", "/api/private/items", label="계정 A로 비공개 자료 조회")
        check("T08-C14", "비공개 영역 항목이 3개 이상", st == 200 and itemsA["count"] >= 3)
        await pageA.goto(BASE + "/private")
        await pageA.screenshot(path="docs/t08-private-A.png", full_page=True)

        section("7. 패스키 두 개 등록 · 하나 삭제 (카드 4 · C42~C46)")
        creds1 = (await cdpA.send("WebAuthn.getCredentials", {"authenticatorId": aid1}))["credentials"]
        await cdpA.send("WebAuthn.removeVirtualAuthenticator", {"authenticatorId": aid1})
        aid2 = await add_authenticator(cdpA)   # 다른 기기(두 번째 인증기)
        await pageA.goto(BASE + "/private")
        await pageA.fill("#new-key-name", "휴대폰 패스키")
        await pageA.click("#add-key-form button")
        await pageA.wait_for_function("document.getElementById('key-count').textContent === '2'", timeout=10000)
        add = netA.last("/auth/passkeys/verify")
        record("두 번째 패스키 등록", "POST", add["url"], add["req"], add["status"], add["resp"])
        st, keys = await api(ctxA, "GET", "/api/passkeys", label="패스키 목록")
        names = [k["name"] for k in keys["passkeys"]]
        check("T08-C42/C43", "한 계정에 패스키 두 개, 목록에 이름과 등록 날짜가 보인다",
              len(names) == 2 and all(k["created_at"] for k in keys["passkeys"]))
        await pageA.screenshot(path="docs/t08-passkeys-two.png", full_page=True)

        first = keys["passkeys"][0]
        st, body = await api(ctxA, "DELETE", f"/api/passkeys/{first['id']}", label=f"첫 번째 패스키('{first['name']}') 삭제")
        await pageA.click("#logout-btn")
        await pageA.wait_for_url(BASE + "/login")
        await ui_login(pageA)   # 남은 휴대폰 패스키(aid2)로 로그인
        ok_login = netA.last("/auth/login/verify")
        record("남은 패스키로 로그인", "POST", ok_login["url"], None, ok_login["status"], ok_login["resp"])
        check("T08-C44", "패스키 하나를 지운 뒤 남은 하나로 들어갈 수 있다",
              ok_login["status"] == 200 and ok_login["resp"]["passkey"] == "휴대폰 패스키")

        # 지운 패스키(노트북)만 가진 인증기로 로그인 시도
        creds2 = (await cdpA.send("WebAuthn.getCredentials", {"authenticatorId": aid2}))["credentials"]
        await pageA.click("#logout-btn")
        await pageA.wait_for_url(BASE + "/login")
        await cdpA.send("WebAuthn.removeVirtualAuthenticator", {"authenticatorId": aid2})
        aid1b = await add_authenticator(cdpA)
        for c in creds1:
            await cdpA.send("WebAuthn.addCredential", {"authenticatorId": aid1b, "credential": c})
        await pageA.click("#login-btn")
        await pageA.wait_for_timeout(2500)
        gone = netA.last("/auth/login/verify")
        record("삭제한 패스키(노트북)로 로그인 시도", "POST", gone["url"], None, gone["status"], gone["resp"])
        check("T08-C45", "지운 패스키로는 더 이상 들어갈 수 없다", gone["status"] == 401)

        # 휴대폰 패스키를 가진 인증기로 되돌려 다시 로그인한 뒤, 마지막 패스키 삭제 시도
        await cdpA.send("WebAuthn.removeVirtualAuthenticator", {"authenticatorId": aid1b})
        aid2b = await add_authenticator(cdpA)
        for c in creds2:
            await cdpA.send("WebAuthn.addCredential", {"authenticatorId": aid2b, "credential": c})
        await ui_login(pageA)
        st, keys = await api(ctxA, "GET", "/api/passkeys")
        st, body = await api(ctxA, "DELETE", f"/api/passkeys/{keys['passkeys'][0]['id']}",
                             label="하나 남은 패스키(휴대폰) 삭제 시도")
        await pageA.goto(BASE + "/private")
        pageA.on("dialog", lambda d: asyncio.ensure_future(d.accept()))
        await pageA.click(".key-del")
        await pageA.wait_for_timeout(1200)
        ui_msg = await pageA.inner_text("#auth-status")
        note(f"화면에서 마지막 패스키의 삭제 버튼을 눌렀을 때 안내: \"{ui_msg}\"")
        await pageA.screenshot(path="docs/t08-last-passkey.png", full_page=True)
        check("T08-C46", "패스키가 하나도 남지 않게 되는 삭제는 막고 화면에 이유를 알려 준다",
              st == 409 and "마지막 패스키" in ui_msg)

        section("8. 계정 B와 교차 접근 (카드 5 · C36~C40)")
        ctxB = await browser.new_context(viewport={"width": 1366, "height": 900})
        pageB = await ctxB.new_page()
        cdpB = await ctxB.new_cdp_session(pageB)
        await cdpB.send("WebAuthn.enable")
        await add_authenticator(cdpB)
        netB = Net(pageB)
        await netB.start()
        await ui_signup(pageB, USER_B, "B의 패스키")
        st, itemsB = await api(ctxB, "GET", "/api/private/items", label="계정 B로 비공개 자료 조회")
        b_item = itemsB["items"][0]["id"]
        # B만의 내용을 하나 더 만든다 (서로 다른 비공개 내용)
        await api(ctxB, "POST", "/api/private/items", {"title": "B만의 메모", "body": "계정 B에서만 보이는 가상의 내용"},
                  label="계정 B 전용 메모 추가")

        A = USER_A
        st, itemsA2 = await api(ctxA, "GET", "/api/private/items")
        a_item = itemsA2["items"][0]["id"]
        ctxA2 = ctxA

        st, before = await api(ctxB, "GET", "/api/private/items", label="(교차 시도 전) 계정 B 자료 건수")
        countB_before = before["count"]
        st1, _ = await api(ctxA2, "GET", f"/api/private/items/{b_item}", label=f"계정 {A} 세션으로 B의 자료 #{b_item} 읽기 시도")
        st2, _ = await api(ctxA2, "DELETE", f"/api/private/items/{b_item}", label=f"계정 {A} 세션으로 B의 자료 #{b_item} 삭제 시도")
        st, after = await api(ctxB, "GET", "/api/private/items", label="(교차 시도 후) 계정 B 자료 건수")
        check("T08-C37", "한쪽 패스키로 들어가 다른 쪽 자료를 읽으려는 요청은 거절된다", st1 == 404 and st2 == 404)
        check("T08-C39", "거절 앞뒤로 반대편 자료 건수가 같다", countB_before == after["count"])

        st3, _ = await api(ctxB, "GET", f"/api/private/items/{a_item}", label=f"계정 B 세션으로 {A}의 자료 #{a_item} 읽기 시도")
        check("T08-C38", "반대 방향(B → A) 요청도 똑같이 거절된다", st3 == 404)

        bid_user = USER_B
        st4, own = await api(ctxA2, "GET", f"/api/private/items?user_id=1&username={bid_user}",
                             label=f"주소에 다른 계정(username={bid_user})을 적어 보낸 요청")
        st5, created = await api(ctxA2, "POST", "/api/private/items",
                                 {"user_id": 1, "username": bid_user, "title": "본문에 B를 적은 메모", "body": "user_id와 username은 무시된다"},
                                 label="본문에 다른 계정을 적어 보낸 쓰기 요청")
        st, after2 = await api(ctxB, "GET", "/api/private/items")
        check("T08-C40", "주소나 본문에 다른 계정을 적어도 내 자료만 돌아온다",
              own["owner"] == A and all(i["id"] != b_item for i in own["items"]) and after2["count"] == countB_before)

        await pageB.goto(BASE + "/private")
        await pageB.screenshot(path="docs/t08-private-B.png", full_page=True)
        await browser.close()

    # ----------------------------------------------------------------------
    # 서버(DB)에 실제로 저장된 값 (C22) — DATABASE_URL이 있을 때만
    import os
    if os.environ.get("DATABASE_URL"):
        import cbor2, psycopg
        from psycopg.rows import dict_row
        with psycopg.connect(os.environ["DATABASE_URL"], row_factory=dict_row) as conn:
            rows = conn.execute("""SELECT c.id, u.username, c.name, c.credential_id, c.public_key, c.sign_count,
                                          c.transports, c.created_at, c.last_used_at
                                   FROM pk_credentials c JOIN pk_users u ON u.id = c.user_id
                                   WHERE u.username = %s ORDER BY c.id""", (USER_A,)).fetchall()
            cols = conn.execute("""SELECT column_name, data_type FROM information_schema.columns
                                   WHERE table_name = 'pk_credentials' ORDER BY ordinal_position""").fetchall()
        section("9. 서버에 저장된 값 (카드 2 · C21~C22)")
        note("`pk_credentials` 표의 열: " + ", ".join(f"`{c['column_name']}`" for c in cols) +
             " — 비밀번호나 개인키를 담는 열은 없다.")
        for r in rows:
            cose = cbor2.loads(bytes(r["public_key"]))
            labels = {1: "kty(키 종류)", 3: "alg(알고리즘)", -1: "crv(곡선)", -2: "x(공개 좌표)", -3: "y(공개 좌표)", -4: "d(개인키)"}
            shown = {labels.get(k, str(k)): (v.hex()[:16] + "…" if isinstance(v, bytes) else v) for k, v in cose.items()}
            log.append("```json")
            log.append(json.dumps({
                "id": r["id"], "username": r["username"], "name": r["name"],
                "credential_id": bytes(r["credential_id"]).hex()[:24] + "…",
                "public_key(COSE 풀어 보기)": shown,
                "sign_count": r["sign_count"], "transports": r["transports"],
                "created_at": r["created_at"].isoformat(timespec="seconds"),
            }, ensure_ascii=False, indent=2))
            log.append("```")
        has_private = any(-4 in cbor2.loads(bytes(r["public_key"])) for r in rows)
        KTY = {1: "OKP", 2: "EC2", 3: "RSA"}
        ALG = {-8: "EdDSA(Ed25519)", -7: "ES256(P-256)", -257: "RS256"}
        kinds = sorted({f"kty={c.get(1)}({KTY.get(c.get(1), '?')}), alg={c.get(3)}({ALG.get(c.get(3), '?')})"
                        for c in (cbor2.loads(bytes(r["public_key"])) for r in rows)})
        note("저장된 `public_key`를 COSE 형식으로 풀어 보면 " + "; ".join(kinds) +
             " 과 공개 좌표만 있다. 개인키 값인 d(-4)는 없다. 즉 서버에 있는 값은 **공개키**이며, "
             "이 값만으로는 로그인할 수 없다 (로그인하려면 인증기 안의 개인키로 매번 새 챌린지에 서명해야 한다). "
             "비밀번호도 저장하지 않는다. 키 종류는 인증기가 정한다 (실제 기기는 보통 ES256).")
        check("T08-C22", "서버에 저장된 값이 공개키(개인키 d 없음)이고 비밀번호가 아니다", rows and not has_private)

    # ----------------------------------------------------------------------
    head = [
        "# 과제 8 패스키 인증 검증 기록",
        "",
        f"- 실행 시각: {datetime.now().strftime('%Y-%m-%d %H:%M')}",
        f"- 대상: `{BASE}`",
        "- 방법: Chromium 가상 인증기(Chrome DevTools Protocol `WebAuthn` 도메인)로 실제 브라우저 WebAuthn API를 호출",
        f"- 계정: A=`{USER_A}`, B=`{USER_B}` — 모두 이번 검증을 위해 새로 만든 계정",
        "- 세션 쿠키 값은 앞 6자만 남기고 가렸다. 비밀번호 입력 칸은 어디에도 없다.",
        "",
        "## 요약",
        "",
        "| 기준 | 확인 내용 | 결과 |",
        "|---|---|---|",
    ] + [f"| {no} | {desc} | {'✅' if ok else '❌'} |" for no, desc, ok in results]
    with open(OUT, "w", encoding="utf-8") as f:
        f.write("\n".join(head) + "\n" + "\n".join(log) + "\n")
    passed = sum(1 for r in results if r[2])
    print(f"{passed}/{len(results)} passed → {OUT}")
    for no, desc, okk in results:
        if not okk:
            print("FAIL", no, desc)


asyncio.run(main())
