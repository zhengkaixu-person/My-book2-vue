<script setup lang="ts">
import { NodeViewWrapper, nodeViewProps } from '@tiptap/vue-3'
import { Plus, Minus, Trash2, GitBranch } from 'lucide-vue-next'
import { useMindMap } from '../hooks/useMindMap'
import MindBranch from './MindBranch.vue'
const props = defineProps(nodeViewProps)
const { tree, zoom, change, zoomBy } = useMindMap(props)
</script>
<template>
  <NodeViewWrapper class="mind-map" contenteditable="false">
    <header class="mind-map-header"><span><GitBranch :size="14"/>思维导图</span><div class="actions"><button class="icon-button" aria-label="缩小导图" @click="zoomBy(-.1)"><Minus :size="14"/></button><small>{{ Math.round(zoom * 100) }}%</small><button class="icon-button" aria-label="放大导图" @click="zoomBy(.1)"><Plus :size="14"/></button><button class="icon-button danger-text" aria-label="删除思维导图" @click="props.deleteNode"><Trash2 :size="14"/></button></div></header>
    <div class="mind-viewport"><div class="mind-canvas" :style="{ zoom }"><MindBranch :node="tree" root @action="change"/></div></div>
    <small class="muted">双击节点编辑 · ＋ 添加子节点 · 支持展开与收起</small>
  </NodeViewWrapper>
</template>
