# 晚安故事 · 睡前故事 App

> 为 4-7 岁学龄前儿童打造的睡前故事应用：AI 个性化生成 + 精选预置库 + 温柔语音朗读，陪伴孩子安然入睡。

## 技术栈

| 层级 | 技术 |
|------|------|
| App 端 | React Native + Expo + TypeScript + Zustand + React Navigation |
| 后端 | Spring Boot 2.7 + MyBatis-Plus + JWT + BCrypt（复用 ZCodeProject 经验） |
| 数据库 | MySQL 8.0 + Redis（缓存/限流） |
| AI 能力 | 大模型 API（故事生成）+ TTS（语音朗读） |
| 部署 | Docker Compose（前端 nginx + 后端 jar + mysql + redis） |

## 项目结构

```
bedtime-stories/
├── app/                 # React Native (Expo) 应用
├── backend/             # Spring Boot 后端
├── docs/                # 设计文档与规划
├── docker-compose.yml   # 容器编排
└── README.md
```

## 目标平台

- **开发预览**：Expo Go 扫码（实时热更新）
- **内测安装**：EAS Build 生成 .apk，直接安装到安卓手机
- **正式发布**：上架华为/小米/应用宝（需软著 + 企业资质）

## 开发阶段

| 阶段 | 内容 | 状态 |
|------|------|------|
| 0 | 环境与脚手架 | 进行中 |
| 1 | MVP：AI 生成 + TTS 朗读 | 待开始 |
| 2 | 预置故事库 + 完整播放器 | 待开始 |
| 3 | 儿童档案 + 收藏 + 历史 | 待开始 |
| 4 | 睡前定时 + 睡眠模式 | 待开始 |
| 5 | 互动剧情分支 | 待开始 |
| 6 | 打磨 + 出 apk | 待开始 |

详细规划见 [docs/PLAN.md](docs/PLAN.md)。

## 本地开发

### 后端

```bash
cd backend
mvn spring-boot:run    # http://localhost:8080/api
```

### App

```bash
cd app
npm install
npm start              # 扫码用 Expo Go 预览
```

### Docker 一键部署

```bash
docker compose up --build -d
```
