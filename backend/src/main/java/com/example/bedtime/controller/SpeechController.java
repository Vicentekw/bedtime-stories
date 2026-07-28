package com.example.bedtime.controller;

import com.example.bedtime.common.Result;
import com.example.bedtime.dto.SpeechRecognizeRequest;
import com.example.bedtime.dto.SpeechRecognizeResponse;
import com.example.bedtime.service.speech.BaiduAsrService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import javax.validation.Valid;

/**
 * 语音识别接口（用于"语音输入主题"功能）
 * <p>
 * 客户端录音 -> base64 上传 -> 后端调百度 ASR -> 返回文本
 */
@RestController
@RequestMapping("/speech")
public class SpeechController {

    @Autowired
    private BaiduAsrService baiduAsrService;

    /** 语音识别（一句话） */
    @PostMapping("/recognize")
    public Result<SpeechRecognizeResponse> recognize(@Valid @RequestBody SpeechRecognizeRequest request) {
        String text = baiduAsrService.recognize(
                request.getAudio(),
                request.getFormat(),
                request.getRate()
        );
        SpeechRecognizeResponse resp = new SpeechRecognizeResponse();
        resp.setText(text);
        return Result.success(resp);
    }
}
