package com.example.bedtime.security;

import com.example.bedtime.common.BusinessException;
import io.jsonwebtoken.Claims;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;

/**
 * JWT 拦截器：校验 token，解析后将 userId 放入 UserContext。
 * <p>
 * 对于"公开但可个性化"的路径（如故事列表 /stories），采用"可选认证"：
 * token 存在则解析并填充 UserContext（便于标红心等个性化），缺失则放行（不抛 401）。
 */
@Component
public class JwtInterceptor implements HandlerInterceptor {

    @Autowired
    private JwtUtil jwtUtil;

    /** 可选认证路径：登录后可个性化，未登录也可访问 */
    private static final Set<String> OPTIONAL_AUTH_PATHS = new HashSet<>(Arrays.asList(
            "/stories", "/stories/"
    ));

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
        // 放行预检请求
        if ("OPTIONS".equalsIgnoreCase(request.getMethod())) {
            return true;
        }

        String path = request.getRequestURI();
        // 去掉 context-path（/api），得到 /stories、/children 等
        String ctx = request.getContextPath();
        if (ctx != null && path.startsWith(ctx)) {
            path = path.substring(ctx.length());
        }
        boolean optional = OPTIONAL_AUTH_PATHS.contains(path);

        String token = request.getHeader("Authorization");
        if (token != null && token.startsWith("Bearer ")) {
            token = token.substring(7);
        }

        // 可选认证路径：无 token 直接放行（UserContext 保持空，服务端按未登录处理）
        if ((token == null || token.isEmpty())) {
            if (optional) {
                return true;
            }
            throw new BusinessException(401, "未登录");
        }

        Claims claims = jwtUtil.parseToken(token);
        if (claims == null) {
            // 可选路径下 token 无效也放行（按未登录处理），避免误伤
            if (optional) {
                return true;
            }
            throw new BusinessException(401, "登录已过期，请重新登录");
        }

        Object uid = claims.get("userId");
        Long userId = null;
        if (uid instanceof Integer) userId = ((Integer) uid).longValue();
        else if (uid instanceof Long) userId = (Long) uid;

        if (userId == null) {
            if (optional) {
                return true;
            }
            throw new BusinessException(401, "登录信息异常");
        }

        UserContext.setUserId(userId);
        return true;
    }

    @Override
    public void afterCompletion(HttpServletRequest request, HttpServletResponse response, Object handler, Exception ex) {
        UserContext.clear();
    }
}
