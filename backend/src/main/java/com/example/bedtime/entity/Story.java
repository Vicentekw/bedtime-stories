package com.example.bedtime.entity;

import com.baomidou.mybatisplus.annotation.*;
import lombok.Data;

import java.io.Serializable;
import java.time.LocalDateTime;

/**
 * 故事
 */
@Data
@TableName("story")
public class Story implements Serializable {

    @TableId(type = IdType.AUTO)
    private Long id;

    private String title;

    /** 故事正文（分段用 \n\n 分隔） */
    private String content;

    /** 列表简介 */
    private String description;

    /** 封面 URL */
    private String coverUrl;

    /** 来源：AI / PRESET */
    private String source;

    /** 分类：动物 / 冒险 / 奇幻 / 生活 / 科普 */
    private String category;

    /** 适合年龄 */
    private Integer ageMin;
    private Integer ageMax;

    /** 预计时长（秒） */
    private Integer durationSec;

    /** 标签（逗号分隔） */
    private String tags;

    /** 创建者：预置库为 0，AI 生成时为用户 ID */
    private Long authorId;

    @TableField(fill = FieldFill.INSERT)
    private LocalDateTime createTime;

    @TableField(fill = FieldFill.INSERT_UPDATE)
    private LocalDateTime updateTime;

    @TableLogic
    private Integer deleted;
}
