package com.example.bedtime.dto;

import lombok.Data;

/**
 * 语音识别响应
 */
@Data
public class SpeechRecognizeResponse {

    /** 识别出的文本 */
    private String text;
}
