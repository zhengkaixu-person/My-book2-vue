import { computed, onBeforeUnmount, onMounted, reactive, ref, watch, toRaw } from 'vue'
import { useRoute, useRouter, onBeforeRouteLeave, onBeforeRouteUpdate } from 'vue-router'
import { useEditor } from '@tiptap/vue-3'
import StarterKit from '@tiptap/starter-kit'
import Image from '@tiptap/extension-image'
import { TableKit } from '@tiptap/extension-table'
import { MindMapExtension } from '../editor/mindmap'
import { PersonalTerms } from '../editor/personalTerms'
import { NoteReferences, noteReferencesKey } from '../editor/noteReferences'
import { useNoteLinksStore } from '../stores/noteLinks'
import { createNoteLink } from '../services/noteLinks'
import { projectHierarchy } from '../utils/projectTree'
import { useProjectsStore } from '../stores/projects'
import { useUiStore } from '../stores/ui'
import { errorMessage } from '../utils/format'
import { createNodeId } from '../utils/nodeId'
import { useAuthStore } from '../stores/auth'
import { saveProjectDocument } from '../services/projects'
import { ApiError } from '../services/http'
const ResizableImage = Image.extend({ addAttributes() { return { ...this.parent?.(), width: { default: '100%', renderHTML: attrs => ({ width: attrs.width }) } } } })
export function useNoteEditor() {
  const route = useRoute(), router = useRouter(), store = useProjectsStore(), ui = useUiStore()
  const id = String(route.params.id), project = computed(() => store.items.find(p => p.id === id))
  const noteLinks = useNoteLinksStore()
  const deletingCurrent = computed(() => {
    const deleting = new Set([store.deletingId, ...store.bulkDeletingIds])
    const parents = projectHierarchy(store.items).parents
    let current: string | null = id
    while (current) {
      if (deleting.has(current)) return true
      current = parents.get(current) ?? null
    }
    return false
  })
  const parentProject = computed(() => {
    const parentId = projectHierarchy(store.items).parents.get(id)
    if (parentId) return store.items.find(p => p.id === parentId)
    const source = typeof route.query.from === 'string' ? route.query.from : ''
    return noteLinks.bySource[source]?.some(link => link.projectId === id) ? store.items.find(p => p.id === source) : undefined
  })
  const childModal = ref(false), childText = ref(''), childBusy = ref(false), childError = ref('')
  const childTitle = computed(() => childText.value)
  const linkSubmitted = ref(false)
  let previousTargets = new Set<string>()
  const createdChildId = ref(''), childUnknown = ref(false)
  let childRange = { from: 0, to: 0 }
  const childStage = ref('')
  const linkModal = ref(false), query = ref(''), targetId = ref(''), selectedText = ref(''), imageModal = ref(false), imageData = ref(''), imageError = ref(''), imageBusy = ref(false)
  const context = reactive({ open: false, x: 0, y: 0, linked: false })
  const range = ref({ from: 0, to: 0 }), isEdit = ref(false)
  const dirty = isEdit
  let userInteracted = false, hydrating = true
  function onUserInteraction(event: Event) {
    if (event.isTrusted && !hydrating) userInteracted = true
  }
  const saving = ref(false), saveError = ref('')
  let timer: ReturnType<typeof setTimeout> | undefined, revision = 0, lastEdit = 0, disposed = false
  let pending: Promise<boolean> | undefined
  function scheduleSave() {
    clearTimeout(timer)
    if (!isEdit.value || hydrating || disposed || deletingCurrent.value || store.deletedIds.includes(id)) return
    timer = setTimeout(() => { void saveNow(true) }, Math.max(0, lastEdit + 5000 - Date.now()))
  }
  const linkProjects = computed(() => store.sorted.filter(p => p.id !== id && p.title.toLowerCase().includes(query.value.toLowerCase())))
  const editor = useEditor({
    extensions: [StarterKit.configure({ link: { openOnClick: false } }), ResizableImage.configure({ allowBase64: true }), TableKit, MindMapExtension, PersonalTerms, NoteReferences],
    content: project.value?.content || '<p></p>',
    onCreate({ editor: instance }) {
      // 服务端正文回填属于初始化，不能标记编辑或启动自动保存。
      instance.commands.setContent(project.value?.content || '<p></p>', { emitUpdate: false })
      instance.view.dispatch(instance.state.tr.setMeta(noteReferencesKey, noteLinks.bySource[id] ?? []))
      hydrating = false
    },
    editorProps: {
      attributes: { class: 'note-document', 'aria-label': '笔记正文' },
      handleClick(_view, _pos, event) {
        const reference = (event.target as HTMLElement).closest<HTMLElement>('[data-note-reference]')
        if (reference?.dataset.noteReference) { event.preventDefault(); openReferencedNote(reference.dataset.noteReference); return true }
        const anchor = (event.target as HTMLElement).closest('a')
        if (!anchor) return false
        const href = anchor.getAttribute('href') || ''
        if (href.startsWith('/workspace/project/')) { event.preventDefault(); const target = store.items.find(p => '/workspace/project/' + p.id === href); if (target) router.push(href); else ui.notify('关联项目已删除，可以右键重新关联或取消关联'); return true }
        if (/^https?:\/\//i.test(href)) { event.preventDefault(); window.open(href, '_blank', 'noopener,noreferrer'); return true }
        return false
      },
      handleKeyDown(_view, event) {
        const reference = (event.target as HTMLElement).closest<HTMLElement>('[data-note-reference]')
        if (reference?.dataset.noteReference && ['Enter', ' '].includes(event.key)) { event.preventDefault(); openReferencedNote(reference.dataset.noteReference); return true }
        return false
      },
      handlePaste(_view, event) { const file = [...(event.clipboardData?.files || [])].find(f => f.type.startsWith('image/')); if (file) { event.preventDefault(); void pasteImage(file); return true } return false },
    },
    onUpdate({ transaction }) {
      if (hydrating || !userInteracted || !transaction.docChanged) return
      revision++; lastEdit = Date.now(); dirty.value = true; saveError.value = ''
      if (!saving.value) store.status = 'dirty'
      scheduleSave()
    },
  })
  watch([() => editor.value, () => noteLinks.bySource[id]], ([instance, links]) => {
    const raw = instance && toRaw(instance)
    if (raw && !raw.isDestroyed && raw.isInitialized) raw.view.dispatch(raw.state.tr.setMeta(noteReferencesKey, links ?? []))
  }, { immediate: true })
  function openReferencedNote(target: string) {
    if (store.items.some(project => project.id === target)) void router.push({ path: '/workspace/project/' + encodeURIComponent(target), query: { from: id } })
    else ui.notify('关联笔记不存在或已删除，请刷新项目列表确认')
  }
  async function saveNow(automatic = false): Promise<boolean> {
    if (pending) { const ok = await pending; if (!ok) return false }
    if (deletingCurrent.value || store.deletedId === id || store.deletedIds.includes(id)) return false
    if (!isEdit.value || hydrating || disposed) return true
    if (automatic && Date.now() < lastEdit + 5000) { scheduleSave(); return true }
    if (!editor.value || !project.value) return false
    clearTimeout(timer)
    const currentRevision = revision, content = editor.value.getJSON(), token = useAuthStore().token
    const version = project.value.version
    if (version === undefined) { saveError.value = '缺少服务器版本，请重新打开文档'; store.status = 'error'; return false }
    saving.value = true; store.status = 'saving'; saveError.value = ''
    pending = (async () => {
      try {
        const result = await saveProjectDocument(id, content, version, token)
        if (disposed || useAuthStore().token !== token) return false
        if (store.deletedId === id || store.deletedIds.includes(id) || !project.value) return false
        project.value!.version = result.version; project.value!.updatedAt = result.updatedAt
        project.value!.content = result.content
        dirty.value = revision !== currentRevision
        store.status = dirty.value ? 'dirty' : 'saved'
        ui.notify(dirty.value ? '已保存上一版，最新修改将在停止编辑后保存' : '文档已保存到服务器')
        return true
      } catch (e) {
        if (!disposed && useAuthStore().token === token) { saveError.value = errorMessage(e); store.status = 'error'; ui.notify('保存失败：' + saveError.value) }
        return false
      } finally { saving.value = false }
    })()
    const ok = await pending
    pending = undefined
    if (ok && dirty.value && !disposed) scheduleSave()
    return ok
  }
  watch(() => store.loadedOwner, () => { if (project.value && editor.value && !dirty.value) editor.value.commands.setContent(project.value.content, { emitUpdate: false }) })
  watch(deletingCurrent, deleting => { if (deleting) clearTimeout(timer); else if (dirty.value) scheduleSave() }, { flush: 'sync' })
  watch(() => store.deletedIds.includes(id), deleted => {
    if (deleted) { clearTimeout(timer); dirty.value = false; saveError.value = '' }
  }, { flush: 'sync' })
  function beforeUnload(e: BeforeUnloadEvent) { if (dirty.value) { e.preventDefault(); e.returnValue = '' } }
  onMounted(() => {
    void noteLinks.loadSource(id).catch(() => {})
    const source = typeof route.query.from === 'string' ? route.query.from : ''
    if (source && source !== id && store.items.some(p => p.id === source)) void noteLinks.loadSource(source).catch(() => {})
    window.addEventListener('beforeunload', beforeUnload); window.addEventListener('click', hideContext)
  })
  async function beforeNoteNavigation() {
    if (childBusy.value) return false
    if (store.deletedId === id || store.deletedIds.includes(id)) return true
    await saveNow()
    return !dirty.value || window.confirm('修改未能保存到服务器，确定离开并放弃修改？')
  }
  onBeforeRouteLeave(beforeNoteNavigation)
  onBeforeRouteUpdate(beforeNoteNavigation)
  onBeforeUnmount(() => { disposed = true; clearTimeout(timer); window.removeEventListener('beforeunload', beforeUnload); window.removeEventListener('click', hideContext) })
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
  function confirmLink() { if (!targetId.value) return; userInteracted = true; editor.value?.chain().focus().setTextSelection(range.value).setLink({ href: '/workspace/project/' + targetId.value }).run(); linkModal.value = false; ui.notify('项目关联已添加') }
  function unlink() { userInteracted = true; editor.value?.chain().focus().setTextSelection(range.value).unsetLink().run(); context.open = false }
  function openCurrentLink() { const href = editor.value?.getAttributes('link').href; context.open = false; if (store.items.some(p => '/workspace/project/' + p.id === href)) router.push(href); else ui.notify('关联项目已删除') }
  function openChildNote(selection: { text: string; from: number; to: number }) {
    if (!editor.value || selection.from >= selection.to) return
    childRange = { from: selection.from, to: selection.to }
    childText.value = selection.text.trim()
    createdChildId.value = ''; linkSubmitted.value = false; previousTargets = new Set(); childUnknown.value = false
    childError.value = ''; childStage.value = ''; childModal.value = true; context.open = false
  }
  function closeChildNote() {
    if (childBusy.value) return
    if (linkSubmitted.value) ui.notify('创建请求已完成，可从项目列表和关联查询确认子笔记')
    childModal.value = false
  }
  async function addChildNote() {
    if (childBusy.value || childUnknown.value || !editor.value) return
    const title = childTitle.value.trim(), token = useAuthStore().token
    if (!title || [...title].length > 80) { childError.value = '选中的关键词应为1~80个字符，请重新选择'; return }
    childBusy.value = true; childError.value = ''
    try {
      if (!linkSubmitted.value) {
        let inCodeBlock = false
        editor.value.state.doc.nodesBetween(childRange.from, childRange.to, node => { if (node.type.name === 'codeBlock') inCodeBlock = true })
        if (inCodeBlock) throw new Error('代码块内不能添加笔记链接，请选择普通正文')
      }
      childStage.value = '保存当前笔记…'
      if (!await saveNow()) throw new Error('当前笔记尚未保存，请先处理保存错误，再重试')
      if (disposed || useAuthStore().token !== token) return
      if (!linkSubmitted.value) {
        childStage.value = '检查已有笔记关联…'
        const existing = await noteLinks.loadSource(id, true)
        const matching = existing.filter(link => link.word === title && store.items.some(project => project.id === link.projectId))
        if (matching.length > 1) throw new Error('该关键词对应多篇笔记，请先确认后端关联，避免跳转到错误目标')
        if (matching.length === 1) {
          createdChildId.value = matching[0]!.projectId
          childBusy.value = false
          const failure = await router.push({ path: '/workspace/project/' + createdChildId.value, query: { from: id } })
          if (failure) throw new Error('跳转未完成，请重试')
          childModal.value = false; return
        }
        previousTargets = new Set(existing.map(link => link.projectId))
        childStage.value = '创建子笔记…'
        try { await createNoteLink(id, title, token); linkSubmitted.value = true }
        catch (e) {
          if (!(e instanceof ApiError) || e.status >= 500) childUnknown.value = true
          throw e
        }
      }
      if (disposed || useAuthStore().token !== token) return
      childStage.value = '读取子笔记与关联…'
      await store.load(true)
      const links = await noteLinks.loadSource(id, true)
      if (disposed || useAuthStore().token !== token) return
      const candidates = links.filter(link => link.word === title && !previousTargets.has(link.projectId) && store.items.some(project => project.id === link.projectId))
      if (candidates.length !== 1) throw new Error('创建已提交，但未查询到唯一的子笔记。请确认 getLinks 中 word 是关键词、projectId 是子笔记ID；重试不会重复创建')
      createdChildId.value = candidates[0]!.projectId
      childBusy.value = false
      const failure = await router.push({ path: '/workspace/project/' + encodeURIComponent(createdChildId.value), query: { from: id } })
      if (failure) { childError.value = '子笔记已创建，跳转未完成，请重试'; return }
      childModal.value = false
      ui.notify('已添加子笔记')
    } catch (e) {
      if (!disposed && useAuthStore().token === token) childError.value = errorMessage(e) + (childUnknown.value ? '；创建结果尚未确认，请关闭窗口并刷新项目列表检查，避免重复创建' : '')
    } finally { childBusy.value = false; childStage.value = '' }
  }
  function returnToParent() {
    if (parentProject.value) void router.push('/workspace/project/' + parentProject.value.id)
  }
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
  function insertImage() { if (!imageData.value) return; userInteracted = true; editor.value?.chain().focus().setImage({ src: imageData.value, alt: '笔记图片' }).run(); imageModal.value = false }
  async function pasteImage(file: File) { try { const data = await readImage(file); editor.value?.chain().focus().setImage({ src: data, alt: file.name }).run() } catch (e) { ui.notify(errorMessage(e)) } }
  function addMindMap() { editor.value?.chain().focus().insertContent({ type: 'mindMap', attrs: { tree: { id: createNodeId(), text: '中心主题', children: [{ id: createNodeId(), text: '新的想法', children: [] }] } } }).run() }
  function resizeImage(width: string) { editor.value?.chain().focus().updateAttributes('image', { width }).run() }
  return { editor, project, parentProject, noteLinks, openReferencedNote, reloadNoteReferences: () => noteLinks.loadSource(id, true), childModal, childTitle, childText, childBusy, childError, childUnknown, childStage, createdChildId, linkSubmitted, openChildNote, closeChildNote, addChildNote, returnToParent, store, isEdit, dirty, saving, saveError, saveNow, onUserInteraction, context, linkModal, query, targetId, selectedText, linkProjects, imageModal, imageData, imageError, imageBusy, onContextMenu, hideContext, openLink, confirmLink, unlink, openCurrentLink, openImage, chooseImage, insertImage, addMindMap, resizeImage }
}
