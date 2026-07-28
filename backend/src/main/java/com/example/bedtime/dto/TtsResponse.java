package com.example.bedtime.dto;

import lombok.Data;

/**
 * TTS 合成结果
 */
@Data
public class TtsResponse {

    /** 音频 URL（云端 TTS）或 null（由 App 端本地 TTS 朗读） */
    private String audioUrl;

    /** 是否使用本地 TTS（App 端 expo-speech） */
    private Boolean useLocal;

    /** 使用的音色 */
    private String voice;

    /** 语速 */
    private Float speed;
}
