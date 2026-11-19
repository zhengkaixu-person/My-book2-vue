import { defineStore } from 'pinia'
import { reactive, ref } from 'vue'
export const useImportStore = defineStore('import', () => {
  const step = ref<'upload' | 'preview' | 'done'>('upload')
  const draft = reactive({ filename: '', raw: '', title: '', summary: '', tags: '', html: '', warnings: [] as string[], links: [] as string[], mode: 'new', target: '', resultId: '' })
  function clear() { step.value = 'upload'; Object.assign(draft, { filename: '', raw: '', title: '', summary: '', tags: '', html: '', warnings: [], links: [], mode: 'new', target: '', resultId: '' }) }
  return { step, draft, clear }
})
