<script setup lang="ts">
const PRESETS = [10, 20, 30] as const

defineProps<{ modelValue: number }>()
defineEmits<{ 'update:modelValue': [number] }>()
</script>

<template>
  <fieldset class="round-count-picker">
    <legend class="round-count-picker__legend">Anzahl Songs</legend>
    <div class="round-count-picker__row">
      <button
        v-for="preset in PRESETS"
        :key="preset"
        type="button"
        class="round-count-picker__preset"
        :class="{ 'round-count-picker__preset--active': modelValue === preset }"
        @click="$emit('update:modelValue', preset)"
      >
        {{ preset }}
      </button>
      <input
        class="round-count-picker__custom"
        type="number"
        min="1"
        :value="modelValue"
        @input="$emit('update:modelValue', Number(($event.target as HTMLInputElement).value) || 1)"
      />
    </div>
  </fieldset>
</template>

<style scoped>
.round-count-picker {
  border: none;
  padding: 0;
  margin: 0;
}

.round-count-picker__legend {
  font-size: 0.75rem;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.12em;
  color: var(--color-ink-muted);
  padding: 0;
  margin-bottom: var(--space-2);
}

.round-count-picker__row {
  display: flex;
  gap: var(--space-2);
  align-items: center;
  flex-wrap: wrap;
}

.round-count-picker__preset {
  padding: var(--space-2) var(--space-3);
  background: var(--color-paper-muted);
  border: var(--border-width-thin) solid var(--color-line);
  border-radius: var(--border-radius);
  cursor: pointer;
  font-family: var(--font-body);
}

.round-count-picker__preset--active {
  background: var(--color-accent);
  color: var(--color-on-accent);
  border-color: var(--color-accent);
}

.round-count-picker__custom {
  width: 5rem;
  padding: var(--space-2);
  border: var(--border-width-thin) solid var(--color-line);
  border-radius: var(--border-radius);
  font-family: var(--font-body);
  font-size: 1rem;
}
</style>
