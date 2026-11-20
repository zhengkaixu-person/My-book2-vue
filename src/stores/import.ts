import { defineStore } from 'pinia'
import { reactive, ref, shallowRef } from 'vue'
export const useImportStore = defineStore('import', () => {
  const step = ref<'upload' | 'preview' | 'done'>('upload')
  const file = shallowRef<File | null>(null)
  const draft = reactive({ filename: '', raw: '', title: '', summary: '', tags: '', html: '', warnings: [] as string[], links: [] as string[], mode: 'new', target: '', resultId: '' })
  function clear() { file.value = null; step.value = 'upload'; Object.assign(draft, { filename: '', raw: '', title: '', summary: '', tags: '', html: '', warnings: [], links: [], mode: 'new', target: '', resultId: '' }) }
  return { step, draft, file, clear }
})
