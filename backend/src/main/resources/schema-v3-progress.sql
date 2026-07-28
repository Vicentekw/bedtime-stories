-- ============================================
-- 晚安故事 · 阶段3 迁移脚本：朗读进度记忆
-- 在 bedtime_db 已初始化的基础上执行
--
-- ⚠️ 安全提示：
--   1) 本脚本为增量 ALTER，给 play_history 表加 last_page 列。
--   2) Docker 首次启动（空库）无需执行，schema.sql 已含该列；
--      仅已运行库需手动执行本脚本一次。
--   3) 执行前建议备份：docker exec bedtime-mysql mysqldump -u root -p bedtime_db > backup.sql
-- ============================================

USE bedtime_db;

-- play_history 表新增 last_page 列（上次朗读页码，0-based）
ALTER TABLE `play_history`
    ADD COLUMN `last_page` INT DEFAULT 0 COMMENT '上次朗读页码（0-based）' AFTER `duration_played`;
