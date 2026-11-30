<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import type { Editor } from '@tiptap/vue-3'
import { BookOpen, Pencil, FilePlus2, ArrowUpRight } from 'lucide-vue-next'
import { useTermNoteAction } from '../hooks/useTermNoteAction'
import type { TermOccurrence } from '../hooks/useTermNoteAction'
import SelectionSearch from './SelectionSearch.vue'
import BaseModal from './BaseModal.vue'
import { getTerms, editTerm, type UserTerm } from '../services/terms'
import { useAuthStore } from '../stores/auth'
import { useUiStore } from '../stores/ui'
import { personalTermsKey } from '../editor/personalTerms'

const props = defineProps<{ editor: Editor; projectId: string }>()
const emit = defineEmits<{ addNote: [selection: TermOccurrence]; openNote: [id: string] }>()
const auth = useAuthStore(), ui = useUiStore()
const terms = ref<UserTerm[]>([]), loading = ref(true), loadError = ref('')
const modal = ref(false), termName = ref(''), definition = ref(''), saving = ref(false), error = ref(''), submitted = ref(false)
const hovered = ref(''), point = ref({ x: 0, y: 0 }), popup = ref<HTMLElement>()
const occurrence = ref<TermOccurrence>()
const { noteActionLabel, noteActionDisabled, hasLinkedNote, act } = useTermNoteAction(() => props.projectId, hovered, occurrence, () => props.editor)
function noteAction() {
 void act(selection => { emit('addNote', selection); hovered.value = '' }, id => { emit('openNote', id); hovered.value = '' })
}
const current = computed(() => terms.value.find(t => t.term === hovered.value))
const existing = computed(() => terms.value.some(t => t.term === termName.value))
let disposed = false, generation = 0, closeTimer: ReturnType<typeof setTimeout> | undefined
let editorRoot: HTMLElement | undefined
function applyTerms(data: UserTerm[]) {
 terms.value = data
 if (!props.editor.isDestroyed) props.editor.view.dispatch(props.editor.state.tr.setMeta(personalTermsKey, data))
}
async function reload() {
 const token = auth.token, task = ++generation
 loading.value = true; loadError.value = ''
 try {
  const data = await getTerms(token)
  if (!disposed && auth.token === token && generation === task) applyTerms(data)
 } catch (e) {
  if (!disposed && auth.token === token && generation === task) loadError.value = e instanceof Error ? e.message : '词典加载失败'
 } finally { if (!disposed && generation === task) loading.value = false }
}
function open(term: string) {
 termName.value = term.trim(); definition.value = terms.value.find(t => t.term === termName.value)?.definition || ''
 error.value = ''; submitted.value = false; hovered.value = ''; modal.value = true
}
function close() { if (!saving.value) modal.value = false }
async function save() {
 if (saving.value) return
 if (!termName.value || [...termName.value].length > 100) { error.value = '词条应为1~100个字符'; return }
 if (!definition.value.trim()) { error.value = '请填写定义'; return }
 if (new TextEncoder().encode(definition.value).length > 65535) { error.value = '定义过长，不能超过65535个UTF-8字节'; return }
 saving.value = true; error.value = ''
 const token = auth.token
 try {
  if (!submitted.value) {
   await editTerm(termName.value, definition.value, token)
   if (disposed || auth.token !== token) return
   submitted.value = true
  }
  const data = await getTerms(token)
  if (disposed || auth.token !== token) return
  if (!data.some(t => t.term === termName.value && t.definition === definition.value)) throw new Error('查询到的定义与提交不一致，请检查后端保存结果')
  applyTerms(data); loadError.value = ''; loading.value = false; modal.value = false
  ui.notify('词条定义已保存')
 } catch (e) {
  if (!disposed && auth.token === token) error.value = (submitted.value ? '定义已提交，' : '') + (e instanceof Error ? e.message : '保存失败')
 } finally { saving.value = false }
}
function keep() { clearTimeout(closeTimer) }
function hideLater(event?: Event) {
 const next = event && 'relatedTarget' in event ? event.relatedTarget : null
 if (next instanceof Node && (popup.value?.contains(next) || (next instanceof Element && next.closest<HTMLElement>('[data-user-term]')?.dataset.userTerm === hovered.value))) { keep(); return }
 clearTimeout(closeTimer)
 closeTimer = setTimeout(() => {
  if (popup.value?.matches(':hover') || (document.activeElement && popup.value?.contains(document.activeElement))) return
  hovered.value = ''
 }, 220)
}
function show(event: Event) {
 if (modal.value || !currentSelectionEmpty()) return
 const element = (event.target as HTMLElement).closest<HTMLElement>('[data-user-term]')
 const name = element?.dataset.userTerm
 if (!element || !name || !terms.value.some(t => t.term === name)) return
 const from = props.editor.view.posAtDOM(element, 0)
 occurrence.value = { text: name, from, to: from + name.length }
 keep(); const bounds = element.getBoundingClientRect()
 point.value = { x: Math.max(8, Math.min(bounds.left, window.innerWidth - 328)), y: Math.max(8, Math.min(bounds.bottom + 8, window.innerHeight - 245)) }
 hovered.value = name
}
function currentSelectionEmpty() { return window.getSelection()?.isCollapsed !== false }
function outside(event: PointerEvent) {
 if (!popup.value?.contains(event.target as Node)) hovered.value = ''
}
function key(event: KeyboardEvent) {
 const target = (event.target as HTMLElement).closest<HTMLElement>('[data-user-term]')
 if (target && ['Enter', ' '].includes(event.key)) { event.preventDefault(); event.stopPropagation(); open(target.dataset.userTerm!) }
 if (event.key === 'Escape') hovered.value = ''
}
function scroll(event: Event) {
 // 捕获阶段也能收到弹层内部的滚动；内部阅读不应关闭气泡。
 if (event.target instanceof Node && popup.value?.contains(event.target)) return
 hovered.value = ''
}
onMounted(() => {
 void reload()
 const root = props.editor.view.dom
 editorRoot = root
 root.addEventListener('pointerover', show); root.addEventListener('pointerout', hideLater)
 root.addEventListener('focusin', show); root.addEventListener('focusout', hideLater)
 root.addEventListener('click', show); root.addEventListener('keydown', key)
 document.addEventListener('pointerdown', outside)
 window.addEventListener('scroll', scroll, true)
})
onBeforeUnmount(() => {
 disposed = true; generation++; clearTimeout(closeTimer)
 const root = editorRoot
 root?.removeEventListener('pointerover', show); root?.removeEventListener('pointerout', hideLater)
 root?.removeEventListener('focusin', show); root?.removeEventListener('focusout', hideLater)
 root?.removeEventListener('click', show); root?.removeEventListener('keydown', key)
 document.removeEventListener('pointerdown', outside); window.removeEventListener('scroll', scroll, true)
})
</script>

<template>
 <SelectionSearch :editor="editor" :terms="terms" :loading="loading" :error="loadError" @define="open" @retry="reload" @add-note="emit('addNote', $event)" />
 <div v-if="loadError" class="terms-load-error" role="status">个人词典加载失败：{{ loadError }} <button @click="reload">重试</button></div>
 <Teleport to="body">
  <section v-if="current && !modal" ref="popup" class="term-definition-card" :style="{ left: point.x + 'px', top: point.y + 'px' }" aria-label="词条定义" @pointerenter="keep" @pointerleave="hideLater" @focusin="keep" @focusout="hideLater" @keydown.esc.stop="hovered = ''">
   <header><BookOpen :size="15" /><strong>{{ current.term }}</strong><span>我的定义</span></header>
   <p>{{ current.definition }}</p>
   <button @click="open(current.term)"><Pencil :size="13" />编辑定义</button>
   <button class="term-note-action" :disabled="noteActionDisabled" @mousedown.prevent @click="noteAction"><ArrowUpRight v-if="hasLinkedNote" :size="13" /><FilePlus2 v-else :size="13" />{{ noteActionLabel }}</button>
  </section>
 </Teleport>
 <BaseModal v-if="modal" :title="existing ? '编辑词条定义' : '添加词条定义'" @close="close">
  <form class="stack" @submit.prevent="save">
   <label>词条<input :value="termName" readonly /></label>
   <label>我的定义<textarea v-model="definition" rows="6" placeholder="写下你对这个词的理解…" :disabled="saving" @input="submitted = false" /></label>
   <p class="muted small">保存后，你的其他笔记中的相同词语也会高亮。代码块、行内代码和链接不会高亮。</p>
   <p v-if="error" class="error" role="alert">{{ error }}</p>
   <div class="modal-actions"><button type="button" class="btn secondary" :disabled="saving" @click="close">取消</button><button class="btn primary" :disabled="saving">{{ saving ? '正在保存…' : submitted ? '重新读取定义' : '保存定义' }}</button></div>
  </form>
 </BaseModal>
</template>

<style scoped>
.term-definition-card{position:fixed;z-index:80;width:min(320px,calc(100vw - 16px));padding:16px;border:1px solid #d8e6dc;border-radius:12px;background:#fff;box-shadow:0 8px 32px #203c3026;color:#294d3e}.term-definition-card header{display:flex;align-items:center;gap:7px;font-size:13px}.term-definition-card header strong{overflow-wrap:anywhere;min-width:0}.term-definition-card header span{font-size:10px;color:#8a9b91;white-space:nowrap;margin-left:auto}.term-definition-card p{font-size:13px;line-height:1.8;white-space:pre-wrap;overflow-wrap:anywhere;max-height:130px;overflow:auto;margin:12px 0}.term-definition-card>button{display:flex;align-items:center;gap:5px;font-size:12px;color:#49785e}.terms-load-error{margin-top:14px;font-size:12px;color:#a45143}.terms-load-error button{text-decoration:underline;margin-left:8px}
</style>
<style scoped>
.term-note-action{margin-top:10px;padding-top:10px;border-top:1px solid #e7eee9;width:100%;text-align:left;transition:color .2s ease}.term-note-action:hover:not(:disabled){color:#254e3c}.term-note-action:disabled{opacity:.55;cursor:default}.term-note-action:focus-visible{outline:2px solid #709586;outline-offset:3px;border-radius:3px}
</style>
