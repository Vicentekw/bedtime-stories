package com.example.bedtime.service.ai;

import cn.hutool.core.util.StrUtil;
import cn.hutool.json.JSONArray;
import cn.hutool.json.JSONObject;
import cn.hutool.json.JSONUtil;
import com.example.bedtime.common.BusinessException;
import com.example.bedtime.config.AppConfig;
import com.example.bedtime.dto.GenerateStoryRequest;
import com.example.bedtime.dto.GenerateStoryResponse;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import java.util.Collections;

/**
 * AI 故事生成服务实现：调用兼容 OpenAI 协议的大模型接口
 * （通义千问 / 豆包 / GLM / DeepSeek 均兼容此协议）
 */
@Slf4j
@Service
public class StoryGenerationServiceImpl implements StoryGenerationService {

    @Autowired
    private AppConfig appConfig;

    private final RestTemplate restTemplate = new RestTemplate();

    @Override
    public GenerateStoryResponse generate(GenerateStoryRequest request) {
        if (StrUtil.isBlank(appConfig.getAi().getApiKey())) {
            // 未配置 AI Key 时，返回一个本地兜底故事，保证 App 能跑通
            log.warn("AI API Key 未配置，返回本地兜底故事");
            return localFallback(request);
        }

        String systemPrompt = buildSystemPrompt();
        String userPrompt = buildUserPrompt(request);

        JSONObject body = new JSONObject();
        body.set("model", appConfig.getAi().getModel());
        body.set("temperature", 0.85);
        body.set("max_tokens", 1500);

        JSONArray messages = new JSONArray();
        messages.set(new JSONObject().set("role", "system").set("content", systemPrompt));
        messages.set(new JSONObject().set("role", "user").set("content", userPrompt));
        body.set("messages", messages);

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        headers.setBearerAuth(appConfig.getAi().getApiKey());

        try {
            String resp = restTemplate.postForObject(
                    appConfig.getAi().getApiUrl(),
                    new HttpEntity<>(body.toString(), headers),
                    String.class
            );

            String content = JSONUtil.parseObj(resp)
                    .getJSONArray("choices")
                    .getJSONObject(0)
                    .getJSONObject("message")
                    .getStr("content");

            return parseStory(content);
        } catch (Exception e) {
            log.error("AI 生成失败，降级本地兜底", e);
            return localFallback(request);
        }
    }

    /**
     * 系统提示词：严格约束适龄性
     * - 4-7 岁用词简单、短句
     * - 无暴力、恐怖、负面
     * - 温柔、正向结局
     * - 输出 JSON 便于解析
     */
    @Override
    public String buildSystemPrompt() {
        return "你是一位温柔的儿童故事作家，专门为 4-7 岁学龄前儿童创作睡前故事。\n" +
                "创作要求：\n" +
                "1. 语言简单温柔，多用短句，适合家长朗读。\n" +
                "2. 多用拟声词（如“呼呼”“叮咚”“咕噜噜”）、感官描写（颜色、声音、触感、气味）和可爱的对话，避免平铺直叙。\n" +
                "3. 情节要生动有起伏：可以有小小的困难或意外，但一定要有温暖正向的结局，让孩子安心入睡。\n" +
                "4. 每个自然段是一个绘本画面（1-2 句），便于配图，共 6-8 段。\n" +
                "5. 绝对禁止出现暴力、恐怖、死亡、惊吓、负面情绪等内容。\n" +
                "6. 故事长度控制在 3-5 分钟朗读时长（约 500-900 字）。\n" +
                "7. 故事正文用自然段分隔，每段用两个换行符 \\n\\n 分隔。\n" +
                "8. 只输出 JSON，格式：{\"title\":\"故事标题\",\"content\":\"正文\"}，不要输出任何其他内容。";
    }

    @Override
    public String buildUserPrompt(GenerateStoryRequest request) {
        StringBuilder sb = new StringBuilder();
        sb.append("请创作一个睡前故事。");
        sb.append("\n主题：").append(request.getTopic());

        if (StrUtil.isNotBlank(request.getCharacter())) {
            sb.append("\n主角名字：").append(request.getCharacter());
        }
        if (StrUtil.isNotBlank(request.getScene())) {
            sb.append("\n场景：").append(request.getScene());
        }
        // 个性化：儿童档案信息（年龄/兴趣），让用词与主题更贴合听众
        if (StrUtil.isNotBlank(request.getChildInfo())) {
            sb.append("\n听众：一个").append(request.getChildInfo()).append("的孩子，请据此调整用词难度与情节偏好。");
        }
        int minutes = request.getLengthMin() == null ? 3 : request.getLengthMin();
        sb.append("\n朗读时长：约").append(minutes).append("分钟");
        sb.append("\n请直接输出 JSON。");
        return sb.toString();
    }

    /**
     * 从大模型输出解析故事
     *
     * 兼容三类模型输出问题：
     * 1. 推理模型（如 MiniMax-M3）会输出 &lt;think&gt;...&lt;/think&gt; 思考块 —— 过滤掉
     * 2. 模型可能在 JSON 外加 ```json 包裹 —— 剥离
     * 3. 模型输出的 JSON 里 content 值可能含未转义的真换行符，破坏严格 JSON 解析
     *    —— 用正则按字段提取，不依赖 JSON.parse 的严格性
     */
    private GenerateStoryResponse parseStory(String content) {
        if (StrUtil.isBlank(content)) {
            throw new BusinessException(500, "AI 返回内容为空");
        }

        // 1. 过滤推理模型的思考块 <think>...</think>（含跨行，非贪婪）
        String text = content.replaceAll("(?s)<think>.*?</think>", "").trim();

        // 2. 剥离 ```json ... ``` 包裹
        if (text.startsWith("```")) {
            text = text.replaceAll("^```(json)?", "").replaceAll("```$", "").trim();
        }

        // 3. 先尝试严格 JSON 解析（多数模型输出规范时直接成功）
        try {
            JSONObject obj = JSONUtil.parseObj(text);
            return buildResponse(obj.getStr("title"), obj.getStr("content"));
        } catch (Exception ignored) {
            // 严格解析失败，降级为正则提取（兼容未转义换行）
        }

        // 4. 正则提取 title 和 content（key 顺序不固定，分别匹配）
        //    "title":"..."  —— content 内的引号是中文引号 “ ”，不会和英文双引号冲突
        String title = extractJsonField(text, "title");
        String body = extractJsonField(text, "content");

        if (StrUtil.isBlank(title) || StrUtil.isBlank(body)) {
            log.warn("AI 输出解析失败，原始内容前 300 字: {}", text.substring(0, Math.min(text.length(), 300)));
            throw new BusinessException(500, "AI 返回内容无法解析为故事");
        }
        return buildResponse(title, body);
    }

    /**
     * 从 JSON 文本中提取某个字符串字段的值。
     * 兼容字段值内含真换行符（不被严格 JSON 接受）的情况：
     * 匹配 "key" 后面紧跟 : " ，然后到下一个未转义的英文双引号为止。
     */
    private String extractJsonField(String json, String field) {
        // (?s) 让 . 匹配换行；非贪婪到下一个 "
        java.util.regex.Pattern p = java.util.regex.Pattern.compile(
                "\"" + field + "\"\\s*:\\s*\"((?s:.*?))\"\\s*[,}]"
        );
        java.util.regex.Matcher m = p.matcher(json);
        if (m.find()) {
            String val = m.group(1);
            // 还原 JSON 转义序列
            return val.replace("\\n", "\n")
                      .replace("\\\"", "\"")
                      .replace("\\\\", "\\")
                      .replace("\\t", "\t");
        }
        return null;
    }

    private GenerateStoryResponse buildResponse(String title, String content) {
        if (StrUtil.isBlank(title) || StrUtil.isBlank(content)) {
            throw new BusinessException(500, "AI 返回的标题或正文为空");
        }
        GenerateStoryResponse resp = new GenerateStoryResponse();
        resp.setTitle(title);
        resp.setContent(content);
        resp.setSource("AI");
        resp.setDurationSec(estimateDuration(content));
        return resp;
    }

    /** 估算朗读时长：按每分钟 220 字估算 */
    private Integer estimateDuration(String content) {
        if (StrUtil.isBlank(content)) return 180;
        int chars = content.length();
        return Math.max(60, (int) (chars / 220.0 * 60));
    }

    /** 本地兜底故事（未配置 AI Key 时使用，保证流程跑通） */
    private GenerateStoryResponse localFallback(GenerateStoryRequest request) {
        GenerateStoryResponse resp = new GenerateStoryResponse();
        String name = StrUtil.blankToDefault(request.getCharacter(), "小星");
        String topic = request.getTopic();

        resp.setTitle("关于" + topic + "的睡前故事");
        resp.setContent(
                "夜幕慢慢降临，天空变成了一块深蓝色的软被子。\n\n" +
                name + "是一个善良又勇敢的小朋友。今天晚上，" + name +
                "要开始一段奇妙的小旅行。\n\n" +
                "月光像牛奶一样洒下来，把小路照得亮亮的。" + name +
                "踩着月光，轻轻地，轻轻地往前走。\n\n" +
                "路过一片小花园，花儿们都闭上了眼睛，正在做甜甜的梦呢。" +
                name + "对花儿们轻轻说了一声：“晚安。”\n\n" +
                "路过一棵大树，树上的小鸟也把头藏进了翅膀里。" +
                name + "踮起脚尖，悄悄地走过去，生怕吵醒了它们。\n\n" +
                "终于，" + name + "回到了温暖的小床。被子软软的，枕头香香的。\n\n" +
                "月亮透过窗户，看着" + name + "，温柔地说：“睡吧，睡吧，明天会有更多好玩的事情等着你。”\n\n" +
                name + "闭上眼睛，嘴角带着笑，慢慢地，慢慢地，进入了甜甜的梦乡。\n\n" +
                "晚安，" + name + "。晚安，全世界。"
        );
        resp.setSource("AI");
        resp.setDurationSec(estimateDuration(resp.getContent()));
        return resp;
    }
}
