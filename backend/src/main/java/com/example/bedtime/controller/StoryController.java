package com.example.bedtime.controller;

import com.example.bedtime.common.BusinessException;
import com.example.bedtime.common.Result;
import com.example.bedtime.dto.*;
import com.example.bedtime.entity.Story;
import com.example.bedtime.entity.StoryPage;
import com.example.bedtime.service.StoryService;
import com.example.bedtime.service.progress.GenerationProgressService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import javax.validation.Valid;
import java.util.List;

@RestController
@RequestMapping("/stories")
public class StoryController {

    @Autowired
    private StoryService storyService;

    /** 分页查询故事列表（公开） */
    @GetMapping
    public Result<PageResult<StoryListItemDto>> list(
            @RequestParam(required = false) String category,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "20") int size) {
        return Result.success(storyService.listStories(category, page, size));
    }

    /** 分类列表（公开） */
    @GetMapping("/categories")
    public Result<List<CategoryDto>> categories() {
        return Result.success(storyService.getCategories());
    }

    /**
     * 异步启动 AI 生成故事，立即返回会话 ID。
     * 前端轮询 GET /stories/progress/{sessionId} 获取进度，完成后取 storyId 跳转。
     */
    @PostMapping("/generate")
    public Result<GenerateStartResponse> generate(@Valid @RequestBody GenerateStoryRequest request) {
        String sessionId = storyService.startGenerationAsync(request);
        GenerateStartResponse resp = new GenerateStartResponse();
        resp.setSessionId(sessionId);
        return Result.success(resp);
    }

    /** 查询生成进度（前端轮询） */
    @GetMapping("/progress/{sessionId}")
    public Result<GenerationProgressResponse> progress(@PathVariable String sessionId) {
        GenerationProgressService.Progress p = storyService.getProgress(sessionId);
        if (p == null) {
            throw new BusinessException(404, "进度不存在或已过期");
        }
        GenerationProgressResponse resp = new GenerationProgressResponse();
        resp.setSessionId(p.getSessionId());
        resp.setStoryId(p.getStoryId());
        resp.setPercent(p.getPercent());
        resp.setStage(p.getStage());
        resp.setStatus(p.getStatus());
        resp.setErrorMsg(p.getErrorMsg());
        return Result.success(resp);
    }

    /** 查询单条故事（id 限定为数字，避免与 /history 等字面量路由冲突） */
    @GetMapping("/{id:[0-9]+}")
    public Result<Story> getById(@PathVariable Long id) {
        Story story = storyService.getById(id);
        if (story == null) {
            throw new BusinessException(404, "故事不存在");
        }
        return Result.success(story);
    }

    /** 查询故事分页数据（绘本核心，需鉴权） */
    @GetMapping("/{id:[0-9]+}/pages")
    public Result<List<StoryPage>> getPages(@PathVariable Long id) {
        Story story = storyService.getById(id);
        if (story == null) {
            throw new BusinessException(404, "故事不存在");
        }
        return Result.success(storyService.getOrBuildPages(id));
    }

    /** 收听历史列表（分页，按 played_at 倒序） */
    @GetMapping("/history")
    public Result<PageResult<HistoryItemDto>> history(
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "20") int size) {
        return Result.success(storyService.listHistory(page, size));
    }

    /** 记录打开故事/朗读进度（进入详情页或停止朗读时调用，upsert played_at + last_page） */
    @PostMapping("/{id:[0-9]+}/history")
    public Result<Void> recordHistory(@PathVariable Long id,
                                      @RequestParam(required = false) Long childId,
                                      @RequestParam(required = false) Integer page) {
        storyService.recordHistory(id, childId, page);
        return Result.success(null);
    }
}
