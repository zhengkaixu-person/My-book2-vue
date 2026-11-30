import { Extension } from '@tiptap/core'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'
import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import type { NoteLink } from '../services/noteLinks'

export const noteReferencesKey = new PluginKey<{ links: NoteLink[]; decorations: DecorationSet }>('noteReferences')
function decorate(doc: ProseMirrorNode, links: NoteLink[]) {
 const targets = new Map<string, Set<string>>()
 for (const link of links) {
  if (!targets.has(link.word)) targets.set(link.word, new Set())
  targets.get(link.word)!.add(link.projectId)
 }
 // 同一词对应多个目标时不随意选择一个，避免跳错笔记。
 const entries = [...targets].filter(([, ids]) => ids.size === 1)
 if (!entries.length) return DecorationSet.empty
 const ids = new Map(entries.map(([word, values]) => [word, [...values][0]!]))
 const names = [...ids.keys()].sort((a, b) => b.length - a.length)
 const pattern = new RegExp(names.map(name => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'gu')
 const decorations: Decoration[] = []
 doc.descendants((block, pos) => {
  if (block.type.name === 'codeBlock' || block.isAtom) return false
  if (!block.isTextblock) return
  let text = '', start = 0
  function flush() {
   pattern.lastIndex = 0
   for (const match of text.matchAll(pattern)) decorations.push(Decoration.inline(start + match.index!, start + match.index! + match[0].length, {
    class: 'note-reference', 'data-note-reference': ids.get(match[0])!, tabindex: '0', role: 'link', 'aria-label': '打开笔记：' + match[0], title: '打开关联笔记',
   }))
   text = ''
  }
  block.forEach((child, offset) => {
   const absolute = pos + 1 + offset
   if (!child.isText || child.marks.some(mark => ['code', 'link'].includes(mark.type.name))) { flush(); return }
   if (text && start + text.length !== absolute) flush()
   if (!text) start = absolute
   text += child.text
  })
  flush(); return false
 })
 return DecorationSet.create(doc, decorations)
}
export const NoteReferences = Extension.create({
 name: 'noteReferences',
 addProseMirrorPlugins() {
  return [new Plugin({
   key: noteReferencesKey,
   state: {
    init: () => ({ links: [], decorations: DecorationSet.empty }),
    apply(transaction, current) {
     const links = transaction.getMeta(noteReferencesKey) as NoteLink[] | undefined
     if (links !== undefined || transaction.docChanged) {
      const next = links ?? current.links
      return { links: next, decorations: decorate(transaction.doc, next) }
     }
     return current
    },
   },
   props: { decorations: state => noteReferencesKey.getState(state)?.decorations },
  })]
 },
})
