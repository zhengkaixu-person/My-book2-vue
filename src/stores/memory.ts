import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { Account, Project } from '../types'

// 临时预览数据：只在本次页面运行期间存在，后续由后端接口替换。
export const useMemoryStore = defineStore('memory', () => {
  const accounts = ref<Record<string, Account>>(Object.create(null))
  const projects = ref<Record<string, Project>>(Object.create(null))
  return { accounts, projects }
})
