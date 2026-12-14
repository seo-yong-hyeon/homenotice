# 컴알림 앱 아이콘 만들기: 하늘색→핑크 바탕에 흰 'C' 고리, 그 안에 종, C 가 열린 자리에 '새 글' 점.
# 소개 사이트(apps/web)와 같은 색 조합. 색이나 모양을 바꾸면 이 파일을 고치고 다시 실행한다.
#   python apps/mobile/scripts/make-icons.py
# 만드는 파일: apps/mobile/assets/images/*.png, apps/web/app/icon.png, apps/web/app/apple-icon.png
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[3]
IMG = ROOT / "apps/mobile/assets/images"
WEB = ROOT / "apps/web/app"

SKY = (79, 179, 234)      # #4fb3ea
PINK = (255, 141, 179)    # #ff8db3
DOT = (255, 79, 138)      # 새 글 점
WHITE = (255, 255, 255)
SS = 4                    # 4배로 그린 뒤 줄여서 가장자리를 부드럽게


def gradient(size):
    """왼쪽 위 하늘색 → 오른쪽 아래 핑크"""
    small = 256
    g = Image.new("RGB", (small, small))
    px = g.load()
    for y in range(small):
        for x in range(small):
            t = (x + y) / (2 * (small - 1))
            t = t * t * (3 - 2 * t)  # 부드럽게
            lift = 0.22 * (4 * t * (1 - t))  # 가운데가 탁해지지 않게 살짝 밝힘
            px[x, y] = tuple(round((a + (b - a) * t) * (1 - lift) + 255 * lift) for a, b in zip(SKY, PINK))
    return g.resize((size, size), Image.BICUBIC).convert("RGBA")


def bell_layer(size, scale, color=WHITE, dot=True):
    """투명 바탕에 종. scale 은 캔버스 대비 종 크기(0~1)."""
    S = size * SS
    im = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    u = S * scale            # 종 한 변 크기
    ox = (S - u) / 2         # 왼쪽 위 기준점
    oy = (S - u) / 2

    def P(x, y):             # 0~1 좌표 → 픽셀
        return (ox + x * u, oy + y * u)

    def circle(cx, cy, r, fill):
        x, y = P(cx, cy)
        d.ellipse([x - r * u, y - r * u, x + r * u, y + r * u], fill=fill)

    # 꼭지
    circle(0.5, 0.08, 0.075, color)
    # 둥근 윗부분 + 몸통(아래로 갈수록 살짝 벌어짐)
    circle(0.5, 0.40, 0.30, color)
    d.polygon([P(0.20, 0.40), P(0.80, 0.40), P(0.86, 0.78), P(0.14, 0.78)], fill=color)
    # 아랫단(테)
    x0, y0 = P(0.04, 0.74)
    x1, y1 = P(0.96, 0.86)
    d.rounded_rectangle([x0, y0, x1, y1], radius=0.06 * u, fill=color)
    # 추
    circle(0.5, 0.95, 0.10, color)
    if dot:
        # 새 글 점(흰 테두리)
        circle(0.86, 0.14, 0.17, WHITE)
        circle(0.86, 0.14, 0.125, DOT)
    return im.resize((size, size), Image.LANCZOS)


def c_bell_layer(size, scale, color=WHITE, dot=True):
    """투명 바탕에 'C' 고리와 그 안의 종. scale 은 캔버스 대비 C 지름(0~1)."""
    S = size * SS
    im = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    cx = cy = S / 2
    R = S * scale / 2          # C 바깥 반지름
    w = R * 0.30               # C 두께
    r_mid = R - w / 2
    # C: 오른쪽이 열린 고리 (PIL 각도: 0=3시, 시계 방향)
    gap = 52                   # 열린 각도의 절반
    d.arc([cx - R, cy - R, cx + R, cy + R], start=gap, end=360 - gap, fill=color, width=round(w))
    # 끝을 둥글게
    import math
    for ang in (gap, -gap):
        x = cx + r_mid * math.cos(math.radians(ang))
        y = cy + r_mid * math.sin(math.radians(ang))
        d.ellipse([x - w / 2, y - w / 2, x + w / 2, y + w / 2], fill=color)
    # 가운데 종(점 없이)
    bell = bell_layer(S, scale * 0.50, color=color, dot=False)
    im.alpha_composite(bell, (round(S * scale * 0.02), round(-S * scale * 0.01)))
    if dot:
        # C 가 열린 위쪽 끝 바깥에 '새 글' 점
        ang = -gap + 6
        x = cx + (R + w * 0.15) * math.cos(math.radians(ang)) + w * 0.25
        y = cy + (R + w * 0.15) * math.sin(math.radians(ang)) - w * 0.1
        rr = w * 0.78
        d.ellipse([x - rr, y - rr, x + rr, y + rr], fill=WHITE)
        rr = w * 0.56
        d.ellipse([x - rr, y - rr, x + rr, y + rr], fill=DOT)
    return im.resize((size, size), Image.LANCZOS)


def save(im, path):
    path.parent.mkdir(parents=True, exist_ok=True)
    im.save(path, optimize=True)
    print("만듦:", path.relative_to(ROOT), im.size)


def full_icon(size):
    bg = gradient(size)
    bg.alpha_composite(c_bell_layer(size, 0.58))
    return bg


save(full_icon(1024), IMG / "icon.png")
save(gradient(512), IMG / "android-icon-background.png")
# 안드로이드 적응형 아이콘: 가운데 66% 안전 구역 안에 들어가게
save(c_bell_layer(512, 0.54), IMG / "android-icon-foreground.png")
mono = c_bell_layer(432, 0.54, dot=False)
save(mono, IMG / "android-icon-monochrome.png")
save(c_bell_layer(512, 0.70, dot=False), IMG / "splash-icon.png")
save(full_icon(48), IMG / "favicon.png")
# 웹 사이트 탭 아이콘(Next.js 가 app/icon.png 를 자동으로 씀)
save(full_icon(512), WEB / "icon.png")
save(full_icon(180), WEB / "apple-icon.png")
