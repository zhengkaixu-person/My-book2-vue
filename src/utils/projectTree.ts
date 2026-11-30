export interface HierarchicalProject { id: string; parentId?: string | null }
export interface ProjectTreeRow<T> { project: T; depth: number; hasChildren: boolean; expanded: boolean }

// 仅计算展示层级。孤立项、自引用和环不会隐藏笔记，也不会修改服务端关系。
export function projectHierarchy<T extends HierarchicalProject>(projects: T[]) {
  const byId = new Map(projects.map(project => [project.id, project]))
  const parents = new Map<string, string | null>()
  for (const project of projects) {
    const parent = project.parentId
    parents.set(project.id, parent && parent !== project.id && byId.has(parent) ? parent : null)
  }
  const checked = new Set<string>()
  for (const project of projects) {
    const path: string[] = [], visiting = new Map<string, number>()
    let id: string | null = project.id
    while (id && !checked.has(id)) {
      if (visiting.has(id)) {
        for (const member of path.slice(visiting.get(id)!)) parents.set(member, null)
        break
      }
      visiting.set(id, path.length); path.push(id); id = parents.get(id) ?? null
    }
    path.forEach(id => checked.add(id))
  }
  const children = new Map<string | null, T[]>()
  for (const project of projects) {
    const parent = parents.get(project.id) ?? null
    if (!children.has(parent)) children.set(parent, [])
    children.get(parent)!.push(project)
  }
  return { byId, parents, children }
}

export function visibleProjectRows<T extends HierarchicalProject>(projects: T[], expanded: Set<string>, showAll = false) {
  const { children } = projectHierarchy(projects)
  const rows: ProjectTreeRow<T>[] = []
  const stack = [...(children.get(null) ?? [])].reverse().map(project => ({ project, depth: 0 }))
  while (stack.length) {
    const row = stack.pop()!, descendants = children.get(row.project.id) ?? []
    const open = showAll || expanded.has(row.project.id)
    rows.push({ ...row, hasChildren: descendants.length > 0, expanded: open })
    if (open) for (let i = descendants.length - 1; i >= 0; i--) stack.push({ project: descendants[i]!, depth: row.depth + 1 })
  }
  return rows
}
