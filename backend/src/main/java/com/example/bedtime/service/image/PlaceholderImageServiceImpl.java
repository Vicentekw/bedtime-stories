package com.example.bedtime.service.image;

import cn.hutool.core.util.IdUtil;
import cn.hutool.core.util.StrUtil;
import com.example.bedtime.config.AppConfig;
import com.example.bedtime.service.storage.StorageService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import javax.imageio.ImageIO;
import java.awt.*;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;

/**
 * 占位图生成服务
 *
 * 生成带渐变背景 + 主题图形 + 文字标签的 PNG 图片，转为可访问 URL。
 * 不调用 AI，零成本、即时生成。
 *
 * 用 PNG 而非 SVG：React Native 的 <Image> 原生不支持 SVG，
 * 用 PNG 保证移动端能直接渲染。
 */
@Slf4j
@Service("placeholderImageService")
public class PlaceholderImageServiceImpl implements ImageService {

    @Autowired
    private StorageService storageService;

    @Autowired
    private AppConfig appConfig;

    /** 根据主题选 emoji（用于辅助配色，实际渲染用几何图形保证兼容性） */
    private static final String[][] EMOJI_MAP = {
            {"猫", "🐱"}, {"月", "🌙"}, {"星", "⭐"}, {"种子", "🌱"}, {"云", "☁️"},
            {"熊", "🐻"}, {"彩虹", "🌈"}, {"风", "🌬️"}, {"海", "🐚"}, {"萤火", "✨"},
            {"花", "🌸"}, {"树", "🌳"}, {"鸟", "🐦"}, {"鱼", "🐟"}, {"兔", "🐰"},
            {"太阳", "☀️"}, {"雨", "💧"}, {"雪", "❄️"}, {"森林", "🌲"}, {"夜", "🌃"},
    };

    /** 渐变配色方案（夜空风，RGB） */
    private static final Color[][] GRADIENTS = {
            {new Color(43, 43, 92), new Color(124, 108, 255)},    // 深紫
            {new Color(26, 58, 92), new Color(92, 156, 255)},     // 深蓝
            {new Color(58, 26, 92), new Color(207, 108, 255)},    // 梦幻紫
            {new Color(26, 92, 74), new Color(92, 255, 160)},     // 森林
            {new Color(92, 58, 26), new Color(255, 174, 108)},    // 暖橙
            {new Color(74, 26, 58), new Color(255, 108, 168)},    // 玫瑰
    };

    /** 图片尺寸 */
    private static final int IMG_W = 800;
    private static final int IMG_H = 600;

    @Override
    public String generateImage(String prompt, int pageNo) {
        String emoji = pickEmoji(prompt);
        Color[] gradient = GRADIENTS[pageNo % GRADIENTS.length];
        String label = StrUtil.maxLength(prompt, 12);
        byte[] pngBytes = buildPng(emoji, label, "第 " + pageNo + " 页", gradient);
        return savePngAsFile(pngBytes);
    }

    @Override
    public String generateCover(String title, String topic) {
        String emoji = pickEmoji(topic);
        Color[] gradient = GRADIENTS[0];
        String label = StrUtil.maxLength(title, 12);
        byte[] pngBytes = buildPng(emoji, label, "晚安故事", gradient);
        return savePngAsFile(pngBytes);
    }

    /** 根据关键词选 emoji，无匹配返回默认 */
    private String pickEmoji(String text) {
        if (StrUtil.isBlank(text)) return "📖";
        for (String[] pair : EMOJI_MAP) {
            if (text.contains(pair[0])) return pair[1];
        }
        return "📖";
    }

    /**
     * 构建 PNG 图片字节数组
     * - 垂直渐变背景
     * - 撒一些小星点
     * - 居中发光圆 + emoji 字符（emoji 在多数 JVM 字体里能渲染为字形）
     * - 顶部标题 + 底部副标签
     */
    private byte[] buildPng(String emoji, String title, String subTitle, Color[] gradient) {
        BufferedImage img = new BufferedImage(IMG_W, IMG_H, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = img.createGraphics();
        // 开启抗锯齿
        g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
        g.setRenderingHint(RenderingHints.KEY_TEXT_ANTIALIASING, RenderingHints.VALUE_TEXT_ANTIALIAS_ON);

        // 1. 垂直渐变背景
        GradientPaint bg = new GradientPaint(0, 0, gradient[0], 0, IMG_H, gradient[1]);
        g.setPaint(bg);
        g.fillRect(0, 0, IMG_W, IMG_H);

        // 2. 撒小星点（固定种子，可复现）
        java.util.Random rnd = new java.util.Random(42L);
        g.setColor(Color.WHITE);
        for (int i = 0; i < 40; i++) {
            int x = rnd.nextInt(IMG_W);
            int y = rnd.nextInt((int) (IMG_H * 0.6));
            int s = rnd.nextInt(3) + 1;
            int bright = rnd.nextInt(60) + 195;
            g.setColor(new Color(bright, bright, Math.max(0, bright - 20)));
            g.fillOval(x, y, s, s);
        }

        // 3. 居中发光圆 + emoji
        int cx = IMG_W / 2;
        int cy = (int) (IMG_H * 0.42);
        int r = 110;
        // 外层光晕（几圈淡圆环）
        g.setColor(new Color(255, 255, 200, 40));
        for (int i = 5; i >= 1; i--) {
            g.drawOval(cx - r - i * 10, cy - r - i * 10, (r + i * 10) * 2, (r + i * 10) * 2);
        }
        // 主圆
        g.setColor(new Color(255, 245, 200));
        g.fillOval(cx - r, cy - r, r * 2, r * 2);
        g.setColor(new Color(255, 255, 230));
        g.drawOval(cx - r, cy - r, r * 2, r * 2);

        // emoji 字符（用大字号，多数 JVM 能渲染为黑白字形，渲染失败也不影响整体）
        Font emojiFont = loadFont((int) (r * 1.2f));
        g.setFont(emojiFont);
        g.setColor(new Color(80, 60, 40));
        drawCenteredText(g, emoji, cx, cy);

        // 4. 顶部标题
        Font titleFont = loadFont(30);
        g.setFont(titleFont);
        g.setColor(Color.WHITE);
        drawCenteredText(g, title, cx, 50);

        // 5. 底部副标签
        Font subFont = loadFont(26);
        g.setFont(subFont);
        g.setColor(new Color(220, 220, 240));
        drawCenteredText(g, subTitle, cx, IMG_H - 45);

        g.dispose();

        return toBytes(img);
    }

    /** 居中绘制文本（垂直方向也居中到给定 y） */
    private void drawCenteredText(Graphics2D g, String text, int cx, int cy) {
        if (StrUtil.isBlank(text)) return;
        FontMetrics fm = g.getFontMetrics();
        int w = fm.stringWidth(text);
        int ascent = fm.getAscent();
        int descent = fm.getDescent();
        g.drawString(text, cx - w / 2, cy + (ascent - descent) / 2);
    }

    /** 加载中文字体（微软雅黑），失败退回默认字体 */
    private Font loadFont(int size) {
        try {
            // Windows 常见中文字体路径
            String[] candidates = {
                    "C:\\Windows\\Fonts\\msyh.ttc",   // 微软雅黑
                    "C:\\Windows\\Fonts\\simhei.ttf", // 黑体
            };
            for (String path : candidates) {
                java.io.File f = new java.io.File(path);
                if (f.exists()) {
                    return f.canRead() ? java.awt.Font.createFont(Font.TRUETYPE_FONT, f).deriveFont((float) size) : new Font(Font.SANS_SERIF, Font.PLAIN, size);
                }
            }
        } catch (Exception e) {
            log.debug("加载中文字体失败，使用默认字体", e);
        }
        return new Font(Font.SANS_SERIF, Font.PLAIN, size);
    }

    /** BufferedImage 转 PNG 字节数组 */
    private byte[] toBytes(BufferedImage img) {
        try (ByteArrayOutputStream baos = new ByteArrayOutputStream()) {
            ImageIO.write(img, "png", baos);
            return baos.toByteArray();
        } catch (IOException e) {
            throw new RuntimeException("生成 PNG 失败", e);
        }
    }

    /** 保存 PNG 为文件 */
    private String savePngAsFile(byte[] bytes) {
        String fileName = IdUtil.fastSimpleUUID() + ".png";
        String url = storageService.save(bytes, fileName);
        log.debug("占位图(PNG)已生成: {}", url);
        return url;
    }
}
