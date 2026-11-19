import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { projectsRepository } from '../services/repository'
import { useAuthStore } from './auth'
import type { Project, SaveStatus } from '../types'
export const useProjectsStore = defineStore('projects', () => {
  const items = ref<Project[]>([]), loadedOwner = ref(''), loading = ref(false), status = ref<SaveStatus>('saved')
  const sorted = computed(() => [...items.value].sort((a, b) => b.updatedAt - a.updatedAt))
  let queue: Promise<void> = Promise.resolve()
  async function load() { const owner = useAuthStore().username; if (loadedOwner.value === owner) return; loading.value = true; try { items.value = await projectsRepository.list(owner); loadedOwner.value = owner } finally { loading.value = false } }
  function persist(project: Project) {
    status.value = 'saving'
    const snapshot = JSON.parse(JSON.stringify(project)) as Project
    const task = queue.catch(() => {}).then(() => projectsRepository.save(snapshot)); queue = task
    return task.then(() => { status.value = 'saved' }).catch(() => { status.value = 'error'; throw new Error('暂存失败，请重试') })
  }
  async function create(title: string, data: Partial<Project> = {}) {
    const now = Date.now(), p: Project = { id: crypto.randomUUID(), owner: useAuthStore().username, title: title.trim() || '未命名项目', summary: '', tags: [], content: '<p></p>', createdAt: now, updatedAt: now, ...data }
    await persist(p); items.value.push(p); return p
  }
  function update(id: string, data: Partial<Pick<Project, 'title' | 'content' | 'summary' | 'tags'>>) { const p = items.value.find(p => p.id === id); if (p) Object.assign(p, data, { updatedAt: Date.now() }) }
  async function save(id: string) { const p = items.value.find(p => p.id === id); if (p) await persist(p) }
  async function remove(id: string) { await queue.catch(() => {}); const p = items.value.find(p => p.id === id); if (p) { await projectsRepository.remove(p); items.value = items.value.filter(p => p.id !== id) } }
  function clear() { items.value = []; loadedOwner.value = '' }
  return { items, sorted, loadedOwner, loading, status, load, create, update, save, remove, clear }
})
