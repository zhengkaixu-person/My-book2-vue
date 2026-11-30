import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useAuthStore } from '../../src/stores/auth'
import { uploadMarkdown, uploadMarkdownBatch } from '../../src/services/markdownUpload'

const fetchMock = vi.fn()
const file = new File(['# 中文标题\n\n正文'], '笔记.md', { type: 'text/markdown' })
beforeEach(() => {
  setActivePinia(createPinia())
  useAuthStore().signIn({ id: 1, username: 'tester' }, 'test-token')
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
})
afterEach(() => vi.unstubAllGlobals())

describe('Markdown 上传接口契约', () => {
  it('批量上传使用多个同名files字段，并保留逐项失败结果', async () => {
    const data = { total: 2, successCount: 1, failedCount: 1, results: [
      { index: 0, fileName: '笔记.md', success: true, projectId: 'id', title: '标题', message: '导入成功' },
      { index: 1, fileName: 'second.md', success: false, projectId: null, title: null, message: '解析失败' },
    ] }
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ code: 200, data })))
    expect(await uploadMarkdownBatch([file, new File(['正文'], 'second.md')])).toEqual(data)
    const [url, init] = fetchMock.mock.calls[0]!
    expect(url).toBe('/api/projects/batchImport')
    expect(init.body.getAll('files')).toHaveLength(2)
    expect(init.headers['Content-Type']).toBeUndefined()
  })
  it('使用原始文件和Token上传，新建时不传projectId，也不手工设置Content-Type', async () => {
    const data = { projectId: 'server-id', title: '中文标题', contentJson: { type: 'doc', content: [{ type: 'paragraph' }] }, version: 0 }
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ code: 200, data })))
    expect(await uploadMarkdown(file)).toEqual(data)
    const [url, init] = fetchMock.mock.calls[0]!
    expect(url).toBe('/api/markdown/upload')
    expect(init.headers.Authorization).toBe('Bearer test-token')
    expect(init.headers['Content-Type']).toBeUndefined()
    expect(init.body).toBeInstanceOf(FormData)
    expect(init.body.get('file').name).toBe('笔记.md')
    expect(init.body.has('projectId')).toBe(false)
  })
  it('保留后端422错误，避免误报导入成功', async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ code: 422, message: '暂不支持此Markdown节点: Image', data: null }), { status: 422 }))
    await expect(uploadMarkdown(file)).rejects.toThrow('暂不支持此Markdown节点: Image')
  })
  it('401时清除当前登录状态', async () => {
    fetchMock.mockResolvedValue(new Response('', { status: 401 }))
    await expect(uploadMarkdown(file)).rejects.toThrow('登录已失效')
    expect(useAuthStore().token).toBe('')
  })
  it('缺少登录状态时不发送上传请求', async () => {
    useAuthStore().signOut()
    await expect(uploadMarkdown(file)).rejects.toThrow('请先登录')
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
