package com.example.bedtime.dto;

import lombok.Data;

import javax.validation.constraints.Max;
import javax.validation.constraints.Min;
import javax.validation.constraints.NotBlank;
import javax.validation.constraints.Size;

/**
 * 儿童档案新增/编辑请求
 */
@Data
public class ChildProfileRequest {

    @NotBlank(message = "孩子昵称不能为空")
    @Size(max = 20, message = "昵称不能超过20字")
    private String name;

    @Min(value = 0, message = "年龄不合法")
    @Max(value = 15, message = "年龄不合法")
    private Integer age;

    @Size(max = 4, message = "性别不合法")
    private String gender;

    @Size(max = 255, message = "喜好不能超过255字")
    private String interests;

    @Size(max = 255, message = "头像不能超过255字")
    private String avatar;
}
