import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useAuthStore } from '../../src/stores/auth'
import { useProjectsStore } from '../../src/stores/projects'
import { getProjectDocument } from '../../src/services/projects'

const fetchMock = vi.fn()
const doc = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: '服务器正文' }] }] }
const ok = (data: unknown) => new Response(JSON.stringify({ code: 200, data }))
beforeEach(() => {
  setActivePinia(createPinia())
  useAuthStore().signIn({ id: 1, username: 'tester' }, 'test-token')
  fetchMock.mockReset(); vi.stubGlobal('fetch', fetchMock)
})
afterEach(() => vi.unstubAllGlobals())

describe('项目正文读取', () => {
  it('浏览器没有randomUUID时，新项目使用后端ID，请求不提交前端生成的ID', async () => {
    vi.stubGlobal('crypto', {})
    fetchMock.mockResolvedValueOnce(ok({ projectId: 'backend-project-id' }))
    const project = await useProjectsStore().create('新笔记')
    expect(project.id).toBe('backend-project-id')
    expect(fetchMock.mock.calls[0]![0]).toBe('/api/projects/new')
    expect(JSON.parse(fetchMock.mock.calls[0]![1].body)).toEqual({ title: '新笔记', summary: '', tags: [] })
  })
  it('已有上传结果ID时直接登记，不再生成ID或重复请求新建接口', async () => {
    vi.stubGlobal('crypto', {})
    const project = await useProjectsStore().create('已导入', { id: 'uploaded-id', content: doc })
    expect(project.id).toBe('uploaded-id')
    expect(fetchMock).not.toHaveBeenCalled()
  })
  it('POST查询参数传projectId，携带Token，将字符串JSON转换成编辑器对象', async () => {
    fetchMock.mockResolvedValue(ok({ projectId: 'a/b', contentJson: JSON.stringify(doc), version: 3, updatedAt: '2026-11-20T08:00:00Z' }))
    expect((await getProjectDocument('a/b', 'test-token')).content).toEqual(doc)
    expect(fetchMock.mock.calls[0]![0]).toBe('/api/projects/getProjectById?projectId=a%2Fb')
    expect(fetchMock.mock.calls[0]![1]).toMatchObject({ method: 'POST', headers: { Authorization: 'Bearer test-token' }, body: undefined })
  })
  it('无效正文明确报错，不能作为空笔记覆盖编辑器', async () => {
    fetchMock.mockResolvedValue(ok({ projectId: 'id', contentJson: 'bad json' }))
    await expect(getProjectDocument('id', 'test-token')).rejects.toThrow('有效的 JSON')
  })
  it('先加载远程列表再读取正文，同一会话重新打开保留本地编辑', async () => {
    fetchMock.mockResolvedValueOnce(ok([{ id: 'id', title: '笔记', summary: '', tags: ['Java'] }]))
      .mockResolvedValueOnce(ok({ projectId: 'id', contentJson: JSON.stringify(doc), version: 2, updatedAt: '2026-11-20T08:00:00Z' }))
    const store = useProjectsStore()
    await store.open('id')
    expect(store.items[0]?.content).toEqual(doc)
    expect(store.items[0]?.version).toBe(2)
    store.update('id', { content: '<p>未提交的编辑</p>' })
    await store.open('id')
    expect(store.items[0]?.content).toBe('<p>未提交的编辑</p>')
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })
  it('列表中没有该项目时不请求其正文', async () => {
    fetchMock.mockResolvedValueOnce(ok([]))
    await expect(useProjectsStore().open('other-user-project')).rejects.toThrow('不属于当前账号')
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
  it('正文接口401清除过期Token', async () => {
    fetchMock.mockResolvedValue(new Response('', { status: 401 }))
    await expect(getProjectDocument('id', 'test-token')).rejects.toThrow('登录已失效')
    expect(useAuthStore().token).toBe('')
  })
})
