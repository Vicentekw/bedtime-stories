package com.example.bedtime.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.io.Serializable;
import java.time.LocalDateTime;

/**
 * 故事分页（绘本）
 */
@Data
@TableName("story_page")
public class StoryPage implements Serializable {

    @TableId(type = IdType.AUTO)
    private Long id;

    private Long storyId;

    /** 页码 1,2,3... */
    private Integer pageNo;

    /** 插图 URL */
    private String imageUrl;

    /** 本页文字（1-2句） */
    private String text;

    /** 排序 */
    private Integer sort;

    private LocalDateTime createTime;
}
