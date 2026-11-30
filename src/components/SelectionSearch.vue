<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import type { Editor } from '@tiptap/vue-3'
import { Search, FilePlus2 } from 'lucide-vue-next'
import type { UserTerm } from '../services/terms'

const props = withDefaults(defineProps<{ editor: Editor; terms?: UserTerm[]; loading?: boolean; error?: string }>(), { terms: () => [], loading: false, error: '' })
const emit = defineEmits<{ define: [term: string]; retry: []; addNote: [selection: { text: string; from: number; to: number }] }>()
const text = ref(''), visible = ref(false), bubble = ref<HTMLElement>()
const position = reactive({ left: 0, top: 0 })
const url = computed(() => 'https://www.baidu.com/s?wd=' + encodeURIComponent(text.value))
const defined = computed(() => props.terms.some(t => t.term === text.value))
function define() { emit('define', text.value); dismiss() }
function addNote() {
  if (props.editor.isDestroyed) return
  const selection = window.getSelection()
  if (!selection?.rangeCount) return
  const range = selection.getRangeAt(0)
  const root = props.editor.view.dom
  if (!root.contains(range.startContainer) || !root.contains(range.endContainer)) return
  emit('addNote', { text: text.value, from: props.editor.view.posAtDOM(range.startContainer, range.startOffset), to: props.editor.view.posAtDOM(range.endContainer, range.endOffset) })
  dismiss()
}
let frame = 0, dismissed = false
function hide() { visible.value = false }
function dismiss() { dismissed = true; cancelAnimationFrame(frame); hide() }
function update() {
  if (dismissed || props.editor.isDestroyed) return hide()
  const selection = window.getSelection(), root = props.editor.view.dom
  if (!selection || selection.isCollapsed || !selection.rangeCount) return hide()
  const range = selection.getRangeAt(0)
  if (!root.contains(range.startContainer) || !root.contains(range.endContainer)) return hide()
  const value = selection.toString().trim()
  if (!value) return hide()
  const bounds = range.getBoundingClientRect()
  if (!bounds.width && !bounds.height) return hide()
  text.value = value
  const width = Math.min(340, window.innerWidth - 16)
  position.left = Math.max(8, Math.min(bounds.left + bounds.width / 2 - width / 2, window.innerWidth - width - 8))
  const height = window.innerWidth < 348 ? 80 : 44
  position.top = Math.max(8, Math.min(bounds.top >= height + 8 ? bounds.top - height - 8 : bounds.bottom + 8, window.innerHeight - height - 8))
  visible.value = true
}
function schedule() { cancelAnimationFrame(frame); frame = requestAnimationFrame(update) }
function outside(event: PointerEvent) {
  if (!bubble.value?.contains(event.target as Node)) { dismissed = false; hide() }
}
function keydown(event: KeyboardEvent) {
  if (event.key === 'Escape') dismiss()
  else if (event.shiftKey || (event.ctrlKey && event.key.toLowerCase() === 'a')) { dismissed = false; schedule() }
}
onMounted(() => {
  document.addEventListener('selectionchange', schedule)
  document.addEventListener('pointerup', schedule)
  document.addEventListener('pointerdown', outside)
  document.addEventListener('keydown', keydown)
  window.addEventListener('scroll', schedule, true)
  window.addEventListener('resize', schedule)
})
onBeforeUnmount(() => {
  cancelAnimationFrame(frame)
  document.removeEventListener('selectionchange', schedule)
  document.removeEventListener('pointerup', schedule)
  document.removeEventListener('pointerdown', outside)
  document.removeEventListener('keydown', keydown)
  window.removeEventListener('scroll', schedule, true)
  window.removeEventListener('resize', schedule)
})
</script>

<template>
  <Teleport to="body">
    <div v-if="visible" ref="bubble" class="selection-search" :style="{ left: position.left + 'px', top: position.top + 'px' }">
      <span v-if="loading" class="term-status">正在加载个人词典…</span>
      <button v-else-if="error" @mousedown.prevent @click="emit('retry')">词典加载失败，重试</button>
      <template v-else>
      <a v-if="!defined" :href="url" target="_blank" rel="noopener noreferrer" @mousedown.prevent @click="dismiss">
        <Search :size="15" aria-hidden="true" />百度一下
      </a>
      <button :disabled="[...text].length > 100" :title="[...text].length > 100 ? '词条最多100个字符' : ''" @mousedown.prevent @click="define">{{ defined ? '查看 / 编辑定义' : '添加定义' }}</button>
      </template>
      <button class="add-note-action" @mousedown.prevent @click="addNote"><FilePlus2 :size="15" aria-hidden="true" />添加笔记</button>
    </div>
  </Teleport>
</template>

<style scoped>
.selection-search { display:flex; flex-wrap:wrap; max-width:calc(100vw - 16px); width:340px; position: fixed; z-index: 90; padding: 4px; border: 1px solid #dce5df; border-radius: 10px; background: #fff; box-shadow: 0 5px 20px #203c3026; }
.selection-search a,.selection-search button { display: flex; align-items: center; justify-content: center; gap: 7px; min-width: 100px; padding:0 7px; min-height: 34px; border-radius: 6px; color: #345f52; text-decoration: none; font-size: 13px; font-weight: 600; }
.selection-search button:hover{background:#edf5f0}.selection-search button:disabled{opacity:.4}.term-status{padding:8px;color:#829087;font-size:12px}
.selection-search a:hover, .selection-search a:focus-visible { background: #edf5f0; outline-offset: 2px; }
.selection-search .add-note-action{min-width:100px;margin-left:auto;background:#edf4ef}
</style>
