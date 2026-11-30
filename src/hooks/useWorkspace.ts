import { computed, inject, onMounted, provide, reactive, ref, watch } from 'vue'
import type { InjectionKey } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import { useProjectsStore } from '../stores/projects'
import { useUiStore } from '../stores/ui'
import { useImportStore } from '../stores/import'
import { errorMessage } from '../utils/format'
import { useProjectOrder } from './useProjectOrder'
import { useProjectTree } from './useProjectTree'
const workspaceKey: InjectionKey<ReturnType<typeof useWorkspace>> = Symbol('workspace')
export function useWorkspace() {
  const route = useRoute(), router = useRouter(), auth = useAuthStore(), projects = useProjectsStore(), ui = useUiStore()
  const selected = ref(''), menu = ref(''), error = ref(''), busy = ref(false), mobileOpen = ref(false)
  const managing = ref(false), checkedIds = ref<string[]>([]), batchConfirm = ref(false)
  const order = useProjectOrder(managing, busy, error)
  const tree = useProjectTree(order.orderRows, computed(() => String(route.params.id || '')), managing)
  const batchTargets = ref<{ id: string; title: string }[]>([])
  const allChecked = computed(() => projects.items.length > 0 && checkedIds.value.length === projects.items.length)
  const someChecked = computed(() => checkedIds.value.length > 0 && !allChecked.value)
  watch(() => projects.items.map(p => p.id), ids => { checkedIds.value = checkedIds.value.filter(id => ids.includes(id)) })
  function toggleManaging() {
    if (busy.value) return
    if (managing.value && order.orderDirty.value && !window.confirm('排序尚未保存，确定放弃本次调整？')) return
    managing.value = !managing.value; checkedIds.value = []; menu.value = ''; error.value = ''
  }
  function toggleChecked(id: string) {
    if (busy.value || order.orderClicksBlocked()) return
    checkedIds.value = checkedIds.value.includes(id) ? checkedIds.value.filter(value => value !== id) : [...checkedIds.value, id]
  }
  function toggleAll() { if (!busy.value) checkedIds.value = allChecked.value ? [] : projects.items.map(p => p.id) }
  function requestBatchDelete() {
    if (busy.value || !checkedIds.value.length) return
    batchTargets.value = projects.items.filter(p => checkedIds.value.includes(p.id)).map(p => ({ id: p.id, title: p.title }))
    batchConfirm.value = true; error.value = ''
  }
  function closeBatchDelete() { if (!busy.value) batchConfirm.value = false }
  async function confirmBatchDelete() {
    if (busy.value || !batchTargets.value.length) return
    busy.value = true; error.value = ''
    const token = auth.token, ids = batchTargets.value.map(p => p.id), currentId = String(route.params.id || '')
    try {
      const count = await projects.batchRemove(ids)
      if (auth.token !== token) return
      checkedIds.value = []; managing.value = false; batchConfirm.value = false
      ui.notify(`已删除 ${count} 篇笔记`)
    } catch (e) {
      if (auth.token !== token) return
      checkedIds.value = ids.filter(id => projects.items.some(p => p.id === id))
      batchConfirm.value = false; error.value = errorMessage(e)
    } finally {
      if (auth.token === token && projects.deletedIds.includes(currentId)) await router.replace('/workspace')
      busy.value = false
    }
  }
  const dialog = reactive({ mode: '' as '' | 'create' | 'rename' | 'delete', id: '', name: '' })
  const deleteHasChildren = computed(() => dialog.mode === 'delete' && projects.items.some(p => p.parentId === dialog.id))
  const batchDeleteHasChildren = computed(() => {
    const ids = new Set(batchTargets.value.map(p => p.id))
    return projects.items.some(p => p.parentId && ids.has(p.parentId))
  })
  const active = computed(() => projects.items.find(p => p.id === route.params.id))
  const greeting = computed(() => { const h = new Date().getHours(); return h < 12 ? '上午好' : h < 18 ? '下午好' : '晚上好' })
  watch(() => auth.token, token => { if (!token) { projects.clear(); useImportStore().clear(); void router.replace('/auth/login') } })
  onMounted(async () => { try { await projects.load() } catch (e) { error.value = errorMessage(e) } })
  function openProject(id: string) { if (busy.value) return; mobileOpen.value = false; menu.value = ''; router.push('/workspace/project/' + id) }
  function openDialog(mode: 'create' | 'rename' | 'delete', id = '') { dialog.mode = mode; dialog.id = id; dialog.name = projects.items.find(p => p.id === id)?.title || ''; menu.value = ''; error.value = '' }
  function closeDialog() { if (!busy.value) dialog.mode = '' }
  async function confirmDialog() {
    if (busy.value) return
    error.value = ''; busy.value = true
    try {
      if (dialog.mode !== 'delete' && !dialog.name.trim()) throw new Error('项目名称不能为空')
      if (dialog.mode === 'create') { const p = await projects.create(dialog.name); mobileOpen.value = false; await router.push('/workspace/project/' + p.id); ui.notify('项目已创建') }
      if (dialog.mode === 'rename') { await projects.rename(dialog.id, dialog.name.trim()); ui.notify('项目名称已更新') }
      if (dialog.mode === 'delete') {
        const id = dialog.id, currentId = String(route.params.id || '')
        try { await projects.remove(id) }
        finally { if ((currentId === id && projects.deletedId === id) || projects.deletedIds.includes(currentId)) await router.replace('/workspace') }
        if (selected.value === id) selected.value = ''
        ui.notify('项目已删除')
      }
      dialog.mode = ''
    } catch (e) { error.value = errorMessage(e) } finally { busy.value = false }
  }
  async function logout() {
    auth.signingOut = true
    try { const failure = await router.push('/auth/login'); if (failure) return; projects.clear(); useImportStore().clear(); auth.signOut() }
    finally { auth.signingOut = false }
  }
  const context = { ...order, ...tree, auth, projects, ui, active, selected, menu, error, busy, mobileOpen, dialog, deleteHasChildren, batchDeleteHasChildren, greeting, managing, checkedIds, allChecked, someChecked, batchConfirm, batchTargets, toggleManaging, toggleChecked, toggleAll, requestBatchDelete, closeBatchDelete, confirmBatchDelete, openProject, openDialog, closeDialog, confirmDialog, logout }
  provide(workspaceKey, context)
  return context
}
export function useWorkspaceActions() { const context = inject(workspaceKey); if (!context) throw new Error('工作区尚未初始化'); return context }
