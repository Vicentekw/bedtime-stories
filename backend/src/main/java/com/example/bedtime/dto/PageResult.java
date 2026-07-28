package com.example.bedtime.dto;

import lombok.Data;

import java.util.List;

/**
 * 通用分页响应
 */
@Data
public class PageResult<T> {

    /** 数据列表 */
    private List<T> list;

    /** 总数 */
    private Long total;

    /** 当前页 */
    private Long page;

    /** 每页大小 */
    private Long size;

    public static <T> PageResult<T> of(List<T> list, Long total, Long page, Long size) {
        PageResult<T> result = new PageResult<>();
        result.setList(list);
        result.setTotal(total);
        result.setPage(page);
        result.setSize(size);
        return result;
    }
}
