import { computed, onBeforeUnmount, ref, watch } from 'vue'
import type { Ref } from 'vue'
import { useProjectsStore } from '../stores/projects'
import { useUiStore } from '../stores/ui'
import { errorMessage } from '../utils/format'
import { projectHierarchy } from '../utils/projectTree'

export function useProjectOrder(managing: Ref<boolean>, busy: Ref<boolean>, error: Ref<string>) {
 const projects = useProjectsStore(), ui = useUiStore()
 const ids = ref<string[]>([]), draggingId = ref('')
 const rows = computed(() => managing.value ? ids.value.map(id => projects.items.find(p => p.id === id)).filter(p => !!p) : projects.sorted)
 const dirty = computed(() => ids.value.join(',') !== projects.items.map(p => p.id).join(','))
 const reset = () => { ids.value = projects.items.map(p => p.id) }
 watch(managing, reset)
 watch(() => projects.items.map(p => p.id).join(','), reset)
 let startX = 0, startY = 0, moved = false, pointerId = -1, ignoreClicksUntil = 0
 const orderClicksBlocked = () => !!draggingId.value || Date.now() < ignoreClicksUntil
 function moveTo(id: string, target: string) {
  const { parents } = projectHierarchy(projects.items)
  if (parents.get(id) !== parents.get(target)) return
  const from = ids.value.indexOf(id), to = ids.value.indexOf(target)
  if (from < 0 || to < 0 || from === to) return
  const next = [...ids.value]; next.splice(from, 1); next.splice(to, 0, id); ids.value = next
 }
 function start(event: PointerEvent, id: string) {
  if (!managing.value || busy.value || event.button !== 0) return
  event.preventDefault(); draggingId.value = id; pointerId = event.pointerId
  startX = event.clientX; startY = event.clientY; moved = false
  window.addEventListener('pointermove', move, { passive: false })
  window.addEventListener('pointerup', stop)
  window.addEventListener('pointercancel', stop)
 }
 function move(event: PointerEvent) {
  if (event.pointerId !== pointerId) return
  if (!moved && Math.hypot(event.clientX - startX, event.clientY - startY) < 6) return
  moved = true; event.preventDefault()
  const target = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('[data-project-order-id]')
  if (target?.dataset.projectOrderId) moveTo(draggingId.value, target.dataset.projectOrderId)
  const list = document.querySelector<HTMLElement>('.project-list'), bounds = list?.getBoundingClientRect()
  if (list && bounds) {
   if (event.clientY < bounds.top + 30) list.scrollTop -= 18
   else if (event.clientY > bounds.bottom - 30) list.scrollTop += 18
  }
 }
 function stop() {
  if (draggingId.value) ignoreClicksUntil = Date.now() + 150
  draggingId.value = ''; pointerId = -1
  window.removeEventListener('pointermove', move)
  window.removeEventListener('pointerup', stop)
  window.removeEventListener('pointercancel', stop)
 }
 function key(event: KeyboardEvent, id: string) {
  if (busy.value || !['ArrowUp', 'ArrowDown'].includes(event.key)) return
  event.preventDefault(); event.stopPropagation()
  const { parents } = projectHierarchy(projects.items)
  const siblings = ids.value.filter(candidate => parents.get(candidate) === parents.get(id))
  const index = siblings.indexOf(id), target = siblings[index + (event.key === 'ArrowUp' ? -1 : 1)]
  if (target) moveTo(id, target)
 }
 async function save() {
  if (busy.value || !dirty.value) return
  busy.value = true; error.value = ''
  try { await projects.saveOrder([...ids.value]); reset(); ui.notify('项目排序已保存') }
  catch (e) { error.value = errorMessage(e) }
  finally { busy.value = false }
 }
 async function smartOrder() {
  if (busy.value || ids.value.length < 2) return
  const collator = new Intl.Collator('zh-CN', { numeric: true, sensitivity: 'base' })
  const titles = new Map(projects.items.map(p => [p.id, p.title]))
  ids.value = [...ids.value].sort((a, b) => collator.compare((titles.get(a) || '').trim(), (titles.get(b) || '').trim()))
  if (!dirty.value) { ui.notify('当前已是智能排序'); return }
  await save()
 }
 onBeforeUnmount(stop)
 return { orderRows: rows, orderDirty: dirty, draggingId, resetOrder: reset, startOrderDrag: start, orderKey: key, saveOrder: save, smartOrder, orderClicksBlocked }
}
