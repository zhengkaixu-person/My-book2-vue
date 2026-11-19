import { Node, mergeAttributes } from '@tiptap/core';
import { VueNodeViewRenderer } from '@tiptap/vue-3';
import MindMap from '../components/MindMap.vue';
export const MindMapExtension = Node.create({
  name: 'mindMap',
  group: 'block',
  atom: true,
  draggable: true,
  addAttributes() {
    return {
      tree: {
        default: null,
        parseHTML: el => {
          try {
            return JSON.parse(el.getAttribute('data-tree') || 'null');
          } catch {
            return null;
          }
        },
        renderHTML: attrs => ({ 'data-tree': JSON.stringify(attrs.tree) }),
      },
    };
  },
  parseHTML() {
    return [{ tag: 'div[data-mind-map]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-mind-map': '' })];
  },
  addNodeView() {
    return VueNodeViewRenderer(MindMap);
  },
});
