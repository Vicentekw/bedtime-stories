package com.example.bedtime.entity;

import com.baomidou.mybatisplus.annotation.*;
import lombok.Data;

import java.io.Serializable;
import java.time.LocalDateTime;

/**
 * AI 生成记录
 */
@Data
@TableName("generation_record")
public class GenerationRecord implements Serializable {

    @TableId(type = IdType.AUTO)
    private Long id;

    private Long userId;

    /** 关联的儿童档案 ID（可空） */
    private Long childId;

    /** 用户输入的提示词 */
    private String prompt;

    /** 生成参数（JSON：主题/角色/场景等） */
    private String params;

    /** 生成的故事 ID */
    private Long storyId;

    @TableField(fill = FieldFill.INSERT)
    private LocalDateTime createTime;

    @TableField(fill = FieldFill.INSERT_UPDATE)
    private LocalDateTime updateTime;

    @TableLogic
    private Integer deleted;
}
