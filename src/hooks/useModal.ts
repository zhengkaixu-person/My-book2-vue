import { onMounted, onUnmounted, useTemplateRef, nextTick } from 'vue'
export function useModal(close: () => void) {
  const panel = useTemplateRef<HTMLElement>('panel'), previous = document.activeElement as HTMLElement | null
  function keydown(e: KeyboardEvent) {
    if (e.key === 'Escape') { e.preventDefault(); close() }
    if (e.key !== 'Tab') return
    const items = panel.value?.querySelectorAll<HTMLElement>('button:not(:disabled), input, textarea, select, a[href], [tabindex="0"]')
    if (!items?.length) return
    const first = items[0]!, last = items[items.length - 1]!
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
  }
  onMounted(async () => { document.addEventListener('keydown', keydown); await nextTick(); panel.value?.querySelector<HTMLElement>('input,button')?.focus() })
  onUnmounted(() => { document.removeEventListener('keydown', keydown); previous?.focus() })
  return { panel }
}
