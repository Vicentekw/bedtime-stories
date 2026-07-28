import request from '@/utils/request';
import type {
  Story,
  StoryPage,
  StoryListItem,
  PageResult,
  CategoryDto,
  GenerateStoryRequest,
  GenerateStoryResponse,
  GenerateStartResponse,
  GenerationProgress,
  TtsResponse,
  User,
  ChildProfile,
  ChildProfileRequest,
  FavoriteToggleResponse,
  HistoryItem,
} from '@/types';

/** 注册 */
export function register(data: {
  username: string;
  password: string;
  nickname?: string;
}): Promise<User> {
  return request.post('/auth/register', data);
}

/** 登录 */
export function login(data: {
  username: string;
  password: string;
}): Promise<User> {
  return request.post('/auth/login', data);
}

/** 分页查询故事列表（公开） */
export function getStories(params: {
  category?: string;
  page?: number;
  size?: number;
}): Promise<PageResult<StoryListItem>> {
  return request.get('/stories', { params });
}

/** 分类列表（公开） */
export function getCategories(): Promise<CategoryDto[]> {
  return request.get('/stories/categories');
}

/** 异步启动 AI 生成故事，立即返回会话 ID（前端轮询进度） */
export function generateStory(
  data: GenerateStoryRequest,
): Promise<GenerateStartResponse> {
  return request.post('/stories/generate', data, { timeout: 30000 });
}

/** 查询生成进度（前端轮询，2 秒一次） */
export function getGenerationProgress(sessionId: string): Promise<GenerationProgress> {
  return request.get(`/stories/progress/${sessionId}`, { timeout: 15000 });
}

/** 查询单条故事 */
export function getStory(id: number): Promise<Story> {
  return request.get(`/stories/${id}`);
}

/** 查询故事分页数据（绘本核心） */
export function getStoryPages(id: number): Promise<StoryPage[]> {
  return request.get(`/stories/${id}/pages`);
}

/** 文本转语音 */
export function synthesizeTts(data: {
  text: string;
  voice?: string;
  speed?: number;
  storyId?: number;
}): Promise<TtsResponse> {
  return request.post('/tts', data);
}

/** 语音识别（base64 音频上传，后端调百度 ASR） */
export function recognizeSpeech(data: {
  audio: string;
  format: string;
  rate: number;
}): Promise<{ text: string }> {
  return request.post('/speech/recognize', data, { timeout: 60000 });
}

/** 健康检查 */
export function ping(): Promise<{ status: string; service: string; time: number }> {
  return request.get('/test/ping');
}

// ---------- 儿童档案 ----------

/** 当前用户的全部儿童档案 */
export function getChildren(): Promise<ChildProfile[]> {
  return request.get('/children');
}

/** 新建儿童档案 */
export function createChild(data: ChildProfileRequest): Promise<ChildProfile> {
  return request.post('/children', data);
}

/** 更新儿童档案 */
export function updateChild(id: number, data: ChildProfileRequest): Promise<ChildProfile> {
  return request.put(`/children/${id}`, data);
}

/** 删除儿童档案 */
export function deleteChild(id: number): Promise<void> {
  return request.delete(`/children/${id}`);
}

// ---------- 收藏 ----------

/** 切换收藏状态（已收藏则取消，未收藏则添加） */
export function toggleFavorite(storyId: number): Promise<FavoriteToggleResponse> {
  return request.post(`/favorites/${storyId}/toggle`);
}

/** 当前用户所有收藏的 storyId 列表 */
export function getFavoriteIds(): Promise<number[]> {
  return request.get('/favorites/ids');
}

/** 我的收藏故事列表（分页） */
export function getFavorites(params: {
  page?: number;
  size?: number;
}): Promise<PageResult<StoryListItem>> {
  return request.get('/favorites', { params });
}

// ---------- 收听历史 ----------

/** 记录打开故事/朗读进度（进入详情页或停止朗读时调用，更新最近听过时间 + 上次页码） */
export function recordHistory(
  storyId: number,
  childId?: number,
  page?: number,
): Promise<void> {
  const params: Record<string, number> = {};
  if (childId) params.childId = childId;
  if (page !== undefined) params.page = page;
  return request.post(`/stories/${storyId}/history`, null, {
    params: Object.keys(params).length ? params : undefined,
  });
}

/** 收听历史列表（分页，按 played_at 倒序） */
export function getHistory(params: {
  page?: number;
  size?: number;
}): Promise<PageResult<HistoryItem>> {
  return request.get('/stories/history', { params });
}
