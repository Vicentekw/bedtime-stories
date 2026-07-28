import * as Speech from 'expo-speech';
import { DEFAULT_TTS_SPEED } from '@/config';

export interface SpeakOptions {
  speed?: number;
  onStart?: () => void;
  onComplete?: () => void;
  onError?: (e: any) => void;
  /** 当前段落回调（用于高亮） */
  onParagraph?: (index: number) => void;
}

/**
 * 语音朗读工具：按段落朗读长文本，支持逐段高亮
 *
 * 设计：
 * - 把故事正文按 \n\n 分段
 * - 依次朗读每段，朗读前回调 onParagraph(index) 触发高亮
 * - 提供 pause / resume / stop 控制
 */
class TtsController {
  private paragraphs: string[] = [];
  private currentIndex = 0;
  private speed = DEFAULT_TTS_SPEED;
  private options: SpeakOptions = {};
  private isSpeaking = false;
  private isPaused = false;

  /** 把长文本拆成段落 */
  static splitParagraphs(text: string): string[] {
    return text
      .split(/\n\n+/)
      .map((p) => p.trim())
      .filter((p) => p.length > 0);
  }

  /** 开始朗读 */
  speak(text: string, options: SpeakOptions = {}) {
    this.stop();
    this.paragraphs = TtsController.splitParagraphs(text);
    this.currentIndex = 0;
    this.speed = options.speed ?? DEFAULT_TTS_SPEED;
    this.options = options;
    this.isSpeaking = true;
    this.isPaused = false;
    options.onStart?.();
    this.speakCurrent();
  }

  private speakCurrent() {
    if (this.currentIndex >= this.paragraphs.length) {
      this.isSpeaking = false;
      this.options.onComplete?.();
      return;
    }
    this.options.onParagraph?.(this.currentIndex);
    Speech.speak(this.paragraphs[this.currentIndex], {
      language: 'zh-CN',
      rate: this.speed,
      pitch: 1.0,
      onDone: () => {
        if (!this.isSpeaking) return;
        this.currentIndex++;
        this.speakCurrent();
      },
      onError: (e) => {
        this.isSpeaking = false;
        this.options.onError?.(e);
      },
    });
  }

  /** 暂停（expo-speech 的 pause 在 iOS 有效，安卓降级为 stop+记录位置） */
  pause() {
    if (!this.isSpeaking) return;
    this.isPaused = true;
    Speech.stop();
  }

  /** 继续朗读（从当前段落重新开始） */
  resume() {
    if (!this.isPaused) return;
    this.isPaused = false;
    this.isSpeaking = true;
    this.speakCurrent();
  }

  /** 停止 */
  stop() {
    this.isSpeaking = false;
    this.isPaused = false;
    this.currentIndex = 0;
    Speech.stop();
  }

  get speaking() {
    return this.isSpeaking;
  }

  get paused() {
    return this.isPaused;
  }

  get total() {
    return this.paragraphs.length;
  }

  get index() {
    return this.currentIndex;
  }
}

export const tts = new TtsController();

/** 把长文本拆成段落（独立函数，方便组件直接调用） */
export function splitParagraphs(text: string): string[] {
  return TtsController.splitParagraphs(text);
}

/** 按页朗读配置 */
export interface SpeakPagesOptions {
  speed?: number;
  /** 指定音色 identifier（来自 Speech.getAvailableVoicesAsync），不传用系统默认 */
  voice?: string;
  onStart?: () => void;
  onComplete?: () => void;
  onError?: (e: any) => void;
  /** 进入新一页时回调（用于翻页+高亮） */
  onPageChange?: (pageIndex: number) => void;
}

/** StoryPage 最小结构（避免循环依赖 types） */
interface PageLike {
  text: string;
}

/**
 * 按页朗读：依次朗读每页文字，每页朗读前触发翻页回调
 * 适合绘本翻页模式
 */
class PagesSpeaker {
  private pages: PageLike[] = [];
  private currentIndex = 0;
  private speed = DEFAULT_TTS_SPEED;
  private voice: string | undefined = undefined;
  private options: SpeakPagesOptions = {};
  private isSpeaking = false;

  speak(pages: PageLike[], options: SpeakPagesOptions = {}) {
    this.stop();
    this.pages = pages;
    this.currentIndex = 0;
    this.speed = options.speed ?? DEFAULT_TTS_SPEED;
    this.voice = options.voice;
    this.options = options;
    this.isSpeaking = true;
    options.onStart?.();
    this.speakCurrent();
  }

  private speakCurrent() {
    if (this.currentIndex >= this.pages.length) {
      this.isSpeaking = false;
      this.options.onComplete?.();
      return;
    }
    // 翻到当前页
    this.options.onPageChange?.(this.currentIndex);
    const text = this.pages[this.currentIndex].text;
    Speech.speak(text, {
      language: 'zh-CN',
      rate: this.speed,
      pitch: 1.0,
      voice: this.voice,
      onDone: () => {
        if (!this.isSpeaking) return;
        this.currentIndex++;
        this.speakCurrent();
      },
      onError: (e) => {
        this.isSpeaking = false;
        this.options.onError?.(e);
      },
    });
  }

  /** 跳到指定页继续朗读 */
  jumpTo(index: number) {
    if (index < 0 || index >= this.pages.length) return;
    Speech.stop();
    this.currentIndex = index;
    if (this.isSpeaking) {
      this.speakCurrent();
    }
  }

  /**
   * 运行时调整语速（不中断当前朗读，下一段起生效）。
   * 用于睡眠定时归零前的"语速放缓"哄睡过渡。
   */
  setSpeed(speed: number) {
    this.speed = speed;
  }

  /**
   * 运行时切换音色（不中断当前朗读，下一段起生效）。
   */
  setVoice(voice: string | undefined) {
    this.voice = voice;
  }

  stop() {
    this.isSpeaking = false;
    this.currentIndex = 0;
    Speech.stop();
  }

  get speaking() {
    return this.isSpeaking;
  }

  get index() {
    return this.currentIndex;
  }

  get total() {
    return this.pages.length;
  }
}

export const pagesSpeaker = new PagesSpeaker();
