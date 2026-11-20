import { onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue'
import type { ComputedRef } from 'vue'

// 动画只在首次进入或切换账号页面时执行，输入和校验更新不会重新播放。
export function useAuthMotion(mode: ComputedRef<string>) {
  const layout = useTemplateRef<HTMLElement>('authLayout')
  const directions = [[0, -24], [0, 24], [-28, 0], [28, 0]] as const
  const formSelector = '.auth-form > h2, .auth-form > p:not(.error), .auth-form > small, .auth-form > a, .auth-form > button, .auth-form > .recovery-code, .auth-form > label.checkbox, .auth-form > label > .auth-field-label, .auth-form > label > input:not([type="checkbox"])'
  let animations: Animation[] = []
  let reducedMotion: MediaQueryList | undefined

  function cancel() { animations.forEach(animation => animation.cancel()); animations = [] }
  function reveal(element: HTMLElement, direction: readonly [number, number], delay: number) {
    const scale = window.innerWidth < 760 ? 0.65 : 1
    animations.push(element.animate([
      { opacity: 0, transform: `translate3d(${direction[0] * scale}px, ${direction[1] * scale}px, 0)` },
      { opacity: 1, transform: 'translate3d(0, 0, 0)' },
    ], { duration: 760, delay, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'backwards' }))
  }
  function play(includeBrand: boolean) {
    cancel()
    if (!layout.value || reducedMotion?.matches) return
    if (includeBrand) {
      layout.value.querySelectorAll<HTMLElement>('.auth-brand > *').forEach((element, index) => {
        reveal(element, directions[index % directions.length]!, 70 + index * 130)
      })
      layout.value.querySelectorAll<HTMLElement>('.brand-note > *').forEach((element, index) => {
        reveal(element, directions[(index + 1) % directions.length]!, 360 + index * 100)
      })
    }
    // 每四项随机打乱一次方向，保证上下左右都有机会出现。
    let order: (readonly [number, number])[] = []
    layout.value.querySelectorAll<HTMLElement>(formSelector).forEach((element, index) => {
      if (index % 4 === 0) {
        order = [...directions]
        for (let i = order.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j]!, order[i]!]
        }
      }
      reveal(element, order[index % 4]!, 90 + index * 65)
    })
  }
  function focusVisible(event: FocusEvent) {
    const element = event.target as HTMLElement
    // 键盘导航时立即显示获得焦点的元素，不必等待入场延迟。
    if (element.matches(':focus-visible')) element.getAnimations().forEach(animation => animation.cancel())
  }
  onMounted(() => {
    reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    reducedMotion.addEventListener('change', cancel)
    layout.value?.addEventListener('focusin', focusVisible)
    play(true)
  })
  watch(mode, () => play(false), { flush: 'post' })
  onBeforeUnmount(() => {
    cancel(); reducedMotion?.removeEventListener('change', cancel)
    layout.value?.removeEventListener('focusin', focusVisible)
  })
}
