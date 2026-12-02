<template>
  <section class="comic-panel">
    <h2 v-if="$slots.title" class="comic-panel__title"><slot name="title" /></h2>
    <div class="comic-panel__body">
      <slot />
    </div>
  </section>
</template>

<style scoped>
.comic-panel {
  background: var(--color-paper);
  border: var(--border-width) solid var(--color-ink);
  border-radius: var(--border-radius);
  box-shadow: var(--shadow-flat);
  padding: var(--space-4);
}

.comic-panel__title {
  font-size: 1.75rem;
  margin-bottom: var(--space-3);
}
</style>
