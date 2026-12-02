<script setup lang="ts">
withDefaults(
  defineProps<{
    variant?: 'primary' | 'accent' | 'danger'
    disabled?: boolean
    /** Keyboard key shown as a small hint, e.g. "R". */
    shortcut?: string
  }>(),
  { variant: 'primary', disabled: false, shortcut: undefined },
)

defineEmits<{ click: [MouseEvent] }>()
</script>

<template>
  <button
    type="button"
    class="comic-button"
    :class="`comic-button--${variant}`"
    :disabled="disabled"
    :aria-keyshortcuts="shortcut"
    @click="(e) => $emit('click', e)"
  >
    <span class="comic-button__label"><slot /></span>
    <kbd v-if="shortcut" class="comic-button__shortcut" aria-hidden="true">{{ shortcut }}</kbd>
  </button>
</template>

<style scoped>
.comic-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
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
  white-space: nowrap;
  transition:
    transform 0.05s ease,
    box-shadow 0.05s ease;
}

.comic-button:hover:not(:disabled) {
  transform: translate(-1px, -1px);
  box-shadow: 7px 7px 0 var(--color-ink);
}

.comic-button:active:not(:disabled) {
  transform: translate(4px, 4px);
  box-shadow: 0 0 0 var(--color-ink);
}

.comic-button:focus-visible {
  outline: var(--border-width) dashed var(--color-ink);
  outline-offset: 4px;
}

.comic-button:disabled {
  cursor: not-allowed;
  opacity: 0.4;
  box-shadow: var(--shadow-flat-sm);
}

.comic-button--accent {
  background: var(--color-accent);
  color: var(--color-on-accent);
}

.comic-button--danger {
  background: var(--color-danger);
  color: var(--color-paper);
}

.comic-button__shortcut {
  font-family: var(--font-body);
  font-size: 0.7rem;
  line-height: 1;
  padding: 2px 5px;
  border: var(--border-width-thin) solid currentColor;
  opacity: 0.75;
}
</style>
