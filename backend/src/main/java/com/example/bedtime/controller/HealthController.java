package com.example.bedtime.controller;

import com.example.bedtime.common.Result;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.HashMap;
import java.util.Map;

/**
 * 健康检查接口（无需鉴权，WebConfig 已放行 /test/**）
 */
@RestController
@RequestMapping("/test")
public class HealthController {

    @GetMapping("/ping")
    public Result<Map<String, Object>> ping() {
        Map<String, Object> data = new HashMap<>();
        data.put("status", "ok");
        data.put("service", "bedtime-stories");
        data.put("time", System.currentTimeMillis());
        return Result.success(data);
    }
}
