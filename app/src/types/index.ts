/** 故事相关类型 */

export interface Story {
  id: number;
  title: string;
  content: string;
  description?: string;
  coverUrl?: string;
  source: 'AI' | 'PRESET';
  category?: string;
  ageMin?: number;
  ageMax?: number;
  durationSec?: number;
  tags?: string;
  authorId?: number;
}

/** 故事分页（绘本） */
export interface StoryPage {
  id: number;
  storyId: number;
  pageNo: number;
  imageUrl?: string;
  text: string;
  sort?: number;
}

/** 故事列表项（瘦身版） */
export interface StoryListItem {
  id: number;
  title: string;
  description?: string;
  coverUrl?: string;
  category?: string;
  durationSec?: number;
  tags?: string;
  /** 当前用户是否已收藏（未登录时后端不返回该字段） */
  favorited?: boolean;
}

/** 通用分页响应 */
export interface PageResult<T> {
  list: T[];
  total: number;
  page: number;
  size: number;
}

/** 分类（含数量） */
export interface CategoryDto {
  name: string;
  count: number;
}

export interface GenerateStoryRequest {
  topic: string;
  character?: string;
  scene?: string;
  childId?: number;
  lengthMin?: number;
}

export interface GenerateStoryResponse {
  storyId: number;
  title: string;
  content: string;
  durationSec?: number;
  source: string;
}

/** 异步生成启动响应 */
export interface GenerateStartResponse {
  sessionId: string;
}

/** 生成进度（轮询响应） */
export interface GenerationProgress {
  sessionId: string;
  storyId?: number;
  percent: number;
  stage: string;
  status: 'PROCESSING' | 'DONE' | 'FAILED';
  errorMsg?: string;
}

export interface TtsResponse {
  audioUrl?: string;
  useLocal: boolean;
  voice: string;
  speed: number;
}

/** 用户 */
export interface User {
  userId: number;
  username: string;
  nickname?: string;
  avatar?: string;
  token: string;
}

/** 儿童档案 */
export interface ChildProfile {
  id: number;
  name: string;
  age?: number;
  gender?: string;
  interests?: string;
  avatar?: string;
}

/** 儿童档案新增/编辑请求 */
export interface ChildProfileRequest {
  name: string;
  age?: number;
  gender?: string;
  interests?: string;
  avatar?: string;
}

/** 收藏切换响应 */
export interface FavoriteToggleResponse {
  favorited: boolean;
}

/** 收听历史列表项（继承故事列表项，额外带播放时间与上次页码） */
export interface HistoryItem extends StoryListItem {
  playedAt: string;
  /** 上次朗读到的页码（0-based，用于"继续收听"恢复位置） */
  lastPage?: number;
}
