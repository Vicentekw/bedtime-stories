package com.example.bedtime.dto;

import lombok.Data;

/**
 * 收藏切换响应
 */
@Data
public class FavoriteToggleResponse {

    /** 切换后是否已收藏 */
    private Boolean favorited;
}
