import { computed, inject, onMounted, provide, reactive, ref, watch } from 'vue'
import type { InjectionKey } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import { useProjectsStore } from '../stores/projects'
import { useUiStore } from '../stores/ui'
import { useImportStore } from '../stores/import'
import { errorMessage } from '../utils/format'
import { sampleContent } from '../utils/sample'
const workspaceKey: InjectionKey<ReturnType<typeof useWorkspace>> = Symbol('workspace')
export function useWorkspace() {
  const route = useRoute(), router = useRouter(), auth = useAuthStore(), projects = useProjectsStore(), ui = useUiStore()
  const selected = ref(''), menu = ref(''), error = ref(''), busy = ref(false), mobileOpen = ref(false)
  const dialog = reactive({ mode: '' as '' | 'create' | 'rename' | 'delete', id: '', name: '' })
  const active = computed(() => projects.items.find(p => p.id === route.params.id))
  const greeting = computed(() => { const h = new Date().getHours(); return h < 12 ? '上午好' : h < 18 ? '下午好' : '晚上好' })
  watch(() => auth.token, token => { if (!token) { projects.clear(); useImportStore().clear(); void router.replace('/auth/login') } })
  onMounted(async () => { try { await projects.load() } catch (e) { error.value = errorMessage(e) } })
  function openProject(id: string) { mobileOpen.value = false; menu.value = ''; router.push('/workspace/project/' + id) }
  function openDialog(mode: 'create' | 'rename' | 'delete', id = '') { dialog.mode = mode; dialog.id = id; dialog.name = projects.items.find(p => p.id === id)?.title || ''; menu.value = ''; error.value = '' }
  function closeDialog() { if (!busy.value) dialog.mode = '' }
  async function confirmDialog() {
    error.value = ''; busy.value = true
    try {
      if (dialog.mode !== 'delete' && !dialog.name.trim()) throw new Error('项目名称不能为空')
      if (dialog.mode === 'create') { const p = await projects.create(dialog.name); openProject(p.id); ui.notify('项目已创建') }
      if (dialog.mode === 'rename') { projects.update(dialog.id, { title: dialog.name.trim() }); await projects.save(dialog.id); ui.notify('项目名称已更新') }
      if (dialog.mode === 'delete') { await projects.remove(dialog.id); if (route.params.id === dialog.id) await router.push('/workspace'); ui.notify('项目已删除') }
      dialog.mode = ''
    } catch (e) { error.value = errorMessage(e) } finally { busy.value = false }
  }
  async function logout() { const failure = await router.push('/auth/login'); if (failure) return; projects.clear(); useImportStore().clear(); auth.signOut() }
  async function loadSamples() {
    busy.value = true
    try {
      const mysql = await projects.create('MySQL 学习笔记', { summary: '索引、事务与查询优化', content: '<h2>索引，让查询更高效</h2><p>记录 B+ 树索引、联合索引与最左前缀规则。</p><h2>事务</h2><p>原子性、一致性、隔离性、持久性。</p>' })
      const p = await projects.create('产品设计笔记', { summary: '梳理笔记网站的产品功能与交互思路', tags: ['产品设计'], content: sampleContent(mysql.id) })
      await projects.create('灵感收集', { summary: '把偶然遇见的想法留在这里', content: '<h2>今天的新想法</h2><p>从一条想法开始，慢慢建立自己的知识体系。</p>' })
      await projects.create('阅读与思考', { summary: '在阅读中，看见新的可能', content: '<h2>读书笔记</h2><p>记下触动你的句子，也记下自己的思考。</p>' })
      openProject(p.id)
    } catch (e) { ui.notify(errorMessage(e)) } finally { busy.value = false }
  }
  const context = { auth, projects, ui, active, selected, menu, error, busy, mobileOpen, dialog, greeting, openProject, openDialog, closeDialog, confirmDialog, logout, loadSamples }
  provide(workspaceKey, context)
  return context
}
export function useWorkspaceActions() { const context = inject(workspaceKey); if (!context) throw new Error('工作区尚未初始化'); return context }
