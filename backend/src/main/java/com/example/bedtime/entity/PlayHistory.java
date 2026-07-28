package com.example.bedtime.entity;

import com.baomidou.mybatisplus.annotation.*;
import lombok.Data;

import java.io.Serializable;
import java.time.LocalDateTime;

/**
 * 播放历史
 */
@Data
@TableName("play_history")
public class PlayHistory implements Serializable {

    @TableId(type = IdType.AUTO)
    private Long id;

    private Long userId;

    /** 关联的儿童档案 ID（可空） */
    private Long childId;

    private Long storyId;

    /** 已播放时长（秒） */
    private Integer durationPlayed;

    /** 上次朗读到的页码（0-based，用于"继续收听"恢复位置） */
    private Integer lastPage;

    /** 播放时间 */
    @TableField(fill = FieldFill.INSERT)
    private LocalDateTime playedAt;

    @TableField(fill = FieldFill.INSERT)
    private LocalDateTime createTime;

    @TableField(fill = FieldFill.INSERT_UPDATE)
    private LocalDateTime updateTime;

    @TableLogic
    private Integer deleted;
}
