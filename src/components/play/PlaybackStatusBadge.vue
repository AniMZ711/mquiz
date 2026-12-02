<script setup lang="ts">
import ComicBadge from '@/components/shared/ComicBadge.vue'

defineProps<{ playing: boolean }>()
</script>

<template>
  <ComicBadge :variant="playing ? 'accent' : 'default'">
    {{ playing ? '▶ Clip läuft …' : 'Bereit' }}
  </ComicBadge>
</template>
