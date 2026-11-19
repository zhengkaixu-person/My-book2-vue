import { useMemoryStore } from '../stores/memory'
import type { Account, Project } from '../types'

const snapshot = <T>(value: T): T => JSON.parse(JSON.stringify(value))

// 保留异步访问边界，便于后续接入后端；不访问浏览器持久化存储。
export const accounts = {
  async get(name: string): Promise<Account | undefined> {
    const account = useMemoryStore().accounts[name.toLowerCase()]
    return account ? snapshot(account) : undefined
  },
  async save(account: Account) {
    useMemoryStore().accounts[account.username.toLowerCase()] = snapshot(account)
  },
}

export const projectsRepository = {
  async list(owner: string): Promise<Project[]> {
    return Object.values(useMemoryStore().projects)
      .filter(project => project.owner === owner)
      .map(snapshot)
  },
  async save(project: Project) {
    useMemoryStore().projects[project.id] = snapshot(project)
  },
  async remove(project: Project) {
    delete useMemoryStore().projects[project.id]
  },
}
