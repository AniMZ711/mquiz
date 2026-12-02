<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useGameSessionStore } from '@/stores/gameSession.store'
import ComicPanel from '@/components/shared/ComicPanel.vue'
import ComicButton from '@/components/shared/ComicButton.vue'
import RoundCounter from '@/components/play/RoundCounter.vue'
import PlaybackStatusBadge from '@/components/play/PlaybackStatusBadge.vue'
import ClipPlayButton from '@/components/play/ClipPlayButton.vue'
import StopAndRevealButton from '@/components/play/StopAndRevealButton.vue'
import RevealPanel from '@/components/reveal/RevealPanel.vue'

const router = useRouter()
const gameSession = useGameSessionStore()
const error = ref<string | null>(null)

onMounted(() => {
  if (!gameSession.isSessionActive) {
    void router.replace({ name: 'setup' })
  }
})

async function playClip(): Promise<void> {
  error.value = null
  try {
    await gameSession.playNextRound()
  } catch {
    error.value = 'Song konnte nicht abgespielt werden.'
  }
}

async function toggleReveal(): Promise<void> {
  error.value = null
  if (gameSession.isRevealed) {
    gameSession.hideAndContinue()
  } else {
    await gameSession.stopAndReveal()
  }
}

async function finishSession(): Promise<void> {
  gameSession.endSession(gameSession.isComplete ? 'rounds-exhausted' : 'host-stop')
  await router.push({ name: 'summary' })
}

const isAnytimeReveal = () => gameSession.state.config?.revealTiming === 'anytime'
</script>

<template>
  <main class="play-view">
    <ComicPanel>
      <template #title>MQuiz</template>

      <div class="play-view__status">
        <RoundCounter
          :current="gameSession.currentRound"
          :total="gameSession.state.config?.totalRounds ?? 0"
        />
        <PlaybackStatusBadge :playing="gameSession.isClipPlaying" />
      </div>

      <p v-if="error" class="play-view__error" role="alert">{{ error }}</p>

      <div class="play-view__actions">
        <ClipPlayButton
          :disabled="
            gameSession.isClipPlaying ||
            gameSession.isComplete ||
            (isAnytimeReveal() && gameSession.isRevealed)
          "
          @play="playClip"
        />

        <template v-if="isAnytimeReveal()">
          <StopAndRevealButton :revealed="gameSession.isRevealed" @toggle="toggleReveal" />
          <ComicButton v-if="gameSession.isRevealed" variant="danger" @click="finishSession">
            {{ gameSession.isComplete ? 'Runde auswerten' : 'Spiel beenden' }}
          </ComicButton>
        </template>

        <template v-else>
          <ComicButton v-if="gameSession.isComplete" variant="danger" @click="finishSession">
            Zur Auswertung
          </ComicButton>
        </template>
      </div>

      <RevealPanel
        :songs="gameSession.visiblePlayedSongs"
        :revealed="gameSession.isRevealed"
        :hidden-hint="
          isAnytimeReveal()
            ? 'Verdeckt, bis \'Stop & aufdecken\' gedrückt wird'
            : 'Verdeckt, bis alle Runden gespielt sind — Zettel werden offline gesammelt'
        "
      />
    </ComicPanel>
  </main>
</template>

<style scoped>
.play-view {
  max-width: 40rem;
  margin: 0 auto;
  padding: var(--space-4);
}

.play-view__status {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: var(--space-3);
}

.play-view__actions {
  display: flex;
  gap: var(--space-2);
  flex-wrap: wrap;
  margin-bottom: var(--space-4);
}

.play-view__error {
  color: var(--color-danger);
  font-weight: bold;
}
</style>
