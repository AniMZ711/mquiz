<script setup lang="ts">
withDefaults(
  defineProps<{
    modelValue: string
    label: string
    placeholder?: string
    error?: string | null
  }>(),
  { placeholder: '', error: null },
)

defineEmits<{ 'update:modelValue': [string] }>()
</script>

<template>
  <label class="playlist-input">
    <span class="playlist-input__label">{{ label }}</span>
    <input
      class="playlist-input__field"
      type="text"
      :value="modelValue"
      :placeholder="placeholder"
      @input="$emit('update:modelValue', ($event.target as HTMLInputElement).value)"
    />
    <span v-if="error" class="playlist-input__error">{{ error }}</span>
  </label>
</template>

<style scoped>
.playlist-input {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}

.playlist-input__label {
  font-size: 0.75rem;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.12em;
  color: var(--color-ink-muted);
}

.playlist-input__field {
  font-family: var(--font-body);
  font-size: 1rem;
  padding: var(--space-2);
  border: var(--border-width-thin) solid var(--color-line);
  border-radius: var(--border-radius);
  background: var(--color-paper);
  color: var(--color-ink);
}

.playlist-input__field:focus {
  outline: var(--border-width-thin) solid var(--color-accent);
  outline-offset: 2px;
}

.playlist-input__error {
  color: var(--color-danger);
  font-size: 0.9rem;
}
</style>
