<script setup lang="ts">
defineProps<{ round: number; title: string | null; artist: string | null }>()
</script>

<template>
  <li class="played-song-row" :class="{ 'played-song-row--hidden': title === null }">
    <span class="played-song-row__round">#{{ round }}</span>
    <span class="played-song-row__title" :title="title ?? undefined">{{ title ?? '???' }}</span>
    <span class="played-song-row__artist" :title="artist ?? undefined">{{ artist ?? '???' }}</span>
  </li>
</template>

<style scoped>
.played-song-row {
  display: grid;
  grid-template-columns: 3rem minmax(0, 1fr) minmax(0, 1fr);
  gap: var(--space-2);
  padding: var(--space-2) 0;
  border-bottom: var(--border-width-thin) solid var(--color-ink);
  font-family: var(--font-body);
}

.played-song-row__title,
.played-song-row__artist {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.played-song-row__round {
  font-family: var(--font-display);
  font-size: 1.15rem;
}

.played-song-row--hidden .played-song-row__title,
.played-song-row--hidden .played-song-row__artist {
  opacity: 0.35;
  letter-spacing: 0.2em;
}
</style>
