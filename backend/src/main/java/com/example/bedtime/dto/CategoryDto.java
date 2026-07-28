package com.example.bedtime.dto;

import lombok.Data;

/**
 * 分类（含故事数量）
 */
@Data
public class CategoryDto {

    /** 分类名：动物/冒险/奇幻/生活/科普 */
    private String name;

    /** 该分类下的故事数 */
    private Long count;
}
