"""
晚安故事 · 本地生成 PNG 绘本插图 + 入库

一条龙完成：
  1. 清理旧数据（旧 SVG 文件 + 旧故事 DB 记录）
  2. 用 Pillow 生成"绘本风"PNG 插图（夜空渐变背景 + 大 emoji + 页码标签）
  3. 直连 MySQL 写入 story + story_page 表

用法：
  python scripts/generate_picture_stories.py           # 交互式，删除前会确认
  python scripts/generate_picture_stories.py --force    # 跳过确认，直接执行

设计要点：
  - PNG 格式让 React Native <Image> 能直接渲染（SVG 它不支持）
  - 不调后端 /stories/generate（那个会触发 SVG 占位图），改为 Python 直写 DB + 磁盘
  - 后端 ImageController 已支持 .png，无需改后端代码
  - 文件名用 uuid4().hex + ".png"，与现有无横线 UUID 风格一致
"""

import os
import sys
import uuid
import glob
import argparse

# ---------- 依赖检测 ----------
try:
    import pymysql
except ImportError:
    print("[错误] 未安装 pymysql，请运行: pip install pymysql")
    sys.exit(1)

try:
    from PIL import Image, ImageDraw, ImageFont, ImageFilter
except ImportError:
    print("[错误] 未安装 Pillow，请运行: pip install pillow")
    sys.exit(1)

from story_texts import STORIES

# ============ 配置 ============
# MySQL（来自 backend/.env）
DB_CONFIG = {
    "host": "localhost",
    "port": 3306,
    "user": "root",
    "password": "ollie123",
    "database": "bedtime_db",
    "charset": "utf8mb4",
}

# 图片落盘目录（后端 ImageController 从这里读）
IMAGES_DIR = r"D:\bedtime-stories\backend\storage\images"

# 图片 URL 前缀（DB 里存这个 + 文件名；ImageController 路由 /images/{fileName}）
IMAGE_URL_PREFIX = "/images"

# 插图尺寸
IMG_W, IMG_H = 800, 600

# Windows 中文字体（微软雅黑）
FONT_PATH = r"C:\Windows\Fonts\msyh.ttc"

# 夜空渐变配色（复用后端 PlaceholderImageServiceImpl 的 GRADIENTS）
GRADIENTS = [
    ((43, 43, 92), (124, 108, 255)),    # 深紫
    ((26, 58, 92), (92, 156, 255)),     # 深蓝
    ((58, 26, 92), (207, 108, 255)),    # 梦幻紫
    ((26, 92, 74), (92, 255, 160)),     # 森林
    ((92, 58, 26), (255, 174, 108)),    # 暖橙
    ((74, 26, 58), (255, 108, 168)),    # 玫瑰
]


# ============ PNG 插图生成 ============
def _load_font(size):
    """加载中文字体，失败则返回 None（用默认位图字体）"""
    try:
        return ImageFont.truetype(FONT_PATH, size)
    except Exception:
        return ImageFont.load_default()


def _draw_vertical_gradient(draw, w, h, color_top, color_bottom):
    """画垂直渐变背景"""
    for y in range(h):
        ratio = y / (h - 1)
        r = int(color_top[0] + (color_bottom[0] - color_top[0]) * ratio)
        g = int(color_top[1] + (color_bottom[1] - color_top[1]) * ratio)
        b = int(color_top[2] + (color_bottom[2] - color_top[2]) * ratio)
        draw.line([(0, y), (w, y)], fill=(r, g, b))


def _draw_starfield(draw, w, h, count=40):
    """在背景上撒一些小星星点缀"""
    import random
    random.seed(42)  # 固定种子，保证可复现
    for _ in range(count):
        x = random.randint(0, w)
        y = random.randint(0, int(h * 0.6))
        size = random.choice([1, 1, 1, 2, 2, 3])
        brightness = random.randint(180, 255)
        draw.ellipse([x - size, y - size, x + size, y + size], fill=(brightness, brightness, brightness - 20))


def _draw_emoji_or_shape(draw, emoji, cx, cy, size=120):
    """
    画主题图形：尝试用 emoji，失败则画一个柔和的圆形+符号兜底。
    Pillow 在 Windows 上 emoji 渲染不稳定，这里用几何图形保证有视觉内容。
    """
    # 兜底方案：画一个发光的圆形（月亮感），里面用文字符号
    # 外层光晕
    glow_r = size + 30
    for i in range(6, 0, -1):
        alpha_color = (255, 255, 220, 0)
        r = glow_r + i * 8
        draw.ellipse([cx - r, cy - r, cx + r, cy + r], outline=(255, 255, 200), width=1)
    # 主圆
    draw.ellipse([cx - size, cy - size, cx + size, cy + size], fill=(255, 245, 200), outline=(255, 255, 230), width=2)
    # 内层符号（用文字，emoji 在多数 Windows 字体里能渲染为黑白字形）
    try:
        symbol_font = ImageFont.truetype(FONT_PATH, int(size * 1.2))
    except Exception:
        symbol_font = ImageFont.load_default()
    try:
        bbox = draw.textbbox((0, 0), emoji, font=symbol_font)
        tw = bbox[2] - bbox[0]
        th = bbox[3] - bbox[1]
        draw.text((cx - tw / 2 - bbox[0], cy - th / 2 - bbox[1]), emoji, font=symbol_font, fill=(80, 60, 40))
    except Exception:
        pass


def generate_page_image(emoji, page_no, total_pages, gradient_idx, story_title_short):
    """
    生成一页绘本插图 PNG，返回 (文件名, 相对URL)。
    """
    # 1. 渐变背景
    img = Image.new("RGB", (IMG_W, IMG_H))
    draw = ImageDraw.Draw(img)
    c_top, c_bottom = GRADIENTS[gradient_idx % len(GRADIENTS)]
    _draw_vertical_gradient(draw, IMG_W, IMG_H, c_top, c_bottom)
    _draw_starfield(draw, IMG_W, IMG_H)

    # 2. 主题图形（居中偏上）
    _draw_emoji_or_shape(draw, emoji, IMG_W // 2, int(IMG_H * 0.42), size=110)

    # 3. 故事标题（顶部小字）
    title_font = _load_font(28)
    try:
        bbox = draw.textbbox((0, 0), story_title_short, font=title_font)
        tw = bbox[2] - bbox[0]
        draw.text(((IMG_W - tw) / 2, 30), story_title_short, font=title_font, fill=(255, 255, 255, 200))
    except Exception:
        pass

    # 4. 页码（底部）
    page_font = _load_font(24)
    page_label = f"第 {page_no} 页 / 共 {total_pages} 页"
    try:
        bbox = draw.textbbox((0, 0), page_label, font=page_font)
        tw = bbox[2] - bbox[0]
        draw.text(((IMG_W - tw) / 2, IMG_H - 50), page_label, font=page_font, fill=(220, 220, 240))
    except Exception:
        pass

    # 5. 轻微高斯模糊让背景更柔和（只模糊星点，主体保持清晰--这里简单整体轻模糊）
    # 注：为保证主体清晰，不做整体模糊

    # 6. 保存
    file_name = f"{uuid.uuid4().hex}.png"
    file_path = os.path.join(IMAGES_DIR, file_name)
    os.makedirs(IMAGES_DIR, exist_ok=True)
    img.save(file_path, "PNG")
    url = f"{IMAGE_URL_PREFIX}/{file_name}"
    return file_name, url


def generate_cover_image(emoji, title, gradient_idx):
    """生成封面图，返回 (文件名, 相对URL)"""
    img = Image.new("RGB", (IMG_W, IMG_H))
    draw = ImageDraw.Draw(img)
    c_top, c_bottom = GRADIENTS[gradient_idx % len(GRADIENTS)]
    _draw_vertical_gradient(draw, IMG_W, IMG_H, c_top, c_bottom)
    _draw_starfield(draw, IMG_W, IMG_H, count=60)

    # 主题图形更大
    _draw_emoji_or_shape(draw, emoji, IMG_W // 2, int(IMG_H * 0.40), size=130)

    # 标题居中下方
    title_font = _load_font(44)
    # 标题可能很长，简单换行（超过 12 字截断）
    short_title = title if len(title) <= 12 else title[:12]
    try:
        bbox = draw.textbbox((0, 0), short_title, font=title_font)
        tw = bbox[2] - bbox[0]
        draw.text(((IMG_W - tw) / 2, int(IMG_H * 0.68)), short_title, font=title_font, fill=(255, 255, 255))
    except Exception:
        pass

    # 副标题
    sub_font = _load_font(24)
    sub = "晚安故事"
    try:
        bbox = draw.textbbox((0, 0), sub, font=sub_font)
        tw = bbox[2] - bbox[0]
        draw.text(((IMG_W - tw) / 2, int(IMG_H * 0.82)), sub, font=sub_font, fill=(220, 220, 240))
    except Exception:
        pass

    file_name = f"{uuid.uuid4().hex}.png"
    file_path = os.path.join(IMAGES_DIR, file_name)
    os.makedirs(IMAGES_DIR, exist_ok=True)
    img.save(file_path, "PNG")
    url = f"{IMAGE_URL_PREFIX}/{file_name}"
    return file_name, url


# ============ 清理旧数据 ============
def cleanup_old_data(conn, force=False):
    """清理旧故事数据 + SVG 文件"""
    cur = conn.cursor()

    # 统计将删除的内容
    cur.execute("SELECT COUNT(*) FROM story")
    story_count = cur.fetchone()[0]
    cur.execute("SELECT COUNT(*) FROM story_page")
    page_count = cur.fetchone()[0]

    svg_files = glob.glob(os.path.join(IMAGES_DIR, "*.svg"))
    png_files = glob.glob(os.path.join(IMAGES_DIR, "*.png"))

    print(f"\n将清理：")
    print(f"  - story 表: {story_count} 条")
    print(f"  - story_page 表: {page_count} 条")
    print(f"  - SVG 占位图: {len(svg_files)} 个")
    print(f"  - 旧 PNG 图: {len(png_files)} 个")

    if not force:
        answer = input("\n确认删除以上全部数据？输入 yes 继续，其它取消: ").strip().lower()
        if answer != "yes":
            print("已取消，退出。")
            sys.exit(0)

    # 删 DB（先 story_page 再 story，无外键但保险起见按依赖顺序）
    cur.execute("DELETE FROM story_page")
    cur.execute("DELETE FROM story")
    conn.commit()
    print(f"  ✅ DB 记录已清除（story {story_count} + story_page {page_count}）")

    # 删磁盘文件
    for f in svg_files + png_files:
        try:
            os.remove(f)
        except OSError as e:
            print(f"  ⚠️ 删除文件失败 {f}: {e}")
    print(f"  ✅ 磁盘图片已清除（{len(svg_files)} SVG + {len(png_files)} PNG）")

    cur.close()


# ============ 入库 ============
def insert_story(conn, story, gradient_idx):
    """
    插入一篇故事 + 其分页，返回 (story_id, cover_url)。
    每页生成一张 PNG 插图。
    """
    cur = conn.cursor()
    pages = story["pages"]
    total = len(pages)
    short_title = story["title"] if len(story["title"]) <= 12 else story["title"][:12]

    # 1. 生成所有页的插图
    page_images = []  # [(page_no, url), ...]
    for i, text in enumerate(pages, 1):
        _, url = generate_page_image(
            emoji=story["emoji"],
            page_no=i,
            total_pages=total,
            gradient_idx=gradient_idx + i,
            story_title_short=short_title,
        )
        page_images.append((i, url, text))

    # 2. 封面取第一页图（与后端 StoryService 行为一致）
    cover_url = page_images[0][1]

    # 3. content = 所有页文本用 \n\n 拼接（与后端 splitIntoPages 拆分规则一致）
    content = "\n\n".join(pages)

    # 4. description = 第一页文本截断 30 字（与后端 buildDescription 一致）
    description = pages[0][:30]

    # 5. duration_sec = 页数 × 15 秒（粗略估算）
    duration_sec = total * 15

    # 6. 插入 story
    cur.execute(
        """INSERT INTO story
           (title, content, description, cover_url, source, category,
            age_min, age_max, duration_sec, tags, author_id, deleted, create_time, update_time)
           VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, NOW(), NOW())""",
        (
            story["title"],
            content,
            description,
            cover_url,
            "PRESET",
            story["category"],
            4,
            7,
            duration_sec,
            ",".join(story["keywords"]),
            0,
            0,
        ),
    )
    story_id = cur.lastrowid

    # 7. 插入 story_page
    for page_no, url, text in page_images:
        cur.execute(
            """INSERT INTO story_page
               (story_id, page_no, image_url, text, sort, create_time)
               VALUES (%s, %s, %s, %s, %s, NOW())""",
            (story_id, page_no, url, text, page_no),
        )

    conn.commit()
    cur.close()
    return story_id, cover_url


# ============ 主流程 ============
def main():
    parser = argparse.ArgumentParser(description="生成 PNG 绘本插图并入库")
    parser.add_argument("--force", action="store_true", help="跳过删除确认")
    args = parser.parse_args()

    print("=" * 50)
    print("晚安故事 · PNG 绘本插图生成器")
    print("=" * 50)

    # 连接 DB
    print("\n连接数据库...")
    try:
        conn = pymysql.connect(**DB_CONFIG)
    except Exception as e:
        print(f"[错误] 数据库连接失败: {e}")
        print(f"       配置: {DB_CONFIG['host']}:{DB_CONFIG['port']}/{DB_CONFIG['database']} user={DB_CONFIG['user']}")
        sys.exit(1)
    print(f"  ✅ 已连接 {DB_CONFIG['host']}:{DB_CONFIG['port']}/{DB_CONFIG['database']}")

    # 确认图片目录
    os.makedirs(IMAGES_DIR, exist_ok=True)
    print(f"  ✅ 图片目录: {IMAGES_DIR}")

    # 字体检查
    if os.path.exists(FONT_PATH):
        print(f"  ✅ 中文字体: {FONT_PATH}")
    else:
        print(f"  ⚠️ 中文字体不存在: {FONT_PATH}（将用默认字体，中文可能显示为方框）")

    # 1. 清理旧数据
    cleanup_old_data(conn, force=args.force)

    # 2. 逐篇生成 + 入库
    print(f"\n开始生成 {len(STORIES)} 篇故事...")
    success = 0
    for i, story in enumerate(STORIES, 1):
        print(f"\n[{i}/{len(STORIES)}] {story['title']} ({story['category']})")
        try:
            story_id, cover_url = insert_story(conn, story, gradient_idx=i)
            print(f"  ✅ story_id={story_id} | {len(story['pages'])} 页 | cover={cover_url}")
            success += 1
        except Exception as e:
            print(f"  ❌ 失败: {e}")
            conn.rollback()

    conn.close()

    # 3. 汇总
    print("\n" + "=" * 50)
    print(f"完成！成功 {success}/{len(STORIES)} 篇")
    print(f"图片目录: {IMAGES_DIR}")
    print("=" * 50)
    if success > 0:
        print("\n现在打开 App，下拉刷新故事库即可看到新绘本。")
        print("（后端 ImageController 实时读盘，无需重启后端）")


if __name__ == "__main__":
    main()
