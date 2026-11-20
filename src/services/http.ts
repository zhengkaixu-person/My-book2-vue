import { useAuthStore } from '../stores/auth'
interface ApiResponse<T> { code: number; message: string; data: T }
export class ApiError extends Error {
  readonly status: number
  constructor(message: string, status: number) { super(message); this.name = 'ApiError'; this.status = status }
}
export async function request<T>(path: string, options: { method?: 'GET' | 'POST'; body?: unknown; token?: string } = {}): Promise<T> {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 15000)
  try {
    const headers: Record<string, string> = { Accept: 'application/json' }
    const multipart = options.body instanceof FormData
    if (options.body !== undefined && !multipart) headers['Content-Type'] = 'application/json'
    if (options.token) headers.Authorization = 'Bearer ' + options.token
    const response = await fetch((import.meta.env.VITE_API_BASE_URL || '/api') + path, {
      method: options.method || 'GET', headers, signal: controller.signal,
      body: options.body === undefined ? undefined : multipart ? options.body as FormData : JSON.stringify(options.body),
    })
    const text = await response.text()
    let payload: Partial<ApiResponse<T>> & { detail?: string; error?: string } = {}
    try { const parsed: unknown = text ? JSON.parse(text) : {}; if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) payload = parsed } catch { /* 安全入口可能返回非 JSON */ }
    if (!response.ok || (typeof payload.code === 'number' && payload.code !== 200)) {
      if (response.status === 401 && options.token && useAuthStore().token === options.token) useAuthStore().signOut()
      const fallback = response.status === 401 ? '登录已失效，请重新登录' : response.status === 403 ? '没有权限执行此操作' : response.status >= 500 ? '服务暂时不可用，请稍后重试' : '请求失败，请检查输入'
      throw new ApiError(payload.message || payload.detail || fallback, response.status)
    }
    if (payload.code !== 200 || !('data' in payload)) throw new ApiError('接口返回格式不正确', response.status)
    return payload.data as T
  } catch (error) {
    if (error instanceof ApiError) throw error
    if (error instanceof Error && error.name === 'AbortError') throw new Error('请求超时，请稍后重试')
    throw new Error('无法连接后端，请确认服务已启动')
  } finally { clearTimeout(timeout) }
}
