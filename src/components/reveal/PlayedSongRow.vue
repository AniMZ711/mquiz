<script setup lang="ts">
withDefaults(
  defineProps<{
    round: number
    title: string | null
    artist: string | null
    /** Renders the row as a button that emits `play` (summary screen). */
    playable?: boolean
    playing?: boolean
  }>(),
  { playable: false, playing: false },
)
defineEmits<{ play: [] }>()
</script>

<template>
  <li
    class="played-song-row"
    :class="{
      'played-song-row--hidden': title === null,
      'played-song-row--playing': playing,
    }"
  >
    <component
      :is="playable ? 'button' : 'div'"
      class="played-song-row__content"
      :class="{ 'played-song-row__content--playable': playable }"
      :type="playable ? 'button' : undefined"
      :aria-pressed="playable ? playing : undefined"
      :aria-label="
        playable
          ? `${playing ? 'Stoppen' : 'Abspielen'}: ${title ?? 'Song'} – ${artist ?? ''}`
          : undefined
      "
      @click="playable && $emit('play')"
    >
      <span class="played-song-row__round">
        <span v-if="playable" class="played-song-row__icon" aria-hidden="true">{{
          playing ? '■' : '▶'
        }}</span>
        #{{ round }}
      </span>
      <span class="played-song-row__title" :title="title ?? undefined">{{ title ?? '???' }}</span>
      <span class="played-song-row__artist" :title="artist ?? undefined">{{
        artist ?? '???'
      }}</span>
    </component>
  </li>
</template>

<style scoped>
.played-song-row {
  border-bottom: var(--border-width-thin) solid var(--color-line);
}

.played-song-row__content {
  display: grid;
  grid-template-columns: 3rem minmax(0, 1fr) minmax(0, 1fr);
  gap: var(--space-2);
  align-items: baseline;
  width: 100%;
  padding: var(--space-2) 0;
  font-family: var(--font-body);
  font-size: inherit;
  color: inherit;
  text-align: left;
}

.played-song-row__content--playable {
  grid-template-columns: 4.5rem minmax(0, 1fr) minmax(0, 1fr);
  background: none;
  border: none;
  padding-inline: var(--space-1);
  cursor: pointer;
}

.played-song-row__content--playable:hover {
  background: var(--color-halftone);
}

.played-song-row__content--playable:focus-visible {
  outline: var(--border-width-thin) solid var(--color-accent);
  outline-offset: -2px;
}

.played-song-row--playing .played-song-row__content {
  background: var(--color-accent);
  color: var(--color-on-accent);
  font-weight: bold;
}

.played-song-row__icon {
  display: inline-block;
  width: 1.2em;
}

.played-song-row__title,
.played-song-row__artist {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.played-song-row__round {
  font-family: var(--font-display);
  font-size: 1.15rem;
}

.played-song-row--hidden .played-song-row__title,
.played-song-row--hidden .played-song-row__artist {
  opacity: 0.35;
  letter-spacing: 0.2em;
}
</style>
