package com.example.bedtime.service.storage;

/**
 * 文件存储服务：本地磁盘 / OSS
 */
public interface StorageService {

    /**
     * 保存字节数据并返回可访问的相对路径（如 /images/xxx.png）
     *
     * @param bytes      文件内容
     * @param fileName   文件名（含扩展名）
     * @return 可访问 URL 路径（相对，前端拼接 baseURL）
     */
    String save(byte[] bytes, String fileName);
}
