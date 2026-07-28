package com.example.bedtime.entity;

import com.baomidou.mybatisplus.annotation.*;
import lombok.Data;

import java.io.Serializable;
import java.time.LocalDateTime;

/**
 * 儿童档案
 */
@Data
@TableName("child_profile")
public class ChildProfile implements Serializable {

    @TableId(type = IdType.AUTO)
    private Long id;

    /** 家长用户 ID */
    private Long userId;

    /** 孩子昵称 */
    private String name;

    /** 年龄 */
    private Integer age;

    /** 性别（男/女） */
    private String gender;

    /** 喜好（逗号分隔） */
    private String interests;

    /** 头像（emoji 或 URL） */
    private String avatar;

    @TableField(fill = FieldFill.INSERT)
    private LocalDateTime createTime;

    @TableField(fill = FieldFill.INSERT_UPDATE)
    private LocalDateTime updateTime;

    @TableLogic
    private Integer deleted;
}
