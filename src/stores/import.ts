import { defineStore } from 'pinia'
import { reactive, ref, shallowRef } from 'vue'
import type { BatchImportItem } from '../services/markdownUpload'
export const useImportStore = defineStore('import', () => {
 const step = ref<'upload' | 'preview' | 'done'>('upload'), file = shallowRef<File | null>(null)
 const draft = reactive({ filename: '', raw: '', title: '', resultId: '' })
 const files = shallowRef<File[]>([]), results = ref<BatchImportItem[]>([]), uncertain = ref(false)
 function clear() { files.value = []; results.value = []; uncertain.value = false; file.value = null; step.value = 'upload'; Object.assign(draft, { filename: '', raw: '', title: '', resultId: '' }) }
 return { step, file, files, results, uncertain, draft, clear }
})
