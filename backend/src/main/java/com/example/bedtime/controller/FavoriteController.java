package com.example.bedtime.controller;

import com.example.bedtime.common.Result;
import com.example.bedtime.dto.FavoriteToggleResponse;
import com.example.bedtime.dto.PageResult;
import com.example.bedtime.dto.StoryListItemDto;
import com.example.bedtime.service.FavoriteService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * 收藏管理（需登录）
 */
@RestController
@RequestMapping("/favorites")
public class FavoriteController {

    @Autowired
    private FavoriteService favoriteService;

    /** 切换收藏状态 */
    @PostMapping("/{storyId}/toggle")
    public Result<FavoriteToggleResponse> toggle(@PathVariable Long storyId) {
        return Result.success(favoriteService.toggle(storyId));
    }

    /** 我的收藏列表（分页） */
    @GetMapping
    public Result<PageResult<StoryListItemDto>> list(
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "20") int size) {
        return Result.success(favoriteService.listStories(page, size));
    }

    /** 当前用户所有收藏 storyId（供前端批量标心） */
    @GetMapping("/ids")
    public Result<List<Long>> ids() {
        return Result.success(favoriteService.listFavoriteIds());
    }
}
