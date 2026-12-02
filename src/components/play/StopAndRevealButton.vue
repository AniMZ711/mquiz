<script setup lang="ts">
import ComicButton from '@/components/shared/ComicButton.vue'

defineProps<{ revealed: boolean; disabled?: boolean }>()
defineEmits<{ toggle: [] }>()
</script>

<template>
  <ComicButton variant="danger" :disabled="disabled" shortcut="S" @click="$emit('toggle')">
    {{ revealed ? 'Verstecken & weiter' : 'Stop & aufdecken' }}
  </ComicButton>
</template>
