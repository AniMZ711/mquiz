<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useGameSessionStore } from '@/stores/gameSession.store'
import { useSpotifyAuthStore } from '@/stores/spotifyAuth.store'
import { createMusicProvider } from '@/infrastructure/createMusicProvider'
import { DIFFICULTY_CLIP_DURATION_MS, DIFFICULTY_LABELS } from '@/domain/settings/difficulty'
import { MusicProviderError } from '@/domain/music-provider/MusicProvider'
import ComicPanel from '@/components/shared/ComicPanel.vue'
import ConfirmButton from '@/components/shared/ConfirmButton.vue'
import RoundCounter from '@/components/play/RoundCounter.vue'
import PlaybackStatusBadge from '@/components/play/PlaybackStatusBadge.vue'
import ClipPlayButton from '@/components/play/ClipPlayButton.vue'
import ClipProgressBar from '@/components/play/ClipProgressBar.vue'
import ReplayControls from '@/components/play/ReplayControls.vue'
import StopAndRevealButton from '@/components/play/StopAndRevealButton.vue'
import RevealPanel from '@/components/reveal/RevealPanel.vue'

const router = useRouter()
const gameSession = useGameSessionStore()
const spotifyAuth = useSpotifyAuthStore()
const error = ref<string | null>(null)
/** Guards against double-clicks while a provider call is in flight. */
const busy = ref(false)

const config = computed(() => gameSession.state.config)
const isAnytimeReveal = computed(() => config.value?.revealTiming === 'anytime')
const clipDurationMs = computed(() =>
  config.value ? DIFFICULTY_CLIP_DURATION_MS[config.value.difficulty] : 0,
)

const canPlayNext = computed(
  () =>
    !busy.value && !gameSession.isClipPlaying && !gameSession.isComplete && !gameSession.isRevealed,
)
const canReplay = computed(() => !busy.value && gameSession.canReplay)
const canToggleReveal = computed(
  () => !busy.value && gameSession.currentRound > 0 && gameSession.canRevealNow,
)

const playLabel = computed(() => {
  if (gameSession.isClipPlaying) return 'Läuft …'
  if (gameSession.isComplete) return 'Alle gespielt'
  if (gameSession.isRevealed) return 'Erst verstecken'
  return gameSession.currentRound === 0 ? 'Los geht’s!' : 'Nächster Song'
})

const stageHint = computed(() => {
  if (gameSession.isClipPlaying) return `Runde ${gameSession.currentRound} läuft — gut zuhören!`
  if (gameSession.isRevealed) return 'Liste aufgedeckt — Schiedsrichter prüft'
  if (gameSession.isComplete) return 'Alle Runden gespielt — jetzt auswerten'
  if (gameSession.currentRound === 0) return 'Bereit für den ersten Song'
  return `Nicht erkannt? Nochmal hören oder eine andere Stelle spielen.`
})

onMounted(() => {
  if (gameSession.state.status === 'ended') {
    void router.replace({ name: 'summary' })
    return
  }
  if (!gameSession.isSessionActive) {
    void router.replace({ name: 'setup' })
    return
  }
  if (!gameSession.hasProvider) {
    // Page was reloaded: the game log survived in storage, the provider did not.
    try {
      gameSession.restoreProvider(
        createMusicProvider(gameSession.state.providerId ?? 'fake', spotifyAuth.client),
      )
    } catch {
      error.value = 'Spiel konnte nicht wiederhergestellt werden. Bitte neues Spiel starten.'
    }
  }
  window.addEventListener('keydown', onKeydown)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
})

async function run(action: () => Promise<void>, failure: string): Promise<void> {
  if (busy.value) return
  error.value = null
  busy.value = true
  try {
    await action()
  } catch (e) {
    error.value =
      e instanceof MusicProviderError && e.code === 'PLAYLIST_EXHAUSTED'
        ? 'Die Playlist ist durch – alle Songs wurden schon gespielt. Beende das Spiel, um die Auswertung zu sehen.'
        : failure
  } finally {
    busy.value = false
  }
}

function playNext(): Promise<void> {
  return run(() => gameSession.playNextRound(), 'Song konnte nicht abgespielt werden.')
}

function replay(): Promise<void> {
  return run(() => gameSession.replayClip(), 'Clip konnte nicht wiederholt werden.')
}

function playOtherPart(): Promise<void> {
  return run(() => gameSession.playOtherSegment(), 'Andere Stelle konnte nicht abgespielt werden.')
}

function toggleReveal(): Promise<void> {
  return run(async () => {
    if (gameSession.isRevealed) {
      gameSession.hideAndContinue()
    } else {
      await gameSession.stopAndReveal()
    }
  }, 'Aufdecken fehlgeschlagen.')
}

async function finishSession(): Promise<void> {
  await gameSession.stopClip().catch(() => undefined)
  gameSession.endSession(gameSession.isComplete ? 'rounds-exhausted' : 'host-stop')
  await router.push({ name: 'summary' })
}

function onKeydown(event: KeyboardEvent): void {
  if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return
  const target = event.target as HTMLElement | null
  if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return

  const key = event.key.toLowerCase()
  const actions: Record<string, [boolean, () => Promise<void>]> = {
    ' ': [canPlayNext.value, playNext],
    r: [canReplay.value, replay],
    a: [canReplay.value, playOtherPart],
    s: [canToggleReveal.value, toggleReveal],
  }
  const entry = actions[key]
  if (!entry) return
  // Also stops Space from "clicking" whichever button currently has focus.
  event.preventDefault()
  if (entry[0]) void entry[1]()
}
</script>

<template>
  <main class="play-view">
    <header class="play-view__header">
      <h1 class="play-view__logo">MQuiz</h1>
      <p class="play-view__meta">
        <span class="play-view__playlist">{{ config?.playlistName }}</span>
        <span v-if="config"> · {{ DIFFICULTY_LABELS[config.difficulty] }}</span>
      </p>
      <RoundCounter
        class="play-view__round"
        :current="gameSession.currentRound"
        :total="config?.totalRounds ?? 0"
      />
      <PlaybackStatusBadge class="play-view__badge" :playing="gameSession.isClipPlaying" />
      <ConfirmButton
        class="play-view__end"
        :variant="gameSession.isComplete ? 'accent' : 'danger'"
        :require-confirm="!gameSession.isComplete"
        confirm-label="Wirklich beenden?"
        @confirm="finishSession"
      >
        {{ gameSession.isComplete ? 'Zur Auswertung' : 'Spiel beenden' }}
      </ConfirmButton>
    </header>

    <ComicPanel class="play-view__stage" fill>
      <div class="play-view__stage-inner">
        <ClipPlayButton
          :label="playLabel"
          :playing="gameSession.isClipPlaying"
          :disabled="!canPlayNext"
          @play="playNext"
        />

        <ClipProgressBar
          :clip-key="gameSession.currentClip?.eventId ?? null"
          :duration-ms="clipDurationMs"
          :playing="gameSession.isClipPlaying"
        />

        <p class="play-view__hint" aria-live="polite">{{ stageHint }}</p>

        <div class="play-view__controls">
          <ReplayControls :disabled="!canReplay" @replay="replay" @other-part="playOtherPart" />
          <StopAndRevealButton
            :revealed="gameSession.isRevealed"
            :disabled="!canToggleReveal"
            :title="
              isAnytimeReveal
                ? undefined
                : 'In diesem Modus wird erst nach der letzten Runde aufgedeckt'
            "
            @toggle="toggleReveal"
          />
        </div>

        <p class="play-view__error" role="alert">{{ error }}</p>
      </div>
    </ComicPanel>

    <ComicPanel class="play-view__list" fill>
      <template #title>Gespielte Songs</template>
      <RevealPanel
        :songs="gameSession.visiblePlayedSongs"
        :revealed="gameSession.isRevealed"
        :hidden-hint="
          isAnytimeReveal
            ? 'Verdeckt, bis \'Stop & aufdecken\' gedrückt wird'
            : 'Verdeckt, bis alle Runden gespielt sind — Zettel werden offline gesammelt'
        "
      />
    </ComicPanel>
  </main>
</template>

<style scoped>
.play-view {
  height: 100dvh;
  overflow: hidden;
  display: grid;
  grid-template-columns: minmax(0, 3fr) minmax(18rem, 2fr);
  grid-template-rows: auto minmax(0, 1fr);
  grid-template-areas:
    'header header'
    'stage list';
  gap: var(--space-4);
  padding: var(--space-4);
}

.play-view__header {
  grid-area: header;
  display: flex;
  align-items: center;
  gap: var(--space-3);
  min-width: 0;
  padding-bottom: var(--space-3);
  border-bottom: var(--border-width) solid var(--color-ink);
}

.play-view__logo {
  font-size: 2rem;
  font-weight: 900;
  text-transform: uppercase;
  letter-spacing: -0.05em;
  text-shadow: 3px 2px 0 var(--color-accent);
  line-height: 1;
}

.play-view__meta {
  flex: 1;
  min-width: 0;
  margin: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.play-view__badge {
  min-width: 8.5rem;
  text-align: center;
}

.play-view__stage {
  grid-area: stage;
}

.play-view__stage-inner {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--space-4);
}

.play-view__hint {
  margin: 0;
  min-height: 1.5em;
  text-align: center;
}

.play-view__controls {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--space-3);
  width: 100%;
  max-width: 44rem;
}

.play-view__controls :deep(.comic-button) {
  padding-inline: var(--space-2);
  font-size: 1.1rem;
}

.play-view__error {
  margin: 0;
  min-height: 1.5em;
  color: var(--color-danger);
  font-weight: bold;
  text-align: center;
}

.play-view__list {
  grid-area: list;
}

@media (max-width: 900px) {
  .play-view {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto auto minmax(0, 1fr);
    grid-template-areas:
      'header'
      'stage'
      'list';
    gap: var(--space-3);
    padding: var(--space-3);
  }

  .play-view__header {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    grid-template-areas:
      'logo end'
      'meta round';
    gap: var(--space-2) var(--space-3);
  }

  .play-view__logo {
    grid-area: logo;
    font-size: 1.75rem;
    justify-self: start;
  }

  .play-view__end {
    grid-area: end;
    justify-self: end;
    min-width: 11rem;
    font-size: 1.05rem;
    padding-inline: var(--space-3);
  }

  .play-view__meta {
    grid-area: meta;
    align-self: center;
    font-size: 0.85rem;
  }

  .play-view__round {
    grid-area: round;
    justify-self: end;
    font-size: 1.25rem;
  }

  .play-view__hint {
    /* room for two lines so a wrapping hint never pushes the buttons down */
    min-height: 3em;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .play-view__badge {
    display: none;
  }

  .play-view__stage,
  .play-view__list {
    padding: var(--space-3);
  }

  .play-view__stage-inner {
    gap: var(--space-3);
  }

  .play-view__controls {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .play-view__controls > :last-child {
    grid-column: 1 / -1;
  }

  .play-view__controls :deep(.comic-button__shortcut) {
    display: none;
  }
}
</style>
