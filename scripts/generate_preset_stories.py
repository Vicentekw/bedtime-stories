"""
晚安故事 · 批量生成预置故事库

用法：
  python scripts/generate_preset_stories.py

功能：
  循环调用后端 /stories/generate 接口，批量生成预置故事。
  后端会自动拆分页 + 生成占位图。

后续接入 AI 生图后，可扩展此脚本：
  1. 调 AI 生图 API 生成真实插画
  2. 上传到存储服务
  3. 回填 story_page.image_url
"""

import requests
import time
import sys

# ============ 配置 ============
API_BASE = "http://localhost:8080/api"
USERNAME = "parent"
PASSWORD = "123456"

# 要生成的故事主题列表（主题, 主角名, 场景）
STORIES = [
    ("小猫的月光冒险", "小花猫", "屋顶上"),
    ("月亮船的旅行", "月亮船", "星河里"),
    ("小星星找妈妈", "小星星", "夜空中"),
    ("种子的奇妙旅行", "小种子", "花园里"),
    ("会飞的云朵", "小云朵", "天空上"),
    ("贪睡的小熊", "小熊", "树洞里"),
    ("彩虹桥的秘密", "小兔子", "彩虹桥"),
    ("风的旅行日记", "小风", "原野上"),
    ("小海螺的歌声", "小海螺", "海边"),
    ("萤火虫的灯会", "小萤", "草丛里"),
    ("小花的春天梦", "小花", "草地上"),
    ("大树和小鸟的约定", "小鸟", "大树上"),
]


def login():
    """登录获取 token"""
    print("登录中...")
    resp = requests.post(
        f"{API_BASE}/auth/login",
        json={"username": USERNAME, "password": PASSWORD},
        timeout=10,
    )
    data = resp.json()
    if data.get("code") != 200:
        print(f"登录失败: {data}")
        sys.exit(1)
    token = data["data"]["token"]
    print(f"登录成功，用户: {data['data']['nickname']}")
    return token


def generate_story(token, topic, character, scene):
    """调用生成接口"""
    resp = requests.post(
        f"{API_BASE}/stories/generate",
        headers={"Authorization": f"Bearer {token}"},
        json={"topic": topic, "character": character, "scene": scene, "lengthMin": 3},
        timeout=60,
    )
    data = resp.json()
    if data.get("code") != 200:
        print(f"  生成失败: {data.get('message')}")
        return None
    return data["data"]


def main():
    token = login()
    print(f"\n开始批量生成 {len(STORIES)} 个故事...\n")

    success = 0
    for i, (topic, character, scene) in enumerate(STORIES, 1):
        print(f"[{i}/{len(STORIES)}] 生成: {topic}")
        result = generate_story(token, topic, character, scene)
        if result:
            print(f"  ✅ 成功 -> 故事ID {result['storyId']} | {result['title']}")
            success += 1
        else:
            print(f"  ❌ 跳过")
        # 间隔避免过快
        time.sleep(0.5)

    print(f"\n========== 完成 ==========")
    print(f"成功生成: {success}/{len(STORIES)} 个故事")
    print(f"现在可以在 App 故事库中查看啦！")


if __name__ == "__main__":
    main()
