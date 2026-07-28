package com.example.bedtime.dto;

import lombok.Data;

/**
 * 故事列表项（瘦身版，不含正文分页）
 */
@Data
public class StoryListItemDto {

    private Long id;
    private String title;
    private String description;
    private String coverUrl;
    private String category;
    private Integer durationSec;
    private String tags;

    /** 当前用户是否已收藏（未登录时为 null，不输出） */
    private Boolean favorited;
}
