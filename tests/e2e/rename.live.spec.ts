import { test, expect } from '@playwright/test'
test('真实重命名：刷新后名称保留且正文版本不变', async ({ page, request }) => {
 test.skip(process.env.RUN_LIVE_RENAME !== '1', '显式开启才创建真实联调账号及笔记')
 const username = 'rename_' + Date.now().toString(36), password = 'Rename-' + crypto.randomUUID()
 const registration = await request.post('/api/users/addUser', { data: { username, password } })
 expect((await registration.json()).code).toBe(200)
 const session = await request.post('/api/users/login', { data: { username, password } })
 const token = (await session.json()).data.token, headers = { Authorization: 'Bearer ' + token }
 const created = await request.post('/api/projects/new', { headers, data: { title: '重命名联调原名称', summary: '', tags: [] } })
 const id = (await created.json()).data.projectId
 const before = (await (await request.post('/api/projects/getProjectById?projectId=' + id, { headers })).json()).data
 await page.goto('/auth/login')
 await page.getByLabel('账号名', { exact: true }).fill(username)
 await page.getByLabel('密码', { exact: true }).fill(password)
 await page.getByRole('button', { name: '登录我的空间' }).click()
 await expect(page).toHaveURL(/workspace$/)
 await page.getByRole('button', { name: '打开笔记' }).click()
 await page.getByRole('button', { name: '管理 重命名联调原名称' }).click()
 await page.getByRole('button', { name: '重命名', exact: true }).click()
 await page.getByLabel('项目名称').fill('重命名联调新名称')
 const renamed = page.waitForResponse(r => r.url().endsWith('/api/projects/rename'))
 await page.getByRole('button', { name: '保存名称' }).click()
 const response = await renamed
 expect(response.status()).toBe(200)
 expect((await response.json()).code).toBe(200)
 await expect(page.locator('.note-title')).toHaveText('重命名联调新名称')
 await page.reload()
 await expect(page.locator('.note-title')).toHaveText('重命名联调新名称')
 const after = (await (await request.post('/api/projects/getProjectById?projectId=' + id, { headers })).json()).data
 expect(after.contentJson).toBe(before.contentJson); expect(after.version).toBe(before.version)
})
