#!/usr/bin/env bash
# ============================================
# 线上手动重建/重置数据库表结构（危险操作）
#
# ⚠️ 会 DROP 所有业务表！仅在表结构需要彻底重建时使用。
#    日常迁移请写增量 ALTER 脚本，不要跑本脚本。
#
# 前置：docker compose 已启动，mysql 容器名 bedtime-mysql
# ============================================
set -euo pipefail

echo "============================================"
echo "  ⚠️  危险操作：即将 DROP 并重建 bedtime_db 全部表"
echo "  这会丢失所有用户、孩子、故事数据！"
echo "============================================"
read -rp "确认要继续吗？输入 yes 执行，其他任意键取消: " CONFIRM
if [ "$CONFIRM" != "yes" ]; then
  echo "已取消。"
  exit 0
fi

read -rp "请先输入备份文件名（回车跳过备份，强烈不建议）: " BACKUP
if [ -n "$BACKUP" ]; then
  echo "-> 备份当前数据到 $BACKUP ..."
  docker exec bedtime-mysql mysqldump -u root -p bedtime_db > "$BACKUP"
fi

echo "-> 执行 schema.sql ..."
docker exec -i bedtime-mysql mysql -u root -p bedtime_db \
  < "$(dirname "$0")/../src/main/resources/schema.sql"

echo "-> 执行 schema-v2.sql ..."
docker exec -i bedtime-mysql mysql -u root -p bedtime_db \
  < "$(dirname "$0")/../src/main/resources/schema-v2.sql"

echo "✅ 表结构已重建（仅含预置故事）。"
echo "   如有 data-seed.sql，手动导入："
echo "   docker exec -i bedtime-mysql mysql -u root -p bedtime_db < backend/data-seed.sql"
