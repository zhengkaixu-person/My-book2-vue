import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { Project } from '../types'

// 笔记临时预览数据：只在本次页面运行期间存在，后续由项目接口替换。
export const useMemoryStore = defineStore('memory', () => {
  const projects = ref<Record<string, Project>>(Object.create(null))
  return { projects }
})
