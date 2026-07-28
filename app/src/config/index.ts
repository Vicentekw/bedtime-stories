/**
 * 全局配置
 */

// 后端 API 地址
// - 安卓模拟器访问本机后端用 10.0.2.2
// - 真机（Expo Go 扫码）与电脑同 WiFi 时用电脑局域网 IP，例如 http://192.168.0.38:8080
// - 线上部署时改为你的域名 https://your-domain.com
export const API_BASE_URL = 'http://192.168.0.38:8080/api';

// 默认 TTS 语速
export const DEFAULT_TTS_SPEED = 0.9;

// 睡前定时选项（分钟）
export const SLEEP_TIMER_OPTIONS = [5, 10, 15, 30];

// 主题
export { theme } from './theme';
export type { Theme } from './theme';
