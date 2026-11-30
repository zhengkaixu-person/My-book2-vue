import type { JSONContent } from '@tiptap/vue-3'
import { request } from './http'

export interface ProjectSummary { id: string; parentId?: string | null; title: string; summary: string; tags: string[]; createdAt?: string | null; updatedAt?: string | null }
export interface ProjectTreeResponse {
  id: string; title: string; fatherId?: string | null; children?: ProjectTreeResponse[]
  parentId?: string | null; summary?: string; tags?: string[]; createdAt?: string | null; updatedAt?: string | null
  updateAt?: string | null
}

// 接口返回树；Store 保留全量索引，供打开正文、搜索、关联及批量操作使用。
// 不修改响应对象，保留服务端根节点及同级节点的顺序。
function normalizeProjectList(nodes: ProjectTreeResponse[]): ProjectSummary[] {
  const result: ProjectSummary[] = [], seen = new Set<string>()
  const stack = nodes.slice().reverse().map(node => ({ node, parent: null as string | null }))
  while (stack.length) {
    const { node, parent } = stack.pop()!
    if (!node || typeof node.id !== 'string' || !node.id || typeof node.title !== 'string' || seen.has(node.id)) {
      throw new Error('笔记树格式不正确：节点缺少ID、标题或ID重复')
    }
    seen.add(node.id)
    const parentId = node.fatherId !== undefined ? node.fatherId : node.parentId !== undefined ? node.parentId : parent
    if ((parentId != null && typeof parentId !== 'string') || parentId === node.id || (parent !== null && parentId !== parent)) {
      throw new Error('笔记树格式不正确：父节点与children层级不一致')
    }
    if (node.children !== undefined && !Array.isArray(node.children)) throw new Error('笔记树的children必须是数组')
    result.push({
      id: node.id, title: node.title, parentId: parentId || null,
      summary: node.summary ?? '', tags: Array.isArray(node.tags) ? node.tags : [],
      createdAt: node.createdAt, updatedAt: node.updateAt ?? node.updatedAt,
    })
    for (let i = (node.children?.length ?? 0) - 1; i >= 0; i--) stack.push({ node: node.children![i]!, parent: node.id })
  }
  return result
}
interface ProjectDocumentResponse { projectId: string; contentJson: string | JSONContent; contentText: string; version: number; updatedAt: string }

export async function createProject(title: string, summary: string, tags: string[], token: string): Promise<string> {
  const result = await request<{ projectId: string }>('/projects/new', { method: 'POST', token, body: { title, summary, tags } })
  if (!result || typeof result.projectId !== 'string' || !result.projectId) throw new Error('后端未返回项目 ID，请检查项目列表，避免重复创建')
  return result.projectId
}

export async function renameProject(projectId: string, newName: string, token: string) {
  return request<string>('/projects/rename', { method: 'POST', token, body: { projectId, newName } })
}

export async function deleteProject(projectId: string, token: string) {
  return request<string>('/projects/delete', { method: 'POST', token, body: { projectId } })
}

export async function batchDeleteProjects(projectIds: string[], token: string) {
  return request<string>('/projects/batchDelete', { method: 'POST', token, body: { projectIds } })
}

export async function orderProjects(projectIds: string[], token: string) {
  return request<string>('/projects/orderProject', { method: 'POST', token, body: { projectIds } })
}

export async function listProjects(token: string): Promise<ProjectSummary[]> {
  const result = await request<ProjectTreeResponse[]>('/projects/getList', { method: 'POST', token })
  if (!Array.isArray(result)) throw new Error(result === null
    ? '后端项目列表返回 data: null，请检查 selectAllByUserId；无项目时应返回 []'
    : '后端项目列表 data 应为数组，请检查 /projects/getList 的响应')
  return normalizeProjectList(result)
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

export async function saveProjectDocument(projectId: string, content: JSONContent, version: number, token: string) {
  await request<string>('/projects/saveDocument', {
    method: 'POST', token,
    body: { projectId, contentJson: JSON.stringify(content), version },
  })
  // 保存接口只返回提示文字，再读取服务器版本，不在前端自行生成版本。
  try { return await getProjectDocument(projectId, token) }
  catch { throw new Error('保存已提交，但读取最新版本失败，请重新打开笔记确认') }
}
