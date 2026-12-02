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
  border: var(--border-width) solid var(--color-ink);
  border-radius: 50%;
  box-shadow: 10px 10px 0 var(--color-ink);
  cursor: pointer;
  font-family: var(--font-display);
  transition:
    transform 0.05s ease,
    box-shadow 0.05s ease;
}

.clip-play-button:hover:not(:disabled) {
  transform: translate(-2px, -2px) rotate(-2deg);
  box-shadow: 12px 12px 0 var(--color-ink);
}

.clip-play-button:active:not(:disabled) {
  transform: translate(8px, 8px);
  box-shadow: 0 0 0 var(--color-ink);
}

.clip-play-button:focus-visible {
  outline: var(--border-width) dashed var(--color-ink);
  outline-offset: 6px;
}

.clip-play-button:disabled {
  cursor: not-allowed;
  background: var(--color-paper-muted);
  box-shadow: 5px 5px 0 var(--color-ink);
}

.clip-play-button--playing:disabled {
  background: var(--color-accent);
  color: var(--color-on-accent);
  opacity: 1;
}

.clip-play-button__icon {
  font-size: clamp(3rem, 11vmin, 5.5rem);
  line-height: 1;
}

.clip-play-button--playing .clip-play-button__icon {
  animation: clip-play-bounce 0.6s ease-in-out infinite alternate;
}

.clip-play-button__label {
  font-size: clamp(1.1rem, 3vmin, 1.6rem);
  letter-spacing: 0.03em;
  text-align: center;
  padding: 0 var(--space-3);
}

.clip-play-button__shortcut {
  font-family: var(--font-body);
  font-size: 0.65rem;
  padding: 2px 5px;
  border: var(--border-width-thin) solid currentColor;
  opacity: 0.6;
}

@keyframes clip-play-bounce {
  from {
    transform: translateY(0) scale(1);
  }
  to {
    transform: translateY(-6px) scale(1.08);
  }
}

@media (prefers-reduced-motion: reduce) {
  .clip-play-button--playing .clip-play-button__icon {
    animation: none;
  }
}
</style>
