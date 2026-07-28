package com.example.bedtime.dto;

import lombok.Data;

import javax.validation.constraints.NotBlank;

/**
 * 语音识别请求（音频以 base64 字符串上传）
 */
@Data
public class SpeechRecognizeRequest {

    /** base64 编码的音频数据（不含 data: 前缀） */
    @NotBlank(message = "音频数据不能为空")
    private String audio;

    /** 音频格式：wav / pcm / amr */
    @NotBlank(message = "音频格式不能为空")
    private String format;

    /** 采样率：16000(wav/pcm) / 8000(amr) */
    private Integer rate;
}
