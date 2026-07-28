package com.example.bedtime.config;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

/**
 * 业务配置项（对应 application.yml 的 bedtime 节点）
 */
@Data
@Component
@ConfigurationProperties(prefix = "bedtime")
public class AppConfig {
    private Jwt jwt = new Jwt();
    private Ai ai = new Ai();
    private Baidu baidu = new Baidu();
    private Tts tts = new Tts();
    private Storage storage = new Storage();

    @Data
    public static class Jwt {
        private String secret;
        private Long expiration;
    }

    @Data
    public static class Ai {
        /** 大模型接口地址（文本生成，兼容 OpenAI 协议） */
        private String apiUrl;
        /** 大模型 API Key（文本 + 生图共用） */
        private String apiKey;
        /** 文本模型名 */
        private String model;
        /** 是否启用 AI 生图（关闭时回退本地 PNG 占位图） */
        private Boolean imageEnabled = false;
        /** 生图接口地址 */
        private String imageApiUrl;
        /** 生图模型名 */
        private String imageModel;
    }

    @Data
    public static class Baidu {
        /** 百度 ASR API Key（client_id） */
        private String asrApiKey;
        /** 百度 ASR Secret Key（client_secret） */
        private String asrSecretKey;
        /** 一句话识别接口地址 */
        private String asrUrl = "https://vop.baidu.com/server_api";
        /** OAuth2 取 token 地址 */
        private String tokenUrl = "https://aip.baidubce.com/oauth/2.0/token";
    }

    @Data
    public static class Tts {
        /** TTS 接口地址（可选） */
        private String apiUrl;
        /** TTS API Key（可选） */
        private String apiKey;
    }

    @Data
    public static class Storage {
        /** 存储类型：LOCAL / OSS */
        private String type = "LOCAL";
        /** 本地存储目录（相对 classpath 或绝对路径） */
        private String localDir = "storage/images";
        /** 图片访问 URL 前缀（由静态资源映射提供） */
        private String publicUrlPrefix = "/images";
        /** OSS 配置（type=OSS 时使用） */
        private String ossEndpoint;
        private String ossBucket;
        private String ossAccessKey;
        private String ossSecretKey;
    }
}
