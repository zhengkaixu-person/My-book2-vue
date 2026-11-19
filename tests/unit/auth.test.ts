import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { loginAccount, registerAccount, resetAccount, verifyRecovery } from '../../src/services/auth'
import { accounts, projectsRepository } from '../../src/services/repository'
import { useAuthStore } from '../../src/stores/auth'
beforeEach(() => { setActivePinia(createPinia()) })
describe('内存预览账号与数据隔离', () => {
  it('账号名忽略大小写，拒绝重复且不保存明文密码', async () => {
    await registerAccount('Alice', 'secret')
    await expect(registerAccount('alice', 'another')).rejects.toThrow('已被使用')
    expect(await loginAccount('ALICE', 'secret')).toBe('alice')
    expect(JSON.stringify(await accounts.get('alice'))).not.toContain('secret')
    await expect(loginAccount('alice', 'wrong')).rejects.toThrow('不正确')
  })
  it('恢复码重置密码后轮换，旧密码和旧恢复码不可用', async () => {
    const { code } = await registerAccount('alice', 'old')
    expect(await verifyRecovery('alice', code)).toBe('alice')
    const nextCode = await resetAccount('alice', code, 'new')
    expect(nextCode).not.toBe(code)
    await expect(loginAccount('alice', 'old')).rejects.toThrow()
    await expect(verifyRecovery('alice', code)).rejects.toThrow()
    expect(await loginAccount('alice', 'new')).toBe('alice')
    expect(await verifyRecovery('alice', nextCode)).toBe('alice')
  })
  it('用户查询项目时不会读取其他账号的笔记', async () => {
    const project = { id: 'one', owner: 'alice', title: '私有笔记', tags: [], summary: '', content: '<p>记录</p>', createdAt: 1, updatedAt: 1 }
    await projectsRepository.save(project)
    expect(await projectsRepository.list('alice')).toHaveLength(1)
    expect(await projectsRepository.list('bob')).toEqual([])
    await projectsRepository.remove(project)
    expect(await projectsRepository.list('alice')).toEqual([])
  })
  it('新建页面状态不会恢复旧账号、项目或登录状态', async () => {
    await registerAccount('alice', 'secret')
    useAuthStore().signIn('alice')
    await projectsRepository.save({ id: 'one', owner: 'alice', title: '笔记', tags: [], summary: '', content: '<p>内容</p>', createdAt: 1, updatedAt: 1 })
    setActivePinia(createPinia())
    expect(useAuthStore().username).toBe('')
    expect(await accounts.get('alice')).toBeUndefined()
    expect(await projectsRepository.list('alice')).toEqual([])
  })
})
