import { Extension } from '@tiptap/core'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'
import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import type { UserTerm } from '../services/terms'

export const personalTermsKey = new PluginKey<{ terms: UserTerm[]; decorations: DecorationSet }>('personalTerms')
function decorate(doc: ProseMirrorNode, terms: UserTerm[]) {
 if (!terms.length) return DecorationSet.empty
 const names = [...new Set(terms.map(t => t.term).filter(Boolean))].sort((a, b) => b.length - a.length)
 const pattern = new RegExp(names.map(name => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'gu')
 const decorations: Decoration[] = []
 doc.descendants((block, pos) => {
  if (block.type.name === 'codeBlock' || block.isAtom) return false
  if (!block.isTextblock) return
  let text = '', start = 0
  function flush() {
   pattern.lastIndex = 0
   for (const match of text.matchAll(pattern)) decorations.push(Decoration.inline(start + match.index!, start + match.index! + match[0].length, {
    class: 'personal-term', 'data-user-term': match[0], tabindex: '0', role: 'button', 'aria-label': '查看词条定义：' + match[0],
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
export const PersonalTerms = Extension.create({
 name: 'personalTerms',
 addProseMirrorPlugins() {
  return [new Plugin({
   key: personalTermsKey,
   state: {
    init: () => ({ terms: [], decorations: DecorationSet.empty }),
    apply(transaction, current) {
     const terms = transaction.getMeta(personalTermsKey) as UserTerm[] | undefined
     if (terms !== undefined || transaction.docChanged) {
      const next = terms ?? current.terms
      return { terms: next, decorations: decorate(transaction.doc, next) }
     }
     return current
    },
   },
   props: { decorations: state => personalTermsKey.getState(state)?.decorations },
  })]
 },
})
