<script setup lang="ts">
import { onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useGameSessionStore } from '@/stores/gameSession.store'
import ComicPanel from '@/components/shared/ComicPanel.vue'
import SessionSummaryList from '@/components/summary/SessionSummaryList.vue'
import RestartButton from '@/components/summary/RestartButton.vue'

const router = useRouter()
const gameSession = useGameSessionStore()

onMounted(() => {
  if (gameSession.state.status !== 'ended') {
    void router.replace({ name: gameSession.isSessionActive ? 'play' : 'setup' })
  }
})

/** The only place (besides starting from Setup) where a finished game is wiped. */
async function restart(): Promise<void> {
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
        — zur Kontrolle aufgedeckt:
      </p>
      <div class="summary-view__list">
        <SessionSummaryList :songs="gameSession.visiblePlayedSongs" />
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
