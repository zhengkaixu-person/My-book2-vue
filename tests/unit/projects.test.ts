import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useAuthStore } from '../../src/stores/auth'
import { useProjectsStore } from '../../src/stores/projects'
import { listProjects, getProjectDocument, saveProjectDocument } from '../../src/services/projects'
import { formatTime } from '../../src/utils/format'
const fetchMock = vi.fn()
const doc = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: '服务器正文' }] }] }
const ok = (data: unknown) => new Response(JSON.stringify({ code: 200, data }))
beforeEach(() => { setActivePinia(createPinia()); useAuthStore().signIn({ id: 1, username: 'tester' }, 'test-token'); fetchMock.mockReset(); vi.stubGlobal('fetch', fetchMock) })
afterEach(() => vi.unstubAllGlobals())
describe('服务端数据源', () => {
 it('删除父笔记时，按服务器刷新结果记录一起删除的子孙节点', async () => {
  const tree = [{ id: 'parent', title: '父', children: [{ id: 'child', title: '子', fatherId: 'parent', children: [{ id: 'leaf', title: '孙', fatherId: 'child', children: [] }] }] }]
  fetchMock.mockResolvedValueOnce(ok(tree))
  const store = useProjectsStore(); await store.load()
  fetchMock.mockResolvedValueOnce(ok('删除成功')).mockResolvedValueOnce(ok([]))
  await store.remove('parent')
  expect(store.deletedIds).toEqual(['parent', 'child', 'leaf'])
  expect(store.items).toEqual([])
 })
 it('批量级联删除时统计实际删除数，未删除的笔记不标记为删除', async () => {
  fetchMock.mockResolvedValueOnce(ok([{ id: 'parent', title: '父', children: [{ id: 'child', title: '子', fatherId: 'parent', children: [] }] }, { id: 'other', title: '其他', children: [] }]))
  const store = useProjectsStore(); await store.load()
  fetchMock.mockResolvedValueOnce(ok('删除成功')).mockResolvedValueOnce(ok([{ id: 'other', title: '其他', children: [] }]))
  expect(await store.batchRemove(['parent'])).toBe(2)
  expect(store.deletedIds).toEqual(['parent', 'child'])
  expect(store.items.map(p => p.id)).toEqual(['other'])
 })
 it('父子节点的updateAt映射为Store更新时间，刷新后保留正文', async () => {
  const parentTime = '2026-11-24T02:44:29.937Z', childTime = '2026-11-30T02:19:56.287Z'
  const tree = [{ id: 'parent', title: '父笔记', fatherId: null, updateAt: parentTime, children: [
   { id: 'child', title: '测试', fatherId: 'parent', updateAt: childTime, children: [] },
  ] }]
  fetchMock.mockResolvedValueOnce(ok(tree))
  const store = useProjectsStore(); await store.load()
  expect(store.items[0]?.updatedAt).toBe(Date.parse(parentTime))
  expect(store.items[1]?.updatedAt).toBe(Date.parse(childTime))
  expect(formatTime(store.items[1]!.updatedAt)).not.toBe('未提供更新时间')
  store.items[1]!.content = doc
  const content = store.items[1]!.content
  tree[0]!.children[0]!.updateAt = '2026-11-30T04:00:00.000Z'
  fetchMock.mockResolvedValueOnce(ok(tree)); await store.load(true)
  expect(store.items[1]?.updatedAt).toBe(Date.parse('2026-11-30T04:00:00.000Z'))
  expect(store.items[1]?.content).toBe(content)
 })
 it('接收fatherId与children树，保留全部后代、顺序及安全的缺省字段', async () => {
  fetchMock.mockResolvedValueOnce(ok([
   { id: 'root', title: '父笔记', fatherId: null, children: [
    { id: 'child', title: '子笔记', fatherId: 'root', children: [
     { id: 'leaf', title: '孙笔记', fatherId: 'child', children: [] },
    ] },
   ] },
   { id: 'other', title: '另一个根', fatherId: null, children: [] },
  ]))
  const store = useProjectsStore(); await store.load()
  expect(store.items.map(p => [p.id, p.parentId])).toEqual([
   ['root', null], ['child', 'root'], ['leaf', 'child'], ['other', null],
  ])
  expect(store.items.every(p => p.summary === '' && Array.isArray(p.tags))).toBe(true)
  fetchMock.mockResolvedValueOnce(ok({ projectId: 'leaf', contentJson: JSON.stringify(doc), version: 2, updatedAt: '2026-11-30T00:00:00Z' }))
  await store.open('leaf')
  expect(store.items.find(p => p.id === 'leaf')?.content).toEqual(doc)
 })
 it('重复ID或父子层级不一致时拒绝响应，不静默丢失笔记', async () => {
  fetchMock.mockResolvedValueOnce(ok([{ id: 'a', title: 'A', children: [{ id: 'a', title: '重复', children: [] }] }]))
  await expect(listProjects('test-token')).rejects.toThrow('ID重复')
  fetchMock.mockResolvedValueOnce(ok([{ id: 'a', title: 'A', children: [{ id: 'b', title: 'B', fatherId: 'wrong', children: [] }] }]))
  await expect(listProjects('test-token')).rejects.toThrow('层级不一致')
 })
 it('强制刷新关系时保留当前正文对象，并使用服务端父级', async () => {
  fetchMock.mockResolvedValueOnce(ok([{ id: 'id', title: '笔记', summary: '', tags: [], parentId: null }]))
  const store = useProjectsStore(); await store.load()
  store.items[0]!.content = doc
  const current = store.items[0], content = current!.content
  fetchMock.mockResolvedValueOnce(ok([{ id: 'id', title: '新标题', summary: '', tags: [], parentId: 'parent' }]))
  await store.load(true)
  expect(store.items[0]).toBe(current)
  expect(store.items[0]?.content).toBe(content)
  expect(store.items[0]?.parentId).toBe('parent')
 })
 it('列表保留后端ISO时间并可正常显示，不覆盖为零', async () => {
  const time = '2026-11-23T08:01:44.098Z'
  fetchMock.mockResolvedValueOnce(ok([{ id: 'id', title: '笔记', summary: '', tags: [], createdAt: time, updatedAt: time }]))
  const store = useProjectsStore(); await store.load()
  expect(store.items[0]?.createdAt).toBe(Date.parse(time))
  expect(store.items[0]?.updatedAt).toBe(Date.parse(time))
  expect(formatTime(store.items[0]!.updatedAt)).not.toBe('未提供更新时间')
 })
 it('缺失或无效的服务端时间不伪造为当前时间', async () => {
  fetchMock.mockResolvedValueOnce(ok([{ id: 'id', title: '笔记', summary: '', tags: [], updatedAt: 'invalid' }]))
  const store = useProjectsStore(); await store.load()
  expect(store.items[0]?.createdAt).toBe(0)
  expect(formatTime(store.items[0]!.updatedAt)).toBe('未提供更新时间')
 })
 it('重命名刷新更新时间并保留当前正文对象', async () => {
  const before = '2026-11-23T08:01:44.098Z', after = '2026-11-24T08:01:44.098Z'
  fetchMock.mockResolvedValueOnce(ok([{ id: 'id', title: '旧标题', summary: '', tags: [], createdAt: before, updatedAt: before }]))
  const store = useProjectsStore(); await store.load()
  store.items[0]!.content = doc
  const content = store.items[0]!.content
  fetchMock.mockResolvedValueOnce(ok('修改成功')).mockResolvedValueOnce(ok([{ id: 'id', title: '新标题', summary: '', tags: [], createdAt: before, updatedAt: after }]))
  await store.rename('id', '新标题')
  expect(store.items[0]?.updatedAt).toBe(Date.parse(after))
  expect(store.items[0]?.content).toBe(content)
 })
 it('保存提交JSON字符串和原版本，成功后读取服务器新版本', async () => {
  fetchMock.mockResolvedValueOnce(ok('更新成功')).mockResolvedValueOnce(ok({ projectId: 'id', contentJson: JSON.stringify(doc), version: 4, updatedAt: '2026-11-23T00:00:00Z' }))
  expect((await saveProjectDocument('id', doc, 3, 'test-token')).version).toBe(4)
  expect(fetchMock.mock.calls[0]![0]).toBe('/api/projects/saveDocument')
  expect(JSON.parse(fetchMock.mock.calls[0]![1].body)).toEqual({ projectId: 'id', contentJson: JSON.stringify(doc), version: 3 })
  expect(fetchMock.mock.calls[0]![1].headers.Authorization).toBe('Bearer test-token')
 })
 it('HTTP200但业务code为202仍视为保存失败，不继续读取或报告成功', async () => {
  fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ code: 202, message: '更新失败', data: null })))
  await expect(saveProjectDocument('id', doc, 3, 'test-token')).rejects.toThrow('更新失败')
  expect(fetchMock).toHaveBeenCalledTimes(1)
 })
 it('列表null明确报错，不把后端异常伪装成空列表', async () => {
  fetchMock.mockResolvedValueOnce(ok(null))
  await expect(listProjects('test-token')).rejects.toThrow('data: null')
 })
 it('空数组是真正的空列表', async () => { fetchMock.mockResolvedValueOnce(ok([])); expect(await listProjects('test-token')).toEqual([]) })
 it('创建使用后端ID，随后重新读取后端列表', async () => {
  vi.stubGlobal('crypto', {})
  fetchMock.mockResolvedValueOnce(ok({ projectId: 'server-id' })).mockResolvedValueOnce(ok([{ id: 'server-id', title: '服务器标题', summary: '', tags: [] }]))
  const store = useProjectsStore()
  expect((await store.create('提交标题')).id).toBe('server-id')
  expect(store.items[0]?.title).toBe('服务器标题')
  expect(fetchMock.mock.calls.map(c => c[0])).toEqual(['/api/projects/new', '/api/projects/getList'])
 })
 it('每次打开从后端读取正文，不使用本地保存副本', async () => {
  fetchMock.mockResolvedValueOnce(ok([{ id: 'id', title: '笔记', summary: '', tags: [] }]))
   .mockResolvedValueOnce(ok({ projectId: 'id', contentJson: JSON.stringify(doc), version: 1, updatedAt: '2026-11-23T00:00:00Z' }))
   .mockResolvedValueOnce(ok({ projectId: 'id', contentJson: JSON.stringify(doc), version: 2, updatedAt: '2026-11-23T00:00:00Z' }))
  const store = useProjectsStore(); await store.open('id'); await store.open('id')
  expect(store.items[0]?.version).toBe(2); expect(fetchMock).toHaveBeenCalledTimes(3)
  expect((store as any).save).toBeUndefined()
 })
 it('正文传查询参数并转换JSON字符串', async () => {
  fetchMock.mockResolvedValueOnce(ok({ projectId: 'a/b', contentJson: JSON.stringify(doc), version: 0, updatedAt: '2026-11-23T00:00:00Z' }))
  expect((await getProjectDocument('a/b', 'test-token')).content).toEqual(doc)
  expect(fetchMock.mock.calls[0]![0]).toBe('/api/projects/getProjectById?projectId=a%2Fb')
 })
})
