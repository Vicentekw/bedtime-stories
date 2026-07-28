package com.example.bedtime;

import org.mybatis.spring.annotation.MapperScan;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
@MapperScan("com.example.bedtime.mapper")
public class BedtimeApplication {
    public static void main(String[] args) {
        SpringApplication.run(BedtimeApplication.class, args);
    }
}
