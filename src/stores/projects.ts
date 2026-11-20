import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { projectsRepository } from '../services/repository'
import { useAuthStore } from './auth'
import { listProjects, getProjectDocument, createProject } from '../services/projects'
import type { Project, SaveStatus } from '../types'
export const useProjectsStore = defineStore('projects', () => {
  const items = ref<Project[]>([]), loadedOwner = ref(''), loading = ref(false), status = ref<SaveStatus>('saved')
  const sorted = computed(() => [...items.value].sort((a, b) => b.updatedAt - a.updatedAt))
  let queue: Promise<void> = Promise.resolve()
  const loadedDocuments = new Set<string>()
  async function load() {
    const auth = useAuthStore(), owner = auth.username, token = auth.token
    if (loadedOwner.value === owner) return
    loading.value = true
    try {
      const [remote, local] = await Promise.all([listProjects(token), projectsRepository.list(owner)])
      if (auth.token !== token) throw new Error('登录状态已变化，请重试')
      const now = Date.now()
      items.value = remote.map(p => ({ id: p.id, owner, title: p.title, summary: p.summary, tags: p.tags, content: '<p></p>', createdAt: now, updatedAt: now, ...local.find(item => item.id === p.id), serverBacked: true }))
      items.value.push(...local.filter(p => !remote.some(item => item.id === p.id)))
      loadedOwner.value = owner
    } finally { loading.value = false }
  }
  async function open(id: string) {
    await load()
    const project = items.value.find(p => p.id === id)
    if (!project) throw new Error('项目不存在或不属于当前账号')
    if (!project.serverBacked || loadedDocuments.has(id)) return
    const token = useAuthStore().token
    const document = await getProjectDocument(id, token)
    if (useAuthStore().token !== token) throw new Error('登录状态已变化，请重试')
    project.content = document.content; project.version = document.version
    if (Number.isFinite(document.updatedAt)) project.updatedAt = document.updatedAt
    loadedDocuments.add(id)
  }
  function persist(project: Project) {
    status.value = 'saving'
    const snapshot = JSON.parse(JSON.stringify(project)) as Project
    const task = queue.catch(() => {}).then(() => projectsRepository.save(snapshot)); queue = task
    return task.then(() => { status.value = 'saved' }).catch(() => { status.value = 'error'; throw new Error('暂存失败，请重试') })
  }
  async function create(title: string, data: Partial<Project> = {}) {
    const auth = useAuthStore(), token = auth.token
    const name = title.trim() || '未命名项目'
    // 上传结果已经有后端 ID 时直接使用；普通新建也由后端分配 ID。
    const id = data.id || await createProject(name, data.summary || '', data.tags || [], token)
    if (auth.token !== token) throw new Error('登录状态已变化，请重试')
    const now = Date.now(), p: Project = { owner: auth.username, title: name, summary: '', tags: [], content: '<p></p>', createdAt: now, updatedAt: now, ...data, id, serverBacked: true }
    if (!data.id && data.content !== undefined) loadedDocuments.add(id)
    await persist(p); items.value.push(p); return p
  }
  function update(id: string, data: Partial<Pick<Project, 'title' | 'content' | 'summary' | 'tags'>>) { const p = items.value.find(p => p.id === id); if (p) Object.assign(p, data, { updatedAt: Date.now() }) }
  async function save(id: string) { const p = items.value.find(p => p.id === id); if (p) await persist(p) }
  async function remove(id: string) { await queue.catch(() => {}); const p = items.value.find(p => p.id === id); if (p) { await projectsRepository.remove(p); items.value = items.value.filter(p => p.id !== id) } }
  function clear() { items.value = []; loadedOwner.value = ''; loadedDocuments.clear() }
  return { items, sorted, loadedOwner, loading, status, load, open, create, update, save, remove, clear }
})
