import { request } from './http'
export interface UserTerm { term: string; definition: string }
export async function getTerms(token: string): Promise<UserTerm[]> {
 const data = await request<UserTerm[]>('/projects/getTerms', { method: 'POST', token })
 if (!Array.isArray(data) || data.some(item => !item || typeof item.term !== 'string' || !item.term.trim() || typeof item.definition !== 'string')) throw new Error('词典接口返回格式不正确')
 return data
}
export async function editTerm(termName: string, definition: string, token: string) {
 return request<string>('/projects/editTerm', { method: 'POST', token, body: { termName, definition } })
}
