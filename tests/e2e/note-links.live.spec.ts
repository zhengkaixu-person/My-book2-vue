import { test, expect } from '@playwright/test'

test('真实接口创建关键词子笔记，名称只读、查询高亮、刷新与返回', async ({ page, request }) => {
 test.skip(process.env.RUN_LIVE_LINKS !== '1', '显式启用真实联调，使用独立临时账号和笔记')
 const username = 'links_' + Date.now().toString(36), password = 'Links-' + crypto.randomUUID()
 let token = ''
 const browserErrors: string[] = []
 page.on('pageerror', error => browserErrors.push(error.message))
 const word = '线程池联调'
 try {
  const signup = await request.post('/api/users/addUser', { data: { username, password } })
  expect((await signup.json()).code).toBe(200)
  const login = await request.post('/api/users/login', { data: { username, password } })
  token = (await login.json()).data.token
  const headers = { Authorization: 'Bearer ' + token }
  const created = await request.post('/api/projects/new', { headers, data: { title: '关键词引用联调父笔记', summary: '', tags: [] } })
  const parentId = (await created.json()).data.projectId
  expect(typeof parentId).toBe('string')
  const document = await request.post('/api/projects/getProjectById?projectId=' + parentId, { headers })
  const version = (await document.json()).data.version
  const content = { type: 'doc', content: [
   { type: 'paragraph', content: [{ type: 'text', text: word }] },
   { type: 'paragraph', content: [{ type: 'text', text: '另一个位置的' + word }] },
  ] }
  const saved = await request.post('/api/projects/saveDocument', { headers, data: { projectId: parentId, contentJson: JSON.stringify(content), version } })
  expect((await saved.json()).code).toBe(200)
  await page.addInitScript(value => localStorage.setItem('paperspace.access-token', value), token)
  await page.goto('/workspace/project/' + parentId)
  await expect(page.locator('.note-document')).toContainText(word)
  await page.locator('.note-document p').first().evaluate(element => {
   const range = document.createRange(); range.selectNodeContents(element)
   const selection = window.getSelection()!; selection.removeAllRanges(); selection.addRange(range)
   document.dispatchEvent(new Event('selectionchange'))
  })
  await page.getByRole('button', { name: '添加笔记', exact: true }).click()
  await expect(page.getByLabel('笔记名称', { exact: true })).toHaveValue(word)
  await expect(page.getByLabel('笔记名称', { exact: true })).toHaveAttribute('readonly', '')
  const creation = page.waitForResponse(r => r.url().endsWith('/link/createdLink'))
  await page.getByRole('button', { name: '创建并打开', exact: true }).click()
  const result = await (await creation).json()
  expect(result.code).toBe(200)
  expect(typeof result.data).toBe('string')
  const linksResponse = await request.post('/api/link/getLinks', { headers, data: { projectId: parentId } })
  const links = (await linksResponse.json()).data as { word: string; projectId: string }[]
  const link = links.find(link => link.word === word)
  expect(link, 'getLinks 应返回 word=关键词、projectId=子笔记ID，实际：' + JSON.stringify(links)).toBeTruthy()
  const childId = link!.projectId
  expect(childId).not.toBe(result.data) // createdLink.data 是关系 ID。
  await expect(page).toHaveURL(new RegExp('/project/' + childId + '(?:\\?|$)'))
  await expect(page.locator('.note-title')).toHaveText(word)
  await expect(page.getByRole('button', { name: /返回上一层/ })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('button', { name: /返回上一层/ })).toBeVisible()
  await page.getByRole('button', { name: /返回上一层/ }).click()
  await expect(page).toHaveURL(new RegExp('/project/' + parentId + '$'))
  const references = page.locator('.note-reference[data-note-reference="' + childId + '"]')
  await expect(references).toHaveCount(2)
  await expect(page.getByRole('button', { name: '保存文档', exact: true })).toBeDisabled()
  await page.reload()
  await expect(references).toHaveCount(2)
  await page.screenshot({ path: '.artifacts/note-links-live.png' })
  await references.first().click()
  await expect(page).toHaveURL(new RegExp('/project/' + childId + '(?:\\?|$)'))
  expect(browserErrors).toEqual([])
 } finally {
  if (token) {
   const headers = { Authorization: 'Bearer ' + token }
   const response = await request.post('/api/projects/getList', { headers })
   const payload = await response.json()
   for (const project of payload.data ?? []) {
    const deleted = await request.post('/api/projects/delete', { headers, data: { projectId: project.id } })
    expect((await deleted.json()).code, '清理临时联调笔记').toBe(200)
   }
  }
 }
})
