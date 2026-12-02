<script setup lang="ts">
import {
  CLIP_STARTS,
  CLIP_START_DESCRIPTIONS,
  CLIP_START_LABELS,
} from '@/domain/settings/clipStart'
import type { ClipStart } from '@/domain/settings/clipStart'

const props = defineProps<{ modelValue: ClipStart }>()
defineEmits<{ 'update:modelValue': [ClipStart] }>()
</script>

<template>
  <fieldset class="clip-start-picker">
    <legend class="clip-start-picker__legend">Songstart</legend>
    <div class="clip-start-picker__options">
      <button
        v-for="start in CLIP_STARTS"
        :key="start"
        type="button"
        class="clip-start-picker__option"
        :class="{ 'clip-start-picker__option--active': modelValue === start }"
        @click="$emit('update:modelValue', start)"
      >
        {{ CLIP_START_LABELS[start] }}
      </button>
    </div>
    <p class="clip-start-picker__hint">{{ CLIP_START_DESCRIPTIONS[props.modelValue] }}</p>
  </fieldset>
</template>

<style scoped>
.clip-start-picker {
  border: none;
  padding: 0;
  margin: 0;
}

.clip-start-picker__legend {
  font-size: 0.75rem;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.12em;
  color: var(--color-ink-muted);
  padding: 0;
  margin-bottom: var(--space-2);
}

.clip-start-picker__options {
  display: flex;
  gap: var(--space-2);
  flex-wrap: wrap;
}

.clip-start-picker__option {
  padding: var(--space-2) var(--space-3);
  background: var(--color-paper-muted);
  border: var(--border-width-thin) solid var(--color-line);
  border-radius: var(--border-radius);
  cursor: pointer;
  font-family: var(--font-body);
}

.clip-start-picker__option--active {
  background: var(--color-accent);
  color: var(--color-on-accent);
  border-color: var(--color-accent);
}

.clip-start-picker__hint {
  margin-top: var(--space-2);
  font-size: 0.85rem;
  opacity: 0.8;
}
</style>
