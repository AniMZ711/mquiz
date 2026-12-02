<script setup lang="ts">
defineProps<{ round: number; title: string | null; artist: string | null }>()
</script>

<template>
  <li class="played-song-row">
    <span class="played-song-row__round">#{{ round }}</span>
    <span class="played-song-row__title">{{ title ?? '???' }}</span>
    <span class="played-song-row__artist">{{ artist ?? '???' }}</span>
  </li>
</template>

<style scoped>
.played-song-row {
  display: grid;
  grid-template-columns: 3rem 1fr 1fr;
  gap: var(--space-2);
  padding: var(--space-2) 0;
  border-bottom: var(--border-width-thin) solid var(--color-ink);
  font-family: var(--font-body);
}

.played-song-row__round {
  font-family: var(--font-display);
}
</style>
