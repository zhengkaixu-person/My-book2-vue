import type { JSONContent } from '@tiptap/vue-3'
import { useAuthStore } from '../stores/auth'
import { request } from './http'

export interface MarkdownUploadResponse {
  projectId: string
  title: string
  contentJson: JSONContent
  version: number
}

export interface BatchImportItem { index: number; fileName: string; success: boolean; projectId: string | null; title: string | null; message: string }
export interface BatchImportResult { total: number; successCount: number; failedCount: number; results: BatchImportItem[] }
export async function uploadMarkdownBatch(files: File[]): Promise<BatchImportResult> {
  const token = useAuthStore().token
  if (!token) throw new Error('请先登录后再导入')
  const body = new FormData()
  files.forEach(file => body.append('files', file))
  const result = await request<BatchImportResult>('/projects/batchImport', { method: 'POST', body, token })
  if (!result || result.total !== files.length || !Array.isArray(result.results) || result.results.length !== files.length ||
      result.results.some((item, index) => item.index !== index || typeof item.success !== 'boolean' || (item.success && !item.projectId)) ||
      result.successCount !== result.results.filter(item => item.success).length || result.failedCount !== result.total - result.successCount) {
    throw new Error('批量导入结果格式不正确，请到列表确认实际导入情况')
  }
  return result
}

export async function uploadMarkdown(file: File): Promise<MarkdownUploadResponse> {
  const token = useAuthStore().token
  if (!token) throw new Error('请先登录后再导入')
  const body = new FormData()
  body.append('file', file)
  // 新建模式不传 projectId，保留原文件字节交给后端解析和保存。
  const result = await request<MarkdownUploadResponse>('/markdown/upload', { method: 'POST', body, token })
  if (!result || !result.projectId || typeof result.title !== 'string' ||
      result.contentJson?.type !== 'doc' || !Array.isArray(result.contentJson.content) ||
      !Number.isSafeInteger(result.version) || result.version < 0) {
    throw new Error('导入响应格式不正确，请先检查笔记列表，避免重复导入')
  }
  return result
}
