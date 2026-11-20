import { computed, onMounted, ref } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useImportStore } from '../stores/import'
import { useProjectsStore } from '../stores/projects'
import { useUiStore } from '../stores/ui'
import { parseMarkdown } from '../services/markdown'
import { uploadMarkdown } from '../services/markdownUpload'
import { useAuthStore } from '../stores/auth'
import { errorMessage } from '../utils/format'
export function useMarkdownImport() {
  const importer = useImportStore(), projects = useProjectsStore(), ui = useUiStore(), router = useRouter(), route = useRoute()
  const error = ref(''), busy = ref(false), dragging = ref(false)
  const canImport = computed(() => !!importer.file && importer.draft.mode === 'new')
  onMounted(() => { if (route.query.target) { importer.draft.target = String(route.query.target); importer.draft.mode = 'append' } })
  async function chooseFile(event: Event | DragEvent) {
    const file = 'dataTransfer' in event ? event.dataTransfer?.files[0] : (event.target as HTMLInputElement).files?.[0]
    if (!file) return
    if (busy.value) return
    error.value = ''; busy.value = true; dragging.value = false
    importer.file = null
    importer.draft.filename = ''
    try {
      if (!/\.md$/i.test(file.name)) throw new Error('请选择 .md 文件')
      if (!file.size) throw new Error('请选择非空的 MD 文件')
      if (file.size > 10 * 1024 * 1024) throw new Error('MD 文件不能超过 10 MB')
      const raw = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer()), result = parseMarkdown(raw, file.name, projects.items)
      Object.assign(importer.draft, { filename: file.name, raw, title: result.title, summary: result.summary, tags: result.tags.join('，'), html: result.html, warnings: result.warnings, links: result.links })
      importer.file = file
    } catch (e) { error.value = errorMessage(e) } finally { busy.value = false }
  }
  function preview() { if (importer.draft.raw || importer.draft.filename) importer.step = 'preview'; else error.value = '请先选择一个 MD 文件' }
  async function confirm() {
    if (busy.value || importer.step === 'done') return
    error.value = ''; busy.value = true
    try {
      const d = importer.draft
      if (d.mode !== 'new') throw new Error('追加导入暂未开放，请选择创建新项目')
      if (!canImport.value || !importer.file) throw new Error('请先选择一个 MD 文件')
      const token = useAuthStore().token
      const result = await uploadMarkdown(importer.file)
      if (useAuthStore().token !== token) return
      // 后端已保存正文；这里只登记当前页面的编辑器数据，不再次创建服务端项目。
      await projects.create(result.title, { id: result.projectId, content: result.contentJson, version: result.version, originalMarkdown: d.raw, serverBacked: true })
      d.title = result.title; d.resultId = result.projectId
      importer.step = 'done'; ui.notify('Markdown 已导入并保存')
    } catch (e) { error.value = errorMessage(e) } finally { busy.value = false }
  }
  function openResult() { const id = importer.draft.resultId; importer.clear(); router.push('/workspace/project/' + id) }
  function downloadOriginal() {
    const url = URL.createObjectURL(importer.file || new Blob([importer.draft.raw], { type: 'text/markdown;charset=utf-8' })); const a = document.createElement('a'); a.href = url; a.download = importer.draft.filename; a.click(); URL.revokeObjectURL(url)
  }
  return { importer, projects, error, busy, dragging, canImport, chooseFile, preview, confirm, openResult, downloadOriginal }
}
