from flask import Flask, render_template, abort, request, redirect, send_from_directory
import os
import random
from pathlib import Path

app = Flask(__name__)
app.json.ensure_ascii = False  # 응답 JSON의 한글을 그대로 보여 준다

# 과제 8 · 패스키 인증과 비공개 영역 (auth.py)
from auth import bp as auth_bp
app.register_blueprint(auth_bp)


# ==========================================================
# 화면에 보여 줄 목록 — 여기만 고치면 페이지가 바뀝니다.
#   status: "live" → 카드가 링크로 열림
#           "wip"  → '진행 중' 표시, 링크 없음 (끝나면 live + url)
#   url이 http로 시작하면 새 탭으로 열립니다.
#   icon: "arch"(구성도) · "chart"(막대) · "grid"(표) · "diary"(다이어리) · "lock"(자물쇠)
# ==========================================================

LINKS = {
    "github": "https://github.com/seongeun-j",
    "source": "https://github.com/seongeun-j/portfolio",
    "notion_network": "https://app.notion.com/p/41cd529035978000bfbfdc664273dcc6?v=f28d5290359782ac8e7c88fafeacc88b&source=copy_link",
    "notion_data": "https://app.notion.com/p/3f6d5290359780969a9bd3ae6b2c3f07?v=dd9d5290359782af833c086506d78a9b&source=copy_link",
    "email": "tjddms898@gmail.com",
}

# 첫 화면 'Selected Projects' 3개
#   image: 카드 썸네일 (없으면 icon 그림), links: 카드 아래 버튼 [(이름, 주소)]
#   링크가 확정되지 않은 프로젝트는 links를 비워 두면 '진행 중'으로 표시됩니다. (허위 링크 금지)
FEATURED = [
    {"title": "SEOUL GUARDIANS", "category": "팀 프로젝트 · 6인",
     "summary": "프로야구 구단 통합 운영 시스템",
     "chips": ["역할 · PM · DB 설계"], "stack": "",
     "image": "", "image_alt": "", "icon": "arch",
     "status": "wip", "links": []},
    {"title": "수상한 낚시터", "category": "개인 프로젝트 · 브라우저 게임",
     "summary": "물고기를 강화하고 팔아 도감을 채우는 웹 게임",
     "chips": ["진행 상황 자동 저장"], "stack": "HTML · CSS · JavaScript",
     "image": "/static/images/projects/fishing-game.jpg",
     "image_alt": "수상한 낚시터 게임 화면: 바다 위의 물고기와 강화 단계",
     "image_pos": "center",
     "icon": "chart", "status": "live",
     "links": [("플레이하기", "/projects/fishing/"),
               ("GitHub", "https://github.com/seongeun-j/fishing-game")]},
    {"title": "Plan-Do-See 다이어리", "category": "개인 프로젝트 · 웹 서비스",
     "summary": "계획 · 실행 · 돌아보기를 서버 DB에 기록하는 다이어리",
     "chips": ["로그인 · 사용자별 접근 제어"], "stack": "Node.js · Express · PostgreSQL",
     "image": "/static/images/projects/plan-do-see.jpg",
     "image_alt": "Plan-Do-See 다이어리의 오늘 화면: 주간 날짜, 요약 카드, 오늘 할 일 목록",
     "icon": "diary", "status": "live",
     "links": [("GitHub", "https://github.com/seongeun-j/Plan-Do-See")]},
]

# '전체 프로젝트 보기'를 누르면 펼쳐지는 목록
ARCHIVE = [
    {"title": "TRUST OPS", "stack": "데이터 · 개발 · 회귀 테스트 139개 통과", "url": "", "status": "wip"},
    {"title": "TECH STUDIO", "stack": "웹 개발 · 제출 완료", "url": "", "status": "wip"},
    {"title": "Linux · Docker / Zero Trust", "stack": "인프라 · 자동화 실습", "url": "", "status": "wip"},
    {"title": "공공데이터 · 머신러닝", "stack": "데이터 수집 · 분석 · 시각화", "url": "", "status": "wip"},
    {"title": "미니어처 마을", "stack": "콘텐츠 · 디자인", "url": "", "status": "wip"},
    {"title": "WebAuthn 패스키 인증", "stack": "인증 · 접근 통제 · 과제 8", "url": "/login", "status": "live"},
    {"title": "자기소개 웹사이트", "stack": "Flask · HTML · CSS · JS · 접근성", "url": LINKS["source"], "status": "live"},
    {"title": "Form 실습", "stack": "Flask · 입력과 결과", "url": "/practice/form", "status": "live"},
    {"title": "Daegle", "stack": "검색 화면 UI", "url": "/practice/daegle", "status": "live"},
    {"title": "짱구의 놀이터", "stack": "JavaScript · 미니게임", "url": "/practice/shinchan", "status": "live"},
    {"title": "커피수혈 카페", "stack": "HTML · CSS · 메뉴판", "url": "/practice/cafe", "status": "live"},
    {"title": "다크소울", "stack": "HTML · CSS · 게임 소개", "url": "/practice/souls", "status": "live"},
    {"title": "성심당", "stack": "HTML · CSS · 베이커리", "url": "/practice/bakery", "status": "live"},
]


# 낚시 게임: 저장소의 게임 파일을 그대로 제공 (static/projects/fishing)
@app.route("/projects/fishing")
def fishing_redirect():
    return redirect("/projects/fishing/", code=301)


@app.route("/projects/fishing/")
@app.route("/projects/fishing/<path:filename>")
def fishing_game(filename="index.html"):
    return send_from_directory(os.path.join(app.static_folder, "projects", "fishing"), filename)


# 메인 화면
@app.route("/")
def home():
    return render_template("index.html", links=LINKS, featured=FEATURED, archive=ARCHIVE)


# 웹 실습 결과물 6개
practice_pages = {
    "shinchan": "shinchan.html",
    "form": "form.html",
    "cafe": "cafe.html",
    "souls": "souls.html",
    "bakery": "bakery.html",
    "daegle": "daegle.html",
}


@app.route("/practice/<name>")
def practice(name):
    template = practice_pages.get(name)

    if template is None:
        abort(404)

    return render_template(template)

@app.route("/FormSubmit", methods=["POST"])
def form_submit():
    name = request.form.get("name", "").strip()
    return render_template("form.html", name=name)

# 행운의 숫자 뽑기
@app.route("/LuckyNumber", methods=["POST"])
def lucky_number():
    start = request.form.get("startNumber", type=int)
    end = request.form.get("endNumber", type=int)

    if start is None or end is None:
        return render_template("form.html", error="숫자를 입력해 주세요.")

    if start > end:
        start, end = end, start

    result = random.randint(start, end)
    return render_template("form.html", resultNumber=result)


# 사진 검색
@app.route("/ImageSearch", methods=["POST"])
def image_search():
    filename = request.form.get("imagePath", "").strip()
    image_folder = Path(app.static_folder) / "images"

    # images 폴더 안의 이미지 파일만 검색
    allowed = {".jpg", ".jpeg", ".png", ".gif", ".webp"}
    if (
        filename
        and Path(filename).name == filename
        and Path(filename).suffix.lower() in allowed
        and (image_folder / filename).is_file()
    ):
        return render_template("form.html", resultImage=filename)

    return render_template("form.html", error="해당 사진을 찾을 수 없습니다.")

if __name__ == "__main__":
    app.run(debug=True)