import { useMemoryStore } from '../stores/memory'
import type { Project } from '../types'

const snapshot = <T>(value: T): T => JSON.parse(JSON.stringify(value))

// 保留异步访问边界，便于后续接入后端；不访问浏览器持久化存储。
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
