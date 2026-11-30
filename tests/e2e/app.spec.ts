import type { Page } from '@playwright/test'
import { test, expect } from './auth-fixture'

test('定义气泡移入、滚动和聚焦时保持打开，离开后关闭', async ({ page }) => {
 const definition = 'Redis定义说明。'.repeat(100)
 const content = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Redis' }] }] }
 await page.route('**/api/projects/getList', r => r.fulfill({ json: { code: 200, data: [{ id: 'hover-term', title: '气泡测试', summary: '', tags: [] }] } }))
 await page.route('**/api/projects/getProjectById?*', r => r.fulfill({ json: { code: 200, data: { projectId: 'hover-term', contentJson: JSON.stringify(content), version: 0, updatedAt: '2026-11-24T00:00:00Z' } } }))
 await page.route('**/api/projects/getTerms', r => r.fulfill({ json: { code: 200, data: [{ term: 'Redis', definition }] } }))
 await register(page, 'term_hover_user')
 await page.getByRole('button', { name: '打开笔记' }).click()
 const term = page.locator('.personal-term'), card = page.getByRole('region', { name: '词条定义' })
 await term.hover()
 await expect(card).toBeVisible()
 await card.locator('p').hover()
 await page.mouse.wheel(0, 100)
 await expect.poll(() => card.locator('p').evaluate(el => el.scrollTop)).toBeGreaterThan(0)
 // 等待超过220ms的关闭延迟，验证内部滚动不会触发误关闭。
 await page.waitForTimeout(350)
 await expect(card).toBeVisible()
 await card.getByRole('button', { name: '编辑定义' }).focus()
 await page.getByRole('heading', { name: '气泡测试' }).hover()
 await page.waitForTimeout(350)
 await expect(card).toBeVisible()
 await page.keyboard.press('Escape')
 await expect(card).toHaveCount(0)
 await term.hover(); await card.locator('p').hover()
 await page.getByRole('heading', { name: '气泡测试' }).hover()
 await expect(card).toHaveCount(0)
 await term.hover()
 await card.getByRole('button', { name: '编辑定义' }).click()
 await expect(page.getByRole('dialog', { name: '编辑词条定义' })).toBeVisible()
 await expect(page.getByLabel('我的定义', { exact: true })).toHaveValue(definition)
})

test('个人定义高亮、悬停编辑、长词优先与特殊字符匹配，不写入正文', async ({ page }) => {
 let terms = [{ term: 'Spring', definition: '短词' }, { term: 'Spring Boot', definition: '后端框架' }, { term: 'C++', definition: '编程语言' }], fail = true, saves = 0
 const content = { type: 'doc', content: [
  { type: 'paragraph', content: [{ type: 'text', text: 'Spring ', marks: [{ type: 'bold' }] }, { type: 'text', text: 'Boot 和 C++' }] },
  { type: 'codeBlock', content: [{ type: 'text', text: 'Spring Boot' }] },
  { type: 'paragraph', content: [{ type: 'text', text: 'Spring Boot', marks: [{ type: 'link', attrs: { href: 'https://example.org' } }] }, { type: 'text', text: 'C++', marks: [{ type: 'code' }] }] },
  { type: 'paragraph', content: [{ type: 'text', text: 'Vue.js' }] },
 ] }
 await page.route('**/api/projects/getList', r => r.fulfill({ json: { code: 200, data: [{ id: 'term-id', title: '个人词典测试', summary: '', tags: [] }] } }))
 await page.route('**/api/projects/getProjectById?*', r => r.fulfill({ json: { code: 200, data: { projectId: 'term-id', contentJson: JSON.stringify(content), version: 0, updatedAt: '2026-11-24T00:00:00Z' } } }))
 await page.route('**/api/projects/getTerms', r => r.fulfill({ json: { code: 200, data: terms } }))
 await page.route('**/api/projects/saveDocument', r => { saves++; return r.fulfill({ json: { code: 200, data: '更新成功' } }) })
 await page.route('**/api/projects/editTerm', r => {
  expect(r.request().headers().authorization).toMatch(/^Bearer /)
  const { termName, definition } = r.request().postDataJSON()
  expect(termName).toBe('Vue.js')
  if (fail) return r.fulfill({ status: 400, json: { code: 400, message: '定义保存失败' } })
  terms = [...terms.filter(t => t.term !== termName), { term: termName, definition }]
  return r.fulfill({ json: { code: 200, data: '添加注解成功' } })
 })
 await register(page, 'personal_terms_user')
 await page.getByRole('button', { name: '打开笔记' }).click()
 await expect(page.locator('.personal-term[data-user-term="C++"]')).toHaveCount(1)
 await expect(page.locator('.personal-term[data-user-term="Spring"]')).toHaveCount(0)
 await expect(page.locator('pre .personal-term, a .personal-term, code .personal-term')).toHaveCount(0)
 await page.locator('.personal-term[data-user-term="Spring Boot"]').first().hover()
 await expect(page.getByRole('region', { name: '词条定义' })).toContainText('后端框架')
 await page.locator('.note-document p').last().evaluate(element => {
  const range = document.createRange(); range.selectNodeContents(element)
  const selection = window.getSelection()!; selection.removeAllRanges(); selection.addRange(range)
  document.dispatchEvent(new Event('selectionchange'))
 })
 await expect(page.getByRole('link', { name: '百度一下', exact: true })).toBeVisible()
 await page.getByRole('button', { name: '添加定义', exact: true }).click()
 await page.getByLabel('我的定义', { exact: true }).fill('响应式前端框架')
 await page.getByRole('button', { name: '保存定义', exact: true }).click()
 await expect(page.getByRole('alert')).toContainText('定义保存失败')
 await expect(page.getByLabel('我的定义', { exact: true })).toHaveValue('响应式前端框架')
 fail = false
 await page.getByRole('button', { name: '保存定义', exact: true }).click()
 await expect(page.getByRole('dialog')).toHaveCount(0)
 const vue = page.locator('.personal-term[data-user-term="Vue.js"]')
 await expect(vue).toHaveCount(1)
 await page.locator('.note-document').click(); await page.keyboard.press('ArrowRight')
 await vue.hover()
 await expect(page.getByRole('region', { name: '词条定义' })).toContainText('响应式前端框架')
 await page.getByRole('button', { name: '编辑定义', exact: true }).click()
 await page.getByLabel('我的定义', { exact: true }).fill('更新后的解释')
 await page.getByRole('button', { name: '保存定义', exact: true }).click()
 await expect(page.getByRole('dialog')).toHaveCount(0)
 await expect(page.getByRole('button', { name: '保存文档', exact: true })).toBeDisabled()
 expect(saves).toBe(0)
 await page.reload()
 await expect(vue).toHaveCount(1)
 await vue.hover()
 await expect(page.getByRole('region', { name: '词条定义' })).toContainText('更新后的解释')
 await page.screenshot({ path: '.artifacts/personal-term-desktop.png' })
 await vue.evaluate(element => { const range = document.createRange(); range.selectNodeContents(element); const selection=window.getSelection()!; selection.removeAllRanges(); selection.addRange(range); document.dispatchEvent(new Event('selectionchange')) })
 await expect(page.getByRole('button', { name: '查看 / 编辑定义' })).toBeVisible()
 await expect(page.getByRole('link', { name: '百度一下', exact: true })).toHaveCount(0)
})

test('目录自动识别各级重复标题，点击定位不保存，编辑标题实时同步', async ({ page }) => {
 const text = (value: string) => ({ type: 'text', text: value })
 const content = { type: 'doc', content: [
  { type: 'heading', attrs: { level: 1 }, content: [text('部署指南')] },
  ...Array.from({ length: 18 }, () => ({ type: 'paragraph', content: [text('这是一段用于检查目录跳转的笔记正文。')] })),
  { type: 'heading', attrs: { level: 2 }, content: [text('环境准备')] },
  ...Array.from({ length: 12 }, () => ({ type: 'paragraph', content: [text('准备服务器和运行环境。')] })),
  { type: 'heading', attrs: { level: 2 }, content: [text('环境准备')] },
  { type: 'heading', attrs: { level: 3 }, content: [text('启动服务')] },
  ...Array.from({ length: 15 }, () => ({ type: 'paragraph', content: [text('更多正文用于检查滚动后位置。')] })),
 ] }
 let saves = 0
 await page.route('**/api/projects/getList', r => r.fulfill({ json: { code: 200, data: [{ id: 'toc-id', title: '目录测试', summary: '', tags: [] }] } }))
 await page.route('**/api/projects/getProjectById?*', r => r.fulfill({ json: { code: 200, data: { projectId: 'toc-id', contentJson: JSON.stringify(content), version: 0, updatedAt: '2026-11-24T00:00:00Z' } } }))
 await page.route('**/api/projects/saveDocument', r => { saves++; return r.fulfill({ status: 400, json: { code: 400, message: '测试不保存' } }) })
 await register(page, 'outline_user')
 await page.getByRole('button', { name: '打开笔记' }).click()
 const outline = page.getByRole('complementary', { name: '文档目录' })
 await expect(outline.locator('.outline-item')).toHaveText(['部署指南', '环境准备', '环境准备', '启动服务'])
 await page.screenshot({ path: '.artifacts/document-outline-desktop.png' })
 await outline.getByRole('button', { name: '环境准备', exact: true }).nth(1).click()
 const target = page.locator('.note-document h2').nth(1)
 await expect.poll(async () => (await target.boundingBox())!.y).toBeLessThan(180)
 await expect(page.getByRole('button', { name: '保存文档', exact: true })).toBeDisabled()
 expect(saves).toBe(0)
 await target.click(); await page.keyboard.press('Home'); await page.keyboard.press('Shift+End'); await page.keyboard.insertText('新的章节')
 await expect(outline.getByRole('button', { name: '新的章节', exact: true })).toBeVisible()
 await page.setViewportSize({ width: 390, height: 844 })
 await page.evaluate(() => window.scrollTo(0, 0))
 await expect.poll(() => page.locator('.sidebar').evaluate(el => Math.round(el.getBoundingClientRect().right))).toBeLessThanOrEqual(0)
 await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
 await page.screenshot({ path: '.artifacts/document-outline-mobile.png' })
})

test('智能排序按名称自然比较，数字2排在10前并提交服务器', async ({ page }) => {
 let ids = ['a', 'b', 'c'], writes = 0
 const names: Record<string, string> = { a: '学习10章', b: '学习2章', c: '学习1章' }
 await page.route('**/api/projects/getList', r => r.fulfill({ json: { code: 200, data: ids.map(id => ({ id, title: names[id], summary: '', tags: [] })) } }))
 await page.route('**/api/projects/orderProject', r => {
  writes++; expect(r.request().postDataJSON()).toEqual({ projectIds: ['c', 'b', 'a'] })
  ids = r.request().postDataJSON().projectIds
  return r.fulfill({ json: { code: 200, data: '操作成功' } })
 })
 await register(page, 'smart_order_user')
 await page.getByRole('button', { name: '管理', exact: true }).click()
 await page.getByRole('button', { name: /智能排序/ }).click()
 await expect(page.locator('.project-list strong')).toHaveText(['学习1章', '学习2章', '学习10章'])
 await expect(page.getByRole('button', { name: '保存排序', exact: true })).toBeDisabled()
 expect(writes).toBe(1)
 await page.getByRole('button', { name: /智能排序/ }).click()
 await expect(page.getByText('当前已是智能排序', { exact: true })).toBeVisible()
 expect(writes).toBe(1)
 await page.screenshot({ path: '.artifacts/project-order-desktop.png' })
 await page.reload()
 await expect(page.locator('.project-list strong')).toHaveText(['学习1章', '学习2章', '学习10章'])
})

test('管理模式拖动排序，失败保留草稿，保存后刷新顺序不变', async ({ page }) => {
 let ids = ['a', 'b', 'c'], fail = true, writes = 0
 await page.route('**/api/projects/getList', r => r.fulfill({ json: { code: 200, data: ids.map(id => ({ id, title: '笔记' + id, summary: '', tags: [], updatedAt: '2026-11-24T00:00:00Z' })) } }))
 await page.route('**/api/projects/orderProject', r => {
  writes++; const body = r.request().postDataJSON()
  expect(body).toEqual({ projectIds: ['b', 'c', 'a'] })
  expect(r.request().headers().authorization).toMatch(/^Bearer /)
  if (fail) return r.fulfill({ status: 400, json: { code: 400, message: '排序保存失败' } })
  ids = body.projectIds; return r.fulfill({ json: { code: 200, data: '操作成功' } })
 })
 await register(page, 'order_user')
 await page.getByRole('button', { name: '管理', exact: true }).click()
 const rows = page.locator('.project-list .project-row')
 const grip = page.getByRole('button', { name: '调整排序 笔记a', exact: true })
 const start = (await grip.boundingBox())!, end = (await rows.nth(2).boundingBox())!
 await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2)
 await page.mouse.down()
 await page.mouse.move(end.x + end.width / 2, end.y + end.height / 2, { steps: 12 })
 await page.mouse.up()
 await expect(rows.locator('strong')).toHaveText(['笔记b', '笔记c', '笔记a'])
 expect(writes).toBe(0)
 await expect(page.getByRole('checkbox', { name: '选择笔记 笔记a' })).not.toBeChecked()
 await page.getByRole('button', { name: '还原', exact: true }).click()
 await expect(rows.locator('strong')).toHaveText(['笔记a', '笔记b', '笔记c'])
 await grip.focus(); await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown')
 await expect(rows.locator('strong')).toHaveText(['笔记b', '笔记c', '笔记a'])
 await page.getByRole('button', { name: '保存排序', exact: true }).click()
 await expect(page.locator('.error.content')).toContainText('排序保存失败')
 await expect(rows.locator('strong')).toHaveText(['笔记b', '笔记c', '笔记a'])
 fail = false
 await page.getByRole('button', { name: '保存排序', exact: true }).click()
 await expect(page.getByRole('button', { name: '保存排序', exact: true })).toBeDisabled()
 await page.reload()
 await expect(rows.locator('strong')).toHaveText(['笔记b', '笔记c', '笔记a'])
 expect(writes).toBe(2)
})

test('选中正文显示百度气泡，正确编码搜索且不触发保存', async ({ page, context }) => {
 const text = 'Spring Boot & 中文', content = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] }
 let saves = 0
 await page.route('**/api/projects/getList', r => r.fulfill({ json: { code: 200, data: [{ id: 'search-id', title: '术语笔记', summary: '', tags: [] }] } }))
 await page.route('**/api/projects/getProjectById?*', r => r.fulfill({ json: { code: 200, data: { projectId: 'search-id', contentJson: JSON.stringify(content), version: 0, updatedAt: '2026-11-23T00:00:00Z' } } }))
 await page.route('**/api/projects/saveDocument', r => { saves++; return r.fulfill({ json: { code: 200, data: '更新成功' } }) })
 await context.route('https://www.baidu.com/**', r => r.fulfill({ contentType: 'text/html', body: '<title>搜索测试</title>' }))
 await register(page, 'selection_search_user')
 await page.getByRole('button', { name: '打开笔记' }).click()
 const body = page.locator('.note-document')
 await expect(body).toContainText(text)
 const link = page.getByRole('link', { name: '百度一下', exact: true })
 await expect(link).toHaveCount(0)
 await body.click()
 await page.keyboard.press('Control+a')
 await expect(link).toBeVisible()
 await expect(link).toHaveAttribute('href', 'https://www.baidu.com/s?wd=' + encodeURIComponent(text))
 const popupPromise = page.waitForEvent('popup')
 await link.click()
 const popup = await popupPromise
 await popup.waitForLoadState()
 expect(new URL(popup.url()).searchParams.get('wd')).toBe(text)
 await popup.close()
 await expect(link).toHaveCount(0)
 await expect(body).toHaveText(text)
 await expect(page.getByRole('button', { name: '保存文档', exact: true })).toBeDisabled()
 expect(saves).toBe(0)
 await page.bringToFront()
 await body.locator('p').click()
 await page.keyboard.press('Home')
 await page.keyboard.press('Shift+End')
 await expect(link).toBeVisible()
 await page.keyboard.press('Escape')
 await expect(link).toHaveCount(0)
})

test('批量MD导入逐项显示结果，仅重试失败项', async ({ page }) => {
 let calls = 0
 await page.route('**/api/projects/getList', r => r.fulfill({ json: { code: 200, data: calls ? [
  { id: 'one', title: '第一篇', summary: '', tags: [] },
  ...(calls > 1 ? [{ id: 'two', title: '第二篇', summary: '', tags: [] }] : []),
 ] : [] } }))
 await page.route('**/api/projects/batchImport', async route => {
  calls++
  const body = route.request().postDataBuffer()!.toString()
  expect(body).toContain('name="files"')
  expect(body).toContain('second.md')
  if (calls === 1) {
   expect(body).toContain('first.md')
   await route.fulfill({ json: { code: 200, data: { total: 2, successCount: 1, failedCount: 1, results: [
    { index: 0, fileName: 'first.md', success: true, projectId: 'one', title: '第一篇', message: '导入成功' },
    { index: 1, fileName: 'second.md', success: false, projectId: null, title: null, message: '暂不支持此节点' },
   ] } } })
  } else {
   expect(body).not.toContain('first.md')
   await route.fulfill({ json: { code: 200, data: { total: 1, successCount: 1, failedCount: 0, results: [
    { index: 0, fileName: 'second.md', success: true, projectId: 'two', title: '第二篇', message: '导入成功' },
   ] } } })
  }
 })
 await register(page, 'batch_import_user')
 await page.getByRole('link', { name: '导入 MD 文件', exact: true }).click()
 await page.locator('input[type=file]').setInputFiles([
  { name: 'first.md', mimeType: 'text/markdown', buffer: Buffer.from('# 第一篇') },
  { name: 'second.md', mimeType: 'text/markdown', buffer: Buffer.from('# 第二篇') },
 ])
 await page.getByRole('button', { name: '下一步：查看原始文件' }).click()
 await expect(page.getByText('确认导入 2 份文件')).toBeVisible()
 await page.getByRole('button', { name: '确认导入', exact: true }).click()
 await expect(page.getByText('成功 1 篇，失败 1 篇', { exact: true })).toBeVisible()
 await expect(page.getByRole('navigation', { name: '项目列表' })).toContainText('第一篇')
 await expect(page.getByText('暂不支持此节点')).toBeVisible()
 await page.getByRole('button', { name: '仅重试失败文件' }).click()
 await expect(page.getByText('成功 2 篇，失败 0 篇', { exact: true })).toBeVisible()
 await expect(page.getByRole('button', { name: '打开笔记', exact: true })).toHaveCount(2)
 await expect(page.getByRole('navigation', { name: '项目列表' })).toContainText('第二篇')
 expect(calls).toBe(2)
})
async function register(page: Page, name: string) {
  if (page.url().endsWith('/auth/login')) await page.getByRole('link', { name: '还没有账号？ 创建账号' }).click()
  else await page.goto('/auth/register')
  await page.getByLabel('账号名', { exact: true }).fill(name)
  await page.getByLabel('密码', { exact: true }).fill('Example123!')
  await page.getByLabel('确认密码', { exact: true }).fill('Example123!')
  await page.getByRole('button', { name: '创建账号', exact: true }).click()
  await expect(page).toHaveURL(/recovery-code/)
  const code = await page.locator('.recovery-code').innerText()
  await page.getByLabel('我已保存恢复码').check()
  await page.getByRole('button', { name: '已保存，前往登录' }).click()
  await page.getByLabel('密码', { exact: true }).fill('Example123!')
  await page.getByRole('button', { name: '登录我的空间' }).click()
  await expect(page).toHaveURL(/workspace$/)
  return code
}

test('刷新后恢复登录，登录页自动跳首页，退出清除Token', async ({ page }) => {
 await register(page, 'persistent_user')
 await page.reload()
 await expect(page).toHaveURL(/workspace$/)
 await expect(page.getByRole('heading', { level: 1 })).toContainText('persistent_user')
 await page.goto('/auth/login')
 await expect(page).toHaveURL(/workspace$/)
 await page.getByRole('button', { name: '退出登录' }).click()
 await expect(page).toHaveURL(/auth\/login$/)
 expect(await page.evaluate(() => localStorage.getItem('paperspace.access-token'))).toBeNull()
 await page.reload()
 await expect(page).toHaveURL(/auth\/login$/)
})

test('刷新恢复时Token失效，清除凭据并返回登录页', async ({ page }) => {
 await register(page, 'expired_user')
 await page.route('**/api/users/getUser', r => r.fulfill({ status: 401, json: { code: 401, message: '登录已过期', data: null } }))
 await page.reload()
 await expect(page).toHaveURL(/auth\/login$/)
 expect(await page.evaluate(() => localStorage.getItem('paperspace.access-token'))).toBeNull()
})
test('列表null显示后端错误，不显示虚假空状态或示例入口', async ({ page }) => {
 await page.route('**/api/projects/getList', route => route.fulfill({ json: { code: 200, data: null } }))
 await register(page, 'null_user')
 await expect(page.locator('.error.content')).toContainText('data: null')
 await expect(page.getByText('你的知识花园，等待第一颗种子')).toHaveCount(0)
 await expect(page.getByRole('button', { name: '添加示例笔记 →' })).toHaveCount(0)
})

test('停止编辑5秒后保存，继续输入重置计时，成功后使用服务器新版本', async ({ page }) => {
 let writes: any[] = [], version = 0, content = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: '服务器正文' }] }] }
 await page.route('**/api/projects/getList', r => r.fulfill({ json: { code: 200, data: [{ id: 'server-id', title: '真实笔记', summary: '', tags: [] }] } }))
 await page.route('**/api/projects/getProjectById?*', r => r.fulfill({ json: { code: 200, data: { projectId: 'server-id', contentJson: JSON.stringify(content), version, updatedAt: '2026-11-23T00:00:00Z' } } }))
 await page.route('**/api/projects/saveDocument', r => {
  const body = r.request().postDataJSON(); writes.push(body)
  expect(body.version).toBe(version); content = JSON.parse(body.contentJson); version++
  return r.fulfill({ json: { code: 200, data: '更新成功' } })
 })
 await register(page, 'remote_user')
 await page.getByRole('button', { name: '打开笔记' }).click()
 await expect(page.locator('.note-document')).toContainText('服务器正文')
 await page.clock.install()
 // 只打开、等待和聚焦正文，不应调用保存，更不能用空文档覆盖服务端内容。
 await page.clock.fastForward(15000)
 expect(writes).toHaveLength(0)
 await expect(page.getByRole('button', { name: '保存文档', exact: true })).toBeDisabled()
 await page.locator('.note-document').click()
 await page.clock.fastForward(6000)
 expect(writes).toHaveLength(0)
 await expect(page.locator('.note-document')).toContainText('服务器正文')
 await page.locator('.note-document').fill('第一次修改')
 await page.clock.fastForward(4000); expect(writes).toHaveLength(0)
 await page.locator('.note-document').fill('继续输入')
 await page.clock.fastForward(4000); expect(writes).toHaveLength(0)
 await page.clock.fastForward(1001)
 await expect(page.locator('.header-status')).toContainText('已保存到服务器')
 await expect(page.getByRole('status')).toContainText('文档已保存到服务器')
 expect(writes).toHaveLength(1); expect(writes[0].projectId).toBe('server-id')
 await page.clock.fastForward(10000); expect(writes).toHaveLength(1)
 await page.locator('.note-document').fill('第二次修改')
 await page.clock.fastForward(5001)
 await expect.poll(() => writes.length).toBe(2)
 expect(writes[1].version).toBe(1)
})

test('保存失败保留文字并允许重试，不提示成功', async ({ page }) => {
 let fail = true
 await page.route('**/api/projects/getList', r => r.fulfill({ json: { code: 200, data: [{ id: 'id', title: '笔记', summary: '', tags: [] }] } }))
 await page.route('**/api/projects/getProjectById?*', r => r.fulfill({ json: { code: 200, data: { projectId: 'id', contentJson: JSON.stringify({ type: 'doc', content: [{ type: 'paragraph' }] }), version: 0, updatedAt: '2026-11-23T00:00:00Z' } } }))
 await page.route('**/api/projects/saveDocument', r => r.fulfill({ status: fail ? 400 : 200, json: fail ? { code: 400, message: '当前更新版本无效', data: null } : { code: 200, data: '更新成功' } }))
 await register(page, 'failure_user'); await page.getByRole('button', { name: '打开笔记' }).click()
 await page.locator('.note-document').fill('失败时保留这段文字')
 await page.getByRole('button', { name: '保存文档', exact: true }).click()
 await expect(page.getByRole('alert')).toContainText('当前更新版本无效')
 await expect(page.locator('.note-document')).toContainText('失败时保留这段文字')
 await expect(page.locator('.header-status')).toContainText('保存失败')
 fail = false; await page.getByRole('button', { name: '重试保存' }).click()
 await expect(page.locator('.header-status')).toContainText('已保存到服务器')
})

test('MD原文上传，不在浏览器解析业务字段', async ({ page }) => {
 let uploads = 0
 await page.route('**/api/projects/getList', r => r.fulfill({ json: { code: 200, data: uploads ? [{ id: 'uploaded', title: '后端生成标题', summary: '', tags: [] }] : [] } }))
 await page.route('**/api/markdown/upload', route => {
  uploads++
  expect(route.request().headers()['content-type']).toContain('multipart/form-data')
  return route.fulfill({ json: { code: 200, data: { projectId: 'uploaded', title: '后端生成标题', contentJson: { type: 'doc', content: [] }, version: 0 } } })
 })
 await register(page, 'upload_user')
 await page.getByRole('link', { name: '导入 MD 文件', exact: true }).click()
 await page.locator('input[type=file]').setInputFiles({ name: '原文.md', mimeType: 'text/markdown', buffer: Buffer.from('# 本地标题\n正文') })
 await page.getByRole('button', { name: '下一步：查看原始文件' }).click()
 await expect(page.locator('.markdown-source')).toContainText('# 本地标题')
 await expect(page.locator('.markdown-rendered')).toHaveCount(0)
 await page.getByRole('button', { name: '确认导入' }).click()
 await expect(page.getByRole('heading', { name: '导入成功' })).toBeVisible()
 await expect(page.getByText('服务器已保存「后端生成标题」')).toBeVisible()
 await expect(page.getByRole('navigation', { name: '项目列表' })).toContainText('后端生成标题')
 expect(uploads).toBe(1)
})

test('重命名以后端为准，失败不改名称，成功不影响正文', async ({ page }) => {
 let title = '原名称', fail = true
 await page.route('**/api/projects/getList', r => r.fulfill({ json: { code: 200, data: [{ id: 'rename-id', title, summary: '', tags: [] }] } }))
 await page.route('**/api/projects/getProjectById?*', r => r.fulfill({ json: { code: 200, data: { projectId: 'rename-id', contentJson: JSON.stringify({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: '正文保持不变' }] }] }), version: 0, updatedAt: '2026-11-23T00:00:00Z' } } }))
 await page.route('**/api/projects/rename', r => {
  expect(r.request().postDataJSON()).toEqual({ projectId: 'rename-id', newName: '新名称' })
  expect(r.request().headers().authorization).toMatch(/^Bearer /)
  if (fail) return r.fulfill({ status: 400, json: { code: 400, message: '暂无编辑权限', data: null } })
  title = '服务器确认名称'
  return r.fulfill({ json: { code: 200, data: '修改成功' } })
 })
 await register(page, 'rename_user'); await page.getByRole('button', { name: '打开笔记' }).click()
 await page.getByRole('button', { name: '管理 原名称' }).click()
 await page.getByRole('button', { name: '重命名', exact: true }).click()
 await page.getByLabel('项目名称').fill('新名称'); await page.getByRole('button', { name: '保存名称' }).click()
 await expect(page.getByRole('alert')).toContainText('暂无编辑权限')
 await expect(page.locator('.note-title')).toHaveText('原名称')
 fail = false; await page.getByRole('button', { name: '保存名称' }).click()
 await expect(page.locator('.note-title')).toHaveText('服务器确认名称')
 await expect(page.getByRole('button', { name: '管理 服务器确认名称' })).toBeVisible()
 await expect(page.locator('.note-document')).toContainText('正文保持不变')
})

test('删除取消不发请求，失败保留项目，成功后返回首页且不自动保存已删正文', async ({ page }) => {
 let exists = true, fail = true, calls = 0, saves = 0
 await page.route('**/api/projects/getList', r => r.fulfill({ json: { code: 200, data: exists ? [{ id: 'delete-id', title: '待删除笔记', summary: '', tags: [] }] : [] } }))
 await page.route('**/api/projects/getProjectById?*', r => r.fulfill({ json: { code: 200, data: { projectId: 'delete-id', contentJson: JSON.stringify({ type: 'doc', content: [{ type: 'paragraph' }] }), version: 0, updatedAt: '2026-11-23T00:00:00Z' } } }))
 await page.route('**/api/projects/saveDocument', r => { saves++; return r.abort() })
 await page.route('**/api/projects/delete', r => {
  calls++; expect(r.request().postDataJSON()).toEqual({ projectId: 'delete-id' })
  expect(r.request().headers().authorization).toMatch(/^Bearer /)
  if (fail) return r.fulfill({ status: 400, json: { code: 400, message: '暂无删除权限', data: null } })
  exists = false; return r.fulfill({ json: { code: 200, data: '删除成功' } })
 })
 await register(page, 'delete_user'); await page.getByRole('button', { name: '打开笔记' }).click()
 await page.getByRole('button', { name: '管理 待删除笔记' }).click()
 await page.getByRole('button', { name: '删除项目', exact: true }).click()
 await page.getByRole('button', { name: '取消', exact: true }).click(); expect(calls).toBe(0)
 await page.getByRole('button', { name: '管理 待删除笔记' }).click()
 await page.getByRole('button', { name: '删除项目', exact: true }).click()
 await page.getByRole('button', { name: '确认删除', exact: true }).click()
 await expect(page.getByRole('alert')).toContainText('暂无删除权限')
 await expect(page.locator('.note-title')).toHaveText('待删除笔记')
 await page.getByRole('button', { name: '取消', exact: true }).click()
 await page.locator('.note-document').fill('即将删除的修改')
 await page.getByRole('button', { name: '管理 待删除笔记' }).click()
 await page.getByRole('button', { name: '删除项目', exact: true }).click()
 fail = false; await page.getByRole('button', { name: '确认删除', exact: true }).click()
 await expect(page).toHaveURL(/workspace$/)
 await expect(page.locator('.project-row')).toHaveCount(0)
 expect(calls).toBe(2); expect(saves).toBe(0)
})

test('管理模式批量选择、取消和部分失败重试，只删除勾选笔记', async ({ page }) => {
 let rows = [{ id: 'batch-1', title: 'Java 第一课', summary: '', tags: [] }, { id: 'batch-2', title: 'Spring Boot 项目学习', summary: '', tags: [] }, { id: 'batch-3', title: '保留的笔记', summary: '', tags: [] }]
 const requests: string[][] = []; let failSecond = true
 await page.route('**/api/projects/getList', r => r.fulfill({ json: { code: 200, data: rows } }))
 await page.route('**/api/projects/batchDelete', async r => {
  const ids = r.request().postDataJSON().projectIds; requests.push(ids)
  expect(r.request().headers().authorization).toMatch(/^Bearer /)
  if (failSecond) {
   rows = rows.filter(p => p.id !== 'batch-1')
   return r.fulfill({ status: 400, json: { code: 400, message: '批量操作失败', data: null } })
  }
  rows = rows.filter(p => !ids.includes(p.id)); return r.fulfill({ json: { code: 200, data: '批量删除成功' } })
 })
 await register(page, 'batch_user')
 await page.screenshot({ path: '.artifacts/batch-heading-desktop.png', fullPage: true })
 await page.locator('.recent-card').filter({ hasText: 'Java 第一课' }).getByRole('button', { name: '打开笔记' }).click()
 await page.getByRole('button', { name: '管理', exact: true }).click()
 const all = page.getByRole('checkbox', { name: '全选', exact: true })
 await expect(page.getByRole('button', { name: '删除', exact: true })).toBeDisabled()
 await all.check(); await expect(page.getByText('已选 3 篇')).toBeVisible()
 await all.uncheck()
 await page.getByRole('checkbox', { name: '选择笔记 Java 第一课', exact: true }).check()
 await page.getByRole('checkbox', { name: '选择笔记 Spring Boot 项目学习', exact: true }).check()
 await expect(all).toHaveJSProperty('indeterminate', true)
 await page.screenshot({ path: '.artifacts/batch-manage-desktop.png', fullPage: true })
 await page.getByRole('button', { name: '删除', exact: true }).click()
 await expect(page.getByRole('dialog')).toContainText('2 篇笔记')
 await page.getByRole('button', { name: '取消', exact: true }).click(); expect(requests).toEqual([])
 await page.getByRole('button', { name: '删除', exact: true }).click()
 await page.getByRole('button', { name: '确认批量删除', exact: true }).click()
 await expect(page).toHaveURL(/workspace$/)
 await expect(page.locator('.project-list .project-row')).toHaveCount(2)
 await expect(page.locator('.error.content')).toContainText('已确认删除 1 篇，剩余 1 篇')
 await expect(page.getByRole('checkbox', { name: '选择笔记 Spring Boot 项目学习', exact: true })).toBeChecked()
 await expect(page.getByRole('checkbox', { name: '选择笔记 保留的笔记', exact: true })).not.toBeChecked()
 failSecond = false
 await page.getByRole('button', { name: '删除', exact: true }).click()
 await page.getByRole('button', { name: '确认批量删除', exact: true }).click()
 await expect(page.getByRole('button', { name: '管理', exact: true })).toHaveAttribute('aria-pressed', 'false')
 await expect(page.locator('.project-list .project-row')).toHaveCount(1)
 await expect(page.locator('.project-list')).toContainText('保留的笔记')
 expect(requests).toEqual([['batch-1', 'batch-2'], ['batch-2']])
 await page.setViewportSize({ width: 390, height: 844 })
 await page.getByRole('button', { name: '展开项目列表' }).click()
 await page.getByRole('button', { name: '管理', exact: true }).click()
 await expect(page.getByRole('checkbox', { name: '全选', exact: true })).toBeVisible()
 await expect(page.getByRole('checkbox', { name: '选择笔记 保留的笔记', exact: true })).toBeVisible()
 await page.screenshot({ path: '.artifacts/batch-manage-mobile.png', fullPage: true })
})
