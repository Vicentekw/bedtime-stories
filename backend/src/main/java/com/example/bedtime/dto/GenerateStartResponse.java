package com.example.bedtime.dto;

import lombok.Data;

/**
 * 异步生成故事的启动响应（仅返回会话 ID，前端用它轮询进度）
 */
@Data
public class GenerateStartResponse {
    /** 生成会话 ID（用于轮询进度） */
    private String sessionId;
}
