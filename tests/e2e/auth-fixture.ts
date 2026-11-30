import { test as base, expect } from '@playwright/test'

// 回归测试使用接口桩，避免重复运行测试向真实数据库创建账号。
export const test = base.extend({
  page: async ({ page }, use) => {
    const users = new Map<string, { id: number; username: string; password: string; recoveryCode: string }>()
    const tokens = new Map<string, string>()
    let sequence = 0
    await page.route('**/api/link/getLinks', route => route.fulfill({ json: { code: 200, data: [] } }))
    await page.route('**/api/projects/getTerms', route => route.fulfill({ json: { code: 200, data: [] } }))
    await page.route('**/api/projects/getProjectById?*', route => route.fulfill({ json: {
      code: 200, message: 'success', data: {
        projectId: new URL(route.request().url()).searchParams.get('projectId'),
        contentJson: JSON.stringify({ type: 'doc', content: [{ type: 'paragraph' }] }),
        contentText: '', version: 0, updatedAt: '2026-11-20T08:00:00Z',
      },
    } }))
    await page.route('**/api/projects/new', route => route.fulfill({ json: { code: 200, message: 'success', data: { projectId: 'test-project-' + ++sequence } } }))
    await page.route('**/api/projects/getList', route => route.fulfill({ json: { code: 200, message: 'success', data: [] } }))
    await page.route('**/api/users/**', async route => {
      const request = route.request(), path = new URL(request.url()).pathname.split('/').pop()
      const body = request.postDataJSON() || {}
      const username = String(body.username || '').trim().toLowerCase()
      const user = users.get(username)
      let data: unknown = null, status = 200, message = 'success'
      if (path === 'exists') data = 'itNot:' + users.has(new URL(request.url()).searchParams.get('username') || '')
      else if (path === 'addUser') {
        if (user) { status = 400; message = '用户名已经存在' }
        else { const created = { id: ++sequence, username, password: body.password, recoveryCode: 'REC-' + sequence }; users.set(username, created); data = { username, recoveryCode: created.recoveryCode } }
      } else if (path === 'login') {
        if (!user || user.password !== body.password) { status = 400; message = '账号名或密码不正确' }
        else { const token = 'TOKEN-' + ++sequence; tokens.set(token, username); data = { token } }
      } else if (path === 'getUser') {
        const name = tokens.get((request.headers().authorization || '').replace('Bearer ', '')), current = name ? users.get(name) : undefined
        if (!current) { status = 401; message = '登录已失效' } else data = { id: current.id, username: current.username }
      } else if (path === 'checkRecovery' || path === 'changePassword') {
        if (!user || user.recoveryCode !== body.recoveryCode) { status = 400; message = '账号名或恢复码不正确' }
        else if (path === 'checkRecovery') data = true
        else { user.password = body.password; user.recoveryCode = 'REC-' + ++sequence; data = { username, recoveryCode: user.recoveryCode } }
      } else { status = 404; message = '接口不存在' }
      await route.fulfill({ status, contentType: 'application/json', body: JSON.stringify({ code: status, message, data }) })
    })
    await use(page)
  },
})
export { expect }
