package com.example.bedtime.service.tts;

import com.example.bedtime.dto.TtsRequest;
import com.example.bedtime.dto.TtsResponse;

/**
 * 语音合成服务
 */
public interface TtsService {

    /**
     * 文本转语音
     * - 若配置了云端 TTS，返回音频 URL
     * - 否则返回 useLocal=true，由 App 端 expo-speech 本地朗读
     */
    TtsResponse synthesize(TtsRequest request);
}
