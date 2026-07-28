# 晚安故事 · 开发规划

## 一、产品定位

- **名称**：晚安故事
- **受众**：学龄前儿童 4-7 岁及其家长
- **核心价值**：AI 个性化生成 + 精选预置库 + 温柔语音朗读，陪伴孩子安然入睡
- **平台**：React Native（iOS / Android，首发安卓）
- **故事来源**：AI 实时生成 + 编辑精选预置库

## 二、功能模块

### 核心模块

| 模块 | 功能点 |
|---|---|
| 故事生成 | 家长输入主题/角色/场景 -> AI 生成适龄故事（4-7 岁用词、2-5 分钟长度） |
| 预置故事库 | 后台精选故事，分类标签（动物/冒险/奇幻/生活/科普），离线可读 |
| TTS 语音朗读 | 文字转语音，支持语速/音色调节，逐句高亮跟随 |
| 睡前定时 | 5/10/15/30 分钟，到点自动渐弱停止；睡眠模式黑屏省电 |
| 儿童档案 | 多孩子档案（昵称/年龄/喜好），个性化推荐与历史隔离 |
| 互动剧情 | AI 生成时提供 2-3 个情节分支让孩子选择 |

### 辅助模块

| 模块 | 功能点 |
|---|---|
| 家长中心 | 注册/登录、档案管理、生成历史、收藏夹、使用统计 |
| 播放器 | 播放/暂停/上下段/进度条/循环 |
| 收藏与历史 | 收藏喜欢的故事，记录听过的故事和时间 |
| 设置 | TTS 音色/语速、定时默认值、深色模式、离线下载 |
| 内容审核 | 家长可标记不当内容并反馈 |

## 三、技术架构

```
┌─────────────────────────────────────────────────────┐
│            React Native App (iOS / Android)          │
│  Expo + TypeScript + Zustand + React Navigation     │
│  expo-speech / expo-av / react-native-tts           │
└───────────────────────┬─────────────────────────────┘
                        │ HTTPS / JWT
┌───────────────────────▼─────────────────────────────┐
│            Spring Boot 后端 (复用现有栈)              │
│  Controller / Service / Mapper (MyBatis-Plus)       │
│  ┌──────────┐ ┌──────────┐ ┌────────────────────┐  │
│  │ 故事服务  │ │ TTS 服务  │ │ AI 网关(调大模型)  │  │
│  └──────────┘ └──────────┘ └────────────────────┘  │
└───────┬───────────────┬──────────────────┬─────────┘
        │               │                  │
   ┌────▼────┐    ┌─────▼─────┐    ┌──────▼──────┐
   │ MySQL 8 │    │  Redis    │    │  大模型 API  │
   │ 业务数据 │    │ 缓存/队列 │    │ (故事生成)   │
   └─────────┘    └───────────┘    └─────────────┘
```

## 四、数据模型

```
user               用户（家长）
├─ id, username, password, nickname, created_at

child_profile      儿童档案
├─ id, user_id, name, age, gender, interests, avatar

story              故事
├─ id, title, content, cover_url, source(AI/PRESET)
├─ category, age_min, age_max, duration_sec, tags
├─ author_id, created_at

story_branch       互动剧情分支
├─ id, story_id, parent_branch_id, choice_text, content

generation_record  AI 生成记录
├─ id, user_id, child_id, prompt, story_id, params, created_at

favorite           收藏
├─ id, user_id, story_id, created_at

play_history       播放历史
├─ id, user_id, child_id, story_id, duration_played, played_at

tts_cache          TTS 音频缓存
├─ id, story_id, voice, speed, audio_url, created_at
```

## 五、开发阶段

| 阶段 | 内容 | 预估 | 状态 |
|------|------|------|------|
| 0 | 环境与脚手架 | 0.5 天 | 进行中 |
| 1 | MVP：AI 生成 + TTS 朗读 | 2-3 天 | 待开始 |
| 2 | 预置故事库 + 完整播放器 | 2 天 | 待开始 |
| 3 | 儿童档案 + 收藏 + 历史 | 1.5 天 | 待开始 |
| 4 | 睡前定时 + 睡眠模式 | 1 天 | 待开始 |
| 5 | 互动剧情分支 | 1.5 天 | 待开始 |
| 6 | 打磨 + 出 apk | 2 天 | 待开始 |

总周期：约 10-12 天（vibe coding 节奏）

## 六、API 接口规划

| 方法 | 路径 | 说明 | 鉴权 |
|---|---|---|---|
| POST | /api/auth/register | 家长注册 | 否 |
| POST | /api/auth/login | 家长登录 | 否 |
| GET/POST/PUT/DELETE | /api/profiles | 儿童档案 CRUD | 是 |
| GET | /api/stories | 预置库列表（分页/分类） | 是 |
| GET | /api/stories/{id} | 故事详情 | 是 |
| POST | /api/stories/generate | AI 生成故事 | 是 |
| POST | /api/stories/{id}/branch | 生成下一段分支 | 是 |
| POST | /api/tts | 文本转语音 | 是 |
| POST | /api/favorites | 收藏/取消 | 是 |
| GET | /api/history | 播放历史 | 是 |

## 七、关键技术点

| 点 | 方案 |
|---|---|
| AI 生成适龄性 | Prompt 模板严格约束：4-7 岁用词、无暴力恐怖、正向结局；后端敏感词过滤 |
| TTS 音色温柔 | 本地 expo-speech 即时可用；云端用情感 TTS（Azure/字节）提升质感 |
| 生成速度 | 流式输出（SSE）边生成边显示；TTS 分段并行合成 |
| 离线播放 | 预置故事 + TTS 音频本地缓存 |
| 成本控制 | Redis 缓存相似 Prompt 结果；TTS 音频按 story+voice 缓存 |
| 内容安全 | 家长标记不当内容；后台审核；AI 输出二次校验 |

## 八、部署方案

### App 端
- 开发期：Expo Go 扫码预览（实时热更新）
- 内测期：EAS Build 打 apk -> 直接安装
- 正式期：上架华为/小米/应用宝（需软著 + 企业资质）

### 后端线上
- 云服务器（阿里云/腾讯云轻量，约 50 元/月）
- Docker Compose 跑 Spring Boot + MySQL + Redis
- 域名 + HTTPS + 备案
- App 通过 https://你的域名/api 访问
