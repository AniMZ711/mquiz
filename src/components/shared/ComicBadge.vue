<script setup lang="ts">
withDefaults(defineProps<{ variant?: 'default' | 'accent' }>(), { variant: 'default' })
</script>

<template>
  <span class="comic-badge" :class="`comic-badge--${variant}`">
    <slot />
  </span>
</template>

<style scoped>
.comic-badge {
  display: inline-block;
  font-size: 0.75rem;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  padding: var(--space-1) var(--space-2);
  border: var(--border-width-thin) solid var(--color-line);
  border-radius: var(--border-radius);
  background: transparent;
  color: var(--color-ink);
}

.comic-badge--accent {
  background: var(--color-accent);
  color: var(--color-on-accent);
  border-color: var(--color-accent);
}
</style>
