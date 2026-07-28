package com.example.bedtime.service;

import cn.hutool.core.collection.CollUtil;
import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.example.bedtime.dto.HistoryItemDto;
import com.example.bedtime.dto.PageResult;
import com.example.bedtime.entity.PlayHistory;
import com.example.bedtime.entity.Story;
import com.example.bedtime.mapper.PlayHistoryMapper;
import com.example.bedtime.mapper.StoryMapper;
import com.example.bedtime.security.UserContext;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.Collections;
import java.util.List;
import java.util.stream.Collectors;

/**
 * 播放历史服务。
 * 记录粒度：进入故事详情即记录一次（更新 played_at = now）。
 */
@Slf4j
@Service
public class PlayHistoryService {

    @Autowired
    private PlayHistoryMapper playHistoryMapper;

    @Autowired
    private StoryMapper storyMapper;

    /**
     * 记录打开故事/朗读进度：upsert 语义。
     * 若当前用户对该故事已有历史记录，则更新 played_at = now（"最近听过"前移）+ last_page；
     * 否则插入一条新记录。
     *
     * @param storyId 故事 ID
     * @param childId 关联儿童档案（可空）
     * @param page    上次朗读页码（0-based，可空；为空时 last_page 保持不变/置 0）
     */
    public void recordOpen(Long storyId, Long childId, Integer page) {
        Long userId = UserContext.getUserId();
        PlayHistory existing = playHistoryMapper.selectOne(
                new LambdaQueryWrapper<PlayHistory>()
                        .eq(PlayHistory::getUserId, userId)
                        .eq(PlayHistory::getStoryId, storyId)
                        .orderByDesc(PlayHistory::getPlayedAt)
                        .last("LIMIT 1")
        );
        if (existing != null) {
            existing.setPlayedAt(LocalDateTime.now());
            if (childId != null) {
                existing.setChildId(childId);
            }
            if (page != null) {
                existing.setLastPage(page);
            }
            playHistoryMapper.updateById(existing);
        } else {
            PlayHistory record = new PlayHistory();
            record.setUserId(userId);
            record.setStoryId(storyId);
            record.setChildId(childId);
            record.setDurationPlayed(0);
            record.setLastPage(page != null ? page : 0);
            record.setPlayedAt(LocalDateTime.now());
            playHistoryMapper.insert(record);
        }
    }

    /**
     * 当前用户的收听历史（按 played_at 倒序，分页）。
     */
    public PageResult<HistoryItemDto> listStories(int page, int size) {
        Long userId = UserContext.getUserId();
        Page<PlayHistory> p = playHistoryMapper.selectPage(
                new Page<>(page, size),
                new LambdaQueryWrapper<PlayHistory>()
                        .eq(PlayHistory::getUserId, userId)
                        .orderByDesc(PlayHistory::getPlayedAt)
        );
        List<PlayHistory> records = p.getRecords();
        if (CollUtil.isEmpty(records)) {
            return PageResult.of(Collections.emptyList(), p.getTotal(), (long) page, (long) size);
        }
        List<Long> storyIds = records.stream().map(PlayHistory::getStoryId).collect(Collectors.toList());
        List<Story> stories = storyMapper.selectBatchIds(storyIds);
        // 保持历史顺序
        List<HistoryItemDto> list = storyIds.stream()
                .map(sid -> {
                    Story s = stories.stream().filter(x -> x.getId().equals(sid)).findFirst().orElse(null);
                    PlayHistory h = records.stream().filter(x -> x.getStoryId().equals(sid)).findFirst().orElse(null);
                    if (s == null || h == null) return null;
                    return toDto(s, h.getPlayedAt(), h.getLastPage());
                })
                .filter(x -> x != null)
                .collect(Collectors.toList());
        return PageResult.of(list, p.getTotal(), (long) page, (long) size);
    }

    private HistoryItemDto toDto(Story story, LocalDateTime playedAt, Integer lastPage) {
        HistoryItemDto dto = new HistoryItemDto();
        dto.setId(story.getId());
        dto.setTitle(story.getTitle());
        dto.setDescription(story.getDescription());
        dto.setCoverUrl(story.getCoverUrl());
        dto.setCategory(story.getCategory());
        dto.setDurationSec(story.getDurationSec());
        dto.setTags(story.getTags());
        dto.setPlayedAt(playedAt);
        dto.setLastPage(lastPage);
        return dto;
    }
}
