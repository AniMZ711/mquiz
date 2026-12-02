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
  font-family: var(--font-display);
  font-size: 0.95rem;
  padding: var(--space-1) var(--space-2);
  border: var(--border-width-thin) solid var(--color-ink);
  border-radius: var(--border-radius);
  background: var(--color-paper);
}

.comic-badge--accent {
  background: var(--color-accent);
  color: var(--color-on-accent);
}
</style>
