package com.example.bedtime.dto;

import lombok.Data;

/**
 * 故事生成结果
 */
@Data
public class GenerateStoryResponse {

    private Long storyId;
    private String title;
    /** 故事正文（分段用 \n\n 分隔，便于前端逐段朗读） */
    private String content;
    /** 预计时长（秒） */
    private Integer durationSec;
    /** 来源 */
    private String source;
}
