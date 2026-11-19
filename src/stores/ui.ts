import { defineStore } from 'pinia'
import { ref } from 'vue'
export const useUiStore = defineStore('ui', () => {
  const toast = ref('')
  let timer: ReturnType<typeof setTimeout>
  function notify(message: string) { toast.value = message; clearTimeout(timer); timer = setTimeout(() => toast.value = '', 3500) }
  return { toast, notify }
})
