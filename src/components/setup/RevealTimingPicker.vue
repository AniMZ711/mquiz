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
  font-family: var(--font-display);
  font-size: 1.1rem;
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
  background: var(--color-paper);
  border: var(--border-width-thin) solid var(--color-ink);
  border-radius: var(--border-radius);
  cursor: pointer;
  font-family: var(--font-body);
}

.reveal-timing-picker__option--active {
  background: var(--color-accent);
  color: var(--color-on-accent);
  border-width: var(--border-width);
}

.reveal-timing-picker__hint {
  margin-top: var(--space-2);
  font-size: 0.85rem;
  opacity: 0.8;
}
</style>
