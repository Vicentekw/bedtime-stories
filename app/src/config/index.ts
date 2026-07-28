/**
 * 全局配置
 */

// 后端 API 地址
// - 开发：默认用局域网 IP（真机 Expo Go 扫码与电脑同 WiFi）
//   安卓模拟器访问本机后端改用 10.0.2.2
// - 线上：EAS 构建时注入 EXPO_PUBLIC_API_URL 环境变量指向部署域名
//   例：https://your-domain.com/api（见 app/eas.json 的 env 配置）
export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL || 'http://192.168.0.38:8080/api';

// 默认 TTS 语速
export const DEFAULT_TTS_SPEED = 0.9;

// 睡前定时选项（分钟）
export const SLEEP_TIMER_OPTIONS = [5, 10, 15, 30];

// 主题
export { theme } from './theme';
export type { Theme } from './theme';
export { CATEGORY_COLOR } from './theme';
