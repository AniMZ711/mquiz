<script setup lang="ts">
defineProps<{ disabled?: boolean; playing?: boolean; label: string }>()
defineEmits<{ play: [] }>()
</script>

<template>
  <button
    type="button"
    class="clip-play-button"
    :class="{ 'clip-play-button--playing': playing }"
    :disabled="disabled"
    aria-keyshortcuts="Space"
    @click="$emit('play')"
  >
    <span class="clip-play-button__icon" aria-hidden="true">{{ playing ? '♪' : '▶' }}</span>
    <span class="clip-play-button__label">{{ label }}</span>
    <kbd class="clip-play-button__shortcut" aria-hidden="true">Leertaste</kbd>
  </button>
</template>

<style scoped>
.clip-play-button {
  width: clamp(8.5rem, 32vmin, 17rem);
  aspect-ratio: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
  background: var(--color-accent);
  color: var(--color-on-accent);
  border: var(--border-width) solid var(--color-accent);
  border-radius: 50%;
  outline: var(--border-width-thin) solid var(--color-ink);
  outline-offset: 6px;
  cursor: pointer;
  font-family: var(--font-body);
  font-weight: 900;
  transition:
    background 0.08s linear,
    color 0.08s linear,
    transform 0.05s linear;
}

.clip-play-button:hover:not(:disabled) {
  background: var(--color-ink);
  border-color: var(--color-ink);
  color: var(--color-paper);
}

.clip-play-button:active:not(:disabled) {
  transform: translate(3px, 3px);
}

.clip-play-button:focus-visible {
  outline: var(--border-width) solid var(--color-accent);
  outline-offset: 10px;
}

.clip-play-button:disabled {
  cursor: not-allowed;
  background: var(--color-paper-muted);
  border-color: var(--color-line);
  outline-color: var(--color-line);
  color: var(--color-ink-muted);
}

.clip-play-button--playing:disabled {
  background: var(--color-accent);
  color: var(--color-on-accent);
  border-color: var(--color-accent);
  outline-color: var(--color-ink);
  opacity: 1;
}

.clip-play-button__icon {
  font-size: clamp(3rem, 11vmin, 5.5rem);
  line-height: 1;
}

.clip-play-button--playing .clip-play-button__icon {
  animation: clip-play-pulse 0.9s ease-in-out infinite alternate;
}

.clip-play-button__label {
  font-size: clamp(0.85rem, 2.2vmin, 1.1rem);
  text-transform: uppercase;
  letter-spacing: 0.1em;
  text-align: center;
  padding: 0 var(--space-3);
}

.clip-play-button__shortcut {
  font-family: var(--font-body);
  font-size: 0.6rem;
  padding: 3px 5px;
  border: var(--border-width-thin) solid currentColor;
  opacity: 0.65;
}

@keyframes clip-play-pulse {
  from {
    transform: scale(1);
  }
  to {
    transform: scale(1.06);
  }
}

@media (prefers-reduced-motion: reduce) {
  .clip-play-button--playing .clip-play-button__icon {
    animation: none;
  }
}
</style>
