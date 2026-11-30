import { computed, ref } from 'vue'
import type { Ref } from 'vue'
import type { Editor } from '@tiptap/vue-3'
import { useNoteLinksStore } from '../stores/noteLinks'
import { useUiStore } from '../stores/ui'

export interface TermOccurrence { text: string; from: number; to: number }
export function useTermNoteAction(sourceId: () => string, term: Ref<string>, occurrence: Ref<TermOccurrence | undefined>, editor: () => Editor) {
  const links = useNoteLinksStore(), ui = useUiStore(), retrying = ref(false)
  // 以当前文章的关键词关联为准，不按全局同名标题猜测目标。
  const matches = computed(() => (links.bySource[sourceId()] ?? []).filter(link => link.word === term.value))
  const hasLinkedNote = computed(() => matches.value.length === 1)
  const error = computed(() => links.errors[sourceId()])
  const ready = computed(() => links.bySource[sourceId()] !== undefined && !error.value)
  const label = computed(() => retrying.value ? '正在读取关联…' : error.value ? '关联加载失败，重试' : !ready.value ? '正在读取关联…' : matches.value.length > 1 ? '关键词对应多篇笔记' : hasLinkedNote.value ? '跳转笔记' : '添加笔记')
  const disabled = computed(() => retrying.value || (!ready.value && !error.value) || matches.value.length > 1)
  async function act(add: (selection: TermOccurrence) => void, open: (id: string) => void) {
    if (disabled.value) return
    if (error.value) {
      retrying.value = true
      try { await links.loadSource(sourceId(), true) } catch { /* Store 保存错误，供按钮重试。 */ }
      finally { retrying.value = false }
      return
    }
    if (hasLinkedNote.value) { open(matches.value[0]!.projectId); return }
    const range = occurrence.value, instance = editor()
    if (!range || instance.isDestroyed || range.text !== term.value || range.to > instance.state.doc.content.size || instance.state.doc.textBetween(range.from, range.to) !== range.text) {
      ui.notify('正文已变化，请重新移到关键词上再添加笔记'); return
    }
    add({ ...range })
  }
  return { noteActionLabel: label, noteActionDisabled: disabled, hasLinkedNote, act }
}
