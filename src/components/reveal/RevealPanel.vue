<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import type { VisiblePlayedSong } from '@/domain/game/model/types'
import PlayedSongRow from '@/components/reveal/PlayedSongRow.vue'

const props = withDefaults(
  defineProps<{
    songs: VisiblePlayedSong[]
    revealed: boolean
    hiddenHint?: string
  }>(),
  { hiddenHint: 'Verdeckt, bis "Stop & aufdecken" gedrückt wird' },
)

const list = ref<HTMLUListElement | null>(null)

// Keep the newest round in view — the list scrolls inside the panel, never the page.
watch(
  () => props.songs.length,
  async () => {
    await nextTick()
    list.value?.scrollTo({ top: list.value.scrollHeight, behavior: 'smooth' })
  },
)
</script>

<template>
  <div class="reveal-panel" :class="{ 'reveal-panel--revealed': revealed }">
    <p class="reveal-panel__hint">
      {{ revealed ? 'Aufgedeckt — Schiedsrichter kann prüfen' : hiddenHint }}
    </p>
    <ul ref="list" class="reveal-panel__list">
      <PlayedSongRow
        v-for="song in songs"
        :key="song.round"
        :round="song.round"
        :title="song.title"
        :artist="song.artist"
      />
      <li v-if="songs.length === 0" class="reveal-panel__empty">Noch kein Song gespielt.</li>
    </ul>
  </div>
</template>

<style scoped>
.reveal-panel {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.reveal-panel__hint {
  font-size: 0.9rem;
  margin: 0 0 var(--space-2);
  padding: var(--space-2);
  border: var(--border-width-thin) dashed var(--color-line);
  min-height: 3.2em;
}

.reveal-panel--revealed .reveal-panel__hint {
  background: var(--color-accent);
  color: var(--color-on-accent);
  border-style: solid;
}

.reveal-panel__list {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  list-style: none;
  margin: 0;
  padding: 0 var(--space-1) 0 0;
}

.reveal-panel__empty {
  font-size: 0.9rem;
  opacity: 0.7;
  padding: var(--space-2) 0;
}
</style>
