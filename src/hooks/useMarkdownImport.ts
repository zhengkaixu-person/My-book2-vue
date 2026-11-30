import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useImportStore } from '../stores/import'
import { useProjectsStore } from '../stores/projects'
import { useAuthStore } from '../stores/auth'
import { useUiStore } from '../stores/ui'
import { uploadMarkdown, uploadMarkdownBatch } from '../services/markdownUpload'
import { errorMessage } from '../utils/format'
export function useMarkdownImport() {
 const importer = useImportStore(), projects = useProjectsStore(), ui = useUiStore(), router = useRouter()
 const error = ref(''), busy = ref(false), dragging = ref(false)
 const canImport = computed(() => !!importer.file)
 async function refreshProjects() {
  projects.loadedOwner = ''
  try { await projects.load(true) }
  catch { error.value = '导入已完成，但项目列表刷新失败，请回首页刷新确认，无需重复导入。' }
 }
 async function chooseFile(event: Event | DragEvent) {
  const files = Array.from(('dataTransfer' in event ? event.dataTransfer?.files : (event.target as HTMLInputElement).files) || [])
  const file = files[0]
  if (!file || busy.value) return
  importer.clear(); error.value = ''; busy.value = true; dragging.value = false
  try {
   if (files.length > 20) throw new Error('每次最多导入20个文件')
   if (files.some(f => !/\.md$/i.test(f.name))) throw new Error('请选择 .md 文件')
   if (files.some(f => f.size === 0 || f.size > 10 * 1024 * 1024)) throw new Error('单个文件不能为空且不能超过10MB')
   if (files.reduce((sum, f) => sum + f.size, 0) > 20 * 1024 * 1024) throw new Error('文件总大小不能超过20MB')
   importer.files = files
   // 仅显示原文，不在前端解析正文、标签、摘要或业务关联。
   importer.draft.raw = await file.text(); importer.draft.filename = file.name; importer.file = file
  } catch (e) { error.value = errorMessage(e) } finally { busy.value = false }
 }
 function preview() { if (importer.file) importer.step = 'preview' }
 async function confirm() {
  if (busy.value || !importer.file || importer.step === 'done' || importer.uncertain) return
  if (importer.files.length > 1) { await confirmBatch(); return }
  busy.value = true; error.value = ''
  try {
   const token = useAuthStore().token, result = await uploadMarkdown(importer.file)
   if (token !== useAuthStore().token) return
   importer.draft.title = result.title; importer.draft.resultId = result.projectId
   importer.step = 'done'; ui.notify('Markdown 已由服务器解析并保存')
   await refreshProjects()
  } catch (e) { error.value = errorMessage(e) } finally { busy.value = false }
 }
 async function confirmBatch(retry = false) {
  if (busy.value || importer.uncertain) return
  const indices = retry ? importer.results.filter(r => !r.success).map(r => r.index) : importer.files.map((_, i) => i)
  if (!indices.length) return
  busy.value = true; error.value = ''
  const token = useAuthStore().token
  try {
   const result = await uploadMarkdownBatch(indices.map(i => importer.files[i]!))
   if (token !== useAuthStore().token) return
   const previous = new Map(importer.results.map(r => [r.index, r]))
   result.results.forEach(item => { const index = indices[item.index]!; previous.set(index, { ...item, index }) })
   importer.results = [...previous.values()].sort((a, b) => a.index - b.index)
   importer.step = 'done'
   ui.notify(`本次导入成功 ${result.successCount} 篇，失败 ${result.failedCount} 篇`)
   if (result.successCount > 0) await refreshProjects()
  } catch (e) {
   importer.uncertain = true
   error.value = errorMessage(e) + '；导入结果暂无法确认，请先回首页核对列表，避免重复导入。'
  } finally { busy.value = false }
 }
 async function openBatchResult(id: string | null) { if (id) await router.push('/workspace/project/' + id) }
 async function openResult() { await router.push('/workspace/project/' + importer.draft.resultId) }
 function downloadOriginal() {
  if (!importer.file) return
  const url = URL.createObjectURL(importer.file), a = document.createElement('a')
  a.href = url; a.download = importer.file.name; a.click(); URL.revokeObjectURL(url)
 }
 return { importer, error, busy, dragging, canImport, chooseFile, preview, confirm, confirmBatch, openBatchResult, openResult, downloadOriginal }
}
