import { test, expect } from '@playwright/test'
test('真实删除：目标笔记删除且其他笔记保留', async ({ page, request }) => {
 test.skip(process.env.RUN_LIVE_DELETE !== '1', '显式开启才创建真实联调账号及笔记')
 const username = 'delete_' + Date.now().toString(36), password = 'Rename-' + crypto.randomUUID()
 const registration = await request.post('/api/users/addUser', { data: { username, password } })
 expect((await registration.json()).code).toBe(200)
 const session = await request.post('/api/users/login', { data: { username, password } })
 const token = (await session.json()).data.token, headers = { Authorization: 'Bearer ' + token }
 const created = await request.post('/api/projects/new', { headers, data: { title: '重命名联调原名称', summary: '', tags: [] } })
 const id = (await created.json()).data.projectId
 const control = await request.post('/api/projects/new', { headers, data: { title: '保留的对照笔记', summary: '', tags: [] } })
 const controlId = (await control.json()).data.projectId
 await page.goto('/auth/login')
 await page.getByLabel('账号名', { exact: true }).fill(username)
 await page.getByLabel('密码', { exact: true }).fill(password)
 await page.getByRole('button', { name: '登录我的空间' }).click()
 await expect(page).toHaveURL(/workspace$/)
 await page.locator('.recent-card').filter({ hasText: '重命名联调原名称' }).getByRole('button', { name: '打开笔记' }).click()
 await page.getByRole('button', { name: '管理 重命名联调原名称' }).click()
 await page.getByRole('button', { name: '删除项目', exact: true }).click()
 const deleted = page.waitForResponse(r => r.url().endsWith('/api/projects/delete'))
 await page.getByRole('button', { name: '确认删除', exact: true }).click()
 const response = await deleted
 expect(response.status()).toBe(200)
 expect((await response.json()).code).toBe(200)
 await expect(page).toHaveURL(/workspace$/)
 await page.reload(); await expect(page).toHaveURL(/workspace$/)
 const result = (await (await request.post('/api/projects/getList', { headers })).json()).data
 expect(result.some((p: { id: string }) => p.id === id)).toBe(false)
 expect(result.some((p: { id: string }) => p.id === controlId)).toBe(true)
 const controlDoc = await request.post('/api/projects/getProjectById?projectId=' + controlId, { headers })
 expect((await controlDoc.json()).code).toBe(200)
 const removedDoc = await request.post('/api/projects/getProjectById?projectId=' + id, { headers })
 expect(removedDoc.ok()).toBe(false)
})
