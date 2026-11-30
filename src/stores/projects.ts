import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { useAuthStore } from './auth'
import { listProjects, getProjectDocument, createProject, renameProject, deleteProject, batchDeleteProjects, orderProjects } from '../services/projects'
import type { Project, SaveStatus } from '../types'
import type { ProjectSummary } from '../services/projects'
import { visibleProjectRows } from '../utils/projectTree'

function projectTimes(project: ProjectSummary, current?: Project) {
 const parse = (value: string | null | undefined, fallback: number) => {
  if (value == null) return fallback
  const time = Date.parse(value)
  return Number.isFinite(time) ? time : 0
 }
 return { createdAt: parse(project.createdAt, current?.createdAt ?? 0), updatedAt: parse(project.updatedAt, current?.updatedAt ?? 0) }
}
// 仅用于渲染服务端响应，不提供本地笔记仓库或模拟保存。
export const useProjectsStore = defineStore('projects', () => {
 const items = ref<Project[]>([]), loadedOwner = ref(''), loading = ref(false), loadError = ref('')
 const status = ref<SaveStatus>('loaded'), sorted = computed(() => items.value)
 const deletingId = ref(''), deletedId = ref('')
 const bulkDeletingIds = ref<string[]>([]), deletedIds = ref<string[]>([])
 async function load(force = false) {
  const auth = useAuthStore(), owner = auth.username, token = auth.token
  if (!force && loadedOwner.value === owner) return
  loading.value = true; loadError.value = ''
  try {
   const remote = await listProjects(token)
   if (auth.token !== token) throw new Error('登录状态已变化，请重试')
   items.value = remote.map(p => {
    const current = items.value.find(item => item.id === p.id)
    if (current) { Object.assign(current, { title: p.title, summary: p.summary, tags: p.tags, parentId: p.parentId ?? null, ...projectTimes(p, current) }); return current }
    return { ...p, owner, content: { type: 'doc', content: [] }, ...projectTimes(p) }
   })
   loadedOwner.value = owner
  } catch (e) { loadError.value = e instanceof Error ? e.message : '列表加载失败'; throw e }
  finally { loading.value = false }
 }
 async function open(id: string) {
  await load()
  const token = useAuthStore().token, p = items.value.find(p => p.id === id)
  if (!p) throw new Error('项目不存在或不属于当前账号')
  const d = await getProjectDocument(id, token)
  if (useAuthStore().token !== token) throw new Error('登录状态已变化，请重试')
  p.content = d.content; p.version = d.version; p.updatedAt = d.updatedAt; status.value = 'loaded'
 }
 async function create(title: string) {
  const token = useAuthStore().token, id = await createProject(title, '', [], token)
  if (useAuthStore().token !== token) throw new Error('登录状态已变化，请重试')
  await load(true); return { id }
 }
 async function saveOrder(ids: string[]) {
  const token = useAuthStore().token
  await orderProjects(ids, token)
  let remote
  try { remote = await listProjects(token) }
  catch { throw new Error('排序已提交，但列表刷新失败，请刷新确认') }
  if (useAuthStore().token !== token) throw new Error('登录状态已变化，请重试')
  items.value = remote.map(p => {
   const current = items.value.find(item => item.id === p.id)
   if (current) { Object.assign(current, { title: p.title, summary: p.summary, tags: p.tags, parentId: p.parentId ?? null, ...projectTimes(p, current) }); return current }
   return { ...p, owner: useAuthStore().username, content: { type: 'doc', content: [] }, ...projectTimes(p) }
  })
  const expected = ids.map(id => items.value.find(p => p.id === id)).filter((p): p is Project => !!p)
  const treeOrder = (list: { id: string; parentId?: string | null }[]) => visibleProjectRows(list, new Set(), true).map(row => row.project.id).join(',')
  if (expected.length !== remote.length || treeOrder(expected) !== treeOrder(remote)) throw new Error('排序已提交，但服务器列表顺序与提交不一致，请检查后端排序查询或项目是否发生变化')
 }
 async function rename(id: string, newName: string) {
  const token = useAuthStore().token
  const previousTitle = items.value.find(p => p.id === id)?.title
  await renameProject(id, newName, token)
  let remote
  try { remote = await listProjects(token) }
  catch { throw new Error('重命名已提交，但列表刷新失败，请刷新页面确认') }
  if (useAuthStore().token !== token) throw new Error('登录状态已变化，请重试')
  const renamed = remote.find(p => p.id === id)
  if (!renamed || (newName !== previousTitle && renamed.title === previousTitle)) {
   throw new Error('后端返回成功，但查询到的项目名称尚未更新，请检查重命名接口')
  }
  // 更新列表元信息，不替换编辑器引用的对象或正文，避免影响正在输入的内容。
  items.value = remote.map(p => {
   const current = items.value.find(item => item.id === p.id)
   if (current) { Object.assign(current, { title: p.title, summary: p.summary, tags: p.tags, parentId: p.parentId ?? null, ...projectTimes(p, current) }); return current }
   return { ...p, owner: useAuthStore().username, content: { type: 'doc', content: [] }, ...projectTimes(p) }
  })
 }
 async function remove(id: string) {
  const token = useAuthStore().token
  const beforeIds = items.value.map(p => p.id)
  deletingId.value = id
  try {
   await deleteProject(id, token)
   if (useAuthStore().token !== token) throw new Error('登录状态已变化，请重试')
   deletedId.value = id
   let remote
   try { remote = await listProjects(token) }
   catch { throw new Error('删除已提交，但列表刷新失败，请刷新页面确认') }
   if (useAuthStore().token !== token) throw new Error('登录状态已变化，请重试')
   if (remote.some(p => p.id === id)) { deletedId.value = ''; throw new Error('后端返回成功，但列表中仍存在该项目，请检查删除接口') }
   const remainingIds = new Set(remote.map(p => p.id))
   deletedIds.value = [...new Set([...deletedIds.value, ...beforeIds.filter(value => !remainingIds.has(value))])]
   items.value = remote.map(p => {
    const current = items.value.find(item => item.id === p.id)
    if (current) { Object.assign(current, { title: p.title, summary: p.summary, tags: p.tags, parentId: p.parentId ?? null, ...projectTimes(p, current) }); return current }
    return { ...p, owner: useAuthStore().username, content: { type: 'doc', content: [] }, ...projectTimes(p) }
   })
  } finally { deletingId.value = '' }
 }
 async function batchRemove(ids: string[]) {
  const token = useAuthStore().token
  const beforeIds = items.value.map(p => p.id)
  bulkDeletingIds.value = [...ids]; deletedIds.value = []
  try {
   let failure: unknown
   try { await batchDeleteProjects(ids, token) } catch (e) { failure = e }
   if (useAuthStore().token !== token) throw new Error('登录状态已变化，请重试')
   let remote
   try { remote = await listProjects(token) }
   catch { throw new Error('批量删除结果暂无法确认，请刷新列表后检查，避免重复提交') }
   if (useAuthStore().token !== token) throw new Error('登录状态已变化，请重试')
   const remainingIds = new Set(remote.map(p => p.id))
   deletedIds.value = beforeIds.filter(id => !remainingIds.has(id))
   items.value = remote.map(p => {
    const current = items.value.find(item => item.id === p.id)
    if (current) { Object.assign(current, { title: p.title, summary: p.summary, tags: p.tags, parentId: p.parentId ?? null, ...projectTimes(p, current) }); return current }
    return { ...p, owner: useAuthStore().username, content: { type: 'doc', content: [] }, ...projectTimes(p) }
   })
   const remaining = ids.filter(id => remainingIds.has(id)).length
   if (failure || remaining) throw new Error(`${failure instanceof Error ? failure.message : '部分项目未删除'}；已确认删除所选 ${ids.length - remaining} 篇，剩余 ${remaining} 篇`)
   return deletedIds.value.length
  } finally { bulkDeletingIds.value = [] }
 }
 function clear() { items.value = []; loadedOwner.value = ''; loadError.value = ''; status.value = 'loaded'; deletingId.value = ''; deletedId.value = ''; bulkDeletingIds.value = []; deletedIds.value = [] }
 return { items, sorted, loadedOwner, loading, status, loadError, deletingId, deletedId, bulkDeletingIds, deletedIds, load, open, create, rename, remove, batchRemove, saveOrder, clear }
})
