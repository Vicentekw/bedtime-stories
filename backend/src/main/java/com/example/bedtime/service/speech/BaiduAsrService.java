package com.example.bedtime.service.speech;

import cn.hutool.core.util.StrUtil;
import cn.hutool.core.util.URLUtil;
import cn.hutool.http.HttpRequest;
import cn.hutool.http.HttpResponse;
import cn.hutool.json.JSONObject;
import cn.hutool.json.JSONUtil;
import com.example.bedtime.common.BusinessException;
import com.example.bedtime.config.AppConfig;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

/**
 * 百度语音识别（ASR）服务
 * <p>
 * 使用"一句话识别"REST API：
 *   1. 先用 client_credentials 换取 access_token（缓存 30 天，到期自动刷新）
 *   2. 再用 access_token 调 /server/api 识别 base64 音频
 * <p>
 * 支持格式：wav / pcm / amr；最长 60 秒。
 */
@Slf4j
@Service
public class BaiduAsrService {

    @Autowired
    private AppConfig appConfig;

    /** 缓存的 access_token */
    private volatile String cachedToken;
    /** token 过期时间戳（毫秒） */
    private volatile long tokenExpireAt;

    /** 单次 HTTP 超时（毫秒） */
    private static final int HTTP_TIMEOUT = 30000;

    /**
     * 调用百度一句话识别
     *
     * @param base64Audio base64 编码的音频（不含 data: 前缀）
     * @param format      音频格式：wav / pcm / amr
     * @param rate        采样率：16000(wav/pcm) / 8000(amr)；为空时按 format 推断
     * @return 识别出的文本
     */
    public String recognize(String base64Audio, String format, Integer rate) {
        AppConfig.Baidu baidu = appConfig.getBaidu();
        if (StrUtil.isBlank(baidu.getAsrApiKey()) || StrUtil.isBlank(baidu.getAsrSecretKey())) {
            throw new BusinessException(500, "百度语音识别未配置，请在 .env 设置 BAIDU_API_KEY / BAIDU_SECRET_KEY");
        }
        if (StrUtil.isBlank(base64Audio) || StrUtil.isBlank(format)) {
            throw new BusinessException(400, "音频数据或格式为空");
        }

        // 去掉可能的 data:audio/xxx;base64, 前缀
        String audio = base64Audio;
        int commaIdx = audio.indexOf(',');
        if (audio.startsWith("data:") && commaIdx > 0) {
            audio = audio.substring(commaIdx + 1);
        }

        // 推断采样率
        int sampleRate = rate != null ? rate : ("amr".equalsIgnoreCase(format) ? 8000 : 16000);

        String token = getToken();
        byte[] audioBytes = java.util.Base64.getDecoder().decode(audio);

        JSONObject body = new JSONObject();
        body.set("format", format.toLowerCase());
        body.set("rate", sampleRate);
        body.set("channel", 1);
        body.set("cuid", "bedtime-stories-app");
        body.set("token", token);
        body.set("speech", audio);
        body.set("len", audioBytes.length);
        // 1536 普通话(含标点)；1537 普通话增强。短句用 1536 足矣
        body.set("dev_pid", 1536);

        try (HttpResponse resp = HttpRequest.post(baidu.getAsrUrl())
                .timeout(HTTP_TIMEOUT)
                .header("Content-Type", "application/json")
                .body(body.toString())
                .execute()) {

            String respStr = resp.body();
            log.debug("百度 ASR 响应: {}", StrUtil.maxLength(respStr, 500));

            JSONObject obj = JSONUtil.parseObj(respStr);
            int errNo = obj.getInt("err_no", -1);
            if (errNo == 0) {
                // result 是数组，取第一个候选
                String text = obj.getJSONArray("result").getStr(0);
                if (StrUtil.isBlank(text)) {
                    throw new BusinessException(500, "没听清，请再说一次~");
                }
                // 百度返回常带结尾标点，统一去尾标点
                return text.replaceAll("[，。,.!?！？\\s]+$", "").trim();
            } else if (errNo == 3301) {
                // 音频质量过差 / 空白音频
                log.warn("百度 ASR 识别为空（err_no=3301）");
                throw new BusinessException(500, "没听清，请靠近麦克风再说一次~");
            } else if (errNo == 111 || errNo == 110 || errNo == 100) {
                // token 失效，清缓存重试一次
                log.warn("百度 ASR token 失效(err_no={})，刷新后重试", errNo);
                cachedToken = null;
                tokenExpireAt = 0;
                // 递归一次（token 已清空，会重新获取）
                return recognize(base64Audio, format, rate);
            } else {
                String errMsg = obj.getStr("err_msg", "识别失败");
                log.error("百度 ASR 失败: err_no={}, err_msg={}", errNo, errMsg);
                throw new BusinessException(500, "语音识别失败：" + errMsg);
            }
        } catch (BusinessException e) {
            throw e;
        } catch (Exception e) {
            log.error("调用百度 ASR 异常", e);
            throw new BusinessException(500, "语音识别服务异常，请稍后再试");
        }
    }

    /**
     * 获取（必要时刷新）百度 access_token。线程安全。
     */
    private synchronized String getToken() {
        long now = System.currentTimeMillis();
        // 提前 60 秒判定为过期，避免临界点失效
        if (StrUtil.isNotBlank(cachedToken) && now < tokenExpireAt - 60_000L) {
            return cachedToken;
        }

        AppConfig.Baidu baidu = appConfig.getBaidu();
        String url = baidu.getTokenUrl()
                + "?grant_type=client_credentials"
                + "&client_id=" + URLUtil.encode(baidu.getAsrApiKey())
                + "&client_secret=" + URLUtil.encode(baidu.getAsrSecretKey());

        try (HttpResponse resp = HttpRequest.post(url)
                .timeout(HTTP_TIMEOUT)
                .header("Content-Type", "application/json")
                .execute()) {

            String respStr = resp.body();
            log.debug("百度 token 响应: {}", StrUtil.maxLength(respStr, 300));

            JSONObject obj = JSONUtil.parseObj(respStr);
            String accessToken = obj.getStr("access_token");
            if (StrUtil.isBlank(accessToken)) {
                String error = obj.getStr("error", "未知错误");
                log.error("百度 token 获取失败: {}", error);
                throw new BusinessException(500, "百度语音鉴权失败：" + error);
            }
            long expiresIn = obj.getLong("expires_in", 2592000L); // 默认 30 天
            cachedToken = accessToken;
            tokenExpireAt = now + expiresIn * 1000L;
            log.info("百度 ASR token 已刷新，有效期 {} 秒", expiresIn);
            return cachedToken;
        } catch (BusinessException e) {
            throw e;
        } catch (Exception e) {
            log.error("获取百度 token 异常", e);
            throw new BusinessException(500, "百度语音鉴权异常，请稍后再试");
        }
    }
}
