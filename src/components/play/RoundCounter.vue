<script setup lang="ts">
defineProps<{ current: number; total: number }>()
</script>

<template>
  <p class="round-counter">
    Runde <span class="round-counter__current">{{ current }}</span> / {{ total }}
  </p>
</template>

<style scoped>
.round-counter {
  font-family: var(--font-display);
  font-size: 1.5rem;
  margin: 0;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.round-counter__current {
  display: inline-block;
  min-width: 2ch;
  text-align: right;
}
</style>
