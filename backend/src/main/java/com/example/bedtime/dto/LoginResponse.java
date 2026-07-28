package com.example.bedtime.dto;

import lombok.Data;

/**
 * 登录响应
 */
@Data
public class LoginResponse {

    private Long userId;
    private String username;
    private String nickname;
    private String avatar;
    private String token;
}
