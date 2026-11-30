import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { loginAccount, registerAccount, resetAccount, verifyRecovery, usernameExists, getCurrentUser } from '../../src/services/auth'
import { useAuthStore } from '../../src/stores/auth'
const fetchMock = vi.fn()
const ok = (data: unknown) => new Response(JSON.stringify({ code: 200, message: 'success', data }), { status: 200 })
beforeEach(() => { localStorage.clear(); setActivePinia(createPinia()); vi.stubGlobal('fetch', fetchMock); fetchMock.mockReset() })
afterEach(() => vi.unstubAllGlobals())
describe('后端账号接口契约', () => {
  it('Token持久化到登录存储，刷新后从后端恢复当前用户', async () => {
    useAuthStore().signIn({ id: 7, username: 'alice' }, 'saved-token')
    expect(localStorage.getItem('paperspace.access-token')).toBe('saved-token')
    setActivePinia(createPinia())
    const restored = useAuthStore()
    expect(restored.token).toBe('saved-token')
    expect(restored.username).toBe('')
    fetchMock.mockResolvedValueOnce(ok({ id: 7, username: 'alice' }))
    await restored.restore()
    expect(restored.username).toBe('alice')
    restored.signOut()
    expect(localStorage.getItem('paperspace.access-token')).toBeNull()
  })
  it('恢复时Token过期，清空store和持久化Token', async () => {
    localStorage.setItem('paperspace.access-token', 'expired')
    const restored = useAuthStore()
    fetchMock.mockResolvedValueOnce(new Response('', { status: 401 }))
    await expect(restored.restore()).rejects.toThrow('登录已失效')
    expect(restored.token).toBe('')
    expect(localStorage.getItem('paperspace.access-token')).toBeNull()
  })
  it('公开注册不携带旧Token，使用后端恢复码', async () => {
    useAuthStore().signIn({ id: 1, username: 'old' }, 'old-token')
    fetchMock.mockResolvedValueOnce(ok({ username: 'alice', recoveryCode: 'CaseSensitive-Code' }))
    expect(await registerAccount(' Alice ', ' Password123 ')).toEqual({ username: 'alice', recoveryCode: 'CaseSensitive-Code' })
    const [url, init] = fetchMock.mock.calls[0]!
    expect(url).toBe('/api/users/addUser')
    expect(init.headers.Authorization).toBeUndefined()
    expect(JSON.parse(init.body)).toEqual({ username: 'alice', password: ' Password123 ' })
  })
  it('登录后用返回Token获取当前用户，POST不发送请求体', async () => {
    fetchMock.mockResolvedValueOnce(ok({ token: 'new-token' })).mockResolvedValueOnce(ok({ id: 7, username: 'alice' }))
    expect(await loginAccount('Alice', 'Secret123')).toEqual({ token: 'new-token', user: { id: 7, username: 'alice' } })
    expect(fetchMock.mock.calls[1]![0]).toBe('/api/users/getUser')
    expect(fetchMock.mock.calls[1]![1]).toMatchObject({ method: 'POST', headers: { Authorization: 'Bearer new-token' }, body: undefined })
  })
  it('精确解析exists字符串，而不是把非空字符串当成true', async () => {
    fetchMock.mockResolvedValueOnce(ok('itNot:false')).mockResolvedValueOnce(ok('itNot:true'))
    expect(await usernameExists('Alice')).toBe(false)
    expect(await usernameExists('Alice')).toBe(true)
  })
  it('恢复码保留大小写，重置使用password字段并再次提交原恢复码', async () => {
    fetchMock.mockResolvedValueOnce(ok(true)).mockResolvedValueOnce(ok({ username: 'alice', recoveryCode: 'New-Code' }))
    await verifyRecovery(' Alice ', 'Mixed-Case')
    expect(await resetAccount('alice', 'Mixed-Case', 'NewPass123')).toEqual({ username: 'alice', recoveryCode: 'New-Code' })
    expect(JSON.parse(fetchMock.mock.calls[0]![1].body)).toEqual({ username: 'alice', recoveryCode: 'Mixed-Case' })
    expect(JSON.parse(fetchMock.mock.calls[1]![1].body)).toEqual({ username: 'alice', recoveryCode: 'Mixed-Case', password: 'NewPass123' })
  })
  it('展示后端400提示，处理非JSON的401并清除当前会话', async () => {
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ code: 400, message: '密码错误请重新输入！', data: null }), { status: 400 }))
    await expect(loginAccount('alice', 'wrong')).rejects.toThrow('密码错误请重新输入！')
    useAuthStore().signIn({ id: 1, username: 'alice' }, 'expired')
    fetchMock.mockResolvedValueOnce(new Response('', { status: 401 }))
    await expect(getCurrentUser()).rejects.toThrow('登录已失效')
    expect(useAuthStore().token).toBe('')
  })
  it('网络异常有明确提示', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    await expect(loginAccount('alice', 'password')).rejects.toThrow('无法连接后端')
  })
})
