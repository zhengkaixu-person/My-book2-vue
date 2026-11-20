import { computed, ref } from 'vue';
import type { NodeViewProps } from '@tiptap/vue-3';
import type { MindNode } from '../types';
import { createNodeId } from '../utils/nodeId';
export type MindAction = { type: 'edit' | 'add' | 'remove' | 'toggle'; id: string; text?: string };
export function useMindMap(props: NodeViewProps) {
  const zoom = ref(1);
  const tree = computed<MindNode>(
    () => props.node.attrs.tree || { id: 'root', text: '中心主题', children: [] }
  );
  function change(action: MindAction) {
    const root = JSON.parse(JSON.stringify(tree.value)) as MindNode;
    function visit(n: MindNode): boolean {
      if (n.id === action.id) {
        if (action.type === 'edit') n.text = action.text || '未命名节点';
        if (action.type === 'add') {
          n.children.push({ id: createNodeId(), text: '新节点', children: [] });
          n.collapsed = false;
        }
        if (action.type === 'toggle') n.collapsed = !n.collapsed;
        return true;
      }
      if (action.type === 'remove') {
        const index = n.children.findIndex(c => c.id === action.id);
        if (index >= 0) {
          n.children.splice(index, 1);
          return true;
        }
      }
      return n.children.some(visit);
    }
    visit(root);
    props.updateAttributes({ tree: root });
  }
  function zoomBy(n: number) {
    zoom.value = Math.min(1.5, Math.max(0.5, zoom.value + n));
  }
  return { tree, zoom, change, zoomBy };
}
