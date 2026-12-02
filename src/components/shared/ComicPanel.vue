<script setup lang="ts">
/** `fill`: the panel stretches to its container and its body becomes a flex column that can scroll. */
withDefaults(defineProps<{ fill?: boolean }>(), { fill: false })
</script>

<template>
  <section class="comic-panel" :class="{ 'comic-panel--fill': fill }">
    <h2 v-if="$slots.title" class="comic-panel__title"><slot name="title" /></h2>
    <div class="comic-panel__body">
      <slot />
    </div>
  </section>
</template>

<style scoped>
.comic-panel {
  background: var(--color-surface);
  border: var(--border-width-thin) solid var(--color-ink);
  border-radius: 0;
  padding: var(--space-4);
}

.comic-panel__title {
  display: inline-block;
  font-size: 1.6rem;
  font-weight: 900;
  text-transform: uppercase;
  letter-spacing: -0.01em;
  line-height: 1;
  padding-bottom: var(--space-1);
  border-bottom: 5px solid var(--color-accent);
  margin-bottom: var(--space-4);
}

.comic-panel--fill {
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.comic-panel--fill > .comic-panel__body {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}
</style>
