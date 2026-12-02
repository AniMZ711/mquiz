<script setup lang="ts">
import type { VisiblePlayedSong } from '@/domain/game/model/types'
import PlayedSongRow from '@/components/reveal/PlayedSongRow.vue'

withDefaults(defineProps<{ songs: VisiblePlayedSong[]; playingRound?: number | null }>(), {
  playingRound: null,
})
defineEmits<{ play: [round: number] }>()
</script>

<template>
  <ul class="session-summary-list">
    <PlayedSongRow
      v-for="song in songs"
      :key="song.round"
      :round="song.round"
      :title="song.title"
      :artist="song.artist"
      playable
      :playing="song.round === playingRound"
      @play="$emit('play', song.round)"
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
