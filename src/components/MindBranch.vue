<script setup lang="ts">
import { Plus, Minus, X, ChevronRight } from 'lucide-vue-next'
import type { MindNode } from '../types'
import type { MindAction } from '../hooks/useMindMap'
import { useMindBranch } from '../hooks/useMindBranch'
const props = defineProps<{ node: MindNode; root?: boolean }>()
const emit = defineEmits<{ action: [action: MindAction] }>()
const { editing, draft, start, finish, cancel } = useMindBranch(props, emit)
</script>
<template>
  <div class="mind-branch">
    <div class="mind-node" :class="{ root }">
      <input v-if="editing" v-model="draft" aria-label="节点名称" @blur="finish" @keydown.enter.prevent="finish" @keydown.esc.prevent="cancel">
      <button v-else class="node-label" title="双击编辑节点" @dblclick.stop="start">{{ node.text }}</button>
      <div class="node-actions"><button class="icon-button" aria-label="编辑节点" @click="start">✎</button><button class="icon-button" aria-label="添加子节点" @click="emit('action', { type: 'add', id: node.id })"><Plus :size="12"/></button><button v-if="node.children.length" class="icon-button" aria-label="展开或收起分支" @click="emit('action', { type: 'toggle', id: node.id })"><ChevronRight v-if="node.collapsed" :size="12"/><Minus v-else :size="12"/></button><button v-if="!root" class="icon-button" aria-label="删除节点" @click="emit('action', { type: 'remove', id: node.id })"><X :size="12"/></button></div>
    </div>
    <div v-if="node.children.length && !node.collapsed" class="mind-children"><MindBranch v-for="child in node.children" :key="child.id" :node="child" @action="emit('action', $event)" /></div>
  </div>
</template>
