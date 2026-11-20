import type { JSONContent } from '@tiptap/vue-3'
import { request } from './http'

export interface ProjectSummary { id: string; title: string; summary: string; tags: string[] }
interface ProjectDocumentResponse { projectId: string; contentJson: string | JSONContent; contentText: string; version: number; updatedAt: string }

export async function createProject(title: string, summary: string, tags: string[], token: string): Promise<string> {
  const result = await request<{ projectId: string }>('/projects/new', { method: 'POST', token, body: { title, summary, tags } })
  if (!result || typeof result.projectId !== 'string' || !result.projectId) throw new Error('后端未返回项目 ID，请检查项目列表，避免重复创建')
  return result.projectId
}

export async function listProjects(token: string): Promise<ProjectSummary[]> {
  const result = await request<ProjectSummary[]>('/projects/getList', { method: 'POST', token })
  if (!Array.isArray(result)) throw new Error('项目列表格式不正确')
  return result
}

export async function getProjectDocument(projectId: string, token: string) {
  const result = await request<ProjectDocumentResponse>(
    '/projects/getProjectById?' + new URLSearchParams({ projectId }),
    { method: 'POST', token },
  )
  if (!result || result.projectId !== projectId) throw new Error('笔记响应与请求的项目不一致')
  let content: JSONContent
  try { content = typeof result.contentJson === 'string' ? JSON.parse(result.contentJson) : result.contentJson }
  catch { throw new Error('笔记正文不是有效的 JSON') }
  if (!content || content.type !== 'doc' || !Array.isArray(content.content)) throw new Error('笔记正文格式不正确')
  return { content, version: result.version, updatedAt: Date.parse(result.updatedAt) }
}
