<script setup lang="ts">
import type { VisiblePlayedSong } from '@/domain/game/model/types'
import PlayedSongRow from '@/components/reveal/PlayedSongRow.vue'

withDefaults(
  defineProps<{
    songs: VisiblePlayedSong[]
    revealed: boolean
    hiddenHint?: string
  }>(),
  { hiddenHint: 'Verdeckt, bis "Stop & aufdecken" gedrückt wird' },
)
</script>

<template>
  <div class="reveal-panel">
    <p class="reveal-panel__hint">
      {{ revealed ? 'Aufgedeckt — Schiedsrichter kann prüfen' : hiddenHint }}
    </p>
    <ul class="reveal-panel__list">
      <PlayedSongRow
        v-for="song in songs"
        :key="song.round"
        :round="song.round"
        :title="song.title"
        :artist="song.artist"
      />
    </ul>
    <p v-if="songs.length === 0" class="reveal-panel__empty">Noch kein Song gespielt.</p>
  </div>
</template>

<style scoped>
.reveal-panel__hint {
  font-size: 0.9rem;
  margin: 0 0 var(--space-2);
}

.reveal-panel__list {
  list-style: none;
  margin: 0;
  padding: 0;
}

.reveal-panel__empty {
  font-size: 0.9rem;
  opacity: 0.7;
}
</style>
