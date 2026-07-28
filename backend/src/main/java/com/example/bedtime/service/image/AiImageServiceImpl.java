package com.example.bedtime.service.image;

import cn.hutool.core.util.IdUtil;
import cn.hutool.core.util.StrUtil;
import cn.hutool.http.HttpRequest;
import cn.hutool.http.HttpResponse;
import cn.hutool.http.HttpUtil;
import cn.hutool.json.JSONArray;
import cn.hutool.json.JSONObject;
import cn.hutool.json.JSONUtil;
import com.example.bedtime.config.AppConfig;
import com.example.bedtime.service.storage.StorageService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Primary;
import org.springframework.stereotype.Service;

/**
 * AI 真实插画生成服务（MiniMax image-01）
 * <p>
 * 启用条件：bedtime.ai.image-enabled = true
 * <p>
 * 工作流程：
 *   1. 把页/封面文本拼成生图 prompt（水彩绘本风、温暖色调、禁文字）
 *   2. 调 MiniMax /v1/image_generation，返回图片 URL
 *   3. 下载图片字节，落盘到本地 storage/images
 *   4. 返回可访问的 /images/xxx.png 路径
 * <p>
 * 任何失败都 catch 并降级到 {@link PlaceholderImageServiceImpl}，保证故事永远有图。
 * <p>
 * 用 @Primary 让 StoryService 优先注入本类；@ConditionalOnProperty 保证未启用时本 bean 不存在，
 * Spring 自动退回占位图实现（其 @Service 无条件注册）。
 */
@Slf4j
@Service
@Primary
@ConditionalOnProperty(prefix = "bedtime.ai", name = "image-enabled", havingValue = "true")
public class AiImageServiceImpl implements ImageService {

    @Autowired
    private AppConfig appConfig;

    @Autowired
    private StorageService storageService;

    /** 占位图服务，生图失败时兜底 */
    @Autowired
    @Qualifier("placeholderImageService")
    private PlaceholderImageServiceImpl placeholderImageService;

    /** 生图 HTTP 超时（毫秒）：MiniMax 生图通常 5-15 秒 */
    private static final int GEN_TIMEOUT = 60000;
    /** 下载图片超时（毫秒） */
    private static final int DOWNLOAD_TIMEOUT = 30000;

    @Override
    public String generateImage(String prompt, int pageNo) {
        if (StrUtil.isBlank(prompt)) {
            return placeholderImageService.generateImage(prompt, pageNo);
        }
        try {
            String fullPrompt = buildIllustrationPrompt(StrUtil.maxLength(prompt, 60));
            String imageUrl = callImageApi(fullPrompt);
            return downloadAndSave(imageUrl);
        } catch (Exception e) {
            log.warn("AI 生图失败，降级占位图（页 {}）：{}", pageNo, e.getMessage());
            return placeholderImageService.generateImage(prompt, pageNo);
        }
    }

    @Override
    public String generateCover(String title, String topic) {
        try {
            String topicPart = StrUtil.blankToDefault(topic, title);
            String fullPrompt = buildCoverPrompt(title, StrUtil.maxLength(topicPart, 40));
            String imageUrl = callImageApi(fullPrompt);
            return downloadAndSave(imageUrl);
        } catch (Exception e) {
            log.warn("AI 封面生图失败，降级占位图：{}", e.getMessage());
            return placeholderImageService.generateCover(title, topic);
        }
    }

    /** 构造内页插画 prompt */
    private String buildIllustrationPrompt(String pageText) {
        return "儿童绘本插画，柔和水彩风格，温暖柔和的色调，温馨梦幻的睡前氛围，"
                + "画面内容：" + pageText + "。"
                + "不要出现任何文字、字母、数字、对话气泡。";
    }

    /** 构造封面 prompt */
    private String buildCoverPrompt(String title, String topic) {
        return "儿童绘本封面插画，柔和水彩风格，温暖柔和的色调，梦幻温馨，"
                + "故事《" + title + "》主题：" + topic + "。"
                + "不要出现任何文字、字母、数字。";
    }

    /**
     * 调 MiniMax 生图 API，返回图片 URL
     * 响应结构：{ data: { image_urls: ["https://..."] } }（兼容 data[0].url / images[0]）
     */
    private String callImageApi(String prompt) {
        AppConfig.Ai ai = appConfig.getAi();
        if (StrUtil.isBlank(ai.getApiKey())) {
            throw new IllegalStateException("AI API Key 未配置");
        }

        JSONObject body = new JSONObject();
        body.set("model", StrUtil.blankToDefault(ai.getImageModel(), "image-01"));
        body.set("prompt", prompt);
        body.set("aspect_ratio", "3:2");
        body.set("response_format", "url");
        body.set("n", 1);

        try (HttpResponse resp = HttpRequest.post(ai.getImageApiUrl())
                .timeout(GEN_TIMEOUT)
                .header("Content-Type", "application/json")
                .header("Authorization", "Bearer " + ai.getApiKey())
                .body(body.toString())
                .execute()) {

            String respStr = resp.body();
            if (!resp.isOk()) {
                throw new IllegalStateException("生图 HTTP " + resp.getStatus() + ": " + StrUtil.maxLength(respStr, 200));
            }

            JSONObject obj = JSONUtil.parseObj(respStr);
            // 主路径：data.image_urls[0]
            String url = extractImageUrl(obj);
            if (StrUtil.isBlank(url)) {
                throw new IllegalStateException("生图响应无图片 URL: " + StrUtil.maxLength(respStr, 200));
            }
            log.debug("AI 生图成功: {}", StrUtil.maxLength(url, 100));
            return url;
        }
    }

    /** 从多种可能的响应结构里提取图片 URL */
    private String extractImageUrl(JSONObject obj) {
        // 1. data.image_urls[0]
        JSONObject data = obj.getJSONObject("data");
        if (data != null) {
            JSONArray urls = data.getJSONArray("image_urls");
            if (urls != null && !urls.isEmpty()) {
                return urls.getStr(0);
            }
        }
        // 2. data[0].url
        JSONArray dataArray = obj.getJSONArray("data");
        if (dataArray != null && !dataArray.isEmpty()) {
            JSONObject first = dataArray.getJSONObject(0);
            if (first != null) {
                String u = first.getStr("url");
                if (StrUtil.isNotBlank(u)) return u;
            }
        }
        // 3. images[0]
        JSONArray images = obj.getJSONArray("images");
        if (images != null && !images.isEmpty()) {
            Object first = images.get(0);
            if (first instanceof String) return (String) first;
            if (first instanceof JSONObject) return ((JSONObject) first).getStr("url");
        }
        // 4. 顶层 url
        return obj.getStr("url");
    }

    /** 下载远程图片并落盘，返回 /images/xxx.<ext> */
    private String downloadAndSave(String imageUrl) {
        try {
            byte[] bytes = HttpUtil.createGet(imageUrl)
                    .timeout(DOWNLOAD_TIMEOUT)
                    .execute()
                    .bodyBytes();

            String ext = guessExtByUrl(imageUrl);
            String fileName = IdUtil.fastSimpleUUID() + ext;
            String savedUrl = storageService.save(bytes, fileName);
            if (StrUtil.isBlank(savedUrl)) {
                throw new IllegalStateException("保存图片到本地失败");
            }
            log.debug("AI 插画已保存: {}", savedUrl);
            return savedUrl;
        } catch (Exception e) {
            throw new IllegalStateException("下载/保存图片失败: " + e.getMessage(), e);
        }
    }

    /** 根据 URL 后缀猜测扩展名，默认 .png */
    private String guessExtByUrl(String url) {
        if (StrUtil.isBlank(url)) return ".png";
        String lower = url.toLowerCase();
        int q = lower.indexOf('?');
        String path = q > 0 ? lower.substring(0, q) : lower;
        if (path.endsWith(".jpg") || path.endsWith(".jpeg")) return ".jpg";
        if (path.endsWith(".webp")) return ".webp";
        if (path.endsWith(".png")) return ".png";
        return ".png";
    }
}
