package com.example.bedtime.controller;

import com.example.bedtime.common.Result;
import com.example.bedtime.dto.ChildProfileRequest;
import com.example.bedtime.entity.ChildProfile;
import com.example.bedtime.service.ChildProfileService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import javax.validation.Valid;
import java.util.List;

/**
 * 儿童档案管理（需登录）
 */
@RestController
@RequestMapping("/children")
public class ChildProfileController {

    @Autowired
    private ChildProfileService childProfileService;

    /** 当前用户的全部档案 */
    @GetMapping
    public Result<List<ChildProfile>> list() {
        return Result.success(childProfileService.list());
    }

    /** 新建档案 */
    @PostMapping
    public Result<ChildProfile> create(@Valid @RequestBody ChildProfileRequest request) {
        return Result.success(childProfileService.create(request));
    }

    /** 更新档案 */
    @PutMapping("/{id}")
    public Result<ChildProfile> update(@PathVariable Long id,
                                       @Valid @RequestBody ChildProfileRequest request) {
        return Result.success(childProfileService.update(id, request));
    }

    /** 删除档案 */
    @DeleteMapping("/{id}")
    public Result<Void> delete(@PathVariable Long id) {
        childProfileService.delete(id);
        return Result.success(null);
    }
}
