package com.example.bedtime.controller;

import com.example.bedtime.config.AppConfig;
import com.example.bedtime.common.BusinessException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.io.File;
import java.nio.file.Files;
import java.nio.file.Paths;

/**
 * 图片访问控制器
 * 直接读取本地存储的图片并返回，绕过静态资源映射在 Windows 上的兼容问题
 * 支持 .svg / .png / .jpg
 */
@RestController
@RequestMapping("/images")
public class ImageController {

    @Autowired
    private AppConfig appConfig;

    @GetMapping("/{fileName:.+}")
    public ResponseEntity<byte[]> getImage(@PathVariable String fileName) {
        String localDir = appConfig.getStorage().getLocalDir();
        File file = Paths.get(localDir).resolve(fileName).toFile();

        if (!file.exists()) {
            throw new BusinessException(404, "图片不存在");
        }

        try {
            byte[] bytes = Files.readAllBytes(file.toPath());
            MediaType mediaType = guessMediaType(fileName);

            return ResponseEntity.ok()
                    .contentType(mediaType)
                    .body(bytes);
        } catch (Exception e) {
            throw new BusinessException(500, "读取图片失败");
        }
    }

    /** 根据扩展名推断 MIME 类型 */
    private MediaType guessMediaType(String fileName) {
        String lower = fileName.toLowerCase();
        if (lower.endsWith(".svg")) return MediaType.valueOf("image/svg+xml");
        if (lower.endsWith(".png")) return MediaType.IMAGE_PNG;
        if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return MediaType.IMAGE_JPEG;
        if (lower.endsWith(".webp")) return MediaType.valueOf("image/webp");
        return MediaType.APPLICATION_OCTET_STREAM;
    }
}
