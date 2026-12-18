"""
과제 8 · WebAuthn 패스키 인증과 비공개 영역

- 비밀번호는 쓰지 않는다. 계정은 '아이디 + 패스키'로만 만든다.
- 서버에는 공개키·자격 증명 ID·서명 횟수 같은 공개 메타데이터만 저장한다. 개인키는 인증기 밖으로 나오지 않는다.
- 챌린지는 매번 새로 만들어 DB에 보관하고, 검증할 때 한 번만 쓸 수 있게 '사용됨'으로 바꾼다.
- 로그인 상태는 서버 세션(DB의 pk_sessions)으로 관리한다. 쿠키에는 무작위 토큰만 들어 있고,
  DB에는 그 토큰의 SHA-256 해시만 저장한다. 로그아웃하면 행을 지워 같은 쿠키로는 다시 들어올 수 없다.
- 비공개 자료는 항상 '세션의 사용자 id'로만 조회한다. 요청 본문·주소에 다른 계정을 적어도 무시한다.

라이브러리: py_webauthn (webauthn), psycopg 3
환경 변수:
  DATABASE_URL  PostgreSQL 연결 주소 (없으면 인증 기능만 503으로 꺼지고 공개 페이지는 그대로 동작)
  RP_ID         패스키를 묶을 도메인. 없으면 Render가 주는 RENDER_EXTERNAL_HOSTNAME, 그것도 없으면 localhost
  ORIGIN        허용할 출처. 없으면 https://RP_ID (localhost는 http://localhost:<포트>도 허용)
"""

import hashlib
import json
import os
import re
import secrets
from datetime import datetime, timedelta, timezone
from functools import wraps

from flask import Blueprint, current_app, g, jsonify, make_response, redirect, render_template, request

from webauthn import (
    generate_authentication_options,
    generate_registration_options,
    options_to_json,
    verify_authentication_response,
    verify_registration_response,
)
from webauthn.helpers import base64url_to_bytes, bytes_to_base64url
from webauthn.helpers.structs import (
    AuthenticatorSelectionCriteria,
    PublicKeyCredentialDescriptor,
    ResidentKeyRequirement,
    UserVerificationRequirement,
)

bp = Blueprint("auth", __name__)

RP_NAME = "SEONGEUN J. Portfolio"
COOKIE_NAME = "pk_sid"
SESSION_DAYS = 7
CHALLENGE_MINUTES = 5
USERNAME_RE = re.compile(r"^[a-z0-9_]{3,20}$")

# 새 계정을 만들면 넣어 주는 가상의 비공개 자료 (실제 개인정보 아님)
SEED_ITEMS = [
    ("준비 중인 프로젝트 메모", "SEOUL GUARDIANS 2차 발표 전까지 ERD 정규화와 경기 일정 API 응답 형식을 정리한다. (가상의 메모)"),
    ("관심 분야 정리", "네트워크 구축·운영, 보안 관제 자동화, 클라우드 인프라. 직무별로 필요한 자격과 실습을 표로 정리 중. (가상의 메모)"),
    ("주간 회고", "이번 주: VLAN 실습 2회, 패스키 인증 구현. 다음 주: 라우팅 프로토콜 복습, 포트폴리오 문구 다듬기. (가상의 메모)"),
]

SCHEMA = """
CREATE TABLE IF NOT EXISTS pk_users (
    id          BIGSERIAL PRIMARY KEY,
    username    TEXT NOT NULL UNIQUE,
    user_handle BYTEA NOT NULL UNIQUE,            -- WebAuthn user.id (무작위 32바이트, 개인정보 아님)
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS pk_credentials (
    id            BIGSERIAL PRIMARY KEY,
    user_id       BIGINT NOT NULL REFERENCES pk_users(id) ON DELETE CASCADE,
    credential_id BYTEA NOT NULL UNIQUE,          -- 자격 증명 ID (공개 메타데이터)
    public_key    BYTEA NOT NULL,                 -- COSE 공개키. 개인키는 저장하지 않는다
    sign_count    BIGINT NOT NULL DEFAULT 0,
    transports    TEXT,
    name          TEXT NOT NULL,                  -- 사람이 알아볼 수 있는 이름
    device_type   TEXT,
    backed_up     BOOLEAN,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    last_used_at  TIMESTAMPTZ
);
CREATE TABLE IF NOT EXISTS pk_challenges (
    id          TEXT PRIMARY KEY,                 -- 클라이언트에 돌려주는 무작위 식별자
    challenge   BYTEA NOT NULL,
    purpose     TEXT NOT NULL CHECK (purpose IN ('register', 'add', 'login')),
    user_id     BIGINT REFERENCES pk_users(id) ON DELETE CASCADE,
    username    TEXT,
    user_handle BYTEA,
    passkey_name TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    expires_at  TIMESTAMPTZ NOT NULL,
    used_at     TIMESTAMPTZ
);
CREATE TABLE IF NOT EXISTS pk_sessions (
    token_hash  TEXT PRIMARY KEY,                 -- 쿠키 토큰의 SHA-256. 토큰 원문은 저장하지 않는다
    user_id     BIGINT NOT NULL REFERENCES pk_users(id) ON DELETE CASCADE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    expires_at  TIMESTAMPTZ NOT NULL
);
CREATE TABLE IF NOT EXISTS pk_private_items (
    id          BIGSERIAL PRIMARY KEY,
    user_id     BIGINT NOT NULL REFERENCES pk_users(id) ON DELETE CASCADE,
    title       TEXT NOT NULL,
    body        TEXT NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS pk_credentials_user ON pk_credentials(user_id);
CREATE INDEX IF NOT EXISTS pk_items_user ON pk_private_items(user_id);
"""


# ----------------------------------------------------------------------------
# 설정
# ----------------------------------------------------------------------------

def rp_id():
    return os.environ.get("RP_ID") or os.environ.get("RENDER_EXTERNAL_HOSTNAME") or "localhost"


def allowed_origins():
    env = os.environ.get("ORIGIN")
    if env:
        return [o.strip() for o in env.split(",") if o.strip()]
    rid = rp_id()
    if rid == "localhost":
        # 개발 중에는 localhost만 예외로 http를 허용한다
        host = request.host  # 예: localhost:5055
        return [f"http://{host}", f"https://{host}"]
    return [f"https://{rid}"]


def cookie_secure():
    return rp_id() != "localhost"


def db_url():
    url = (os.environ.get("DATABASE_URL") or "").strip().strip('"').strip("'")
    return url or None


def now():
    return datetime.now(timezone.utc)


# ----------------------------------------------------------------------------
# DB
# ----------------------------------------------------------------------------

_schema_ready = False


def get_db():
    if "pk_db" not in g:
        import psycopg
        from psycopg.rows import dict_row
        g.pk_db = psycopg.connect(db_url(), row_factory=dict_row, autocommit=False, connect_timeout=10)
    return g.pk_db


@bp.teardown_app_request
def close_db(exc):
    conn = g.pop("pk_db", None)
    if conn is not None:
        try:
            if exc is None:
                conn.commit()
            else:
                conn.rollback()
        finally:
            conn.close()


def ensure_schema():
    global _schema_ready
    if _schema_ready:
        return
    conn = get_db()
    conn.execute(SCHEMA)
    # 오래된 챌린지와 만료된 세션 정리
    conn.execute("DELETE FROM pk_challenges WHERE expires_at < now() - interval '1 day'")
    conn.execute("DELETE FROM pk_sessions WHERE expires_at < now()")
    conn.commit()
    _schema_ready = True


def q(sql, params=(), one=False):
    cur = get_db().execute(sql, params)
    if cur.description is None:
        return None
    return cur.fetchone() if one else cur.fetchall()


# ----------------------------------------------------------------------------
# 공통 응답 · 보호 장치
# ----------------------------------------------------------------------------

def err(status, message, code=None):
    resp = jsonify({"ok": False, "error": code or "error", "message": message})
    resp.status_code = status
    resp.headers["Cache-Control"] = "no-store"
    return resp


def ok(payload=None, status=200):
    body = {"ok": True}
    body.update(payload or {})
    resp = jsonify(body)
    resp.status_code = status
    resp.headers["Cache-Control"] = "no-store"
    return resp


def needs_db(view):
    @wraps(view)
    def wrapper(*a, **kw):
        if not db_url():
            if request.path.startswith(("/auth/", "/api/")):
                return err(503, "인증 저장소가 아직 연결되지 않았습니다.", "auth_unavailable")
            return render_template("auth_unavailable.html"), 503
        ensure_schema()
        return view(*a, **kw)
    return wrapper


def same_origin_only(view):
    """상태를 바꾸는 요청은 우리 출처에서 온 JSON만 받는다 (CSRF 완화)."""
    @wraps(view)
    def wrapper(*a, **kw):
        origin = request.headers.get("Origin")
        if origin and origin not in allowed_origins():
            return err(403, "허용되지 않은 출처의 요청입니다.", "bad_origin")
        if request.method in ("POST", "DELETE") and request.content_length and not request.is_json:
            return err(415, "JSON 요청만 받습니다.", "json_only")
        return view(*a, **kw)
    return wrapper


def hash_token(token):
    return hashlib.sha256(token.encode()).hexdigest()


def current_user():
    """쿠키의 세션 토큰으로 사용자 조회. 없거나 만료·로그아웃되었으면 None."""
    if "pk_user" in g:
        return g.pk_user
    token = request.cookies.get(COOKIE_NAME)
    user = None
    if token and db_url():
        ensure_schema()
        user = q(
            """SELECT u.id, u.username FROM pk_sessions s JOIN pk_users u ON u.id = s.user_id
               WHERE s.token_hash = %s AND s.expires_at > now()""",
            (hash_token(token),), one=True)
    g.pk_user = user
    return user


def login_required_api(view):
    @wraps(view)
    def wrapper(*a, **kw):
        if not current_user():
            return err(401, "로그인이 필요합니다. 패스키로 로그인해 주세요.", "unauthenticated")
        return view(*a, **kw)
    return wrapper


def start_session(resp, user_id):
    token = secrets.token_urlsafe(32)
    q("INSERT INTO pk_sessions (token_hash, user_id, expires_at) VALUES (%s, %s, %s)",
      (hash_token(token), user_id, now() + timedelta(days=SESSION_DAYS)))
    resp.set_cookie(COOKIE_NAME, token, max_age=SESSION_DAYS * 86400, httponly=True,
                    secure=cookie_secure(), samesite="Lax", path="/")
    return resp


def new_challenge(purpose, **fields):
    cid = secrets.token_urlsafe(24)
    challenge = secrets.token_bytes(32)
    q("""INSERT INTO pk_challenges (id, challenge, purpose, user_id, username, user_handle, passkey_name, expires_at)
         VALUES (%s, %s, %s, %s, %s, %s, %s, %s)""",
      (cid, challenge, purpose, fields.get("user_id"), fields.get("username"),
       fields.get("user_handle"), fields.get("passkey_name"), now() + timedelta(minutes=CHALLENGE_MINUTES)))
    return cid, challenge


def consume_challenge(cid, purpose):
    """챌린지를 한 번만 쓸 수 있게 '사용됨'으로 바꾸면서 꺼낸다. 이미 썼거나 만료면 None."""
    if not isinstance(cid, str) or not cid:
        return None
    return q("""UPDATE pk_challenges SET used_at = now()
                WHERE id = %s AND purpose = %s AND used_at IS NULL AND expires_at > now()
                RETURNING challenge, user_id, username, user_handle, passkey_name""",
             (cid, purpose), one=True)


def clean_name(raw, fallback):
    name = (raw or "").strip()[:40]
    return name or fallback


def body():
    data = request.get_json(silent=True)
    return data if isinstance(data, dict) else {}


def passkey_row(r):
    return {
        "id": r["id"],
        "name": r["name"],
        "created_at": r["created_at"].isoformat(),
        "last_used_at": r["last_used_at"].isoformat() if r["last_used_at"] else None,
        "backed_up": r["backed_up"],
    }


# ----------------------------------------------------------------------------
# 화면
# ----------------------------------------------------------------------------

@bp.route("/login")
@needs_db
def login_page():
    if current_user():
        return redirect("/private")
    resp = make_response(render_template("login.html"))
    resp.headers["Cache-Control"] = "no-store"
    return resp


@bp.route("/private")
@needs_db
def private_page():
    user = current_user()
    if not user:
        # 비공개 내용은 HTML에 아예 넣지 않고 로그인 화면으로 보낸다
        return redirect("/login?next=/private", code=302)
    items = q("SELECT id, title, body, created_at FROM pk_private_items WHERE user_id = %s ORDER BY id", (user["id"],))
    keys = q("SELECT * FROM pk_credentials WHERE user_id = %s ORDER BY id", (user["id"],))
    resp = make_response(render_template("private.html", user=user, items=items,
                                         passkeys=[passkey_row(k) for k in keys]))
    resp.headers["Cache-Control"] = "no-store"
    return resp


# ----------------------------------------------------------------------------
# 등록 (새 계정)
# ----------------------------------------------------------------------------

@bp.route("/auth/register/options", methods=["POST"])
@needs_db
@same_origin_only
def register_options():
    data = body()
    username = (data.get("username") or "").strip().lower()
    if not USERNAME_RE.match(username):
        return err(400, "아이디는 영문 소문자·숫자·밑줄로 3~20자여야 합니다.", "bad_username")
    if q("SELECT 1 FROM pk_users WHERE username = %s", (username,), one=True):
        return err(409, "이미 있는 아이디입니다. 다른 아이디를 골라 주세요.", "username_taken")
    passkey_name = clean_name(data.get("passkey_name"), "첫 번째 패스키")
    handle = secrets.token_bytes(32)
    cid, challenge = new_challenge("register", username=username, user_handle=handle, passkey_name=passkey_name)
    options = generate_registration_options(
        rp_id=rp_id(), rp_name=RP_NAME, user_name=username, user_id=handle, user_display_name=username,
        challenge=challenge,
        authenticator_selection=AuthenticatorSelectionCriteria(
            resident_key=ResidentKeyRequirement.REQUIRED,
            user_verification=UserVerificationRequirement.PREFERRED),
    )
    return ok({"challenge_id": cid, "options": json.loads(options_to_json(options))})


@bp.route("/auth/register/verify", methods=["POST"])
@needs_db
@same_origin_only
def register_verify():
    data = body()
    row = consume_challenge(data.get("challenge_id"), "register")
    if not row:
        return err(400, "만료되었거나 이미 사용한 챌린지입니다. 처음부터 다시 시도해 주세요.", "bad_challenge")
    try:
        v = verify_registration_response(
            credential=data.get("credential"), expected_challenge=row["challenge"],
            expected_rp_id=rp_id(), expected_origin=allowed_origins())
    except Exception as e:  # 검증 실패: 아무것도 저장하지 않는다
        current_app.logger.info("register verify failed: %s", type(e).__name__)
        return err(400, "패스키 검증에 실패했습니다.", "verification_failed")

    user = q("""INSERT INTO pk_users (username, user_handle) VALUES (%s, %s)
                ON CONFLICT (username) DO NOTHING RETURNING id, username""",
             (row["username"], row["user_handle"]), one=True)
    if not user:
        return err(409, "이미 있는 아이디입니다.", "username_taken")
    transports = ",".join((data.get("credential") or {}).get("response", {}).get("transports") or [])
    q("""INSERT INTO pk_credentials (user_id, credential_id, public_key, sign_count, transports, name, device_type, backed_up)
         VALUES (%s, %s, %s, %s, %s, %s, %s, %s)""",
      (user["id"], v.credential_id, v.credential_public_key, v.sign_count, transports or None,
       row["passkey_name"], v.credential_device_type.value, v.credential_backed_up))
    for title, text in SEED_ITEMS:
        q("INSERT INTO pk_private_items (user_id, title, body) VALUES (%s, %s, %s)", (user["id"], title, text))
    resp = ok({"username": user["username"], "stored": {
        "credential_id": bytes_to_base64url(v.credential_id),
        "public_key_cose_bytes": len(v.credential_public_key),
        "sign_count": v.sign_count, "name": row["passkey_name"]}}, status=201)
    return start_session(resp, user["id"])


# ----------------------------------------------------------------------------
# 패스키 추가 (로그인한 사용자)
# ----------------------------------------------------------------------------

@bp.route("/auth/passkeys/options", methods=["POST"])
@needs_db
@same_origin_only
@login_required_api
def add_options():
    user = current_user()
    urow = q("SELECT user_handle FROM pk_users WHERE id = %s", (user["id"],), one=True)
    existing = q("SELECT credential_id, transports FROM pk_credentials WHERE user_id = %s", (user["id"],))
    name = clean_name(body().get("passkey_name"), f"패스키 {len(existing) + 1}")
    cid, challenge = new_challenge("add", user_id=user["id"], passkey_name=name)
    options = generate_registration_options(
        rp_id=rp_id(), rp_name=RP_NAME, user_name=user["username"], user_id=bytes(urow["user_handle"]),
        user_display_name=user["username"], challenge=challenge,
        authenticator_selection=AuthenticatorSelectionCriteria(
            resident_key=ResidentKeyRequirement.REQUIRED,
            user_verification=UserVerificationRequirement.PREFERRED),
        # 이미 등록된 패스키가 있는 인증기에는 같은 계정 패스키를 또 만들지 않게 한다
        exclude_credentials=[PublicKeyCredentialDescriptor(id=bytes(c["credential_id"])) for c in existing],
    )
    return ok({"challenge_id": cid, "options": json.loads(options_to_json(options))})


@bp.route("/auth/passkeys/verify", methods=["POST"])
@needs_db
@same_origin_only
@login_required_api
def add_verify():
    user = current_user()
    data = body()
    row = consume_challenge(data.get("challenge_id"), "add")
    if not row or row["user_id"] != user["id"]:
        return err(400, "만료되었거나 이미 사용한 챌린지입니다.", "bad_challenge")
    try:
        v = verify_registration_response(
            credential=data.get("credential"), expected_challenge=row["challenge"],
            expected_rp_id=rp_id(), expected_origin=allowed_origins())
    except Exception as e:
        current_app.logger.info("add verify failed: %s", type(e).__name__)
        return err(400, "패스키 검증에 실패했습니다.", "verification_failed")
    if q("SELECT 1 FROM pk_credentials WHERE credential_id = %s", (v.credential_id,), one=True):
        return err(409, "이미 등록된 패스키입니다.", "duplicate_credential")
    transports = ",".join((data.get("credential") or {}).get("response", {}).get("transports") or [])
    new = q("""INSERT INTO pk_credentials (user_id, credential_id, public_key, sign_count, transports, name, device_type, backed_up)
               VALUES (%s, %s, %s, %s, %s, %s, %s, %s) RETURNING *""",
            (user["id"], v.credential_id, v.credential_public_key, v.sign_count, transports or None,
             row["passkey_name"], v.credential_device_type.value, v.credential_backed_up), one=True)
    return ok({"passkey": passkey_row(new)}, status=201)


# ----------------------------------------------------------------------------
# 로그인 · 로그아웃
# ----------------------------------------------------------------------------

@bp.route("/auth/login/options", methods=["POST"])
@needs_db
@same_origin_only
def login_options():
    # 아이디를 묻지 않는다 (discoverable credential). 인증기가 이 사이트의 패스키를 골라 준다
    cid, challenge = new_challenge("login")
    options = generate_authentication_options(
        rp_id=rp_id(), challenge=challenge, user_verification=UserVerificationRequirement.PREFERRED)
    return ok({"challenge_id": cid, "options": json.loads(options_to_json(options))})


@bp.route("/auth/login/verify", methods=["POST"])
@needs_db
@same_origin_only
def login_verify():
    data = body()
    row = consume_challenge(data.get("challenge_id"), "login")
    if not row:
        return err(400, "만료되었거나 이미 사용한 챌린지입니다. 다시 로그인해 주세요.", "bad_challenge")
    cred = data.get("credential") or {}
    try:
        raw_id = base64url_to_bytes(cred.get("rawId") or cred.get("id") or "")
    except Exception:
        return err(400, "잘못된 요청입니다.", "bad_request")
    stored = q("SELECT * FROM pk_credentials WHERE credential_id = %s", (raw_id,), one=True)
    if not stored:
        return err(401, "등록되지 않았거나 삭제된 패스키입니다.", "unknown_credential")
    try:
        v = verify_authentication_response(
            credential=cred, expected_challenge=row["challenge"], expected_rp_id=rp_id(),
            expected_origin=allowed_origins(), credential_public_key=bytes(stored["public_key"]),
            credential_current_sign_count=stored["sign_count"])
    except Exception as e:
        current_app.logger.info("login verify failed: %s", type(e).__name__)
        return err(401, "서명 검증에 실패했습니다.", "verification_failed")
    q("UPDATE pk_credentials SET sign_count = %s, last_used_at = now() WHERE id = %s",
      (v.new_sign_count, stored["id"]))
    user = q("SELECT id, username FROM pk_users WHERE id = %s", (stored["user_id"],), one=True)
    resp = ok({"username": user["username"], "passkey": stored["name"]})
    return start_session(resp, user["id"])


@bp.route("/auth/logout", methods=["POST"])
@needs_db
@same_origin_only
def logout():
    token = request.cookies.get(COOKIE_NAME)
    if token:
        q("DELETE FROM pk_sessions WHERE token_hash = %s", (hash_token(token),))
    resp = ok({"logged_out": True})
    resp.delete_cookie(COOKIE_NAME, path="/", secure=cookie_secure(), httponly=True, samesite="Lax")
    return resp


@bp.route("/auth/me")
@needs_db
def me():
    user = current_user()
    if not user:
        return err(401, "로그인이 필요합니다.", "unauthenticated")
    return ok({"username": user["username"]})


# ----------------------------------------------------------------------------
# 패스키 목록 · 삭제
# ----------------------------------------------------------------------------

@bp.route("/api/passkeys")
@needs_db
@login_required_api
def list_passkeys():
    rows = q("SELECT * FROM pk_credentials WHERE user_id = %s ORDER BY id", (current_user()["id"],))
    return ok({"passkeys": [passkey_row(r) for r in rows]})


@bp.route("/api/passkeys/<int:pid>", methods=["DELETE"])
@needs_db
@same_origin_only
@login_required_api
def delete_passkey(pid):
    uid = current_user()["id"]
    target = q("SELECT id FROM pk_credentials WHERE id = %s AND user_id = %s", (pid, uid), one=True)
    if not target:
        return err(404, "패스키를 찾을 수 없습니다.", "not_found")
    count = q("SELECT count(*) AS n FROM pk_credentials WHERE user_id = %s", (uid,), one=True)["n"]
    if count <= 1:
        # 마지막 패스키를 지우면 아무도 이 계정에 들어갈 수 없게 되므로 막는다
        return err(409, "마지막 패스키는 삭제할 수 없습니다. 다른 패스키를 먼저 추가해 주세요.", "last_passkey")
    q("DELETE FROM pk_credentials WHERE id = %s AND user_id = %s", (pid, uid))
    return ok({"deleted": pid, "remaining": count - 1})


# ----------------------------------------------------------------------------
# 비공개 자료 (항상 세션 사용자 것만)
# ----------------------------------------------------------------------------

def item_row(r):
    return {"id": r["id"], "title": r["title"], "body": r["body"], "created_at": r["created_at"].isoformat()}


@bp.route("/api/private/items", methods=["GET", "POST"])
@needs_db
@same_origin_only
@login_required_api
def private_items():
    uid = current_user()["id"]  # 주소·본문의 user_id, username 등은 일부러 읽지 않는다
    if request.method == "POST":
        data = body()
        title = (data.get("title") or "").strip()[:60]
        text = (data.get("body") or "").strip()[:500]
        if not title or not text:
            return err(400, "제목과 내용을 모두 적어 주세요.", "bad_request")
        r = q("INSERT INTO pk_private_items (user_id, title, body) VALUES (%s, %s, %s) RETURNING *",
              (uid, title, text), one=True)
        return ok({"item": item_row(r)}, status=201)
    rows = q("SELECT * FROM pk_private_items WHERE user_id = %s ORDER BY id", (uid,))
    return ok({"owner": current_user()["username"], "count": len(rows), "items": [item_row(r) for r in rows]})


@bp.route("/api/private/items/<int:item_id>", methods=["GET", "DELETE"])
@needs_db
@same_origin_only
@login_required_api
def private_item(item_id):
    uid = current_user()["id"]
    r = q("SELECT * FROM pk_private_items WHERE id = %s AND user_id = %s", (item_id, uid), one=True)
    if not r:
        # 남의 자료인지 없는 자료인지 구분하지 않고 같은 응답을 준다
        return err(404, "자료를 찾을 수 없습니다.", "not_found")
    if request.method == "DELETE":
        q("DELETE FROM pk_private_items WHERE id = %s AND user_id = %s", (item_id, uid))
        return ok({"deleted": item_id})
    return ok({"item": item_row(r)})
