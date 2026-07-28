-- ============================================
-- 晚安故事 · 阶段2 迁移脚本：绘本分页
-- 在 bedtime_db 已初始化的基础上执行
--
-- ⚠️ 安全提示：
--   1) 本脚本含 DROP TABLE IF EXISTS story_page 及 ALTER TABLE story。
--   2) Docker 首次启动（空库）自动在 schema.sql 之后执行，无害；
--      已运行库切勿手动重跑。
-- ============================================

USE bedtime_db;

-- 1. story 表新增 description 字段（列表简介）
ALTER TABLE `story` ADD COLUMN `description` VARCHAR(255) DEFAULT NULL COMMENT '列表简介' AFTER `content`;

-- 2. 新增 story_page 表（绘本分页核心）
DROP TABLE IF EXISTS `story_page`;
CREATE TABLE `story_page` (
    `id`          BIGINT       NOT NULL AUTO_INCREMENT COMMENT '主键',
    `story_id`    BIGINT       NOT NULL COMMENT '所属故事 ID',
    `page_no`     INT          NOT NULL COMMENT '页码 1,2,3...',
    `image_url`   VARCHAR(500)          DEFAULT NULL COMMENT '插图 URL',
    `text`        TEXT         NOT NULL COMMENT '本页文字（1-2句）',
    `sort`        INT          NOT NULL DEFAULT 0 COMMENT '排序',
    `create_time` DATETIME              DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    PRIMARY KEY (`id`),
    KEY `idx_story` (`story_id`)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COMMENT ='故事分页（绘本）';

-- 3. 给现有 2 条预置故事补充分页数据（图片暂留空，由后端占位图服务生成）

-- 故事 1：小月亮找朋友（拆成 6 页）
INSERT INTO `story_page` (`story_id`, `page_no`, `image_url`, `text`, `sort`) VALUES
(1, 1, NULL, '夜空里住着一颗小月亮，它每天都亮亮的，可是它有点孤单。', 1),
(1, 2, NULL, '有一天晚上，小月亮看见地上有一只小猫咪，正在屋顶上数星星。', 2),
(1, 3, NULL, '小月亮轻轻地喊：“小猫咪，小猫咪，你愿意做我的朋友吗？”', 3),
(1, 4, NULL, '小猫咪抬起头，眨眨眼睛说：“好呀好呀，我每天晚上都来陪你。”', 4),
(1, 5, NULL, '从那以后，每个夜晚，小月亮在天上亮着，小猫咪在地上数着星星。', 5),
(1, 6, NULL, '它们隔着远远的距离，却觉得心里暖暖的。晚安，小月亮。晚安，小猫咪。', 6);

-- 更新故事简介
UPDATE `story` SET `description` = '一颗孤单的小月亮，遇到了数星星的小猫咪。' WHERE `id` = 1;

-- 故事 2：勇敢的小种子（拆成 6 页）
INSERT INTO `story_page` (`story_id`, `page_no`, `image_url`, `text`, `sort`) VALUES
(2, 1, NULL, '春天来了，一颗小种子睡在泥土里。它有点害怕，不知道外面的世界是什么样。', 1),
(2, 2, NULL, '“我要长高吗？”小种子小声问。', 2),
(2, 3, NULL, '太阳公公说：“别怕，我给你温暖。”', 3),
(2, 4, NULL, '雨姐姐说：“别怕，我给你喝水。”', 4),
(2, 5, NULL, '小种子鼓起勇气，使劲往上钻呀钻，终于探出了小脑袋，看见了蓝蓝的天。', 5),
(2, 6, NULL, '它一天天长大，变成了一朵漂亮的小花。晚安，勇敢的小种子。', 6);

UPDATE `story` SET `description` = '一颗害怕的小种子，在阳光和雨水的鼓励下勇敢长大。' WHERE `id` = 2;

-- 验证
SELECT 'story_page 分页数据' AS info, COUNT(*) AS cnt FROM story_page;
SELECT id, title, description FROM story;
