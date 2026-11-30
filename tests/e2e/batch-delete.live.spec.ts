import { test, expect } from '@playwright/test'
test('真实批量删除：两篇选中笔记删除，未选中笔记保留', async ({ page, request }) => {
 test.skip(process.env.RUN_LIVE_BATCH_DELETE !== '1', '显式开启才创建真实联调账号及笔记')
 const username = 'batchlive_' + Date.now().toString(36), password = 'Rename-' + crypto.randomUUID()
 const registration = await request.post('/api/users/addUser', { data: { username, password } })
 expect((await registration.json()).code).toBe(200)
 const session = await request.post('/api/users/login', { data: { username, password } })
 const token = (await session.json()).data.token, headers = { Authorization: 'Bearer ' + token }
 const created = await request.post('/api/projects/new', { headers, data: { title: '重命名联调原名称', summary: '', tags: [] } })
 const id = (await created.json()).data.projectId
 const second = await request.post('/api/projects/new', { headers, data: { title: '批量删除第二篇', summary: '', tags: [] } })
 const secondId = (await second.json()).data.projectId
 const control = await request.post('/api/projects/new', { headers, data: { title: '批量操作保留篇', summary: '', tags: [] } })
 const controlId = (await control.json()).data.projectId
 await page.goto('/auth/login')
 await page.getByLabel('账号名', { exact: true }).fill(username)
 await page.getByLabel('密码', { exact: true }).fill(password)
 await page.getByRole('button', { name: '登录我的空间' }).click()
 await expect(page).toHaveURL(/workspace$/)
 await page.getByRole('button', { name: '管理', exact: true }).click()
 await page.getByRole('checkbox', { name: '选择笔记 重命名联调原名称', exact: true }).check()
 await page.getByRole('checkbox', { name: '选择笔记 批量删除第二篇', exact: true }).check()
 await page.getByRole('button', { name: '删除', exact: true }).click()
 const batchResponse = page.waitForResponse(r => r.url().endsWith('/api/projects/batchDelete'))
 await page.getByRole('button', { name: '确认批量删除', exact: true }).click()
 const response = await batchResponse
 expect(response.status()).toBe(200)
 expect((await response.json()).code).toBe(200)
 expect(response.request().postDataJSON().projectIds.sort()).toEqual([id, secondId].sort())
 await expect(page.getByRole('status')).toContainText('已删除 2 篇笔记')
 await expect(page.locator('.project-list .project-row')).toHaveCount(1)
 await page.reload()
 await expect(page.locator('.project-list .project-row')).toHaveCount(1)
 const rows = (await (await request.post('/api/projects/getList', { headers })).json()).data
 expect(rows.map((p: { id: string }) => p.id)).not.toContain(id)
 expect(rows.map((p: { id: string }) => p.id)).not.toContain(secondId)
 expect(rows.map((p: { id: string }) => p.id)).toContain(controlId)
 for (const projectId of [id, secondId]) {
  const response = await request.post('/api/projects/getProjectById?projectId=' + projectId, { headers })
  expect(response.ok()).toBe(false)
 }
})
