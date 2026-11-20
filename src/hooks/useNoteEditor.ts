import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter, onBeforeRouteLeave } from 'vue-router'
import { useEditor } from '@tiptap/vue-3'
import StarterKit from '@tiptap/starter-kit'
import Image from '@tiptap/extension-image'
import { TableKit } from '@tiptap/extension-table'
import { MindMapExtension } from '../editor/mindmap'
import { useProjectsStore } from '../stores/projects'
import { useUiStore } from '../stores/ui'
import { errorMessage } from '../utils/format'
import { createNodeId } from '../utils/nodeId'
const ResizableImage = Image.extend({ addAttributes() { return { ...this.parent?.(), width: { default: '100%', renderHTML: attrs => ({ width: attrs.width }) } } } })
export function useNoteEditor() {
  const route = useRoute(), router = useRouter(), store = useProjectsStore(), ui = useUiStore()
  const id = String(route.params.id), project = computed(() => store.items.find(p => p.id === id))
  const linkModal = ref(false), query = ref(''), targetId = ref(''), selectedText = ref(''), imageModal = ref(false), imageData = ref(''), imageError = ref(''), imageBusy = ref(false)
  const context = reactive({ open: false, x: 0, y: 0, linked: false })
  const range = ref({ from: 0, to: 0 }), dirty = ref(false)
  const linkProjects = computed(() => store.sorted.filter(p => p.id !== id && p.title.toLowerCase().includes(query.value.toLowerCase())))
  let timer: ReturnType<typeof setTimeout>, maxTimer: ReturnType<typeof setTimeout> | undefined, revision = 0
  const editor = useEditor({
    extensions: [StarterKit.configure({ link: { openOnClick: false } }), ResizableImage.configure({ allowBase64: true }), TableKit, MindMapExtension],
    content: project.value?.content || '<p></p>',
    editorProps: {
      attributes: { class: 'note-document', 'aria-label': '笔记正文' },
      handleClick(_view, _pos, event) {
        const anchor = (event.target as HTMLElement).closest('a')
        if (!anchor) return false
        const href = anchor.getAttribute('href') || ''
        if (href.startsWith('/workspace/project/')) { event.preventDefault(); const target = store.items.find(p => '/workspace/project/' + p.id === href); if (target) router.push(href); else ui.notify('关联项目已删除，可以右键重新关联或取消关联'); return true }
        if (/^https?:\/\//i.test(href)) { event.preventDefault(); window.open(href, '_blank', 'noopener,noreferrer'); return true }
        return false
      },
      handlePaste(_view, event) { const file = [...(event.clipboardData?.files || [])].find(f => f.type.startsWith('image/')); if (file) { event.preventDefault(); void pasteImage(file); return true } return false },
    },
    onUpdate({ editor: instance }) {
      revision++; store.update(id, { content: instance.getJSON() }); dirty.value = true; store.status = 'saving'
      clearTimeout(timer); timer = setTimeout(() => void flush().catch(e => ui.notify(errorMessage(e))), 900)
      if (!maxTimer) maxTimer = setTimeout(() => void flush().catch(e => ui.notify(errorMessage(e))), 5000)
    },
  })
  watch(() => store.loadedOwner, () => { if (project.value && editor.value && !dirty.value) editor.value.commands.setContent(project.value.content, { emitUpdate: false }) })
  async function flush() {
    clearTimeout(timer); clearTimeout(maxTimer); maxTimer = undefined
    if (!dirty.value) return
    const savedRevision = revision
    await store.save(id)
    if (savedRevision === revision) dirty.value = false
  }
  async function retry() { try { await store.save(id); dirty.value = false; ui.notify('已暂存至当前页面') } catch (e) { ui.notify(errorMessage(e)) } }
  function beforeUnload(e: BeforeUnloadEvent) { if (project.value) { e.preventDefault(); e.returnValue = '' } }
  function visibility() { if (document.hidden) void flush().catch(() => {}) }
  onMounted(() => { window.addEventListener('beforeunload', beforeUnload); document.addEventListener('visibilitychange', visibility); window.addEventListener('click', hideContext) })
  onBeforeRouteLeave(async () => { try { await flush() } catch (e) { ui.notify(errorMessage(e)); return false } })
  onBeforeUnmount(() => { clearTimeout(timer); clearTimeout(maxTimer); window.removeEventListener('beforeunload', beforeUnload); document.removeEventListener('visibilitychange', visibility); window.removeEventListener('click', hideContext) })
  function hideContext() { context.open = false }
  function onContextMenu(e: MouseEvent) {
    const instance = editor.value
    if (!instance) return
    const anchor = (e.target as HTMLElement).closest('a')
    if (anchor) { const pos = instance.view.posAtDOM(anchor, 0); instance.chain().setTextSelection(pos).extendMarkRange('link').run() }
    const { from, to } = instance.state.selection
    if (from === to) return
    e.preventDefault(); range.value = { from, to }; selectedText.value = instance.state.doc.textBetween(from, to)
    const bounds = window.getSelection()?.getRangeAt(0).getBoundingClientRect()
    context.open = true; context.x = Math.max(8, Math.min(Number.isFinite(e.clientX) ? e.clientX : bounds?.left || 16, window.innerWidth - 248)); context.y = Math.max(8, Math.min(Number.isFinite(e.clientY) ? e.clientY : bounds?.bottom || 100, window.innerHeight - 220)); context.linked = instance.isActive('link')
  }
  function openLink() { context.open = false; query.value = ''; targetId.value = ''; linkModal.value = true }
  function confirmLink() { if (!targetId.value) return; editor.value?.chain().focus().setTextSelection(range.value).setLink({ href: '/workspace/project/' + targetId.value }).run(); linkModal.value = false; ui.notify('项目关联已添加') }
  function unlink() { editor.value?.chain().focus().setTextSelection(range.value).unsetLink().run(); context.open = false }
  function openCurrentLink() { const href = editor.value?.getAttributes('link').href; context.open = false; if (store.items.some(p => '/workspace/project/' + p.id === href)) router.push(href); else ui.notify('关联项目已删除') }
  async function readImage(file: File) {
    if (!['image/jpeg','image/png','image/webp'].includes(file.type)) throw new Error('请选择 JPG、PNG 或 WebP 图片')
    if (file.size > 10 * 1024 * 1024) throw new Error('图片大小不能超过 10 MB')
    return new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = () => reject(new Error('图片读取失败')); reader.readAsDataURL(file) })
  }
  function openImage() { imageData.value = ''; imageError.value = ''; imageModal.value = true }
  async function chooseImage(event: Event | DragEvent) {
    const file = 'dataTransfer' in event ? event.dataTransfer?.files[0] : (event.target as HTMLInputElement).files?.[0]
    if (!file) return
    imageBusy.value = true; imageError.value = ''
    try { imageData.value = await readImage(file) } catch (e) { imageError.value = errorMessage(e) } finally { imageBusy.value = false }
  }
  function insertImage() { if (!imageData.value) return; editor.value?.chain().focus().setImage({ src: imageData.value, alt: '笔记图片' }).run(); imageModal.value = false }
  async function pasteImage(file: File) { try { const data = await readImage(file); editor.value?.chain().focus().setImage({ src: data, alt: file.name }).run() } catch (e) { ui.notify(errorMessage(e)) } }
  function addMindMap() { editor.value?.chain().focus().insertContent({ type: 'mindMap', attrs: { tree: { id: createNodeId(), text: '中心主题', children: [{ id: createNodeId(), text: '新的想法', children: [] }] } } }).run() }
  function resizeImage(width: string) { editor.value?.chain().focus().updateAttributes('image', { width }).run() }
  return { editor, project, store, context, linkModal, query, targetId, selectedText, linkProjects, imageModal, imageData, imageError, imageBusy, flush, retry, onContextMenu, hideContext, openLink, confirmLink, unlink, openCurrentLink, openImage, chooseImage, insertImage, addMindMap, resizeImage }
}
