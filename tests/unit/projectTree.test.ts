import { describe, expect, it } from 'vitest'
import { projectHierarchy, visibleProjectRows } from '../../src/utils/projectTree'

describe('笔记树', () => {
 it('按服务端顺序显示根笔记，折叠时不重复显示子笔记', () => {
  const projects = [{ id: 'b', parentId: 'a' }, { id: 'c' }, { id: 'a' }, { id: 'd', parentId: 'b' }]
  expect(visibleProjectRows(projects, new Set()).map(r => r.project.id)).toEqual(['c', 'a'])
  expect(visibleProjectRows(projects, new Set(['a', 'b'])).map(r => [r.project.id, r.depth])).toEqual([['c', 0], ['a', 0], ['b', 1], ['d', 2]])
 })
 it('孤立、自引用、循环关系也不隐藏笔记或无限循环', () => {
  const projects = [{ id: 'a', parentId: 'b' }, { id: 'b', parentId: 'a' }, { id: 'c', parentId: 'missing' }, { id: 'd', parentId: 'd' }, { id: 'e', parentId: 'a' }]
  expect(visibleProjectRows(projects, new Set(), true).map(r => r.project.id)).toEqual(['a', 'e', 'b', 'c', 'd'])
  expect(projectHierarchy(projects).parents.get('a')).toBeNull()
  expect(projects[0]?.parentId).toBe('b')
 })
 it('深层级不依赖递归栈，管理模式展开所有层级', () => {
  const projects = Array.from({ length: 2000 }, (_, i) => ({ id: String(i), parentId: i ? String(i - 1) : null }))
  const rows = visibleProjectRows(projects, new Set(), true)
  expect(rows).toHaveLength(2000)
  expect(rows.at(-1)?.depth).toBe(1999)
 })
})
