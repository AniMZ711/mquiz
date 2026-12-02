<script setup lang="ts">
import {
  REVEAL_TIMINGS,
  REVEAL_TIMING_DESCRIPTIONS,
  REVEAL_TIMING_LABELS,
} from '@/domain/settings/revealTiming'
import type { RevealTiming } from '@/domain/settings/revealTiming'

const props = defineProps<{ modelValue: RevealTiming }>()
defineEmits<{ 'update:modelValue': [RevealTiming] }>()
</script>

<template>
  <fieldset class="reveal-timing-picker">
    <legend class="reveal-timing-picker__legend">Auflösen</legend>
    <div class="reveal-timing-picker__options">
      <button
        v-for="timing in REVEAL_TIMINGS"
        :key="timing"
        type="button"
        class="reveal-timing-picker__option"
        :class="{ 'reveal-timing-picker__option--active': modelValue === timing }"
        @click="$emit('update:modelValue', timing)"
      >
        {{ REVEAL_TIMING_LABELS[timing] }}
      </button>
    </div>
    <p class="reveal-timing-picker__hint">{{ REVEAL_TIMING_DESCRIPTIONS[props.modelValue] }}</p>
  </fieldset>
</template>

<style scoped>
.reveal-timing-picker {
  border: none;
  padding: 0;
  margin: 0;
}

.reveal-timing-picker__legend {
  font-size: 0.75rem;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.12em;
  color: var(--color-ink-muted);
  padding: 0;
  margin-bottom: var(--space-2);
}

.reveal-timing-picker__options {
  display: flex;
  gap: var(--space-2);
  flex-wrap: wrap;
}

.reveal-timing-picker__option {
  padding: var(--space-2) var(--space-3);
  background: var(--color-paper-muted);
  border: var(--border-width-thin) solid var(--color-line);
  border-radius: var(--border-radius);
  cursor: pointer;
  font-family: var(--font-body);
}

.reveal-timing-picker__option--active {
  background: var(--color-accent);
  color: var(--color-on-accent);
  border-color: var(--color-accent);
}

.reveal-timing-picker__hint {
  margin-top: var(--space-2);
  font-size: 0.85rem;
  opacity: 0.8;
}
</style>
