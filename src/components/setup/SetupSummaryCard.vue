<script setup lang="ts">
import { DIFFICULTY_LABELS } from '@/domain/settings/difficulty'
import type { Difficulty } from '@/domain/settings/difficulty'
import { REVEAL_TIMING_LABELS } from '@/domain/settings/revealTiming'
import type { RevealTiming } from '@/domain/settings/revealTiming'
import { CLIP_START_LABELS, type ClipStart } from '@/domain/settings/clipStart'
import ComicBadge from '@/components/shared/ComicBadge.vue'

defineProps<{
  playlistName: string
  difficulty: Difficulty
  totalRounds: number
  revealTiming: RevealTiming
  clipStart: ClipStart
}>()
</script>

<template>
  <div class="setup-summary">
    <ComicBadge>{{ playlistName }}</ComicBadge>
    <ComicBadge variant="accent">{{ DIFFICULTY_LABELS[difficulty] }}</ComicBadge>
    <ComicBadge>{{ totalRounds }} Songs</ComicBadge>
    <ComicBadge>{{ CLIP_START_LABELS[clipStart] }}</ComicBadge>
    <ComicBadge>{{ REVEAL_TIMING_LABELS[revealTiming] }}</ComicBadge>
  </div>
</template>

<style scoped>
.setup-summary {
  display: flex;
  gap: var(--space-2);
  flex-wrap: wrap;
}
</style>
