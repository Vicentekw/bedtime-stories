package com.example.bedtime.controller;

import com.example.bedtime.common.Result;
import com.example.bedtime.dto.TtsRequest;
import com.example.bedtime.dto.TtsResponse;
import com.example.bedtime.service.tts.TtsService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import javax.validation.Valid;

@RestController
@RequestMapping("/tts")
public class TtsController {

    @Autowired
    private TtsService ttsService;

    /** 文本转语音 */
    @PostMapping
    public Result<TtsResponse> synthesize(@Valid @RequestBody TtsRequest request) {
        return Result.success(ttsService.synthesize(request));
    }
}
