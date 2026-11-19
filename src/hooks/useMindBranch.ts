import { ref, watch } from 'vue'
import type { MindNode } from '../types'
import type { MindAction } from './useMindMap'
export function useMindBranch(props: { node: MindNode }, emit: (event: 'action', action: MindAction) => void) {
  const editing = ref(false), draft = ref(props.node.text)
  watch(() => props.node.text, value => draft.value = value)
  function start() { draft.value = props.node.text; editing.value = true }
  function finish() { if (!editing.value) return; emit('action', { type: 'edit', id: props.node.id, text: draft.value.trim() }); editing.value = false }
  function cancel() { draft.value = props.node.text; editing.value = false }
  return { editing, draft, start, finish, cancel }
}
