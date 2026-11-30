import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useAuthStore } from '../../src/stores/auth'
import { useNoteLinksStore } from '../../src/stores/noteLinks'
import { createNoteLink, getNoteLinks } from '../../src/services/noteLinks'

const fetchMock = vi.fn()
const ok = (data: unknown) => new Response(JSON.stringify({ code: 200, data }))
beforeEach(() => {
 setActivePinia(createPinia())
 useAuthStore().signIn({ id: 1, username: 'tester' }, 'token-a')
 fetchMock.mockReset(); vi.stubGlobal('fetch', fetchMock)
})
afterEach(() => vi.unstubAllGlobals())

describe('真实关键词接口协议', () => {
 it('创建传 projectId/childName，只返回关系ID，不当成子笔记ID', async () => {
  fetchMock.mockResolvedValueOnce(ok('relation-id'))
  expect(await createNoteLink('source', '线程池', 'token-a')).toBe('relation-id')
  expect(fetchMock.mock.calls[0]![0]).toBe('/api/link/createdLink')
  expect(JSON.parse(fetchMock.mock.calls[0]![1].body)).toEqual({ projectId: 'source', childName: '线程池' })
  expect(fetchMock.mock.calls[0]![1].headers.Authorization).toBe('Bearer token-a')
 })
 it('查询接收 word/子笔记ID，空列表有效，null 和错误字段报错', async () => {
  fetchMock.mockResolvedValueOnce(ok([{ word: 'C++', projectId: 'child' }])).mockResolvedValueOnce(ok([])).mockResolvedValueOnce(ok(null)).mockResolvedValueOnce(ok([{ anchorId: '词条', projectId: 'child' }]))
  expect(await getNoteLinks('parent', 'token-a')).toEqual([{ word: 'C++', projectId: 'child' }])
  expect(JSON.parse(fetchMock.mock.calls[0]![1].body)).toEqual({ projectId: 'parent' })
  expect(await getNoteLinks('parent', 'token-a')).toEqual([])
  await expect(getNoteLinks('parent', 'token-a')).rejects.toThrow('word、projectId')
  await expect(getNoteLinks('parent', 'token-a')).rejects.toThrow('word、projectId')
 })
 it('只加载请求的来源笔记，不批量查询列表，强制重读后以服务器为准', async () => {
  fetchMock.mockResolvedValueOnce(ok([{ word: '线程', projectId: 'child' }])).mockResolvedValueOnce(ok([]))
  const store = useNoteLinksStore()
  await store.loadSource('parent'); await store.loadSource('parent')
  expect(fetchMock).toHaveBeenCalledTimes(1)
  await store.loadSource('parent', true)
  expect(store.bySource.parent).toEqual([])
  expect(fetchMock.mock.calls.map(call => call[0])).toEqual(['/api/link/getLinks', '/api/link/getLinks'])
 })
 it('登录身份变化后旧请求不能覆盖新用户关联', async () => {
  let resolveOld!: (response: Response) => void
  fetchMock.mockImplementationOnce(() => new Promise<Response>(resolve => { resolveOld = resolve }))
  const store = useNoteLinksStore()
  const old = store.loadSource('parent').catch(error => error)
  useAuthStore().signIn({ id: 2, username: 'other' }, 'token-b')
  fetchMock.mockResolvedValueOnce(ok([{ word: '新用户', projectId: 'new-child' }]))
  await store.loadSource('parent')
  resolveOld(ok([{ word: '旧用户', projectId: 'old-child' }]))
  expect(await old).toBeInstanceOf(Error)
  expect(store.bySource.parent).toEqual([{ word: '新用户', projectId: 'new-child' }])
 })
})
