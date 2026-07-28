package com.example.bedtime.service.storage;

import com.example.bedtime.config.AppConfig;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.io.File;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;

/**
 * 本地磁盘存储实现
 * 文件保存到 localDir，通过 WebConfig 的静态资源映射对外访问
 */
@Slf4j
@Service
public class LocalStorageServiceImpl implements StorageService {

    @Autowired
    private AppConfig appConfig;

    @Override
    public String save(byte[] bytes, String fileName) {
        try {
            String localDir = appConfig.getStorage().getLocalDir();
            Path dirPath = Paths.get(localDir);
            if (!Files.exists(dirPath)) {
                Files.createDirectories(dirPath);
            }
            Path filePath = dirPath.resolve(fileName);
            Files.write(filePath, bytes);
            log.debug("图片已保存到本地: {}", filePath);

            String prefix = appConfig.getStorage().getPublicUrlPrefix();
            return prefix.endsWith("/") ? prefix + fileName : prefix + "/" + fileName;
        } catch (IOException e) {
            log.error("保存图片到本地失败", e);
            return null;
        }
    }
}
