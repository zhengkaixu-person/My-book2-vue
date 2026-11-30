import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { ref } from 'vue'
import type { Editor } from '@tiptap/vue-3'
import { useTermNoteAction, type TermOccurrence } from '../../src/hooks/useTermNoteAction'
import { useNoteLinksStore } from '../../src/stores/noteLinks'

beforeEach(() => setActivePinia(createPinia()))
function setup() {
 const links = useNoteLinksStore(), source = ref('parent'), term = ref('测试')
 const occurrence = ref<TermOccurrence>({ text: '测试', from: 5, to: 7 })
 const textBetween = vi.fn(() => '测试')
 const editor = { isDestroyed: false, state: { doc: { content: { size: 20 }, textBetween } } } as unknown as Editor
 const action = useTermNoteAction(() => source.value, term, occurrence, () => editor)
 return { links, source, occurrence, textBetween, ...action }
}
describe('定义气泡的笔记入口', () => {
 it('未有关联时禁用入口，加载为空后通过悬停范围添加笔记', async () => {
  const action = setup(), add = vi.fn(), open = vi.fn()
  expect(action.noteActionDisabled.value).toBe(true)
  action.links.bySource.parent = []
  expect(action.noteActionLabel.value).toBe('添加笔记')
  await action.act(add, open)
  expect(add).toHaveBeenCalledWith({ text: '测试', from: 5, to: 7 })
  expect(open).not.toHaveBeenCalled()
 })
 it('只跳转当前文章的同词关联，不重复创建或使用其他文章关联', async () => {
  const action = setup(), add = vi.fn(), open = vi.fn()
  action.links.bySource.other = [{ word: '测试', projectId: 'wrong' }]
  action.links.bySource.parent = []
  expect(action.noteActionLabel.value).toBe('添加笔记')
  action.links.bySource.parent = [{ word: '测试', projectId: 'child' }]
  expect(action.noteActionLabel.value).toBe('跳转笔记')
  await action.act(add, open)
  expect(open).toHaveBeenCalledWith('child')
  expect(add).not.toHaveBeenCalled()
 })
 it('关联冲突或悬停范围过期时不创建', async () => {
  const action = setup(), add = vi.fn(), open = vi.fn()
  action.links.bySource.parent = [{ word: '测试', projectId: 'one' }, { word: '测试', projectId: 'two' }]
  expect(action.noteActionDisabled.value).toBe(true)
  await action.act(add, open)
  action.links.bySource.parent = []
  action.textBetween.mockReturnValue('变化')
  await action.act(add, open)
  expect(add).not.toHaveBeenCalled()
  expect(open).not.toHaveBeenCalled()
 })
})
