<script setup lang="ts">
withDefaults(
  defineProps<{
    variant?: 'primary' | 'accent' | 'danger'
    disabled?: boolean
  }>(),
  { variant: 'primary', disabled: false },
)

defineEmits<{ click: [MouseEvent] }>()
</script>

<template>
  <button
    class="comic-button"
    :class="`comic-button--${variant}`"
    :disabled="disabled"
    @click="(e) => $emit('click', e)"
  >
    <slot />
  </button>
</template>

<style scoped>
.comic-button {
  font-family: var(--font-display);
  font-size: 1.25rem;
  letter-spacing: 0.03em;
  padding: var(--space-2) var(--space-4);
  background: var(--color-paper);
  color: var(--color-ink);
  border: var(--border-width) solid var(--color-ink);
  border-radius: var(--border-radius);
  box-shadow: var(--shadow-flat);
  cursor: pointer;
  transition:
    transform 0.05s ease,
    box-shadow 0.05s ease;
}

.comic-button:active:not(:disabled) {
  transform: translate(4px, 4px);
  box-shadow: 0 0 0 var(--color-ink);
}

.comic-button:disabled {
  cursor: not-allowed;
  opacity: 0.4;
  box-shadow: var(--shadow-flat-sm);
}

.comic-button--accent {
  background: var(--color-accent);
}

.comic-button--danger {
  background: var(--color-danger);
  color: var(--color-paper);
}
</style>
