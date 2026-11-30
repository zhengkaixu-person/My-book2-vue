import { request } from './http'

export interface NoteLink { word: string; projectId: string }

export async function getNoteLinks(projectId: string, token: string): Promise<NoteLink[]> {
 const data = await request<NoteLink[]>('/link/getLinks', { method: 'POST', token, body: { projectId } })
 if (!Array.isArray(data) || data.some(link => !link || typeof link.word !== 'string' || !link.word.trim() || typeof link.projectId !== 'string' || !link.projectId)) {
  throw new Error('笔记关联响应应为包含 word、projectId 的数组')
 }
 return data
}

// 后端返回的是关系记录 ID，不能当作子笔记 ID 使用。
export async function createNoteLink(projectId: string, childName: string, token: string): Promise<string> {
 const data = await request<string>('/link/createdLink', { method: 'POST', token, body: { projectId, childName } })
 if (typeof data !== 'string' || !data) throw new Error('创建关联结果不完整，请刷新列表确认，避免重复创建')
 return data
}
