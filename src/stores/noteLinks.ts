import { ref } from 'vue'
import { defineStore } from 'pinia'
import { useAuthStore } from './auth'
import { getNoteLinks, type NoteLink } from '../services/noteLinks'

export const useNoteLinksStore = defineStore('noteLinks', () => {
 const bySource = ref<Record<string, NoteLink[]>>({}), errors = ref<Record<string, string>>({})
 let ownerToken = '', generation = 0
 const pending = new Map<string, Promise<NoteLink[]>>()
 function clear() { generation++; bySource.value = {}; errors.value = {}; ownerToken = ''; pending.clear() }
 async function loadSource(projectId: string, force = false): Promise<NoteLink[]> {
  const token = useAuthStore().token
  if (ownerToken !== token) { clear(); ownerToken = token }
  if (!force && bySource.value[projectId]) return bySource.value[projectId]!
  if (pending.has(projectId)) return pending.get(projectId)!
  const taskGeneration = generation
  const task = (async () => {
   try {
    const data = await getNoteLinks(projectId, token)
    if (taskGeneration !== generation || useAuthStore().token !== token) throw new Error('登录状态已变化，请重试')
    bySource.value = { ...bySource.value, [projectId]: data }
    const next = { ...errors.value }; delete next[projectId]; errors.value = next
    return data
   } catch (e) {
    if (taskGeneration === generation && useAuthStore().token === token) errors.value = { ...errors.value, [projectId]: e instanceof Error ? e.message : '笔记关联加载失败' }
    throw e
   } finally { if (taskGeneration === generation) pending.delete(projectId) }
  })()
  pending.set(projectId, task)
  return task
 }
 return { bySource, errors, loadSource, clear }
})
