import { computed, ref, watch } from 'vue'
import type { Ref } from 'vue'
import { projectHierarchy, visibleProjectRows } from '../utils/projectTree'
import type { Project } from '../types'

export function useProjectTree(projects: Ref<Project[]>, activeId: Ref<string>, managing: Ref<boolean>) {
  const expanded = ref(new Set<string>())
  const projectQuery = ref('')
  const searchWords = computed(() => projectQuery.value.normalize('NFKC').trim().toLocaleLowerCase().split(/\s+/).filter(Boolean))
  const searchingProjects = computed(() => searchWords.value.length > 0)
  const hierarchy = computed(() => projectHierarchy(projects.value))
  const matchedProjectIds = computed(() => new Set(projects.value.filter(project => {
    const title = project.title.normalize('NFKC').toLocaleLowerCase()
    return searchWords.value.every(word => title.includes(word))
  }).map(project => project.id)))
  const filteredProjects = computed(() => {
    if (!searchingProjects.value) return projects.value
    const visible = new Set(matchedProjectIds.value)
    for (const id of matchedProjectIds.value) {
      let parent = hierarchy.value.parents.get(id)
      while (parent && !visible.has(parent)) { visible.add(parent); parent = hierarchy.value.parents.get(parent) }
    }
    return projects.value.filter(project => visible.has(project.id))
  })
  const rows = computed(() => visibleProjectRows(filteredProjects.value, expanded.value, managing.value || searchingProjects.value))
  const wide = computed(() => managing.value || rows.value.some(row => row.depth > 0))
  function toggle(id: string) {
    const next = new Set(expanded.value)
    if (next.has(id)) next.delete(id); else next.add(id)
    expanded.value = next
  }
  watch([activeId, () => projects.value.map(p => `${p.id}:${p.parentId ?? ''}`).join(',')], () => {
    const next = new Set([...expanded.value].filter(id => hierarchy.value.byId.has(id)))
    let parent = hierarchy.value.parents.get(activeId.value)
    while (parent) { next.add(parent); parent = hierarchy.value.parents.get(parent) }
    expanded.value = next
  }, { immediate: true })
  return { treeRows: rows, treeWide: wide, toggleBranch: toggle, projectQuery, searchingProjects, matchedProjectIds }
}
