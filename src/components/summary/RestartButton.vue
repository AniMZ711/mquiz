<script setup lang="ts">
import ComicButton from '@/components/shared/ComicButton.vue'

defineEmits<{ restart: [] }>()
</script>

<template>
  <ComicButton variant="accent" @click="$emit('restart')">Neue Runde starten</ComicButton>
</template>
