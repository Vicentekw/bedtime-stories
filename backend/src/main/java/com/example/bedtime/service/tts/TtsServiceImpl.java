package com.example.bedtime.service.tts;

import cn.hutool.core.util.StrUtil;
import com.example.bedtime.config.AppConfig;
import com.example.bedtime.dto.TtsRequest;
import com.example.bedtime.dto.TtsResponse;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;

import java.time.Duration;

/**
 * 语音合成服务实现
 *
 * 策略：
 * 1. 优先按 (storyId + voice + speed) 命中 Redis 缓存，直接返回缓存 URL
 * 2. 若配置了云端 TTS（apiUrl + apiKey），调用云端合成并缓存
 * 3. 否则返回 useLocal=true，由 App 端 expo-speech 本地朗读（免费、即时）
 */
@Slf4j
@Service
public class TtsServiceImpl implements TtsService {

    @Autowired
    private AppConfig appConfig;

    @Autowired
    private StringRedisTemplate redisTemplate;

    private static final String CACHE_PREFIX = "tts:audio:";

    @Override
    public TtsResponse synthesize(TtsRequest request) {
        TtsResponse resp = new TtsResponse();
        String voice = StrUtil.blankToDefault(request.getVoice(), "default");
        Float speed = request.getSpeed() == null ? 1.0f : request.getSpeed();

        resp.setVoice(voice);
        resp.setSpeed(speed);

        // 1. 未配置云端 TTS -> 走本地
        if (StrUtil.isBlank(appConfig.getTts().getApiUrl()) || StrUtil.isBlank(appConfig.getTts().getApiKey())) {
            resp.setUseLocal(true);
            resp.setAudioUrl(null);
            return resp;
        }

        // 2. 命中缓存
        String cacheKey = buildCacheKey(request.getStoryId(), voice, speed, request.getText());
        String cached = redisTemplate.opsForValue().get(cacheKey);
        if (StrUtil.isNotBlank(cached)) {
            log.debug("TTS 命中缓存: {}", cacheKey);
            resp.setUseLocal(false);
            resp.setAudioUrl(cached);
            return resp;
        }

        // 3. 调云端 TTS（此处为预留接入点，不同厂商接口不同）
        // 实际接入时在此实现：调用厂商 API -> 上传音频到 OSS -> 返回可访问 URL
        String audioUrl = callCloudTts(request.getText(), voice, speed);

        if (StrUtil.isNotBlank(audioUrl)) {
            redisTemplate.opsForValue().set(cacheKey, audioUrl, Duration.ofDays(30));
            resp.setUseLocal(false);
            resp.setAudioUrl(audioUrl);
        } else {
            // 云端失败，降级本地
            resp.setUseLocal(true);
            resp.setAudioUrl(null);
        }
        return resp;
    }

    private String buildCacheKey(Long storyId, String voice, Float speed, String text) {
        // 文本取 hash，避免 key 过长
        int hash = text == null ? 0 : text.hashCode();
        return CACHE_PREFIX + (storyId == null ? "0" : storyId) + ":" + voice + ":" + speed + ":" + hash;
    }

    /** 云端 TTS 接入点：实际项目中对接阿里/字节/微软等厂商 */
    private String callCloudTts(String text, String voice, Float speed) {
        // TODO: 接入具体 TTS 厂商 API
        log.info("云端 TTS 接入点（未实现），降级本地");
        return null;
    }
}
