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
/* Stamp-style button: hard edges, heavy border, inverts on hover. */
.comic-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
  font-family: var(--font-body);
  font-size: 1rem;
  font-weight: 900;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  padding: 0.75rem var(--space-4);
  background: var(--color-paper);
  color: var(--color-ink);
  border: var(--border-width) solid var(--color-ink);
  border-radius: 0;
  cursor: pointer;
  white-space: nowrap;
  transition:
    background 0.08s linear,
    color 0.08s linear,
    transform 0.05s linear;
}

.comic-button:hover:not(:disabled) {
  background: var(--color-ink);
  color: var(--color-paper);
}

.comic-button:active:not(:disabled) {
  transform: translate(2px, 2px);
}

.comic-button:focus-visible {
  outline: var(--border-width) solid var(--color-accent);
  outline-offset: 3px;
}

.comic-button:disabled {
  cursor: not-allowed;
  opacity: 0.35;
}

.comic-button--accent {
  background: var(--color-accent);
  border-color: var(--color-accent);
  color: var(--color-on-accent);
}

.comic-button--accent:hover:not(:disabled) {
  border-color: var(--color-ink);
}

.comic-button--danger {
  background: var(--color-danger);
  border-color: var(--color-danger);
  color: var(--color-ink);
}

.comic-button__shortcut {
  font-family: var(--font-body);
  font-size: 0.65rem;
  line-height: 1;
  padding: 3px 5px;
  border: var(--border-width-thin) solid currentColor;
  opacity: 0.65;
}
</style>
