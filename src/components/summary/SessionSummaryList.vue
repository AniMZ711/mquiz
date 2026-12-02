<script setup lang="ts">
import type { VisiblePlayedSong } from '@/domain/game/model/types'
import PlayedSongRow from '@/components/reveal/PlayedSongRow.vue'

defineProps<{ songs: VisiblePlayedSong[] }>()
</script>

<template>
  <ul class="session-summary-list">
    <PlayedSongRow
      v-for="song in songs"
      :key="song.round"
      :round="song.round"
      :title="song.title"
      :artist="song.artist"
    />
  </ul>
</template>

<style scoped>
.session-summary-list {
  list-style: none;
  margin: 0;
  padding: 0;
}
</style>
