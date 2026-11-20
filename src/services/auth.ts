import { request } from './http'
import { useAuthStore } from '../stores/auth'
export interface CurrentUser { id: number; username: string }
export interface RecoveryResponse { username: string; recoveryCode: string }
const normalizeUsername = (username: string) => username.trim().toLowerCase()

export async function usernameExists(username: string) {
  const data = await request<string>('/users/exists?username=' + encodeURIComponent(normalizeUsername(username)))
  if (data !== 'itNot:true' && data !== 'itNot:false') throw new Error('账号检查接口返回格式不正确')
  return data === 'itNot:true'
}
export async function registerAccount(username: string, password: string) {
  const data = await request<RecoveryResponse>('/users/addUser', { method: 'POST', body: { username: normalizeUsername(username), password } })
  if (!data.username || !data.recoveryCode) throw new Error('注册响应缺少账号或恢复码')
  return data
}
export async function getCurrentUser(token = useAuthStore().token) {
  if (!token) throw new Error('请先登录')
  return request<CurrentUser>('/users/getUser', { method: 'POST', token })
}
export async function loginAccount(username: string, password: string) {
  const data = await request<{ token: string }>('/users/login', { method: 'POST', body: { username: normalizeUsername(username), password } })
  if (!data.token) throw new Error('登录响应缺少 Token')
  const user = await getCurrentUser(data.token)
  if (!user.username || user.id == null) throw new Error('用户信息返回不完整')
  return { token: data.token, user }
}
export async function verifyRecovery(username: string, recoveryCode: string) {
  const name = normalizeUsername(username)
  const valid = await request<boolean>('/users/checkRecovery', { method: 'POST', body: { username: name, recoveryCode } })
  if (valid !== true) throw new Error('账号名或恢复码不正确')
  return name
}
export async function resetAccount(username: string, recoveryCode: string, password: string) {
  // changePassword 必须再次携带恢复码，不能把前一步的 true 当成重置凭证。
  const data = await request<RecoveryResponse>('/users/changePassword', { method: 'POST', body: { username: normalizeUsername(username), password, recoveryCode } })
  if (!data.username || !data.recoveryCode) throw new Error('重置响应缺少账号或恢复码')
  return data
}
