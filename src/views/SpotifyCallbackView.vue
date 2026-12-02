<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useSpotifyAuthStore } from '@/stores/spotifyAuth.store'

const router = useRouter()
const spotifyAuth = useSpotifyAuthStore()
const error = ref<string | null>(null)

onMounted(async () => {
  try {
    await spotifyAuth.handleCallback(window.location.href)
    await router.replace({ name: 'setup' })
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'Spotify-Anmeldung fehlgeschlagen.'
  }
})
</script>

<template>
  <main class="spotify-callback-view">
    <p v-if="error" class="spotify-callback-view__error" role="alert">{{ error }}</p>
    <p v-else>Spotify-Anmeldung wird verarbeitet …</p>
  </main>
</template>

<style scoped>
.spotify-callback-view {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
  font-family: var(--font-display);
  text-align: center;
  padding: var(--space-4);
}

.spotify-callback-view__error {
  color: var(--color-danger);
}
</style>
