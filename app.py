from flask import Flask, render_template, abort, request
import random
from pathlib import Path

app = Flask(__name__)

# CONNECTED. 메인 화면
@app.route("/")
def home():
    return render_template("index.html")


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