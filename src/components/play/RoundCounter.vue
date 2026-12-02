<script setup lang="ts">
defineProps<{ current: number; total: number }>()
</script>

<template>
  <p class="round-counter">Runde {{ current }} / {{ total }}</p>
</template>

<style scoped>
.round-counter {
  font-family: var(--font-display);
  font-size: 1.5rem;
  margin: 0;
}
</style>
