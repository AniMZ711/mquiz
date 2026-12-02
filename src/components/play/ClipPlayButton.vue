<script setup lang="ts">
import ComicButton from '@/components/shared/ComicButton.vue'

defineProps<{ disabled?: boolean; label?: string }>()
defineEmits<{ play: [] }>()
</script>

<template>
  <ComicButton variant="accent" :disabled="disabled" @click="$emit('play')">
    {{ label ?? 'Clip abspielen' }}
  </ComicButton>
</template>
