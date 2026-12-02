<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useGameSessionStore } from '@/stores/gameSession.store'
import { useSpotifyAuthStore } from '@/stores/spotifyAuth.store'
import { createMusicProvider } from '@/infrastructure/createMusicProvider'
import { MusicProviderError } from '@/domain/music-provider/MusicProvider'
import ComicPanel from '@/components/shared/ComicPanel.vue'
import SessionSummaryList from '@/components/summary/SessionSummaryList.vue'
import RestartButton from '@/components/summary/RestartButton.vue'

const router = useRouter()
const gameSession = useGameSessionStore()
const spotifyAuth = useSpotifyAuthStore()
const playError = ref<string | null>(null)

onMounted(() => {
  if (gameSession.state.status !== 'ended') {
    void router.replace({ name: gameSession.isSessionActive ? 'play' : 'setup' })
    return
  }
  if (!gameSession.hasAnyProvider) {
    // Page was reloaded on the summary: re-create the provider so songs can be replayed.
    try {
      gameSession.attachProviderForSummary(
        createMusicProvider(gameSession.state.providerId ?? 'fake', spotifyAuth.client),
      )
    } catch {
      playError.value = 'Abspielen ist nach dem Neuladen nicht möglich.'
    }
  }
})

onBeforeUnmount(() => {
  void gameSession.stopSummarySong()
})

async function toggleSong(round: number): Promise<void> {
  playError.value = null
  if (gameSession.summaryPlayingRound === round) {
    await gameSession.stopSummarySong()
    return
  }
  try {
    await gameSession.playSummarySong(round)
  } catch (e) {
    playError.value =
      e instanceof MusicProviderError && e.code === 'AUTH_REQUIRED'
        ? 'Spotify-Sitzung abgelaufen. Bitte neues Spiel starten und erneut anmelden.'
        : 'Song konnte nicht abgespielt werden. Bitte erneut versuchen.'
  }
}

/** The only place (besides starting from Setup) where a finished game is wiped. */
async function restart(): Promise<void> {
  await gameSession.stopSummarySong()
  gameSession.reset()
  await router.push({ name: 'setup' })
}
</script>

<template>
  <main class="summary-view">
    <ComicPanel class="summary-view__panel" fill>
      <template #title>Spiel beendet!</template>
      <p class="summary-view__meta">
        {{ gameSession.currentRound }} Songs gespielt
        <template v-if="gameSession.state.stopReason === 'host-stop'">
          (vorzeitig beendet)
        </template>
        — zur Kontrolle aufgedeckt. Song anklicken zum Nochmal-Hören:
      </p>
      <p v-if="playError" class="summary-view__error" role="alert">{{ playError }}</p>
      <div class="summary-view__list">
        <SessionSummaryList
          :songs="gameSession.visiblePlayedSongs"
          :playing-round="gameSession.summaryPlayingRound"
          @play="toggleSong"
        />
      </div>
      <RestartButton class="summary-view__restart" @restart="restart" />
    </ComicPanel>
  </main>
</template>

<style scoped>
.summary-view {
  height: 100dvh;
  overflow: hidden;
  display: flex;
  justify-content: center;
  padding: var(--space-4);
}

.summary-view__panel {
  width: 100%;
  max-width: 48rem;
}

.summary-view__meta {
  font-weight: bold;
  margin-top: 0;
}

.summary-view__error {
  color: var(--color-danger);
  font-weight: bold;
  margin-top: 0;
}

.summary-view__list {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
}

.summary-view__restart {
  margin-top: var(--space-4);
  align-self: flex-start;
}

@media (max-width: 900px) {
  .summary-view {
    padding: var(--space-3);
  }

  .summary-view__panel {
    padding: var(--space-3);
  }
}
</style>
