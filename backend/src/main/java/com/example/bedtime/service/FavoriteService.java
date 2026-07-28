package com.example.bedtime.service;

import cn.hutool.core.collection.CollUtil;
import cn.hutool.core.util.StrUtil;
import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.example.bedtime.common.BusinessException;
import com.example.bedtime.dto.FavoriteToggleResponse;
import com.example.bedtime.dto.PageResult;
import com.example.bedtime.dto.StoryListItemDto;
import com.example.bedtime.entity.Favorite;
import com.example.bedtime.entity.Story;
import com.example.bedtime.mapper.FavoriteMapper;
import com.example.bedtime.mapper.StoryMapper;
import com.example.bedtime.security.UserContext;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * 收藏服务
 */
@Slf4j
@Service
public class FavoriteService {

    @Autowired
    private FavoriteMapper favoriteMapper;

    @Autowired
    private StoryMapper storyMapper;

    /**
     * 切换收藏状态：已收藏则取消，未收藏则添加。
     * 返回切换后的状态。
     */
    public FavoriteToggleResponse toggle(Long storyId) {
        Long userId = UserContext.getUserId();
        Favorite existing = favoriteMapper.selectOne(
                new LambdaQueryWrapper<Favorite>()
                        .eq(Favorite::getUserId, userId)
                        .eq(Favorite::getStoryId, storyId)
                        .last("LIMIT 1")
        );
        FavoriteToggleResponse resp = new FavoriteToggleResponse();
        if (existing != null) {
            favoriteMapper.deleteById(existing.getId());
            resp.setFavorited(false);
        } else {
            // 防御性：确认故事存在
            Story story = storyMapper.selectById(storyId);
            if (story == null) {
                throw new BusinessException(404, "故事不存在");
            }
            Favorite fav = new Favorite();
            fav.setUserId(userId);
            fav.setStoryId(storyId);
            favoriteMapper.insert(fav);
            resp.setFavorited(true);
        }
        return resp;
    }

    /** 当前用户是否已收藏某故事 */
    public boolean isFavorited(Long storyId) {
        Long userId = UserContext.getUserId();
        if (userId == null) return false;
        Long count = favoriteMapper.selectCount(
                new LambdaQueryWrapper<Favorite>()
                        .eq(Favorite::getUserId, userId)
                        .eq(Favorite::getStoryId, storyId)
        );
        return count != null && count > 0;
    }

    /**
     * 批量查询当前用户已收藏的故事 ID 集合。
     * 供 StoryService.listStories 给列表项标红心用。
     *
     * @param storyIds 本页故事 ID 列表
     * @return 已收藏的 storyId 集合（空集表示无收藏）
     */
    public Set<Long> listFavoritedStoryIds(List<Long> storyIds) {
        Long userId = UserContext.getUserId();
        if (userId == null || CollUtil.isEmpty(storyIds)) {
            return Collections.emptySet();
        }
        List<Favorite> favors = favoriteMapper.selectList(
                new LambdaQueryWrapper<Favorite>()
                        .select(Favorite::getStoryId)
                        .eq(Favorite::getUserId, userId)
                        .in(Favorite::getStoryId, storyIds)
        );
        return favors.stream()
                .map(Favorite::getStoryId)
                .collect(Collectors.toCollection(HashSet::new));
    }

    /** 当前用户所有收藏的 storyId（供前端批量标心） */
    public List<Long> listFavoriteIds() {
        Long userId = UserContext.getUserId();
        List<Favorite> favors = favoriteMapper.selectList(
                new LambdaQueryWrapper<Favorite>()
                        .select(Favorite::getStoryId)
                        .eq(Favorite::getUserId, userId)
                        .orderByDesc(Favorite::getCreateTime)
        );
        return favors.stream()
                .map(Favorite::getStoryId)
                .collect(Collectors.toList());
    }

    /**
     * 当前用户的收藏故事列表（分页）。
     * 先分页查收藏记录（按收藏时间倒序），再批量取对应故事。
     */
    public PageResult<StoryListItemDto> listStories(int page, int size) {
        Long userId = UserContext.getUserId();
        Page<Favorite> p = favoriteMapper.selectPage(
                new Page<>(page, size),
                new LambdaQueryWrapper<Favorite>()
                        .eq(Favorite::getUserId, userId)
                        .orderByDesc(Favorite::getCreateTime)
        );
        List<Favorite> records = p.getRecords();
        if (CollUtil.isEmpty(records)) {
            return PageResult.of(Collections.emptyList(), p.getTotal(), (long) page, (long) size);
        }
        List<Long> storyIds = records.stream().map(Favorite::getStoryId).collect(Collectors.toList());
        List<Story> stories = storyMapper.selectBatchIds(storyIds);
        // 保持收藏顺序
        List<StoryListItemDto> list = storyIds.stream()
                .map(sid -> stories.stream().filter(s -> s.getId().equals(sid)).findFirst().orElse(null))
                .filter(s -> s != null)
                .map(this::toListDto)
                .collect(Collectors.toList());
        return PageResult.of(list, p.getTotal(), (long) page, (long) size);
    }

    /** Story -> StoryListItemDto（与 StoryService.toListDto 保持一致，避免循环依赖） */
    private StoryListItemDto toListDto(Story story) {
        StoryListItemDto dto = new StoryListItemDto();
        dto.setId(story.getId());
        dto.setTitle(story.getTitle());
        dto.setDescription(story.getDescription());
        dto.setCoverUrl(story.getCoverUrl());
        dto.setCategory(story.getCategory());
        dto.setDurationSec(story.getDurationSec());
        dto.setTags(story.getTags());
        dto.setFavorited(true); // 收藏列表里必然已收藏
        return dto;
    }
}
