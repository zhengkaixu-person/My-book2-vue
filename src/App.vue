<script setup lang="ts">
  import { useUiStore } from './stores/ui';
  const ui = useUiStore();
</script>
<template>
  <RouterView /><Transition name="toast"
    ><div
      v-if="ui.toast"
      role="status"
      class="toast"
    >
      {{ ui.toast }}
    </div></Transition
  >
</template>
