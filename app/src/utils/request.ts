import axios, { AxiosError, AxiosInstance } from 'axios';
import * as SecureStore from 'expo-secure-store';
import { API_BASE_URL } from '@/config';

const TOKEN_KEY = 'bedtime_token';

export async function getToken(): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(TOKEN_KEY);
  } catch {
    return null;
  }
}

export async function setToken(token: string | null): Promise<void> {
  if (token) {
    await SecureStore.setItemAsync(TOKEN_KEY, token);
  } else {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
  }
}

/** 后端统一响应结构 */
export interface ApiResult<T = any> {
  code: number;
  message: string;
  data: T;
  timestamp: number;
}

const instance: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
});

// 请求拦截：带上 token
instance.interceptors.request.use(async (config) => {
  const token = await getToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// 响应拦截：拆包 + 统一错误
instance.interceptors.response.use(
  (response) => {
    const body = response.data as ApiResult;
    if (body.code === 200) {
      return body.data;
    }
    return Promise.reject(new ApiError(body.code, body.message));
  },
  (error: AxiosError<ApiResult>) => {
    // 401 -> 清 token，提示重新登录
    if (error.response?.status === 401) {
      setToken(null);
    }
    const body = error.response?.data;
    const message = body?.message || error.message || '网络异常，请稍后再试';
    const code = body?.code || error.response?.status || 500;
    return Promise.reject(new ApiError(code, message));
  },
);

export class ApiError extends Error {
  code: number;
  constructor(code: number, message: string) {
    super(message);
    this.code = code;
    this.name = 'ApiError';
  }
}

export default instance;
