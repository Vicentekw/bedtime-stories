# syntax=docker/dockerfile:1
# ====== 阶段 1：Maven 构建 ======
FROM maven:3.8-eclipse-temurin-8 AS builder
WORKDIR /build
# 先只拷 pom.xml，利用 Docker 层缓存加速依赖下载
COPY pom.xml .
RUN mvn -B -q dependency:go-offline
# 再拷源码构建
COPY src ./src
RUN mvn -B -q clean package -DskipTests

# ====== 阶段 2：运行时（精简 JRE） ======
FROM eclipse-temurin:8-jre
WORKDIR /app
# 时区设为上海，与 application.yml 一致
ENV TZ=Asia/Shanghai
RUN ln -snf /usr/share/zoneinfo/$TZ /etc/localtime && echo $TZ > /etc/timezone
# 拷构建产物
COPY --from=builder /build/target/bedtime-stories-1.0.0.jar app.jar
# 图片存储目录（运行时由 compose 挂卷持久化，这里仅占位）
RUN mkdir -p /app/storage/images
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
