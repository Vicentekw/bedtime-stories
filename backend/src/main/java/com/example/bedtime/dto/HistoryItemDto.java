package com.example.bedtime.dto;

import lombok.Data;
import lombok.EqualsAndHashCode;

import java.time.LocalDateTime;

/**
 * 收听历史列表项（继承故事列表字段，额外带播放时间）
 */
@Data
@EqualsAndHashCode(callSuper = true)
public class HistoryItemDto extends StoryListItemDto {

    /** 上次播放时间 */
    private LocalDateTime playedAt;
}
