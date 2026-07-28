package com.example.bedtime.service;

import cn.hutool.core.util.IdUtil;
import cn.hutool.core.util.StrUtil;
import cn.hutool.json.JSONUtil;
import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.example.bedtime.dto.CategoryDto;
import com.example.bedtime.dto.GenerateStoryRequest;
import com.example.bedtime.dto.GenerateStoryResponse;
import com.example.bedtime.dto.HistoryItemDto;
import com.example.bedtime.dto.PageResult;
import com.example.bedtime.dto.StoryListItemDto;
import com.example.bedtime.entity.ChildProfile;
import com.example.bedtime.entity.GenerationRecord;
import com.example.bedtime.entity.Story;
import com.example.bedtime.entity.StoryPage;
import com.example.bedtime.mapper.GenerationRecordMapper;
import com.example.bedtime.mapper.StoryMapper;
import com.example.bedtime.mapper.StoryPageMapper;
import com.example.bedtime.security.UserContext;
import com.example.bedtime.service.ai.StoryGenerationService;
import com.example.bedtime.service.image.ImageService;
import com.example.bedtime.service.progress.GenerationProgressService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.stream.Collectors;

@Slf4j
@Service
public class StoryService {

    @Autowired
    private StoryMapper storyMapper;

    @Autowired
    private StoryPageMapper storyPageMapper;

    @Autowired
    private GenerationRecordMapper generationRecordMapper;

    @Autowired
    private StoryGenerationService aiService;

    @Autowired
    private ImageService imageService;

    @Autowired
    private GenerationProgressService progressService;

    @Autowired
    private ChildProfileService childProfileService;

    @Autowired
    private FavoriteService favoriteService;

    @Autowired
    private PlayHistoryService playHistoryService;

    /** 故事生成专用线程池（生成耗时较长，独立线程池避免阻塞主流程） */
    private final ExecutorService generationExecutor = Executors.newFixedThreadPool(4);

    /**
     * 异步启动故事生成，立即返回会话 ID。
     * <p>
     * 前端拿到 sessionId 后轮询 GET /stories/progress/{sessionId} 获取实时进度，
     * 完成后从进度响应里取 storyId 跳转详情页。
     *
     * @return 生成会话 ID（UUID）
     */
    public String startGenerationAsync(GenerateStoryRequest request) {
        Long userId = UserContext.getUserId();
        String sessionId = IdUtil.fastSimpleUUID();
        progressService.init(sessionId);

        // 捕获请求快照（异步线程里 UserContext 不可用）
        GenerateStoryRequest req = copyRequest(request);
        // 个性化：若指定了儿童档案，在此处（UserContext 仍可用）加载档案信息拼进提示词
        enrichChildInfo(req);

        generationExecutor.submit(() -> {
            try {
                runGeneration(sessionId, req, userId);
            } catch (Exception e) {
                log.error("异步生成故事失败 sessionId={}", sessionId, e);
                progressService.markFailed(sessionId, e.getMessage());
            }
        });

        return sessionId;
    }

    /**
     * 根据 req.childId 加载儿童档案，把年龄/兴趣拼成 childInfo 瞬态字段，
     * 供 StoryGenerationServiceImpl.buildUserPrompt 读取做个性化。
     * 档案不存在或字段为空时静默跳过，不影响生成。
     */
    private void enrichChildInfo(GenerateStoryRequest req) {
        if (req.getChildId() == null) return;
        ChildProfile profile = childProfileService.getById(req.getChildId());
        if (profile == null) return;
        StringBuilder info = new StringBuilder();
        if (profile.getAge() != null) {
            info.append(profile.getAge()).append("岁");
        }
        if (StrUtil.isNotBlank(profile.getInterests())) {
            if (info.length() > 0) info.append("，");
            info.append("喜欢").append(profile.getInterests());
        }
        if (info.length() > 0) {
            req.setChildInfo(info.toString());
        }
    }

    /** 实际生成逻辑（在异步线程里执行，实时更新进度） */
    private void runGeneration(String sessionId, GenerateStoryRequest request, Long userId) {
        // 1. 调 AI 生成文本（进度 0 -> 30）
        progressService.update(sessionId, 5, "正在构思故事…");
        GenerateStoryResponse resp = aiService.generate(request);
        progressService.update(sessionId, 30, "故事写好了，开始画插画…");

        // 2. 存故事
        Story story = new Story();
        story.setTitle(resp.getTitle());
        story.setContent(resp.getContent());
        story.setDescription(buildDescription(resp.getContent(), request.getTopic()));
        story.setSource(resp.getSource());
        story.setDurationSec(resp.getDurationSec());
        story.setAgeMin(4);
        story.setAgeMax(7);
        story.setAuthorId(userId);
        story.setCategory(guessCategory(request.getTopic()));
        storyMapper.insert(story);
        progressService.setStoryId(sessionId, story.getId());

        // 3. 拆分页 + 逐页生成插画（进度 30 -> 100）
        List<StoryPage> pages = splitIntoPagesWithProgress(sessionId, story.getId(), resp.getContent(), request.getTopic());
        for (StoryPage page : pages) {
            storyPageMapper.insert(page);
        }

        // 4. 封面取第一页图
        if (!pages.isEmpty()) {
            story.setCoverUrl(pages.get(0).getImageUrl());
            storyMapper.updateById(story);
        }

        // 5. 记录生成历史
        GenerationRecord record = new GenerationRecord();
        record.setUserId(userId);
        record.setChildId(request.getChildId());
        record.setPrompt(request.getTopic());
        record.setParams(JSONUtil.toJsonStr(request));
        record.setStoryId(story.getId());
        generationRecordMapper.insert(record);

        resp.setStoryId(story.getId());
        progressService.markDone(sessionId);
        log.info("故事生成完成 sessionId={}, storyId={}, 共{}页", sessionId, story.getId(), pages.size());
    }

    /** 复制请求对象（脱离 UserContext，供异步线程使用） */
    private GenerateStoryRequest copyRequest(GenerateStoryRequest src) {
        GenerateStoryRequest copy = new GenerateStoryRequest();
        copy.setTopic(src.getTopic());
        copy.setCharacter(src.getCharacter());
        copy.setScene(src.getScene());
        copy.setChildId(src.getChildId());
        copy.setLengthMin(src.getLengthMin());
        copy.setChildInfo(src.getChildInfo());
        return copy;
    }

    /** 查询生成进度（供前端轮询） */
    public GenerationProgressService.Progress getProgress(String sessionId) {
        return progressService.get(sessionId);
    }

    /**
     * 拆分页并逐页生成插画，实时更新进度（30% -> 100%）。
     * 进度按页均分：第 i 页生成时 percent = 30 + (i / totalPages) * 70。
     */
    private List<StoryPage> splitIntoPagesWithProgress(String sessionId, Long storyId, String content, String promptHint) {
        List<StoryPage> pages = new ArrayList<>();
        if (StrUtil.isBlank(content)) return pages;
        String[] parts = content.split("\\n\\n+");
        // 先收集有效段，确定总页数
        List<String> texts = new ArrayList<>();
        for (String part : parts) {
            String t = part.trim();
            if (!t.isEmpty()) texts.add(t);
        }
        int total = texts.size();
        for (int i = 0; i < total; i++) {
            String text = texts.get(i);
            int pageNo = i + 1;
            // 更新进度：30 -> 100，按页均分 70%
            int percent = 30 + (int) ((i + 1) * 70.0 / total);
            progressService.update(sessionId, percent, "正在为第 " + pageNo + "/" + total + " 页画插画…");

            StoryPage page = new StoryPage();
            page.setStoryId(storyId);
            page.setPageNo(pageNo);
            page.setText(text);
            page.setSort(pageNo);
            // 用本页正文作为插图提示，让每页插画与内容相关
            page.setImageUrl(imageService.generateImage(text, pageNo));
            pages.add(page);
        }
        return pages;
    }

    /**
     * AI 生成故事：调用大模型 -> 拆分页 -> 生成占位图 -> 存库 -> 记录历史
     * <p>
     * 保留同步版本供内部/脚本调用；App 走 startGenerationAsync + 轮询进度。
     */
    public GenerateStoryResponse generate(GenerateStoryRequest request) {
        Long userId = UserContext.getUserId();

        // 1. 调 AI 生成
        GenerateStoryResponse resp = aiService.generate(request);

        // 2. 存故事
        Story story = new Story();
        story.setTitle(resp.getTitle());
        story.setContent(resp.getContent());
        story.setDescription(buildDescription(resp.getContent(), request.getTopic()));
        story.setSource(resp.getSource());
        story.setDurationSec(resp.getDurationSec());
        story.setAgeMin(4);
        story.setAgeMax(7);
        story.setAuthorId(userId);
        story.setCategory(guessCategory(request.getTopic()));
        storyMapper.insert(story);

        // 3. 拆分页 + 生成占位图
        List<StoryPage> pages = splitIntoPages(story.getId(), resp.getContent(), request.getTopic());
        for (StoryPage page : pages) {
            storyPageMapper.insert(page);
        }

        // 4. 封面取第一页图
        if (!pages.isEmpty()) {
            story.setCoverUrl(pages.get(0).getImageUrl());
            storyMapper.updateById(story);
        }

        // 5. 记录生成历史
        GenerationRecord record = new GenerationRecord();
        record.setUserId(userId);
        record.setChildId(request.getChildId());
        record.setPrompt(request.getTopic());
        record.setParams(JSONUtil.toJsonStr(request));
        record.setStoryId(story.getId());
        generationRecordMapper.insert(record);

        resp.setStoryId(story.getId());
        return resp;
    }

    /** 查询单条故事 */
    public Story getById(Long id) {
        return storyMapper.selectById(id);
    }

    /** 分页查询故事列表 */
    public PageResult<StoryListItemDto> listStories(String category, int page, int size) {
        LambdaQueryWrapper<Story> wrapper = new LambdaQueryWrapper<>();
        if (StrUtil.isNotBlank(category)) {
            wrapper.eq(Story::getCategory, category);
        }
        wrapper.orderByDesc(Story::getCreateTime);

        Page<Story> pageResult = storyMapper.selectPage(new Page<>(page, size), wrapper);
        List<Story> records = pageResult.getRecords();

        List<StoryListItemDto> list = records.stream()
                .map(this::toListDto)
                .collect(Collectors.toList());

        // 登录态下批量标红心（/stories 是公开路径，未登录时 getUserId() 为 null，跳过）
        Long userId = UserContext.getUserId();
        if (userId != null && !list.isEmpty()) {
            List<Long> storyIds = records.stream().map(Story::getId).collect(Collectors.toList());
            Set<Long> favoritedIds = favoriteService.listFavoritedStoryIds(storyIds);
            for (StoryListItemDto dto : list) {
                dto.setFavorited(favoritedIds.contains(dto.getId()));
            }
        }

        return PageResult.of(list, pageResult.getTotal(), (long) page, (long) size);
    }

    /** 记录打开故事/朗读进度（进入详情页或停止朗读时调用） */
    public void recordHistory(Long storyId, Long childId, Integer page) {
        playHistoryService.recordOpen(storyId, childId, page);
    }

    /** 收听历史列表（分页，按 played_at 倒序） */
    public PageResult<HistoryItemDto> listHistory(int page, int size) {
        return playHistoryService.listStories(page, size);
    }

    /** 分类列表（含每类数量） */
    public List<CategoryDto> getCategories() {
        List<Story> all = storyMapper.selectList(null);
        List<CategoryDto> result = new ArrayList<>();
        all.stream()
                .filter(s -> StrUtil.isNotBlank(s.getCategory()))
                .collect(Collectors.groupingBy(Story::getCategory, Collectors.counting()))
                .forEach((name, count) -> {
                    CategoryDto dto = new CategoryDto();
                    dto.setName(name);
                    dto.setCount(count);
                    result.add(dto);
                });
        return result;
    }

    /** 查询故事分页数据（绘本核心） */
    public List<StoryPage> getPages(Long storyId) {
        return storyPageMapper.selectList(
                new LambdaQueryWrapper<StoryPage>()
                        .eq(StoryPage::getStoryId, storyId)
                        .orderByAsc(StoryPage::getSort)
        );
    }

    /** 若故事无分页数据，按 content 动态拆分并补图（兜底） */
    public List<StoryPage> getOrBuildPages(Long storyId) {
        List<StoryPage> pages = getPages(storyId);
        if (!pages.isEmpty()) {
            return pages;
        }
        Story story = storyMapper.selectById(storyId);
        if (story == null || StrUtil.isBlank(story.getContent())) {
            return pages;
        }
        // 动态拆分并持久化
        List<StoryPage> built = splitIntoPages(storyId, story.getContent(),
                StrUtil.blankToDefault(story.getCategory(), story.getTitle()));
        for (StoryPage p : built) {
            storyPageMapper.insert(p);
        }
        // 回填封面
        if (!built.isEmpty() && StrUtil.isBlank(story.getCoverUrl())) {
            story.setCoverUrl(built.get(0).getImageUrl());
            storyMapper.updateById(story);
        }
        return built;
    }

    // ---------- 私有方法 ----------

    /** 把故事正文按 \n\n 拆成分页，每页生成占位图 */
    private List<StoryPage> splitIntoPages(Long storyId, String content, String promptHint) {
        List<StoryPage> pages = new ArrayList<>();
        if (StrUtil.isBlank(content)) return pages;
        String[] parts = content.split("\\n\\n+");
        for (int i = 0; i < parts.length; i++) {
            String text = parts[i].trim();
            if (text.isEmpty()) continue;
            StoryPage page = new StoryPage();
            page.setStoryId(storyId);
            page.setPageNo(i + 1);
            page.setText(text);
            page.setSort(i + 1);
            // 用本页正文作为插图提示，让每页插画与内容相关（而非统一按主题生成星空）
            page.setImageUrl(imageService.generateImage(text, i + 1));
            pages.add(page);
        }
        return pages;
    }

    /** 生成列表简介：取第一段，截断 */
    private String buildDescription(String content, String topic) {
        if (StrUtil.isBlank(content)) return "关于" + StrUtil.blankToDefault(topic, "宝贝") + "的故事";
        String firstPara = content.split("\\n\\n+")[0].trim();
        return StrUtil.maxLength(firstPara, 30);
    }

    /** 根据主题猜分类 */
    private String guessCategory(String topic) {
        if (StrUtil.isBlank(topic)) return "生活";
        if (topic.contains("猫") || topic.contains("熊") || topic.contains("兔") || topic.contains("鱼") || topic.contains("鸟"))
            return "动物";
        if (topic.contains("月") || topic.contains("星") || topic.contains("云") || topic.contains("彩虹"))
            return "奇幻";
        if (topic.contains("森林") || topic.contains("海") || topic.contains("山"))
            return "冒险";
        if (topic.contains("种子") || topic.contains("花") || topic.contains("雨") || topic.contains("太阳"))
            return "生活";
        return "奇幻";
    }

    /** Story -> StoryListItemDto */
    private StoryListItemDto toListDto(Story story) {
        StoryListItemDto dto = new StoryListItemDto();
        dto.setId(story.getId());
        dto.setTitle(story.getTitle());
        dto.setDescription(story.getDescription());
        dto.setCoverUrl(story.getCoverUrl());
        dto.setCategory(story.getCategory());
        dto.setDurationSec(story.getDurationSec());
        dto.setTags(story.getTags());
        return dto;
    }
}
