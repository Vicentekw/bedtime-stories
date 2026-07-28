package com.example.bedtime.dto;

import lombok.Data;

import javax.validation.constraints.NotBlank;

/**
 * TTS 语音合成请求
 */
@Data
public class TtsRequest {

    /** 要合成的文本 */
    @NotBlank(message = "文本不能为空")
    private String text;

    /** 音色（可空，使用默认） */
    private String voice;

    /** 语速（0.5 - 2.0），默认 1.0 */
    private Float speed;

    /** 关联故事 ID（用于缓存命中） */
    private Long storyId;
}
