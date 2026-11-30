import type { Page } from '@playwright/test'
import type { JSONContent } from '@tiptap/vue-3'
import { test, expect } from './auth-fixture'

test.beforeEach(({ page }) => {
 page.on('pageerror', error => { throw error })
})

async function setup(page: Page, options: { children?: boolean; failSave?: boolean; omitParent?: boolean } = {}) {
 const state = { creates: 0, saves: 0, failSave: !!options.failSave }
 const notes = [
  { id: 'parent', parentId: null as string | null, title: 'Java 学习笔记', summary: '', tags: [] },
  { id: 'other', parentId: null as string | null, title: '独立笔记', summary: '', tags: [] },
 ]
 if (options.children) notes.push({ id: 'child', parentId: 'parent', title: '线程池', summary: '', tags: [] }, { id: 'grandchild', parentId: 'child', title: '拒绝策略', summary: '', tags: [] })
 const docs = new Map<string, JSONContent>([['parent', { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: '线程池让任务有序执行，也需要合理设置容量。' }] }] }]])
 const versions = new Map<string, number>()
 await page.addInitScript(() => localStorage.setItem('paperspace.access-token', 'hierarchy-test-token'))
 await page.route('**/api/users/getUser', r => r.fulfill({ json: { code: 200, data: { id: 1, username: 'hierarchy_user' } } }))
 await page.route('**/api/projects/getList', r => r.fulfill({ json: { code: 200, data: notes } }))
 await page.route('**/api/link/getLinks', r => {
  const id = r.request().postDataJSON().projectId
  return r.fulfill({ json: { code: 200, data: notes.filter(note => note.parentId === id).map(note => ({ word: note.title, projectId: note.id })) } })
 })
 await page.route('**/api/projects/getProjectById?*', r => {
  const id = new URL(r.request().url()).searchParams.get('projectId')!
  return r.fulfill({ json: { code: 200, data: { projectId: id, contentJson: JSON.stringify(docs.get(id) ?? { type: 'doc', content: [{ type: 'paragraph' }] }), version: versions.get(id) ?? 0, updatedAt: '2026-11-27T00:00:00Z' } } })
 })
 await page.route('**/api/link/createdLink', r => {
  expect(r.request().headers().authorization).toBe('Bearer hierarchy-test-token')
  const body = r.request().postDataJSON()
  expect(body).toEqual({ projectId: 'parent', childName: '线程池' })
  state.creates++
  notes.push({ id: 'new-child', parentId: options.omitParent ? null : body.projectId, title: body.childName, summary: '', tags: [] })
  return r.fulfill({ json: { code: 200, data: 'relation-record-id' } })
 })
 await page.route('**/api/projects/saveDocument', r => {
  state.saves++
  if (state.failSave) return r.fulfill({ status: 400, json: { code: 400, message: '测试保存失败' } })
  const body = r.request().postDataJSON()
  docs.set(body.projectId, JSON.parse(body.contentJson)); versions.set(body.projectId, body.version + 1)
  return r.fulfill({ json: { code: 200, data: '更新成功' } })
 })
 return { state, docs, notes }
}

async function selectAndAdd(page: Page) {
 await page.locator('.note-document p').first().evaluate(element => {
  const node = element.firstChild!
  const range = document.createRange(); range.setStart(node, 0); range.setEnd(node, 3)
  const selection = window.getSelection()!; selection.removeAllRanges(); selection.addRange(range)
  document.dispatchEvent(new Event('selectionchange'))
 })
 await page.getByRole('button', { name: '添加笔记', exact: true }).click()
 await expect(page.getByLabel('笔记名称', { exact: true })).toHaveValue('线程池')
 await expect(page.getByLabel('笔记名称', { exact: true })).toHaveAttribute('readonly', '')
}

test('选词创建子笔记，读取关键词后跳转，刷新后仍可返回直属上级', async ({ page }) => {
 const { state, docs } = await setup(page)
 await page.goto('/workspace/project/parent')
 await expect(page.getByRole('button', { name: /返回上一层/ })).toHaveCount(0)
 await selectAndAdd(page)
 await page.getByRole('button', { name: '创建并打开', exact: true }).click()
 await expect(page).toHaveURL(/project\/new-child(?:\?|$)/)
 expect(state.creates).toBe(1); expect(state.saves).toBe(0)
 expect(JSON.stringify(docs.get('parent'))).not.toContain('/workspace/project/new-child')
 await expect(page.getByRole('button', { name: /返回上一层/ })).toContainText('Java 学习笔记')
 await expect(page.locator('.project-list .project-row')).toHaveCount(3)
 await page.reload()
 await expect(page.getByRole('button', { name: /返回上一层/ })).toBeVisible()
 await page.screenshot({ path: '.artifacts/note-hierarchy-child.png' })
 await page.getByRole('button', { name: /返回上一层/ }).click()
 await expect(page).toHaveURL(/project\/parent$/)
 const link = page.locator('.note-document [data-note-reference="new-child"]')
 await expect(link).toHaveText('线程池')
 await page.screenshot({ path: '.artifacts/note-hierarchy-parent.png' })
 await link.click()
 await expect(page).toHaveURL(/project\/new-child(?:\?|$)/)
})

test('添加前保存失败不创建，重试后保存修改并创建一次', async ({ page }) => {
 const { state } = await setup(page, { failSave: true })
 await page.goto('/workspace/project/parent')
 await page.locator('.note-document').click()
 await page.keyboard.press('End'); await page.keyboard.type('新增正文')
 await selectAndAdd(page)
 await page.getByRole('button', { name: '创建并打开', exact: true }).click()
 await expect(page.getByRole('dialog').getByRole('alert')).toContainText('当前笔记尚未保存')
 await expect(page).toHaveURL(/project\/parent$/)
 await expect(page.locator('.note-document')).toContainText('新增正文')
 expect(state.creates).toBe(0)
 state.failSave = false
 await page.getByRole('button', { name: '创建并打开', exact: true }).click()
 await expect(page).toHaveURL(/project\/new-child(?:\?|$)/)
 expect(state.creates).toBe(1)
})

test('后端未返回关联时不伪造关系、不跳转且重试不重复创建', async ({ page }) => {
 const { state } = await setup(page, { omitParent: true })
 await page.goto('/workspace/project/parent'); await selectAndAdd(page)
 await page.getByRole('button', { name: '创建并打开', exact: true }).click()
 await expect(page.getByRole('dialog').getByRole('alert')).toContainText('未查询到唯一的子笔记')
 await page.getByRole('button', { name: '重新读取并打开', exact: true }).click()
 await expect(page.getByRole('dialog').getByRole('alert')).toContainText('未查询到唯一的子笔记')
 expect(state.creates).toBe(1); expect(state.saves).toBe(0)
 await expect(page).toHaveURL(/project\/parent$/)
})

test('树状列表多层展开收起、自动展开祖先，同级排序不改变父级', async ({ page }) => {
 const { notes } = await setup(page, { children: true })
 let submitted: string[] = []
 await page.route('**/api/projects/orderProject', r => {
  submitted = r.request().postDataJSON().projectIds
  notes.sort((a, b) => submitted.indexOf(a.id) - submitted.indexOf(b.id))
  return r.fulfill({ json: { code: 200, data: '操作成功' } })
 })
 await page.goto('/workspace')
 await expect(page.locator('.project-list .project-row')).toHaveCount(2)
 await page.getByRole('button', { name: '展开 Java 学习笔记', exact: true }).click()
 await expect(page.locator('.project-list .project-row')).toHaveCount(3)
 await expect(page.locator('.sidebar')).toHaveCSS('width', '328px')
 await page.getByRole('button', { name: '展开 线程池', exact: true }).click()
 await expect(page.locator('.project-list .project-row')).toHaveCount(4)
 await page.locator('.project-list .project-row[aria-label="拒绝策略"]').dblclick()
 await expect(page.getByRole('button', { name: /返回上一层/ })).toContainText('线程池')
 await page.reload()
 await expect(page.locator('.project-list .project-row')).toHaveCount(4)
 await page.getByRole('button', { name: /返回上一层/ }).click()
 await expect(page).toHaveURL(/project\/child$/)
 await page.getByRole('button', { name: /返回上一层/ }).click()
 await expect(page).toHaveURL(/project\/parent$/)
 await page.getByRole('button', { name: '管理', exact: true }).click()
 await page.getByRole('button', { name: '调整排序 线程池', exact: true }).press('ArrowUp')
 await expect(page.getByRole('button', { name: '保存排序', exact: true })).toBeDisabled()
 await page.getByRole('button', { name: '调整排序 独立笔记', exact: true }).press('ArrowUp')
 await page.getByRole('button', { name: '保存排序', exact: true }).click()
 await expect.poll(() => submitted[0]).toBe('other')
 expect(notes.find(p => p.id === 'child')?.parentId).toBe('parent')
 await expect(page.locator('.project-list .project-row')).toHaveCount(4)
 await page.screenshot({ path: '.artifacts/note-hierarchy-management.png' })
})

test('移动端侧栏展开和返回父级不造成横向溢出', async ({ page }) => {
 await setup(page, { children: true })
 await page.setViewportSize({ width: 390, height: 844 })
 await page.goto('/workspace/project/grandchild')
 await expect(page.getByRole('button', { name: /返回上一层/ })).toBeVisible()
 await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
 await page.getByRole('button', { name: '展开项目列表', exact: true }).click()
 await expect(page.locator('.sidebar')).toHaveClass(/open/)
 await expect.poll(async () => Math.round((await page.locator('.sidebar').boundingBox())!.x)).toBe(0)
 await expect(page.locator('.project-list .project-row')).toHaveCount(4)
 await page.screenshot({ path: '.artifacts/note-hierarchy-mobile.png' })
})

test('返回父级先保存当前修改，保存失败且取消离开时保留正文', async ({ page }) => {
 const { state, docs } = await setup(page, { children: true, failSave: true })
 await page.goto('/workspace/project/child')
 await page.locator('.note-document').fill('子笔记正在编辑的正文')
 page.once('dialog', dialog => dialog.dismiss())
 await page.getByRole('button', { name: /返回上一层/ }).click()
 await expect(page).toHaveURL(/project\/child$/)
 await expect(page.locator('.note-document')).toContainText('子笔记正在编辑的正文')
 state.failSave = false
 await page.getByRole('button', { name: /返回上一层/ }).click()
 await expect(page).toHaveURL(/project\/parent$/)
 expect(JSON.stringify(docs.get('child'))).toContain('子笔记正在编辑的正文')
})

test('创建结果不确定时禁止重复创建，保留原文并提示刷新确认', async ({ page }) => {
 const { state } = await setup(page)
 let attempts = 0
 await page.route('**/api/link/createdLink', r => { attempts++; return r.fulfill({ status: 500, json: { code: 500, message: '测试结果不确定' } }) })
 await page.goto('/workspace/project/parent'); await selectAndAdd(page)
 await page.getByRole('button', { name: '创建并打开', exact: true }).click()
 await expect(page.getByRole('dialog').getByRole('alert')).toContainText('创建结果尚未确认')
 await expect(page.getByRole('button', { name: '创建并打开', exact: true })).toBeDisabled()
 expect(attempts).toBe(1); expect(state.saves).toBe(0)
 await expect(page).toHaveURL(/project\/parent$/)
})

test('侧栏模糊搜索保留命中笔记的祖先，清空恢复展开状态，不请求后端', async ({ page }) => {
 await setup(page, { children: true })
 let reads = 0
 page.on('request', request => { if (request.url().includes('/api/')) reads++ })
 await page.goto('/workspace')
 const rows = page.locator('.project-list .project-row'), search = page.getByRole('searchbox', { name: '搜索笔记', exact: true })
 await expect(rows).toHaveCount(2)
 await expect(page.getByText('正在加载笔记关联…', { exact: true })).toHaveCount(0)
 const initialReads = reads
 await search.fill('策略')
 await expect(rows.locator('strong')).toHaveText(['Java 学习笔记', '线程池', '拒绝策略'])
 await expect(page.locator('.sidebar-search-count')).toContainText('找到 1 篇笔记')
 await expect(page.getByRole('button', { name: '管理', exact: true })).toBeDisabled()
 await search.fill('  jAvA   学习  ')
 await expect(rows.locator('strong')).toHaveText(['Java 学习笔记'])
 await search.fill('不存在的笔记')
 await expect(rows).toHaveCount(0)
 await expect(page.getByRole('navigation', { name: '项目列表' })).toContainText('没有找到相关笔记')
 await page.getByRole('button', { name: '清空笔记搜索', exact: true }).click()
 await expect(rows).toHaveCount(2)
 await expect(page.getByRole('button', { name: '管理', exact: true })).toBeEnabled()
 await page.getByRole('button', { name: '展开 Java 学习笔记', exact: true }).click()
 await expect(rows).toHaveCount(3)
 await search.fill('策略')
 await expect(rows).toHaveCount(3)
 await page.screenshot({ path: '.artifacts/sidebar-note-search.png' })
 await search.press('Escape')
 await expect(search).toHaveValue('')
 await expect(rows.locator('strong')).toHaveText(['Java 学习笔记', '线程池', '独立笔记'])
 expect(reads).toBe(initialReads)
 await page.getByRole('button', { name: '管理', exact: true }).click()
 await expect(search).toBeDisabled()
})
