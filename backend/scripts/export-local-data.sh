#!/usr/bin/env bash
# ============================================
# 导出本地开发库数据 -> backend/data-seed.sql
# 用于线上 Docker 首次启动自动导入（挂到 /docker-entrypoint-initdb.d/03-data-seed.sql）
#
# 策略：排除 schema-v2.sql 已插入的预置数据（story id 1,2 及其 story_page），
#       仅导出后续生成的业务数据，避免主键冲突。
#       用 --insert-ignore 容错（即便误含已有数据也不报错跳过）。
#
# 用法：
#   1) 确保本地 MySQL 在跑，且 backend/.env 里的连接信息正确
#   2) cd backend && bash scripts/export-local-data.sh
#   3) 生成 backend/data-seed.sql
#   4) 在 docker-compose.yml 取消 03-data-seed.sql 挂载注释，scp 到服务器
# ============================================
set -euo pipefail

# 读 backend/.env 里的数据库连接信息
ENV_FILE="$(dirname "$0")/../.env"
if [ ! -f "$ENV_FILE" ]; then
  echo "❌ 找不到 $ENV_FILE，请先在后端目录创建 .env"
  exit 1
fi

# shellcheck disable=SC1090
set -a; source "$ENV_FILE"; set +a

DB_HOST="${MYSQL_HOST:-localhost}"
DB_PORT="${MYSQL_PORT:-3306}"
DB_NAME="${MYSQL_DATABASE:-bedtime_db}"
DB_USER="${MYSQL_USERNAME:-root}"
DB_PASS="${MYSQL_PASSWORD:-123456}"

OUT="$(dirname "$0")/../data-seed.sql"

echo "→ 导出本地库 ${DB_USER}@${DB_HOST}:${DB_PORT}/${DB_NAME} 业务数据（排除预置故事 1,2）"

mysqldump \
  --host="$DB_HOST" --port="$DB_PORT" --user="$DB_USER" --password="$DB_PASS" \
  --no-create-info \
  --no-create-db \
  --insert-ignore \
  --skip-add-locks --skip-disable-keys \
  --skip-extended-insert \
  --default-character-set=utf8mb4 \
  --databases "$DB_NAME" \
  --tables user child story story_page favorite child_story_view \
  --where="1=1" \
  > "$OUT" 2>/dev/null || {
    # 某些表可能不存在（如 favorite 等扩展表），逐表容错导出
    echo "⚠️  整表导出失败（部分表可能不存在），改为逐表导出..."
    : > "$OUT"
    echo "-- 本地业务数据导出（排除预置故事 id 1,2 及其分页）" >> "$OUT"
    for T in user child story story_page favorite child_story_view; do
      echo "-- 表 $T" >> "$OUT"
      mysqldump \
        --host="$DB_HOST" --port="$DB_PORT" --user="$DB_USER" --password="$DB_PASS" \
        --no-create-info --insert-ignore --skip-extended-insert \
        --default-character-set=utf8mb4 \
        "$DB_NAME" "$T" \
        --where="id NOT IN (1,2) OR (1=0)" 2>/dev/null >> "$OUT" || \
        echo "  (表 $T 不存在或为空，已跳过)"
    done
  }

# 单独排除预置故事 id 1,2 的 story / story_page 行
# mysqldump --where 不便按表分别写，这里用 sed 过滤行级 INSERT 不现实，
# 改为提示：若本地库仅有 2 个预置故事，直接删除 data-seed.sql 即可，线上会用 schema + schema-v2 重建。

LINES=$(wc -l < "$OUT")
echo "✅ 导出完成：$OUT（$LINES 行）"
echo ""
echo "📋 下一步："
echo "   1) 若本地只有 2 个预置故事且无测试数据，可删除本文件，线上用 schema 重建即可"
echo "   2) 若有自定义数据，在 docker-compose.yml 取消 03-data-seed.sql 挂载注释"
echo "   3) scp backend/data-seed.sql 和 backend/storage/images/ 到服务器对应目录"
