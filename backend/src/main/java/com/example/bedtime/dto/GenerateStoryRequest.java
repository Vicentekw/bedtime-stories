package com.example.bedtime.dto;

import lombok.Data;

import javax.validation.constraints.NotBlank;
import javax.validation.constraints.Size;

/**
 * AI 故事生成请求
 */
@Data
public class GenerateStoryRequest {

    /** 故事主题，如"勇敢的小猫" */
    @NotBlank(message = "主题不能为空")
    @Size(max = 100, message = "主题不能超过100字")
    private String topic;

    /** 主角名字（可空，留空则由 AI 起名） */
    @Size(max = 30, message = "主角名不能超过30字")
    private String character;

    /** 场景设定，如"森林里"（可空） */
    @Size(max = 100, message = "场景不能超过100字")
    private String scene;

    /** 关联的儿童档案 ID（可空，用于个性化推荐用词） */
    private Long childId;

    /** 期望长度（分钟），默认 3 */
    private Integer lengthMin;

    /**
     * 瞬态字段：儿童档案信息（年龄/兴趣），不参与 DB 持久化。
     * 由 StoryService 在 startGenerationAsync 中根据 childId 加载后填充，
     * 供 StoryGenerationServiceImpl.buildUserPrompt 拼进 AI 提示词做个性化。
     */
    private String childInfo;
}
