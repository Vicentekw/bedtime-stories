/**
 * 语音录制工具（基于 expo-audio，SDK 57+）
 *
 * 平台策略（受百度 ASR 支持的格式约束）：
 *   - iOS：WAV（LinearPCM 16kHz/16bit/mono），百度识别率高
 *   - Android：AMR-NB（8kHz/mono），MediaRecorder 不支持 WAV，AMR 百度接受
 *
 * 录音用 useAudioRecorder hook（expo-audio 的录音入口），停止后 recorder.uri 即音频文件路径。
 */

import type { RecordingOptions } from 'expo-audio';
import { IOSOutputFormat, AudioQuality } from 'expo-audio';
// SDK 57 的 expo-file-system 主入口已改为新的 File/Directory API，
// 旧的 readAsStringAsync 等移到了 /legacy 子路径
import * as FileSystem from 'expo-file-system/legacy';
import { Platform, PermissionsAndroid } from 'react-native';

export interface AudioBase64 {
  /** base64 编码的音频（不含 data: 前缀） */
  base64: string;
  /** 音频格式：wav / amr */
  format: string;
  /** 采样率 */
  rate: number;
}

/** 当前平台的录音参数摘要（上传后端识别时用） */
export const PLATFORM_AUDIO = Platform.OS === 'ios'
  ? { format: 'wav', rate: 16000 }
  : { format: 'amr', rate: 8000 };

/**
 * iOS 录音参数：WAV LinearPCM 16kHz/16bit/mono -- 百度一句话识别最佳格式
 * Android 字段照填（expo-audio 在 iOS 上只读 ios 节点，但类型要求 android 必填）
 */
const IOS_RECORDING_OPTIONS: RecordingOptions = {
  extension: '.wav',
  sampleRate: 16000,
  numberOfChannels: 1,
  bitRate: 256000,
  isMeteringEnabled: false,
  android: {
    extension: '.amr',
    outputFormat: 'amrnb',
    audioEncoder: 'amr_nb',
    sampleRate: 8000,
  },
  ios: {
    extension: '.wav',
    outputFormat: IOSOutputFormat.LINEARPCM,
    audioQuality: AudioQuality.HIGH,
    sampleRate: 16000,
    linearPCMBitDepth: 16,
    linearPCMIsBigEndian: false,
    linearPCMIsFloat: false,
  },
  web: { mimeType: 'audio/webm', bitsPerSecond: 128000 },
};

/**
 * Android 录音参数：AMR-NB 8kHz/mono -- MediaRecorder 无法输出 WAV，AMR 百度支持
 * iOS 字段照填（expo-audio 在 Android 上只读 android 节点，但类型要求 ios 必填）
 */
const ANDROID_RECORDING_OPTIONS: RecordingOptions = {
  extension: '.amr',
  sampleRate: 8000,
  numberOfChannels: 1,
  bitRate: 12200,
  isMeteringEnabled: false,
  android: {
    extension: '.amr',
    outputFormat: 'amrnb',
    audioEncoder: 'amr_nb',
    sampleRate: 8000,
  },
  ios: {
    extension: '.wav',
    outputFormat: IOSOutputFormat.LINEARPCM,
    audioQuality: AudioQuality.HIGH,
    sampleRate: 16000,
    linearPCMBitDepth: 16,
    linearPCMIsBigEndian: false,
    linearPCMIsFloat: false,
  },
  web: { mimeType: 'audio/webm', bitsPerSecond: 128000 },
};

/** 当前平台的录音参数（供 useAudioRecorder 使用） */
export const RECORDING_OPTIONS: RecordingOptions =
  Platform.OS === 'ios' ? IOS_RECORDING_OPTIONS : ANDROID_RECORDING_OPTIONS;

/**
 * 请求麦克风权限。
 * - Android：运行时申请 RECORD_AUDIO
 * - iOS：expo-audio 首次录音触发系统弹窗，这里返回 true
 */
export async function requestMicPermission(): Promise<boolean> {
  if (Platform.OS === 'android') {
    try {
      const granted = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
        {
          title: '麦克风权限',
          message: '晚安故事需要使用麦克风来识别您说的故事主题',
          buttonPositive: '允许',
          buttonNegative: '拒绝',
        },
      );
      return granted === PermissionsAndroid.RESULTS.GRANTED;
    } catch {
      return false;
    }
  }
  // iOS：expo-audio 首次录音触发系统弹窗，无需显式请求
  return true;
}

/**
 * 把录音文件读取为 base64（上传百度 ASR 用）
 * @param uri recorder.uri（录音停止后的文件路径）
 */
export async function readAudioAsBase64(uri: string): Promise<AudioBase64> {
  const base64 = await FileSystem.readAsStringAsync(uri, {
    encoding: FileSystem.EncodingType.Base64,
  });
  return {
    base64,
    format: PLATFORM_AUDIO.format,
    rate: PLATFORM_AUDIO.rate,
  };
}
