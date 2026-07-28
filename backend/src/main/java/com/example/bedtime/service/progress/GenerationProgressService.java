package com.example.bedtime.service.progress;

import lombok.Data;
import org.springframework.stereotype.Service;

import java.util.concurrent.ConcurrentHashMap;

/**
 * 故事生成进度跟踪（内存版）
 * <p>
 * 用 ConcurrentHashMap 按 sessionId 存进度。App 轮询 GET /stories/progress/{sessionId} 获取实时进度。
 * <p>
 * 进度阶段：
 *   0-30  正在写故事（调 AI 文本生成）
 *   30-100 正在画插画（逐页 AI 生图，每页约占剩余比例）
 *   100   完成
 * <p>
 * 进程重启后进度丢失（个人项目可接受；生成失败时前端会拿到 FAILED 状态并提示）。
 * <p>
 * 设计说明：用 sessionId 而非 storyId 作为 key，因为 story 行要等 AI 文本生成完才插入
 * （标题/内容来自 AI）。完成时 progress 里回填真实 storyId，前端据此跳转详情页。
 */
@Service
public class GenerationProgressService {

    private final ConcurrentHashMap<String, Progress> progressMap = new ConcurrentHashMap<>();

    @Data
    public static class Progress {
        /** 会话 ID（UUID，由前端生成或后端生成） */
        private String sessionId;
        /** 故事 ID（生成完成后回填；PROCESSING 时为 null） */
        private Long storyId;
        /** 0-100 */
        private int percent;
        /** 当前阶段描述，如"正在写故事…"、"正在为第3页画插画…" */
        private String stage;
        /** 状态：PROCESSING / DONE / FAILED */
        private String status;
        /** 失败时的错误信息 */
        private String errorMsg;

        public static Progress of(String sessionId) {
            Progress p = new Progress();
            p.sessionId = sessionId;
            p.percent = 0;
            p.stage = "准备中…";
            p.status = "PROCESSING";
            return p;
        }
    }

    /** 初始化一条进度记录 */
    public void init(String sessionId) {
        progressMap.put(sessionId, Progress.of(sessionId));
    }

    /** 更新进度 */
    public void update(String sessionId, int percent, String stage) {
        Progress p = progressMap.get(sessionId);
        if (p != null) {
            // 进度只增不减，避免回退
            if (percent > p.percent) {
                p.setPercent(percent);
            }
            p.setStage(stage);
            p.setStatus("PROCESSING");
        }
    }

    /** 回填 storyId（文本生成完、story 行插入后调用） */
    public void setStoryId(String sessionId, Long storyId) {
        Progress p = progressMap.get(sessionId);
        if (p != null) {
            p.setStoryId(storyId);
        }
    }

    /** 标记完成 */
    public void markDone(String sessionId) {
        Progress p = progressMap.get(sessionId);
        if (p != null) {
            p.setPercent(100);
            p.setStage("完成");
            p.setStatus("DONE");
        }
    }

    /** 标记失败 */
    public void markFailed(String sessionId, String errorMsg) {
        Progress p = progressMap.get(sessionId);
        if (p != null) {
            p.setStage("生成失败");
            p.setStatus("FAILED");
            p.setErrorMsg(errorMsg);
        }
    }

    /** 查询进度（不存在则返回 null） */
    public Progress get(String sessionId) {
        return progressMap.get(sessionId);
    }

    /** 清理（完成后可调用，保留一段时间供前端最后一次查询也无妨） */
    public void remove(String sessionId) {
        progressMap.remove(sessionId);
    }
}
