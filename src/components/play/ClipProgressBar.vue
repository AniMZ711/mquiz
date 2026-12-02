<script setup lang="ts">
/**
 * Fixed-height bar that fills over the clip's duration. `clipKey` changes for
 * every started clip (first play or replay) so the animation restarts.
 */
defineProps<{ clipKey: string | null; durationMs: number; playing: boolean }>()
</script>

<template>
  <div class="clip-progress" role="presentation">
    <div
      v-if="playing && clipKey"
      :key="clipKey"
      class="clip-progress__fill"
      :style="{ animationDuration: `${durationMs}ms` }"
    />
  </div>
</template>

<style scoped>
.clip-progress {
  width: min(100%, 24rem);
  height: 12px;
  border: var(--border-width-thin) solid var(--color-ink);
  background: var(--color-paper);
  overflow: hidden;
}

.clip-progress__fill {
  height: 100%;
  width: 100%;
  transform-origin: left;
  background: var(--color-accent);
  animation-name: clip-progress-fill;
  animation-timing-function: linear;
  animation-fill-mode: forwards;
}

@keyframes clip-progress-fill {
  from {
    transform: scaleX(0);
  }
  to {
    transform: scaleX(1);
  }
}
</style>
