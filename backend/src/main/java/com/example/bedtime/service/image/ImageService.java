package com.example.bedtime.service.image;

/**
 * 图片生成服务
 * - 阶段2：本地占位图（SVG 转 PNG 风格的色块图）
 * - 后续：接入 AI 生图（通义万相/DALL-E）
 */
public interface ImageService {

    /**
     * 生成绘本插图
     *
     * @param prompt 图片描述（如"森林里的月光"）
     * @param pageNo 页码（用于配色变化）
     * @return 可访问的图片 URL 路径
     */
    String generateImage(String prompt, int pageNo);

    /**
     * 生成封面图
     *
     * @param title  故事标题
     * @param topic  主题
     * @return 可访问的图片 URL 路径
     */
    String generateCover(String title, String topic);
}
