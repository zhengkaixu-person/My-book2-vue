<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import type { Editor } from '@tiptap/vue-3'
import { ListTree, ChevronDown } from 'lucide-vue-next'

const props = defineProps<{ editor: Editor }>()
const headings = ref<{ pos: number; level: number; text: string }[]>([])
const expanded = ref(true), active = ref(-1)
const baseLevel = computed(() => Math.min(...headings.value.map(h => h.level), 6))
let frame = 0, highlight: Animation | undefined
function refresh() {
  const result: typeof headings.value = []
  props.editor.state.doc.descendants((node, pos) => {
    if (node.type.name === 'heading') result.push({ pos, level: node.attrs.level, text: node.textContent.trim() || '未命名标题' })
  })
  headings.value = result
  schedule()
}
function updateActive() {
  if (props.editor.isDestroyed) return
  let current = headings.value[0]?.pos ?? -1
  for (const heading of headings.value) {
    const element = props.editor.view.nodeDOM(heading.pos)
    if (element instanceof HTMLElement && element.getBoundingClientRect().top <= 140) current = heading.pos
  }
  active.value = current
}
function schedule() { cancelAnimationFrame(frame); frame = requestAnimationFrame(updateActive) }
function jump(pos: number) {
  const element = props.editor.view.nodeDOM(pos)
  if (!(element instanceof HTMLElement)) return
  highlight?.cancel()
  active.value = pos
  highlight = element.animate([{ backgroundColor: '#e5eee7' }, { backgroundColor: 'transparent' }], { duration: 1600 })
  element.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start' })
}
onMounted(() => {
  expanded.value = window.innerWidth > 1100
  refresh(); props.editor.on('update', refresh)
  window.addEventListener('scroll', schedule, true)
  window.addEventListener('resize', schedule)
})
onBeforeUnmount(() => {
  props.editor.off('update', refresh)
  window.removeEventListener('scroll', schedule, true)
  window.removeEventListener('resize', schedule)
  cancelAnimationFrame(frame); highlight?.cancel()
})
</script>

<template>
  <aside class="document-outline" aria-label="文档目录">
    <button class="outline-toggle" :aria-expanded="expanded" aria-controls="note-outline-list" @click="expanded = !expanded">
      <ListTree :size="16" /><strong>目录</strong><span>{{ headings.length }}</span><ChevronDown :size="14" :class="{ expanded }" />
    </button>
    <nav v-show="expanded" id="note-outline-list" aria-label="正文标题">
      <p v-if="!headings.length" class="outline-empty">暂无标题<br />为正文设置标题后，目录会自动出现。</p>
      <button v-for="heading in headings" :key="heading.pos" class="outline-item" :class="{ active: active === heading.pos }" :style="{ paddingLeft: 12 + (heading.level - baseLevel) * 12 + 'px' }" :aria-current="active === heading.pos ? 'location' : undefined" :title="heading.text" @click="jump(heading.pos)">{{ heading.text }}</button>
    </nav>
  </aside>
</template>

<style scoped>
.document-outline{position:sticky;top:86px;align-self:start;border:1px solid #e4ebe6;border-radius:10px;background:#f8faf8;min-width:0;overflow:hidden}
.outline-toggle{display:flex;align-items:center;gap:7px;width:100%;padding:13px 12px;color:#526d5e;font-size:12px;text-align:left}.outline-toggle span{color:#8a9b91;font-size:10px;margin-left:auto}.outline-toggle svg:last-child{transition:transform .15s}.outline-toggle svg.expanded{transform:rotate(180deg)}
nav{max-height:calc(100dvh - 170px);overflow:auto;padding:0 6px 8px}.outline-item{display:block;width:100%;text-align:left;padding:8px 10px;border-radius:5px;font-size:12px;line-height:1.6;color:#718075;overflow-wrap:anywhere}.outline-item:hover{background:#eef3ee;color:#345f52}.outline-item.active{background:#e5eee7;color:#345f52;font-weight:600}.outline-empty{font-size:11px;line-height:1.8;color:#8a968f;margin:0;padding:4px 8px 8px}
@media(max-width:1100px){.document-outline{position:relative;top:auto}nav{max-height:260px}}
</style>
