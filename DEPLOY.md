# 睡前故事 · 部署上线指南

本文档分三阶段。**阶段 A 必须你本人操作**（实名/备案核验）；阶段 B 代码已就绪；阶段 C 备案通过后照着执行即可上线。

---

## 阶段 A：买服务器 + 域名 + 备案（2–3 周，你本人操作）

### A1. 买阿里云 ECS
- 控制台：https://ecs.console.aliyun.com/
- 配置：**2 核 4G，50G 系统盘，Ubuntu 22.04 LTS**，带宽按量计费 5Mbps
- 地域：中国大陆（华东 1 杭州 / 华北 2 北京等），离你近的
- ⚠️ **ECS 须买满 3 个月**才能用于个人备案；按量计费也可备案
- 记下**公网 IP**，备案期间可用 IP 调试后端

### A2. 买域名
- https://wanwang.aliyun.com/ ，`.com`（约 55 元/年）或 `.cn`（约 19 元/年）
- 实名认证（身份证，1 个工作日内通过）

### A3. 提交 ICP 备案
- https://beian.aliyun.com/ → 新增备案 → 个人
- 材料：身份证、域名、ECS 实例、手机核验、人脸核验
- 管局审核 5–20 工作日，通过短信通知，获得备案号

### A4. 备案通过后
- 域名 DNS 解析：A 记录 → ECS 公网 IP
- 免费 SSL 证书：https://yundun.console.aliyun.com/?p=cas → 申请免费 DV 证书（1 年）→ 域名验证 → 下载 nginx 版（得到 `xxx.pem` / `xxx.key`）

---

## 阶段 B：部署基建代码（已就绪，无需操作）

以下文件已在仓库中：

| 文件 | 作用 |
|---|---|
| `backend/Dockerfile` | 多阶段构建后端 jar 镜像 |
| `backend/.dockerignore` + `.dockerignore` | 排除密钥/数据进镜像 |
| `docker-compose.yml` | mysql + redis + backend + nginx 编排 |
| `.env.production.example` | 生产环境变量模板（占位符，安全提交） |
| `nginx/conf.d/bedtime.conf` | nginx 反代配置（含 HTTPS 模板） |
| `backend/scripts/export-local-data.sh` | 导出本地数据为 data-seed.sql |
| `backend/scripts/init-db-manual.sh` | 危险：手动重建表结构 |

App 端：`app/src/config/index.ts` 已改为读 `EXPO_PUBLIC_API_URL`，`app/eas.json` 已加 env 注入。

---

## 阶段 C：部署上线（备案通过后，1–2 小时）

### C1. 导出本地数据（在本地电脑执行，仅一次）

```bash
cd D:/bedtime-stories/backend
bash scripts/export-local-data.sh
# 生成 backend/data-seed.sql
```
> 若本地只有 2 个预置故事无自定义数据，可跳过此步，线上用 schema 自动重建。

### C2. 服务器装 Docker（SSH 登录 ECS 后）

```bash
# 装 docker + compose 插件
curl -fsSL https://get.docker.com | sh
sudo systemctl enable --now docker
sudo usermod -aG docker $USER  # 免 sudo，重新登录生效

# 验证
docker --version && docker compose version
```

### C3. 拉代码 + 配环境变量

```bash
git clone https://github.com/Vicentekw/bedtime-stories.git
cd bedtime-stories

cp .env.production.example .env
vim .env   # 填真实密钥
```

生成强密码 / JWT 密钥：
```bash
openssl rand -hex 32   # 跑几次，分别填 MYSQL_ROOT_PASSWORD / MYSQL_PASSWORD / REDIS_PASSWORD / JWT_SECRET
```
填 AI_API_KEY / BAIDU_API_KEY 等第三方密钥（可从本地 `backend/.env` 复制，建议轮换）。

### C4. 迁移本地数据（若 C1 导出了 data-seed.sql）

```bash
# 取消 docker-compose.yml 里 03-data-seed.sql 挂载的注释
vim docker-compose.yml   # 去掉 "03-data-seed.sql" 行前的 #
# 把本地导出的 data-seed.sql 传到服务器
scp backend/data-seed.sql user@ECS_IP:~/bedtime-stories/backend/
```

迁移图片（141 张）：
```bash
# 本地打包
cd D:/bedtime-stories/backend/storage
tar czf images.tar.gz images/
# 传服务器
scp images.tar.gz user@ECS_IP:~/
# 服务器解压到卷目录
ssh user@ECS_IP
cd ~/bedtime-stories
mkdir -p volumes/storage
cd volumes/storage && tar xzf ~/images.tar.gz
```

### C5. 启动服务

```bash
cd ~/bedtime-stories
docker compose --env-file .env up -d --build
# 首次构建后端镜像约 5-10 分钟（下 maven 依赖）
# MySQL 首启自动跑 schema.sql + schema-v2.sql 建表+预设故事

# 看状态
docker compose ps
# 看日志
docker compose logs -f backend
```

验证后端：
```bash
curl http://localhost/api/stories/categories
# 应返回 JSON 分类列表
```

### C6. 配 HTTPS（备案 + 证书就绪后）

```bash
# 把阿里云下载的证书放到卷目录
mkdir -p volumes/certs
# 上传 fullchain.pem 和 privkey.pem
scp xxx.pem user@ECS_IP:~/bedtime-stories/volumes/certs/fullchain.pem
scp xxx.key user@ECS_IP:~/bedtime-stories/volumes/certs/privkey.pem

# 启用 nginx HTTPS 配置
vim nginx/conf.d/bedtime.conf
# 1) 把 :80 server 里的 return 301 取消注释（强制跳 HTTPS）
# 2) 把 :443 server 整段取消注释，YOUR_DOMAIN 换成你的域名
# 3) :80 的 server_name 也换成你的域名

# 重载 nginx
docker compose restart nginx
```

验证 HTTPS：
```bash
curl https://你的域名/api/stories/categories
```

### C7. 初始化 EAS 并出 APK（在本地电脑执行）

```bash
cd D:/bedtime-stories/app

# 首次需登录 Expo 账号
npx eas login
# 初始化 EAS 项目（自动填 projectId 到 app.json）
npx eas init

# 改 eas.json 里的域名
vim eas.json
# preview.env.EXPO_PUBLIC_API_URL: http://YOUR_ECS_PUBLIC_IP/api  （备案前用 IP 测）
# production.env.EXPO_PUBLIC_API_URL: https://你的域名/api         （备案后用域名）

# 构建 APK（约 10-15 分钟，云端构建）
npx eas build -p android --profile preview
# 构建完成会给下载链接，下载 .apk 装到手机
```

### C8. 手机验证
- 安装 APK
- 注册账号 → 添加孩子 → 看 2 个预置故事 → 生成新故事 → 听语音

---

## 日常运维

### 更新代码
```bash
cd ~/bedtime-stories
git pull
docker compose --env-file .env up -d --build backend   # 只重建后端
# nginx 配置改了：docker compose restart nginx
```

### 看日志
```bash
docker compose logs -f backend     # 后端
docker compose logs -f nginx       # nginx
docker compose logs --tail=100 mysql
```

### 备份数据库
```bash
docker exec bedtime-mysql mysqldump -u root -p bedtime_db > backup-$(date +%F).sql
```

### 重启 / 停止
```bash
docker compose restart            # 重启全部
docker compose down               # 停止并删容器（数据卷保留）
docker compose down -v            # ⚠️ 连数据卷一起删，会丢数据！
```

---

## 故障排查

| 症状 | 排查 |
|---|---|
| APK 登录失败 | 检查 `EXPO_PUBLIC_API_URL` 是否填对、能否 curl 通；阿里云安全组是否开 80/443 |
| 图片不显示 | 看后端日志 storage 路径；确认 `volumes/storage/images/` 有图、权限可读 |
| 生成故事超时 | nginx `proxy_read_timeout` 已设 120s；AI 接口本身慢可调更大 |
| MySQL 起不来 | `docker compose logs mysql`；多为密码错或 `volumes/mysql` 权限 |
| Redis 连接失败 | 确认 `.env` 的 REDIS_PASSWORD 与 compose `--requirepass` 一致 |
| 502 Bad Gateway | 后端没起来，`docker compose logs backend` 看启动报错 |

---

## 安全清单

- [ ] `.env` 不提交 git（已 gitignore）
- [ ] 阿里云安全组仅开 22 / 80 / 443，MySQL/Redis 不对外
- [ ] JWT_SECRET / 数据库密码用 `openssl rand -hex 32` 生成，不复用本地旧值
- [ ] SSL 证书部署，HTTP 强制跳 HTTPS
- [ ] 定期 `mysqldump` 备份
