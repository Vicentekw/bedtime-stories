package com.example.bedtime.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.example.bedtime.common.BusinessException;
import com.example.bedtime.dto.ChildProfileRequest;
import com.example.bedtime.entity.ChildProfile;
import com.example.bedtime.mapper.ChildProfileMapper;
import com.example.bedtime.security.UserContext;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.BeanUtils;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.util.List;

/**
 * 儿童档案服务
 */
@Slf4j
@Service
public class ChildProfileService {

    @Autowired
    private ChildProfileMapper childProfileMapper;

    /** 当前用户的全部档案 */
    public List<ChildProfile> list() {
        Long userId = UserContext.getUserId();
        return childProfileMapper.selectList(
                new LambdaQueryWrapper<ChildProfile>()
                        .eq(ChildProfile::getUserId, userId)
                        .orderByAsc(ChildProfile::getCreateTime)
        );
    }

    /** 按 id 查询（供 StoryService 加载档案信息用，不做归属校验） */
    public ChildProfile getById(Long id) {
        return childProfileMapper.selectById(id);
    }

    /** 新建档案 */
    public ChildProfile create(ChildProfileRequest request) {
        Long userId = UserContext.getUserId();
        ChildProfile profile = new ChildProfile();
        BeanUtils.copyProperties(request, profile);
        profile.setUserId(userId);
        childProfileMapper.insert(profile);
        return profile;
    }

    /** 更新档案（校验归属，防越权） */
    public ChildProfile update(Long id, ChildProfileRequest request) {
        ChildProfile existing = requireOwned(id);
        BeanUtils.copyProperties(request, existing);
        childProfileMapper.updateById(existing);
        return existing;
    }

    /** 删除档案（校验归属） */
    public void delete(Long id) {
        requireOwned(id);
        childProfileMapper.deleteById(id);
    }

    /** 查询并校验归属：必须属于当前登录用户 */
    private ChildProfile requireOwned(Long id) {
        ChildProfile profile = childProfileMapper.selectById(id);
        if (profile == null) {
            throw new BusinessException(404, "档案不存在");
        }
        Long userId = UserContext.getUserId();
        if (!profile.getUserId().equals(userId)) {
            throw new BusinessException(403, "无权操作该档案");
        }
        return profile;
    }
}
