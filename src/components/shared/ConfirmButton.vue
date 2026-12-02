<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import ComicButton from '@/components/shared/ComicButton.vue'

const props = withDefaults(
  defineProps<{
    variant?: 'primary' | 'accent' | 'danger'
    disabled?: boolean
    /** When false the first click confirms right away. */
    requireConfirm?: boolean
    confirmLabel?: string
    /** How long the "are you sure?" state stays armed. */
    timeoutMs?: number
  }>(),
  {
    variant: 'danger',
    disabled: false,
    requireConfirm: true,
    confirmLabel: 'Sicher? Nochmal klicken',
    timeoutMs: 3000,
  },
)

const emit = defineEmits<{ confirm: [] }>()

const armed = ref(false)
let timer: ReturnType<typeof setTimeout> | null = null

function disarm(): void {
  armed.value = false
  if (timer !== null) clearTimeout(timer)
  timer = null
}

function onClick(): void {
  if (!props.requireConfirm || armed.value) {
    disarm()
    emit('confirm')
    return
  }
  armed.value = true
  timer = setTimeout(disarm, props.timeoutMs)
}

onBeforeUnmount(disarm)
</script>

<template>
  <ComicButton
    class="confirm-button"
    :class="{ 'confirm-button--armed': armed }"
    :variant="armed ? 'accent' : variant"
    :disabled="disabled"
    @click="onClick"
    @blur="disarm"
  >
    <span aria-live="polite">{{ armed ? confirmLabel : '' }}</span>
    <slot v-if="!armed" />
  </ComicButton>
</template>

<style scoped>
.confirm-button {
  min-width: 14rem;
}

.confirm-button--armed {
  animation: confirm-shake 0.3s ease;
}

@keyframes confirm-shake {
  25% {
    transform: translateX(-3px);
  }
  75% {
    transform: translateX(3px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .confirm-button--armed {
    animation: none;
  }
}
</style>
