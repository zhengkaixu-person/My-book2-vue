import type { Page } from '@playwright/test'
import { test, expect } from './auth-fixture'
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
test('账号名重复校验、恢复码重置和旧码失效', async ({ page }) => {
  const code = await register(page, 'test_user')
  await page.getByRole('button', { name: '退出登录' }).click()
  await page.getByRole('link', { name: '还没有账号？ 创建账号' }).click()
  await page.getByLabel('账号名', { exact: true }).fill('test_user')
  await page.getByLabel('密码', { exact: true }).fill('Example123!')
  await page.getByLabel('确认密码', { exact: true }).fill('Example123!')
  await page.getByRole('button', { name: '创建账号', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('已被使用')
  await page.getByRole('link', { name: '已有账号？ 返回登录' }).click()
  await page.getByRole('link', { name: '忘记密码？使用恢复码找回' }).click()
  await page.getByLabel('账号名', { exact: true }).fill('test_user')
  await page.getByLabel('恢复码', { exact: true }).fill(code)
  await page.getByRole('button', { name: '验证并继续' }).click()
  await page.getByLabel('新密码', { exact: true }).fill('newpassword')
  await page.getByLabel('确认密码', { exact: true }).fill('newpassword')
  await page.getByRole('button', { name: '确认重置密码' }).click()
  await expect(page).toHaveURL(/reset-success/)
  expect(await page.locator('.recovery-code').innerText()).not.toBe(code)
  await page.getByLabel('我已保存恢复码').check()
  await page.getByRole('button', { name: '返回登录', exact: true }).click()
  await page.getByLabel('账号名', { exact: true }).fill('test_user')
  await page.getByLabel('密码', { exact: true }).fill('newpassword')
  await page.getByRole('button', { name: '登录我的空间' }).click()
  await expect(page).toHaveURL(/workspace$/)
  await page.getByRole('button', { name: '退出登录' }).click()
  await page.getByRole('link', { name: '忘记密码？使用恢复码找回' }).click()
  await page.getByLabel('账号名', { exact: true }).fill('test_user')
  await page.getByLabel('恢复码', { exact: true }).fill(code)
  await page.getByRole('button', { name: '验证并继续' }).click()
  await expect(page.getByRole('alert')).toContainText('不正确')
})
test('项目编辑、导图、文字关联与MD导入在页面内切换时保留', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(crypto, 'randomUUID', { value: undefined, configurable: true }))
  await page.route('**/api/projects/getProjectById?*', route => route.fulfill({ json: {
    code: 200, message: 'success', data: {
      projectId: new URL(route.request().url()).searchParams.get('projectId'), version: 0, updatedAt: '2026-11-20T00:00:00Z',
      contentJson: JSON.stringify({ type: 'doc', content: [
        { type: 'paragraph', content: [{ type: 'text', text: '正文内容 [图片待补充：图片]' }] },
        { type: 'table', content: [{ type: 'tableRow', content: [
          { type: 'tableCell', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'title' }] }] },
        ] }] },
      ] }),
    },
  } }))
  await page.route('**/api/markdown/upload', async route => {
    expect(route.request().headers()['content-type']).toContain('multipart/form-data; boundary=')
    expect(route.request().headers().authorization).toMatch(/^Bearer /)
    await route.fulfill({ json: { code: 200, message: 'success', data: {
      projectId: '00000000-0000-4000-8000-000000000001', title: '导入学习笔记', version: 0,
      contentJson: { type: 'doc', content: [
        { type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: '导入测试' }] },
        { type: 'paragraph', content: [{ type: 'text', text: '正文内容' }] },
        { type: 'paragraph', content: [{ type: 'text', text: '[图片待补充：图片]' }] },
        { type: 'table', content: [{ type: 'tableRow', content: [
          { type: 'tableCell', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'title' }] }] },
          { type: 'tableCell', content: [{ type: 'paragraph', content: [{ type: 'text', text: '标题' }] }] },
        ] }] },
      ] },
    } } })
  })
  const errors: string[] = []
  page.on('pageerror', e => errors.push(e.message))
  await register(page, 'notes_user')
  await page.getByRole('button', { name: '添加示例笔记 →' }).click()
  await expect(page.locator('.note-title')).toHaveText('产品设计笔记')
  await expect(page.locator('.mind-node')).toHaveCount(4)
  await page.screenshot({ path: '.artifacts/editor-desktop.png', fullPage: true })
  await page.locator('.mind-node.root .node-label').dblclick()
  await page.getByLabel('节点名称').fill('我的知识花园')
  await page.getByLabel('节点名称').press('Enter')
  await expect(page.locator('.mind-node.root')).toContainText('我的知识花园')
  await expect(page.locator('.header-status')).toContainText('已暂存')
  await page.getByRole('link', { name: '我的空间', exact: true }).click()
  await page.locator('.project-row').filter({ hasText: '产品设计笔记' }).dblclick()
  await expect(page.locator('.mind-node.root')).toContainText('我的知识花园')
  await page.locator('.note-document p').first().evaluate(el => { const t = el.firstChild!; const s = window.getSelection()!; s.setBaseAndExtent(t, 0, t, 8) })
  await page.waitForTimeout(150)
  await page.locator('.note-document p').first().evaluate(el => el.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 500, clientY: 300 })))
  await page.getByRole('button', { name: '关联项目', exact: true }).click()
  await page.getByRole('button').filter({ has: page.locator('strong', { hasText: 'MySQL 学习笔记' }) }).click()
  await page.getByRole('button', { name: '确认关联' }).click()
  await expect(page.locator('.note-document p').first().locator('a')).toHaveCount(1)
  await page.getByRole('link', { name: '导入 Markdown' }).click()
  await page.locator('input[type=file]').setInputFiles({ name: 'mysql.md', mimeType: 'text/markdown', buffer: Buffer.from('---\ntitle: 导入学习笔记\ntags: [数据库, 学习]\nsummary: 导入内容预览\n---\n# 导入测试\n正文内容\n\n![图片](./images/demo.png)\n\n参考 [[MySQL 学习笔记]]\n\n| 字段 | 说明 |\n|---|---|\n| title | 标题 |\n') })
  await page.getByRole('button', { name: '下一步：预览识别结果' }).click()
  await expect(page.getByLabel('项目名称')).toHaveValue('导入学习笔记')
  await expect(page.locator('.warning-box')).toContainText('1 张本地图片缺失')
  await expect(page.locator('.markdown-rendered table')).toHaveCount(1)
  await page.screenshot({ path: '.artifacts/import-desktop.png', fullPage: true })
  await page.getByRole('button', { name: '确认导入', exact: true }).click()
  await page.getByRole('button', { name: '打开导入的项目' }).click()
  await expect(page.locator('.note-title')).toHaveText('导入学习笔记')
  await expect(page.locator('.note-document table')).toHaveCount(1)
  await expect(page.locator('.note-document')).toContainText('图片待补充')
  await page.getByRole('link', { name: '我的空间', exact: true }).click()
  await page.locator('.project-row').filter({ hasText: '导入学习笔记' }).dblclick()
  await expect(page.locator('.note-document')).toContainText('正文内容')
  await page.getByRole('button', { name: '管理 导入学习笔记' }).click()
  await page.getByRole('button', { name: '重命名', exact: true }).click()
  await page.getByLabel('项目名称').fill('已修改名称')
  await page.getByRole('button', { name: '保存名称' }).click()
  await expect(page.locator('.note-title')).toHaveText('已修改名称')
  await page.getByRole('button', { name: '管理 已修改名称' }).click()
  await page.getByRole('button', { name: '删除项目', exact: true }).click()
  await page.getByRole('button', { name: '确认删除' }).click()
  await expect(page).toHaveURL(/workspace$/)
  expect(errors).toEqual([])
})
test('移动端导航和账号隔离', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/auth/login')
  await page.screenshot({ path: '.artifacts/login-mobile.png', fullPage: true })
  await register(page, 'mobile_user')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
  await page.getByRole('button', { name: '展开项目列表' }).click()
  await page.getByRole('button', { name: '新建项目', exact: true }).first().click()
  await page.getByLabel('项目名称').fill('移动端笔记')
  await page.getByRole('button', { name: '创建并打开' }).click()
  await expect(page.locator('.note-title')).toHaveText('移动端笔记')
  await page.locator('.note-document').fill('移动端记录，自动保存。')
  await expect(page.locator('.header-status')).toContainText('已暂存')
  await page.screenshot({ path: '.artifacts/editor-mobile.png', fullPage: true })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
  await page.getByRole('button', { name: '展开项目列表' }).click()
  await page.getByRole('button', { name: '退出登录' }).click()
  await register(page, 'second_user')
  await expect(page.locator('.project-row')).toHaveCount(0)
})

test('刷新页面后登录状态清空，但后端账号仍可登录', async ({ page }) => {
  await register(page, 'temporary_user')
  await expect(page.locator('.memory-notice')).toContainText('刷新后需重新登录')
  await page.reload()
  await expect(page).toHaveURL(/auth\/login$/)
  await page.getByLabel('账号名', { exact: true }).fill('temporary_user')
  await page.getByLabel('密码', { exact: true }).fill('Example123!')
  await page.getByRole('button', { name: '登录我的空间' }).click()
  await expect(page).toHaveURL(/workspace$/)
  await expect(page.locator('.project-row')).toHaveCount(0)
})
