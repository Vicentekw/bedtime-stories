-- ============================================
-- 晚安故事 · 数据库初始化脚本
-- 适用 MySQL 8.0
--
-- ⚠️ 安全提示：
--   1) 本脚本含 DROP TABLE IF EXISTS，会清空同名表数据。
--   2) Docker 首次启动（空库）自动执行，无害；
--      已运行库切勿手动重跑，否则会丢失全部数据。
--   3) 如需重建表结构，请先备份：
--      docker exec bedtime-mysql mysqldump -u root -p bedtime_db > backup.sql
-- ============================================

CREATE DATABASE IF NOT EXISTS bedtime_db
    DEFAULT CHARACTER SET utf8mb4
    DEFAULT COLLATE utf8mb4_unicode_ci;

USE bedtime_db;

-- ---------- 用户（家长） ----------
DROP TABLE IF EXISTS `user`;
CREATE TABLE `user` (
    `id`          BIGINT       NOT NULL AUTO_INCREMENT COMMENT '主键',
    `username`    VARCHAR(20)  NOT NULL COMMENT '用户名',
    `password`    VARCHAR(100) NOT NULL COMMENT '密码（BCrypt）',
    `nickname`    VARCHAR(20)           DEFAULT NULL COMMENT '昵称',
    `avatar`      VARCHAR(255)          DEFAULT NULL COMMENT '头像 URL',
    `create_time` DATETIME              DEFAULT CURRENT_TIMESTAMP COMMENT '注册时间',
    `update_time` DATETIME              DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    `deleted`     TINYINT      NOT NULL DEFAULT 0 COMMENT '逻辑删除：0未删 1已删',
    PRIMARY KEY (`id`),
    UNIQUE KEY `uk_username` (`username`)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COMMENT ='用户（家长）';

-- ---------- 故事 ----------
DROP TABLE IF EXISTS `story`;
CREATE TABLE `story` (
    `id`           BIGINT       NOT NULL AUTO_INCREMENT COMMENT '主键',
    `title`        VARCHAR(100) NOT NULL COMMENT '标题',
    `content`      LONGTEXT     NOT NULL COMMENT '正文（分段用 \\n\\n 分隔）',
    `cover_url`    VARCHAR(255)          DEFAULT NULL COMMENT '封面 URL',
    `source`       VARCHAR(10)  NOT NULL DEFAULT 'AI' COMMENT '来源：AI / PRESET',
    `category`     VARCHAR(20)           DEFAULT NULL COMMENT '分类：动物/冒险/奇幻/生活/科普',
    `age_min`      INT                   DEFAULT 4 COMMENT '适合最小年龄',
    `age_max`      INT                   DEFAULT 7 COMMENT '适合最大年龄',
    `duration_sec` INT                   DEFAULT 180 COMMENT '预计时长（秒）',
    `tags`         VARCHAR(255)          DEFAULT NULL COMMENT '标签（逗号分隔）',
    `author_id`    BIGINT       NOT NULL DEFAULT 0 COMMENT '创建者：预置库为0，AI生成时为用户ID',
    `create_time`  DATETIME              DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    `update_time`  DATETIME              DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    `deleted`      TINYINT      NOT NULL DEFAULT 0 COMMENT '逻辑删除',
    PRIMARY KEY (`id`),
    KEY `idx_source` (`source`),
    KEY `idx_category` (`category`),
    KEY `idx_author` (`author_id`)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COMMENT ='故事';

-- ---------- AI 生成记录 ----------
DROP TABLE IF EXISTS `generation_record`;
CREATE TABLE `generation_record` (
    `id`          BIGINT       NOT NULL AUTO_INCREMENT COMMENT '主键',
    `user_id`     BIGINT       NOT NULL COMMENT '用户 ID',
    `child_id`    BIGINT                DEFAULT NULL COMMENT '儿童档案 ID',
    `prompt`      VARCHAR(500)          DEFAULT NULL COMMENT '提示词',
    `params`      TEXT                  DEFAULT NULL COMMENT '生成参数 JSON',
    `story_id`    BIGINT                DEFAULT NULL COMMENT '生成的故事 ID',
    `create_time` DATETIME              DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    `update_time` DATETIME              DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    `deleted`     TINYINT      NOT NULL DEFAULT 0 COMMENT '逻辑删除',
    PRIMARY KEY (`id`),
    KEY `idx_user` (`user_id`)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COMMENT ='AI 生成记录';

-- ---------- 儿童档案（阶段3用，先建好） ----------
DROP TABLE IF EXISTS `child_profile`;
CREATE TABLE `child_profile` (
    `id`          BIGINT       NOT NULL AUTO_INCREMENT COMMENT '主键',
    `user_id`     BIGINT       NOT NULL COMMENT '家长用户 ID',
    `name`        VARCHAR(20)  NOT NULL COMMENT '孩子昵称',
    `age`         INT                   DEFAULT NULL COMMENT '年龄',
    `gender`      VARCHAR(4)            DEFAULT NULL COMMENT '性别',
    `interests`   VARCHAR(255)          DEFAULT NULL COMMENT '喜好（逗号分隔）',
    `avatar`      VARCHAR(255)          DEFAULT NULL COMMENT '头像',
    `create_time` DATETIME              DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    `update_time` DATETIME              DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    `deleted`     TINYINT      NOT NULL DEFAULT 0 COMMENT '逻辑删除',
    PRIMARY KEY (`id`),
    KEY `idx_user` (`user_id`)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COMMENT ='儿童档案';

-- ---------- 收藏（阶段3用，先建好） ----------
DROP TABLE IF EXISTS `favorite`;
CREATE TABLE `favorite` (
    `id`          BIGINT   NOT NULL AUTO_INCREMENT COMMENT '主键',
    `user_id`     BIGINT   NOT NULL COMMENT '用户 ID',
    `story_id`    BIGINT   NOT NULL COMMENT '故事 ID',
    `create_time` DATETIME          DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    `update_time` DATETIME          DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    `deleted`     TINYINT  NOT NULL DEFAULT 0 COMMENT '逻辑删除',
    PRIMARY KEY (`id`),
    UNIQUE KEY `uk_user_story` (`user_id`, `story_id`)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COMMENT ='收藏';

-- ---------- 播放历史（阶段3用，先建好） ----------
DROP TABLE IF EXISTS `play_history`;
CREATE TABLE `play_history` (
    `id`              BIGINT   NOT NULL AUTO_INCREMENT COMMENT '主键',
    `user_id`         BIGINT   NOT NULL COMMENT '用户 ID',
    `child_id`        BIGINT            DEFAULT NULL COMMENT '儿童档案 ID',
    `story_id`        BIGINT   NOT NULL COMMENT '故事 ID',
    `duration_played` INT               DEFAULT 0 COMMENT '已播放时长（秒）',
    `last_page`       INT               DEFAULT 0 COMMENT '上次朗读页码（0-based）',
    `played_at`       DATETIME          DEFAULT CURRENT_TIMESTAMP COMMENT '播放时间',
    `create_time`     DATETIME          DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    `update_time`     DATETIME          DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    `deleted`         TINYINT  NOT NULL DEFAULT 0 COMMENT '逻辑删除',
    PRIMARY KEY (`id`),
    KEY `idx_user` (`user_id`)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COMMENT ='播放历史';

-- ---------- 预置几条故事（便于阶段2联调） ----------
INSERT INTO `story` (`title`, `content`, `source`, `category`, `age_min`, `age_max`, `duration_sec`, `tags`, `author_id`) VALUES
('小月亮找朋友',
 '夜空里住着一颗小月亮，它每天都亮亮的，可是它有点孤单。\n\n有一天晚上，小月亮看见地上有一只小猫咪，正在屋顶上数星星。\n\n小月亮轻轻地喊：“小猫咪，小猫咪，你愿意做我的朋友吗？”\n\n小猫咪抬起头，眨眨眼睛说：“好呀好呀，我每天晚上都来陪你。”\n\n从那以后，每个夜晚，小月亮在天上亮着，小猫咪在地上数着星星。它们隔着远远的距离，却觉得心里暖暖的。\n\n晚安，小月亮。晚安，小猫咪。',
 'PRESET', '奇幻', 4, 7, 120, '月亮,猫咪,友情', 0),
('勇敢的小种子',
 '春天来了，一颗小种子睡在泥土里。它有点害怕，不知道外面的世界是什么样。\n\n“我要长高吗？”小种子小声问。\n\n太阳公公说：“别怕，我给你温暖。”\n\n雨姐姐说：“别怕，我给你喝水。”\n\n小种子鼓起勇气，使劲往上钻呀钻。终于，它探出了小脑袋，看见了蓝蓝的天和绿绿的草。\n\n“原来外面的世界这么美呀！”小种子开心地笑了。\n\n它一天天长大，变成了一朵漂亮的小花。\n\n晚安，勇敢的小种子。',
 'PRESET', '生活', 4, 7, 150, '种子,勇敢,成长', 0);
