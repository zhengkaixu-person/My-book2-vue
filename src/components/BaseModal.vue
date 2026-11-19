<script setup lang="ts">
import { X } from 'lucide-vue-next'
import { useModal } from '../hooks/useModal'
defineProps<{ title: string; wide?: boolean }>()
const emit = defineEmits<{ close: [] }>()
useModal(() => emit('close'))
</script>
<template><Teleport to="body"><div class="modal-overlay" @mousedown.self="emit('close')"><section ref="panel" class="modal" :class="{ wide }" role="dialog" aria-modal="true" :aria-label="title"><header><h2>{{ title }}</h2><button class="icon-button" aria-label="关闭" @click="emit('close')"><X :size="20"/></button></header><slot /></section></div></Teleport></template>
