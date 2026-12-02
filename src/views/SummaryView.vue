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
    void router.replace({ name: 'setup' })
  }
})

async function restart(): Promise<void> {
  gameSession.reset()
  await router.push({ name: 'setup' })
}
</script>

<template>
  <main class="summary-view">
    <ComicPanel>
      <template #title>Runde beendet</template>
      <p class="summary-view__meta">
        {{ gameSession.currentRound }} Songs gespielt — zur Kontrolle aufgedeckt:
      </p>
      <SessionSummaryList :songs="gameSession.visiblePlayedSongs" />
      <RestartButton class="summary-view__restart" @restart="restart" />
    </ComicPanel>
  </main>
</template>

<style scoped>
.summary-view {
  max-width: 40rem;
  margin: 0 auto;
  padding: var(--space-4);
}

.summary-view__meta {
  font-weight: bold;
}

.summary-view__restart {
  margin-top: var(--space-4);
}
</style>
