<script setup lang="ts">
import {
  DIFFICULTIES,
  DIFFICULTY_CLIP_DURATION_MS,
  DIFFICULTY_LABELS,
} from '@/domain/settings/difficulty'
import type { Difficulty } from '@/domain/settings/difficulty'

defineProps<{ modelValue: Difficulty }>()
defineEmits<{ 'update:modelValue': [Difficulty] }>()
</script>

<template>
  <fieldset class="difficulty-picker">
    <legend class="difficulty-picker__legend">Schwierigkeit</legend>
    <div class="difficulty-picker__options">
      <button
        v-for="difficulty in DIFFICULTIES"
        :key="difficulty"
        type="button"
        class="difficulty-picker__option"
        :class="{ 'difficulty-picker__option--active': modelValue === difficulty }"
        @click="$emit('update:modelValue', difficulty)"
      >
        <span class="difficulty-picker__label">{{ DIFFICULTY_LABELS[difficulty] }}</span>
        <span class="difficulty-picker__duration"
          >{{ DIFFICULTY_CLIP_DURATION_MS[difficulty] / 1000 }}s Clip</span
        >
      </button>
    </div>
  </fieldset>
</template>

<style scoped>
.difficulty-picker {
  border: none;
  padding: 0;
  margin: 0;
}

.difficulty-picker__legend {
  font-size: 0.75rem;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.12em;
  color: var(--color-ink-muted);
  padding: 0;
  margin-bottom: var(--space-2);
}

.difficulty-picker__options {
  display: flex;
  gap: var(--space-2);
  flex-wrap: wrap;
}

.difficulty-picker__option {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-1);
  padding: var(--space-2) var(--space-3);
  background: var(--color-paper-muted);
  border: var(--border-width-thin) solid var(--color-line);
  border-radius: var(--border-radius);
  cursor: pointer;
  font-family: var(--font-body);
}

.difficulty-picker__option--active {
  background: var(--color-accent);
  color: var(--color-on-accent);
  border-color: var(--color-accent);
}

.difficulty-picker__duration {
  font-size: 0.8rem;
}
</style>
