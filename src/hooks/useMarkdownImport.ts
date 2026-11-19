import { computed, onMounted, ref } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { generateJSON } from '@tiptap/core'
import StarterKit from '@tiptap/starter-kit'
import Image from '@tiptap/extension-image'
import { TableKit } from '@tiptap/extension-table'
import { MindMapExtension } from '../editor/mindmap'
import { useImportStore } from '../stores/import'
import { useProjectsStore } from '../stores/projects'
import { useUiStore } from '../stores/ui'
import { parseMarkdown } from '../services/markdown'
import { errorMessage } from '../utils/format'
const extensions = () => [StarterKit, Image.configure({ allowBase64: true }), TableKit, MindMapExtension]
export function useMarkdownImport() {
  const importer = useImportStore(), projects = useProjectsStore(), ui = useUiStore(), router = useRouter(), route = useRoute()
  const error = ref(''), busy = ref(false), dragging = ref(false)
  const canImport = computed(() => !!importer.draft.title.trim() && (importer.draft.mode === 'new' || !!importer.draft.target))
  onMounted(() => { if (route.query.target) { importer.draft.target = String(route.query.target); importer.draft.mode = 'append' } })
  async function chooseFile(event: Event | DragEvent) {
    const file = 'dataTransfer' in event ? event.dataTransfer?.files[0] : (event.target as HTMLInputElement).files?.[0]
    if (!file) return
    error.value = ''; busy.value = true; dragging.value = false
    try {
      if (!/\.md$/i.test(file.name)) throw new Error('请选择 .md 文件')
      if (file.size > 5 * 1024 * 1024) throw new Error('MD 文件不能超过 5 MB')
      const raw = await file.text(), result = parseMarkdown(raw, file.name, projects.items)
      Object.assign(importer.draft, { filename: file.name, raw, title: result.title, summary: result.summary, tags: result.tags.join('，'), html: result.html, warnings: result.warnings, links: result.links })
    } catch (e) { error.value = errorMessage(e) } finally { busy.value = false }
  }
  function preview() { if (importer.draft.raw || importer.draft.filename) importer.step = 'preview'; else error.value = '请先选择一个 MD 文件' }
  async function confirm() {
    error.value = ''; busy.value = true
    try {
      const d = importer.draft
      if (!canImport.value) throw new Error('请填写项目名称并选择导入位置')
      let resultId = ''
      if (d.mode === 'new') {
        const p = await projects.create(d.title, { content: generateJSON(d.html, extensions()), tags: d.tags.split(/[,，]/).map(t => t.trim()).filter(Boolean), summary: d.summary, originalMarkdown: d.raw }); resultId = p.id
      } else {
        const p = projects.items.find(p => p.id === d.target)
        if (!p) throw new Error('目标项目已删除，请重新选择')
        const original = typeof p.content === 'string' ? generateJSON(p.content, extensions()) : p.content
        const imported = generateJSON(d.html, extensions())
        projects.update(p.id, { content: { type: 'doc', content: [...(original.content || []), ...(imported.content || [])] } }); await projects.save(p.id); resultId = p.id
      }
      d.resultId = resultId; importer.step = 'done'; ui.notify('Markdown 导入成功')
    } catch (e) { error.value = errorMessage(e) } finally { busy.value = false }
  }
  function openResult() { const id = importer.draft.resultId; importer.clear(); router.push('/workspace/project/' + id) }
  function downloadOriginal() {
    const url = URL.createObjectURL(new Blob([importer.draft.raw], { type: 'text/markdown;charset=utf-8' })); const a = document.createElement('a'); a.href = url; a.download = importer.draft.filename; a.click(); URL.revokeObjectURL(url)
  }
  return { importer, projects, error, busy, dragging, canImport, chooseFile, preview, confirm, openResult, downloadOriginal }
}
