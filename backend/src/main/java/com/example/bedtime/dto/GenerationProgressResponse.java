package com.example.bedtime.dto;

import lombok.Data;

/**
 * 故事生成进度响应
 */
@Data
public class GenerationProgressResponse {
    /** 会话 ID */
    private String sessionId;
    /** 故事 ID（生成完成后回填；PROCESSING 时为 null） */
    private Long storyId;
    /** 进度百分比 0-100 */
    private Integer percent;
    /** 当前阶段描述 */
    private String stage;
    /** 状态：PROCESSING / DONE / FAILED */
    private String status;
    /** 失败时的错误信息 */
    private String errorMsg;
}
