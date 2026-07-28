package com.example.bedtime.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.example.bedtime.entity.User;
import org.apache.ibatis.annotations.Mapper;

@Mapper
public interface UserMapper extends BaseMapper<User> {
}
