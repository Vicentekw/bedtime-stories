package com.example.bedtime.config;

import com.example.bedtime.security.JwtInterceptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/**
 * Web 配置：注册 JWT 拦截器
 * 图片访问由 ImageController 处理（更可靠）
 */
@Configuration
public class WebConfig implements WebMvcConfigurer {

    @Autowired
    private JwtInterceptor jwtInterceptor;

    @Autowired
    private AppConfig appConfig;

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(jwtInterceptor)
                .addPathPatterns("/**")
                .excludePathPatterns(
                        "/auth/**",              // 登录注册
                        "/error",                // 错误页
                        "/test/**",              // 测试接口
                        "/images/**",            // 图片静态资源
                        "/stories/categories"    // 分类列表（纯公开，无需个性化）
                        // /stories 与 /stories/ 不排除：走拦截器"可选认证"，
                        // 登录用户带 token 时填充 UserContext 以便标红心，未登录放行
                );
    }
}
