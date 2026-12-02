<script setup lang="ts">
import ComicButton from '@/components/shared/ComicButton.vue'

defineProps<{ disabled?: boolean }>()
defineEmits<{ replay: []; otherPart: [] }>()
</script>

<template>
  <ComicButton
    :disabled="disabled"
    shortcut="R"
    title="Den gleichen Ausschnitt nochmal abspielen"
    @click="$emit('replay')"
  >
    ↺ Nochmal hören
  </ComicButton>
  <ComicButton
    :disabled="disabled"
    shortcut="A"
    title="Eine andere Stelle desselben Songs abspielen"
    @click="$emit('otherPart')"
  >
    ⇄ Andere Stelle
  </ComicButton>
</template>
