package com.example.bedtime.service.ai;

import com.example.bedtime.dto.GenerateStoryRequest;
import com.example.bedtime.dto.GenerateStoryResponse;
import com.example.bedtime.entity.GenerationRecord;

/**
 * AI 故事生成服务接口
 */
public interface StoryGenerationService {

    /**
     * 调用大模型生成适龄故事
     *
     * @param request 生成请求
     * @return 生成结果（含故事正文）
     */
    GenerateStoryResponse generate(GenerateStoryRequest request);

    /**
     * 构建给大模型的系统提示词（约束 4-7 岁用词与正向结局）
     */
    String buildSystemPrompt();

    /**
     * 构建用户提示词
     */
    String buildUserPrompt(GenerateStoryRequest request);
}
